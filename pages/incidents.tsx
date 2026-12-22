import Head from 'next/head'

import { MaintenanceConfig, MonitorTarget } from '@/types/config'
import { maintenances, pageConfig } from '@/uptime.config'
import Header from '@/components/Header'
import { Select } from '@mantine/core'
import Footer from '@/components/Footer'
import { useEffect, useState } from 'react'
import IncidentHistory from '@/components/IncidentHistory'
import { History, readHistory } from '@/util/outages'
import { getFromStore } from '@/worker/src/store'
import { overlapsMonth } from '@/util/month'
import { useTranslation } from 'react-i18next'
import { IconCalendar, IconChevronLeft, IconChevronRight, IconServer } from '@tabler/icons-react'

export const runtime = 'experimental-edge'

function getSelectedMonth() {
  const hash = window.location.hash.replace('#', '')
  if (!hash) {
    const now = new Date()
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
  }
  return hash.split('-').splice(0, 2).join('-')
}

function filterIncidentsByMonth(
  incidents: MaintenanceConfig[],
  monthStr: string,
  monitors: MonitorTarget[]
): (Omit<MaintenanceConfig, 'monitors'> & { monitors: MonitorTarget[] })[] {
  // every event that touches the month, so one still running from last month is not lost
  return incidents
    .filter((incident) => overlapsMonth(incident, monthStr, Date.now()))
    .map((e) => ({
      ...e,
      monitors: (e.monitors || []).map((e) => monitors.find((mon) => mon.id === e)!),
    }))
    .sort((a, b) => (new Date(a.start) > new Date(b.start) ? -1 : 1))
}

function getPrevNextMonth(monthStr: string) {
  const [year, month] = monthStr.split('-').map(Number)
  const date = new Date(year, month - 1)
  const prev = new Date(date)
  prev.setMonth(prev.getMonth() - 1)
  const next = new Date(date)
  next.setMonth(next.getMonth() + 1)
  return {
    prev: prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0'),
    next: next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0'),
  }
}

export default function IncidentsPage({
  monitors,
  history,
}: {
  monitors: MonitorTarget[]
  history: History
}) {
  const { t } = useTranslation('common')
  const [selectedMonitor, setSelectedMonitor] = useState<string | null>('')
  const [selectedMonth, setSelectedMonth] = useState(getSelectedMonth())

  useEffect(() => {
    const onHashChange = () => setSelectedMonth(getSelectedMonth())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const filteredIncidents = filterIncidentsByMonth(maintenances, selectedMonth, monitors)
  const monitorFilteredIncidents = selectedMonitor
    ? filteredIncidents.filter((i) => i.monitors.find((e) => e?.id === selectedMonitor))
    : filteredIncidents

  const { prev, next } = getPrevNextMonth(selectedMonth)

  const monitorOptions = [
    { value: '', label: t('All') },
    ...monitors.map((monitor) => ({
      value: monitor.id,
      label: monitor.name,
    })),
  ]

  return (
    <>
      <Head>
        <title>{pageConfig.title}</title>
        <link rel="icon" href={pageConfig.favicon ?? '/favicon.png'} />
      </Head>

      <main>
        <Header />
        <div className="ut-col ut-stack">
          <h1 className="lt-title">{t('Incidents')}</h1>
          <div className="ut-toolbar">
            <div className="ut-month">
              <button
                type="button"
                className="lt-icon-btn"
                aria-label={t('Backwards')}
                title={t('Backwards')}
                onClick={() => (window.location.hash = prev)}
              >
                <IconChevronLeft aria-hidden />
              </button>
              <IconCalendar aria-hidden />
              <b>{selectedMonth}</b>
              <button
                type="button"
                className="lt-icon-btn"
                aria-label={t('Forward')}
                title={t('Forward')}
                onClick={() => (window.location.hash = next)}
              >
                <IconChevronRight aria-hidden />
              </button>
            </div>
            <Select
              leftSection={<IconServer size={16} aria-hidden />}
              placeholder={t('All')}
              aria-label={t('Select monitor')}
              data={monitorOptions}
              value={selectedMonitor}
              onChange={setSelectedMonitor}
              clearable
            />
          </div>
          <IncidentHistory
            month={selectedMonth}
            monitor={selectedMonitor}
            monitors={monitors}
            maintenances={monitorFilteredIncidents}
            history={history}
          />
        </div>
        <Footer />
      </main>
    </>
  )
}

export async function getServerSideProps() {
  const { workerConfig } = await import('@/uptime.config')
  // Only present these values to client
  const monitors: MonitorTarget[] = workerConfig.monitors.map((monitor) => ({
    id: monitor.id,
    name: monitor.name,
  })) as MonitorTarget[]
  // Outages: only their times and a shortened reason go to the client, less than the index page
  let history = readHistory(undefined, [], 0)
  try {
    const stored = await getFromStore(process.env as any, 'state')
    const state = stored ? JSON.parse(stored) : null
    const ids = monitors.map((monitor) => monitor.id)
    history = readHistory(state?.incident, ids, state?.lastUpdate)
  } catch (e) {
    // the maintenance notices must still show when the store is unreachable
    console.log('incidents: cannot read monitor state: ' + e)
  }
  return { props: { monitors, history } }
}
