import CoachWeek from './CoachWeek.jsx'
import FixedTimetable from './FixedTimetable.jsx'
import LessonBooking from './LessonBooking.jsx'
import {useUI} from '../store/useUI.js'
import { lessonTimeline } from '../lib/lesson-timeline.js'
import DateField from './DateField.jsx'
import SwipeRow from './SwipeRow.jsx'
import Icon from './Icon.jsx'
import { getMember } from '../lib/trainer-api.js'
import { effectiveRoutines } from '../lib/history.js'
import { useEffect, useState, useRef } from 'react'
import { api } from '../lib/coaching-local.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.js'
import { Section, Button, TextField, TextArea, SelectRow } from './ui.jsx'
import { confirmSheet } from '../sheets.jsx'

const messages = {
  'schedule-conflict': 'This time overlaps another lesson.',
  'schedule-conflict': 'This time overlaps another lesson.',
  'no-credits': 'Add lesson credits before confirming attendance.',
  'lesson-not-started': 'This lesson has not started yet.',
  'lesson-already-closed': 'This lesson is already closed.',
}

export default function TrainerLessons({ members = [], mode = 'detail' }) {
  const openSheet=useUI(s=>s.openSheet)
  const bookingRef = useRef(null)
  const [plans, setPlans] = useState({})
  const memberKey = members.filter(m => !m.paused && !m.member.id.startsWith('contact_')).map(m => m.member.id).join(',')

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [memberId, setMemberId] = useState('')
  const [date, setDate] = useState(todayISO)
  const [time, setTime] = useState('09:00')
  const [duration, setDuration] = useState('60')
  const [focus, setFocus] = useState('')
  const [booking, setBooking] = useState(false)
  const [count, setCount] = useState('10')
  const active = members.filter(m => !m.paused)
  const selected = active.some(m => m.member.id === memberId) ? memberId : active[0]?.member.id || ''
  const load = () => api('/api/trainer/lessons').then(setData)
  useEffect(() => { let live = true; api('/api/trainer/lessons').then(d => { if (live) setData(d) }).catch(() => { if (live) setError(t('Could not load lessons.')) }); return () => { live = false } }, [])
  const write = async (path, body) => {
    if (busy) return
    setBusy(true); setError('')
    try { await api('/api/trainer/lessons/' + path, { method: 'POST', body: JSON.stringify(body) }); await load(); setBooking(false) }
    catch (e) { setError(t(messages[e.code] || 'Could not save. Please try again.')) }
    finally { setBusy(false) }
  }
  const schedule = e => {
    e.preventDefault()
    const start = new Date(`${date}T${time}`).getTime()
    write('schedule', { memberId: selected, start, end: start + Number(duration) * 60000, focus })
  }
  const close = (lesson, status) => {
    if (status === 'completed') return confirmSheet({ title: t('Confirm attendance?'), message: t('One lesson credit will be deducted.'), confirmText: t('Confirm'), onConfirm: () => write('status', { id: lesson.id, status }) })
    confirmSheet({ title: t('Cancel lesson?'), message: t('No lesson credits will be deducted.'), confirmText: t('Cancel lesson'), danger: true, onConfirm: () => write('status', { id: lesson.id, status }) })
  }
  const lessons = (data?.lessons || []).filter(l => {
    const d = new Date(l.start)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` === date
  }).sort((a, b) => a.start - b.start)
  const timeline = lessonTimeline(lessons)
  const pickTime = minute => openSheet(close=><LessonBooking date={date} minute={minute} members={active} close={close} done={load}/>)
  return <><Section title={t(mode === 'credits' ? 'Credit management' : 'Lessons & schedule')} footer={t('Credits are deducted only after you confirm attendance. Cancelled lessons cost no credits.')}>
    {error && <p role="alert" className="tr-pad">{error}</p>}
    {!data && !error && <p className="tr-pad muted">{t('Loading…')}</p>}
    {(mode === 'detail' || mode === 'credits') && active.length > 0 && <div className="tr-lesson-form">
      {active.length > 1 && <label>{t('Member')}<select className="input" value={selected} onChange={e => setMemberId(e.target.value)}>{active.map(m => <option key={m.member.id} value={m.member.id}>{m.member.name}</option>)}</select></label>}
      <div className="tr-credit-balance"><span>{t('Remaining lessons')}</span><strong>{data?.balances?.[selected] ?? '—'}<small>{t('Lesson units')}</small></strong></div>
      <form className="tr-credit-purchase" onSubmit={e => { e.preventDefault(); write('credits', { id: crypto.randomUUID(), memberId: selected, count: Number(count) }) }}>
        <label>{t('Purchased lessons')}<TextField type="number" min="1" max="10000" step="1" required value={count} onChange={e => setCount(e.target.value)} /></label>
        <Button type="submit" variant="tinted" disabled={busy || !data}>{t('Add lesson credits')}</Button>
      </form>
    </div>}
    {mode !== 'credits'  && <div className="tr-lesson-form">
      <CoachWeek date={date} onChange={setDate} members={members} lessons={data?.lessons||[]} done={load}/>

    </div>
    }
    {mode === 'schedule' && data && <>
      <div className="coach-course-actions"><FixedTimetable date={date} members={members} done={load}/><Button variant="tinted" icon="plus" disabled={!active.length} onClick={()=>pickTime(8*60)}>{t('Add lesson')}</Button></div>
      <div className="coach-timeline" style={{height:(timeline.endHour-timeline.startHour)*90}}>
        {Array.from({length:timeline.endHour-timeline.startHour+1},(_,i)=>timeline.startHour+i).map(hour=><div key={hour} className="coach-time-line" style={{top:(hour-timeline.startHour)*90}}><time>{String(hour).padStart(2,'0')}:00</time></div>)}
        {Array.from({length:timeline.endHour-timeline.startHour},(_,i)=>timeline.startHour+i).map(hour=><button key={hour} className="coach-time-slot" style={{top:(hour-timeline.startHour)*90,height:90}} disabled={!active.length} aria-label={t('Add lesson at {0}',String(hour).padStart(2,'0')+':00')} onClick={e=>{const y=e.clientY-e.currentTarget.getBoundingClientRect().top;pickTime(hour*60+(e.detail===0?0:Math.min(55,Math.max(0,Math.round(y/90*60/5)*5))))}} />)}
        {timeline.events.map(l=><SwipeRow key={l.id} className={'coach-time-event'+(l.duration<40?' compact':'')+(l.conflict?' time-conflict':'')} style={{top:l.offset*1.5,height:l.duration*1.5,left:`calc(${58*(1-(l.lane||0)/(l.lanes||1))}px + ${100*(l.lane||0)/(l.lanes||1)}%)`,width:`calc(${100/(l.lanes||1)}% - ${58/(l.lanes||1)}px - ${l.lanes>1?4:0}px)`,right:'auto'}} canDelete={l.status==='scheduled'&&!busy} onDelete={()=>close(l,'cancelled')} deleteLabel={t('Cancel lesson')} deleteName={t('Cancel lesson')}>
          <div className="tr-course" title={`${members.find(m=>m.member.id===l.memberId)?.member.name||''} ${new Date(l.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}–${new Date(l.end).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`} tabIndex={0} onKeyDown={e=>{if(e.key==='Delete'&&l.status==='scheduled'&&!busy)close(l,'cancelled')}}>
            <div className="tr-course-copy" role="button" tabIndex={0} aria-label={t('Edit lesson time')} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.click()}} onClick={()=>l.status==='scheduled'?openSheet(close=><LessonBooking date={date} minute={new Date(l.start).getHours()*60+new Date(l.start).getMinutes()} members={active} close={close} done={load} initialLesson={l}/>):useUI.getState().toast(t('Undo completion before changing lesson details'))}><strong>{members.find(m=>m.member.id===l.memberId)?.member.name}<span className="tr-course-status">{t(l.status==='completed'?'Completed':'Scheduled')}</span></strong><small>{new Date(l.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}–{new Date(l.end).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})} · {Math.round((l.end-l.start)/60000)} {t('Minutes')}</small>{l.conflict&&<span className="coach-conflict-label">{t('Time conflict · tap to edit')}</span>}<p>{l.focus||members.find(m=>m.member.id===l.memberId)?.member.planNotes||t('No training plan today')}</p></div>
            <Button className="coach-complete-button" variant="tinted" size="xs" icon="check" aria-label={t(l.status==='completed'?'Completed':'Finish teaching')} disabled={busy||l.status==='cancelled'||(l.status!=='completed'&&l.start>Date.now())} onClick={()=>l.status==='completed'?confirmSheet({title:t('Undo lesson completion?'),message:t('Return to scheduled and refund one credit. Exercise records are kept.'),confirmText:t('Undo completion'),onConfirm:()=>write('reopen',{id:l.id})}):close(l,'completed')}>{t(l.status==='completed'?'Completed · edit':'Finish teaching')}</Button>
          </div>
        </SwipeRow>)}
      </div>
    </>}
    {mode !== 'credits' && data && lessons.length === 0 && <p className="tr-pad muted">{t('No lessons on this day.')}</p>}
    {lessons.filter(l => mode !== 'credits' && l.status !== 'cancelled' && (mode !== 'schedule' || new Date(l.start).getHours() < 8 || new Date(l.start).getHours() >= 22)).map(l => <div key={l.id} className="tr-lesson-item">
      <div><strong>{members.find(m => m.member.id === l.memberId)?.member.name || t('Member')}</strong><div className="muted small">{new Date(l.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}–{new Date(l.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {t(l.status === 'completed' ? 'Completed' : l.status === 'cancelled' ? 'Cancelled' : 'Scheduled')}</div></div>
      {l.status === 'scheduled' && <div className="tr-lesson-actions"><Button size="sm" variant="tinted" icon="check" disabled={busy || l.start > Date.now()} onClick={() => close(l, 'completed')}>{t('Confirm attendance')}</Button><Button size="sm" variant="tinted" icon="xmark" className="tr-cancel-lesson" disabled={busy} onClick={() => close(l, 'cancelled')}>{t('Cancel lesson')}</Button></div>}
    </div>)}
  </Section>
    {mode === 'credits' && data && <Section title={t('Credit transactions')}>{[
      ...(data.credits||[]).filter(c=>c.memberId===selected).map(c=>({id:c.id,at:c.at,delta:c.count,label:t('Purchased lessons')})),
      ...(data.lessons||[]).filter(l=>l.memberId===selected).flatMap(l=>(l.statusHistory?.length?l.statusHistory:l.status==='completed'?[{status:'completed',at:l.closedAt||l.end}]:[]).filter(h=>h.status==='completed'||h.status==='reopened').map((h,i)=>({id:l.id+'_'+i,at:h.at,delta:h.status==='reopened'?1:-1,label:t(h.status==='reopened'?'Completion reversed':'Completed lessons')})))
    ].sort((a,b)=>b.at-a.at).map(x=><div key={x.id} className="coach-ledger-row"><div><strong>{x.label}</strong><time>{new Date(x.at).toLocaleString()}</time></div><b className={x.delta>0?'credit-in':'credit-out'}>{x.delta>0?'+':''}{x.delta}</b></div>)}</Section>}
  {mode !== 'credits' && lessons.some(l => l.status === 'cancelled') && <Section title={t('Cancelled lessons today')}>
    {lessons.filter(l => l.status === 'cancelled').map(l => <div key={l.id} className="tr-lesson-item"><strong>{members.find(m => m.member.id === l.memberId)?.member.name || t('Member')}</strong><span className="muted small">{new Date(l.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {t('Cancelled')}</span>{l.focus && <span className="muted small">{l.focus}</span>}<Button size="sm" variant="tinted" icon="plus" disabled={busy} onClick={()=>write('restore',{id:l.id})}>{t('Restore booking')}</Button></div>)}
  </Section>}</>
}
