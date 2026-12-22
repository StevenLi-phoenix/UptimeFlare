// Pictures instead of sentences. Subset of packages/ui/visual.ts (repo StevenLi-phoenix/api), copied verbatim;
// its rules (from visual.css) are in styles/console.css. Strings are static and escape their text arguments.
const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  )

/** Line icons on a 24px grid (Lucide shapes, ISC licence). Drawn with stroke 1.8 and round caps. */
export const icons = {
  alert:
    '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>',
  browser:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  database:
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  server:
    '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',
  wifiOff:
    '<path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M12 20h.01"/>',
} as const
export type IconName = keyof typeof icons

/** One line icon. Without `label` it is decoration (`aria-hidden`); with one it is an image that says it. */
export function icon(
  name: IconName,
  options: { size?: number; label?: string; className?: string } = {}
): string {
  const size = options.size ?? 18
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${
    options.className ? ` class="${esc(options.className)}"` : ''
  }${options.label ? ` role="img" aria-label="${esc(options.label)}"` : ' aria-hidden="true"'}>${
    icons[name]
  }</svg>`
}

export type Tone = 'ok' | 'warn' | 'bad' | 'on'
export interface FlowNode {
  icon: IconName
  text: string
  tone?: Tone
}
/** `move` things travel that way · `back` they come back · `both` · `off` the link is broken · `still` just connected. */
export type FlowLink = 'move' | 'back' | 'both' | 'off' | 'still'

/**
 * A process as a picture: nodes joined by lines, with a blue dot travelling the way the data goes. `label` is the whole
 * story in one sentence for a screen reader. `links[i]` joins node i and i+1 (default `move`). Four or more nodes stack
 * vertically on a phone. Keep a node's text to one to three words.
 */
export function flow(
  label: string,
  nodes: readonly FlowNode[],
  links: readonly FlowLink[] = []
): string {
  const parts = nodes.map(
    (node, i) =>
      (i ? `<span class="lt-flow-link is-${links[i - 1] ?? 'move'}"></span>` : '') +
      `<span class="lt-flow-node${
        node.tone ? ` is-${node.tone}` : ''
      }"><span class="lt-flow-icon">${icon(node.icon, {
        size: 22,
      })}</span><span class="lt-flow-text">${esc(node.text)}</span></span>`
  )
  return `<div class="lt-flow${
    nodes.length > 3 ? ' lt-flow-long' : ''
  }" role="img" aria-label="${esc(label)}">${parts.join('')}</div>`
}

/** How a state drawing moves once it has drawn itself: `rise` something goes up, `sway` it looks around, `beat` it is alive or waiting, `turn` it is working. */
export type SceneMotion = 'rise' | 'sway' | 'beat' | 'turn'
/**
 * The drawing over an empty, finished, failed or waiting state: an icon in a soft square that draws itself in. One per
 * view. `label` replaces the sentence that used to sit there; leave it out when a title says the same below.
 */
export function scene(
  name: IconName,
  options: { tone?: Exclude<Tone, 'on'>; motion?: SceneMotion; label?: string } = {}
): string {
  const drawn = icon(name, { size: 28 }).replace(
    /<(path|circle|rect|ellipse) /g,
    '<$1 pathLength="1" '
  )
  return `<span class="lt-scene${options.tone ? ` is-${options.tone}` : ''}${
    options.motion ? ` lt-scene-${options.motion}` : ''
  }"${
    options.label ? ` role="img" aria-label="${esc(options.label)}"` : ' aria-hidden="true"'
  }>${drawn}</span>`
}

/** A trend beside a figure: a blue line that draws itself, its last point marked. Fewer than two points draw nothing. */
export function spark(
  values: readonly number[],
  options: { label?: string; width?: number; height?: number } = {}
): string {
  const clean = values.filter(Number.isFinite)
  if (clean.length < 2) return ''
  const width = options.width ?? 96,
    height = options.height ?? 28,
    pad = 3
  const low = Math.min(...clean),
    span = Math.max(...clean) - low || 1
  const at = clean.map(
    (value, i) =>
      [
        pad + (i * (width - 2 * pad)) / (clean.length - 1),
        height - pad - ((value - low) / span) * (height - 2 * pad),
      ].map((n) => n.toFixed(1)) as [string, string]
  )
  const last = at.at(-1)!
  return `<svg xmlns="http://www.w3.org/2000/svg" class="lt-spark" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none"${
    options.label ? ` role="img" aria-label="${esc(options.label)}"` : ' aria-hidden="true"'
  }><path pathLength="1" d="M${at.map((point) => point.join(' ')).join('L')}"/><circle cx="${
    last[0]
  }" cy="${last[1]}" r="2.5"/></svg>`
}
