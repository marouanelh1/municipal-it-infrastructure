'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const messages=JSON.parse($('translations').textContent);
let language='en';
try {
  const preferred=localStorage.getItem('access-desk-language');
  if(Object.hasOwn(messages,preferred))language=preferred;
}catch{/* Local files may have storage disabled. */}
const t=id=>messages[language][id];
const initial=clean(JSON.parse($('seed').textContent));
let c=structuredClone(initial), tab=0, selected='', message='';

const icons=[
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2 M12.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4q6 3 0 6 M18 14q4 1 3 6',
'M4 4h16v16H4z M4 10h16 M4 15h16 M10 4v16',
'M3 6h12m4 0h2M3 12h3m4 0h11M3 18h10m4 0h4 M15 4h4v4h-4z M6 10h4v4H6z M13 16h4v4h-4z',
'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3'
];
function roster(config) {
  if(!config?.network || typeof config.prefix!=='string')throw Error(t('invalidPlan'));
  const people=new Map(), codes=new Set(), pre=config.prefix.toLowerCase();
  const fail=reason=>{throw new Error(reason)};
  if(typeof config.domain!=='string'||!/^[A-Z][A-Z0-9]{1,3}$/.test(config.prefix)||!/^[a-z][a-z0-9-]{0,12}[a-z0-9]\.test$/.test(config.domain))fail(t('badDomain'));
  const hosts=[config.server,config.client,config.linux];
  if(new Set(hosts).size!==3||!hosts.every(h=>typeof h==='string'&&/^[A-Z][A-Z0-9-]{0,12}[A-Z0-9]$/.test(h)))fail(t('badHost'));
  const n=config.network, num=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(typeof n.subnet!=='string'||!/^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}$/.test(n.subnet)||!n.subnet.split('.').every(x=>Number(x)<=255&&String(Number(x))===x))fail(t('badSubnet'));
  if(!num(n.leaseHours,1,168)||!num(config.lockSeconds,60,3600)||![n.serverHost,n.linuxHost,n.dhcpFirst,n.dhcpLast].every(x=>num(x,1,254))||n.dhcpFirst>=n.dhcpLast||n.serverHost===n.linuxHost||[n.serverHost,n.linuxHost].some(x=>x>=n.dhcpFirst&&x<=n.dhcpLast))fail(t('badNetwork'));
  const valid=v=>typeof v==='string' && v.trim();
  if(!valid(config.city))fail(t('organization'));
  if(!Array.isArray(config.departments)||!num(config.departments.length,2,20)||!Array.isArray(config.changes))fail(t('badDepartments'));
  for(const d of config.departments) {
    if(!d)fail(t('badDepartments'));
    if(typeof d.code!=='string'||!/^[A-Z][A-Z0-9]{1,5}$/.test(d.code)||/^(ALL|PUBLIC|AUX|NUL|PRN|CON|COM\d|LPT\d)$/.test(d.code)||!valid(d.name)||codes.has(d.code)||!num(d.count,0,99))fail(t('department')+' '+d.code);
    codes.add(d.code);
    for(let i=1;i<=d.count;i++){
      const id=pre+'-'+d.code.toLowerCase()+String(i).padStart(3,'0');
      people.set(id,{id,department:d.code,active:true});
    }
  }
  for(const e of config.changes) {
    if(!e)fail(t('badDepartments'));
    const person=people.get(e.id);
    if(typeof e.id!=='string'||!new RegExp('^'+pre+'-[a-z][a-z0-9]{1,13}$').test(e.id))fail('ID '+e.id);
    if(e.action!=='leave'&&!codes.has(e.department))fail(t('department')+' '+e.department);
    if(e.action==='join'&&!person)people.set(e.id,{id:e.id,department:e.department,active:true});
    else if(e.action==='move'&&person?.active)person.department=e.department;
    else if(e.action==='leave'&&person?.active)person.active=false;
    else fail(t('badChange')+e.id);
  }
  if(!people.size)fail(t('empty'));
  return [...people.values()];
}

