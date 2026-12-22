// The platform map as data: which monitor sits behind what, and where each box and line goes.
// Pure (no imports, no DOM) so `npm test` can run it; components/Topology.tsx only draws the result.
//
// The only relations drawn are the ones that hold: visitors reach every public hostname through
// Cloudflare, which serves it either from the phm droplet or from a Worker (api repo, docs/index.md,
// "公网入口"). Which monitors belong to which is the `group` in uptime.config.ts.

export type NodeStatus = 'up' | 'down' | 'maint' | 'unknown'
export type LinkState = 'flow' | 'down' | 'maint' | 'idle'
export type GroupKind = 'host' | 'workers' | 'sites' | 'other'

export interface TopoGroup {
  key: string
  kind: GroupKind
  /** The monitor of the machine the others run on; it heads the group. */
  hostId?: string
  ids: string[]
}

export interface PlacedNode {
  key: string
  kind: 'visitor' | 'edge' | 'group' | 'leaf'
  /** Monitor id (leaves, and a group headed by its host). */
  id?: string
  group?: TopoGroup
  x: number
  y: number
  w: number
  h: number
  /** Behind a host that is down. */
  dim: boolean
}

/** A horizontal or vertical line from (x1,y1) to (x2,y2), in the direction requests travel. */
export interface Link {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  state: LinkState
  /** Steps from the visitor, so the moving dots leave one after another. */
  depth: number
}

export interface Zone {
  key: string
  x: number
  y: number
  w: number
  h: number
}

export interface TopoLayout {
  mode: 'wide' | 'narrow'
  height: number
  nodes: PlacedNode[]
  links: Link[]
  /** Areas that are shaded because the host they sit on is down. */
  zones: Zone[]
}

/** Icon box of the visitor, edge and group heads; its centre is where lines start. */
export const HEAD = 40
/** Height of one monitor row (a touch target). */
export const ROW = 44
const WIDE_FROM = 600
const LANE_MIN_WIDE = 200
const LANE_MAX_WIDE = 260
const LANE_MIN_NARROW = 128

/**
 * Groups of the config, in its order. A group holding the monitor flagged `host` is that machine;
 * monitors no group lists still appear, in a last group.
 */
export function buildGroups(
  monitors: readonly { id: string; host?: boolean }[],
  groups: Record<string, string[]> | undefined
): TopoGroup[] {
  const known = new Set(monitors.map((m) => m.id))
  const listed = new Set<string>()
  const result: TopoGroup[] = []
  for (const [key, members] of Object.entries(groups ?? {})) {
    const ids = members.filter((id) => known.has(id) && !listed.has(id))
    ids.forEach((id) => listed.add(id))
    if (ids.length === 0) continue
    const hostId = ids.find((id) => monitors.some((m) => m.id === id && m.host))
    // blog and resume are listed as "Pages" but are served by Workers: they are drawn as sites
    const kind: GroupKind = hostId
      ? 'host'
      : /pages|site/i.test(key)
      ? 'sites'
      : /worker/i.test(key)
      ? 'workers'
      : 'other'
    result.push({ key, kind, hostId, ids: ids.filter((id) => id !== hostId) })
  }
  const rest = monitors.filter((m) => !listed.has(m.id))
  if (rest.length > 0) {
    const hostId = rest.find((m) => m.host)?.id
    result.push({
      key: '',
      kind: hostId ? 'host' : 'other',
      hostId,
      ids: rest.map((m) => m.id).filter((id) => id !== hostId),
    })
  }
  return result
}

/** What a line leading to these monitors shows. */
export function linkState(statuses: readonly NodeStatus[]): LinkState {
  if (statuses.includes('up')) return 'flow'
  if (statuses.includes('down')) return 'down'
  if (statuses.includes('maint')) return 'maint'
  return 'idle'
}

const fromStates = (states: readonly LinkState[]): LinkState =>
  states.includes('flow')
    ? 'flow'
    : states.includes('down')
    ? 'down'
    : states.includes('maint')
    ? 'maint'
    : 'idle'

/** Give the group with the tallest column another one until the lanes are used up. */
export function shareLanes(counts: readonly number[], budget: number): number[] {
  const lanes = counts.map(() => 1)
  for (let used = lanes.length; used < budget; used++) {
    let pick = -1
    let tallest = 1
    counts.forEach((count, i) => {
      const rows = Math.ceil(count / lanes[i])
      if (rows > tallest) [pick, tallest] = [i, rows]
    })
    if (pick < 0) break
    lanes[pick]++
  }
  return lanes
}

