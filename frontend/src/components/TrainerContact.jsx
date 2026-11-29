import {Workouts} from './TrainerMember.jsx'
import { useStore } from '../store/useStore.js'
import CoachingOverview from './CoachingOverview.jsx'
import { useEffect, useState } from 'react'
import { api } from '../lib/coaching-local.js'
import { t } from '../lib/i18n.js'
import { Section, Button, TextField, TextArea, Segmented, SelectRow } from './ui.jsx'
import TrainerLessons from './TrainerLessons.jsx'
import { useNavigate, useLocation } from 'react-router-dom'
import { confirmSheet } from '../sheets.jsx'

export function ContactForm({ done, cancel }) {
  const [form, setForm] = useState({ name: '', phone: '', goal: '', notes: '', gender: 'unspecified', age: '', height: '', weight: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async e => {
    e.preventDefault(); if (busy) return; setBusy(true); setError('')
    try { await api('/api/trainer/contacts', { method: 'POST', body: JSON.stringify(form) }); done() }
    catch { setError(t('Could not save. Please try again.')) } finally { setBusy(false) }
  }
  return <Section title={t('Create member profile')} footer={t('A private coaching profile. No login account is created.')}><form className="tr-lesson-form tr-contact-form" onSubmit={save}>
    <div className="tr-profile-fields pair">{[['name','Member name','Enter member name'],['phone','Phone','Enter phone number']].map(([key,label,hint]) => <label key={key}>{t(label)}<TextField required={key === 'name'} type={key === 'phone' ? 'tel' : 'text'} maxLength={key === 'name' ? 80 : 40} placeholder={t(hint)} value={form[key]} onChange={e => setForm({ ...form, [key]:e.target.value })} /></label>)}</div>
    <div className="tr-profile-fields pair"><SelectRow title={t('Gender')} value={form.gender} onChange={v=>setForm({...form,gender:v})} options={[['unspecified','Prefer not to say'],['female','Female'],['male','Male'],['other','Other']].map(([value,label])=>({value,label:t(label)}))} />
    <label>{t('Age')}<TextField type="number" min="1" max="120" placeholder={t('Years')} value={form.age} onChange={e => setForm({ ...form, age:e.target.value })} /></label></div>
    <div className="tr-profile-fields pair">{[['height','Height (cm)','For example: 170',50,260],['weight','Weight (kg)','For example: 65',10,500]].map(([key,label,hint,min,max]) => <label key={key}>{t(label)}<TextField type="number" min={min} max={max} step="0.1" placeholder={t(hint)} value={form[key]} onChange={e => setForm({ ...form,[key]:e.target.value })} /></label>)}</div>
    {['goal','notes'].map((key,i) => <label key={key}>{t(['Training goal','Coaching notes'][i])}<TextArea rows={2} maxLength={key === 'goal' ? 300 : 1000} placeholder={t(['For example: build strength and improve posture','Training experience, limitations and other notes'][i])} value={form[key]} onChange={e => setForm({ ...form,[key]:e.target.value })} /></label>)}
    {error && <p role="alert">{error}</p>}<Button type="submit" variant="tinted" disabled={busy}>{t('Save')}</Button><Button type="button" onClick={cancel}>{t('Cancel')}</Button>
  </form></Section>
}

export default function TrainerContact({ id, onBack, removed }) {
  const own=useStore(s=>s.S)
  const nav = useNavigate()
  const loc=useLocation()
  const [tab, setTab] = useState(()=>new URLSearchParams(loc.search).get('tab')==='workouts'?'workouts':'overview')
  const [planNotes, setPlanNotes] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { let live = true; api('/api/trainer/lessons').then(d => { if (live) setData(d) }).catch(() => { if (live) setError(t('Could not load lessons.')) }); return () => { live = false } }, [id])
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p>{t('Loading…')}</p>
  const person = (data.contacts || []).find(c => c.id === id)
  if (!person) return <><Button onClick={onBack}>{t('Back')}</Button><p>{t('Member not found')}</p></>
  const completed = data.lessons.filter(l => l.memberId === id && l.status === 'completed')
  const weekStart = new Date(); weekStart.setHours(0,0,0,0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay()+6)%7))
  return <div className="tr-detail"><Button onClick={onBack}>{t('Back')}</Button><div className="tr-profile-head"><h1>{person.name}</h1><p className="muted">{t('Private coaching profile')}</p></div>
    <Segmented className="tr-profile-tabs" value={tab} onChange={setTab} options={[{value:'overview',label:t('Profile overview')},{value:'workouts',label:t('Training sessions')},{value:'plan',label:t('Plan')},{value:'credits',label:t('Credit management')}]} />
    {tab === 'overview' && <><Section title={t('Member information')}>{[['Gender', t(({male:'Male',female:'Female',other:'Other'})[person.gender] || 'Prefer not to say')], ['Age', person.age], ['Height (cm)', person.height], ['Weight (kg)', person.weight], ['Phone', person.phone], ['Training goal', person.goal], ['Coaching notes', person.notes]].map(([label, value]) => <div className="tr-lesson-item" key={label}><span className="muted small">{t(label)}</span><span>{value || '—'}</span></div>)}</Section>
    <CoachingOverview person={person} lessons={data.lessons.filter(l=>l.memberId===id)} />
    </>}
    {tab === 'workouts' && <Section title={t('Training sessions')}>{(data.memberWorkouts||[]).filter(w=>w.memberId===id&&w.simple).map(w=><div className="tr-card" key={w.id}><strong>{new Date(w.start).toLocaleString()} · {t('Simple teaching')}</strong><p>{w.note}</p>{(w.simpleSets||[]).map((r,i)=><p key={i}>{r.name} · {r.weight||0} kg · {r.sets||0} × {r.reps||0}</p>)}</div>)}<Workouts d={{unit:own.unit,customEx:own.customEx||[],workouts:{list:(data.memberWorkouts||[]).filter(w=>w.memberId===id&&!w.simple).map(w=>({...w,mins:Math.round((w.end-w.start)/60000),volume:w.vol,sets:w.entries.reduce((n,e)=>n+(e.sets||[]).filter(s=>s.done).length,0)})).sort((a,b)=>b.start-a.start)},comments:[]}} /><p className="tr-pad muted small">{t('Attendance without exercise logs is shown in credit management.')}</p></Section>}
    {tab === 'plan' && <Section title={t('Plan')} footer={t('Create and share a routine from your own plan library. The member imports it independently.')}><div className="tr-contact-form tr-lesson-form"><label>{t('Member plan notes')}<TextArea rows={4} placeholder={person.planNotes || t('For example: Monday legs, Wednesday chest')} value={planNotes} onChange={e => setPlanNotes(e.target.value)} /></label>{person.planNotes && <p>{person.planNotes}</p>}<Button variant="tinted" onClick={() => api('/api/trainer/contacts/update',{method:'POST',body:JSON.stringify({id,planNotes})}).then(() => api('/api/trainer/lessons')).then(setData).catch(() => setError(t('Could not save. Please try again.')))}>{t('Save')}</Button><Button variant="tinted" onClick={() => { useStore.getState().update(s=>{s.coachMode=false}); nav('/plan') }}>{t('Open my plan library')}</Button></div></Section>}
    {tab === 'credits' && <TrainerLessons mode="credits" members={[{ member: person }]} /> }
    {error && <p role="alert">{error}</p>}<div className="tr-foot-a"><Button variant="tinted" className="tr-danger" onClick={() => confirmSheet({ title: t('Remove member?'), message: t('The private profile will be archived and future lessons cancelled.'), danger: true, confirmText: t('Remove member'), onConfirm: () => api('/api/trainer/contacts/remove', { method:'POST', body:JSON.stringify({ id }) }).then(removed).catch(() => setError(t('Could not save. Please try again.'))) })}>{t('Remove member')}</Button></div>
  </div>
}
