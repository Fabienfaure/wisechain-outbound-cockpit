/* ATLAS DOORS — record pages: imported file, contact, lead. Loads after app2.js. */
/* ---------- the imported file: every row digested, enriched row by row ---------- */
function closeImportList(){ S.il=false; const lp=document.getElementById('leadpage'); if(lp) lp.classList.remove('open'); renderTabs(); }
function openImportList(silent){
  S.il=true; S.wl=false; S.page=null; S.cpage=null; closePerson(); closeImport();
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const rows=S.buildings.filter(b=>b.vertical==='imported').sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  const noOcc=rows.filter(b=>{const l=leadOf(b);return !(l&&l.occupant_name);});
  const occNoC=rows.filter(b=>{const l=leadOf(b);return l&&l.occupant_name&&peopleOf(b).filter(p=>!p.dismissed).length===0;});
  const html=rows.map(b=>{
    const l=leadOf(b), ppl=peopleOf(b).filter(p=>!p.dismissed);
    const cands=(l&&l.occupant_candidates)||[];
    const occ=l&&l.occupant_name
      ?esc(l.occupant_name)+' <span class="qbadge q'+confOcc(l)+'">'+confOcc(l)+'</span>'+(cands.length>1?' <a href="#" onclick="openOccPick(\''+b.id+'\');return false">'+cands.length+' candidates ›</a>':'')
      :'<span style="color:var(--wc-text-3)">Open</span>';
    const geo=b.lat?'On the map':'Address open';
    const ct=ppl.length?ppl.length+' · '+esc(ppl[0].full_name):'<span style="color:var(--wc-text-3)">Open</span>';
    return '<div class="lprow">'
      +'<div style="flex:2 1 220px;min-width:0"><div class="pn" style="cursor:pointer;color:var(--wc-blue-d50)" onclick="openLeadPage(\''+b.id+'\')">'+esc(b.name)+'</div><div class="pt">'+esc(b.address||'')+' · '+geo+'</div></div>'
      +'<div style="flex:2 1 200px;min-width:0"><div class="pt" style="font-size:9px;letter-spacing:.07em;text-transform:uppercase">Occupant</div><div style="font-size:12.5px;font-weight:600">'+occ+'</div></div>'
      +'<div style="flex:1 1 150px;min-width:0"><div class="pt" style="font-size:9px;letter-spacing:.07em;text-transform:uppercase">Contacts</div><div style="font-size:12.5px;font-weight:600">'+ct+'</div></div>'
      +'<div class="right" style="flex:none;display:flex;gap:6px">'
      +(l&&l.occupant_name?'':'<button class="clbtn" onclick="act(\'resolve_owner\',\''+b.id+'\')">Occupant · 2 cr</button>')
      +(l&&l.occupant_name&&!ppl.length?'<button class="clbtn" onclick="act(\'find_contacts\',\''+b.id+'\')">Contacts · 3 cr</button>':'')
      +'<button class="clbtn" onclick="openLeadPage(\''+b.id+'\')">Open ›</button></div>'
      +'</div>';
  }).join('');
  lp.innerHTML='<div class="lp-wrap"><section class="lcard lp-head">'
    +'<div style="flex:1 1 320px;min-width:0;display:flex;flex-direction:column;gap:6px"><span class="lp-kick">Imported file</span><h1>Imported addresses · '+rows.length+'</h1><span style="font-size:14px;color:var(--wc-text-2)">Each row digested from the file. Enrich from here: occupant first — Google listing and register side by side as candidates — then contacts. The door type can come from the file itself, so the map check stays optional.</span></div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
    +'<button class="btn" onclick="closeImportList()">Back to the map</button>'
    +'<button class="btn" onclick="openImport()">Import more</button>'
    +(noOcc.length?'<button class="btn" onclick="bulkOccImport()">Find all occupants · '+noOcc.length+' <b>'+(noOcc.length*CR.resolve_owner)+' cr</b></button>':'')
    +(occNoC.length?'<button class="btn primary" onclick="bulkCtImport()">Find all contacts · '+occNoC.length+' <b>'+(occNoC.length*CR.find_contacts)+' cr</b></button>':'')
    +'</div></section>'
    +'<section class="lcard"><div class="ch"><h2>Rows</h2><span class="n">'+rows.length+'</span></div>'
    +(html||'<div class="empty" style="padding:16px 18px">The Import button takes the file’s addresses, one per line.</div>')
    +'</section></div>';
  lp.classList.add('open');
  renderTabs();
}
async function bulkOccImport(){
  const rows=S.buildings.filter(b=>b.vertical==='imported'&&!(leadOf(b)&&leadOf(b).occupant_name));
  for(const b of rows){ const it=await queueAct('resolve_owner',b.id); if(it) sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null); }
  toast('Occupant lookup · '+rows.length+' rows running · the AI worker closes the rest');
  await loadAll(); openImportList(true); pollImport(10);
}
async function bulkCtImport(){
  const rows=S.buildings.filter(b=>{const l=leadOf(b);return b.vertical==='imported'&&l&&l.occupant_name&&peopleOf(b).filter(p=>!p.dismissed).length===0;});
  for(const b of rows){ const it=await queueAct('find_contacts',b.id); if(it) sb.functions.invoke('drain',{body:{intent_id:it.id}}).catch(()=>null); }
  toast('Contact search · '+rows.length+' rows running · the AI worker closes the rest');
  await loadAll(); openImportList(true); pollImport(10);
}
function pollImport(left){
  if(left<=0||!S.il) return;
  setTimeout(async()=>{ if(!S.il) return; await loadAll(); openImportList(true); pollImport(left-1); },6000);
}
/* ---------- contact record page (Object record: a contact) ---------- */
function closeContactPage(){
  S.cpage=null;
  if(S.page){ openLeadPage(S.page); return; }
  const lp=document.getElementById('leadpage'); if(lp) lp.classList.remove('open');
  renderTabs();
}
function openContactPage(pid){
  const [p,b]=personById(pid); if(!p) return;
  S.cpage=pid;
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const l=leadOf(b);
  const g=confOf(p);
  const initials=esc((p.full_name||'?').split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase());
  const teams=p.email?`<a href="${teamsUrl(p.email)}" target="_blank" rel="noopener">Check in Teams &#8599;</a>`:'';
  const proofRef=p.source_ref?(/^https?:/.test(p.source_ref)?`<a href="${esc(p.source_ref)}" target="_blank" rel="noopener">${esc(p.source_ref.replace(/^https?:\/\//,'').slice(0,56))}</a>`:esc(p.source_ref)):'unrecorded';
  const kvi=(k,v)=>`<div class="kvi"><dt>${k}</dt><dd>${v}</dd></div>`;
  lp.innerHTML=`<div class="lp-wrap">
    <section class="lcard lp-head">
      <span style="width:44px;height:44px;flex:none;border-radius:50%;background:var(--wc-blue-d50);color:#fff;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:600;font-size:15px">${initials}</span>
      <div style="flex:1 1 280px;min-width:0;display:flex;flex-direction:column;gap:4px">
        <span class="lp-kick" style="color:#4b5361">Contact</span>
        <h1 style="font-size:24px">${esc(p.full_name)} ${confChip(p)}</h1>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:24px">
        <div class="lp-fig"><span class="l">Job title</span><span class="v">${esc(p.title||'Unknown')}</span></div>
        <div class="lp-fig"><span class="l">Building</span><span class="v"><a href="#" onclick="openLeadPage('${b.id}');return false">${esc(b.name)}</a></span></div>
        <div class="lp-fig"><span class="l">Added</span><span class="v">${fmtD(p.created_at)||'—'} · ${esc((p.source||'unrecorded').split(' · ')[0])}</span></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" onclick="closeContactPage()">Back</button>
        ${p.email&&p.email_status!=='valid'?`<button class="btn" onclick="queueAct('check_email','${b.id}').then(()=>{toast('Verification running…');refresh();})">Verify email · 1 cr</button>`:''}
        <button class="btn" onclick="dismissP('${p.id}',${p.dismissed?'false':'true'})">${p.dismissed?'Restore contact':'Set aside'}</button>
        <button class="btn ${p.in_contact_list?'':'primary'}" onclick="toggleCL('${p.id}',${p.in_contact_list?'false':'true'})">${p.in_contact_list?'Remove from the work list':'Add to work list'}</button>
      </div>
    </section>
    <div class="lp-cols">
      <div style="flex:2 1 480px;min-width:0;display:flex;flex-direction:column;gap:20px">
        <section class="lcard"><div class="ch"><h2>Details</h2></div><dl class="lp-kv">
          ${kvi('Name',esc(p.full_name))}
          ${kvi('Job title',esc(p.title||'Unknown'))}
          ${kvi('Email',p.email?`<a href="mailto:${esc(p.email)}" style="font-family:var(--font-mono);font-weight:400">${esc(p.email)}</a> <span class="estat ${p.email_status}" style="cursor:pointer" onclick="openProof('${p.id}')">${estLabel(p.email_status)}</span><span class="src">${teams}</span>`:'No email yet')}
          ${kvi('Phone',p.phone?`<a href="tel:${esc(p.phone)}" style="font-family:var(--font-mono);font-weight:400">${esc(p.phone)}</a>`:(l&&l.company_phone?`<a href="tel:${esc(l.company_phone)}" style="font-family:var(--font-mono);font-weight:400">${esc(l.company_phone)}</a><span class="src">company switchboard · listing</span>`:'No direct phone yet'))}
          ${kvi('Side',cap(p.side||'occupant'))}
          ${kvi('Confidence',confChip(p)+' <span style="font-weight:400;font-size:12.5px;color:var(--wc-text-2)">'+CONFT[g]+'</span>')}
        </dl></section>
        <section class="lcard"><div class="ch"><h2>Proof</h2></div><dl class="lp-kv">
          ${kvi('Found by',esc(p.source||'unrecorded'))}
          ${kvi('Reference',proofRef)}
          ${kvi('Email check',p.verifier?esc(p.verifier)+' · '+String(p.verified_at||'').slice(0,10):'Open · the Verify button files the verdict')}
        </dl></section>
      </div>
      <div style="flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:20px">
        <section class="lcard"><div class="ch"><h2>Building</h2><span class="n">1</span></div>
          <div class="lprow" style="cursor:pointer" onclick="openLeadPage('${b.id}')">
            <div style="flex:1;min-width:0">
              <div class="pn">${esc(b.name)}</div>
              <div class="pt">${esc(catLbl(b))}${l&&l.occupant_name?' · '+esc(l.occupant_name):''}</div>
              <div class="pt">${esc(b.address||CITY)}</div>
            </div>
          </div>
        </section>
        <section class="lcard"><div class="ch"><h2>Outreach</h2></div><dl class="lp-kv" style="grid-template-columns:1fr">
          ${kvi('Work list',p.in_contact_list?'In the list':'Off the list')}
          ${kvi('Email status','<span class="estat '+p.email_status+'">'+estLabel(p.email_status)+'</span>')}
        </dl></section>
      </div>
    </div>
  </div>`;
  lp.classList.add('open');
  renderTabs();
}
/* the pitch — the play the door check earns, drafted for the seller to edit */
function pitchOf(b,l,ppl){
  const d=l&&l.door_check;
  /* The company the rep speaks for is tenants.company_name; tenants.name is the platform name (Fabien, 21 Dec 2026). */
  const co=(S.tenant&&S.tenant.company_name)||'Our team';
  const sign=(S.tenant&&S.tenant.company_name)||'';
  let pitch=null;
    const first=((ppl[0]&&ppl[0].full_name)||'').split(' ')[0]||'there';
    const town=b.city||CITY;
    if(d&&MODERNISE(d)){
      const frame=d.indexOf('wood')>=0?'wood':'aluminium';
      const CATL={pharmacies:'For a pharmacy that means hands-free entry for patients, prams and couriers, and a door that shuts itself behind each one.',hotels:'For a hotel that means guests, luggage and trolleys move through with every hand full.',supermarkets:'For a store that means trolleys and baskets roll straight through, and the heating bill drops with every self-closing cycle.',shopping_centres:'For a centre that means footfall flows instead of queuing at a heavy door.',clinics:'For a practice that means wheelchairs, crutches and prams come through without help from the desk.',hospitals:'For a hospital that means beds, wheelchairs and visitors move through hands-free.',elder_care:'For a care home that means residents with walkers and wheelchairs come and go without waiting for a hand.'};
      pitch={play:'Modernisation play',subject:'The '+frame+'-frame door at '+b.name,
        body:'Hi '+first+',\n\nThe entrance at '+b.name+' on '+(b.address||town)+' runs on a manual '+frame+'-frame door. Doors like that drag, swell and bleed heat, and every visitor fights them with full hands.\n\n'+co+' fits an automatic sliding door into an existing '+frame+' opening in a day. '+(CATL[b.vertical]||'Your visitors walk in hands-free and the door shuts itself behind each one.')+'\n\nGive me 15 minutes this week and I will bring the exact model and the price for your opening.\n\n'+sign};
    } else if(d==='Automatic door visible'){
      const st2=(l.door_subtype||'automatic door').toLowerCase();
      pitch={play:'Service contract play',subject:'The '+st2+' at '+b.name,
        body:'Hi '+first+',\n\nThe '+st2+' at '+b.name+' carries your whole entrance. The day it stops, the entrance stops with it.\n\n'+co+' services '+st2+'s across '+town+': the EN 16005 safety inspection, wear parts on the van, and a fixed response time when it matters.\n\nGive me 15 minutes this week and I will put a number on keeping it running.\n\n'+sign};
    } else if(d==='No door visible from the street'){
      pitch={play:'Service play · confirm the door by call',subject:'Your entrance at '+b.name,
        body:'Hi '+first+',\n\n'+co+' services and modernises entrance doors across '+town+'. A two minute call tells me what runs at '+b.name+' today, and I will bring a concrete number for keeping it running or replacing it.\n\n'+sign};
    }
  return pitch;
}
/* ---------- lead record page (Record: Lead template) ---------- */
function closeLeadPage(){ S.page=null; S.cpage=null; const lp=document.getElementById('leadpage'); if(lp) lp.classList.remove('open'); renderTabs(); }
function lpToMap(bid){ closeLeadPage(); const b=S.buildings.find(x=>x.id===bid); if(b&&b.lat&&window._gmap){ window._gmap.setCenter({lat:b.lat,lng:b.lng}); if((window._gmap.getZoom()||14)<16) window._gmap.setZoom(16); } openCard(bid); }
function openLeadPage(bid){
  const b=S.buildings.find(x=>x.id===bid); if(!b) return;
  S.page=bid; S.cpage=null; S.wl=false; S.il=false;
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const l=leadOf(b), ppl=peopleOf(b).slice().sort((x,y)=>pRank(y)-pRank(x));
  const act_=ppl.filter(p=>!p.dismissed), dis=ppl.filter(p=>p.dismissed);
  const lt=leadType(l), d=l&&l.door_check;
  const handed=!!(l&&l.atlas_site_id);
  const kick=b.excluded_reason?'Excluded building':(handed?'Site':(b.vertical==='imported'?'Lead · imported':(l?'Lead · map scan':'Building · map scan')));
  const gmapLink='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(b.name+' '+(b.address||CITY))+(b.place_id&&b.place_id.startsWith('ChIJ')?'&query_place_id='+b.place_id:'');
  const figs=(handed?[['Site ID',l.atlas_site_id]]:[]).concat([['Category',esc(catLbl(b))],['Door presence',d?(DOORLBL[d]||esc(d)):'Unchecked'],['Contacts',String(act_.length)],['Captured',fmtD(b.created_at)||'—']])
    .map(([k,v])=>`<div class="lp-fig"><span class="l">${k}</span><span class="v">${v}</span></div>`).join('');
  /* header actions: the simple back and forth between the map and the site */
  const doorGood=!!(l&&(l.door_check==='Automatic door visible'||MODERNISE(l.door_check)));
  let acts=`<button class="btn" onclick="closeLeadPage()">Back to the map</button>`
    +`<button class="btn" onclick="openSV('${b.id}')">Door check</button>`;
  if(l&&l.occupant_name&&!ppl.length) acts+=`<button class="btn" onclick="act('find_contacts','${b.id}')">Find contacts · <b>${CR.find_contacts} cr</b></button>`;
  if(!(l&&l.atlas_site_id)&&doorGood&&l&&l.occupant_name) acts+=`<button class="btn primary" onclick="openIB('${b.id}')">Save lead for activation</button>`;
  const dv=l&&l.door_view;
  let slots='';
  if(GMAPS_KEY&&b.lat){
    if(dv&&dv.pano) slots+=`<div><div class="slot"><img src="${dvUrl(dv,400,300)}" onclick="openSV('${b.id}')" alt="Tagged door"></div><div class="capt">The door and frame, as tagged</div><div class="srcl">Door check · ${fmtD(l.door_check_at)}</div></div>`;
    slots+=`<div><div class="slot"><img src="${svUrlPlain(b,400,300)}" onclick="openSV('${b.id}','out')" alt="Street view"></div><div class="capt">The building from the street</div><div class="srcl">Street View</div></div>`;
    if(!(dv&&dv.pano)) slots+=`<div><div class="slot">Door check pending</div><div class="capt">The door and frame</div><div class="srcl">The door check captures this frame</div></div>`;
  } else slots='<div><div class="slot">Photo</div><div class="capt">The building and door</div><div class="srcl">Turns on with the Google Maps key</div></div>';
  const nph=(dv&&dv.pano?2:1);
  const eq=[];
  eq.push(['Door presence', d?(DOORLBL[d]||esc(d)):'Unchecked', d?('Street View · '+fmtD(l.door_check_at)):'']);
  if(l&&l.door_subtype) eq.push(['Door type',esc(l.door_subtype),'']);
  if(lt) eq.push(['Lead type',esc(lt.lbl),'']);
  eq.push(['Category',esc(catLbl(b)),'']);
  if(b.parent_group) eq.push(['Chain',esc(b.parent_group),'one lead at group level']);
  if(b.containing_place) eq.push(['In',esc(b.containing_place),'']);
  const eqHtml=eq.map(([k,v,s2])=>`<div class="kvi"><dt>${k}</dt><dd>${v}${s2?`<span class="src">${s2}</span>`:''}</dd></div>`).join('');
  /* contacts — the full record, nothing shortened */
  const crows=act_.length? act_.map(p=>`
    <div class="lprow">
      <div style="flex:1;min-width:0">
        <div class="pn" onclick="openPerson('${p.id}')">${esc(p.full_name)} ${confChip(p)}</div>
        <div class="pt">${esc(p.title||'Title unknown')} · ${cap(p.side||'occupant')}</div>
        <div class="pe">${p.email?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a> <span class="estat ${p.email_status}" style="cursor:pointer" title="The proof behind this verdict" onclick="openProof('${p.id}')">${estLabel(p.email_status)}</span> · <a href="${teamsUrl(p.email)}" target="_blank" rel="noopener">Check in Teams &#8599;</a>`:'No email yet'}</div>
        <div class="pe">${p.phone?`<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a> · direct`:'No direct phone'}</div>
        <div class="pt">${esc(p.source||'unrecorded')}${p.source_ref?' · '+(/^https?:/.test(p.source_ref)?`<a href="${esc(p.source_ref)}" target="_blank" rel="noopener">${esc(p.source_ref.replace(/^https?:\/\//,'').slice(0,46))}</a>`:esc(p.source_ref)):''} · added ${fmtD(p.created_at)}${p.verifier?' · checked by '+esc(p.verifier):''}</div>
      </div>
      <div class="right">
        <button class="clbtn ${p.in_contact_list?'in':''}" onclick="${p.in_contact_list?'openWorkList()':`toggleCL('${p.id}',true)`}">${p.in_contact_list?'In work list · open ›':'Add to work list'}</button><br>
        <button class="clbtn" onclick="dismissP('${p.id}',true)">Set aside</button>
      </div>
    </div>`).join('')
    : `<div class="lprow"><div class="empty">${l&&l.occupant_name?'No contacts yet. Find contacts searches the live sources.':'No contacts yet. Identify the occupant first.'}</div></div>`;
  const drows=dis.map(p=>'<div class="lprow" style="opacity:.55"><div style="flex:1;min-width:0"><div class="pt">'+esc(p.full_name)+' · set aside</div></div><div class="right"><button class="clbtn" onclick="dismissP(\''+p.id+'\',false)">Restore</button></div></div>').join('');
  const cphone=l&&l.company_phone?`<div class="lprow"><div style="flex:1"><div class="pt">Company switchboard</div><div class="pe"><a href="tel:${esc(l.company_phone)}">${esc(l.company_phone)}</a> · company listing</div></div></div>`:'';
  const sideLbl=l&&l.decision_side?({owner:'Owner',occupant:'Occupant',fm:'Facilities company'})[l.decision_side]:'To determine';
  const accHtml=l?`
    <div class="kvi"><dt>Occupant</dt><dd>${esc(l.occupant_name||'To identify')}${l.occupant_name?` <span class="qbadge q${confOcc(l)}" title="Confidence · ${confOcc(l)==='A'?'register-grade proof':(confOcc(l)==='B'?'live source':'single source')}">${confOcc(l)}</span>`:''}${l.occupant_source?`<span class="src">${esc(l.occupant_source)}</span>`:''}</dd></div>
    <div class="kvi"><dt>Owner</dt><dd>${esc(l.owner_name||'To identify')}${l.owner_source?`<span class="src">${esc(l.owner_source)}</span>`:''}</dd></div>
    <div class="kvi"><dt>Contract signer</dt><dd>${sideLbl}</dd></div>
    <div class="kvi"><dt>Company phone</dt><dd>${l.company_phone?`<a href="tel:${esc(l.company_phone)}">${esc(l.company_phone)}</a>`:'—'}${l.company_phone?'<span class="src">company listing</span>':''}</dd></div>`
    :'<div class="kvi"><dd class="empty" style="font-weight:400">Run Identify occupant &amp; owner from the card.</dd></div>';
  const pitch=pitchOf(b,l,act_.length?act_:ppl);
  window._pitch=pitch;
  const pitchCard=pitch
    ? `<section class="lcard"><div class="ch"><h2>Pitch</h2><span class="n">${pitch.play} · drafted from the door check</span><button class="lnk" onclick="copyPitch()">Copy pitch</button></div>
       <div style="padding:14px 18px">
         <div style="font-family:var(--font-display);font-weight:600;font-size:14px">${esc(pitch.subject)}</div>
         <div style="white-space:pre-wrap;font-size:13.5px;line-height:1.6;margin-top:8px;font-family:var(--font-body)">${esc(pitch.body)}</div>
         <div class="srcl" style="margin-top:10px">The full app reads the street capture with AI and pulls the recommended model from the catalogue.</div>
       </div></section>`
    : `<section class="lcard"><div class="ch"><h2>Pitch</h2><span class="n">drafts itself after the door check</span></div><div style="padding:14px 18px" class="empty">Run the door check first. A frame door earns the modernisation play; an automatic door earns the service play. The draft lands here with the capture behind it.</div></section>`;
  /* checks — every process and its status, in the open */
  const pend=(l&&S.intentsByLead[l.id])?S.intentsByLead[l.id]:[];
  const pk=k=>pend.find(i=>i.kind===k);
  const errs=(l&&S.errByLead&&S.errByLead[l.id])||{};
  const nxt=new Date(); nxt.setMinutes(49,0,0); if(Date.now()>nxt.getTime()) nxt.setHours(nxt.getHours()+1);
  const nt=nxt.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  const stepR=(cls,name,cost,v,s2,btn)=>`<div class="lpstep ${cls}"><div class="k"><div class="t">${name}</div><div class="c">${cost}</div></div><div class="bdy"><div class="v">${v}</div>${s2?`<div class="s">${s2}</div>`:''}</div>${btn?`<div class="act2">${btn}</div>`:''}</div>`;
  const steps=[];
  if(d) steps.push(stepR(d==='Manual door visible'?'out':'done','Door check','',DOORLBL[d]+(l.door_subtype?' · '+esc(l.door_subtype):''),'Street View · tagged '+fmtD(l.door_check_at),`<button class="btn" onclick="openSV('${b.id}')">Reopen</button>`));
  else steps.push(stepR('cur','Door check','1 cr','Unchecked','Street View opens and one tap tags the door.',`<button class="btn" onclick="openSV('${b.id}')">Run ›</button>`));
  const roPend=pk('resolve_owner'), roErr=errs.resolve_owner;
  if(roPend&&!(l&&l.occupant_name)) steps.push(stepR('run','Occupant &amp; owner','','<i class="spinb"></i>Identifying…','Google listing first, then the company register (Companies House, KVK, Bolagsverket, KBO). Queued '+new Date(roPend.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' · the AI worker closes open items at '+nt+'.'));
  else if(l&&l.occupant_name) steps.push(stepR('done','Occupant &amp; owner','',esc(l.occupant_name)+' <span class="qbadge q'+confOcc(l)+'">'+confOcc(l)+'</span>'+(l.owner_name?' · owner '+esc(l.owner_name):''),esc((l.occupant_source||'unrecorded'))+(roPend?' · register check still running':'')+(l.company_phone?' · '+esc(l.company_phone):''),`<button class="btn" onclick="openSrcInfo('${b.id}')">Proof</button>`));
  else if(roErr&&!(l&&l.occupant_name)) steps.push(stepR('out','Occupant &amp; owner','2 cr per run','Lookup came back empty',esc((roErr.result||'').slice(0,140)),`<button class="btn" onclick="act('resolve_owner','${b.id}')">Retry · 2 cr</button>`));
  else steps.push(stepR('cur','Occupant &amp; owner','2 cr','To run','Names who occupies and who owns the building, with the source for each.',l?`<button class="btn" onclick="act('resolve_owner','${b.id}')">Run · 2 cr</button>`:`<button class="btn" onclick="act('resolve_owner','${b.id}')">Run · 2 cr</button>`));
  const fcPend=pk('find_contacts'), fcErr=errs.find_contacts;
  if(fcPend&&!ppl.length){
    const fresh=fcPend.created_at&&(Date.now()-new Date(fcPend.created_at).getTime()<120000);
    if(fresh) steps.push(stepR('run','Contact search','','<i class="spinb"></i>Searching the live sources…','Apollo answers first, Lusha second. A miss queues for the AI pass at '+nt+'.'));
    else steps.push(stepR('run','Contact search','','Queued for the AI pass','The live sources answered empty. The AI worker finishes it at '+nt+' with LinkedIn research and web proof.'));
  }
  else if(ppl.length){
    const srcs=[...new Set(ppl.map(p=>(p.source||'').split(' · ')[0]).filter(Boolean))].join(', ');
    steps.push(stepR('done','Contact search','',ppl.length+' contact'+(ppl.length>1?'s':'')+' on file','Sources: '+esc(srcs||'unrecorded')+'. Each contact carries its proof link.',l&&l.occupant_name?`<button class="btn" onclick="act('find_contacts','${b.id}')">Search more · 3 cr</button>`:''));
  }
  else if(fcErr) steps.push(stepR('out','Contact search','3 cr per run','Search came back empty',esc((fcErr.result||'').slice(0,140)),`<button class="btn" onclick="act('find_contacts','${b.id}')">Retry · 3 cr</button>`));
  else if(l&&l.occupant_name) steps.push(stepR('cur','Contact search','3 cr','To run','Apollo first, Lusha second, the AI pass as the last link. Always answers.',`<button class="btn" onclick="act('find_contacts','${b.id}')">Run · 3 cr</button>`));
  else steps.push(stepR('cur','Contact search','3 cr','Waiting on the occupant','The search needs a company name to aim at.'));
  const ecPend=pk('check_email');
  const nval=ppl.filter(p=>p.email_status==='valid').length, nmail=ppl.filter(p=>p.email).length;
  if(ecPend) steps.push(stepR('run','Email check','1 cr per email','<i class="spinb"></i>Verifying…','Each address gets a deliverability verdict with its proof.'));
  else if(nmail) steps.push(stepR(nval?'done':'cur','Email check','1 cr per email',nval+' of '+nmail+' verified','The Verify button on a contact files the verdict.'));
  else steps.push(stepR('cur','Email check','1 cr per email','Zero emails on file yet','Verification unlocks once a contact carries an address.'));
  const checksCard=`<section class="lcard"><div class="ch"><h2>Checks</h2><span class="n">live status</span>${pend.length?`<button class="lnk" onclick="openBasket()">${pend.length} in progress ›</button>`:''}</div>${steps.join('')}</section>`;
  const hist=[];
  if(b.created_at) hist.push([b.created_at, b.vertical==='imported'?'Imported from the address list.':'Captured by the map scan.']);
  if(l&&l.created_at&&l.created_at!==b.created_at) hist.push([l.created_at,'Opened as a lead.']);
  if(l&&l.occupant_name) hist.push([l.updated_at||l.created_at,'Occupant identified · '+esc(l.occupant_name)+(l.occupant_source?' · '+esc((l.occupant_source||'').split(' · ')[0]):'')]);
  if(l&&l.door_check_at) hist.push([l.door_check_at,'Door check · '+(DOORLBL[l.door_check]||esc(l.door_check))+(l.door_subtype?' · '+esc(l.door_subtype):'')]);
  ppl.forEach(p=>{ if(p.created_at) hist.push([p.created_at,'Contact found · '+esc(p.full_name)+' · '+esc(p.source||'')]); });
  if(l&&l.atlas_site_id) hist.push([l.updated_at,'Saved to Activation · '+l.atlas_site_id]);
  hist.sort((a2,b2)=>new Date(a2[0])-new Date(b2[0]));
  const histHtml=hist.map(([t,x])=>`<li><span class="d">${fmtD(t)}</span>${x}</li>`).join('')||'<li class="empty">Zero events so far.</li>';
  lp.innerHTML=`<div class="lp-wrap">
    <section class="lcard lp-head">
      <div style="flex:1 1 320px;min-width:0;display:flex;flex-direction:column;gap:6px">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="lp-kick">${kick}</span>${lt?`<span class="pillt ${lt.cls}">${lt.lbl}</span>`:''}</div>
        <h1>${esc(b.name)}</h1>
        <span style="font-size:14px;color:var(--wc-text-2)">${esc(b.address||CITY)} <a class="maplink" href="${gmapLink}" target="_blank" rel="noopener">Maps &#8599;</a></span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:24px">${figs}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${acts}</div>
    </section>
    <div class="lp-cols">
      <div style="flex:2 1 520px;min-width:0;display:flex;flex-direction:column;gap:20px">
        ${pitchCard}
        <section class="lcard"><div class="ch"><h2>Contacts</h2><span class="n">${ppl.length}</span>${l&&l.occupant_name?`<button class="lnk" onclick="act('find_contacts','${b.id}')">Search more · ${CR.find_contacts} cr</button>`:''}</div>${crows}${drows}${cphone}</section>
        <section class="lcard"><div class="ch"><h2>Photos</h2><span class="n">${nph}</span></div><div class="lpph">${slots}</div></section>
      </div>
      <div style="flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:20px">
        <section class="lcard"><div class="ch"><h2>Account</h2>${l?`<button class="lnk" onclick="openSrcInfo('${b.id}')">Proof ›</button>`:''}</div><dl class="lp-kv" style="grid-template-columns:1fr">${accHtml}</dl></section>
        ${checksCard}
        <section class="lcard"><div class="ch"><h2>Equipment seen</h2></div><dl class="lp-kv" style="grid-template-columns:1fr">${eqHtml}</dl></section>
        <section class="lcard"><div class="ch"><h2>${handed?'Activities':'History'}</h2></div><ol class="lphist">${histHtml}</ol></section>
        <section class="lcard"><div class="ch"><h2>Position</h2><button class="lnk" onclick="lpToMap('${b.id}')">Open on the map</button></div><div class="lp-pos"><div class="pat" aria-hidden="true"></div><span class="pp" aria-hidden="true" style="background:${lt&&lt.cls==='out'?'#9ca3af':(l&&l.atlas_site_id?'var(--wc-green-d25)':(doorGood?'var(--wc-turq)':'var(--wc-blue)'))}"></span></div><p style="margin:0;padding:12px 18px;font-size:13px;color:var(--wc-text-2)">${esc(b.address||CITY)}</p></section>
      </div>
    </div>
  </div>`;
  lp.classList.add('open');
  renderTabs();
}
