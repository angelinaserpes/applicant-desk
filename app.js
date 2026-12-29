{
const $=i=>document.getElementById(i), root=document.documentElement;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const keep={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const ACT=[['shortlist','Shortlist','Shortlisted'],['hold','Hold','On hold'],['schedule','Schedule','Scheduled'],['reject','Reject','Rejected']];
const DONE=Object.fromEntries(ACT.map(a=>[a[0],a[2]])),STG=[['review','To review'],...ACT.map(a=>[a[0],a[2]])],LAB=Object.fromEntries(STG);
const COLS=[['name','Name'],['status','Status'],['exp','Exp'],['company','Current company'],['title','Current designation'],['city','Current location'],['ctc','CTC'],['tenure','Tenure'],['why','Reason for change']];
const NUM=['exp','ctc','tenure'];
let A=new Map(),db=null,ready=false,sort='',dir=1,limit=200,pid=null,sid=null,tt;
let view=keep.get('desk-view')==='board'?'board':'list',stage='all',cur=null,at=0,adv=false,sel=new Set();

/* formats */
const isNum=v=>typeof v==='number'&&isFinite(v);
const span=m=>!isNum(m)?'–':[Math.floor(m/12)?Math.floor(m/12)+' yr':'',m%12?m%12+' mo':''].filter(Boolean).join(' ')||'0 mo';
const money=l=>!isNum(l)?'–':l>=100?'₹'+ +(l/100).toFixed(2)+' Cr':'₹'+ +l.toFixed(2)+' L';
const day=s=>{const[y,m,d]=String(s).split('-').map(Number);return y&&m&&d?new Date(y,m-1,d):null};
const when=x=>{const d=day(x?.date);if(!d)return'';const[h,m]=String(x.time||'').split(':').map(Number);if(isNum(h)&&isNum(m))d.setHours(h,m);return d.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})+(x.time?', '+d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}):'')};
const localDay=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const st=a=>DONE[a.status]?a.status:'review';

/* rows on show */
const hit=a=>{
  const q=$('q').value.trim().toLowerCase(),[lo,hi]=$('fexp').value.split('-').map(Number),c=$('fcity').value;
  return(!q||[a.name,a.company,a.title,a.city,a.why].join(' ').toLowerCase().includes(q))&&(!$('fexp').value||isNum(a.exp)&&a.exp>=lo&&a.exp<hi)&&(!c||a.city===c)};
const newest=(a,b)=>(b.added||0)-(a.added||0)||String(a.name).localeCompare(String(b.name));
const key=a=>(a.slot?.date||'9')+(a.slot?.time||'');
const inStage=f=>[...A.values()].filter(a=>st(a)===f&&hit(a)).sort((a,b)=>f==='schedule'?key(a).localeCompare(key(b))||newest(a,b):newest(a,b));
function rows(){
  if(view==='board')return STG.flatMap(s=>inStage(s[0]));
  const blank=v=>v==null||v==='',r=stage==='all'?[...A.values()].filter(hit).sort(newest):inStage(stage);
  if(!sort)return r;
  return r.sort((a,b)=>{
    if(sort==='status'){const o=x=>STG.findIndex(f=>f[0]===st(x));return(o(a)-o(b))*dir||newest(a,b)}
    const x=a[sort],y=b[sort];if(blank(x)||blank(y))return blank(x)-blank(y);
    return(NUM.includes(sort)?x-y:String(x).localeCompare(String(y)))*dir||newest(a,b)});
}
const role=a=>[a.title,a.company].filter(Boolean).join(', ');
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');