function rights(u,d){
  return rightBadge(expected(u,d));
}
// Localize default labels without changing custom names or exported identifiers.
function cityName(){
  return c.city==='Oujda'?t('oujda'):c.city;
}
function departmentName(department){
  const key='dept'+department.code;
  return c.city==='Oujda' && department.name===messages.fr[key]?t(key):department.name;
}
function departmentSearch(user){
  const dept=c.departments.find(d=>d.code===user.department);
  return [user.id,dept.code,dept.name,departmentName(dept)].join(' ').toLowerCase();
}
function directory(users){
  const u=users.find(p=>p.id===selected)||users[0];selected=u.id;
  return title(t('employees'),t('employeesIntro'))+
  `<div class="grid"><section class="card"><h2>${t('assignment')}</h2><form id="event">
  <label>${t('employee')}<select id="user" dir="ltr">${users.map(p=>`<option ${p.id===u.id?'selected':''}>${p.id}</option>`).join('')}</select></label>
  <div class="row">${tag(u.active?u.department:t('departed'),u.active?'green':'gray')}${u.active?tag(c.prefix+'-G-'+u.department):''}</div>
  <label>${t('action')}<select id="action">${u.active?`<option value="move">${t('move')}</option><option value="leave">${t('leave')}</option>`:''}<option value="join">${t('join')}</option></select></label>
  <label id="newid">ID<input id="joinId" dir="ltr" maxlength="19" placeholder="${c.prefix.toLowerCase()}-demo01"></label>
  <label id="dept">${t('destination')}<select id="dest">${c.departments.map(d=>`<option value="${d.code}">${esc(departmentName(d))}</option>`).join('')}</select></label>
  <button class="primary">${t('applyChange')}</button></form>
  <p role="status" id="msg">${esc(message)}</p></section>
  <section class="card"><h2>${t('expectedAccess')} · ${u.id}</h2>
  ${[...c.departments.map(d=>d.code),'Public'].map(code=>`<div class="node split"><code>${c.prefix}-${code}</code>${rights(u,code)}</div>`).join('')}</section></div>
  <section class="card"><div class="split"><h2>${t('history')} (${c.changes.length})</h2>${c.changes.length?`<button id="undo">${t('undo')}</button>`:''}</div>
  ${c.changes.slice(-10).reverse().map(e=>`<div class="node">${t(e.action)} · <bdi class="mono">${esc(e.id)}</bdi> ${e.department?(language==='ar'?'← ':'→ ')+esc(e.department):''}</div>`).join('')||'—'}</section>`;
}
function matrix(users){
  return title(t('matrix'),t('matrixIntro'))+
  `<section class="card"><div class="split toolbar"><input id="filter" type="search" aria-label="${t('search')}" placeholder="${t('search')}"><button id="expectedCsv">${t('exportCsv')}</button></div><div class="scroll"><table><thead><tr><th>ID</th><th>${t('team')}</th>${c.departments.map(d=>`<th>${d.code}</th>`).join('')}<th>Public</th></tr></thead><tbody>
  ${users.map(u=>`<tr data-search="${esc(departmentSearch(u))}"><td><button class="link mono" data-tab="1" data-id="${u.id}">${u.id}</button></td><td>${u.active?u.department:'—'}</td>${c.departments.map(d=>`<td>${rights(u,d.code)}</td>`).join('')}<td>${rights(u,'Public')}</td></tr>`).join('')}</tbody></table></div></section>`
}
function edit(){
  const field=(key,label,value,type='text')=>`<label>${label}<input type="${type}" dir="auto" data-key="${key}" value="${esc(value)}"></label>`;
  const fields=[
    field('city',t('organization'),c.city),field('prefix',t('prefix'),c.prefix),
    field('domain',t('domain'),c.domain),field('network.subnet',t('subnet'),c.network.subnet),
    ...c.departments.flatMap((d,i)=>[field('departments.'+i+'.name',d.code+' · '+t('department'),d.name),field('departments.'+i+'.count',d.code+' · '+t('headcount'),d.count,'number')])
  ].join('');
  return title(t('customize'),t('customizeIntro'))+
  `<section class="card"><h2>${t('staffing')}</h2>
  <div class="formgrid">${fields}</div><button id="quick" class="primary">${t('updatePlan')}</button><p class="error" role="status" id="quickmsg"></p></section>
  <section class="card"><h2>${t('importRoster')}</h2>
  <p>${t('replaceIntro')} <code>${c.prefix.toLowerCase()}-</code>. ${t('backup')}</p>
  <div class="row"><input type="file" id="rosterFile" aria-label="${t('rosterCsv')}" accept=".csv"><button id="sampleRoster">${t('rosterTemplate')}</button></div>
  <p id="rosterStatus" role="status"></p><button class="primary" id="replaceRoster" disabled>${t('replaceRoster')}</button></section>
  <section class="card"><h2>${t('advanced')}</h2><p>${t('advancedIntro')}</p><div class="row"><input type="file" id="file" aria-label="JSON" accept=".json"><button id="reset">${t('restore')}</button></div><label>JSON<textarea dir="ltr" spellcheck="false" id="json">${esc(JSON.stringify(c,null,2))}</textarea></label>
  <button id="apply" class="primary">${t('validate')}</button><p class="error" role="status" id="msg"></p>
  <small>${t('testData')}</small></section>`;
}

