import { getColor } from '@/util/color'

const R = 6
const LENGTH = 2 * Math.PI * R

/** A share of a circle beside the figure; any downtime at all leaves a visible gap. */
export default function UptimeRing({ percent }: { percent: number }) {
  if (!Number.isFinite(percent)) return null
  const share = percent >= 100 ? 1 : Math.max(0, Math.min(percent / 100, 0.9))
  return (
    <svg className="ut-ring" viewBox="0 0 16 16" width="16" height="16" aria-hidden>
      <circle cx="8" cy="8" r={R} />
      <circle
        cx="8"
        cy="8"
        r={R}
        style={{
          stroke: getColor(percent, false),
          strokeDasharray: `${LENGTH * share} ${LENGTH}`,
        }}
      />
    </svg>
  )
}
