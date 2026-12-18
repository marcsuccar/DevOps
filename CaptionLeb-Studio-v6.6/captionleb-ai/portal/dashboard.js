'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const date=t=>new Date(t).toLocaleDateString();
const money=n=>'$'+(n/100).toFixed(2);
const usd=n=>'$'+n.toFixed(4);
const size=n=>n>1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(1)+' MB';
const button=(text,action,key='',cls='')=>`<button class="${cls}" data-action="${action}" data-key="${esc(key)}">${esc(text)}</button>`;
const link=(text,url)=>`<a href="${esc(url)}">${esc(text)}</a>`;
const table=(heads,rows)=>rows.length?`<div class="scroll"><table><thead><tr>${heads.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<div class="card dim">No entries yet.</div>';
const stat=(label,value,detail='')=>`<div class="card"><small>${label}</small><strong class="value">${value}</strong><small>${detail}</small></div>`;
const title=(name,right='')=>`<div class="title"><h1>${name}</h1>${right}</div>`;
let me,admin,month=new Date().toISOString().slice(0,7),timer;
function notice(message){clearTimeout(timer);$('notice').textContent=message;timer=setTimeout(()=>$('notice').textContent='',6000)}
async function api(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 if(res.status===401){location.replace('/login.html');throw Error('Sign in again.')}
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||'Request unavailable.');return data;
}
function projects(kind){
 const items=me.items.filter(x=>x.kind===kind);
 return table(['Name','Created','Actions'],items.map(x=>[esc(x.name),date(x.created),link('Open in editor','/studio/?item='+x.id)+' '+button('Remove','remove',x.id)]));
}
function history(){
 return table(['Video or task','Action','Status','Minutes','Date','Result'],me.jobs.map(j=>[esc(j.name),j.kind,esc(j.error||j.status),j.status==='failed'?'0':j.minutes,date(j.created),
 j.ready?(j.kind==='render'?link('Download','/api/file/'+j.id):link('Open captions','/studio/?job='+j.id))+(j.expires?'<br><small>Until '+new Date(j.expires).toLocaleString()+'</small>':''):j.status==='complete'?'Expired':'—']));
}
function billing(){
 return title('Plans & billing',me.customer?button('Billing portal','portal'):'')+
 '<p>Successful generations round up to the next minute. Monthly minutes reset on renewal. Extra credits are used last. Prices in USD.</p>'+
 (me.subscribed?'<div class="card">'+esc(me.plan)+' · '+(me.renew?'Renews ':'Ends ')+date(me.until)+' '+button(me.renew?'Cancel at period end':'Resume renewal','renew')+'</div>':'')+
 (!me.billing?'<p>Checkout is currently unavailable.</p>':'')+
 (me.checkout?link('Resume checkout',me.checkout):'')+
 '<div class="grid">'+me.plans.filter(p=>p.cents).map(p=>`<div class="card"><h3>${p.name}</h3><span class="value">${money(p.cents)}</span><p>${p.minutes} min / month</p>${!me.billing||me.subscribed||me.checkout?'':button('Choose '+p.name,'buy',p.name,'primary')}</div>`).join('')+
 '</div><h2>Redeem a minute code</h2><form class="row" id="redeem"><input name="code" required placeholder="Promo code"><button>Redeem</button></form><h2>Paid invoices</h2>'+
 table(['Date','Plan','Amount','Receipt'],me.invoices.map(i=>[date(i.created),esc(i.plan),money(i.paid),i.url.startsWith('https://')?link('View invoice',i.url):esc(i.id)]))+
 '<h2>Minute activity</h2>'+table(['Date','Activity','Minutes'],me.entries.map(e=>[date(e.created),esc(e.reason),e.amount]));
}
function controls(){
 const a=admin,total=k=>a.users.reduce((n,u)=>n+u[k],0);
 const bill=name=>a.bills.find(b=>b.provider===name)?.cents;
 const share=(u,key,provider)=>total(key)?bill(provider)*u[key]/total(key):0;
 return title('Administration','<input type="month" aria-label="Reporting month" id="month" value="'+month+'">')+
 '<p>UTC reporting month · Paid invoices before refunds, fees and taxes. Customer and server counts are current.</p><div class="grid">'+
 stat('Paid invoices',money(a.revenue))+stat('Customers',a.users.filter(u=>!u.admin).length)+
 stat('OpenAI · metered',usd(total('openai')))+stat('ElevenLabs · metered',usd(total('eleven')))+'</div>'+
 '<h2>Actual provider bills</h2><p>Enter monthly USD totals from your provider invoices. Allocation uses each account’s share of metered cost per provider. Unmetered bills remain unallocated.</p><div class="grid">'+
 ['OpenAI','ElevenLabs'].map(n=>`<form class="card" data-op="bill" data-id="${n}"><label>${n} · ${bill(n)==null?'No bill recorded':money(bill(n))}<input name="amount" type="number" min="0" step=".01" required placeholder="Actual USD"></label><button>Record bill</button></form>`).join('')+
 '</div><h2>Customers</h2>'+table(['Account','Plan','Balance','Metered','Allocated bills','Manage'],a.users.map(u=>[esc(u.email)+(u.blocked?' · Suspended':''),esc(u.plan),u.minutes+u.bonus,usd(u.openai+u.eleven),
 a.bills.length===2?money(share(u,'openai','OpenAI')+share(u,'eleven','ElevenLabs')):'Awaiting bills',
 button('Adjust credits','credits',u.id)+(u.admin?'':button(u.blocked?'Restore':'Suspend','block',u.id))+(u.linked?button(u.renew?'Stop renewal':'Resume','sub',u.id):button('Grant plan','grant',u.id))]))+
 '<h2>Pricing for new subscriptions</h2><p>Existing Stripe subscriptions retain their original price and allowance. Grants replace the current allocation for 30 days.</p><div class="grid">'+me.plans.map(p=>`<form class="card" data-op="plan" data-id="${p.name}"><b>${p.name}</b><label>USD<input type="number" name="amount" step=".01" required value="${p.cents/100}" ${p.cents?'':'readonly'}></label><label>Minutes<input type="number" min="1" name="minutes" required value="${p.minutes}"></label><button>Save</button></form>`).join('')+
 '</div><h2>Promotional minutes</h2><form data-op="promo" class="row"><label>Code<input name="code" required></label><label>Minutes<input name="minutes" type="number" min="1" required></label><label>Uses<input name="uses" type="number" required min="1"></label><label>Valid days<input name="days" type="number" min="1" value="30"></label><button>Create code</button></form>'+
 table(['Code','Minutes','Uses left','Expires'],a.promos.map(p=>[esc(p.code),p.minutes,p.remaining,date(p.expires)]))+
 '<h2>Queued and failed jobs</h2>'+table(['Account','Job','Status','Details','Date'],a.jobs.map(j=>[esc(j.email),j.kind,j.status,esc(j.error),date(j.created)]))+
 '<h2>Server now</h2><div class="grid">'+stat('Private media',size(a.storage))+stat('Disk available',size(a.free))+stat('Node memory',size(a.memory))+stat('1 min load',a.load.toFixed(2),'Uptime '+Math.floor(a.uptime/60)+' min')+'</div>'+
 '<h2>Database backups</h2><p>'+a.backups.length+' local snapshots · '+esc(a.backups.at(-1)||'None')+'</p>'+button('Back up now','backup')+
 '<h2>Admin activity</h2>'+table(['Date','Action','Subject'],a.audit.map(x=>[date(x.created),esc(x.action),esc(x.subject)]));
}
async function refresh(){
 me=await api('/api/me');$('email').textContent=me.email;
 const pages={overview:'Overview',projects:'Projects',brands:'Brand templates',history:'Video history',billing:'Plans & billing'};
 if(me.admin)pages.admin='Admin';
 const page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview';
 $('nav').innerHTML=Object.entries(pages).map(([k,v])=>`<a class="${page===k?'active':''}" href="#${k}">${v}</a>`).join('');
 if(page==='admin')admin=await api('/api/admin?month='+month);
 const sections={
 overview:()=>title('Your workspace',button('Refresh','refresh'))+'<div class="grid">'+stat('Minutes available',me.minutes+me.bonus,me.minutes+' plan · '+me.bonus+' extra')+stat('Current plan',esc(me.plan),me.until?'Valid until '+date(me.until):'One-time allowance')+stat('Saved projects',me.items.filter(x=>x.kind==='project').length)+'</div><h2>Recent processing</h2>'+history(),
 projects:()=>title('Saved projects')+'<p>Saved videos open automatically. For older projects, attach the original video once and save again.</p>'+projects('project'),
 brands:()=>title('Personal brand templates')+'<p>Save and apply templates in the Style tab.</p>'+projects('brand'),
 history:()=>title('Video history',button('Refresh','refresh'))+'<p>Temporary uploads are removed after processing. Save captions as a project before the result expires.</p>'+history(),
 billing,admin:controls};
 dismiss?.();
 $('view').innerHTML=sections[page]();
 if($('month'))$('month').onchange=e=>{month=e.target.value;refresh().catch(e=>notice(e.message))};
}
$('logout').onclick=async()=>{await api('/auth/logout',{});location.replace('/login.html')};
// Keep decisions next to the affected account or item.
let dismiss;
function inlineAction(trigger,action,key,user){
 dismiss?.();
 const row=trigger.closest('tr');
 const host=row?row.parentNode.insertRow(row.sectionRowIndex+1):document.createElement('div');
 const form=document.createElement('form');
 form.className='inlineAction';
 if(row){
  const cell=host.insertCell();cell.colSpan=row.cells.length;cell.append(form);
 }else{trigger.closest('.card').after(host);host.append(form)}
 const subject=user?.email||me.items.find(x=>x.id===key)?.name||me.plan;
 const renewal=(user||me).renew?'Stop renewal':'Resume renewal';
 const label={renew:renewal,sub:renewal,remove:'Delete permanently',block:user?.blocked?'Restore access':'Suspend access',grant:'Apply plan',credits:'Update minutes'}[action];
 const detail={credits:'Enter a positive number to add minutes or a negative number to deduct them.',
  grant:'Replace the current allowance for 30 days.',block:user?.blocked?'This customer can sign in again.':'This signs the customer out immediately.',
  remove:'This cannot be undone.'}[action];
 const title=document.createElement('strong');title.textContent=label+' · '+subject;form.append(title);
 if(detail){const note=document.createElement('small');note.textContent=detail;form.append(note)}
 let field;
 if(action==='grant'){
  field=document.createElement('select');field.add(new Option('Choose a plan',''));
  for(const plan of me.plans)field.add(new Option(plan.name+' · '+plan.minutes+' min',plan.name));
 }else if(action==='credits'){
  field=document.createElement('input');field.type='number';field.step=1;field.min=-Math.min(100000,user.minutes+user.bonus);field.max=100000;
  field.placeholder='Minutes';field.oninput=()=>field.setCustomValidity(field.value==='0'?'Enter a nonzero adjustment.':'');
 }
 if(field){field.required=true;field.setAttribute('aria-label',label);form.append(field)}
 const apply=document.createElement('button'),cancel=document.createElement('button');
 cancel.type='button';cancel.textContent='Cancel';apply.textContent=label;
 apply.className=action==='remove'||action==='block'&&!user.blocked?'danger':'primary';
 form.append(cancel,apply);
 (field||cancel).focus();
 return new Promise(resolve=>{
  function finish(value){host.remove();dismiss=null;trigger.focus({preventScroll:true});resolve(value)}
  dismiss=cancel.onclick=()=>finish(null);
  form.onkeydown=e=>{if(e.key==='Escape')dismiss()};
  form.onsubmit=e=>{e.preventDefault();e.stopPropagation();finish(field?.value??true)};
 });
}
$('view').onclick=async e=>{
 const {action:a,key:k}=e.target.dataset;if(!a)return;
 try{
 if(a==='buy'||a==='portal'){location.href=(await api('/api/'+(a==='buy'?'checkout':'portal'),{plan:k})).url;return}
 if(a==='backup')await api('/api/admin',{action:a});
 else if(a!=='refresh'){
  const u=admin?.users.find(x=>x.id===k);
  const choice=await inlineAction(e.target,a,k,u);
  if(choice===null)return;
  if(a==='renew')await api('/api/renew',{renew:!me.renew});
  else if(a==='remove')await api('/api/remove',{id:k});
  else{
   const b={action:a,target:k};
   if(a==='credits')b.amount=Number(choice);
   if(a==='grant')b.plan=choice;
   if(a==='sub'){b.action='renew';b.renew=!u.renew}
   await api('/api/admin',b);
  }
 }
 await refresh();notice('Updated');
 }catch(err){notice(err.message)}
};
$('view').onsubmit=async e=>{
 e.preventDefault();const f=e.target,x=Object.fromEntries(new FormData(f));
 try{
 if(f.id==='redeem')await api('/api/redeem',x);
 else await api('/api/admin',{action:f.dataset.op,target:x.code?.toUpperCase()||f.dataset.id,month,cents:Math.round(Number(x.amount)*100),minutes:Number(x.minutes),uses:Number(x.uses),days:Number(x.days)});
 await refresh();notice('Saved');
 }catch(err){notice(err.message)}
};
window.onhashchange=()=>refresh().catch(e=>notice(e.message));window.onhashchange();
