import { MonitorState } from '@/types/config'
import { maintenances } from '@/uptime.config'
import type { NodeStatus } from './topology'

/** Now, per monitor: maintenance hides up and down, as in the monitor list. */
export function statusOf(state: MonitorState, id: string, now = new Date()): NodeStatus {
  const incidents = state.incident[id]
  if (!incidents?.length || !state.latency[id]) return 'unknown'
  const maintained = maintenances.some(
    (m) =>
      now >= new Date(m.start) && (!m.end || now <= new Date(m.end)) && m.monitors?.includes(id)
  )
  if (maintained) return 'maint'
  return incidents[incidents.length - 1].end === null ? 'down' : 'up'
}

export const STATUS_WORD: Record<NodeStatus, string> = {
  up: 'Operational',
  down: 'Down',
  maint: 'Scheduled Maintenance',
  unknown: 'No Data',
}
