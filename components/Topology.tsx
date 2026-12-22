// The live map of the platform: visitor → Cloudflare → the droplet, the Workers, the sites.
// Positions come from util/topology.ts; this file only draws them.
import { memo, useEffect, useState } from 'react'
import { useResizeObserver } from '@mantine/hooks'
import {
  IconBrowser,
  IconCloud,
  IconCloudComputing,
  IconDeviceLaptop,
  IconExclamationMark,
  IconStack2,
  IconTool,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { MonitorState } from '@/types/config'
import { pageConfig } from '@/uptime.config'
import { buildGroups, Link, layoutTopology, NodeStatus, PlacedNode } from '@/util/topology'
import { STATUS_WORD, statusOf } from '@/util/status'
import { focusMonitor } from '@/util/focus'
import MonitorIcon from './MonitorIcon'

export type MapMonitor = { id: string; name: string; tooltip?: string; host?: boolean }

/** Seconds without new data after which the page stops claiming anything flows. */
const STALE_AFTER = 300

function useStale(lastUpdate: number) {
  const read = () => Date.now() / 1000 - lastUpdate > STALE_AFTER
  const [stale, setStale] = useState(read)
  useEffect(() => {
    setStale(read())
    const timer = setInterval(() => setStale(read()), 5000)
    return () => clearInterval(timer)
  }, [lastUpdate])
  return stale
}

/** Nothing moves in a tab nobody looks at. */
function useHidden() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const change = () => setHidden(document.visibilityState === 'hidden')
    change()
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  return hidden
}

function Line({ link }: { link: Link }) {
  const down = link.x1 === link.x2
  const length = down ? link.y2 - link.y1 : Math.abs(link.x2 - link.x1)
  return (
    <span
      className={`ut-link ut-link-${down ? 'v' : link.x2 < link.x1 ? 'back' : 'h'} is-${
        link.state
      }`}
      style={{
        left: Math.min(link.x1, link.x2) - (down ? 4 : 0),
        top: link.y1 - (down ? 0 : 4),
        [down ? 'height' : 'width']: length,
      }}
    >
      {link.state === 'flow' && <i style={{ animationDelay: `${(link.depth * 0.22) % 2.4}s` }} />}
    </span>
  )
}

function Badge({ status }: { status: NodeStatus }) {
  if (status === 'down') return <IconExclamationMark className="ut-node-badge" aria-hidden />
  if (status === 'maint') return <IconTool className="ut-node-badge" aria-hidden />
  return null
}

function Topology({ monitors, state }: { monitors: MapMonitor[]; state: MonitorState }) {
  const { t } = useTranslation('common')
  const [ref, rect] = useResizeObserver()
  const stale = useStale(state.lastUpdate)
  const hidden = useHidden()

  const byId = new Map(monitors.map((m) => [m.id, m]))
  const status: Record<string, NodeStatus> = {}
  monitors.forEach((m) => (status[m.id] = statusOf(state, m.id)))
  const groups = buildGroups(monitors, pageConfig.group)
  const width = Math.floor(rect.width)
  const layout = width > 0 ? layoutTopology(groups, status, width, { stale }) : null

  const node = (n: PlacedNode) => {
    const style = { left: n.x, top: n.y, width: n.w, height: n.h }
    const monitor = n.id ? byId.get(n.id) : undefined
    // as the list counts: the host is one of its group, and only "down" is not operational
    const members = n.group ? [...(n.group.hostId ? [n.group.hostId] : []), ...n.group.ids] : []
    const up = members.filter((id) => status[id] !== 'down').length

    let name: string
    let icon: JSX.Element
    if (n.kind === 'visitor') {
      name = t('Visitors')
      icon = <IconDeviceLaptop aria-hidden stroke={1.8} />
    } else if (n.kind === 'edge') {
      name = 'Cloudflare'
      icon = <IconCloud aria-hidden stroke={1.8} />
    } else if (monitor) {
      name = monitor.name
      icon = <MonitorIcon id={monitor.id} />
    } else {
      const kind = n.group!.kind
      name =
        kind === 'workers' ? 'Workers' : kind === 'sites' ? t('Sites') : n.group!.key || t('Other')
      const Icon =
        kind === 'workers' ? IconCloudComputing : kind === 'sites' ? IconBrowser : IconStack2
      icon = <Icon aria-hidden stroke={1.8} />
    }

    const own = monitor ? status[monitor.id] : undefined
    const count = n.kind === 'group' && members.length > 0 && (
      <small
        className={up < members.length ? 'ut-node-count is-short' : 'ut-node-count'}
        title={`${up}/${members.length} ${t('Operational')}`}
      >
        {up}/{members.length}
      </small>
    )
    const body = (
      <>
        <span className="ut-node-icon">
          {icon}
          {own && <Badge status={own} />}
        </span>
        <span className="ut-node-text">
          <span>{name}</span>
          {count}
        </span>
      </>
    )
    const className = `ut-node ut-node-${n.kind}${own ? ` is-${own}` : ''}${n.dim ? ' is-dim' : ''}`

    if (!monitor)
      return (
        <div key={n.key} className={className} style={style}>
          {body}
        </div>
      )
    const word = t(STATUS_WORD[own!])
    return (
      <button
        key={n.key}
        type="button"
        className={className}
        style={style}
        title={[monitor.tooltip, word].filter(Boolean).join('\n')}
        aria-label={`${monitor.name}: ${word}`}
        onClick={() => focusMonitor(monitor.id)}
      >
        {body}
      </button>
    )
  }

  return (
    <section
      className={`lt-card ut-map${hidden ? ' is-paused' : ''}${stale ? ' is-stale' : ''}`}
      aria-label={t('Platform map')}
    >
      <div ref={ref} className="ut-map-canvas" style={{ height: layout?.height ?? 360 }}>
        {layout && (
          <>
            {layout.zones.map((zone) => (
              <span
                key={zone.key}
                className="ut-zone"
                aria-hidden
                style={{ left: zone.x, top: zone.y, width: zone.w, height: zone.h }}
              />
            ))}
            <span aria-hidden>
              {layout.links.map((link) => (
                <Line key={link.key} link={link} />
              ))}
            </span>
            {layout.nodes.map(node)}
            {/* one pass down the map each time new data arrives */}
            <span key={state.lastUpdate} className="ut-sweep" aria-hidden />
          </>
        )}
      </div>
    </section>
  )
}

export default memo(Topology)