/* details panel */
function compare(a){
  const all=[...A.values()];let h='';
  if(isNum(a.exp)&&a.exp>0){
    const top=Math.max(...all.map(x=>isNum(x.exp)?x.exp:0)),n=isNum(a.tenure)?Math.min(a.tenure,a.exp):0;
    h+=`<div class="cmp"><h3>Experience</h3><p>${span(a.exp)} in total${n?`, the last ${span(n)} in the current job`:''}</p><div class="track" aria-hidden="true"><i style="left:0;width:${(a.exp-n)/top*100}%"></i><i style="left:${(a.exp-n)/top*100}%;width:${n/top*100}%"></i></div><div class="ends"><span>0</span><span>${span(top)}</span></div></div>`}
  const v=all.map(x=>x.ctc).filter(n=>isNum(n)&&n>0),lo=Math.min(...v),hi=Math.max(...v);
  if(isNum(a.ctc)&&a.ctc>0&&hi>lo){
    const x=n=>1+98*Math.log(n/lo)/Math.log(hi/lo),r=v.filter(n=>n>a.ctc).length+1;
    h+=`<div class="cmp"><h3>CTC against other applicants</h3><p>${money(a.ctc)}, ${r===1?'the highest':nth(r)+' highest'} of ${v.length}</p><div class="dots" aria-hidden="true">${v.map(n=>`<i style="left:${x(n)}%"></i>`).join('')}<i class="me" style="left:${x(a.ctc)}%"></i></div><div class="ends"><span>${money(lo)}</span><span>${money(hi)}</span></div></div>`}
  return h;
}
function drawPanel(r){
  let i=r.findIndex(a=>a.id===cur);
  if(cur&&i<0){if(adv&&r.length){i=Math.min(at,r.length-1);cur=r[i].id}else cur=null}
  adv=false;const a=A.get(cur),P=$('panel'),was=P.dataset.id;P.hidden=!a;$('body').classList.toggle('split',!!a);P.dataset.id=cur||'';if(!a){P.innerHTML='';return}
  at=i;const s=st(a),y=was===cur?P.scrollTop:0,f=(l,v)=>`<dt>${l}</dt><dd>${esc(v||'–')}</dd>`;
  P.innerHTML=`<div class="ph"><span>${i+1} of ${r.length}</span><button type="button" id="prev" ${i?'':'disabled'}>Previous</button><button type="button" id="next" ${i<r.length-1?'':'disabled'}>Next</button><button type="button" id="edit">Edit</button><button type="button" id="shut">Close</button></div>
  <h2>${esc(a.name)}</h2><p>${esc(role(a))}</p>
  <div class="dec" role="group" aria-label="Decision">${ACT.map((x,j)=>`<button type="button" id="d-${x[0]}" class="${x[0]}" data-do="${x[0]}" aria-pressed="${s===x[0]}" title="Shortcut: ${j+1}">${s===x[0]?x[2]:x[1]}</button>`).join('')}</div>
  ${s==='schedule'&&a.slot?`<div class="slot"><div><b>${esc(when(a.slot))}</b><small>${esc([a.slot.how,a.slot.with].filter(Boolean).join(', '))}</small></div><button class="link" type="button" id="resched">Reschedule</button></div>`:''}
  <dl class="facts">${f('Exp',span(a.exp))}${f('Tenure',span(a.tenure))}${f('CTC',money(a.ctc)+(isNum(a.ctc)?' per year':''))}${f('Current location',a.city)}${f('Reason for change',a.why)}${a.email?f('Email',a.email):''}${a.phone?f('Phone',a.phone):''}</dl>
  ${compare(a)}<div class="notes"><h3>Notes <button class="link" type="button" id="note">${a.notes?'Edit':'Add'}</button></h3><p>${esc(a.notes||'No notes yet.')}</p></div>`;P.scrollTop=y;
}

