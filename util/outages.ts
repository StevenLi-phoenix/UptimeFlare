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

/** An outage no longer than this is a brief one: a probe or two that failed. */
export const BRIEF = 180

const isBrief = (group: OutageGroup) => group.end !== null && group.end - group.start <= BRIEF

/** Midnight of the viewer's day `seconds` is in, in seconds. */
export function dayOf(seconds: number): number {
  const date = new Date(seconds * 1000)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 1000
}

/** The brief outages of one day, told as one: how often, how long together, and at which hours. */
export type BriefDay = {
  day: number
  /** Newest first. */
  groups: OutageGroup[]
  /** Most often first. */
  monitors: { id: string; count: number }[]
  /** Down time together; outages at the same time count once. */
  seconds: number
  reasons: string[]
}

/** Seconds covered by any of these spans. */
function covered(spans: [number, number][]): number {
  let total = 0
  let reached = -Infinity
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, to - Math.max(from, reached))
    reached = Math.max(reached, to)
  }
  return total
}

/** Two or more brief outages of a day become one entry; the others stay on their own. */
export function gatherBrief(groups: readonly OutageGroup[]): {
  single: OutageGroup[]
  days: BriefDay[]
} {
  const byDay = new Map<number, OutageGroup[]>()
  for (const group of groups)
    if (isBrief(group)) {
      const day = dayOf(group.start)
      byDay.set(day, [...(byDay.get(day) ?? []), group])
    }
  const days: BriefDay[] = []
  byDay.forEach((list, day) => {
    if (list.length < 2) return
    const counts = new Map<string, number>()
    for (const group of list)
      for (const { id } of group.monitors) counts.set(id, (counts.get(id) ?? 0) + 1)
    days.push({
      day,
      groups: [...list].sort((a, b) => b.start - a.start),
      monitors: Array.from(counts, ([id, count]) => ({ id, count })).sort(
        (a, b) => b.count - a.count
      ),
      seconds: covered(list.map((group) => [group.start, group.end!])),
      reasons: Array.from(new Set(list.flatMap((group) => group.reasons))),
    })
  })
  const gathered = new Set(days.map((entry) => entry.day))
  return {
    single: groups.filter((group) => !isBrief(group) || !gathered.has(dayOf(group.start))),
    days,
  }
}

export type DayBar = {
  /** Midnight, seconds. */
  day: number
  /** How long something was down that day. */
  seconds: number
  /** 0 to 1, see FULL_DAY. */
  height: number
  /** Outages that touch the day. */
  count: number
  brief: boolean
  ongoing: boolean
  names: string[]
}

/** A bar this many seconds long, or the worst day of the month if that is more, is full height. */
const FULL_DAY = 4 * 3600

/**
 * One bar per day something was down. Height is the square root of the time, so a few minutes stay
 * visible next to a bad day and still look like little.
 */
export function dayBars(
  groups: readonly OutageGroup[],
  [first, next]: [number, number],
  asOf: number
): DayBar[] {
  const bars: DayBar[] = []
  const date = new Date(first)
  for (; date.getTime() < next; date.setDate(date.getDate() + 1)) {
    const day = date.getTime() / 1000
    const after = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime() / 1000
    const reach = (group: OutageGroup) => group.end ?? Math.max(group.start, asOf)
    const here = groups.filter(
      (group) => group.start < after && (group.start >= day || reach(group) > day)
    )
    if (!here.length) continue
    bars.push({
      day,
      seconds: covered(here.map((g) => [Math.max(g.start, day), Math.min(reach(g), after)])),
      height: 0,
      count: here.length,
      brief: here.every(isBrief),
      ongoing: here.some((group) => group.end === null && asOf < after),
      names: Array.from(new Set(here.flatMap((group) => group.monitors.map((m) => m.id)))),
    })
  }
  const full = Math.max(FULL_DAY, ...bars.map((bar) => bar.seconds))
  for (const bar of bars) bar.height = Math.max(0.12, Math.sqrt(bar.seconds / full))
  return bars
}
