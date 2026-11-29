import CoachActivity from './CoachActivity.jsx'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/coaching-local.js'
import { coachingStats, teachingWindow, monthlyTeaching } from '../lib/coaching-stats.js'
import { t } from '../lib/i18n.js'
import { Section, SelectRow, Row, Segmented } from './ui.jsx'
export default function CoachStatistics() {
 const nav=useNavigate()
 const [data,setData]=useState(null),[error,setError]=useState(false),[member,setMember]=useState('all'),[range,setRange]=useState('30'),[trendYear,setTrendYear]=useState(new Date().getFullYear())
 useEffect(()=>{let live=true;const load=()=>api('/api/trainer/lessons').then(d=>{if(live){setData(d);setError(false)}}).catch(()=>{if(live)setError(true)});load();window.addEventListener('coaching-change',load);window.addEventListener('focus',load);return()=>{live=false;window.removeEventListener('coaching-change',load);window.removeEventListener('focus',load)}},[])
 if(error)return <p role="alert" className="tr-pad">{t('Could not load lessons.')}</p>
 if(!data)return <p className="tr-pad">{t('Loading…')}</p>
 const stats=coachingStats(data.lessons,data.allContacts||data.contacts),windowRange=teachingWindow(range),filtered=data.lessons.filter(l=>l.status==='completed'&&l.start>=windowRange.start&&l.start<=windowRange.end),selected=stats.members.find(m=>m.id===member),chartLessons=data.lessons.filter(l=>l.status==='completed'&&l.start<=Date.now()&&new Date(l.start).getFullYear()===trendYear&&(member==='all'||l.memberId===member)),months=monthlyTeaching(chartLessons,+new Date(trendYear,0,1),+new Date(trendYear,11,31,23,59,59)),max=Math.max(1,...months.map(m=>m.count))
 const options=[{value:'week',label:t('This week')},{value:'month',label:t('This month')},{value:'year',label:t('This year')},{value:'30',label:t('Last 30 days')},{value:'90',label:t('Last 90 days')},{value:'365',label:t('Last 365 days')},{value:'all',label:t('All time')}]
 const periodCount=id=>filtered.filter(l=>l.memberId===id).length
 const members=stats.members.slice().sort((a,b)=>periodCount(b.id)-periodCount(a.id)||b.month-a.month)

 return <div className="coach-stats">{data.demoHistoryV3&&<p className="sect-f tr-pad">{t('Includes fictional demo history for preview.')}</p>}<div className="kpis coach-kpis">{[[data.lessons.filter(l=>l.status==='completed'&&l.start<=Date.now()).length,'Total lessons taught'],[stats.month,'This month'],[data.lessons.filter(l=>l.status==='completed'&&l.start>=+new Date(new Date().getFullYear(),0,1)&&l.start<=Date.now()).length,'This year']].map(([n,label])=><div className="tile" key={label}><div className="l">{t(label)}</div><div className="v">{n}</div></div>)}</div><CoachActivity data={data}/>
<Section title={t('Teaching overview')} footer={t('Only confirmed attendance counts. Scheduled and cancelled lessons are excluded.')}>
 <SelectRow title={t('Statistics range')} value={range} onChange={setRange} options={options}/>{['30','90','365','all'].includes(range)&&<div className="tr-pad"><Segmented className="seg-range" value={range} onChange={setRange} options={[{value:'30',label:'1M'},{value:'90',label:'3M'},{value:'365',label:'1Y'},{value:'all',label:t('All')}]} /></div>}<div className="coach-stat-hero coach-range-summary"><strong>{filtered.length}</strong><span>{t('Lessons taught in selected range')}</span><small className="muted">{windowRange.start?new Date(windowRange.start).toLocaleDateString():t('All time')} — {new Date(windowRange.end).toLocaleDateString()}</small></div>

 </Section>
 <Section><Row icon="personCircle" title={t('Member management')} subtitle={t('View member profiles and attendance')} accessory="chevron" onClick={()=>nav('/stats/members')} /></Section><Section title={t('Attendance by member')} footer={t('Attended lessons follow the date range above. Remaining credits are the current balance.')}><div className="coach-attendance-table"><table><thead><tr>{['Member','Attended lessons','Remaining lessons'].map(x=><th key={x} scope="col">{t(x)}</th>)}</tr></thead><tbody>{members.map(m=><tr key={m.id}><th scope="row">{m.name||t('Removed member')}{m.archived&&<small>{t('Archived')}</small>}</th><td><strong>{periodCount(m.id)}</strong></td><td>{data.credits.filter(c=>c.memberId===m.id).reduce((n,c)=>n+c.count,0)-data.lessons.filter(l=>l.memberId===m.id&&l.status==='completed').length}</td></tr>)}</tbody></table>{!stats.members.length&&<p className="tr-pad muted">{t('No members yet')}</p>}</div></Section>
 <Section title={t('Monthly teaching trend')}><SelectRow title={t('Year')} value={trendYear} onChange={setTrendYear} options={[...new Set([new Date().getFullYear(),...data.lessons.map(l=>new Date(l.start).getFullYear())])].sort((a,b)=>b-a).map(y=>({value:y,label:String(y)}))}/><SelectRow title={t('Statistics range')} value={member} onChange={setMember} options={[{value:'all',label:t('All members')},...stats.members.map(m=>({value:m.id,label:m.name||t('Removed member')}))]}/><div className="coach-month-chart" role="img" aria-label={months.map(m=>`${m.key}: ${m.count}`).join(', ')}>{months.map(m=><div key={m.key} title={`${m.key}: ${m.count}`}><span>{m.count}</span><i style={{height:Math.max(2,m.count/max*90)}}/><small>{m.label}</small></div>)}</div><p className="sect-f">{months[0].key} — {months[months.length-1].key}</p></Section>
 </div>
}
