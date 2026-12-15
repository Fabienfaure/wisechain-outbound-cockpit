/* Install base overlay · ASSA ABLOY 1k upload · 15 Dec 2026
   Loads after app.js/app2.js/app3.js. Layers ib_status pins, legend, cities and a toggle on top of the live code. */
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
    '</style>');

  S.showIB = true;

  window.ibList = function(){
    if(!S.showIB) return [];
    var q = S.q ? S.q.toLowerCase() : '';
    return S.buildings.filter(function(b){
      return b.ib_status && inCountry(b) && b.lat != null &&
        (!q || ((b.name||'')+' '+(b.address||'')+' '+(b.ib_customer||'')).toLowerCase().indexOf(q)>=0);
    });
  };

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

  /* inject the overlay rows into the pin pass only */
  var _renderPins = renderPins;
  renderPins = function(){
    var _tf = tabFiltered;
    tabFiltered = function(list){ return _tf(list).concat(ibList()); };
    try { _renderPins(); } finally { tabFiltered = _tf; }
  };

  /* toggle chip at the end of the category row */
  var _renderVerts = renderVerts;
  renderVerts = function(){
    _renderVerts();
    var el = document.getElementById('vchips');
    var n = S.buildings.filter(function(b){ return b.ib_status && inCountry(b); }).length;
    if(el && n) el.insertAdjacentHTML('beforeend',
      '<button class="chip '+(S.showIB?'active':'')+'" title="Uploaded install base · green in contract, amber off contract" '+
      'onclick="S.showIB=!S.showIB;render()">Install base <b>'+n+'</b></button>');
  };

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

  /* legend entries */
  var lg = document.querySelector('.legend');
  if(lg) lg.insertAdjacentHTML('beforeend',
    '<span class="li"><span class="dot" style="background:var(--wc-green-d25)"></span>In contract</span>'+
    '<span class="li"><span class="dot" style="background:var(--wc-yellow-d25)"></span>Off contract</span>');
})();
