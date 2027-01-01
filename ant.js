let sessions={},weights={},restEnd=0,restLength=90
const workoutDay=()=>today()
const sessionKey=pt=>today()+(pt?'-pt':'-gym')
let weekOffset=0,historyOpen=false,filterName='',historyLimit=6
function hydrateTraining(){
 sessions={};weights={}
 for(const l of S.logs){
  if(l.type==='weight'&&Number.isFinite(+l.lb))weights[l.date]=+l.lb
  if(l.type!=='lift'&&l.type!=='pt')continue
  const pt=l.type==='pt'
  const list=sessions[l.date+(pt?'-pt':'-gym')]??=[]
  list.push({id:l.id,name:String(l.exercise||(pt?'ROTC PT':'Lift')),x:pt?l.mins:l.lb,y:pt?l.miles:l.reps,group:l.group})
 }
}
const groups={'bench press':'Chest','overhead press':'Shoulders','lat pulldown':'Back','barbell row':'Back','squat':'Quads','romanian deadlift':'Hamstrings','running':'Legs','circuit training':'Full body'}
const groupNames=['Chest','Shoulders','Back','Biceps','Triceps','Quads','Hamstrings','Glutes','Calves','Core','Legs','Full body','Other']
const groupFor=r=>r.group||groups[r.name.toLowerCase()]||'Other'
function records(){
 const best=new Map(),wins=[]
 for(const day of Object.keys(sessions).sort().filter(k=>k.endsWith('-gym'))){
  const today=new Map()
  for(const r of sessions[day]){
   const name=r.name.trim().toLowerCase()
   if(!today.has(name)||+r.x>+today.get(name).x)today.set(name,r)
  }
  for(const [n,r] of today){
   if(best.has(n)&&+r.x>best.get(n))wins.push({day,r})
   best.set(n,Math.max(best.get(n)||0,+r.x))
  }
 }
 return wins.reverse()
}
function clockRest(){
 const left=Math.max(0,Math.ceil((restEnd-Date.now())/1000))
 document.querySelectorAll('.restTime').forEach(el=>el.textContent=restEnd?(left?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Rest complete'):'Ready')
}
setInterval(clockRest,500)
function restPanel(box){
 const holder=document.createElement('div')
 holder.className='rest'
 holder.innerHTML='<article><b>Rest timer</b><strong class=restTime></strong></article><article><select aria-label="Rest duration">'+[30,60,90,120,180,240].map(n=>'<option value="'+n+'">'+n+' sec</option>').join('')+'</select><button type=button class=link>Start</button><button type=button class=link>Reset</button></article><small>Restarts after each logged set</small><div class=award role=status></div>'
 box.querySelector('form').after(holder)
 const menu=holder.querySelector('select')
 menu.value=restLength
 menu.onchange=()=>{restLength=+menu.value}
 const [start,reset]=holder.querySelectorAll('button')
 start.onclick=()=>{restEnd=Date.now()+restLength*1000;clockRest()}
 reset.onclick=()=>{restEnd=0;clockRest()}
 clockRest()
}
function insightPanel(host,entries){
 const wrap=document.createElement('div')
 wrap.className='insights'
 host.append(wrap)
 function el(parent,tag,text,cls){
  const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;parent.append(node);return node
 }
 const day=k=>new Date(k.slice(0,10)+'T12:00:00')
 const stamp=k=>day(k).toLocaleDateString('en-US',{month:'short',day:'numeric'})
 const wins=records(),work=new Map(),loads=new Map()
 for(const [k,rows] of entries){
  for(const r of rows){
   const g=groupFor(r)
   if(!work.has(g))work.set(g,k)
   if(!k.endsWith('-gym'))continue
   const id=r.name.toLowerCase()
   if(!loads.has(id))loads.set(id,new Map())
   const days=loads.get(id),old=days.get(k)
   if(!old||+r.x>+old.x||(+r.x===+old.x&&+r.y>+old.y))days.set(k,r)
  }
 }
 const tips=[]
 for(const series of loads.values()){
  const sets=[...series.values()],r=sets[0]
  if(sets.length<2)continue
  const same=sets.slice(0,3).every(a=>+a.x===+r.x&&+a.y===+r.y)
  const flat=sets.length>=3&&same
  const prefix=r.name+' · '+r.x+' lb × '+r.y
  tips.push([flat,prefix,flat?'Your best set has stayed the same for three sessions. If the last reps felt controlled, try one more rep at the same weight next time. Otherwise repeat it.':+r.x>+sets[1].x?'You added weight. Aim to repeat this set with consistent form before adding more.':'Compare reps at the same weight. If the set felt easy, aim for one extra rep next time.'])
 }
 const coach=el(wrap,'div','','trainingCoach')
 el(coach,'b','✳  Ant’s training notes')
 if(!tips.length)el(coach,'p','Log the same lift on two different days to compare your best sets.')
 tips.sort((a,b)=>Number(b[0])-Number(a[0])).forEach(([flat,title,msg],i)=>{
  const row=el(coach,'details','')
  row.open=i===0
  el(row,'summary',title);el(row,'p',msg)
 })
 function block(title){
  const d=el(wrap,'details','')
  el(d,'summary',title)
  return d
 }
 const awards=block('Personal records · '+wins.length+' PRs · '+wins.length*25+' XP')
 el(awards,'p','Earn 25 workout XP for a new heaviest weight after your first day with a lift. One award per lift per day.')
 for(const {day:k,r} of wins)el(awards,'p',stamp(k)+' · '+r.name+' · '+r.x+' lb × '+r.y+'   +25 XP')
 const recovery=block('Muscle groups & recovery')
 el(recovery,'p','Last logged activity by primary muscle group. Time alone can’t tell you how recovered you are.')
 const utc=k=>Date.parse(k.slice(0,10)+'T00:00:00Z')
 for(const [group,k] of work){
  const age=(utc(workoutDay())-utc(k))/86400000
  const row=el(recovery,'article','')
  el(row,'span',group);el(row,'small',age===0?'Today':age===1?'Yesterday':age+' days ago')
 }
 if(!work.size)el(recovery,'small','Log a session to see your training history here.')
 const days=Object.keys(weights).sort(),latest=weights[days.at(-1)]
 const weight=block('Bodyweight'+(latest?' · '+latest+' lb':''))
 if(days.length){
  const shown=days.slice(-30),values=shown.map(k=>weights[k]),lo=Math.min(...values),hi=Math.max(...values)
  const dates=shown.map(utc)
  const points=values.map((v,i)=>[6+268*(dates[i]-dates[0])/(dates.at(-1)-dates[0]||1),hi===lo?38:68-58*(v-lo)/(hi-lo)])
  const diff=+(values.at(-1)-values[0]).toFixed(2)
  el(weight,'p',values.length===1?'First entry · '+latest+' lb':(diff>0?'+':'')+diff+' lb since '+stamp(shown[0])+' · '+lo+'–'+hi+' lb')
  const plot=el(weight,'div','')
  plot.innerHTML='<svg viewBox="0 0 280 78" width="100%" aria-label="Bodyweight trend" role="img"><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="currentColor" stroke-width="2.5"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor"/>').join('')+'</svg>'
  const axis=el(weight,'article','');el(axis,'small',stamp(shown[0]));el(axis,'small',stamp(shown.at(-1)))
 }
 const form=el(weight,'form','')
 form.innerHTML='<input type=number min="0.01" step="0.01" inputmode=decimal required aria-label="Today’s weight in pounds" placeholder="Today · lb"><button>Save</button>'
 form.firstChild.value=weights[workoutDay()]||''
 function saveWeight(){
  S.logs=S.logs.filter(l=>l.type!=='weight'||l.date!==today())
  if(weights[today()])S.logs.push({type:'weight',id:uid(),date:today(),lb:weights[today()],ts:Date.now()})
  save()
  trainingHistory();$('#weightPanel').open=true
 }
 weight.id='weightPanel'
 form.onsubmit=e=>{e.preventDefault();weights[workoutDay()]=+form.firstChild.value;saveWeight()}
 if(weights[workoutDay()])el(weight,'button','Remove today’s entry').onclick=()=>{delete weights[workoutDay()];saveWeight()}

 el(wrap,'small','Saved in this browser only')
}

function trainingHistory(){
 const host=$('#fitness')
 const entries=Object.entries(sessions).filter(([k,v])=>/^\d{4}-\d{2}-\d{2}-(gym|pt)$/.test(k)&&Array.isArray(v)&&v.length).sort(([a],[b])=>b.localeCompare(a))
 const date=k=>new Date(k.slice(0,10)+'T12:00:00')
 const short=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'})
 const monday=date(workoutDay())
 monday.setDate(monday.getDate()-(monday.getDay()+6)%7+weekOffset*7)
 const sunday=new Date(monday);sunday.setDate(monday.getDate()+6)
 const weekly=entries.filter(([k])=>date(k)>=monday&&date(k)<=sunday)
 const gym=weekly.filter(([k])=>k.endsWith('-gym'))
 const pt=weekly.filter(([k])=>k.endsWith('-pt')).flatMap(([,v])=>v)
 const sum=(items,fn)=>items.reduce((n,r)=>n+fn(r),0)
 const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
 host.innerHTML='<article><h2>Workouts</h2><button id="toggleLog" aria-expanded="'+historyOpen+'">'+(historyOpen?'Hide history':'View history ›')+'</button></article><article class=week><button aria-label="Previous week">‹</button><small>'+(weekOffset===0?'This week · ':'')+short(monday)+' – '+short(sunday)+(weekOffset===0?'':', '+sunday.getFullYear())+'</small><button aria-label="Next week" '+(weekOffset===0?'disabled':'')+'>›</button></article><div class=totals><div><b>'+gym.length+'</b><small>Gym days</small></div><div><b>'+gym.flatMap(([,v])=>v).length+'</b><small>Sets</small></div><div><b>'+num(sum(pt,r=>+r.x))+'</b><small>PT min</small></div></div><article class=actions><button onclick="openWorkout(false)">+ Gym</button><button onclick="openWorkout(true)">+ ROTC</button></article>'
 const refresh=()=>{trainingHistory();if(historyOpen)enter('#fitness .logs')}
 $('#toggleLog').onclick=()=>{historyOpen=!historyOpen;refresh()}
 const [prev,next]=host.querySelectorAll('.week button')
 prev.onclick=()=>{weekOffset--;trainingHistory()}
 next.onclick=()=>{if(weekOffset<0)weekOffset++;trainingHistory()}
 insightPanel(host,entries)
 if(!historyOpen)return
 const logs=document.createElement('div')
 logs.className='logs';host.append(logs)
 logs.innerHTML='<b>All-time history</b>'
 function add(tag,text,parent=logs){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
 if(!entries.length){add('p','Log your first workout to start tracking progress. Only your saved entries appear here.');return}
 const normalize=r=>r.name.trim().toLowerCase()
 const names=new Map()
 entries.forEach(([k,items])=>items.forEach(r=>names.set(k.slice(11)+'|'+normalize(r),r.name)))
 const picker=add('select','')
 picker.setAttribute('aria-label','Filter workout history')
 picker.add(new Option('All exercises',''))
 for(const [id,name] of names)picker.add(new Option(name+(id.startsWith('pt|')?' · ROTC':''),id))
 if(!names.has(filterName))filterName=''
 picker.value=filterName
 picker.onchange=()=>{filterName=picker.value;historyLimit=6;refresh()}
 const filtered=entries.map(([k,items])=>[k,items.filter(r=>!filterName||k.slice(11)+'|'+normalize(r)===filterName)]).filter(([,v])=>v.length)
 if(filterName){
  const isPT=filterName.startsWith('pt|')
  const points=filtered.map(([k,v])=>({d:date(k),val:isPT?sum(v,r=>+r.x):Math.max(...v.map(r=>+r.x))}))
  const best=Math.max(...points.map(r=>r.val)),unit=isPT?' min':' lb'
  add('p',(isPT?'Total time per day':'Heaviest set per day')+' · '+points.length+' logged '+(points.length===1?'day':'days'))
  const bars=add('div','');bars.className='bars'
  for(const point of points.slice(0,6).reverse()){
   const col=add('div',num(point.val),bars)
   add('i','',col).style.height=(64*point.val/(best||1))+'px'
   add('span',(point.d.getMonth()+1)+'/'+point.d.getDate(),col)
  }
  add('p','Latest '+num(points[0].val)+unit+' · '+(isPT?'Longest ':'Heaviest ')+num(best)+unit)
  if(points.length>1){
   const diff=points[0].val-points[1].val
   add('small',diff===0?'Same as last session':(diff>0?'+':'')+num(diff)+unit+' since last session')
  }else add('small','Log another day to compare sessions.')
 }
 add('p','Session details')
 for(const [key,items] of filtered.slice(0,historyLimit)){
  const isPT=key.endsWith('-pt')
  const group=add('details','')
  const summary=add('summary',date(key).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})+(isPT?' · ROTC':' · Gym'),group)
  const miles=sum(items,r=>Number(r.y)||0)
  add('small',isPT?num(sum(items,r=>+r.x))+' min'+(miles?' · '+num(miles)+' mi':''):items.length+(items.length===1?' set':' sets')+' · '+num(sum(items,r=>+r.x * +r.y))+' lb lifted',summary)
  for(const r of items)add('p',r.name+' · '+(isPT?r.x+' min'+(r.y?' · '+r.y+' mi':''):r.x+' lb × '+r.y),group)
 }
 if(filtered.length>historyLimit)add('button','Show older sessions').onclick=()=>{historyLimit+=6;trainingHistory()}
 add('small','Saved on this device')
}
function countLabel(pt){
 const size=sessions[sessionKey(pt)]?.length||0
 return size?'<br><small style="color:var(--blue)">'+size+(pt?(size===1?' activity':' activities'):(size===1?' set':' sets'))+' logged</small>':''
}
function openWorkout(pt){
 weekOffset=0
 const box=$('#gymDialog'),key=sessionKey(pt),items=sessions[key]??=[]
 const lifts=pt?['Running','Circuit training']:['Bench press','Overhead press','Lat pulldown','Barbell row','Squat','Romanian deadlift']

 box.innerHTML='<article><h2 id=workTitle>'+(pt?'ROTC training':'Workout log')+'</h2><button class=link>Close</button></article><small>Today</small><form><label class=wide>Exercise<select>'+lifts.map(x=>'<option>'+x+'</option>').join('')+'<option>Other</option></select></label><label class=wide hidden>Exercise name<input maxlength=48></label><div class="wide history"></div><label>'+(pt?'Minutes':'Weight (lb)')+'<input required type=number inputmode=decimal min='+(pt?'1':'0')+' step=any></label><label>'+(pt?'Miles (optional)':'Reps')+'<input type=number inputmode='+(pt?'decimal min=0 step=any':'numeric required min=1 step=1')+'></label><button class="wide save">Log '+(pt?'activity':'set')+'</button></form><h2 style="margin-top:20px">Today</h2><div class=entries aria-live=polite></div><small class=notice></small>'
 box.querySelector('button').onclick=()=>box.close()
 const select=box.querySelector('select'),[custom,x,y]=box.querySelectorAll('input')
 if(!pt){
  restPanel(box)
  const label=document.createElement('label');label.className='wide'
  label.innerHTML='Primary muscle group<select>'+groupNames.map(n=>'<option>'+n+'</option>').join('')+'</select>'
  box.querySelector('.history').before(label)
  select.addEventListener('change',()=>label.firstElementChild.value=groups[select.value.toLowerCase()]||'Other')
 }
 const exercise=()=>select.value==='Other'?custom.value.trim():select.value
 const fmt=r=>pt?r.x+' min'+(r.y?' · '+r.y+' mi':''):r.x+' lb × '+r.y
 function show(){
  const previous=Object.keys(sessions).sort().reverse().find(k=>k<key&&k.endsWith(key.slice(10))&&sessions[k].some(r=>r.name===exercise()))

  box.querySelector('.history').textContent=previous?'Last session · '+previous.slice(0,10)+' · '+sessions[previous].filter(r=>r.name===exercise()).map(fmt).join(', '):'No previous session yet'
  const entries=box.querySelector('.entries')
  entries.textContent=items.length?'':'Nothing logged yet'
  items.forEach((r,i)=>{
   const row=document.createElement('article'),text=document.createElement('span'),remove=document.createElement('button')
   row.className='set';text.textContent=r.name+' · '+fmt(r);remove.className='link';remove.textContent='Remove'
   remove.onclick=()=>{S.logs=S.logs.filter(l=>l.id!==r.id);items.splice(i,1);commitSet();if(!pt)box.querySelector('.award').textContent=''}
   row.append(text,remove);entries.append(row)
  })
  box.querySelector('.notice').textContent='Saved in this browser only'
 }
 function commitSet(){
  save();show();render()
 }
 select.onchange=()=>{custom.parentElement.hidden=select.value!=='Other';custom.required=!custom.parentElement.hidden;x.value=y.value='';show()}
 custom.oninput=()=>{custom.setCustomValidity('');show()}
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  if(!exercise()){custom.setCustomValidity('Enter an exercise name');custom.reportValidity();return}
  const item={name:exercise(),x:x.value,y:y.value}
  if(!pt)item.group=box.querySelectorAll('select')[1].value
  item.id=uid()
  S.logs.push({id:item.id,ts:Date.now(),date:key.slice(0,10),exercise:item.name,type:pt?'pt':'lift',...(pt?{mins:+item.x,miles:item.y?+item.y:null}:{lb:+item.x,reps:+item.y,group:item.group})})
  items.push(item);commitSet()
  if(!pt){
   box.querySelector('.rest button').click()
   const award=box.querySelector('.award')
   const win=records().some(a=>a.day===key&&a.r.id===item.id)
   award.textContent=win?'★ New personal record! '+item.name+' · '+item.x+' lb · 25 XP today':'Set logged'
   enter('#gymDialog .award')
   box.querySelector('.rest').scrollIntoView({block:'nearest'})
  }
  if(pt)x.value=y.value=''
  if(pt)box.querySelector('.entries').scrollIntoView({block:'nearest'})
 }
 show();box.showModal()
}
function quoteOfDay(now){
 const lines=[
  'Give the hardest part of your day ten honest minutes.',
  'Make something small enough to finish and useful enough to share.',
  'On a busy day, keep one promise to yourself.',
  'A good question for a customer can save you a week of building.',
  'Leave a little room in the plan for life to happen.',
  'Write down what worked while you still remember why.',
  'Make tomorrow easier with one thing you finish tonight.',
  'The first draft gives you something real to improve.',
  'Rest belongs on the calendar, too.',
  'Start with the part you keep putting off.',
  'A small test today can settle a big debate.',
  'Choose a pace you can come back to tomorrow.',
  'Let your last workout be a reference, not a verdict.',
  'Measure progress against where you started.',
  'Do one thing today that your future self can build on.',
  'A missed morning still leaves an afternoon.'
 ]
 const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000
 return '<blockquote class=quote><small>✳ &nbsp; Ant’s quote of the day</small><p>“'+lines[day%lines.length]+'”</p></blockquote>'
}
const schoolKey='ant.schedule.v1'
const schoolData=()=>JSON.parse(localStorage.getItem(schoolKey)||'null')
let schoolStatus='',schoolBusy=false,month=new Date(),selected=null
async function syncSchool(){
 const code=localStorage.getItem(pairKey)
 if(!code||schoolBusy)return
 schoolBusy=true
 try{
  const raw=Uint8Array.from(code.match(/../g),x=>parseInt(x,16)),aad=utf.encode('school')
  const hash=await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...aad]))
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
  const res=await fetch('https://ntfy.sh/js'+hexAI(hash).slice(0,40)+'/json?poll=1&since=all',{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(16000)})
  if(!res.ok)throw Error()
  const lines=(await res.text()).trim().split('\n').reverse()
  let found=false
  for(const line of lines){
   try{
    const bytes=Uint8Array.from(atob(JSON.parse(line).message),x=>x.charCodeAt(0))
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:aad},key,bytes.slice(12))
    const snapshot=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    if(!Array.isArray(snapshot.rows)||snapshot.stamp<(schoolData()?.stamp||0))continue
    if(localStorage.getItem(pairKey)!==code)return
    localStorage.setItem(schoolKey,JSON.stringify(snapshot));found=true;break
   }catch{}
  }
  schoolStatus=found?'':'No fresh delivery.'
 }catch{schoolStatus='Refresh unavailable.'}
 finally{schoolBusy=false;if(['today','calendar'].includes(tab)&&!document.querySelector('dialog[open],#app input:focus,#app details[open]:not(#reports)'))render()}
}
setInterval(()=>{if(!document.hidden)syncSchool()},900000)
const label=d=>d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})
const same=(a,b)=>day(a)===day(b)
function freshness(){
 const data=schoolData(),fmt=t=>t?new Date(t*1000).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+(Date.now()-t*1000>10800000?' · delayed':''):'not received'
 return '<div class="mu sync">'+(localStorage.getItem(pairKey)?'Calendar · '+fmt(data?.at||data?.stamp)+'<br>Gmail · '+fmt(data?.mailAt)+' · '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+' '+schoolStatus+' <button class=link onclick="syncSchool()">Refresh</button>':'Pair in Overnight reviews on Today for calendar updates.')+'</div>'
}
function schedule(d){
 const date=day(d),out=[],seen=new Set()
 const clock=v=>v?.length>10?(new Date(v).getHours()*60+new Date(v).getMinutes()):null
 for(const [source,start,end,title] of schoolData()?.rows||[]){
  if(source===3||!start)continue
  const dateKey=start.length>10?day(new Date(start)):start
  if(dateKey!==date&&!(start.length===10&&date>start&&date<end))continue
  const identity=JSON.stringify([source,start,end,title])
  if(seen.has(identity))continue
  seen.add(identity)
  out.push([clock(start),title,['Google Calendar','Canvas','Gmail'][source],source!==0||/exam|test|deadline|due|final/i.test(title),clock(end)])
 }
 for(const task of S.todos.filter(t=>t.due===date)){
  const time=task.time?Number(task.time.slice(0,2))*60+Number(task.time.slice(3)):null
  out.push([time,task.text,task.done?'Completed':'Task',!task.done,null,task.id])
 }
 return out.sort((a,b)=>(a[0]??-1)-(b[0]??-1))
}
function deadline(date,title='',time=''){
 const text=prompt('Task or deadline title',title)?.trim()
 if(!text)return
 const due=prompt('Due date (YYYY-MM-DD)',date)
 if(!due||!/^\d{4}-\d\d-\d\d$/.test(due)||day(new Date(due+'T12:00:00'))!==due)return alert('Use a valid date.')
 const at=prompt('Time in 24-hour format, or leave empty for all day',time)
 if(at===null)return
 if(at&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(at))return alert('Use HH:MM.')
 S.todos.push({id:uid(),text,due,time:at});save();render();return true
}
function resolveMail(i,add){
 const [,d,,title]=schoolData().rows[i]
 if(add&&!deadline(d?.slice(0,10)||today(),title))return
 S.reviewedMail=[...(S.reviewedMail||[]),[d,title]].slice(-100);save();render()
}
function reviewMail(){
 return (schoolData()?.rows||[]).map(([source,d,,title],i)=>source===3&&!S.reviewedMail?.some(([a,b])=>a===d&&b===title)?'<div class=card>Check date · '+esc(title)+'<div class=row><button onclick="resolveMail('+i+',true)">Confirm date</button><button class=g onclick="resolveMail('+i+',false)">Dismiss</button></div></div>':'').join('')
}
function timeline(d){
 const now=new Date(),mins=now.getHours()*60+now.getMinutes(),rows=schedule(d)
 const next=same(d,now)?rows.findIndex(([t,,,,end])=>t!=null&&(t>=mins||end>mins)):-1
 const fmt=t=>t==null?'All day':(Math.floor(t/60)%12||12)+':'+String(t%60).padStart(2,'0')+(t<720?' AM':' PM')
 return rows.map(([t,a,b,key,end,id],i)=>'<div class="event '+(i===next?'now ':'')+(key?'important':'')+'"><small>'+fmt(t)+'</small><i></i><div><b>'+esc(a)+'</b><small>'+b+(end!=null&&end!==t?' · until '+fmt(end):'')+'</small>'+(id?'<button class=link onclick="tog(&quot;'+esc(id)+'&quot;)">'+(b==='Completed'?'Reopen':'Done')+'</button>':'')+'</div></div>').join('')||'<p class=mu>No events on this device for this date.</p>'
}
function youView(){
 const p=progress()
 return '<h1>You</h1><div class=mu>Level '+p.level+' · '+p.xp+' XP · '+p.streak+' day streak</div><h2>01 &nbsp; Training & health</h2><section class=card id=fitness></section><button class="card route" onclick="go(&quot;log&quot;)">Meals, sleep & quick logs ›</button><h2>02 &nbsp; Goals & progress</h2>'+[['goals','Goals'],['todo','Tasks'],['review','Memory, trends & backups']].map(([k,t])=>'<button class="card route" onclick="go(&quot;'+k+'&quot;)">'+t+' ›</button>').join('')+'<details class=card><summary>Level & attributes</summary>'+hero()+'</details><h2>03 &nbsp; Preferences</h2><button class="card route" onclick="setName()">Preferred name · '+esc(S.preferredName||"Set name")+' ›</button><button class="card route" onclick="go(&quot;chat&quot;)">Chat history & AI sharing ›</button><button class="card route" onclick="go(&quot;today&quot;);document.querySelector(&quot;#reports&quot;).open=true;document.querySelector(&quot;#reports&quot;).scrollIntoView()">Overnight reviews & pairing ›</button>'
}
function phaseNow(){const h=new Date().getHours();return h<12?0:h<18?1:2}
function calendarWarning(){
 if(!localStorage.getItem(pairKey))return 'Connect in Overnight reviews on Today to see calendar events.'
 const data=schoolData()
 if(!data)return schoolBusy?'Loading calendar…':'Calendar unavailable. Try Refresh.'
 return Date.now()-(data.at||data.stamp)*1000>10800000?'Calendar delayed. Showing the last saved schedule.':''
}
function readBrief(d){
 const mins=d.getHours()*60+d.getMinutes()
 const rows=schedule(d).filter(r=>r[2]!=='Completed'&&(r[0]==null||(r[4]??r[0])>=mins))
 const next=rows.find(r=>r[0]!=null)
 const tasks=nextItems().filter(t=>!t.due||t.due<=day(d))
 const priorities=[...new Set([...tasks.filter(t=>t.due&&t.due<day(d)).map(t=>'Overdue · '+t.text),...rows.filter(r=>r[3]).map(r=>r[1]),...tasks.map(t=>t.text)])].slice(0,3)
 const time=t=>t==null?'All day':(Math.floor(t/60)%12||12)+':'+String(t%60).padStart(2,'0')+(t<720?' AM':' PM')
 const lead=next?(next[0]<mins?'Now':'Next')+' · '+time(next[0])+' · '+next[1]:'No more timed events on file today.'
 const plan=rows.filter(r=>r!==next).slice(0,4)
 return '<div class=readBrief><p>'+esc(lead)+'</p>'+plan.map(r=>'<div>'+time(r[0])+' · '+esc(r[1])+'</div>').join('')+
 '<h3>Priorities</h3>'+(priorities.length?priorities.map((x,i)=>'<div>'+(i+1)+'. '+esc(x)+'</div>').join(''):'No open priorities for today.')+
 (calendarWarning()?'<p class=warning>'+calendarWarning()+'</p>':'')+'</div>'
}
function todayView(){
 const n=phaseNow(),d=new Date()
 return '<header class=brand><b>Ant</b><button class=link onclick="toggleColors()" aria-label="Toggle colors">◐</button></header><h1>Good ' +['morning','afternoon','evening'][n]+(S.preferredName?', '+esc(S.preferredName):'')+'</h1><small>'+label(d)+'</small><section class=welcome>✳ &nbsp; '+(n===2?'Evening review<p>How did today go?</p><button onclick="ask(2)">Start nightly review →</button>':(n?'Today’s update':'Morning brief')+readBrief(d))+'</section><article><h2>Your day</h2><button class=link onclick="go(&quot;calendar&quot;)">Month ›</button></article>'+timeline(d)+'<button class=link onclick="deadline(today())">+ Deadline</button>'+freshness()+reviewMail()+daily()+'<section class=card><b>Exercise</b><button class=lift onclick="openWorkout(false)">Gym '+countLabel(false)+' ›</button><button class=lift onclick="openWorkout(true)">ROTC '+countLabel(true)+' ›</button></section>'+quoteOfDay(d)+'<details id=reports class=card open><summary>Overnight reviews</summary>'+reportCard()+'</details><details class=card><summary>Daily plan & coaching</summary>'+dailyCoachCard()+briefing()+'</details>'+bedCard()+'<details class=card><summary>Reminders & snapshot</summary>'+vToday()+'</details>'
}
function toggleColors(){const dark=getComputedStyle(document.body).colorScheme==='dark';document.body.classList.toggle('night',!dark);document.body.classList.toggle('light',dark)}
function move(offset){month=new Date(month.getFullYear(),month.getMonth()+offset,1);selected=null;render();enter('.monthGrid')}
function pick(day){selected=day;render();enter('#agenda');$('#agenda').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function connectCalendar(){
 go('today')
 const reports=document.getElementById('reports')
 reports.open=true
 reports.scrollIntoView({block:'start'})
 reports.querySelector('input[name=code]')?.focus()
}
function calendar(){
 const at=i=>new Date(month.getFullYear(),month.getMonth(),i)
 let grid=['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat(at(1).getDay()),high='',count=0
 for(let i=1;i<=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();i++){
 const d=at(i),events=schedule(d),keys=events.filter(r=>r[3])
 count+=events.length
 grid+='<button aria-label="'+label(d)+'" aria-pressed="'+(selected===i)+'" class="'+(same(d,new Date())?'today ':'')+(keys.length?'key ':events.length?'busy ':'')+(selected===i?'picked':'')+'" onclick="pick('+i+')">'+i+'</button>'
 for(const row of events)if(day(d)>=today()||month.getFullYear()*12+month.getMonth()<new Date().getFullYear()*12+new Date().getMonth())high+='<button class=priority onclick="pick('+i+')"><small>'+d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+'</small>'+esc(row[1])+'</button>'
 }
 return '<article><h1>Calendar</h1><button class=link onclick="month=new Date();pick(month.getDate())">Today</button></article><article class=month><h2>'+month.toLocaleDateString('en-US',{month:'long',year:'numeric'})+'</h2><button aria-label="Previous month" onclick="move(-1)">‹</button><button aria-label="Next month" onclick="move(1)">›</button></article>'+(localStorage.getItem(pairKey)?freshness()+'<div class=mu>'+calendarWarning()+'</div>':'<section class=card><b>Calendar isn’t connected on this device</b><p>Use your private Ant code to load Google Calendar and deadlines.</p><button onclick="connectCalendar()">Pair this device</button></section>')+'<small>'+count+' events on this device this month</small><div class=monthGrid>'+grid+'</div><small>Blue · scheduled &nbsp; Orange · priority</small><div id=agenda>'+(selected?'<article><h2>'+label(at(selected))+'</h2><button class=link onclick="selected=null;render()">Month</button></article>'+timeline(at(selected)):'<h2>Month agenda</h2>'+(high||'<p>No upcoming events saved for this month.</p>'))+'</div><button class=link onclick="deadline(day(selected?new Date(month.getFullYear(),month.getMonth(),selected):new Date()))">+ Deadline</button>'+reviewMail()
}
function enter(selector){
 const el=$(selector)
 el.classList.remove('enter')
 void el.offsetWidth
 el.classList.add('enter')
}
const chats={}
let review=-1
function opening(){
 const tasks=schedule(new Date()).map(r=>r[1])
 const wins=S.todos.filter(t=>t.completed===today()).length
 if(review===2)return (wins?'You finished '+wins+' tasks today. ':'')+(new Date().getDay()===0?'What’s worth repeating from this week?':'What went well today, even if it was small?')
 return (review===0?'Good morning! ':'Hey! ')+(tasks.length?'On your calendar today: '+tasks.join(' · ')+'. ':'')+'How’s your energy?'
}
function respond(q){
 const n=messages.filter(m=>m[0]==='You').length
 if(n===1&&review===2)return /gym|lift|train/i.test(q)?'What made it easier to train today?':'What got in the way today?'
 if(n===1)return (/tired|rough|low|exhaust/i.test(q)?'Let’s pick a small step. ':'')+(nextItems()[0]?'Your first priority is '+nextItems()[0].text+'. ':'')+'What would you like to finish today?'
 if(n===2)return review===2?'What would you change tomorrow?':'What might get in the way?'
 return 'What’s one thing you want to put on your list? Say “Add task” followed by the task.'
}
function sendMessage(q){
 if(!q||typingTimer!==null||waitingAI)return
 const prior=S.todos.length
 const timed=q.match(/^(?:add |schedule |(?=dinner |gym |workout ))(.{1,80}?) (?:at|@) (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: (today|tomorrow))?[.!?]*$/i)
 let scheduled='',moved=null
 if(timed&&(timed[4]||/^dinner$/i.test(timed[1]))&&+timed[2]<=12&&+timed[2]>0&&+(timed[3]||0)<60){
  const minutes=(+timed[2]%12+((timed[4]||'pm').toLowerCase()==='pm'?12:0))*60+Number(timed[3]||0)
  const date=ago(/^tomorrow$/i.test(timed[5])?-1:0),events=schedule(new Date(date+'T12:00:00'))
  const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
  const overlap=(t,end)=>events.filter(([start,,, ,finish,id])=>start!=null&&start<end&&(finish||start+60)>t)
  const conflicts=overlap(minutes,minutes+60)
  const gym=conflicts.length===1&&S.todos.find(x=>x.id===conflicts[0][5]&&!x.done&&/^(workout|gym|push workout|pull workout|leg workout)$/i.test(x.text))
  if(gym&&minutes>=90&&!overlap(minutes-90,minutes-30).length&&(date!==today()||minutes-90>new Date().getHours()*60+new Date().getMinutes())){
   moved={id:gym.id,from:gym.time,to:hhmm(minutes-90)}
   gym.time=moved.to
  }
  if(!conflicts.length||moved){
   S.todos.push({id:uid(),text:timed[1],due:date,time:hhmm(minutes)})
   scheduled='Scheduled '+timed[1]+' for '+date+' at '+hhmm(minutes)+' in Ant.'+(moved?' Moved your workout to '+moved.to+'.':'')
  }else scheduled='Something is already scheduled then. Choose another time or check Calendar.'
 }

 let answer=scheduled||interpret(q.replace(/^(?:hey )?(?:ant|jarvis)[, ]+/i,'').replace(/[.!?]+$/,''))
 if(answer==null&&review>=0)answer=respond(q)
 if(answer==null){
  if(voice?.active())answer='I can handle local commands here. Use Ask AI for a conversation with your paired assistant.'
  else{const input=$('#conversation form input');input.value=q;$('.voiceBar small').textContent='No local match. Tap Ask AI to send your draft if paired.';return}
 }
 const task=S.todos.length>prior?S.todos.at(-1):null
 messages.push(['You',q])
 S.chat=[...(S.chat||[]),{q,a:answer,ts:Date.now()}].slice(-6)
 save();render();showReply(answer,task?{id:task.id,moved}:null)
}
async function explicitAI(){
 const input=$('#conversation form input'),q=input.value.trim()
 if(!q||waitingAI||typingTimer!==null)return
 const history=messages,old=aiTurns().at(-1)?.ts
 voice.off();input.value=''
 history.push(['You',q]);draw()
 const line=document.createElement('p');line.className='typing';line.innerHTML='<i></i><i></i><i></i>';$('.thread').append(line)
 await sendAI(q)
 const turn=aiTurns().at(-1),answer=turn&&turn.ts!==old?turn.a:aiStatus||'No reply received.'
 history.push(['Ant',answer])
 if(messages===history&&$('#conversation').open){draw(true);$('.voiceBar small').textContent=aiStatus}
}
let messages=[],typingTimer=null
function showReply(text,action=null){
 messages.push(['Ant',text,action])
 const box=$('dialog'),thread=$('.thread')
 draw(false,true)
 const bubble=document.createElement('p')
 bubble.className='typing'
 bubble.setAttribute('role','status')
 bubble.setAttribute('aria-label','Ant is typing')
 bubble.innerHTML='<i></i><i></i><i></i>'
 thread.append(bubble)
 thread.scrollTop=thread.scrollHeight
 const controls=box.querySelectorAll('form button,.undo:enabled')
 controls.forEach(b=>b.disabled=true)
 typingTimer=setTimeout(()=>{
  typingTimer=null
  if(!box.open)return
  controls.forEach(b=>b.disabled=false)
  draw(true)
  voice?.read(text)
 },matchMedia('(prefers-reduced-motion: reduce)').matches?250:780)
}
let voice=null
function voicePanel(box){
 const synth=window.speechSynthesis
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
 const panel=document.createElement('div')
 panel.className='voiceBar'
 panel.innerHTML='<button type=button aria-pressed=false><svg aria-hidden=true viewBox="0 0 24 24" width=23 height=23 fill=none stroke=currentColor stroke-width=2 stroke-linecap=round><path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4"/></svg></button><small role=status></small>'
 box.querySelector('form').before(panel)
 const [toggle,note]=panel.children
 const fallback='Type or use keyboard dictation.'
 const prefs=document.createElement('details')
 prefs.className='voicePrefs'
 prefs.innerHTML='<summary>Voice settings</summary><select aria-label="Ant voice"></select><article><small>Speed</small><input aria-label="Speaking speed" type=range min=0.8 max=1.2 step=0.05><output></output><button class=link>Listen</button></article>'
 box.querySelector('article').after(prefs)
 const picker=prefs.querySelector('select'),sample=prefs.querySelector('button'),rate=prefs.querySelector('input')
 let voices=[],choice='',speed=0.95
 try{choice=localStorage.getItem('ant.voice')||'';speed=Number(localStorage.getItem('ant.rate'))||speed}catch{}
 rate.value=speed
 function saveVoice(){
  prefs.querySelector('output').textContent=Number(rate.value).toFixed(2)+'×'
  try{localStorage.setItem('ant.voice',choice);localStorage.setItem('ant.rate',rate.value)}catch{}
 }
 function populate(){
  const rank=v=>(/premium|natural|neural/i.test(v.name)?50:/enhanced/i.test(v.name)?40:0)+(/en[-_]US/i.test(v.lang)?5:0)+(/mark|evan|aaron/i.test(v.name)?2:0)+(v.default?1:0)
  voices=(synth?.getVoices?.()||[]).filter(v=>v.localService&&/^en([-_]|$)/i.test(v.lang)).sort((a,b)=>rank(b)-rank(a))
  picker.replaceChildren(new Option(voices.length?'Auto · '+voices[0].name:'System default',''))
  for(const v of voices)picker.add(new Option(v.name,v.voiceURI))
  picker.value=voices.some(v=>v.voiceURI===choice)?choice:''
 }
 function speakable(text){
  const u=new SpeechSynthesisUtterance(text.replace(/ROTC/g,'R O T C').replace(/·/g,', '))
  const selected=voices.find(v=>v.voiceURI===picker.value)||voices[0]
  if(selected)u.voice=selected
  u.lang=selected?.lang||'en-US';u.rate=Number(rate.value);u.pitch=1
  return u
 }
 populate();saveVoice()
 synth?.addEventListener?.('voiceschanged',populate)
 picker.onchange=()=>{stop();choice=picker.value;saveVoice()}
 rate.oninput=()=>{stop();saveVoice()}
 prefs.ontoggle=()=>{if(prefs.open&&active)off();else if(!prefs.open&&!active)stop()}
 sample.onclick=()=>{
  if(utter){stop();return}
  if(!synth||!window.SpeechSynthesisUtterance)return off('Playback unavailable here.')
  const u=speakable('Hey, how’s it going? Let’s take a minute and figure out what matters most today.')
  utter=u;sample.textContent='Stop'
  u.onend=()=>{if(utter===u){utter=null;sample.textContent='Listen'}}
  u.onerror=()=>{if(utter===u)off('Playback unavailable. Try another voice.')}
  try{synth.speak(u)}catch{u.onerror()}
 }

 let active=false,rec=null,utter=null,timer
 function available(){return active&&box.open&&!document.hidden}
 function state(name,text){
  toggle.dataset.state=name
  toggle.title=active?'End voice conversation':'Start voice conversation'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.setAttribute('aria-pressed',String(active))
  toggle.querySelector('path').setAttribute('d',active?'M8 8h8v8H8z':'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4')
  note.textContent=text
 }
 function stop(){
  clearTimeout(timer)
  sample.textContent='Listen'
  const old=rec,spoken=utter
  rec=null;utter=null
  try{old?.abort()}catch{}
  if(spoken)synth.cancel()
 }
 function off(reason='Voice runs local commands automatically. Audio may be processed online.'){
  active=false;stop();state('off',reason)
 }
 function listen(){
  if(!available())return
  try{
   const r=new Recognition()
   rec=r;r.lang='en-US';r.continuous=false;r.interimResults=false
   state('listening','Listening… Tap to stop.')
   r.onresult=e=>{
    if(rec!==r||!available())return
    const text=e.results[e.resultIndex||0]?.[0]?.transcript?.trim()
    if(!text)return off('No speech detected. Tap to restart.')
    stop()
    if(/^(stop|end|exit) (voice mode|voice chat|conversation)[.!?]?$/i.test(text))return off('Voice conversation ended.')
    state('waiting','Ant is thinking…')
    sendMessage(text)
   }
   r.onerror=()=>{if(rec===r)off('Microphone unavailable. '+fallback)}
   r.onend=()=>{if(rec===r)off('No speech detected. Tap to restart.')}
   timer=setTimeout(()=>{if(rec===r)off('Listening timed out. Tap to restart.')},30000)
   r.start()
  }catch{off('Voice input unavailable. '+fallback)}
 }
 function read(text){
  if(!available())return
  stop()
  const u=speakable(text)
  utter=u
  state('speaking','Ant is speaking… Tap to stop.')
  u.onend=()=>{
   if(utter!==u)return
   clearTimeout(timer);utter=null
   timer=setTimeout(listen,220)
  }
  u.onerror=()=>{if(utter===u)off('Playback unavailable. '+fallback)}
  timer=setTimeout(u.onerror,60000)
  try{synth.speak(u)}catch{u.onerror()}
 }
 toggle.onclick=()=>{
  if(active)return off('Voice conversation ended.')
  if(!Recognition||!synth||!window.SpeechSynthesisUtterance)return off('Voice conversation unavailable here. '+fallback)
  stop();prefs.open=false;active=true
  if(typingTimer===null)read(messages.at(-1)[1])
  else state('waiting','Ant is thinking…')
 }
 off()
 return {off,read,active:()=>active,dispose(){off();synth?.removeEventListener?.('voiceschanged',populate)}}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)voice?.off()})
