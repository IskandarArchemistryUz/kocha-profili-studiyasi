/**
 * «Joyiga qoʻyish» oynasi (11.12.2026; egasi: «hamma ham geodezistdan UTM olib bera olmaydi — Labda toʻgʻrilash oson boʻlsin»,
 * kartada «Sudrash + 2 nuqta + shahar xotirasi» tanlandi).
 * Sputnik (Esri) + OSM bino chegaralari ustida s'yomka nuqtalari (balandlik rangida):
 *  · Sudrash — markaz tutqichi bilan suriladi, aylana tutqich bilan buriladi (yoki burchak maydoni);
 *  · 2 nuqta — s'yomkadagi nuqta → xaritadagi oʻsha joy (2–6 juft): siljish + burilish eng kichik kvadratlar bilan, xato koʻrinadi.
 * Saqlanganda mahalliy tizim bogʻlanishi brauzerda eslab qolinadi (shahar xotirasi; faqat 5 ta raqam, s'yomka emas).
 * Hisob — core/topo.ts (fitPoint, fitFromPairs, cityFitOf, fitFromCity).
 */
import type { LngLat } from '../core/doc';
import { scalePanel } from './toposcale';
import { scaleAt, cornerScale, fitPoint, fitFromPairs, topoCenter, type TopoMeta, type TopoFit, type CityFit, type PlanLine } from '../core/topo';
import { worldStyle, basePrefs } from '../context/mapstyle';
import { initEsriKey } from '../context/esrikey';
import { h, svgIcon, IC, fmt } from './dom';
import { tr, tf, getLang } from '../i18n';
import './topofit.css';

type ML = typeof import('maplibre-gl');
const KY = 111_132, latK = (lat: number) => 111_320 * Math.cos(lat * Math.PI / 180);

/* ---------- shahar xotirasi (brauzerda) ---------- */
const MEM_KEY = 'mr.topoCity';
export function cityMem(): CityFit[] {
  try { const a = JSON.parse(localStorage.getItem(MEM_KEY) || '[]'); return Array.isArray(a) ? a.filter(m => m && [m.e, m.n, m.lng, m.lat, m.rot].every(v => typeof v === 'number' && Number.isFinite(v))) : []; } catch { return []; }
}
/** Yangi bogʻlanish: shu tizimdagi (≤ 40 km) eskisi almashtiriladi; 30 tadan koʻp saqlanmaydi */
export function rememberCity(c: CityFit): void {
  const L = cityMem().filter(m => Math.hypot(m.e - c.e, m.n - c.n) > 40_000);
  try { localStorage.setItem(MEM_KEY, JSON.stringify([c, ...L].slice(0, 30))); } catch { /* xotira toʻla */ }
}

export interface TopoFitOpts {
  meta: TopoMeta;
  /** asl nuqtalar (fit siz), [lng, lat, z] */
  xyz: ArrayLike<number>;
  /** chizma chiziqlari (WGS84, fit siz) — boʻlsa sputnik ustida koʻrinadi va 2 nuqtada burchaklariga yopishadi */
  plan?: PlanLine[];
  site: LngLat[] | null;
  onDone: (fit: TopoFit | null) => void;
}

interface Pair { src: LngLat; dst: LngLat | null }

