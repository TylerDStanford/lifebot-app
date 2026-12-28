// Build a bounded allowlist. Never serialize the state, raw logs, or pairing configuration.
const sharingKey='ant.share.v1'
const shareChoices=()=>({records:true,history:true,...JSON.parse(localStorage.getItem(sharingKey)||'{}')})
const compact=(s,n=100)=>String(s??'').replace(/https?:\/\/\S+|[\da-f]{32,}|(?:sk-|ghp_|github_pat_)[\w-]{10,}|(?:password|passcode|api[_ -]?key|token)\s*[:=]\s*\S+/gi,'[hidden]').slice(0,n)
function antSummary(){
 const recent=S.logs.filter(r=>r.date>=ago(6)&&r.date<=today())
 const meals=logs('meal',today())
 const sum=(list,k)=>+list.reduce((n,r)=>n+(Number(r[k])||0),0).toFixed(2)
 const ledger=logs('ledger').filter(r=>r.date.startsWith(today().slice(0,4))&&r.date<=today())
 const amount=c=>sum(ledger.filter(r=>r.category===c),'amount')
 const weight=logs('weight').at(-1)
 const lift=logs('lift').at(-1)
 const {stats,video,business}=planData()
 const report=snapshot()
 const goal=g=>[compact(g.name,60),Number(g.current),Number(g.target),compact(g.unit,16),compact(g.deadline,10)]
 return {
  preferredCoachingStyle:dailyCoach().style,
  decisionFeedbackPreference:'For decisions, give an honest assessment. If the plan seems mistaken, say so plainly, cite concrete evidence, explain the likely cost and offer a better next step. Flag uncertainty. Ask one targeted question if it could change the advice. If the plan is sound, say why. Avoid reflexive agreement, contrarianism and shame.',
  pinnedTask:compact(S.todos.find(t=>!t.done&&t.id===S.focusId)?.text),
  localDay:today(),localTime:new Date().toTimeString().slice(0,5),
  goalsNameCurrentTargetUnitDue:S.goals.slice(-12).map(goal),
  openTasksAndDueDates:S.todos.filter(t=>!t.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).slice(0,8).map(t=>[compact(t.text),compact(t.due,10)]),
  projects:S.hub.slice(-7).map(p=>[compact(p.name,55),compact(p.val,55),compact(p.unit,20),compact(p.note,70),compact(p.upd,10)]),
  loggedYearToDateUSD:{businessRevenue:amount('Revenue'),businessCosts:amount('Expense'),businessProfit:+(amount('Revenue')-amount('Expense')).toFixed(2),jobIncome:amount('Job')},
  activity:{trainingDaysLast7:new Set(recent.filter(r=>['workout','pt','lift'].includes(r.type)).map(r=>r.date)).size,
   lastLift:lift&&[lift.date,compact(lift.exercise,40),Number(lift.lb),Number(lift.reps)],
   weightLb:weight&&[weight.date,Number(weight.lb)],lastSleepHours:Number(lastSleep()?.hours)||null,
   mealsToday:meals.length,caloriesLogged:sum(meals,'kcal'),proteinGramsLogged:sum(meals,'protein'),
   targetCalories:+S.targets?.kcal||null,targetProteinG:+S.targets?.protein||null,
   studyMinutesLast7:sum(recent.filter(r=>r.type==='study'),'mins'),projectHoursLast7:sum(recent.filter(r=>r.type==='code'),'hours')},
  savedNotes:logs('memory').slice(-4).map(r=>compact(r.note,140)),
  ideas:(S.ideas||[]).slice(0,3).map(r=>compact(r.text,90)),
  morningPlan:[compact(stats,190),compact(video,180),compact(business,180)].filter(Boolean),
  latestReview:compact(report.ready,250),reviewDate:compact(report.finished,25)
 }
}
function antPayload(){
 const choices=shareChoices()
 const context=choices.records?antSummary():null
 const history=choices.history?aiTurns().slice(-4).map(m=>[compact(m.q,250),compact(m.a,450)]):[]
 const size=()=>utf.encode(JSON.stringify({context,history})).length
 while(size()>6300&&history.length>1)history.shift()
 if(context)for(const key of ['projects','ideas','savedNotes','openTasksAndDueDates','goalsNameCurrentTargetUnitDue','morningPlan']){
  while(size()>6300&&context[key].length>1)context[key].pop()
 }
 while(size()>6300&&history.length)history.shift()
 return {context,history}
}
function updateSharing(name,on){
 localStorage.setItem(sharingKey,JSON.stringify({...shareChoices(),[name]:on}))
 $('#antPreview').textContent=JSON.stringify(antPayload(),null,2)
}
function sharingPanel(){
 const prefs=shareChoices()
 return `<details class="card"><summary>What Ant can see</summary>
 <p class="mu">Sent with your AI question through CSU to Codex. Your task dates come from this app. No live calendar connection. Review sensitive notes before sending.</p>
 ${[['records','App summary, including finances and saved notes'],['history','Up to four recent AI exchanges']].map(([key,label])=>`<label style="display:block;padding:8px 0"><input type="checkbox" ${prefs[key]?'checked':''} onchange="updateSharing('${key}',this.checked)"> ${label}</label>`).join('')}
 <p class="mu">Preview for your next question</p><pre id="antPreview" style="max-height:36vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px">${esc(JSON.stringify(antPayload(),null,2))}</pre></details>`
}
