import { Section } from './ui.jsx'
import { t } from '../lib/i18n.js'
export default function CoachingOverview({ lessons=[], person }) {
 const now=new Date(), completed=lessons.filter(l=>l.status==='completed' && l.start<=+now)
 const week=new Date(now);week.setHours(0,0,0,0);week.setDate(week.getDate()-(week.getDay()+6)%7)
 const month=new Date(now.getFullYear(),now.getMonth(),1)
 const hours=completed.reduce((n,l)=>n+(l.end-l.start)/3600000,0)
 const months=Array.from({length:12},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-11+i,1);return { label:d.toLocaleDateString(undefined,{month:'numeric'}),n:completed.filter(l=>{const x=new Date(l.start);return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()}).length }})
 const max=Math.max(1,...months.map(m=>m.n))
 return <><Section title={t('Training overview')}><div className="tr-profile-metrics">{[[completed.length,'Completed lessons'],[completed.filter(l=>l.start>=+week).length,'Lessons this week'],[completed.filter(l=>l.start>=+month).length,'Lessons this month'],[hours.toFixed(1),'Training hours']].map(([n,label])=><div key={label}><strong>{n}</strong><span>{t(label)}</span></div>)}</div></Section>
 <Section title={t('Activity in the last 12 months')}><div className="coach-month-chart" role="img" aria-label={months.map(m=>`${m.label}: ${m.n}`).join(', ')}>{months.map((m,i)=><div key={i}><span>{m.n}</span><i style={{height:Math.max(2,m.n/max*90)}}/><small>{m.label}</small></div>)}</div></Section>
 {person && <Section title={t('Progress and changes')}><div className="tr-lesson-item"><span>{t('Weight (kg)')}: {person.weight || '—'}</span><p className="muted small">{t('Weight change, strength and volume need dated measurements and exercise logs. No progress is inferred from attendance alone.')}</p></div></Section>}</>
}
