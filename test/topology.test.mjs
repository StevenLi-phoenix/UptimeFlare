import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daySpans, dayFraction } from '../util/days.ts'
import { monthBars, nowOnMonth, overlapsMonth } from '../util/month.ts'
import { buildGroups, layoutTopology, linkState, ROW, shareLanes } from '../util/topology.ts'

const workers = Array.from({ length: 10 }, (_, i) => `w${i}`)
const config = {
  'Platform (phm droplet)': ['host', 'a', 'b', 'c', 'd', 'e'],
  'Cloudflare Workers': workers,
  'Cloudflare Pages': ['blog', 'resume'],
}
const monitors = [
  { id: 'host', host: true },
  ...['a', 'b', 'c', 'd', 'e', ...workers, 'blog', 'resume'].map((id) => ({ id })),
]
const statuses = (down = []) =>
  Object.fromEntries(monitors.map((m) => [m.id, down.includes(m.id) ? 'down' : 'up']))
const layout = (width, down, options, groups = buildGroups(monitors, config)) =>
  layoutTopology(groups, statuses(down), width, options)
const nodeOf = (l, id) => l.nodes.find((n) => n.id === id)
/** The stub that ends at a monitor's box. */
const stubOf = (l, id) => {
  const n = nodeOf(l, id)
  return l.links.find((x) => x.y1 === x.y2 && x.x2 === n.x && x.y2 === n.y - 2 + ROW / 2)
}

test('groups follow the config, the host heads its own, unlisted monitors still appear', () => {
  const groups = buildGroups([...monitors, { id: 'new' }], config)
  assert.deepEqual(
    groups.map((g) => [g.kind, g.hostId, g.ids.length]),
    [
      ['host', 'host', 5],
      ['workers', undefined, 10],
      ['sites', undefined, 2],
      ['other', undefined, 1],
    ]
  )
  assert.deepEqual(buildGroups([{ id: 'x' }, { id: 'y' }], undefined)[0].ids, ['x', 'y'])
  // an id the page does not know, or one listed twice, draws nothing extra
  assert.deepEqual(buildGroups([{ id: 'x' }], { A: ['x', 'gone'], B: ['x'] }).length, 1)
})

test('the tallest group gets the spare lanes', () => {
  assert.deepEqual(shareLanes([5, 10, 2], 4), [1, 2, 1])
  assert.deepEqual(shareLanes([5, 22, 2], 4), [1, 2, 1])
  assert.deepEqual(shareLanes([1, 1], 4), [1, 1])
})

test('a line shows the best of what lies beyond it', () => {
  assert.equal(linkState(['down', 'up']), 'flow')
  assert.equal(linkState(['down', 'maint']), 'down')
  assert.equal(linkState(['maint']), 'maint')
  assert.equal(linkState(['unknown']), 'idle')
})

for (const width of [296, 326, 600, 752, 848]) {
  for (const extra of [0, 12]) {
    test(`every monitor is placed once, inside ${width}px, not overlapping (+${extra})`, () => {
      const more = Array.from({ length: extra }, (_, i) => `x${i}`)
      const all = [...monitors, ...more.map((id) => ({ id }))]
      const groups = buildGroups(all, {
        ...config,
        'Cloudflare Workers': [...workers, ...more],
      })
      const l = layoutTopology(groups, {}, width)
      assert.equal(l.mode, width >= 600 ? 'wide' : 'narrow')
      for (const m of all) assert.equal(l.nodes.filter((n) => n.id === m.id).length, 1, m.id)
      for (const n of l.nodes) {
        assert.ok(n.x >= 0 && n.x + n.w <= width + 0.5, `${n.key} is off the side`)
        assert.ok(n.y >= 0 && n.y + n.h <= l.height, `${n.key} is off the bottom`)
      }
      for (const [i, a] of l.nodes.entries())
        for (const b of l.nodes.slice(i + 1))
          assert.ok(
            a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y,
            `${a.key} overlaps ${b.key}`
          )
      for (const x of l.links) {
        assert.ok(x.x1 === x.x2 || x.y1 === x.y2, `${x.key} is not straight`)
        for (const v of [x.x1, x.x2]) assert.ok(v >= 0 && v <= width, `${x.key} is off the side`)
      }
    })
  }
}