function bind(users){
  if(tab===1){
    $('user').onchange=()=>{selected=$('user').value;message='';render()};
    $('action').onchange=()=>{
      const a=$('action').value;
      $('newid').hidden=a!=='join';$('dept').hidden=a==='leave';
      for(const o of $('dest').options)o.disabled=a==='move'&&o.value===users.find(u=>u.id===selected).department;
      $('dest').value=[...$('dest').options].find(o=>!o.disabled).value;
    };$('action').onchange();
    $('event').onsubmit=e=>{
      e.preventDefault();
      const action=$('action').value, id=action==='join'?$('joinId').value.trim():selected;
      const change={action,id};if(action!=='leave')change.department=$('dest').value;
      try{
        const next={...c,changes:[...c.changes,change]};commit(next);
        selected=id;message=t('updated')+' · '+id;render();
      }catch(err){$('msg').textContent=err.message}
    };
    if($('undo'))$('undo').onclick=()=>{try{commit({...c,changes:c.changes.slice(0,-1)});message='';render()}catch(error){$('msg').textContent=error.message}};
  }
  if(tab===2)$('filter').oninput=()=>document.querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.dataset.search.includes($('filter').value.trim().toLowerCase()));
  if(tab===2)$('expectedCsv').onclick=()=>exportExpected(users);
  if(tab===4)bindReview(users);
  if(tab===3){
    bindRoster();
    $('quick').onclick=()=>{
      const next=structuredClone(c);
      for(const field of document.querySelectorAll('[data-key]')){
        const path=field.dataset.key.split('.'),key=path.pop();
        const obj=path.reduce((v,k)=>v[k],next);
        obj[key]=field.type==='number'?Number(field.value):field.value.trim();
      }
      try{commit(next,true);selected='';tab=0;render();window.scrollTo(0,0)}catch(e){$('quickmsg').textContent=errorText(e)}
    };
    $('file').onchange=async()=>{const f=$('file').files[0];if(f){try{$('json').value=JSON.stringify(clean(JSON.parse(await f.text())),null,2);$('msg').textContent=''}catch(e){$('msg').textContent=errorText(e)}}};
    $('apply').onclick=()=>{try{const next=JSON.parse($('json').value);commit(next,true);selected='';tab=0;render()}catch(e){$('msg').textContent=errorText(e)}};
    $('reset').onclick=()=>{$('json').value=JSON.stringify(initial,null,2)};
  }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){if(b.dataset.id)selected=b.dataset.id;tab=Number(b.dataset.tab);message='';render();window.scrollTo(0,0)}});