/* table and board */
const chip=a=>`<button type="button" class="stat ${st(a)}" id="s-${esc(a.id)}" data-menu aria-haspopup="menu" aria-expanded="false" aria-label="${esc(a.name)}: ${LAB[st(a)]}. Change status"><i class="dot"></i>${LAB[st(a)]}</button>`;
function cell(a,[k,l]){
  if(k==='name')return`<td role="cell" class="c-name"><div class="nm"><input type="checkbox" id="x-${esc(a.id)}" data-pick aria-label="Select ${esc(a.name)}"${sel.has(a.id)?' checked':''}><div><button type="button" id="n-${esc(a.id)}">${esc(a.name)}</button><small>${esc(role(a))}</small></div></div></td>`;
  if(k==='status')return`<td role="cell" class="c-status">${chip(a)}</td>`;
  const v=k==='ctc'?money(a.ctc):NUM.includes(k)?span(a[k]):a[k]||'–';
  return`<td role="cell" data-l="${l}" class="c-${k}${NUM.includes(k)?' num':''}">${esc(v)}</td>`;
}
function drawList(r){
  const some=r.length&&r.every(a=>sel.has(a.id));
  $('head').innerHTML=COLS.map(([k,l])=>{const b=`<button type="button" id="by-${k}" data-sort="${k}">${l}${sort===k?(dir>0?' ↑':' ↓'):''}</button>`;return`<th role="columnheader" scope="col" class="c-${k}"${sort===k?` aria-sort="${dir>0?'ascending':'descending'}"`:''}>${k==='name'?`<div class="nm"><input type="checkbox" id="pickall" aria-label="Select all shown"${some?' checked':''}>${b}</div>`:b}</th>`}).join('');
  $('sortsel').value=sort?sort+(dir>0?'+':'-'):'';
  $('rows').innerHTML=r.slice(0,limit).map(a=>`<tr role="row" data-id="${esc(a.id)}" class="${a.id===cur?'on':sel.has(a.id)?'sel':''}">${COLS.map(c=>cell(a,c)).join('')}</tr>`).join('');
  $('more').hidden=r.length<=limit;$('empty').hidden=r.length>0;$('rows').parentNode.hidden=!r.length;
  if(!r.length)$('empty').innerHTML=!A.size?'No applicants yet. Add one, or import your list from a spreadsheet.':filtered()?'No applicants match these filters.<br><button class="btn" type="button" id="reset">Clear filters</button>':stage==='review'?'Every applicant has been reviewed.':'No applicants in this stage.';
}
function drawBoard(){
  $('board').innerHTML=STG.map(([k,l])=>{const r=inStage(k);return`<div class="col ${k}" data-f="${k}"><h2><i class="dot"></i>${l}<span>${r.length}</span></h2>${r.map(a=>`<button type="button" class="card${a.id===cur?' on':''}" draggable="true" id="c-${esc(a.id)}" data-id="${esc(a.id)}"><strong>${esc(a.name)}</strong><span>${esc(role(a))}</span><span class="m">${esc(k==='schedule'&&a.slot?when(a.slot):span(a.exp)+', '+money(a.ctc))}</span></button>`).join('')}</div>`}).join('');
}
const filtered=()=>!!($('q').value.trim()||$('fexp').value||$('fcity').value);
function draw(){
  if(!ready)return;
  const f=document.activeElement,fid=f?.id,row=f?.closest?.('#rows tr')?.rowIndex;hideMenu();
  for(const id of sel)if(!A.has(id))sel.delete(id);
  const city=$('fcity').value,cs=[...new Set([...A.values()].map(a=>a.city).filter(Boolean))].sort();
  $('fcity').innerHTML='<option value="">Any location</option>'+cs.map(c=>`<option${c===city?' selected':''}>${esc(c)}</option>`).join('');
  const n={all:A.size};for(const a of A.values())n[st(a)]=(n[st(a)]||0)+1;
  $('stages').innerHTML=[['all','All applicants'],...STG].map(([k,l])=>`<button type="button" id="g-${k}" class="${k}" data-g="${k}" aria-pressed="${view==='list'&&stage===k}">${k==='all'?'':'<i class="dot"></i>'}${l}<span>${n[k]||0}</span></button>`).join('');
  const d=new Date(),now=localDay()+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const up=[...A.values()].filter(a=>st(a)==='schedule'&&a.slot?.date&&key(a)>=now).sort((a,b)=>key(a).localeCompare(key(b))).slice(0,4);
  $('soon').innerHTML=up.length?`<h3>Upcoming interviews</h3>${up.map(a=>`<button type="button" id="u-${esc(a.id)}" data-id="${esc(a.id)}">${esc(a.name)}<span>${esc(when(a.slot))}</span></button>`).join('')}`:'';
  $('title').textContent=view==='board'||stage==='all'?'All applicants':LAB[stage];
  for(const v of['list','board']){$('v-'+v).setAttribute('aria-pressed',view===v);$(v).hidden=view!==v}
  if(view==='board')sel.clear();
  $('tools').hidden=sel.size>0;$('bulk').hidden=!sel.size;$('bn').textContent=sel.size+' selected';$('clearf').hidden=!filtered();
  $('sample').hidden=![...A.values()].some(a=>a.sample);
  const r=rows();drawPanel(r);view==='board'?drawBoard():drawList(r);
  if(fid&&document.activeElement===document.body){let e=$(fid);if(e?.disabled)e=$(fid==='next'?'prev':'next');if(!e&&row)e=$('rows').rows[Math.min(row,$('rows').rows.length)-1]?.querySelector('.stat');e?.focus({preventScroll:true})}
}
const open=id=>{cur=id;draw()};

