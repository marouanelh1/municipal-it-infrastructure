'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const initial=clean(JSON.parse($('seed').textContent));
let c=structuredClone(initial), de=false, tab=0, selected='', message='';
const t=(en,ger)=>de?ger:en;
const icons=[
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2 M12.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4q6 3 0 6 M18 14q4 1 3 6',
'M4 4h16v16H4z M4 10h16 M4 15h16 M10 4v16',
'M3 6h12m4 0h2M3 12h3m4 0h11M3 18h10m4 0h4 M15 4h4v4h-4z M6 10h4v4H6z M13 16h4v4h-4z',
'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3'
];
function roster(config) {
  const people=new Map(), codes=new Set(), pre=config.prefix.toLowerCase();
  const fail=reason=>{throw new Error(reason)};
  if(typeof config.prefix!=='string'||typeof config.domain!=='string'||!/^[A-Z][A-Z0-9]{1,3}$/.test(config.prefix)||!/^[a-z][a-z0-9-]{0,12}[a-z0-9]\.test$/.test(config.domain))fail('Prefix / .test domain');
  const hosts=[config.server,config.client,config.linux];
  if(new Set(hosts).size!==3||!hosts.every(h=>typeof h==='string'&&/^[A-Z][A-Z0-9-]{0,12}[A-Z0-9]$/.test(h)))fail('Host names');
  const n=config.network, num=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(typeof n.subnet!=='string'||!/^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}$/.test(n.subnet)||!n.subnet.split('.').every(x=>Number(x)<=255&&String(Number(x))===x))fail('Private /24 subnet');
  if(!num(n.leaseHours,1,168)||!num(config.lockSeconds,60,3600)||![n.serverHost,n.linuxHost,n.dhcpFirst,n.dhcpLast].every(x=>num(x,1,254))||n.dhcpFirst>=n.dhcpLast||n.serverHost===n.linuxHost||[n.serverHost,n.linuxHost].some(x=>x>=n.dhcpFirst&&x<=n.dhcpLast))fail('Network / lock interval');
  const valid=v=>typeof v==='string' && v.trim();
  if(!valid(config.city))fail('Organization');
  if(!Array.isArray(config.departments)||!num(config.departments.length,2,20)||!Array.isArray(config.changes))fail('Departments / changes');
  for(const d of config.departments) {
    if(typeof d.code!=='string'||!/^[A-Z][A-Z0-9]{1,5}$/.test(d.code)||/^(ALL|PUBLIC|AUX|NUL|PRN|CON|COM\d|LPT\d)$/.test(d.code)||!valid(d.name)||codes.has(d.code)||!num(d.count,0,99))fail('Department '+d.code);
    codes.add(d.code);
    for(let i=1;i<=d.count;i++){
      const id=pre+'-'+d.code.toLowerCase()+String(i).padStart(3,'0');
      people.set(id,{id,department:d.code,active:true});
    }
  }
  for(const e of config.changes) {
    const person=people.get(e.id);
    if(typeof e.id!=='string'||!new RegExp('^'+pre+'-[a-z][a-z0-9]{1,13}$').test(e.id))fail('ID '+e.id);
    if(e.action!=='leave'&&!codes.has(e.department))fail('Department '+e.department);
    if(e.action==='join'&&!person)people.set(e.id,{id:e.id,department:e.department,active:true});
    else if(e.action==='move'&&person?.active)person.department=e.department;
    else if(e.action==='leave'&&person?.active)person.active=false;
    else fail('Invalid change for '+e.id);
  }
  if(!people.size)fail('At least one account is required');
  return [...people.values()];
}

