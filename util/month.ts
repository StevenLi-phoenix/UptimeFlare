// A month as a strip: where each event sits on it. Pure, so `npm test` can run it.

export type TimedEvent = { start: number | string; end?: number | string }
export type MonthBar = {
  index: number
  from: number
  to: number
  row: number
  phase: 'next' | 'live' | 'done'
}

/** `YYYY-MM` to the first moment of that month and of the next, local time. */
export function monthRange(month: string): [number, number] {
  const [year, m] = month.split('-').map(Number)
  return [new Date(year, m - 1, 1).getTime(), new Date(year, m, 1).getTime()]
}

/** An event with no end is still running: it reaches `now` (or its start, if that is later). */
function span(event: TimedEvent, now: number): [number, number] {
  const start = new Date(event.start).getTime()
  const end = event.end ? new Date(event.end).getTime() : Math.max(start, now)
  return [start, end]
}

export function overlapsMonth(event: TimedEvent, month: string, now: number): boolean {
  const [first, next] = monthRange(month)
  const [start, end] = span(event, now)
  return start < next && (start >= first || end > first)
}

/** Bars of the events in this month, overlapping ones on separate rows. `index` is the input's. */
export function monthBars(events: readonly TimedEvent[], month: string, now: number): MonthBar[] {
  const [first, next] = monthRange(month)
  const rows: number[] = [] // where each row ends
  return events
    .map((event, index) => ({ event, index, span: span(event, now) }))
    .filter(({ event }) => overlapsMonth(event, month, now))
    .sort((a, b) => a.span[0] - b.span[0])
    .map(({ event, index, span: [start, end] }) => {
      const from = Math.max(0, (start - first) / (next - first))
      const to = Math.min(1, Math.max(from, (end - first) / (next - first)))
      let row = rows.findIndex((taken) => taken <= from)
      if (row < 0) row = rows.length
      // a short event still takes the width of its mark
      rows[row] = Math.max(to, from + 0.03)
      const phase = now < start ? 'next' : event.end && now > end ? 'done' : 'live'
      return { index, from, to, row, phase }
    })
}

/** Where "now" is on the month, or null when it is not this month. */
export function nowOnMonth(month: string, now: number): number | null {
  const [first, next] = monthRange(month)
  return now >= first && now < next ? (now - first) / (next - first) : null
}
