const pairKey='jarvis.pair.v1', cacheKey='jarvis.report.v1'
let reportStatus='',briefBusy=false
function reportCard(){
 const paired=!!localStorage.getItem(pairKey)
 const r=JSON.parse(localStorage.getItem(cacheKey)||'null')
 const stamp=ts=>new Date(ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
 return `<div id="reviewWrap">${agenda()}<section id="overnight" class="card" style="overflow-wrap:anywhere">
 <div class="row"><b class="sp">Overnight reviews</b>${paired?'<button class="link" onclick="pullReview()">Refresh</button>':''}</div>
 ${r?.ready?`<p><b>${esc(r.title)}</b> · ${r.finished?stamp(r.finished.replace(' ','T')+'Z'):'Earlier review'}</p>
 <div style="white-space:pre-line">${esc(r.ready.replaceAll('**',''))}</div>
 <details><summary>Read the exchange</summary><b>Codex proposed</b><p>${esc(r.plan)}</p><b>Claude reviewed</b><p>${esc(r.review)}</p></details>`:paired?'<p>Waiting for a completed review.</p>':''}
 ${r?`<p class="mu">Latest saved review · ${+r.pending} queued<br>Server snapshot ${stamp(r.at*1000)}</p>`:''}
 <div class="mu" role="status">${esc(reportStatus)}</div>
 ${paired?'<details><summary>Review settings</summary><p>One overnight review at most. Up to two Codex turns and one Claude turn, 9 PM–8 AM Mountain.</p><button class="link" onclick="forgetReview()">Disconnect this device</button></details>':
 '<p class="mu">Connect once to see the latest project recommendation and how the assistants reached it.</p><form class="entry" onsubmit="event.preventDefault();pullReview(this.elements.code.value)"><label>Private pairing code<input name="code" type="password" autocomplete="off" required></label><button>Connect reviews</button></form>'}
 </section></div>`
}
function paintReview(){
 const el=document.getElementById('reviewWrap')
 if(el)el.outerHTML=reportCard()
}
function forgetReview(){
 if(briefBusy||!confirm('Disconnect this device and stop cloud sync? Save your backup recovery code first.'))return
 localStorage.removeItem('jarvis.ai.turns');{localStorage.removeItem(financeKey);localStorage.removeItem(schoolKey)};localStorage.removeItem('ant.vault.1');localStorage.removeItem(pairKey);localStorage.removeItem(cacheKey);reportStatus='';paintReview()
}
async function pullReview(input){
 const code=(input??localStorage.getItem(pairKey)??'').replace(/[\s-]/g,'').toLowerCase()
 if(!code||briefBusy)return
 briefBusy=true
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000)
 try{
  if(!/^[a-f0-9]{32}$/.test(code))throw Error()
  const bytes=Uint8Array.from(code.match(/../g),x=>parseInt(x,16))
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  const topic='jr'+Array.from(hash.slice(0,20),x=>x.toString(16).padStart(2,'0')).join('')
  const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt'])
  const response=await fetch('https://ntfy.sh/'+topic+'/json?poll=1&since=all',{cache:'no-store',referrerPolicy:'no-referrer',signal:abort.signal})
  if(!response.ok)throw Error()
  let best
  for(const line of (await response.text()).trim().split('\n')){
   try{
    const blob=Uint8Array.from(atob(JSON.parse(line).message),x=>x.charCodeAt(0))
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12)},key,blob.slice(12))
    const data=JSON.parse(new TextDecoder().decode(raw))
    if(data.at>(best?.at||0))best=data
   }catch{}
  }
  if(!best)throw Error()
  if(input===undefined&&localStorage.getItem(pairKey)!==code)return
  const prev=JSON.parse(localStorage.getItem(cacheKey)||'null')
  if(localStorage.getItem(pairKey)!==code){localStorage.removeItem(financeKey);localStorage.removeItem(schoolKey)}
  localStorage.setItem(pairKey,code);syncSchool()
  if(input!==undefined)syncMoney()
  if(!prev||best.at>=prev.at)localStorage.setItem(cacheKey,JSON.stringify(best))
  importGoals(best.goals)
  reportStatus='Updated · '+new Date().toLocaleTimeString()
 }catch{reportStatus=input?'Could not pair. Check the code and connection.':'Offline or unavailable. Showing saved data if available.'}
 finally{clearTimeout(timer);briefBusy=false;paintReview()}
}
