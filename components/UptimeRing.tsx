import { getColor } from '@/util/color'
import { ringShare } from '@/util/uptime'

const R = 7
const LENGTH = 2 * Math.PI * R

/** The share of a circle beside the figure. */
export default function UptimeRing({ percent }: { percent: number }) {
  if (!Number.isFinite(percent)) return null
  const share = ringShare(percent)
  return (
    <svg className="ut-ring" viewBox="0 0 18 18" width="18" height="18" aria-hidden>
      {/* no track behind it: the gap is the page showing through */}
      <circle
        cx="9"
        cy="9"
        r={R}
        style={{
          stroke: getColor(percent, false),
          strokeDasharray: `${LENGTH * share} ${LENGTH}`,
        }}
      />
    </svg>
  )
}
