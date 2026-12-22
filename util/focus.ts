// A node of the map (or a chip) points at a row of the list. Not the URL hash: `/#id` is the
// single-monitor embed view.
export const FOCUS_EVENT = 'ut:focus'
export const rowId = (monitorId: string) => `ut-m-${monitorId}`

export function focusMonitor(id: string) {
  window.dispatchEvent(new CustomEvent(FOCUS_EVENT, { detail: id }))
}

/** Run once the element has stopped moving (a group it sits in may still be opening). */
export function whenSettled(element: HTMLElement, run: () => void): () => void {
  let last = NaN
  let still = 0
  let frame = 0
  const until = Date.now() + 1500
  const check = () => {
    const { top, height } = element.getBoundingClientRect()
    still = height > 0 && top === last ? still + 1 : 0
    last = top
    if (still >= 4 || Date.now() > until) run()
    else frame = requestAnimationFrame(check)
  }
  frame = requestAnimationFrame(check)
  return () => cancelAnimationFrame(frame)
}

/** Scroll to an element and light it up for a moment. */
export function reveal(element: HTMLElement) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' })
  element.classList.remove('ut-focus')
  void element.offsetWidth // restart the highlight if it is still running
  element.classList.add('ut-focus')
  element.focus({ preventScroll: true })
  window.setTimeout(() => element.classList.remove('ut-focus'), 2400)
}
