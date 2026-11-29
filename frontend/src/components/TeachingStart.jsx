import {useStore} from '../store/useStore.js'
import {useNavigate} from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/coaching-local.js'
import { t } from '../lib/i18n.js'
import { Section, Button, Row, SelectRow } from './ui.jsx'
import { beginWorkout, confirmSheet } from '../sheets.jsx'
export default function TeachingStart(){
 const routines=useStore(s=>s.S.routines||[]),nav=useNavigate()
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const load=()=>api('/api/trainer/lessons').then(setData)
 useEffect(()=>{load().catch(()=>setError(t('Could not load lessons.')))},[])
 const write=async(id,action)=>{setBusy(true);try{await api('/api/trainer/lessons/'+action,{method:'POST',body:JSON.stringify({id,status:'completed'})});await load()}catch(e){setError(t(e.code==='no-credits'?'Add lesson credits before confirming attendance.':'Could not save. Please try again.'))}finally{setBusy(false)}}
 const start = async l => {
   const current=useStore.getState().S.active
   if(current){if(current.teaching?.lessonId===l.id){nav('/workout');return}setError(t('Finish or discard the current workout first.'));return}
   if(!l.routineId||!routines.some(r=>r.id===l.routineId)){try{await api('/api/trainer/lessons/start',{method:'POST',body:JSON.stringify({id:l.id})});nav('/teach/simple/'+l.id)}catch{setError(t('Could not save. Please try again.'))}return}
   setBusy(true)
   try{await api('/api/trainer/lessons/start',{method:'POST',body:JSON.stringify({id:l.id})});const person=data.contacts.find(c=>c.id===l.memberId);beginWorkout([l.routineId],Number(person?.weight)||null,{teaching:{lessonId:l.id,memberId:l.memberId,memberName:person?.name||''},studentHistory:(data.memberWorkouts||[]).filter(w=>w.memberId===l.memberId)});nav('/workout')}
   catch{setError(t('Could not save. Please try again.'))}finally{setBusy(false)}
 }
 if(!data)return <p>{error||t('Loading…')}</p>
 const today=new Date().toDateString(),rows=data.lessons.filter(l=>l.status==='scheduled'&&new Date(l.start).toDateString()===today).sort((a,b)=>a.start-b.start)
 return <div className="narrow"><div className="hdr"><h1>{t('Teach a lesson')}</h1></div>{error&&<p role="alert">{error}</p>}<Section title={t('Today’s lessons')} footer={t('Starting does not deduct credits. Confirm attendance after the lesson.')}>
 {!rows.length&&<p className="tr-pad muted">{t('No lessons on this day.')}</p>}{rows.map(l=><div className="tr-lesson-item" key={l.id}><Row title={data.contacts.find(c=>c.id===l.memberId)?.name||t('Member')} subtitle={l.focus||t('No training plan today')} value={new Date(l.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}/><SelectRow title={t('Training routine')} value={l.routineId||''} options={[{value:'',label:t('Choose a training routine')},...routines.map(r=>({value:r.id,label:r.name}))]} onChange={routineId=>api('/api/trainer/lessons/plan',{method:'POST',body:JSON.stringify({id:l.id,routineId})}).then(load)}/>{l.startedAt?<><p className="muted small">{t('Lesson started at {0}',new Date(l.startedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))}</p><Button variant="tinted" disabled={busy} onClick={()=>start(l)}>{t('Resume teaching')}</Button></>:<Button variant="tinted" disabled={busy||l.start>Date.now()} onClick={()=>start(l)}>{t('Start teaching')}</Button>}</div>)}
 </Section></div>
}
