/* DOORS · ATLAS lead finder · record UK
   app.js — config, state, data, map, panel. Pages live in app2.js (loaded at the end). */

/* ---------- supabase ---------- */
const SB_URL='https://eecffqtgogdbwgcbfstw.supabase.co';
const SB_KEY='sb_publishable_kk_5pzbhCNyu5hWutPMwwg_hEd4ALcT';
const sb=window.supabase.createClient(SB_URL,SB_KEY);
let GMAPS_KEY=null; /* served per-tenant after sign-in */

/* ---------- constants ---------- */
const CR={scan:5,resolve_owner:2,find_contacts:3,verify_email:1,door_check:1,import:1,enrich:3};
const CITIES={
  Bristol:{country:'United Kingdom',lat:51.4545,lng:-2.5879,areas:{'City centre':{lat:51.4545,lng:-2.5879,r:900},'Clifton':{lat:51.4625,lng:-2.6160,r:800},'Harbourside':{lat:51.4480,lng:-2.5980,r:700}}},
  Manchester:{country:'United Kingdom',lat:53.4808,lng:-2.2426,areas:{'City centre':{lat:53.4808,lng:-2.2426,r:900},'Northern Quarter':{lat:53.4845,lng:-2.2350,r:600},'Deansgate':{lat:53.4770,lng:-2.2510,r:700}}},
  Birmingham:{country:'United Kingdom',lat:52.4862,lng:-1.8904,areas:{'City centre':{lat:52.4862,lng:-1.8904,r:900},'Jewellery Quarter':{lat:52.4885,lng:-1.9100,r:700},'Digbeth':{lat:52.4740,lng:-1.8830,r:700}}}
};
let CITY='Bristol';
const VERTS=[
  {k:'hotel',label:'Hotels',icon:'bed'},
  {k:'office',label:'Offices',icon:'briefcase'},
  {k:'retail',label:'Retail',icon:'bag'},
  {k:'healthcare',label:'Healthcare',icon:'cross'},
  {k:'education',label:'Education',icon:'cap'},
  {k:'imported',label:'Imported',icon:'pin'}
];
const DOORLBL={'Automatic door visible':'Automatic door · service lead','Manual door - wood frame':'Manual · wood frame · modernisation','Manual door - aluminium frame':'Manual · aluminium · modernisation','Manual door visible':'Manual door · closed','No door visible from the street':'Other door · confirm by call'};
const MODERNISE=t=>t==='Manual door - wood frame'||t==='Manual door - aluminium frame';

/* ---------- state ---------- */
const S={tenant:null,user:null,buildings:[],leads:{},people:{},intents:[],spends:[],q:'',vert:null,tab:'all',sub:null,sel:null,page:null,il:false,sort:'status'};

/* ---------- boot ---------- */
async function boot(){
  if(typeof drawBase!=='function'||typeof openLeadPage!=='function'){ setTimeout(boot,40); return; }
  drawBase(); await loadAll(); if(GMAPS_KEY&&!window._gmap){document.getElementById('mapnote').style.display='none'; loadGoogle();} render(); }
sb.auth.getSession().then(({data})=>{
  if(data&&data.session){ document.getElementById('login').style.display='none'; boot(); }
});
async function doLogin(){
  const email=document.getElementById('li-email').value.trim(), pass=document.getElementById('li-pass').value;
  const {error}=await sb.auth.signInWithPassword({email:email,password:pass});
  if(error){ document.getElementById('li-msg').textContent=error.message; return; }
  document.getElementById('login').style.display='none'; boot();
}
async function doSignup(){
  const email=document.getElementById('li-email').value.trim(), pass=document.getElementById('li-pass').value;
  if(!email||!pass){ document.getElementById('li-msg').textContent='Email and password first.'; return; }
  const {error}=await sb.auth.signUp({email:email,password:pass});
  document.getElementById('li-msg').textContent=error?error.message:'Account created. Sign in.';
}

/* ---------- data ---------- */
async function loadAll(){
  const t=await sb.from('tenants').select('*').limit(1).single();
  if(t.data){ S.tenant=t.data; GMAPS_KEY=t.data.gmaps_key||null; }
  const [b,l,p,i,sp]=await Promise.all([
    sb.from('buildings').select('*').order('created_at'),
    sb.from('leads').select('*'),
    sb.from('people').select('*'),
    sb.from('intents').select('*').order('created_at',{ascending:false}).limit(60),
    sb.from('credit_spends').select('*').order('created_at',{ascending:false}).limit(200)
  ]);
  S.buildings=b.data||[];
  S.leads={}; (l.data||[]).forEach(x=>{S.leads[x.building_id]=x;});
  S.people={}; (p.data||[]).forEach(x=>{(S.people[x.lead_id]=S.people[x.lead_id]||[]).push(x);});
  S.intents=i.data||[]; S.spends=sp.data||[];
}
const leadOf=b=>b?S.leads[b.id]:null;
const peopleOf=b=>{const l=leadOf(b); return l?(S.people[l.id]||[]):[];};
function balance(){
  const start=(S.tenant&&S.tenant.credits_start)||500;
  const spent=S.spends.reduce((a,x)=>a+(x.amount||0),0);
  return start-spent;
}
async function spend(kind,amount,ref_kind,ref_id,note){
  await sb.from('credit_spends').insert({tenant_id:S.tenant.id,kind:kind,amount:amount,ref_kind:ref_kind||null,ref_id:ref_id||null,note:note||null});
  const r=await sb.from('credit_spends').select('*').order('created_at',{ascending:false}).limit(200);
  S.spends=r.data||[]; paintWallet();
}
async function intent(kind,payload){
  const r=await sb.from('intents').insert({tenant_id:S.tenant.id,kind:kind,payload:payload,status:'pending'}).select().single();
  if(r.error){toast(r.error.message);return null}
  S.intents.unshift(r.data); return r.data;
}