/* saving: one write at a time per applicant */
const queue=new Map();
function write(id,fn){const p=(queue.get(id)||Promise.resolve()).catch(()=>{}).then(fn);queue.set(id,p);return p}
const clean=a=>{const{id,...d}=a;return JSON.parse(JSON.stringify(d))};
async function save(a){
  const old=A.get(a.id);A.set(a.id,a);draw();
  try{if(!db)throw 0;await write(a.id,()=>db.doc('applicants/'+a.id).set(clean(a)));return true}
  catch{if(A.get(a.id)===a){old?A.set(a.id,old):A.delete(a.id)}draw();toast("That change wasn't saved. Try again.");return false}
}
async function remove(id){
  const old=A.get(id);A.delete(id);draw();
  try{if(!db)throw 0;await write(id,()=>db.doc('applicants/'+id).delete());return true}
  catch{A.set(id,old);draw();toast("Couldn't delete that applicant. Try again.");return false}
}
function toast(msg,undo){
  const t=$('toast');clearTimeout(tt);t.firstElementChild.textContent=msg;t.lastElementChild.hidden=!undo;
  t.lastElementChild.onclick=()=>{t.hidden=true;undo?.()};t.hidden=false;tt=setTimeout(()=>t.hidden=true,undo?8000:6000);
}
const newId=()=>'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const undo=(old,msg)=>toast(msg,async()=>{for(const w of old){const c=A.get(w.id);if(c&&!await save({...c,status:w.status||'review',slot:w.slot||null,decided:w.decided||null}))break}});
async function mark(a,status,slot){
  adv=cur===a.id;const next={...a,status,decided:Date.now()};if(slot)next.slot=slot;
  const p=save(next);adv=false;if(await p)undo([a],`${a.name}: ${LAB[status].toLowerCase()}`);
}
const decide=(a,k)=>{if(!a)return;if(k==='schedule')slot(a);else if(k!==st(a))mark(a,k)};

/* status menu */
let mid=null;
const hideMenu=()=>{if(mid){$('s-'+mid)?.setAttribute('aria-expanded','false');mid=null}$('menu').hidden=true};
function showMenu(b,a){
  if(mid===a.id)return hideMenu();hideMenu();mid=a.id;b.setAttribute('aria-expanded','true');
  const m=$('menu');m.innerHTML=STG.map(([k,l])=>`<button type="button" role="menuitemradio" class="${k}" data-k="${k}" aria-checked="${st(a)===k}"><i class="dot"></i>${l}</button>`).join('');m.hidden=false;
  const r=b.getBoundingClientRect(),h=m.offsetHeight;m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=(r.bottom+h+8>innerHeight?Math.max(8,r.top-h-4):r.bottom+4)+'px';
  m.querySelector('[aria-checked=true]').focus();
}
$('menu').onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k,a=A.get(mid);if(!k)return;const b=$('s-'+mid);hideMenu();b?.focus({preventScroll:true});decide(a,k)};
$('menu').onkeydown=e=>{const b=[...$('menu').children],i=b.indexOf(document.activeElement),d={ArrowDown:1,ArrowUp:-1}[e.key];
  if(d){e.preventDefault();b[(i+d+b.length)%b.length].focus()}else if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();e.stopPropagation();const s=$('s-'+mid);hideMenu();s?.focus()}};
