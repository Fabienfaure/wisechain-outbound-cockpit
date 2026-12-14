/* ATLAS DOORS — Lead finder. Cockpit DNA, ATLAS grammar. */
const SB_URL = 'https://eecffqtgogdbwgcbfstw.supabase.co';
const SB_KEY = 'sb_publishable_kk_5pzbhCNyu5hWutPMwwg_hEd4ALcT';
let GMAPS_KEY = localStorage.getItem('doors_gmaps_key') || ''; // tenant row overrides once the Google key is in
const sb = supabase.createClient(SB_URL, SB_KEY);

// Cities and their drawn-map bounding boxes [latS,lngW,latN,lngE]; the city chip cycles them
const CITIES = {
  'Bristol': {country:'United Kingdom', areas:{
    'City centre': [51.4425, -2.6150, 51.4680, -2.5680],
    'Clifton':     [51.4530, -2.6330, 51.4720, -2.6020],
    'Bedminster':  [51.4310, -2.6180, 51.4460, -2.5760]}},
  'The Hague': {country:'Netherlands', areas:{
    'City centre':  [52.0660, 4.2900, 52.0885, 4.3330],
    'Scheveningen': [52.0950, 4.2550, 52.1180, 4.3010],
    'Binckhorst':   [52.0590, 4.3250, 52.0760, 4.3560]}},
  'Malmö': {country:'Sweden', areas:{
    'City centre':    [55.5930, 12.9800, 55.6130, 13.0280],
    'Västra Hamnen': [55.6090, 12.9680, 55.6230, 12.9990],
    'Triangeln':      [55.5850, 12.9900, 55.6010, 13.0130]}},
  'Brussels': {country:'Belgium', areas:{
    'City centre': [50.8380, 4.3350, 50.8580, 4.3700],
    'EU Quarter':  [50.8330, 4.3650, 50.8480, 4.3950],
    'Ixelles':     [50.8150, 4.3450, 50.8350, 4.3800]}},
  'Antwerp': {country:'Belgium', areas:{
    'City centre': [51.2090, 4.3900, 51.2280, 4.4250],
    'Zuid':        [51.1950, 4.3850, 51.2120, 4.4050],
    'Berchem':     [51.1880, 4.4150, 51.2050, 4.4450]}}
};
let CITY='Bristol';
function AREASOF(){ return CITIES[CITY].areas; }

