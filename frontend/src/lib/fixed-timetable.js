import {scheduleLesson} from '../../../api/trainers/lessons.js'
export function applyFixedTimetable(ledger,date,scope='day',tableId){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('invalid-time')
 const first=new Date(date+'T12:00:00');if(!Number.isFinite(+first)||first.getFullYear()!==Number(date.slice(0,4))||first.getMonth()+1!==Number(date.slice(5,7))||first.getDate()!==Number(date.slice(8,10)))throw new Error('invalid-time')
 if(!['day','week'].includes(scope))throw new Error('invalid-scope')
 if(scope==='week')first.setDate(first.getDate()-(first.getDay()+6)%7)
 let next=structuredClone(ledger);const added=[],existing=[],conflicts=[]
 for(let i=0;i<(scope==='week'?7:1);i++){
  const day=new Date(first);day.setDate(first.getDate()+i)
  const iso=`${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`
  for(const r of ledger.fixedRules||[]){
   if(tableId!==undefined&&(r.tableId||'default')!==tableId)continue
   if(!r.days.includes(day.getDay())||!(ledger.contacts||[]).some(c=>c.id===r.memberId&&!c.archived))continue
   const id=`fixed_${r.id}_${iso}`,item={id,memberId:r.memberId,date:iso,time:r.time}
   if(next.lessons.some(l=>l.id===id)){existing.push(item);continue}
   const [h,m]=r.time.split(':').map(Number),start=new Date(day);start.setHours(h,m,0,0)
   try{next=scheduleLesson(next,{...r,id,start:+start,end:+start+r.duration*60000});added.push(item)}catch(e){if(e.message!=='schedule-conflict')throw e;conflicts.push(item);next={...next,lessons:[...next.lessons,{id,memberId:r.memberId,start:+start,end:+start+r.duration*60000,status:'scheduled',focus:r.focus||'',routineId:r.routineId||''}]}}
  }
 }
 return {ledger:next,added,existing,conflicts}
}
