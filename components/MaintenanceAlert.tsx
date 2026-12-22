import { Alert } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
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

  return (
    <Alert
      className="ut-alert"
      icon={<IconAlertTriangle />}
      title={(upcoming ? t('Upcoming') : '') + (maintenance.title || t('Scheduled Maintenance'))}
      color={
        upcoming ? pageConfig.maintenances?.upcomingColor ?? 'gray' : maintenance.color || 'yellow'
      }
      withCloseButton={false}
      style={style}
    >
      <p className="ut-when">
        <span>
          <b>{upcoming ? t('Scheduled for') : t('From')}</b>
          {new Date(maintenance.start).toLocaleString()}
        </span>
        <span>
          <b>{upcoming ? t('Expected end') : t('To')}</b>
          {maintenance.end ? new Date(maintenance.end).toLocaleString() : t('Until further notice')}
        </span>
      </p>

      <p className="ut-alert-body">{maintenance.body}</p>
      {maintenance.monitors && maintenance.monitors.length > 0 && (
        <div className="ut-affected">
          <b>{t('Affected components')}</b>
          {maintenance.monitors.map((comp, compIdx) => (
            <span className="lt-badge" key={compIdx}>
              {comp?.name ?? t('MONITOR ID NOT FOUND')}
            </span>
          ))}
        </div>
      )}
    </Alert>
  )
}
