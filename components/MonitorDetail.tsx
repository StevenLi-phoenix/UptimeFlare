import { Tooltip } from '@mantine/core'
import { MonitorState, MonitorTarget } from '@/types/config'
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCircleCheck,
  IconWifiOff,
} from '@tabler/icons-react'
import { spark } from '@/util/visual'
import { Draw } from './Visual'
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
        <p className="ut-nodata">
          <IconWifiOff aria-hidden />
          {t('No data available')}
        </p>
      </div>
    )

  const isDown = state.incident[monitor.id].slice(-1)[0].end === null
  let statusIcon = isDown ? (
    <IconAlertCircle className="ut-down ut-pulse" role="img" aria-label="Down" />
  ) : (
    <IconCircleCheck className="ut-up" role="img" aria-label={t('Operational')} />
  )

  // Hide real status icon if monitor is in maintenance
  const now = new Date()
  const hasMaintenance = maintenances
    .filter((m) => now >= new Date(m.start) && (!m.end || now <= new Date(m.end)))
    .find((maintenance) => maintenance.monitors?.includes(monitor.id))
  if (hasMaintenance)
    statusIcon = (
      <IconAlertTriangle
        className="ut-maint ut-pulse"
        role="img"
        aria-label={t('Scheduled Maintenance')}
      />
    )

  let totalTime = Date.now() / 1000 - state.incident[monitor.id][0].start[0]
  let downTime = 0
  for (let incident of state.incident[monitor.id]) {
    downTime += (incident.end ?? Date.now() / 1000) - incident.start[0]
  }

  const uptimePercent = (((totalTime - downTime) / totalTime) * 100).toPrecision(4)

  // Every third point is enough for a 64px line
  const trend = state.latency[monitor.id]
    .filter((_, i, all) => (all.length - 1 - i) % 3 === 0)
    .map((point) => point.ping)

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
          <span
            className="ut-percent"
            style={{ color: getColor(uptimePercent, true) }}
            title={t('Overall', { percent: uptimePercent })}
            aria-label={t('Overall', { percent: uptimePercent })}
          >
            {uptimePercent}%
          </span>
          {monitor.hideLatencyChart ? (
            <span className="ut-spark-space" />
          ) : (
            // the latency trend is the button that opens the full chart
            <button
              type="button"
              className="ut-spark"
              aria-label={t('Response times')}
              title={t('Response times')}
              aria-expanded={chartOpened}
              onClick={() => setChartOpened(!chartOpened)}
            >
              <Draw html={spark(trend, { width: 64, height: 24 })} />
              <span>{trend[trend.length - 1]}ms</span>
            </button>
          )}
        </span>
      </div>

      <DetailBar monitor={monitor} state={state} />
      {!monitor.hideLatencyChart && chartOpened && <DetailChart monitor={monitor} state={state} />}
    </div>
  )
}
