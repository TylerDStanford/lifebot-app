let aiMode=false,aiStatus='',waitingAI=false
const aiTurns=()=>JSON.parse(localStorage.getItem('jarvis.ai.turns')||'[]')
function switchChat(on){
 aiMode=on;render()
 const box=$('#messages');if(box)box.scrollTop=box.scrollHeight
}
function forgetAI(){
 if(!waitingAI&&confirm('Clear the AI conversation on this device?')){
  localStorage.removeItem('jarvis.ai.turns');aiStatus='';render()
 }
}
function aiPanel(){
 const paired=!!localStorage.getItem(pairKey)
 return `<section class="card assistant"><div class="row"><b class="sp">Jarvis · Codex</b><button class="link" onclick="forgetAI()">Clear chat</button></div>
 <div id="messages" aria-live="polite">${aiTurns().map(m=>`<p class="question">${esc(m.q)}</p><p>${esc(m.a)}</p>`).join('')||'<p>What’s on your mind? I can help you think through an idea, compare options or make a plan.</p>'}</div>
 <div role="status" class="mu">${esc(aiStatus)}</div>
 ${paired?`<form id="ask" class="row" onsubmit="event.preventDefault();sendAI(this.elements.promptText.value)"><input class="sp" name="promptText" required maxlength="1000" placeholder="Ask a question…" aria-label="Ask AI" ${waitingAI?'disabled':''}><button type="button" class="g" onclick="dictate()" ${waitingAI?'disabled':''}>Mic</button><button ${waitingAI?'disabled':''}>Send</button></form>`:'<p>Connect reviews on Today to use this device.</p>'}
 <p class="mu">Uses ChatGPT plan usage. Sends your question and recent AI chat via Ant to Codex. No automatic access to logs or projects. Switch to Local to change records.</p></section>`
}
const utf=new TextEncoder()
const hexAI=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
async function sendAI(text){
 const q=text.trim(),code=localStorage.getItem(pairKey)
 if(!q||!code||waitingAI)return
 waitingAI=true;aiStatus='Thinking…';render()
 try{
  const raw=Uint8Array.from(code.match(/../g),x=>parseInt(x,16))
  const url=async side=>'https://ntfy.sh/jc'+hexAI(await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...utf.encode(side)]))).slice(0,40)
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  const id=hexAI(crypto.getRandomValues(new Uint8Array(16)))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data={id,at:Math.floor(Date.now()/1000),q,history:aiTurns().slice(-4).map(m=>[m.q.slice(0,250),m.a.slice(0,450)])}
  while(data.history.length&&utf.encode(JSON.stringify(data)).length>2850)data.history.shift()
  if(utf.encode(JSON.stringify(data)).length>2850)throw Error('shorten')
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
    localStorage.setItem('jarvis.ai.turns',JSON.stringify([...aiTurns(),{q,a:m.a}].slice(-8)))
    aiStatus=m.left+' AI messages left today · resets at midnight Mountain'
    if(tab==='chat'&&aiMode)speak(m.a)
    return
   }
  }
  throw Error()
 }catch(e){aiStatus=e.message==='refresh'?'Tap Refresh under Overnight reviews on Today, then try again.':e.message==='shorten'?'Please shorten your question.':'No reply received. The request may have counted. No automatic retry.'}
 finally{waitingAI=false;if(tab==='chat'&&aiMode){switchChat(true);if(!aiStatus.includes('left today')&&$('#ask input'))$('#ask input').value=q}}
}
