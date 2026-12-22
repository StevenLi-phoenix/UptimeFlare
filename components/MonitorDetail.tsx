import { MonitorState, MonitorTarget } from '@/types/config'
import { IconExclamationMark, IconTool, IconWifiOff } from '@tabler/icons-react'
import MonitorIcon from './MonitorIcon'
import UptimeRing from './UptimeRing'
import { uptimeText } from '@/util/uptime'
import { STATUS_WORD, statusOf } from '@/util/status'
import { spark } from '@/util/visual'
import { Draw } from './Visual'
import DetailChart from './DetailChart'
import DetailBar from './DetailBar'
import { getColor } from '@/util/color'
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

  // The monitor's own picture, coloured by its state (maintenance hides up and down)
  const status = statusOf(state, monitor.id)
  const word = t(STATUS_WORD[status])
  const tile = (
    <span
      className={`ut-tile is-${status}`}
      role="img"
      title={[monitor.tooltip, word].filter(Boolean).join('\n')}
      aria-label={[word, monitor.tooltip].filter(Boolean).join('. ')}
    >
      <MonitorIcon id={monitor.id} />
      {status === 'down' && <IconExclamationMark className="ut-node-badge" aria-hidden />}
      {status === 'maint' && <IconTool className="ut-node-badge" aria-hidden />}
    </span>
  )

  if (!state.latency[monitor.id])
    return (
      <div className="ut-monitor">
        <div className="ut-monitor-head">
          <span className="ut-name">
            {tile}
            {monitor.name}
          </span>
        </div>
        <p className="ut-nodata">
          <IconWifiOff aria-hidden />
          {t('No data available')}
        </p>
      </div>
    )

  let totalTime = Date.now() / 1000 - state.incident[monitor.id][0].start[0]
  let downTime = 0
  for (let incident of state.incident[monitor.id]) {
    downTime += (incident.end ?? Date.now() / 1000) - incident.start[0]
  }

  const uptimePercent = uptimeText(totalTime, downTime)

  // Every third point is enough for a 64px line
  const trend = state.latency[monitor.id]
    .filter((_, i, all) => (all.length - 1 - i) % 3 === 0)
    .map((point) => point.ping)

  // Conditionally render monitor name with or without hyperlink based on monitor.url presence
  const monitorNameElement = (
    <span className="ut-name">
      {tile}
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
    <div className={`ut-monitor${status === 'down' ? ' ut-monitor-down' : ''}`}>
      <div className="ut-monitor-head">
        {monitorNameElement}

        <span className="ut-monitor-end">
          <span
            className="ut-percent"
            style={{ color: getColor(uptimePercent, true) }}
            title={t('Overall', { percent: uptimePercent })}
            aria-label={t('Overall', { percent: uptimePercent })}
          >
            <UptimeRing percent={Number(uptimePercent)} />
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
