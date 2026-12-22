// Real outages for the incidents page, from the monitor state the worker stores. Pure (no runtime
// imports), so `npm test` can run it. Times are seconds since epoch unless a name says ms.

/** `state.incident` as stored (columns), see types/config.ts. */
export type StoredIncidents = Record<
  string,
  { start: number[][]; end: (number | null)[]; error: string[][] }
>

export type Outage = { id: string; start: number; end: number | null; reasons: string[] }

export type History = {
  outages: Outage[]
  /** Per monitor, the moment from which its record is complete. */
  since: Record<string, number>
  /** When the state was last written: nothing is known after it. 0 = no state. */
  asOf: number
}

export type OutageGroup = {
  start: number
  /** null while any of them is still down. */
  end: number | null
  monitors: { id: string; start: number; end: number | null }[]
  reasons: string[]
}

/** The worker drops incidents that ended longer ago than this (worker/src/index.ts). */
export const KEPT = 90 * 86400
/** Failures that start within one check interval belong to one event. */
export const SAME_TIME = 90

/**
 * An error message fit to repeat: one line, no addresses, not too long. The status page already
 * ships the whole state to the browser; this page shows less of it, never more.
 */
export function cleanReason(text: string, max = 160): string {
  const line = text
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)\]]+/gi, '<url>')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '<ip>')
    .replace(/(?<![\w:])(?:[0-9a-f]{0,4}:){3,7}[0-9a-f]{0,4}(?![\w:])/gi, '<ip>')
    .replace(/\s+/g, ' ')
    .trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** Only the monitors in `ids`; the `dummy` records that mark the start of monitoring are dropped. */
export function readHistory(
  incidents: StoredIncidents | undefined,
  ids: readonly string[],
  asOf: number
): History {
  const history: History = { outages: [], since: {}, asOf: asOf || 0 }
  if (!history.asOf) return history
  for (const id of ids) {
    const stored = incidents?.[id]
    if (!stored?.start?.length) continue
    // older than what is kept, only incidents that ran into the window survive
    history.since[id] = Math.max(stored.start[0][0], history.asOf - KEPT)
    stored.start.forEach((starts, i) => {
      if (stored.error[i][0] === 'dummy') return
      history.outages.push({
        id,
        start: starts[0],
        end: stored.end[i],
        reasons: Array.from(new Set(stored.error[i].map((e) => cleanReason(e)))),
      })
    })
  }
  return history
}

const later = (a: number | null, b: number | null) =>
  a === null || b === null ? null : Math.max(a, b)

/**
 * One event per moment things broke: a host that takes its services down is one, not six. A group
 * only gathers starts within `within` of its first, so long outages do not chain unrelated ones.
 * Newest first.
 */
export function mergeOutages(outages: readonly Outage[], within = SAME_TIME): OutageGroup[] {
  const groups: OutageGroup[] = []
  let group: OutageGroup | undefined
  for (const outage of [...outages].sort((a, b) => a.start - b.start)) {
    if (!group || outage.start - group.start > within) {
      group = { start: outage.start, end: outage.end, monitors: [], reasons: [] }
      groups.push(group)
    } else {
      group.end = later(group.end, outage.end)
    }
    const known = group.monitors.find((m) => m.id === outage.id)
    if (known) known.end = later(known.end, outage.end)
    else group.monitors.push({ id: outage.id, start: outage.start, end: outage.end })
    for (const reason of outage.reasons)
      if (!group.reasons.includes(reason)) group.reasons.push(reason)
  }
  return groups.reverse()
}

export type Coverage = {
  kind: 'full' | 'partial' | 'none'
  /** Stretches of the month, 0 to 1, that have no record. Time still to come is not one. */
  missing: [number, number][]
  /** First moment with a record, when the month starts before it. */
  from?: number
}

/** How much of a month (`[first, next)` in ms) the record of these monitors reaches. */
export function coverage(
  history: History,
  ids: readonly string[],
  [first, next]: [number, number],
  now: number
): Coverage {
  const starts = ids.map((id) => history.since[id]).filter((s) => s !== undefined)
  const since = Math.min(...starts) * 1000
  const until = history.asOf * 1000
  if (!starts.length || Math.min(until, next) <= Math.max(since, first))
    return { kind: 'none', missing: [[0, 1]] }
  const at = (ms: number) => (ms - first) / (next - first)
  const missing: [number, number][] = []
  if (since > first) missing.push([0, at(since)])
  // a month that is over, but the record stopped before it was
  if (next <= now && until < next - 600_000) missing.push([at(until), 1])
  return {
    kind: missing.length ? 'partial' : 'full',
    missing,
    from: since > first ? since : undefined,
  }
}

export type Mark = { from: number; to: number; items: number[]; ongoing: boolean }

/**
 * The red track of a month: each outage at least `min` wide, ones that would touch drawn as one.
 * `items` are indexes into `events`, in their order. Times of `events` are ms.
 */
export function outageMarks(
  events: readonly { start: number; end: number | null }[],
  [first, next]: [number, number],
  asOf: number,
  min = 0.03
): Mark[] {
  const clamp = (x: number) => Math.min(1, Math.max(0, x))
  const marks = events
    .map((event, index) => {
      const start = clamp((event.start - first) / (next - first))
      const to = clamp(((event.end ?? Math.max(event.start, asOf)) - first) / (next - first))
      const from = Math.min(start, 1 - min)
      return { from, to: Math.max(to, from + min), items: [index], ongoing: event.end === null }
    })
    .sort((a, b) => a.from - b.from)
  const joined: Mark[] = []
  for (const mark of marks) {
    const last = joined[joined.length - 1]
    if (last && mark.from < last.to) {
      last.to = Math.max(last.to, mark.to)
      last.items.push(...mark.items)
      last.ongoing ||= mark.ongoing
    } else joined.push(mark)
  }
  joined.forEach((mark) => mark.items.sort((a, b) => a - b))
  return joined
}