addEventListener('pointerdown',e=>{if(mid&&!e.target.closest('#menu,[data-menu]'))hideMenu()});
$('list').addEventListener('scroll',hideMenu);addEventListener('scroll',hideMenu);addEventListener('resize',hideMenu);

/* dialogs */
const F=['name','company','title','city','why','email','phone','notes'];
function person(a){
  pid=a?.id||null;$('ptitle').textContent=a?a.name:'Add applicant';$('perr').textContent='';
  $('del').hidden=!a;$('del').textContent='Delete applicant';
  for(const k of F)$('f-'+k).value=a?.[k]||'';
  $('f-ctc').value=a?.ctc??'';
  for(const[k,p]of[['exp','exp'],['tenure','ten']]){const m=a?.[k];$('f-'+p+'y').value=isNum(m)?Math.floor(m/12):'';$('f-'+p+'m').value=isNum(m)?m%12:''}
  $('person').showModal();
}
function slot(a){
  sid=a.id;$('stitle').textContent='Schedule interview with '+a.name;$('serr').textContent='';
  $('s-date').min=localDay();$('s-date').value=a.slot?.date||'';$('s-time').value=a.slot?.time||'11:00';
  $('s-how').value=a.slot?.how||'Video call';$('s-with').value=a.slot?.with||'';$('slot').showModal();
}
$('pform').onsubmit=async e=>{
  e.preventDefault();const v=i=>$('f-'+i).value.trim(),bad=(m,i)=>{$('perr').textContent=m;$('f-'+i).focus()};
  if(!v('name'))return bad('Enter a name.','name');
  const d={};for(const k of F)d[k]=v(k);
  const c=v('ctc').replace(/[₹,\s]/g,'');if(c&&!(+c>=0))return bad('Enter CTC as a number of lakh, such as 18.5.','ctc');d.ctc=c?+c:null;
  for(const[k,p]of[['exp','exp'],['tenure','ten']]){const y=v(p+'y'),m=v(p+'m');
    if(!/^\d*$/.test(y))return bad('Enter whole years.',p+'y');if(!/^\d*$/.test(m)||+m>11)return bad('Enter months from 0 to 11.',p+'m');
    d[k]=y||m?+y*12+ +m:null}
  if(isNum(d.exp)&&isNum(d.tenure)&&d.tenure>d.exp)return bad("Tenure can't be longer than total experience.",'teny');
  const old=A.get(pid);
  const a={status:'review',added:Date.now(),...old,...d,id:pid||newId()};
  $('person').close();if(await save(a))toast(old?'Changes saved':`${a.name} added`);
};
$('del').onclick=async()=>{
  if($('del').textContent!=='Confirm delete'){$('del').textContent='Confirm delete';return}
  const a=A.get(pid);$('person').close();if(a&&await remove(a.id))toast(`${a.name} deleted`,()=>save(a));
};
$('sform').onsubmit=e=>{
  e.preventDefault();const date=$('s-date').value,time=$('s-time').value,a=A.get(sid);
  if(!date||!time){$('serr').textContent='Choose a date and time.';$(date?'s-time':'s-date').focus();return}
  if(date<localDay()){$('serr').textContent='Choose today or a later date.';$('s-date').focus();return}
  $('slot').close();if(a)mark(a,'schedule',{date,time,how:$('s-how').value,with:$('s-with').value.trim()});
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

/* import */
function parse(t){
  t=t.replace(/^\uFEFF/,'');const first=t.split(/\r?\n/)[0],s=first.includes('\t')?'\t':first.includes(';')&&!first.includes(',')?';':',';
  const out=[];let row=[],c='',q=false;
  for(let i=0;i<t.length;i++){const x=t[i];
    if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}
    else if(x==='"'&&!c.trim())q=true,c='';else if(x===s)row.push(c.trim()),c='';
    else if(x==='\n')row.push(c.trim()),out.push(row),row=[],c='';else if(x!=='\r')c+=x}
  row.push(c.trim());out.push(row);return out.filter(r=>r.some(Boolean));
}
function months(s){
  s=String(s).toLowerCase();if(!/\d/.test(s))return null;
  const y=s.match(/([\d.]+)\s*\+?\s*y/),m=s.match(/([\d.]+)\s*\+?\s*m/);
  const v=y||m?(y?+y[1]*12:0)+(m?+m[1]:0):parseFloat(s.match(/[\d.]+/)[0])*12;return isFinite(v)?Math.round(v):null;
}
function lakh(s){
  s=String(s).toLowerCase().replace(/,/g,'');const m=s.match(/\d+(\.\d+)?/);if(!m)return null;
  let v=+m[0];if(/cr/.test(s))v*=100;else if(v>=10000)v/=100000;return Math.round(v*100)/100;
}
function match(h){
  h=h.toLowerCase();
  return /reason/.test(h)?'why':/tenure/.test(h)?'tenure':/e-?mail/.test(h)?'email':/phone|mobile|contact/.test(h)?'phone':/expected/.test(h)?'':/ctc|salary|package/.test(h)?'ctc':/exp/.test(h)?'exp':/designation|title|role|position/.test(h)?'title':/location|city/.test(h)?'city':/company|employer|organi/.test(h)?'company':/name/.test(h)?'name':/note|remark|comment/.test(h)?'notes':'';
}
$('l-file').onchange=async()=>{const f=$('l-file').files[0];if(f)try{$('l-text').value=await f.text();$('lerr').textContent=''}catch{$('lerr').textContent="Couldn't read that file."}};
$('lform').onsubmit=async e=>{
  e.preventDefault();const r=parse($('l-text').value),map=(r[0]||[]).map(match);
  if(!r.length)return void($('lerr').textContent='Paste some rows or choose a file first.');
  if(!map.includes('name'))return void($('lerr').textContent='The first row needs column headings, including Name.');
  const now=Date.now(),add=r.slice(1).map((c,i)=>{const a={id:newId(),status:'review',added:now-i};
    map.forEach((k,j)=>{if(k&&!(k in a&&a[k]))a[k]=k==='ctc'?lakh(c[j]||''):k==='exp'||k==='tenure'?months(c[j]||''):c[j]||''});return a}).filter(a=>a.name);
  if(!add.length)return void($('lerr').textContent='No applicants found below the headings.');
  if(!db)return void($('lerr').textContent="Saving isn't available right now. Reload the page and try again.");
  $('l-go').disabled=true;let ok=0;
  try{for(const a of add){$('l-go').textContent=`Importing ${ok+1} of ${add.length}`;await write(a.id,()=>db.doc('applicants/'+a.id).set(clean(a)));A.set(a.id,a);ok++}
    $('load').close();$('l-text').value='';$('l-file').value='';toast(`${ok} applicant${ok===1?'':'s'} imported`)}
  catch{const L=$('l-text').value;$('lerr').textContent=`Stopped after ${ok} of ${add.length}. The rows below still need importing.`;
    $('l-text').value=[r[0],...r.slice(1).filter(c=>c[map.indexOf('name')]).slice(ok)].map(x=>x.map(v=>/[\t\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join('\t')).join('\n')||L}
  $('l-go').disabled=false;$('l-go').textContent='Import';draw();
};

/* events */
$('stages').onclick=e=>{const b=e.target.closest('[data-g]');if(b){stage=b.dataset.g;view='list';sel.clear();limit=200;keep.set('desk-view',view);draw()}};
$('soon').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;const a=A.get(b.dataset.id);if(stage!=='all'&&stage!=='schedule')stage='schedule';if(a&&!hit(a))wipe();open(b.dataset.id)};
$('views').onclick=e=>{const b=e.target.closest('[data-v]');if(b){view=b.dataset.v;keep.set('desk-view',view);draw()}};
const wipe=()=>{$('q').value=$('fexp').value=$('fcity').value=''};
$('clearf').onclick=()=>{wipe();draw();$('q').focus()};$('empty').onclick=e=>{if(e.target.id==='reset'){wipe();draw()}};
for(const i of['q','fexp','fcity'])$(i).addEventListener('input',()=>{limit=200;draw()});
$('head').onclick=e=>{
  if(e.target.id==='pickall'){const on=e.target.checked;for(const a of rows())on?sel.add(a.id):sel.delete(a.id);return draw()}
  const k=e.target.closest('[data-sort]')?.dataset.sort;if(!k)return;const d=NUM.includes(k)?-1:1;if(sort!==k)sort=k,dir=d;else if(dir===d)dir=-d;else sort='';draw()};
$('sortsel').innerHTML='<option value="">Newest first</option>'+[['status+','Status'],['status-','Status, reversed'],['name+','Name, A to Z'],['exp-','Most experience'],['exp+','Least experience'],['ctc-','Highest CTC'],['ctc+','Lowest CTC'],['tenure-','Longest tenure'],['tenure+','Shortest tenure'],['company+','Company, A to Z'],['company-','Company, Z to A'],['title+','Designation, A to Z'],['title-','Designation, Z to A'],['city+','Location, A to Z'],['city-','Location, Z to A'],['name-','Name, Z to A'],['why+','Reason, A to Z'],['why-','Reason, Z to A']].map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('');
$('sortsel').onchange=()=>{const v=$('sortsel').value;sort=v.slice(0,-1);dir=v.endsWith('-')?-1:1;draw()};
$('more').onclick=()=>{limit+=200;draw()};
$('rows').onclick=e=>{
  const id=e.target.closest('tr')?.dataset.id,a=A.get(id);if(!a)return;
  if(e.target.matches('[data-pick]')){sel.has(id)?sel.delete(id):sel.add(id);return draw()}
  const m=e.target.closest('[data-menu]');if(m)return showMenu(m,a);
  if(String(getSelection()))return;open(cur===id?null:id)};
$('unpick').onclick=()=>{sel.clear();draw()};
$('bulk').onclick=async e=>{
  const k=e.target.closest('[data-b]')?.dataset.b;if(!k)return;
  const old=[...sel].map(i=>A.get(i)).filter(a=>a&&st(a)!==k),ok=[];sel.clear();draw();
  for(const a of old){if(!await save({...a,status:k,decided:Date.now()}))return;ok.push(a)}
  if(ok.length)undo(ok,`${ok.length} applicant${ok.length>1?'s':''}: ${LAB[k].toLowerCase()}`)};
const step=d=>{const n=rows()[at+d];if(cur&&n){open(n.id);$(view==='board'?'c-'+n.id:'n-'+n.id)?.scrollIntoView({block:'nearest',inline:'nearest'})}};
$('panel').onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=A.get(cur);
  if(b.dataset.do)decide(a,b.dataset.do);else if(b.id==='prev')step(-1);else if(b.id==='next')step(1);else if(b.id==='shut'){const i=cur;open(null);$((view==='board'?'c-':'n-')+i)?.focus()}
  else if(b.id==='resched')slot(a);else if(a){person(a);if(b.id==='note')$('f-notes').focus()}};
