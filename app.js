/* ================= state & data ================= */
document.head.insertAdjacentHTML('beforeend','<style>.libtn{background:none;border:0;padding:1px 3px;cursor:pointer;color:#0A66C2;display:inline-flex;align-items:center;flex:0 0 auto}.libtn:hover{opacity:.72}.libtn svg{width:15px;height:15px}.tstat{display:flex;flex-direction:column;gap:1px;padding-right:14px;border-right:1px solid var(--wc-border-soft,#f1f3f5)}.tstat:last-of-type{border-right:0}.tk{font-size:.6rem;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:var(--wc-text-2,#6c757d)}.tv{font-family:"IBM Plex Mono",ui-monospace,monospace;font-weight:600;font-size:1rem;line-height:1.1;color:var(--wc-blue-d50,#0C6994)}.tv.amber{color:var(--wc-yellow-d25,#f08e05)}.tv.green{color:var(--wc-green-d50,#006600)}.selchip{display:inline-flex;align-items:center;gap:6px;background:var(--wc-blue-l80,#dcf2fc);border:1px solid var(--wc-blue-l40,#95d8f7);color:var(--wc-blue-d50,#0C6994);border-radius:999px;padding:2px 9px;font-size:.72rem;font-weight:500;white-space:nowrap}.scx{color:var(--wc-blue-d25,#129ede);font-weight:700;cursor:pointer;padding:0 2px}</style>');
const LIICON='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45z"/></svg>';
function liU(p){return p.li||('https://www.google.com/search?q='+encodeURIComponent('site:linkedin.com/in "'+p.n+'" "'+(p.co||'')+'"'))}
let TODAY={staged:0,calls:0,liopen:0,replies:0,notion:0};
function logLiOpen(ids){
  if(!ids.length)return;
  const now=new Date().toISOString();
  sb.from('outbound_events').insert(ids.map(id=>({person_id:id,event_kind:'li_open',channel:'linkedin',source:'cockpit',source_ref:'li_open:'+id+':'+Date.now(),occurred_at:now}))).then(({error})=>{if(error)console.error('li_open',error)});
  TODAY.liopen+=ids.length; ids.forEach(id=>{delete EVC[id]}); updSel();
}
function openLi(i){
  const p=LISTED[i]; if(!p)return;
  window.open(liU(p),'_blank');
  logLiOpen([p.id]);
}
function openAllLi(){
  const idx=SEL.size?[...SEL]:LISTED.map((_,i)=>i);
  let blocked=0; const opened=[];
  idx.forEach(i=>{const p=LISTED[i];if(!p)return;if(window.open(liU(p),'_blank'))opened.push(p.id);else blocked++});
  logLiOpen(opened);
  flash(blocked?'Chrome held back '+blocked+' tabs. Allow pop-ups for this site, then click again.':opened.length+' profiles opening');
}
function tstat(k,v,cls){return '<span class="tstat"><span class="tk">'+k+'</span><span class="tv'+(cls?' '+cls:'')+'">'+v+'</span></span>'}
function selbarHTML(){
  if(!SEL.size){
    return tstat('Staged',TODAY.staged)+tstat('Calls',TODAY.calls)+tstat('Profiles opened',TODAY.liopen)+tstat('Replies',TODAY.replies,TODAY.replies?'amber':'')+tstat('Notion wins',TODAY.notion,TODAY.notion?'green':'')+
      '<span style="flex:1"></span><span class="cnt" style="color:var(--wc-text-3);font-weight:400">today</span>';
  }
  const sel=[...SEL].filter(i=>LISTED[i]);
  const bp=document.getElementById('bulkplay'); const bpv=bp?bp.value:'';
  const chips=sel.slice(0,3).map(i=>'<span class="selchip">'+esc(LISTED[i].n)+'<span class="scx" onclick="chipDrop('+i+')">\u00d7</span></span>').join('')+(sel.length>3?'<span class="selchip">+'+(sel.length-3)+'</span>':'');
  return '<span class="cnt" id="selcount">'+sel.length+' selected</span>'+chips+
    '<select id="bulkplay">'+SEQ_OPTS.filter(o=>o!=='\u2014').map(o=>'<option'+(o===bpv?' selected':'')+'>'+o+'</option>').join('')+'</select>'+
    '<span style="flex:1"></span>'+
    '<button class="btn-sm" style="display:inline-flex;align-items:center;gap:6px" onclick="openAllLi()">'+LIICON+' Open on LinkedIn</button>'+
    '<button class="pushbtn" style="padding:8px 18px;font-size:.8rem" onclick="stageSelection()">Stage in Instantly</button>'+
    '<button class="btn-sm" onclick="clearSel()">Clear</button>';
}
function chipDrop(i){SEL.delete(i);const cb=document.getElementById('selcb-'+i);if(cb)cb.checked=false;updSel()}
function clearSel(){[...SEL].forEach(i=>{const cb=document.getElementById('selcb-'+i);if(cb)cb.checked=false});SEL=new Set();updSel()}
async function loadToday(){
  const d=new Date(); d.setHours(0,0,0,0); const iso=d.toISOString();
  const [ev,asg]=await Promise.all([
    sb.from('outbound_events').select('event_kind').gte('occurred_at',iso),
    sb.from('assignments').select('id').gte('created_at',iso)
  ]);
  const ks=(ev.data||[]).map(r=>r.event_kind);
  TODAY={staged:(asg.data||[]).length,
    calls:ks.filter(k=>k==='call').length,
    liopen:ks.filter(k=>k==='li_open').length,
    replies:ks.filter(k=>k==='reply'||k==='li_reply').length,
    notion:ks.filter(k=>k==='moved_to_notion').length};
}
let COS=[], ALLCOS=[], view='tiles', play='', axis='v', sortMode='n';
/* one navigation state (convergence stage 2): NAV.node is the position in the hierarchy,
   shared by browse and matrix. mx/set flag the matrix mode and the Settings page;
   the rest are matrix facets (lens, sel, level, tab, sort). */
let NAV={node:{v:null,cn:null,co:null,rf:null,bv:null},mx:false,set:false,
  reg:null,sel:null,tab:'matrix',seqIdx:0,done:null,level:'top',lens:'gtm',srt:'n',campSel:null};
let mapCountry='';
let TARGET=['Netherlands','Germany','France','Spain','Italy','United Kingdom','Switzerland','Belgium','Austria','Sweden','Denmark','Finland','Norway','Poland','Czech Republic','Ireland','Portugal','Romania','United States'];
let REGION_OF={};
/* region labels come from target_countries; sections rank by weight or A-Z */
function regSep(r,meta){return '<div class="regsep"><span class="rname">'+esc(regFull(r))+'</span><span class="n" style="white-space:nowrap">'+meta+'</span><span style="flex:1;min-width:16px;height:1px;background:var(--wc-border-soft)"></span></div>'}
const REGORD={'EU':0,'EUROPE':0,'NA':1,'NORTH AMERICA':1,'LATAM':2,'LATIN AMERICA':2,'MEA-T':3,'MEA':3,'AFRICA':3.5,'MIDDLE EAST & TURKEY':3,'APAC':4,'ASIA PACIFIC':4};
function regRank(r){ const k=(r||'').toUpperCase(); return REGORD[k]!==undefined?REGORD[k]:9 }
function groupRegions(ents){const g={};ents.forEach(e=>{(g[regionOf(e[0])]=g[regionOf(e[0])]||[]).push(e)});let rs=Object.keys(g);rs.sort((a,b)=>regRank(a)-regRank(b)||a.localeCompare(b));return rs.map(r=>[r,g[r]])}
/* China sits outside the target scope; its tiles stay off every country view */
const SKIPC=new Set(['China']);
let FAVS={vertical:new Set(),country:new Set()}, focusMode=localStorage.getItem('wc_focus')==='1', UID=null;
let FLCOLL=localStorage.getItem('wc_floater')==='1';
function flToggle(){ FLCOLL=!FLCOLL; localStorage.setItem('wc_floater',FLCOLL?'1':'0'); mxBtnSync() }
const CENT={'Netherlands':[52.2,5.3],'Germany':[51.1,10.4],'France':[46.6,2.4],'Spain':[40.3,-3.7],'United Kingdom':[54.0,-2.5],'Switzerland':[46.8,8.2],'Belgium':[50.6,4.6],'Denmark':[56.0,10.0],'Sweden':[62.0,15.0],'Finland':[62.9,26.0],'Norway':[61.0,8.5],'Italy':[42.8,12.6],'Austria':[47.6,14.1],'Czech Republic':[49.8,15.5],'Poland':[52.0,19.1],'Ireland':[53.3,-8.0],'Romania':[45.9,24.9],'Portugal':[39.5,-8.0],'United States':[39.8,-98.6],'Canada':[56.1,-106.3],'Mexico':[23.6,-102.5],'Ivory Coast':[7.5,-5.5],'Senegal':[14.5,-14.5],'Ghana':[7.9,-1.0],'Cameroon':[5.7,12.7],'Gabon':[-0.6,11.6],'DR Congo':[-2.9,23.6],'Congo':[-0.7,14.9],'Japan':[36.2,138.3],'China':[35.9,104.2],'Iceland':[64.9,-19.0]};
const RKEY={'Service / Ops':'S','EHS':'E','Aftermarket':'A','CI / Lean':'C'};
const DOT_ROLES=['Service / Ops','EHS','Aftermarket','CI / Lean'];
const HQK='HQ / International';
const INTL=/\b(global|international|worldwide|group|corporate|headquarters|emea)\b/i;
const INSEQ=['staged','live','contacted'];
const STATE_HELP={fresh:'Enriched with a working email. Nobody has queued or contacted this person yet.',harvested:'Imported from research. The email still needs verification.',staged:'Queued for Instantly. Fabien presses Launch there.',live:'Inside a running Instantly campaign.',contacted:'In a live conversation. Notion owns the thread.',suppressed:'Off limits. Declined, bounced or excluded.'};
function bucketKey(p){return p.scope==='intl'?HQK:(p.cn||'Unknown')}
function recompute(c){
  c.byc={}; c.n=c.ppl.length;
  c.ppl.forEach(p=>{const k=bucketKey(p);(c.byc[k]=c.byc[k]||{});c.byc[k][p.rf]=(c.byc[k][p.rf]||0)+1});
  if(!c.ppl.length&&c.fo){c.byc[c.hqc||'Unknown']=c.byc[c.hqc||'Unknown']||{};}
}
const SEQ_OPTS=['\u2014','ordering','van5s','handover','survey','alerting','siteinspection','aftersales','DM (canon)'];
const NEWSEQ='+ New sequence\u2026';
function seqOptsFor(p){
  const c=COS.find(x=>x.co===p.co);
  const pl=(c&&c.play)||null;
  const ucs=[...new Set(SEQS.filter(q=>q.ch==='email'&&q.steps.length&&(!q.play||!pl||q.play===pl)).map(q=>q.assign[0]).filter(x=>x))];
  return ['\u2014'].concat(ucs).concat([NEWSEQ]);
}
function newSeqFromList(i){
  const e=document.getElementById('seqsel-'+i); if(e)e.value='\u2014';
  const p=LISTED[i]; const c=p?COS.find(x=>x.co===p.co):null;
  EDM={kind:'sequence',sid:null,orig:'',st:'draft',uc:'',play:(c&&c.play)||''};
  render();
}
const DEF_SEQ={'EHS':'ordering','CI / Lean':'van5s','Service / Ops':'van5s','Aftermarket':'aftersales','Operations':'siteinspection','Sales':'aftersales','General Mgmt':'siteinspection'};
/* Icon set designed by the Lead Factory pass of 9 Dec 2026: 24x24 monoline, stroke 1.5. */
const ICONS={
'A&D - Munitions':'M12 3c2 2 2 5 2 8h-4c0-3 0-6 2-8zM10 11v4h4v-4M8 18h8M9 21h6',
'Aviation Engines & Tooling':'M12 12m-7 0a7 7 0 1014 0 7 7 0 10-14 0M12 12l4-3M12 12l-4-3M12 12v5M12 12h.01',
'Aviation Storage & Mothballing':'M3 10l9-6 9 6M5 20V11M19 20v-9M8 16h8M12 12v4M3 20h18',
'Bakery Ovens & Equipment':'M4 5h16v14H4zM4 9h16M8 13h8v4H8zM7 7h2M11 7h2',
'Breakers, Switchgear & Protection':'M6 3h12v18H6zM12 7v4M10 15h4M10 18h4M9 7h.01',
'Building Services & FM':'M4 21V5h8v16M7 9h2M7 13h2M14 21v-8h6v8M17 16h.01M3 21h18',
'Car Wash Systems':'M4 16l2-5h8l2 5M4 16h12M6 19a1 1 0 100-2M14 19a1 1 0 100-2M8 5v2M11 4v2M14 5v2',
'Channel & Resellers':'M7 6a2 2 0 104 0 2 2 0 10-4 0M15 6a2 2 0 104 0 2 2 0 10-4 0M11 18a2 2 0 104 0 2 2 0 10-4 0M9 8l3 8M17 8l-3 8',
'Chillers & Large HVAC':'M3 6h18v12H3zM12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 9V6M12 18v-3',
'Commercial Laundry Systems':'M5 3h14v18H5zM12 13m-4 0a4 4 0 108 0 4 4 0 10-8 0M8 6h3M15 6h.01',
'Commercial Refrigeration & Cold Rooms':'M6 3h12v18H6zM12 7v10M9 9l6 6M15 9l-6 6',
'Commercial Solar & Inverters O&M':'M4 14l3-7h10l3 7H4M7 18h10M12 4V2M6 5l1.5 1.5M18 5l-1.5 1.5',
'Commercial Warewashing & Dishwashing':'M12 15m-5 0a5 5 0 1010 0 5 5 0 10-10 0M12 15m-2 0a2 2 0 104 0 2 2 0 10-4 0M8 5l1 2M12 4v3M16 5l-1 2',
'Construction & Infrastructure':'M5 17a7 7 0 0114 0M3 17h18M12 6v4M9 7v3M15 7v3',
'Cooling Towers':'M9 3c-2 6 0 12-3 18M15 3c2 6 0 12 3 18M9 3h6M6 21h12',
'Critical Power & UPS':'M3 8h16v8H3zM19 10h2v4h-2M10 9l-2 3h4l-2 3',
'Cryogenic & Gas Compressors/Pumps':'M9 6h6v13a3 3 0 01-6 0zM10 6V3h4v3M9 11h6',
'Defense UAVs & Loitering Munitions':'M5 5l5 5M19 5l-5 5M5 19l5-5M19 19l-5-5M10 10h4v4h-4z',
'Dust & Fume Extraction':'M4 9h16l-5-5H9zM12 9v5M7 18h2M11 18h2M15 18h2',
'eggs':'M12 4c3 0 5 4 5 9a5 5 0 01-10 0c0-5 2-9 5-9z',
'Escalators & Moving Walks':'M3 18h5l8-10h5M7 18v-2M15 8l2-2',
'Fuel Dispensers & Forecourts':'M5 21V5a2 2 0 012-2h5a2 2 0 012 2v16M5 21h9M7 7h6M16 9l3 3v6a1.5 1.5 0 01-3 0',
'full-line protein':'M3 16h18M6 16v-5h4v5M13 16V8h5v8M6 19h.01M12 19h.01M18 19h.01',
'further processing':'M9 12m-5 0a5 5 0 1010 0 5 5 0 10-10 0M9 12l11 7M9 9v3',
'Harbor & Port Cranes':'M4 21h16M8 21V7l9 5M8 7L5 10M17 12v4M15 16h4',
'Heat Exchangers & Cooling Systems':'M4 8h12a3 3 0 010 6H4M8 5L5 8l3 3M16 19l3-3-3-3',
'Home, Health & Specialist Mobile':'M4 11l8-7 8 7M6 10v10h12V10M12 13v4M10 15h4',
'Housing & Property Maintenance':'M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5',
'Industrial & Overhead Cranes':'M3 6h18M6 6v14M18 6v14M12 6v5M10 11h4v3h-4z',
'Industrial Batteries & Chargers':'M4 9h12v10H4zM8 9V7h4v2M18 12h3M18 16h3M10 12v4M8 14h4',
'Industrial CT Scanners (NDT & Metrology)':'M12 10m-6 0a6 6 0 1012 0 6 6 0 10-12 0M12 10m-2 0a2 2 0 104 0 2 2 0 10-4 0M4 20h16',
'Industrial Doors & Loading Dock':'M3 20V6h18v14M3 10h18M3 14h18M7 20v-3h10v3',
'Industrial Maintenance & Tools':'M4 20l7-7M9 6l4-3 5 5-3 4-6-6zM13 10l-2 2',
'Integrators & Resellers':'M9 12h6M9 9a3 3 0 100 6H7M15 15a3 3 0 100-6h2',
'Leasing & FS':'M6 3h9l4 4v14H6zM15 3v4h4M9 16l6-6M9.5 10h.01M14.5 16h.01',
'Life Safety Solution':'M12 3l7 3v6c0 5-3 7-7 9-4-2-7-4-7-9V6zM12 8v6M9 11h6',
'Loading Arms':'M4 20h6M7 20v-9l5-5M12 6l5 2M17 8v5M15 13h4',
'Machine Tools':'M4 17h16M7 17v-4h10v4M12 13V7M9 7h6M12 3v4',
'Measurement Instruments (DGAs, Analyzers)':'M4 14a8 8 0 0116 0M12 14l4-5M12 14h.01M3 18h18',
'Medium-Voltage Drives & Soft Starters':'M5 3h14v18H5zM8 7h8M8 16c1-2 2-2 3 0s2 2 3 0',
'Micro & Modular Data Centers':'M5 4h14v16H5zM5 9h14M5 14h14M8 6.5h.01M8 11.5h.01M8 16.5h.01',
'Motor Control Centers (MCCs)':'M4 4h16v16H4zM12 4v16M4 10h16M4 15h8',
'OEM & Dealer Mobile Service':'M3 16V8h10l4 3h4v5M3 16h2M9 16h6M19 16h2M7 18a1.5 1.5 0 100-3M17 18a1.5 1.5 0 100-3',
'Oil & Gas':'M5 21l4-14h6l4 14M8 14h8M10 7L8 4M14 7l2-3M5 21h14',
'Others':'M5 12h.01M12 12h.01M19 12h.01',
'Parking & Vehicle Access':'M4 21v-9l16-5M4 15h3M9 13h2M14 11h2M2 21h6',
'Platform Lifts & Stairlifts':'M3 20h5v-4h4v-4h4V8h5M17 4v4M17 4h4',
'Port Automation Equipment':'M4 14h16v6H4zM4 17h16M8 14v6M16 14v6M12 10V4M10 6l2-2 2 2',
'Professional Cleaning Equipment':'M5 19a2 2 0 104 0 2 2 0 10-4 0M9 19h10v-3H8M10 16L15 5h3',
'Public Sector & Municipal':'M4 21h16M5 9h14M7 9v9M12 9v9M17 9v9M3 9l9-5 9 5',
'Reefers (Transport Cooling)':'M3 16V6h13v10M3 16h13M16 9h4l1 3v4h-5M6 19a1.5 1.5 0 100-3M18 19a1.5 1.5 0 100-3M8 8v5M6 9.5l4 2M10 9.5l-4 2',
'SemiCon manufacturing':'M8 8h8v8H8zM12 3v3M12 18v3M3 12h3M18 12h3M5.5 5.5L8 8M16 16l2.5 2.5M16 8l2.5-2.5M5.5 18.5L8 16',
'slaughter and primary':'M12 3v7a4 4 0 11-4 4M12 3h.01M15 21H9',
'sorting and vision':'M3 18h18M8 18l2-6M14 18l-2-6M12 6m-2.5 0a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0',
'Stationary Air Compressors':'M5 12h14v6H5zM8 12V9a4 4 0 018 0v3M12 5V3M7 21h10',
'Trades & Installation':'M4 10h10v5H8l-2 5H4zM14 11h4v3h-4M6 10V8',
'Transport & Roadside Fleets':'M12 4v3M12 11v3M12 18v3M4 21L9 3h6l5 18',
'Truck & Loader Cranes':'M3 17h18M5 17v-4h8v4M13 13l6-7M19 6v4M6 19.5a1.5 1.5 0 100-3M16 19.5a1.5 1.5 0 100-3',
'Utilities & Networks':'M9 21L12 3l3 18M7 8h10M6 13h12M9 21h6',
'Van Fit-out & Racking':'M3 17V7h12l6 4v6M5 7v10M5 10h8M5 13h8M9 7v10M6 19a1.5 1.5 0 100-3M16 19a1.5 1.5 0 100-3',
'Vending & Coffee Machines':'M5 3h10v18H5zM8 6h4M8 10h4v4H8zM17 11v8M17 13h3a2 2 0 010 4h-3',
'Waste Compactors & Balers':'M5 8h14v12H5zM5 12h14M9 8v12M15 8v12M7 5h10M12 3v2',
'Water Dispensers & Point-of-Use':'M12 3c3 4 5 7 5 10a5 5 0 01-10 0c0-3 2-6 5-10zM8 21h8',
'Weighing & Weighbridges':'M3 16h18M5 16v3M19 16v3M7 16l2-8h6l2 8M12 8V5',
'x-ray and inspection':'M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4M9 12h6M12 9v6',
 'Elevators':'M3 22V2H15V22H3Z M9 2V22 M18 7L20 4L22 7 M18 17L20 20L22 17',
 'Automatic Doors & Entrances':'M2 21V3H22V21 M3 21H8V7H3 M21 21H16V7H21 M10 12L8 14L10 16L8 14H16L14 12L16 14L14 16',
 'HVAC Units & Heat Pumps':'M2 4H22V20H2Z M11 7A5 5 0 1 1 11 17A5 5 0 1 1 11 7Z M11 12C7 8 15 7 11 12C15 16 7 17 11 12 M19 8V16',
 'Commercial Foodservice Equipment':'M3 2H21V22H3Z M3 7H21 M6 10H18V19H6Z M7 4.5H9M15 4.5H17',
 'Food & Beverage Processing':'M5 6H19V15Q19 19 12 20Q5 19 5 15Z M5 10H19 M9 2H15V6H9Z M12 20V22H20V18',
 'Robotics':'M3 22H16V19H3Z M6 19L4 12L11 5L14 8L9 13L12 19 M11 5L17 2L21 6L18 9L14 8 M21 6V12L18 15L15 12',
 'Power Transformers':'M4 8H20V21H4Z M8 8V2H6V8 M13 8V2H11V8 M18 8V2H16V8',
 'Diagnosis & Research Instruments (IVD & Lab Systems)':'M3 22H21V19H3Z M8 19Q3 14 8 9L11 12Q8 15 13 19 M9 3L13 1L18 9L14 11Z M12 15H20',
 'Material Handling & Forklifts':'M2 17V10H6V4H12L16 17H2 M16 17V3H19V19H23 M5 17A2.5 2.5 0 1 0 5 22A2.5 2.5 0 1 0 5 17Z M13 17A2.5 2.5 0 1 0 13 22A2.5 2.5 0 1 0 13 17Z',
 'Construction Equipment':'M5 17H15A2.5 2.5 0 0 1 15 22H5A2.5 2.5 0 0 1 5 17Z M4 17V10H10L14 14V17 M10 10L15 3L20 5L22 15 M19 14L23 15V19H19L17 17Z',
 'Turbomachinery & Compressors':'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2Z M12 12C7 12 5 8 9 5Q15 6 12 12 M12 12C14 7 19 8 20 12Q17 17 12 12 M12 12C17 16 13 21 9 18Q6 14 12 12',
 'Industrial Pumps':'M8 5H12A7 7 0 1 1 5 12V8H2V3H8Z M12 9A3 3 0 1 1 12 15A3 3 0 1 1 12 9Z M19 10H22V14H19 M8 18L6 22H18L16 18',
 'Money, Retail & Print Tech':'M3 3H21V21H3Z M6 6H18V11H6Z M6 15H18 M8 15V23L12 21L16 23V15',
 'High-Precision Metrology':'M3 5H21V8H3Z M5 8V19H8V13H12 M19 8V19H16V13H12 M12 5V8',
 'Power Generators':'M2 5H22V19H2Z M5 19V22H8V19 M16 19V22H19V19 M13 7L8 13H12L11 17L17 11H13Z',
 'Large Motors & Generators':'M6 4H18V19H6Z M6 7H3V16H6 M18 9H22V14H18 M9 7V16M12 7V16M15 7V16M4 19H20V22H4Z',
 'Sorting, Recycling & Intralogistics':'M4 16H20A3 3 0 0 1 20 22H4A3 3 0 0 1 4 16Z M4 19H20 M12 16V9L5 2M2 2H5V5 M12 9L19 2H22M19 5V2',
 'Telecom & Network Field Ops':'M6 22L12 8L18 22H6L15 15H9L18 22 M12 3V8 M8 2Q3 6 8 10 M16 2Q21 6 16 10',
 'EV Charging':'M3 22V2H15V22H3Z M10 5L6 10H10L8 15L13 9H9Z M15 18H18Q21 18 21 15V10 M19 5V10H23V5M20 5V2M22 5V2',
 'Mechanical Contractors':'M14 3Q19 1 22 5L17 8L16 12L12 13L5 21Q3 23 1 21Q0 19 2 17L10 9L11 5L14 3L13 7L17 8 M4 19L5 18',
 'Pulp, Paper & Process':'M7 3H17A4 4 0 0 1 17 11H7A4 4 0 0 1 7 3Z M7 6A1 1 0 1 1 7 8A1 1 0 1 1 7 6Z M17 11V21H3V11H7 M6 16H14',
 'Agri & Airfield Equipment':'M2 15V10H9V3H15L18 12H22V17H14L11 15H2 M9 6H14L16 10H9Z M7 13A4.5 4.5 0 1 0 7 22A4.5 4.5 0 1 0 7 13Z M19 16A3 3 0 1 0 19 22A3 3 0 1 0 19 16Z'
};
const DEF_ICON='M4 4h16v16H4zM4 10h16M10 4v16';
const MAJORS={
 'Material Handling & Forklifts':['Mitsubishi Logisnext','STILL','Clark','Combilift','Konecranes'],
 'Elevators':['Schindler','Orona','Wittur'],
 'Automatic Doors & Entrances':['Hormann','Novoferm','Record','Stanley Access'],
 'HVAC Units & Heat Pumps':['Viessmann','Vaillant','Bosch Home Comfort','Mitsubishi Electric LES'],
 'Diagnosis & Research Instruments (IVD & Lab Systems)':['Canon Medical','Fujifilm Healthcare','Mindray Europe','Getinge'],
 'EV Charging':['Kempower','ABB E-mobility','EVBox'],
 'Construction Equipment':['Wacker Neuson','Takeuchi','JCB','Kubota'],
 'Robotics':['Mitsubishi Electric FA','Denso Robotics','Epson Robots'],
 'Commercial Foodservice Equipment':['Rational','Hobart','Winterhalter','Middleby'],
 'Telecom & Network Field Ops':['KPN','Telenet','VodafoneZiggo','Open Fiber','Deutsche Telekom FS']
};
function majorsMissing(v){
  const have=new Set(fcos().filter(c=>c.v===v).map(c=>c.co.toLowerCase().replace(/[^a-z0-9]/g,'')));
  return (MAJORS[v]||[]).filter(m=>{const k=m.toLowerCase().replace(/[^a-z0-9]/g,'');return ![...have].some(h=>h.includes(k)||k.includes(h))});
}
function brandsSilentIn(v,cn){
  /* one card per operating group; a group counts as present in cn when any member has people there or sits there */
  const present=new Set();
  fcos().forEach(c=>{if(c.v===v&&(c.byc[cn]||c.hqc===cn))present.add(c.pg||c.co)});
  const groups={};
  fcos().forEach(c=>{
    if(c.v!==v)return;
    const g=c.pg||c.co;
    if(present.has(g))return;
    const ws=Object.keys(c.byc).filter(k=>k!=='Unknown'&&k!==HQK);
    if(!ws.length)return;
    const e=groups[g]=groups[g]||{co:g,where:new Set(),members:0};
    e.members++;
    ws.forEach(k=>e.where.add(k));
  });
  return Object.values(groups).map(e=>({co:e.co,where:Array.from(e.where).slice(0,3),members:e.members}));
}

const SEQS=[];