/* ---------- render root ---------- */
function render(){ renderTabs(); renderVerts(); renderPins(); renderPanel(); paintWallet(); paintTerritory(); paintLastScan(); }
function paintWallet(){
  const el=document.getElementById('w-bal'); if(!el)return;
  el.textContent=balance();
  const sub=document.getElementById('w-sub');
  const today=S.spends.filter(x=>new Date(x.created_at).toDateString()===new Date().toDateString()).reduce((a,x)=>a+(x.amount||0),0);
  sub.textContent=today?('-'+today+' today'):'';
  const w=document.querySelector('.wallet'); if(w)w.title='Scan view 5 · Occupant & owner 2 · Contacts 3 · Verify email 1 · Door check 1 · Import line 1';
}
function paintTerritory(){
  const names=Object.keys(CITIES);
  document.getElementById('ctrychip').innerHTML=CITIES[CITY].country+' <span class="x">×</span>';
  document.getElementById('citychip').innerHTML=CITY+' <span class="x">×</span>';
  const areas=Object.keys(CITIES[CITY].areas);
  const cur=window._area||areas[0];
  document.getElementById('areachip').innerHTML=cur+' <span class="x">×</span>';
}
function cycleCity(){
  const names=Object.keys(CITIES);
  CITY=names[(names.indexOf(CITY)+1)%names.length];
  window._area=null; paintTerritory(); renderPins(); renderPanel();
  toast(CITY+' · pick an area and scan');
}
function cycleArea(){
  const areas=Object.keys(CITIES[CITY].areas);
  const cur=window._area||areas[0];
  window._area=areas[(areas.indexOf(cur)+1)%areas.length];
  paintTerritory(); toast(window._area);
}
function paintLastScan(){
  const el=document.getElementById('lastscan'); if(!el)return;
  const sc=S.intents.find(x=>x.kind==='scan'&&x.status==='done');
  el.textContent=sc?('Last scan · '+new Date(sc.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · '+CITY):'Zero scans so far · 5 cr each';
}

/* ---------- scan ---------- */
async function scanView(){
  const btn=document.getElementById('scanbtn'); btn.disabled=true; btn.textContent='Scanning…';
  const area=window._area||Object.keys(CITIES[CITY].areas)[0];
  const a=CITIES[CITY].areas[area];
  const it=await intent('scan',{city:CITY,area:area,lat:a.lat,lng:a.lng,radius:a.r,verticals:S.vert?[S.vert]:VERTS.filter(v=>v.k!=='imported').map(v=>v.k)});
  if(!it){btn.disabled=false;btn.textContent='Scan view';return}
  const r=await sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null);
  await spend('scan',CR.scan,'intent',it.id,CITY+' · '+area);
  await loadAll(); render();
  btn.disabled=false; btn.textContent='Scan view';
  const n=r&&r.data&&r.data.found!=null?r.data.found:'—';
  toast('Scan done · '+n+' buildings · 5 credits');
}

/* ---------- tabs + chips ---------- */
function tabFiltered(list){
  switch(S.tab){
    case 'leads': return list.filter(b=>{const l=leadOf(b);return l&&!b.excluded_reason;});
    case 'doors': return list.filter(b=>{const l=leadOf(b);return l&&l.door_check&&!b.excluded_reason;});
    case 'contacts': return list.filter(b=>peopleOf(b).length>0&&!b.excluded_reason);
    case 'excluded': return list.filter(b=>!!b.excluded_reason);
    default: return list.filter(b=>!b.excluded_reason);
  }
}
function scoped(){
  let list=S.buildings;
  if(S.vert) list=list.filter(b=>b.vertical===S.vert);
  if(S.q){const q=S.q.toLowerCase(); list=list.filter(b=>(b.name||'').toLowerCase().includes(q)||(b.address||'').toLowerCase().includes(q));}
  return list;
}
function renderTabs(){
  const base=scoped();
  const counts={all:base.filter(b=>!b.excluded_reason).length,
    leads:base.filter(b=>{const l=leadOf(b);return l&&!b.excluded_reason;}).length,
    doors:base.filter(b=>{const l=leadOf(b);return l&&l.door_check&&!b.excluded_reason;}).length,
    contacts:base.filter(b=>peopleOf(b).length>0&&!b.excluded_reason).length,
    excluded:base.filter(b=>!!b.excluded_reason).length};
  const T=[['all','Buildings'],['leads','Of interest'],['doors','Door checks'],['contacts','With contacts'],['excluded','Excluded']];
  document.getElementById('tabs').innerHTML=T.map(([k,lbl])=>`<button class="tab ${S.tab===k?'active':''}" onclick="S.tab='${k}';S.sub=null;render()">${lbl} <b>${counts[k]}</b></button>`).join('');
}
function renderVerts(){
  const el=document.getElementById('vchips');
  el.innerHTML=VERTS.map(v=>{
    const n=S.buildings.filter(b=>b.vertical===v.k&&!b.excluded_reason).length;
    if(!n&&S.vert!==v.k)return '';
    return `<button class="chip ${S.vert===v.k?'active':''}" onclick="S.vert=${S.vert===v.k?'null':`'${v.k}'`};render()">${v.label} <b>${n}</b></button>`;
  }).join('');
}

/* ---------- drawn map ---------- */
function drawBase(){
  const c=document.getElementById('drawnmap'); if(!c)return;
  const st=document.querySelector('.stage');
  c.width=st.clientWidth; c.height=st.clientHeight;
  const x=c.getContext('2d');
  x.fillStyle='#eef2ee'; x.fillRect(0,0,c.width,c.height);
  x.strokeStyle='#dde3dd'; x.lineWidth=22;
  const rds=[[0,.32,1,.30],[0,.62,1,.66],[.24,0,.20,1],[.55,0,.58,1],[.82,0,.78,1]];
  rds.forEach(r=>{x.beginPath();x.moveTo(r[0]*c.width,r[1]*c.height);x.lineTo(r[2]*c.width,r[3]*c.height);x.stroke();});
  x.strokeStyle='#e6ebe6'; x.lineWidth=10;
  for(let i=1;i<9;i++){x.beginPath();x.moveTo(i*c.width/9,0);x.lineTo(i*c.width/9+30,c.height);x.stroke();}
  for(let i=1;i<6;i++){x.beginPath();x.moveTo(0,i*c.height/6);x.lineTo(c.width,i*c.height/6-20);x.stroke();}
  x.fillStyle='#dceadf';
  [[.08,.08,.14,.10],[.72,.70,.20,.16],[.42,.44,.10,.08]].forEach(p=>{x.beginPath();x.ellipse((p[0]+p[2]/2)*c.width,(p[1]+p[3]/2)*c.height,p[2]*c.width/2,p[3]*c.height/2,0,0,7);x.fill();});
  x.fillStyle='#cfe3ef';
  x.beginPath();x.moveTo(0,c.height*.86);x.bezierCurveTo(c.width*.3,c.height*.80,c.width*.6,c.height*.94,c.width,c.height*.88);x.lineTo(c.width,c.height);x.lineTo(0,c.height);x.fill();
}
window.addEventListener('resize',()=>{if(!window._gmap)drawBase();renderPins();});

/* ---------- google map ---------- */
function loadGoogle(){
  if(window._gload)return; window._gload=true;
  const s=document.createElement('script');
  s.src='https://maps.googleapis.com/maps/api/js?key='+GMAPS_KEY+'&v=weekly&libraries=geometry&callback=gmapReady';
  document.head.appendChild(s);
}
function gmapReady(){
  const el=document.getElementById('map');
  window._gmap=new google.maps.Map(el,{center:{lat:CITIES[CITY].lat,lng:CITIES[CITY].lng},zoom:15,disableDefaultUI:true,zoomControl:true,styles:[{featureType:'poi',elementType:'labels',stylers:[{visibility:'off'}]}]});
  document.getElementById('drawnmap').style.display='none';
  window._gmap.addListener('idle',renderPins);
  renderPins();
}
function project(b){
  if(window._gmap&&window._gmap.getProjection){
    const p=window._gmap.getProjection();
    if(p){
      const sc=Math.pow(2,window._gmap.getZoom());
      const nw=p.fromLatLngToPoint(window._gmap.getBounds().getNorthEast());
      const sw=p.fromLatLngToPoint(window._gmap.getBounds().getSouthWest());
      const pt=p.fromLatLngToPoint(new google.maps.LatLng(b.lat,b.lng));
      return {x:(pt.x-sw.x)*sc,y:(pt.y-nw.y)*sc};
    }
  }
  const a=CITIES[CITY];
  const st=document.querySelector('.stage');
  const dx=(b.lng-a.lng)/0.045, dy=(a.lat-b.lat)/0.028;
  return {x:st.clientWidth*(.5+dx*.46), y:st.clientHeight*(.5+dy*.46)};
}
function pinSVG(v){
  const I={bed:'<path d="M3 18v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8"/><path d="M3 18h18"/><path d="M7 8V6"/>',briefcase:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',bag:'<path d="M6 7h12l1 13H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>',cross:'<path d="M12 5v14M5 12h14"/>',cap:'<path d="M2 9l10-4 10 4-10 4z"/><path d="M6 11v5c0 1 2.7 2 6 2s6-1 6-2v-5"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'};
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(I[v]||I.pin)+'</svg>';
}
function pinClass(b){
  if(b.excluded_reason)return 'x';
  const l=leadOf(b);
  if(peopleOf(b).length)return 'B';
  if(l&&l.door_check)return l.door_check==='Manual door visible'?'x':'lead';
  if(l)return 'lead';
  return 'D';
}
function renderPins(){
  document.querySelectorAll('.pin,.pinc').forEach(e=>e.remove());
  const st=document.querySelector('.stage');
  const list=tabFiltered(scoped()).filter(b=>b.lat);
  const groups={};
  list.forEach(b=>{
    const pt=project(b);
    if(pt.x<-40||pt.y<-40||pt.x>st.clientWidth+40||pt.y>st.clientHeight+40)return;
    const key=Math.round(pt.x/46)+'_'+Math.round(pt.y/46);
    (groups[key]=groups[key]||[]).push({b:b,pt:pt});
  });
  Object.values(groups).forEach(g=>{
    if(g.length===1){
      const {b,pt}=g[0];
      const d=document.createElement('div');
      d.className='pin '+pinClass(b)+(S.sel===b.id?' sel':'');
      d.style.left=pt.x+'px'; d.style.top=pt.y+'px';
      d.innerHTML='<i>'+pinSVG(b.vertical)+'</i>';
      d.onclick=()=>openCard(b.id);
      st.appendChild(d);
    } else {
      const cx=g.reduce((a,x)=>a+x.pt.x,0)/g.length, cy=g.reduce((a,x)=>a+x.pt.y,0)/g.length;
      const d=document.createElement('div');
      d.className='pinc';
      d.style.left=cx+'px'; d.style.top=cy+'px';
      d.innerHTML='<i>'+pinSVG(g[0].b.vertical)+'</i><b>'+g.length+'</b>';
      d.title=g.map(x=>x.b.name).join(', ');
      d.onclick=()=>{
        if(window._gmap){window._gmap.setZoom(window._gmap.getZoom()+2);window._gmap.setCenter({lat:g[0].b.lat,lng:g[0].b.lng});}
        else openCard(g[0].b.id);
      };
      st.appendChild(d);
    }
  });
}

/* ---------- panel ---------- */
function statusRank(b){
  if(b.excluded_reason)return 5;
  const l=leadOf(b);
  if(peopleOf(b).length)return 1;
  if(l&&l.door_check)return MODERNISE(l.door_check)||l.door_check==='Automatic door visible'?0:2;
  if(l)return 2;
  return 4;
}
function toggleSort(){
  S.sort=S.sort==='status'?'name':'status';
  document.getElementById('sortbtn').textContent=S.sort==='status'?'Status':'Name';
  renderPanel();
}
function renderPanel(){
  const base=tabFiltered(scoped());
  const list=[...base].sort(S.sort==='name'?(a,b)=>(a.name||'').localeCompare(b.name||''):(a,b)=>statusRank(a)-statusRank(b));
  const titles={all:'Buildings',leads:'Of interest',doors:'Door checks',contacts:'With contacts',excluded:'Excluded'};
  document.getElementById('p-title').textContent=titles[S.tab]||'Buildings';
  const leads=base.filter(b=>leadOf(b));
  const stats=[['Buildings',base.length],['Of interest',leads.length],['Door checks',leads.filter(b=>leadOf(b).door_check).length],['Contacts',base.reduce((a,b)=>a+peopleOf(b).length,0)],['Work list',Object.values(S.people).flat().filter(p=>p.in_contact_list).length]];
  document.getElementById('p-stats').innerHTML=stats.map(([l,v],i)=>`<div class="s" ${i===4?'style="cursor:pointer" onclick="openCL()"':''}><div class="l">${l}</div><div class="v">${v}</div></div>`).join('');
  const subs={all:null,leads:[['hot','Service + contact'],['door','Door tagged'],['new','New']],doors:[['auto','Automatic'],['frame','Frame · modernisation'],['other','Other']],contacts:null,excluded:null};
  const sdef=subs[S.tab];
  document.getElementById('p-subs').innerHTML=sdef?sdef.map(([k,l])=>`<button class="spill ${S.sub===k?'active':''}" onclick="S.sub=S.sub==='${k}'?null:'${k}';renderPanel()">${l}</button>`).join(''):'';
  let rows=list;
  if(S.tab==='doors'&&S.sub){
    rows=rows.filter(b=>{const d=leadOf(b).door_check;
      if(S.sub==='auto')return d==='Automatic door visible';
      if(S.sub==='frame')return MODERNISE(d);
      return d&&d!=='Automatic door visible'&&!MODERNISE(d);});
  }
  if(S.tab==='leads'&&S.sub){
    rows=rows.filter(b=>{const l=leadOf(b);
      if(S.sub==='hot')return l.door_check==='Automatic door visible'&&peopleOf(b).length;
      if(S.sub==='door')return !!l.door_check;
      return !l.door_check;});
  }
  document.getElementById('rows').innerHTML=rows.length?rows.map(b=>{
    const l=leadOf(b), ppl=peopleOf(b);
    const cls=pinClass(b);
    const date=new Date(b.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
    const tags=[];
    if(l&&l.door_check)tags.push(`<span class="tagp ${l.door_check==='Automatic door visible'?'ok':MODERNISE(l.door_check)?'warn':'mut'}">${DOORLBL[l.door_check].split(' · ')[0]}${l.door_subtype?' · '+esc(l.door_subtype):''}</span>`);
    if(ppl.length)tags.push(`<span class="tagp blue">${ppl.length} contact${ppl.length>1?'s':''}</span>`);
    if(l&&l.occupant_name)tags.push(`<span class="tagp mut">${esc(l.occupant_name)}</span>`);
    if(l&&l.credits_spent)tags.push(`<span class="tagp cr">${l.credits_spent} cr</span>`);
    if(b.excluded_reason)tags.push('<span class="tagp mut">Excluded</span>');
    return `<div class="row ${S.sel===b.id?'sel':''} q-${cls}" onclick="openCard('${b.id}')">
      <div class="r1"><span class="dot ${cls}"></span><span class="nm">${esc(b.name)}</span><span class="dt">${date}</span></div>
      <div class="meta">${esc(b.address||'')}</div>
      ${tags.length?`<div class="tags">${tags.join('')}</div>`:''}
    </div>`;
  }).join(''):'<div class="empty" style="padding:30px 16px">Zero buildings here. Scan the view or import addresses.</div>';
  const bulk=document.getElementById('bulkbtn'), bulk2=document.getElementById('bulkbtn2');
  const need1=tabFiltered(scoped()).filter(b=>{const l=leadOf(b);return !b.excluded_reason&&(!l||!l.owner_name);}).length;
  const need2=tabFiltered(scoped()).filter(b=>{const l2=leadOf(b);return !b.excluded_reason&&l2&&l2.occupant_name&&peopleOf(b).length===0;}).length;
  bulk.innerHTML='Find owners · <b>'+need1*CR.resolve_owner+' cr</b>'; bulk.disabled=!need1;
  bulk2.innerHTML='Find contacts · <b>'+need2*CR.find_contacts+' cr</b>'; bulk2.disabled=!need2;
  document.getElementById('p-note').textContent=rows.length+' shown';
}

/* ---------- search suggest ---------- */
function qSuggest(v){
  const box=document.getElementById('qsug'); if(!box)return;
  if(!v||v.length<2){box.innerHTML='';box.style.display='none';return}
  const q=v.toLowerCase();
  const hits=S.buildings.filter(b=>(b.name||'').toLowerCase().includes(q)).slice(0,6);
  if(!hits.length){box.innerHTML='';box.style.display='none';return}
  box.innerHTML=hits.map(b=>`<div class="qs" onmousedown="pickSug('${b.id}')">${esc(b.name)}<span>${esc(b.address||'')}</span></div>`).join('');
  box.style.display='block';
}
function pickSug(bid){
  const b=S.buildings.find(x=>x.id===bid);
  document.getElementById('q').value=b?b.name:'';
  S.q=b?b.name:'';
  document.getElementById('qsug').style.display='none';
  render(); if(b)openCard(bid);
}
function qKey(e){ if(e.key==='Escape'){e.target.value='';S.q='';document.getElementById('qsug').style.display='none';render();} }
document.addEventListener('click',e=>{const s=document.getElementById('qsug'); if(s&&!e.target.closest('.search'))s.style.display='none';});

/* ---------- shared small helpers ---------- */
function esc(s){return (s==null?'':String(s)).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.style.display='block';clearTimeout(window._tt);window._tt=setTimeout(()=>t.style.display='none',2600);}

/* ---------- card ---------- */
function openCard(bid,keep){
  const b=S.buildings.find(x=>x.id===bid); if(!b)return;
  S.sel=bid; if(!keep){renderPins();renderPanel();}
  const l=leadOf(b), ppl=peopleOf(b);
  const el=document.getElementById('card');
  const sv=`<div class="sv"><div class="img" ${b.lat?`onclick="openSV('${b.id}')" style="cursor:pointer"`:''}>${b.lat&&GMAPS_KEY?`<img src="${svUrl(b,300,210)}">`:'Street view'}</div>
    <div class="statrow">
      <div class="s"><div class="l">Vertical</div><div class="v" style="font-size:14px;font-family:var(--font-display)">${esc(b.vertical||'—')}</div></div>
      <div class="s"><div class="l">Credits</div><div class="v">${(l&&l.credits_spent)||0}</div></div>
      <div class="s"><div class="l">Contacts</div><div class="v">${ppl.length}</div></div>
      <div class="s"><div class="l">Door</div><div class="v" style="font-size:13px;font-family:var(--font-display)">${l&&l.door_check?esc(DOORLBL[l.door_check].split(' · ')[0]):'—'}</div></div>
    </div></div>`;
  const own=l&&(l.owner_name||l.occupant_name)?`<div class="sec"><div class="sl">Occupant & owner</div>
    ${l.occupant_name?`<div class="orow"><span class="rolechip occ">Occupant</span><div><div class="on">${esc(l.occupant_name)}</div><div class="src">${esc(l.occupant_source||'')}</div></div></div>`:''}
    ${l.owner_name?`<div class="orow"><span class="rolechip owner">Owner</span><div><div class="on">${esc(l.owner_name)}</div><div class="src">${esc(l.owner_source||'')}</div></div></div>`:''}
  </div>`:'';
  const people=ppl.length?`<div class="sec"><div class="sl">People</div>${ppl.map(p=>prow(p)).join('')}</div>`:'';
  const acts=[];
  if(!l) acts.push(`<button class="btn primary" onclick="createLead('${b.id}')">Mark of interest</button>`);
  if(b.lat) acts.push(`<button class="btn" onclick="openSV('${b.id}')">Door check · <b>1 cr</b></button>`);
  if(l&&!l.occupant_name) acts.push(`<button class="btn" onclick="act('resolve_owner','${b.id}')">Occupant & owner · <b>2 cr</b></button>`);
  if(l&&l.occupant_name&&!ppl.length) acts.push(`<button class="btn" onclick="act('find_contacts','${b.id}')">Find contacts · <b>3 cr</b></button>`);
  if(l) acts.push(`<button class="btn" onclick="openLeadPage('${b.id}')">Open record</button>`);
  acts.push(b.excluded_reason
    ?`<button class="btn" onclick="reopenB('${b.id}')">Reopen</button>`
    :`<button class="txtbtn" onclick="discardB('${b.id}')">Exclude</button>`);
  el.innerHTML=`<button class="close" onclick="closeCard()">×</button>
    <div class="klbl">${esc(b.vertical||'building')}</div>
    <h2>${esc(b.name)}</h2>
    <div class="addr">${esc(b.address||'')}</div>
    <div class="chips">${l?`<span class="pillf lead">Of interest</span>`:`<span class="pillo">Candidate</span>`}${ppl.length?`<span class="pillf wc">${ppl.length} contact${ppl.length>1?'s':''}</span>`:''}</div>
    ${sv}${own}${people}
    <div class="actions">${acts.join('')}</div>`;
  el.classList.add('open');
}
function closeCard(){document.getElementById('card').classList.remove('open');S.sel=null;renderPins();renderPanel();}
function prow(p){
  const conf=confChip(p);
  return `<div class="prow">
    <div><div class="pn">${esc(p.full_name)} ${conf}</div><div class="pt">${esc(p.title||'')}</div>
    ${p.email?`<div class="pe">${esc(maskEmail(p.email))} <a href="${teamsUrl(p.email)}" target="_blank" rel="noopener" class="maplink">Teams ↗</a></div>`:''}</div>
    <div class="right"><span class="estat ${esc(p.email_status||'unchecked')}">${estLabel(p.email_status)}</span><br>
    <button class="clbtn ${p.in_contact_list?'in':''}" onclick="event.stopPropagation();toggleCL('${p.id}',${p.in_contact_list?'false':'true'})">${p.in_contact_list?'In work list ✓':'+ Work list'}</button></div>
  </div>`;
}

/* the installed base: every handed-over site, with its tagged frame; a row opens the site page */
function openIBList(){
  const rows=[];
  S.buildings.forEach(b=>{ const l=leadOf(b); if(l&&l.atlas_site_id) rows.push([b,l]); });
  document.getElementById('pm-name').textContent='Installed base · '+rows.length+' sites';
  document.getElementById('pm-body').innerHTML=rows.length
    ? rows.map(([b,l])=>`<div class="cand" onclick="closePerson();openLeadPage('${b.id}')">
        <img src="${svUrl(b,96,64)}" style="width:96px;height:64px;object-fit:cover;border-radius:4px;flex:none">
        <div style="flex:1;min-width:0">
          <div class="nm">${esc(b.name)}</div>
          <div class="tt">${esc(l.occupant_name||'')} · ${l.atlas_site_id}</div>
          <div class="tt">${DOORLBL[l.door_check]||''}${l.door_subtype?' · '+esc(l.door_subtype):''}</div>
        </div></div>`).join('')
    : '<div class="empty">Zero sites so far. Save lead for activation files the first one.</div>';
  const btn=document.getElementById('pm-enrich'); btn.style.display='none';
  document.getElementById('pmodal').classList.add('open');
}
async function reopenB(bid){
  await sb.from('buildings').update({excluded_reason:null}).eq('id',bid);
  toast('Reopened.');
  await refresh(); openCard(bid,true);
}
async function discardB(bid){
  const b=S.buildings.find(x=>x.id===bid);
  /* a fresh import with zero work on it leaves the database; a worked building keeps its trail under Excluded */
  if(b&&b.vertical==='imported'&&!leadOf(b)){
    const d=await sb.from('buildings').delete().eq('id',bid);
    if(!d.error){ toast('Removed.'); closeSV(); closeCard(); await refresh(); return; }
  }
  await sb.from('buildings').update({excluded_reason:'out_of_scope'}).eq('id',bid);
  toast('Moved to Excluded.');
  closeCard(); await refresh();
}
function maskEmail(e){ const [u,d]=e.split('@'); return (u[0]||'')+'•••••@'+d; }
function cap(s){ return s[0].toUpperCase()+s.slice(1); }
function estLabel(s){ return {valid:'Email verified',risky:'Email not verified',invalid:'Invalid',unchecked:'Email not verified'}[s]||cap(s||''); }
/* confidence A–E: the grade states how far the proof carries */
const CONFT={A:'Verified email on a matched role',B:'Verified email on file',C:'Email on file, verification open',D:'Named with a proof link, email open',E:'Name only so far'};
function confOf(p){
  const proof=p.source_ref&&/^https?:/.test(p.source_ref);
  if(p.email&&p.email_status==='valid') return pRank(p)>=40?'A':'B';
  if(p.email) return 'C';
  if(proof) return 'D';
  return 'E';
}
function confChip(p){ const g=confOf(p); return `<span class="qbadge q${g}" title="${CONFT[g]}">${g}</span>`; }
function confOcc(l){ const s=((l&&l.occupant_source)||'').toLowerCase();
  if(!(l&&l.occupant_name)) return 'E';
  if(/register|companies house|kvk|bolagsverket|kbo|picked by user/.test(s)) return 'A';
  if(/google listing|apollo|lusha/.test(s)) return 'B';
  return 'C';
}
const teamsUrl=em=>'https://teams.microsoft.com/l/chat/0/0?users='+encodeURIComponent(em);
/* the tagged frame leads everywhere: thumbnail, popup and handover show what was tagged */
function dvUrl(dv,w,h){ return `https://maps.googleapis.com/maps/api/streetview?size=${w}x${h}&pano=${dv.pano}&heading=${Math.round(dv.heading||0)}&pitch=${Math.round(dv.pitch||0)}&fov=${Math.round(dv.fov||90)}&key=${GMAPS_KEY}`; }
function svUrl(b,w,h){
  const l=S.leads[b.id];
  if(l&&l.door_view&&l.door_view.pano) return dvUrl(l.door_view,w,h);
  return svUrlPlain(b,w,h);
}
function svUrlPlain(b,w,h){
  const c=(window._svCache||{})[b.id];
  if(c) return `https://maps.googleapis.com/maps/api/streetview?size=${w}x${h}&pano=${c.pano}&heading=${Math.round(c.heading)}&fov=90&key=${GMAPS_KEY}`;
  const loc=b.address?encodeURIComponent(b.address):(b.lat+','+b.lng);
  return `https://maps.googleapis.com/maps/api/streetview?size=${w}x${h}&location=${loc}&source=outdoor&radius=80&key=${GMAPS_KEY}`;
}
function resolvePano(b,cb){
  window._svCache=window._svCache||{};
  if(window._svCache[b.id]){cb(window._svCache[b.id]);return}
  if(!(b.lat&&window.google&&google.maps&&google.maps.StreetViewService)){cb(null);return}
  const target=new google.maps.LatLng(b.lat,b.lng);
  /* official Google street imagery only: user photospheres register as outdoor and open inside shops */
  const SRC=google.maps.StreetViewSource;
  const req={location:target,radius:100};
  if(SRC.GOOGLE){req.sources=[SRC.GOOGLE,SRC.OUTDOOR];}else{req.source=SRC.OUTDOOR;}
  new google.maps.StreetViewService().getPanorama(req,(data,status)=>{
    if(status==='OK'&&data&&data.location&&((data.copyright||'').indexOf('Google')>=0||SRC.GOOGLE)){
      const heading=(google.maps.geometry&&google.maps.geometry.spherical)
        ? google.maps.geometry.spherical.computeHeading(data.location.latLng,target) : 0;
      window._svCache[b.id]={pano:data.location.pano,heading:heading,ll:data.location.latLng};
      cb(window._svCache[b.id]);
    } else cb(null);
  });
}
async function toggleCL(pid,val){ await sb.from('people').update({in_contact_list:val}).eq('id',pid); toast(val?'Added to the work list · the Work list stat on the panel opens it':'Removed from the work list'); await refresh(); if(S.sel) openCard(S.sel,true); }
async function dismissP(pid,val){ await sb.from('people').update({dismissed:val}).eq('id',pid); toast(val?'Contact set aside · Search more pulls another':'Contact restored'); await refresh(); }

/* ---------- actions ---------- */
async function createLead(bid){
  const {error}=await sb.from('leads').insert({tenant_id:S.tenant.id, building_id:bid});
  if(error){toast(error.message);return}
  toast('Marked as of interest.'); await refresh(); openCard(bid,true);
}
async function act(kind,bid){
  const it=await queueAct(kind,bid);
  toast({resolve_owner:'Identifying occupant & owner…',
         find_contacts:'Contact search running…'}[kind]||'Running…');
  await refresh(); openCard(bid,true);
  if(it){
    sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null).then(async()=>{
      await loadAll();
      const fin=await sb.from('intents').select('status,result').eq('id',it.id).single();
      if(fin.data&&fin.data.status==='error') toast(fin.data.result||'The check failed.');
      renderPanel(); if(S.sel===bid) openCard(bid,true); if(S.page===bid) openLeadPage(bid,true); if(S.il) openImportList(true);
    });
    pollLead(bid,8);
  }
}
async function bulkFindOwners(){
  const list=tabFiltered(scoped()).filter(b=>{const l=leadOf(b);return !b.excluded_reason&&(!l||!l.owner_name);});
  for(const b of list){ await queueAct('resolve_owner', b.id); }
  toast('Occupant & owner · '+list.length+' buildings running…');
  await refresh();
}
async function bulkFindContacts(){
  const list=tabFiltered(scoped()).filter(b=>{const l2=leadOf(b);return !b.excluded_reason&&l2&&l2.occupant_name&&peopleOf(b).length===0;});
  for(const b of list){ await queueAct('find_contacts', b.id); }
  toast('Contact search · '+list.length+' buildings running…');
  await refresh();
}
async function queueAct(kind,bid){
  let l=leadOf(S.buildings.find(x=>x.id===bid));
  if(!l){ await sb.from('leads').insert({tenant_id:S.tenant.id, building_id:bid}); await loadAll(); l=S.leads[bid]; }
  const it=await intent(kind,{building_id:bid,lead_id:l.id});
  await spend(kind,CR[kind],'lead',l.id);
  await sb.from('leads').update({credits_spent:l.credits_spent+CR[kind]}).eq('id',l.id);
  return it;
}
/* live follow-up: the card refreshes itself every few seconds while the machine works */
function pollLead(bid,left){
  if(left<=0) return;
  setTimeout(async()=>{ await loadAll(); renderPanel(); if(S.sel===bid) openCard(bid,true); if(S.page===bid) openLeadPage(bid,true); if(S.il) openImportList(true); pollLead(bid,left-1); },5000);
}

/* ---------- door check overlay ---------- */
let svFor=null;
function openSV(bid,mode){
  svFor=bid; const b=S.buildings.find(x=>x.id==bid)||S.buildings.find(x=>x.id===bid), l=leadOf(b);
  const vr=document.getElementById('sv-vout');
  if(!document.getElementById('sv-reset')&&vr&&vr.parentElement){
    vr.parentElement.insertAdjacentHTML('beforeend','<button id="sv-reset" class="tagbtn" style="font-size:12px;padding:4px 14px;margin-left:auto" onclick="openSV(svFor)">Reset view</button>');
  }
  const od=document.getElementById('sv-dtypes'); if(od) od.remove();
  document.getElementById('sv-title').textContent='Door check · '+b.name;
  const sva=document.getElementById('sv-addr'); if(sva)sva.textContent=b.address||'';
  /* the verdict strip under the image: three labelled groups, one tap files the lead */
  const dts=(S.tenant&&S.tenant.door_types&&S.tenant.door_types.length)?S.tenant.door_types:['Sliding door','Revolving door','Swing door','Speed gate','Folding door'];
  window._dts=dts;
  const auto=l&&l.door_check==='Automatic door visible';
  const sf=document.getElementById('sv-foot');
  if(sf) sf.innerHTML=
    '<div class="svrow"><span class="svgl">Service lead:</span>'
      +dts.map((t,i)=>`<button class="tagbtn ${auto&&l.door_subtype===t?'on':''}" style="font-size:12px;padding:4px 12px" onclick="tagDoorType(${i})">${esc(t.replace(' door',''))}</button>`).join('')
      +`<button class="tagbtn ${auto&&!l.door_subtype?'on':''}" data-tag="Automatic door visible" style="font-size:12px;padding:4px 12px" onclick="tagDoor(this.dataset.tag)">Automatic · other</button></div>`
    +'<div class="svrow"><span class="svgl">Modernisation:</span>'
      +`<button class="tagbtn ${l&&l.door_check==='Manual door - wood frame'?'on':''}" data-tag="Manual door - wood frame" style="font-size:12px;padding:4px 12px" onclick="tagDoor(this.dataset.tag)">Manual · wood frame</button>`
      +`<button class="tagbtn ${l&&l.door_check==='Manual door - aluminium frame'?'on':''}" data-tag="Manual door - aluminium frame" style="font-size:12px;padding:4px 12px" onclick="tagDoor(this.dataset.tag)">Manual · aluminium</button></div>`
    +'<div class="svrow"><span class="svgl">Other:</span>'
      +`<button class="tagbtn ${l&&l.door_check==='No door visible from the street'?'on':''}" data-tag="No door visible from the street" style="font-size:12px;padding:4px 12px" onclick="tagDoor(this.dataset.tag)">Other door · confirm by call</button>`
      +`<button class="tagbtn ${l&&l.door_check==='Manual door visible'?'on':''}" data-tag="Manual door visible" style="font-size:12px;padding:4px 12px" onclick="tagDoor(this.dataset.tag)">No interest · close</button>`
      +'<button class="txtbtn" style="margin-left:auto" onclick="closeSV()">Close</button></div>';
  const box=document.getElementById('sv-img');
  window._svAlt=null; window._svWant=mode||'out';
  segSV('out'); const vi=document.getElementById('sv-vinn'); if(vi)vi.style.opacity='.55';
  if(b.lat&&window.google&&google.maps&&google.maps.StreetViewPanorama){
    box.innerHTML='';
    const target=new google.maps.LatLng(b.lat,b.lng);
    const mk=(pid,hd,pt,zm)=>{
      const pano=new google.maps.StreetViewPanorama(box,{pano:pid,pov:{heading:hd,pitch:pt||0},zoom:zm==null?0.6:zm,
        addressControl:false,motionTracking:false,fullscreenControl:true});
      window._svPano=pano;
      /* walk the street and the next-door chips follow the pano */
      pano.addListener('position_changed',()=>{
        clearTimeout(window._nbT);
        window._nbT=setTimeout(()=>{const p=pano.getPosition(); if(p)nearBySV(b,p);},700);
      });
      return pano;
    };
    const dv=(mode==='out')?null:(l&&l.door_view);
    if(dv&&dv.pano){
      /* the saved frame: the popup opens on what was tagged */
      const zm=Math.max(0,Math.log(180/Math.max(15,Math.min(120,dv.fov||90)))/Math.LN2);
      mk(dv.pano,dv.heading||0,dv.pitch||0,zm);
      nearBySV(b,target);
      probeInside(box,target,dv.pano,dv.heading||0);
    } else resolvePano(b,(hit)=>{
      if(hit){
        mk(hit.pano,hit.heading,0,0.6);
        nearBySV(b,hit.ll);
        probeInside(box,target,hit.pano,hit.heading);
      } else {
        box.innerHTML=`<img src="${svUrl(b,640,340)}" style="width:100%;height:100%;object-fit:cover">`;
      }
    });
  } else {
    box.innerHTML = b.lat&&GMAPS_KEY
      ? `<img src="${svUrl(b,640,340)}" style="width:100%;height:100%;object-fit:cover">`
      : 'Street View turns on with the Google Maps key.';
  }
  const spin=document.getElementById('sv-spin');
  if(spin) spin.href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+b.lat+','+b.lng;
  document.getElementById('svmodal').classList.add('open');
}
function closeSV(){ document.getElementById('svmodal').classList.remove('open'); svFor=null; const n=document.getElementById('sv-near'); if(n)n.innerHTML=''; }
/* look inside: an interior photosphere, where one exists, backs up the street view: elevators, lobbies, the door from within */
function probeInside(box,target,outPano,outHeading){
  new google.maps.StreetViewService().getPanorama({location:target,radius:60},(d2,s2)=>{
    if(s2==='OK'&&d2&&d2.location&&d2.location.pano!==outPano&&(d2.copyright||'').indexOf('Google')<0){
      window._svAlt={box:box,out:{pano:outPano,heading:outHeading},inn:{pano:d2.location.pano},cur:'out'};
      const vi=document.getElementById('sv-vinn'); if(vi)vi.style.opacity='1';
      if(window._svWant==='inn') flipSV();
    } else if(window._svWant==='inn'){
      toast('Interior view unavailable here.');
    }
  });
}
function segSV(mode){
  const o=document.getElementById('sv-vout'), i=document.getElementById('sv-vinn');
  if(o)o.classList.toggle('on',mode==='out');
  if(i)i.classList.toggle('on',mode==='inn');
}
function svView(mode){
  const a=window._svAlt;
  if(mode==='inn'&&!a){ toast('Interior view unavailable here.'); return; }
  if(a&&a.cur!==mode) flipSV(); else segSV(mode);
}
function flipSV(){
  const a=window._svAlt; if(!a) return;
  a.cur=a.cur==='inn'?'out':'inn';
  if(a.cur==='inn'){
    window._svPano=new google.maps.StreetViewPanorama(a.box,{pano:a.inn.pano,pov:{heading:0,pitch:0},zoom:0.4,addressControl:false,motionTracking:false,fullscreenControl:true});
  }else{
    window._svPano=new google.maps.StreetViewPanorama(a.box,{pano:a.out.pano,pov:{heading:a.out.heading,pitch:0},zoom:0.6,addressControl:false,motionTracking:false,fullscreenControl:true});
  }
  segSV(a.cur);
}
/* spotted next door: Places names the businesses around the pano, one tap imports the one you saw */
async function nearBySV(b,ll){
  const box=document.getElementById('sv-near'); if(!box||!GMAPS_KEY) return;
  box.innerHTML='';
  try{
    const r=await fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GMAPS_KEY,
        'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.primaryTypeDisplayName'},
      body:JSON.stringify({maxResultCount:6,locationRestriction:{circle:{center:{latitude:ll.lat(),longitude:ll.lng()},radius:45}}})});
    const j=await r.json();
    const have=new Set(S.buildings.map(x=>x.place_id));
    const ig=window._nbIg||new Set();
    const near=(j.places||[]).filter(p=>p.id!==b.place_id&&!have.has(p.id)&&!ig.has(p.id)&&p.displayName).slice(0,4);
    if(!near.length) return;
    box.innerHTML='<span style="font-size:12px;color:var(--wc-text-2)">Next door here:</span>'+near.map(p=>{
      const nm=encodeURIComponent(p.displayName.text), ad=encodeURIComponent(p.formattedAddress||'');
      const typ=p.primaryTypeDisplayName?' · '+esc(p.primaryTypeDisplayName.text):'';
      return `<span class="nbw"><button class="tagbtn" style="font-size:12px;padding:3px 10px" onclick="addSpotted('${nm}','${ad}','${p.id}',this)">+ ${esc(p.displayName.text)}${typ}</button><button class="nbx" title="Ignore this one" onclick="nbIgnore('${p.id}')">×</button></span>`;
    }).join('');
  }catch(e){}
}
function nbIgnore(pid){
  (window._nbIg=window._nbIg||new Set()).add(pid);
  const b=S.buildings.find(x=>x.id===svFor);
  if(b){ const c=(window._svCache||{})[b.id]; nearBySV(b, c&&c.ll ? c.ll : new google.maps.LatLng(b.lat,b.lng)); }
}
async function addSpotted(nmEnc,adEnc,pid,btn){
  const name=decodeURIComponent(nmEnc), addr=decodeURIComponent(adEnc);
  if(btn){btn.disabled=true;btn.textContent='Adding…';}
  const it=await intent('import',{query:name+', '+(addr||CITY+', '+CITIES[CITY].country),vertical:'imported',country:CITIES[CITY].country});
  if(!it){toast('Import failed.');return}
  const r=await sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null);
  await spend('import',CR.import,'intent',it.id,name.slice(0,80));
  await loadAll(); renderPins(); renderTabs(); renderVerts();
  const nb=S.buildings.find(x=>x.place_id===pid)||S.buildings.find(x=>x.name.toLowerCase()===name.toLowerCase());
  if(nb){
    openCard(nb.id,true);
    openSV(nb.id);
    toast(name+' added · 1 credit');
  } else {
    toast(r&&r.data&&r.data.ok?name+' added · 1 credit':name+': zero matches');
    if(btn){btn.textContent='Added ✓';}
  }
}
async function tagDoorType(i){
  const t=(window._dts||[])[i]; if(!t||!svFor) return;
  window._doorSub=t;
  await tagDoor('Automatic door visible');
}
async function tagDoor(tag){
  try{
    const bid=svFor;
    const b=S.buildings.find(x=>x.id===bid);
    if(!b){ toast('Pick a building first.'); return; }
    let l=leadOf(b);
    if(!l){
      const r=await sb.from('leads').insert({tenant_id:S.tenant.id, building_id:bid});
      if(r.error){ toast('Door check failed: '+r.error.message); return; }
      await loadAll(); l=S.leads[bid];
    }
    /* the frame of record: pano, heading, pitch and zoom at the click, so the caller sees what was tagged */
    let dv=null;
    try{
      const p=window._svPano;
      if(p&&p.getPano&&p.getPano()){
        const pov=p.getPov()||{};
        const z=(p.getZoom&&p.getZoom())||1;
        dv={pano:p.getPano(),heading:Math.round(pov.heading||0),pitch:Math.round(pov.pitch||0),fov:Math.max(15,Math.min(120,Math.round(180/Math.pow(2,z))))};
      }
    }catch(_){}
    const u=await sb.from('leads').update({door_check:tag, door_view:dv||l.door_view||null, door_subtype:(tag==='Automatic door visible'?(window._doorSub||null):null), door_check_at:new Date().toISOString(), credits_spent:(l.credits_spent||0)+CR.door_check}).eq('id',l.id);
    window._doorSub=null;
    if(u.error){ toast('Door check failed: '+u.error.message); return; }
    await sb.from('intents').update({status:'done',result:tag,processed_by:'app',processed_at:new Date().toISOString()}).eq('kind','door_check').eq('status','pending').eq('payload->>lead_id',l.id);
    await spend('door_check',CR.door_check,'lead',l.id,tag);
    if(tag==='Manual door visible'){
      await sb.from('buildings').update({excluded_reason:'out_of_scope'}).eq('id',bid);
      toast('Closed · moved to Excluded.');
    } else {
      if(b.excluded_reason==='out_of_scope') await sb.from('buildings').update({excluded_reason:null}).eq('id',bid);
      toast(tag==='Automatic door visible'?'Automatic door · service lead'
        :MODERNISE(tag)?'Frame door · modernisation lead'
        :'Saved · confirm by call');
    }
    setTimeout(async()=>{ closeSV(); await refresh(); openCard(bid,true); }, 900);
  }catch(e){ toast('Door check failed: '+e.message); }
}

/* pages continue in app2.js */
document.write('<script src="app2.js"><\/script><script src="app3.js"><\/script>');
