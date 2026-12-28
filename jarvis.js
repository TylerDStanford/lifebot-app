const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hoursLabel(h){
 const m=Math.round(Number(h)*60);
 return m>0?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m':'No entry'
}
const lastSleep=()=>logs('sleep',today()).at(-1);
const ytRows=()=>Object.entries(window.YT?.yt||{});
function viewsReport(){
 return ytRows().map(([n,v])=>n.split(' (')[0]+': '+v.views.toLocaleString()+' views across '+v.videos+' recent videos. Newest: '+v.newest.toLocaleString()+'.').join(' ')||'No channel data yet.'
}
function briefing(){
 const sl=lastSleep(), yt=ytRows()[0],ideas=S.ideas||[], sample=planData().y;
 return `<section class="brief">
 <div class="row"><span class="sp eyebrow">DAILY BRIEF</span><button class="link" onclick="tab='hub';render()">Hub ↗</button></div>
 <div class="grid"><div><div class="label">${!sl&&S.inBed?.[today()]?"Time in bed":"Last night · sleep"}</div><strong>${hoursLabel(sl?.hours||S.inBed?.[today()])}</strong>
 <button class="link" onclick="tab='${sl?'log':'review'}';render()">${sl?(sl.auto?'Shortcut · details':'View log'):S.sleepTopic?'Check sync':'Sleep options'} ›</button></div>
 <div><div class="label">YouTube · recent views</div><strong>${sample?sample.total.toLocaleString():yt?Number(yt[1].views).toLocaleString():'—'}</strong><div class="label">${sample?esc(sample.asof):yt?esc(yt[0].split(' (')[0]):'Waiting for data'}</div></div></div>
 <div class="mu">${S.todos.filter(x=>!x.done).length} open tasks · ${ideas.length} ideas · ${logs('workout',today()).length?'Workout logged':'No workout yet'}</div></section>
 `
}
function chatPanel(){
 const ideas=S.ideas||[]
 return `<section class="card assistant"><div class="row"><b class="sp">Jarvis</b><button class="link" onclick="showHelp()">Commands</button></div>
 <div id="messages" aria-live="polite">${(S.chat||[]).slice(-6).map(m=>`<p class="question">${esc(m.q)}</p><p>${esc(m.a)}</p>`).join('')||'<p>What would you like to remember or change?</p>'}</div>
 <form id="ask" class="row" onsubmit="askJarvis(event)"><input class="sp" aria-label="Message Jarvis" maxlength="500" placeholder="Type or dictate an idea…" enterkeyhint="send" required><button type="button" class="g" onclick="dictate()">Mic</button><button>Send</button></form>
 <div class="chips"><button onclick="prefill('Idea: ')">+ Idea</button><button onclick="prefill('Remind me to ')">+ Task</button><button onclick="reply('Brief me')">Brief me</button></div>
 <div class="mu">Local commands · use the keyboard mic to dictate</div></section>
 <details class="card" ${ideas.length?'':'hidden'}><summary>Ideas for later (${ideas.length})</summary>${ideas.map((i,n)=>`<p>${esc(i.text)}</p><button class="g" onclick="ideaTask(${n})">Turn into task</button>`).join('')}</details>`
}
function prefill(text){const input=$('#ask input');input.value=text;input.focus()}
function showHelp(){
 $('#messages').textContent='Try “Add goal Read 12 books”, “Add 1 to Read”, “Add video task”, “My rank”, “Macros”, “Remember that I prefer evening lifts”, “Show my notes”, “Idea: make a series”, “Remind me to film tomorrow”, “I slept 7h 30m”, “I worked out for 25 minutes”, “Add project Podcast”, “Update Podcast to editing”, “Finish task film”, “Show my ideas” or “How is YouTube doing?”'
}
function ideaTask(n){const item=S.ideas.splice(n,1)[0];S.todos.push({id:uid(),text:item.text,due:''});save();render()}
function askJarvis(e){e.preventDefault();reply($('#ask input').value)}
function reply(input){
 const q=input.trim();if(!q)return;
 const answer=interpret(q.replace(/^(?:hey )?jarvis[, ]+/i,'').replace(/[.!?]+$/,''));
 S.chat=[...(S.chat||[]),{q,a:answer}].slice(-6);save();render();const box=$("#messages");if(box)box.scrollTop=box.scrollHeight;speak(answer)
}
function interpret(q){
 const a=coach(q);if(a!==undefined)return a;
 let m;
 if(/^remember(?: that)?[: ,]+/i.test(q)){
  const note=q.replace(/^remember(?: that)?[: ,]+/i,'').trim()
  if(!note)return 'What should I remember?'
  S.logs.push({id:uid(),date:today(),ts:Date.now(),type:'memory',note})
  return 'Saved on this device. Manage notes in Review.'
 }
 if(/^(what do you remember|show memory|show my notes)$/i.test(q))return logs('memory').slice(-3).map(x=>x.note).join(' • ')||'No notes saved yet.'
 if(/^(what is my rank|my rank|rank)$/i.test(q)){const p=progress();return 'Rank '+p.rank+', level '+p.level+' with '+p.xp+' XP.'}
 if(/^(macros|nutrition|how much protein today)$/i.test(q)){
  const m=logs('meal',today()),sum=k=>m.reduce((n,l)=>n+(+l[k]||0),0)
  return 'Logged today: '+sum('kcal')+' calories and '+sum('protein')+' g protein.'
 }
 if(/[<>]/.test(q))return 'Please leave angle brackets out of commands.';
 if((m=q.match(/^(?:idea|save (?:an? |this )?idea|remember(?: that)?|new idea|i have an idea)[: ,]+(.+)/i))){
   (S.ideas??=[]).unshift({text:m[1],date:today()});return 'Saved for later. Open Ideas below to turn it into a task.'
 }
 if((m=q.match(/^(?:remind me to|add (?:a )?task|task|todo|to-do)[: ,]+(.+)/i))){
   if(/\bat \d|\b(am|pm|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(m[1]))return 'I can add a task for today or tomorrow. Use Apple Reminders for an exact alert time.'
   const d=new Date();if(/ tomorrow$/i.test(m[1]))d.setDate(d.getDate()+1);
   const text=m[1].replace(/ (today|tomorrow)$/i,'');
   S.todos.push({id:uid(),text,due:day(d)});return 'Added to your list for '+day(d)+'. Daily reminders are separate.'
 }
 if((m=q.match(/^(?:finish|complete|done)(?: task)?[: ,]+(.+)/i))){
   const hits=S.todos.filter(t=>!t.done&&t.text.toLowerCase()===m[1].toLowerCase());
   if(hits.length!==1)return 'Use the exact name of one open task, or check it off under To-do.';
   hits[0].done=true;hits[0].completed=today();return 'Checked off '+hits[0].text+'.'
 }
 if((m=q.match(/^(?:start|add|new|create)(?: a)? project[: ,]+(.+)/i))){
   if(S.hub.some(p=>p.name.toLowerCase()===m[1].toLowerCase()))return 'Already in your Hub.';
   S.hub.push({id:uid(),name:m[1],unit:'status',val:'Started',upd:today(),note:'',url:''});return 'Added '+m[1]+' to your Hub.'
 }
 if((m=q.match(/^update (.+?) (?:to|status to) (.+)$/i))){
   const p=S.hub.find(p=>p.name.toLowerCase()===m[1].toLowerCase());
   if(!p)return 'I couldn’t find that project. Check its name in Hub.';
   p.val=m[2];p.upd=today();return p.name+' now shows '+p.val+'.'
 }
 if((m=q.match(/^(?:i slept|slept|sleep|log sleep)[: ]+(\d+(?:\.\d+)?)(?:\s*(?:hours?|hrs?|h))?(?:\s*(?:and )?(\d+)\s*(?:minutes?|mins?|m))?$/i))){
   const h=+m[1]+Number(m[2]||0)/60;
   if(h<=0||h>=24||+m[2]>=60)return 'Check the duration and try again.';
   if(lastSleep())return 'Already logged. Remove the old entry under Log before correcting it.';
   S.logs.push({id:uid(),date:today(),ts:Date.now(),type:'sleep',hours:h});return 'Logged '+hoursLabel(h)+' for last night.'
 }
 if((m=q.match(/^(?:i worked out|workout|log workout)(?: today)?(?: for)?(?: (\d+) ?(?:minutes?|mins?|m))?$/i))){
   S.logs.push({id:uid(),date:today(),ts:Date.now(),type:'workout',kind:'Workout',mins:m[1]||''});return 'Workout logged for today.'
 }
 if(/\b(ideas|idea list)\b/i.test(q))return (S.ideas||[]).map(x=>x.text).join(' • ')||'No ideas saved yet.';
 if(/\b(youtube|views|channel)\b/i.test(q))return viewsReport()+' '+(window.YT?.updated||'');
 if(/\b(sleep|slept)\b/i.test(q))return 'Last night: '+hoursLabel(lastSleep()?.hours)+'.';
 if(/\b(projects|hub)\b/i.test(q))return S.hub.map(p=>p.name+' — '+(p.val||'no update')).join(' • ');
 if(/\b(brief|morning|today|tasks)\b/i.test(q))return 'Sleep: '+hoursLabel(lastSleep()?.hours)+'. '+viewsReport()+' Up next: '+(S.todos.find(t=>!t.done&&(!t.due||t.due<=today()))?.text||'no tasks due')+'.';
 return 'I can handle the examples under Commands. To keep this thought, start with “Idea:” and send it again.'
}
function bedCard(){
 const bed=S.bedStart, last=S.inBed?.[today()];
 return `<section class="card"><div class="row"><div class="sp"><b>Time in bed</b><div class="mu">${bed?'Since '+new Date(bed).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):last?hoursLabel(last)+' · estimated interval':'Two taps · no watch needed'}</div></div>
 <button onclick="bedToggle()">${bed?'I’m up':'Going to bed'}</button></div>
 ${bed?'<button class="link" onclick="delete S.bedStart;save();render()">Cancel timer</button>':''}
 <div class="mu">This tracks time in bed. To record actual sleep, tell Jarvis “I slept 7h 20m”.</div></section>`
}
function bedToggle(){
 if(!S.bedStart)S.bedStart=Date.now();
 else{
  const hours=(Date.now()-S.bedStart)/3600000;
  if(hours<=0||hours>=24){alert('Check the timer. Cancel it if the start was incorrect.');return}
  (S.inBed??={})[today()]=hours;delete S.bedStart
 }
 save();render()
}
async function loadStats(){
 try{
  const res=await fetch('stats.json',{cache:'no-store'});
  if(!res.ok)throw Error();
  const j=await res.json();
  if(!j.yt||!Object.keys(j.yt).length)throw Error();
  window.YT=j;localStorage.setItem('lifebot.stats',JSON.stringify(j))
 }catch{try{window.YT=JSON.parse(localStorage.getItem('lifebot.stats'))}catch{}}
 if(['today','hub'].includes(tab)&&!document.querySelector('#app input:focus')&&![...document.querySelectorAll('#app input')].some(x=>x.value))render()
}
