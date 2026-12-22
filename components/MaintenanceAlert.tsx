import { Alert } from '@mantine/core'
import {
  IconAlertTriangle,
  IconCalendarTime,
  IconCircleCheck,
  IconClock,
  IconHourglass,
  IconInfinity,
  IconServer,
} from '@tabler/icons-react'
import { duration, shortTime } from './Visual'
import MonitorIcon from './MonitorIcon'
import { MaintenanceConfig, MonitorTarget } from '@/types/config'
import { pageConfig } from '@/uptime.config'
import { useTranslation } from 'react-i18next'

export default function MaintenanceAlert({
  maintenance,
  style,
  upcoming = false,
}: {
  maintenance: Omit<MaintenanceConfig, 'monitors'> & { monitors?: (MonitorTarget | undefined)[] }
  style?: React.CSSProperties
  upcoming?: boolean
}) {
  const { t } = useTranslation('common')

  // Where the event is in time: the icon, the bar between start and end, and the countdown
  const now = Date.now()
  const start = new Date(maintenance.start).getTime()
  const end = maintenance.end ? new Date(maintenance.end).getTime() : null
  const phase = now < start ? 'next' : end !== null && now > end ? 'done' : 'live'
  const filled =
    phase === 'next'
      ? 0
      : phase === 'done'
      ? 100
      : end
      ? ((now - start) / (end - start)) * 100
      : 100
  const count =
    phase === 'next'
      ? start - now
      : phase === 'done'
      ? end! - start
      : end !== null
      ? end - now
      : now - start

  const startLabel = `${upcoming ? t('Scheduled for') : t('From')} ${new Date(
    start
  ).toLocaleString()}`
  const endLabel = `${upcoming ? t('Expected end') : t('To')} ${
    end !== null ? new Date(end).toLocaleString() : t('Until further notice')
  }`

  return (
    <Alert
      className="ut-alert"
      icon={
        phase === 'next' ? (
          <IconCalendarTime role="img" aria-label={t('Upcoming')} />
        ) : phase === 'done' ? (
          <IconCircleCheck />
        ) : (
          <IconAlertTriangle />
        )
      }
      title={
        <>
          {maintenance.title || t('Scheduled Maintenance')}
          {phase === 'live' && <span className="lt-live ut-live-now" aria-hidden />}
        </>
      }
      color={
        upcoming ? pageConfig.maintenances?.upcomingColor ?? 'gray' : maintenance.color || 'yellow'
      }
      withCloseButton={false}
      style={style}
    >
      <div className="ut-when">
        <span title={startLabel} aria-label={startLabel}>
          {shortTime(start)}
        </span>
        <span className="ut-track" aria-hidden>
          <i style={{ width: `${filled}%` }} />
        </span>
        <span title={endLabel} aria-label={endLabel}>
          {end !== null ? shortTime(end) : <IconInfinity aria-hidden />}
        </span>
        <span className="ut-count">
          {phase === 'next' ? <IconClock aria-hidden /> : <IconHourglass aria-hidden />}
          {duration(count / 1000)}
        </span>
      </div>

      <p className="ut-alert-body">{maintenance.body}</p>
      {maintenance.monitors && maintenance.monitors.length > 0 && (
        <div className="ut-affected">
          <IconServer role="img" aria-label={t('Affected components')} />
          {maintenance.monitors.map((comp, compIdx) => (
            <span className="lt-badge" key={compIdx}>
              {comp && <MonitorIcon id={comp.id} />}
              {comp?.name ?? t('MONITOR ID NOT FOUND')}
            </span>
          ))}
        </div>
      )}
    </Alert>
  )
}
