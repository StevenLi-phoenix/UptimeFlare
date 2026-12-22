// The month as a strip: each event a bar from its start to its end, a line where now is.
// A bar scrolls to its card.
import { useTranslation } from 'react-i18next'
import { MaintenanceConfig } from '@/types/config'
import { monthBars, monthRange, nowOnMonth } from '@/util/month'
import { reveal } from '@/util/focus'
import { shortTime } from './Visual'

export const eventId = (index: number) => `ut-event-${index}`

const ROW = 28

export default function MonthTimeline({
  month,
  events,
}: {
  month: string
  /** In the order their cards are listed. */
  events: Pick<MaintenanceConfig, 'title' | 'start' | 'end'>[]
}) {
  const { t } = useTranslation('common')
  const now = Date.now()
  const bars = monthBars(events, month, now)
  const today = nowOnMonth(month, now)
  const [first, next] = monthRange(month)
  const days = Math.round((next - first) / 86400000)
  const rows = Math.max(1, ...bars.map((bar) => bar.row + 1))
  const at = (day: number) => `${((day - 1) / days) * 100}%`
  const weekend = (day: number) => [0, 6].includes(new Date(new Date(first).setDate(day)).getDay())
  const marked = [1, 8, 15, 22, days]

  return (
    <section className="lt-card ut-month-strip" aria-label={t('Timeline')}>
      <div className="ut-strip" style={{ height: rows * ROW + 12 }}>
        {Array.from({ length: days }, (_, i) => (
          <span
            key={i}
            className={weekend(i + 1) ? 'ut-strip-day is-weekend' : 'ut-strip-day'}
            style={{ left: at(i + 1), width: `${100 / days}%` }}
            aria-hidden
          />
        ))}
        {bars.map((bar) => {
          const event = events[bar.index]
          const label = [
            event.title || t('Scheduled Maintenance'),
            `${shortTime(event.start)} - ${
              event.end ? shortTime(event.end) : t('Until further notice')
            }`,
          ].join('\n')
          // a bar is at least a finger wide, and never leaves the strip
          const left = `min(${bar.from * 100}%, 100% - 24px)`
          return (
            <button
              key={bar.index}
              type="button"
              className={`ut-bar-event is-${bar.phase}`}
              style={{ left, width: `${(bar.to - bar.from) * 100}%`, top: bar.row * ROW + 6 }}
              title={label}
              aria-label={label}
              onClick={() => {
                const card = document.getElementById(eventId(bar.index))
                if (card) reveal(card)
              }}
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
        {marked.map((day) => (
          <span key={day} style={{ left: `${((day - 0.5) / days) * 100}%` }}>
            {day}
          </span>
        ))}
      </div>
    </section>
  )
}