const S = {
  tenant: null, verts: [], buildings: [], leads: {}, people: {}, wallet: {balance:0, spent:0, cost_gbp:0},
  vert: 'pharmacies', area: 'City centre', tab: 'all', q: '', sort: 'status', subtype: '', mode: 'scan', brand: '',
  sel: null, openChains: {}, lastScan: null
};
/* credit ladder follows value: the door check rides cheap Google imagery, a revealed contact carries the most */
const CR = { scan:5, resolve_owner:2, find_contacts:3, check_email:1, door_check:1, import:1 };
const VGLYPH = { hospitals:'H', clinics:'GP', pharmacies:'✚', elder_care:'EC', schools:'SC', universities:'UN', hotels:'HT', supermarkets:'SM', shopping_centres:'MC', gyms:'GY', banks:'BK', government:'GV', police_fire:'PF', transport:'TR', car_dealers:'CD', logistics:'LG', offices:'OF', imported:'IM' };
const glyph = slug => VGLYPH[slug] || (vlabel(slug)[0]||'?').toUpperCase();
const KLABEL = { resolve_owner:'Owner lookup', find_contacts:'Contact search', check_email:'Email check', door_check:'Door check' };
const DOORLBL = { 'Automatic door visible':'Automatic door', 'Manual door - wood frame':'Manual door · wood frame', 'Manual door - aluminium frame':'Manual door · aluminium frame', 'Manual door visible':'Traditional manual door', 'No door visible from the street':'No door visible' };
const MODERNISE = t => t==='Manual door - wood frame'||t==='Manual door - aluminium frame';
const ICON = {
 hospitals:'<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
 pharmacies:'<circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M11 7.5h2V11h3.5v2H13v3.5h-2V13H7.5v-2H11z"/>',
 clinics:'<path d="M3.5 12h4l2-5 3 9.5 2.2-4.5h5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>',
 elder_care:'<path d="M12 20.2S4.8 15.4 4.8 10.8A4.1 4.1 0 0112 8.1a4.1 4.1 0 017.2 2.7c0 4.6-7.2 9.4-7.2 9.4z"/>',
 schools:'<path d="M12 4.5L2.5 8.5 12 12.5l7.5-3.1v4.1h1.8V8.5z"/><path d="M6.2 11.9v3.4c0 1.3 2.6 2.4 5.8 2.4s5.8-1.1 5.8-2.4v-3.4L12 14.3z"/>',
 universities:'<path d="M4.5 5.5c2.4-1 5-1 7.5.4v13c-2.5-1.4-5.1-1.4-7.5-.4z"/><path d="M19.5 5.5c-2.4-1-5-1-7.5.4v13c2.5-1.4 5.1-1.4 7.5-.4z"/>',
 hotels:'<path d="M4 6.5h2v8h6V9h5a3 3 0 013 3v5.5h-2v-2H6v2H4z"/><circle cx="8.6" cy="11" r="1.8"/>',
 supermarkets:'<circle cx="9.5" cy="19" r="1.6"/><circle cx="16.5" cy="19" r="1.6"/><path d="M3.5 4h2.6l2.3 9h9.6l2.5-6.5H7.2" fill="none" stroke="#fff" stroke-width="2.1" stroke-linejoin="round"/>',
 shopping_centres:'<path d="M6.2 8.5h11.6L16.6 20H7.4z"/><path d="M8.8 8.5a3.2 3.2 0 016.4 0" fill="none" stroke="#fff" stroke-width="2"/>',
 gyms:'<path d="M3.5 10h2v4h-2zM18.5 10h2v4h-2zM6.5 7.8h2.4v8.4H6.5zM15.1 7.8h2.4v8.4h-2.4zM8.9 10.9h6.2v2.2H8.9z"/>',
 banks:'<path d="M12 3.5l8.5 5h-17z"/><path d="M5 10h2.2v6H5zm5.9 0h2.2v6h-2.2zm5.9 0H19v6h-2.2zM4 17.5h16v2H4z"/>',
 government:'<path d="M6.5 3.5h2v17h-2z"/><path d="M8.5 5h9.5l-2.2 3.2 2.2 3.2H8.5z"/>',
 police_fire:'<path d="M12 3.2l7.2 2.9v5.2c0 4.9-3.6 8.4-7.2 9.9-3.6-1.5-7.2-5-7.2-9.9V6.1z"/>',
 transport:'<path d="M5 4.5h14a1 1 0 011 1v9.5a2 2 0 01-2 2H6a2 2 0 01-2-2V5.5a1 1 0 011-1z"/><circle cx="8" cy="18.8" r="1.5"/><circle cx="16" cy="18.8" r="1.5"/>',
 car_dealers:'<path d="M5 13.2l1.6-4.6A2 2 0 018.5 7.2h7a2 2 0 011.9 1.4L19 13.2v4.8h-2.2v-1.4H7.2V18H5z"/>',
 logistics:'<path d="M12 3.2l8 4.2v9.2l-8 4.2-8-4.2V7.4z"/>',
 offices:'<path d="M9.5 6.5v-2h5v2H20v12.5H4V6.5z"/>',
 imported:'<path d="M10.8 4h2.4v7.6h3.2L12 16.2 7.6 11.6h3.2z"/><path d="M5 18h14v2.2H5z"/>'
};
function pinIcon(slug){ const p=ICON[slug]; return p?'<svg viewBox="0 0 24 24" fill="#fff">'+p+'</svg>':glyph(slug); }
const fmt = n => (n==null?'—':n);
const esc = s => (s||'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* spinner: visible work the moment a step starts */
document.head.insertAdjacentHTML('beforeend','<style>'+
'.checks{flex:1;border:1px solid var(--wc-border);border-radius:6px;overflow:hidden;min-width:0}'+
'.step{display:block;padding:7px 12px 9px 14px;border-top:1px solid var(--wc-border-soft);position:relative}'+
'.shead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:1px}'+
'.step:first-child{border-top:0}'+
'.step::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--wc-border)}'+
'.step .lbl{font-family:var(--font-display),"IBM Plex Sans",sans-serif;font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--wc-text-2)}'+
'.step .val{min-width:0}'+
'.step .val .v{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.step .val .s{font-size:10.5px;color:var(--wc-text-2);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.step .val .s:hover{color:var(--wc-blue-d50)}'+
'.step .go{flex:none;font-size:12px;font-weight:600;color:var(--wc-text-3);white-space:nowrap}'+
'.step.done::before{background:var(--wc-green)}'+
'.step.cur{cursor:pointer}.step.cur::before{background:var(--wc-dark)}.step.cur:hover{background:var(--wc-bg)}.step.cur .go{color:var(--wc-blue-d50)}'+
'.step.later .val .v{color:var(--wc-text-3);font-weight:400}'+
'.step.out::before{background:var(--wc-red)}.step.out .val .v{color:var(--wc-red-d50)}'+
'.step.mod::before{background:var(--wc-blue-d25)}.step.mod .val .v{color:var(--wc-blue-d50)}'+
'.step.run::before{background:var(--wc-yellow)}'+
'.pillt{display:inline-block;border:1px solid var(--wc-dark);border-radius:999px;padding:3px 11px;font-size:12px;color:var(--wc-dark);font-weight:600;white-space:nowrap}'+
'.pillt.out{border-color:var(--wc-red);color:var(--wc-red-d50)}'+
'.pillt.mod{border-color:var(--wc-blue-d25);color:var(--wc-blue-d50)}'+
'.cand{display:flex;align-items:center;gap:10px;border:1px solid var(--wc-border);border-radius:6px;padding:9px 12px;cursor:pointer;margin:0 0 6px}'+
'.cand:hover{border-color:var(--wc-blue-d25)}'+
'.cand.sel{border-color:var(--wc-blue-d25);background:var(--wc-blue-l80)}'+
'.cand .nm{font-weight:600;font-size:13px}'+
'.cand .tt{font-size:11.5px;color:var(--wc-text-2)}'+
'.cand .match{flex:none;text-align:right}'+
'.cand .match .n{font-weight:700;font-size:14px;color:var(--wc-blue-d50)}'+
'.cand .match .t{font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--wc-text-2)}'+
'.mnote{font-size:12px;color:var(--wc-text-2);padding:2px 2px 8px}'+
'.fnote{flex:1;font-size:12.5px;color:var(--wc-text-2)}'+
'.chip{background:#fff;border:1px solid #d5d9e0;color:var(--wc-text);font-weight:600;box-shadow:0 2px 8px rgba(45,50,62,.12)}'+
'.chip b{color:var(--wc-text-2);opacity:1}'+
'.chip.active{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
'.chip.active b{color:#b9c0ca}'+
'.chip.cat{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
'.chip.cat b{color:var(--wc-blue);opacity:1}'+
'.chip.sub{padding:0 13px;font-size:12.5px;font-weight:500;border:1px solid #d5d9e0;color:var(--wc-text);background:#fff}'+
'.chip.sub b{color:var(--wc-text-2);opacity:1}'+
'.chip.subon{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff;font-weight:600}'+
'.chip.subon b{color:#b9c0ca}'+
'.chip.sub.none{border-style:dashed;border-color:rgba(45,50,62,.35);color:var(--wc-text-2)}'+
'.chip.sub.none b{color:var(--wc-text-2);opacity:1}'+
'.chip.sub.brand{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff;font-weight:600}'+
'.chip.ghost{background:rgba(45,50,62,.85);color:#fff;border-color:transparent}'+
'.chip.ghost b{color:#cdd3dc}'+
'.lastscan{background:rgba(255,255,255,.92)}'+
'.chiprow.verticals{top:94px}'+
'.chiprow.territory{top:134px}'+
'.panel{top:174px}'+
'#card.open{display:flex;flex-direction:column}'+
'#card .cbody{flex:1;min-height:0;overflow-y:auto;padding-right:2px}'+
'#card .cfoot{flex:none;display:flex;align-items:center;gap:10px;border-top:1px solid var(--wc-border);background:#f6f7f9;padding:12px 16px;margin:8px -22px -20px}'+
'.svrow{display:flex;gap:6px;align-items:center;flex-wrap:wrap;width:100%;margin:3px 0}'+
'.svgl{font-size:11px;color:var(--wc-text-2);flex:none;width:118px;text-align:right}'+
'.nbw{display:inline-flex;align-items:center;gap:1px}'+
'.nbx{border:0;background:transparent;color:var(--wc-text-3);cursor:pointer;font-size:14px;padding:0 3px}'+
'.nbx:hover{color:var(--wc-red)}'+
'.pin.ibp{background:var(--wc-green-d25)!important;border-color:#fff}'+
'.pin.ibp i svg{fill:#fff}'+
'.clist{max-height:158px;overflow-y:auto;padding-right:3px}'+
'.clist::-webkit-scrollbar{width:5px}'+
'.clist::-webkit-scrollbar-thumb{background:var(--wc-border);border-radius:3px}'+
'.pillbar .search{position:relative}'+
'.qsug{display:none;position:absolute;top:40px;left:-1px;width:330px;background:#fff;border:1px solid var(--wc-border);border-radius:8px;box-shadow:var(--shadow-medium);z-index:40;overflow:hidden}'+
'.qsug .qrow{padding:9px 13px;cursor:pointer;display:flex;flex-direction:column;gap:1px}'+
'.qsug .qrow:hover,.qsug .qrow.on{background:var(--wc-surface-blue)}'+
'.qsug .qrow b{font-family:var(--font-display);font-size:13px;color:var(--wc-text)}'+
'.qsug .qrow span{font-size:11.5px;color:var(--wc-text-2)}'+
'</style>');
document.head.insertAdjacentHTML('beforeend','<style>'+
'.wlrow{display:flex;gap:16px;align-items:flex-start;padding:16px 18px;border-top:1px solid var(--wc-border-soft)}'+
'.wlrow .wimg{flex:none;width:132px}'+
'.wlrow .wimg img{width:132px;height:88px;object-fit:cover;border-radius:6px;cursor:pointer}'+
'.wlbar{display:flex;gap:4px;margin:8px 0 3px}'+
'.wseg{flex:1;height:6px;border-radius:3px;background:var(--wc-border)}'+
'.wseg.on{background:var(--wc-blue-d25)}'+
'.wseg.ok{background:var(--wc-green-d25)}'+
'.wseg.bad{background:var(--wc-red)}'+
'.wlabels{display:flex;gap:4px}'+
'.wlabels span{flex:1;font-size:8.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--wc-text-2);text-align:center}'+
'.wpitch{margin-top:6px}'+
'.wpitch summary{cursor:pointer;font-size:12.5px;font-weight:600;color:var(--wc-blue-d50);list-style:none}'+
'.wpitch .pbody{white-space:pre-wrap;font-size:12.5px;line-height:1.55;border:1px solid var(--wc-border);border-radius:6px;padding:10px 12px;margin-top:6px;background:var(--wc-bg);font-family:var(--font-body)}'+
'.wchip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--wc-border);border-radius:999px;padding:4px 11px;font-size:11.5px;font-weight:600;cursor:pointer;background:#fff;color:var(--wc-text)}'+
'.wchip.on{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
'</style>');
document.head.insertAdjacentHTML('beforeend','<style>@keyframes wcspin{to{transform:rotate(360deg)}}.spinb{display:inline-block;width:11px;height:11px;border:2px solid var(--wc-yellow-d25);border-top-color:transparent;border-radius:50%;animation:wcspin .7s linear infinite;vertical-align:-1px;margin-right:5px}</style>');

/* temporary: one button that pulls the latest build */
(function(){
  const rb=document.createElement('button');
  rb.textContent='↻ Refresh';
  rb.title='Reload the app and pull the latest build';
  rb.style.cssText='position:fixed;bottom:110px;right:14px;z-index:9999;padding:5px 13px;font:600 11.5px "IBM Plex Sans",sans-serif;border:1px solid #d5d9e0;border-radius:999px;background:#fff;color:#2D323E;cursor:pointer;box-shadow:0 2px 8px rgba(45,50,62,.12)';
  rb.onclick=async()=>{ try{ if(window.caches){ const ks=await caches.keys(); for(const k of ks) await caches.delete(k); } }catch(_){ } location.reload(); };
  const add=()=>document.body.appendChild(rb);
  if(document.body) add(); else document.addEventListener('DOMContentLoaded',add);
})();
/* ---------- auth ---------- */
async function doLogin(){
  const email=document.getElementById('li-email').value.trim(), pass=document.getElementById('li-pass').value;
  const {error}=await sb.auth.signInWithPassword({email,password:pass});
  if(error){document.getElementById('li-msg').textContent=error.message;return}
  document.getElementById('login').style.display='none'; boot();
}
async function doSignup(){
  const email=document.getElementById('li-email').value.trim(), pass=document.getElementById('li-pass').value;
  if(!email||pass.length<8){document.getElementById('li-msg').textContent='Email plus a password of 8 or more characters.';return}
  const {error}=await sb.auth.signUp({email,password:pass});
  if(error){document.getElementById('li-msg').textContent=error.message;return}
  const {error:e2}=await sb.auth.signInWithPassword({email,password:pass});
  if(e2){document.getElementById('li-msg').textContent='Account created. Confirm the email if asked, then sign in.';return}
  document.getElementById('login').style.display='none'; boot();
}
sb.auth.getSession().then(({data})=>{ if(data.session){document.getElementById('login').style.display='none'; boot();} });

/* ---------- data ---------- */
async function boot(){
  drawBase(); await loadAll(); if(GMAPS_KEY&&!window._gmap){document.getElementById('mapnote').style.display='none'; loadGoogle();} render(); }
async function loadAll(){
  const [t,v,b,l,p,w,sc,iq,eq] = await Promise.all([
    sb.from('tenants').select('*').limit(1).single(),
    sb.from('verticals').select('*').order('sort'),
    sb.from('buildings').select('*'),
    sb.from('leads').select('*'),
    sb.from('people').select('*'),
    sb.from('wallet').select('*').limit(1),
    sb.from('scans').select('*').order('created_at',{ascending:false}).limit(1),
    sb.from('intents').select('*').in('status',['pending','running']),
    sb.from('intents').select('*').eq('status','error').gte('created_at',new Date(Date.now()-864e5).toISOString()).order('created_at')
  ]);
  S.intentsByLead={}; S.pendingIntents=iq.data||[]; S.pendingCount=(iq.data||[]).length;
  (iq.data||[]).forEach(x=>{const lid=x.payload&&x.payload.lead_id; if(lid)(S.intentsByLead[lid]=S.intentsByLead[lid]||[]).push(x);});
  S.errByLead={}; (eq.data||[]).forEach(x=>{const lid=x.payload&&x.payload.lead_id; if(lid)(S.errByLead[lid]=S.errByLead[lid]||{})[x.kind]=x;});
  S.tenant=t.data; S.verts=v.data||[]; S.buildings=b.data||[];
  if(S.tenant&&S.tenant.gmaps_browser_key) GMAPS_KEY=S.tenant.gmaps_browser_key;
  S.leads={}; (l.data||[]).forEach(x=>S.leads[x.building_id]=x);
  S.people={}; (p.data||[]).forEach(x=>{(S.people[x.lead_id]=S.people[x.lead_id]||[]).push(x)});
  if(w.data&&w.data[0]) S.wallet=w.data[0];
  S.lastScan=(sc.data||[])[0]||null;
}
async function refresh(){ await loadAll(); render(); }

async function spend(action, credits, refType, refId, note){
  await sb.from('credit_ledger').insert({tenant_id:S.tenant.id, action, credits:-credits, ref_type:refType, ref_id:refId||null, note:note||null});
}
async function intent(kind, payload){
  const {data}=await sb.from('intents').insert({tenant_id:S.tenant.id, kind, payload, created_by:'app'}).select().single();
  return data;
}

/* ---------- derived ---------- */
function inCountry(b){ return !b.country || b.country===CITIES[CITY].country; }
function leadOf(b){ return S.leads[b.id]; }
function handedB(b){ const l=S.leads[b.id]; return !!(l&&l.atlas_site_id); }
function peopleOf(b){ const l=leadOf(b); return l?(S.people[l.id]||[]):[]; }
/* the lead contact: title relevance decides who fronts the card */
function pRank(p){const t=(p.title||'').toLowerCase();let s=0;
  if(/facilit/.test(t))s+=50; if(/propert/.test(t))s+=44; if(/estate/.test(t))s+=40;
  if(/operation/.test(t))s+=30; if(/superintendent|owner|practice manager|general manager/.test(t))s+=28;
  if(/head of|director/.test(t))s+=10; if(/manager/.test(t))s+=5;
  if(p.email)s+=15; if(p.email_status==='valid')s+=10;
  return s;}
function statusOf(b){
  if(handedB(b)) return 'handed';
  if(b.excluded_reason) return 'excluded';
  const l=leadOf(b);
  if(!l) return 'candidate';
  if((S.people[l.id]||[]).length) return 'withcontact';
  const d=l.door_check;
  if(d==='Automatic door visible'||MODERNISE(d)) return 'confirmed';
  return 'candidate';
}
function chainGroups(list){
  const g={}; list.forEach(b=>{ if(b.chain_key) (g[b.chain_key]=g[b.chain_key]||[]).push(b); });
  return Object.fromEntries(Object.entries(g).filter(([k,v])=>v.length>1));
}
function inScope(b){
  if(!inCountry(b)) return false;
  if(b.vertical!==S.vert && S.vert!=='all') return false;
  if(S.subtype){ if(S.subtype==='__none'){ if(b.subtype) return false; } else if(b.subtype!==S.subtype) return false; }
  if(S.brand && (b.parent_group||'')!==S.brand) return false;
  if(S.q && !(b.name+' '+(b.address||'')+' '+(b.parent_group||'')).toLowerCase().includes(S.q.toLowerCase())) return false;
  return true;
}
/* two maps on one canvas: Map scan researches candidates, Activation works the validated leads */
function inMode(b){ const st=statusOf(b); return S.mode==='act' ? (st==='confirmed'||st==='withcontact') : (st==='candidate'||st==='excluded'); }
function setMode(m){ if(S.mode===m) return; S.mode=m; S.tab='all'; S.brand=''; S.sel=null; closeCard(); render(); }
function scoped(){ return S.buildings.filter(b=>inScope(b)&&!handedB(b)&&inMode(b)); }
function tabFiltered(list){
  if(S.tab==='all') return list;
  if(S.tab==='chains'){ const g=chainGroups(list); return list.filter(b=>g[b.chain_key]); }
  return list.filter(b=>statusOf(b)===S.tab);
}

/* ---------- render ---------- */
function render(){ renderWallet(); renderTabs(); renderVerts(); renderScan(); renderPanel(); renderPins(); if(S.sel) openCard(S.sel,true); if(S.page) openLeadPage(S.page,true); if(S.cpage) openContactPage(S.cpage,true); if(S.wl) openWorkList(true); }

function renderWallet(){
  const q=document.getElementById('qchip');
  if(q){ q.style.display=S.pendingCount?'':'none'; q.innerHTML='In progress <b>'+S.pendingCount+'</b>';
    q.onclick=openBasket; }
  document.getElementById('w-bal').textContent=S.wallet.balance;
  document.getElementById('w-sub').textContent='Auto top-up';
  document.querySelector('.wallet').title='Auto top-up below '+(S.tenant?S.tenant.credit_floor:50)+' credits';
}
function renderTabs(){
  const list=scoped(); const g=chainGroups(list);
  const counts={all:list.length, candidate:0, confirmed:0, withcontact:0, excluded:0, chains:Object.keys(g).length};
  list.forEach(b=>counts[statusOf(b)]++);
  const T=S.mode==='act'
    ? [['all','All'],['confirmed','Confirmed'],['withcontact','With contact'],['chains','Chains']]
    : [['all','All'],['candidate','Candidates'],['chains','Chains'],['excluded','Excluded']];
  document.getElementById('tabs').innerHTML=T.map(([k,l])=>
    `<button class="tab ${S.tab===k?'active':''}" onclick="S.tab='${k}';render()">${l} <b>${counts[k]}</b></button>`).join('');
  const cm=document.getElementById('crumbmode');
  if(cm&&S.wl){
    cm.innerHTML='<a href="#" onclick="closeWorkList();return false" style="color:var(--wc-text-2);font-weight:400">Lead finder</a> <span style="color:var(--wc-text-3)">›</span> Work list';
    return;
  }
  if(cm&&S.cpage){
    const [cp,cb]=personById(S.cpage);
    cm.innerHTML='<a href="#" onclick="closeContactPage();return false" style="color:var(--wc-text-2);font-weight:400">'+(S.page?esc(cb?cb.name:'Lead'):'Lead finder')+'</a> <span style="color:var(--wc-text-3)">›</span> '+esc(cp?cp.full_name:'Contact');
    return;
  }
  if(cm&&S.page){
    const pb=S.buildings.find(x=>x.id===S.page);
    const handed=pb&&handedB(pb);
    cm.innerHTML=(handed
      ?'<a href="#" onclick="closeLeadPage();return false" style="color:var(--wc-text-2);font-weight:400">Sites</a>'
      :'<a href="#" onclick="closeLeadPage();return false" style="color:var(--wc-text-2);font-weight:400">Lead finder</a>')
      +' <span style="color:var(--wc-text-3)">›</span> '+esc(pb?pb.name:'Lead');
    return;
  }
  if(cm) cm.innerHTML='Lead finder · '
    +`<a href="#" onclick="setMode('scan');return false" style="${S.mode==='scan'?'color:var(--wc-blue-d50);font-weight:600':'color:var(--wc-text-2);font-weight:400'}">Map scan</a>`
    +' <span style="color:var(--wc-text-3)">·</span> '
    +`<a href="#" onclick="setMode('act');return false" style="${S.mode==='act'?'color:var(--wc-blue-d50);font-weight:600':'color:var(--wc-text-2);font-weight:400'}">Activation</a>`;
}
function renderVerts(){
  const byV={}; S.buildings.filter(b=>inCountry(b)&&!handedB(b)).forEach(b=>byV[b.vertical]=(byV[b.vertical]||0)+1);
  if(S.vert==='all') S.showVerts=true;
  if(!S.showVerts){
    /* collapsed: the kept category leads the row, its subcategories follow, one chip reopens the full list */
    const base=S.buildings.filter(x=>inCountry(x)&&x.vertical===S.vert&&!x.excluded_reason&&!handedB(x));
    const stc={}; base.forEach(x=>{ if(x.subtype) stc[x.subtype]=(stc[x.subtype]||0)+1; });
    window._subsTop=Object.keys(stc).sort((a2,b2)=>stc[b2]-stc[a2]);
    const none=base.filter(x=>!x.subtype).length;
    /* chains detected in the scan: a brand tag groups its branches for group-level targeting */
    const bc={}; base.forEach(x=>{ if(x.parent_group) bc[x.parent_group]=(bc[x.parent_group]||0)+1; });
    window._brands=Object.keys(bc).filter(k=>bc[k]>=2).sort((a2,b2)=>bc[b2]-bc[a2]).slice(0,6);
    /* the numbers add up: category count = live base; every subtype shows; the unlabelled rest sits in To classify */
    document.getElementById('vchips').innerHTML=
      `<button class="chip cat" title="Change category" onclick="S.showVerts=true;render()">${esc(vlabel(S.vert))} <b>${base.length}</b></button>`
      + window._subsTop.map((t,i2)=>`<button class="chip sub ${S.subtype===t?'subon':''}" onclick="togSubTop(${i2})">${esc(t)}<b>${stc[t]}</b></button>`).join('')
      + (none?`<button class="chip sub none ${S.subtype==='__none'?'subon':''}" onclick="togNone()" title="Awaiting the AI subtype pass">To classify<b>${none}</b></button>`:'')
      + window._brands.map((t,i2)=>`<button class="chip sub brand ${S.brand===t?'subon':''}" onclick="togBrand(${i2})" title="Chain · one lead at group level">⦿ ${esc(t)}<b>${bc[t]}</b></button>`).join('')
      + `<button class="chip ghost" onclick="S.showVerts=true;render()">All categories ›</button>`;
    return;
  }
  document.getElementById('vchips').innerHTML=
    S.verts.map(v=>`<button class="chip ${S.vert===v.slug?'active':''}" onclick="S.vert='${v.slug}';S.subtype='';S.brand='';S.sel=null;S.showVerts=false;closeCard();render()">${esc(v.label)} ${byV[v.slug]?`<b>${byV[v.slug]}</b>`:''}</button>`).join('')
    +`<button class="chip ghost" onclick="S.showVerts=false;render()">‹ Hide</button>`;
}
function togSubTop(i){ const t=(window._subsTop||[])[i]; S.subtype=(S.subtype===t?'':t); render(); }
function togNone(){ S.subtype=(S.subtype==='__none'?'':'__none'); render(); }
function togBrand(i){ const t=(window._brands||[])[i]; S.brand=(S.brand===t?'':t); render(); }
function renderScan(){
  const btn=document.getElementById('scanbtn');
  if(S.vert==='all'){ btn.innerHTML='Scan view · pick a category'; btn.disabled=true; }
  else { btn.innerHTML=`Scan view · ${esc(vlabel(S.vert))} · <b>${CR.scan} credits</b>`; btn.disabled=false; }
  document.getElementById('lastscan').textContent=S.lastScan?
    ('Last scan · '+vlabel(S.lastScan.vertical)+' · '+new Date(S.lastScan.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})):'Zero scans so far.';
  document.getElementById('areachip').firstChild.textContent=S.area+' ';
}
function vlabel(slug){ if(slug==='all') return 'All categories'; const v=S.verts.find(x=>x.slug===slug); return v?v.label:slug; }
/* one category label: the subtype shows when it adds information */
function catLbl(b){ const vl=vlabel(b.vertical); if(!b.subtype) return vl;
  const n=t=>t.toLowerCase().replace(/s$/,''); if(n(b.subtype)===n(vl)) return vl;
  return vl+' · '+b.subtype; }