addEventListener('keydown',e=>{
  if(!cur||e.ctrlKey||e.metaKey||e.altKey||e.repeat||document.querySelector('dialog[open]')||e.target.closest?.('#menu,select,textarea,input:not([type=checkbox])'))return;
  const d={ArrowDown:1,ArrowUp:-1}[e.key];
  if(d){e.preventDefault();step(d)}else if(e.key==='Escape')open(null);else if(/^[1-4]$/.test(e.key)){e.preventDefault();decide(A.get(cur),ACT[e.key-1][0])}});
/* drag between stages */
let drag=null;const B=$('board'),over=c=>B.querySelectorAll('.col').forEach(x=>x.classList.toggle('over',x===c));
B.onclick=e=>{const c=e.target.closest('.card');if(c)open(cur===c.dataset.id?null:c.dataset.id)};
B.ondragstart=e=>{const c=e.target.closest('.card');if(!c)return;drag=c.dataset.id;c.classList.add('drag');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag)};
B.ondragover=e=>{const c=e.target.closest('.col');if(drag&&c){e.preventDefault();over(c)}};
B.ondragleave=e=>{if(!B.contains(e.relatedTarget))over(null)};
B.ondrop=e=>{e.preventDefault();const c=e.target.closest('.col'),a=A.get(drag);over(null);if(c&&a&&c.dataset.f!==st(a))decide(a,c.dataset.f)};
B.ondragend=e=>{drag=null;over(null);e.target.classList?.remove('drag')};
$('openadd').onclick=()=>person();
$('openimport').onclick=()=>{$('lerr').textContent='';$('load').showModal()};
$('clear').onclick=async()=>{
  const s=[...A.values()].filter(a=>a.sample);
  if($('clear').textContent!=='Confirm: remove all samples'){$('clear').textContent='Confirm: remove all samples';return}
  $('clear').textContent='Remove the samples';for(const a of s)if(!await remove(a.id))break;
};

