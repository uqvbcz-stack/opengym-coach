import { expect,it } from 'vitest'
import { coachingStats } from './coaching-stats.js'
it('counts local calendar periods and excludes unconfirmed, cancelled and future lessons',()=>{
 const now=new Date(2026,10,29,12), ts=(y,m,d)=>+new Date(y,m,d,10)
 const lesson=(id,start,status='completed')=>({id,memberId:'a',start,status})
 const stats=coachingStats([lesson('today',ts(2026,10,29)),lesson('month',ts(2026,10,1)),lesson('year',ts(2025,11,1)),lesson('old',ts(2025,10,30)),lesson('future',ts(2026,11,1)),lesson('cancel',ts(2026,10,2),'cancelled'),lesson('pending',ts(2026,10,3),'scheduled')],[{id:'a',name:'Alex',archived:true},{id:'b',name:'Sam'}],now)
 expect(stats.month).toBe(2);expect(stats.week).toBe(1);expect(stats.year).toBe(3)
 expect(stats.members[0].archived).toBe(true)
 expect(stats.members[1].month).toBe(0)
 expect(stats.monthly).toHaveLength(12)
 expect(stats.monthly.reduce((n,m)=>n+m.count,0)).toBe(stats.year)
})

it('supports calendar years and the original rolling 1M/3M/1Y ranges',async()=>{
 const {teachingWindow,monthlyTeaching}=await import('./coaching-stats.js')
 const now=new Date(2026,10,29,12)
 expect(teachingWindow('year',now).start).toBe(+new Date(2026,0,1))
 expect(teachingWindow('30',now).start).toBe(+now-30*86400000)
 expect(teachingWindow('90',now).start).toBe(+now-90*86400000)
 expect(teachingWindow('365',now).start).toBe(+now-365*86400000)
 expect(teachingWindow('all',now).start).toBe(0)
 expect(monthlyTeaching([],teachingWindow('year',now).start,+now)).toHaveLength(11)
})
