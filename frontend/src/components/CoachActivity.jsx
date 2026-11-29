import {useState} from 'react'
import Heatmap from './Heatmap.jsx'
import {Segmented,Row} from './ui.jsx'
import {useUI} from '../store/useUI.js'
import {isoOf} from '../lib/format.js'
import {t} from '../lib/i18n.js'
export default function CoachActivity({data}){
 const [metric,setMetric]=useState('count'),openSheet=useUI(s=>s.openSheet)
 const rows=data.lessons.filter(l=>l.status==='completed'&&l.start<=Date.now()),counts={}
 for(const l of rows){const day=isoOf(new Date(l.start)),w=(data.memberWorkouts||[]).find(w=>w.lessonId===l.id),minutes=Math.max(0,Math.round(((w?.end||l.end)-(w?.start||l.start))/60000));counts[day]=(counts[day]||0)+(metric==='count'?1:minutes)}
 const show=day=>openSheet(close=><><h3>{day} · {t('Teaching activity')}</h3>{rows.filter(l=>isoOf(new Date(l.start))===day).map(l=><Row key={l.id} title={(data.allContacts||data.contacts).find(c=>c.id===l.memberId)?.name||t('Removed member')} subtitle={l.focus||t('Completed lessons')} value={new Date(l.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}/>)}{!rows.some(l=>isoOf(new Date(l.start))===day)&&<p className="muted">{t('No completed lessons yet')}</p>}</>)
 return <div className="card"><h2>{t('Teaching activity (last 12 months)')}</h2><Segmented value={metric} onChange={setMetric} options={[{value:'count',label:t('Lesson count')},{value:'time',label:t('Teaching duration')}]}/><Heatmap S={{weekStart:1}} counts={counts} onDay={show} legend={[t('Less'),t('More')]} countLabel={n=>n+' '+t(metric==='count'?'Lesson units':'min')}/><p className="sect-f">{t('Only completed lessons appear. Duration uses workout records when available, otherwise scheduled duration.')}</p></div>
}
