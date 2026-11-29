import {applyFixedTimetable} from './fixed-timetable.js'
// Device-local coaching records, isolated from member login accounts and sharing grants.
import { createLedger, addCredit, scheduleLesson, setLessonStatus, remainingLessons, restoreLesson, reopenLesson } from '../../../api/trainers/lessons.js'
const KEY = 'opengym_private_coaching_v1'
function read() {
  const saved = localStorage.getItem(KEY)
  if (saved) { const ledger=JSON.parse(saved); return demoHistory(ledger) }
  const ledger = { ...createLedger(), contacts: [] }
  if (import.meta.env.VITE_COACHING_DEMO === '1') {
    ledger.contacts = ['小林','小陈','小周','小李','小王'].map((name,i) => ({ id:'contact_demo_'+i,name,gender:i%2?'female':'male',age:25+i,height:165+i*3,weight:60+i*4,goal:'提升力量与体能',notes:'',created:Date.now() }))
    ledger.credits = ledger.contacts.map((c,i) => ({ id:'demo_credit_'+i,memberId:c.id,count:12+i*3,at:Date.now() }))
    ledger.lessons = [8,10,13,16,19,21].map((hour,i) => { const d=new Date(); d.setHours(hour,0,0,0); return {id:'demo_lesson_'+i,memberId:ledger.contacts[i%5].id,start:+d,end:+d+3600000,status:i===2?'cancelled':'scheduled',focus:i%2?'胸部训练 · 推举与上肢力量':'腿部训练 · 深蹲与灵活性'} })
  }
  return demoHistory(ledger)
}
function demoHistory(ledger) {
  if(import.meta.env.VITE_COACHING_DEMO==='1' && !ledger.demoHistoryV3 && (ledger.contacts||[]).some(c=>c.id==='contact_demo_0')) {
    const now=new Date()
    const people=(ledger.contacts||[]).filter(c=>c.id.startsWith('contact_demo_'))
    for(let m=0;m<12;m++) {
      const count=8+m*2
      for(let i=0;i<count;i++) {
        const d=new Date(now.getFullYear(),now.getMonth()-11+m,2+(i%25),8+(i%10),i%2?15:10)
        if(+d>Date.now())continue
        const c=people[(i+m)%people.length]
        ledger.lessons.push({id:`demo_history_${m}_${i}`,memberId:c.id,start:+d,end:+d+(i%3===0?90:60)*60000,status:'completed',closedAt:+d+(i%3===0?90:60)*60000,focus:i%2?'胸部与上肢力量':'腿部与核心训练',demo:true})
      }
    }
    people.forEach((c,i)=>ledger.credits.push({id:'demo_history_credit_'+i,memberId:c.id,count:60,at:+new Date(now.getFullYear(),now.getMonth()-11,1),demo:true}))
    for(const l of ledger.lessons)if(l.id==='demo_lesson_0'){const d=new Date(l.start);d.setHours(8,10,0,0);l.start=+d;l.end=+d+90*60000}
    ledger.demoHistoryV3=true
  }
  if(import.meta.env.VITE_COACHING_DEMO==='1'&&!ledger.demoFixedWeekV1){
    const people=(ledger.contacts||[]).filter(c=>c.id.startsWith('contact_demo_')&&!c.archived)
    if(people.length){
      const rules=[]
      for(let day=1;day<=7;day++)for(let slot=0;slot<3;slot++){const person=people[(day+slot-1)%people.length];rules.push({id:`demo_fixed_${day}_${slot}`,memberId:person.id,days:[day%7],time:slot===0?(day%2?'10:00':'08:15'):slot===1?'14:00':'19:00',duration:slot===0&&day%2===0?90:60,focus:slot===0?'腿部与核心训练':slot===1?'胸部与上肢训练':'体能与灵活性',routineId:'',demo:true})}
      ledger.fixedRules=[...(ledger.fixedRules||[]),...rules];ledger.demoFixedWeekV1=true
    }
  }
  localStorage.setItem(KEY,JSON.stringify(ledger));return ledger
}
export async function api(path, opts = {}) {
  const ledger = read()
  const b = opts.body ? JSON.parse(opts.body) : {}
  const contacts = (ledger.contacts || []).filter(c => !c.archived)
  let next = ledger
  let out = { ok: true }
  const member = id => { if (!contacts.some(c => c.id === id)) throw Object.assign(new Error('not-found'), { code: 'not-found' }) }
  try {
    if (path === '/api/trainer/lessons' && !opts.method) return { ...ledger, allContacts: ledger.contacts || [], contacts, balances: Object.fromEntries(contacts.map(c => [c.id, remainingLessons(ledger, c.id)])) }
    if(path==='/api/trainer/fixed/table'){
      const name=String(b.name||'').trim().slice(0,80);if(!name)throw new Error('invalid-name')
      next={...ledger,fixedTables:[...(ledger.fixedTables||[]),{id:crypto.randomUUID(),name}]}
    }else if(path==='/api/trainer/lessons/batch'){
      member(b.memberId);if(!Array.isArray(b.cards)||!b.cards.length||b.cards.length>50||!['day','week'].includes(b.scope))throw new Error('invalid-batch')
      if(b.scope==='week')applyFixedTimetable({...ledger,fixedRules:[]},b.week,'week')
      const base=new Date(b.week+'T12:00:00');base.setDate(base.getDate()-(base.getDay()+6)%7)
      const tableId=b.saveFixed?crypto.randomUUID():null,tableName=String(b.tableName||'').trim().slice(0,80)
      if(b.saveFixed&&(b.scope!=='week'||!tableName))throw new Error('invalid-name')
      let draft=structuredClone(ledger);const rules=[]
      for(const c of b.cards){
        if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)||!Number.isInteger(Number(c.duration)))throw new Error('invalid-time')
        let iso=c.date
        if(b.scope==='week'){if(!Number.isInteger(c.weekday)||c.weekday<0||c.weekday>6)throw new Error('invalid-time');const d=new Date(base);d.setDate(base.getDate()+(c.weekday+6)%7);iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
        applyFixedTimetable({...ledger,fixedRules:[]},iso,'day')
        const ruleId=crypto.randomUUID(),id=tableId?`fixed_${ruleId}_${iso}`:crypto.randomUUID(),start=+new Date(`${iso}T${c.time}`)
        draft=scheduleLesson(draft,{id,memberId:b.memberId,start,end:start+Number(c.duration)*60000,focus:c.focus,routineId:c.routineId})
        if(tableId)rules.push({id:ruleId,tableId,memberId:b.memberId,days:[c.weekday],time:c.time,duration:Number(c.duration),focus:String(c.focus||'').slice(0,300),routineId:String(c.routineId||'')})
      }
      next=tableId?{...draft,fixedTables:[...(draft.fixedTables||[]),{id:tableId,name:tableName}],fixedRules:[...(draft.fixedRules||[]),...rules]}:draft
    }else if(path==='/api/trainer/fixed/save'){
      member(b.memberId)
      if(!Array.isArray(b.days)||!b.days.length||b.days.some(d=>!Number.isInteger(d)||d<0||d>6)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)||!Number.isInteger(b.duration)||b.duration<5||b.duration>480)throw new Error('invalid-timetable')
      if(b.id&&!(ledger.fixedRules||[]).some(r=>r.id===b.id))throw new Error('not-found')
      const rule={tableId:b.tableId||'default',id:b.id||crypto.randomUUID(),memberId:b.memberId,days:[...new Set(b.days)],time:b.time,duration:b.duration,focus:String(b.focus||'').slice(0,300),routineId:String(b.routineId||'')}
      const previous=(ledger.fixedRules||[]).find(r=>r.id===b.id)
      const kept=(ledger.fixedRules||[]).filter(r=>r.id!==b.id)
      if(previous&&b.days.length===1){const otherDays=previous.days.filter(d=>d!==b.days[0]);if(otherDays.length){kept.push({...previous,days:otherDays});rule.id=crypto.randomUUID()}}
      next={...ledger,fixedRules:[...kept,rule]}
    }else if(path==='/api/trainer/fixed/remove'){
      next={...ledger,fixedRules:(ledger.fixedRules||[]).filter(r=>r.id!==b.id)}
    }else if(path==='/api/trainer/fixed/apply'){
      const result=applyFixedTimetable(ledger,b.date,b.scope,b.tableId);out={added:result.added,existing:result.existing,conflicts:result.conflicts};if(b.preview)return out;next=result.ledger
    }else if (path === '/api/trainer/contacts') {
      if (!String(b.name || '').trim()) throw new Error('invalid-name')
      for (const [key,min,max] of [['age',1,120],['height',50,260],['weight',10,500]]) if (b[key] != null && b[key] !== '' && (!Number.isFinite(Number(b[key])) || Number(b[key]) < min || Number(b[key]) > max || (key === 'age' && !Number.isInteger(Number(b[key]))))) throw new Error('invalid-profile')
      const contact = { ...b, name: String(b.name).trim().slice(0,80), id: 'contact_' + crypto.randomUUID(), created: Date.now() }
      next = { ...ledger, contacts: [...(ledger.contacts || []), contact] }; out = { contact }
    } else if (path === '/api/trainer/contacts/update') {
      member(b.id); next = { ...ledger, contacts: ledger.contacts.map(c => c.id === b.id ? { ...c, planNotes: String(b.planNotes || '').slice(0,2000) } : c) }
    } else if (path === '/api/trainer/contacts/remove') {
      member(b.id); next = { ...ledger, contacts: ledger.contacts.map(c => c.id === b.id ? { ...c, archived:true } : c), lessons:ledger.lessons.map(l => l.memberId === b.id && l.status === 'scheduled' ? { ...l, status:'cancelled', closedAt:Date.now() } : l) }
    } else if (path.endsWith('/credits')) {
      member(b.memberId); next = addCredit(ledger, { ...b, id:b.id || crypto.randomUUID(), at:Date.now() })
    } else if (path.endsWith('/schedule')) {
      member(b.memberId); const id=crypto.randomUUID(); next=scheduleLesson(ledger,{ ...b,id }); out={id}
    } else if (path.endsWith('/edit')) {
      const old=ledger.lessons.find(l=>l.id===b.id);member(old?.memberId);if(old.status!=='scheduled')throw new Error('lesson-already-closed')
      const checked=scheduleLesson({...ledger,lessons:ledger.lessons.filter(l=>l.id!==old.id)},{id:old.id,memberId:old.memberId,start:b.start,end:b.end,focus:b.focus,routineId:b.routineId})
      next={...ledger,lessons:ledger.lessons.map(l=>l.id===old.id?{...old,...checked.lessons.find(x=>x.id===old.id)}:l)}
    } else if (path.endsWith('/draft')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId);if(l.status!=='scheduled')throw new Error('lesson-already-closed')
      next={...ledger,lessons:ledger.lessons.map(x=>x.id===b.id?{...x,simpleDraft:{notes:String(b.draft?.notes||'').slice(0,4000),sets:(b.draft?.sets||[]).slice(0,100)}}:x)}
    } else if (path.endsWith('/plan')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId);next={...ledger,lessons:ledger.lessons.map(x=>x.id===b.id?{...x,routineId:String(b.routineId||'')}:x)}
    } else if (path.endsWith('/reopen')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId);next=reopenLesson(ledger,b.id,Date.now())
    } else if (path.endsWith('/restore')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId);next=restoreLesson(ledger,b.id)
    } else if (path.endsWith('/complete')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId)
      next=setLessonStatus(ledger,b.id,'completed',Date.now())
      const history=next.memberWorkouts||[]
      if(!history.some(w=>w.lessonId===b.id))next={...next,memberWorkouts:[...history,{...b.workout,memberId:l.memberId,lessonId:l.id}]}
    } else if (path.endsWith('/start')) {
      const l=ledger.lessons.find(l=>l.id===b.id);member(l?.memberId)
      if(l.status!=='scheduled'||l.start>Date.now())throw new Error('lesson-not-started')
      next={...ledger,lessons:ledger.lessons.map(x=>x.id===b.id?{...x,startedAt:x.startedAt||Date.now()}:x)}
    } else if (path.endsWith('/status')) {
      const l=ledger.lessons.find(l=>l.id===b.id); member(l?.memberId); next=setLessonStatus(ledger,b.id,b.status,Date.now())
    } else throw new Error('unsupported-operation')
    localStorage.setItem(KEY,JSON.stringify(next))
    window.dispatchEvent(new Event('coaching-change'))
    return out
  } catch(e) { e.code ||= e.message; throw e }
}