function rights(u,d){
  return rightBadge(expected(u,d));
}
function directory(users){
  const u=users.find(p=>p.id===selected)||users[0];selected=u.id;
  return title(t('Employees','Personalwechsel'),t('Plan transfers, new accounts and departures. Live accounts stay unchanged.','Versetzungen, Eintritte und Austritte planen. Die echten Konten bleiben unverändert.'))+
  `<div class="grid"><section class="card"><h2>${t('Change assignment','Zuordnung ändern')}</h2><form id="event">
  <label>${t('Employee','Person')}<select id="user">${users.map(p=>`<option ${p.id===u.id?'selected':''}>${p.id}</option>`).join('')}</select></label>
  <div class="row">${tag(u.active?u.department:t('Departed','Ausgeschieden'),u.active?'green':'gray')}${u.active?tag(c.prefix+'-G-'+u.department):''}</div>
  <label>${t('Action','Aktion')}<select id="action">${u.active?`<option value="move">${t('Transfer','Versetzen')}</option><option value="leave">${t('Offboard','Austritt')}</option>`:''}<option value="join">${t('Onboard','Eintritt')}</option></select></label>
  <label id="newid">ID<input id="joinId" maxlength="19" placeholder="${c.prefix.toLowerCase()}-demo01"></label>
  <label id="dept">${t('Destination','Zielamt')}<select id="dest">${c.departments.map(d=>`<option value="${d.code}">${esc(d.name)}</option>`).join('')}</select></label>
  <button class="primary">${t('Apply change','Änderung übernehmen')}</button></form>
  <p role="status" id="msg">${esc(message)}</p></section>
  <section class="card"><h2>${t('Expected access','Erwartete Rechte')} · ${u.id}</h2>
  ${[...c.departments.map(d=>d.code),'Public'].map(code=>`<div class="node split"><code>${c.prefix}-${code}</code>${rights(u,code)}</div>`).join('')}</section></div>
  <section class="card"><div class="split"><h2>${t('Change log','Änderungen')} (${c.changes.length})</h2>${c.changes.length?`<button id="undo">${t('Undo last','Letzte zurücknehmen')}</button>`:''}</div>
  ${c.changes.slice(-10).reverse().map(e=>`<div class="node mono">${esc(e.action)} · ${esc(e.id)} ${e.department?'→ '+esc(e.department):''}</div>`).join('')||'—'}</section>`;
}
function matrix(users){
  return title(t('Access matrix','Zugriffsmatrix'),t('Expected rights after activation and a fresh login. A dash means no access.','Sollrechte nach Aktivierung und erneuter Anmeldung. Strich bedeutet kein Zugriff.'))+
  `<section class="card"><div class="split toolbar"><input id="filter" type="search" aria-label="Filter" placeholder="${t('Search ID or team','ID oder Amt suchen')}"><button id="expectedCsv">${t("Export CSV","CSV exportieren")}</button></div><div class="scroll"><table><thead><tr><th>ID</th><th>${t('Team','Amt')}</th>${c.departments.map(d=>`<th>${d.code}</th>`).join('')}<th>Public</th></tr></thead><tbody>
  ${users.map(u=>`<tr data-search="${esc([u.id,u.department,c.departments.find(d=>d.code===u.department).name].join(" ").toLowerCase())}"><td><button class="link mono" data-tab="1" data-id="${u.id}">${u.id}</button></td><td>${u.active?u.department:'—'}</td>${c.departments.map(d=>`<td>${rights(u,d.code)}</td>`).join('')}<td>${rights(u,'Public')}</td></tr>`).join('')}</tbody></table></div></section>`
}
function edit(){
  const field=(key,label,value,type='text')=>`<label>${label}<input type="${type}" data-key="${key}" value="${esc(value)}"></label>`;
  const fields=[
    field('city',t('Organization','Organisation'),c.city),field('prefix',t('Account prefix','Kontopräfix'),c.prefix),
    field('domain',t('Domain','Domäne'),c.domain),field('network.subnet',t('Subnet · first 3 octets','Netz · erste 3 Oktette'),c.network.subnet),
    ...c.departments.flatMap((d,i)=>[field('departments.'+i+'.name',d.code+' · '+t('Department','Amt'),d.name),field('departments.'+i+'.count',d.code+' · '+t('Base headcount','Grundbestand'),d.count,'number')])
  ].join('');
  return title(t('Customize','Anpassen'),t('Edit the base plan or import a saved JSON file. Export a copy before replacing your plan.','Plan bearbeiten oder JSON laden. Vor dem Ersetzen eine Kopie exportieren.'))+
  `<section class="card"><h2>${t('Organization & staffing','Organisation und Personalbestand')}</h2>
  <div class="formgrid">${fields}</div><button id="quick" class="primary">${t('Update plan','Plan aktualisieren')}</button><p class="error" role="status" id="quickmsg"></p></section>
  <section class="card"><h2>${t('Import roster','Personal importieren')}</h2>
  <p>${t('Replace all accounts and change history with a CSV roster. Use IDs beginning with','Alle Konten und bisherigen Änderungen durch eine CSV-Datei ersetzen. Kennungen beginnen mit')} <code>${c.prefix.toLowerCase()}-</code>. ${t('Export a backup first.','Vorher eine Sicherung exportieren.')}</p>
  <div class="row"><input type="file" id="rosterFile" aria-label="Roster CSV" accept=".csv"><button id="sampleRoster">${t('Roster template','Personalvorlage')}</button></div>
  <p id="rosterStatus" role="status"></p><button class="primary" id="replaceRoster" disabled>${t('Replace roster','Personalbestand ersetzen')}</button></section>
  <section class="card"><h2>${t('Advanced · edit or import JSON','Erweitert · JSON bearbeiten oder laden')}</h2><p>${t('Use this separate editor to replace the entire plan, including departments, hosts and change history.','Mit diesem separaten Editor den gesamten Plan samt Ämtern, Rechnern und Verlauf ersetzen.')}</p><div class="row"><input type="file" id="file" aria-label="JSON" accept=".json"><button id="reset">${t('Restore original','Original laden')}</button></div><label>JSON<textarea spellcheck="false" id="json">${esc(JSON.stringify(c,null,2))}</textarea></label>
  <button id="apply" class="primary">${t('Validate & update','Prüfen und übernehmen')}</button><p class="error" role="status" id="msg"></p>
  <small>${t('Use synthetic data only. Keep the .test domain and private /24 network. No passwords.','Nur Testdaten verwenden. .test-Domäne und privates /24-Netz beibehalten. Keine Kennwörter.')}</small></section>`;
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
        selected=id;message=t('Plan updated','Plan aktualisiert')+' · '+id;render();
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
      try{commit(next,true);selected='';tab=0;render();window.scrollTo(0,0)}catch(e){$('quickmsg').textContent=e.message}
    };
    $('file').onchange=async()=>{const f=$('file').files[0];if(f){try{$('json').value=JSON.stringify(clean(JSON.parse(await f.text())),null,2);$('msg').textContent=''}catch(e){$('msg').textContent=e.message}}};
    $('apply').onclick=()=>{try{const next=JSON.parse($('json').value);commit(next,true);selected='';tab=0;render()}catch(e){$('msg').textContent=e.message}};
    $('reset').onclick=()=>{$('json').value=JSON.stringify(initial,null,2)};
  }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){if(b.dataset.id)selected=b.dataset.id;tab=Number(b.dataset.tab);message='';render();window.scrollTo(0,0)}});
