/* Installed base overlay · ASSA ABLOY 1k upload · 15 Dec 2026
   Loads after app.js/app2.js/app3.js. Adds cities, installed-base pins, map modes
   (Prospection, Installed base, Presence), ghost presence pins, the presence tint,
   the AA progress colors and the saved map position. */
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
    /* installed-base pins keep their category symbol; only the fill changes */
    '.pin.ibc{background:var(--wc-green-d25)!important;border-color:#fff!important}'+
    '.pin.ibo{background:var(--wc-yellow-d25)!important;border-color:#fff!important}'+
    /* ghosted presence in Prospection: visible, quiet, behind the fresh dots */
    '.pin.ghost{opacity:.42;border-style:dashed!important;z-index:4}'+
    /* AA progress ramp: candidate, confirmed, with contact walk the ASSA blues light to deep */
    '.pin.D{background:#09C3F1!important}'+
    '.pin.lead{background:#38819C!important}'+
    '.pin.B,.pin.A{background:#0B1D47!important}'+
    '.q-D .dot,.dot.D{background:#09C3F1!important}'+
    '.q-lead .dot,.dot.lead{background:#38819C!important}'+
    '.q-B .dot,.dot.B{background:#0B1D47!important}'+
    /* the legend wraps instead of spilling over the map */
    '.legend{flex-wrap:wrap;row-gap:5px;border-radius:14px;max-width:calc(100% - 460px)}'+
    /* the category chip on the card stays a chip: capped width, wrapped text, the name keeps its room */
    '#card .pillo{max-width:190px;white-space:normal;text-align:right;line-height:1.35}'+
    '.mmode{border:1px solid #d5d9e0;background:#fff;color:var(--wc-text);border-radius:999px;'+
    'padding:4px 12px;font-family:var(--font-display);font-size:12px;font-weight:600;cursor:pointer}'+
    '.mmode.on{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
    '</style>');

  /* three map modes. The session starts from the installed base: see presence first,
     evaluate it, then move to Prospection to find new doors. */
  S.mapMode = 'ib';
  S.showIB = true;

  window.ibList = function(){
    if(!S.showIB) return [];
    var q = S.q ? S.q.toLowerCase() : '';
    var everywhere = S.mapMode === 'ib';
    return S.buildings.filter(function(b){
      return b.ib_status && (everywhere || inCountry(b)) && b.lat != null &&
        (!q || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q)>=0);
    });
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

  /* the scan funnel keeps its own rows; the overlay rides on top of the map alone */
  var _scoped = scoped;
  scoped = function(){ return _scoped().filter(function(b){ return !b.ib_status; }); };

  /* overlay pins take the installed-base colors and keep their category symbol */
  var _pinEl = pinEl;
  pinEl = function(b){
    var el = _pinEl(b);
    if(b.ib_status){
      el.classList.remove('D','lead','B','x','chain');
      el.classList.add(b.ib_status==='contract' ? 'ibc' : 'ibo');
      el.title = (b.ib_customer||b.name)+' · '+(b.ib_status==='contract' ? 'in contract' : 'off contract');
    }
    return el;
  };

  /* a cluster of installed-base pins reads green: full green when every door is in contract,
     deep green when off-contract doors ride inside */
  var _clusterEl = clusterEl;
  clusterEl = function(ents){
    var el = _clusterEl(ents);
    var ib = ents.filter(function(b){ return b.ib_status; });
    if(ib.length === ents.length && ents.length){
      el.style.background = ib.every(function(b){ return b.ib_status==='contract'; }) ? '#009900' : '#006600';
    }
    return el;
  };

  /* Prospection: the installed base stays visible as ghosts, drawn in their own pass
     so the cluster counts stay pure scan-funnel numbers */
  function clearGhosts(){ (window._ghostOvs||[]).forEach(function(o){ o.setMap(null); }); window._ghostOvs = []; }
  function addGhosts(){
    clearGhosts();
    if(S.mapMode!=='prospect' || !window._gmap || !window.google || !google.maps.OverlayView) return;
    S.buildings.filter(function(b){ return b.ib_status && inCountry(b) && b.lat!=null; }).forEach(function(b){
      var ov = new google.maps.OverlayView();
      ov.onAdd = function(){
        this.el = pinEl(b);
        this.el.classList.add('ghost');
        this.el.style.position = 'absolute';
        this.getPanes().overlayMouseTarget.appendChild(this.el);
      };
      ov.draw = function(){
        var pr = this.getProjection(); if(!pr || !this.el) return;
        var p = pr.fromLatLngToDivPixel(new google.maps.LatLng(b.lat, b.lng));
        if(p){ this.el.style.left = p.x+'px'; this.el.style.top = p.y+'px'; }
      };
      ov.onRemove = function(){ if(this.el){ this.el.remove(); this.el = null; } };
      ov.setMap(window._gmap);
      window._ghostOvs.push(ov);
    });
  }

  /* the pin pass follows the mode */
  var _renderPins = renderPins;
  renderPins = function(){
    var _tf = tabFiltered;
    if(S.mapMode==='ib') tabFiltered = function(){ return ibList(); };
    else if(S.mapMode==='both') tabFiltered = function(list){ return _tf(list).concat(ibList()); };
    try { _renderPins(); } finally { tabFiltered = _tf; }
    addGhosts();
  };

  window.setMapMode = function(m){
    S.mapMode = m;
    S.showIB = (m !== 'prospect');
    render();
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
      '<span class="li"><span class="dot" style="background:var(--wc-green-d25);opacity:.45"></span>Installed base · ghosted</span>';
    if(m==='ib') dots =
      dot('var(--wc-green-d25)','In contract')+dot('var(--wc-yellow-d25)','Off contract')+dot('#006600','Cluster · mixed, green holds');
    if(m==='both') dots =
      dot('#009900','Strong presence')+dot('#f08e05','Mixed')+dot('#D93235','Open ground');
    lg.innerHTML = tab('prospect','Prospection')+tab('ib','Installed base')+tab('both','Presence')+
      '<span style="width:6px"></span>'+dots;
  }

  /* presence tint: one rectangle per territory, colored by the contract share
     of every door known there — contracts against off-contract and open candidates */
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

  var _render = render;
  render = function(){ _render(); legendDraw(); presenceRects(); };

  /* the card header names the overlay state */
  var _openCard = openCard;
  openCard = function(id,silent){
    _openCard(id,silent);
    var b = S.buildings.find(function(x){return x.id===id;});
    if(b && b.ib_status){
      var k = document.querySelector('#card .klbl');
      if(k) k.textContent = b.ib_status==='contract' ? 'Installed base · in contract' : 'Installed base · off contract · retarget';
    }
  };

  /* the map remembers where you were: position and zoom survive a refresh */
  var savedView = null;
  try { savedView = JSON.parse(localStorage.getItem('doors.view')||'null'); } catch(e){}
  var viewApplied = false;
  var viewTimer = setInterval(function(){
    var g = window._gmap;
    if(!g || !window.google) return;
    clearInterval(viewTimer);
    g.addListener('idle', function(){
      if(!viewApplied) return;
      try { localStorage.setItem('doors.view', JSON.stringify({ lat:g.getCenter().lat(), lng:g.getCenter().lng(), z:g.getZoom() })); } catch(e){}
    });
    if(savedView && savedView.lat != null){
      setTimeout(function(){ g.setCenter({lat:savedView.lat, lng:savedView.lng}); g.setZoom(savedView.z||13); viewApplied = true; }, 700);
    } else viewApplied = true;
  }, 300);

  /* the Installed base crumb behaves as the pill: installed-base view, framed on the country you work in */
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

  /* Territories joins the Installed base group, after Street leads */
  var subs = document.querySelectorAll('.rail .rr.sub');
  var lastSub = subs[subs.length-1];
  if(lastSub && !document.getElementById('rr-terr')){
    lastSub.insertAdjacentHTML('afterend',
      '<button class="rr sub" id="rr-terr" onclick="location.href=\'territories.html\'"><span class="rt">Territories</span></button>');
  }

  legendDraw();
})();
