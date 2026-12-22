import { MaintenanceConfig, MonitorState, MonitorTarget } from '@/types/config'
import { Collapse } from '@mantine/core'
import {
  IconCalendarTime,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconServer,
} from '@tabler/icons-react'
import { flow, scene } from '@/util/visual'
import { Draw, duration } from './Visual'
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
  state: MonitorState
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

  const total = state.overallUp + state.overallDown
  const downMonitors = monitors.filter((m) => state.incident[m.id]?.slice(-1)[0]?.end === null)
  const updated = t('Last updated on', {
    date: new Date(state.lastUpdate * 1000).toLocaleString(),
    seconds: currentTime - state.lastUpdate,
  })

  // The state as a drawing: a check, a broken line to the server, or lost contact
  let drawing: string
  if (total === 0) {
    drawing = scene('clock', { tone: 'warn', motion: 'beat', label: statusString })
  } else if (state.overallDown > 0) {
    const nodes = [
      { icon: 'globe' as const, text: '' },
      { icon: 'server' as const, text: '', tone: tone as 'warn' | 'bad' },
    ]
    drawing = flow(statusString, nodes, ['off'])
  } else if (stale) {
    drawing = scene('wifiOff', { tone: 'warn', label: updated })
  } else {
    drawing = scene('check', { tone: 'ok', label: statusString })
  }

  const upcomingLabel = `${t('upcoming maintenance', { count: upcomingMaintenances.length })} ${
    expandUpcoming ? t('Hide') : t('Show')
  }`

  return (
    <div className="ut-col ut-stack">
      <div className={`lt-hero lt-hero-${tone} ut-hero`} title={statusString}>
        <h1 className="ut-sr">{statusString}</h1>
        <Draw className="ut-hero-draw" html={drawing} />
        {total > 0 && (
          <p className="ut-figure" aria-hidden>
            <IconServer />
            <b>{state.overallUp}</b>
            <small>/{total}</small>
          </p>
        )}
        <p className={`ut-meta${stale ? ' ut-stale' : ''}`} title={updated} aria-label={updated}>
          {stale ? <IconClock aria-hidden /> : <span className="lt-live" aria-hidden />}
          <span aria-hidden>{duration(currentTime - state.lastUpdate)}</span>
        </p>
        {downMonitors.length > 0 && (
          <ul className="ut-down-list">
            {downMonitors.slice(0, 6).map((m) => (
              <li key={m.id}>
                <span className="lt-live ut-live-bad" aria-hidden />
                {m.name}
              </li>
            ))}
            {downMonitors.length > 6 && (
              <li
                title={downMonitors
                  .slice(6)
                  .map((m) => m.name)
                  .join(', ')}
              >
                +{downMonitors.length - 6}
              </li>
            )}
          </ul>
        )}
      </div>

      {/* Upcoming Maintenance */}
      {upcomingMaintenances.length > 0 && (
        <div>
          <button
            type="button"
            className="ut-pill"
            aria-label={upcomingLabel}
            title={upcomingLabel}
            aria-expanded={expandUpcoming}
            onClick={() => setExpandUpcoming(!expandUpcoming)}
          >
            <IconCalendarTime aria-hidden />
            {upcomingMaintenances.length}
            {expandUpcoming ? <IconChevronUp aria-hidden /> : <IconChevronDown aria-hidden />}
          </button>

          <Collapse in={expandUpcoming}>
            <div className="ut-stack ut-upcoming">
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
