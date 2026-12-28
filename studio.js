// Derived values are rebuilt from dated activity on every render.
const attributes=['Fitness','Finances','Education','Productivity','Discipline']
const levels=[1,10,20,30,45,60,75,90,100]
const ranks=['E','D','C','B','A','S','SS','SSS','Monarch']
function progress(){
 const days=new Map(),seen=new Set()
 function award(id,date,slot,points){
  if(!date||seen.has(id))return
  seen.add(id)
  if(!days.has(date))days.set(date,[0,0,0,0,0])
  const row=days.get(date)
  row[slot]=Math.max(row[slot],points)
 }
 const rules={workout:[0,25],lift:[0,25],pt:[0,30],ledger:[1,10],study:[2,25],code:[3,30],meal:[4,10],sleep:[4,10],weight:[4,10]}
 for(const l of S.logs)if(Object.hasOwn(rules,l.type))award(l.id,l.date,...rules[l.type])
 for(const t of S.todos)if(t.done)award('todo'+t.id,t.completed,3,15)
 const totals=attributes.map((_,i)=>[...days.values()].reduce((s,row)=>s+row[i],0))
 const xp=totals.reduce((s,x)=>s+x,0),level=1+Math.floor(xp/250)
 let streak=0
 for(let d=days.has(today())?0:1;days.has(ago(d));d++)streak++
 return {xp,level,rank:ranks[levels.findLastIndex(l=>l<=level)],streak,totals,earned:days.get(today())||[0,0,0,0,0]}
}
const percent=(n,d)=>Math.min(100,Math.max(0,100*n/d||0))
const meter=(n,d)=>`<div class="meter"><i style="width:${percent(n,d)}%"></i></div>`
const go=t=>{tab=t;render();scrollTo(0,0);if(t==='chat')scrollChat()}
function hero(){
 const p=progress(),n=p.earned.filter(Boolean).length
 return `<header class="brand"><b>◈ &nbsp; ANT</b><span>${new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</span></header>
 <section class="rank"><div class="sigil"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="55" stroke-dasharray="3 5"/><path d="M60 9 104 34V86L60 111 16 86V34Z M60 16 98 38V82L60 104 22 82V38Z"/></svg><b style="font-size:${p.rank.length>3?17:32}px">${p.rank}</b></div>
 <div class="sp"><small>LEVEL ${p.level} &nbsp; / &nbsp; ${p.xp.toLocaleString()} XP</small><h1>${n} of 5 active</h1>
 ${meter(p.xp%250,250)}<div class="label">${250-p.xp%250} XP to level up · ${p.streak} day streak</div></div></section>
 <details class="card"><summary>Attributes <span class="mu"> · +${p.earned.reduce((s,x)=>s+x,0)} XP today</span></summary>
 ${attributes.map((a,i)=>`<div class="row attr"><b>${a}</b><span class="sp">${meter(p.totals[i]%100,100)}</span> Lv ${1+Math.floor(p.totals[i]/100)}</div>`).join('')}
 <p class="mu">Your strongest entry per attribute counts each day. Training earns 25–30 XP, a money entry 10, study 25, a finished task or focus session 15–30, and a meal, weigh-in or sleep log 10. A streak counts consecutive days with activity.</p>
 ${p.xp?'<p>✦ First steps · first activity logged</p>':''}${p.streak>=7?'<p>✦ Seven days strong</p>':''}</details>
 <div class="shortcuts"><button onclick="go('log')">+ Meal</button><button onclick="go('log');document.querySelector('#training').open=true;document.querySelector('#training').scrollIntoView()">+ Lift</button><button onclick="go('hub')">Money</button><button onclick="go('review')">Memory</button></div>`
}
function daily(){
 const list=logs('meal',today()),sum=k=>list.reduce((s,x)=>s+(+x[k]||0),0)
 const goal=S.targets||{}
 return `<section class="card"><div class="row"><b class="sp">Nutrition today</b><button class="link" onclick="go('log')">Log meal ›</button></div>
 <div class="grid">${[['kcal','Calories'],['protein','Protein · g']].map(([k,n])=>`<div>${n}<h1>${sum(k)} <span class="mu">/ ${+goal[k]||'—'}</span></h1>${meter(sum(k),goal[k])}</div>`).join('')}</div>
 <div class="mu">${list.length} meals · ${list.filter(x=>!x.kcal).length} without calories</div>
 ${presets()}</section>`
}
const presets=()=>`<div class="chips">${(S.meals||[]).map((m,i)=>`<button onclick="eat(${i})">+ ${esc(m.what)}</button>`).join('')}</div>`
let lastTap=-Infinity
function tapAdd(kind,data){
 const now=performance.now()
 if(now-lastTap<700)return
 lastTap=now
 add(kind,data)
}
function eat(i){const m=S.meals[i];if(m)tapAdd('meal',{what:m.what,kcal:m.kcal,protein:m.protein})}
const num=(k,n,step='1',min='1')=>`<label>${n}<input required type="number" name="${k}" step="${step}" min="${min}" inputmode="decimal"></label>`
const txt=(k,n)=>`<label>${n}<input required name="${k}" maxlength="100"></label>`
const form=(kind,body,submit)=>`<form class="entry" onsubmit="record(event,'${kind}')">${body}<button>${submit}</button></form>`
function record(e,kind){
 e.preventDefault()
 const f=e.target,d=Object.fromEntries(new FormData(f))
 if(!f.isConnected||Object.values(d).some(x=>!x.trim()))return
 if(kind==='targets'){S.targets=d;save();render();return}
 if(kind==='meal'&&d.repeat){
   delete d.repeat
   S.meals=(S.meals||[]).filter(m=>m.what!==d.what).concat(d)
 }
 if(kind==='lift')d.exercise=d.exercise.trim()
 if(kind==='ledger')d.amount=Number(d.amount).toFixed(2)
 if(kind==='weight'&&logs(kind,today()).length){
   Object.assign(logs(kind,today()).at(-1),d);save();render();return
 }
 add(kind,d)
 if(kind==='lift')document.querySelector('#training').open=true
}
function training(){
 const lifts=logs('lift'),names=[...new Set(lifts.map(l=>l.exercise.toLowerCase()))]
 const wt=Array.from({length:7},(_,i)=>Number(logs('weight',ago(6-i)).at(-1)?.lb)).filter(Number.isFinite)
 return `<details class="card" id="training"><summary>Strength · log a set</summary>
 ${form('lift',`<label>Exercise<input name="exercise" required list="movelist" maxlength="80"></label><datalist id="movelist">${names.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>`+num('lb','Weight · lb','0.1','0')+num('reps','Reps'),'Add set')}
 <div class="mu">One entry per set. Each chart shows the heaviest set per day.</div></details>
 ${names.map(n=>{
 const rows=lifts.filter(l=>l.exercise.toLowerCase()===n),last=rows.at(-1),peaks={}
 for(const x of rows)peaks[x.date]=Math.max(peaks[x.date]||0,+x.lb)
 const best=Math.max(...Object.values(peaks)),sets=rows.filter(x=>x.date===last.date)
 return `<article class="card"><b>${esc(last.exercise)}</b> · PR ${best} lb
 <div class="spark">${Object.entries(peaks).slice(-12).map(([date,w])=>`<i title="${esc(date)} · ${w} lb" style="height:${Math.max(5,percent(w,best))}%"></i>`).join('')}</div>
 <p>${esc(last.date)} · ${sets.map(x=>`${+x.lb} × ${+x.reps}`).join(' / ')}</p>
 <p class="mu">Optional next target if your last set felt comfortable with good form: ${+last.lb} lb × ${Number(last.reps)+1}. Otherwise repeat.</p>
 <button class="g" onclick="tapAdd('lift',{exercise:logs('lift')[${lifts.indexOf(last)}].exercise,lb:${+last.lb},reps:${+last.reps}})">Repeat set</button></article>`
 }).join('')}
 <details class="card"><summary>Weight · ${wt.length===7?(wt.reduce((s,x)=>s+x,0)/7).toFixed(1)+' lb average':wt.length+'/7 mornings'}</summary>${form('weight',num('lb','Weight today · lb','0.1'),'Save weight')}</details>`
}
function tracker(){
 return `<h1>Log activity</h1>${daily()}
 <details class="card" open><summary>Meal &amp; macros</summary>
 ${form('meal',txt('what','Meal & portion')+num('kcal','Calories')+num('protein','Protein · g','0.1','0')+'<label><input type="checkbox" name="repeat"> Save for one-tap logging</label>','Log meal')}
 ${(S.meals||[]).map((x,i)=>`<button class="link" onclick="S.meals.splice(${i},1);save();render()">Remove preset · ${esc(x.what)}</button>`).join('')}</details>
 <details class="card"><summary>Daily targets</summary>${form('targets',num('kcal','Calories')+num('protein','Protein · g'),'Set targets')}</details>
 ${training()}
 <details class="card"><summary>School &amp; PT</summary>${form('study',txt('subject','What did you study?')+num('mins','Minutes'),'Log study')+form('pt',num('mins','PT minutes'),'Log PT')}</details>`
}
function money(){
 const rows=logs('ledger'),sum=k=>rows.filter(x=>x.category===k&&x.date.startsWith(String(new Date().getFullYear()))).reduce((s,x)=>s+Math.round(+x.amount*100),0)/100
 const profit=sum('Revenue')-sum('Expense')
 return `<section class="card"><small>BUSINESS · ${new Date().getFullYear()}</small><h1>$${profit.toFixed(2)} profit</h1>
 <p>Revenue $${sum('Revenue').toFixed(2)} · Costs $${sum('Expense').toFixed(2)}</p><p class="mu">Job pay $${sum('Job').toFixed(2)} · Excluded from profit</p>
 <details><summary>Record money</summary>${form('ledger','<select name="category" aria-label="Category"><option>Revenue</option><option>Expense</option><option>Job</option></select>'+txt('source','Source')+num('amount','Amount · USD','0.01','0.01'),'Record')}</details>
 <p class="mu">This device only. Older unclassified money logs stay in Review.</p></section>`
}
function memoryPanel(){
 return `<h1>Memory</h1><p class="mu">Notes stay in this browser. Separate from PC memory and scheduled prompts.</p>
 ${form('memory',txt('note','Add a note'),'Remember')}
 ${logs('memory').map(x=>`<article class="card"><p>${esc(x.note)}</p><button class="link" onclick="changeNote('${x.id}')">Edit</button> <button class="link" onclick="del('${x.id}')">Remove</button></article>`).join('')}
 <details class="card"><summary>Voice settings</summary><p>Speech recognition may use your browser’s speech service. Review the draft before sending it.</p>
 <label><input type="checkbox" ${S.speak?'checked':''} onchange="S.speak=this.checked;save()"> Speak replies</label>
 <select aria-label="Voice" onchange="S.voice=this.value;save()"><option value="">British English if available</option>${(window.speechSynthesis?.getVoices()||[]).filter(v=>v.lang.startsWith('en')).map(v=>`<option value="${esc(v.name)}" ${S.voice===v.name?'selected':''}>${esc(v.name)}</option>`).join('')}</select></details>`
}
function changeNote(id){const x=S.logs.find(x=>x.id===id),v=prompt('Edit note',x.note);if(v?.trim()){x.note=v.trim();save();render()}}
function dictate(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)return alert('Use the microphone on your keyboard to dictate.')
 const mic=new Speech(),input=$('#ask input')
 mic.lang='en-US';mic.onresult=e=>{chatDraft=input.value=e.results[0][0].transcript;input.focus()}
 mic.onend=()=>document.body.classList.remove('listening')
 mic.onerror=()=>alert('Voice input unavailable. Try keyboard dictation.')
 mic.start();document.body.classList.add('listening')
}
function speak(answer){
 if(!S.speak||!window.speechSynthesis)return
 const u=new SpeechSynthesisUtterance(answer);u.lang='en-GB'
 const voices=speechSynthesis.getVoices()
 u.voice=voices.find(v=>v.name===S.voice)||voices.find(v=>v.lang==='en-GB')||null
 speechSynthesis.cancel();speechSynthesis.speak(u)
}
