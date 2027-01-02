let aiStatus='',waitingAI=false,chatDraft='',aiQuestion=''
const aiTurns=()=>JSON.parse(localStorage.getItem('jarvis.ai.turns')||'[]')
function scrollChat(){const box=$('#messages');if(box)box.scrollTop=box.scrollHeight}
function forgetAI(){
 if(!waitingAI&&confirm('Clear AI messages on this device? Local commands and saved tasks will stay.')){
  localStorage.removeItem('jarvis.ai.turns');Vault.changed();aiStatus='';render()
 }
}
function chatRows(){
 return [...(S.chat||[]).map(m=>({...m,ai:false})),...aiTurns().map(m=>({...m,ai:true}))].sort((a,b)=>(a.ts||0)-(b.ts||0))
}
function nextItems(){
 return S.todos.filter(t=>!t.done).sort((a,b)=>Number(b.id===S.focusId)-Number(a.id===S.focusId)||(a.due||'9999').localeCompare(b.due||'9999'))
}
function focusCard(){
 const tasks=nextItems(),t=tasks[0]
 if(!t)return `<section class="card"><b>What’s one thing you want to finish?</b><div class="chips"><button onclick="prefill('Add task ')">+ Task</button><button onclick="reply('Brief me')">Show my plan</button></div></section>`
 const due=t.due? t.due<today()?'Overdue · '+t.due:t.due===today()?'Due today':'Due '+t.due:'No deadline'
 return `<section class="card next"><div class="row"><b class="sp">${S.focusId===t.id?'Pinned':'Next up'}</b><small>${esc(due)}</small></div>
 <p>${esc(t.text)}</p><div class="row"><button onclick="finishFocus()">Done</button>
 <select class="sp" aria-label="Choose priority" onchange="S.focusId=this.value;save();render()"><option value="">Auto · earliest due</option>${tasks.map(x=>`<option value="${esc(x.id)}" ${x.id===S.focusId?'selected':''}>Pin · ${esc(x.text)}</option>`).join('')}</select></div></section>`
}
function finishFocus(){
 const t=nextItems()[0]
 if(!t||!confirm('Mark this task complete?\n'+t.text))return
 t.done=true;t.completed=today();delete S.focusId
 save();render()
}
function draftTask(i){
 const row=chatRows()[i]
 if(!row)return
 const suggested=row.a.split('\n').map(x=>x.replace(/^[\s#*•-]+/,'').trim()).find(x=>x.length>12)||row.a
 const text=prompt('Edit the task for today before saving',suggested.slice(0,300))?.trim()
 if(!text)return
 if(S.todos.some(t=>!t.done&&t.text.trim().toLowerCase()===text.toLowerCase()))return alert('That task is already open.')
 S.todos.push({id:uid(),text,due:today()});save();render()
}
function chatView(){
 const paired=!!localStorage.getItem(pairKey),rows=chatRows(),ideas=S.ideas||[]
 return `<header class="brand"><b>◈ ANT</b><button class="link" onclick="showHelp()">Commands</button></header>
 ${focusCard()}
 <section class="card assistant">
 <div id="messages" aria-live="polite">${rows.map((m,i)=>`<p class="question">${esc(m.q)}</p><small>${m.ai?'Ant · AI':'Ant · Local'}</small><p>${esc(m.a)}</p>${m.ai?`<button class="link" onclick="draftTask(${i})">+ Make task</button>`:''}`).join('')||'<p>Tell me what you’re working on. Try “Show tasks” or “Add task draft a video”.</p>'}
 ${waitingAI?`<p class="question">${esc(aiQuestion)}</p>`:''}</div>
 <div class="chips">${['Check my plan','Coach me','Brief me','Show tasks','Show goals','Profit','YouTube'].map(s=>`<button onclick="reply('${s}')">${s}</button>`).join('')}</div>
 <form id="ask" onsubmit="event.preventDefault();localSend()">
 <div class="row"><input class="sp" name="promptText" aria-label="Message Ant" maxlength="1000" placeholder="Message Ant…" value="${esc(chatDraft)}" oninput="chatDraft=this.value" required><button type="button" class="g" onclick="dictate()">Mic</button></div>
 <div class="row"><button class="sp g" type="submit">Run locally</button><button class="sp" type="button" onclick="sendAI(this.form.elements.promptText.value)" ${!paired||waitingAI?'disabled':''}>Ask AI</button></div></form>
 <div class="mu" role="status">${esc(aiStatus)}</div>
 <p class="mu">Enter runs a local command. ${paired?'Only Ask AI sends your question and selected context to Codex.':'Pair under Overnight reviews on Today to use AI.'}</p>
 ${sharingPanel()}
 <button class="link" onclick="forgetAI()">Clear AI messages</button></section>
 <details class="card" ${ideas.length?'':'hidden'}><summary>Ideas for later (${ideas.length})</summary>${ideas.map((x,i)=>`<p>${esc(x.text)}</p><button class="g" onclick="ideaTask(${i})">Turn into task</button>`).join('')}</details>`
}
function localSend(){
 const q=$('#ask input').value.trim()
 if(!q)return
 if(!reply(q)){chatDraft=q;$('#ask input').focus()}
}

const utf=new TextEncoder()
const hexAI=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
async function sendAI(text){
 const q=text.trim(),code=localStorage.getItem(pairKey)
 if(!q||!code||waitingAI)return
 aiQuestion=q;chatDraft='';waitingAI=true;aiStatus='Thinking…';render();scrollChat()
 try{
  const raw=Uint8Array.from(code.match(/../g),x=>parseInt(x,16))
  const url=async side=>'https://ntfy.sh/jc'+hexAI(await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...utf.encode(side)]))).slice(0,40)
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  const id=hexAI(crypto.getRandomValues(new Uint8Array(16)))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data={id,at:Math.floor(Date.now()/1000),q,...antPayload()}
  if(utf.encode(JSON.stringify(data)).length>11500)throw Error('shorten')
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode('ask')},key,utf.encode(JSON.stringify(data)))
  const body=btoa(String.fromCharCode(...iv,...new Uint8Array(cipher)))
  const dest=snapshot().inbox
  if(!dest||new URL(dest).origin!=='https://www.cs.colostate.edu')throw Error('refresh')
  const gate=await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...utf.encode('inbox')]))
  const signer=await crypto.subtle.importKey('raw',gate,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const signed=data.at+'.'+body
  const mac=hexAI(await crypto.subtle.sign('HMAC',signer,utf.encode(signed)))
  const res=await fetch(dest,{method:'POST',body:mac+'.'+signed,redirect:'error',referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error()
  const endpoint=await url('reply')+'/json?poll=1&since=5m'
  const until=Date.now()+160000
  while(Date.now()<until&&localStorage.getItem(pairKey)===code){
   await new Promise(r=>setTimeout(r,3500))
   const poll=await fetch(endpoint,{cache:'no-store',referrerPolicy:'no-referrer'})
   if(!poll.ok)throw Error()
   for(const line of (await poll.text()).trim().split('\n')){
    let m
    try{
     const blob=Uint8Array.from(atob(JSON.parse(line).message),x=>x.charCodeAt(0))
     m=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12),additionalData:utf.encode('reply')},key,blob.slice(12))))
    }catch{continue}
    if(m.id!==id||localStorage.getItem(pairKey)!==code)continue
    if(m.error){aiStatus=m.a;return}
    localStorage.setItem('jarvis.ai.turns',JSON.stringify([...aiTurns(),{q,a:m.a,ts:Date.now()}].slice(-8)));Vault.changed()
    aiStatus=m.left+' AI messages left today · resets at midnight Mountain'
    if(tab==='chat')speak(m.a)
    return
   }
  }
  throw Error()
 }catch(e){aiStatus=e.message==='refresh'?'Tap Refresh under Overnight reviews on Today, then try again.':e.message==='shorten'?'Please shorten your question.':'No reply received. The request may have counted. No automatic retry.'}
 finally{
  waitingAI=false;aiQuestion=''
  if(!aiStatus.includes('left today')&&!chatDraft)chatDraft=q
  if(tab==='chat'){render();scrollChat()}
 }
}