$('lang').onchange=()=>{
  language=$('lang').value;
  try {localStorage.setItem('access-desk-language',language)} catch {}
  message='';
  render();
};

function errorText(error){
  if(error instanceof SyntaxError)return t('format');
  if(error instanceof TypeError)return t('invalidPlan');
  return error.message;
}
function clean(plan){
  if(!plan || typeof plan!=='object')throw Error(t('invalidPlan'));
  delete plan.profile;
  roster(plan);
  return plan;
}

// Keep drafts separate when the launcher rebuilds the page from a different plan.
const key='access-desk:'+location.pathname;
let saved=false, observations=[], fileName='', onlyIssues=true;
try{
  const draft=JSON.parse(localStorage.getItem(key));
  if(draft?.source===JSON.stringify(initial)){c=clean(draft.plan);saved=true}
}catch{/* Storage may be disabled for local files. JSON export still works. */}
function commit(plan,replace=false){
  c=clean(plan);
  const users=new Set(roster(c).map(user=>user.id));
  if(replace || observations.some(row=>!users.has(row.id))){observations=[];fileName=''}
  try{
    localStorage.setItem(key,JSON.stringify({source:JSON.stringify(initial),plan:c}));
    saved=true;
  }catch{saved=false}
}
function download(name,contents,type='text/csv'){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([contents],{type}));
  link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
$('save').onclick=()=>download('lab.local.json',JSON.stringify(c,null,2),'application/json');
const tag=(s,css='')=>`<span class="tag ${css}">${esc(s)}</span>`;
const title=(name,desc)=>`<h1>${esc(name)}</h1><p>${esc(desc)}</p>`;
const svg=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const codes=()=>[...c.departments.map(d=>d.code),'Public'];
const expected=(user,code)=>!user.active?'None':code==='Public'?'Read':user.department===code?'Modify':'None';
function rightBadge(right){
  return right==='Modify'?tag(t('modify'),'green'):right==='Read'?tag(t('read')):tag('—','gray');
}
function exportExpected(users){
  const rows=users.flatMap(u=>codes().map(d=>[u.id,c.prefix+'-'+d,expected(u,d)]));
  download('expected-access.csv',['Id,Share,Expected',...rows].join('\r\n')+'\r\n');
}
function summary(items){
  return `<div class="stats">${items.map(([v,k,i])=>`<div class="stat"><small>${k}</small><b>${v}</b>${svg(icons[i])}</div>`).join('')}</div>`;
}
function overview(users){
  const current=users.filter(u=>u.active), n=c.network;
  const counts=c.departments.map(d=>current.filter(u=>u.department===d.code).length);
  const items=[[current.length,t('assigned'),1],[counts.length,t('departments'),0],[counts.length+1,t('shares'),2],[c.changes.length,t('changes'),4]];
  const nodes=[[c.server,'AD DS, DNS, DHCP & SMB',n.serverHost],[c.client,'Windows 11 Pro','DHCP'],[c.linux,'Ubuntu',n.linuxHost]];
  return `<div class="split"><div><h1 dir="auto">${esc(cityName())}</h1><div class="row"><span class="mono" dir="ltr">${c.domain}</span>${c.city==='Oujda'?tag(t('proofOfConcept')):''}</div></div>
    <button class="primary" data-tab="1">${t('transfer')} ${language==='ar'?'←':'→'}</button></div>
    ${summary(items)}
    <div class="grid"><section class="card"><div class="split"><h2>${t('byDepartment')}</h2><button class="link" data-tab="3">${t('edit')}</button></div>
    ${c.departments.map((d,i)=>`<div class="bar"><span>${esc(departmentName(d))}</span><i><em style="width:${100*counts[i]/Math.max(1,...counts)}%"></em></i><b>${counts[i]}</b></div>`).join('')}
    <button data-tab="2" class="link">${t('viewMatrix')} ${language==='ar'?'←':'→'}</button></section>
    <section class="card"><h2>${t('network')}</h2>${tag(n.subnet+'.0/24','gray')}
    ${nodes.map(([name,desc,ip])=>`<div class="node split"><div><b>${name}</b><small>${desc}</small></div><code>${ip==='DHCP'?ip:n.subnet+'.'+ip}</code></div>`).join('')}
    <small dir="ltr">DHCP · ${n.subnet}.${n.dhcpFirst} – .${n.dhcpLast} · ${n.leaseHours}h</small></section></div>
    <section class="card prompt split"><div><h2>${t('review')}</h2><p>${t('reviewHint')}</p></div><button data-tab="4">${t('check')} ${language==='ar'?'←':'→'}</button></section>`;
}

