import { MonitorState, MonitorTarget } from '@/types/config'
import { Accordion } from '@mantine/core'
import { IconAlertCircle, IconCircleCheck } from '@tabler/icons-react'
import MonitorDetail from './MonitorDetail'
import { pageConfig } from '@/uptime.config'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FOCUS_EVENT, reveal, rowId, whenSettled } from '@/util/focus'

function countDownCount(state: MonitorState, ids: string[]) {
  let downCount = 0
  for (let id of ids) {
    if (state.incident[id] === undefined || state.incident[id].length === 0) {
      continue
    }

    if (state.incident[id].slice(-1)[0].end === null) {
      downCount++
    }
  }
  return downCount
}

// Healthy has no hue; only trouble is coloured
function getStatusTone(state: MonitorState, ids: string[]) {
  let downCount = countDownCount(state, ids)
  if (downCount === 0) {
    return ''
  } else if (downCount === ids.length) {
    return 'lt-badge-red'
  } else {
    return 'lt-badge-amber'
  }
}

function GroupCount({
  tone,
  up,
  total,
  label,
}: {
  tone: string
  up: number
  total: number
  label: string
}) {
  const text = `${up}/${total} ${label}`
  const Icon = tone ? IconAlertCircle : IconCircleCheck
  return (
    <span className={`lt-badge ${tone}`} title={text} aria-label={text}>
      <Icon aria-hidden />
      {up}/{total}
    </span>
  )
}

export default function MonitorList({
  monitors,
  state,
}: {
  monitors: MonitorTarget[]
  state: MonitorState
}) {
  const { t } = useTranslation('common')
  const group = pageConfig.group
  const groupedMonitor = group && Object.keys(group).length > 0
  let content

  // Load expanded groups from localStorage
  const savedExpandedGroups = localStorage.getItem('expandedGroups')
  const expandedInitial = savedExpandedGroups
    ? JSON.parse(savedExpandedGroups)
    : Object.keys(group || {})
  const [expandedGroups, setExpandedGroups] = useState<string[]>(expandedInitial)
  useEffect(() => {
    localStorage.setItem('expandedGroups', JSON.stringify(expandedGroups))
  }, [expandedGroups])

  // The map and the chips point here: open the monitor's group, then show its row
  const [target, setTarget] = useState<{ id: string } | null>(null)
  useEffect(() => {
    const show = (event: Event) => setTarget({ id: (event as CustomEvent<string>).detail })
    window.addEventListener(FOCUS_EVENT, show)
    return () => window.removeEventListener(FOCUS_EVENT, show)
  }, [])
  useEffect(() => {
    if (!target) return
    const owner = Object.keys(group || {}).find((name) => group![name].includes(target.id))
    if (owner !== undefined && !expandedGroups.includes(owner))
      setExpandedGroups((open) => [...open, owner])
    const row = document.getElementById(rowId(target.id))
    if (row) return whenSettled(row, () => reveal(row))
  }, [target])

  if (groupedMonitor) {
    // Grouped monitors
    content = (
      <Accordion
        multiple
        defaultValue={Object.keys(group)}
        variant="separated"
        className="ut-groups"
        value={expandedGroups}
        onChange={(values) => setExpandedGroups(values)}
      >
        {Object.keys(group).map((groupName) => (
          <Accordion.Item key={groupName} value={groupName}>
            <Accordion.Control>
              <div className="ut-group-head">
                <div>{groupName}</div>
                <GroupCount
                  tone={getStatusTone(state, group[groupName])}
                  up={group[groupName].length - countDownCount(state, group[groupName])}
                  total={group[groupName].length}
                  label={t('Operational')}
                />
              </div>
            </Accordion.Control>
            <Accordion.Panel>
              {monitors
                .filter((monitor) => group[groupName].includes(monitor.id))
                .sort((a, b) => group[groupName].indexOf(a.id) - group[groupName].indexOf(b.id))
                .map((monitor) => (
                  <div key={monitor.id} id={rowId(monitor.id)} tabIndex={-1}>
                    <MonitorDetail monitor={monitor} state={state} />
                  </div>
                ))}
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
    )
  } else {
    // Ungrouped monitors
    content = (
      <div className="lt-card ut-rows">
        {monitors.map((monitor) => (
          <div key={monitor.id} id={rowId(monitor.id)} tabIndex={-1}>
            <MonitorDetail monitor={monitor} state={state} />
          </div>
        ))}
      </div>
    )
  }

  return <div className="ut-col">{content}</div>
}
