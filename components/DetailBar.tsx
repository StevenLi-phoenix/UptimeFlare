import { MonitorState, MonitorTarget } from '@/types/config'
import { getColor } from '@/util/color'
import { Box, Tooltip, Modal } from '@mantine/core'
import { useResizeObserver } from '@mantine/hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { daySpans } from '@/util/days'
import DayBand from './DayBand'
import { IconAlertTriangle, IconClock, IconWifiOff } from '@tabler/icons-react'
const moment = require('moment')
require('moment-precise-range-plugin')

export default function DetailBar({
  monitor,
  state,
}: {
  monitor: MonitorTarget
  state: MonitorState
}) {
  const { t } = useTranslation('common')
  const [barRef, barRect] = useResizeObserver()
  const [modalOpened, setModalOpened] = useState(false)
  const [modalTitle, setModalTitle] = useState('')
  const [modelContent, setModelContent] = useState(<div />)

  const overlapLen = (x1: number, x2: number, y1: number, y2: number) => {
    return Math.max(0, Math.min(x2, y2) - Math.max(x1, y1))
  }

  const uptimePercentBars = []

  const currentTime = Math.round(Date.now() / 1000)
  const montiorStartTime = state.incident[monitor.id][0].start[0]

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  for (let i = 89; i >= 0; i--) {
    const dayStart = Math.round(todayStart.getTime() / 1000) - i * 86400
    const dayEnd = dayStart + 86400

    const dayMonitorTime = overlapLen(dayStart, dayEnd, montiorStartTime, currentTime)
    let dayDownTime = 0

    for (let incident of state.incident[monitor.id]) {
      const incidentStart = incident.start[0]
      const incidentEnd = incident.end ?? currentTime

      dayDownTime += overlapLen(dayStart, dayEnd, incidentStart, incidentEnd)
    }

    const spans = daySpans(state.incident[monitor.id], dayStart, currentTime)
    const band = (
      <DayBand
        dayStart={dayStart}
        from={Math.max(dayStart, montiorStartTime)}
        to={Math.min(dayEnd, currentTime)}
        spans={spans}
      />
    )
    const clock = (time: number) =>
      new Date(time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const incidentReasons = spans.map(
      (span) => `[${clock(span.from)}-${clock(span.to)}] ${span.error}`
    )

    const dayPercent = (((dayMonitorTime - dayDownTime) / dayMonitorTime) * 100).toPrecision(4)

    uptimePercentBars.push(
      <Tooltip
        multiline
        key={i}
        events={{ hover: true, focus: false, touch: true }}
        label={
          Number.isNaN(Number(dayPercent)) ? (
            <span className="ut-tip" aria-label={t('No Data')}>
              <IconWifiOff aria-hidden />
              {new Date(dayStart * 1000).toLocaleDateString()}
            </span>
          ) : (
            <>
              <div>
                <b>{dayPercent}%</b> · {new Date(dayStart * 1000).toLocaleDateString()}
              </div>
              {dayDownTime > 0 && (
                <div
                  className="ut-tip"
                  aria-label={t('Down for', {
                    duration: moment.preciseDiff(moment(0), moment(dayDownTime * 1000)),
                  })}
                >
                  <IconClock aria-hidden />
                  {moment.preciseDiff(moment(0), moment(dayDownTime * 1000))}
                </div>
              )}
              {band}
            </>
          )
        }
      >
        <div
          className={dayDownTime > 0 ? 'ut-bar ut-bar-clickable' : 'ut-bar'}
          style={{ background: getColor(dayPercent, false) }}
          onClick={() => {
            if (dayDownTime > 0) {
              setModalTitle(`${monitor.name} · ${new Date(dayStart * 1000).toLocaleDateString()}`)
              setModelContent(
                <>
                  {band}
                  {incidentReasons.map((reason, index) => (
                    <div key={index}>{reason}</div>
                  ))}
                </>
              )
              setModalOpened(true)
            }
          }}
        />
      </Tooltip>
    )
  }

  return (
    <>
      <Modal
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        title={
          <span className="ut-tip">
            <IconAlertTriangle className="ut-down" aria-hidden />
            {modalTitle}
          </span>
        }
        size={'40em'}
      >
        {modelContent}
      </Modal>
      <Box className="ut-bars" visibleFrom="540" ref={barRef}>
        {uptimePercentBars.slice(Math.floor(Math.max(9 * 90 - barRect.width, 0) / 9), 90)}
      </Box>
    </>
  )
}
