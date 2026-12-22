// The month as a strip: outages on a red track, maintenance bars under it, a line where now is,
// hatching where nothing was recorded. A bar scrolls to its card.
import { useTranslation } from 'react-i18next'
import { MaintenanceConfig } from '@/types/config'
import { monthBars, monthRange, nowOnMonth } from '@/util/month'
import { outageMarks } from '@/util/outages'
import { shortTime } from './Visual'

export const eventId = (index: number) => `ut-event-${index}`

const ROW = 28

export type TimelineItem =
  | { kind: 'outage'; start: number; end: number | null; names: string[] }
  | ({ kind: 'maintenance' } & Pick<MaintenanceConfig, 'title' | 'start' | 'end'>)

export default function MonthTimeline({
  month,
  items,
  asOf,
  missing,
  onPick,
}: {
  month: string
  /** In the order their cards are listed; `onPick` gets the index. */
  items: TimelineItem[]
  /** ms: how far a running outage is known to reach. */
  asOf: number
  missing: [number, number][]
  onPick: (index: number) => void
}) {
  const { t } = useTranslation('common')
  const now = Date.now()
  const range = monthRange(month)
  const [first, next] = range

  const outages = items.flatMap((item, index) =>
    item.kind === 'outage' ? [{ ...item, index }] : []
  )
  const maintenance = items.flatMap((item, index) =>
    item.kind === 'maintenance' ? [{ ...item, index }] : []
  )
  // drawn to scale (brief ones apart from each other); the buttons over them are finger sized
  const segments = outageMarks(outages, range, asOf, 0.006)
  const marks = outageMarks(outages, range, asOf)
  const bars = monthBars(maintenance, month, now)
  const top = marks.length ? ROW : 0
  const rows = (marks.length ? 1 : 0) + Math.max(0, ...bars.map((bar) => bar.row + 1))

  const today = nowOnMonth(month, now)
  const days = Math.round((next - first) / 86400000)
  const at = (day: number) => `${((day - 1) / days) * 100}%`
  const weekend = (day: number) => [0, 6].includes(new Date(new Date(first).setDate(day)).getDay())
  const ticks = [1, 8, 15, 22, days]
  // a bar is at least a finger wide, and never leaves the strip
  const place = (from: number, to: number, row: number) => ({
    left: `min(${from * 100}%, 100% - 24px)`,
    width: `${(to - from) * 100}%`,
    top: row + 6,
  })

  return (
    <section className="lt-card ut-month-strip" aria-label={t('Timeline')}>
      <div className="ut-strip" style={{ height: Math.max(1, rows) * ROW + 12 }}>
        {Array.from({ length: days }, (_, i) => (
          <span
            key={i}
            className={weekend(i + 1) ? 'ut-strip-day is-weekend' : 'ut-strip-day'}
            style={{ left: at(i + 1), width: `${100 / days}%` }}
            aria-hidden
          />
        ))}
        {missing.map(([from, to]) => (
          <span
            key={from}
            className="ut-strip-missing"
            role="img"
            aria-label={t('No Data')}
            title={t('No Data')}
            style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }}
          />
        ))}
        {segments.map((segment) => (
          <span
            key={segment.from}
            className={segment.ongoing ? 'ut-strip-outage is-ongoing' : 'ut-strip-outage'}
            style={{
              left: `${segment.from * 100}%`,
              width: `${(segment.to - segment.from) * 100}%`,
            }}
            aria-hidden
          >
            {segment.ongoing && <i className="lt-live ut-live-down" />}
          </span>
        ))}
        {marks.map((mark) => {
          // the cards are newest first: the lowest index is the latest of them
          const events = mark.items.map((i) => outages[i])
          const latest = events[0]
          const label = [
            `${t('Outage')}${events.length > 1 ? ` × ${events.length}` : ''}`,
            `${shortTime(latest.start)} - ${latest.end ? shortTime(latest.end) : t('Ongoing')}`,
            Array.from(new Set(events.flatMap((e) => e.names))).join(', '),
          ].join('\n')
          return (
            <button
              key={latest.index}
              type="button"
              className="ut-bar-event is-down"
              style={place(mark.from, mark.to, 0)}
              title={label}
              aria-label={label}
              onClick={() => onPick(latest.index)}
            >
              <span aria-hidden />
            </button>
          )
        })}
        {bars.map((bar) => {
          const event = maintenance[bar.index]
          const label = [
            event.title || t('Scheduled Maintenance'),
            `${shortTime(event.start)} - ${
              event.end ? shortTime(event.end) : t('Until further notice')
            }`,
          ].join('\n')
          return (
            <button
              key={event.index}
              type="button"
              className={`ut-bar-event is-${bar.phase}`}
              style={place(bar.from, bar.to, top + bar.row * ROW)}
              title={label}
              aria-label={label}
              onClick={() => onPick(event.index)}
            >
              <span aria-hidden />
              {bar.phase === 'live' && <i className="lt-live ut-live-now" aria-hidden />}
            </button>
          )
        })}
        {today !== null && (
          <span
            className="ut-strip-now"
            role="img"
            aria-label={t('Now')}
            title={shortTime(now)}
            style={{ left: `${today * 100}%` }}
          />
        )}
      </div>
      <div className="ut-strip-axis" aria-hidden>
        {ticks.map((day) => (
          <span key={day} style={{ left: `${((day - 0.5) / days) * 100}%` }}>
            {day}
          </span>
        ))}
      </div>
      {(marks.length > 0 || bars.length > 0 || missing.length > 0) && (
        <ul className="ut-legend" aria-hidden>
          {marks.length > 0 && <li className="is-down">{t('Outage')}</li>}
          {bars.length > 0 && <li className="is-maint">{t('Maintenance')}</li>}
          {missing.length > 0 && <li className="is-missing">{t('No Data')}</li>}
        </ul>
      )}
    </section>
  )
}
