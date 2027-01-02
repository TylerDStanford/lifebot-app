// Recovery code = existing pairing bytes + private CSU path + an independent phone-generated AES key.
const Vault=(()=>{
 const config='ant.vault.1',turns='jarvis.ai.turns',enc=new TextEncoder()
 const read=()=>JSON.parse(localStorage.getItem(config)||'null')
 const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16))
 const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
 const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const exportKey=code=>b64(bytes(code)).replace(/\+/g,'-').replace(/\//g,'_')
 const stamp=n=>n?new Date(n*1000).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Not received'
 const hash=async data=>hexAI(await crypto.subtle.digest('SHA-256',enc.encode(data)))
 const sign=async(k,data)=>{
  const key=await crypto.subtle.importKey('raw',k,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(data)))
 }
 let running=false,timer,notice='',versions=[],draft=''
 const stop=m=>{throw new Error(m)}
 async function request(code,action,fields={}){
  const message=JSON.stringify({action,time:Math.floor(Date.now()/1000),...fields})
  const gate=await sign(bytes(code.slice(0,32)),'ant-backup-auth-v1')
  const body=hexAI(await sign(gate,message))+'.'+message
  const path=new TextDecoder().decode(bytes(code.slice(32,56)))
  if(!/^\/~C[0-9]{9}$/.test(path))stop('Invalid recovery address.')
  const res=await fetch('https://www.cs.colostate.edu'+path+'/ant-backup.php',{method:'POST',headers:{'Content-Type':'text/plain'},body,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000)})
  if(!res.ok)stop(({401:'Check your device clock.',403:'Pairing code rejected.',404:'Backup unavailable.',409:'Another device saved first. Review versions before syncing.',413:'Backup too large. Export your data locally.'})[res.status]||'Backup server unavailable.')
  const r=await res.json()
  if(!Array.isArray(r.versions)||typeof r.head!=='string'||r.versions.some(x=>!Array.isArray(x)||!/^\d{12}$/.test(x[0])||!Number.isInteger(x[1])))stop('Invalid server response.')
  if(r.versions.length>5||(r.versions[0]?.[0]||'')!==r.head)stop('Invalid version list.')
  versions=r.versions
  return r
 }
 const aes=code=>crypto.subtle.importKey('raw',bytes(code.slice(56)),'AES-GCM',false,['encrypt','decrypt'])
 const params=iv=>({name:'AES-GCM',iv,additionalData:enc.encode('Ant backup v1')})
 async function seal(code,raw){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data=new Uint8Array(await crypto.subtle.encrypt(params(iv),await aes(code),enc.encode(raw)))
  const pack=new Uint8Array(data.length+12);pack.set(iv);pack.set(data,12)
  if(pack.length>1125000)stop('Backup too large. Export locally in Memory.')
  return b64(pack)
 }
 async function open(code,blob){
  try{
   const data=un64(blob)
   const plain=await crypto.subtle.decrypt(params(data.slice(0,12)),await aes(code),data.slice(12))
   const x=JSON.parse(new TextDecoder().decode(plain))
   if(x.version!==1||!Array.isArray(x.turns)||typeof x.chats!=='boolean')throw Error()
   validate(JSON.stringify(x.records))
   return x
  }catch{stop('Check your recovery code or choose another saved version. Nothing was restored.')}
 }
 function snapshot(chats){
  if(localStorage.getItem(K)!==baseline)stop('Reload Ant to see newer entries in another tab.')
  const records={...S}
  delete records.sleepTopic;delete records.reviewedMail;delete records.synced
  if(!chats)delete records.chat
  validate(JSON.stringify(records))
  return JSON.stringify({version:1,chats,records,turns:chats?aiTurns():[]})
 }
 function paint(){
  const panel=document.getElementById('vaultPanel')
  if(panel){
   const states=Array.from(panel.querySelectorAll('details'),d=>d.open)
   panel.outerHTML=card()
   document.querySelectorAll('#vaultPanel details').forEach((d,i)=>d.open=!!states[i])
  }
 }
 function remember(v){
  localStorage.setItem(config,JSON.stringify(v))
 }
 async function sync(){
  const v=read()
  if(!v||running||document.hidden||!localStorage.getItem(pairKey))return
  if(v.code.slice(0,32)!==localStorage.getItem(pairKey)){notice='Backup paused. Pairing changed.';paint();return}
  await run(async()=>{
   const raw=snapshot(v.chats),digest=await hash(raw)
   const remote=await request(v.code,'list')
   if(read()?.code!==v.code||localStorage.getItem(pairKey)!==v.code.slice(0,32))return
   if(remote.head!==v.head){
    if(!remote.head)stop('Cloud copy missing. Local data kept.')
    const latest=await request(v.code,'get',{version:remote.head})
    const data=await open(v.code,latest.blob),latestDigest=await hash(JSON.stringify(data))
    if(JSON.stringify(data)===raw){v.head=remote.head;v.digest=digest;v.at=remote.versions[0][1]}
    else if(digest===v.digest&&!waitingAI&&!chatDraft&&!Array.from(document.querySelectorAll('#app input,#app textarea')).some(el=>el.value!==el.defaultValue&&el.type!=='checkbox')&&snapshot(v.chats)===raw&&!document.querySelector('dialog[open],input:focus,textarea:focus,select:focus')&&!document.hidden){
     apply(v.code,data,remote.head,remote.versions[0][1],false,latestDigest);return
    }else stop('Newer cloud copy. Your local edits are safe. Review versions in You.')
   }else if(digest!==v.digest){
    const blob=await seal(v.code,raw)
    const saved=await request(v.code,'put',{base:v.head,blob})
    v.head=saved.head;v.at=saved.versions[0][1];v.digest=digest
   }
   if(read()?.code!==v.code||localStorage.getItem(pairKey)!==v.code.slice(0,32))return
   v.checked=Math.floor(Date.now()/1000);remember(v)
   if(snapshot(v.chats)!==raw)changed()
   else{notice='Up to date'}
  })
 }
 async function run(fn){
  if(running)return
  running=true;notice='Checking…';paint()
  try{await fn()}catch(e){notice=e.name==='Error'?e.message:'Unable to sync. Local data kept. Retry when connected.'}
  finally{running=false;paint()}
 }
 function changed(){
  if(!localStorage.getItem(config))return
  notice='Changes waiting to sync';paint()
  clearTimeout(timer);timer=setTimeout(()=>{if(running)changed();else sync()},2500)
 }
 function apply(code,data,head,at,older,digest){
  const pair=code.slice(0,32),prior=localStorage.getItem(pairKey)
  if(prior&&prior!==pair)stop('Disconnect the other paired account first.')
  if(localStorage.getItem(K)!==baseline)stop('Reload before restoring.')
  const next=data.records
  delete next.sleepTopic;delete next.reviewedMail;delete next.synced
  for(const k of ['sleepTopic','reviewedMail','synced'])if(S[k]!==undefined)next[k]=S[k]
  if(!data.chats&&S.chat)next.chat=S.chat
  const raw=JSON.stringify(next);validate(raw)
  const keys=[K,turns,config,pairKey,sharingKey]
  const priorValues=keys.map(k=>localStorage.getItem(k))
  try{
   if(baseline)localStorage.setItem('lifebot.beforeImport',baseline)
   if(!localStorage.getItem(sharingKey)&&!prior)localStorage.setItem(sharingKey,JSON.stringify({records:false,history:false}))
   if(data.chats)localStorage.setItem(turns,JSON.stringify(data.turns))
   localStorage.setItem(pairKey,pair)
   localStorage.setItem(K,raw)
   remember({code,head,at,chats:data.chats,digest:older?'':digest,checked:Math.floor(Date.now()/1000)})
  }catch{
   keys.forEach((k,i)=>priorValues[i]===null?localStorage.removeItem(k):localStorage.setItem(k,priorValues[i]))
   stop('Not enough local storage to restore. Export a copy first.')
  }
  location.reload()
 }
 function dialog(html){
  const box=document.getElementById('vaultBox')
  box.innerHTML='<article><b>Encrypted backup</b><button onclick="Vault.close()">Close</button></article>'+html
  if(!box.open)box.showModal()
 }
 function close(){
  const box=document.getElementById('vaultBox')
  box.close();box.replaceChildren();draft=''
 }
 function begin(){
  const pair=localStorage.getItem(pairKey)
  if(!pair){connectCalendar();return}
  if(read())return
  const route=JSON.parse(localStorage.getItem(cacheKey)||'null')?.inbox||''
  const path=route.match(/^https:\/\/www\.cs\.colostate\.edu(\/~C[0-9]{9})\//)?.[1]
  if(!path){notice='Refresh Overnight reviews in Work, then try again.';paint();return}
  draft=pair+hexAI(enc.encode(path))+hexAI(crypto.getRandomValues(new Uint8Array(32)))
  dialog('<p>Save this recovery code in a password manager outside Ant. It unlocks your backup and pairs another device. Anyone with it can read your data.</p><code class=secret>'+exportKey(draft)+'</code><p><button onclick="Vault.copy()">Copy recovery code</button></p><p>Only encrypted records go to CSU. Five versions are kept. Keep the app open until the first upload finishes.</p><label><input id=vChats type=checkbox checked> Include saved chats</label><p><label><input id=vSaved type=checkbox> I saved the code outside Ant.</label></p><button onclick="Vault.enable()">Enable backup & sync</button><p id=vMessage role=status></p>')
 }
 async function copy(){
  try{await navigator.clipboard.writeText(exportKey(draft));$('#vMessage').textContent='Copied. Save it somewhere private.'}
  catch{$('#vMessage').textContent='Select the code above and copy it manually.'}
 }
 async function enable(){
  if(!draft||running||!$('#vSaved').checked){if($('#vMessage'))$('#vMessage').textContent='Save the code and check the box first.';return}
  const code=draft,chats=$('#vChats').checked
  await run(async()=>{
   const r=await request(code,'list')
   if(code!==draft||read())return
   if(r.head){close();stop('A backup already exists. Use Restore with the original recovery code.')}
   remember({code,chats,head:'',digest:'',at:0})
   close()
  })
  if($('#vMessage'))$('#vMessage').textContent=notice
  if(read())await sync()
 }
 function recover(){
  dialog('<p>Enter the recovery code from your password manager. You can preview before replacing any entries.</p><input type=password aria-label="Recovery code" id=vCode autocomplete=off autocapitalize=none spellcheck=false><button onclick="Vault.restoreVersion()">Check backup</button><p id=vMessage role=status></p>')
 }
 async function restoreVersion(version){
  const field=$('#vCode')
  const text=field?.value.replace(/\s/g,'')
  await run(async()=>{
   if(field&&!/^[\w-]{80}$/.test(text))stop('Enter the complete 80-character code.')
   const code=field?hexAI(un64(text)):read().code
   const r=await request(code,'get',version?{version}:{})
   const data=await open(code,r.blob),digest=await hash(JSON.stringify(data))
   if(field&&!field.isConnected)return
   const old=!!version&&version!==r.head
   const at=r.versions.find(x=>x[0]===(version||r.head))[1]
   if(!confirm('Use the backup from '+stamp(at)+' with '+data.records.logs.length+' logs, '+data.records.todos.length+' tasks and '+data.records.goals.length+' goals? This replaces local entries'+(data.chats?' and chats':'')+'. '+(old?'It will become the latest cloud version. ':'')+'Export any unsynced edits first.')){notice='Restore canceled';return}
   apply(code,data,r.head,at,old,digest)
  })
  if($('#vMessage'))$('#vMessage').textContent=notice
 }
 async function keepLocal(){
  const v=read(),head=versions[0]?.[0]
  if(!v||!head||running||head===v.head)return
  if(!confirm('Make this device’s data the newest version? The other version will remain in recent backups.'))return
  await run(async()=>{
   const r=await request(v.code,'get',{version:head})
   if(r.head!==head)stop('Another change arrived. Review the latest version again.')
   await open(v.code,r.blob)
   if(read()?.code!==v.code||localStorage.getItem(pairKey)!==v.code.slice(0,32))return
   const raw=snapshot(v.chats),digest=await hash(raw),blob=await seal(v.code,raw)
   const result=await request(v.code,'put',{base:head,blob})
   if(read()?.code!==v.code||localStorage.getItem(pairKey)!==v.code.slice(0,32))return
   remember({...v,head:result.head,at:result.versions[0][1],checked:Math.floor(Date.now()/1000),digest})
   notice='Local copy synced'
   if(snapshot(v.chats)!==raw)changed()
  })
 }
 function disconnect(){
  if(running||!confirm('Stop syncing on this device? Keep your recovery code. Saved versions remain encrypted on CSU.'))return
  localStorage.removeItem(config);versions=[];notice='';render()
 }
 function card(){
  const v=read(),money=receiptData(),calendar=schoolData()
  const feeds=[['Calendar',calendar?.at,3],['Deadlines',calendar?.mailAt,3],['Gumroad',money?.store?.at,3],['Company mail',money?.sources?.company?.at,3],['Personal mail',money?.sources?.personal?.at,3],['Reviews',JSON.parse(localStorage.getItem(cacheKey)||'null')?.at,14]]
  const delayed=feeds.filter(([,at,h])=>!at||Date.now()/1000-at>h*3600000).length
  const health=(title,at,hours)=>'<div class=vLine><b>'+title+'</b><span>'+stamp(at)+(at&&Date.now()/1000-at>hours*3600?' · delayed':'')+'</span></div>'
  const bits=versions.map(([id,t])=>'<button class=link onclick="Vault.restoreVersion(\''+id+'\')">'+stamp(t)+(id===versions[0][0]?' · latest':'')+'</button>').join('')
  return '<section class=card id=vaultPanel><h2>Backup & sync</h2>'+
  (v?health('Last backup',v.at,999999)+health('Last check',v.checked,24)+'<small>Records'+(v.chats?' and chats':' only')+' · syncs while open</small>':'<p>Keep an encrypted copy of your entries and restore them on another device.</p>')+
  '<p role=status>'+esc(notice||(v?'Checking saved version…':'Backup is off'))+'</p>'+
  (v?'<button onclick="Vault.sync()">Sync now</button><details><summary>Recovery options</summary>'+(versions.length&&v.head!==versions[0][0]?'<button class=link onclick="Vault.keepLocal()">Keep my local changes</button>':'')+bits+'<button class=link onclick="Vault.disconnect()">Stop sync on this device</button></details>':'<button onclick="Vault.begin()">'+(localStorage.getItem(pairKey)?'Set up backup':'Pair to enable backup')+'</button><button class=link onclick="Vault.recover()">Restore with code</button>')+
  '<details><summary>System health · '+(!localStorage.getItem(pairKey)?'not paired':delayed?delayed+' need attention':'up to date')+'</summary>'+feeds.map(row=>health(...row)).join('')+'<small>Last data received on this device</small><button class=link onclick="Vault.refresh()">Refresh connections</button></details></section>'
 }
 async function refresh(){
  await Promise.allSettled([syncSchool(),syncMoney(),pullReview(),sync()])
  paint()
 }
 function init(){
  $('#vaultBox').addEventListener('cancel',close)
  addEventListener('online',sync)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  setInterval(()=>{if(!document.hidden){sync();paint()}},300000)
  sync()
 }
 return {init,refresh,sync,card,changed,begin,enable,close,copy,recover,restoreVersion,disconnect,keepLocal,paint}
})()
