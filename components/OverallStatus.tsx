import { MaintenanceConfig, MonitorTarget } from '@/types/config'
import { Collapse } from '@mantine/core'
import { IconCircleCheck, IconAlertCircle, IconClock } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import MaintenanceAlert from './MaintenanceAlert'
import { pageConfig } from '@/uptime.config'
import { useTranslation } from 'react-i18next'

function useWindowVisibility() {
  const [isVisible, setIsVisible] = useState(true)
  useEffect(() => {
    const handleVisibilityChange = () => setIsVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])
  return isVisible
}

export default function OverallStatus({
  state,
  maintenances,
  monitors,
}: {
  state: { overallUp: number; overallDown: number; lastUpdate: number }
  maintenances: MaintenanceConfig[]
  monitors: MonitorTarget[]
}) {
  const { t } = useTranslation('common')
  let statusString = ''
  let tone = 'warn'
  if (state.overallUp === 0 && state.overallDown === 0) {
    statusString = t('No data yet')
  } else if (state.overallUp === 0) {
    statusString = t('All systems not operational')
    tone = 'bad'
  } else if (state.overallDown === 0) {
    statusString = t('All systems operational')
    tone = 'ok'
  } else {
    statusString = t('Some systems not operational', {
      down: state.overallDown,
      total: state.overallUp + state.overallDown,
    })
  }

  const [openTime] = useState(Math.round(Date.now() / 1000))
  const [currentTime, setCurrentTime] = useState(Math.round(Date.now() / 1000))
  const isWindowVisible = useWindowVisibility()
  const [expandUpcoming, setExpandUpcoming] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isWindowVisible) return
      if (currentTime - state.lastUpdate > 300 && currentTime - openTime > 30) {
        window.location.reload()
      }
      setCurrentTime(Math.round(Date.now() / 1000))
    }, 1000)
    return () => clearInterval(interval)
  })

  const now = new Date()

  const activeMaintenances: (Omit<MaintenanceConfig, 'monitors'> & {
    monitors?: MonitorTarget[]
  })[] = maintenances
    .filter((m) => now >= new Date(m.start) && (!m.end || now <= new Date(m.end)))
    .map((maintenance) => ({
      ...maintenance,
      monitors: maintenance.monitors?.map(
        (monitorId) => monitors.find((mon) => monitorId === mon.id)!
      ),
    }))

  const upcomingMaintenances: (Omit<MaintenanceConfig, 'monitors'> & {
    monitors?: (MonitorTarget | undefined)[]
  })[] = maintenances
    .filter((m) => now < new Date(m.start))
    .map((maintenance) => ({
      ...maintenance,
      monitors: maintenance.monitors?.map(
        (monitorId) => monitors.find((mon) => monitorId === mon.id)!
      ),
    }))

  // Old data must not read as all clear (same threshold as the reload above)
  const stale = currentTime - state.lastUpdate > 300
  if (stale && tone === 'ok') tone = 'warn'
  const StatusIcon = tone === 'ok' ? IconCircleCheck : IconAlertCircle

  return (
    <div className="ut-col ut-stack">
      <div className={`lt-hero lt-hero-${tone} ut-hero`}>
        <StatusIcon aria-hidden />
        <div>
          <h1>{statusString}</h1>
          <p className={stale ? 'ut-stale' : undefined}>
            {stale && <IconClock aria-hidden />}
            {t('Last updated on', {
              date: new Date(state.lastUpdate * 1000).toLocaleString(),
              seconds: currentTime - state.lastUpdate,
            })}
          </p>
        </div>
      </div>

      {/* Upcoming Maintenance */}
      {upcomingMaintenances.length > 0 && (
        <div>
          <p className="ut-upcoming">
            {t('upcoming maintenance', { count: upcomingMaintenances.length })}{' '}
            <button
              type="button"
              className="ut-link"
              aria-expanded={expandUpcoming}
              onClick={() => setExpandUpcoming(!expandUpcoming)}
            >
              {expandUpcoming ? t('Hide') : t('Show')}
            </button>
          </p>

          <Collapse in={expandUpcoming}>
            <div className="ut-stack">
              {upcomingMaintenances.map((maintenance, idx) => (
                <MaintenanceAlert key={`upcoming-${idx}`} maintenance={maintenance} upcoming />
              ))}
            </div>
          </Collapse>
        </div>
      )}

      {/* Active Maintenance */}
      {activeMaintenances.map((maintenance, idx) => (
        <MaintenanceAlert key={`active-${idx}`} maintenance={maintenance} />
      ))}
    </div>
  )
}