/* dark mode */
const sys=matchMedia('(prefers-color-scheme:dark)');
const dark=()=>(root.style.colorScheme||root.dataset.theme||(sys.matches?'dark':'light'))==='dark';
const paint=()=>$('mode').textContent=dark()?'Light mode':'Dark mode';
const saved=keep.get('desk-mode');if(saved==='dark'||saved==='light')root.style.colorScheme=saved;
$('mode').onclick=()=>{const m=dark()?'light':'dark';root.style.colorScheme=m;keep.set('desk-mode',m);paint()};
const themeWatch=new MutationObserver(paint);themeWatch.observe(root,{attributes:true,attributeFilter:['data-theme']});
sys.addEventListener('change',paint);paint();

/* data, and unsaved form text across page updates */
const hot=window.claude?.hot;let back=null;
hot?.snapshot?.(()=>{const d=document.querySelector('dialog[open]');return{v3:1,view,stage,cur,sort,dir,pid,sid,q:$('q').value,dlg:d?.id||'',vals:d?[...d.querySelectorAll('.field')].map(e=>[e.id,e.value]):[]}});
function restore(){
  const s=back;back=null;if(!s?.dlg)return;
  if(s.dlg==='person'){const a=A.get(s.pid);if(s.pid&&!a)return;person(a)}
  else if(s.dlg==='slot'){const a=A.get(s.sid);if(!a)return;slot(a)}else $('load').showModal();
  for(const[i,v]of s.vals||[])if($(i))$(i).value=v;
}
async function start(s){
  if(s?.v3){view=s.view;stage=s.stage;cur=s.cur;sort=s.sort||'';dir=s.dir||1}
  if(s&&'q'in s){$('q').value=s.q||'';back=s}
  const fail=()=>{if(!ready)$('empty').textContent="Couldn't load applicants. Reload the page."};
  const timer=setTimeout(fail,10000);
  try{db=await window.claude?.use?.('db')||null}catch{}
  if(!db){clearTimeout(timer);return fail()}
  db.collection('applicants').onSnapshot(q=>{
    clearTimeout(timer);A=new Map(q.docs.map(d=>[d.id,{...d.data(),id:d.id}]));ready=true;draw();restore();
  },()=>{clearTimeout(timer);fail()});
}
hot?.ready?hot.ready(start):start(hot?.data);
}
