// One outage: what went down (icons and names), from when to when, for how long, and why.
import { IconAlertCircle, IconCircleCheck, IconHourglass } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { OutageGroup } from '@/util/outages'
import MonitorIcon from './MonitorIcon'
import { duration, shortTime } from './Visual'

const REASONS = 3

export default function OutageCard({
  outage,
  asOf,
  names,
}: {
  outage: OutageGroup
  /** Seconds: how far a still running outage is known to reach. */
  asOf: number
  names: Record<string, string>
}) {
  const { t } = useTranslation('common')
  const live = outage.end === null
  const length = (start: number, end: number | null) => duration((end ?? asOf) - start)
  const total = length(outage.start, outage.end)
  const more = outage.reasons.length - REASONS
  const Icon = live ? IconAlertCircle : IconCircleCheck

  return (
    <article className={`lt-card ut-outage${live ? ' is-live' : ''}`}>
      <div className="ut-outage-head">
        <Icon
          className="ut-outage-state"
          role="img"
          aria-label={live ? t('Ongoing') : t('Outage')}
        />
        <ul aria-label={t('Affected components')}>
          {outage.monitors.map((monitor) => {
            const own = length(monitor.start, monitor.end)
            return (
              <li key={monitor.id}>
                <MonitorIcon id={monitor.id} />
                {names[monitor.id] ?? monitor.id}
                {own !== total && <small>{own}</small>}
              </li>
            )
          })}
        </ul>
      </div>

      <div className="ut-when">
        <span title={new Date(outage.start * 1000).toLocaleString()}>
          {shortTime(outage.start * 1000)}
        </span>
        <span className="ut-track ut-track-down" aria-hidden>
          <i />
        </span>
        {outage.end === null ? (
          <span className="ut-ongoing">
            <i className="lt-live ut-live-down" aria-hidden />
            {t('Ongoing')}
          </span>
        ) : (
          <span title={new Date(outage.end * 1000).toLocaleString()}>
            {shortTime(outage.end * 1000)}
          </span>
        )}
        <span className="ut-count">
          <IconHourglass aria-hidden />
          {total}
        </span>
      </div>

      <ul className="ut-reasons">
        {outage.reasons.slice(0, REASONS).map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
        {more > 0 && <li>+{more}</li>}
      </ul>
    </article>
  )
}
