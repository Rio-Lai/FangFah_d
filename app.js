/* FangFah demo app — scripted UI on top of MapLibre. All data from data.js. */
(function () {
  'use strict';
  const D = window.FF_DATA;
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const fmtT = (n) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ''));
  const fmtB = (n) => (Math.round(n / 100) * 100).toLocaleString('en-US');
  const fmtM = (n) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1));
  const sig3 = (n) => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.abs(n) || 1)) - 2)); return (Math.round(n / k) * k).toLocaleString('en-US'); };
  const NAT = window.NATIONAL || { type: 'FeatureCollection', features: [], meta: { mwh_min: 0, mwh_max: 1 } };
  const provByCode = {}; NAT.features.forEach(f => { provByCode[f.properties.code] = f.properties; });
  const PROV_PRICE = { sugarcane: 900, rice: 1250, maize: 600, cassava: 500 };
  const PROV_ZOOM = 9.5;
  function provValue(pp) { const v = Object.keys(PROV_PRICE).reduce((a, k) => a + (pp.by_crop[k] || 0) * PROV_PRICE[k], 0); return { mid: v, lo: v * 0.7, hi: v * 1.3 }; }
  const byId = {}; D.plots.forEach(p => { byId[p.id] = p; });
  const OUR = byId[D.OUR_ID];
  const MAX_MWH = Math.max(...D.plots.map(p => p.mwh));

  // ---------- state ----------
  const INITIAL_STATUS = {}; D.plots.forEach(p => { INITIAL_STATUS[p.id] = p.status; });
  const INITIAL_THREADS = JSON.stringify(D.threads);
  const INITIAL_ACTIVITY = JSON.stringify(D.activity);
  const S = {
    view: 'satellite', base: 'satellite', selected: null,
    ov: { ndvi: false, residue: false, fire: false, crop: false, pickup: false },
    month: 11, step: 0, tab: 'groups', thread: 'takhli01',
    group: ['NS-014', 'NS-021'], groupDone: false,
    province: null, pulseIds: [], pulseUntil: 0, hullPulseUntil: 0, newActivity: 0
  };
  let threads = JSON.parse(INITIAL_THREADS);
  let activity = JSON.parse(INITIAL_ACTIVITY);

  const groupTonnes = () => S.group.reduce((a, id) => a + byId[id].tonnes, 0);
  const STATUS_LABEL = { estimated: 'Estimated', listed: 'Listed on LINE', grouped: 'Grouped · Takhli 01', accepted: 'Accepted · pickup booked' };

  // ---------- map ----------
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const POSITRON = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
  function satStyle() {
    return {
      version: 8,
      sources: { esri: { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: 'Esri, Maxar, Earthstar Geographics' } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#16201B' } },
        { id: 'esri', type: 'raster', source: 'esri', paint: { 'raster-fade-duration': 200 } }
      ]
    };
  }
  const map = new maplibregl.Map({
    container: 'map', style: satStyle(),
    bounds: D.views.thailand, fitBoundsOptions: { padding: 24 },
    attributionControl: { compact: true }, maxPitch: 70, dragRotate: true
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.getCanvas().addEventListener('contextmenu', (e) => e.preventDefault());
  window.__ffmap = map;

  // ---------- geojson builders ----------
  function plotsFC() {
    return {
      type: 'FeatureCollection',
      features: D.plots.map(p => ({
        type: 'Feature', id: p.num,
        properties: { id: p.id, crop: p.crop, status: p.status, mwh: p.mwh, ndvi: p.ndvi[S.month], rai: p.area_rai },
        geometry: { type: 'Polygon', coordinates: [p.coords] }
      }))
    };
  }
  const pointsFC = (arr) => ({ type: 'FeatureCollection', features: arr.map(o => ({ type: 'Feature', properties: { w: o.w, id: o.id || '', date: o.date || '' }, geometry: { type: 'Point', coordinates: o.c || o.coord } })) });
  const polyFC = (ring) => ({ type: 'FeatureCollection', features: ring ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }] : [] });
  const lineFC = (coords) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }] });

  function convexHull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [], upper = [];
    for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
    upper.pop(); lower.pop();
    return lower.concat(upper);
  }
  function hullRing() {
    const pts = []; S.group.forEach(id => byId[id].coords.forEach(c => pts.push(c)));
    const h = convexHull(pts);
    const cx = h.reduce((a, p) => a + p[0], 0) / h.length, cy = h.reduce((a, p) => a + p[1], 0) / h.length;
    const mLon = 111320 * Math.cos(cy * Math.PI / 180), mLat = 110574;
    const out = h.map(p => {
      const dx = (p[0] - cx) * mLon, dy = (p[1] - cy) * mLat, d = Math.hypot(dx, dy) || 1;
      return [p[0] + (dx / d) * 34 / mLon, p[1] + (dy / d) * 34 / mLat];
    });
    out.push(out[0]);
    return out;
  }
  function hullTop() {
    const r = hullRing(); let best = r[0];
    r.forEach(p => { if (p[1] > best[1]) best = p; });
    const cx = r.reduce((a, p) => a + p[0], 0) / r.length;
    return [cx, best[1]];
  }
  function fireCenter() { return (S.selected ? byId[S.selected] : OUR).centroid; }
  function fireCheck(plot) {
    const near = D.hotspots.filter(h => D.geo.distM(h.coord, plot.centroid) <= 500);
    if (!near.length) return { ok: true, text: 'No fire detected within 500 m since harvest ✓' };
    return { ok: false, text: `${near.length} hotspot within 500 m (${near[0].date}) · check before pickup` };
  }

  // ---------- layers ----------
  const has = (id) => !!map.getLayer(id);
  function addLayers() {
    const light = S.base === 'map';
    const cream = light ? '#1E2620' : '#F4F0E6';
    map.addSource('natl', { type: 'geojson', data: NAT });
    map.addSource('plots', { type: 'geojson', data: plotsFC() });
    map.addSource('residue', { type: 'geojson', data: pointsFC(D.residuePoints) });
    map.addSource('hull', { type: 'geojson', data: polyFC(hullRing()) });
    map.addSource('pickup', { type: 'geojson', data: polyFC(D.geo.circle(OUR.centroid, 5000, 128)) });
    map.addSource('buyerline', { type: 'geojson', data: lineFC([OUR.centroid, D.buyer.coord]) });
    map.addSource('firering', { type: 'geojson', data: polyFC(D.geo.circle(fireCenter(), 500, 96)) });
    map.addSource('hot', { type: 'geojson', data: pointsFC(D.hotspots.map(h => ({ coord: h.coord, w: 1, id: h.id, date: h.date }))) });

    const MN = NAT.meta.mwh_min, MX = NAT.meta.mwh_max;
    map.addLayer({ id: 'prov-fill', type: 'fill', source: 'natl', maxzoom: 11, paint: {
      'fill-color': ['interpolate', ['linear'], ['get', 'mwh_mid'], MN, '#2E4A36', MN + (MX - MN) * 0.35, '#6E8B4E', MN + (MX - MN) * 0.7, '#D9A845', MX, '#F2D58A'],
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, ['case', ['boolean', ['feature-state', 'hover'], false], 0.72, light ? 0.55 : 0.45], PROV_ZOOM, 0] } });
    map.addLayer({ id: 'prov-line', type: 'line', source: 'natl', maxzoom: 11, paint: { 'line-color': cream, 'line-width': 0.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 0.6, PROV_ZOOM + 0.5, 0] } });
    map.addLayer({ id: 'prov-sel', type: 'line', source: 'natl', maxzoom: 11, filter: ['==', ['get', 'code'], S.province || ''], paint: { 'line-color': '#D9A845', 'line-width': 2.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 1, PROV_ZOOM + 0.5, 0] } });
    map.addLayer({ id: 'pickup-fill', type: 'fill', source: 'pickup', layout: { visibility: 'none' }, paint: { 'fill-color': '#D9A845', 'fill-opacity': 0.06 } });
    map.addLayer({ id: 'pickup-line', type: 'line', source: 'pickup', layout: { visibility: 'none' }, paint: { 'line-color': '#D9A845', 'line-width': 2.2, 'line-dasharray': [3, 2] } });
    map.addLayer({ id: 'plots-fill', type: 'fill', source: 'plots', paint: {
      'fill-color': ['match', ['get', 'status'], 'listed', '#D9A845', 'grouped', '#D9A845', 'accepted', '#6E8B4E', light ? '#9C7A2C' : '#F4F0E6'],
      'fill-opacity': ['match', ['get', 'status'], 'estimated', light ? 0.12 : 0.15, 0.85],
      'fill-opacity-transition': { duration: 600 }, 'fill-color-transition': { duration: 600 }
    } });
    map.addLayer({ id: 'plots-crop', type: 'fill', source: 'plots', layout: { visibility: 'none' }, paint: {
      'fill-color': ['match', ['get', 'crop'], 'sugarcane', D.CROPS.sugarcane.color, 'rice', D.CROPS.rice.color, D.CROPS.maize.color], 'fill-opacity': 0.9 } });
    map.addLayer({ id: 'plots-ndvi', type: 'fill', source: 'plots', layout: { visibility: 'none' }, paint: {
      'fill-color': ['interpolate', ['linear'], ['get', 'ndvi'], 0.15, '#F4F0E6', 0.45, '#6E8B4E', 0.85, '#1F4A2A'], 'fill-opacity': 0.9,
      'fill-color-transition': { duration: 300 } } });
    map.addLayer({ id: 'residue-heat', type: 'heatmap', source: 'residue', layout: { visibility: 'none' }, paint: {
      'heatmap-weight': ['get', 'w'],
      'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 16, 1.1],
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 12, 5, 14, 12, 15, 22, 17, 70],
      'heatmap-opacity': 0.85,
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.2, 'rgba(156,122,44,0.4)', 0.5, 'rgba(217,168,69,0.7)', 0.8, 'rgba(240,214,150,0.85)', 1, 'rgba(255,246,218,0.95)'] } });
    map.addLayer({ id: 'plots-line', type: 'line', source: 'plots', paint: {
      'line-color': ['match', ['get', 'status'], 'listed', '#F6DFA0', 'grouped', '#FFF1C9', 'accepted', '#B5CF92', cream],
      'line-opacity': ['match', ['get', 'status'], 'estimated', 0.6, 0.95],
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.4, 15, 1.4, 17, 2.2] } });
    map.addLayer({ id: 'plots-pulse', type: 'line', source: 'plots', filter: ['in', ['get', 'id'], ['literal', []]], paint: { 'line-color': '#FFE29A', 'line-width': 5, 'line-blur': 2, 'line-opacity': 0 } });
    map.addLayer({ id: 'hull-fill', type: 'fill', source: 'hull', paint: { 'fill-color': '#D9A845', 'fill-opacity': 0.07 } });
    map.addLayer({ id: 'hull-line', type: 'line', source: 'hull', layout: { 'line-join': 'round' }, paint: { 'line-color': cream, 'line-width': 2, 'line-dasharray': [2, 1.5], 'line-opacity': 0.95 } });
    map.addLayer({ id: 'sel-glow', type: 'line', source: 'plots', filter: ['==', ['get', 'id'], S.selected || ''], paint: { 'line-color': '#D9A845', 'line-width': 12, 'line-blur': 7, 'line-opacity': 0.6 } });
    map.addLayer({ id: 'sel-line', type: 'line', source: 'plots', filter: ['==', ['get', 'id'], S.selected || ''], paint: { 'line-color': '#FFE7A6', 'line-width': 2.6 } });
    map.addLayer({ id: 'buyer-line', type: 'line', source: 'buyerline', layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': '#D9A845', 'line-width': 3, 'line-dasharray': [0.1, 2] } });
    map.addLayer({ id: 'fire-ring-fill', type: 'fill', source: 'firering', layout: { visibility: 'none' }, paint: { 'fill-color': '#C8553D', 'fill-opacity': 0.05 } });
    map.addLayer({ id: 'fire-ring-line', type: 'line', source: 'firering', layout: { visibility: 'none' }, paint: { 'line-color': cream, 'line-width': 1.6, 'line-dasharray': [2, 2], 'line-opacity': 0.9 } });
    map.addLayer({ id: 'hot-glow', type: 'circle', source: 'hot', layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 8, 15, 20], 'circle-color': '#C8553D', 'circle-opacity': 0.3, 'circle-blur': 0.8 } });
    map.addLayer({ id: 'hot', type: 'circle', source: 'hot', layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 15, 6], 'circle-color': '#C8553D', 'circle-stroke-color': '#FFF', 'circle-stroke-width': 1.5 } });
    map.addLayer({ id: 'plots-3d', type: 'fill-extrusion', source: 'plots', layout: { visibility: 'none' }, paint: {
      'fill-extrusion-height': ['interpolate', ['linear'], ['get', 'mwh'], 0, 0, MAX_MWH, 300],
      'fill-extrusion-base': 0,
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'mwh'], 0, '#5C4A1E', MAX_MWH * 0.25, '#9C7A2C', MAX_MWH * 0.6, '#D9A845', MAX_MWH, '#F6E3A8'],
      'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } });
    applyLayers();
  }
  map.on('style.load', addLayers);

  function vis(id, on) { if (has(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }
  function applyLayers() {
    if (!has('plots-fill')) return;
    const e = S.view === 'energy';
    vis('plots-3d', e);
    vis('plots-fill', !e); vis('hull-fill', !e);
    vis('plots-ndvi', S.ov.ndvi && !e);
    vis('plots-crop', S.ov.crop && !e);
    vis('residue-heat', S.ov.residue);
    ['hot', 'hot-glow', 'fire-ring-fill', 'fire-ring-line'].forEach(id => vis(id, S.ov.fire));
    ['pickup-fill', 'pickup-line', 'buyer-line'].forEach(id => vis(id, S.ov.pickup));
    if (has('esri')) {
      map.setPaintProperty('esri', 'raster-brightness-max', e ? 0.55 : 1);
      map.setPaintProperty('esri', 'raster-saturation', e ? -0.35 : 0);
    }
    if (has('prov-sel')) map.setFilter('prov-sel', ['==', ['get', 'code'], S.province || '']);
    map.setFilter('sel-glow', ['==', ['get', 'id'], S.selected || '']);
    map.setFilter('sel-line', ['==', ['get', 'id'], S.selected || '']);
    map.setPaintProperty('hull-line', 'line-color', S.groupDone ? '#B5CF92' : (S.base === 'map' ? '#1E2620' : '#F4F0E6'));
    map.setPaintProperty('hull-fill', 'fill-color', S.groupDone ? '#6E8B4E' : '#D9A845');
    updateMarkers(); renderLegend(); renderMiniBar(); renderBadge();
  }
  function refreshPlots() { if (map.getSource('plots')) map.getSource('plots').setData(plotsFC()); }
  function refreshHull() { if (map.getSource('hull')) map.getSource('hull').setData(polyFC(hullRing())); groupPill.setLngLat(hullTop()); }
  function refreshFireRing() { if (map.getSource('firering')) map.getSource('firering').setData(polyFC(D.geo.circle(fireCenter(), 500, 96))); }

  // ---------- markers ----------
  const groupPillEl = el('div', 'm-pill');
  const groupPill = new maplibregl.Marker({ element: groupPillEl, anchor: 'bottom', offset: [0, -6] }).setLngLat(hullTop()).addTo(map);
  const pilotEl = el('div', 'm-pilot', '<i></i>Detailed mapping · pilot');
  pilotEl.style.cursor = 'pointer'; pilotEl.addEventListener('click', flyToMyPlot);
  const pilot = new maplibregl.Marker({ element: pilotEl, anchor: 'top', offset: [0, 6] }).setLngLat(D.takhli).addTo(map);
  const meEl = el('div', 'm-me', 'MY PLOT · NS-014');
  const meMarker = new maplibregl.Marker({ element: meEl, anchor: 'bottom', offset: [0, -20] }).setLngLat(OUR.centroid).addTo(map);
  const buyerEl = el('div', 'm-buyer', '<i>฿</i>' + D.buyer.name);
  const buyerMarker = new maplibregl.Marker({ element: buyerEl, anchor: 'left', offset: [-12, 0] }).setLngLat(D.buyer.coord).addTo(map);
  let checkMarkers = [];
  function updateMarkers() {
    const z = map.getZoom();
    const t = groupTonnes();
    groupPillEl.innerHTML = `Takhli 01 · <b>≈${fmt(t)} t</b>${S.groupDone ? ' · confirmed ✓' : ''}`;
    groupPillEl.classList.toggle('ok', S.groupDone);
    groupPillEl.style.display = z >= 12.6 ? '' : 'none';
    pilotEl.style.display = z < 10.5 ? '' : 'none';
    meEl.style.display = (z >= 14 && S.view !== 'energy') ? '' : 'none';
    buyerEl.style.display = S.ov.pickup ? '' : 'none';
    checkMarkers.forEach(m => { m.getElement().style.display = z >= 13.5 ? '' : 'none'; });
    $('#caption').classList.toggle('hide', z >= 8.5 || !!S.selected || !!S.province);
  }
  map.on('zoom', updateMarkers);
  function setChecks(on) {
    checkMarkers.forEach(m => m.remove()); checkMarkers = [];
    if (!on) return;
    S.group.forEach((id, i) => {
      setTimeout(() => {
        const m = new maplibregl.Marker({ element: el('div', 'm-check', '✓'), anchor: 'center' }).setLngLat(byId[id].centroid).addTo(map);
        checkMarkers.push(m); updateMarkers();
      }, i * 220);
    });
  }

  // ---------- animation loop ----------
  function tick(t) {
    if (has('sel-glow') && S.selected) {
      const k = (Math.sin(t / 380) + 1) / 2;
      map.setPaintProperty('sel-glow', 'line-opacity', 0.35 + 0.45 * k);
      map.setPaintProperty('sel-glow', 'line-width', 9 + 7 * k);
    }
    if (has('plots-pulse')) {
      const now = performance.now();
      if (now < S.pulseUntil) map.setPaintProperty('plots-pulse', 'line-opacity', 0.25 + 0.75 * ((Math.sin(t / 160) + 1) / 2));
      else if (S.pulseIds.length) { S.pulseIds = []; map.setPaintProperty('plots-pulse', 'line-opacity', 0); }
      if (has('hull-line')) {
        if (now < S.hullPulseUntil) map.setPaintProperty('hull-line', 'line-width', 2 + 3 * ((Math.sin(t / 150) + 1) / 2));
        else map.setPaintProperty('hull-line', 'line-width', 2);
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  function pulse(ids, ms) {
    S.pulseIds = ids; S.pulseUntil = performance.now() + (ms || 4000);
    if (has('plots-pulse')) map.setFilter('plots-pulse', ['in', ['get', 'id'], ['literal', ids]]);
  }

  // ---------- camera ----------
  function flyToMyPlot() {
    closeMenus();
    if (S.view === 'map') { /* keep */ }
    const pitch = S.view === 'energy' ? 60 : 55;
    map.flyTo({ center: OUR.centroid, zoom: 15.1, pitch, bearing: -20, duration: 4200, curve: 1.6, speed: 0.6, essential: true, padding: { top: 40, bottom: 60, left: 20, right: 20 } });
    map.once('moveend', () => { selectPlot(OUR.id); pulse([OUR.id], 2600); });
  }
  function flyThailand() { closeMenus(); map.fitBounds(D.views.thailand, { padding: 24, pitch: 0, bearing: 0, duration: 2600 }); }
  function flyNakhonSawan() { closeMenus(); map.flyTo({ center: D.views.nakhonSawan.center, zoom: D.views.nakhonSawan.zoom, pitch: 20, bearing: 0, duration: 2800, essential: true }); }

  // ---------- views ----------
  const VIEWS = ['satellite', 'map', 'energy'];
  function setView(v) {
    const base = v === 'map' ? 'map' : 'satellite';
    S.view = v;
    document.querySelectorAll('#viewChips .chip').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    if (base !== S.base) { S.base = base; map.setStyle(base === 'map' ? POSITRON : satStyle(), { diff: false }); }
    else applyLayers();
    if (v === 'energy') {
      if (map.getZoom() < 12) map.flyTo({ center: OUR.centroid, zoom: 14.6, pitch: 60, bearing: -28, duration: 3200, essential: true });
      else map.easeTo({ pitch: 60, bearing: map.getBearing() - 12, duration: 1200 });
    }
  }

  // ---------- selection & card ----------
  function selectPlot(id) {
    S.selected = id; S.province = null;
    refreshFireRing();
    applyLayers();
    renderCard();
    $('#cardScroll').scrollTop = 0;
    renderChips();
  }
  function selectProvince(code) {
    S.province = code; S.selected = null;
    applyLayers(); renderCard(); renderChips();
    $('#cardScroll').scrollTop = 0;
  }
  function overlayToggle(k) {
    S.ov[k] = !S.ov[k];
    applyLayers(); renderCard();
    if (!S.ov[k]) return;
    const z = map.getZoom();
    if (k === 'pickup') {
      const c = [(OUR.centroid[0] + D.buyer.coord[0]) / 2, (OUR.centroid[1] + D.buyer.coord[1]) / 2];
      map.easeTo({ center: c, zoom: 11.6, pitch: 30, duration: 1800 });
    } else if (k === 'fire' && z > 14.4) {
      map.easeTo({ center: fireCenter(), zoom: 13.9, duration: 1400 });
    } else if ((k === 'residue' || k === 'ndvi' || k === 'crop') && z < 13) {
      map.easeTo({ center: fireCenter(), zoom: 14.8, pitch: 45, duration: 1600 });
    }
  }
  const OVS = [
    ['ndvi', 'NDVI heat', '#6E8B4E'], ['residue', 'Residue heat', '#D9A845'], ['fire', 'Fire check', '#C8553D'],
    ['crop', 'Crop type', '#8FA45A'], ['pickup', 'Pickup radius', '#9C7A2C']
  ];
  const MINI = { ndvi: 'NDVI', residue: 'Residue', fire: 'Fire', crop: 'Crop', pickup: 'Pickup' };

  function sparkSVG(p) {
    const W = 300, H = 56, x = (i) => 10 + i * ((W - 20) / 11), y = (v) => 46 - v * 44;
    const pts = p.ndvi.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const area = `10,46 ${pts} ${W - 10},46`;
    const hIdx = p.crop === 'sugarcane' ? 1 : p.crop === 'rice' ? 5 : 9;
    const hx = x(hIdx);
    const cx = x(S.month), cy = y(p.ndvi[S.month]);
    const labels = [0, 3, 6, 9, 11].map(i => `<text x="${x(i)}" y="56" font-size="8" fill="#5F665E" text-anchor="middle">${D.MONTHS_SHORT[i]}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <polygon points="${area}" fill="rgba(110,139,78,.18)"/>
      <polyline points="${pts}" fill="none" stroke="#4D6B33" stroke-width="2" stroke-linejoin="round"/>
      <line x1="${hx}" y1="2" x2="${hx}" y2="46" stroke="#9C7A2C" stroke-width="1.2" stroke-dasharray="3 2"/>
      <text x="${hx + 4}" y="9" font-size="8.5" fill="#9C7A2C" font-weight="600">harvest ${p.harvestSat}</text>
      <circle cx="${cx}" cy="${cy}" r="4" fill="#D9A845" stroke="#1E2620" stroke-width="1.2"/>
      ${labels}</svg>`;
  }

  function renderCard() {
    const c = $('#card');
    if (!S.selected && S.province) { c.innerHTML = provinceCard(provByCode[S.province]);
      const b = c.querySelector('[data-act="myplot"]'); if (b) b.onclick = flyToMyPlot;
      const a = c.querySelector('[data-act="askprov"]'); if (a) a.onclick = () => ckAsk(PROV_Q);
      return; }
    if (!S.selected) { c.innerHTML = introCard(); return; }
    const p = byId[S.selected], crop = D.CROPS[p.crop], ours = p.id === OUR.id;
    const inGroup = S.group.includes(p.id);
    const fc = fireCheck(p);
    const t = groupTonnes();
    const grp = inGroup ? `<div class="grp"><b>Pickup group · Takhli 01</b> · ${S.group.length} farms · ≈${fmt(t)} t<br>
      <span style="color:#5F665E">Within 5 km · harvest within 7 days · ${S.step >= 4 ? 'pickup confirmed Thu 14 Jan ✓' : S.step >= 3 ? 'buyer offer 900 ฿/t' : 'waiting for a buyer'}</span></div>` : '';
    c.innerHTML = `<div class="card">
      <div class="c-kicker">${ours ? 'My farm plot' : 'Farm plot'} · Takhli, Nakhon Sawan</div>
      <div class="c-title">Plot ${p.id} · ${p.owner}'s farm</div>
      <div class="c-crop">${crop.label} · ${p.conf}% confidence (NDVI pattern)</div>
      <div class="c-row"><span class="c-area">${p.area_rai} rai</span><span style="color:#5F665E">(${(p.area_rai * 0.16).toFixed(1)} ha)</span>
        <span class="pill ${p.status}">${STATUS_LABEL[p.status]}</span></div>
      <div class="est">
        <div class="est-k">Estimate · ${crop.residue}</div>
        <div class="est-big">≈${fmtT(p.tLo)}–${fmtT(p.tHi)} t</div>
        <div class="est-sub">≈${fmtM(p.mwh)} MWh electricity · ≈${fmtB(p.bahtLo)}–${fmtB(p.bahtHi)} ฿</div>
        <div class="est-f">${p.area_rai} rai × ${crop.factor} t/rai × 50% = ${fmtT(p.tonnes)} t · × ${fmt(crop.price)} ฿/t</div>
      </div>
      <div class="kv">
        <div class="k">Harvest</div><div>${p.harvestDeclared !== '—' ? p.harvestDeclared + ' (declared) · ' : ''}${p.harvestSat} (satellite)</div>
        <div class="k">Owner</div><div>${p.owner}${ours ? ' (you)' : ''} · via LINE</div>
      </div>
      ${grp}
      <div class="spark">
        <div class="spark-head"><span>NDVI · last 12 months</span><span><b>${D.MONTHS[S.month]}</b> · ${p.ndvi[S.month].toFixed(2)}</span></div>
        ${sparkSVG(p)}
        <input class="slider" id="monthSlider" type="range" min="0" max="11" step="1" value="${S.month}" aria-label="NDVI month">
      </div>
      <div class="ov-k">Map overlays</div>
      <div class="ovs">${OVS.map(([k, l, col]) => `<button class="ov ${S.ov[k] ? 'on' : ''}" data-ov="${k}"><span class="sw" style="background:${col}"></span>${l}</button>`).join('')}</div>
      <div class="fire-badge ${fc.ok ? '' : 'bad'}">${fc.ok ? '🛰 ' : '🔥 '}${fc.text}</div>
      <div class="c-btns">
        ${ours ? '<button class="pri" data-act="chat">Open group chat</button><button data-act="ask">Ask Clicky</button>'
               : '<button class="pri" data-act="ask">Ask Clicky about this plot</button><button data-act="zoom">Zoom to plot</button>'}
      </div>
      <div class="c-foot">Estimate from plot area × Thai residue factors · ±30% · demo data</div>
    </div>`;
    c.querySelectorAll('[data-ov]').forEach(b => b.addEventListener('click', () => overlayToggle(b.dataset.ov)));
    const sl = c.querySelector('#monthSlider');
    sl.addEventListener('input', () => {
      S.month = +sl.value;
      if (!S.ov.ndvi) { S.ov.ndvi = true; applyLayers(); c.querySelector('[data-ov="ndvi"]').classList.add('on'); }
      refreshPlots();
      c.querySelector('.spark-head').innerHTML = `<span>NDVI · last 12 months</span><span><b>${D.MONTHS[S.month]}</b> · ${p.ndvi[S.month].toFixed(2)}</span>`;
      c.querySelector('.spark svg').outerHTML = sparkSVG(p);
      renderLegend();
    });
    sl.addEventListener('change', () => renderCard());
    c.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'chat') { setTab('groups'); openThread('takhli01'); }
      if (a === 'ask') askAboutPlot(p.id);
      if (a === 'zoom') map.flyTo({ center: p.centroid, zoom: 15.6, duration: 1800 });
    }));
  }
  function provinceCard(pp) {
    const v = provValue(pp), tot = Object.keys(PROV_PRICE).reduce((a, k) => a + (pp.by_crop[k] || 0), 0);
    const maxC = Math.max(...Object.keys(PROV_PRICE).map(k => pp.by_crop[k] || 0));
    const crops = Object.keys(PROV_PRICE).map(k => `<div class="bar-row"><span>${k[0].toUpperCase() + k.slice(1)} · ${sig3(pp.by_crop[k] || 0)} t</span><div class="bar" style="width:${Math.max(3, Math.round((pp.by_crop[k] || 0) / maxC * 100))}%"></div></div>`).join('');
    return `<div class="card">
      <div class="c-kicker">Province estimate · ${pp.code}</div>
      <div class="c-title">${pp.name}</div>
      ${pp.detailed ? '<div class="c-row"><span class="pill listed">● Detailed mapping · pilot</span></div>' : ''}
      <div class="est"><div class="est-k">Estimated crop residue</div>
        <div class="est-big">≈${sig3(pp.est_tonnes.low)}–${sig3(pp.est_tonnes.high)} t</div>
        <div class="est-f">mid ≈${sig3(pp.est_tonnes.mid)} t per dry season</div></div>
      <div class="kv" style="grid-template-columns:130px 1fr">
        <div class="k">Electricity potential</div><div>≈${sig3(pp.est_mwh.low)}–${sig3(pp.est_mwh.high)} MWh</div>
        <div class="k">Indicative value</div><div>≈฿${sig3(v.lo)}–${sig3(v.hi)}</div>
        <div class="k">Hotspots last season</div><div>${fmt(pp.hotspots_last_season)}</div>
      </div>
      <div class="ov-k">Crop mix · ${sig3(tot)} t</div>
      <div class="bars" style="margin-top:0">${crops}</div>
      <div class="c-btns">${pp.detailed ? '<button class="pri" data-act="myplot">📍 Open my farm plot</button>' : '<button disabled style="opacity:.7;cursor:default">Plot-level mapping not available yet</button>'}<button data-act="askprov">Ask Clicky</button></div>
      <div class="c-foot">Indicative estimate from crop area × residue factors · SAMPLE</div>
    </div>`;
  }
  function introCard() {
    return `<div class="card intro">
      <div class="c-kicker">Thailand overview</div>
      <div class="c-title">Estimated crop residue (sample)</div>
      <div class="c-crop" style="color:#1E2620;margin-top:6px">Every dry season, cane leaves and rice straw are burned because collecting them costs about what buyers pay. FangFah estimates each plot from satellite data and pools neighbouring farms into one shared pickup.</div>
      <div class="bars">${D.provinces.slice().sort((a, b) => b.w - a.w).map(p => `<div class="bar-row"><span>${p.name}</span><div class="bar" style="width:${Math.round(p.w * 100)}%"></div></div>`).join('')}</div>
      <div class="hint-line">Detailed plot mapping is live in the Takhli pilot. Press <b>📍 My farm plot</b> to fly to Somchai's farm.</div>
      <div class="c-foot">Province shading is illustrative sample data · relative, not survey figures</div>
    </div>`;
  }

  // ---------- mini toolbar, legend, badge ----------
  function renderMiniBar() {
    const mb = $('#miniBar');
    if (!S.selected) { mb.hidden = true; return; }
    mb.hidden = false;
    mb.innerHTML = `<span class="mb-id">${S.selected}</span>` + OVS.map(([k]) => `<button class="mb ${S.ov[k] ? 'on' : ''}" data-ov="${k}">${MINI[k]}</button>`).join('');
    mb.querySelectorAll('[data-ov]').forEach(b => b.addEventListener('click', () => overlayToggle(b.dataset.ov)));
  }
  function renderBadge() {
    const b = $('#mapBadge');
    if (!S.ov.fire) { b.hidden = true; return; }
    const fc = fireCheck(S.selected ? byId[S.selected] : OUR);
    b.hidden = false; b.className = 'map-badge' + (fc.ok ? '' : ' bad');
    b.textContent = (S.selected || OUR.id) + ' · ' + fc.text;
  }
  function renderLegend() {
    const z = map.getZoom(), L = $('#legend'), secs = [];
    const sw = (c, extra) => `<span class="lg-sw" style="background:${c};${extra || ''}"></span>`;
    if (z < 10) {
      secs.push(`<div class="lg-sec"><div class="lg-k">Province electricity potential (sample)</div><div class="lg-ramp" style="background:linear-gradient(90deg,#2E4A36,#6E8B4E,#D9A845,#F2D58A)"></div><div class="lg-ends"><span>≈${sig3(NAT.meta.mwh_min)}</span><span>≈${sig3(NAT.meta.mwh_max)} MWh</span></div><div class="lg-ends" style="margin-top:3px">Click a province for details</div></div>`);
    } else {
      if (S.view === 'energy') secs.push(`<div class="lg-sec"><div class="lg-k">3D energy · height = MWh</div><div class="lg-ramp" style="background:linear-gradient(90deg,#5C4A1E,#9C7A2C,#D9A845,#F6E3A8)"></div><div class="lg-ends"><span>0</span><span>≈${fmt(MAX_MWH)} MWh</span></div></div>`);
      secs.push(`<div class="lg-sec"><div class="lg-k">Plot status</div>
        <div class="lg-i">${sw('rgba(244,240,230,.18)', 'border:1px solid rgba(244,240,230,.7)')}Estimated (satellite)</div>
        <div class="lg-i">${sw('#D9A845')}Listed on LINE</div>
        <div class="lg-i">${sw('#D9A845', 'outline:1.5px dashed #F4F0E6;outline-offset:1px')}Pickup group</div>
        <div class="lg-i">${sw('#6E8B4E')}Accepted by buyer</div></div>`);
    }
    if (S.ov.ndvi) secs.push(`<div class="lg-sec"><div class="lg-k">NDVI · ${D.MONTHS[S.month]}</div><div class="lg-ramp" style="background:linear-gradient(90deg,#F4F0E6,#6E8B4E,#1F4A2A)"></div><div class="lg-ends"><span>0.15 bare</span><span>0.85 green</span></div></div>`);
    if (S.ov.residue) secs.push(`<div class="lg-sec"><div class="lg-k">Residue heat · t/rai</div><div class="lg-ramp" style="background:linear-gradient(90deg,rgba(156,122,44,.4),#D9A845,#FFF6DA)"></div><div class="lg-ends"><span>0.2 rice</span><span>1.2 cane</span></div></div>`);
    if (S.ov.crop) secs.push(`<div class="lg-sec"><div class="lg-k">Crop type</div>${['sugarcane', 'rice', 'maize'].map(k => `<div class="lg-i">${sw(D.CROPS[k].color)}${D.CROPS[k].label}</div>`).join('')}</div>`);
    if (S.ov.fire) secs.push(`<div class="lg-sec"><div class="lg-k">Fire check</div><div class="lg-i"><span class="lg-sw" style="background:#C8553D;border-radius:50%;width:10px;height:10px;border:1.5px solid #fff"></span>Hotspot (FIRMS-style, demo)</div><div class="lg-i">${sw('transparent', 'border:1.5px dashed #F4F0E6;border-radius:50%;width:12px;height:12px')}500 m check ring</div></div>`);
    if (S.ov.pickup) secs.push(`<div class="lg-sec"><div class="lg-k">Pickup</div><div class="lg-i">${sw('transparent', 'border:2px dashed #D9A845;border-radius:50%;width:12px;height:12px')}5 km pooling radius</div><div class="lg-i">${sw('transparent', 'border-top:3px dotted #D9A845;height:0')}Route to demo buyer</div></div>`);
    L.innerHTML = secs.join('');
  }
  map.on('zoomend', renderLegend);

  // ---------- hover, click, context menu ----------
  const tip = $('#tooltip');
  const hoverLayers = () => (S.view === 'energy' ? ['plots-3d'] : ['plots-fill']).filter(has);
  let hoverProv = null;
  function setHoverProv(id) {
    if (hoverProv === id) return;
    if (hoverProv != null && map.getSource('natl')) map.setFeatureState({ source: 'natl', id: hoverProv }, { hover: false });
    hoverProv = id;
    if (id != null && map.getSource('natl')) map.setFeatureState({ source: 'natl', id }, { hover: true });
  }
  const provAt = (pt) => (map.getZoom() < PROV_ZOOM && has('prov-fill')) ? map.queryRenderedFeatures(pt, { layers: ['prov-fill'] })[0] : null;
  map.on('mousemove', (e) => {
    const pf = provAt(e.point);
    setHoverProv(pf ? pf.id : null);
    if (pf) {
      const pp = provByCode[pf.properties.code];
      map.getCanvas().style.cursor = 'pointer';
      tip.innerHTML = `<b>${pp.name}</b> · ≈${sig3(pp.est_tonnes.low)}–${sig3(pp.est_tonnes.high)} t${pp.detailed ? '<br><span class="tt-s">Detailed mapping · pilot</span>' : ''}`;
      tip.hidden = false;
      const W0 = $('#mapwrap').clientWidth;
      tip.style.left = (e.point.x + 14 + 220 > W0 ? e.point.x - 234 : e.point.x + 14) + 'px'; tip.style.top = (e.point.y + 14) + 'px';
      return;
    }
    const f = map.queryRenderedFeatures(e.point, { layers: hoverLayers() })[0];
    if (!f || map.getZoom() < 12) { tip.hidden = true; map.getCanvas().style.cursor = ''; return; }
    const p = byId[f.properties.id];
    map.getCanvas().style.cursor = 'pointer';
    tip.innerHTML = `<b>${p.id}</b> · ${D.CROPS[p.crop].label} · ${p.area_rai} rai<br><span class="tt-s">${STATUS_LABEL[p.status]} · ≈${fmtT(p.tLo)}–${fmtT(p.tHi)} t</span>`;
    tip.hidden = false;
    const W = $('#mapwrap').clientWidth;
    const x = e.point.x + 14 + 220 > W ? e.point.x - 234 : e.point.x + 14;
    tip.style.left = x + 'px'; tip.style.top = (e.point.y + 14) + 'px';
  });
  map.on('mouseout', () => { tip.hidden = true; setHoverProv(null); });
  map.on('click', (e) => {
    closeMenus();
    const pf = provAt(e.point);
    if (pf) { selectProvince(pf.properties.code); return; }
    const f = map.queryRenderedFeatures(e.point, { layers: hoverLayers() })[0];
    if (f && map.getZoom() >= 11) selectPlot(f.properties.id);
  });
  let ctxPlot = null;
  map.on('contextmenu', (e) => {
    const pf = provAt(e.point);
    if (pf) {
      const code = pf.properties.code, m = $('#ctxMenu');
      m.innerHTML = `<div class="ctx-title">${provByCode[code].name} · ${code}</div><button data-c="ask">✦ Ask Clicky about this province</button><button data-c="open">Open province details</button>`;
      m.hidden = false; tip.hidden = true;
      const W = $('#mapwrap').clientWidth, H = $('#mapwrap').clientHeight;
      m.style.left = Math.min(e.point.x, W - 230) + 'px'; m.style.top = Math.min(e.point.y, H - 100) + 'px';
      m.querySelector('[data-c="ask"]').onclick = () => { closeMenus(); selectProvince(code); ckAsk(PROV_Q); };
      m.querySelector('[data-c="open"]').onclick = () => { closeMenus(); selectProvince(code); };
      return;
    }
    const f = map.queryRenderedFeatures(e.point, { layers: hoverLayers() })[0];
    if (!f) { closeMenus(); return; }
    ctxPlot = f.properties.id;
    const m = $('#ctxMenu');
    m.innerHTML = `<div class="ctx-title">Plot ${ctxPlot}</div><button data-c="ask">✦ Ask Clicky about this plot</button><button data-c="open">Open plot details</button>`;
    m.hidden = false; tip.hidden = true;
    const W = $('#mapwrap').clientWidth, H = $('#mapwrap').clientHeight;
    m.style.left = Math.min(e.point.x, W - 210) + 'px'; m.style.top = Math.min(e.point.y, H - 100) + 'px';
    m.querySelector('[data-c="ask"]').onclick = () => { closeMenus(); askAboutPlot(ctxPlot); };
    m.querySelector('[data-c="open"]').onclick = () => { closeMenus(); selectPlot(ctxPlot); };
  });
  function closeMenus() { $('#ctxMenu').hidden = true; $('#help').hidden = true; }

  // ---------- Clicky ----------
  const ck = D.clicky;
  const ckMsgs = $('#ckMsgs');
  let typingTimer = null, finishTyping = null;
  function ckCtx(plot) {
    const c = D.CROPS[plot.crop];
    const fc = fireCheck(plot);
    return {
      plot, step: S.step, cropLabel: c.label, cropWhy: ck.cropWhy[plot.crop], residue: c.residue, price: fmt(c.price),
      t: fmtT(plot.tonnes) + ' t', tRange: `${fmtT(plot.tLo)}–${fmtT(plot.tHi)} t`, baht: fmt(plot.baht) + ' ฿', bahtRange: `${fmtB(plot.bahtLo)}–${fmtB(plot.bahtHi)} ฿`,
      mwh: fmtM(plot.mwh) + ' MWh', group: { farms: S.group.length, tonnes: Math.round(groupTonnes()) },
      fireText: (fc.ok ? `Plot ${plot.id}: no fire detected within 500 m since harvest.` : `Plot ${plot.id}: ${fc.text}.`)
    };
  }
  function ckScroll() { ckMsgs.scrollTop = ckMsgs.scrollHeight; }
  function ckUser(text) { ckMsgs.appendChild(el('div', 'ck-u', escapeHTML(text))); ckScroll(); }
  function ckAnswer(text) {
    if (finishTyping) finishTyping();
    const typing = el('div', 'ck-a', '<span class="typing"><i></i><i></i><i></i></span>');
    ckMsgs.appendChild(typing); ckScroll();
    setTimeout(() => {
      const words = text.split(' ');
      typing.innerHTML = '<span class="ck-text"></span>';
      const span = typing.querySelector('.ck-text');
      let i = 0;
      const done = () => { clearInterval(typingTimer); typingTimer = null; finishTyping = null; span.textContent = text; if (!typing.querySelector('.ck-tag')) typing.appendChild(el('div', 'ck-tag', 'demo · scripted')); ckScroll(); };
      finishTyping = done;
      typingTimer = setInterval(() => {
        i++; span.textContent = words.slice(0, i).join(' ');
        ckScroll();
        if (i >= words.length) done();
      }, 26);
    }, 800);
  }
  const PROV_Q = "What's this province worth?";
  function provAnswer(pp) {
    const v = provValue(pp);
    const top = Object.keys(PROV_PRICE).sort((a, b) => (pp.by_crop[b] || 0) - (pp.by_crop[a] || 0));
    return `${pp.name} has roughly ${sig3(pp.est_tonnes.low)}–${sig3(pp.est_tonnes.high)} t of crop residue each dry season, mostly ${top[0]} and ${top[1]}. At typical buyer prices (cane 900, rice 1,250, maize 600, cassava 500 ฿/t) that is about ฿${sig3(v.lo)}–${sig3(v.hi)}, or ≈${sig3(pp.est_mwh.low)}–${sig3(pp.est_mwh.high)} MWh of electricity. Last season had ${fmt(pp.hotspots_last_season)} fire hotspots. ${pp.detailed ? 'This is our pilot province, so you can zoom in to individual farm plots around Takhli.' : 'Plot-level mapping is not available here yet; this is a province-level sample estimate.'}`;
  }
  function ckAsk(question, plotId) {
    if (S.province && !plotId && !S.selected && (question === PROV_Q || /province|worth|value|money|baht|price|ราคา/i.test(question))) {
      ckUser(question); ckAnswer(provAnswer(provByCode[S.province])); return;
    }
    const plot = byId[plotId || S.selected || OUR.id];
    const q = question.toLowerCase();
    let key = null;
    const chipIdx = ck.chips.indexOf(question);
    if (chipIdx >= 0) key = ['crop', 'worth', 'group', 'harvest'][chipIdx];
    if (!key) for (const [k, words] of ck.keywords) { if (words.some(w => q.includes(w))) { key = k; break; } }
    ckUser(question);
    ckAnswer((ck.answers[key] || ck.answers.fallback)(ckCtx(plot)));
  }
  function askAboutPlot(id) {
    const p = byId[id];
    if (S.selected !== id) selectPlot(id);
    ckUser(`Tell me about plot ${id}`);
    const x = ckCtx(p);
    const statusLine = {
      estimated: 'It is not listed yet, so this is a satellite estimate only.',
      listed: 'The owner has listed it on LINE and it is waiting to join a pickup group.',
      grouped: `It is in pickup group Takhli 01 (${x.group.farms} farms, ≈${x.group.tonnes} t).`,
      accepted: 'A buyer has accepted it and the pickup is booked.'
    }[p.status];
    const intro = id === OUR.id ? 'This is your plot, NS-014.' : `Plot ${id} belongs to ${p.owner}.`;
    ckAnswer(`${intro} It is ${x.cropLabel.toLowerCase()} (${p.conf}% confidence), ${p.area_rai} rai, with about ${x.t} of ${x.residue} (likely ${x.tRange}), worth about ${x.baht} and ≈${x.mwh}. ${statusLine} ${fireCheck(p).ok ? 'No fire detected within 500 m since harvest.' : 'There is a hotspot within 500 m, so the buyer will want a photo check.'}`);
  }
  function renderChips() {
    const box = $('#ckChips'); box.innerHTML = '';
    const chips = (S.province && !S.selected) ? [PROV_Q, ck.chips[2]] : ck.chips;
    chips.forEach(q => { const b = el('button', 'ck-chip', q); b.onclick = () => ckAsk(q); box.appendChild(b); });
  }
  $('#ckForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#ckInput').value.trim(); if (!v) return; $('#ckInput').value = ''; ckAsk(v); });
  function escapeHTML(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // ---------- Community panel ----------
  function setTab(t) {
    S.tab = t;
    document.querySelectorAll('#leftTabs .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $('#threadList').hidden = t !== 'groups';
    $('#threadView').hidden = t === 'activity';
    $('#activityView').hidden = t !== 'activity';
    if (t === 'buyers') { S.thread = 'buyers'; $('#buyersBadge').hidden = true; }
    if (t === 'groups' && S.thread === 'buyers') S.thread = 'takhli01';
    if (t === 'activity') { S.newActivity = 0; }
    renderThreads(); renderActivity();
  }
  function openThread(k) { S.thread = k; if (k === 'buyers') $('#buyersBadge').hidden = true; threads[k].unread = 0; renderThreads(); }
  function planHTML() {
    const st = S.step;
    const who = (n, ok) => `<span class="${ok ? 'ok' : 'wait'}">${ok ? '✓' : '⏳'} ${n}</span>`;
    return `<div class="plan" id="plan">
      <div class="plan-top"><span class="plan-k">📌 Pickup plan</span><span class="plan-pin">${st >= 4 ? 'confirmed' : st >= 3 ? 'offer received' : 'draft'}</span></div>
      <div class="plan-row"><span><b>Thu 14 Jan</b></span><span>📍 Nong Pho canal road</span><span>🚜 Baler booked</span></div>
      <div class="plan-row" style="color:#5F665E;margin-top:2px"><span>≈${fmt(groupTonnes())} t · ${S.group.length} farms</span><span>${st >= 3 ? 'Takhli sugar mill · 900 ฿/t' : 'Buyer: waiting'}</span></div>
      <div class="plan-people">${who('Somchai', true)}${who('Malee', true)}${who('Prasert', st >= 4)}</div>
    </div>`;
  }
  function msgHTML(m) {
    if (m.kind === 'system') return `<div class="sysline ${m.cls || ''}">${m.text}</div>`;
    if (m.kind === 'request') {
      const open = m.state === 'open';
      return `<div class="req"><div class="r-top">${m.buyer}</div><div class="r-meta">for ${m.group} · ${m.tonnes} · ${m.time}</div>
        <div class="r-price">${m.price}</div>
        ${open ? '<div class="r-btns"><button class="acc" data-accept="1">Accept for group</button><button>Counter</button></div>' : `<span class="r-state ${m.state === 'accepted' ? 'ok' : ''}">${m.state === 'accepted' ? '✓ Accepted by all 3 farms' : 'Closed · picked up'}</span>`}</div>`;
    }
    return `<div class="msg ${m.me ? 'me' : ''}"><div class="who">${m.from}${m.plot ? ' · ' + m.plot : ''} · ${m.time}</div>
      <div class="bubble"><div class="th">${m.th}</div>${m.en ? `<div class="en">${m.en}</div>` : ''}</div></div>`;
  }
  function renderThreads() {
    const list = $('#threadList');
    list.innerHTML = ['takhli01', 'buyers', 'village'].map(k => {
      const t = threads[k];
      const last = t.messages[t.messages.length - 1];
      const sub = last.kind === 'system' ? last.text : last.kind === 'request' ? last.buyer : (last.from + ': ' + (last.en || last.th));
      return `<button class="thread-row ${S.thread === k ? 'on' : ''}" data-th="${k}"><span class="t-av">${t.avatar}</span>
        <span class="t-main"><div class="t-title">${t.title}</div><div class="t-sub">${escapeHTML(sub.replace(/<[^>]+>/g, ''))}</div></span>
        ${t.unread ? `<span class="badge">${t.unread}</span>` : ''}</button>`;
    }).join('');
    list.querySelectorAll('[data-th]').forEach(b => b.onclick = () => openThread(b.dataset.th));
    const t = threads[S.thread];
    $('#threadHead').innerHTML = '';
    const box = $('#threadMsgs');
    box.innerHTML = (S.thread === 'takhli01' ? '<div class="plan-wrap">' + planHTML() + '</div>' : '') + t.messages.map(msgHTML).join('');
    box.querySelectorAll('[data-accept]').forEach(b => b.onclick = () => { if (S.step === 3) nextStep(); });
    box.scrollTop = box.scrollHeight;
  }
  function renderActivity() {
    $('#activityView').innerHTML = activity.map((a, i) => `<div class="act ${i < S.newActivity ? 'new' : ''}"><span class="a-time">${a.time}</span><span class="a-dot ${a.kind}"></span><span>${a.text}</span></div>`).join('');
  }
  function addActivity(time, text, kind) { activity.unshift({ time, text, kind }); S.newActivity++; renderActivity(); }
  $('#leftTabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.tab); });
  $('#composer').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#composerInput').value.trim(); if (!v) return;
    $('#composerInput').value = '';
    const now = new Date(); const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    threads[S.thread].messages.push({ from: 'Somchai', plot: 'NS-014', me: true, th: escapeHTML(v), en: '', time });
    renderThreads();
  });

  // ---------- toasts ----------
  function toast(t) {
    const box = $('#toasts');
    const icon = t.kind === 'line' ? 'LINE' : t.kind === 'buyer' ? '฿' : '☀';
    const n = el('div', 'toast ' + t.kind, `<div class="ti">${icon}</div><div><div class="tt">${t.title}</div>${t.th ? `<div class="tth">${t.th}</div>` : ''}<div class="ten">${t.en}</div></div>`);
    box.prepend(n);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 420); }, 6500);
  }

  // ---------- scripted LINE sequence ----------
  const STEP_TIME = ['09:52', '09:54', '10:06', '10:12'];
  function nextStep() {
    if (S.step >= 4) { toast({ kind: 'ff', title: 'Demo sequence finished', en: 'Shift + \\ resets the LINE sequence' }); return; }
    const s = S.step; S.step++;
    $('#helpStep').textContent = S.step;
    toast(D.lineSteps[s].toast);
    const T = threads.takhli01;
    if (s === 0) {
      byId['NS-017'].status = 'listed'; refreshPlots(); pulse(['NS-017'], 5000);
      T.messages.push({ from: 'Prasert', plot: 'NS-017', th: 'ลงขายฟางอ้อย 18 ไร่', en: 'Listing cane leaves, 18 rai', time: STEP_TIME[0] });
      T.messages.push({ kind: 'system', cls: 'line', text: 'LINE · Prasert listed NS-017 · 18 rai cane leaves · ≈22 t', time: STEP_TIME[0] });
      addActivity(STEP_TIME[0], 'Prasert listed NS-017 · 18 rai cane leaves (LINE)', 'line');
      setTab('groups'); openThread('takhli01');
    } else if (s === 1) {
      S.group = ['NS-014', 'NS-021', 'NS-017'];
      byId['NS-017'].status = 'grouped'; refreshPlots(); refreshHull();
      S.hullPulseUntil = performance.now() + 3000;
      groupPillEl.classList.remove('pulse'); void groupPillEl.offsetWidth; groupPillEl.classList.add('pulse');
      T.messages.push({ kind: 'system', text: 'Pickup group updated · Takhli 01 now 3 farms · ≈70 t', time: STEP_TIME[1] });
      addActivity(STEP_TIME[1], 'Takhli 01 now 3 farms · ≈70 t (within 5 km, harvest within 7 days)', 'group');
      setTab('groups'); openThread('takhli01');
      flash();
    } else if (s === 2) {
      threads.buyers.messages.push({ kind: 'request', buyer: 'Takhli sugar mill (demo buyer)', group: 'Takhli 01', price: '900 ฿/t · cane leaves', tonnes: '≈70 t · pickup Thu 14 Jan', state: 'open', time: STEP_TIME[2] });
      T.messages.push({ kind: 'system', text: 'Buyer request · Takhli sugar mill · 900 ฿/t for Takhli 01', time: STEP_TIME[2] });
      addActivity(STEP_TIME[2], 'Buyer request · Takhli sugar mill (demo buyer) · 900 ฿/t for Takhli 01', 'group');
      S.hullPulseUntil = performance.now() + 4500;
      setTab('buyers');
    } else if (s === 3) {
      S.group.forEach(id => { byId[id].status = 'accepted'; });
      S.groupDone = true; refreshPlots(); setChecks(true);
      const req = threads.buyers.messages.find(m => m.kind === 'request' && m.state === 'open'); if (req) req.state = 'accepted';
      T.messages.push({ from: 'Malee', plot: 'NS-021', th: 'ตกลงค่ะ', en: 'Agreed.', time: STEP_TIME[3] });
      T.messages.push({ from: 'Prasert', plot: 'NS-017', th: 'ตกลงครับ', en: 'Agreed.', time: STEP_TIME[3] });
      T.messages.push({ kind: 'system', cls: 'ok', text: '✓ Pickup confirmed · Thu 14 Jan · Takhli sugar mill · ≈70 t', time: STEP_TIME[3] });
      addActivity(STEP_TIME[3], 'Pickup confirmed · Thu 14 Jan', 'accept');
      setTab('groups'); openThread('takhli01'); flash();
    }
    applyLayers(); renderCard(); updateMarkers();
  }
  function flash() { const p = $('#plan'); if (p) { p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); } }
  function resetDemo() {
    D.plots.forEach(p => { p.status = INITIAL_STATUS[p.id]; });
    threads = JSON.parse(INITIAL_THREADS); activity = JSON.parse(INITIAL_ACTIVITY);
    S.step = 0; S.group = ['NS-014', 'NS-021']; S.groupDone = false; S.newActivity = 0;
    $('#helpStep').textContent = 0; $('#buyersBadge').hidden = true;
    setChecks(false); refreshPlots(); refreshHull(); applyLayers(); renderCard();
    setTab('groups'); openThread('takhli01');
    $('#toasts').innerHTML = '';
  }
  $('#btnReset').addEventListener('click', resetDemo);

  // ---------- panels ----------
  function togglePanel(side) {
    const p = $('#' + side); p.classList.toggle('collapsed');
    $(side === 'left' ? '#reopenLeft' : '#reopenRight').classList.toggle('show', p.classList.contains('collapsed'));
    const start = performance.now();
    (function r() { map.resize(); if (performance.now() - start < 340) requestAnimationFrame(r); })();
  }
  document.querySelectorAll('[data-panel]').forEach(b => b.addEventListener('click', () => togglePanel(b.dataset.panel)));

  // ---------- header ----------
  $('#btnMyPlot').addEventListener('click', flyToMyPlot);
  $('#viewChips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) setView(b.dataset.view); });

  // ---------- keys ----------
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) { if (e.key === 'Escape') t.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Backslash' || e.key === '\\' || e.key === '|') { e.preventDefault(); if (e.shiftKey || e.key === '|') resetDemo(); else nextStep(); return; }
    if (e.key === '?') { $('#help').hidden = !$('#help').hidden; return; }
    switch (e.key) {
      case 'm': case 'M': flyToMyPlot(); break;
      case '1': flyThailand(); break;
      case '2': flyNakhonSawan(); break;
      case 'v': case 'V': setView(VIEWS[(VIEWS.indexOf(S.view) + 1) % VIEWS.length]); break;
      case '[': togglePanel('left'); break;
      case ']': togglePanel('right'); break;
      case 'Escape': closeMenus(); break;
      default: return;
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#ctxMenu') && !e.target.closest('#map')) $('#ctxMenu').hidden = true; });
  $('#help').addEventListener('click', (e) => { if (e.target.id === 'help') $('#help').hidden = true; });

  // ---------- boot ----------
  renderCard(); renderChips(); setTab('groups'); renderLegend(); updateMarkers();
  ckMsgs.appendChild(el('div', 'ck-a', escapeHTML(ck.greeting) + '<div class="ck-tag">demo · scripted</div>'));
  window.FF = { S, selectProvince, nextStep, resetDemo, flyToMyPlot, setView, selectPlot, overlayToggle, askAboutPlot, ckAsk, map };
})();