function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
/* fit-out certainty: how sure we are the account runs fitted van interiors, from converter customer stories */
const FO_LBL={confirmed:'Fitted vans',trial:'Fit-out trial',demo:'Demo van',partial:'Partial fit-out',workshop:'Workshop fit-out',to_verify:'Fit-out \u00b7 verify'};
function foChip(c){
  if(!c||!c.fo)return '';
  const st=c.fo==='confirmed'?'background:var(--wc-green-l80,#c2ffc2);color:#0a5d0a'
    :(c.fo==='to_verify'?'background:var(--wc-border-soft,#f1f3f5);color:var(--wc-text-2,#6c757d)'
    :'background:var(--wc-yellow-l80,#fef0db);color:#8a5503');
  return '<span class="fochip" title="'+esc(c.foe||'')+'" style="margin-left:6px;border-radius:999px;padding:1px 7px;font-size:.62rem;font-weight:600;vertical-align:2px;white-space:nowrap;'+st+'">'+(FO_LBL[c.fo]||esc(c.fo))+'</span>';
}
let CTYS=[];
function ctyOpts(){ const t=new Set(TARGET); COS.forEach(c=>c.ppl.forEach(p=>{if(p.cn&&p.cn!=='Unknown')t.add(p.cn)})); return [...t].sort(); }
function ctySel(i,p){
  const cur=p.scope==='intl'?'__intl':(p.cn&&p.cn!=='Unknown'?p.cn:'');
  let h='<select class="seqsel ctysel" aria-label="Country" onclick="event.stopPropagation()" onchange="setCountry('+i+',this.value)">';
  h+='<option value=""'+(cur===''?' selected':'')+'>no country</option>';
  h+='<option value="__intl"'+(cur==='__intl'?' selected':'')+'>HQ / International</option>';
  CTYS.forEach(c=>{h+='<option'+(c===cur?' selected':'')+'>'+esc(c)+'</option>'});
  return h+'</select>';
}
function setCountry(i,val){
  const p=LISTED[i]; if(!p)return;
  if(val==='__intl'){p.scope='intl'; persistPerson(p,{scope:'intl'});}
  else if(val===''){p.cn='Unknown'; p.scope='country'; persistPerson(p,{country:null,scope:'country'});}
  else {p.cn=val; p.scope='country'; persistPerson(p,{country:val,scope:'country'});}
  const c=COS.find(x=>x.co===(p.co||NAV.node.co)); if(c)recompute(c);
  render();
}
async function setNotion(co,val){
  const c=AC().find(x=>x.co===co); if(!c)return;
  c.ns=val||null;
  const {error}=await sb.from('companies').update({notion_status:val||null}).eq('name',co);
  flash(error?'write failed: '+error.message:(val?co+' marked in Notion as '+val:co+' cleared'));
  render();
}
function notionSel(c){
  const opts=['','lead','opportunity','deal'];
  return '<select class="seqsel" aria-label="Notion status" onclick="event.stopPropagation()" onchange="setNotion(\''+c.co.replace(/'/g,"\\'")+'\',this.value)">'+opts.map(o=>'<option value="'+o+'"'+((c.ns||'')===o?' selected':'')+'>'+(o?'Notion \u00b7 '+o:'Notion status')+'</option>').join('')+'</select>';
}
/* favorites: each user stars the verticals and countries they work; Focus keeps the home view to those */
function favStar(kind,name){
  const on=FAVS[kind].has(name);
  return '<button class="favb" title="'+(on?'Favorite \u00b7 click to release':'Make this a favorite')+'" style="background:none;border:0;cursor:pointer;font-size:1.05rem;line-height:1;padding:0;position:absolute;bottom:6px;right:8px;color:'+(on?'var(--wc-yellow-d25)':'var(--wc-text-3)')+'" onclick="event.stopPropagation();toggleFav(\''+kind+'\',\''+name.replace(/'/g,"\\'")+'\')">'+(on?'\u2605':'\u2606')+'</button>';
}
async function toggleFav(kind,name){
  if(!UID){flash('sign in first');return}
  if(FAVS[kind].has(name)){
    FAVS[kind].delete(name);
    await sb.from('user_favorites').delete().match({user_id:UID,kind:kind,name:name});
  }else{
    FAVS[kind].add(name);
    await sb.from('user_favorites').upsert({user_id:UID,kind:kind,name:name});
  }
  render();
}
function favFirst(arr,kind,key){
  const f=FAVS[kind];
  return [...arr.filter(x=>f.has(key?key(x):x)),...arr.filter(x=>!f.has(key?key(x):x))];
}
function icon(v){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+(ICONS[v]||DEF_ICON)+'"/></svg>'}
let fof='';
function fcos(){return COS.filter(c=>c.kind!=='group'&&(!play||c.play===play)&&(!fof||(fof==='fitted'?c.fo==='confirmed':(c.fo&&c.fo!=='confirmed'))))}
function coMotion(co,cn){ return co.ppl.some(p=>(!cn||p.cn===cn)&&INSEQ.includes(p.st)) }
/* sorting: every grid obeys sortMode, by count (default) or A to Z */
function sortNames(names,getN){return names.sort((a,b)=>sortMode==='az'?a.localeCompare(b):getN(b)-getN(a))}
function sortEnt(ent,getN){return ent.sort((a,b)=>sortMode==='az'?a[0].localeCompare(b[0]):getN(b[1])-getN(a[1]))}

/* ================= navigation ================= */
function go(p){ NAV.mx=false; NAV.set=false; BVCN=null; SEGCN=null; CNSEG=null; NAV.node={...NAV.node,...p}; render() }
function home(){ NAV.mx=false; NAV.set=false; BVCN=null; SEGCN=null; CNSEG=null; BRSEL=null; NAV.node={v:null,cn:null,co:null,rf:null,bv:null}; render() }

function renderCrumbs(){
  const c=document.getElementById('crumbs');
  let h='<button class="crumb" onclick="home()">Home</button>';
  const add=(label,fn,last)=>{h+='<span class="sep">\u203a</span><button class="crumb" '+(last?'disabled':'onclick="'+fn+'"')+'>'+esc(label)+'</button>'};
  if(NAV.mx&&!NAV.set&&NAV.tab==='matrix'){
    add('Market','mxLevelTop()',NAV.level==='top');
    if(NAV.level!=='top'&&NAV.node.bv) add(NAV.node.bv,'mxLevelVert()',NAV.level==='vert');
    if(NAV.level!=='top'&&NAV.level!=='vert'&&NAV.node.v) add(NAV.node.v,'',true);
    c.innerHTML=h; return;
  }
  const parts=[];
  if(axis==='v'&&NAV.node.bv) parts.push(['bv',NAV.node.bv]);
  if(axis==='v'&&NAV.node.v!==null) parts.push(['v',NAV.node.v]);
  if(axis==='cn'&&NAV.node.cn!==null) parts.push(['cn',NAV.node.cn]);
  if(axis==='rf'&&NAV.node.rf) parts.push(['rf',NAV.node.rf]);
  if(axis==='v'&&NAV.node.cn!==null) parts.push(['cn2',NAV.node.cn]);
  if(axis==='cn'&&NAV.node.v!==null) parts.push(['v2',NAV.node.v]);
  if(NAV.node.co!==null) parts.push(['co',NAV.node.co]);
  parts.forEach((p,i)=>{
    const last=i===parts.length-1;
    if(p[0]==='bv') add(p[1],"go({v:null,cn:null,co:null})",last);
    else if(p[0]==='v') add(p[1],"go({cn:null,co:null})",last);
    else if(p[0]==='cn') add(p[1],"go({v:null,co:null})",last);
    else if(p[0]==='rf') add(p[1],"go({v:null,cn:null,co:null})",last);
    else if(p[0]==='cn2') add(p[1],"go({co:null})",last);
    else if(p[0]==='v2') add(p[1],"go({co:null})",last);
    else add(p[1],'',true);
  });
  h+='<div class="axisseg" role="group" aria-label="Start axis">'+
    '<button class="'+(axis==='v'?'on':'')+'" onclick="setAxis(\'v\')">Verticals</button>'+
    '<button class="'+(axis==='cn'?'on':'')+'" onclick="setAxis(\'cn\')">Countries</button>'+
    '<button class="'+(axis==='rf'?'on':'')+'" onclick="setAxis(\'rf\')">Roles</button></div>';
  h+='<div class="axisseg" role="group" aria-label="Sort" style="margin-left:8px">'+
    '<button class="'+(sortMode==='n'?'on':'')+'" onclick="sortMode=\'n\';render()">By count</button>'+
    '<button class="'+(sortMode==='az'?'on':'')+'" onclick="sortMode=\'az\';render()">A\u2013Z</button></div>';
  h+='<div class="axisseg" role="group" aria-label="Focus" style="margin-left:8px">'+
    '<button class="'+(focusMode?'on':'')+'" title="Star tiles, then Focus keeps the home view to your favorites" onclick="focusMode=!focusMode;localStorage.setItem(\'wc_focus\',focusMode?\'1\':\'0\');render()">\u2605 Focus</button></div>';
  h+='<div class="axisseg" role="group" aria-label="Fit-out" style="margin-left:8px">'+
    '<button class="'+(fof===''?'on':'')+'" onclick="fof=\'\';render()">All</button>'+
    '<button class="'+(fof==='fitted'?'on':'')+'" title="Accounts with a confirmed van fit-out" onclick="fof=\'fitted\';render()">Fitted vans</button>'+
    '<button class="'+(fof==='signal'?'on':'')+'" title="Trial, demo, partial, workshop or to-verify fit-out evidence" onclick="fof=\'signal\';render()">Fit-out signals</button></div>';
  c.innerHTML=h;
}
function setAxis(a){
  axis=a; const atHome=(NAV.node.v===null&&NAV.node.cn===null&&NAV.node.co===null&&!NAV.node.rf&&!NAV.node.bv);
  if(!atHome){NAV.node={v:null,cn:null,co:null,rf:null,bv:null};}
  render();
  const sec=document.getElementById('sec-'+a);
  if(sec) sec.scrollIntoView({block:'start'});
}

/* ================= tile renderers ================= */

/* ---- right-column people block: roles filter + checkbox list + lead card + send bar ---- */
let roleF='', SEL=new Set(), CTX='', LISTED=[], LEADOPEN=null, EVC={};
let SEGTAB='countries', SEGCTX='', BRSEL=null, SEGCN=null, ENPROV='apollo', BVCN=null, BVCTX='', CNSEG=null, CNCTX='';
function enProv(p){ ENPROV=p; render() }
function enrowHTML(ps){
  const emN=ps.filter(p=>p.em).length, sqN=ps.filter(p=>INSEQ.includes(p.st)).length;
  return '<div class="enrow"><span class="meta" style="color:var(--wc-text-2);font-size:.78rem">'+ps.length+' people \u00b7 '+emN+' with an email'+(sqN?' \u00b7 '+sqN+' in a sequence':'')+'</span>'+
    '<span style="flex:1"></span><span class="meta" style="font-size:.74rem;color:var(--wc-text-2)">Enrich with</span>'+
    '<span class="segtabs" style="margin:0;padding:0">'+['apollo','lusha','meetalfred'].map(pv=>'<button class="segtab'+(ENPROV===pv?' on':'')+'" onclick="enProv(\''+pv+'\')">'+({apollo:'Apollo',lusha:'Lusha',meetalfred:'MeetAlfred'}[pv])+'</button>').join('')+'</span>'+
    '<button class="rsrch" onclick="enrichQueue()">\u26a1 Enrich selected</button></div>';
}
async function enrichQueue(){
  const picks=[...SEL].map(i=>LISTED[i]).filter(x=>x);
  if(!picks.length){flash('select people first');return}
  const ok=await writeIntent('enrich_people',{provider:ENPROV,person_ids:picks.map(p=>p.id),company:NAV.node.co||BRSEL||null,country:NAV.node.cn||SEGCN||BVCN||null,segment:NAV.node.v||CNSEG||null,count:picks.length});
  if(ok)flash(picks.length+' queued for '+ENPROV+' enrichment');
}
function segTab(t){ SEGTAB=t; render() }
function segCn(k){ SEGCN=(SEGCN===k?null:k); LEADOPEN=null; render() }
function bvCn(k){ BVCN=(BVCN===k?null:k); LEADOPEN=null; render() }
function cnSeg(v){ CNSEG=(CNSEG===v?null:v); LEADOPEN=null; render() }
function brSel(g){ BRSEL=g; LEADOPEN=null; render() }
function brBack(){ BRSEL=null; LEADOPEN=null; render() }
let PSORT={k:'',d:1};
function pSort(k){ if(PSORT.k===k)PSORT.d=-PSORT.d; else PSORT={k:k,d:1}; LEADOPEN=null; render() }
function pHdr(label,k,extra){ const on=PSORT.k===k; return '<span class="plhx'+(extra||'')+'" role="button" tabindex="0" onclick="pSort(\''+k+'\')">'+label+(on?(PSORT.d>0?' \u25b2':' \u25bc'):'')+'</span>' }
function peopleBlock(ps, ctx, showCompany, ri){
  ri=ri||{};
  if(ctx!==CTX){CTX=ctx;SEL=new Set();roleF='';LEADOPEN=null}
  const rc={}; ps.forEach(p=>{rc[p.rf]=(rc[p.rf]||0)+1});
  let h='<div class="secttl" style="max-width:none">People</div><div class="rt">';
  h+='<button class="rtile'+(roleF?'':' on')+'" onclick="roleF=\'\';LEADOPEN=null;render()">All<span class="n">'+ps.length+'</span></button>';
  Object.entries(rc).sort((a,b)=>sortMode==='az'?a[0].localeCompare(b[0]):b[1]-a[1]).forEach(([rf,n])=>{
    h+='<button class="rtile'+(roleF===rf?' on':'')+'" onclick="roleF=\''+rf.replace(/'/g,"\\'")+'\';LEADOPEN=null;render()" ondragover="event.preventDefault()" ondrop="dropRole(event,\''+rf.replace(/'/g,"\\'")+'\')">'+esc(rf)+'<span class="n">'+n+'</span></button>';
  });
  DOT_ROLES.filter(rf=>!rc[rf]).forEach(rf=>{
    h+='<button class="rtile ghostr" ondragover="event.preventDefault()" ondrop="dropRole(event,\''+rf.replace(/'/g,"\\'")+'\')" onclick="openResearch(\''+(ri.v||'').replace(/'/g,"\\'")+'\',\''+(ri.cn||'').replace(/'/g,"\\'")+'\',\''+(ri.co||'').replace(/'/g,"\\'")+'\',\''+rf.replace(/'/g,"\\'")+'\')">'+esc(rf)+'<span class="n">0</span> \u26a1</button>';
  });
  h+='</div>';
  CTYS=ctyOpts();
  LISTED=ps.filter(p=>!roleF||p.rf===roleF);
  if(PSORT.k){
    const kf={n:p=>p.n||'',t:p=>p.t||'',co:p=>p.co||'',cn:p=>(p.scope==='intl'?HQK:(p.cn||'')),rf:p=>p.rf||'',uc:p=>p.uc||DEF_SEQ[p.rf]||'',st:p=>p.st||''}[PSORT.k];
    if(kf)LISTED=LISTED.slice().sort((a,b)=>PSORT.d*String(kf(a)).localeCompare(String(kf(b))));
  }
  h+='<div class="plist'+(showCompany?'':' nocomp')+'">';
  if(LISTED.length)h+='<div class="plr plh"><span></span>'+pHdr('Name','n')+pHdr('Title \u00b7 Role','t')+'<span></span>'+(showCompany?pHdr('Company','co'):'')+pHdr('Country','cn')+pHdr('Sequence','uc')+pHdr('State','st',' sthdr')+'</div>';
  h+=LISTED.map((p,i)=>{
    const owned=(p.st==='contacted'||p.st==='suppressed');
    const def=p.uc||DEF_SEQ[p.rf]||'\u2014';
    const ctrl=owned
      ?'<span class="pill" style="border-color:var(--wc-red);color:var(--wc-red)">Notion owns</span>'
      :'<select id="seqsel-'+i+'" class="seqsel" aria-label="Sequence" onclick="event.stopPropagation()" onchange="if(this.value===NEWSEQ)newSeqFromList('+i+')">'+seqOptsFor(p).map(o=>'<option'+(o===def?' selected':'')+'>'+o+'</option>').join('')+'</select>';
    const drag=' draggable="true" ondragstart="window.DRAGI='+i+'"';
    return '<div class="plr" onclick="openLead('+i+')"'+drag+'><input type="checkbox" id="selcb-'+i+'" '+(owned?'disabled':'')+(SEL.has(i)?' checked':'')+' onclick="event.stopPropagation()" onchange="SEL.has('+i+')?SEL.delete('+i+'):SEL.add('+i+');updSel()">'+
      '<span class="pn" title="'+esc(p.n)+'">'+esc(p.n)+'</span>'+
      '<span class="pt" title="'+esc(p.t)+'">'+esc(p.t)+'<span class="ptrf">'+esc(p.rf)+(p.rg?' \u00b7 '+esc(p.rg):'')+'</span></span>'+
      '<button class="libtn'+(p.lc?' conn':'')+'" title="'+(p.lc?'Connected since '+esc(p.lc):(p.li?'LinkedIn profile':'Find on LinkedIn'))+'" onclick="event.stopPropagation();openLi('+i+')">'+LIICON+'</button>'+
      (showCompany?'<span class="co2 colink" role="link" tabindex="0" title="'+esc(p.co||'')+'" onclick="event.stopPropagation();go({co:\''+mxQ(p.co||'')+'\',cn:'+(bucketKey(p)!=='Unknown'?('\''+mxQ(bucketKey(p))+'\''):'null')+'})">'+esc(p.co||'')+'</span>':'')+
      ctySel(i,p)+
      ctrl+
      '<span class="pill stpill" title="'+esc(STATE_HELP[p.st]||'')+'">'+esc(p.st)+'</span></div>'+
      (LEADOPEN===i?leadCard(p,i):'');
  }).join('')+(LISTED.length?'':'<div class="plr plempty">Nothing matches this role here yet.</div>')+'</div>';
  h+='<div class="selbar" id="selbar" ondragover="event.preventDefault()" ondrop="dropSel(event)">'+selbarHTML()+'</div>';
  return h;
}

/* ---- lead card: the usual lead thing, per person ---- */
function evHTML(p){
  const evs=EVC[p.id];
  if(!evs) return '<div style="color:var(--wc-text-3)">loading touches\u2026</div>';
  if(!evs.length) return '<div style="color:var(--wc-text-3)">No touches logged yet.</div>';
  return evs.map(e=>'<div class="lc-ev"><span class="pill">'+esc(e.event_kind)+'</span> '+esc(e.channel||'')+(e.use_case?' \u00b7 '+esc(e.use_case):'')+(e.step_no?' \u00b7 step '+e.step_no:'')+(e.classification?' \u00b7 '+esc(e.classification):'')+(e.note?' \u00b7 '+esc(e.note):'')+' <span class="lc-dt">'+esc((e.occurred_at||'').slice(0,10))+'</span></div>').join('');
}
function leadCard(p,i){
  const c=COS.find(x=>x.co===p.co)||{};
  const liHref=liU(p);
  return '<div class="leadcard" onclick="event.stopPropagation()">'+
    '<div class="lch">'+esc(p.n)+'<span style="font-weight:400;color:var(--wc-text-2)">'+esc(p.t)+'</span><span class="pill">'+esc(p.co||'')+'</span>'+(c.pg?'<span class="pill">'+esc(c.pg)+' group</span>':'')+(p.rg?'<span class="pill">'+esc(p.rg)+'</span>':'')+'<span class="pill '+(RKEY[p.rf]||'')+'">'+esc(p.rf)+'</span><span class="pill">'+esc(p.st)+'</span></div>'+
    '<div class="lc-row"><button class="rsrch" onclick="event.stopPropagation();editPerson('+i+')">\u270e Edit person</button><a href="'+esc(liHref)+'" target="_blank" rel="noopener">'+(p.li?'LinkedIn profile \u2197':'Find on LinkedIn \u2197')+'</a>'+
    '<span>'+(p.em?esc(p.em):'no email yet')+(p.eq?' <span class="pill">'+esc(p.eq)+'</span>':'')+'</span>'+
    '<span>'+(p.ph?esc(p.ph):'no phone yet')+'</span>'+
    '<button class="btn-sm" onclick="enrichLead('+i+')">Enrich with Lusha</button></div>'+
    '<div class="lc-lbl">Reach-out effort</div><div id="lc-ev">'+evHTML(p)+'</div>'+
    '<div class="lc-lbl">Log a call</div><div class="lc-row">'+
    '<select id="lc-cls" class="seqsel"><option value="">how it went</option><option>positive</option><option>neutral</option><option>negative</option></select>'+
    '<input id="lc-note" class="lc-note" placeholder="one line on the call">'+
    '<button class="btn-sm" onclick="logCall(\''+p.id+'\')">Log call</button></div>'+
    '<div class="lc-lbl">Outcome</div><div class="lc-row">'+
    '<button class="btn-sm dark" onclick="leadOutcome('+i+',true)">Success \u2192 Notion lead</button>'+
    '<button class="btn-sm warn" onclick="leadOutcome('+i+',false)">Failure \u2192 out of the campaign engine</button></div>'+
    '</div>';
}
function openLead(i){
  LEADOPEN=(LEADOPEN===i?null:i);
  render();
  if(LEADOPEN!==null&&LISTED[LEADOPEN]) loadEvents(LISTED[LEADOPEN]);
}
async function loadEvents(p){
  if(EVC[p.id]){return}
  const {data,error}=await sb.from('outbound_events').select('event_kind,channel,use_case,step_no,classification,note,occurred_at').eq('person_id',p.id).order('occurred_at',{ascending:false}).limit(50);
  if(error){console.error('events',error)}
  EVC[p.id]=data||[];
  const el=document.getElementById('lc-ev'); if(el) el.innerHTML=evHTML(p);
}
async function logCall(pid){
  const cls=(document.getElementById('lc-cls')||{}).value||'';
  const note=((document.getElementById('lc-note')||{}).value||'').trim();
  const {error}=await sb.from('outbound_events').insert({person_id:pid,event_kind:'call',channel:'phone',classification:cls||null,note:note||null,source:'cockpit',source_ref:'call:'+pid+':'+Date.now(),occurred_at:new Date().toISOString()});
  flash(error?'log failed: '+error.message:'call logged');
  if(!error){TODAY.calls++; delete EVC[pid]; const p=LISTED[LEADOPEN]; if(p&&p.id===pid) loadEvents(p);}
}
async function enrichLead(i){
  const p=LISTED[i]; if(!p)return;
  const ok=await writeIntent('verify',{person_id:p.id,fields:['email','phone','linkedin_url'],source:'lead_card'});
  if(ok)flash('queued for Lusha');
}
async function leadOutcome(i,success){
  const p=LISTED[i]; if(!p)return;
  const kind=success?'moved_to_notion':'suppressed';
  const {error}=await sb.from('outbound_events').insert({person_id:p.id,event_kind:kind,channel:'cockpit',classification:success?'positive':'negative',source:'cockpit',source_ref:kind+':'+p.id+':'+Date.now(),occurred_at:new Date().toISOString()});
  if(error){flash('outcome failed: '+error.message);return}
  if(success)TODAY.notion++;
  p.st=success?'notion_owned':'suppressed';
  await persistPerson(p,{state:p.st});
  delete EVC[p.id];
  const c=COS.find(x=>x.co===p.co); if(c)recompute(c);
  render();
}
function updSel(){const e=document.getElementById('selbar');if(e)e.innerHTML=selbarHTML()}
async function saveStep(){
  const st=curSeq.steps[curStep]; if(!st||!st.row){flash('this step has no database row');return}
  const subj=document.querySelector('#ovbox .msub'); const body=document.querySelector('#ovbox .mbody, #ovbox .btxt'); const tim=document.querySelector('#ovbox .mtime');
  const upd={subject:subj?subj.innerText.trim():st.subject,body:body?body.innerText:st.row.body};
  if(tim)upd.timing=tim.innerText.trim();
  const {error}=await sb.from('sequence_steps').update(upd).eq('id',st.row.id);
  if(!error)logEdit('sequence step',curSeq.title+' \u00b7 step '+st.row.step_no,'update',{subject:st.row.subject,timing:st.row.timing},upd);
  flash(error?'save failed: '+error.message:'step saved');
}

/* ===== Matrix: market x geography, Lovable navigation on live data ===== */

function mxLens(l){ NAV.lens=l; render() }
function mxAdd(kind){ NAV.add=kind; render() }
async function mxAddSave(kind){
  const el=document.getElementById('addname'); const name=el?el.value.trim():'';
  if(!name){flash('name first');return}
  if(kind==='vertical'){
    const {error}=await sb.from('verticals').insert({name:name,qa_status:'draft',updated_by:'cockpit'});
    if(error){flash('insert failed: '+error.message);return}
    VLIST.push(name); NAV.add=null; NAV.node.bv=name; NAV.level='vert';
  } else {
    const {error}=await sb.from('segments').insert({name:name,vertical_name:NAV.node.bv,play:'ATLAS'});
    if(error){flash('insert failed: '+error.message);return}
    SEGLIST.push({name:name,vertical_name:NAV.node.bv});
    await sb.from('lens_assumptions').upsert({segment_name:name,unit_kind:'units_under_standard',updated_by:'cockpit'},{onConflict:'segment_name'});
    LENSA[name]=LENSA[name]||{segment_name:name,unit_kind:'units_under_standard',attach_rate:1};
    NAV.add=null;
  }
  render();
}
function mxAddRow(kind,colsN){
  if(kind==='segment'&&NAV.add===kind)
    return '<tr><td class="rowh2"><input id="addname" class="addin" placeholder="New segment name" onkeydown="if(event.key===\'Enter\')mxAddSave(\'segment\')"></td>'+
      '<td colspan="'+colsN+'" style="text-align:left"><button class="rsrch" onclick="mxAddSave(\'segment\')">Save</button> <button class="rsrch" style="background:var(--wc-surface);border-color:var(--wc-border);color:var(--wc-text-2)" onclick="NAV.add=null;render()">Cancel</button></td></tr>';
  return '<tr><td class="rowh2"><button class="addrow" onclick="mxAdd(\''+kind+'\')">+ Add a '+kind+'</button></td><td colspan="'+colsN+'"></td></tr>';
}
function vertModal(){
  if(NAV.add!=='vertical')return '';
  return '<div class="vmask" onclick="if(event.target===this){NAV.add=null;render()}">'+
    '<div class="vmodal" role="dialog" aria-label="New vertical">'+
    '<div class="vmh"><span>New vertical</span><span class="vmreq">* = Required</span></div>'+
    '<div class="vmsect">Information</div>'+
    '<div class="vmgrid">'+
    '<div class="vmf"><label><b class="req">*</b> Name</label><input id="nv-name" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>First segments, one per line</label><textarea id="nv-segs" rows="4" onkeydown="event.stopPropagation()"></textarea></div>'+
    '<div class="vmf wide"><label>Description</label><textarea id="nv-desc" rows="3" onkeydown="event.stopPropagation()"></textarea></div>'+
    '</div>'+
    '<div class="vmfoot">'+
    '<button class="vbtn ghost" onclick="NAV.add=null;render()">Cancel</button>'+
    '<button class="vbtn ghost" onclick="mxVertSave(false)">Save</button>'+
    '<button class="vbtn main" onclick="mxVertSave(true)">\u26a1 Save and order the double double</button>'+
    '</div></div></div>';
}
async function mxVertSave(research){
  const gv=id=>{const e=document.getElementById(id);return e?e.value.trim():''};
  const name=gv('nv-name'); if(!name){flash('Complete the name field.');return}
  const desc=gv('nv-desc');
  const segs=gv('nv-segs').split('\n').map(x=>x.trim()).filter(x=>x);
  const {error}=await sb.from('verticals').insert({name:name,description:desc||null,qa_status:'draft',updated_by:'cockpit'});
  if(error){flash('insert failed: '+error.message);return}
  VLIST.push(name);
  for(const sg of segs){
    const r=await sb.from('segments').insert({name:sg,vertical_name:name,play:'ATLAS'});
    if(r.error){flash('segment '+sg+': '+r.error.message)}else{
      SEGLIST.push({name:sg,vertical_name:name});
      await sb.from('lens_assumptions').upsert({segment_name:sg,unit_kind:'units_under_standard',updated_by:'cockpit'},{onConflict:'segment_name'});
      LENSA[sg]=LENSA[sg]||{segment_name:sg,unit_kind:'units_under_standard',attach_rate:1};
    }
  }
  if(research){
    await writeIntent('research_vertical',{vertical:name,description:desc,segments:segs,method:'double double',target:'vertical brief, segment ICP cards, companies and people'});
    flash('Research ordered. The night run and the GPT passes take it from here.');
  }
  NAV.add=null; NAV.node.bv=name; NAV.level='vert'; render();
}
let GAPQ=new Set();
function mxGap(seg,cn){ NAV.gap={seg:seg,cn:cn}; NAV.tab='gap'; render() }
async function mxGapOrder(){
  const g=NAV.gap; const co=fcos().find(c=>c.v===g.seg)||{};
  const ok=await writeIntent('research_gap',{segment:g.seg,country:g.cn,vertical:co.vt||null,method:'double double',target:'companies + people for this intersection'});
  if(ok){GAPQ.add(g.seg+'|'+g.cn);render()}
}
async function mxGapVerdict(v){
  const g=NAV.gap;
  const {error}=await sb.from('cell_verdicts').upsert({segment_name:g.seg,country:g.cn,verdict:v,verified_by:'cockpit',verified_at:new Date().toISOString()},{onConflict:'segment_name,country'});
  if(error){flash('write failed: '+error.message);return}
  if(v==='verified_empty')VERD[g.seg+'|'+g.cn]=true; else delete VERD[g.seg+'|'+g.cn];
  render();
}
function gapPage(){
  const g=NAV.gap; const p=PROFILES[g.seg]; const vfd=VERD[g.seg+'|'+g.cn]; const q=GAPQ.has(g.seg+'|'+g.cn);
  let h='<div class="mx2 mxpage"><div class="mxtop"><button class="mxback" onclick="NAV.tab=\'matrix\';render()" aria-label="Back">\u2190</button><span class="mxbt">Gap</span></div>';
  h+='<div class="mxh1">'+esc(g.seg)+'</div><div class="mxsub">'+esc(g.cn)+' \u00b7 0 companies with people here</div>';
  if(p&&p.description)h+='<div class="mxhint" style="margin-top:12px">'+esc(p.description)+'</div>';
  if(!p)h+='<div class="mxhint" style="margin-top:12px">This segment has an empty ICP card too; the double double fills both.</div>';
  const mc=CMAC[g.cn];
  if(mc)h+='<div class="mxsub" style="margin-top:8px">'+esc(g.cn)+': '+(mc.population/1e6).toFixed(1)+'M people \u00b7 GDP/head PPP $'+Math.round(mc.gdp_pc_ppp/1000)+'k \u00b7 manufacturing VA $'+(mc.manufacturing_va_usd/1e9).toFixed(0)+'B \u00b7 World Bank '+(mc.ref_year||'')+'</div>';
  if(vfd){
    h+='<div class="mxsect">Verified empty</div><div class="mxhint">This intersection is checked and holds no addressable business for the segment. The gap scan passes over it.</div>';
    h+='<button class="mxghost" style="text-align:left;padding-left:0" onclick="mxGapVerdict(\'open\')">Reopen the intersection</button>';
  } else if(q){
    h+='<div class="mxsect">Research ordered</div><div class="mxhint">The double double is queued: companies first, then people with roles, sources from 2024 or later. Results land in this cell.</div>';
  } else {
    h+='<div class="mxsect">Two ways to close this gap</div>';
    h+='<button class="mxbig" onclick="mxGapOrder()">\u26a1 Order the research</button>';
    h+='<div class="mxhint" style="margin:6px 0 16px">Finds the businesses with direct operations here and the people who run service, aftermarket and EHS.</div>';
    h+='<button class="mxbig" style="background:var(--wc-surface);border:1px solid var(--wc-border);color:var(--wc-text)" onclick="mxGapVerdict(\'verified_empty\')">Mark verified empty</button>';
    h+='<div class="mxhint" style="margin-top:6px">States that this segment has no addressable business in '+esc(g.cn)+'. The scan skips it from then on; a tap here reopens it.</div>';
  }
  h+='</div>';
  return h;
}
let OPSTAT=null;
function setToggle(){ NAV.set=!NAV.set; if(NAV.set&&!OPSTAT)loadOps(); render() }
async function loadOps(){
  const [iq,ar]=await Promise.all([
    sb.from('intents').select('kind,status,created_at').order('created_at',{ascending:false}).limit(200),
    sb.from('assignments').select('use_case,segment_name,country,created_at')
  ]);
  const rows=iq.data||[];
  const sum={queued:{},done:{},last:rows[0]?rows[0].created_at:null};
  rows.forEach(r=>{ const b=(r.status==='queued')?sum.queued:(r.status==='done'?sum.done:null); if(b)b[r.kind]=(b[r.kind]||0)+1 });
  const g={}; (ar.data||[]).forEach(r=>{ const k=(r.segment_name||'?')+'|'+(r.country||'HQ')+'|'+(r.use_case||'?');
    g[k]=g[k]||{seg:r.segment_name||'Unmapped',cn:r.country,uc:r.use_case||'',n:0,last:''}; g[k].n++; if((r.created_at||'')>g[k].last)g[k].last=r.created_at||'' });
  OPSTAT={intents:sum,assignments:(ar.data||[]).length,camps:Object.values(g).sort((a,b)=>b.last.localeCompare(a.last))};
  if(NAV.set)render();
}
const APPV='60';
let SSRT={fin:['name',1],drv:['name',1],deal:['signed_on',-1]};
function setSrt(t,k){ const c=SSRT[t]; SSRT[t]=(c[0]===k)?[k,-c[1]]:[k,(k==='name'||k==='company_name')?1:-1]; render() }
function thSort(t,k,lb,num){ const c=SSRT[t]; const on=c[0]===k; return '<th'+(num?' class="tnum"':'')+'><button class="thb'+(on?' on':'')+'" onclick="setSrt(\''+t+'\',\''+k+'\')">'+lb+(on?(c[1]>0?' \u25b4':' \u25be'):'')+'</button></th>' }
let DM=null, DELC=null;
function openDeal(id,clone){
  if(id==null){ DM={id:null,row:{product:'ATLAS',stage:'signed',order_kind:'subscription'}}; }
  else{ const r=DEALS.find(x=>String(x.id)===String(id)); if(!r)return; DM={id:clone?null:r.id,row:Object.assign({},r)}; }
  render();
}
function dealModal(){
  if(!DM)return '';
  const r=DM.row; const v=f=>r[f]!=null?esc(String(r[f])):'';
  const sel=(id,opts,cur)=>'<select id="'+id+'">'+opts.map(o=>'<option value="'+o[0]+'"'+(o[0]===cur?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
  const segs=Object.keys(LENSA).sort();
  return '<div class="vmask" onclick="if(event.target===this){DM=null;render()}"><div class="vmodal" role="dialog" aria-label="Deal">'+
    '<div class="vmh"><span>'+(DM.id?'Edit deal':'New deal')+'</span><span class="vmreq">* = Required</span></div>'+
    '<div class="vmsect">Information</div><div class="vmgrid">'+
    '<div class="vmf"><label><b class="req">*</b> Company</label><input id="dl-co" list="dl-cos" value="'+v('company_name')+'" onkeydown="event.stopPropagation()"><datalist id="dl-cos">'+fcos().map(c=>'<option value="'+esc(c.co)+'">').join('')+'</datalist></div>'+
    '<div class="vmf"><label>Opportunity</label><input id="dl-opp" value="'+v('opportunity')+'" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>Segment</label><input id="dl-seg" list="dl-segs" value="'+v('segment_name')+'" onkeydown="event.stopPropagation()"><datalist id="dl-segs">'+segs.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>'+
    '<div class="vmf"><label>Country</label><input id="dl-cn" list="dl-cns" value="'+v('country')+'" onkeydown="event.stopPropagation()"><datalist id="dl-cns">'+TARGET.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>'+
    '<div class="vmf"><label>Product</label>'+sel('dl-pr',[['ATLAS','ATLAS'],['SENTINEL','SENTINEL']],r.product||'ATLAS')+'</div>'+
    '<div class="vmf"><label>Stage</label>'+sel('dl-st',[['signed','Signed'],['pilot','Pilot'],['proposal','Proposal']],r.stage||'signed')+'</div>'+
    '</div><div class="vmsect">Order shape</div><div class="vmgrid">'+
    '<div class="vmf"><label>Order kind</label>'+sel('dl-ok',[['subscription','Subscription'],['credits','Credits'],['licences','User licences'],['one_off','One-off'],['replenishment','Replenishment'],['pilot','Pilot']],r.order_kind||'subscription')+'</div>'+
    '<div class="vmf"><label>Unit basis</label>'+sel('dl-ub',[['tracked_units_yr','Tracked units / yr'],['handovers_yr','Handovers / yr'],['acceptances_yr','Acceptances / yr'],['commissionings_yr','Commissionings / yr'],['user_licences','User licences'],['credits','Credits'],['hardware_units','Hardware units']],r.unit_basis||'tracked_units_yr')+'</div>'+
    '<div class="vmf"><label>Units</label><input id="dl-un" type="number" value="'+v('units')+'" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>Unit price \u20ac</label><input id="dl-up" type="number" step="0.01" value="'+v('unit_price_eur')+'" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>ACV \u20ac / yr</label><input id="dl-acv" type="number" value="'+v('acv_eur')+'" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>One-off \u20ac</label><input id="dl-off" type="number" value="'+v('one_off_eur')+'" onkeydown="event.stopPropagation()"></div>'+
    '<div class="vmf"><label>Signed on</label><input id="dl-on" type="date" value="'+v('signed_on')+'"></div>'+
    '<div class="vmf wide"><label>Notes</label><textarea id="dl-nt" rows="2" onkeydown="event.stopPropagation()">'+v('notes')+'</textarea></div>'+
    '</div><div class="vmfoot"><button class="vbtn ghost" onclick="DM=null;render()">Cancel</button><button class="vbtn main" onclick="saveDeal()">Save</button></div>'+
    '</div></div>';
}
async function saveDeal(){
  const gv=id=>{const e=document.getElementById(id);return e?e.value.trim():''};
  const co=gv('dl-co'); if(!co){flash('Complete the company field.');return}
  const num=x=>x===''?null:parseFloat(x);
  const row={company_name:co,opportunity:gv('dl-opp')||null,segment_name:gv('dl-seg')||null,country:gv('dl-cn')||null,
    product:gv('dl-pr'),stage:gv('dl-st'),order_kind:gv('dl-ok'),unit_basis:gv('dl-ub'),
    units:num(gv('dl-un')),unit_price_eur:num(gv('dl-up')),acv_eur:num(gv('dl-acv'))||0,one_off_eur:num(gv('dl-off')),
    signed_on:gv('dl-on')||null,notes:gv('dl-nt')||null,source:'cockpit'};
  let res;
  if(DM.id!=null){ res=await sb.from('deals').update(row).eq('id',DM.id).select() }
  else{ res=await sb.from('deals').insert(row).select() }
  if(res.error){flash('save failed: '+res.error.message);return}
  if(DM.id!=null){ const i=DEALS.findIndex(x=>String(x.id)===String(DM.id)); if(i>=0)DEALS[i]=res.data[0] }
  else DEALS.push(res.data[0]);
  DM=null; flash('saved'); render();
}
async function delDeal(id){
  if(String(DELC)!==String(id)){ DELC=id; render(); return }
  const {error}=await sb.from('deals').delete().eq('id',id);
  if(error){flash('delete failed: '+error.message);return}
  DEALS=DEALS.filter(x=>String(x.id)!==String(id)); DELC=null; render();
}
function eur(n){ if(!n)return '\u00b7'; return '\u20ac'+(n>=1e6?(n/1e6).toFixed(n>=1e7?0:1)+'M':n>=1e3?Math.round(n/1e3)+'k':Math.round(n)) }
function tamOf(seg){ const a=LENSA[seg]; if(!a||!a.units_per_office||!a.price_eur_unit_year)return 0; return a.units_per_office*a.price_eur_unit_year*(a.attach_rate||1) }
function lensReady(){ return Object.values(LENSA).some(a=>a.units_per_office&&a.price_eur_unit_year) }
const DRVF={manufacturing_va:'manufacturing_va_usd',population:'population',gdp_pc_ppp:'gdp_pc_ppp',robot_density:'robot_density'};
function expectedOf(seg,cn,nco){
  const a=LENSA[seg]; if(!a||!a.price_eur_unit_year)return 0;
  const d=SDRV[seg];
  if(d&&d.benchmark_units){
    const bm=d.benchmark_country||GSET.benchmark_country||'Germany';
    const mB=CMAC[bm], mC=CMAC[cn];
    const f=DRVF[d.driver_kind||'manufacturing_va'];
    if(mB&&mC&&mB[f]&&mC[f]) return d.benchmark_units*(mC[f]/mB[f])*a.price_eur_unit_year*(a.attach_rate||1);
  }
  if(nco&&a.units_per_office) return nco*a.units_per_office*a.price_eur_unit_year*(a.attach_rate||1);
  return 0;
}
function expReady(){ return lensReady()||Object.keys(SDRV).some(k=>SDRV[k].benchmark_units&&LENSA[k]&&LENSA[k].price_eur_unit_year) }
function eurHeat(n,g){ const p=g?'g':'h'; return n>=1e6?p+'4':n>=25e4?p+'3':n>=5e4?p+'2':n>0?p+'1':'h0' }
function revAt(f){ return DEALS.filter(d=>d.stage==='signed'&&f(d)).reduce((a,d)=>a+(+d.acv_eur||0),0) }
function lensHint(){
  if(NAV.lens==='tam'&&!lensReady())return '<div class="mxhint">TAM reads units and prices from Settings. Set them there and these cells fill live.</div>';
  if(NAV.lens==='exp'&&!expReady())return '<div class="mxhint">Expected reads per-company units and prices from Settings, scaled by the country macros where a benchmark is set.</div>';
  return '';
}
function segVtMap(cos){ const m={}; cos.forEach(c=>{ if(!m[c.v])m[c.v]=c.vt||'Unmapped' }); return m }
/* one stats module (convergence stage 1): every count and lens value both modes show comes from here */
let NS={};
function nodeStats(scope){
  scope=scope||{};
  const key=(scope.vt||'')+'|'+(scope.seg||'')+'|'+(scope.cn||'');
  if(NS[key])return NS[key];
  let cos=fcos();
  if(scope.vt)cos=cos.filter(c=>(c.vt||'Unmapped')===scope.vt);
  if(scope.seg)cos=cos.filter(c=>c.v===scope.seg);
  const svt=segVtMap(fcos());
  const inRev=d=>(!scope.seg||d.segment_name===scope.seg)&&(scope.seg||!scope.vt||(svt[d.segment_name]||'Unmapped')===scope.vt)&&(!scope.cn||d.country===scope.cn);
  let r;
  if(scope.cn){
    const cn=scope.cn;
    const present=cos.filter(c=>c.byc[cn]);
    const live=present.filter(c=>mxPpl(c,cn)>0);
    const perSeg={}; live.forEach(c=>{perSeg[c.v]=(perSeg[c.v]||0)+1});
    let expSegs=Object.keys(perSeg);
    if(scope.seg)expSegs=[scope.seg];
    else if(scope.vt)SEGLIST.forEach(x=>{if((x.vertical_name||'Unmapped')===scope.vt&&expSegs.indexOf(x.name)<0)expSegs.push(x.name)});
    let seq=0,em=0; present.forEach(c=>c.ppl.forEach(p=>{if(bucketKey(p)!==cn)return; if(INSEQ.includes(p.st))seq++; if(p.em)em++;}));
    r={cos:present.length,live:live.length,
       ppl:present.reduce((a,c)=>a+mxPpl(c,cn),0),
       segs:new Set(present.map(c=>c.v)).size,
       segsLive:Object.keys(perSeg).length,
       fo:present.filter(c=>c.fo).length,
       covered:0,seq:seq,em:em,
       tam:live.reduce((a,c)=>a+tamOf(c.v),0),
       exp:expSegs.reduce((a,sg)=>a+expectedOf(sg,cn,perSeg[sg]||0),0),
       rev:revAt(inRev)};
  }else{
    const ctr=new Set(); let ppl=0,pplX=0,offN=0,tam=0,seq=0,em=0;
    cos.forEach(c=>{
      Object.entries(c.byc).forEach(([cn,m])=>{
        const n=Object.values(m).reduce((a,b)=>a+b,0);
        ppl+=n;
        if(cn!=='Unknown'){ pplX+=n; if(cn!==HQK){ ctr.add(cn); offN++; if(n>0)tam+=tamOf(c.v) } }
      });
      c.ppl.forEach(p=>{if(INSEQ.includes(p.st))seq++; if(p.em)em++});
    });
    r={cos:cos.length,live:cos.filter(c=>c.n>0).length,ppl:ppl,pplX:pplX,offN:offN,em:em,
       segs:new Set(cos.map(c=>c.v)).size,segsLive:0,
       fo:cos.filter(c=>c.fo).length,
       covered:TARGET.filter(t=>ctr.has(t)).length,seq:seq,
       tam:tam,exp:0,rev:revAt(inRev)};
  }
  NS[key]=r; return r;
}
let CAMPROWS=null;
const MXREGS=['EU','NA','LATAM','MEA-T','APAC'];
const MXEU=new Set(['Netherlands','Germany','France','Spain','Italy','United Kingdom','Switzerland','Belgium','Austria','Sweden','Denmark','Finland','Norway','Poland','Czech Republic','Ireland','Portugal','Romania','Greece','Hungary','Slovakia','Slovenia','Croatia','Bulgaria','Lithuania','Latvia','Estonia','Luxembourg','Ukraine','Serbia','Iceland']);
const MXNA=new Set(['United States','Canada','Mexico']);
const MXLATAM=new Set(['Brazil','Argentina','Chile','Colombia','Peru']);
const MXMEA=new Set(['Turkey','T\u00fcrkiye','United Arab Emirates','Saudi Arabia','Qatar','Kuwait','Oman','Bahrain','Israel','Egypt','South Africa','Morocco','Nigeria','Kenya','Algeria','Tunisia','Ivory Coast','C\u00f4te d\u2019Ivoire','Senegal','Gabon','Cameroon','Ghana','DR Congo','Congo']);
function regionOf(cn){ const r=REGION_OF[cn]; if(r)return r==='MEA'?'MEA-T':(r==='Europe'?'EU':r); if(MXEU.has(cn))return 'EU'; if(MXNA.has(cn))return 'NA'; if(MXLATAM.has(cn))return 'LATAM'; if(MXMEA.has(cn))return 'MEA-T'; return 'APAC' }
const MXCC={'United States':'USA','United Kingdom':'GBR','Netherlands':'NED','Germany':'GER','France':'FRA','Spain':'ESP','Italy':'ITA','Switzerland':'SUI','Belgium':'BEL','Austria':'AUT','Sweden':'SWE','Denmark':'DEN','Finland':'FIN','Norway':'NOR','Poland':'POL','Czech Republic':'CZE','Czechia':'CZE','Ireland':'IRL','Portugal':'POR','Romania':'ROU','Greece':'GRE','Hungary':'HUN','Slovakia':'SVK','Slovenia':'SLO','Croatia':'CRO','Bulgaria':'BUL','Lithuania':'LTU','Latvia':'LAT','Estonia':'EST','Luxembourg':'LUX','Turkey':'TUR','Ukraine':'UKR','Serbia':'SRB','Iceland':'ISL','Canada':'CAN','Mexico':'MEX','Brazil':'BRA','Argentina':'ARG','Chile':'CHI','Colombia':'COL','Peru':'PER','United Arab Emirates':'UAE','Saudi Arabia':'KSA','Qatar':'QAT','Kuwait':'KUW','Oman':'OMA','Bahrain':'BRN','Israel':'ISR','Egypt':'EGY','South Africa':'RSA','Morocco':'MAR','Nigeria':'NGR','Kenya':'KEN','Algeria':'ALG','Ivory Coast':'CIV','C\u00f4te d\u2019Ivoire':'CIV','Senegal':'SEN','Gabon':'GAB','Cameroon':'CMR','Ghana':'GHA','DR Congo':'COD','Congo':'CGO','Tunisia':'TUN','Japan':'JPN','South Korea':'KOR','Korea':'KOR','India':'IND','China':'CHN','Singapore':'SGP','Australia':'AUS','New Zealand':'NZL','Thailand':'THA','Malaysia':'MAS','Indonesia':'INA','Vietnam':'VIE','Philippines':'PHI','Taiwan':'TWN','Hong Kong':'HKG'};
function mxCC(cn){ return cn===HQK?'HQ':(MXCC[cn]||cn.slice(0,3)) }
const REGFULL={'EU':'Europe','NA':'North America','NORTH AMERICA':'North America','LATAM':'Latin America','MEA-T':'Middle East & Turkey','MEA':'Middle East & Turkey','APAC':'Asia Pacific'};
function regFull(r){ return REGFULL[r]||r }
const ISO2={'United States':'us','United Kingdom':'gb','Netherlands':'nl','Germany':'de','France':'fr','Spain':'es','Italy':'it','Switzerland':'ch','Belgium':'be','Austria':'at','Sweden':'se','Denmark':'dk','Finland':'fi','Norway':'no','Poland':'pl','Czech Republic':'cz','Czechia':'cz','Ireland':'ie','Portugal':'pt','Romania':'ro','Greece':'gr','Hungary':'hu','Slovakia':'sk','Slovenia':'si','Croatia':'hr','Bulgaria':'bg','Lithuania':'lt','Latvia':'lv','Estonia':'ee','Luxembourg':'lu','Turkey':'tr','T\u00fcrkiye':'tr','Ukraine':'ua','Serbia':'rs','Iceland':'is','Canada':'ca','Mexico':'mx','Brazil':'br','Argentina':'ar','Chile':'cl','Colombia':'co','Peru':'pe','United Arab Emirates':'ae','Saudi Arabia':'sa','Qatar':'qa','Kuwait':'kw','Oman':'om','Bahrain':'bh','Israel':'il','Egypt':'eg','South Africa':'za','Morocco':'ma','Nigeria':'ng','Kenya':'ke','Algeria':'dz','Ivory Coast':'ci','C\u00f4te d\u2019Ivoire':'ci','Senegal':'sn','Gabon':'ga','Cameroon':'cm','Ghana':'gh','DR Congo':'cd','Congo':'cg','Tunisia':'tn','Japan':'jp','South Korea':'kr','Korea':'kr','India':'in','China':'cn','Singapore':'sg','Australia':'au','New Zealand':'nz','Thailand':'th','Malaysia':'my','Indonesia':'id','Vietnam':'vn','Philippines':'ph','Taiwan':'tw','Hong Kong':'hk'};
function cflag(cn){
  if(cn===HQK)return '<span class="crcode">HQ</span>';
  if(cn==='Unknown')return '<span class="crcode">?</span>';
  const i=ISO2[cn];
  return i?'<img class="cflag" src="https://flagcdn.com/w20/'+i+'.png" srcset="https://flagcdn.com/w40/'+i+'.png 2x" alt="" loading="lazy">':'<span class="crcode">'+esc(mxCC(cn))+'</span>';
}
function lkz(t){ return esc(t||'').replace(/https?:\/\/[^\s<>)\u00ab\u00bb"]+/g,function(u){return '<a class="srcl" href="'+u.replace(/"/g,'&quot;')+'" target="_blank" rel="noopener">source</a>'}) }
function vtOfSeg(sg){ const x=SEGLIST.find(z=>z.name===sg); return (x&&x.vertical_name)||segVtMap(fcos())[sg]||'Unmapped' }
/* the matrix button is a mode toggle on the current node (convergence stage 2) */
function mxToggle(){
  NAV.set=false; NAV.sel=null; NAV.tab='matrix';
  if(!NAV.mx){
    NAV.mx=true;
    if(NAV.node.v!==null){ NAV.node.bv=vtOfSeg(NAV.node.v); NAV.level='seg'; }
    else if(NAV.node.bv){ NAV.level='vert'; }
    else NAV.level='top';
  } else {
    NAV.mx=false; axis='v';
    NAV.node={v:(NAV.level==='seg'?NAV.node.v:null),cn:null,co:null,rf:null,bv:(NAV.level==='top'?null:NAV.node.bv)};
  }
  render();
}
function mxBtnSync(){ const b=document.getElementById('mxbtn'); if(b)b.classList.toggle('on',NAV.mx);
  const cr=document.getElementById('crumbs'); if(cr)cr.style.display=(NAV.mx&&!(NAV.tab==='matrix'&&!NAV.set))?'none':'';
  const g=document.getElementById('gnav'); if(g)g.innerHTML=mxNav() }
function mxQ(s){ return (s||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'") }
function mxPpl(c,cn){ const m=c.byc[cn]; return m?Object.values(m).reduce((a,b)=>a+b,0):0 }
function mxVt(g){ NAV.node.bv=g; NAV.node.v=null; NAV.reg=null; NAV.sel=null; render() }
function mxSeg(sg){ NAV.node.v=sg; NAV.sel=null; render() }
function mxReg(r){ NAV.reg=r; NAV.sel=null; render() }
function mxSel(co,cn){ NAV.sel={co:co,cn:cn}; render() }
function mxSelCol(cn){ NAV.sel={co:null,cn:cn}; render() }
function mxClear(){ NAV.sel=null; render() }
function mxTab(t){ if(t==='matrix'&&NAV.mx&&NAV.tab==='matrix'&&!NAV.set)NAV.level='top'; NAV.set=false; NAV.mx=true; NAV.tab=t; NAV.sel=null; if(t==='campaigns'&&CAMPROWS===null)mxLoadCamps(); render() }
function mxSeqs(){ return SEQS.filter(q=>q.ch==='email'&&q.steps.length) }
function tdash(t){ return (t||'').replace(/\s*\u2014\s*/g,' \u00b7 ') }
function mxSelInfo(){
  const inSeg=fcos().filter(c=>c.v===NAV.node.v);
  const cos=(NAV.sel&&NAV.sel.co)?inSeg.filter(c=>c.co===NAV.sel.co):inSeg;
  const rows=[];
  cos.forEach(c=>{c.ppl.forEach(p=>{ if(bucketKey(p)===NAV.sel.cn) rows.push({p:p,co:c.co}) })});
  return {rows:rows,coN:new Set(rows.map(r=>r.co)).size};
}
function mxDisp(cn){ return cn===HQK?'HQ / International':cn }
function mxOpenPeople(){
  if(!NAV.sel)return; NAV.mx=false; axis='v';
  if(NAV.sel.co){ NAV.node={v:NAV.node.v,cn:NAV.sel.cn===HQK?null:NAV.sel.cn,co:NAV.sel.co,rf:null,bv:NAV.node.bv} }
  else{ NAV.node={v:NAV.node.v,cn:NAV.sel.cn,co:null,rf:null,bv:NAV.node.bv} }
  render();
}
function mxCampaign(){
  const info=mxSelInfo();
  if(!info.rows.length){ flash('enrich this office first'); return }
  if(!mxSeqs().length){ flash('the sequences table is empty'); return }
  NAV.seqIdx=0; NAV.tab='camp'; render();
}
function mxPick(i){ NAV.seqIdx=i; render() }
async function mxQueue(){
  const info=mxSelInfo(); const s=mxSeqs()[NAV.seqIdx];
  if(!s||!info.rows.length)return;
  const rows=info.rows.map(r=>{ const co=COS.find(c=>c.co===r.co)||{};
    return {person_id:r.p.id,sequence_id:s.id,use_case:s.assign[0],segment_name:co.v||null,
      country:(NAV.sel.cn==='Unknown'||NAV.sel.cn===HQK)?null:NAV.sel.cn,
      role_family:RF_KEYOF[r.p.rf]||'other',scope:r.p.scope,play:co.play||null};
  });
  const {error}=await sb.from('assignments').upsert(rows,{onConflict:'person_id,sequence_id',ignoreDuplicates:true});
  if(error){ flash('queue failed: '+error.message); return }
  const ids=info.rows.map(r=>r.p.id);
  await sb.from('people').update({state:'staged'}).in('id',ids).in('state',['fresh','harvested']);
  info.rows.forEach(r=>{ if(r.p.st==='fresh'||r.p.st==='harvested')r.p.st='staged' });
  await writeIntent('push',{person_ids:ids,count:ids.length});
  new Set(info.rows.map(r=>r.co)).forEach(nm=>{ const c=COS.find(y=>y.co===nm); if(c)recompute(c) });
  TODAY.staged+=ids.length; CAMPROWS=null;
  NAV.done={n:ids.length,where:mxDisp(NAV.sel.cn),seq:s.title};
  NAV.sel=null; NAV.tab='done'; render();
}
async function mxLoadCamps(){
  const {data}=await sb.from('assignments').select('id,person_id,use_case,segment_name,country,play,created_at');
  CAMPROWS=data||[];
  if(NAV.mx&&NAV.tab==='campaigns')render();
}
function mxLensTab(l){ const here=NAV.mx&&!NAV.set&&NAV.tab==='matrix'; if(here&&NAV.lens===l){ NAV.level='top'; NAV.sel=null; } NAV.lens=l; if(!here){ NAV.set=false; NAV.mx=true; NAV.tab='matrix'; NAV.sel=null; } render() }
let AIM=null;
function aiOpen(){ AIM={busy:false,q:'',hist:[],acts:[]}; render(); aiFocus(); }
function aiFocus(){ setTimeout(()=>{const e=document.getElementById('ai-q'); if(e)e.focus(); const p=document.getElementById('aipanel'); if(p)p.scrollTop=p.scrollHeight;},60) }
function aiLocal(q){
  const m=q.match(/^(open|show|go to|goto|find|search)\s+(.+)$/i);
  const openIntent=!!(m&&/^(open|go to|goto)$/i.test(m[1]));
  const needle=(m?m[2]:q).toLowerCase().trim();
  if(needle.length<2)return null;
  const hits=[];
  const push=(k,n,sub,extra)=>{ if(hits.length<12)hits.push(Object.assign({k:k,n:n,sub:sub},extra||{})) };
  VLIST.filter(v=>v.toLowerCase().includes(needle)).slice(0,3).forEach(v=>push('vt',v,'vertical'));
  SEGLIST.filter(x=>x.name.toLowerCase().includes(needle)).slice(0,4).forEach(x=>push('seg',x.name,'segment \u00b7 '+(x.vertical_name||'Unmapped')));
  COS.filter(c=>c.co.toLowerCase().includes(needle)).slice(0,6).forEach(c=>push('co',c.co,c.v+' \u00b7 '+c.n+' people'));
  let pn=0;
  for(const c of COS){ for(const p of c.ppl){ if(p.n&&p.n.toLowerCase().includes(needle)){ push('p',p.n,(p.t?p.t+' \u00b7 ':'')+c.co,{co:c.co}); pn++; if(pn>=4)break } } if(pn>=4)break }
  if(!hits.length)return null;
  if(openIntent){
    const ex=hits.find(h=>h.n.toLowerCase()===needle)||(hits.length===1?hits[0]:null);
    if(ex){ aiGoHit(ex.k,ex.n,ex.co||''); return 'nav' }
    return hits;
  }
  if(m)return hits;
  if(hits.some(h=>h.n.toLowerCase()===needle))return hits;
  return (q.split(/\s+/).length<=3)?hits:null;
}
function aiGoHit(k,n,co){
  AIM=null; NAV.mx=false; NAV.set=false; axis='v';
  if(k==='vt'){ NAV.node={v:null,cn:null,co:null,rf:null,bv:n} }
  else if(k==='seg'){ NAV.node={v:n,cn:null,co:null,rf:null,bv:vtOfSeg(n)} }
  else { const c=COS.find(x=>x.co===(k==='p'?co:n)); NAV.node={v:(c&&c.v)||null,cn:null,co:(c&&c.co)||n,rf:null,bv:(c&&c.vt)||null} }
  render();
}
async function aiRun(){
  const el=document.getElementById('ai-q'); const q=(el?el.value:'').trim(); if(!q||AIM.busy)return;
  AIM.q=''; AIM.hist.push({role:'user',text:q});
  const local=aiLocal(q);
  if(local==='nav')return;
  if(local){ AIM.hist.push({role:'hits',hits:local}); render(); aiFocus(); return }
  AIM.busy=true; render();
  try{
    const hist=AIM.hist.filter(x=>x.role==='user'||x.role==='ai').slice(0,-1).slice(-8).map(x=>({role:x.role==='ai'?'assistant':'user',content:x.text}));
    const {data,error}=await sb.functions.invoke('steward',{body:{command:q,history:hist}});
    if(error)AIM.hist.push({role:'err',text:error.message||'The steward is unreachable.'});
    else if(data&&data.error)AIM.hist.push({role:'err',text:data.error});
    else{ AIM.hist.push({role:'ai',text:(data&&data.reply)||'Done.'});
      const acts=((data&&data.actions)||[]).map(a=>Object.assign({undone:false},a));
      AIM.acts=AIM.acts.concat(acts);
      if(acts.length)await loadData(); }
  }catch(e){AIM.hist.push({role:'err',text:String(e)})}
  AIM.busy=false; render(); aiFocus();
}
async function aiUndo(i){
  const a=AIM.acts[i]; if(!a||a.undone||!a.prev)return;
  let r;
  if(a.verb==='move_company')r=await sb.from('companies').update({segment_name:a.prev.segment_name}).eq('name',a.target);
  else if(a.verb==='set_assumption')r=await sb.from('lens_assumptions').update(a.prev).eq('segment_name',a.target);
  else if(a.verb==='set_segment_vertical')r=await sb.from('segments').update({vertical_name:a.prev.vertical_name}).eq('name',a.target);
  else return;
  if(r.error){flash('undo failed: '+r.error.message);return}
  if(a.id)await sb.from('steward_proposals').update({status:'undone',decided_at:new Date().toISOString()}).eq('id',a.id);
  a.undone=true; flash('undone'); await loadData(); render();
}
function aiActLine(a){
  if(a.verb==='move_company')return a.target+': '+(a.from_value||'?')+' \u2192 '+(a.to_value||'');
  if(a.verb==='set_assumption')return a.target+': '+[(a.units!=null?'units '+a.units:''),(a.price!=null?'\u20ac'+a.price+' / unit / yr':'')].filter(x=>x).join(' \u00b7 ');
  if(a.verb==='set_segment_vertical')return a.target+' \u2192 '+(a.to_value||'');
  if(a.verb==='add_company')return 'added '+a.target+' \u2192 '+(a.to_value||'');
  return a.verb+' '+a.target;
}
function aiPanel(){
  if(!AIM)return '';
  if(!(AIM.busy||AIM.hist.length||AIM.acts.length))return '';
  let h='<div class="aipanel" id="aipanel">';
  AIM.hist.forEach(x=>{
    if(x.role==='user')h+='<div class="aiu">'+esc(x.text)+'</div>';
    else if(x.role==='ai')h+='<div class="aireply">'+esc(x.text)+'</div>';
    else if(x.role==='err')h+='<div class="aireply" style="color:#a91f22">'+esc(x.text)+'</div>';
    else if(x.role==='hits')x.hits.forEach(t=>{
      h+='<button class="aihit" onclick="aiGoHit(\''+t.k+'\',\''+mxQ(t.n)+'\',\''+mxQ(t.co||'')+'\')"><b>'+esc(t.n)+'</b><span>'+esc(t.sub)+'</span></button>'; });
  });
  AIM.acts.forEach((a,i)=>{
    h+='<div class="airow"><span style="flex:1">'+esc(aiActLine(a))+'</span>'+(a.undone?'<span class="vmreq">undone</span>':'<button class="rsrch" onclick="aiUndo('+i+')">\u21a9 Undo</button>')+'</div>'; });
  if(AIM.busy)h+='<div class="aireply">Working\u2026</div>';
  h+='</div>'; return h;
}
function mxNav(){
  if(NAV.mx&&(NAV.tab==='camp'||NAV.tab==='done'))return '';
  const act=(NAV.mx&&!NAV.set)?NAV.tab:null;
  const mxAt=NAV.mx&&!NAV.set&&NAV.tab==='matrix';
  const icG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  const icTam='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><text x="17.5" y="21" font-size="10" stroke-width="0.6" text-anchor="middle" fill="currentColor">\u20ac</text></svg>';
  const icArr='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v4a3 3 0 0 0 3 3h1.5"/><path d="M17.5 14v-4a3 3 0 0 0-3-3H13"/></svg>';
  const icM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  const icS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>';
  const icGear='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>';
  const lens=(l,lb,ic)=>'<button class="mxnb'+(mxAt&&NAV.lens===l?' on':'')+'" onclick="mxLensTab(\''+l+'\')">'+ic+'<span>'+lb+'</span></button>';
  const it=(t,lb,ic)=>'<button class="mxnb'+(act===t?' on':'')+'" onclick="mxTab(\''+t+'\')">'+ic+'<span>'+lb+'</span></button>';
  const st='<button class="mxnb'+(NAV.set?' on':'')+'" onclick="if(!NAV.set)setToggle()">'+icGear+'<span>Settings</span></button>';
  const icAI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>';
  if(AIM) return '<div class="mxnav aiask"><span class="aisp">'+icAI+'</span><input class="aiin" id="ai-q" value="'+esc(AIM.q)+'" aria-label="Ask AI" onkeydown="event.stopPropagation(); if(event.key===\'Enter\')aiRun(); if(event.key===\'Escape\'){AIM=null;render()}"><button class="aigo" onclick="aiRun()"'+(AIM.busy?' disabled':'')+'>'+(AIM.busy?'Working\u2026':'Run')+'</button><button class="aix" onclick="AIM=null;render()" aria-label="Close Ask AI">\u00d7</button></div>';
  const ai='<button class="mxnb ai" onclick="aiOpen()">'+icAI+'<span>Ask AI</span></button>';
  const icUp='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><path d="M6 15l6-6 6 6"/></svg>';
  const icDn='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><path d="M6 9l6 6 6-6"/></svg>';
  if(FLCOLL) return '<div class="mxnav mxcoll"><button class="mxfl" onclick="flToggle()" aria-label="Open the toolbar" title="Open the toolbar">'+icUp+'</button></div>';
  const fl='<button class="mxfl" onclick="flToggle()" aria-label="Collapse the toolbar" title="Collapse the toolbar">'+icDn+'</button>';
  return '<div class="mxnav">'+lens('gtm','GTM',icG)+lens('tam','TAM',icTam)+lens('rev','ARR',icArr)+'<span class="mxnd"></span>'+it('plays','Plays',icM)+it('campaigns','Campaigns',icS)+st+ai+fl+'</div>';
}
function mxLevelTop(){ NAV.level='top'; NAV.sel=null; render() }
function mxLevelVert(){ NAV.level='vert'; NAV.sel=null; render() }
function mxOpenVert(vt){ NAV.node.bv=vt; NAV.level='vert'; NAV.sel=null; render() }
function mxOpenSeg(vt,seg,cn){ NAV.node.bv=vt; NAV.node.v=seg; NAV.level='seg'; NAV.sel=cn?{co:null,cn:cn}:null; render() }
function mxRegsOf(cos){ return MXREGS }
function mxSrt(m){ NAV.srt=m; render() }
function mxColsFor(cos){
  const t={}; cos.forEach(c=>Object.keys(c.byc).forEach(cn=>{ if(cn==='Unknown'||cn===HQK||SKIPC.has(cn))return; if(regionOf(cn)!==NAV.reg)return; t[cn]=(t[cn]||0)+mxPpl(c,cn) }));
  const fixed=TARGET.filter(cn=>regionOf(cn)===NAV.reg&&!SKIPC.has(cn));
  const extras=Object.keys(t).filter(cn=>fixed.indexOf(cn)<0).sort((a,b)=>t[b]-t[a]);
  const base=fixed.concat(extras);
  if(NAV.srt==='az')return base.slice().sort((a,b)=>a.localeCompare(b));
  return base.slice().sort((a,b)=>((t[b]||0)-(t[a]||0))||(base.indexOf(a)-base.indexOf(b)));
}
function mxRowSort(keys,val){ return NAV.srt==='az'?keys.slice().sort((a,b)=>a.localeCompare(b)):keys.slice().sort((a,b)=>val(b)-val(a)) }
function mxRegRow(regs){
  const pills='<div class="mxreg2">'+regs.map(r=>'<button class="'+(r===NAV.reg?'on':'')+'" onclick="mxReg(\''+mxQ(r)+'\')">'+esc(r)+'</button>').join('')+'</div>';
  const srt='<div class="mxreg2 srt"><button class="'+(NAV.srt!=='az'?'on':'')+'" onclick="mxSrt(\'n\')" title="Biggest first">123</button><button class="'+(NAV.srt==='az'?'on':'')+'" onclick="mxSrt(\'az\')" title="Alphabetical">A\u2013Z</button></div>';
  const ed=(NAV.lens!=='gtm')?'<button class="mxedit" onclick="setToggle()">\u270e Edit the numbers</button>':'';
  return '<div class="mxctl">'+pills+srt+ed+'</div>';
}
function mxTopView(){
  const cos=fcos();
  if(!cos.length) return '<div class="mx2"><div class="mxh1">Market</div><div class="mxsub">The filtered set holds no companies.</div></div>';
  const regs=mxRegsOf(cos);
  if(regs.length&&regs.indexOf(NAV.reg)<0) NAV.reg=regs[0];
  const cols=mxColsFor(cos);
  const vtT={};
  cos.forEach(c=>{ vtT[c.vt||'Unmapped']=1 });
  VLIST.forEach(v=>{ if(!(v in vtT))vtT[v]=1 });
  let vts=mxRowSort(Object.keys(vtT),k=>nodeStats({vt:k}).ppl);
  vts=vts.filter(g=>g!=='Unmapped'&&g!=='Miscellaneous').concat(vts.indexOf('Miscellaneous')>=0?['Miscellaneous']:[]).concat(vts.indexOf('Unmapped')>=0?['Unmapped']:[]);
  const tot=nodeStats({});
  const ppl=tot.ppl;
  const segsAll=tot.segs;
  let h='<div class="mx2">';
  h+='<div class="mxh1" style="margin-top:14px">Market</div>';
  h+='<div class="mxsub">'+ppl+' people \u00b7 '+vts.length+' verticals \u00b7 '+segsAll+' segments</div>';
  h+='<div style="height:10px"></div>'+mxRegRow(regs)+lensHint();
  h+='<div class="mxgridwrap"><table class="mxt2"><thead><tr><th class="rowh2"></th>';
  cols.forEach(cn=>{h+='<th><span class="mxcode" title="'+esc(cn)+'">'+esc(mxCC(cn))+'</span></th>'});
  h+='</tr></thead><tbody>';
  vts.forEach(vt=>{
    h+='<tr><td class="rowh2" title="'+esc(vt)+'" role="button" tabindex="0" onclick="mxOpenVert(\''+mxQ(vt)+'\')">'+esc(vt)+'</td>';
    cols.forEach(cn=>{
      let n,hc,disp; const s=nodeStats({vt:vt,cn:cn});
      if(NAV.lens==='tam'){ n=s.tam; hc=eurHeat(n); disp=eur(n) }
      else if(NAV.lens==='rev'){ n=s.rev; hc=eurHeat(n,true); disp=eur(n) }
      else if(NAV.lens==='exp'){ n=s.exp; hc=eurHeat(n); disp=eur(n) }
      else { n=s.segsLive; hc=n>3?'h4':n>2?'h3':n>1?'h2':n>0?'h1':'h0'; disp=n||'\u00b7' }
      h+='<td><button class="mxcell2 '+hc+(NAV.lens==='gtm'?'':' wide')+'" onclick="mxOpenVert(\''+mxQ(vt)+'\')">'+disp+'</button></td>';
    });
    h+='</tr>';
  });
  h+=mxAddRow('vertical',cols.length);
  h+='</tbody></table></div>';
  h+='</div>';
  return h;
}
function mxVertView(){
  const cos=fcos();
  let vts=[...new Set(cos.map(c=>c.vt||'Unmapped'))];
  const vtPpl=g=>nodeStats({vt:g}).ppl;
  vts.sort((a,b)=>vtPpl(b)-vtPpl(a));
  vts=vts.filter(g=>g!=='Unmapped'&&g!=='Miscellaneous').concat(vts.indexOf('Miscellaneous')>=0?['Miscellaneous']:[]).concat(vts.indexOf('Unmapped')>=0?['Unmapped']:[]);
  if(vts.indexOf(NAV.node.bv)<0&&VLIST.indexOf(NAV.node.bv)>=0)vts.push(NAV.node.bv);
  if(!vts.length&&!VLIST.length) return mxTopView();
  if(!NAV.node.bv||vts.indexOf(NAV.node.bv)<0) NAV.node.bv=vts[0];
  const inVt=cos.filter(c=>(c.vt||'Unmapped')===NAV.node.bv);
  let segs=[...new Set(inVt.map(c=>c.v))];
  const segPpl=sg=>nodeStats({vt:NAV.node.bv,seg:sg}).ppl;
  SEGLIST.forEach(x=>{ if(x.vertical_name===NAV.node.bv&&segs.indexOf(x.name)<0)segs.push(x.name) });
  segs=mxRowSort(segs,segPpl);
  const regs=mxRegsOf(inVt);
  if(regs.length&&regs.indexOf(NAV.reg)<0) NAV.reg=regs[0];
  const cols=mxColsFor(inVt);
  const ppl=nodeStats({vt:NAV.node.bv}).ppl;
  let h='<div class="mx2">';
  h+='<div class="mxtop" style="padding:10px 0 0"><button class="mxback" onclick="mxLevelTop()" aria-label="Back to the market">\u2190</button><span class="mxbt">Market</span></div>';
  h+='<div class="mxvt">'+vts.map(g=>'<button class="mxvtb'+(g===NAV.node.bv?' on':'')+'" onclick="mxOpenVert(\''+mxQ(g)+'\')">'+esc(g)+'</button>').join('')+'</div>';
  h+='<div class="mxh1">'+esc(NAV.node.bv)+'</div>';
  h+='<div class="mxsub">'+ppl+' people \u00b7 '+segs.length+' segments \u00b7 '+inVt.length+' companies</div>';
  h+='<div style="height:10px"></div>'+mxRegRow(regs)+lensHint();
  if(!cols.length){
    h+='<div class="mxgridwrap"><table class="mxt2"><tbody>';
    segs.forEach(sg=>{h+='<tr><td class="rowh2" role="button" tabindex="0" onclick="mxOpenSeg(\''+mxQ(NAV.node.bv)+'\',\''+mxQ(sg)+'\')">'+esc(sg)+'</td><td></td></tr>'});
    h+=mxAddRow('segment',1);
    h+='</tbody></table></div>';
    h+='<div class="mxhint">This vertical holds '+segs.length+' segment'+(segs.length===1?'':'s')+' and zero placed people. Open a segment to research it, or add the next one.</div></div>';
    return h;
  }
  h+='<div class="mxgridwrap"><table class="mxt2"><thead><tr><th class="rowh2"></th>';
  cols.forEach(cn=>{h+='<th><span class="mxcode" title="'+esc(cn)+'">'+esc(mxCC(cn))+'</span></th>'});
  h+='</tr></thead><tbody>';
  segs.forEach(sg=>{
    h+='<tr><td class="rowh2" title="'+esc(sg)+'" role="button" tabindex="0" onclick="mxOpenSeg(\''+mxQ(NAV.node.bv)+'\',\''+mxQ(sg)+'\')">'+esc(sg)+'</td>';
    cols.forEach(cn=>{
      let n,hc,disp; const s=nodeStats({vt:NAV.node.bv,seg:sg,cn:cn}); const base=s.live; const vfd=!base&&VERD[sg+'|'+cn];
      if(NAV.lens==='tam'){ n=s.tam; hc=eurHeat(n); disp=eur(n) }
      else if(NAV.lens==='rev'){ n=s.rev; hc=eurHeat(n,true); disp=eur(n) }
      else if(NAV.lens==='exp'){ n=s.exp; hc=eurHeat(n); disp=eur(n) }
      else { n=base; hc=n>6?'h4':n>3?'h3':n>1?'h2':n>0?'h1':'h0'; disp=n||'\u00b7' }
      if(vfd){hc='h0 vfd';disp='\u2205'}
      const act=base?'mxOpenSeg(\''+mxQ(NAV.node.bv)+'\',\''+mxQ(sg)+'\',\''+mxQ(cn)+'\')':'mxGap(\''+mxQ(sg)+'\',\''+mxQ(cn)+'\')';
      h+='<td><button class="mxcell2 '+hc+(NAV.lens==='gtm'?'':' wide')+'" title="'+(vfd?'verified empty':'')+'" onclick="'+act+'">'+disp+'</button></td>';
    });
    h+='</tr>';
  });
  h+=mxAddRow('segment',cols.length);
  h+='</tbody></table></div>';
  h+='</div>';
  return h;
}
async function saveGset(){
  const bm=document.getElementById('gs-bm'), cv=document.getElementById('gs-conv');
  const r1=await sb.from('gtm_settings').upsert({key:'benchmark_country',value_text:bm?bm.value:'Germany',updated_at:new Date().toISOString()},{onConflict:'key'});
  const r2=await sb.from('gtm_settings').upsert({key:'conversion_target',value_num:cv?parseFloat(cv.value)||0.05:0.05,updated_at:new Date().toISOString()},{onConflict:'key'});
  if(r1.error||r2.error){flash('save failed: '+((r1.error||r2.error).message));return}
  GSET.benchmark_country=bm?bm.value:'Germany'; GSET.conversion_target=cv?parseFloat(cv.value)||0.05:0.05;
  flash('saved'); render();
}
async function saveDriver(sg){
  const k=sg.replace(/[^a-zA-Z0-9]/g,'');
  const dk=document.getElementById('dk-'+k), du=document.getElementById('du-'+k);
  const row={segment_name:sg,driver_kind:dk?dk.value:'manufacturing_va',benchmark_units:du&&du.value?parseFloat(du.value):null,benchmark_country:GSET.benchmark_country||'Germany',updated_at:new Date().toISOString(),updated_by:'cockpit'};
  const {error}=await sb.from('segment_drivers').upsert(row,{onConflict:'segment_name'});
  if(error){flash('save failed: '+error.message);return}
  SDRV[sg]=row; flash('saved'); render();
}
async function saveAssumption(seg){
  const k=seg.replace(/[^a-zA-Z0-9]/g,'');
  const g=id=>document.getElementById(id+'-'+k);
  const row={segment_name:seg,unit_kind:g('lk').value,units_per_office:parseFloat(g('lu').value)||null,
    price_eur_unit_year:parseFloat(g('lp').value)||null,attach_rate:parseFloat(g('la').value)||1,
    qa_status:'approved',updated_by:'settings page'};
  const {error}=await sb.from('lens_assumptions').upsert(row,{onConflict:'segment_name'});
  if(error){flash('save failed: '+error.message);return}
  LENSA[seg]=row; flash('saved'); render();
}
function settingsPage(){
  const cos=fcos();
  const tot=nodeStats({});
  const tam=tot.tam;
  const rev=tot.rev;
  const ppl=tot.ppl;
  const segsC=tot.segs;
  const carded=Object.keys(PROFILES).length;
  const st={fresh:0,staged:0,other:0};
  cos.forEach(c=>c.ppl.forEach(p=>{ if(p.st==='fresh'||p.st==='harvested')st.fresh++; else if(p.st==='staged')st.staged++; else st.other++ }));
  let sig=0; Object.values(ISIG||{}).forEach(a=>{sig+=(a||[]).filter(x=>x.status==='fresh').length});
  const vfdN=Object.keys(VERD).length;
  const iq=OPSTAT?OPSTAT.intents:null;
  const kpi=(lb,v,cls)=>'<div class="kpi2'+(cls?' '+cls:'')+'"><b>'+v+'</b><span>'+lb+'</span></div>';
  const navItems=[['s-over','Overview'],['s-fin','TAM \u00b7 segment macros'],['s-mac','Market macros'],['s-deals','Deals & ARR'],['s-camp','Campaigns'],['s-con','Enrichment machines'],['s-health','Health']];
  let h='<div class="setwrap"><nav class="setnav">'+navItems.map(x=>'<a href="#'+x[0]+'">'+x[1]+'</a>').join('')+'</nav><div class="setmain">';
  h+='<div class="mxtop" style="padding:14px 0 0"><button class="mxback" onclick="setToggle()" aria-label="Close settings">\u2190</button><span class="mxbt">Settings</span></div>';

  h+='<section id="s-over"><div class="mxh1">Overview</div>';
  h+='<div class="kpis">'+kpi('people',ppl)+kpi('companies',cos.length)+kpi('segments',segsC)+kpi('ICP cards',carded)+kpi('TAM in view',eur(tam))+kpi('ARR signed',eur(rev),'good')+'</div></section>';

  // TAM - segment macros
  let segs=Object.keys(LENSA);
  const segCo={}, segEn={}, segWon={}, segWU={};
  cos.forEach(c=>{ segCo[c.v]=(segCo[c.v]||0)+1; if(c.n>0)segEn[c.v]=(segEn[c.v]||0)+1 });
  DEALS.forEach(d=>{ if(d.stage!=='signed'||!d.segment_name)return; (segWon[d.segment_name]=segWon[d.segment_name]||new Set()).add(d.company_name); if(+d.units)segWU[d.segment_name]=(segWU[d.segment_name]||0)+(+d.units) });
  const wonN=sg=>segWon[sg]?segWon[sg].size:0;
  const penOf=sg=>{ const w=wonN(sg), t=segCo[sg]||0; return w&&t?w/t:0 };
  const walOf=sg=>{ const w=wonN(sg), a=LENSA[sg]; if(!w||!segWU[sg]||!a||!a.units_per_office)return 0; return (segWU[sg]/w)/a.units_per_office };
  const fs=SSRT.fin;
  const fv=sg=>fs[0]==='ncos'?(segCo[sg]||0):fs[0]==='nenr'?(segEn[sg]||0):fs[0]==='pen'?penOf(sg):fs[0]==='wal'?walOf(sg):(LENSA[sg][fs[0]]||0);
  segs.sort((a,b)=>fs[0]==='name'?fs[1]*a.localeCompare(b):fs[1]*((fv(a)-fv(b))||a.localeCompare(b)));
  h+='<section id="s-fin"><div class="mxsect">TAM \u00b7 segment macros</div>';
  h+='<table class="stab"><thead><tr>'+thSort('fin','name','Segment')+thSort('fin','ncos','Companies',1)+thSort('fin','nenr','Enriched',1)+thSort('fin','pen','Won',1)+thSort('fin','wal','Wallet',1)+'<th>Unit kind</th>'+thSort('fin','units_per_office','Units / company',1)+thSort('fin','price_eur_unit_year','\u20ac / unit / yr',1)+'<th class="tnum">\u20ac / company</th><th class="tnum">Attach</th><th></th></tr></thead><tbody>';
  segs.forEach(sg=>{
    const a=LENSA[sg]; const k=sg.replace(/[^a-zA-Z0-9]/g,'');
    const uk=a.unit_kind==='fleet_vans'?'units_under_standard':a.unit_kind;
    h+='<tr><td class="sn" title="'+esc(sg)+'">'+esc(sg)+'</td>'+
      '<td class="tnum">'+(segCo[sg]||'\u00b7')+'</td>'+
      '<td class="tnum">'+(segEn[sg]||'\u00b7')+'</td>'+
      '<td class="tnum">'+(wonN(sg)?wonN(sg)+' \u00b7 '+Math.round(penOf(sg)*100)+'%':'\u00b7')+'</td>'+
      '<td class="tnum">'+(walOf(sg)?Math.round(walOf(sg)*100)+'%':'\u00b7')+'</td>'+
      '<td><select id="lk-'+k+'"><option value="units_under_standard"'+(uk==='units_under_standard'?' selected':'')+'>units under a standard</option><option value="yearly_shipments"'+(uk==='yearly_shipments'?' selected':'')+'>shipments / yr</option>'+(uk==='installed_base'?'<option value="installed_base" selected>installed base</option>':'')+'</select></td>'+
      '<td class="tnum"><input id="lu-'+k+'" type="number" value="'+(a.units_per_office||'')+'"></td>'+
      '<td class="tnum"><input id="lp-'+k+'" type="number" value="'+(a.price_eur_unit_year||'')+'"></td>'+
      '<td class="tnum">'+(a.units_per_office&&a.price_eur_unit_year?eur(a.units_per_office*a.price_eur_unit_year*(a.attach_rate||1)):'\u00b7')+'</td>'+
      '<td class="tnum"><input id="la-'+k+'" type="number" step="0.05" min="0.05" max="1" value="'+(a.attach_rate||1)+'"></td>'+
      '<td><button class="rsrch" onclick="saveAssumption(\''+mxQ(sg)+'\')">Save</button></td></tr>';
  });
  h+='</tbody></table></section>';

  // Market macros
  h+='<section id="s-mac"><div class="mxsect">Market macros</div>';
  const bm=GSET.benchmark_country||'Germany';
  const conv=GSET.conversion_target!=null?GSET.conversion_target:0.05;
  h+='<div class="setrow"><div class="sn">Benchmark country</div><select id="gs-bm">'+['Germany','Sweden','France','United Kingdom','United States'].map(c=>'<option'+(c===bm?' selected':'')+'>'+c+'</option>').join('')+'</select>'+
    '<div class="sn" style="min-width:140px">Conversion target</div><input id="gs-conv" type="number" step="0.01" min="0.01" max="1" value="'+conv+'" style="max-width:90px">'+
    '<button class="rsrch" onclick="saveGset()">Save</button></div>';
  let dsegs=Object.keys(LENSA);
  const ds=SSRT.drv; dsegs.sort((a,b)=>ds[0]==='name'?ds[1]*a.localeCompare(b):ds[1]*((((SDRV[a]||{}).benchmark_units||0)-((SDRV[b]||{}).benchmark_units||0))||a.localeCompare(b)));
  h+='<table class="stab"><thead><tr>'+thSort('drv','name','Segment')+'<th>Driver</th>'+thSort('drv','benchmark_units','Benchmark fleet',1)+'<th></th></tr></thead><tbody>';
  dsegs.forEach(sg=>{
    const d=SDRV[sg]||{}; const k=sg.replace(/[^a-zA-Z0-9]/g,'');
    h+='<tr><td class="sn" title="'+esc(sg)+'">'+esc(sg)+'</td>'+
      '<td><select id="dk-'+k+'">'+[['manufacturing_va','mfg VA'],['population','population'],['gdp_pc_ppp','GDP/head'],['robot_density','robot density']].map(x=>'<option value="'+x[0]+'"'+((d.driver_kind||'manufacturing_va')===x[0]?' selected':'')+'>'+x[1]+'</option>').join('')+'</select></td>'+
      '<td class="tnum"><input id="du-'+k+'" type="number" value="'+(d.benchmark_units||'')+'"></td>'+
      '<td><button class="rsrch" onclick="saveDriver(\''+mxQ(sg)+'\')">Save</button></td></tr>';
  });
  h+='</tbody></table>';
  const macs=Object.values(CMAC).sort((a,b)=>b.manufacturing_va_usd-a.manufacturing_va_usd);
  if(macs.length){
    h+='<div class="mxsub" style="margin:14px 0 4px">Country snapshot \u00b7 World Bank 2025</div><div class="macgrid">';
    macs.forEach(m=>{h+='<div class="macrow"><span class="mc">'+esc(m.iso3||'')+'</span><span class="mn">'+esc(m.country)+'</span><b>'+(m.population/1e6).toFixed(1)+'M</b><b>$'+Math.round(m.gdp_pc_ppp/1000)+'k</b><b>$'+(m.manufacturing_va_usd/1e9).toFixed(0)+'B</b></div>'});
    h+='</div>';
  }
  h+='</section>';

  // Deals & ARR
  const arr=DEALS.filter(x=>x.stage==='signed').reduce((a,x)=>a+(+x.acv_eur||0),0);
  const off=DEALS.reduce((a,x)=>a+(+x.one_off_eur||0),0);
  h+='<section id="s-deals"><div class="msecthead"><div class="mxsect" style="margin:0">Deals & ARR</div><button class="newbtn" onclick="openDeal(null)">+ New deal</button></div>';
  h+='<div class="mxsub" style="margin:6px 0 10px">ARR signed '+eur(arr)+' \u00b7 one-off and replenishment '+eur(off)+'</div>';
  if(!DEALS.length){ h+='<div class="mxhint">The table is empty. New deal records the first order; the Notion sync can backfill won opportunities on your word.</div>'; }
  else{
    let dl=DEALS.slice();
    const es=SSRT.deal;
    dl.sort((a,b)=>{ const k=es[0];
      if(k==='company_name')return es[1]*String(a.company_name||'').localeCompare(String(b.company_name||''));
      if(k==='signed_on')return es[1]*String(a.signed_on||'').localeCompare(String(b.signed_on||''));
      return es[1]*(((+a[k]||0)-(+b[k]||0)) || String(a.company_name||'').localeCompare(String(b.company_name||''))) });
    h+='<table class="stab"><thead><tr>'+thSort('deal','company_name','Company')+'<th>Opportunity</th><th>Product</th><th>Kind</th>'+thSort('deal','units','Units',1)+thSort('deal','acv_eur','ACV \u20ac/yr',1)+thSort('deal','one_off_eur','One-off \u20ac',1)+thSort('deal','signed_on','Signed')+'<th></th></tr></thead><tbody>';
    dl.forEach(x=>{
      h+='<tr><td class="sn">'+esc(x.company_name)+'</td><td>'+esc(x.opportunity||x.segment_name||'')+'</td><td>'+esc(x.product||'')+'</td><td>'+esc((x.order_kind||'subscription').replace('_',' '))+'</td>'+
        '<td class="tnum">'+(x.units!=null?x.units:'')+'</td><td class="tnum">'+eur(+x.acv_eur||0)+'</td><td class="tnum">'+(x.one_off_eur?eur(+x.one_off_eur):'')+'</td><td>'+esc(x.signed_on||'')+'</td>'+
        '<td class="tact"><button class="ract" title="Edit" onclick="openDeal(\''+x.id+'\')">\u270e</button><button class="ract" title="Clone" onclick="openDeal(\''+x.id+'\',1)">\u29c9</button><button class="ract del" onclick="delDeal(\''+x.id+'\')">'+(String(DELC)===String(x.id)?'Delete?':'\u00d7')+'</button></td></tr>';
    });
    h+='</tbody></table>';
  }
  h+='</section>';

  // Campaigns
  h+='<section id="s-camp"><div class="mxsect">Campaigns</div>';
  const camps=OPSTAT&&OPSTAT.camps?OPSTAT.camps:null;
  const pushes=iq?(iq.queued['push']||0):0;
  if(!camps)h+='<div class="mxsub">Reading the queue\u2026</div>';
  else if(!camps.length)h+='<div class="mxhint">The campaign queue is empty. Build one from any matrix selection.</div>';
  else{
    h+='<table class="stab"><thead><tr><th>Campaign</th><th>Play</th><th class="tnum">People</th><th>Queued</th><th>State</th></tr></thead><tbody>';
    camps.forEach(x=>{
      const when=x.last?new Date(x.last).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'';
      h+='<tr><td class="sn">'+esc(x.seg)+(x.cn?' in '+esc(x.cn):'')+'</td><td>'+esc(x.uc)+'</td><td class="tnum">'+x.n+'</td><td>'+when+'</td><td>'+(pushes?'push waiting':'queued')+'</td></tr>';
    });
    h+='</tbody></table>';
    h+='<div class="mxsub" style="margin-top:8px">Sending, opens and replies live in Instantly, next to your Launch click.</div>';
  }
  h+='</section>';

  // Enrichment machines
  h+='<section id="s-con"><div class="mxsect">Enrichment machines</div>';
  const card=(t,sub,body)=>'<div class="opcard"><div class="opt">'+t+'</div><div class="ops">'+sub+'</div>'+(body?'<div class="opb">'+body+'</div>':'')+'</div>';
  const q=iq?iq.queued:{}, d=iq?iq.done:{};
  h+='<div class="opgrid">';
  h+=card('Live queue','Orders from the matrix and the gap pages',
    iq?('<b>'+((q['research_segment']||0)+(q['research_gap']||0)+(q['research_vertical']||0))+'</b> queued \u00b7 <b>'+((d['research_segment']||0)+(d['research_gap']||0)+(d['research_vertical']||0))+'</b> done \u00b7 <b>'+(q['push']||0)+'</b> pushes waiting'):'Reading the queue\u2026');
  h+=card('BDR \u00b7 ATLAS 5S','Nightly 07:20, one unit per run: live order, queue item, or a below-5 gap from 3 Jan','Claude side of the double double. Results land in segment cards, companies and people.');
  h+=card('Lead Factory \u00b7 GPT','Runs in your Chrome, live sessions','The two GPT passes and the referee merge. Say \u201crun the GPT passes\u201d in a session and the pending marks clear.');
  h+=card('Night call miner','Weeknights 04:17','Fireflies into the Notion Q&A corpus, Buyer Voice and post drafts.');
  h+='</div></section>';

  // Health
  h+='<section id="s-health"><div class="mxsect">Health</div>';
  h+='<div class="kpis">'+kpi('build','v'+APPV)+kpi('database','LIVE')+kpi('fresh people',st.fresh)+kpi('queued for Instantly',st.staged)+kpi('fresh signals',sig)+kpi('assignments',OPSTAT?OPSTAT.assignments:'\u2026')+kpi('verified empty',vfdN)+'</div>';
  h+='<div style="margin-top:14px"><button class="rsrch" onclick="refreshData()">\u21BB Reload from the database</button></div>';
  h+='</section>';
  h+='</div></div>';
  return h+dealModal()+aiPanel();
}
function mxMatrixView(){
  const cos=fcos();
  let vts=[...new Set(cos.map(c=>c.vt||'Unmapped'))];
  const vtPpl=g=>cos.filter(c=>(c.vt||'Unmapped')===g).reduce((a,c)=>a+c.n,0);
  vts.sort((a,b)=>vtPpl(b)-vtPpl(a));
  vts=vts.filter(g=>g!=='Unmapped'&&g!=='Miscellaneous').concat(vts.indexOf('Miscellaneous')>=0?['Miscellaneous']:[]).concat(vts.indexOf('Unmapped')>=0?['Unmapped']:[]);
  if(!vts.length) return '<div class="mx2"><div class="mxh1">Matrix</div><div class="mxsub">The filtered set holds no companies.</div></div>';
  if(!NAV.node.bv||vts.indexOf(NAV.node.bv)<0) NAV.node.bv=vts[0];
  const inVt=cos.filter(c=>(c.vt||'Unmapped')===NAV.node.bv);
  let segs=[...new Set(inVt.map(c=>c.v))];
  const segPpl=sg=>inVt.filter(c=>c.v===sg).reduce((a,c)=>a+c.n,0);
  segs.sort((a,b)=>segPpl(b)-segPpl(a));
  if(!NAV.node.v||segs.indexOf(NAV.node.v)<0) NAV.node.v=segs[0];
  const inSeg=inVt.filter(c=>c.v===NAV.node.v);
  const hs=nodeStats({vt:NAV.node.bv,seg:NAV.node.v});
  const regSet=new Set();
  inSeg.forEach(c=>{Object.keys(c.byc).forEach(cn=>{ if(cn==='Unknown'||cn===HQK||SKIPC.has(cn))return; regSet.add(regionOf(cn)) })});
  const regs=MXREGS.filter(r=>regSet.has(r));
  if(regs.length&&(!NAV.reg||regs.indexOf(NAV.reg)<0)) NAV.reg=regs[0];
  const cols=mxColsFor(inSeg);
  const hqAny=inSeg.some(c=>mxPpl(c,HQK)>0);
  const allCols=hqAny?cols.concat([HQK]):cols;
  const rows=inSeg.filter(c=>allCols.some(cn=>mxPpl(c,cn)>0)||(c.hqc&&cols.indexOf(c.hqc)>=0))
    .sort((a,b)=>NAV.srt==='az'?a.co.localeCompare(b.co):(allCols.reduce((x,cn)=>x+mxPpl(b,cn),0)-allCols.reduce((x,cn)=>x+mxPpl(a,cn),0)));
  let h='<div class="mx2">';
  h+='<div class="mxtop" style="padding:10px 0 0"><button class="mxback" onclick="mxLevelVert()" aria-label="Back to the vertical">\u2190</button><span class="mxbt">'+esc(NAV.node.bv)+'</span></div>';
  h+='<div class="mxvt">'+vts.map(g=>'<button class="mxvtb'+(g===NAV.node.bv?' on':'')+'" onclick="mxVt(\''+mxQ(g)+'\')">'+esc(g)+'</button>').join('')+'</div>';
  h+='<div class="mxh1">'+esc(NAV.node.v)+'</div>';
  h+='<div class="mxsub">'+hs.pplX+' '+(hs.pplX===1?'person':'people')+' in '+hs.offN+' country office'+(hs.offN===1?'':'s')+'</div>';
  h+='<div class="mxchips">'+segs.map(sg=>'<button class="mxchip'+(sg===NAV.node.v?' on':'')+'" onclick="mxSeg(\''+mxQ(sg)+'\')">'+esc(sg)+'</button>').join('')+'</div>';
  if(regs.length>1) h+='<div class="mxreg2">'+regs.map(r=>'<button class="'+(r===NAV.reg?'on':'')+'" onclick="mxReg(\''+mxQ(r)+'\')">'+esc(r)+'</button>').join('')+'</div>';
  h+=lensHint();
  if(!allCols.length){ h+='<div class="mxhint">This segment has placed people in another region, or none yet. The classic pages enrich it.</div></div>'; return h }
  const sel=NAV.sel;
  h+='<div class="mxgridwrap"><table class="mxt2"><thead><tr><th class="rowh2"></th>';
  allCols.forEach(cn=>{
    const on=sel&&!sel.co&&sel.cn===cn;
    h+='<th><button class="mxcode'+(on?' on':'')+'" title="'+esc(mxDisp(cn))+'" onclick="mxSelCol(\''+mxQ(cn)+'\')">'+esc(mxCC(cn))+'</button></th>';
  });
  h+='</tr></thead><tbody>';
  rows.forEach(c=>{
    h+='<tr><td class="rowh2" title="'+esc(c.co)+'">'+esc(c.co)+'</td>';
    allCols.forEach(cn=>{
      const ppl=mxPpl(c,cn);
      const isSel=sel&&((sel.co===c.co&&sel.cn===cn)||(!sel.co&&sel.cn===cn));
      const dim=sel&&!isSel;
      let n,hc,disp;
      if(NAV.lens==='tam'){ n=ppl>0?tamOf(c.v):0; hc=eurHeat(n); disp=eur(n) }
      else if(NAV.lens==='exp'){ n=ppl>0?tamOf(c.v):0; hc=eurHeat(n); disp=eur(n) }
      else if(NAV.lens==='rev'){ n=revAt(d=>d.company_name===c.co&&(!d.country||cn===d.country)); hc=eurHeat(n,true); disp=eur(n) }
      else { n=ppl; hc=n>7?'h4':n>3?'h3':n>1?'h2':n>0?'h1':'h0'; disp=n||'\u00b7' }
      h+='<td><button class="mxcell2 '+hc+(NAV.lens==='gtm'?'':' wide')+(isSel&&sel.co?' sel':'')+(dim?' dim':'')+'" onclick="mxSel(\''+mxQ(c.co)+'\',\''+mxQ(cn)+'\')">'+disp+'</button></td>';
    });
    h+='</tr>';
  });
  h+='</tbody></table></div>';
  if(sel){
    const info=mxSelInfo(); const n=info.rows.length;
    const title=sel.co?sel.co+' \u00b7 '+mxDisp(sel.cn):mxDisp(sel.cn);
    const icH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="17" height="17"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    h+='<div class="mxfloat"><button class="mxx" onclick="mxClear()" aria-label="Clear selection">\u2715</button>'+
      '<button class="mxhm" onclick="mxLevelTop()" title="Market overview" aria-label="Market overview">'+icH+'</button>'+
      '<div class="mxfi"><div class="t">'+esc(title)+'</div><div class="s">'+n+' '+(n===1?'person':'people')+' in '+info.coN+' '+(info.coN===1?'company':'companies')+'</div></div>'+
      '<div class="mxfa"><button class="mxsec" onclick="mxOpenPeople()">'+(n?'People':'Enrich')+'</button>'+
      (n?'<button class="mxcta" onclick="mxCampaign()">Campaign</button>':'')+'</div></div>';
  }
  h+='</div>';
  return h;
}
function mxCampView(){
  const info=mxSelInfo(); const seqs=mxSeqs(); const s=seqs[NAV.seqIdx]||seqs[0];
  const n=info.rows.length;
  const byCo={}; info.rows.forEach(r=>{byCo[r.co]=(byCo[r.co]||0)+1});
  const first=((info.rows[0]||{}).p||{}).n; const fn=first?first.split(' ')[0]:'the first recipient';
  let h='<div class="mx2 mxpage"><div class="mxtop"><button class="mxback" onclick="NAV.tab=\'matrix\';render()" aria-label="Back">\u2190</button><span class="mxbt">New campaign</span></div>';
  h+='<div class="mxh1">'+esc(mxDisp(NAV.sel.cn))+'</div>';
  h+='<div class="mxsub">'+esc(NAV.node.v)+' \u00b7 '+n+' people</div>';
  h+='<div class="mxcos">'+Object.entries(byCo).sort((a,b)=>b[1]-a[1]).map(([co,k])=>'<div class="mxcorow"><span>'+esc(co)+'</span><b>'+k+'</b></div>').join('')+'</div>';
  h+='<div class="mxsect">Play</div>';
  h+=seqs.map((q,i)=>'<div class="playcard'+(i===NAV.seqIdx?' on':'')+'" role="button" tabindex="0" onclick="mxPick('+i+')"><div class="pt">'+esc(tdash(q.title))+'</div><div class="pg">'+esc(q.assign[0])+' \u00b7 '+q.steps.length+' emails</div>'+(i===NAV.seqIdx?'<span class="chk">\u2713</span>':'')+'</div>').join('');
  if(s){
    h+='<div class="mxsect">What '+esc(fn)+' receives</div>';
    h+=s.steps.map(st=>'<div class="mxem"><span class="d">'+esc(st.row.timing||st.tab)+'</span><div class="mc"><div class="ms">'+esc(st.subject||'')+'</div><div class="mb">'+esc((st.body||'').slice(0,200))+'</div></div></div>').join('');
  }
  h+='<button class="mxbig" onclick="mxQueue()">Queue '+n+' people for Instantly</button>';
  h+='</div>';
  return h;
}
function mxDoneView(){
  const d=NAV.done||{n:0,where:'',seq:''};
  return '<div class="mx2 mxpage"><div class="mxtop"><button class="mxback" onclick="mxTab(\'matrix\')" aria-label="Back">\u2190</button></div>'+
    '<div class="mxkick">OUTBOUND COCKPIT</div><div class="mxnum">'+d.n+'</div>'+
    '<div class="mxh1" style="margin-top:0">people queued for '+esc(d.where)+'</div>'+
    '<div class="mxsub" style="margin-bottom:26px">The '+esc(d.seq)+' emails go out after your Launch in Instantly.</div>'+
    '<button class="mxbig" onclick="mxTab(\'campaigns\')">See campaigns</button>'+
    '<button class="mxghost" onclick="mxTab(\'matrix\')">Back to the matrix</button></div>';
}
function mxPlaysView(){
  let h='<div class="mx2"><div class="mxh1" style="margin-top:14px">Plays</div><div class="mxsub" style="margin-bottom:14px">Live sequences, ready for any territory</div>';
  SEQS.forEach((q,gi)=>{
    if(q.ch!=='email'||!q.steps.length)return;
    h+='<div class="mxplay" role="button" tabindex="0" onclick="openEd('+gi+')"><div class="pt">'+esc(tdash(q.title))+'</div><div class="pg">'+esc(q.assign[0])+' \u00b7 '+esc(q.status)+'</div>'+
      '<div class="mxdays">'+q.steps.map((st,i)=>'<span class="dch c'+Math.min(i,2)+'">'+esc(st.row.timing||('Step '+(i+1)))+'</span>').join('<i></i>')+'</div>'+
      '<span class="chev">\u203a</span></div>';
  });
  h+='</div>';
  return h;
}
function pplIndex(){ const m={}; fcos().forEach(c=>c.ppl.forEach(p=>{m[p.id]={n:p.n,t:p.t,co:c.co}})); return m }
async function mxUnqueue(aid,pid){
  const {error}=await sb.from('assignments').delete().eq('id',aid);
  if(error){flash('delete failed: '+error.message);return}
  CAMPROWS=CAMPROWS.filter(r=>r.id!==aid);
  const left=CAMPROWS.some(r=>r.person_id===pid);
  if(!left){ await sb.from('people').update({state:'fresh'}).eq('id',pid); fcos().forEach(c=>c.ppl.forEach(p=>{if(p.id===pid)p.st='fresh'})); }
  render();
}
async function mxUnqueueAll(k){
  const rows=CAMPROWS.filter(r=>((r.segment_name||'?')+'|'+(r.country||'HQ')+'|'+(r.use_case||'?'))===k);
  if(!rows.length)return;
  const ids=rows.map(r=>r.id), pids=[...new Set(rows.map(r=>r.person_id))];
  const {error}=await sb.from('assignments').delete().in('id',ids);
  if(error){flash('delete failed: '+error.message);return}
  CAMPROWS=CAMPROWS.filter(r=>ids.indexOf(r.id)<0);
  const stillQueued=new Set(CAMPROWS.map(r=>r.person_id));
  const freed=pids.filter(p=>!stillQueued.has(p));
  if(freed.length){ await sb.from('people').update({state:'fresh'}).in('id',freed); const fs=new Set(freed); fcos().forEach(c=>c.ppl.forEach(p=>{if(fs.has(p.id))p.st='fresh'})); }
  NAV.campSel=null; render();
}
function mxCampOpen(k){ NAV.campSel=(NAV.campSel===k)?null:k; render() }
function mxCampsView(){
  let h='<div class="mx2"><div class="mxh1" style="margin-top:14px">Campaigns</div>';
  if(CAMPROWS===null){ h+='<div class="mxsub">Reading the queue\u2026</div></div>'; return h }
  const g={};
  CAMPROWS.forEach(r=>{
    const k=(r.segment_name||'?')+'|'+(r.country||'HQ')+'|'+(r.use_case||'?');
    g[k]=g[k]||{k:k,seg:r.segment_name||'Unmapped',cn:r.country,uc:r.use_case||'',n:0,last:'',rows:[]};
    g[k].n++; g[k].rows.push(r); if((r.created_at||'')>g[k].last)g[k].last=r.created_at||'';
  });
  const list=Object.values(g).sort((a,b)=>b.last.localeCompare(a.last));
  const tot=list.reduce((a,x)=>a+x.n,0);
  h+='<div class="mxsub" style="margin-bottom:14px">'+tot+' people queued over '+list.length+' campaigns.</div>';
  const now=Date.now(); const idx=pplIndex();
  list.forEach(x=>{
    const fresh=x.last&&(now-new Date(x.last).getTime())<7*86400000;
    const when=x.last?new Date(x.last).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'';
    const open=NAV.campSel===x.k;
    h+='<div class="cmprow'+(open?' open':'')+'" role="button" tabindex="0" onclick="mxCampOpen(\''+mxQ(x.k)+'\')"><span class="cc'+(fresh?' hot':'')+'">'+esc(x.cn?mxCC(x.cn):'HQ')+'</span>'+
      '<div class="ci"><div class="t">'+esc(x.seg)+(x.cn?' in '+esc(x.cn):'')+'</div><div class="s">'+esc(x.uc)+' \u00b7 queued '+when+'</div></div>'+
      '<div class="cn2"><b>'+x.n+'</b><span>queued</span></div></div>';
    if(open){
      h+='<div class="cmpppl">';
      x.rows.forEach(r=>{
        const p=idx[r.person_id]||{n:'Person',t:'',co:''};
        h+='<div class="cmpp"><div class="pn">'+esc(p.n)+'</div><div class="pt">'+esc(p.t)+(p.co?' \u00b7 '+esc(p.co):'')+'</div><button class="pxx" title="Take out of this campaign" onclick="event.stopPropagation();mxUnqueue(\''+mxQ(r.id)+'\',\''+mxQ(r.person_id)+'\')">\u00d7</button></div>';
      });
      h+='<div class="cmpacts"><button class="rsrch" style="background:var(--wc-surface);border-color:var(--wc-border);color:var(--wc-text-2)" onclick="event.stopPropagation();mxUnqueueAll(\''+mxQ(x.k)+'\')">Unqueue all '+x.n+'</button></div>';
      h+='</div>';
    }
  });
  h+='</div>';
  return h;
}
let UEMAIL=null;
function logEdit(object,name,verb,prev,next){ try{ sb.from('record_edits').insert({object:object,name:name,verb:verb||'update',prev:prev||null,next:next||null,actor:UEMAIL}).then(function(){}) }catch(e){} }
let EDM=null;
function editSeg(sg){ const row=SEGLIST.find(x=>x.name===sg)||{}; EDM={kind:'segment',orig:sg,vt:row.vertical_name||'Unmapped',desc:''}; render(); }
function editVert(vt){ EDM={kind:'vertical',orig:vt,desc:'',adds:[]}; render();
  sb.from('verticals').select('description').eq('name',vt).maybeSingle().then(r=>{
    if(EDM&&EDM.kind==='vertical'&&EDM.orig===vt){ EDM.desc=(r.data&&r.data.description)||''; const e=document.getElementById('ed-desc'); if(e&&!e.value)e.value=EDM.desc; } });
}
function editCo(name){ const c=(typeof AC==='function'?AC():[]).find(x=>x.co===name)||{}; EDM={kind:'company',orig:name,seg:c.v||'',cn:c.hqc||'',pg:c.pg||'',play:c.play||'ATLAS'}; render(); }
function newCo(seg){ const sr=SEGLIST.find(x=>x.name===seg)||{}; EDM={kind:'company',isNew:true,orig:'',seg:seg,cn:'',pg:'',play:(sr.play==='SENTINEL'?'SENTINEL':'ATLAS')}; render(); }
function aiCompete(seg){ aiOpen(); AIM.q='Scan the '+seg+' segment: which major manufacturers worldwide are missing from the board? Add the clear leaders with add_company, and say which regional players deserve a look.'; render(); aiFocus(); }
function editPerson(i){ const p=FLAT[i]; if(!p)return; EDM={kind:'person',pid:p.id,orig:p.n,t:p.t||'',rf:p.rf||'',cn:(p.cn==='Unknown'?'':p.cn)||'',em:p.em||'',st:p.st||'',li:p.li||''}; render(); }
function editSeqRec(i){ const s=SEQS[i]; if(!s)return; EDM={kind:'sequence',sid:s.id,orig:s.title,st:(s.status==='LIVE in Instantly'?'live':s.status),uc:(s.assign&&s.assign[0])||''}; render(); }
function edmModal(){
  if(!EDM)return '';
  let h='<div class="vmask" onclick="if(event.target===this){EDM=null;render()}"><div class="vmodal" role="dialog" aria-label="Edit record">';
  const vmTitle=EDM.isNew?'New company':({segment:'Edit segment',vertical:'Edit vertical',company:'Edit company',person:'Edit person',sequence:'Edit sequence'}[EDM.kind]||'Edit record');
  h+='<div class="vmh"><span>'+vmTitle+'</span><span class="vmreq">* = Required</span></div>';
  h+='<div class="vmsect">Information</div><div class="vmgrid">';
  h+='<div class="vmf wide"><label><b class="req">*</b> Name</label><input id="ed-name" value="'+esc(EDM.orig)+'" onkeydown="event.stopPropagation()"></div>';
  if(EDM.kind==='company'){
    const segsByVt={}; SEGLIST.forEach(x=>{(segsByVt[x.vertical_name||'Unmapped']=segsByVt[x.vertical_name||'Unmapped']||[]).push(x.name)});
    h+='<div class="vmf"><label><b class="req">*</b> Segment</label><select id="ed-seg">'+Object.keys(segsByVt).sort().map(vt=>'<optgroup label="'+esc(vt)+'">'+segsByVt[vt].sort().map(n=>'<option'+(n===EDM.seg?' selected':'')+' value="'+esc(n)+'">'+esc(n)+'</option>').join('')+'</optgroup>').join('')+'</select></div>';
    h+='<div class="vmf"><label>HQ country</label><input id="ed-cn" list="dl-ctys" value="'+esc(EDM.cn)+'" onkeydown="event.stopPropagation()"><datalist id="dl-ctys">'+TARGET.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>';
    h+='<div class="vmf"><label>Parent group</label><input id="ed-pg" value="'+esc(EDM.pg)+'" onkeydown="event.stopPropagation()"></div>';
    h+='<div class="vmf"><label><b class="req">*</b> Play</label><select id="ed-play"><option'+(EDM.play==='ATLAS'?' selected':'')+'>ATLAS</option><option'+(EDM.play==='SENTINEL'?' selected':'')+'>SENTINEL</option></select></div>';
  } else if(EDM.kind==='person'){
    const sts=[...new Set(FLAT.map(p=>p.st).filter(x=>x))].sort();
    h+='<div class="vmf"><label>Title</label><input id="ed-t" value="'+esc(EDM.t)+'" onkeydown="event.stopPropagation()"></div>';
    h+='<div class="vmf"><label>Role family</label><select id="ed-rf">'+Object.values(RF_LABEL).map(v=>'<option'+(v===EDM.rf?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></div>';
    h+='<div class="vmf"><label>Country</label><input id="ed-cn" list="dl-ctys" value="'+esc(EDM.cn)+'" onkeydown="event.stopPropagation()"><datalist id="dl-ctys">'+TARGET.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>';
    h+='<div class="vmf"><label>Email</label><input id="ed-em" value="'+esc(EDM.em)+'" onkeydown="event.stopPropagation()"></div>';
    h+='<div class="vmf"><label>State</label><input id="ed-st" list="dl-sts" value="'+esc(EDM.st)+'" onkeydown="event.stopPropagation()"><datalist id="dl-sts">'+sts.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>';
    h+='<div class="vmf wide"><label>LinkedIn URL</label><input id="ed-li" value="'+esc(EDM.li)+'" onkeydown="event.stopPropagation()"></div>';
  } else if(EDM.kind==='sequence'){
    h+='<div class="vmf"><label><b class="req">*</b> Status</label><select id="ed-st2"><option'+(EDM.st==='draft'?' selected':'')+'>draft</option><option'+(EDM.st==='live'?' selected':'')+'>live</option></select></div>';
    h+='<div class="vmf"><label><b class="req">*</b> Use case</label><input id="ed-uc" value="'+esc(EDM.uc)+'" onkeydown="event.stopPropagation()"></div>';
    h+='<div class="vmf"><label>Play</label><select id="ed-pl2"><option value=""'+(!EDM.play?' selected':'')+'>Both plays</option><option'+(EDM.play==='ATLAS'?' selected':'')+'>ATLAS</option><option'+(EDM.play==='SENTINEL'?' selected':'')+'>SENTINEL</option></select></div>';
  } else if(EDM.kind==='segment'){
    h+='<div class="vmf wide"><label><b class="req">*</b> Vertical</label><select id="ed-vt" onchange="if(this.value===\'__new__\'){this.style.display=\'none\';var n=document.getElementById(\'ed-vtnew\');n.style.display=\'block\';n.focus()}">'+VLIST.map(v=>'<option'+(v===EDM.vt?' selected':'')+'>'+esc(v)+'</option>').join('')+'<option value="__new__">+ New vertical\u2026</option></select><input id="ed-vtnew" style="display:none;margin-top:6px" onkeydown="event.stopPropagation()"></div>';
  } else {
    h+='<div class="vmf wide"><label>Description</label><textarea id="ed-desc" rows="3" onkeydown="event.stopPropagation()">'+esc(EDM.desc||'')+'</textarea></div>';
    const own=SEGLIST.filter(x=>(x.vertical_name||'Unmapped')===EDM.orig).map(x=>x.name);
    const adds=EDM.adds||[];
    const free=SEGLIST.filter(x=>(x.vertical_name||'Unmapped')!==EDM.orig&&adds.indexOf(x.name)<0).map(x=>x.name);
    h+='<div class="vmf wide"><label>Segments in this vertical</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">'
      +own.map(n=>'<span class="vseg">'+esc(n)+'</span>').join('')
      +adds.map(n=>'<span class="vseg vsegnew">'+esc(n)+' <button class="vsegx" onclick="EDM.adds=EDM.adds.filter(x=>x!==\''+mxQ(n)+'\');render()" aria-label="Release">\u00d7</button></span>').join('')
      +(own.length+adds.length?'':'<span class="n">This vertical holds zero segments.</span>')+'</div></div>';
    h+='<div class="vmf wide"><label>Add a segment to this vertical</label><div style="display:flex;gap:6px"><input id="ed-claimseg" list="dl-freesegs" onkeydown="event.stopPropagation(); if(event.key===\'Enter\')edmClaimSeg()" placeholder=""><datalist id="dl-freesegs">'+free.map(n=>'<option value="'+esc(n)+'">').join('')+'</datalist><button class="vbtn ghost" style="flex:0 0 auto" onclick="edmClaimSeg()">Add</button></div></div>';
  }
  h+='</div><div class="vmfoot"><button class="vbtn ghost" onclick="EDM=null;render()">Cancel</button><button class="vbtn main" onclick="edmSave()">Save</button></div>';
  return h+'</div></div>';
}
function edmClaimSeg(){
  const e=document.getElementById('ed-claimseg'); const n=(e?e.value:'').trim(); if(!n)return;
  if(!SEGLIST.some(x=>x.name===n)){flash('Unknown segment: '+n);return}
  if((SEGLIST.find(x=>x.name===n).vertical_name||'Unmapped')===EDM.orig){flash('Already in this vertical.');return}
  EDM.adds=EDM.adds||[]; if(EDM.adds.indexOf(n)<0)EDM.adds.push(n);
  render(); const e2=document.getElementById('ed-claimseg'); if(e2)e2.focus();
}
async function edmSave(){
  if(!EDM)return;
  const kind=EDM.kind, orig=EDM.orig;
  const nn=(document.getElementById('ed-name').value||'').trim();
  if(!nn){flash('Complete the name field.');return}
  if(kind==='company'){
    const seg=(document.getElementById('ed-seg').value||'').trim();
    if(seg&&!SEGLIST.some(x=>x.name===seg)){flash('Unknown segment: '+seg);return}
    if(EDM.isNew){
      if(ALLCOS.some(c=>c.co.toLowerCase()===nn.toLowerCase())){flash('A company named '+nn+' already exists.');return}
      const sr=SEGLIST.find(x=>x.name===seg)||{};
      const row={name:nn,segment_name:seg||null,vertical:sr.vertical_name||null,play:document.getElementById('ed-play').value,
        hq_country:(document.getElementById('ed-cn').value||'').trim()||null,
        parent_group:(document.getElementById('ed-pg').value||'').trim()||nn,kind:'target',source:'cockpit add'};
      const r=await sb.from('companies').insert(row); if(r.error){flash('save failed: '+r.error.message);return}
      logEdit('company',nn,'create',null,row);
      EDM=null; flash('company created'); await loadData(); render(); return;
    }
    if(nn!==orig){ const r=await sb.rpc('rename_company',{p_old:orig,p_new:nn}); if(r.error){flash('rename failed: '+r.error.message);return} }
    const upd={segment_name:seg||null,hq_country:(document.getElementById('ed-cn').value||'').trim()||null,parent_group:(document.getElementById('ed-pg').value||'').trim()||null,play:document.getElementById('ed-play').value};
    const r1=await sb.from('companies').update(upd).eq('name',nn); if(r1.error){flash('save failed: '+r1.error.message);return}
    if(seg){ const r2=await sb.from('people').update({segment_name:seg}).eq('company_name',nn); if(r2.error){flash('people update failed: '+r2.error.message);return} }
    if(NAV.node.co===orig)NAV.node.co=nn;
    logEdit('company',nn,nn!==orig?'rename':'update',{name:orig},upd);
    EDM=null; flash('saved'); await loadData(); render(); return;
  }
  if(kind==='person'){
    const rfv=document.getElementById('ed-rf').value;
    const upd={full_name:nn,title:(document.getElementById('ed-t').value||'').trim()||null,role_family:(RF_KEYOF[rfv]||rfv),country:(document.getElementById('ed-cn').value||'').trim()||null,email:(document.getElementById('ed-em').value||'').trim()||null,state:(document.getElementById('ed-st').value||'').trim()||null,linkedin_url:(document.getElementById('ed-li').value||'').trim()||null};
    const r=await sb.from('people').update(upd).eq('id',EDM.pid); if(r.error){flash('save failed: '+r.error.message);return}
    logEdit('person',nn,'update',{name:orig},upd);
    EDM=null; flash('saved'); await loadData(); render(); return;
  }
  if(kind==='sequence'){
    const uc=(document.getElementById('ed-uc').value||'').trim();
    const pl=document.getElementById('ed-pl2')?document.getElementById('ed-pl2').value||null:null;
    if(!uc){flash('Complete the use case field.');return}
    if(EDM.sid){
      const upd={name:nn,status:document.getElementById('ed-st2').value,use_case:uc,play:pl};
      const r=await sb.from('sequences').update(upd).eq('id',EDM.sid); if(r.error){flash('save failed: '+r.error.message);return}
      logEdit('sequence',nn,'update',{name:orig},upd);
    } else {
      const row={name:nn,status:document.getElementById('ed-st2').value,use_case:uc,channel:'email',play:pl};
      const r=await sb.from('sequences').insert(row); if(r.error){flash('save failed: '+r.error.message);return}
      logEdit('sequence',nn,'create',null,row);
      EDM=null; flash('sequence created'); await loadData(); render(); openSeqList(); return;
    }
    EDM=null; flash('saved'); await loadData(); render(); return;
  }
  if(kind==='segment'){
    let vt=document.getElementById('ed-vt').value;
    if(vt==='__new__'){ vt=(document.getElementById('ed-vtnew').value||'').trim(); if(!vt){flash('Name the new vertical.');return}
      const r0=await sb.from('verticals').insert({name:vt,qa_status:'draft',updated_by:'cockpit edit'});
      if(r0.error&&r0.error.code!=='23505'){flash('save failed: '+r0.error.message);return} }
    let cur=orig;
    if(nn!==orig){ const r=await sb.rpc('rename_segment',{p_old:orig,p_new:nn}); if(r.error){flash('rename failed: '+r.error.message);return} cur=nn; }
    if(vt!==EDM.vt){
      const r1=await sb.from('segments').update({vertical_name:vt}).eq('name',cur); if(r1.error){flash('save failed: '+r1.error.message);return}
      const r2=await sb.from('companies').update({vertical:vt}).eq('segment_name',cur); if(r2.error){flash('companies update failed: '+r2.error.message);return} }
    if(NAV.node.v===orig)NAV.node.v=nn;
    logEdit('segment',nn,nn!==orig?'rename':'update',{name:orig,vertical:EDM.vt},{vertical:document.getElementById('ed-vt').value});
  } else {
    if(nn!==orig){ const r=await sb.rpc('rename_vertical',{p_old:orig,p_new:nn}); if(r.error){flash('rename failed: '+r.error.message);return} }
    const d=(document.getElementById('ed-desc').value||'').trim();
    const r3=await sb.from('verticals').update({description:d,updated_by:'cockpit edit'}).eq('name',nn); if(r3.error){flash('save failed: '+r3.error.message);return}
    for(const sg of (EDM.adds||[])){
      const prevVt=(SEGLIST.find(x=>x.name===sg)||{}).vertical_name||'Unmapped';
      const ra=await sb.from('segments').update({vertical_name:nn}).eq('name',sg); if(ra.error){flash('segment move failed: '+ra.error.message);return}
      const rb=await sb.from('companies').update({vertical:nn}).eq('segment_name',sg); if(rb.error){flash('companies update failed: '+rb.error.message);return}
      logEdit('segment',sg,'update',{vertical:prevVt},{vertical:nn});
    }
    if(NAV.node.bv===orig)NAV.node.bv=nn;
    logEdit('vertical',nn,nn!==orig?'rename':'update',{name:orig},null);
  }
  EDM=null; flash('saved'); await loadData(); render();
}
function render(){
  NS={};
  renderCrumbs();
  const st=document.getElementById('stage');
  mxBtnSync();
  const mh=document.getElementById('modalhost'); if(mh)mh.innerHTML=edmModal()+aiPanel();
  if(NAV.set){ st.style.overflow=''; st.innerHTML=settingsPage(); return }
  if(NAV.mx){ st.style.overflow='';
    const wk={gap:gapPage,camp:mxCampView,done:mxDoneView,plays:mxPlaysView,campaigns:mxCampsView}[NAV.tab];
    st.innerHTML=(wk?wk():(NAV.level==='top'?mxTopView():NAV.level==='vert'?mxVertView():mxMatrixView()))+vertModal(); return }
  const atHome=(NAV.node.v===null&&NAV.node.cn===null&&NAV.node.co===null&&!NAV.node.rf&&!NAV.node.bv);
  const mxNarrow=window.matchMedia('(max-width:900px)').matches;
  st.style.overflow=(view==='tiles'&&!atHome&&!mxNarrow)?'hidden':'';
  if(NAV.node.co!==null){ st.innerHTML=companyPage(NAV.node.co); return }
  if(axis==='v'&&NAV.node.bv&&NAV.node.v===null&&NAV.node.cn===null){ st.innerHTML=bvPage(NAV.node.bv); return }
  if(atHome){
    st.innerHTML='<div id="sec-v">'+tilesVertical()+'</div><div id="sec-cn">'+tilesCountryAll()+'</div><div id="sec-rf">'+tilesRoles()+'</div>';
    return;
  }
  if(axis==='v'){
    if(NAV.node.cn===null){ st.innerHTML=vertPage(NAV.node.v); return }
    st.innerHTML=companyList(NAV.node.v,NAV.node.cn); return;
  }
  if(axis==='cn'){
    if(NAV.node.v===null){ st.innerHTML=cnPage(NAV.node.cn); return }
    st.innerHTML=companyList(NAV.node.v,NAV.node.cn); return;
  }
  st.innerHTML=rfPage(NAV.node.rf);
}

function bvSegs(g){ return [...new Set(fcos().filter(c=>(c.vt||'Unmapped')===g).map(c=>c.v))]; }
function goBV(g){ axis='v'; BVCN=null; SEGCN=null; CNSEG=null; BRSEL=null; NAV.node={v:null,cn:null,co:null,rf:null,bv:g}; render(); }
function tilesVertical(){
  let gs=[...new Set(fcos().map(c=>c.vt||'Unmapped'))];
  gs=sortNames(gs,g=>nodeStats({vt:g}).ppl);
  if(focusMode&&FAVS.vertical.size) gs=gs.filter(g=>FAVS.vertical.has(g)||fcos().some(c=>(c.vt||'Unmapped')===g&&FAVS.vertical.has(c.v)));
  else gs=favFirst(gs,'vertical');
  gs=gs.filter(g=>g!=='Unmapped'&&g!=='Miscellaneous').concat(gs.indexOf('Miscellaneous')>=0?['Miscellaneous']:[]).concat(gs.indexOf('Unmapped')>=0?['Unmapped']:[]);
  let h='<div class="secttl">Verticals</div><div class="grid">';
  gs.forEach(g=>{
    const s=nodeStats({vt:g});
    h+='<div class="tile" style="position:relative" role="button" tabindex="0" onclick="goBV(\''+g.replace(/'/g,"\\'")+'\')">'+favStar('vertical',g)+
      '<div class="tt">'+esc(g)+'</div>'+
      '<div class="nums"><b>'+s.segs+'</b> segments \u00b7 <b>'+s.cos+'</b> companies</div>'+
      '<div class="nums"><b>'+s.ppl+'</b> people</div>'+
      (s.fo?'<div class="nums" style="color:var(--wc-green-d50)"><b>'+s.fo+'</b> fitted fleets</div>':'')+
      '<div class="covbar"><i style="width:'+Math.round(100*s.covered/TARGET.length)+'%"></i></div>'+
      '<div class="cov">'+s.covered+' of '+TARGET.length+' target countries \u00b7 <span class="gap">'+(TARGET.length-s.covered)+' empty</span></div>'+
      '</div>';
  });
  return h+'</div>';
}
/* business-area page: its segments on top, then LEFT its countries \u00b7 RIGHT its people */
function bvPage(g){
  const cos=fcos().filter(c=>(c.vt||'Unmapped')===g);
  const ss=sortNames(bvSegs(g).slice(),v=>nodeStats({seg:v}).ppl);
  let L='<div class="secttl">'+esc(g)+' \u00b7 segments <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="editVert(\''+mxQ(g)+'\')">\u270e Edit vertical</button></div><div class="grid">';
  ss.forEach(v=>{
    const s=nodeStats({seg:v});
    L+='<div class="tile" role="button" tabindex="0" onclick="go({v:\''+v.replace(/'/g,"\\'")+'\'})"><div class="tt">'+icon(v)+esc(v)+'</div>'+
      '<div class="nums"><b>'+s.cos+'</b> companies</div>'+
      '<div class="nums"><b>'+s.ppl+'</b> people</div>'+
      (s.fo?'<div class="nums" style="color:var(--wc-green-d50)"><b>'+s.fo+'</b> fitted fleets</div>':'')+
      '</div>';
  });
  L+='</div>';
  if(BVCTX!==g){ BVCTX=g; BVCN=null; }
  const cset=new Set();
  cos.forEach(c=>{Object.keys(c.byc).forEach(k=>{ if(k==='Unknown'||k===HQK||SKIPC.has(k))return; cset.add(k) })});
  L+='<div class="secttl" style="margin-top:20px">Countries</div><div class="crail">';
  groupRegions(sortEnt([...cset].map(cn=>[cn,nodeStats({vt:g,cn:cn})]),s=>s.ppl)).forEach(([r,ents])=>{
    L+='<div class="crreg">'+esc(regFull(r))+'</div>';
    ents.forEach(([cn,s])=>{
      const bits=[s.cos+(s.cos===1?' company':' companies')];
      if(s.em)bits.push(s.em+' with an email'); if(s.seq)bits.push(s.seq+' in a sequence'); if(s.fo)bits.push(s.fo+' fitted');
      L+='<div class="crrow'+(BVCN===cn?' on':'')+'" role="button" tabindex="0" onclick="bvCn(\''+cn.replace(/'/g,"\\'")+'\')">'+
        cflag(cn)+'<span class="crname">'+esc(cn)+'</span><span class="crbadge">'+s.ppl+'</span>'+
        '<span class="crsub">'+bits.join(' <i>|</i> ')+'</span></div>';
    });
  });
  L+='</div>';
  let ps=[]; cos.forEach(c=>c.ppl.forEach(p=>{p.co=c.co;ps.push(p)}));
  if(BVCN)ps=ps.filter(p=>bucketKey(p)===BVCN);
  let R='';
  if(BVCN)R+='<div class="secttl" style="max-width:none">'+esc(BVCN)+' <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="axis=\'cn\';NAV.node={v:null,cn:\''+BVCN.replace(/'/g,"\\'")+'\',co:null,rf:null,bv:null};render()">Open country</button></div>'+enrowHTML(ps);
  R+=peopleBlock(ps,'bv|'+g+(BVCN?'|cn:'+BVCN:''),true,{});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}
/* vertical entry: LEFT the vertical's countries \u00b7 RIGHT brands on top, people below */
/* cascade drawers: open on first sight, then stay closed until asked */
function dwSeen(id){try{return localStorage.getItem('wc_dw_'+id)==='1'}catch(e){return false}}
function dwMark(id){try{localStorage.setItem('wc_dw_'+id,'1')}catch(e){}}
function drawer(id,label,title,peek,body,force){
  const seen=dwSeen(id); if(!seen)dwMark(id);
  return '<details class="dw"'+((force||!seen)?' open':'')+'><summary><span class="chev">\u25b6</span><span class="dwlayer">'+label+'</span><b>'+title+'</b><span class="dwpeek">'+peek+'</span></summary><div class="dwb">'+body+'</div></details>';
}
let RSQ=new Set();
async function mxResearch(v){
  const co=fcos().find(c=>c.v===v)||{};
  const ok=await writeIntent('research_segment',{segment:v,vertical:co.vt||null,method:'double double: 2 passes Claude, 2 passes GPT, attack round each, referee merge',target:'segment_profiles + segment_buyers + account_context'});
  if(ok){RSQ.add(v);render()}
}
function tpanel(title,sub,body){ return '<div class="tpanel"><div class="tpt">'+title+'</div>'+(sub?'<div class="tps">'+sub+'</div>':'')+body+'</div>' }
function icpPanel(v,force){
  const p=PROFILES[v];
  if(force){
    if(!p&&RSQ.has(v))return tpanel(esc(v)+' \u00b7 ICP','queued','<p>Queued for the double double. The card lands here after the referee merge.</p>');
    if(!p)return tpanel(esc(v)+' \u00b7 ICP','empty card',
      '<p>This segment has an empty card.</p>'+
      '<button class="rsrch" style="margin-top:10px" onclick="mxResearch(\''+mxQ(v)+'\')">\u26a1 Start the double double</button>'+
      '<div class="mxhint" style="margin-top:10px">Two passes on Claude and two on GPT, an attack round on each draft, one referee merge. The ICP card, the buyer profiles and the context land in this zone.</div>');
    return tpanel(esc(v)+' \u00b7 ICP',esc((p.fit_verdict||'')+' \u00b7 '+(p.qa_status||'draft')),icpBody(p,v));
  }
  if(!p){
    if(RSQ.has(v))return drawer('icpq-'+v,'SEGMENT \u00b7 ICP',esc(v),'queued','<p>Queued for the double double. The card lands here after the referee merge.</p>',force);
    return drawer('icpe-'+v,'SEGMENT \u00b7 ICP',esc(v),'empty card',
      '<p>This segment has an empty card.</p>'+
      '<button class="rsrch" style="margin-top:6px" onclick="mxResearch(\''+mxQ(v)+'\')">\u26a1 Start the double double</button>'+
      '<div class="mxhint" style="margin-top:8px">Two passes on Claude and two on GPT, an attack round on each draft, one referee merge. The ICP card, the buyer profiles and the context land in this zone.</div>',force);
  }
  return drawer('icp_'+v,'SEGMENT \u00b7 ICP',esc(v),esc((p.fit_verdict||'')+' \u00b7 '+(p.qa_status||'draft')),icpBody(p,v),force);
}
function icpBody(p,v){
  let b='';
  if(p.description)b+='<p style="margin:2px 0 6px">'+esc(p.description)+'</p>';
  b+='<div class="fitrow"><span class="fitbox"><b>'+(p.atlas_fit==null?'\u2014':p.atlas_fit)+'</b>ATLAS</span><span class="fitbox"><b>'+(p.s1_fit==null?'\u2014':p.s1_fit)+'</b>S1</span><span class="fitbox"><b>'+(p.s2_fit==null?'\u2014':p.s2_fit)+'</b>S2</span>'+(p.fit_verdict?'<span class="fitbox verdict">'+esc(p.fit_verdict)+'</span>':'')+'</div>';
  const rows=[['Who',p.who_intervenes],['Route',p.route_to_site],['Tools',p.tools],['Spares',p.spares],['PPE',p.ppe],['Vans',p.van_fitout]].filter(r=>r[1]);
  if(rows.length)b+='<div class="kv2">'+rows.map(r=>'<span class="k2">'+r[0]+'</span><span>'+esc(r[1])+'</span>').join('')+'</div>';
  const by=(BUYERS[v]||[]).slice().sort((a,b2)=>(a.position||0)-(b2.position||0));
  if(by.length)b+='<div class="dwsub">Buyer profiles</div>'+by.map(x=>'<div class="buyrow"><b>'+esc(x.role)+'</b>'+(x.lang&&x.lang!=='EN'?'<span class="pill">'+esc(x.lang)+'</span>':'')+(x.search_string?'<span class="mono2">'+esc(x.search_string)+'</span>':'')+'</div>').join('');
  if(p.proof_line)b+='<div class="proofline">'+esc(p.proof_line)+'</div>';
  return b;
}
function diagBlock(name,full){
  const d=IDIAG[name], ss=ISIG[name]||[];
  const fresh=ss.filter(x=>x.status==='fresh').length, dm=ss.filter(x=>x.dm_ready).length;
  let b='<div class="diagblk"><div class="diaghead" role="button" tabindex="0" onclick="go({co:\''+name.replace(/'/g,"\\'")+'\'})"><b>'+esc(name)+'</b><span class="n">'+fresh+' fresh signals'+(dm?' \u00b7 '+dm+' DM-ready':'')+(d?' \u00b7 diagnosis v'+d.version+(d.owner_function?' \u00b7 owner: '+esc(d.owner_function):''):'')+'</span></div>';
  if(d){
    b+=d.probs.map(p=>'<div class="probrow"><span class="rk">'+p.rank+'</span><span>'+lkz(p.problem)+'</span><span class="pill '+(p.confidence==='sure'?'psure':'punsure')+'">'+p.confidence+'</span></div>').join('');
    if(d.first_move)b+='<div class="fmove"><b>First move</b>'+lkz(d.first_move)+'</div>';
    if(d.declined_pitch)b+='<div class="dpitch"><b>Declined pitch</b>'+lkz(d.declined_pitch)+'</div>';
  }
  if(full&&ss.length){
    b+='<div class="dwsub">Signals</div>'+ss.map(g=>'<div class="sigrow"><span class="sigtype">'+esc(g.signal_type)+'</span><span>'+lkz(g.observation)+(g.dm_ready?' <span class="pill pdm">DM-ready</span>':'')+(g.status==='stale'?' <span class="pill pstale">stale</span>':'')+'</span><span class="sigmeta">sweep '+esc(g.sweeper||'')+' \u00b7 round '+(g.round||1)+' \u00b7 '+esc(g.recency||'')+' \u00b7 '+esc(g.confidence||'')+(g.source_url?' \u00b7 <a href="'+esc(g.source_url)+'" target="_blank" rel="noopener">source</a>':'')+'</span></div>').join('');
  }
  return b+'</div>';
}
function signalsPanel(v,force){
  const items=fcos().filter(c=>c.v===v&&(IDIAG[c.co]||(ISIG[c.co]||[]).length));
  if(!items.length)return force?'<div class="mxhint" style="margin:14px 22px">Zero accounts in this segment hold signals or a diagnosis yet. The signal sweep fills this zone.</div>':'';
  if(force)return tpanel('Signals & diagnoses',items.length+(items.length===1?' account':' accounts')+' with evidence',items.map(c=>diagBlock(c.co,true)).join(''));
  return drawer('sig_'+v,'SIGNALS \u00b7 DIAGNOSES',esc(v),items.length+(items.length===1?' account':' accounts')+' with evidence',items.map(c=>diagBlock(c.co,false)).join(''),force);
}
function acctPanel(name){
  const x=ICTX[name], d=IDIAG[name], ss=ISIG[name]||[];
  if(!x&&!d&&!ss.length)return '';
  let b='';
  if(x){
    b+='<div class="kv2">'+[['Unit',x.unit_label],['Locus',x.decision_locus],['Model',x.service_model],['Toolscape',x.toolscape]].filter(r=>r[1]).map(r=>'<span class="k2">'+r[0]+'</span><span>'+esc(r[1])+'</span>').join('')+'</div>';
    if(x.context_brief)b+='<div class="proofline">'+esc(x.context_brief)+'</div>';
  }
  b+=diagBlock(name,true);
  return '<div style="padding:10px 14px 0">'+drawer('acct_'+name,'ACCOUNT \u00b7 CONTEXT, DIAGNOSIS, SIGNALS','',(x?esc(x.decision_locus+' \u00b7 '+x.service_model):(ss.length+' signals')),b)+'</div>';
}
function vertPage(v){
  const cos=fcos().filter(c=>c.v===v);
  const byC={};
  cos.forEach(c=>{
    Object.keys(c.byc).forEach(k=>{ if(k==='Unknown'||k===HQK||SKIPC.has(k))return;
      const s=byC[k]=byC[k]||{ppl:0,cos:new Set(),seq:0,fo:0,rf:{},em:0};
      s.cos.add(c.co); if(c.fo)s.fo++; });
    c.ppl.forEach(p=>{ const k=bucketKey(p); if(k==='Unknown'||k===HQK||SKIPC.has(k))return;
      const s=byC[k]=byC[k]||{ppl:0,cos:new Set(),seq:0,fo:0,rf:{},em:0};
      s.ppl++; if(INSEQ.includes(p.st))s.seq++; if(p.em)s.em++; s.rf[p.rf]=(s.rf[p.rf]||0)+1; });
  });
  if(SEGCTX!==v){ SEGCTX=v; SEGTAB='countries'; BRSEL=null; SEGCN=null; }
  const emptyCns=TARGET.filter(t=>!byC[t]&&!SKIPC.has(t));
  let L='<div class="secttl">'+esc(v)+' <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="editSeg(\''+mxQ(v)+'\')">\u270e Edit segment</button></div>';
  const tb=(t,lb)=>'<button class="segtab'+(SEGTAB===t?' on':'')+'" onclick="segTab(\''+t+'\')">'+lb+'</button>';
  L+='<div class="segtabs">'+tb('countries','Countries <span class="n">'+Object.keys(byC).length+'</span>')+tb('nocov','No coverage <span class="n">'+emptyCns.length+'</span>')+tb('icp','ICP')+tb('signals','Signals')+'</div>';
  if(SEGTAB==='icp'){ L+='<div class="tabwrap">'+icpPanel(v,true)+'</div>'; }
  else if(SEGTAB==='signals'){ L+='<div class="tabwrap">'+signalsPanel(v,true)+'</div>'; }
  else if(SEGTAB==='nocov'){
    groupRegions(emptyCns.map(cn=>[cn,null])).forEach(([r,ents])=>{
      L+=regSep(r,ents.length+(ents.length===1?' country':' countries'))+'<div class="grid">';
      ents.forEach(([cn])=>{L+='<div class="tile ghost gh2"><div class="tt">'+esc(cn)+'</div><button class="rlink" onclick="openResearch(\''+v.replace(/'/g,"\\'")+'\',\''+cn.replace(/'/g,"\\'")+'\')">\u26a1 Research</button></div>'});
      L+='</div>';
    });
    if(!emptyCns.length)L+='<div class="grid"><div class="tile ghost"><div class="tt">Every target country holds people.</div></div></div>';
  }
  else{
    L+='<div class="crail">';
    groupRegions(sortEnt(Object.entries(byC),s=>s.ppl)).forEach(([r,ents])=>{
      L+='<div class="crreg">'+esc(regFull(r))+'</div>';
      ents.forEach(([cn,s])=>{
        const bits=[s.cos.size+(s.cos.size===1?' company':' companies')];
        if(s.em)bits.push(s.em+' with an email'); if(s.seq)bits.push(s.seq+' in a sequence'); if(s.fo)bits.push(s.fo+' fitted');
        L+='<div class="crrow'+(SEGCN===cn?' on':'')+'" role="button" tabindex="0" onclick="segCn(\''+cn.replace(/'/g,"\\'")+'\')">'+
          cflag(cn)+'<span class="crname">'+esc(cn)+'</span><span class="crbadge">'+s.ppl+'</span>'+
          '<span class="crsub">'+bits.join(' <i>|</i> ')+'</span></div>';
      });
    });
    L+='</div>';
  }
  const unk=cos.reduce((a,c)=>a+(c.byc['Unknown']?Object.values(c.byc['Unknown']).reduce((x,y)=>x+y,0):0),0);
  if(SEGTAB==='countries'&&unk){
    L+='<div class="crail" style="margin-top:6px"><div class="crrow'+(SEGCN==='Unknown'?' on':'')+' ghostr2" role="button" tabindex="0" onclick="segCn(\'Unknown\')">'+cflag('Unknown')+'<span class="crname">No country yet</span><span class="crbadge">'+unk+'</span><span class="crsub">people to place</span></div></div>';
  }
  const grp={};
  cos.forEach(c=>{const g=c.pg||c.co;(grp[g]=grp[g]||[]).push(c)});
  if(BRSEL&&!grp[BRSEL])BRSEL=null;
  const coCard=c=>{
    const ctr=Object.keys(c.byc).filter(k=>k!=='Unknown'&&k!==HQK);
    return '<div class="cocard" role="button" tabindex="0" onclick="go({co:\''+c.co.replace(/'/g,"\\'")+'\'})">'+
      '<div class="nm">'+esc(c.co)+'<span class="playtag '+(c.play==='SENTINEL'?'S':'A')+'">'+c.play+'</span>'+foChip(c)+'</div>'+
      '<div class="meta"><b>'+c.n+'</b> names \u00b7 <b>'+ctr.length+'</b> '+(ctr.length===1?'country':'countries')+(c.byc['Unknown']?' \u00b7 '+Object.values(c.byc['Unknown']).reduce((a,b)=>a+b,0)+' no country yet':'')+'</div>'+
      '<div class="meta">'+(ctr.slice(0,5).join(' \u00b7 ')||'country backfill needed')+(ctr.length>5?' \u00b7 +'+(ctr.length-5):'')+'</div></div>';
  };
  let R='<div class="secttl">Brands <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="aiCompete(\''+mxQ(v)+'\')">\u26a1 Find competitors</button></div><div class="colist">';
  if(BRSEL){
    const ents=grp[BRSEL];
    const names=ents.reduce((a,c)=>a+c.n,0);
    R='<div class="secttl"><button class="rsrch" style="margin-right:10px;vertical-align:2px" onclick="brBack()">\u2190 All brands</button>'+esc(BRSEL)+' <span class="n">'+ents.length+' '+(ents.length===1?'company':'companies')+' \u00b7 '+names+' names</span></div><div class="colist">';
    ents.sort((a,b)=>sortMode==='az'?a.co.localeCompare(b.co):b.n-a.n).forEach(c=>{R+=coCard(c)});
  } else {
  Object.entries(grp).sort((a,b)=>sortMode==='az'?a[0].localeCompare(b[0]):(b[1].reduce((x,c)=>x+c.n,0)-a[1].reduce((x,c)=>x+c.n,0))).forEach(([g,ents])=>{
    const names=ents.reduce((a,c)=>a+c.n,0);
    const ctr=new Set(); ents.forEach(c=>Object.keys(c.byc).forEach(k=>{if(k!=='Unknown'&&k!==HQK)ctr.add(k)}));
    const plays=[...new Set(ents.map(c=>c.play))];
    const fo=ents.filter(c=>c.fo).length;
    R+='<div class="cocard" role="button" tabindex="0" onclick="brSel(\''+mxQ(g)+'\')">'+
      '<div class="nm">'+esc(g)+plays.map(p=>'<span class="playtag '+(p==='SENTINEL'?'S':'A')+'">'+p+'</span>').join('')+'</div>'+
      '<div class="meta"><b>'+ents.length+'</b> '+(ents.length===1?'company':'companies')+' \u00b7 <b>'+names+'</b> names \u00b7 <b>'+ctr.size+'</b> '+(ctr.size===1?'country':'countries')+(fo?' \u00b7 '+fo+' fitted':'')+'</div>'+
      '<div class="meta">'+([...ctr].slice(0,5).join(' \u00b7 ')||'country backfill needed')+(ctr.size>5?' \u00b7 +'+(ctr.size-5):'')+'</div></div>';
  });
  }
  if(!BRSEL)majorsMissing(v).forEach(m=>{
    R+='<div class="cocard zero"><div class="nm">'+esc(m)+'<button class="rlink" onclick="event.stopPropagation();openResearch(\''+v.replace(/'/g,"\\'")+'\')">\u26a1 Research</button></div><div class="meta">major \u00b7 <b>0</b> names anywhere</div></div>';
  });
  if(!BRSEL)R+='<div class="cocard ghostadd" role="button" tabindex="0" onclick="newCo(\''+mxQ(v)+'\')"><div class="nm">+ New brand</div><div class="meta">Add a manufacturer to this segment</div></div>';
  R+='</div>';
  const pcos=BRSEL?grp[BRSEL]:cos;
  let ps=[]; pcos.forEach(c=>c.ppl.forEach(p=>{p.co=c.co;ps.push(p)}));
  if(SEGCN)ps=ps.filter(p=>bucketKey(p)===SEGCN);
  if(SEGCN){
    const emN=ps.filter(p=>p.em).length, sqN=ps.filter(p=>INSEQ.includes(p.st)).length;
    R+='<div class="secttl" style="max-width:none">'+esc(SEGCN==='Unknown'?'No country yet':SEGCN)+' <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="go({cn:\''+SEGCN.replace(/'/g,"\\'")+'\'})">Open country</button></div>'+
      '<div class="enrow"><span class="meta" style="color:var(--wc-text-2);font-size:.78rem">'+ps.length+' people \u00b7 '+emN+' with an email'+(sqN?' \u00b7 '+sqN+' in a sequence':'')+'</span>'+
      '<span style="flex:1"></span><span class="meta" style="font-size:.74rem;color:var(--wc-text-2)">Enrich with</span>'+
      '<span class="segtabs" style="margin:0;padding:0">'+['apollo','lusha','meetalfred'].map(pv=>'<button class="segtab'+(ENPROV===pv?' on':'')+'" onclick="enProv(\''+pv+'\')">'+({apollo:'Apollo',lusha:'Lusha',meetalfred:'MeetAlfred'}[pv])+'</button>').join('')+'</span>'+
      '<button class="rsrch" onclick="enrichQueue()">\u26a1 Enrich selected</button></div>';
  }
  R+=peopleBlock(ps,'v|'+v+(BRSEL?'|'+BRSEL:'')+(SEGCN?'|cn:'+SEGCN:''),true,{v:v});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}
function tilesCountryAll(){
  const names=new Set();
  fcos().forEach(c=>{ Object.keys(c.byc).forEach(k=>{ if(k==='Unknown'||k===HQK||SKIPC.has(k))return; names.add(k) }) });
  const groups={};
  names.forEach(cn=>{(groups[regionOf(cn)]=groups[regionOf(cn)]||[]).push([cn,nodeStats({cn:cn})])});
  TARGET.filter(t=>!names.has(t)&&!SKIPC.has(t)).forEach(t=>{(groups[regionOf(t)]=groups[regionOf(t)]||[]).push([t,null])});
  const cf=FAVS.country;
  let h='<div class="secttl">Countries</div>';
  let order=Object.keys(groups);
  order.sort((a,b)=>regRank(a)-regRank(b)||a.localeCompare(b));
  order.forEach(r=>{
    let ent=groups[r]; if(!ent)return;
    if(focusMode&&cf.size){ent=ent.filter(([cn])=>cf.has(cn)); if(!ent.length)return}
    ent.sort(([a,sa],[b,sb])=>{
      const fa=cf.has(a),fb=cf.has(b); if(fa!==fb)return fa?-1:1;
      if(!sa!==!sb)return sa?-1:1;
      if(sortMode==='az'||(!sa&&!sb))return a.localeCompare(b);
      if(fof)return (sb.fo-sa.fo)||(sb.segs-sa.segs)||(sb.cos-sa.cos)||a.localeCompare(b);
      return (sb.segs-sa.segs)||(sb.cos-sa.cos)||(sb.ppl-sa.ppl)||a.localeCompare(b);
    });
    h+=regSep(r,ent.length+(ent.length===1?' country':' countries'))+'<div class="grid">';
    ent.forEach(([cn,s])=>{
      if(s){
        h+='<div class="tile" style="position:relative" role="button" tabindex="0" onclick="axis=\'cn\';go({cn:\''+cn.replace(/'/g,"\\'")+'\'})">'+favStar('country',cn)+'<span class="tflag">'+cflag(cn)+'</span><div class="tt">'+esc(cn)+'</div>'+
           '<div class="nums"><b>'+s.cos+'</b> companies</div>'+
           '<div class="nums"><b>'+s.ppl+'</b> people</div>'+
           (s.fo?'<div class="nums" style="color:var(--wc-green-d50)"><b>'+s.fo+'</b> fitted fleets</div>':'')+
           '<div class="cov">'+s.segs+' segments present</div>'+
           (s.seq?'<div class="mot">'+s.seq+' in a sequence</div>':'')+'</div>';
      }else{
        h+='<div class="tile ghost" style="position:relative" role="button" tabindex="0" onclick="axis=\'cn\';go({cn:\''+cn.replace(/'/g,"\\'")+'\'})">'+favStar('country',cn)+'<span class="tflag">'+cflag(cn)+'</span><div class="tt">'+esc(cn)+'</div>'+
           '<div class="nums"><b>0</b> people</div>'+
           '<div class="nums" style="color:var(--wc-text-3)">target country</div></div>';
      }
    });
    h+='</div>';
  });
  return h;
}
/* country entry: LEFT the country's verticals \u00b7 RIGHT its companies on top, people below */
function cnPage(cn){
  const inC=fcos().filter(c=>c.byc[cn]);
  if(CNCTX!==cn){ CNCTX=cn; CNSEG=null; }
  const segset=[...new Set(inC.map(c=>c.v))];
  if(CNSEG&&segset.indexOf(CNSEG)<0)CNSEG=null;
  let L='<div class="secttl">'+esc(cn)+' \u00b7 segments</div><div class="crail">';
  sortEnt(segset.map(v=>[v,nodeStats({seg:v,cn:cn})]),s=>s.ppl).forEach(([v,s])=>{
    const silent=brandsSilentIn(v,cn).length+majorsMissing(v).length;
    const bits=[s.cos+(s.cos===1?' company':' companies')];
    if(s.seq)bits.push(s.seq+' in a sequence'); if(silent)bits.push(silent+' brands silent here');
    L+='<div class="crrow'+(CNSEG===v?' on':'')+'" role="button" tabindex="0" onclick="cnSeg(\''+v.replace(/'/g,"\\'")+'\')">'+
      '<span class="crcode" style="font-size:.72rem">'+icon(v)+'</span><span class="crname">'+esc(v)+'</span><span class="crbadge">'+s.ppl+'</span>'+
      '<span class="crsub">'+bits.join(' <i>|</i> ')+'</span></div>';
  });
  L+='</div>';
  const showC=CNSEG?inC.filter(c=>c.v===CNSEG):inC;
  const byN=c=>Object.values(c.byc[cn]||{}).reduce((x,y)=>x+y,0);
  let R='<div class="secttl">'+(CNSEG?esc(CNSEG)+' in '+esc(cn)+' <button class="rsrch" style="margin-left:10px;vertical-align:2px" onclick="go({v:\''+CNSEG.replace(/'/g,"\\'")+'\'})">Open segment</button>':'Companies in '+esc(cn))+' <span class="n">'+showC.length+' with names here</span></div><div class="colist">';
  showC.slice().sort((a,b)=>sortMode==='az'?a.co.localeCompare(b.co):byN(b)-byN(a)).forEach(c=>{
    R+='<div class="cocard '+(coMotion(c,cn)?'motion':'zero')+'" role="button" tabindex="0" onclick="go({co:\''+c.co.replace(/'/g,"\\'")+'\'})">'+
      '<div class="nm">'+esc(c.co)+'<span class="playtag '+(c.play==='SENTINEL'?'S':'A')+'">'+c.play+'</span>'+foChip(c)+'</div>'+
      '<div class="meta">'+esc(c.v)+(c.pg?' \u00b7 '+esc(c.pg)+' group':'')+'</div>'+
      '<div class="meta"><b>'+byN(c)+'</b> people here</div></div>';
  });
  R+='</div>';
  const ps=[]; showC.forEach(c=>c.ppl.forEach(p=>{if(bucketKey(p)===cn){p.co=c.co;ps.push(p)}}));
  R+=enrowHTML(ps);
  R+=peopleBlock(ps,'cn|'+cn+(CNSEG?'|'+CNSEG:''),true,{cn:cn,v:CNSEG||undefined});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}
function tilesRoles(){
  const roles={};
  fcos().forEach(c=>c.ppl.forEach(p=>{
    roles[p.rf]=roles[p.rf]||{n:0,ctr:new Set()};
    roles[p.rf].n++; if(p.cn!=='Unknown')roles[p.rf].ctr.add(p.cn);
  }));
  let h='<div class="secttl">Roles</div><div class="grid">';
  sortEnt(Object.entries(roles),s=>s.n).forEach(([rf,s])=>{
    h+='<div class="tile" role="button" tabindex="0" onclick="axis=\'rf\';NAV.node.rf=\''+rf.replace(/'/g,"\\'")+'\';render()"><div class="tt">'+esc(rf)+'</div>'+
       '<div class="nums"><b>'+s.n+'</b> people</div>'+
       '<div class="nums"><b>'+s.ctr.size+'</b> countries</div>'+
       '<div class="covbar"><i style="width:'+Math.round(100*Math.min(1,s.ctr.size/TARGET.length))+'%"></i></div></div>';
  });
  return h+'</div>';
}
/* role entry: LEFT the companies holding the role \u00b7 RIGHT verticals on top, countries below, people after */
function rfPage(rf){
  const have=fcos().map(c=>({c:c,n:c.ppl.filter(p=>p.rf===rf).length})).filter(x=>x.n);
  let L='<div class="secttl">'+esc(rf)+' \u00b7 companies <span class="n">'+have.length+' hold this role</span></div><div class="colist">';
  have.sort((a,b)=>sortMode==='az'?a.c.co.localeCompare(b.c.co):b.n-a.n).forEach(x=>{
    L+='<div class="cocard" role="button" tabindex="0" onclick="axis=\'v\';NAV.node={v:\''+x.c.v.replace(/'/g,"\\'")+'\',cn:null,co:\''+x.c.co.replace(/'/g,"\\'")+'\',rf:null};render()">'+
      '<div class="nm">'+esc(x.c.co)+'<span class="playtag '+(x.c.play==='SENTINEL'?'S':'A')+'">'+x.c.play+'</span>'+foChip(x.c)+'</div>'+
      '<div class="meta">'+esc(x.c.v)+(x.c.pg?' \u00b7 '+esc(x.c.pg)+' group':'')+'</div>'+
      '<div class="meta"><b>'+x.n+'</b> '+esc(rf)+'</div></div>';
  });
  L+='</div>';
  const verts={}, ctrs={};
  fcos().forEach(c=>c.ppl.forEach(p=>{
    if(p.rf!==rf)return;
    verts[c.v]=(verts[c.v]||0)+1;
    const k=bucketKey(p); if(k!=='Unknown'&&k!==HQK)ctrs[k]=(ctrs[k]||0)+1;
  }));
  let R='<div class="secttl">Verticals <span class="n">'+esc(rf)+' per vertical</span></div><div class="grid">';
  Object.entries(verts).sort((a,b)=>sortMode==='az'?a[0].localeCompare(b[0]):b[1]-a[1]).forEach(([v,n])=>{
    R+='<div class="tile" role="button" tabindex="0" onclick="axis=\'v\';NAV.node={v:\''+v.replace(/'/g,"\\'")+'\',cn:null,co:null,rf:null};render()"><div class="tt">'+icon(v)+esc(v)+'</div><div class="nums"><b>'+n+'</b> '+esc(rf)+'</div></div>';
  });
  R+='</div><div class="secttl">Countries <span class="n">'+esc(rf)+' per country</span></div><div class="grid">';
  Object.entries(ctrs).sort((a,b)=>sortMode==='az'?a[0].localeCompare(b[0]):b[1]-a[1]).forEach(([cn,n])=>{
    R+='<div class="tile" role="button" tabindex="0" onclick="axis=\'cn\';NAV.node={v:null,cn:\''+cn.replace(/'/g,"\\'")+'\',co:null,rf:null};render()"><div class="tt">'+esc(cn)+'</div><div class="nums"><b>'+n+'</b> '+esc(rf)+'</div></div>';
  });
  R+='</div>';
  const ps=[]; fcos().forEach(c=>c.ppl.forEach(p=>{if(p.rf===rf){p.co=c.co;ps.push(p)}}));
  R+=peopleBlock(ps,'rf|'+rf,true,{});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}

/* ================= company list & page ================= */
function companyList(v,cn){
  const cos=fcos().filter(c=>c.v===v && c.byc[cn]);
  const byN=c=>Object.values(c.byc[cn]||{}).reduce((x,y)=>x+y,0);
  const srt=arr=>arr.sort((a,b)=>sortMode==='az'?a.co.localeCompare(b.co):byN(b)-byN(a));
  const zero=srt(cos.filter(c=>!coMotion(c,cn))), motion=srt(cos.filter(c=>coMotion(c,cn)));
  const card=c=>{
    const m=c.byc[cn]||{};
    return '<div class="cocard '+(coMotion(c,cn)?'motion':'zero')+'" role="button" tabindex="0" onclick="go({co:\''+c.co.replace(/'/g,"\\'")+'\'})">'+
      '<div class="nm">'+esc(c.co)+'<span class="playtag '+(c.play==='SENTINEL'?'S':'A')+'">'+c.play+'</span>'+foChip(c)+'</div>'+
      (c.pg?'<div class="meta">'+esc(c.pg)+' group</div>':'')+
      '<div class="meta">'+Object.entries(m).map(([r,n])=>r+' '+n).join(' \u00b7 ')+'</div></div>';
  };
  let L=icpPanel(v)+signalsPanel(v);
  L+='<div class="secttl">In sequences <span class="n">'+motion.length+' brands with people staged or live</span></div><div class="colist" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">'+ (motion.map(card).join('')||'<div class="cocard ghost" style="opacity:.7">none yet</div>') +'</div>';
  L+='<div class="secttl warn">Zero contact <span class="n">'+zero.length+' brands with names, untouched</span></div><div class="colist" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">'+ (zero.map(card).join('')||'<div class="cocard ghost">none</div>') +'</div>';
  const silent=brandsSilentIn(v,cn), maj=majorsMissing(v);
  if(silent.length||maj.length){
    L+='<div class="secttl warn">Missing in '+esc(cn)+' <span class="n">running this vertical elsewhere</span></div><div class="colist" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">';
    silent.forEach(c=>{
      L+='<div class="cocard zero"><div class="nm">'+esc(c.co)+'</div><div class="meta">group \u00b7 names in '+c.where.join(', ')+(c.members>1?' \u00b7 '+c.members+' entities':'')+'</div>'+
        '<button class="rsrch" onclick="event.stopPropagation();openResearch(\''+v.replace(/'/g,"\\'")+'\',\''+cn.replace(/'/g,"\\'")+'\')">\u26a1 Research</button></div>';
    });
    maj.forEach(m=>{
      L+='<div class="cocard zero"><div class="nm">'+esc(m)+'</div><div class="meta">major \u00b7 0 names anywhere</div>'+
        '<button class="rsrch" onclick="event.stopPropagation();openResearch(\''+v.replace(/'/g,"\\'")+'\',\''+cn.replace(/'/g,"\\'")+'\')">\u26a1 Research</button></div>';
    });
    L+='</div>';
  }
  const ps=[];
  cos.forEach(c=>c.ppl.forEach(p=>{if(bucketKey(p)===cn){p.co=c.co;ps.push(p)}}));
  const R=peopleBlock(ps,'vl|'+v+'|'+cn,true,{v:v,cn:cn});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}

function AC(){return ALLCOS.length?ALLCOS:COS}
function entityCountry(m){
  const ks=Object.keys(m.byc).filter(k=>k!=='Unknown'&&k!==HQK);
  if(ks.length)return ks.sort((a,b)=>Object.values(m.byc[b]).reduce((x,y)=>x+y,0)-Object.values(m.byc[a]).reduce((x,y)=>x+y,0))[0];
  return m.hqc||'';
}
/* a group renders as parent and children: one page, one Countries grid, each card one affiliate */
function groupPage(c,members){
  const mother=members.find(x=>x.co===c.pg)||null;
  const affs=members.filter(x=>!mother||x.co!==mother.co).sort((a,b)=>b.n-a.n);
  const sel=members.find(x=>x.co===c.co)||mother||affs[0];
  const tot=members.reduce((a,m)=>a+m.n,0);
  const fos=members.filter(m=>m.fo).length;
  let L='<div style="padding:14px 14px 0"><div class="cohead"><div class="nm">'+esc(c.pg)+'<span class="playtag '+(sel.play==='SENTINEL'?'S':'A')+'">'+sel.play+' play</span></div>'+
    '<div class="meta">'+esc(sel.v)+' \u00b7 '+members.length+' entities \u00b7 '+tot+' people'+(fos?' \u00b7 '+fos+' fitted fleets':'')+'</div></div></div>';
  const bk2=entityCountry(sel);
  const vIn=bk2?fcos().filter(x=>x.v===sel.v&&x.byc[bk2]).length:0;
  const vAll=fcos().filter(x=>x.v===sel.v).length;
  L+='<div class="fpchips" style="padding:0 14px;margin-top:8px">'+
    (vIn?'<button class="fpc" onclick="axis=\'v\';NAV.node={v:\''+sel.v.replace(/'/g,"\\'")+'\',cn:\''+bk2.replace(/'/g,"\\'")+'\',co:null,rf:null,bv:null};render()">'+esc(sel.v)+' in '+esc(bk2)+' \u00b7 '+vIn+' companies</button>':'')+
    '<button class="fpc" onclick="axis=\'v\';NAV.node={v:\''+sel.v.replace(/'/g,"\\'")+'\',cn:null,co:null,rf:null,bv:null};render()">'+esc(sel.v)+' worldwide \u00b7 '+vAll+' companies</button></div>';
  L+=acctPanel(sel.co);
  const row=(m,label,code,hq)=>{
    const here=m.co===sel.co;
    const sq=m.ppl.filter(p=>INSEQ.includes(p.st)).length;
    const mix={}; m.ppl.forEach(p=>{mix[p.rf]=(mix[p.rf]||0)+1});
    const bits=[]; if(m.co!==label&&m.co!==c.pg)bits.push(esc(m.co));
    Object.entries(mix).sort((a,b)=>b[1]-a[1]).slice(0,2).forEach(([rf,n])=>bits.push(esc(rf)+' '+n));
    if(sq)bits.push(sq+' in a sequence'); if(m.fo)bits.push('fitted');
    return '<div class="crrow'+(here?' on':'')+'" role="button" tabindex="0" onclick="go({co:\''+m.co.replace(/'/g,"\\'")+'\'})">'+
      (hq?'<span class="crcode">HQ</span>':cflag(label))+'<span class="crname">'+esc(label)+(hq?'<span class="crhq">HQ</span>':'')+'</span><span class="crbadge">'+m.n+'</span>'+
      (bits.length?'<span class="crsub">'+bits.join(' <i>|</i> ')+'</span>':'')+'</div>';
  };
  L+='<div class="secttl">Countries</div><div class="crail">';
  if(mother)L+=row(mother,'HQ / International','HQ',true);
  const ents=affs.map(m=>[entityCountry(m)||m.co,m]);
  groupRegions(ents).forEach(([r,list])=>{
    L+='<div class="crreg">'+esc(regFull(r))+'</div>';
    list.forEach(([cn,m])=>{L+=row(m,cn,mxCC(cn),false)});
  });
  const have=new Set(ents.map(e=>e[0]));
  const miss=TARGET.filter(t=>!have.has(t)&&!SKIPC.has(t));
  if(miss.length){
    L+='<div class="crreg">No coverage \u00b7 '+miss.length+' target '+(miss.length===1?'country':'countries')+'</div>';
    miss.slice(0,8).forEach(cn=>{
      L+='<div class="crrow ghostr2" role="button" tabindex="0" onclick="openResearch(\''+sel.v.replace(/'/g,"\\'")+'\',\''+cn.replace(/'/g,"\\'")+'\',\''+c.pg.replace(/'/g,"\\'")+'\')">'+
        cflag(cn)+'<span class="crname">'+esc(cn)+'</span><span class="rlink" style="justify-self:end">\u26a1 Research</span></div>';
    });
    if(miss.length>8)L+='<div class="crsub" style="padding:2px 10px">+'+(miss.length-8)+' more target countries with zero coverage</div>';
  }
  L+='</div>';
  const ps=sel.ppl.slice(); ps.forEach(p=>{p.co=sel.co});
  const emN=ps.filter(p=>p.em).length, sqN=ps.filter(p=>INSEQ.includes(p.st)).length;
  const R='<div class="secttl" style="max-width:none">'+esc(sel.co)+' '+notionSel(sel)+'</div>'+
    '<div class="enrow"><span class="meta" style="color:var(--wc-text-2);font-size:.78rem">'+ps.length+' people \u00b7 '+emN+' with an email'+(sqN?' \u00b7 '+sqN+' in a sequence':'')+'</span>'+
    '<span style="flex:1"></span><span class="meta" style="font-size:.74rem;color:var(--wc-text-2)">Enrich with</span>'+
    '<span class="segtabs" style="margin:0;padding:0">'+['apollo','lusha','meetalfred'].map(pv=>'<button class="segtab'+(ENPROV===pv?' on':'')+'" onclick="enProv(\''+pv+'\')">'+({apollo:'Apollo',lusha:'Lusha',meetalfred:'MeetAlfred'}[pv])+'</button>').join('')+'</span>'+
    '<button class="rsrch" onclick="enrichQueue()">\u26a1 Enrich selected</button></div>'+
    peopleBlock(ps,'co|'+sel.co,false,{v:sel.v,cn:entityCountry(sel),co:sel.co});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}
function companyPage(coName){
  const c=AC().find(x=>x.co===coName); if(!c) return '';
  const members=c.pg?AC().filter(x=>x.pg===c.pg):[];
  if(members.length>1) return groupPage(c,members);
  const keys=Object.keys(c.byc);
  const bk=(NAV.node.cn && c.byc[NAV.node.cn])?NAV.node.cn:(keys.includes(HQK)?HQK:keys[0]);
  const rmix=m=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,n])=>(RKEY[r]||r[0])+' '+n).join(' \u00b7 ');
  const offN=keys.filter(k=>k!=='Unknown'&&k!==HQK).length;
  const seqN=c.ppl.filter(p=>INSEQ.includes(p.st)).length;
  let L='<div style="padding:14px 14px 0"><div class="cohead"><div class="nm">'+esc(c.co)+'<span class="playtag '+(c.play==='SENTINEL'?'S':'A')+'">'+c.play+' play</span>'+foChip(c)+'</div>'+
    '<div class="meta">'+c.n+' people in '+offN+' country '+(offN===1?'office':'offices')+(c.hqc?', headquartered in '+esc(c.hqc):'')+(c.pg&&c.pg!==c.co?' \u00b7 part of '+esc(c.pg):'')+(seqN?' \u00b7 '+seqN+' in a sequence':'')+'</div>'+
    '<div class="meta">'+esc(c.v)+' <button class="rsrch" style="margin-left:8px" onclick="editCo(\''+mxQ(c.co)+'\')">\u270e Edit company</button></div>'+(c.foe?'<div class="meta" style="color:#006600">'+esc(c.foe)+'</div>':'')+'</div></div>';
  const vIn=(bk&&bk!==HQK&&bk!=='Unknown')?fcos().filter(x=>x.v===c.v&&x.byc[bk]).length:0;
  const vAll=fcos().filter(x=>x.v===c.v).length;
  L+='<div class="fpchips" style="padding:0 14px;margin-top:8px">'+
    (vIn?'<button class="fpc" onclick="axis=\'v\';NAV.node={v:\''+c.v.replace(/'/g,"\\'")+'\',cn:\''+bk.replace(/'/g,"\\'")+'\',co:null,rf:null,bv:null};render()">'+esc(c.v)+' in '+esc(bk)+' \u00b7 '+vIn+' companies</button>':'')+
    '<button class="fpc" onclick="axis=\'v\';NAV.node={v:\''+c.v.replace(/'/g,"\\'")+'\',cn:null,co:null,rf:null,bv:null};render()">'+esc(c.v)+' worldwide \u00b7 '+vAll+' companies</button></div>';
  L+=acctPanel(c.co);
  L+='<div class="secttl">Countries</div><div class="crail">';
  const rowOf=(k,m)=>{
    const tot=m?Object.values(m).reduce((a,b)=>a+b,0):0;
    const hq=k===HQK, unk=k==='Unknown';
    const label=hq?'HQ / International':(unk?'No country yet':k);
    const mix=m?Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,n])=>esc(r)+' '+n).join(' <i>|</i> '):'';
    return '<div class="crrow'+(k===bk?' on':'')+'" role="button" tabindex="0" onclick="NAV.node.cn=\''+k.replace(/'/g,"\\'")+'\';render()" ondragover="event.preventDefault()" ondrop="dropPerson(event,\''+k.replace(/'/g,"\\'")+'\')">'+
      cflag(hq?HQK:(unk?'Unknown':k))+'<span class="crname">'+esc(label)+(c.hqc===k?'<span class="crhq">HQ country</span>':'')+'</span><span class="crbadge">'+tot+'</span>'+
      (mix?'<span class="crsub">'+mix+'</span>':'')+'</div>';
  };
  const ents=Object.entries(c.byc);
  const hqEnt=ents.find(([k])=>k===HQK);
  if(hqEnt)L+=rowOf(hqEnt[0],hqEnt[1]);
  else L+='<div class="crrow ghostr2" ondragover="event.preventDefault()" ondrop="dropPerson(event,\''+HQK+'\')"><span class="crcode">HQ</span><span class="crname">HQ / International</span><span class="crbadge">0</span></div>';
  const regG={};
  ents.filter(([k])=>k!==HQK&&k!=='Unknown').forEach(([k,m])=>{(regG[regionOf(k)]=regG[regionOf(k)]||[]).push([k,m])});
  const regW2=r=>regG[r].reduce((a,[,m])=>a+Object.values(m).reduce((x,y)=>x+y,0),0);
  Object.keys(regG).sort((a,b)=>sortMode==='az'?a.localeCompare(b):regW2(b)-regW2(a)).forEach(r=>{
    L+='<div class="crreg">'+esc(regFull(r))+'</div>';
    regG[r].sort(([a,ma],[b,mb])=>sortMode==='az'?a.localeCompare(b):Object.values(mb).reduce((x,y)=>x+y,0)-Object.values(ma).reduce((x,y)=>x+y,0))
      .forEach(([k,m])=>{L+=rowOf(k,m)});
  });
  const unkEnt=ents.find(([k])=>k==='Unknown');
  if(unkEnt)L+=rowOf(unkEnt[0],unkEnt[1]);
  const peerC=new Set(); fcos().filter(x=>x.v===c.v&&x.co!==c.co).forEach(x=>Object.keys(x.byc).forEach(k=>{if(k!=='Unknown'&&k!==HQK)peerC.add(k)}));
  const ghosts=[...peerC].filter(k=>!c.byc[k]).slice(0,8);
  if(ghosts.length){
    L+='<div class="crreg">Peers covered \u00b7 zero here</div>';
    ghosts.forEach(k=>{
      L+='<div class="crrow ghostr2" ondragover="event.preventDefault()" ondrop="dropPerson(event,\''+k.replace(/'/g,"\\'")+'\')">'+cflag(k)+'<span class="crname">'+esc(k)+'</span><button class="rlink" onclick="openResearch(\''+c.v.replace(/'/g,"\\'")+'\',\''+k.replace(/'/g,"\\'")+'\',\''+c.co.replace(/'/g,"\\'")+'\')">\u26a1 Research</button></div>';
    });
  }
  L+='</div>';
  const ps=c.ppl.filter(p=>bucketKey(p)===bk); ps.forEach(p=>{p.co=c.co});
  const emN=ps.filter(p=>p.em).length, sqN=ps.filter(p=>INSEQ.includes(p.st)).length;
  let R='<div class="secttl" style="max-width:none">'+esc(bk==='Unknown'?'No country yet':bk)+' '+notionSel(c)+'</div>'+
    '<div class="enrow"><span class="meta" style="color:var(--wc-text-2);font-size:.78rem">'+ps.length+' people \u00b7 '+emN+' with an email'+(sqN?' \u00b7 '+sqN+' in a sequence':'')+'</span>'+
    '<span style="flex:1"></span><span class="meta" style="font-size:.74rem;color:var(--wc-text-2)">Enrich with</span>'+
    '<span class="segtabs" style="margin:0;padding:0">'+['apollo','lusha','meetalfred'].map(pv=>'<button class="segtab'+(ENPROV===pv?' on':'')+'" onclick="enProv(\''+pv+'\')">'+({apollo:'Apollo',lusha:'Lusha',meetalfred:'MeetAlfred'}[pv])+'</button>').join('')+'</span>'+
    '<button class="rsrch" onclick="enrichQueue()">\u26a1 Enrich selected</button></div>'+
    peopleBlock(ps,'co|'+c.co+'|'+bk,false,{v:c.v,cn:bk,co:c.co});
  return '<div class="vsplit"><div class="vcol left">'+L+'</div><div class="vcol">'+R+'</div></div>';
}
function dropRole(ev,rf){
  ev.preventDefault(); ev.stopPropagation();
  const i=window.DRAGI; if(i===undefined||!LISTED[i])return;
  const p=LISTED[i]; p.rf=rf;
  persistPerson(p,{role_family:RF_KEYOF[rf]||'other'});
  const c=COS.find(x=>x.co===(p.co||NAV.node.co)); if(c)recompute(c);
  window.DRAGI=undefined; render();
}
function dropSel(ev){
  ev.preventDefault();
  const i=window.DRAGI; if(i===undefined||!LISTED[i])return;
  SEL.add(i); window.DRAGI=undefined; render();
}
function dropPerson(ev,key){
  ev.preventDefault();
  const i=window.DRAGI; if(i===undefined||!LISTED[i])return;
  const p=LISTED[i];
  const c=COS.find(x=>x.co===NAV.node.co); if(!c)return;
  if(key===HQK){p.scope='intl';persistPerson(p,{scope:'intl'})}else{p.cn=key;p.scope='country';persistPerson(p,{country:key,scope:'country'})}
  recompute(c); window.DRAGI=undefined; render();
}

/* ================= overlays ================= */
let curSeq=null,curStep=0;
function closeOv(){document.getElementById('ov').classList.remove('show')}
/* sender guard: every campaign sends from the approved list (Fabien + Issa) and the chips prove it */
function senderChips(s){
  if(s.ch!=='email') return '';
  if(!s.cid) return '<div class="assign" style="margin-top:6px"><span class="rc">Campaign pending in Instantly</span></div>';
  if(!s.senders||!s.senders.length) return '<div class="assign" style="margin-top:6px"><span class="rc">Senders: first read comes with the next hourly pass</span></div>';
  const allOk=s.senders.every(e=>APPROVED[e]&&APPROVED[e].active);
  const head=allOk
    ?'<span class="pill" style="border-color:var(--wc-green-d25);color:var(--wc-green-d50);font-weight:600">Senders \u2713 approved list</span>'
    :'<span class="pill" style="border-color:var(--wc-red);color:var(--wc-red);font-weight:600">Senders: review</span>';
  const chips=s.senders.map(e=>{
    const a=APPROVED[e];
    if(a&&a.active) return '<span class="pill" style="border-color:var(--wc-green-d25);color:var(--wc-green-d50)" title="Approved \u00b7 '+esc(a.owner)+'">'+esc(e)+'</span>';
    if(a) return '<span class="pill" style="border-color:var(--wc-yellow-d25);color:var(--wc-yellow-d50)" title="Approved owner \u00b7 account paused in Instantly">'+esc(e)+'</span>';
    return '<span class="pill" style="border-color:var(--wc-red);color:var(--wc-red)" title="Outside the approved sender list">'+esc(e)+'</span>';
  }).join('');
  const when=s.senders_at?'<span class="rc" title="Last read from Instantly">read '+esc(String(s.senders_at).slice(0,10))+'</span>':'';
  return '<div class="assign" style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;align-items:center" onclick="event.stopPropagation()">'+head+chips+when+'</div>';
}
function openSeqList(){
  const box=document.getElementById('ovbox');
  box.innerHTML='<div class="ed-h"><span class="t">Sequences</span><button class="x" onclick="closeOv()" aria-label="Close">\u2715</button></div>'+
    '<div class="ed-body" style="padding:4px 0 16px">'+SEQS.map((s,i)=>'<div class="seqcard" onclick="openEd('+i+')">'+
      '<div class="sch"><span class="t">'+esc(s.title)+'</span><button class="pxx" title="Edit sequence" onclick="event.stopPropagation();editSeqRec('+i+')">\u270e</button><span class="'+(s.status.startsWith('LIVE')?'status-live':'status-draft')+'">'+esc(s.status)+'</span><span class="ch '+s.ch+'">'+(s.ch==='email'?'EMAIL':'LINKEDIN DM')+'</span></div>'+
      '<div class="assign">'+s.assign.map(a=>'<span class="rc">'+esc(a)+'</span>').join('')+'</div>'+senderChips(s)+'</div>').join('')+
    '<div class="ednote" style="padding:6px 18px 0">A sequence goes live after Fabien reads it and clicks Launch in Instantly.</div></div>';
  document.getElementById('ov').classList.add('show');
}
function openEd(i){
  curSeq=SEQS[i];curStep=0;renderEd();
  document.getElementById('ov').classList.add('show');
}
function renderEd(){
  const s=curSeq,st=s.steps[curStep];
  let inner='';
  if(s.ch==='email'){
    inner='<div class="mail"><div class="mrow"><span>From</span><b>'+esc(s.senders&&s.senders.length?s.senders.join(', '):s.from)+'</b></div>'+
      '<div class="mrow"><span>To</span><b>'+esc(s.to)+'</b></div>'+
      '<div class="mrow"><span>Timing</span><b class="mtime" contenteditable="true" spellcheck="false">'+esc(st.row?st.row.timing||'':'')+'</b></div>'+
      '<div class="msub" contenteditable="true" spellcheck="false">'+esc(st.subject)+'</div>'+
      '<div class="mbody" contenteditable="true" spellcheck="false">'+esc(st.body)+'</div></div>'+
      '<div class="ednote">Renders the way the recipient reads it. {{firstName}}, {{companyName}}, {{video_link}} fill at send.</div>'+
      '<div style="margin-top:10px"><button class="pushbtn" style="padding:8px 18px;font-size:.8rem" onclick="saveStep()">Save step</button> <span class="ednote" style="padding:0">saves to the database; a sequence goes live only after your read and your Launch in Instantly</span></div>';
  }else{
    inner='<div class="dm"><div class="dmh"><div class="av">MK</div><div class="who"><b>'+esc(s.to)+'</b><span style="color:var(--wc-text-2)">connection accepted \u00b7 this channel has no subject line</span></div></div>'+
      '<div class="thread"><div class="bubble"><div class="av">FF</div><div class="btxt" contenteditable="true" spellcheck="false">'+esc(st.body)+'</div></div></div>'+
      '<div class="write"><input placeholder="Write a message\u2026" disabled><button type="button">Send</button></div></div>'+
      '<div class="ednote">Straight paste from the DM canon, {name} filled, zero remixing. Dutch contacts sign off \u201cGroeten uit Den Haag, Fabien\u201d.</div>';
  }
  document.getElementById('ovbox').innerHTML='<div class="ed-h"><span class="t">'+esc(s.title)+'</span>'+s.assign.slice(0,3).map(a=>'<span class="rc">'+esc(a)+'</span>').join(' ')+'<button class="x" onclick="openSeqList()" aria-label="Back">\u2190</button></div>'+
    '<div class="steps">'+s.steps.map((x,i)=>'<button class="'+(i===curStep?'on':'')+'" onclick="curStep='+i+';renderEd()">'+esc(x.tab)+'</button>').join('')+'</div>'+
    '<div class="ed-body">'+inner+'</div>';
}
function openPush(co){
  document.getElementById('ovbox').innerHTML='<div class="ed-h"><span class="t">Push to Instantly \u00b7 '+esc(co)+'</span><button class="x" onclick="closeOv()" aria-label="Close">\u2715</button></div>'+
    '<div class="confirm"><h3>You click, Claude takes over:</h3><ol>'+
    '<li>Leads and their assigned sequences leave this screen for the machine</li>'+
    '<li>Email formats verified (Lusha, then Instantly verification)</li>'+
    '<li>Verified leads staged into the matching campaign; DM-channel people go to your LinkedIn queue</li>'+
    '<li>Overlap guard: anyone you already spoke with on LinkedIn, and anyone with a Notion conversation or opportunity, is skipped \u00b7 their row carries the suppression flag</li>'+
    '<li>You review the sequence in Instantly and click Launch \u00b7 that click stays yours</li></ol>'+
    '<div style="margin-top:14px"><button class="pushbtn" onclick="closeOv()">Close</button></div></div>';
  document.getElementById('ov').classList.add('show');
}
function openResearch(v,cn,co,role){
  document.getElementById('ovbox').innerHTML='<div class="ed-h"><span class="t">Research \u00b7 '+(co?esc(co)+' \u00b7 ':'')+esc(v)+(cn&&cn!=='Unknown'?' \u00b7 '+esc(cn):'')+(role?' \u00b7 '+esc(role):'')+'</span><button class="x" onclick="closeOv()" aria-label="Close">\u2715</button></div>'+
    '<div class="confirm"><h3>One click starts the harvest, in this order:</h3><ol>'+
    '<li>'+(co?'Map '+esc(co)+'\u2019s organisation in scope':'Map the vertical: every company that makes it, majors included')+'</li>'+
    '<li>Footprint'+(co?'':' per company')+': which countries hold a service organisation'+(cn?', '+esc(cn)+' first':'')+'; affiliates under one group stay distinct when they run different orgs</li>'+
    '<li>Then the people: roles per country, tiered, in the house format</li>'+
    '<li>Rows land in the database with use case and campaign tags, then light up these tiles</li>'+
    '<li>Country list comes from the target set, or grows from the footprints found</li>'+
    '<li>Methods: LinkedIn dorks, an E8 clone in the Lead Factory, Lusha when credits are in</li></ol>'+
    '<div style="margin-top:14px"><button class="pushbtn" onclick="writeIntent(\'research\',{segment:\''+esc(v).replace(/'/g,"\\'")+'\',country:\''+(cn?esc(cn):'').replace(/'/g,"\\'")+'\',company:\''+(co?esc(co):'').replace(/'/g,"\\'")+'\',role:\''+(role?esc(role):'').replace(/'/g,"\\'")+'\'}).then(ok=>{if(ok)closeOv()})">Start the research</button></div></div>';
  document.getElementById('ov').classList.add('show');
}

/* ================= boot ================= */
document.querySelectorAll('#playseg button').forEach(b=>{b.onclick=()=>{document.querySelectorAll('#playseg button').forEach(x=>x.classList.remove('on','sent'));b.classList.add('on');if(b.dataset.p==='SENTINEL')b.classList.add('sent');play=b.dataset.p;render()}});
/* ---------- live data layer ---------- */
const SUPA_URL='https://ajmwyaxisrvfoueayvgg.supabase.co';
const SUPA_KEY='sb_publishable_x7hjecsRntemapGF6SYNNg_xCUrTLR8';
const sb=window.supabase.createClient(SUPA_URL,SUPA_KEY);
const RF_LABEL={service_ops:'Service / Ops',ehs:'EHS',aftermarket:'Aftermarket',ci_lean:'CI / Lean',operations:'Operations',leadership:'Leadership',sales:'Sales',general_mgmt:'General Mgmt',digital_it:'Digital / IT',other:'Other'};
const RF_KEYOF={}; Object.entries(RF_LABEL).forEach(([k,v])=>RF_KEYOF[v]=k);
async function doLogin(){
  const {error}=await sb.auth.signInWithPassword({email:lv('l-email'),password:lv('l-pass')});
  if(error){document.getElementById('l-err').textContent=error.message;return}
  boot();
}
async function doSignup(){
  const {error}=await sb.auth.signUp({email:lv('l-email'),password:lv('l-pass')});
  document.getElementById('l-err').textContent=error?error.message:'Account created. Sign in, then turn off public sign-ups in Supabase Auth settings.';
}
function lv(id){return document.getElementById(id).value.trim()}
async function fetchAll(table,cols){
  let out=[],from=0;
  for(;;){
    const {data,error}=await sb.from(table).select(cols).range(from,from+999);
    if(error){console.error(table,error);break}
    out=out.concat(data||[]);
    if(!data||data.length<1000)break; from+=1000;
  }
  return out;
}
let SEQROWS=[],STEPROWS=[],APPROVED={};
let PROFILES={},BUYERS={},ICTX={},IDIAG={},ISIG={};
let LENSA={},DEALS=[],VERD={},VLIST=[],SEGLIST=[],CMAC={},SDRV={},GSET={};
async function loadData(){
  const [cos,ppl,seqs,steps,appr,tgt,favs]=await Promise.all([
    fetchAll('companies','id,name,parent_group,segment_name,vertical,play,hq_lat,hq_lng,hq_country,fitout_certainty,fitout_evidence,notion_status,kind'),
    fetchAll('people','id,full_name,title,company_name,segment_name,play,country,scope,region,role_family,state,email,email_quality,phone,linkedin_url,li_connected_on'),
    fetchAll('sequences','id,use_case,name,channel,status,play,instantly_campaign_id,senders,senders_ok,senders_checked_at'),
    fetchAll('sequence_steps','id,sequence_id,step_no,timing,subject,body'),
    fetchAll('approved_senders','email,owner_name,active'),
    fetchAll('target_countries','code,name,region,position'),
    fetchAll('user_favorites','kind,name')
  ]);
  SEQROWS=seqs; STEPROWS=steps;
  APPROVED={}; (appr||[]).forEach(a=>{APPROVED[a.email]={owner:a.owner_name,active:a.active}});
  if(tgt&&tgt.length){
    TARGET=tgt.slice().sort((a,b)=>(a.position||0)-(b.position||0)).map(t=>t.name);
    REGION_OF={}; tgt.forEach(t=>{REGION_OF[t.name]=t.region||'Other'});
  }
  FAVS={vertical:new Set(),country:new Set()};
  (favs||[]).forEach(f=>{if(FAVS[f.kind])FAVS[f.kind].add(f.name)});
  const [lensa,deals]=await Promise.all([fetchAll('lens_assumptions','segment_name,unit_kind,units_per_office,price_eur_unit_year,attach_rate,qa_status'),fetchAll('deals','id,company_name,opportunity,segment_name,country,product,stage,order_kind,units,unit_basis,unit_price_eur,acv_eur,one_off_eur,signed_on,notes')]);
  LENSA={}; (lensa||[]).forEach(a=>{LENSA[a.segment_name]=a}); DEALS=deals||[];
  const [vl,sl,tg,cm,sd,gs]=await Promise.all([fetchAll('verticals','name'),fetchAll('segments','name,vertical_name'),fetchAll('target_countries','name,position'),fetchAll('country_macros','country,iso3,population,gdp_pc_ppp,manufacturing_va_usd,robot_density,ref_year'),fetchAll('segment_drivers','segment_name,driver_kind,benchmark_country,benchmark_units'),fetchAll('gtm_settings','key,value_num,value_text')]);
  CMAC={}; (cm||[]).forEach(x=>CMAC[x.country]=x);
  SDRV={}; (sd||[]).forEach(x=>SDRV[x.segment_name]=x);
  GSET={}; (gs||[]).forEach(x=>GSET[x.key]=x.value_num!=null?x.value_num:x.value_text);
  if(tg&&tg.length)TARGET=tg.sort((a,b)=>(a.position||0)-(b.position||0)).map(x=>x.name);
  VLIST=(vl||[]).map(x=>x.name); SEGLIST=sl||[];
  const verd=await fetchAll('cell_verdicts','segment_name,country,verdict');
  VERD={}; (verd||[]).forEach(v=>{if(v.verdict==='verified_empty')VERD[v.segment_name+'|'+v.country]=true});
  const [profs,buyers,ctxs,diags,probs,sigs]=await Promise.all([
    fetchAll('segment_profiles','segment_name,description,fit_verdict,atlas_fit,s1_fit,s2_fit,who_intervenes,route_to_site,tools,spares,ppe,van_fitout,proof_line,qa_status'),
    fetchAll('segment_buyers','segment_name,role,lang,search_string,position'),
    fetchAll('account_context','company_id,unit_label,decision_locus,service_model,context_brief,toolscape,qa_status'),
    fetchAll('account_diagnoses','id,company_id,version,owner_function,declined_pitch,first_move,qa_status'),
    fetchAll('diagnosis_problems','diagnosis_id,rank,problem,confidence'),
    fetchAll('account_signals','company_id,signal_type,observation,source_url,recency,confidence,dm_ready,status,sweeper,round')
  ]);
  PROFILES={};(profs||[]).forEach(p=>{PROFILES[p.segment_name]=p});
  BUYERS={};(buyers||[]).forEach(b=>{(BUYERS[b.segment_name]=BUYERS[b.segment_name]||[]).push(b)});
  const idName={};cos.forEach(c=>{idName[c.id]=c.name});
  ICTX={};(ctxs||[]).forEach(x=>{const n=idName[x.company_id];if(n)ICTX[n]=x});
  IDIAG={};const byDid={};(diags||[]).forEach(d=>{const n=idName[d.company_id];if(!n)return;d.probs=[];byDid[d.id]=d;IDIAG[n]=d});
  (probs||[]).forEach(p=>{const d=byDid[p.diagnosis_id];if(d)d.probs.push(p)});
  Object.keys(IDIAG).forEach(n=>IDIAG[n].probs.sort((a,b)=>a.rank-b.rank));
  ISIG={};(sigs||[]).forEach(g=>{const n=idName[g.company_id];if(!n)return;(ISIG[n]=ISIG[n]||[]).push(g)});
  const byName={};
  cos.forEach(c=>{byName[c.name]={co:c.name,kind:c.kind||'target',v:c.segment_name||'Unmapped',play:c.play||'ATLAS',pg:c.parent_group||null,lat:c.hq_lat,lng:c.hq_lng,hqc:c.hq_country||null,fo:c.fitout_certainty||null,foe:c.fitout_evidence||null,ns:c.notion_status||null,vt:c.vertical||'Unmapped',n:0,byc:{},ppl:[]}});
  ppl.forEach(p=>{
    const c=byName[p.company_name]; if(!c)return;
    c.ppl.push({id:p.id,n:p.full_name,t:p.title||'',cn:p.country||'Unknown',scope:p.scope,rg:p.region||null,
      rf:RF_LABEL[p.role_family]||'Other',st:p.state,uc:null,em:p.email,eq:p.email_quality,ph:p.phone,li:p.linkedin_url,lc:p.li_connected_on||null,co:p.company_name});
  });
  ALLCOS=Object.values(byName);
  ALLCOS.forEach(recompute);
  COS=ALLCOS.filter(c=>c.ppl.length||c.fo);
  buildSeqs();
}
function buildSeqs(){
  SEQS.length=0;
  SEQROWS.forEach(s=>{
    const st=STEPROWS.filter(x=>x.sequence_id===s.id).sort((a,b)=>a.step_no-b.step_no);
    SEQS.push({id:s.id,title:s.name,ch:s.channel,play:s.play||null,status:s.status==='live'?'LIVE in Instantly':s.status,
      cid:s.instantly_campaign_id,senders:s.senders||null,senders_ok:s.senders_ok,senders_at:s.senders_checked_at,
      assign:[s.use_case],from:'Fabien Faure <fabien@wisechainatlas.com>',to:s.channel==='email'?'to the assigned person':'LinkedIn after accept',
      steps:st.map(x=>({tab:'Step '+x.step_no+' \u00b7 '+x.timing,subject:x.subject,body:x.body,row:x}))});
  });
}
async function persistPerson(p,fields){
  const {error}=await sb.from('people').update(fields).eq('id',p.id);
  flash(error?'write failed: '+error.message:'saved');
}
async function writeIntent(kind,payload){
  const {error}=await sb.from('intents').insert({kind,payload,created_by:'cockpit'});
  flash(error?'intent failed: '+error.message:'queued for the machine');
  return !error;
}
async function stageSelection(){
  const bulk=document.getElementById('bulkplay')?document.getElementById('bulkplay').value:'';
  const picks=[...SEL].map(i=>({i:i,p:LISTED[i]})).filter(x=>x.p);
  if(!picks.length){flash('nothing selected');return}
  const rows=picks.map(x=>{
    const sel=document.getElementById('seqsel-'+x.i);
    let uc=(sel&&sel.value&&sel.value!=='\u2014')?sel.value:bulk;
    let seq=SEQROWS.find(s=>s.use_case===uc);
    if(!seq){uc=bulk;seq=SEQROWS.find(s=>s.use_case===uc);}
    const co=COS.find(c=>c.co===x.p.co)||{};
    return {person_id:x.p.id,sequence_id:seq?seq.id:null,use_case:uc,segment_name:co.v||null,country:x.p.cn==='Unknown'?null:x.p.cn,role_family:RF_KEYOF[x.p.rf]||'other',scope:x.p.scope,play:co.play||null};
  });
  const {error}=await sb.from('assignments').upsert(rows,{onConflict:'person_id,sequence_id',ignoreDuplicates:true});
  if(error){flash('assignment failed: '+error.message);return}
  const ids=picks.map(x=>x.p.id);
  await sb.from('people').update({state:'staged'}).in('id',ids).in('state',['fresh','harvested']);
  picks.forEach(x=>{if(x.p.st==='fresh'||x.p.st==='harvested')x.p.st='staged'});
  await writeIntent('push',{person_ids:ids,count:ids.length});
  const touched=new Set(picks.map(x=>x.p.co));
  touched.forEach(n=>{const c=COS.find(y=>y.co===n); if(c)recompute(c)});
  TODAY.staged+=ids.length;
  SEL=new Set(); render();
  flash(ids.length+' staged \u00b7 queued for Instantly');
}
function flash(msg){
  const t=document.getElementById('synctag'); if(!t)return;
  const old=t.textContent; t.textContent=msg;
  setTimeout(()=>{t.textContent=old},2500);
}
async function boot(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){document.getElementById('login').style.display='flex';return}
  UID=session.user.id; UEMAIL=session.user.email||null;
  document.getElementById('login').style.display='none';
  await Promise.all([loadData(),loadToday()]);
  if(window.matchMedia('(max-width:900px)').matches) NAV.mx=true;
  render();
}
boot();
