import assert from 'node:assert/strict'
import { test } from 'node:test'
import { monthRange, overlapsMonth } from '../util/month.ts'
import {
  cleanReason,
  coverage,
  KEPT,
  mergeOutages,
  outageMarks,
  readHistory,
} from '../util/outages.ts'
import { ringShare, uptimeText } from '../util/uptime.ts'

const DAY = 86400
/** Seconds of a local moment in 2026. */
const at = (month, day, hour = 0, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).getTime() / 1000
const NOW = at(12, 20)

/** Stored form of one monitor: a dummy at `since`, then [start, end, ...errors]. */
const stored = (since, ...incidents) => ({
  start: [[since], ...incidents.map(([s, , ...e]) => e.map((_, i) => s + i * 60))],
  end: [since, ...incidents.map(([, end]) => end)],
  error: [['dummy'], ...incidents.map(([, , ...e]) => e)],
})
const out = (id, start, end, ...reasons) => ({ id, start, end, reasons })

test('history: dummies dropped, unknown monitors skipped, errors shortened', () => {
  const history = readHistory(
    {
      a: stored(at(10, 1), [at(12, 1), at(12, 1, 1), 'HTTP 502', 'HTTP 502', 'HTTP 503']),
      retired: stored(at(10, 1), [at(12, 1), null, 'x']),
    },
    ['a', 'never-checked'],
    NOW
  )
  assert.deepEqual(history.outages, [out('a', at(12, 1), at(12, 1, 1), 'HTTP 502', 'HTTP 503')])
  assert.deepEqual(Object.keys(history.since), ['a'])
  assert.equal(history.since.a, at(10, 1))
})

test('history: missing data', () => {
  for (const history of [
    readHistory(undefined, ['a'], NOW),
    readHistory({}, ['a'], NOW),
    readHistory({ a: stored(at(1, 1)) }, ['a'], 0),
    readHistory({ a: { start: [], end: [], error: [] } }, ['a'], NOW),
    readHistory({ a: stored(at(1, 1)) }, ['a'], undefined),
  ]) {
    assert.deepEqual([history.outages, history.since], [[], {}])
    assert.equal(coverage(history, ['a'], monthRange('2026-12'), NOW * 1000).kind, 'none')
  }
})

test('history: a record older than the worker keeps does not claim the gap before it', () => {
  // a long outage that started 200 days ago keeps its start, but others from then were dropped
  const start = NOW - 200 * DAY
  const history = readHistory({ a: { start: [[start]], end: [null], error: [['x']] } }, ['a'], NOW)
  assert.equal(history.since.a, NOW - KEPT)
  assert.equal(history.outages[0].start, start)
})

test('reasons: one line, addresses removed, cut', () => {
  assert.equal(
    cleanReason('Error: connect\n to https://10.0.0.8:8080/a?k=1 failed (192.168.1.4:22)'),
    'Error: connect to <url> failed (<ip>)'
  )
  assert.equal(cleanReason('dial fd7a:115c:a1e0::1234 refused'), 'dial <ip> refused')
  assert.equal(cleanReason('Core reports files: failed'), 'Core reports files: failed')
  assert.equal(
    cleanReason('Timeout after 10000ms at 12:30:05'),
    'Timeout after 10000ms at 12:30:05'
  )
  assert.equal(cleanReason('x'.repeat(500)).length, 160)
  assert.ok(cleanReason('x'.repeat(500)).endsWith('…'))
})

test('merge: the same start is one event, ends and reasons kept', () => {
  const t = at(12, 3)
  const groups = mergeOutages([
    out('auth', t, t + 600, 'down'),
    out('host', t, t + 900, 'down'),
    out('dns', t + 60, t + 300, 'refused'),
    out('blog', t + 200, t + 400, 'HTTP 500'),
  ])
  assert.deepEqual(
    groups.map((g) => [g.start, g.end, g.monitors.map((m) => m.id), g.reasons]),
    [
      [t + 200, t + 400, ['blog'], ['HTTP 500']],
      [t, t + 900, ['auth', 'host', 'dns'], ['down', 'refused']],
    ]
  )
})

test('merge: still running wins, a long outage does not swallow later ones', () => {
  const t = at(12, 3)
  const groups = mergeOutages([
    out('a', t, null, 'x'),
    out('b', t, t + 60, 'x'),
    out('c', t + 3600, t + 3700, 'y'),
    out('d', t + 80, t + 90, 'x'),
    out('e', t + 160, t + 170, 'x'),
  ])
  assert.deepEqual(
    groups.map((g) => [g.end, g.monitors.map((m) => m.id).join('')]),
    [
      [t + 3700, 'c'],
      [t + 170, 'e'],
      [null, 'abd'],
    ]
  )
  // one monitor flapping inside the window is listed once
  const flap = mergeOutages([out('a', t, t + 10, 'x'), out('a', t + 60, null, 'x')])
  assert.deepEqual(flap[0].monitors, [{ id: 'a', start: t, end: null }])
})

