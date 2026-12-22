// The brief outages of one day: what blinked and how often, at which hours, and for how long in all.
import { IconActivity, IconHourglass } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { BriefDay } from '@/util/outages'
import DayBand from './DayBand'
import MonitorIcon from './MonitorIcon'
import { duration } from './Visual'

const REASONS = 3

export default function BriefCard({
  brief,
  names,
}: {
  brief: BriefDay
  names: Record<string, string>
}) {
  const { t } = useTranslation('common')
  const more = brief.reasons.length - REASONS
  return (
    <article className="lt-card ut-outage ut-brief">
      <div className="ut-outage-head">
        <IconActivity className="ut-outage-state" role="img" aria-label={t('Outage')} />
        <ul aria-label={t('Affected components')}>
          {brief.monitors.map(({ id, count }) => (
            <li key={id}>
              <MonitorIcon id={id} />
              {names[id] ?? id}
              <small>× {count}</small>
            </li>
          ))}
        </ul>
      </div>

      <div className="ut-when">
        <span>
          {new Date(brief.day * 1000).toLocaleDateString([], { month: 'numeric', day: 'numeric' })}
        </span>
        <DayBand
          dayStart={brief.day}
          from={brief.day}
          to={brief.day}
          spans={brief.groups.map((group) => ({
            from: group.start,
            to: group.end!,
            error: group.reasons.join(', '),
          }))}
        />
        <span className="ut-count">
          <IconHourglass aria-hidden />
          {duration(brief.seconds)}
        </span>
      </div>

      <ul className="ut-reasons">
        {brief.reasons.slice(0, REASONS).map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
        {more > 0 && <li>+{more}</li>}
      </ul>
    </article>
  )
}
