import { Tooltip } from '@mantine/core'
import { MonitorState, MonitorTarget } from '@/types/config'
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconChartLine,
  IconCircleCheck,
} from '@tabler/icons-react'
import DetailChart from './DetailChart'
import DetailBar from './DetailBar'
import { getColor } from '@/util/color'
import { maintenances } from '@/uptime.config'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'

export default function MonitorDetail({
  monitor,
  state,
}: {
  monitor: MonitorTarget
  state: MonitorState
}) {
  const { t } = useTranslation('common')
  // The latency chart opens on demand; the single-monitor view (/#id) starts with it open
  const [chartOpened, setChartOpened] = useState(
    () => window.location.hash.substring(1) === monitor.id
  )

  if (!state.latency[monitor.id])
    return (
      <div className="ut-monitor">
        <div className="ut-monitor-head">
          <span className="ut-name">{monitor.name}</span>
        </div>
        <p className="ut-nodata">{t('No data available')}</p>
      </div>
    )

  const isDown = state.incident[monitor.id].slice(-1)[0].end === null
  let statusIcon = isDown ? (
    <IconAlertCircle className="ut-down" />
  ) : (
    <IconCircleCheck className="ut-up" />
  )

  // Hide real status icon if monitor is in maintenance
  const now = new Date()
  const hasMaintenance = maintenances
    .filter((m) => now >= new Date(m.start) && (!m.end || now <= new Date(m.end)))
    .find((maintenance) => maintenance.monitors?.includes(monitor.id))
  if (hasMaintenance) statusIcon = <IconAlertTriangle className="ut-maint" />

  let totalTime = Date.now() / 1000 - state.incident[monitor.id][0].start[0]
  let downTime = 0
  for (let incident of state.incident[monitor.id]) {
    downTime += (incident.end ?? Date.now() / 1000) - incident.start[0]
  }

  const uptimePercent = (((totalTime - downTime) / totalTime) * 100).toPrecision(4)

  // Conditionally render monitor name with or without hyperlink based on monitor.url presence
  const monitorNameElement = (
    <span className="ut-name">
      {statusIcon}
      {monitor.statusPageLink ? (
        <a href={monitor.statusPageLink} target="_blank">
          {monitor.name}
        </a>
      ) : (
        monitor.name
      )}
    </span>
  )

  return (
    <div className={`ut-monitor${isDown && !hasMaintenance ? ' ut-monitor-down' : ''}`}>
      <div className="ut-monitor-head">
        {monitor.tooltip ? (
          <Tooltip label={monitor.tooltip}>{monitorNameElement}</Tooltip>
        ) : (
          monitorNameElement
        )}

        <span className="ut-monitor-end">
          <span className="ut-percent" style={{ color: getColor(uptimePercent, true) }}>
            {t('Overall', { percent: uptimePercent })}
          </span>
          {monitor.hideLatencyChart ? (
            <span className="ut-icon-space" />
          ) : (
            <button
              type="button"
              className="lt-icon-btn"
              aria-label={t('Response times')}
              aria-expanded={chartOpened}
              onClick={() => setChartOpened(!chartOpened)}
            >
              <IconChartLine aria-hidden />
            </button>
          )}
        </span>
      </div>

      <DetailBar monitor={monitor} state={state} />
      {!monitor.hideLatencyChart && chartOpened && <DetailChart monitor={monitor} state={state} />}
    </div>
  )
}
