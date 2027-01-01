const financeKey='ant.finance.v1'
const receiptData=()=>JSON.parse(localStorage.getItem(financeKey)||'null')
const usd=c=>((c<0?'-$':'$')+(Math.abs(c)/100).toFixed(2))
let ledgerYear='',financeStatus='',financeBusy=false
async function syncMoney(){
 const code=localStorage.getItem(pairKey)
 if(!code||financeBusy)return
 financeBusy=true
 const control=new AbortController(),timer=setTimeout(()=>control.abort(),14000)
 try{
  const raw=Uint8Array.from(code.match(/../g),x=>parseInt(x,16))
  const label=utf.encode('finance')
  const hash=await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...label]))
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
  const response=await fetch('https://ntfy.sh/jf'+hexAI(hash).slice(0,40)+'/json?poll=1&since=all',{cache:'no-store',referrerPolicy:'no-referrer',signal:control.signal})
  if(!response.ok)throw Error()
  let best
  for(const line of (await response.text()).trim().split('\n')){
   try{
    const bytes=Uint8Array.from(atob(JSON.parse(line).message),x=>x.charCodeAt(0))
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:label},key,bytes.slice(12))
    const d=JSON.parse(new TextDecoder().decode(plain))
    if(Array.isArray(d.rows)&&d.at>=(best?.at||0))best=d
   }catch{}
  }
  if(!best)throw Error()
  if(localStorage.getItem(pairKey)!==code)return
  if(best.at>=(receiptData()?.at||0))localStorage.setItem(financeKey,JSON.stringify(best))
  financeStatus=''
 }catch{financeStatus='No fresh delivery. Showing saved records only.'}
 finally{
  clearTimeout(timer);financeBusy=false
  const panel=document.querySelector('#moneySummary')
  if(panel)panel.outerHTML=moneySummary()
  const advice=document.getElementById('moneyAdvice')
  if(advice)advice.textContent=accounts().focus
 }
}
function accounts(year=today().slice(0,4)){
 const source=receiptData(),by=new Map()
 let job=0
 function put(project,k,amount){
  if(k==='Job'){job+=amount;return}
  if(!['Revenue','Expense','Refund','Fee'].includes(k))return
  const name=project||'Unassigned'
  if(!by.has(name))by.set(name,{name,Revenue:0,Expense:0,Refund:0,Fee:0})
  by.get(name)[k]+=amount
 }
 for(const [y,p,k,c] of source?.rows||[])if(y===year)put(p,k,c)
 for(const r of logs('ledger'))if(r.date.startsWith(year)&&r.date<=today()&&!r.duplicate)put(r.project,r.category,Math.round(Number(r.amount)*100))
 const rows=[...by.values()].map(r=>({...r,net:r.Revenue-r.Refund-r.Expense-r.Fee})).sort((a,b)=>b.net-a.net)
 const total=k=>rows.reduce((n,r)=>n+r[k],0)
 const revenue=total('Revenue')-total('Refund'),costs=total('Expense')+total('Fee')
 const direct=rows.filter(r=>!['Shared overhead','Unassigned'].includes(r.name))
 const lead=direct.find(r=>r.Revenue>0&&r.net>0)
 const focus=lead?`${lead.name} has the highest positive recorded contribution (${usd(lead.net)} before shared costs). Check fees and hours before scaling.`:
  direct.length?'No project shows positive contribution yet. Verify missing sales and costs before comparing projects.':'No project sales verified here yet. Check both storefronts for paid orders before choosing a winner.'
 return {year,job,revenue,costs,net:revenue-costs,rows,focus,source}
}
function trackedWork(m){
 const w=m.source?.work
 if(!w?.day?.startsWith(m.year)||!Array.isArray(w.totals))return []
 const key=s=>s.toLowerCase().replace(/^gumroad: /,'').replace(/[^a-z0-9]/g,'')
 return w.totals.map(([name,year,week,day])=>{
  const matches=m.rows.filter(x=>key(x.name)===key(name))
  const r=matches.length===1?matches[0]:null
  const rate=r&&r.Revenue&&year>=3600&&w.start<=m.year+'-01-01'?Math.round(r.net*3600/year):null
  return {name,year,week,day,rate}
 })
}
function timeLabel(s){return s<60?(s?'under 1m':'0m'):s<3600?Math.floor(s/60)+'m':Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m'}
function workCard(m){
 const w=m.source?.work
 if(!w?.day?.startsWith(m.year))return ''
 const list=trackedWork(m)
 return `<h2>Active PC time</h2><p class="mu">As of ${esc(w.day)} · recognized windows only</p>
 ${list.map(x=>`<p><b>${esc(x.name)}</b><br>${timeLabel(x.day)} on this date · ${timeLabel(x.week)} over 7 days · ${timeLabel(x.year)} YTD${x.rate===null?'':'<br>'+usd(x.rate)+' per tracked hour before overhead'}</p>`).join('')||'Waiting for the first matched session.'}
 <details><summary>How time is counted</summary><p>10-second samples. Stops after 90 seconds idle. Rates use recorded sales less direct costs, fees and refunds. Shown only for matching projects with sales, tracking from the start of the year and at least one hour. Untracked work can inflate the rate.</p></details>`
}
function timeReply(){
 const m=accounts(),list=trackedWork(m)
 return list.length?'PC time through '+m.source.work.day+' · last seven days\n'+list.map(x=>x.name+' · '+timeLabel(x.week)+(x.rate===null?'':' · '+usd(x.rate)+'/h YTD before overhead')).join('\n'):'No synced project time yet. Check Ant Project Time on your PC.'
}
function financeReply(){
 const m=accounts()
 return [m.year+' · Partial records only',...m.rows.map(r=>r.name+' · '+usd(r.net)),m.rows.length?'Recorded net '+usd(m.net):'No confirmed business records',m.focus,'Job income separately: '+usd(m.job)].join('\n')
}
function financeContext(){
 const m=accounts()
 return {activePCSecondsYearWeekDayAndCentsPerHour:trackedWork(m).slice(0,10).map(x=>[compact(x.name,48),x.year,x.week,x.day,x.rate]),timeThrough:m.source?.work?.day,coverage:(m.source?.store?.direct?'Gumroad API plus ':'')+'Partial receipt coverage plus local entries. Missing sales or costs are unknown. Do not infer actual income or profit per hour.',checked:m.source?.at?new Date(m.source.at*1000).toISOString():null,businessRevenue:m.rows.length?m.revenue/100:null,businessCosts:m.rows.length?m.costs/100:null,businessProfit:m.rows.length?m.net/100:null,jobIncome:m.job/100,projectSalesRefundsCostsFeesNet:m.rows.slice(0,10).map(r=>[compact(r.name,55),r.Revenue/100,r.Refund/100,r.Expense/100,r.Fee/100,r.net/100])}
}
function storeSummary(s){
 const store=s?.store
 const stamp=(at,h)=>at?esc(new Date(at*1000).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+(Date.now()-at*1000>3600000*h?' · delayed':''):'not received'
 return `<section class="storeStats"><div class="row"><b class="sp">Gumroad · The Company</b><a target="_blank" rel="noreferrer" href="https://gumroad.com/products">Products ↗</a></div>
 ${store?`<p><strong>${usd(store.cents)}</strong> revenue · ${store.sales} sales<br>${store.published} published products</p><small>Gumroad totals · all time<br>Checked ${stamp(store.at,store.direct?3:30)}</small>
 <p class="mu">Spireborn Tales · ${store.spireborn?'listed':'no matching listing found'}</p>`:'<p>Waiting for a verified dashboard check.</p>'}
 <small>${store?.direct?'Direct Gumroad sync · hourly':'Daily dashboard check · separate from profit'}</small>
 ${store?.direct&&store.top?.length?`<h3>Top products by revenue</h3>${store.top.map(([name,n,c])=>`<p>${esc(name)}<br><strong>${usd(c)}</strong> · ${n} sales</p>`).join('')}`:''}
 ${store?.direct&&store.review?`<p>${store.review} sales need review · excluded from profit</p>`:''}
 ${store?.direct?'<details><summary>How sales count</summary><p>The ledger uses eligible USD sales, fees and full refunds from Gumroad by sale year. Matching Gumroad emails stay separate. Avoid entering the same sale manually.</p></details>':''}
 <p class="mu">Hourly receipt checks<br>Company · ${stamp(s?.sources?.company?.at,3)}<br>Personal · ${stamp(s?.sources?.personal?.at,3)}</p></section>`
}
function moneySummary(){
 const m=accounts(ledgerYear||today().slice(0,4)),s=m.source
 const years=[...new Set([today().slice(0,4),...logs('ledger').map(r=>r.date.slice(0,4)),...(s?.rows||[]).map(r=>r[0])])].sort().reverse()
 return `<section id="moneySummary" class="card" style="overflow-wrap:anywhere">
 <div class="row"><small class="sp">BUSINESS · ${m.year} · PARTIAL</small><button class="link" onclick="syncMoney()">Refresh</button></div>
 ${years.length>1?`<select aria-label="Business year" onchange="ledgerYear=this.value;render()">${years.map(y=>`<option ${y===m.year?'selected':''}>${esc(y)}</option>`).join('')}</select>`:''}
 ${storeSummary(s)}<h2>${m.year} · Business ledger</h2><h1>${!m.rows.some(r=>r.Revenue)&&m.costs?usd(m.costs)+' recorded costs':m.rows.length?usd(m.net)+' profit on record':'No confirmed entries'}</h1>
 <p>Net sales ${m.rows.some(r=>r.Revenue)?usd(m.revenue):'unverified'} · Costs ${usd(m.costs)}<br>Job pay ${usd(m.job)} · separate</p>
 <p class="mu">${s?.store?.direct?'Gumroad, email receipts and local entries':'Email receipts and local entries'}. Missing records do not mean zero sales. ${esc(financeStatus)}</p>
 ${m.rows.map(r=>`<div style="border-top:1px solid #315168;padding:12px 0"><div class="row"><b class="sp">${esc(r.name)}</b><b>${usd(r.net)}</b></div><small>Sales ${usd(r.Revenue)} · Refunds ${usd(r.Refund)}<br>Costs ${usd(r.Expense)} · Fees ${usd(r.Fee)}</small></div>`).join('')}
 <p>${esc(m.focus)}</p>${workCard(m)}
 ${s?.review?.length?`<details><summary>Pending review · all years · excluded</summary>${s.review.map(([v,c,n])=>`<p>${esc(v)} · ${n} entries · ${usd(c)}</p>`).join('')}</details>`:''}</section>`
}
function workView(){
 return '<h1>Work</h1><details id=reports class=card '+(localStorage.getItem(pairKey)?'':'open')+'><summary>Overnight reviews & focus</summary>'+reportCard()+'</details><details class=card><summary>Daily plan & coaching</summary>'+dailyCoachCard()+briefing()+'</details>'+money()
}
function money(){
 const names=new Set(['Unassigned','Shared overhead',...(receiptData()?.work?.totals||[]).map(r=>r[0]),...S.hub.map(p=>p.name),...(receiptData()?.rows||[]).map(r=>r[1])])
 const choices=name=>Array.from(names,n=>`<option ${n===name?'selected':''}>${esc(n)}</option>`).join('')
 return moneySummary()+`<section class="card"><details><summary>Record money</summary>
 <p>Only add transactions missing from receipts. Use shared overhead for cross-project tools.</p>
 ${form('ledger','<select name="category" aria-label="Category"><option>Revenue</option><option>Expense</option><option>Fee</option><option>Refund</option><option>Job</option></select><label>Project (ignored for job pay)<select name="project">'+choices('Unassigned')+'</select></label>'+txt('source','Source')+num('amount','Amount · USD','0.01','0.01'),'Record')}</details>
 <details><summary>Reconcile manual entries</summary><p>Exclude matching receipts to avoid counting the same money twice.</p>
 ${logs('ledger').filter(x=>x.category!=='Job').reverse().map(x=>`<p>${esc(x.date)} · ${esc(x.source)} · ${esc(x.category)} ${usd(Math.round(+x.amount*100))}</p><select aria-label="Assign project" onchange="assignMoney('${x.id}',this.value)">${choices(x.project)}</select><label><input type="checkbox" ${x.duplicate?'checked':''} onchange="assignMoney('${x.id}',null,this.checked)"> Already imported · exclude manual entry</label>`).join('')||'No manual business entries.'}</details></section>`
}
function assignMoney(id,name,duplicate){
 const r=S.logs.find(x=>x.id===id&&x.type==='ledger')
 if(!r)return
 if(name===null)r.duplicate=duplicate
 else r.project=name
 save();render()
}
