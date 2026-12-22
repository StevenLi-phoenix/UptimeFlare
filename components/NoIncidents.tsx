import { useTranslation } from 'react-i18next'

export default function NoIncidentsAlert({ style }: { style?: React.CSSProperties }) {
  const { t } = useTranslation('common')
  return (
    <div className="lt-card lt-empty" style={style}>
      <p className="lt-empty-title">{t('No incidents in this month')}</p>
      <span>{t('There are no incidents for this month')}</span>
    </div>
  )
}
