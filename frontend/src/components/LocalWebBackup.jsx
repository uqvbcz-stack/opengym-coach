import {useRef,useState} from 'react'
import {useStore} from '../store/useStore.js'
import {Section,Button} from './ui.jsx'
import {confirmSheet} from '../sheets.jsx'
export default function LocalWebBackup(){
 const file=useRef(null),[message,setMessage]=useState('')
 const exportData=()=>{const payload={format:'opengym-local-web-v1',created:new Date().toISOString(),personal:useStore.getState().S,coaching:JSON.parse(localStorage.getItem('opengym_private_coaching_v1')||'null')};const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='opengym-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const restore=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>30*1024*1024)throw Error();const data=JSON.parse(await f.text());if(data.format!=='opengym-local-web-v1'||!Array.isArray(data.personal?.workouts)||!Array.isArray(data.personal?.routines)||data.coaching&&(!Array.isArray(data.coaching.lessons)||!Array.isArray(data.coaching.credits)||!Array.isArray(data.coaching.contacts)))throw Error();confirmSheet({title:'恢复本机备份？',message:'将替换当前设备上的个人与教练记录，请先导出当前备份。',confirmText:'恢复备份',danger:true,onConfirm:()=>{localStorage.setItem('gym_state_v1',JSON.stringify(data.personal));if(data.coaching)localStorage.setItem('opengym_private_coaching_v1',JSON.stringify(data.coaching));else localStorage.removeItem('opengym_private_coaching_v1');location.reload()}})}catch{setMessage('无法读取此备份文件。')}finally{e.target.value=''}}
 return <Section title="本机备份" footer="数据只保存在当前浏览器或主屏幕 App 中。换手机、清理网站数据前，请导出备份。"><div className="tr-lesson-form tr-contact-form"><Button variant="tinted" onClick={exportData}>导出个人与教练数据</Button><Button onClick={()=>file.current?.click()}>从备份恢复</Button><input ref={file} type="file" accept="application/json,.json" hidden onChange={restore}/>{message&&<p role="alert">{message}</p>}</div></Section>
}
