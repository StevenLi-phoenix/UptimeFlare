import Head from 'next/head'

import { MonitorTarget } from '@/types/config'
import { maintenances, pageConfig } from '@/uptime.config'
import OverallStatus from '@/components/OverallStatus'
import Header from '@/components/Header'
import MonitorList from '@/components/MonitorList'
import MonitorDetail from '@/components/MonitorDetail'
import Topology from '@/components/Topology'
import Footer from '@/components/Footer'
import { useTranslation } from 'react-i18next'
import { flow, scene } from '@/util/visual'
import { Draw } from '@/components/Visual'
import { CompactedMonitorStateWrapper, getFromStore } from '@/worker/src/store'

export const runtime = 'experimental-edge'

export default function Home({
  compactedStateStr,
  monitors,
}: {
  compactedStateStr: string
  monitors: MonitorTarget[]
  tooltip?: string
  statusPageLink?: string
}) {
  const { t } = useTranslation('common')
  let state = new CompactedMonitorStateWrapper(compactedStateStr).uncompact()

  // Specify monitorId in URL hash to view a specific monitor (can be used in iframe)
  const monitorId = window.location.hash.substring(1)
  if (monitorId) {
    const monitor = monitors.find((monitor) => monitor.id === monitorId)
    if (!monitor || !state) {
      return (
        <div className="ut-embed">
          <div className="lt-card lt-empty">
            <Draw html={scene('search', { tone: 'warn', motion: 'sway' })} />
            {t('Monitor not found', { id: monitorId })}
          </div>
        </div>
      )
    }
    return (
      <div className="ut-embed" style={{ maxWidth: '810px' }}>
        <MonitorDetail monitor={monitor} state={state} />
      </div>
    )
  }

  return (
    <>
      <Head>
        <title>{pageConfig.title}</title>
        <link rel="icon" href={pageConfig.favicon ?? '/favicon.png'} />
      </Head>

      <main>
        <Header />

        {state.lastUpdate === 0 ? (
          <div className="ut-col">
            <div className="lt-card lt-empty">
              <Draw
                className="ut-wide"
                html={flow(
                  t('Monitor State not defined'),
                  [
                    { icon: 'database', text: '', tone: 'bad' },
                    { icon: 'browser', text: '' },
                  ],
                  ['off']
                )}
              />
              {t('Monitor State not defined')}
            </div>
          </div>
        ) : (
          <div className="ut-stack">
            <OverallStatus state={state} monitors={monitors} maintenances={maintenances}>
              <Topology monitors={monitors} state={state} />
            </OverallStatus>
            <MonitorList monitors={monitors} state={state} />
          </div>
        )}

        <Footer />
      </main>
    </>
  )
}

export async function getServerSideProps() {
  const { workerConfig } = await import('@/uptime.config')
  // Read state as string from storage, to avoid hitting server-side cpu time limit
  const compactedStateStr = await getFromStore(process.env as any, 'state')

  // Only present these values to client
  const monitors = workerConfig.monitors.map((monitor) => {
    return {
      id: monitor.id,
      name: monitor.name,
      // @ts-ignore
      tooltip: monitor?.tooltip,
      // @ts-ignore
      statusPageLink: monitor?.statusPageLink,
      // @ts-ignore
      hideLatencyChart: monitor?.hideLatencyChart,
      // the machine the others on the map run on
      host: monitor.coreReport === true,
    }
  })

  return { props: { compactedStateStr, monitors } }
}
