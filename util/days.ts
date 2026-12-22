// The outages of one day as spans of its 24 hours. Pure, so `npm test` can run it.

export type Incident = { start: number[]; end: number | null; error: string[] }
export type Span = { from: number; to: number; error: string }

const DAY = 86400

/**
 * The stretches of [dayStart, dayStart+24h) each error message covered, in order, as seconds since
 * epoch. An incident keeps one start per change of message; an open one runs to `now`.
 */
export function daySpans(incidents: readonly Incident[], dayStart: number, now: number): Span[] {
  const spans: Span[] = []
  for (const incident of incidents) {
    const end = incident.end ?? now
    incident.error.forEach((error, i) => {
      const next = i === incident.error.length - 1 ? end : incident.start[i + 1]
      const from = Math.max(incident.start[i], dayStart)
      const to = Math.min(next, dayStart + DAY)
      if (to > from) spans.push({ from, to, error })
    })
  }
  return spans.sort((a, b) => a.from - b.from)
}

/** Where a moment sits on the day, 0 to 1. */
export const dayFraction = (time: number, dayStart: number) =>
  Math.min(1, Math.max(0, (time - dayStart) / DAY))
