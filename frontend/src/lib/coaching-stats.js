export function coachingStats(lessons, contacts, now = new Date()) {
 const end = +now
 const week = new Date(now); week.setHours(0,0,0,0); week.setDate(week.getDate()-(week.getDay()+6)%7)
 const month = new Date(now.getFullYear(),now.getMonth(),1)
 const year = new Date(now.getFullYear(),now.getMonth()-11,1)
 const completed = lessons.filter(l=>l.status==='completed' && Number.isFinite(l.start) && l.start<=end)
 const counts = list => ({ week:list.filter(l=>l.start>=+week).length, month:list.filter(l=>l.start>=+month).length, year:list.filter(l=>l.start>=+year).length })
 const monthly = list => Array.from({length:12},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-11+i,1); const next=new Date(d.getFullYear(),d.getMonth()+1,1);return {key:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,label:String(d.getMonth()+1),count:list.filter(l=>l.start>=+d&&l.start<+next).length}})
 const ids=[...new Set([...contacts.map(c=>c.id),...lessons.map(l=>l.memberId)])]
 const members=ids.map(id=>{const c=contacts.find(c=>c.id===id);const rows=completed.filter(l=>l.memberId===id);return {id,name:c?.name||'',archived:c?.archived||!c,...counts(rows),monthly:monthly(rows)}}).sort((a,b)=>b.month-a.month||b.year-a.year||a.name.localeCompare(b.name))
 return { ...counts(completed), members, monthly:monthly(completed), cancelledMonth:lessons.filter(l=>l.status==='cancelled'&&l.start>=+month&&l.start<=end).length, scheduledMonth:lessons.filter(l=>l.status==='scheduled'&&l.start>=+month&&l.start<+new Date(now.getFullYear(),now.getMonth()+1,1)).length, activeMonth:new Set(completed.filter(l=>l.start>=+month).map(l=>l.memberId)).size }
}

export function teachingWindow(range, now = new Date()) {
 const end=+now
 if(range==='all') return {start:0,end}
 if(range==='year') return {start:+new Date(now.getFullYear(),0,1),end}
 if(range==='month') return {start:+new Date(now.getFullYear(),now.getMonth(),1),end}
 if(range==='week'){const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return {start:+d,end}}
 return {start:end-Number(range)*86400000,end}
}
export function monthlyTeaching(lessons, start, end) {
 const first=new Date(start||Math.min(end,...lessons.map(l=>l.start))),last=new Date(end)
 const count=(last.getFullYear()-first.getFullYear())*12+last.getMonth()-first.getMonth()+1
 return Array.from({length:count},(_,i)=>{const d=new Date(first.getFullYear(),first.getMonth()+i,1),next=new Date(d.getFullYear(),d.getMonth()+1,1);return {key:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,label:String(d.getMonth()+1),count:lessons.filter(l=>l.start>=+d&&l.start<+next).length}})
}
