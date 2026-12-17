/* Installed base overlay · ASSA ABLOY 1k upload · 15 Dec 2026
   Loads after app.js/app2.js/app3.js. Installed base is a full workspace: its own
   segment chips, panel list and info-first card. Prospection shows the base as
   ghosted circles beside the teardrop scan pins. */
(function(){
  /* new cities so the AT, PT and US rows of the upload have a home on the map */
  CITIES['Vienna']={country:'Austria',areas:{
    'City centre':[48.1950,16.3450,48.2250,16.3950],
    'Favoriten':[48.1550,16.3550,48.1850,16.3950],
    'Floridsdorf':[48.2450,16.3700,48.2750,16.4200]}};
  CITIES['Lisbon']={country:'Portugal',areas:{
    'City centre':[38.7050,-9.1600,38.7350,-9.1200],
    'Belém':[38.6900,-9.2250,38.7100,-9.1850],
    'Parque das Nações':[38.7550,-9.1100,38.7850,-9.0850]}};
  CITIES['Boston']={country:'United States',areas:{
    'Downtown':[42.3450,-71.0800,42.3700,-71.0400],
    'Cambridge':[42.3600,-71.1300,42.3850,-71.0900],
    'Longwood':[42.3300,-71.1150,42.3500,-71.0900]}};

  document.head.insertAdjacentHTML('beforeend','<style>'+
    /* installed-base pins are circles; scan pins keep the teardrop: two shapes side by side */
    '.pin.ibc{background:var(--wc-green-d25)!important;border-color:#fff!important}'+
    '.pin.ibo{background:var(--wc-yellow-d25)!important;border-color:#fff!important}'+
    '.pin.ibshape{border-radius:50%!important;transform:translate(-50%,-50%) rotate(-45deg)!important}'+
    '.pin.ibshape.sel{transform:translate(-50%,-50%) rotate(-45deg)!important}'+
    /* ghosted base in Prospection: present, quiet, dashed */
    '.pin.ghost{opacity:.45;border-style:dashed!important;z-index:4}'+
    '.pinc.ghostc{opacity:.55;border-style:dashed}'+
    /* AA progress ramp: candidate, confirmed, with contact walk the ASSA blues light to deep */
    '.pin.D{background:#09C3F1!important}'+
    '.pin.lead{background:#38819C!important}'+
    '.pin.B,.pin.A{background:#0B1D47!important}'+
    '.q-D .dot,.dot.D{background:#09C3F1!important}'+
    '.q-lead .dot,.dot.lead{background:#38819C!important}'+
    '.q-B .dot,.dot.B{background:#0B1D47!important}'+
    '.legend{flex-wrap:wrap;row-gap:5px;border-radius:14px;max-width:calc(100% - 460px)}'+
    '#card .pillo{max-width:190px;white-space:normal;text-align:right;line-height:1.35}'+
    '.mmode{border:1px solid #d5d9e0;background:#fff;color:var(--wc-text);border-radius:999px;'+
    'padding:4px 12px;font-family:var(--font-display);font-size:12px;font-weight:600;cursor:pointer}'+
    '.mmode.on{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
    '.panel-h .subs{max-height:86px;overflow-y:auto;scrollbar-width:thin}'+
    '.spill{display:inline-flex;align-items:center;white-space:nowrap;line-height:1.3;flex:0 0 auto}'+
    '</style>');
  document.title='Installed base \u203a Lead finder \u00b7 ATLAS';

  /* the session opens on Prospection; the base and Presence sit one click away */
  S.mapMode = 'prospect';
  S.showIB = true;
  S.ibSeg = null;
  S.ibSub = null;
  S.ibCtry = null;
  S.ibCtryMore = false;

  /* one filter feeds the pins, the chips and the panel list, so the three always match */
  window.ibFiltered = function(){
    var q = S.q ? S.q.toLowerCase() : '';
    var everywhere = S.mapMode === 'ib';
    return S.buildings.filter(function(b){
      return b.ib_status && (everywhere || inCountry(b)) && b.lat != null &&
        (!S.ibCtry || (b.country||'Unplaced')===S.ibCtry) &&
        (!S.ibSeg || (b.segment||'Unassigned')===S.ibSeg) &&
        (!S.ibSub || (b.subsegment||'Unassigned')===S.ibSub) &&
        (!q || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q)>=0);
    });
  };
  window.ibList = function(){ return S.showIB ? ibFiltered() : []; };

  /* Installed base mode: the territory row lists the countries holding the picked segment,
     recounted on every selection, heaviest first, the rest behind Show more */
  function ibTerritory(){
    var row = document.querySelector('.chiprow.territory');
    if(!row) return;
    var box = document.getElementById('ibctys');
    if(!box){ box = document.createElement('span'); box.id='ibctys'; box.style.display='contents'; row.appendChild(box); }
    var natives = [].slice.call(row.children).filter(function(el){ return el.id!=='ibctys'; });
    if(S.mapMode!=='ib'){
      /* the search box owns the location in Prospection; the location chips rest, the scan stays */
      natives.forEach(function(el){
        el.style.display = (el.id==='ctrychip'||el.id==='citychip'||el.id==='areachip') ? 'none' : '';
      });
      /* the country pills follow the map view: every country with doors on screen gets one,
         and a tap frames the whole country, so the next scan works that country alone */
      var g2 = window._gmap, vb = g2 && g2.getBounds && g2.getBounds();
      if(!vb || !window.google){ box.innerHTML=''; return; }
      var byV = {};
      S.buildings.forEach(function(b){
        if(b.lat!=null && b.country && vb.contains(new google.maps.LatLng(b.lat,b.lng))) byV[b.country]=(byV[b.country]||0)+1;
      });
      var ks = Object.keys(byV).sort(function(a,b){ return byV[b]-byV[a]; }).slice(0,6);
      if(S.pCtry && ks.indexOf(S.pCtry)<0) ks.unshift(S.pCtry);
      box.innerHTML = ks.map(function(c){
        return '<button class="chip '+(S.pCtry===c?'active':'')+'" onclick="prosCtry(\''+c.replace(/'/g,"\\'")+'\')">'+esc(c)+(byV[c]?' <b>'+byV[c]+'</b>':'')+'</button>';
      }).join('');
      return;
    }
    natives.forEach(function(el){ el.style.display='none'; });
    var q = S.q ? S.q.toLowerCase() : '';
    var rows = S.buildings.filter(function(b){
      return b.ib_status &&
        (!S.ibSeg || (b.segment||'Unassigned')===S.ibSeg) &&
        (!S.ibSub || (b.subsegment||'Unassigned')===S.ibSub) &&
        (!q || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q)>=0);
    });
    var byC = {};
    rows.forEach(function(b){ var c=b.country||'Unplaced'; byC[c]=(byC[c]||0)+1; });
    var keys = Object.keys(byC).sort(function(a,b){ return byC[b]-byC[a]; });
    var top = S.ibCtryMore ? keys : keys.slice(0,8);
    box.innerHTML =
      '<button class="chip '+(S.ibCtry?'':'active')+'" onclick="ibPickCtry(null)">All countries <b>'+rows.length+'</b></button>'+
      top.map(function(c){
        return '<button class="chip '+(S.ibCtry===c?'active':'')+'" onclick="ibPickCtry(\''+c.replace(/'/g,"\\'")+'\')">'+esc(c)+' <b>'+byC[c]+'</b></button>';
      }).join('')+
      (keys.length>8 ? '<button class="chip ghost" onclick="S.ibCtryMore=!S.ibCtryMore;render()">'+(S.ibCtryMore?'\u2039 Show fewer':'Show more \u00b7 '+(keys.length-8))+'</button>' : '');
  }
  window.ibPickCtry = function(c){
    S.ibCtry = (c===null || S.ibCtry===c) ? null : c;
    render();
    var g = window._gmap;
    if(!g || !window.google) return;
    var bb = new google.maps.LatLngBounds(), n = 0;
    ibFiltered().forEach(function(b){ if(b.lat!=null){ bb.extend({lat:b.lat,lng:b.lng}); n++; } });
    if(n){ viewApplied = true; g.fitBounds(bb, 60); }
  };

  window.prosCtry = function(c){
    if(S.pCtry===c){ S.pCtry=null; render(); return; }
    S.pCtry = c;
    var g = window._gmap;
    if(g && window.google){
      var bb = new google.maps.LatLngBounds(), n = 0;
      S.buildings.forEach(function(b){ if(b.lat!=null && (b.country||'')===c){ bb.extend({lat:b.lat,lng:b.lng}); n++; } });
      if(n){ viewApplied = true; g.fitBounds(bb, 60); }
    }
    render();
  };

  /* a subsegment pick carries its segment, so the left card and the top pills agree */
  window.ibPickSub = function(sub){
    if(S.ibSub===sub){ S.ibSub=null; render(); return; }
    S.ibSub = sub;
    if(!S.ibSeg){
      var r = S.buildings.find(function(b){ return b.ib_status && (b.subsegment||'Unassigned')===sub; });
      if(r) S.ibSeg = r.segment||'Unassigned';
    }
    render();
  };

  /* the full installed base: the main load returns the first 1000 buildings,
     so the overlay fetches every ib row itself, in pages, and merges */
  var sb4 = supabase.createClient('https://eecffqtgogdbwgcbfstw.supabase.co','sb_publishable_kk_5pzbhCNyu5hWutPMwwg_hEd4ALcT');
  async function mergeIB(){
    var all = [], from = 0, page;
    do {
      page = await sb4.from('buildings').select('*').not('ib_status','is',null).order('id').range(from, from+999);
      if(page.error){ console.log('ib load: '+page.error.message); return; }
      all = all.concat(page.data||[]);
      from += 1000;
    } while((page.data||[]).length === 1000);
    if(!all.length) return;
    S.buildings = S.buildings.filter(function(b){ return !b.ib_status; }).concat(all);
    render();
  }
  var _loadAll = loadAll;
  loadAll = async function(){ await _loadAll(); await mergeIB(); };
  if(S.buildings && S.buildings.length) mergeIB();

  /* the scan funnel keeps its own rows */
  var _scoped = scoped;
  scoped = function(){ return _scoped().filter(function(b){ return !b.ib_status; }); };

  /* installed-base pins: circle shape, status color, category symbol kept; ghosts in Prospection */
  var _pinEl = pinEl;
  pinEl = function(b){
    var el = _pinEl(b);
    if(b.ib_status){
      el.classList.remove('D','lead','B','x','chain');
      el.classList.add(b.ib_status==='contract' ? 'ibc' : 'ibo');
      el.classList.add('ibshape');
      if(S.mapMode==='prospect') el.classList.add('ghost');
      el.title = (b.ib_customer||b.name)+' · '+(b.ib_status==='contract' ? 'in contract' : 'off contract');
    }
    return el;
  };

  /* clusters of installed-base pins read green: bright when all in contract, deep when mixed.
     A cluster blending base and funnel wears the split cover: dark half funnel, green half base,
     both counts side by side. */
  var _clusterEl = clusterEl;
  clusterEl = function(ents){
    var el = _clusterEl(ents);
    var ib = ents.filter(function(b){ return b.ib_status; });
    if(!ib.length) return el;
    if(ib.length === ents.length){
      el.style.background = ib.every(function(b){ return b.ib_status==='contract'; }) ? '#009900' : '#006600';
      if(S.mapMode==='prospect') el.classList.add('ghostc');
      return el;
    }
    var pros = ents.length - ib.length;
    el.style.background = 'linear-gradient(135deg, var(--wc-dark) 0 52%, '+(S.mapMode==='prospect' ? 'rgba(0,153,0,.6)' : '#009900')+' 52% 100%)';
    var cnt = el.querySelector('b');
    if(cnt) cnt.innerHTML = pros+'<span style="opacity:.85"> · '+ib.length+'</span>';
    el.title = pros+' to prospect · '+ib.length+' in the base · zoom in';
    return el;
  };

  /* the pin pass: every mode shows the base beside the funnel; Prospection ghosts it */
  var _renderPins = renderPins;
  renderPins = function(){
    var _tf = tabFiltered;
    if(S.mapMode==='ib') tabFiltered = function(){ return ibList(); };
    else tabFiltered = function(list){ return _tf(list).concat(ibList()); };
    try { _renderPins(); } finally { tabFiltered = _tf; }
  };

  window.setMapMode = function(m, keepScan){
    S.mapMode = m;
    S.showIB = true;
    if(m==='prospect' && !keepScan){
      /* leaving the base resets the funnel: Prospection opens on the full category offer */
      S.ibSeg = null; S.ibSub = null; S.ibCtry = null;
      S.vert = 'all'; S.showVerts = true; S.tab = 'all'; S.subtype=''; S.brand='';
    }
    S.sel = null; closeCard();
    render();
  };

  /* Installed base mode: the category chips are the segment taxonomy of the base */
  var _renderVerts = renderVerts;
  renderVerts = function(){
    if(S.mapMode!=='ib'){ _renderVerts(); return; }
    var el = document.getElementById('vchips');
    if(!el) return;
    var q1 = S.q ? S.q.toLowerCase() : '';
    var base = S.buildings.filter(function(b){
      return b.ib_status && (!S.ibCtry || (b.country||'Unplaced')===S.ibCtry) &&
        (!q1 || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q1)>=0);
    });
    var byS = {};
    base.forEach(function(b){ var s=b.segment||'Unassigned'; byS[s]=(byS[s]||0)+1; });
    var keys = Object.keys(byS).sort(function(a,b){ return byS[b]-byS[a]; });
    el.innerHTML = '<button class="chip '+(S.ibSeg?'':'active')+'" onclick="S.ibSeg=null;S.ibSub=null;render()">All segments <b>'+base.length+'</b></button>'+
      keys.map(function(s){
        return '<button class="chip '+(S.ibSeg===s?'active':'')+'" onclick="S.ibSeg=\''+s.replace(/'/g,"\\'")+'\';S.ibSub=null;render()">'+esc(s)+' <b>'+byS[s]+'</b></button>';
      }).join('');
  };

  /* Installed base mode: the top tabs rest */
  var _renderTabs = renderTabs;
  renderTabs = function(){
    if(S.mapMode!=='ib'){ _renderTabs(); return; }
    var el = document.getElementById('tabs');
    if(el) el.innerHTML = '<span style="font-family:var(--font-display);font-size:13px;color:var(--wc-text-2);padding:0 8px">Installed base view · every country</span>';
  };

  /* Installed base mode: the white panel lists the base itself */
  var _renderPanel = renderPanel;
  renderPanel = function(){
    var bb1 = document.getElementById('bulkbtn'), bb2 = document.getElementById('bulkbtn2');
    var miss = document.getElementById('ib-missing');
    if(S.mapMode!=='ib'){
      if(bb1) bb1.style.display=''; if(bb2) bb2.style.display='';
      if(miss) miss.style.display='none';
      _renderPanel(); return;
    }
    var list = ibFiltered();
    var inC = list.filter(function(b){ return b.ib_status==='contract'; }).length;
    document.getElementById('p-title').textContent = (S.ibSeg||'All segments')+(S.ibSub?' · '+S.ibSub:'')+' · '+list.length;
    document.getElementById('p-stats').innerHTML = [
      ['In contract', inC], ['Off contract', list.length-inC],
      ['Countries', Object.keys(list.reduce(function(m,b){ m[b.country||'?']=1; return m; },{})).length]
    ].map(function(x){ return '<div class="s"><div class="l">'+x[0]+'</div><div class="v">'+x[1]+'</div></div>'; }).join('');
    /* left pills: the country's segments; a picked segment turns them into its subsegments */
    var subsEl = document.getElementById('p-subs');
    var inCtry = S.buildings.filter(function(b){ return b.ib_status && (!S.ibCtry || (b.country||'Unplaced')===S.ibCtry); });
    if(!S.ibSeg){
      var bySg = {};
      inCtry.forEach(function(b){ var s=b.segment||'Unassigned'; bySg[s]=(bySg[s]||0)+1; });
      subsEl.innerHTML =
        '<button class="spill active">All<b>'+inCtry.length+'</b></button>'+
        Object.keys(bySg).sort(function(a,b){ return bySg[b]-bySg[a]; }).map(function(s){
          return '<button class="spill" onclick="S.ibSeg=\''+s.replace(/'/g,"\\'")+'\';S.ibSub=null;render()">'+esc(s)+'<b>'+bySg[s]+'</b></button>';
        }).join('');
    } else {
      var scope = inCtry.filter(function(b){ return (b.segment||'Unassigned')===S.ibSeg; });
      var bySub = {};
      scope.forEach(function(b){ var s=b.subsegment||'Unassigned'; bySub[s]=(bySub[s]||0)+1; });
      subsEl.innerHTML =
        '<button class="spill '+(S.ibSub?'':'active')+'" onclick="S.ibSub=null;render()">All \u00b7 '+esc(S.ibSeg)+'<b>'+scope.length+'</b></button>'+
        Object.keys(bySub).sort(function(a,b){ return bySub[b]-bySub[a]; }).map(function(s){
          return '<button class="spill '+(S.ibSub===s?'active':'')+'" onclick="ibPickSub(\''+s.replace(/'/g,"\\'")+'\')">'+esc(s)+'<b>'+bySub[s]+'</b></button>';
        }).join('');
    }
    var ordered = list.slice().sort(function(a,b){ return (a.name||'').localeCompare(b.name||''); }).slice(0,300);
    document.getElementById('rows').innerHTML = ordered.map(function(b){
      var on = b.ib_status==='contract';
      return '<div class="row'+(S.sel===b.id?' sel':'')+'" onclick="focusIB(\''+b.id+'\')">'+
        '<div class="r1"><span class="nm">'+esc(b.name||'')+'</span><span class="dt">'+esc(b.country||'')+'</span></div>'+
        '<div class="meta">'+esc(b.ib_customer||'')+(b.subsegment?' · '+esc(b.subsegment):'')+'</div>'+
        '<div class="tags"><span class="tagp '+(on?'ok':'warn')+'">'+(on?'In contract':'Off contract · retarget')+'</span>'+
        (b.aqs!=null?'<span class="tagp mut">AQS '+b.aqs+'</span>':'')+'</div></div>';
    }).join('') + (list.length>300 ? '<div style="padding:12px 16px;font-size:12px;color:var(--wc-text-2)">Showing 300 of '+list.length+' · narrow with a segment, a country or the search box.</div>' : '');
    if(bb1) bb1.style.display='none';
    if(bb2) bb2.style.display='none';
    if(!miss && bb1 && bb1.parentNode){
      bb1.insertAdjacentHTML('beforebegin','<button class="btn primary" id="ib-missing" onclick="ibToProspect()">Find the missing · Prospection</button>');
      miss = document.getElementById('ib-missing');
    }
    if(miss) miss.style.display='';
    var note = document.getElementById('p-note');
    if(note) note.textContent = S.ibSeg ? 'Prospection scans for every '+S.ibSeg+' door beside this base.' : 'Pick a segment, then hunt what the base misses.';
  };

  /* list row -> map: open the info card and fly to the site */
  window.focusIB = function(id){
    var b = S.buildings.find(function(x){ return x.id===id; });
    if(!b) return;
    openCard(id);
    if(window._gmap && b.lat!=null){
      window._gmap.panTo({lat:b.lat, lng:b.lng});
      if(window._gmap.getZoom() < 13) window._gmap.setZoom(14);
    }
  };

  /* a named search that lands on a business becomes a pin: the Other category holds the custom finds */
  window.customPin = async function(p){
    var pid = 'custom:'+p.id;
    var ex = S.buildings.find(function(b){ return b.place_id===p.id || b.place_id===pid; });
    if(ex){ openCard(ex.id); return; }
    var ctry=''; (p.addressComponents||[]).forEach(function(c){ if((c.types||[]).indexOf('country')>=0) ctry=c.longText||c.shortText||''; });
    var nm = (p.displayName && p.displayName.text) || 'Custom pin';
    var ins = await sb.from('buildings').insert({ tenant_id:S.tenant.id, place_id:pid, name:nm, vertical:'other',
      country:ctry||CITIES[CITY].country, address:p.formattedAddress||'', lat:p.location.latitude, lng:p.location.longitude }).select().single();
    if(ins.error){ toast('Pin failed: '+ins.error.message); return; }
    S.buildings.push(ins.data);
    render();
    openCard(ins.data.id);
    toast('Pinned \u00b7 '+nm+' \u00b7 door-check it, then pull contacts.');
  };
  async function maybePin(p){
    var det = p;
    if(!det.types || !det.location){
      if(!GMAPS_KEY || !p.id) return;
      try{
        det = await fetch('https://places.googleapis.com/v1/places/'+p.id,{
          headers:{'X-Goog-Api-Key':GMAPS_KEY,'X-Goog-FieldMask':'id,displayName,location,formattedAddress,addressComponents,types'}
        }).then(function(r){ return r.ok ? r.json() : null; });
      }catch(e){ return; }
      if(!det || !det.location) return;
      det.id = det.id || p.id;
    }
    var ts = det.types||[];
    if(ts.indexOf('establishment')>=0 || ts.indexOf('point_of_interest')>=0) customPin(det);
  }
  var _applyPlace = applyPlace;
  applyPlace = function(p){
    _applyPlace(p);
    maybePin(p);
  };

  /* Other is the home of custom pins; the harvest runs on the scannable categories */
  var _scanView = scanView;
  scanView = function(){
    if(S.vert==='other'){ toast('Other holds custom pins. Pick a scannable category for the harvest.'); return; }
    return _scanView();
  };

  /* the base-to-funnel bridge: keep the segment, switch the mode, aim the scan */
  var SUB2VERT = {'Pharmacy':'pharmacies','Hospital':'hospitals','Clinic & Medical Practice':'clinics','Elder Care & Nursing':'elder_care','School':'schools','Higher Education':'universities','Hotel & Resort':'hotels','Grocery & Supermarket':'supermarkets','Specialty & High Street Store':'shopping_centres','Shopping Centre & Mall':'shopping_centres','Sports & Fitness':'gyms','Bank & Branch':'banks','Government & Civic':'government','Emergency & Safety':'police_fire','Rail & Transit':'transport','Dealership & Showroom':'car_dealers','Warehouse & Distribution':'logistics','Corporate Office Building':'offices'};
  var SEG2VERT = {'Healthcare':'clinics','Education':'schools','Hospitality & Leisure':'hotels','Retail':'shopping_centres','Financial Services':'banks','Public Sector':'government','Transport':'transport','Automotive':'car_dealers','Industrial & Logistics':'logistics','Office & Professional':'offices'};
  window.ibToProspect = function(){
    var v = (S.ibSub && SUB2VERT[S.ibSub]) || (S.ibSeg && SEG2VERT[S.ibSeg]) || 'all';
    if(v!=='all' && !(S.verts||[]).some(function(x){ return x.slug===v; })) v = 'all';
    setMapMode('prospect', true);
    S.vert = v; S.showVerts = (v==='all'); S.tab = 'all'; S.subtype=''; S.brand='';
    render();
  };

  /* the installed-base card leads with what is known; research sits one click away */
  function renderIBCard(b){
    var c = document.getElementById('card');
    if(!c) return;
    var l = (typeof leadOf==='function') ? leadOf(b) : null;
    var ppl = (typeof peopleOf==='function') ? (peopleOf(b)||[]) : [];
    var on = b.ib_status==='contract';
    var gurl = 'https://www.google.com/maps/search/?api=1&query='+b.lat+','+b.lng;
    var contacts = ppl.length ? ppl.map(function(p){
      return '<div class="prow"><div><div class="pn">'+esc(p.full_name||'')+'</div><div class="pt">'+esc(p.title||'')+'</div>'+
        (p.email?'<div class="pe">'+esc(p.email)+' <span class="estat '+esc(p.email_status||'unchecked')+'">'+esc(p.email_status||'unchecked')+'</span></div>':'')+
        (p.phone?'<div class="pe">'+esc(p.phone)+'</div>':'')+'</div></div>';
    }).join('') : '<div class="empty">Contact research stays one click away under Research actions.</div>';
    c.innerHTML =
      '<button class="close" onclick="closeCard()">×</button>'+
      '<div class="klbl">'+(on?'Installed base · in contract':'Installed base · off contract · retarget')+'</div>'+
      '<h2>'+esc(b.name||'')+'</h2>'+
      '<div class="addr">'+esc(b.address||'')+' <a class="maplink" href="'+gurl+'" target="_blank" rel="noopener">Maps &#8599;</a></div>'+
      '<div class="chips"><span class="pillo">'+esc(b.segment||'Unassigned')+(b.subsegment?' · '+esc(b.subsegment):'')+'</span>'+
      (on?'<span class="pillf wc">In contract</span>':'<span class="pillf" style="background:var(--wc-yellow-d25);color:#fff">Off contract</span>')+'</div>'+
      '<div class="sec"><div class="sl">What the record holds</div>'+
      '<div class="kv"><div class="l">Customer</div><div class="v">'+esc(b.ib_customer||'On file at head office')+'</div></div>'+
      (b.aqs!=null?'<div class="kv"><div class="l">Address quality</div><div class="v">AQS '+b.aqs+(b.aqs_label?' · '+esc(b.aqs_label):'')+'</div></div>':'')+
      (l&&l.occupant_name?'<div class="kv"><div class="l">Occupant</div><div class="v">'+esc(l.occupant_name)+'</div></div>':'')+
      (l&&l.company_phone?'<div class="kv"><div class="l">Phone</div><div class="v">'+esc(l.company_phone)+'</div></div>':'')+
      '</div>'+
      '<div class="sec"><div class="sl">Known contacts</div>'+contacts+'</div>'+
      '<div class="actions">'+
      '<button class="clbtn" onclick="openSV(\''+b.id+'\',\'out\')">Street view</button>'+
      '<button class="clbtn" onclick="ibResearch(\''+b.id+'\')">Research actions</button>'+
      '</div>';
    c.classList.add('open');
    S.sel = b.id;
  }
  window.ibResearch = function(id){ window._ibRaw = true; openCard(id); window._ibRaw = false; };
  var _openCard = openCard;
  openCard = function(id, silent){
    var b = S.buildings.find(function(x){ return x.id===id; });
    if(b && b.ib_status && !window._ibRaw){ renderIBCard(b); return; }
    _openCard(id, silent);
    if(b && b.ib_status){
      var k = document.querySelector('#card .klbl');
      if(k) k.textContent = b.ib_status==='contract' ? 'Installed base · in contract' : 'Installed base · off contract · retarget';
    }
  };

  /* the work list speaks the rep's language: ISAAC is where a lead lands at Entrance Systems */
  function isaacize(node){
    if(!node || !node.querySelectorAll) return;
    node.querySelectorAll('button').forEach(function(b){
      if(b.textContent.trim()==='Add to work list') b.textContent='Add or send to ISAAC';
    });
  }
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      [].forEach.call(m.addedNodes,function(n){ if(n.nodeType===1) isaacize(n); });
    });
  }).observe(document.body,{childList:true,subtree:true});
  isaacize(document.body);

  /* the contact page gets a copy button beside the email */
  window.copyEmail = function(pid){
    var p = personById(pid)[0];
    if(!p || !p.email) return;
    navigator.clipboard.writeText(p.email).then(function(){ toast('Email copied.'); }).catch(function(){ toast('The browser refused the copy.'); });
  };
  var _openContactPage = openContactPage;
  openContactPage = function(pid){
    _openContactPage(pid);
    var p = personById(pid)[0];
    if(!p || !p.email) return;
    document.querySelectorAll('#leadpage .lp-kv dt').forEach(function(dt){
      if(dt.textContent==='Email'){
        var dd = dt.nextElementSibling;
        if(dd && !dd.querySelector('.cpy')) dd.insertAdjacentHTML('beforeend',' <button class="clbtn cpy" onclick="copyEmail(\''+p.id+'\')">Copy</button>');
      }
    });
  };

  /* the legend switches the mode and shows the colors of the active view */
  function legendDraw(){
    var lg = document.querySelector('.legend');
    if(!lg) return;
    var m = S.mapMode;
    var tab = function(id,label){ return '<button class="mmode'+(m===id?' on':'')+'" onclick="setMapMode(\''+id+'\')">'+label+'</button>'; };
    var dot = function(c,label){ return '<span class="li"><span class="dot" style="background:'+c+'"></span>'+label+'</span>'; };
    var dots = '';
    if(m==='prospect') dots =
      dot('#09C3F1','Candidate')+dot('#38819C','Confirmed')+
      dot('#0B1D47','With contact')+dot('#9ca3af','Excluded')+
      '<span class="li"><span class="dot" style="background:var(--wc-green-d25);opacity:.45"></span>Base · ghost circles</span>'+
      dot('linear-gradient(135deg, var(--wc-dark) 0 52%, #009900 52% 100%)','Split badge · funnel and base share the spot');
    if(m==='ib') dots =
      dot('var(--wc-green-d25)','In contract')+dot('var(--wc-yellow-d25)','Off contract')+dot('#006600','Cluster · mixed, green holds');
    if(m==='both') dots =
      dot('#009900','Strong presence')+dot('#f08e05','Mixed')+dot('#D93235','Open ground');
    lg.innerHTML = tab('prospect','Prospection')+tab('ib','Installed base')+tab('both','Presence')+
      '<span style="width:6px"></span>'+dots;
  }

  /* presence tint: one rectangle per territory, colored by the contract share
     of every door known there · contracts against off-contract and open candidates */
  var RECTS = [];
  function presenceRects(){
    RECTS.forEach(function(r){ r.setMap(null); });
    RECTS = [];
    if(S.mapMode!=='both' || !window._gmap || !window.google) return;
    var ct = CITIES[S.city];
    if(!ct) return;
    Object.keys(ct.areas).forEach(function(name){
      var a = ct.areas[name];
      var c=0, o=0, p=0;
      S.buildings.forEach(function(b){
        if(b.lat==null || b.lat<a[0] || b.lat>a[2] || b.lng<a[1] || b.lng>a[3]) return;
        if(b.ib_status==='contract') c++;
        else if(b.ib_status==='off_contract') o++;
        else if(!b.excluded_reason) p++;
      });
      var total = c+o+p;
      if(!total) return;
      var score = c/total;
      var col = score>=0.5 ? '#009900' : score>=0.2 ? '#f08e05' : '#D93235';
      RECTS.push(new google.maps.Rectangle({
        bounds:{south:a[0],west:a[1],north:a[2],east:a[3]},
        map:window._gmap, fillColor:col, fillOpacity:0.10,
        strokeColor:col, strokeOpacity:0.55, strokeWeight:1.5, clickable:false
      }));
    });
  }

  /* the crumb names the job: Footprint reads the base, Lead finder hunts, Gap finder overlays both */
  function crumbMode(){
    var cm = document.getElementById('crumbmode');
    if(!cm || S.il || S.wl || S.cpage || S.page) return;
    var lbl = S.mapMode==='ib' ? 'Footprint' : (S.mapMode==='both' ? 'Gap finder' : 'Lead finder');
    cm.innerHTML = cm.innerHTML.replace('Lead finder \u00b7 ', lbl+' \u00b7 ');
  }

  var _render = render;
  render = function(){ _render(); legendDraw(); presenceRects(); ibTerritory(); crumbMode(); };

  /* the map remembers where you were: position and zoom survive a refresh */
  var savedView = null;
  try { savedView = JSON.parse(localStorage.getItem('doors.view')||'null'); } catch(e){}
  var viewApplied = false;
  var viewTimer = setInterval(function(){
    var g = window._gmap;
    if(!g || !window.google) return;
    clearInterval(viewTimer);
    g.addListener('idle', function(){
      ibTerritory();
      if(!viewApplied) return;
      try { localStorage.setItem('doors.view', JSON.stringify({ lat:g.getCenter().lat(), lng:g.getCenter().lng(), z:g.getZoom() })); } catch(e){}
    });
    if(savedView && savedView.lat != null){
      setTimeout(function(){ g.setCenter({lat:savedView.lat, lng:savedView.lng}); g.setZoom(savedView.z||13); viewApplied = true; }, 700);
    } else viewApplied = true;
  }, 300);

  /* the Installed base crumb behaves as the pill: base view, framed on the country you work in */
  window.crumbIB = function(){
    S.mapMode = 'ib'; S.showIB = true;
    render();
    var g = window._gmap;
    if(g && window.google){
      var bb = new google.maps.LatLngBounds(), n = 0;
      S.buildings.forEach(function(b){ if(b.ib_status && b.lat!=null && inCountry(b)){ bb.extend({lat:b.lat,lng:b.lng}); n++; } });
      if(!n) S.buildings.forEach(function(b){ if(b.ib_status && b.lat!=null){ bb.extend({lat:b.lat,lng:b.lng}); n++; } });
      if(n){ viewApplied = true; g.fitBounds(bb, 60); }
    }
    return false;
  };
  document.querySelectorAll('.crumbbar a').forEach(function(a){
    if(a.textContent.trim()==='Installed base') a.onclick = function(){ return crumbIB(); };
  });

  /* the discard verdict in the door check reads as a discard */
  var rb = document.querySelector('#sv-foot [data-tag="Manual door visible"]');
  if(rb){
    rb.textContent = 'Discard · manual door, zero fit';
    rb.style.borderColor = 'var(--wc-red)';
    rb.style.color = 'var(--wc-red-d25)';
  }

  /* the Activity rail entry opens the Sales activity page */
  document.querySelectorAll('.rail .rr').forEach(function(b){
    var t = b.querySelector('.rt');
    if(t && t.textContent==='Activity') b.onclick = function(){ location.href='activity.html'; };
  });

  /* Territories and Plan a visit join the Installed base group, after Street leads */
  var subs = document.querySelectorAll('.rail .rr.sub');
  var lastSub = subs[subs.length-1];
  if(lastSub && !document.getElementById('rr-terr')){
    lastSub.insertAdjacentHTML('afterend',
      '<button class="rr sub" id="rr-terr" onclick="location.href=\'territories.html\'"><span class="rt">Territories</span></button>');
  }
  var terrBtn = document.getElementById('rr-terr');
  if(terrBtn && !document.getElementById('rr-visit')){
    terrBtn.insertAdjacentHTML('afterend',
      '<button class="rr sub" id="rr-visit" onclick="location.href=\'visit.html\'"><span class="rt">Plan a visit</span></button>');
  }

  /* one brand bar across the lead finders: tenant wordmark left, ATLAS mark right */
  var tb=document.querySelector('.topbar');
  if(tb) tb.innerHTML='<img src="data:image/png;base64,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" alt="ASSA ABLOY" style="height:19px;display:block">'+
    '<div class="brand" style="display:flex;align-items:center;gap:7px"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoBAMAAAB+0KVeAAAAMFBMVEXbMjXaMjS9NDXaMjXYMTT/WFiqVVV/AAD4BnWqAFUAAADoNTj/AADbMjXaMTTZMTTKaIzhAAAAEHRSTlMYkATNTwIDAgIDAP4B8bFwOG3LeQAAAn1JREFUeF6Nk11Ik1EYx//n9K7sxS9WirpcwxLURIdeiAzTlCSakl6kF5EDoQuNQilD0HQJ1kVUQlFiYatmydvUaV+rmb514cU0UwuTCToVRJ2UAx1b09fw3cyigh7Ozfnx/M+f5+MQDn8G/Qv7J/R0mbbSn4bxAOGgsG0xKogH69aSw1D4uKBPKeJBDO3vdIhenBAp7ToJZsaPtKxGXOgemZWIUDs8ltGqySBxjkc5ekkhLz4cWtXxUt23TOt1+28/ZmEU1TZdcWkWe5wWuWIUJ4A8n1M7Pa8dpYGRjUebyV1RLbwJtt5yjUwR1eSsPmVl1esedch4zXRfSsbLe7LKcr0+oMsq90DiVwo0Xd/lVW/ok+Y5gKgmk8tyFVqfj0tQuT9IiT26f2XE72f12hljtpkpSJveSgQqheUwKSk7/WsiYHwxkE5vjtUyGz2ipmqxVcbFmVnieX2lV6kFjHnwSABnkH/sOF2Kx6tKYO3Iqez6IaA0xxW3zizt/cSWSLWK2PD+kCT5aAt/8cE6A9p14I5jzxdHFKo1mYPDJmuIG+OrbKA5gpX1APZOXYdZ2frxLbEfm6tR960FJPJgAjRTpsKwSzKon+u2J5gdPYb49xZ7p0fJs+pe6reT01crB+tQMydcZsO/LzQ1lBNetq2YYc+kB+vg8VQ1pu2eH8olllQTFdwpfd+sSUUOp4XKbRUVxODMX0Dy2TTNDUeIf+2OeyjubwBn4QCOt3eyushnEg6wGDgG03Uc2s7ta/scJKt40s1hLMZGOCAKE9RZ1YzQVN4m1x8Ut04MxWh+gv2h4L0wvkFMW9irgtw3v00oZBbIuc1F3ZT/Fv//EX4Ayq/8jhQp2QMAAAAASUVORK5CYII=" alt="" style="height:19px;display:block">ATLAS</div>';

  legendDraw();
})();
