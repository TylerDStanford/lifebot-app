const K='lifebot.v2'
let baseline=localStorage.getItem(K)
function validate(raw){
 const x=JSON.parse(raw)
 if(!x||!x.snooze||typeof x.snooze!=='object')throw Error('Invalid state')
 for(const key of ['logs','todos','goals','hub']){
   const list=x[key]??(key==='hub'?[]:null)
   if(!Array.isArray(list)||list.some(v=>!v||typeof v.id!=='string'||!/^[\w-]+$/.test(v.id||'')))throw Error('Invalid item')
   if(new Set(list.map(v=>v.id)).size!==list.length)throw Error('Duplicate id')
 }
 if(x.logs.some(l=>typeof l.type!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(l.date)))throw Error('Invalid log')
 if(x.hub?.some(p=>p.url&&!/^https:\/\/[^\s"<>]+$/.test(p.url)))throw Error('Invalid link')
 if(x.logs.some(l=>l.type==='lift'&&typeof l.exercise!=='string'))throw Error('Missing exercise')
 for(const k of ['chat','ideas','meals'])if(x[k]&&!Array.isArray(x[k]))throw Error('Invalid list')
 if(x.meals?.some(m=>!m||typeof m.what!=='string'))throw Error('Invalid preset')
 return x
}
function restore(){
 try{
  if(baseline!==null)return validate(baseline)
  const prior=localStorage.getItem('lifebot.v1')
  if(prior===null)return {logs:[],todos:[],goals:[],snooze:{}}
  const old=validate(prior)
  localStorage.setItem(K,prior)
  baseline=localStorage.getItem(K)
  if(prior!==baseline)throw Error()
  return old
 }catch(e){
  document.querySelector('#app').textContent='Your earlier data could not be loaded. No previous entries were replaced. Keep browser storage intact and check free space or your backup.'
  throw e
 }
}
let S=restore()
function save(){
 if(localStorage.getItem(K)!==baseline){alert('Another tab updated your data. Reload to see its changes.');location.reload();throw Error('Stale tab')}
 try{const next=JSON.stringify(S);localStorage.setItem(K,next);baseline=next;window.dispatchEvent(new Event('ant-save'))}
 catch(e){alert('Not saved. Check available storage, then reload.');throw e}
}
function importData(input){
 const f=input.files[0];if(!f)return
 f.text().then(raw=>{
   const next=validate(raw)
   if(!confirm('Replace this device’s Ant entries with the selected backup?'))return
   if(baseline)localStorage.setItem('lifebot.beforeImport',baseline)
   S=next;save();location.reload()
 }).catch(()=>alert('Could not load backup. Check its format and free space.'))
}
