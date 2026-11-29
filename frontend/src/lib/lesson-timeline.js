export function lessonTimeline(lessons) {
 const active=lessons.filter(l=>l.status!=='cancelled')
 const minute = stamp => {const d=new Date(stamp);return d.getHours()*60+d.getMinutes()}
 const startHour=Math.min(8,...active.map(l=>Math.floor(minute(l.start)/60)))
 const endHour=Math.min(24,Math.max(22,...active.map(l=>Math.ceil((minute(l.start)+(l.end-l.start)/60000)/60))))
 const events=active.map(l=>({...l,offset:minute(l.start)-startHour*60,duration:Math.min((l.end-l.start)/60000,endHour*60-minute(l.start))}))
 const sorted=events.slice().sort((a,b)=>a.start-b.start),groups=[]
 let group=[],until=0
 for(const event of sorted){if(group.length&&event.start>=until){groups.push(group);group=[]}group.push(event);until=Math.max(group.length===1?0:until,event.end)}
 if(group.length)groups.push(group)
 for(const items of groups){const ends=[];for(const event of items){let lane=ends.findIndex(end=>end<=event.start);if(lane<0)lane=ends.length;ends[lane]=event.end;event.lane=lane}for(const event of items){event.lanes=ends.length;event.conflict=items.some(other=>other.id!==event.id&&event.start<other.end&&event.end>other.start)}}
 return {startHour,endHour,events}
}