function renderPanel(){
  const list=tabFiltered(scoped());
  const leads=list.filter(b=>leadOf(b));
  const ppl=list.flatMap(peopleOf);
  document.getElementById('p-title').textContent=vlabel(S.vert)+' · '+list.length;
  document.getElementById('p-stats').innerHTML=[
    ['Leads',leads.length,''],['Contacts',ppl.length,''],
    ['Valid emails',ppl.filter(p=>p.email_status==='valid').length,''],
    ['Work list',ppl.filter(p=>p.in_contact_list).length,`style="cursor:pointer" onclick="openWorkList()" title="Open the work list"`]
  ].map(([l,v,a])=>`<div class="s" ${a}><div class="l">${l}</div><div class="v">${v}</div></div>`).join('');
  const g=chainGroups(scoped());
  const subs=S.mode==='act'
    ? [['all','All'],['confirmed','Confirmed'],['withcontact','With contact'],['chains','Chains']]
    : [['all','All'],['candidate','Candidates'],['chains','Chains'],['excluded','Excluded']];
  const counts={all:scoped().length,candidate:0,confirmed:0,withcontact:0,excluded:0,chains:Object.keys(g).length};
  scoped().forEach(b=>counts[statusOf(b)]++);
  document.getElementById('p-subs').innerHTML=subs.map(([k,l])=>
    `<button class="spill ${S.tab===k?'active':''}" onclick="S.tab='${k}';render()">${l}<b>${counts[k]}</b></button>`).join('');

  // rows: chains collapse
  let rows=''; const done=new Set();
  let ordered=[...list];
  if(S.sort==='az') ordered.sort((a,b)=>a.name.localeCompare(b.name));
  else ordered.sort((a,b)=>{const r={withcontact:0,confirmed:1,candidate:2,excluded:3}; return (r[statusOf(a)]-r[statusOf(b)])||a.name.localeCompare(b.name);});
  for(const b of ordered){
    if(b.chain_key && g[b.chain_key] && S.tab!=='excluded'){
      if(done.has(b.chain_key)) continue; done.add(b.chain_key);
      const grp=g[b.chain_key]; const open=S.openChains[b.chain_key];
      rows+=`<div class="row" onclick="toggleChain('${b.chain_key}')">
        <div class="r1"><span class="dot chain"></span><span class="nm">${esc(b.parent_group||b.chain_key)} · ${grp.length} branches</span><span class="dt">${open?'Hide':'Show'}</span></div>
        <div class="meta">Chain · one lead at group level · facilities team at head office</div>
        <div class="tags"><span class="tagp warn">1 lead for the group</span></div></div>`;
      if(open) grp.forEach(x=>rows+=rowHTML(x,true));
      continue;
    }
    rows+=rowHTML(b,false);
  }
  document.getElementById('rows').innerHTML=rows||'<div class="row"><div class="meta">No buildings in this view.</div></div>';

  const unowned=list.filter(b=>{const l=leadOf(b);return !b.excluded_reason&&(!l||(!l.owner_name));});
  const bb=document.getElementById('bulkbtn');
  bb.innerHTML=`Find owners · ${unowned.length} buildings <b>${unowned.length*CR.resolve_owner} credits</b>`;
  bb.disabled=unowned.length===0;
  const nocontact=list.filter(b=>!b.excluded_reason&&peopleOf(b).length===0);
  const bb2=document.getElementById('bulkbtn2');
  bb2.innerHTML=`Find contacts · ${nocontact.length} <b>${nocontact.length*CR.find_contacts} cr</b>`;
  bb2.disabled=nocontact.length===0;
  document.getElementById('p-note').textContent = GMAPS_KEY?'':'Sample data until the first live scan.';
}
function rowHTML(b,indent){
  const l=leadOf(b), ppl=peopleOf(b), st=statusOf(b);
  const dotc={candidate:'D',confirmed:'lead',withcontact:'B',excluded:'x',handed:'B'}[st];
  const tags=[];
  if(l&&l.owner_name) tags.push('<span class="tagp blue">Owner known</span>'); else if(!b.excluded_reason) tags.push('<span class="tagp mut">Owner unknown</span>');
  if(ppl.length){const v=ppl.find(p=>p.email_status==='valid');const r=ppl.find(p=>p.email_status==='risky');
    tags.push(`<span class="tagp ${v?'ok':(r?'warn':'mut')}">${ppl.length} contact${ppl.length>1?'s':''}${v?' · Verified':(r?' · Estimated':'')}</span>`);}
  if(l&&l.credits_spent) tags.push(`<span class="tagp cr">${l.credits_spent} credits</span>`);
  if(b.excluded_reason) tags.push(`<span class="tagp mut">${{under_contract:'Already served by record',closed:'Closed',duplicate:'Duplicate',out_of_scope:'Out of scope'}[b.excluded_reason]}</span>`);
  if(b.containing_place) tags.push(`<span class="tagp mut">In ${esc(b.containing_place)}</span>`);
  const d=new Date((l?l.updated_at:b.created_at)).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
  return `<div class="row ${S.sel===b.id?'sel':''}" style="${indent?'padding-left:30px':''}" onclick="openCard('${b.id}')">
    <div class="r1"><span class="dot ${dotc}"></span><span class="nm">${esc(b.name)}</span><span class="dt">${d}</span></div>
    <div class="meta">${esc(catLbl(b))}${l&&l.occupant_name?' · '+esc(l.occupant_name):''}</div>
    <div class="tags">${tags.join('')}</div></div>`;
}
function toggleChain(k){ S.openChains[k]=!S.openChains[k]; render(); }
function togSub(i){ const t=(window._subs||[])[i]; S.subtype=(S.subtype===t?'':t); render(); }
function toggleSort(){ S.sort=S.sort==='status'?'az':'status'; document.getElementById('sortbtn').textContent=S.sort==='status'?'Status':'A–Z'; render(); }

