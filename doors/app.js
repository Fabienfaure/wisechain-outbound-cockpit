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
  if(typeof drawBase!=='function'||typeof openLeadPage!=='function'){ setTimeout(boot,40); return; }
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
function render(){ renderWallet(); renderTabs(); renderVerts(); renderScan(); renderPanel(); renderPins(); if(S.sel) openCard(S.sel,true); if(S.page) openLeadPage(S.page,true); if(S.cpage) openContactPage(S.cpage,true); if(S.wl) openWorkList(true); if(S.il) openImportList(true); }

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
  if(cm&&S.il){
    cm.innerHTML='<a href="#" onclick="closeImportList();return false" style="color:var(--wc-text-2);font-weight:400">Lead finder</a> <span style="color:var(--wc-text-3)">›</span> Imported file';
    return;
  }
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
  if(!rows){
    const other=S.buildings.filter(b=>inScope(b)&&!handedB(b)&&!inMode(b)).length;
    rows=other
      ?`<div class="row" style="cursor:pointer" onclick="setMode('${S.mode==='act'?'scan':'act'}')"><div class="meta" style="color:var(--wc-blue-d50);font-weight:600">${other} buildings sit in ${S.mode==='act'?'Map scan':'Activation'} ›</div></div>`
      :'<div class="row"><div class="meta">No buildings in this view.</div></div>';
  }
  document.getElementById('rows').innerHTML=rows;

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
  const l=leadOf(b), ppl=peopleOf(b).filter(p=>!p.dismissed).sort((x,y)=>pRank(y)-pRank(x)), c=document.getElementById('card');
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
        <button class="clbtn ${p.in_contact_list?'in':''}" style="flex:none" onclick="${p.in_contact_list?'openCL()':`toggleCL('${p.id}',true)`};event.stopPropagation()">${p.in_contact_list?'In work list · open ›':'Add to work list'}</button></div>`).join('')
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