$('lang').onclick=()=>{de=!de;render()};

function clean(plan){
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
  return right==='Modify'?tag(t('Modify','Ändern'),'green'):right==='Read'?tag(t('Read','Lesen')):tag('—','gray');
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
  const items=[[current.length,t('Assigned users','Zugeordnet'),1],[counts.length,t('Departments','Ämter'),0],[counts.length+1,t('File shares','Freigaben'),2],[c.changes.length,t('Plan changes','Änderungen'),4]];
  const nodes=[[c.server,'AD DS, DNS, DHCP & SMB',n.serverHost],[c.client,'Windows 11 Pro','DHCP'],[c.linux,'Ubuntu',n.linuxHost]];
  return `<div class="split"><div><h1>${esc(c.city)}</h1><span class="mono">${c.domain}</span></div>
    <button class="primary" data-tab="1">${t('Plan a transfer','Versetzung planen')} →</button></div>
    ${summary(items)}
    <div class="grid"><section class="card"><div class="split"><h2>${t('Department staffing','Personal je Amt')}</h2><button class="link" data-tab="3">${t('Edit','Bearbeiten')}</button></div>
    ${c.departments.map((d,i)=>`<div class="bar"><span>${esc(d.name)}</span><i><em style="width:${100*counts[i]/Math.max(1,...counts)}%"></em></i><b>${counts[i]}</b></div>`).join('')}
    <button data-tab="2" class="link">${t('View access matrix','Zur Zugriffsmatrix')} →</button></section>
    <section class="card"><h2>${t('Network plan','Netzplan')}</h2>${tag(n.subnet+'.0/24','gray')}
    ${nodes.map(([name,desc,ip])=>`<div class="node split"><div><b>${name}</b><small>${desc}</small></div><code>${ip==='DHCP'?ip:n.subnet+'.'+ip}</code></div>`).join('')}
    <small>DHCP · ${n.subnet}.${n.dhcpFirst} – .${n.dhcpLast} · ${n.leaseHours}h</small></section></div>
    <section class="card prompt split"><div><h2>${t('Access review','Zugriffsprüfung')}</h2><p>${t('Check observed permissions against the plan and export discrepancies.','Geprüfte Rechte mit dem Plan vergleichen und Abweichungen exportieren.')}</p></div><button data-tab="4">${t('Review access','Rechte prüfen')} →</button></section>`;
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
      if(cells(lines.shift()).join(',')!=='id,department'||!lines.length)throw Error(t('Expected Id,Department and at least one account.','Id,Department und mindestens ein Konto erforderlich.'));
      const changes=lines.map((line,i)=>{
        const fields=cells(line);
        if(fields.length!==2)throw Error(t('Invalid row ','Ungültige Zeile ')+(i+2));
        return {action:'join',id:fields[0],department:fields[1].toUpperCase()};
      });
      pending={...c,departments:c.departments.map(d=>({...d,count:0})),changes};
      roster(pending);
      status.textContent=changes.length+' '+t('accounts ready. Confirm to replace the current roster.','Konten bereit. Ersetzen des Personalbestands bestätigen.');
      apply.disabled=false;
    }catch(error){status.textContent=error.message}
  };
  apply.onclick=()=>{
    commit(pending,true);selected='';tab=2;render();window.scrollTo(0,0);
  };
}
function parseReport(text,users){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(cells(lines.shift()).join(',')!=='id,share,observed'||!lines.length)throw Error(t('Expected Id,Share,Observed and at least one result.','Id,Share,Observed und mindestens ein Ergebnis erforderlich.'));
  const ids=new Set(users.map(u=>u.id)), seen=new Set();
  const shares=new Map(codes().map(d=>[(c.prefix+'-'+d).toLowerCase(),d]));
  const rights=new Map([['none','None'],['read','Read'],['modify','Modify']]);
  return lines.map((line,i)=>{
    const fields=cells(line),[id,share,value]=fields, pair=id+':'+share;
    const prefix=t('Row ','Zeile ')+(i+2)+' · ';
    if(fields.length!==3||!ids.has(id)||!shares.has(share)||!rights.has(value))throw Error(prefix+t('Check the ID, share and right (None, Read, Modify).','Kennung, Freigabe und Recht prüfen (None, Read, Modify).'));
    if(seen.has(pair))throw Error(prefix+t('Duplicate ID and share','Doppelte Kennung und Freigabe'));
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
  const prefix=title(t('Access review','Zugriffsprüfung'),t('Import checks from a workstation. Each row represents one account and one share. Reports stay in this tab.','Prüfungen vom Arbeitsplatz importieren. Jede Zeile erfasst ein Konto und eine Freigabe. Berichte bleiben in diesem Tab.'));
  const form=`<section class="card"><h2>${t('Observed permissions','Beobachtete Rechte')}</h2>
  <p>${t('Use the client report or fill in the CSV template. Enter None, Read or Modify. Remove rows you have not checked.','Clientbericht oder CSV-Vorlage verwenden. None, Read oder Modify eintragen. Ungeprüfte Zeilen entfernen.')}</p>
  <div class="row"><input type="file" id="report" aria-label="CSV" accept=".csv"><button id="template">${t('Download template','Vorlage laden')}</button></div>
  <p class="error" role="alert" id="reviewError"></p></section>`;
  if(!rows.length)return prefix+form;
  const totals=summary([[rows.length,t('Checked','Geprüft'),4],[rows.length-issues.length,t('Matched','Korrekt'),2],[issues.length,t('Differences','Abweichungen'),3],[users.length*codes().length-rows.length,t('Unchecked','Ungeprüft'),0]]);
  return prefix+totals+`<section class="card">
  <div class="split toolbar"><b>${esc(fileName)}</b><button id="clear">${t('Clear report','Bericht entfernen')}</button></div>
  <div class="split toolbar"><label><input id="only" type="checkbox" ${onlyIssues?'checked':''}> ${t('Differences only','Nur Abweichungen')}</label>
  <button id="exceptions" class="primary" ${issues.length?'':'disabled'}>${t('Export differences','Abweichungen exportieren')} · CSV</button></div>
  <div class="scroll"><table><thead><tr>${['ID',t('Share','Freigabe'),t('Expected','Soll'),t('Observed','Ist'),t('Result','Ergebnis')].map(h=>`<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${shown.map(r=>`<tr><td><button class="link mono" data-tab="1" data-id="${r.id}">${r.id}</button></td><td>${c.prefix}-${r.code}</td><td>${rightBadge(r.goal)}</td><td>${rightBadge(r.observed)}</td><td>${r.diff>0?tag(t('Excess access','Zu viele Rechte'),'red'):r.diff<0?tag(t('Missing access','Fehlende Rechte'),'amber'):tag(t('Match','Korrekt'),'green')}</td></tr>`).join('')}</tbody></table></div>
  ${shown.length?'':`<p>${t('All imported checks match the plan.','Alle importierten Prüfungen stimmen mit dem Plan überein.')}</p>`}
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
  const names=de?['Übersicht','Personal','Zugriffsrechte','Anpassen','Zugriffsprüfung']:['Overview','Employees','Access matrix','Customize','Access review'];
  document.documentElement.lang=de?'de':'en';
  document.title=c.city+' · Access Desk';
  $('nav').innerHTML=names.map((label,i)=>`<button data-tab="${i}" class="${i===tab?'active':''}" ${i===tab?'aria-current="page"':''}>${svg(icons[i])}${label}</button>`).join('');
  $('mode').textContent=t('Offline workspace','Lokaler Arbeitsbereich');
  $('guard').textContent=t('No live connections','Keine Live-Verbindungen');
  $('crumb').textContent=names[tab];
  $('lang').textContent=de?'EN':'DE';$('save').textContent=t('Export JSON','JSON exportieren');
  $('foot').textContent=saved?t('Plan saved in this browser. Export JSON for a portable copy.','Plan im Browser gespeichert. Für eine Kopie JSON exportieren.'):JSON.stringify(c)===JSON.stringify(initial)?t('Local plan · No changes to live accounts','Lokaler Plan · Keine Änderungen an echten Konten'):t('Browser storage unavailable. Export JSON before closing.','Speichern nicht möglich. Vor dem Schließen JSON exportieren.');
  $('page').innerHTML=[overview,directory,matrix,edit,review][tab](users);
  bind(users);
}
render();
