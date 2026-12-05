/* Yershunos — viloyat → tuman → mahalla qatlamlari (01.12.2026).
   Ierarxiya: davlat → viloyat → tuman/shahar → mahalla; hammasi bitta topologiyadan (tools/yershunos/kal/chegaralar.py), mahalla — zoom ≥ 7,5.
   Mahalla chegaralari ikki manbadan (egasi qarori 01.12: «a + b»):
   (a) OpenStreetMap, admin_level=10 — mahalla_osm.geojson (faqat 13 birlikda bor: Namangan, Andijon, Fargʻona, Margʻilon shaharlari,
       Qumqoʻrgʻon va boshqalar 1–7 ta; hisob — tools/yershunos/aloqa/mahalla_geo.py). ODbL.
   (b) Foydalanuvchi yuklaydi: GeoJSON yoki KML (WGS84), Lab hisobiga — hujjat `ys_mahalla_v1` (tur yershunos, meta.kind='mahalla').
       Har yuklama tuman/shaharga bogʻlanadi; oʻsha tumanda OSM qatlami oʻrniga foydalanuvchiniki koʻrsatiladi.
   Taxminiy chegara chizilmaydi (nuqtadan poligon yoʻq). Sahifaga ulanish: uzPick → YSM.blok(p); uzVis oʻraladi. */
