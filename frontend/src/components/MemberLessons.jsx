import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { t } from '../lib/i18n.js'
import { Section } from './ui.jsx'

export default function MemberLessons() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    const load = () => api('/api/sharing/lessons').then(d => { if (live) { setData(d); setError(false) } }).catch(() => { if (live) setError(true) })
    load()
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => { live = false; window.removeEventListener('focus', onFocus) }
  }, [])
  if (error) return <Section title={t('My lessons')}><p role="alert" className="tr-pad">{t('Could not load lessons.')}</p></Section>
  if (!data?.trainers?.length) return null
  return <Section title={t('My lessons')}>
    {data.trainers.map(tr => <div className="tr-lesson-form" key={tr.trainerId}>
      <p>{t('Remaining lessons')}: <strong>{tr.remaining}</strong></p>
      {tr.lessons.slice().sort((a, b) => b.start - a.start).slice(0, 20).map(l => <div key={l.id} className="tr-lesson-item">
        <time dateTime={new Date(l.start).toISOString()}>{new Date(l.start).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
        <span>{t(l.status === 'completed' ? 'Completed' : l.status === 'cancelled' ? 'Cancelled' : 'Scheduled')}</span>
      </div>)}
    </div>)}
  </Section>
}
