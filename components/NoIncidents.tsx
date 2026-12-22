import { useTranslation } from 'react-i18next'
import { scene } from '@/util/visual'
import { Draw } from './Visual'

export default function NoIncidentsAlert({ style }: { style?: React.CSSProperties }) {
  const { t } = useTranslation('common')
  return (
    <div
      className="lt-card lt-empty"
      style={style}
      title={t('There are no incidents for this month')}
    >
      <Draw html={scene('check', { tone: 'ok', label: t('No incidents in this month') })} />
    </div>
  )
}