test('across months: an outage belongs to each month it touches', () => {
  const event = { start: at(11, 30, 23) * 1000, end: at(12, 1, 2) * 1000 }
  assert.deepEqual(
    ['2026-10', '2026-11', '2026-12', '2027-01'].map((m) => overlapsMonth(event, m, NOW * 1000)),
    [false, true, true, false]
  )
  const [mark] = outageMarks([event], monthRange('2026-12'), NOW * 1000)
  assert.equal(mark.from, 0)
})

test('months are the viewer’s own: the same instant falls differently by time zone', () => {
  const before = process.env.TZ
  const instant = Date.UTC(2026, 11, 1, 3) // 03:00Z on December 1st
  const event = { start: instant, end: instant + 60_000 }
  try {
    for (const [zone, month] of [
      ['America/New_York', '2026-11'],
      ['UTC', '2026-12'],
      ['Asia/Shanghai', '2026-12'],
    ]) {
      process.env.TZ = zone
      const months = ['2026-11', '2026-12'].filter((m) => overlapsMonth(event, m, instant))
      assert.deepEqual(months, [month], zone)
    }
    // a month with a clock change is an hour short, and positions still stay inside it
    process.env.TZ = 'America/New_York'
    const [first, next] = monthRange('2026-03')
    assert.equal((next - first) / 3_600_000, 31 * 24 - 1)
  } finally {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  }
})

test('coverage: full, partial, none, and a record that stopped', () => {
  const history = readHistory({ a: stored(at(11, 11)), b: stored(at(12, 11)) }, ['a', 'b'], NOW)
  const of = (ids, month, now = NOW) => coverage(history, ids, monthRange(month), now * 1000)
  assert.equal(of(['a', 'b'], '2026-12').kind, 'full')
  assert.equal(of(['b'], '2026-12').kind, 'partial')
  assert.equal(of(['b'], '2026-12').from, at(12, 11) * 1000)
  const november = of(['a'], '2026-11')
  assert.equal(november.kind, 'partial')
  assert.ok(Math.abs(november.missing[0][1] - 10 / 30) < 0.01)
  assert.equal(of(['a'], '2026-10').kind, 'none')
  assert.equal(of(['a'], '2027-01').kind, 'none', 'the future has no record')
  assert.equal(of(['c'], '2026-12').kind, 'none')
  // the worker stopped writing on the 20th and it is now February
  const later = of(['a'], '2026-12', at(12, 31) + 40 * DAY)
  assert.equal(later.kind, 'partial')
  assert.equal(later.from, undefined)
  assert.ok(Math.abs(later.missing[0][0] - 19 / 31) < 0.01)
})

test('red track: marks never overlap, stay inside, and keep every event', () => {
  const range = monthRange('2026-12')
  const events = Array.from({ length: 400 }, (_, i) => {
    const start = (at(12, 1) + i * 3600) * 1000
    return { start, end: i === 399 ? null : start + 60_000 }
  }).concat({ start: at(12, 31, 23, 59) * 1000, end: at(12, 31, 23, 59) * 1000 + 1 })
  const marks = outageMarks(events, range, (at(12, 31) + DAY) * 1000)
  assert.ok(marks.length < 40)
  for (const [i, mark] of marks.entries()) {
    assert.ok(mark.from >= 0 && mark.to <= 1.000001 && mark.to - mark.from >= 0.0299)
    if (i) assert.ok(mark.from >= marks[i - 1].to)
  }
  assert.equal(marks.flatMap((m) => m.items).length, 401)
  assert.ok(marks.some((m) => m.ongoing))
})

test('red track: brief outages hours apart are not drawn as one long one', () => {
  const events = Array.from({ length: 20 }, (_, i) => {
    const start = (at(12, 1) + i * 7 * 3600) * 1000
    return { start, end: start + 120_000 }
  })
  const range = monthRange('2026-12')
  assert.equal(outageMarks(events, range, NOW * 1000, 0.006).length, 20)
  assert.ok(outageMarks(events, range, NOW * 1000).length < 20)
})

test('uptime: the ring is to scale, with a 2% gap at least below 100%', () => {
  assert.equal(ringShare(100), 1)
  assert.equal(ringShare(99.99), 0.98)
  assert.equal(ringShare(98), 0.98)
  assert.equal(ringShare(72.5), 0.725)
  assert.equal(ringShare(-3), 0)
  assert.equal(uptimeText(90 * DAY, 0), '100.0')
  assert.equal(uptimeText(90 * DAY, 60), '99.99')
  assert.equal(uptimeText(1000, 100), '90.00')
})