/** Split into `lanes` columns, filled top to bottom. */
function columns<T>(items: readonly T[], lanes: number): T[][] {
  const rows = Math.ceil(items.length / lanes)
  return Array.from({ length: lanes }, (_, i) => items.slice(i * rows, (i + 1) * rows)).filter(
    (column) => column.length > 0
  )
}

export function layoutTopology(
  groups: readonly TopoGroup[],
  status: Record<string, NodeStatus>,
  width: number,
  options: { stale?: boolean } = {}
): TopoLayout {
  const nodes: PlacedNode[] = []
  const links: Link[] = []
  const zones: Zone[] = []
  const budget = Math.min(4, Math.floor(width / LANE_MIN_WIDE))
  const mode =
    width >= WIDE_FROM && groups.length > 0 && groups.length <= budget ? 'wide' : 'narrow'

  const of = (id: string): NodeStatus => status[id] ?? 'unknown'
  // Old data says nothing about what flows now
  const live = (state: LinkState): LinkState => (options.stale && state === 'flow' ? 'idle' : state)

  const info = groups.map((group) => {
    const hostStatus = group.hostId ? of(group.hostId) : undefined
    const hostDown = hostStatus === 'down'
    // nothing is known to flow through a host that is down, even to a monitor that still answers
    const leafState = (id: string): LinkState => {
      const state = linkState([of(id)])
      return hostDown && state === 'flow' ? 'idle' : state
    }
    const state: LinkState = hostStatus
      ? linkState([hostStatus])
      : linkState(group.ids.map((id) => of(id)))
    return { group, hostDown, leafState, state: live(state) }
  })

  const add = (
    key: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    state: LinkState,
    depth: number
  ) => {
    if (x1 !== x2 || y1 !== y2) links.push({ key, x1, y1, x2, y2, state: live(state), depth })
  }

  // Above the first fork a red line would claim to know where it broke; it just stops flowing
  const overall = info.some((g) => g.state === 'flow') ? 'flow' : 'idle'

  /** The column of monitors under a group head, their trunk at `x`, starting at `top`. */
  const lane = (
    at: (typeof info)[number],
    ids: string[],
    x: number,
    top: number,
    rowTop: number,
    leafX: number,
    leafW: number,
    depth: number,
    key: string
  ) => {
    let from = top
    ids.forEach((id, row) => {
      const y = rowTop + row * ROW + ROW / 2
      add(`${key}t${row}`, x, from, x, y, fromStates(ids.slice(row).map(at.leafState)), depth + row)
      add(`${key}s${row}`, x, y, leafX, y, at.leafState(id), depth + row + 1)
      nodes.push({
        key: `m:${id}`,
        kind: 'leaf',
        id,
        group: at.group,
        x: leafX,
        y: y - ROW / 2 + 2,
        w: leafW,
        h: ROW - 4,
        dim: at.hostDown,
      })
      from = y
    })
  }

  const head = (at: (typeof info)[number], x: number, y: number, w: number) =>
    nodes.push({
      key: `g:${at.group.key}`,
      kind: 'group',
      id: at.group.hostId,
      group: at.group,
      x,
      y,
      w,
      h: HEAD,
      dim: false,
    })

  const top = (cx: number, w: number) => {
    nodes.push({ key: 'visitor', kind: 'visitor', x: cx - HEAD / 2, y: 0, w, h: HEAD, dim: false })
    nodes.push({ key: 'edge', kind: 'edge', x: cx - HEAD / 2, y: 60, w, h: HEAD, dim: false })
    add('v', cx, HEAD, cx, 60, overall, 0)
  }

  if (mode === 'wide') {
    const lanes = shareLanes(
      info.map((g) => g.group.ids.length),
      budget
    )
    const total = lanes.reduce((a, b) => a + b, 0)
    const laneW = Math.min(LANE_MAX_WIDE, width / total)
    const left = (width - laneW * total) / 2
    const BUS = 118
    const HEAD_Y = 136
    const INNER = HEAD_Y + HEAD + 8
    const ROWS = INNER + 4
    const lefts = lanes.map((_, i) => left + laneW * lanes.slice(0, i).reduce((a, b) => a + b, 0))
    const drops = lefts.map((x) => x + HEAD / 2)
    const cx = Math.min(Math.max(width / 2, drops[0]), drops[drops.length - 1])
    top(cx, Math.min(160, width - cx + HEAD / 2))
    add('v2', cx, 100, cx, BUS, overall, 1)

    // the bus, one piece between neighbouring drops, each leading away from the middle
    const points = [...drops.map((x, i) => ({ x, i })), { x: cx, i: -1 }].sort((a, b) => a.x - b.x)
    for (let p = 1; p < points.length; p++) {
      const [a, b] = [points[p - 1], points[p]]
      const rightwards = a.x >= cx
      const beyond = info.filter((_, i) => (rightwards ? drops[i] >= b.x : drops[i] <= a.x))
      const state = fromStates(beyond.map((g) => g.state))
      if (rightwards) add(`b${p}`, a.x, BUS, b.x, BUS, state, 2)
      else add(`b${p}`, b.x, BUS, a.x, BUS, state, 2)
    }

    let rows = 0
    info.forEach((at, i) => {
      add(`d${i}`, drops[i], BUS, drops[i], HEAD_Y, at.state, 3)
      head(at, lefts[i], HEAD_Y, lanes[i] * laneW - 4)
      const cols = columns(at.group.ids, lanes[i])
      const trunk = (j: number) => lefts[i] + j * laneW + HEAD / 2
      const below = (from: number) => fromStates(cols.slice(from).flat().map(at.leafState))
      cols.forEach((ids, j) => {
        rows = Math.max(rows, ids.length)
        if (j === 0) add(`g${i}`, trunk(0), HEAD_Y + HEAD, trunk(0), INNER, below(0), 4)
        else add(`g${i}h${j}`, trunk(j - 1), INNER, trunk(j), INNER, below(j), 4)
        const leafX = trunk(j) + 16
        lane(
          at,
          ids,
          trunk(j),
          INNER,
          ROWS,
          leafX,
          lefts[i] + (j + 1) * laneW - leafX - 4,
          5,
          `g${i}l${j}`
        )
      })
      if (at.hostDown) {
        zones.push({
          key: at.group.key,
          x: lefts[i] - 6,
          y: HEAD_Y - 6,
          w: Math.min(width - lefts[i] + 6, lanes[i] * laneW + 6),
          h: HEAD + 20 + Math.ceil(at.group.ids.length / lanes[i]) * ROW,
        })
      }
    })
    return { mode, height: ROWS + rows * ROW + 4, nodes, links, zones }
  }

  // Narrow: one trunk down the left edge, the groups stacked beside it
  const TRUNK = HEAD / 2
  const HEAD_X = 34
  const LANES_X = HEAD_X + 8
  const PAD = HEAD_X + HEAD / 2 - LANES_X
  top(TRUNK, Math.min(200, width))
  let y = 116
  let from = 100
  info.forEach((at, i) => {
    const center = y + HEAD / 2
    add(`r${i}`, TRUNK, from, TRUNK, center, fromStates(info.slice(i).map((g) => g.state)), 1 + i)
    add(`d${i}`, TRUNK, center, HEAD_X, center, at.state, 2 + i)
    from = center
    head(at, HEAD_X, y, width - HEAD_X)
    const fit = Math.max(1, Math.min(2, Math.floor((width - LANES_X) / LANE_MIN_NARROW)))
    const cols = columns(at.group.ids, at.group.ids.length > 2 ? fit : 1)
    // two columns keep the same width in every group, so a short group does not stretch
    const laneW = (width - LANES_X) / fit
    const trunk = (j: number) => LANES_X + j * laneW + PAD
    const inner = y + HEAD + 4
    const rowTop = inner + 2
    const below = (first: number) => fromStates(cols.slice(first).flat().map(at.leafState))
    let rows = 0
    cols.forEach((ids, j) => {
      rows = Math.max(rows, ids.length)
      if (j === 0) add(`g${i}`, trunk(0), y + HEAD, trunk(0), inner, below(0), 3 + i)
      else add(`g${i}h${j}`, trunk(j - 1), inner, trunk(j), inner, below(j), 3 + i)
      const leafX = trunk(j) + 10
      lane(
        at,
        ids,
        trunk(j),
        inner,
        rowTop,
        leafX,
        LANES_X + (j + 1) * laneW - leafX,
        4 + i,
        `g${i}l${j}`
      )
    })
    const bottom = rowTop + rows * ROW
    if (at.hostDown) {
      zones.push({
        key: at.group.key,
        x: HEAD_X - 6,
        y: y - 4,
        w: width - HEAD_X + 6,
        h: bottom - y + 6,
      })
    }
    y = bottom + 12
  })
  return { mode, height: y - 8, nodes, links, zones }
}