test('all up: everything flows and nothing is shaded', () => {
  const l = layout(848)
  assert.ok(l.links.every((x) => x.state === 'flow'))
  assert.equal(l.zones.length, 0)
})

test('one monitor down breaks only its own line', () => {
  for (const width of [848, 326]) {
    const l = layout(width, ['w3'])
    assert.equal(stubOf(l, 'w3').state, 'down')
    assert.deepEqual(
      l.links.filter((x) => x.state !== 'flow').map((x) => x.state),
      ['down'],
      `${width}`
    )
  }
})

test('the host down dims its whole group and nothing flows through it', () => {
  for (const width of [848, 326]) {
    const l = layout(width, ['host'])
    assert.equal(l.zones.length, 1)
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      assert.equal(nodeOf(l, id).dim, true)
      assert.equal(stubOf(l, id).state, 'idle', 'still answering, but not drawn as flowing')
    }
    assert.equal(nodeOf(l, 'w0').dim, false)
    assert.equal(stubOf(l, 'w0').state, 'flow')
  }
})

test('all down: every branch is broken, the way to Cloudflare only stops', () => {
  const l = layout(
    848,
    monitors.map((m) => m.id)
  )
  const above = l.links.filter((x) => x.key === 'v' || x.key === 'v2')
  assert.deepEqual(
    above.map((x) => x.state),
    ['idle', 'idle']
  )
  assert.ok(l.links.filter((x) => !above.includes(x)).every((x) => x.state === 'down'))
})

test('old data: nothing claims to flow', () => {
  const l = layout(848, ['w3'], { stale: true })
  assert.ok(l.links.every((x) => x.state !== 'flow'))
  assert.equal(stubOf(l, 'w3').state, 'down')
})

test('a day is split into the spans each error covered', () => {
  const day = 1_000_000
  const incidents = [
    { start: [day - 100], end: day - 100, error: ['dummy'] },
    { start: [day - 600, day + 600], end: day + 1200, error: ['502', '503'] },
    { start: [day + 86000], end: null, error: ['timeout'] },
  ]
  assert.deepEqual(daySpans(incidents, day, day + 90000), [
    { from: day, to: day + 600, error: '502' },
    { from: day + 600, to: day + 1200, error: '503' },
    { from: day + 86000, to: day + 86400, error: 'timeout' },
  ])
  assert.equal(dayFraction(day + 43200, day), 0.5)
  assert.equal(dayFraction(day - 5, day), 0)
})

test('month strip: overlap, clipping, rows and now', () => {
  const at = (month, day) => new Date(2026, month - 1, day).getTime()
  const now = at(12, 16)
  const events = [
    { start: at(12, 10), end: at(12, 12) },
    { start: at(11, 20) }, // still running since last month
    { start: at(12, 20), end: at(12, 21) },
    { start: at(10, 1), end: at(10, 2) },
  ]
  const bars = monthBars(events, '2026-12', now)
  assert.deepEqual(
    bars.map((b) => [b.index, b.row, b.phase]),
    [
      [1, 0, 'live'],
      [0, 1, 'done'],
      [2, 0, 'next'],
    ]
  )
  assert.equal(bars[0].from, 0)
  assert.equal(nowOnMonth('2026-12', now), 15 / 31)
  assert.equal(nowOnMonth('2026-11', now), null)
  assert.equal(overlapsMonth(events[1], '2027-01', now), false)
  assert.equal(overlapsMonth(events[1], '2026-11', now), true)
  // one that starts and ends at the first instant still belongs to its month
  assert.equal(overlapsMonth({ start: at(12, 1), end: at(12, 1) }, '2026-12', now), true)
})
