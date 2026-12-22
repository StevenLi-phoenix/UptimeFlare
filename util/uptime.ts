// The uptime figure and its ring. Pure, so `npm test` can run it.

/** Four significant digits, and never "100.0" for a record that has downtime in it. */
export function uptimeText(total: number, down: number): string {
  const text = (((total - down) / total) * 100).toPrecision(4)
  return down > 0 && Number(text) >= 100 ? '99.99' : text
}

/** The arc of the ring: to scale, except that below 100% the gap is at least 2% so it shows. */
export function ringShare(percent: number): number {
  return percent >= 100 ? 1 : Math.max(0, Math.min(percent / 100, 0.98))
}
