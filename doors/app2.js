/* ATLAS DOORS — pages: contacts, work list, imported file, records. Loads after app.js. */
/* ---------- contact list + person card ---------- */
function clRows(){
  const rows=[];
  S.buildings.forEach(b=>peopleOf(b).forEach(p=>{ if(p.in_contact_list) rows.push([p,b]); }));
  return rows;
}
function openCL(){ openWorkList(); }
function openCLModal(){
  const rows=clRows();
  document.getElementById('cl-sub').textContent=rows.length+' contacts selected for outreach';
  document.getElementById('cl-rows').innerHTML=rows.length?rows.map(([p,b])=>`
    <div class="prow"><div>
      <div class="pn" style="cursor:pointer;color:var(--wc-blue-d50)" onclick="openPerson('${p.id}')">${esc(p.full_name)} ${confChip(p)}</div>
      <div class="pt">${esc(p.title||'')} · ${esc(b.name)}</div>
      ${p.email?`<div class="pe">${esc(p.email)} <span class="estat ${p.email_status}" style="cursor:pointer" title="The proof behind this verdict" onclick="openProof('${p.id}');event.stopPropagation()">${estLabel(p.email_status)}</span></div>`:'<div class="pe" style="color:var(--wc-text-3)">No email yet</div>'}
    </div><div class="right">
      ${p.email&&p.email_status!=='valid'?`<button class="clbtn" onclick="verifyOneCL('${b.id}')">Verify · 1 cr</button>`:''}
      ${p.email?'':`<button class="clbtn" onclick="enrichOneCL('${b.id}')">Enrich · ${CR.find_contacts} cr</button>`}
      <button class="clbtn" onclick="toggleCL('${p.id}',false);openCL()">Remove</button>
    </div></div>`).join('')
    :'<div class="empty">The contact list is empty. Add people from a building card.</div>';
  const vb=document.getElementById('cl-verify');
  const n=rows.filter(([p])=>p.email&&p.email_status!=='valid').length;
  vb.innerHTML='Verify all emails · '+n+' <b>'+n+' cr</b>'; vb.disabled=n===0;
  document.getElementById('clmodal').classList.add('open');
}
async function verifyOneCL(bid){ await queueAct('check_email',bid); toast('Verification running…'); openCL(); }
async function enrichOneCL(bid){ await queueAct('find_contacts',bid); toast('Enrichment running…'); openCL(); }
async function verifyAllCL(){
  const rows=clRows().filter(([p])=>p.email&&p.email_status!=='valid');
  const seen=new Set();
  for(const [p,b] of rows){ if(seen.has(b.id)) continue; seen.add(b.id); await queueAct('check_email',b.id); }
  toast('Verifying '+rows.length+' emails…');
  await loadAll(); openCL();
}
function closeCL(){ document.getElementById('clmodal').classList.remove('open'); }
function personById(pid){ for(const b of S.buildings){ const p=peopleOf(b).find(x=>x.id===pid); if(p) return [p,b]; } return [null,null]; }
function openPerson(pid){ closePerson(); closeCL(); openContactPage(pid); }
function closePerson(){ document.getElementById('pmodal').classList.remove('open'); }
/* proof popup: the chip is a claim, this is its evidence — who found the person, who checked the email, when */
function openProof(pid){
  const [p,b]=personById(pid); if(!p) return;
  document.getElementById('pm-name').textContent='Proof · '+p.full_name;
  const kv=(l,v)=>'<div class="kv"><div class="l">'+l+'</div><div class="v">'+v+'</div></div>';
  const isSample=(p.source||'').indexOf('sample')===0;
  document.getElementById('pm-body').innerHTML=
    kv('Verdict','<span class="estat '+p.email_status+'">'+estLabel(p.email_status)+'</span>')+
    kv('Found by',esc(p.source||'unrecorded')+(p.source_ref?' · '+(/^https?:/.test(p.source_ref)?'<a href="'+esc(p.source_ref)+'" target="_blank" rel="noopener">'+esc(p.source_ref.replace(/^https?:\/\//,'').slice(0,46))+'</a>':esc(p.source_ref)):''))+
    kv('Email check',p.verifier?esc(p.verifier)+' · '+String(p.verified_at||'').slice(0,10):'Unchecked')+
    kv('Added',String(p.created_at||'').slice(0,10))+
    kv('Building',esc(b.name))+
    (isSample?'<div class="callout">Sample data from the first build.</div>':'');
  const btn=document.getElementById('pm-enrich');
  btn.style.display='';
  btn.textContent='Re-verify this email · 1 cr';
  btn.onclick=async()=>{ await queueAct('check_email', b.id); toast('Verification running…'); closePerson(); };
  document.getElementById('pmodal').classList.add('open');
}

/* ---------- import addresses ---------- */
function openImport(){
  const sel=document.getElementById('im-vert');
  sel.innerHTML=S.verts.map(v=>`<option value="${v.slug}" ${v.slug==='imported'?'selected':''}>${v.slug==='imported'?'Mixed file · DOORS classifies each row':esc(v.label)}</option>`).join('');
  document.getElementById('immodal').classList.add('open');
}
function closeImport(){ document.getElementById('immodal').classList.remove('open'); }
async function runImport(){
  const lines=document.getElementById('im-lines').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,50);
  if(!lines.length){ toast('Paste at least one address.'); return; }
  const vert=document.getElementById('im-vert').value;
  const ibEl=document.getElementById('im-ib'); const ib=!!(ibEl&&ibEl.checked);
  const btn=document.getElementById('im-run'); btn.disabled=true;
  let ok=0, miss=0;
  for(let i=0;i<lines.length;i++){
    btn.textContent='Resolving '+(i+1)+' of '+lines.length+'…';
    const payload={query:lines[i],vertical:vert,country:CITIES[CITY].country}; if(ib)payload.mark='under_contract';
    const it=await intent('import',payload);
    if(!it){ miss++; continue; }
    const r=await sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null);
    if(r&&r.data&&r.data.ok) ok++; else miss++;
    await spend('import',CR.import,'intent',it.id,lines[i].slice(0,80));
  }
  btn.disabled=false; btn.textContent='Find these addresses';
  closeImport();
  if(ib){ if(ibEl)ibEl.checked=false; toast('Installed base loaded · '+ok+' under contract · excluded'+(miss?' · '+miss+' without a match':'')); }
  else toast('Import done · '+ok+' added'+(miss?' · '+miss+' without a match':''));
  if(vert!=='all'&&!ib) S.vert=vert;
  await refresh();
  if(!ib) openImportList();
}

/* ---------- sources ---------- */
const PUR={building:'Building discovery',owner:'Owner sources',people:'Resolution engines · people at the company',imagery:'Door imagery'};
const SST={wired:['Wired','ok'],candidate:['Candidate','warn'],rejected:['Off','mut']};
async function openSources(){
  const {data}=await sb.from('sources').select('*').order('label');
  const groups={};
  (data||[]).forEach(s=>{(groups[s.purpose||'owner']=groups[s.purpose||'owner']||[]).push(s)});
  document.getElementById('src-rows').innerHTML=['building','owner','people','imagery'].filter(k=>groups[k]).map(k=>`
    <div class="sec"><div class="sl">${PUR[k]}</div>
    ${groups[k].map(s=>{const [lbl,cls]=SST[s.status]||SST.candidate;return `
      <div class="prow"><div>
        <div class="pn">${esc(s.label)}</div>
        <div class="pt">${esc(s.kind||'')} · ${esc(s.country==='all'?'all countries':(s.country||''))}</div>
        ${s.notes?`<div class="pt">${esc(s.notes)}</div>`:''}
      </div><div class="right"><button class="clbtn ${s.status==='wired'?'in':''}" onclick="cycleSource('${s.slug}','${s.status}')"><span class="tagp ${cls}" style="padding:1px 7px">${lbl}</span></button></div></div>`}).join('')}
    </div>`).join('')
    ||'<div class="empty">The source inventory loads after the research run.</div>';
  document.getElementById('srcmodal').classList.add('open');
}
async function cycleSource(slug,cur){
  const next={wired:'rejected',rejected:'candidate',candidate:'wired'}[cur]||'wired';
  await sb.from('sources').update({status:next}).eq('slug',slug);
  openSources();
}
function closeSources(){ document.getElementById('srcmodal').classList.remove('open'); }
async function scanView(){
  if(S.vert==='all'){ toast('Pick a category first.'); return; }
  /* the scan harvests what the map shows: pan or zoom anywhere, then Scan view */
  let bounds=AREASOF()[S.area], label=S.area;
  if(window._gmap&&window._gmap.getBounds){
    const gb=window._gmap.getBounds();
    if(gb){const sw=gb.getSouthWest(),ne=gb.getNorthEast(); bounds=[sw.lat(),sw.lng(),ne.lat(),ne.lng()]; label='Map view · '+CITY;}
  }
  S.mode='scan'; S.tab='all';
  const {data,error}=await sb.from('scans').insert({tenant_id:S.tenant.id,vertical:S.vert,bounds:{area:label,box:bounds},tiles:8}).select().single();
  if(error){toast(error.message);return}
  const it=await intent('scan',{scan_id:data.id,vertical:S.vert,bounds,country:CITIES[CITY].country});
  await spend('scan',CR.scan,'scan',data.id);
  toast('Scanning this view · 8 tiles…');
  if(it){
    const r=await sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(e=>({error:e}));
    if(r&&r.data&&r.data.ok) toast('Scan done · '+(r.data.found||0)+' buildings');
    else toast('Scan queued.');
  }
  await refresh();
}
function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.style.display='block'; clearTimeout(t._h); t._h=setTimeout(()=>t.style.display='none',3500); }

/* ---------- Save lead to Activation ---------- */
let ibFor=null;
function openIB(bid){
  ibFor=bid; const b=S.buildings.find(x=>x.id===bid), l=leadOf(b), ppl=peopleOf(b);
  const ih=document.querySelector('#ibmodal h3'); if(ih) ih.textContent='Save lead to Activation';
  document.getElementById('ib-name').value=b.name;
  document.getElementById('ib-co').value=l.occupant_name||l.owner_name||'';
  document.getElementById('ib-addr').value=(b.address||'')+', '+CITY;
  document.getElementById('ib-ct').value=ppl[0]?ppl[0].full_name:'';
  document.getElementById('ibmodal').classList.add('open');
}
function closeIB(){ document.getElementById('ibmodal').classList.remove('open'); }
async function confirmIB(){
  const b=S.buildings.find(x=>x.id===ibFor), l=leadOf(b);
  const siteId='SITE-'+b.id.slice(0,8).toUpperCase();
  await sb.from('leads').update({state:'handed_over',atlas_site_id:siteId}).eq('id',l.id);
  const it=await intent('move_to_ib',{lead_id:l.id,site_name:document.getElementById('ib-name').value,company:document.getElementById('ib-co').value,door_view:l.door_view||null,door_image:(l.door_view&&l.door_view.pano)?dvUrl(l.door_view,640,400):svUrl(b,640,400)});
  if(it) sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null);
  closeIB(); toast('Lead saved · site '+siteId+' created');
  await refresh(); openCard(ibFor,true);
}

/* ---------- map ---------- */
function drawBase(){
  const cv=document.getElementById('drawnmap'), st=cv.parentElement;
  cv.width=st.clientWidth; cv.height=st.clientHeight;
  const x=cv.getContext('2d');
  x.fillStyle='#f2f0e9'; x.fillRect(0,0,cv.width,cv.height);
  // water
  x.fillStyle='#bfd8e8'; x.beginPath();
  x.moveTo(0,cv.height*.62); x.bezierCurveTo(cv.width*.3,cv.height*.52,cv.width*.55,cv.height*.72,cv.width,cv.height*.60);
  x.lineTo(cv.width,cv.height*.70); x.bezierCurveTo(cv.width*.55,cv.height*.82,cv.width*.3,cv.height*.62,0,cv.height*.72);
  x.closePath(); x.fill();
  // parks
  x.fillStyle='#d9e8d2';
  [[.12,.2,70],[.82,.25,90],[.7,.85,80],[.25,.88,60]].forEach(([a,b,r])=>{x.beginPath();x.ellipse(cv.width*a,cv.height*b,r,r*.62,0,0,7);x.fill();});
  // roads
  x.strokeStyle='#ffffff'; x.lineWidth=7; x.lineCap='round';
  const rd=[[.05,.3,.95,.22],[.1,.75,.9,.5],[.45,.05,.55,.95],[.2,.1,.35,.9],[.7,.1,.8,.95],[.05,.55,.98,.78]];
  rd.forEach(([a,b,c,d])=>{x.beginPath();x.moveTo(cv.width*a,cv.height*b);x.lineTo(cv.width*c,cv.height*d);x.stroke();});
  x.strokeStyle='#e8e4da'; x.lineWidth=2.5;
  for(let i=0;i<22;i++){x.beginPath();x.moveTo(Math.random()*cv.width,Math.random()*cv.height);x.lineTo(Math.random()*cv.width,Math.random()*cv.height);x.stroke();}
  if(GMAPS_KEY){ document.getElementById('mapnote').style.display='none'; loadGoogle(); }
}
function project(lat,lng){
  const [s,w,n,e]=AREASOF()[S.area]; const st=document.querySelector('.stage');
  return { x:(lng-w)/(e-w)*st.clientWidth, y:(1-(lat-s)/(n-s))*st.clientHeight };
}
function pinEl(b){
  const stt=statusOf(b), cls={candidate:'D',confirmed:'lead',withcontact:'B',excluded:'x',handed:'ibp'}[stt];
  const el=document.createElement('div');
  el.className='pin '+(b.chain_key&&chainGroups(scoped())[b.chain_key]?'chain':cls)+(S.sel===b.id?' sel':'');
  el.innerHTML='<i>'+pinIcon(b.vertical)+'</i>';
  el.title=b.name;
  el.onclick=(e)=>{e.stopPropagation();openCard(b.id)};
  return el;
}
/* dense views collapse into cluster badges: the dominant category's icon plus a count; a tap zooms in */
function clusterEl(ents){
  const counts={}; ents.forEach(b=>counts[b.vertical]=(counts[b.vertical]||0)+1);
  const top=Object.keys(counts).sort((x,y)=>counts[y]-counts[x])[0];
  const el=document.createElement('div');
  el.className='pinc';
  el.innerHTML='<i>'+pinIcon(top)+'</i><b>'+ents.length+'</b>';
  el.title=ents.length+' buildings · zoom in';
  return el;
}
/* pins ride the map: each one is an overlay anchored to its coordinates, so panning carries them along */
function renderPins(){
  (window._pinOvs||[]).forEach(o=>o.setMap(null)); window._pinOvs=[];
  document.querySelectorAll('.stage>.pin').forEach(p=>p.remove());
  const list=tabFiltered(scoped()).filter(b=>b.lat!=null);
  if(window._gmap&&window.google&&google.maps&&google.maps.OverlayView){
    /* grid clustering in geographic space, cell ≈ 56 px at the current zoom */
    const z=window._gmap.getZoom()||14;
    const degLng=(56*360)/(256*Math.pow(2,z));
    const lat0=list.length?list[0].lat:52;
    const degLat=degLng*Math.cos(lat0*Math.PI/180);
    const cells={};
    list.forEach(b=>{
      if(b.id===S.sel){ cells['sel_'+b.id]=[b]; return; }
      const k=Math.floor(b.lng/degLng)+'_'+Math.floor(b.lat/degLat);
      (cells[k]=cells[k]||[]).push(b);
    });
    Object.values(cells).forEach(ents=>{
      const one=ents.length===1;
      const la=ents.reduce((a3,b3)=>a3+b3.lat,0)/ents.length, ln=ents.reduce((a3,b3)=>a3+b3.lng,0)/ents.length;
      const ov=new google.maps.OverlayView();
      ov.onAdd=function(){
        this.el=one?pinEl(ents[0]):clusterEl(ents);
        if(!one){ this.el.onclick=function(e){ e.stopPropagation(); window._gmap.setCenter({lat:la,lng:ln}); window._gmap.setZoom((window._gmap.getZoom()||14)+2); }; }
        this.el.style.position='absolute';
        this.getPanes().overlayMouseTarget.appendChild(this.el);
      };
      ov.draw=function(){ const pr=this.getProjection(); if(!pr||!this.el) return;
        const p=pr.fromLatLngToDivPixel(new google.maps.LatLng(la,ln));
        if(p){ this.el.style.left=p.x+'px'; this.el.style.top=p.y+'px'; } };
      ov.onRemove=function(){ if(this.el){ this.el.remove(); this.el=null; } };
      ov.setMap(window._gmap);
      window._pinOvs.push(ov);
    });
    /* handed-over sites stay on the map as installed-base pins; the panel counts them out */
    S.buildings.filter(b=>inCountry(b)&&b.lat!=null&&handedB(b)).forEach(b=>{
      const ov=new google.maps.OverlayView();
      ov.onAdd=function(){ this.el=pinEl(b); this.el.style.position='absolute'; this.getPanes().overlayMouseTarget.appendChild(this.el); };
      ov.draw=function(){ const pr=this.getProjection(); if(!pr||!this.el) return;
        const p=pr.fromLatLngToDivPixel(new google.maps.LatLng(b.lat,b.lng));
        if(p){ this.el.style.left=p.x+'px'; this.el.style.top=p.y+'px'; } };
      ov.onRemove=function(){ if(this.el){ this.el.remove(); this.el=null; } };
      ov.setMap(window._gmap);
      window._pinOvs.push(ov);
    });
    return;
  }
  const st=document.querySelector('.stage');
  list.concat(S.buildings.filter(b=>inCountry(b)&&b.lat!=null&&handedB(b))).forEach(b=>{
    const {x,y}=project(b.lat,b.lng);
    if(x<0||y<0||x>st.clientWidth||y>st.clientHeight) return;
    const el=pinEl(b);
    el.style.left=x+'px'; el.style.top=y+'px';
    st.appendChild(el);
  });
}
function loadGoogle(){
  /* the Maps script loads once; a second load would rebuild the map and throw away the current view */
  if(window._gmap||window._gmapsReq) return;
  window._gmapsReq=1;
  const s=document.createElement('script');
  s.src='https://maps.googleapis.com/maps/api/js?key='+GMAPS_KEY+'&libraries=geometry&loading=async&callback=gmReady';
  document.head.appendChild(s);
}
window.gmReady=function(){
  const [s,w,n,e]=AREASOF()[S.area];
  const m=new google.maps.Map(document.getElementById('map'),{center:{lat:(s+n)/2,lng:(w+e)/2},zoom:14,disableDefaultUI:true,zoomControl:true,
    styles:[{featureType:'poi',stylers:[{visibility:'off'}]},{featureType:'transit',stylers:[{visibility:'off'}]}]});
  document.getElementById('drawnmap').style.display='none';
  window._gmap=m;
  m.addListener('zoom_changed',()=>{ clearTimeout(window._zcT); window._zcT=setTimeout(renderPins,150); });
  renderPins();
};
/* the search box works like Google: live place suggestions, one click flies the map there */
function applyPlace(p){
  let ctry=''; (p.addressComponents||[]).forEach(c=>{ if((c.types||[]).indexOf('country')>=0) ctry=c.longText||c.shortText||''; });
  const name=(p.displayName&&p.displayName.text)||'Map view';
  const lat=p.location.latitude, lng=p.location.longitude;
  let box=[lat-0.02,lng-0.02,lat+0.02,lng+0.02];
  if(p.viewport&&p.viewport.low) box=[p.viewport.low.latitude,p.viewport.low.longitude,p.viewport.high.latitude,p.viewport.high.longitude];
  CITIES[name]={country:ctry||CITIES[CITY].country, areas:{'Map view':box}};
  CITY=name; S.area='Map view'; S.sel=null; S.brand=''; S.subtype=''; S.q='';
  /* a fresh place search resets the category to the full list; a typed category ('hotels leiden') keeps it */
  if(!window._keepVert){ S.vert='all'; S.showVerts=true; }
  window._keepVert=false;
  const qi=document.getElementById('q'); if(qi) qi.value='';
  const qs=document.getElementById('qsug'); if(qs){qs.style.display='none';qs.innerHTML='';}
  const cc=document.getElementById('citychip'); if(cc)cc.firstChild.textContent=name+' ';
  const cn=document.getElementById('ctrychip'); if(cn)cn.firstChild.textContent=CITIES[name].country+' ';
  closeCard();
  if(window._gmap){
    /* the zoom comes from the place's own viewport, one level out from the tight fit;
       the town-centre anchor sits in the visible middle, past the left panel */
    const stage=document.querySelector('.stage');
    const mw=(stage&&stage.clientWidth)||1200, mh=(stage&&stage.clientHeight)||700;
    const latS=Math.max(0.004,box[2]-box[0]), lngS=Math.max(0.004,box[3]-box[1]);
    const cosL=Math.max(0.2,Math.cos(lat*Math.PI/180));
    const zfit=Math.floor(Math.min(Math.log2(mw*360/(256*lngS)),Math.log2(mh*360*cosL/(256*latS))));
    window._gmap.setZoom(Math.max(3,Math.min(17,zfit-1)));
    window._gmap.setCenter({lat:lat,lng:lng});
    const pw=(document.querySelector('.panel')||{}).offsetWidth||440;
    window._gmap.panBy(-Math.round(pw/2),0);
  }
  drawBase(); render();
  toast(name+' · '+CITIES[name].country+' — Scan view harvests this area.');
}
/* smart queries: a category word plus a place in one line — 'pharmacies lyon', 'apotheek den haag', 'hotels leiden' */
const VSYN={
  pharmacies:['pharmacy','pharmacies','apotheek','apotheken','pharmacie','apotek','chemist','chemists','drogist','drogisterij'],
  hospitals:['hospital','hospitals','ziekenhuis','ziekenhuizen','hopital','hôpital','sjukhus'],
  clinics:['clinic','clinics','kliniek','huisarts','huisartsen','gp'],
  hotels:['hotel','hotels','hotell'],
  supermarkets:['supermarket','supermarkets','supermarkt','supermarkten','supermarché','grocery','groceries'],
  schools:['school','schools','scholen','école','ecoles','skola'],
  universities:['university','universities','universiteit','université'],
  gyms:['gym','gyms','sportschool','fitness'],
  banks:['bank','banks','banken'],
  offices:['office','offices','kantoor','kantoren'],
  logistics:['warehouse','warehouses','logistics','magazijn'],
  car_dealers:['dealership','dealerships','car dealer','autodealer'],
  elder_care:['care home','care homes','elder care','verzorgingshuis','woonzorg'],
  shopping_centres:['mall','malls','shopping centre','shopping center','winkelcentrum'],
  transport:['station','stations'],
  government:['town hall','city hall','gemeente']
};
function matchVert(q){
  const ql=' '+q.toLowerCase().replace(/[,]/g,' ').replace(/\s+/g,' ').trim()+' ';
  let best=null;
  S.verts.forEach(v=>{
    if(v.slug==='imported') return;
    const words=[v.label.toLowerCase()].concat(VSYN[v.slug]||[]);
    words.forEach(w=>{ if(ql.indexOf(' '+w+' ')>=0&&(!best||w.length>best.w.length)) best={slug:v.slug,w:w}; });
  });
  return best;
}
async function goPlace(q){
  q=(q||'').trim(); if(!q) return;
  if(!GMAPS_KEY){ toast('Place search turns on with the Google Maps key.'); return; }
  const m=matchVert(q);
  window._keepVert=!!m;
  let placeQ=q;
  if(m){
    placeQ=(' '+q.toLowerCase().replace(/[,]/g,' ').replace(/\s+/g,' ')+' ').replace(' '+m.w+' ',' ').trim();
    S.vert=m.slug; S.subtype=''; S.brand='';
    if(!placeQ){ render(); toast(vlabel(m.slug)+' selected · Scan view harvests this area.'); return; }
  }
  toast('Locating '+placeQ+'…');
  try{
    const r=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GMAPS_KEY,
        'X-Goog-FieldMask':'places.id,places.displayName,places.location,places.viewport,places.addressComponents'},
      body:JSON.stringify({textQuery:placeQ,pageSize:1})});
    const j=await r.json(); const p=(j.places||[])[0];
    if(p&&p.location){ applyPlace(p); if(m) toast(CITY+' · '+vlabel(m.slug)+' — Scan view harvests them here.'); }
    else toast('Zero places match "'+placeQ+'".');
  }catch(e){ toast('Place search failed: '+e.message); }
}
let _qsT=null;
/* arrow keys walk the suggestion list; Enter picks the lit row */
function qKey(e){
  const box=document.getElementById('qsug');
  const open=box&&box.style.display==='block'&&(window._qsugs||[]).length;
  if(e.key==='Escape'){ if(box){box.style.display='none';box.innerHTML='';} window._qsel=-1; return; }
  if(e.key==='Enter'){
    if(open&&window._qsel>=0){ e.preventDefault(); pickPlace(window._qsel); }
    else goPlace(e.target.value);
    return;
  }
  if(!open) return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const n=(window._qsugs||[]).length;
    window._qsel=((window._qsel==null?-1:window._qsel)+(e.key==='ArrowDown'?1:-1)+n)%n;
    box.querySelectorAll('.qrow').forEach((r,i)=>r.classList.toggle('on',i===window._qsel));
  }
}
function qSuggest(q){
  clearTimeout(_qsT);
  const box=document.getElementById('qsug'); if(!box) return;
  q=(q||'').trim();
  if(q.length<3||!GMAPS_KEY){ box.style.display='none'; box.innerHTML=''; return; }
  _qsT=setTimeout(async()=>{
    try{
      const r=await fetch('https://places.googleapis.com/v1/places:autocomplete',{method:'POST',
        headers:{'Content-Type':'application/json','X-Goog-Api-Key':GMAPS_KEY},
        body:JSON.stringify({input:q})});
      const j=await r.json();
      const sugs=(j.suggestions||[]).map(x=>x.placePrediction).filter(Boolean).slice(0,5);
      if(!sugs.length){ box.style.display='none'; box.innerHTML=''; return; }
      window._qsugs=sugs;
      box.innerHTML=sugs.map((p,i)=>`<div class="qrow" onmousedown="pickPlace(${i})"><b>${esc((p.structuredFormat&&p.structuredFormat.mainText&&p.structuredFormat.mainText.text)||(p.text&&p.text.text)||'')}</b><span>${esc((p.structuredFormat&&p.structuredFormat.secondaryText&&p.structuredFormat.secondaryText.text)||'')}</span></div>`).join('');
      box.style.display='block'; window._qsel=-1;
    }catch(e){ box.style.display='none'; }
  },280);
}
function pickPlace(i){
  const p=(window._qsugs||[])[i]; if(!p) return;
  const box=document.getElementById('qsug'); if(box){box.style.display='none';box.innerHTML='';}
  goPlaceId(p.placeId);
}
async function goPlaceId(pid){
  try{
    const r=await fetch('https://places.googleapis.com/v1/places/'+pid,{headers:{'X-Goog-Api-Key':GMAPS_KEY,'X-Goog-FieldMask':'id,displayName,location,viewport,addressComponents'}});
    const p=await r.json();
    if(p&&p.location) applyPlace(p); else toast('Place lookup failed.');
  }catch(e){ toast('Place lookup failed: '+e.message); }
}
function cycleCity(){
  const ks=Object.keys(CITIES); CITY=ks[(ks.indexOf(CITY)+1)%ks.length];
  S.area=Object.keys(AREASOF())[0]; S.sel=null; S.brand=''; closeCard();
  const cc=document.getElementById('citychip'); if(cc)cc.firstChild.textContent=CITY+' ';
  const cn=document.getElementById('ctrychip'); if(cn)cn.firstChild.textContent=CITIES[CITY].country+' ';
  if(window._gmap){const [s,w,n,e]=AREASOF()[S.area];window._gmap.setCenter({lat:(s+n)/2,lng:(w+e)/2});}
  drawBase(); render();
}
function cycleArea(){
  const ks=Object.keys(AREASOF());S.area=ks[(ks.indexOf(S.area)+1)%ks.length];
  if(window._gmap){const [s,w,n,e]=AREASOF()[S.area];window._gmap.setCenter({lat:(s+n)/2,lng:(w+e)/2});}
  drawBase();render();
}
window.addEventListener('resize',()=>{drawBase();renderPins()});
/* a pano sweep that ends outside the frame keeps the popup open: the backdrop closes only when the press started on it */
document.querySelectorAll('.modal-bg').forEach(m=>{
  m.addEventListener('mousedown',e=>{ m._downSelf=(e.target===m); });
  m.addEventListener('click',e=>{ if(e.target===m&&m._downSelf){ m.classList.remove('open'); if(m.id==='svmodal') svFor=null; } m._downSelf=false; });
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const om=document.querySelectorAll('.modal-bg.open'); if(om.length){ om.forEach(m=>{ m.classList.remove('open'); if(m.id==='svmodal') svFor=null; }); } else if(S.cpage){ closeContactPage(); } else if(S.page){ closeLeadPage(); } else if(S.il){ closeImportList(); } else if(S.wl){ closeWorkList(); } } });