// The client probe emits three simple fields. Accept plain or PowerShell-quoted values.
function cells(line){
  return line.split(/[,;]/).map(v=>v.trim().replace(/^"([^"]*)"$/,'$1').trim().toLowerCase());
}
function bindRoster(){
  const fileInput=$('rosterFile'), apply=$('replaceRoster'), status=$('rosterStatus');
  let pending;
  $('sampleRoster').onclick=()=>download('roster.csv',['Id,Department',...roster(c).filter(u=>u.active).map(u=>[u.id,u.department])].join('\r\n')+'\r\n');
  fileInput.onchange=async()=>{
    apply.disabled=true;
    const file=fileInput.files[0];if(!file)return;
    try{
      const lines=(await file.text()).trim().split(/\r?\n/);
      if(file!==fileInput.files[0])return;
      if(cells(lines.shift()).join(',')!=='id,department'||!lines.length)throw Error(t('rosterHeader'));
      const changes=lines.map((line,i)=>{
        const fields=cells(line);
        if(fields.length!==2)throw Error(t('invalidRow')+(i+2));
        return {action:'join',id:fields[0],department:fields[1].toUpperCase()};
      });
      pending={...c,departments:c.departments.map(d=>({...d,count:0})),changes};
      roster(pending);
      status.textContent=changes.length+' '+t('rosterReady');
      apply.disabled=false;
    }catch(error){status.textContent=error.message}
  };
  apply.onclick=()=>{
    commit(pending,true);selected='';tab=2;render();window.scrollTo(0,0);
  };
}
function parseReport(text,users){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(cells(lines.shift()).join(',')!=='id,share,observed'||!lines.length)throw Error(t('reportHeader'));
  const ids=new Set(users.map(u=>u.id)), seen=new Set();
  const shares=new Map(codes().map(d=>[(c.prefix+'-'+d).toLowerCase(),d]));
  const rights=new Map([['none','None'],['read','Read'],['modify','Modify']]);
  return lines.map((line,i)=>{
    const fields=cells(line),[id,share,value]=fields, pair=id+':'+share;
    const prefix=t('row')+(i+2)+' · ';
    if(fields.length!==3||!ids.has(id)||!shares.has(share)||!rights.has(value))throw Error(prefix+t('checkRow'));
    if(seen.has(pair))throw Error(prefix+t('duplicate'));
    seen.add(pair);
    return {id,code:shares.get(share),observed:rights.get(value)};
  });
}
function compare(users){
  const byId=new Map(users.map(u=>[u.id,u])), levels=['None','Read','Modify'];
  return observations.map(row=>{
    const goal=expected(byId.get(row.id),row.code);
    const diff=levels.indexOf(row.observed)-levels.indexOf(goal);
    return {...row,goal,diff};
  }).sort((a,b)=>Math.sign(b.diff)-Math.sign(a.diff));
}
function review(users){
  const rows=compare(users),issues=rows.filter(r=>r.diff), shown=onlyIssues?issues:rows;
  const prefix=title(t('review'),t('reviewIntro'));
  const form=`<section class="card"><h2>${t('observedRights')}</h2>
  <p>${t('reportHint')}</p>
  <div class="row"><input type="file" id="report" aria-label="${t('reportCsv')}" accept=".csv"><button id="template">${t('download')}</button></div>
  <p class="error" role="alert" id="reviewError"></p></section>`;
  if(!rows.length)return prefix+form;
  const totals=summary([[rows.length,t('checked'),4],[rows.length-issues.length,t('matched'),2],[issues.length,t('differences'),3],[users.length*codes().length-rows.length,t('unchecked'),0]]);
  return prefix+totals+`<section class="card">
  <div class="split toolbar"><b>${esc(fileName)}</b><button id="clear">${t('clear')}</button></div>
  <div class="split toolbar"><label><input id="only" type="checkbox" ${onlyIssues?'checked':''}> ${t('issuesOnly')}</label>
  <button id="exceptions" class="primary" ${issues.length?'':'disabled'}>${t('exportIssues')} · CSV</button></div>
  <div class="scroll"><table><thead><tr>${['ID',t('share'),t('expected'),t('observed'),t('result')].map(h=>`<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${shown.map(r=>`<tr><td><button class="link mono" data-tab="1" data-id="${r.id}">${r.id}</button></td><td>${c.prefix}-${r.code}</td><td>${rightBadge(r.goal)}</td><td>${rightBadge(r.observed)}</td><td>${r.diff>0?tag(t('excess'),'red'):r.diff<0?tag(t('missing'),'amber'):tag(t('match'),'green')}</td></tr>`).join('')}</tbody></table></div>
  ${shown.length?'':`<p>${t('allMatch')}</p>`}
  </section>`+form;
}
function bindReview(users){
  $('template').onclick=()=>download('observed-template.csv',['Id,Share,Observed',...users.flatMap(u=>codes().map(code=>[u.id,c.prefix+'-'+code,'']))].join('\r\n')+'\r\n');
  $('report').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const data=await file.text();
      if(!$('page').contains(e.target))return;
      observations=parseReport(data,users);fileName=file.name;onlyIssues=true;render();
    }catch(error){$('reviewError').textContent=error.message;e.target.value=''}
  };
  if(!observations.length)return;
  $('clear').onclick=()=>{observations=[];fileName='';render()};
  $('only').onchange=e=>{onlyIssues=e.target.checked;render()};
  $('exceptions').onclick=()=>{
    const rows=compare(users).filter(r=>r.diff).map(r=>[r.id,c.prefix+'-'+r.code,r.goal,r.observed,r.diff>0?'Excess':'Missing']);
    download('access-differences.csv',['Id,Share,Expected,Observed,Result',...rows].join('\r\n')+'\r\n');
  };
}
function render(){
  const users=roster(c);
  const names=['overview','employees','matrix','customize','review'].map(t);
  document.documentElement.lang=language;
  document.documentElement.dir=language==='ar'?'rtl':'ltr';
  $('nav').setAttribute('aria-label',t('menu'));
  document.title=cityName()+' · Access Desk';
  $('nav').innerHTML=names.map((label,i)=>`<button data-tab="${i}" class="${i===tab?'active':''}" ${i===tab?'aria-current="page"':''}>${svg(icons[i])}${label}</button>`).join('');
  $('mode').textContent=t('offline');
  $('guard').textContent=t('guard');
  $('crumb').textContent=names[tab];
  $('lang').value=language;
  $('lang').setAttribute('aria-label',t('language'));
  $('save').textContent=t('export');
  $('foot').textContent=saved?t('saved'):JSON.stringify(c)===JSON.stringify(initial)?t('local'):t('unsaved');
  $('page').innerHTML=[overview,directory,matrix,edit,review][tab](users);
  bind(users);
}
render();
