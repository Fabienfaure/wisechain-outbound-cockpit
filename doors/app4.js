/* Install base overlay · ASSA ABLOY 1k upload · 15 Dec 2026
   Loads after app.js/app2.js/app3.js. Adds cities, install-base pins, map modes
   (Prospection, Install base, Presence) and the presence tint per territory. */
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
    '.pin.ibc{background:var(--wc-green-d25)!important;border-color:#fff!important}'+
    '.pin.ibo{background:var(--wc-yellow-d25)!important;border-color:#fff!important}'+
    '.mmode{border:1px solid #d5d9e0;background:#fff;color:var(--wc-text);border-radius:999px;'+
    'padding:4px 12px;font-family:var(--font-display);font-size:12px;font-weight:600;cursor:pointer}'+
    '.mmode.on{background:var(--wc-dark);border-color:var(--wc-dark);color:#fff}'+
    '</style>');

  /* three map modes: prospect = the scan funnel, ib = the uploaded install base,
     both = the presence view with the territory tint */
  S.mapMode = 'prospect';
  S.showIB = false;

  window.ibList = function(){
    if(!S.showIB) return [];
    var q = S.q ? S.q.toLowerCase() : '';
    var everywhere = S.mapMode === 'ib';
    return S.buildings.filter(function(b){
      return b.ib_status && (everywhere || inCountry(b)) && b.lat != null &&
        (!q || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q)>=0);
    });
  };

  /* the full install base: the main load returns the first 1000 buildings,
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

  /* overlay pins take the install-base colors */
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

  /* the pin pass follows the mode */
  var _renderPins = renderPins;
  renderPins = function(){
    var _tf = tabFiltered;
    if(S.mapMode==='ib') tabFiltered = function(){ return ibList(); };
    else if(S.mapMode==='both') tabFiltered = function(list){ return _tf(list).concat(ibList()); };
    try { _renderPins(); } finally { tabFiltered = _tf; }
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
      dot('var(--wc-blue)','Candidate')+dot('var(--wc-turq)','Confirmed')+
      dot('var(--wc-green-d25)','With contact')+dot('#9ca3af','Excluded')+dot('var(--wc-dark)','Chain');
    if(m==='ib') dots =
      dot('var(--wc-green-d25)','In contract')+dot('var(--wc-yellow-d25)','Off contract');
    if(m==='both') dots =
      dot('#009900','Strong presence')+dot('#f08e05','Mixed')+dot('#D93235','Open ground');
    lg.innerHTML = tab('prospect','Prospection')+tab('ib','Install base')+tab('both','Presence')+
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
      if(k) k.textContent = b.ib_status==='contract' ? 'Install base · in contract' : 'Install base · off contract · retarget';
    }
  };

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
