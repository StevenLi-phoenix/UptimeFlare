// The month as a strip: a bar per day for how long something was down (amber when only brief ones,
// red otherwise), maintenance bars under it, a line where now is, hatching where nothing was
// recorded. A bar scrolls to its card.
import { useTranslation } from 'react-i18next'
import { MaintenanceConfig } from '@/types/config'
import { monthBars, monthRange, nowOnMonth } from '@/util/month'
import { BRIEF, DayBar } from '@/util/outages'
import { duration, shortTime } from './Visual'

export const eventId = (index: number) => `ut-event-${index}`

const ROW = 28
/** Height of the day bars. */
const BARS = 52

/** `index`: which card to show. */
export type TimelineDay = DayBar & { index: number }
export type TimelineMaintenance = Pick<MaintenanceConfig, 'title' | 'start' | 'end'> & {
  index: number
}

export default function MonthTimeline({
  month,
  days,
  maintenance,
  names,
  missing,
  onPick,
}: {
  month: string
  days: TimelineDay[]
  maintenance: TimelineMaintenance[]
  names: Record<string, string>
  missing: [number, number][]
  /** Gets the `index` of what was clicked. */
  onPick: (index: number) => void
}) {
  const { t } = useTranslation('common')
  const now = Date.now()
  const [first, next] = monthRange(month)

  const bars = monthBars(maintenance, month, now)
  const rows = Math.max(0, ...bars.map((bar) => bar.row + 1))
  const top = days.length ? BARS : 0
  const height = Math.max(ROW + 12, top + (rows ? rows * ROW + 12 : 0))

  const today = nowOnMonth(month, now)
  const length = Math.round((next - first) / 86400000)
  const at = (day: number) => `${((day - 1) / length) * 100}%`
  const weekend = (day: number) => [0, 6].includes(new Date(new Date(first).setDate(day)).getDay())
  const ticks = [1, 8, 15, 22, length]
  // a bar is at least a finger wide, and never leaves the strip
  const place = (from: number, to: number, row: number) => ({
    left: `min(${from * 100}%, 100% - 24px)`,
    width: `${(to - from) * 100}%`,
    top: row + 6,
  })

  return (
    <section className="lt-card ut-month-strip" aria-label={t('Timeline')}>
      <div className="ut-strip" style={{ height }}>
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={weekend(i + 1) ? 'ut-strip-day is-weekend' : 'ut-strip-day'}
            style={{ left: at(i + 1), width: `${100 / length}%` }}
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
        {days.map((day) => {
          const label = [
            new Date(day.day * 1000).toLocaleDateString(),
            `${t('Outage')}${day.count > 1 ? ` × ${day.count}` : ''} · ${duration(day.seconds)}`,
            day.names.map((id) => names[id] ?? id).join(', '),
          ].join('\n')
          return (
            <button
              key={day.day}
              type="button"
              className={`ut-day-bar${day.brief ? ' is-brief' : ''}`}
              style={{
                left: at(new Date(day.day * 1000).getDate()),
                width: `${100 / length}%`,
                height: BARS,
              }}
              title={label}
              aria-label={label}
              onClick={() => onPick(day.index)}
            >
              <span style={{ height: `${day.height * 100}%` }} aria-hidden>
                {day.ongoing && <i className="lt-live ut-live-down" />}
              </span>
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
          <span key={day} style={{ left: `${((day - 0.5) / length) * 100}%` }}>
            {day}
          </span>
        ))}
      </div>
      {(days.length > 0 || bars.length > 0 || missing.length > 0) && (
        <ul className="ut-legend" aria-hidden>
          {days.some((day) => !day.brief) && <li className="is-down">{t('Outage')}</li>}
          {days.some((day) => day.brief) && <li className="is-brief">≤ {duration(BRIEF)}</li>}
          {bars.length > 0 && <li className="is-maint">{t('Maintenance')}</li>}
          {missing.length > 0 && <li className="is-missing">{t('No Data')}</li>}
        </ul>
      )}
    </section>
  )
}
