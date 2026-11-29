import { expect,it } from 'vitest'
import { lessonTimeline } from './lesson-timeline.js'
it('positions a 90-minute class at 08:10 once, spanning the hour boundary',()=>{
 const start=+new Date(2026,10,29,8,10),next=+new Date(2026,10,29,9,40)
 const rows=lessonTimeline([{id:'one',start,end:start+90*60000,status:'scheduled'},{id:'two',start:next,end:next+60*60000,status:'scheduled'},{id:'cancel',start,end:start+3600000,status:'cancelled'}])
 expect(rows.events).toHaveLength(2)
 expect(rows.events[0].offset).toBe(10)
 expect(rows.events[0].duration).toBe(90)
 expect(rows.events[1].offset).toBe(rows.events[0].offset+rows.events[0].duration)
})
it('extends the time axis for early and late classes',()=>{
 const start=+new Date(2026,10,29,7,15),late=+new Date(2026,10,29,21,30)
 const rows=lessonTimeline([{start,end:start+3600000,status:'scheduled'},{start:late,end:late+90*60000,status:'scheduled'}])
 expect(rows.startHour).toBe(7);expect(rows.endHour).toBe(23)
})