/* ---------- card ---------- */
function closeCard(){ document.getElementById('card').classList.remove('open'); S.sel=null; }
function openCard(id,silent){
  const b=S.buildings.find(x=>x.id===id); if(!b) return;
  S.sel=id;
  const l=leadOf(b), ppl=peopleOf(b).slice().sort((x,y)=>pRank(y)-pRank(x)), c=document.getElementById('card');
  const lt=leadType(l);
  const sv = b.lat&&GMAPS_KEY
    ? `<img src="${svUrl(b,150,118)}" style="cursor:zoom-in;width:150px;height:118px;object-fit:cover;border-radius:6px" onclick="openSV('${b.id}')" title="Open the door check">`
    : 'Street View';
  const gmapLink='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(b.name+' '+(b.address||CITY))+(b.place_id&&b.place_id.startsWith('ChIJ')?'&query_place_id='+b.place_id:'');
  const exl={under_contract:'Under contract · installed base',closed:'Closed down',duplicate:'Duplicate',out_of_scope:'Filed under Excluded'};
  let foot='';
  if(b.excluded_reason){
    foot=`<span class="fnote">${exl[b.excluded_reason]||'Excluded'}</span><button class="btn" onclick="reopenB('${b.id}')">Reopen</button>`;
  } else {
    const doorGood=!!(l&&(l.door_check==='Automatic door visible'||MODERNISE(l.door_check)));
    const disc=`<button class="btn" style="border-color:transparent;color:var(--wc-red)" onclick="discardB('${b.id}')">${b.vertical==='imported'&&!l?'Remove':'Discard'}</button>`;
    if(l&&l.atlas_site_id){
      foot='';
    } else {
      const ib=(doorGood&&l&&l.occupant_name ? `<span class="fnote"></span><button class="btn primary" onclick="openIB('${b.id}')">Save lead for activation</button>` : '<span class="fnote"></span>');
      foot=disc+ib;
    }
  }
  c.innerHTML=`
    <button class="close" onclick="closeCard()">×</button>
    <div class="cbody">
    <div class="klbl">${b.excluded_reason?'Excluded building':(l&&l.atlas_site_id?'Installed base site':(l?'Lead':'Building'))}</div>
    <div style="display:flex;align-items:flex-start;gap:10px;padding-right:26px">
      <h2 style="flex:1;min-width:0;margin:0;padding-right:0;cursor:pointer" title="Open the full page" onclick="openLeadPage('${b.id}')">${esc(b.name)}</h2>
      <div style="flex:none;display:flex;flex-direction:column;gap:5px;align-items:flex-end;margin-top:2px">
        ${lt?`<span class="pillt ${lt.cls}">${lt.lbl}</span>`:''}
        <button class="pillo" style="cursor:pointer" title="Correct the category" onclick="openCatPick('${b.id}')">${esc(catLbl(b))}</button>
      </div>
    </div>
    <div class="addr">${esc(b.address||CITY)} <a class="maplink" href="${gmapLink}" target="_blank" rel="noopener" title="Open in Google Maps">Maps &#8599;</a></div>
    <div style="display:flex;gap:14px;align-items:flex-start;margin-top:12px">
      <div style="flex:none;width:150px">
        ${(l&&l.door_view&&l.door_view.pano)?`<div style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--wc-text-2);margin-bottom:2px">Tagged door</div>`:``}
        <div class="img" style="width:150px;height:118px;overflow:hidden;border-radius:6px">${sv}</div>
        <div style="display:flex;gap:5px;margin-top:5px;justify-content:center">
          <button class="clbtn" style="margin:0;padding:3px 9px" onclick="openSV('${b.id}','out')">Street</button>
          <button class="clbtn" style="margin:0;padding:3px 9px" onclick="openSV('${b.id}','inn')">Inside</button>
        </div>
        ${(l&&l.door_view&&l.door_view.pano)?`<div style="margin-top:7px"><div style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--wc-text-2);margin-bottom:2px">Street view</div><img src="${svUrlPlain(b,150,70)}" style="width:150px;height:70px;object-fit:cover;border-radius:4px;cursor:zoom-in" onclick="openSV('${b.id}','out')" title="Open the live street view"></div>`:``}
      </div>
      ${checkTable(b,l,ppl)}
    </div>
    <div class="sec"><div class="sl">Contacts</div>
      <div class="clist">
      ${ppl.length? ppl.map(p=>`<div class="prow"><div style="flex:1;min-width:0">
          <div class="pn" style="cursor:pointer;color:var(--wc-blue-d50)" onclick="openPerson('${p.id}');event.stopPropagation()">${esc(p.full_name)} ${confChip(p)}</div>
          <div class="pt">${esc(p.title||'')}${p.email?' · '+esc(p.email):''}</div>
        </div>${p.email?`<span class="estat ${p.email_status}" style="cursor:pointer;flex:none" title="The proof behind this verdict" onclick="openProof('${p.id}')">${estLabel(p.email_status)}</span>`:''}
        <button class="clbtn ${p.in_contact_list?'in':''}" style="flex:none" onclick="${p.in_contact_list?'openCL()':`toggleCL('${p.id}',true)`};event.stopPropagation()">${p.in_contact_list?'Work list':'Add to work list'}</button></div>`).join('')
       : '<div class="empty">No contacts yet.</div>'}
      </div>
    </div>
    </div>
    <div class="cfoot"><button class="btn ${l&&l.atlas_site_id?'primary':''}" style="${l&&l.atlas_site_id?'flex:1':''}" onclick="openLeadPage('${b.id}')">${l&&l.atlas_site_id?'View site and contacts':'Full page'}</button>${foot}</div>`;
  c.classList.add('open');
  if(b.lat&&window.google&&google.maps&&google.maps.StreetViewService&&!((window._svCache||{})[b.id])){
    resolvePano(b,(hit)=>{ if(hit&&S.sel===b.id){ const im=document.querySelector('#card .img img'); if(im) im.src=svUrl(b,150,118); } });
  }
  if(!silent) renderPanel(), renderPins();
}
/* the lead type follows the door check */
function leadType(l){
  const d=l&&l.door_check;
  if(!d) return null;
  if(d==='Automatic door visible') return {lbl:'Service · maintenance contract',cls:''};
  if(MODERNISE(d)) return {lbl:'Modernisation · new door installation',cls:'mod'};
  if(d==='Manual door visible') return {lbl:'Closed',cls:'out'};
  return {lbl:'Service · confirm by call',cls:''};
}
function fmtD(x){ return x?new Date(x).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):''; }
/* the check table: each row carries its header top left, then the result and its source */
function checkTable(b,l,ppl){
  const pend=(l&&S.intentsByLead[l.id])?S.intentsByLead[l.id].map(i=>i.kind):[];
  const d=l&&l.door_check;
  const row=(cls,hdr,go,body,click)=>`<div class="step ${cls}"${click?` onclick="${click}" style="cursor:pointer"`:''}><div class="shead"><span class="lbl">${hdr}</span>${go?`<span class="go">${go}</span>`:''}</div><div class="val">${body}</div></div>`;
  const rows=[];
  if(d){
    const cls=d==='Manual door visible'?'out':(MODERNISE(d)?'mod':'done');
    rows.push(row(cls,'Door presence','',`<div class="v">${DOORLBL[d]||esc(d)}${l.door_subtype?' · '+esc(l.door_subtype):''}</div><div class="s">Street View · ${fmtD(l.door_check_at)}</div>`,`openSV('${b.id}')`));
  } else {
    rows.push(row('cur','Door presence',`Run · ${CR.door_check} cr ›`,`<div class="v">Check the door</div>`,`openSV('${b.id}')`));
  }
  const cands=(l&&l.occupant_candidates)||[];
  if(pend.indexOf('resolve_owner')>=0&&!(l&&l.occupant_name)){
    rows.push(row('run','Occupant · Owner','',`<div class="v"><i class="spinb"></i>Identifying…</div>`));
  } else if(l&&l.occupant_name){
    const extra=(l.owner_name?' · owner '+esc(l.owner_name):'')+(l.decision_side?' · signs: '+({owner:'owner',occupant:'occupant',fm:'facilities'})[l.decision_side]:'')+(pend.indexOf('resolve_owner')>=0?' · register check running':'');
    const hits=cands.length>1?`<div class="s" style="color:var(--wc-yellow-d25)" onclick="openOccPick('${b.id}');event.stopPropagation()">${cands.length} hits · review the pick ›</div>`:'';
    rows.push(row('done','Occupant · Owner','',`<div class="v">${esc(l.occupant_name)}</div><div class="s" onclick="openSrcInfo('${b.id}')">${esc((l.occupant_source||'').split(' · ')[0]||'')}${extra}</div>${l.company_phone?`<div class="s">${esc(l.company_phone)} · company listing</div>`:''}${hits}`));
  } else if(!d){
    rows.push(row('later','Occupant · Owner',`${CR.resolve_owner} cr`,`<div class="v">Identify occupant &amp; owner</div>`));
  } else if(d==='Manual door visible'){
    rows.push(row('later','Occupant · Owner','',`<div class="v">—</div>`));
  } else {
    rows.push(row('cur','Occupant · Owner',`Run · ${CR.resolve_owner} cr ›`,`<div class="v">Identify occupant &amp; owner</div>`,`act('resolve_owner','${b.id}')`));
  }
  const errFC=(l&&S.errByLead&&S.errByLead[l.id]&&S.errByLead[l.id].find_contacts)||null;
  const fcInt=((l&&S.intentsByLead[l.id])||[]).find(i=>i.kind==='find_contacts');
  if(fcInt&&!ppl.length){
    const fcFresh=fcInt.created_at&&(Date.now()-new Date(fcInt.created_at).getTime()<120000);
    rows.push(row('run','Contact','',fcFresh
      ?`<div class="v"><i class="spinb"></i>Searching…</div>`
      :`<div class="v">Queued · AI pass</div><div class="s">live sources answered empty · the AI pass finishes it</div>`));
  } else if(!ppl.length&&errFC){
    rows.push(row('out','Contact',`Retry · ${CR.find_contacts} cr ›`,`<div class="v">Search came back empty</div><div class="s">${esc((errFC.result||'').slice(0,120))}</div>`,`act('find_contacts','${b.id}')`));
  } else if(ppl.length){
    const p=ppl[0];
    rows.push(row('done','Contact','',`<div class="v">${esc(p.full_name)}${ppl.length>1?`<span style="margin-left:6px;font-size:11px;font-weight:700;color:var(--wc-blue-d50)">+${ppl.length-1}</span>`:''}${p.email?`<span class="estat ${p.email_status}" style="margin-left:6px" onclick="openProof('${p.id}');event.stopPropagation()">${estLabel(p.email_status)}</span>`:''}</div><div class="s" onclick="openProof('${p.id}')">${esc(p.source||'')} · ${fmtD(p.created_at)}</div>`));
  } else if(d==='Manual door visible'){
    rows.push(row('later','Contact','',`<div class="v">—</div>`));
  } else if(l&&l.occupant_name){
    rows.push(row('cur','Contact',`Run · ${CR.find_contacts} cr ›`,`<div class="v">Find contacts</div>`,`act('find_contacts','${b.id}')`));
  } else {
    rows.push(row('later','Contact',`${CR.find_contacts} cr`,`<div class="v">Find contacts</div>`,`toast('Needs a named occupant first.')`));
  }
  return `<div class="checks">${rows.join('')}</div>`;
}
/* category correction: the pill opens this picker */
function openCatPick(bid){
  const b=S.buildings.find(x=>x.id===bid); if(!b) return;
  const subs={}; S.buildings.forEach(x=>{ if(inCountry(x)&&x.vertical===b.vertical&&x.subtype) subs[x.subtype]=(subs[x.subtype]||0)+1; });
  const opts=Object.keys(subs).sort((a2,b2)=>subs[b2]-subs[a2]).slice(0,8);
  if(b.subtype&&opts.indexOf(b.subtype)<0) opts.unshift(b.subtype);
  window._catFor=bid; window._catOpts=opts;
  document.getElementById('pm-name').textContent='Correct the category · '+b.name;
  document.getElementById('pm-body').innerHTML=
    '<div class="mnote">Category labels in this vertical</div>'+
    opts.map((s,i)=>`<div class="cand ${s===b.subtype?'sel':''}" onclick="saveCat(${i})"><div style="flex:1"><div class="nm">${esc(s)}</div><div class="tt">${esc(vlabel(b.vertical))}</div></div>${s===b.subtype?'<span class="tt">current</span>':''}</div>`).join('')+
    '<div class="cand" onclick="saveCatAsk()"><div style="flex:1"><div class="nm">Other…</div><div class="tt">Type the label</div></div></div>';
  const btn=document.getElementById('pm-enrich'); btn.style.display='none';
  document.getElementById('pmodal').classList.add('open');
}
async function saveCat(i){
  const bid=window._catFor, sub=(window._catOpts||[])[i]; if(!bid||!sub) return;
  await sb.from('buildings').update({subtype:sub}).eq('id',bid);
  closePerson(); toast('Category saved · '+sub); await refresh(); openCard(bid,true);
}
async function saveCatAsk(){
  const s=prompt('Category label'); if(!(s&&s.trim())) return;
  const bid=window._catFor;
  await sb.from('buildings').update({subtype:s.trim()}).eq('id',bid);
  closePerson(); toast('Category saved · '+s.trim()); await refresh(); openCard(bid,true);
}
/* occupant picker: sources disagreed, the user settles it */
function openOccPick(bid){
  const b=S.buildings.find(x=>x.id===bid), l=leadOf(b); if(!l) return;
  const cands=l.occupant_candidates||[];
  window._occFor=bid;
  document.getElementById('pm-name').textContent='Pick the occupant · '+b.name;
  document.getElementById('pm-body').innerHTML=
    '<div class="mnote">AI match: name, address, register entry</div>'+
    cands.map((cd,i)=>`<div class="cand ${cd.name===l.occupant_name?'sel':''}" onclick="pickOcc(${i})"><div style="flex:1"><div class="nm">${esc(cd.name)}</div><div class="tt">${esc(cd.source||'')}</div></div><div class="match"><div class="n">${cd.score!=null?cd.score+'%':''}</div><div class="t">AI match</div></div></div>`).join('');
  const btn=document.getElementById('pm-enrich'); btn.style.display='none';
  document.getElementById('pmodal').classList.add('open');
}
async function pickOcc(i){
  const bid=window._occFor, l=leadOf(S.buildings.find(x=>x.id===bid));
  const cd=(l&&l.occupant_candidates||[])[i]; if(!cd) return;
  await sb.from('leads').update({occupant_name:cd.name,occupant_source:(cd.source||'candidate')+' · picked by user'}).eq('id',l.id);
  closePerson(); toast('Occupant set · '+cd.name); await refresh(); openCard(bid,true);
}
/* ownership proof: who found the occupant and the owner */
function openSrcInfo(bid){
  const b=S.buildings.find(x=>x.id===bid), l=leadOf(b); if(!l) return;
  const kv=(lb,v)=>'<div class="kv"><div class="l">'+lb+'</div><div class="v">'+v+'</div></div>';
  document.getElementById('pm-name').textContent='Proof · '+b.name;
  document.getElementById('pm-body').innerHTML=
    kv('Occupant',esc(l.occupant_name||'N/A'))+kv('Found by',esc(l.occupant_source||'unrecorded'))+
    kv('Owner',esc(l.owner_name||'N/A'))+(l.owner_source?kv('Found by',esc(l.owner_source)):'')+
    (l.company_phone?kv('Company phone',esc(l.company_phone)+' · listing'):'')+
    kv('Contract signer',l.decision_side?({owner:'Owner',occupant:'Occupant',fm:'Facilities company'})[l.decision_side]:'To determine');
  const btn=document.getElementById('pm-enrich'); btn.style.display='none';
  document.getElementById('pmodal').classList.add('open');
}
/* the basket: every check in progress, across the map */
function openBasket(){
  const KL={resolve_owner:'Occupant & owner',find_contacts:'Contact search',check_email:'Email check',door_check:'Door check',scan:'Map scan',import:'Import',rebase:'Rebase',move_to_ib:'Installed base'};
  /* contact search runs live at click time; the AI pass at :49 is the chain's last link */
  const nxt=new Date(); nxt.setMinutes(49,0,0); if(Date.now()>nxt.getTime()) nxt.setHours(nxt.getHours()+1);
  const nt=nxt.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  const items=(S.pendingIntents||[]).map(it=>{
    const bid=it.payload&&it.payload.building_id;
    const b=bid?S.buildings.find(x=>x.id===bid):null;
    const nm=b?b.name:(it.payload&&(it.payload.site_name||it.payload.query))||vlabel((it.payload&&it.payload.vertical)||'')||'';
    const tt=it.created_at?new Date(it.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
    const ld=b?leadOf(b):null;
    let k=KL[it.kind]||it.kind;
    if(it.kind==='resolve_owner'&&ld&&ld.occupant_name) k='Register check';
    const fresh=it.created_at&&(Date.now()-new Date(it.created_at).getTime()<120000);
    const live=it.kind==='find_contacts';
    return {k:k,n:nm,t:tt,bid:bid,fresh:fresh,live:live};
  });
  document.getElementById('pm-name').textContent='In progress · '+items.length;
  document.getElementById('pm-body').innerHTML=items.length
    ? items.map(x=>`<div class="kv" ${x.bid?`style="cursor:pointer" onclick="closePerson();openCard('${x.bid}')"`:''}><div class="l">${x.k}</div><div class="v">${x.fresh?'<i class="spinb"></i>':''}${esc(x.n)} <span style="color:var(--wc-text-3);font-weight:400">· ${x.t}${x.fresh?'':' · AI worker '+nt}</span></div></div>`).join('')
    : '<div class="empty">The basket is empty.</div>';
  const btn=document.getElementById('pm-enrich'); btn.style.display='none';
  document.getElementById('pmodal').classList.add('open');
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
async function toggleCL(pid,val){ await sb.from('people').update({in_contact_list:val}).eq('id',pid); await refresh(); if(S.sel) openCard(S.sel,true); }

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
      renderPanel(); if(S.sel===bid) openCard(bid,true); if(S.page===bid) openLeadPage(bid,true);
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
  setTimeout(async()=>{ await loadAll(); renderPanel(); if(S.sel===bid) openCard(bid,true); if(S.page===bid) openLeadPage(bid,true); pollLead(bid,left-1); },5000);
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
  sel.innerHTML=S.verts.map(v=>`<option value="${v.slug}" ${v.slug==='imported'?'selected':''}>${esc(v.label)}</option>`).join('');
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
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const om=document.querySelectorAll('.modal-bg.open'); if(om.length){ om.forEach(m=>{ m.classList.remove('open'); if(m.id==='svmodal') svFor=null; }); } else if(S.cpage){ closeContactPage(); } else if(S.page){ closeLeadPage(); } else if(S.wl){ closeWorkList(); } } });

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
  S.wl=true; S.page=null; S.cpage=null; closePerson();
  document.getElementById('clmodal').classList.remove('open');
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const rows=[];
  S.buildings.forEach(b=>{ const l=leadOf(b); if(!l) return; const ppl=peopleOf(b).filter(p=>p.in_contact_list); const st=l.engagement||'backlog'; if(ppl.length||st!=='backlog') rows.push([b,l,ppl]); });
  const ORD={backlog:0,started:1,failed:2,success:3};
  rows.sort((x,y)=>(ORD[x[1].engagement||'backlog']-ORD[y[1].engagement||'backlog'])||x[0].name.localeCompare(y[0].name));
  const html=rows.map(([b,l,ppl])=>{
    const all=peopleOf(b).slice().sort((x,y)=>pRank(y)-pRank(x));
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
  let pitch=null;
    const first=((ppl[0]&&ppl[0].full_name)||'').split(' ')[0]||'there';
    const town=b.city||CITY;
    if(d&&MODERNISE(d)){
      const frame=d.indexOf('wood')>=0?'wood':'aluminium';
      const CATL={pharmacies:'For a pharmacy that means hands-free entry for patients, prams and couriers, and a door that shuts itself behind each one.',hotels:'For a hotel that means guests, luggage and trolleys move through with every hand full.',supermarkets:'For a store that means trolleys and baskets roll straight through, and the heating bill drops with every self-closing cycle.',shopping_centres:'For a centre that means footfall flows instead of queuing at a heavy door.',clinics:'For a practice that means wheelchairs, crutches and prams come through without help from the desk.',hospitals:'For a hospital that means beds, wheelchairs and visitors move through hands-free.',elder_care:'For a care home that means residents with walkers and wheelchairs come and go without waiting for a hand.'};
      pitch={play:'Modernisation play',subject:'The '+frame+'-frame door at '+b.name,
        body:'Hi '+first+',\n\nThe entrance at '+b.name+' on '+(b.address||town)+' runs on a manual '+frame+'-frame door. Doors like that drag, swell and bleed heat, and every visitor fights them with full hands.\n\nrecord fits an automatic sliding door into an existing '+frame+' opening in a day. '+(CATL[b.vertical]||'Your visitors walk in hands-free and the door shuts itself behind each one.')+'\n\nGive me 15 minutes this week and I will bring the exact model and the price for your opening.\n\nrecord UK'};
    } else if(d==='Automatic door visible'){
      const st2=(l.door_subtype||'automatic door').toLowerCase();
      pitch={play:'Service contract play',subject:'The '+st2+' at '+b.name,
        body:'Hi '+first+',\n\nThe '+st2+' at '+b.name+' carries your whole entrance. The day it stops, the entrance stops with it.\n\nrecord services '+st2+'s across '+town+': the EN 16005 safety inspection, wear parts on the van, and a fixed response time when it matters.\n\nGive me 15 minutes this week and I will put a number on keeping it running.\n\nrecord UK'};
    } else if(d==='No door visible from the street'){
      pitch={play:'Service play · confirm the door by call',subject:'Your entrance at '+b.name,
        body:'Hi '+first+',\n\nrecord services and modernises entrance doors across '+town+'. A two minute call tells me what runs at '+b.name+' today, and I will bring a concrete number for keeping it running or replacing it.\n\nrecord UK'};
    }
  return pitch;
}
/* ---------- lead record page (Record: Lead template) ---------- */
function closeLeadPage(){ S.page=null; S.cpage=null; const lp=document.getElementById('leadpage'); if(lp) lp.classList.remove('open'); renderTabs(); }
function lpToMap(bid){ closeLeadPage(); const b=S.buildings.find(x=>x.id===bid); if(b&&b.lat&&window._gmap){ window._gmap.setCenter({lat:b.lat,lng:b.lng}); if((window._gmap.getZoom()||14)<16) window._gmap.setZoom(16); } openCard(bid); }
function openLeadPage(bid){
  const b=S.buildings.find(x=>x.id===bid); if(!b) return;
  S.page=bid; S.cpage=null; S.wl=false;
  const lp=document.getElementById('leadpage'); if(!lp) return;
  const l=leadOf(b), ppl=peopleOf(b).slice().sort((x,y)=>pRank(y)-pRank(x));
  const lt=leadType(l), d=l&&l.door_check;
  const handed=!!(l&&l.atlas_site_id);
  const kick=b.excluded_reason?'Excluded building':(handed?'Site':(b.vertical==='imported'?'Lead · imported':(l?'Lead · map scan':'Building · map scan')));
  const gmapLink='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(b.name+' '+(b.address||CITY))+(b.place_id&&b.place_id.startsWith('ChIJ')?'&query_place_id='+b.place_id:'');
  /* header figures */
  const figs=(handed?[['Site ID',l.atlas_site_id]]:[]).concat([['Category',esc(catLbl(b))],['Door presence',d?(DOORLBL[d]||esc(d)):'Unchecked'],['Contacts',String(ppl.length)],['Captured',fmtD(b.created_at)||'—']])
    .map(([k,v])=>`<div class="lp-fig"><span class="l">${k}</span><span class="v">${v}</span></div>`).join('');
  /* header actions: the simple back and forth between the map and the site */
  const doorGood=!!(l&&(l.door_check==='Automatic door visible'||MODERNISE(l.door_check)));
  let acts=`<button class="btn" onclick="closeLeadPage()">Back to the map</button>`
    +`<button class="btn" onclick="openSV('${b.id}')">Door check</button>`;
  if(l&&l.occupant_name&&!ppl.length) acts+=`<button class="btn" onclick="act('find_contacts','${b.id}')">Find contacts · <b>${CR.find_contacts} cr</b></button>`;
  if(!(l&&l.atlas_site_id)&&doorGood&&l&&l.occupant_name) acts+=`<button class="btn primary" onclick="openIB('${b.id}')">Save lead for activation</button>`;
  /* photos */
  const dv=l&&l.door_view;
  let slots='';
  if(GMAPS_KEY&&b.lat){
    if(dv&&dv.pano) slots+=`<div><div class="slot"><img src="${dvUrl(dv,400,300)}" onclick="openSV('${b.id}')" alt="Tagged door"></div><div class="capt">The door and frame, as tagged</div><div class="srcl">Door check · ${fmtD(l.door_check_at)}</div></div>`;
    slots+=`<div><div class="slot"><img src="${svUrlPlain(b,400,300)}" onclick="openSV('${b.id}','out')" alt="Street view"></div><div class="capt">The building from the street</div><div class="srcl">Street View</div></div>`;
    if(!(dv&&dv.pano)) slots+=`<div><div class="slot">Door check pending</div><div class="capt">The door and frame</div><div class="srcl">The door check captures this frame</div></div>`;
  } else slots='<div><div class="slot">Photo</div><div class="capt">The building and door</div><div class="srcl">Turns on with the Google Maps key</div></div>';
  const nph=(dv&&dv.pano?2:1);
  /* equipment seen */
  const eq=[];
  eq.push(['Door presence', d?(DOORLBL[d]||esc(d)):'Unchecked', d?('Street View · '+fmtD(l.door_check_at)):'']);
  if(l&&l.door_subtype) eq.push(['Door type',esc(l.door_subtype),'']);
  if(lt) eq.push(['Lead type',esc(lt.lbl),'']);
  eq.push(['Category',esc(catLbl(b)),'']);
  if(b.parent_group) eq.push(['Chain',esc(b.parent_group),'one lead at group level']);
  if(b.containing_place) eq.push(['In',esc(b.containing_place),'']);
  const eqHtml=eq.map(([k,v,s2])=>`<div class="kvi"><dt>${k}</dt><dd>${v}${s2?`<span class="src">${s2}</span>`:''}</dd></div>`).join('');
  /* contacts — the full record, nothing shortened */
  const crows=ppl.length? ppl.map(p=>`
    <div class="lprow">
      <div style="flex:1;min-width:0">
        <div class="pn" onclick="openPerson('${p.id}')">${esc(p.full_name)} ${confChip(p)}</div>
        <div class="pt">${esc(p.title||'Title unknown')} · ${cap(p.side||'occupant')}</div>
        <div class="pe">${p.email?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a> <span class="estat ${p.email_status}" style="cursor:pointer" title="The proof behind this verdict" onclick="openProof('${p.id}')">${estLabel(p.email_status)}</span> · <a href="${teamsUrl(p.email)}" target="_blank" rel="noopener">Check in Teams &#8599;</a>`:'No email yet'}</div>
        <div class="pe">${p.phone?`<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a> · direct`:'No direct phone'}</div>
        <div class="pt">${esc(p.source||'unrecorded')}${p.source_ref?' · '+(/^https?:/.test(p.source_ref)?`<a href="${esc(p.source_ref)}" target="_blank" rel="noopener">${esc(p.source_ref.replace(/^https?:\/\//,'').slice(0,46))}</a>`:esc(p.source_ref)):''} · added ${fmtD(p.created_at)}${p.verifier?' · checked by '+esc(p.verifier):''}</div>
      </div>
      <div class="right">
        <button class="clbtn ${p.in_contact_list?'in':''}" onclick="toggleCL('${p.id}',${p.in_contact_list?'false':'true'})">${p.in_contact_list?'On the work list':'Add to work list'}</button>
      </div>
    </div>`).join('')
    : `<div class="lprow"><div class="empty">${l&&l.occupant_name?'No contacts yet. Find contacts searches the live sources.':'No contacts yet. Identify the occupant first.'}</div></div>`;
  const cphone=l&&l.company_phone?`<div class="lprow"><div style="flex:1"><div class="pt">Company switchboard</div><div class="pe"><a href="tel:${esc(l.company_phone)}">${esc(l.company_phone)}</a> · company listing</div></div></div>`:'';
  /* account */
  const sideLbl=l&&l.decision_side?({owner:'Owner',occupant:'Occupant',fm:'Facilities company'})[l.decision_side]:'To determine';
  const accHtml=l?`
    <div class="kvi"><dt>Occupant</dt><dd>${esc(l.occupant_name||'To identify')}${l.occupant_name?` <span class="qbadge q${confOcc(l)}" title="Confidence · ${confOcc(l)==='A'?'register-grade proof':(confOcc(l)==='B'?'live source':'single source')}">${confOcc(l)}</span>`:''}${l.occupant_source?`<span class="src">${esc(l.occupant_source)}</span>`:''}</dd></div>
    <div class="kvi"><dt>Owner</dt><dd>${esc(l.owner_name||'To identify')}${l.owner_source?`<span class="src">${esc(l.owner_source)}</span>`:''}</dd></div>
    <div class="kvi"><dt>Contract signer</dt><dd>${sideLbl}</dd></div>
    <div class="kvi"><dt>Company phone</dt><dd>${l.company_phone?`<a href="tel:${esc(l.company_phone)}">${esc(l.company_phone)}</a>`:'—'}${l.company_phone?'<span class="src">company listing</span>':''}</dd></div>`
    :'<div class="kvi"><dd class="empty" style="font-weight:400">Run Identify occupant &amp; owner from the card.</dd></div>';
  const pitch=pitchOf(b,l,ppl);
  window._pitch=pitch;
  const pitchCard=pitch
    ? `<section class="lcard"><div class="ch"><h2>Pitch</h2><span class="n">${pitch.play} · drafted from the door check</span><button class="lnk" onclick="copyPitch()">Copy pitch</button></div>
       <div style="padding:14px 18px">
         <div style="font-family:var(--font-display);font-weight:600;font-size:14px">${esc(pitch.subject)}</div>
         <div style="white-space:pre-wrap;font-size:13.5px;line-height:1.6;margin-top:8px;font-family:var(--font-body)">${esc(pitch.body)}</div>
         <div class="srcl" style="margin-top:10px">The full app reads the street capture with AI and pulls the recommended model from the record catalog.</div>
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
  /* door check */
  if(d) steps.push(stepR(d==='Manual door visible'?'out':'done','Door check','',DOORLBL[d]+(l.door_subtype?' · '+esc(l.door_subtype):''),'Street View · tagged '+fmtD(l.door_check_at),`<button class="btn" onclick="openSV('${b.id}')">Reopen</button>`));
  else steps.push(stepR('cur','Door check','1 cr','Unchecked','Street View opens and one tap tags the door.',`<button class="btn" onclick="openSV('${b.id}')">Run ›</button>`));
  /* occupant & owner */
  const roPend=pk('resolve_owner'), roErr=errs.resolve_owner;
  if(roPend&&!(l&&l.occupant_name)) steps.push(stepR('run','Occupant &amp; owner','','<i class="spinb"></i>Identifying…','Google listing first, then the company register (Companies House, KVK, Bolagsverket, KBO). Queued '+new Date(roPend.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' · the AI worker closes open items at '+nt+'.'));
  else if(l&&l.occupant_name) steps.push(stepR('done','Occupant &amp; owner','',esc(l.occupant_name)+' <span class="qbadge q'+confOcc(l)+'">'+confOcc(l)+'</span>'+(l.owner_name?' · owner '+esc(l.owner_name):''),esc((l.occupant_source||'unrecorded'))+(roPend?' · register check still running':'')+(l.company_phone?' · '+esc(l.company_phone):''),`<button class="btn" onclick="openSrcInfo('${b.id}')">Proof</button>`));
  else if(roErr&&!(l&&l.occupant_name)) steps.push(stepR('out','Occupant &amp; owner','2 cr per run','Lookup came back empty',esc((roErr.result||'').slice(0,140)),`<button class="btn" onclick="act('resolve_owner','${b.id}')">Retry · 2 cr</button>`));
  else steps.push(stepR('cur','Occupant &amp; owner','2 cr','To run','Names who occupies and who owns the building, with the source for each.',l?`<button class="btn" onclick="act('resolve_owner','${b.id}')">Run · 2 cr</button>`:`<button class="btn" onclick="act('resolve_owner','${b.id}')">Run · 2 cr</button>`));
  /* contact search */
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
  /* email checks */
  const ecPend=pk('check_email');
  const nval=ppl.filter(p=>p.email_status==='valid').length, nmail=ppl.filter(p=>p.email).length;
  if(ecPend) steps.push(stepR('run','Email check','1 cr per email','<i class="spinb"></i>Verifying…','Each address gets a deliverability verdict with its proof.'));
  else if(nmail) steps.push(stepR(nval?'done':'cur','Email check','1 cr per email',nval+' of '+nmail+' verified','The Verify button on a contact files the verdict.'));
  else steps.push(stepR('cur','Email check','1 cr per email','Zero emails on file yet','Verification unlocks once a contact carries an address.'));
  const checksCard=`<section class="lcard"><div class="ch"><h2>Checks</h2><span class="n">live status</span>${pend.length?`<button class="lnk" onclick="openBasket()">${pend.length} in progress ›</button>`:''}</div>${steps.join('')}</section>`;
  /* history */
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
        <section class="lcard"><div class="ch"><h2>Contacts</h2><span class="n">${ppl.length}</span>${l&&l.occupant_name?`<button class="lnk" onclick="act('find_contacts','${b.id}')">Search more · ${CR.find_contacts} cr</button>`:''}</div>${crows}${cphone}</section>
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