function copyPitch(){ const p=window._pitch; if(!p) return; navigator.clipboard.writeText(p.subject+'\n\n'+p.body).then(()=>toast('Pitch copied.')).catch(()=>toast('The browser refused the copy.')); }
/* plug in a source: lands as a candidate in the inventory */
async function addSource(){
  const el=document.getElementById('src-new-label'); const label=(el&&el.value||'').trim();
  if(!label){ toast('Name the source first.'); return; }
  const purpose=(document.getElementById('src-new-purpose')||{}).value||'owner';
  const slug='custom_'+label.toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,40)+'_'+Date.now().toString(36);
  const {error}=await sb.from('sources').insert({slug:slug,label:label,kind:'custom',country:CITIES[CITY].country,links:'',status:'candidate',purpose:purpose,notes:'Plugged in from the app'});
  if(error){ toast(error.message); return; }
  el.value=''; toast(label+' · added as a candidate source.');
  openSources();
}
/* ---------- the work list: every lead in play, with its pitch, contacts and engagement status ---------- */
function closeWorkList(){ S.wl=false; const lp=document.getElementById('leadpage'); if(lp) lp.classList.remove('open'); renderTabs(); }
function openWorkList(silent){
  S.wl=true; S.il=false; S.page=null; S.cpage=null; closePerson();
  document.getElementById('clmodal').classList.remove('open');
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const rows=[];
  S.buildings.forEach(b=>{ const l=leadOf(b); if(!l) return; const ppl=peopleOf(b).filter(p=>p.in_contact_list&&!p.dismissed); const st=l.engagement||'backlog'; if(ppl.length||st!=='backlog') rows.push([b,l,ppl]); });
  const ORD={backlog:0,started:1,failed:2,success:3};
  rows.sort((x,y)=>(ORD[x[1].engagement||'backlog']-ORD[y[1].engagement||'backlog'])||x[0].name.localeCompare(y[0].name));
  const html=rows.map(([b,l,ppl])=>{
    const all=peopleOf(b).filter(p=>!p.dismissed).sort((x,y)=>pRank(y)-pRank(x));
    const picked=ppl.length?ppl:all.slice(0,2);
    const pitch=pitchOf(b,l,all);
    const st=l.engagement||'backlog';
    const seg=i=>{ if(st==='success') return 'ok'; if(st==='failed') return i===2?'bad':'on'; if(st==='started') return i<=1?'on':''; return i===0?'on':''; };
    const cl=picked.map(p=>'<div class="pe" style="margin:2px 0">'+esc(p.full_name)+' '+confChip(p)
      +(p.email?' · <a href="mailto:'+esc(p.email)+'">'+esc(p.email)+'</a> · <a href="'+teamsUrl(p.email)+'" target="_blank" rel="noopener">Teams &#8599;</a>':'')
      +(p.phone?' · <a href="tel:'+esc(p.phone)+'">'+esc(p.phone)+'</a>':(l.company_phone?' · <a href="tel:'+esc(l.company_phone)+'">'+esc(l.company_phone)+'</a> · switchboard':''))
      +'</div>').join('')||'<div class="pe">Contact search runs from the lead page</div>';
    const chips='<div style="display:flex;gap:6px">'
      +'<button class="wchip '+(l.eng_email?'on':'')+'" title="Email sent" onclick="engFlag(\''+l.id+'\',\'eng_email\','+(l.eng_email?'false':'true')+')">E · emailed</button>'
      +'<button class="wchip '+(l.eng_phone?'on':'')+'" title="Called" onclick="engFlag(\''+l.id+'\',\'eng_phone\','+(l.eng_phone?'false':'true')+')">P · called</button></div>';
    let act2='';
    if(st==='success') act2='<span class="tagp ok">Success · ready for the CRM opportunity</span><button class="clbtn" onclick="engSet(\''+l.id+'\',\'started\')">Reopen</button>';
    else if(st==='failed') act2='<span class="tagp mut">Failed · closed</span><button class="clbtn" onclick="engSet(\''+l.id+'\',\'started\')">Reopen</button>';
    else act2='<button class="clbtn" onclick="engSet(\''+l.id+'\',\'success\')">Success · to CRM opp</button><button class="clbtn" onclick="engSet(\''+l.id+'\',\'failed\')">Failed</button>';
    return '<div class="wlrow">'
      +'<div class="wimg"><img src="'+svUrl(b,264,176)+'" onclick="openLeadPage(\''+b.id+'\')" alt="'+esc(b.name)+'"><div class="wlbar">'+[0,1,2].map(i=>'<span class="wseg '+seg(i)+'"></span>').join('')+'</div><div class="wlabels"><span>Backlog</span><span>Started</span><span>'+(st==='failed'?'Failed':'Success')+'</span></div></div>'
      +'<div style="flex:1;min-width:0">'
      +'<div class="pn" style="font-size:14px;cursor:pointer;color:var(--wc-blue-d50)" onclick="openLeadPage(\''+b.id+'\')">'+esc(b.name)+'</div>'
      +'<div class="pt">'+esc(catLbl(b))+(l.occupant_name?' · '+esc(l.occupant_name):'')+' · '+esc(b.address||CITY)+'</div>'
      +cl
      +(pitch?'<details class="wpitch"><summary>'+esc(pitch.play)+' · open the pitch</summary><div class="pbody"><b>'+esc(pitch.subject)+'</b><br><br>'+esc(pitch.body)+'</div></details>':'')
      +'</div>'
      +'<div style="flex:none;display:flex;flex-direction:column;gap:8px;align-items:flex-end">'+chips+'<div style="display:flex;gap:6px;align-items:center">'+act2+'</div></div>'
      +'</div>';
  }).join('');
  lp.innerHTML='<div class="lp-wrap"><section class="lcard lp-head">'
    +'<div style="flex:1 1 320px;min-width:0;display:flex;flex-direction:column;gap:6px"><span class="lp-kick">Work list</span><h1>Leads to contact · '+rows.length+'</h1><span style="font-size:14px;color:var(--wc-text-2)">Each lead carries its contacts, its pitch and its engagement status. Success hands it to the CRM as an opportunity.</span></div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="closeWorkList()">Back to the map</button></div>'
    +'</section>'
    +'<section class="lcard"><div class="ch"><h2>Leads</h2><span class="n">'+rows.length+'</span></div>'
    +(html||'<div class="empty" style="padding:16px 18px">The work list fills from Add to work list on a contact.</div>')
    +'</section></div>';
  lp.classList.add('open');
  renderTabs();
}
async function engFlag(lid,field,val){
  const patch={}; patch[field]=(val===true||val==='true');
  const l=Object.values(S.leads).find(x=>x.id===lid);
  if(l&&(l.engagement||'backlog')==='backlog'&&patch[field]) patch.engagement='started';
  await sb.from('leads').update(patch).eq('id',lid);
  await loadAll(); if(S.wl) openWorkList(true); else render();
}
async function engSet(lid,st){
  await sb.from('leads').update({engagement:st}).eq('id',lid);
  await loadAll(); if(S.wl) openWorkList(true); else render();
}
