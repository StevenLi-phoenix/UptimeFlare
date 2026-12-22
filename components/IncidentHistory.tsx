// A month of incidents: real outages from the monitors and the maintenance of the config, on one
// strip and in one list, newest first. What was not recorded is shown as missing, not as calm.
import { useEffect, useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { MaintenanceConfig, MonitorTarget } from '@/types/config'
import { coverage, dayBars, dayOf, gatherBrief, History, mergeOutages } from '@/util/outages'
import { monthRange, overlapsMonth } from '@/util/month'
import { reveal, whenSettled } from '@/util/focus'
import { scene } from '@/util/visual'
import { Draw } from './Visual'
import BriefCard from './BriefCard'
import MaintenanceAlert from './MaintenanceAlert'
import MonthTimeline, { eventId } from './MonthTimeline'
import NoIncidentsAlert from './NoIncidents'
import OutageCard from './OutageCard'

/** Cards on a page, and so the most ever rendered; a bad month can hold hundreds. */
const PAGE = 30

type Maintenance = Omit<MaintenanceConfig, 'monitors'> & { monitors: MonitorTarget[] }

export default function IncidentHistory({
  month,
  monitor,
  monitors,
  maintenances,
  history,
}: {
  month: string
  /** The monitor filtered to, or empty for all. */
  monitor: string | null
  monitors: MonitorTarget[]
  /** Already filtered to the month and monitor. */
  maintenances: Maintenance[]
  history: History
}) {
  const { t } = useTranslation('common')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState<{ index: number } | null>(null)
  useEffect(() => {
    setPage(0)
    setTarget(null)
  }, [month, monitor])
  useEffect(() => {
    const card = target && document.getElementById(eventId(target.index))
    if (card) return whenSettled(card, () => reveal(card))
  }, [target])

  const now = Date.now()
  const range = monthRange(month)
  const ids = monitor ? [monitor] : monitors.map((m) => m.id)
  const covered = coverage(history, ids, range, now)
  const names = Object.fromEntries(monitors.map((m) => [m.id, m.name]))

  const outages = mergeOutages(history.outages.filter((o) => ids.includes(o.id))).filter((o) =>
    overlapsMonth(
      { start: o.start * 1000, end: o.end === null ? undefined : o.end * 1000 },
      month,
      history.asOf * 1000
    )
  )
  const { single, days } = gatherBrief(outages)
  const items = [
    ...maintenances.map((maintenance) => ({
      start: new Date(maintenance.start).getTime(),
      maintenance,
      outage: undefined,
      brief: undefined,
    })),
    ...single.map((outage) => ({
      start: outage.start * 1000,
      maintenance: undefined,
      outage,
      brief: undefined,
    })),
    ...days.map((brief) => ({
      start: brief.groups[0].start * 1000,
      maintenance: undefined,
      outage: undefined,
      brief,
    })),
  ].sort((a, b) => b.start - a.start)

  // a day's bar leads to its longest outage, else to the card of its brief ones
  const cardOf = (day: number) => {
    const after = dayOf(day + 36 * 3600)
    let best = -1
    let longest = -1
    items.forEach(({ outage, brief }, index) => {
      const length = outage
        ? outage.start < after && (outage.start >= day || (outage.end ?? history.asOf) > day)
          ? (outage.end ?? history.asOf) - outage.start
          : -1
        : brief?.day === day
        ? 0
        : -1
      if (length > longest) [best, longest] = [index, length]
    })
    return best
  }

  const show = (index: number) => {
    setPage(Math.floor(index / PAGE))
    setTarget({ index })
  }
  const pages = Math.ceil(items.length / PAGE)
  // a page can outlive the list it was on (the data refreshed)
  const current = Math.min(page, Math.max(0, pages - 1))
  const first = current * PAGE
  const note =
    covered.from !== undefined
      ? t('No data before', { date: new Date(covered.from).toLocaleDateString() })
      : covered.kind === 'none' && items.length > 0
      ? t('No data for this month')
      : null

  return (
    <>
      <MonthTimeline
        month={month}
        days={dayBars(outages, range, history.asOf).map((bar) => ({
          ...bar,
          index: cardOf(bar.day),
        }))}
        maintenance={items.flatMap((item, index) =>
          item.maintenance ? [{ ...item.maintenance, index }] : []
        )}
        names={names}
        missing={covered.missing}
        onPick={show}
      />
      {note && <p className="ut-note">{note}</p>}
      {items.length === 0 ? (
        covered.kind === 'none' ? (
          <div className="lt-card lt-empty">
            <Draw html={scene('database')} />
            {t('No data for this month')}
          </div>
        ) : (
          <NoIncidentsAlert />
        )
      ) : (
        items.slice(first, first + PAGE).map((item, i) => (
          <div
            key={`${month}-${first + i}`}
            id={eventId(first + i)}
            className="ut-event"
            tabIndex={-1}
          >
            {item.outage ? (
              <OutageCard outage={item.outage} asOf={history.asOf} names={names} />
            ) : item.brief ? (
              <BriefCard brief={item.brief} names={names} />
            ) : (
              <MaintenanceAlert maintenance={item.maintenance!} />
            )}
          </div>
        ))
      )}
      {pages > 1 && (
        <nav className="ut-pager">
          <button
            type="button"
            className="lt-icon-btn"
            aria-label={t('Newer')}
            title={t('Newer')}
            disabled={current === 0}
            onClick={() => show(first - PAGE)}
          >
            <IconChevronLeft aria-hidden />
          </button>
          <span>
            {first + 1}–{Math.min(first + PAGE, items.length)} / {items.length}
          </span>
          <button
            type="button"
            className="lt-icon-btn"
            aria-label={t('Older')}
            title={t('Older')}
            disabled={current === pages - 1}
            onClick={() => show(first + PAGE)}
          >
            <IconChevronRight aria-hidden />
          </button>
        </nav>
      )}
    </>
  )
}