window.addEventListener('pagehide',()=>voice?.off())
function ask(mode=-1){
 review=typeof mode==='number'?mode:-1
 const threadKey=workoutDay()+'-'+review
 messages=chats[threadKey]??=[]

 const box=$('dialog')
 box.className='chat'
 box.innerHTML='<article><b>✳ Ant</b><button onclick="this.parentElement.parentElement.close()">Close</button></article><small>Local · '+(review<0?'Ask AI sends your draft and enabled context':['Morning briefing','Afternoon check-in','Evening review'][review])+'</small><div class=thread aria-live=polite></div><form><input autocomplete=off aria-label="Message Ant" placeholder="Message Ant…" required><button class=link>Local</button><button type=button class=link onclick="explicitAI()" '+(!localStorage.getItem(pairKey)?'disabled':'')+'>Ask AI</button></form>'
 voice=voicePanel(box)
 box.onclose=()=>{clearTimeout(typingTimer);typingTimer=null;voice?.dispose();voice=null;box.className=''}
 if(!messages.length)messages.push(['Ant',review<0?(S.preferredName?'What’s up, '+S.preferredName+'?':'What’s up?'):opening()])
 draw()
 $('#conversation form').onsubmit=e=>{
 e.preventDefault()
 const input=$('#conversation form input'),q=input.value.trim()
 if(!q||typingTimer!==null||waitingAI)return
 input.value=''
 voice.off()
 sendMessage(q)
 }
 box.showModal();$('.thread').scrollTop=$('.thread').scrollHeight
}
function draw(animate=false,pending=false){
 const thread=$('.thread')
 thread.replaceChildren()
 for(const [who,msg,action] of (pending?messages.slice(0,-1):messages)){
 const line=document.createElement('p')
 line.className=who;line.textContent=msg;thread.append(line)
 if(animate && messages.at(-1)[1]===msg && who==='Ant')line.classList.add('enter')
 if(action){
  const tag=document.createElement('button')
  tag.className='undo'
  tag.disabled=action.undone
  tag.innerHTML=action.undone?'<span>✓ Undone</span>':'<span>↶ Undo</span>'
  tag.onclick=()=>{
   if(action.undone)return
   action.undone=true
   S.todos=S.todos.filter(t=>t.id!==action.id)
   const prev=S.todos.find(t=>t.id===action.moved?.id)
   if(prev&&prev.time===action.moved.to)prev.time=action.moved.from
   save()
   render();showReply('Task removed.')
  }
  thread.append(tag)
 }
 }
 thread.scrollTop=thread.scrollHeight
}

function setName(){
 const name=prompt('What should Ant call you?',S.preferredName||'')
 if(name!==null){S.preferredName=name.trim().slice(0,40);save();render()}
}