export async function openTopoFit(o: TopoFitOpts): Promise<void> {
  document.getElementById('topoFitWin')?.remove();
  const t = o.meta, bb = t.bbox, c0 = topoCenter(bb), kx = latK(c0[1]);
  let fit: TopoFit = t.fit ? { ...t.fit } : { dx: 0, dy: 0, rot: 0, how: 'qol' };
  let mode: 'sudrash' | 'nuqta' = 'sudrash';
  let pairs: Pair[] = [];
  /** qoʻlda oʻzgartirish — 2 nuqta xatosi endi tegishli emas */
  const man = (p: Partial<TopoFit>): TopoFit => { const { err: _e, ...f } = { ...fit, ...p, how: 'qol' as const }; return f; };
  let res: number[] = [];

  // nuqtalar (≤ 5 000, teng tanlab) — asl koordinatalar
  const N = Math.floor(o.xyz.length / 3), stepK = Math.max(1, Math.ceil(N / 5000)), src: [number, number, number][] = [];
  for (let k = 0; k < N; k += stepK) src.push([o.xyz[3 * k], o.xyz[3 * k + 1], o.xyz[3 * k + 2]]);
  const zr = [t.zmin, t.zmax > t.zmin ? t.zmax : t.zmin + 1];
  // chizma: guruh = blok nomi («Topo umumiy / (007) Здания» → «Topo umumiy»), blokdan tashqaridagilar — «Chizma»
  const plan = o.plan ?? [], grpOf = (l: string) => { const i = l.indexOf(' / '); return i > 0 ? l.slice(0, i) : ''; };
  const groups: { name: string; n: number }[] = [];
  const gIdx = plan.map(pl => { const g = grpOf(pl.l); let k = groups.findIndex(x => x.name === g); if (k < 0) { k = groups.length; groups.push({ name: g, n: 0 }); } groups[k].n++; return k; });
  const G_COL = ['#3fe0ff', '#ff5ad1', '#ffb020', '#9dff5a', '#ffffff', '#b28dff'];
  // avval faqat s'yomka bilan mos kelgan guruh (birinchisi) — loyiha chizmasi sputnik ustida chalgʻitmasin; qolganlari belgilab yoqiladi
  const gOn = groups.map((_, i) => i === 0);
  // 2 nuqta uchun yopishish nuqtalari: s'yomka nuqtalari + chizma uchlari (bino burchaklari, yoʻl sinishlari), ≤ 30 000
  const snapOf = (): LngLat[] => {
    const a: LngLat[] = src.map(p => [p[0], p[1]]); let nv = 0; plan.forEach((pl, i) => { if (gOn[gIdx[i]]) nv += pl.v.length / 2; });
    const st = Math.max(1, Math.ceil(nv / 30_000)); let c = 0;
    plan.forEach((pl, i) => { if (!gOn[gIdx[i]]) return; for (let k = 0; k + 1 < pl.v.length; k += 2) if (c++ % st === 0) a.push([pl.v[k], pl.v[k + 1]]); });
    return a;
  };
  let snap = snapOf();
  const vis = { pts: true, road: true, bld: true };
  const applyVis = () => { if (!map) return; for (const [k, id] of [['pts', 'tf-pts'], ['road', 'tf-road'], ['bld', 'tf-bld']] as const) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis[k] ? 'visible' : 'none'); };
  // s'yomka qutisi (asl), burchaklari
  const corners: LngLat[] = [[bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]];
  const halfH = (bb[3] - bb[1]) / 2 * KY;

  /* ---------- DOM ---------- */
  const mapBox = h('div', { class: 'tf-map' });
  const side = h('div', { class: 'tf-side' });
  const box = h('div', { class: 'tf-box' },
    h('header', { class: 'tf-head' },
      h('div', {}, h('h2', { id: 'tfTitle' }, tr('Toposyomkani joyiga qoʻyish')),
        h('p', { class: 'tf-sub' }, `${t.name} · ${tf('${n} nuqta', { n: fmt(t.nPts) })} · ${tr('Sputnik va bino chegaralari ustida')}`)),
      h('button', { class: 'ib sm', id: 'tfClose', type: 'button', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: () => cancel() }, svgIcon(IC.x))),
    h('div', { class: 'tf-body' }, mapBox, side));
  const wrap = h('div', { class: 'tf', id: 'topoFitWin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tfTitle' }, box);
  document.body.append(wrap);
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); cancel(); } };
  addEventListener('keydown', onKey, true);
  let map: import('maplibre-gl').Map | null = null;
  const close = () => { removeEventListener('keydown', onKey, true); map?.remove(); wrap.remove(); };
  const cancel = () => close();

  /* ---------- geometriya ---------- */
  const F = (p: LngLat): LngLat => fitPoint(p, c0, fit);
  const center = (): LngLat => F(c0);
  /** burish tutqichi: qutining yuqori qirrasidan 15 % tepada */
  // 11.12 (haqiqiy sinov): qat'iy masofa yaqinlashganda xaritadan chiqib ketardi — ekranda doim ~90 px tepada
  const rotHandle = (): LngLat => { const a = fit.rot * Math.PI / 180, c = center(), kc = latK(c[1]), r = map ? 90 * 40_075_016.686 * Math.cos(c[1] * Math.PI / 180) / (512 * 2 ** map.getZoom()) : halfH * 1.15 + 8; return [c[0] - Math.sin(a) * r / kc, c[1] + Math.cos(a) * r / KY]; };
  const ptsGeo = () => ({ type: 'FeatureCollection', features: src.map(p => { const q = F([p[0], p[1]]); return { type: 'Feature', properties: { z: p[2] }, geometry: { type: 'Point', coordinates: q } }; }) });
  const boxGeo = () => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...corners, corners[0]].map(F) } }] });
  const planGeo = () => ({ type: 'FeatureCollection', features: plan.flatMap((pl, i) => { if (!gOn[gIdx[i]]) return []; const c: LngLat[] = []; for (let k = 0; k + 1 < pl.v.length; k += 2) c.push(F([pl.v[k], pl.v[k + 1]])); return [{ type: 'Feature', properties: { g: gIdx[i] }, geometry: { type: 'LineString', coordinates: c } }]; }) });
  const pairGeo = () => ({ type: 'FeatureCollection', features: pairs.filter(p => p.dst).map(p => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [F(p.src), p.dst!] } })) });

  /* ---------- panel ---------- */
  let unlocked = false, pivot = -1;
  let syncScale: ReturnType<typeof scalePanel>['sync'];
  const syncValues = () => syncScale(fit.scale ?? 1, (bb[2] - bb[0]) * kx, halfH * 2);
  const rescale = (k: number) => {
    if (!unlocked || mode !== 'sudrash') return;
    fit = scaleAt(fit, c0, corners[pivot] ?? c0, k);
    pairs = []; res = [];
    mCenter.setLngLat(center());
    syncValues(); update(true);
  };
  function drawSide(): void {
    const controls = scalePanel(mode === 'sudrash', unlocked, on => { unlocked = on; pivot = -1; update(); }, rescale);
    syncScale = controls.sync;
    syncValues();
    const seg = h('div', { class: 'tf-seg', role: 'radiogroup', 'aria-label': tr('Usul') },
      ...(['sudrash', 'nuqta'] as const).map(m => h('button', { type: 'button', role: 'radio', id: `tfMode-${m}`, 'aria-checked': mode === m, onclick: () => { mode = m; pivot = -1; drawSide(); syncMarkers(); } }, m === 'sudrash' ? tr('Qoʻlda') : tr('Tayanch nuqtalar'))));
    const hint = mode === 'sudrash'
      ? tr('Oq doira bilan suring, koʻk tutqich bilan buring.')
      : tr('Avval s\'yomkadagi aniq nuqtani bosing (bino burchagi, yoʻl kesishmasi, reper), keyin sputnikdagi oʻsha joyni. 2–3 juft yetarli; har biri xatosi bilan koʻrinadi.');
    const rotIn = h('input', { type: 'number', id: 'tfRot', step: '0.1', value: fmt(fit.rot, 2).replace(',', '.').replace(/\s/g, ''), class: 'tf-num',
      onchange: (e: Event) => { const v = parseFloat((e.target as HTMLInputElement).value.replace(',', '.')); if (Number.isFinite(v)) { fit = man({ rot: Math.max(-180, Math.min(180, v)) }); pairs = []; res = []; update(); } } }) as HTMLInputElement;
    const nudge = (dx: number, dy: number) => { fit = man({ dx: fit.dx + dx, dy: fit.dy + dy }); pairs = []; res = []; update(); };
    const list = h('div', { class: 'tf-pairs', id: 'tfPairs' }, ...pairs.map((p, i) => h('div', { class: 'tf-pair' },
      h('span', { class: 'tf-no' }, String(i + 1)),
      h('span', { class: 'tf-pt' }, p.dst ? (res[i] != null && pairs.filter(q => q.dst).length > 1 ? tf('xato ${e} m', { e: fmt(res[i], 2) }) : tr('juftlandi')) : tr('xaritada joyini bosing…')),
      h('button', { type: 'button', class: 'ib sm', 'aria-label': tr('Olib tashlash'), title: tr('Olib tashlash'), onclick: () => { pairs.splice(i, 1); solve(); } }, svgIcon(IC.x)))));
    const err = fit.how === 'nuqta' && fit.err != null ? h('div', { class: 'tf-err' + (fit.err > 1 ? ' warn' : ''), id: 'tfErr' }, tf('Oʻrtacha xato ±${e} m', { e: fmt(fit.err, 2) })) : null;
    side.replaceChildren(...([
      seg, h('p', { class: 'tf-hint' }, hint),
      mode === 'nuqta' ? list : null, controls.panel,
      h('div', { class: 'tf-grp', id: 'tfShow' }, h('div', { class: 'tf-grp-h' }, tr('Xaritada')),
        ...([['pts', tr('S\'yomka nuqtalari'), '#f5f06a'], ['road', tr('OSM yoʻllari'), '#c58bff'], ['bld', tr('OSM binolari'), '#ffd84d']] as const).map(([k, name, col]) => h('label', { class: 'tf-grp-i' },
          h('input', { type: 'checkbox', id: `tfShow-${k}`, checked: vis[k], onchange: (e: Event) => { vis[k] = (e.target as HTMLInputElement).checked; applyVis(); } }),
          h('span', { class: 'tf-sw', style: `background:${col}` }), h('span', { class: 'tf-gn' }, name)))),
      groups.length ? h('div', { class: 'tf-grp', id: 'tfPlan' }, h('div', { class: 'tf-grp-h' }, tr('Chizma chiziqlari')),
        ...groups.map((g, i) => h('label', { class: 'tf-grp-i' },
          h('input', { type: 'checkbox', id: `tfPlan${i}`, checked: gOn[i], onchange: (e: Event) => { gOn[i] = (e.target as HTMLInputElement).checked; snap = snapOf(); update(); } }),
          h('span', { class: 'tf-sw', style: `background:${G_COL[i % G_COL.length]}` }),
          h('span', { class: 'tf-gn' }, g.name || tr('Chizma (bloksiz)')), h('span', { class: 'tf-gc' }, fmt(g.n))))) : null, mode === 'nuqta' && pairs.length ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'tfPairsOff', onclick: () => { pairs = []; res = []; solve(); } }, tr('Juftlarni tozalash')) : null,
      h('div', { class: 'tf-vals' }, ...([
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Siljish')), h('b', { id: 'tfShift' }, tf('${d} m', { d: fmt(Math.hypot(fit.dx, fit.dy), 1) }))),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Burilish, °')), rotIn),
        mode === 'sudrash' ? h('div', { class: 'tf-nudge', role: 'group', 'aria-label': tr('1 m ga surish') },
          h('button', { type: 'button', class: 'ib sm', title: tr('Gʻarbga 1 m'), onclick: () => nudge(-1, 0) }, '←'), h('button', { type: 'button', class: 'ib sm', title: tr('Shimolga 1 m'), onclick: () => nudge(0, 1) }, '↑'),
          h('button', { type: 'button', class: 'ib sm', title: tr('Janubga 1 m'), onclick: () => nudge(0, -1) }, '↓'), h('button', { type: 'button', class: 'ib sm', title: tr('Sharqqa 1 m'), onclick: () => nudge(1, 0) }, '→')) : null] as (HTMLElement | null)[]).filter((x): x is HTMLElement => !!x)),
      err,
      h('button', { type: 'button', class: 'btn btn-sm tf-reset', id: 'tfReset', onclick: () => { unlocked = false; pivot = -1; fit = { dx: 0, dy: 0, rot: 0, how: 'qol' }; pairs = []; res = []; update(); viewAll(); } }, tr('Boshlangʻich joy')),
      h('div', { class: 'tf-foot' },
        h('span', { class: 'spacer' }),
        h('button', { type: 'button', class: 'btn btn-sm', onclick: () => cancel() }, tr('Bekor qilish')),
        h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'tfSave', onclick: () => { close(); o.onDone(fit.dx || fit.dy || fit.rot || (fit.scale ?? 1) !== 1 ? fit : null); } }, tr('Saqlash'))),
      t.crs === 'mahalliy' && !unlocked && (fit.scale ?? 1) === 1 ? h('p', { class: 'tf-note' }, tr('Saqlanganda shu mahalliy tizim brauzerda eslab qolinadi: shu shahardagi keyingi s\'yomkalar oʻzi joyiga tushadi.')) : null] as (HTMLElement | null)[]).filter((x): x is HTMLElement => !!x));
  }

  /* ---------- xarita ---------- */
  const ml = (await import('maplibre-gl')).default as unknown as ML;
  await import('maplibre-gl/dist/maplibre-gl.css');
  await initEsriKey().catch(() => null);
  if (!wrap.isConnected) return;
  const style = worldStyle('sat', basePrefs().pal, getLang()) as { layers: Record<string, unknown>[] };
  // OSM bino chegaralari — sputnikdagi binolarni ajratib koʻrsatish uchun (yaqinda)
  // Esri bu hududda z18+ da «Map data not yet available» plitkasini beradi — 17 dan keyin kattalashtiriladi (sputnik yoʻqolmasin)
  const ss = (style as unknown as { sources: Record<string, { maxzoom?: number; type?: string }> }).sources; for (const k in ss) if (ss[k].type === 'raster') ss[k].maxzoom = 17;
  style.layers.push({ id: 'tf-road', type: 'line', source: 'kb', 'source-layer': 'transportation', minzoom: 13, filter: ['!in', 'class', 'rail', 'transit', 'path'] as never, layout: { 'line-cap': 'round' }, paint: { 'line-color': '#c58bff', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1, 19, 2.2], 'line-opacity': .85 } });
  style.layers.push({ id: 'tf-bld', type: 'line', source: 'kb', 'source-layer': 'building', minzoom: 14, paint: { 'line-color': '#ffd84d', 'line-width': 1, 'line-opacity': .8 } });
  map = new ml.Map({ container: mapBox, style: style as never, bounds: corners.map(F).reduce((b, p) => b.extend(p), new ml.LngLatBounds()), fitBoundsOptions: { padding: Math.min(100, mapBox.clientHeight * .15, mapBox.clientWidth * .15) }, maxZoom: 20, attributionControl: { compact: true } as never, dragRotate: false, pitchWithRotate: false, touchPitch: false });
  map.touchZoomRotate.disableRotation();
  map.addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right');
  const mm = map;
  const mCenter = new ml.Marker({ element: h('div', { class: 'tf-h tf-hc', title: tr('Sudrab suring') }), draggable: true }).setLngLat(center() as [number, number]);
  const mRot = new ml.Marker({ element: h('div', { class: 'tf-h tf-hr', title: tr('Sudrab buring') }, '⟲'), draggable: true }).setLngLat(rotHandle() as [number, number]);
  function viewAll() {
    const bounds = corners.map(F).reduce((b, p) => b.extend(p), new ml.LngLatBounds());
    mm.fitBounds(bounds, { padding: Math.min(100, mapBox.clientHeight * .15, mapBox.clientWidth * .15), duration: 250 });
  }
  mapBox.append(h('button', { type: 'button', id: 'tfAll', class: 'btn btn-sm', onclick: viewAll }, tr('Chizmani toʻliq koʻrish')));
  const grips = corners.map((corner, i) => {
    const grip = new ml.Marker({ element: h('div', { class: 'tf-h tf-grip g' + i, title: tr('Masshtabni oʻzgartirish') }), draggable: true });
    let start: LngLat, anchor: LngLat, initial: number;
    grip.on('dragstart', () => {
      pivot = (i + 2) % 4;
      start = F(corner); anchor = F(corners[pivot]); initial = fit.scale ?? 1;
    });
    grip.on('drag', () => {
      const p = grip.getLngLat();
      rescale(cornerScale(start, anchor, [p.lng, p.lat], c0[1], initial));
    });
    grip.on('dragend', () => update());
    return grip;
  });
  function syncGrips() {
    grips.forEach((grip, i) => {
      const el = grip.getElement();
      if (!unlocked || mode !== 'sudrash') { if (el.isConnected) grip.remove(); return; }
      el.classList.toggle('pin', pivot === i);
      grip.setLngLat(F(corners[i]));
      if (!el.isConnected) grip.addTo(mm);
    });
  }
  let pMarks: import('maplibre-gl').Marker[] = [];
  mCenter.on('drag', () => { const p = mCenter.getLngLat(); fit = man({ dx: (p.lng - c0[0]) * kx, dy: (p.lat - c0[1]) * KY }); pairs = []; res = []; update(true); });
  mRot.on('drag', () => { const p = mRot.getLngLat(), c = center(), kc = latK(c[1]); const a = Math.atan2(-(p.lng - c[0]) * kc, (p.lat - c[1]) * KY) * 180 / Math.PI; fit = man({ rot: Math.round(a * 100) / 100 }); pairs = []; res = []; update(true); });
  mRot.on('dragend', () => mRot.setLngLat(rotHandle() as [number, number]));
  mm.on('zoom', () => { if (mode === 'sudrash') mRot.setLngLat(rotHandle() as [number, number]); });

  function syncMarkers(): void {
    const drag = mode === 'sudrash';
    if (drag) { mCenter.setLngLat(center() as [number, number]).addTo(mm); mRot.setLngLat(rotHandle() as [number, number]).addTo(mm); } else { mCenter.remove(); mRot.remove(); }
    syncGrips();
    pMarks.forEach(m => m.remove()); pMarks = [];
    if (mode === 'nuqta') pairs.forEach((p, i) => {
      pMarks.push(new ml.Marker({ element: h('div', { class: 'tf-pm s' }, String(i + 1)) }).setLngLat(F(p.src) as [number, number]).addTo(mm));
      if (p.dst) pMarks.push(new ml.Marker({ element: h('div', { class: 'tf-pm d' }, String(i + 1)) }).setLngLat(p.dst as [number, number]).addTo(mm));
    });
    mapBox.classList.toggle('pick', mode === 'nuqta');
  }
  // sudrashda — kadrga bitta yangilash (chizma chiziqlari koʻp boʻlsa ham sichqoncha ortda qolmasin)
  let raf = 0;
  function update(dragging = false): void {
    if (dragging) { if (!raf) raf = requestAnimationFrame(() => { raf = 0; apply(true); }); return; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    apply(false);
  }
  function apply(dragging: boolean): void {
    const sp = mm.getSource('tf-pts') as import('maplibre-gl').GeoJSONSource | undefined; if (!sp) return;
    sp.setData(ptsGeo() as never);
    (mm.getSource('tf-box') as import('maplibre-gl').GeoJSONSource).setData(boxGeo() as never);
    (mm.getSource('tf-pair') as import('maplibre-gl').GeoJSONSource).setData(pairGeo() as never);
    if (plan.length) (mm.getSource('tf-plan') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(planGeo() as never);
    if (!dragging) { syncMarkers(); drawSide(); }
    else { syncValues(); syncGrips(); const s = side.querySelector('#tfShift'); if (s) s.textContent = tf('${d} m', { d: fmt(Math.hypot(fit.dx, fit.dy), 1) }); const r = side.querySelector<HTMLInputElement>('#tfRot'); if (r) r.value = String(Math.round(fit.rot * 100) / 100); if (mode === 'sudrash') mRot.setLngLat(rotHandle() as [number, number]); }
  }
  /** juftlardan hisob: ≥ 2 — siljish + burilish; 1 — faqat siljish (burilish oʻzgarmaydi) */
  function solve(): void {
    const ok = pairs.filter(p => p.dst) as { src: LngLat; dst: LngLat }[];
    if (ok.length >= 2) { const r = fitFromPairs(ok.map(p => [p.src, p.dst]), bb, fit.scale); res = r.res; fit = { scale: r.scale, dx: r.dx, dy: r.dy, rot: r.rot, how: 'nuqta', ...(ok.length > 2 ? { err: r.err } : {}) }; }
    else if (ok.length === 1) { const p = ok[0], q = F(p.src), kc = latK(q[1]); fit = { ...fit, dx: fit.dx + (p.dst[0] - q[0]) * kc, dy: fit.dy + (p.dst[1] - q[1]) * KY, how: 'nuqta' }; delete fit.err; res = [0]; }
    else res = [];
    update();
  }
  // 2 nuqta: s'yomka nuqtasi — eng yaqin (≤ 18 px) nuqtaga yopishadi; keyin xaritadagi joy
  mm.on('click', e => {
    if (mode !== 'nuqta') return;
    const last = pairs[pairs.length - 1];
    if (last && !last.dst) { last.dst = [e.lngLat.lng, e.lngLat.lat]; solve(); return; }
    if (pairs.length >= 6) return;
    let best = -1, bd = 18 * 18;
    for (let k = 0; k < snap.length; k++) { const q = mm.project(F(snap[k]) as [number, number]), d = (q.x - e.point.x) ** 2 + (q.y - e.point.y) ** 2; if (d < bd) { bd = d; best = k; } }
    if (best < 0) return;
    pairs.push({ src: [snap[best][0], snap[best][1]], dst: null }); drawSide(); syncMarkers();
  });
  // «style.load» — uslub tayyor (vektor manba ochilmasa ham: sputnik/OSM tarmogʻi yopiq boʻlsa, s'yomka baribir koʻrinadi)
  let ready = false;
  const init = () => {
    if (ready) return; ready = true;
    mm.addSource('tf-pts', { type: 'geojson', data: ptsGeo() as never });
    mm.addSource('tf-box', { type: 'geojson', data: boxGeo() as never });
    mm.addSource('tf-pair', { type: 'geojson', data: pairGeo() as never });
    if (o.site?.length) { mm.addSource('tf-site', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...o.site, o.site[0]] } } as never }); mm.addLayer({ id: 'tf-site', type: 'line', source: 'tf-site', paint: { 'line-color': '#ff4d4d', 'line-width': 2.2 } }); }
    mm.addLayer({ id: 'tf-box', type: 'line', source: 'tf-box', paint: { 'line-color': '#ffffff', 'line-width': 1.4, 'line-dasharray': [3, 2], 'line-opacity': .85 } });
    mm.addLayer({ id: 'tf-pts', type: 'circle', source: 'tf-pts', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 1.6, 18, 3.6], 'circle-color': ['interpolate', ['linear'], ['get', 'z'], zr[0], '#2ec4ff', (zr[0] + zr[1]) / 2, '#f5f06a', zr[1], '#ff5a36'], 'circle-stroke-color': '#111', 'circle-stroke-width': .5 } });
    // chizma chiziqlari nuqtalar ustida — bino burchaklari koʻrinsin
    if (plan.length) {
      mm.addSource('tf-plan', { type: 'geojson', data: planGeo() as never });
      mm.addLayer({ id: 'tf-plan', type: 'line', source: 'tf-plan', paint: { 'line-color': ['match', ['%', ['get', 'g'], G_COL.length], ...G_COL.flatMap((c, i) => [i, c]), '#ffffff'] as never, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, .8, 19, 1.6], 'line-opacity': .9 } });
    }
    applyVis();
    mm.addLayer({ id: 'tf-pair', type: 'line', source: 'tf-pair', paint: { 'line-color': '#ffffff', 'line-width': 1.5, 'line-dasharray': [1, 1.5] } });
    syncMarkers();
  };
  mm.once('style.load', init); if (mm.isStyleLoaded()) init();
  drawSide();
  (wrap as unknown as { __tf: unknown }).__tf = { get fit() { return fit; }, pairs: () => pairs, map: mm, F, src, plan: () => plan.length, snap: () => snap.length };
}
