// The probe, visible: a ring that fills up to the next data write, a sweep when it arrives, a grey
// broken ring when it stops arriving. The worker checks every minute and stores a new state at
// least every `kvWriteCooldownMinutes` (3, see uptime.config.ts), sooner when something changes.
import { useEffect, useRef } from 'react'
import { useRouter } from 'next/router'
import { useTranslation } from 'react-i18next'
import { duration } from './Visual'

const PERIOD = 180
/** Ask for the new state a few seconds after it is due, then every 20 s until it shows. */
const ASK_AFTER = 190
const STALE_AFTER = 300
const R = 11
const LENGTH = 2 * Math.PI * R

export default function ProbeRing({ lastUpdate, now }: { lastUpdate: number; now: number }) {
  const { t } = useTranslation('common')
  const router = useRouter()
  const age = Math.max(0, now - lastUpdate)
  const stale = age > STALE_AFTER
  const due = !stale && age >= PERIOD

  const asked = useRef(0)
  useEffect(() => {
    // the server render only: no reload, the page keeps its place and open rows
    if (age < ASK_AFTER || now - asked.current < 20 || document.visibilityState !== 'visible')
      return
    asked.current = now
    router.replace(router.asPath, undefined, { scroll: false })
  }, [now])

  const updated = t('Last updated on', {
    date: new Date(lastUpdate * 1000).toLocaleString(),
    seconds: age,
  })
  const label =
    stale || due ? updated : `${updated}\n${t('Next update in', { time: duration(PERIOD - age) })}`
  const left = Math.max(0, PERIOD - age)

  return (
    <span
      className={`ut-probe${stale ? ' is-stale' : due ? ' is-due' : ''}`}
      role="img"
      title={label}
      aria-label={label}
    >
      <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden>
        <circle className="ut-probe-track" cx="14" cy="14" r={R} />
        {!stale && (
          <circle
            className="ut-probe-arc"
            cx="14"
            cy="14"
            r={R}
            style={{
              strokeDasharray: LENGTH,
              strokeDashoffset: due ? LENGTH * 0.72 : LENGTH * (1 - Math.min(1, age / PERIOD)),
            }}
          />
        )}
      </svg>
      <span key={lastUpdate} className="ut-probe-pop" aria-hidden />
      <span className="ut-probe-text" aria-hidden>
        {stale
          ? duration(age)
          : due
          ? '…'
          : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
      </span>
    </span>
  )
}
