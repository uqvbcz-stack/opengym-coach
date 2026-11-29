import {expect,it} from 'vitest'
import {applyFixedTimetable} from './fixed-timetable.js'
const ledger=()=>({version:1,contacts:[{id:'a'}],credits:[],lessons:[],fixedRules:[{id:'rule',memberId:'a',days:[1,3,5],time:'08:15',duration:90,focus:'Legs',routineId:'routine'}]})
it('applies Monday through Sunday with precise local times and preserves manual additions',()=>{
 const source=ledger(),manual={id:'manual',memberId:'a',start:+new Date(2026,10,24,15),end:+new Date(2026,10,24,16),status:'scheduled'};source.lessons.push(manual)
 const r=applyFixedTimetable(source,'2026-11-25','week')
 expect(r.added).toHaveLength(3);expect(source.lessons).toHaveLength(1)
 expect(r.ledger.lessons.find(l=>l.id==='manual')).toEqual(manual)
 const first=r.ledger.lessons.find(l=>l.id==='fixed_rule_2026-11-23')
 expect(new Date(first.start).getHours()).toBe(8);expect(new Date(first.start).getMinutes()).toBe(15)
 expect(first.end-first.start).toBe(90*60000);expect(first.routineId).toBe('routine')
 const again=applyFixedTimetable(r.ledger,'2026-11-25','week');expect(again.added).toHaveLength(0);expect(again.existing).toHaveLength(3)
})
it('retains conflicts and keeps cancelled occurrences cancelled',()=>{
 const source=ledger(),start=+new Date(2026,10,25,9)
 source.lessons.push({id:'manual',memberId:'a',start,end:start+3600000,status:'scheduled'})
 const conflict=applyFixedTimetable(source,'2026-11-25');expect(conflict.conflicts).toHaveLength(1);expect(conflict.added).toHaveLength(0);expect(conflict.ledger.lessons).toHaveLength(2)
 const applied=applyFixedTimetable(ledger(),'2026-11-25');applied.ledger.lessons[0].status='cancelled'
 expect(applyFixedTimetable(applied.ledger,'2026-11-25').existing).toHaveLength(1)
 expect(applyFixedTimetable(applied.ledger,'2026-11-25').ledger.lessons[0].status).toBe('cancelled')
})
it('ignores archived contacts and rejects invalid dates',()=>{
 const l=ledger();l.contacts[0].archived=true
 expect(applyFixedTimetable(l,'2026-11-25').added).toHaveLength(0)
 expect(()=>applyFixedTimetable(ledger(),'2026-02-30')).toThrow('invalid-time')
})
