const snapshot=()=>JSON.parse(localStorage.getItem(cacheKey)||'{}')
function importGoals(d){
 if(!d?.items||localStorage.getItem(K)!==baseline)return
 const seen=S.imports??={}
 let changed=false
 for(const [key,name,target,unit,current,deadline] of d.items){
  if(seen[key])continue
  const norm=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'')
  if(!S.goals.some(g=>norm(g.name)===norm(name)||g.id==='auto_'+key))
   S.goals.push({id:'auto_'+key,name,target,unit,current,deadline,created:Date.now(),hist:[]})
  seen[key]=true;changed=true
 }
 if(!S.targets&&d.targets){S.targets=d.targets;changed=true}
 if(changed){save();if(['today','goals'].includes(tab)&&!document.querySelector('#app input:focus')&&![...document.querySelectorAll('#app input')].some(i=>i.value))render()}
}
function planData(){
 const {yt:y,lead:l}=snapshot().signals||{}
 const pct=y&&Math.round(100*y.top[2]/(y.total||1))
 const stats=y?`${y.n} uploads · ${y.total.toLocaleString()} views · median ${y.med.toLocaleString()}. “${y.top[1]}” has ${pct}% of views. Latest upload: ${y.last[2].toLocaleString()}${y.delta==null?'':` (${y.delta>=0?'+':''}${y.delta} since last sample)`}.`:''
 const video=y?[`Replay the first 3 seconds of “${y.top[1]}”. Write two original openings for your next Short using its pacing.`,`Storyboard two versions of the opening for “${y.last[1]}”. Put the conflict first in one and the reveal first in the other.`,`Compare the first frames of “${y.top[1]}” and your latest upload. Pick one change and draft a 15-second follow-up.`][Math.floor(Date.parse(today())/86400000)%3]:''
 return {stats,video,business:l?.task||'',l,y}
}
function agenda(){
 const {stats,video,business,l,y}=planData()
 if(!y&&!l)return ''
 const section=(key,n,title,task,source,detail)=>`<article><small>${n}</small><h3>${title}</h3><p>${esc(task)}</p><details><summary>Why this task?</summary><p>${esc(detail)}</p>${source}</details><button class="link" onclick="reply('Add ${key} task')">${S.todos.some(t=>t.text===task&&t.due===today())?'On today’s list ✓':'+ Add to today'}</button></article>`
 return `<section class="focus"><div class="row"><b class="sp">Morning focus</b><button class="link" onclick="go('chat')">Ask Ant ↗</button></div>
 ${y?section('video','01   /   35 MIN','Test a stronger opening',video,`<a target="_blank" rel="noreferrer" href="https://www.youtube.com/watch?v=${encodeURIComponent(y.top[0])}">Top upload ↗</a> · ${esc(y.asof)}`,stats+' Compare 24-hour views after posting. Upload ages differ, so total views alone cannot explain performance.') :''}
 ${l?section('business','02   /   25 MIN','Test a business idea',business,`<a target="_blank" rel="noreferrer" href="https://news.ycombinator.com/item?id=${encodeURIComponent(l.id)}">Ask HN ↗</a> · ${esc(l.date)}`,l.h+' — A related question, not proof of paying demand. Spend nothing until someone shows interest.') :''}</section>`
}
function checkPlan(){
 const open=nextItems(),first=open[0],now=today()
 if(!first)return 'I don’t see an open task. What decision are you weighing, and what result matters most? Describe both and tap Ask AI.'
 const other=open.find(t=>t!==first&&t.due&&(!first.due||t.due<first.due))
 const title='“'+first.text+'”'
 if(other){
  const when=other.due===now?'is due today':(other.due<now?'was due ':'is due ')+other.due
  return 'I’d question starting '+title+' first. “'+other.text+'” '+when+', and '+(first.due?'your pinned task has a later deadline.':'your pinned task has no recorded deadline.')+' Starting the pinned task could leave less time for the earlier one. Is the earlier task blocked, or does the pinned one unlock it? If neither is true, give “'+other.text+'” the first 10 minutes.'
 }
 const tight=open.filter(t=>t.due&&t.due<=now)
 if(tight.length>1)return 'I’d start with '+title+', but '+tight.length+' tasks are due today or overdue. I can’t tell whether they all fit. How much time do you have, and which deadline has the biggest consequence? Protect that one first.'
 if(!first.due)return title+' has no recorded deadline. What happens if you put it off until tomorrow? If nothing changes, compare it with your most important goal before committing.'
 if(first.due<now)return 'I agree with tackling '+title+' first. It was due '+first.due+'. If that date still matters, spend 10 minutes on the next unfinished step. If you already finished it, mark it done.'
 return 'Starting with '+title+' looks reasonable. It’s due '+(first.due===now?'today':first.due)+', and nothing else on your list is due sooner. Decide what a finished result looks like before you start.'
}
function coach(q){
 if(/^(check my plan|challenge me|check my priorities)$/i.test(q))return checkPlan()
 if(/^(coach me|what should i focus on|how am i doing)$/i.test(q)){
  const c=dailyCoach()
  return c.reason+' '+c.message
 }
 if(/^(?:who are you|what(?:'s| is) your name|(?:hey )?ant)$/i.test(q))return 'I’m Ant. I can show your morning plan, log progress or add a task. Tap Ask AI for a conversation.'
 const {video,business,stats,l,y}=planData()
 let m
 if(/^(?:do it|add (?:that|it)(?: to (?:today|my list))?)$/i.test(q)){
  const last=S.chat?.at(-1)?.a||''
  const options=[video,business].filter(v=>v&&last.includes(v))
  if(options.length===1)return coach(options[0]===video?'Add video task':'Add business task')
  return 'Which one? Say “Add video task” or “Add business task”.'
 }
 if(/^(?:how (?:much )?(?:did i make|am i doing financially)|profit|show (?:my )?money|business profit)$/i.test(q)){
  const year=today().slice(0,4)
  const total=k=>logs('ledger').filter(r=>r.date.startsWith(year)&&r.category===k).reduce((s,r)=>s+Number(r.amount),0)
  const revenue=total('Revenue'),expenses=total('Expense')
  return year+' business profit $'+(revenue-expenses).toFixed(2)+' · Revenue $'+revenue.toFixed(2)+' · Expenses $'+expenses.toFixed(2)+'\nJob income separately: $'+total('Job').toFixed(2)
 }
 if((m=q.match(/^add (?:the )?(video|business) task(?: to today)?$/i))){
  const text=m[1].toLowerCase()==='video'?video:business
  if(!text)return 'Connect or refresh reviews on Today first.'
  if(S.todos.some(t=>t.text===text&&t.due===today()))return 'Already on today’s list.'
  S.todos.push({text,id:uid(),due:today()});return 'Added to today’s list. '+text
 }
 if((m=q.match(/^(?:add|create|set) (?:a )?goal[: ]+(.+?) (?:to |of )?\$?(\d+(?:\.\d+)?)(?: ([a-z]+))?$/i))){
  if(!Number.isFinite(+m[2])||+m[2]<=0)return 'Use a positive goal target.'
  if(S.goals.some(g=>g.name.toLowerCase()===m[1].toLowerCase()))return 'That goal already exists.'
  S.goals.push({id:uid(),name:m[1],current:0,target:+m[2],unit:m[3]||'',created:Date.now(),hist:[]})
  return 'Created '+m[1]+' with a target of '+m[2]+'.'
 }
 if((m=q.match(/^add \$?(\d+(?:\.\d+)?) (?:to|toward) (.+)$/i))){
  const hits=S.goals.filter(g=>g.name.toLowerCase().includes(m[2].toLowerCase()))
  if(hits.length!==1||!Number.isFinite(+m[1]))return 'Use a unique goal name from “Show goals”.'
  const g=hits[0];g.current+=+m[1];(g.hist??=[]).push({ts:Date.now(),v:+m[1]})
  return g.name+' is now at '+g.current+' of '+g.target+' '+g.unit+'.'
 }
 if(/^(show|list|what are|how are|check)?\s*(my )?goals( doing)?$/i.test(q))return S.goals.map(g=>g.name+' · '+g.current+' / '+g.target+' '+g.unit).join('\n')||'Try “Add goal Read 12 books”.'
 if(/^(show |list |what are )?(my )?(open )?tasks( today)?$/i.test(q))return S.todos.filter(t=>!t.done).map(t=>t.text+' · '+(t.due||'unscheduled')).join('\n')||'No open tasks.'
 if(/^(what did .*overnight|overnight|latest review|what did claude.*)$/i.test(q))return snapshot().ready||'No review received yet.'
 if(/^(brief me|good morning|what should i (?:do|work on).*|today.s plan|plan my day)$/i.test(q))return [video,business,...S.todos.filter(t=>!t.done&&(!t.due||t.due<=today())).map(t=>t.text)].filter(Boolean).filter((a,i,x)=>x.indexOf(a)===i).join('\n\n')||'No plan available. Try “Show goals”.'
 if(/^(?:how.*(?:youtube|channel).*|youtube|analyze my channel)$/i.test(q)&&stats)return stats+' As of '+y.asof+'.\n\n'+video
 if(/^(?:business ideas?|opportunit(?:y|ies)|how can i make money.*|what business.*)$/i.test(q))return business?l.h+'\n\n'+business+'\nThis is a test idea, not verified demand.':'No recent signal. Refresh Today.'
}
function moreView(){return `<h1>My space</h1>${[['goals','Goals'],['todo','Tasks'],['review','Memory & history']].map(([k,n])=>`<button class="card row" style="width:100%" onclick="go('${k}')">${n} ↗</button>`).join('')}`}

function dailyCoach(){
 const now=today(),open=nextItems(),task=open[0]
 const late=open.filter(t=>t.due&&t.due<now).length
 const due=open.filter(t=>t.due===now).length
 const wins=S.todos.filter(t=>t.done&&t.completed>=ago(6)&&t.completed<=now)
 const days=new Set(wins.map(t=>t.completed)).size
 const finished=wins.filter(t=>t.completed===now).length
 const check=S.checkIn?.day===now?S.checkIn.value:'auto'
 const name=task?'“'+task.text+'”':''
 const target=task?name:'one small action from Morning focus'
 let style='Supportive',message,reason
 if(check==='drained'||check==='busy'){
  reason=check==='busy'?'You’re short on time.':'You’re low on energy.'
  message=finished?'You already finished '+finished+' today. Leave yourself a one-line note about where to start next time.':
    task?'Give '+name+' five minutes. Write down the first step and stop there if you need to.':'Keep it light. Pick one thing that would make tomorrow easier.'
 }else if(late&&check!=='push'){
  style='Direct'
  reason=late+' overdue '+(late===1?'task':'tasks')+'.'
  message=(task.id===S.focusId&&(!task.due||task.due>=now))?
   checkPlan():
   'Start with '+name+'. Put your phone aside for 10 minutes. Finish it or name the blocker before starting another project.'
 }else if(finished&&check!=='push'&&(!task||(!due&&task.due>now&&!S.focusId))){
  reason=finished+' finished today.'
  message='You cleared today’s deadlines. Leave tomorrow’s work for tomorrow.'
 }else if(check==='push'||days>=3){
  style='Challenge'
  reason=check==='push'?'You asked for a push.':'You finished tasks on '+days+' of the last 7 days.'
  message='Take 20 minutes for '+(late&&check==='push'?'the oldest overdue task, “'+open.find(t=>t.due&&t.due<now).text+'”':target)+'. Aim for one finished result before switching projects.'
 }else if(due>=3){
  reason=due+' tasks due today.'
  message='Make the list smaller. Spend 10 minutes on '+target+' and ignore the rest until the timer ends.'
 }else{
  reason=finished?finished+' finished today.':'One thing at a time.'
  message=task?'Start '+name+' with a five-minute step. What would count as done?':'Pick one task from Morning focus and add it to today. Keep the rest for later.'
 }
 return {style,reason,message,check,days,finished}
}
function choosePace(value){
 S.checkIn={day:today(),value}
 save();render()
}
function dailyCoachCard(){
 const c=dailyCoach()
 return `<section class="card pace"><div class="row"><b class="sp">Ant · ${c.style}</b><button class="link" onclick="go('chat')">Next up ↗</button></div>
 <p>${esc(c.reason)} ${esc(c.message)}</p>
 <div class="mu">Today’s pace · resets tomorrow</div>
 <div class="paceOptions">${[['auto','Auto'],['busy','Busy'],['drained','Low energy'],['push','Push me']].map(([v,title])=>`<button aria-pressed="${c.check===v}" onclick="choosePace('${v}')">${title}</button>`).join('')}</div>
 ${c.days>=3?`<p class="earned">✦ Follow-through · tasks finished on ${c.days} of the last 7 days</p>`:''}</section>`
}

