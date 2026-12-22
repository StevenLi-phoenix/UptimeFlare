// One day as 24 hours from left to right: grey where nothing was measured, red where it was down.
import { dayFraction, Span } from '@/util/days'

export default function DayBand({
  dayStart,
  from,
  to,
  spans,
}: {
  dayStart: number
  /** The part of the day that was monitored. */
  from: number
  to: number
  spans: Span[]
}) {
  const at = (time: number) => dayFraction(time, dayStart) * 100
  const clock = (time: number) =>
    new Date(time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <div className="ut-day" aria-hidden>
      <div className="ut-day-band">
        {to > from && (
          <i
            className="ut-day-on"
            style={{ left: `${at(from)}%`, width: `${at(to) - at(from)}%` }}
          />
        )}
        {spans.map((span, i) => (
          <i
            key={i}
            className="ut-day-off"
            title={`${clock(span.from)}-${clock(span.to)} ${span.error}`}
            style={{ left: `${at(span.from)}%`, width: `${at(span.to) - at(span.from)}%` }}
          />
        ))}
      </div>
      <div className="ut-day-hours">
        {[0, 6, 12, 18, 24].map((hour) => (
          <span key={hour}>{String(hour).padStart(2, '0')}</span>
        ))}
      </div>
    </div>
  )
}
