// darker = text (healthy has no hue); otherwise the fill of an uptime bar, where the colour is the data
function getColor(percent: number | string, darker: boolean): string {
  percent = Number(percent)
  if (percent >= 99.9) {
    return darker ? 'var(--lt-text-2)' : 'var(--lt-green)'
  } else if (percent >= 99) {
    return darker ? 'var(--lt-text-2)' : 'color-mix(in srgb, var(--lt-green) 65%, transparent)'
  } else if (percent >= 95) {
    return darker ? 'var(--lt-amber-ink)' : 'var(--lt-amber)'
  } else if (Number.isNaN(percent)) {
    return darker ? 'var(--lt-text-2)' : 'var(--lt-border)'
  } else {
    return darker ? 'var(--lt-red-ink)' : 'var(--lt-red)'
  }
}

export { getColor }
