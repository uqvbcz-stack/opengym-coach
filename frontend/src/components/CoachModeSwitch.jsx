import { useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { Segmented } from './ui.jsx'
import { t } from '../lib/i18n.js'
export default function CoachModeSwitch() {
 const S=useStore(s=>s.S), nav=useNavigate(), loc=useLocation()
 const section=loc.pathname.split('/')[1]
 if (!S.coachEnabled) return null
 if (!['plan','stats','trainer'].includes(section)) return null
 const isPlan=section==='plan',isStats=section==='stats'
 return <div className="narrow coach-mode-switch"><Segmented value={S.coachMode?'coach':'personal'} onChange={v=>{useStore.getState().update(s=>{s.coachMode=v==='coach';s.coachOnHome=true});if(section==='trainer'&&v==='personal')nav('/plan');if(section==='stats'&&loc.pathname!=='/stats')nav('/stats')}} options={[{value:'personal',label:t(isPlan?'Personal plans':isStats?'Personal statistics':'Personal plans')},{value:'coach',label:t(isPlan?'Teaching schedule':isStats?'Coaching statistics':'Teaching schedule')}]} /></div>
}
