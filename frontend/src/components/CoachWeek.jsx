import Icon from './Icon.jsx'
import {isoOf,todayISO} from '../lib/format.js'
import {t,dateLocale} from '../lib/i18n.js'
import {Button} from './ui.jsx'
import {datePickerSheet} from './DateField.jsx'
import FixedTimetable from './FixedTimetable.jsx'
const names=['Weekday Sun','Weekday Mon','Weekday Tue','Weekday Wed','Weekday Thu','Weekday Fri','Weekday Sat']
export default function CoachWeek({date,onChange,members,lessons,done}){
 const selected=new Date(date+'T12:00:00'),monday=new Date(selected);monday.setDate(selected.getDate()-(selected.getDay()+6)%7)
 const days=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);return {d,iso:isoOf(d)}})
 const shift=n=>{const d=new Date(selected);d.setDate(d.getDate()+n);onChange(isoOf(d))}
 return <div className="coach-week"><div className="coach-week-toolbar"><button type="button" className="iconbtn" aria-label={t('Previous week')} onClick={()=>shift(-7)}><Icon name="chevronLeft"/></button><Button type="button" size="sm" variant="plain" icon="calendar" onClick={()=>datePickerSheet({value:date,label:t('Date'),onPick:onChange})}>{monday.getMonth()+1}/{monday.getDate()} – {days[6].d.getMonth()+1}/{days[6].d.getDate()}</Button><button type="button" className="iconbtn" aria-label={t('Next week')} onClick={()=>shift(7)}><Icon name="chevronRight"/></button></div>
 <div className="coach-week-days" role="group" aria-label={t('Week schedule')}>{days.map(({d,iso})=>{const rows=lessons.filter(l=>l.status!=='cancelled'&&isoOf(new Date(l.start))===iso),count=rows.length,conflict=rows.some(l=>rows.some(o=>o.id!==l.id&&l.start<o.end&&l.end>o.start));return <button type="button" key={iso} className={(iso===date?'selected ':'')+(iso===todayISO()?'today':'')+(conflict?' conflicted':'')} title={conflict?t('Time conflicts'):undefined} aria-pressed={iso===date} onClick={()=>onChange(iso)}><span>{t(names[d.getDay()])}</span><strong>{d.getDate()}</strong><small>{count?t('{0} scheduled lessons',count):'—'}</small></button>})}</div><div className="coach-week-caption"><span>{selected.toLocaleDateString(dateLocale(),{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</span>{date!==todayISO()&&<Button type="button" size="xs" onClick={()=>onChange(todayISO())}>{t('Today')}</Button>}</div></div>
}