(function () {
  'use strict';
  if (typeof T !== 'function') return;
  var D = window.YERSHUNOS_I18N || {};
  var I18 = {
    "Mahallalar": ['Mahallas', 'Махалли'],
    "Mahallalar · {0} ta (OpenStreetMap)": ['Mahallas · {0} (OpenStreetMap)', 'Махалли · {0} (OpenStreetMap)'],
    "Mahallalar · {0} ta (yuklangan: {1})": ['Mahallas · {0} (uploaded: {1})', 'Махалли · {0} (загружено: {1})'],
    "Bu tumanda mahalla chegaralari yo'q.": ['No mahalla boundaries for this district.', 'Границ махаллей по этому району нет.'],
    "＋ Mahalla chegaralarini yuklash (GeoJSON, KML)": ['＋ Upload mahalla boundaries (GeoJSON, KML)', '＋ Загрузить границы махаллей (GeoJSON, KML)'],
    "Yuklanganni o'chirish": ['Remove upload', 'Удалить загрузку'],
    "Yaqinlashtiring — mahallalar ko'rinadi": ['Zoom in to see mahallas', 'Приблизьте — появятся махалли'],
    "Mahalla": ['Mahalla', 'Махалля'], "Manba": ['Source', 'Источник'],
    "Fayl manbasi (tashkilot, hujjat, yil):": ['File source (organisation, document, year):', 'Источник файла (организация, документ, год):'],
    "Faylda poligon topilmadi (Polygon / MultiPolygon kerak).": ['No polygons found in the file (Polygon / MultiPolygon needed).', 'В файле нет полигонов (нужны Polygon / MultiPolygon).'],
    "Koordinatalar O'zbekistondan tashqarida. Fayl WGS84 (EPSG:4326, uzunlik/kenglik) bo'lishi kerak.": ['Coordinates are outside Uzbekistan. The file must be in WGS84 (EPSG:4326, lon/lat).', 'Координаты вне Узбекистана. Файл должен быть в WGS84 (EPSG:4326, долгота/широта).'],
    "Fayl ichidagi poligonlarning {0} tasi {1} chegarasidan tashqarida.": ['{0} of the polygons lie outside {1}.', '{0} полигонов вне границ {1}.'],
    "Saqlandi: {0} ta mahalla · Lab hisobingizda": ['Saved: {0} mahallas · in your Lab account', 'Сохранено: {0} махаллей · в вашем аккаунте Lab'],
    "Saqlash uchun hisobga kiring (AI panelida).": ['Sign in to save (in the AI panel).', 'Войдите в аккаунт, чтобы сохранить (в панели ИИ).'],
    "Saqlab bo'lmadi: {0}": ['Could not save: {0}', 'Не удалось сохранить: {0}'],
    "Faylni o'qib bo'lmadi: {0}": ['Could not read the file: {0}', 'Не удалось прочитать файл: {0}'],
    "nomsiz": ['unnamed', 'без названия'],
    "Mahalla chegaralari faqat OSM da bor joylarda yoki foydalanuvchi yuklaganda ko'rsatiladi; taxminiy chegara chizilmaydi.": ['Mahalla boundaries are shown only where OSM has them or a user has uploaded them; no approximate boundaries are drawn.', 'Границы махаллей показываются только там, где они есть в OSM или загружены пользователем; приблизительные границы не рисуются.'],
  };
  for (var k0 in I18) if (!(k0 in D)) D[k0] = I18[k0];

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var OSM = null, OSMp = null, VIL = null, Y = { rows: [], ver: 0, ok: false }, DOC = 'ys_mahalla_v1', ZM = 7.5;

  /* ——— maʼlumot ——— */
  function osmOl() { if (!OSMp) OSMp = fetch('mahalla_osm.geojson?v=20261201b').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { OSM = j; return j; }).catch(function () { return null; }); return OSMp; }
  function osmSoni(n) { return OSM ? OSM.features.filter(function (f) { return f.properties.u === n; }).length : null; }
  function yukSoni(n) { var y = Y.rows.find(function (r) { return r.u === n; }); return y ? y : null; }
  function birlashma() {
    var yu = {}, F = [];
    Y.rows.forEach(function (r) { yu[r.u] = 1; r.f.forEach(function (f) { F.push({ type: 'Feature', properties: { m: f.m, u: r.u, s: r.s, y: 1 }, geometry: f.g }); }); });
    if (OSM) OSM.features.forEach(function (f) { if (!yu[f.properties.u]) F.push({ type: 'Feature', properties: { m: f.properties.m, u: f.properties.u, s: 'OpenStreetMap (ODbL)' }, geometry: f.geometry }); });
    return { type: 'FeatureCollection', features: F };
  }
  async function bulutOl() {
    if (!window.YSK || !YSK.doc) return;
    try { await YSK.doc.kim(); var b = await YSK.doc.ol(DOC); Y.rows = b.data && Array.isArray(b.data.yuklamalar) ? b.data.yuklamalar : []; Y.ver = b.ver; Y.ok = true; yangila(); } catch (e) { /* kirmagan yoki bulut yoʻq */ }
  }
  async function bulutYoz() {
    var dat = function () { return { kind: 'yershunos-mahalla', v: 1, saqlangan: new Date().toISOString(), yuklamalar: Y.rows }; };
    var meta = function () { return { kind: 'mahalla', soni: Y.rows.reduce(function (a, r) { return a + r.f.length; }, 0) }; };
    try { Y.ver = await YSK.doc.yoz(DOC, dat(), Y.ver, "Yershunos · mahalla chegaralari", meta()); }
    catch (e) {
      if (e.code !== 'conflict') throw e;
      var b = await YSK.doc.ol(DOC), mine = Y.rows, theirs = b.data && b.data.yuklamalar || [], m = {};
      theirs.concat(mine).forEach(function (r) { if (!m[r.u] || String(r.t) >= String(m[r.u].t)) m[r.u] = r; });
      Y.rows = Object.keys(m).map(function (k) { return m[k]; }); Y.ver = b.ver;
      Y.ver = await YSK.doc.yoz(DOC, dat(), Y.ver, "Yershunos · mahalla chegaralari", meta());
    }
  }

  /* ——— xarita ——— */
  /* Ierarxiya (pastdan yuqoriga): mahalla → tuman/shahar (uz-l) → viloyat → davlat → tanlangan birlik (uz-s0/uz-s).
     Hammasi bitta topologiyadan (tools/yershunos/kal/chegaralar.py): viloyat va davlat — tumanlardan dissolve,
     mahalla — oʻz birligi bilan kesilgan, shuning uchun chiziqlar ustma-ust tushadi, bir-biridan chiqmaydi.
     Bir xil och rang; daraja qalinlik va shaffoflik bilan ajraladi. */
  var Z = function (a) { return ['interpolate', ['linear'], ['zoom']].concat(a); };
  function qatlam() {
    if (typeof map === 'undefined' || !map.getSource('uz')) return false;
    if (!map._ysUzl && map.getLayer('uz-l')) {
      map._ysUzl = 1;
      map.setLayoutProperty('uz-l', 'line-join', 'round');
      map.setPaintProperty('uz-l', 'line-color', '#eaf7fb');
      map.setPaintProperty('uz-l', 'line-opacity', Z([5, 0.3, 7, 0.55, 10, 0.8]));
      map.setPaintProperty('uz-l', 'line-width', Z([5, 0.4, 8, 0.9, 12, 1.6]));
    }
    if (!map.getSource('ys-vil') && VIL) {
      map.addSource('ys-vil', { type: 'geojson', data: VIL });
      map.addLayer({ id: 'ys-vil', type: 'line', source: 'ys-vil', filter: ['!', ['has', 'd']], layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#f4fbfd', 'line-opacity': Z([5, 0.75, 10, 0.9]), 'line-width': Z([5, 1.2, 8, 2, 12, 3]) } }, 'uz-s0');
      map.addLayer({ id: 'ys-dav', type: 'line', source: 'ys-vil', filter: ['has', 'd'], layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': Z([5, 2, 8, 3, 12, 4]) } }, 'uz-s0');
    }
    if (!map.getSource('ys-mh')) {
      var tag = map.getLayer('uz-l') ? 'uz-l' : 'uz-s0';
      map.addSource('ys-mh', { type: 'geojson', data: birlashma() });
      map.addLayer({ id: 'ys-mh-f', type: 'fill', source: 'ys-mh', minzoom: ZM, layout: { visibility: 'none' }, paint: { 'fill-color': '#000', 'fill-opacity': 0.01 } }, tag);
      map.addLayer({ id: 'ys-mh', type: 'line', source: 'ys-mh', minzoom: ZM, layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': ['case', ['has', 'y'], '#f3c96b', '#ffffff'], 'line-opacity': Z([ZM, 0.3, 10, 0.5, 13, 0.75]), 'line-width': Z([ZM, 0.25, 10, 0.55, 14, 1.2]) } }, tag);
      map.on('click', 'ys-mh-f', function (e) { var p = e.features[0].properties; new maplibregl.Popup({ closeButton: false }).setLngLat(e.lngLat).setHTML('<div style="font:12px IBM Plex Sans,system-ui;color:#111"><b>' + esc(p.m || T('nomsiz')) + '</b><br>' + esc(T.nom(p.u)) + '<br><span style="color:#555">' + esc(T('Manba')) + ': ' + esc(p.s) + '</span></div>').addTo(map); });
    }
    return true;
  }
  var LAY = ['ys-vil', 'ys-dav', 'ys-mh-f', 'ys-mh']; // nomlar — bosilganda (sahifa uslubida shrift/glyphs yoʻq)
  function korinsin(on) {
    if (on) { if (!VIL) { fetch('viloyatlar.geojson?v=20261201b').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { VIL = j; if (j) { qatlam(); korinsin(ON); } }).catch(function () {}); } osmOl().then(function () { yangila(); }); }
    if (!qatlam()) return;
    LAY.forEach(function (l) { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); });
  }
  var ON = false;
  function yangila() { if (typeof map !== 'undefined' && map.getSource && map.getSource('ys-mh')) map.getSource('ys-mh').setData(birlashma()); try { if (typeof uzSel !== 'undefined' && uzSel && document.body.classList.contains('uz-on') && !document.querySelector('#uzd [data-ym-x]:focus')) uzPick(uzSel, false); } catch (e) { /* */ } }

  /* ——— tuman kartasi ——— */
  function blok(p) {
    var y = yukSoni(p.n), o = osmSoni(p.n), h = '<div class="k">' + T('Mahallalar') + '</div><div class="uzx" style="margin-top:2px">';
    if (y) h += T('Mahallalar · {0} ta (yuklangan: {1})', y.f.length, esc(y.s)) + ' · <a href="#" data-ym-x="' + esc(p.n) + '" style="color:var(--muted)">' + T("Yuklanganni o'chirish") + '</a>';
    else if (o) h += T('Mahallalar · {0} ta (OpenStreetMap)', o);
    else if (o === 0) h += T("Bu tumanda mahalla chegaralari yo'q.");
    if ((y || o) && typeof map !== 'undefined' && map.getZoom() < ZM) h += '<br><span style="color:var(--muted)">' + T("Yaqinlashtiring — mahallalar ko'rinadi") + '</span>';
    h += '<br><a href="#" data-ym="' + esc(p.n) + '" style="color:var(--svc)">' + T("＋ Mahalla chegaralarini yuklash (GeoJSON, KML)") + '</a>';
    return h + '</div>';
  }

  /* ——— yuklash ——— */
  function kml(txt) {
    var x = new DOMParser().parseFromString(txt, 'application/xml'), F = [];
    Array.prototype.forEach.call(x.getElementsByTagName('Placemark'), function (pm) {
      var nm = (pm.getElementsByTagName('name')[0] || {}).textContent || '', polys = [];
      Array.prototype.forEach.call(pm.getElementsByTagName('Polygon'), function (pg) {
        var rings = [], ob = pg.getElementsByTagName('outerBoundaryIs')[0], ins = pg.getElementsByTagName('innerBoundaryIs');
        var rd = function (el) { var c = el && el.getElementsByTagName('coordinates')[0]; return c ? c.textContent.trim().split(/\s+/).map(function (t) { var a = t.split(','); return [+a[0], +a[1]]; }).filter(function (q) { return isFinite(q[0]) && isFinite(q[1]); }) : null; };
        var o = rd(ob); if (!o || o.length < 4) return; rings.push(o); Array.prototype.forEach.call(ins, function (i) { var r = rd(i); if (r && r.length >= 4) rings.push(r); });
        polys.push(rings);
      });
      if (polys.length) F.push({ type: 'Feature', properties: { name: nm.trim() }, geometry: polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys } });
    });
    return { type: 'FeatureCollection', features: F };
  }
  function nomi(pr) { pr = pr || {}; var ks = ['name:uz', 'name', 'nomi', 'nom', 'mahalla', 'MAHALLA', 'NAME', 'Name', 'mfy', 'MFY']; for (var i = 0; i < ks.length; i++) if (pr[ks[i]]) return String(pr[ks[i]]).slice(0, 80); return ''; }
  function nuqtalar(g, cb) { (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach(function (p) { p.forEach(function (r) { r.forEach(cb); }); }); }
  function ichida(pt, g) { var ins = false; (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach(function (p) { var r = p[0]; for (var i = 0, j = r.length - 1; i < r.length; j = i++) { if (((r[i][1] > pt[1]) !== (r[j][1] > pt[1])) && (pt[0] < (r[j][0] - r[i][0]) * (pt[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0])) ins = !ins; } }); return ins; }
  function xabar(t, xato) { var u = document.getElementById('uzd'), e = u && u.querySelector('[data-ym-msg]'); if (!e && u) { e = document.createElement('div'); e.setAttribute('data-ym-msg', ''); e.className = 'uzx'; u.appendChild(e); } if (e) { e.style.color = xato ? 'var(--warn)' : 'var(--muted)'; e.textContent = t; } }
  async function yukla(unit, file) {
    var txt; try { txt = await file.text(); } catch (e) { return xabar(T("Faylni o'qib bo'lmadi: {0}", file.name), 1); }
    var gj; try { gj = /\.kml$/i.test(file.name) || /^\s*<\?xml|<kml/i.test(txt) ? kml(txt) : JSON.parse(txt); } catch (e) { return xabar(T("Faylni o'qib bo'lmadi: {0}", file.name), 1); }
    var fs = (gj.type === 'FeatureCollection' ? gj.features : gj.type === 'Feature' ? [gj] : []).filter(function (f) { return f && f.geometry && /^(Multi)?Polygon$/.test(f.geometry.type); });
    if (!fs.length) return xabar(T("Faylda poligon topilmadi (Polygon / MultiPolygon kerak)."), 1);
    var bad = false; fs.forEach(function (f) { nuqtalar(f.geometry, function (q) { if (!(q[0] > 55 && q[0] < 74 && q[1] > 37 && q[1] < 46)) bad = true; }); });
    if (bad) return xabar(T("Koordinatalar O'zbekistondan tashqarida. Fayl WGS84 (EPSG:4326, uzunlik/kenglik) bo'lishi kerak."), 1);
    var uf = UZ.features.find(function (f) { return f.properties.n === unit; }), tash = 0;
    var rnd = function (o) { return typeof o[0] === 'number' ? [Math.round(o[0] * 1e5) / 1e5, Math.round(o[1] * 1e5) / 1e5] : o.map(rnd); };
    var F = fs.slice(0, 2000).map(function (f) { var c = [0, 0], n = 0; nuqtalar(f.geometry, function (q) { c[0] += q[0]; c[1] += q[1]; n++; }); c = [c[0] / n, c[1] / n]; if (uf && !ichida(c, uf.geometry)) tash++; return { m: nomi(f.properties), g: { type: f.geometry.type, coordinates: rnd(f.geometry.coordinates) } }; });
    if (tash) xabar(T('Fayl ichidagi poligonlarning {0} tasi {1} chegarasidan tashqarida.', tash, T.nom(unit)), 1);
    var src = (prompt(T('Fayl manbasi (tashkilot, hujjat, yil):'), '') || '').trim(); if (src.length < 3) src = file.name;
    try { await YSK.doc.kim(); } catch (e) { /* */ }
    var me = window.YSK && YSK._ && YSK._.S && YSK._.S.me; if (!me) { xabar(T('Saqlash uchun hisobga kiring (AI panelida).'), 1); YSK.och(true); return; }
    if (!Y.ok) await bulutOl();
    Y.rows = Y.rows.filter(function (r) { return r.u !== unit; }).concat([{ u: unit, s: src.slice(0, 160), fayl: file.name.slice(0, 80), t: new Date().toISOString(), f: F }]);
    yangila();
    try { await bulutYoz(); xabar(T('Saqlandi: {0} ta mahalla · Lab hisobingizda', F.length)); }
    catch (e) { xabar(T("Saqlab bo'lmadi: {0}", e && e.message || ''), 1); }
  }

  /* ——— ulash ——— */
  function bosh() {
    if (document.getElementById('ymFile')) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.id = 'ymFile'; inp.hidden = true; inp.accept = '.geojson,.json,.kml,application/geo+json,application/vnd.google-earth.kml+xml'; document.body.appendChild(inp);
    var tgt = null; inp.onchange = function () { var f = inp.files && inp.files[0]; inp.value = ''; if (f && tgt) yukla(tgt, f); };
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-ym]'); if (a) { e.preventDefault(); tgt = a.dataset.ym; inp.click(); return; }
      var x = e.target.closest && e.target.closest('a[data-ym-x]'); if (x) { e.preventDefault(); var u = x.dataset.ymX; Y.rows = Y.rows.filter(function (r) { return r.u !== u; }); yangila(); bulutYoz().catch(function () {}); }
    });
    var v0 = window.uzVis; window.uzVis = function (on) { v0.apply(this, arguments); ON = !!on; korinsin(ON); };
    if (typeof map !== 'undefined') map.on('zoomend', function () { if (ON && typeof uzSel !== 'undefined' && uzSel) { var z = map.getZoom(); if ((z >= ZM) !== (map._ymZ >= ZM)) yangila(); map._ymZ = z; } });
    try { if (localStorage.getItem('ys-kirgan') === '1') bulutOl(); } catch (e) { /* */ }
  }
  window.YSM = { blok: blok, _: { Y: Y, osm: osmOl, yukla: yukla, kml: kml, vis: function (l) { return map.getLayer(l) ? map.getLayoutProperty(l, 'visibility') : 'none'; }, zoom: function (z) { map.jumpTo({ zoom: z }); } } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bosh); else bosh();
})();
