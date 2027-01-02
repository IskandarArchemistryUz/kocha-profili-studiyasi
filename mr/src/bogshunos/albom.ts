/**
 * Bogʻshunos · Loyiha albomi (14.11.2026) — Bogʻshunosning oʻz «Varaqlar» boʻlimi (Koʻchasoz «Loyiha albomi» usulida, js/ks-albom.js).
 * Landshaft master reja natijalaridan A3 varaqlar toʻplami: har varaq — SVG (mm), ramka va asosiy yozuv (shtamp) bilan; PDF — ui/pdf.
 * Varaq faqat oʻz qadami hisoblangan boʻlsa chiqadi (maʼlumotsiz varaq yoʻq). Chegara doim qizil.
 * Raqamlar faqat hisobdan; N — norma (ShNQ 2.07.01-23, asl matndan), P — taxmin, A — xorijiy orientir, T — talqin.
 */
import type { BgSite, MPoly, Variant, XY } from './types';
import { bbox, area, len } from './grid';
import { REGISTRY_CITE } from './load';
import { garageRings, inventoryBalance } from './garaj';
import { plant } from './planting';
import { ASSORT, ASSORT_CITE, PHEN } from './assort';
import { csym, symOf } from './symbols';
import { sectionLines, profile, drawSection, shores, drawTypology, mainLake, SHORE, SURF, YETUK, type ShoreT, type Surf } from './kesim';
import { fauna, habRings, HAB, FAUNA_CITE } from './fauna';
import { nets, lampTree, netLim, NET, NKS } from './nets';
import { smeta } from './cost';
import { smetaVaraq } from './smetavaraq';
import { mpArea } from './masofa';
import { applyTreeEdits } from './edits';
import { akso } from './akso';
import { parkNorm } from './parknorm';
import { tojBelgi, turNomi, reyestrNomi } from './turlar';
import { asl, belgisiz, tarj, tarjSvg, tilBilan } from './albomtil';
import { FR, K, L, PH, PL, PW, R, RED, STH, STW, T, W2, WORK, X2, belgilar, clip, dec, expand, f2, fillD, fmt, idNol, jadval, legend, matn, matnEni, mp, nomli, north, para, proj, scaleBar, strokeD, table, ustun, yangiId, type LegIt, type Pj } from './varaq';
import { hovliAlbom } from './albomhovli';
import { PROG, base, border, isHov, maskD, offsets, panel, plan, planLeg, render, siteBB, sym, type AlbomSheet, type AlbomSrc } from './reja';
export { RED, fmt } from './varaq';
export type { AlbomSheet, AlbomSrc } from './reja';

/**
 * 16.12 (4-band, «Rejani Renderga»): tanlangan variantning illyustrativ bosh rejasi — tepadan, yozuvsiz, chegara chizigʻisiz.
 * AI render uchun asos: joylashuv (yoʻllar, zonalar, daraxt tojlari, binolar, atrof koʻchalari) aynan saqlanadi
 */
export function planArt(S: AlbomSrc, px = 2048): { svg: string; w: number; h: number } | null {
  const DO = S.D[S.chosen], V = DO?.V; if (!DO || !V) return null;
  idNol();
  const PLT = applyTreeEdits(S.C, plant(S.C, S.A, DO, S.cls), S.edits ?? [], DO);
  const bb = siteBB(S, isHov(S.site) ? 14 : 10), asp = (bb[3] - bb[1]) / Math.max(1, bb[2] - bb[0]);
  const w = 400, h = w * asp, P = proj(bb, { x: 0, y: 0, w, h }, undefined, true);
  const g = base(S, P, { trees: false }).replace(/<text[\s\S]*?<\/text>/g, '') + render(S, V, P, PLT, false);
  const W = asp >= 1 ? Math.round(px / asp) : px, H = asp >= 1 ? px : Math.round(px * asp);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${f2(w)} ${f2(h)}"><rect width="${f2(w)}" height="${f2(h)}" fill="#efede8"/>${g}</svg>`, w: W, h: H };
}

/** Bogʻ toifasi (ShNQ 2.07.01-23, 481-band) */
const KIND: Record<string, string> = { shahar: 'shahar bogʻi', tuman: 'tuman bogʻi', turarjoy: 'turar joy bogʻi' };

/* ---------- varaqlar ---------- */
/** Varaqlar toʻplami S.til da. Hovlining oʻz albomi bor: yirik reja, uylar, maydoncha masofalari */
export const buildAlbom = (S: AlbomSrc): AlbomSheet[] => tilBilan(S.til ?? 'uz', () => (isHov(S.site) && S.D[S.chosen] ? hovliAlbom(S) : bogAlbom(S)));
/** uzun yozuv bitta qatorga sigʻsin; yozuv avval tarjima qilinadi */
const qisqa = (s: string, n: number): string => { const t = belgisiz(tarj(s)); return asl(t.length > n ? t.slice(0, n - 1) + '…' : t); };
function bogAlbom(S: AlbomSrc): AlbomSheet[] {
  idNol();
  const { A, C, site } = S, DO = S.D[S.chosen], V = DO?.V, Vs = A.visitors, PN = parkNorm(site, false), ua = PN.ua, G = C.G, ids = (['A', 'B', 'C'] as const).filter(k => S.D[k]);
  const date = S.date ?? new Date().toLocaleDateString('ru-RU'), out: { id: string; title: string; scale?: string; body: string }[] = [];
  const push = (id: string, title: string, body: string, scale?: string) => out.push({ id, title, body, scale });
  /** shartli belgilar faqat chizmada bor narsadan: rangi chizilgan SVG da uchramagan belgi tushib qoladi */
  const legB = (svg: string, x: number, y: number, its: LegIt[], title?: string, fs?: number, fit?: { maxY: number; colW: number }) => legend(x, y, its.filter(i => svg.includes(`"${i.c}"`) && (!i.s || i.s === 'none' || svg.includes(`"${i.s}"`))), title, fs, fit);
  const W = WORK;
  const PLT0 = DO ? applyTreeEdits(C, plant(C, A, DO, S.cls), S.edits ?? [], DO) : null;

  /* 1. Titul */
  {
    let g = T(W.x, W.y + 18, 'LANDSHAFT MASTER REJA', { s: 4, c: K.acc, w: 700 }) + T(W.x, W.y + 34, asl(site.name), { s: 11, w: 700 }) + T(W.x, W.y + 44, `${site.place} · ${fmt(A.areaHa, 2)} ga · ${KIND[site.kind] ?? 'bogʻ'}${site.rekonstruksiya ? ', rekonstruksiya' : ''}`, { s: 4, c: K.mut });
    if (V) g += T(W.x, W.y + 54, `Tanlangan konsepsiya: ${V.name}`, { s: 3.6 });
    const kp: [string, string][] = [[fmt(A.areaHa, 2), 'ga — maydon'], [fmt(Vs.N1), 'kishi bir vaqtda'], [fmt(A.trees.n), 'mavjud daraxt'], ...(V ? [[`${fmt(V.m.greenPct, 1)} %`, 'koʻkalamzor'] as [string, string]] : [])];
    kp.forEach(([v, l], i) => { const x = W.x + i * 48; g += L(x, W.y + 70, x, W.y + 92, K.line, 0.3) + T(x + 3, W.y + 82, v, { s: 8, w: 700, c: K.acc }) + T(x + 3, W.y + 89, l, { s: 2.6, c: K.mut }); });
    const r = { x: W.x + 190, y: FR.y + 3, w: W.w - 190, h: FR.h - STH - 8 }, P = proj(siteBB(S, 6), r, undefined, true);
    g += (V && PLT0 ? clip(r, render(S, V, P, PLT0)) : base(S, P, { trees: 'full' }) + border(S, P)) + north(r.x + r.w - 6, r.y + 2);
    g += para(W.x, W.y + 104, 185, `Albom Bogʻshunos qadamlari boʻyicha avtomatik yigʻilgan: atrof va joy tahlili, cheklovlar, tashrif modeli va dastur, uch variant, bosh reja, daraxtlarni saqlash, ekish va fasllar, kesimlar va qirgʻoqlar, yashash muhitlari va fauna, suv va sugʻorish, muhandislik tarmoqlari, TIK, smeta va normalar. Raqamlar hisobdan; taxminlar «P» belgisi bilan.`, 2.8, 1.45, K.mut).g;
    push('titul', 'Titul varagʻi', g);
  }
  /* 2. Umumiy maʼlumotlar — keyin (varaqlar roʻyxati kerak) */
  push('umumiy', 'Umumiy maʼlumotlar', '');

  /* 3. Atrof tahlili */
  {
    const Rs = offsets(S, [300, 1000]), bb = expand(bbox(Rs[1].flat()), 20), r = { x: W.x, y: W.y, w: 250, h: W.h }, P = proj(bb, r);
    let m = R(r.x, r.y, r.w, r.h, K.land, 'none', 0);
    for (const f of S.data.osm) { if (f.kind === 'pg' && ((f.k === 'leisure' && ['park', 'garden'].includes(f.v)) || (f.k === 'landuse' && ['grass', 'forest'].includes(f.v)))) m += fillD(mp(P, f.g as MPoly), K.green); if (f.kind === 'pg' && (f.k === 'water' || f.v === 'water')) m += fillD(mp(P, f.g as MPoly), K.water); }
    for (const f of S.data.osm) if (f.kind === 'pg' && f.k === 'building') m += fillD(mp(P, f.g as MPoly), K.block);
    const RW: Record<string, number> = { trunk: 0.9, primary: 0.8, secondary: 0.6, tertiary: 0.45, residential: 0.25, unclassified: 0.25, service: 0.12 };
    for (const f of S.data.osm) if (f.k === 'highway' && f.kind === 'ln' && RW[f.v]) m += strokeD(P.ln(f.g as XY[]), '#fff', RW[f.v]);
    for (const f of S.data.osm) if (f.k === 'waterway' && f.kind === 'ln') m += strokeD(P.ln(f.g as XY[]), K.waterL, 0.4);
    Rs.forEach((rg, i) => { m += strokeD(P.d(rg), K.ink, 0.3, ' stroke-dasharray="1.4 0.9"'); const top = rg.flat().reduce((b, q) => (q[1] > b[1] ? q : b), [0, -1e9] as XY), [x, y] = P.p(top); m += T(x, y - 1.2, i ? '1 km' : '300 m', { s: 2.6, w: 700, a: 'middle' }); });
    for (const f of S.data.osm) if (f.k === 'highway' && f.v === 'bus_stop') { const [x, y] = P.p((f.g as XY[])[0]); m += `<circle cx="${f2(x)}" cy="${f2(y)}" r=".8" fill="${K.acc2}"/>`; }
    for (const f of S.data.osm) if (f.v === 'subway_entrance') { const [x, y] = P.p((f.g as XY[])[0]); m += R(x - 1.1, y - 1.1, 2.2, 2.2, K.acc, 'none', 0); }
    m += fillD(P.d([site.boundary]), K.green2, ' fill-opacity=".35"') + border(S, P, 0.7);
    let g = clip(r, m) + north(r.x + r.w - 6, r.y + 3) + scaleBar(r.x + 4, r.y + r.h - 8, P);
    const x2 = r.x + r.w + 8, w2 = W.x + W.w - x2;
    const lg = legB(g, x2, W.y, [{ t: 'line', c: RED, l: 'Loyiha chegarasi' }, { t: 'dash', c: K.ink, l: 'Chegaradan 300 m va 1 km' }, { t: 'fill', c: K.green, l: 'Bogʻlar, maysa (OSM)' }, { t: 'fill', c: K.block, l: 'Binolar (OSM)' }, { t: 'dot', c: K.acc2, l: 'Avtobus bekati' }, { t: 'fill', c: K.acc, s: K.acc, l: 'Metro kirishi' }]);
    g += lg.g;
    const t1 = table(x2, W.y + lg.h + 5, [['Koʻrsatkich', w2 - 30], ['Qiymat', 30, 'r']], [['Aholi, chegaradan 300 m', `${fmt(A.pop.r300)} kishi`], ['Aholi, 1 km', `${fmt(A.pop.r1000)} kishi`], ['Bekatlar ≤ 300 m', `${A.stops.length}`], ['Metro', A.metro ? `«${asl(A.metro.name)}», ${fmt(A.metro.d)} m` : '—'], ['Bogʻchalar / maktablar ≤ 500 m', `${A.kinder} / ${A.schools}`]]);
    g += t1.g;
    if (A.parks.length) g += table(x2, W.y + lg.h + t1.h + 10, [['Yaqin bogʻlar (≤ 1 km)', w2 - 34], ['ga', 14, 'r'], ['m', 20, 'r']], A.parks.slice(0, 6).map(p => [p.name ? asl(p.name) : 'nomsiz', fmt(p.ha, 1), fmt(p.d)])).g;
    g += para(x2, W.y + W.h - 14, w2, `Aholi: ${S.data.popSrc} (A). Xarita: OpenStreetMap hissadorlari (ODbL).`, 2, 1.35, K.mut).g;
    push('atrof', 'Atrof tahlili', g, `1:${fmt(P.N)}`);
  }

  /* 4. Joy tahlili: 6 modul */
  {
    const cw = (W.w - 2 * 8) / 3, ch = (W.h - 6) / 2, cells = [0, 1, 2, 3, 4, 5].map(i => ({ x: W.x + (i % 3) * (cw + 8), y: W.y + Math.floor(i / 3) * (ch + 6), w: cw, h: ch }));
    const ev: number[] = []; for (let k = 0; k < G.n; k++) if (C.site[k] && Number.isFinite(C.E[k])) ev.push(C.E[k]);
    const rel = ev.length > 0, z0 = rel ? Math.floor(ev.reduce((a, b) => Math.min(a, b))) : 0, z1 = rel ? Math.ceil(ev.reduce((a, b) => Math.max(a, b))) : 0, relYoq = 'relyef maʼlumoti yoʻq, geodezik syomka kerak';   // reduce: katta hududda 100 mingdan ortiq qiymat funksiya argumentiga sigʻmaydi
    const mod = (i: number, title: string, sub: string, draw: (P: Pj, r: { x: number; y: number; w: number; h: number }) => string, leg?: LegIt[]) => {
      const c = cells[i]; return panel(c.x, c.y, c.w, c.h, `${i + 1}. ${title}`, sub, r => { const lw = leg ? 44 : 0, rr = { x: r.x, y: r.y, w: r.w - lw, h: r.h }, P = proj(siteBB(S, 10), rr, undefined, true); const d = draw(P, rr); return clip(rr, d) + (leg ? legB(d, r.x + r.w - lw + 2, r.y + 2, leg, '', 2.1).g : ''); });
    };
    let g = '';
    const RAMP = ['#f3eee2', '#e8dcc2', '#dcc8a2', '#cdb384', '#bb9b69', '#a5825a'];
    g += mod(0, 'Relyef', rel ? `${fmt(z0)}–${fmt(z1)} m, farq ${fmt(z1 - z0)} m · ${A.relief.src}` : relYoq, P => {
      if (!rel) return base(S, P, { trees: false }) + border(S, P, 0.5);
      let s = ''; const st = (z1 - z0) / RAMP.length;
      RAMP.forEach((c, b) => { const mk = G.u8(); for (let k = 0; k < G.n; k++) mk[k] = C.site[k] && C.E[k] >= z0 + b * st ? 1 : 0; s += fillD(maskD(P, G, mk), c); });
      for (let z = Math.ceil(z0 / 2) * 2; z <= z1; z += 2) { const mk = G.u8(); for (let k = 0; k < G.n; k++) mk[k] = C.site[k] && C.E[k] >= z ? 1 : 0; s += strokeD(maskD(P, G, mk), '#8a6f4e', 0.12, ' stroke-opacity=".7"'); }
      for (const l of C.lakes) s += fillD(mp(P, l), K.water);
      return s + border(S, P, 0.5);
    }, [{ t: 'fill', c: RAMP[0], l: `${fmt(z0)} m` }, { t: 'fill', c: RAMP[5], l: `${fmt(z1)} m` }, { t: 'line', c: '#8a6f4e', l: 'Gorizontal 2 m' }].slice(0, rel ? 3 : 0) as LegIt[]);
    const SC: [number, number, string, string][] = [[0, 5, '#e9efe1', '≤ 5 % — MGN'], [5, 8, '#f3e0a8', '5–8 % — rampa'], [8, 12, '#eba86a', '8–12 % — zina'], [12, 999, '#c9573a', '> 12 %']];
    g += mod(1, 'Nishab', rel ? `Median ${fmt(A.relief.slopeMed, 1)} %; > 8 % — ${fmt(A.relief.over8 * 100)} % hudud` : relYoq, P => {
      if (!rel) return base(S, P, { trees: false }) + border(S, P, 0.5);
      let s = ''; for (const [a, b, c] of SC) { const mk = G.u8(); for (let k = 0; k < G.n; k++) mk[k] = C.site[k] && !C.water[k] && ((C.S[k] > a && C.S[k] <= b) || (a === 0 && C.S[k] === 0)) ? 1 : 0; s += fillD(maskD(P, G, mk), c); }
      for (const l of C.lakes) s += fillD(mp(P, l), K.water); return s + border(S, P, 0.5);
    }, rel ? SC.map(c => ({ t: 'fill' as const, c: c[2], l: c[3] })) : []);
    const DC: [number, number, string, string][] = [[0, 20, '#c9dcb4', '< 20 sm'], [20, 40, '#8db77a', '20–40 sm'], [40, 60, '#4f8a4c', '40–60 sm'], [60, 999, '#2c5a2f', '≥ 60 sm']];
    g += mod(2, 'Mavjud daraxtlar', A.trees.n ? `${fmt(A.trees.n)} daraxt, ${A.trees.species} tur; ≥ 40 sm — ${fmt(A.trees.big40)}` : 'daraxtlar roʻyxati yoʻq, joyida xatlov kerak', P => {
      const inventory = C.garageTrees?.length ? [...C.trees, ...C.garageTrees] : C.trees;
      let s = base(S, P, { paths: true }); for (const [a, b, c] of DC) for (const t of inventory) if (t.d >= a && t.d < b) { const [x, y] = P.p(t.p); s += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(Math.max(0.35, Math.max(1.5, t.c / 2) * P.k))}" fill="${c}" fill-opacity=".85"/>`; }
      return s + border(S, P, 0.5);
    }, DC.map(c => ({ t: 'dot' as const, c: c[2], l: `dbh ${c[3]}` })));
    g += mod(3, 'Mavjud yoʻllar va kirishlar', `${C.paths.length} ta chiziq, ${fmt(C.paths.reduce((s, p) => s + len(p.g), 0))} m (OSM)`, P => {
      let s = base(S, P, { trees: 'faint' }); for (const p of C.paths) s += strokeD(P.ln(p.g), K.ink, p.h === 'service' ? 0.45 : 0.3, p.h === 'steps' ? ' stroke-dasharray=".4 .3"' : ''); return s + border(S, P, 0.5);
    });
    { // 5. turlar ulushi
      const c = cells[4], top = A.trees.top.slice(0, 10), mx = top[0]?.[1] || 1, rh = 6;
      let s = T(c.x, c.y + 3.6, '5. Asosiy turlar', { s: 3.2, w: 700 }) + T(c.x, c.y + 7.4, top.length ? `${A.trees.species} tur; birinchi 10 tasi, ulush %` : 'daraxtlar roʻyxati yoʻq, joyida xatlov kerak', { s: 2.3, c: K.mut });
      top.forEach(([k, v], i) => { const y = c.y + 11 + i * rh; s += T(c.x, y + 3.8, reyestrNomi(k), { s: 2.5 }) + R(c.x + 48, y + 1.2, (c.w - 62) * v / mx, 3.4, k === 'Yuksak aylant' ? RED : K.green2, 'none', 0) + T(c.x + c.w, y + 3.8, `${fmt(v, 1)} %`, { s: 2.4, a: 'end', c: K.mut }); });
      if (top.some(([k]) => k === 'Yuksak aylant')) s += T(c.x, c.y + c.h - 2, 'Qizil — Ailanthus altissima (invaziv, olib tashlanadi)', { s: 2.1, c: RED });
      g += s;
    }
    { // 6. pasport
      const c = cells[5];
      g += T(c.x, c.y + 3.6, '6. Hudud pasporti', { s: 3.2, w: 700 }) + table(c.x, c.y + 9, [['Koʻrsatkich', c.w - 40], ['Qiymat', 40, 'r']], [['Maydon', `${fmt(A.areaHa, 2)} ga`], ['Perimetr', `${fmt(A.perim)} m`], ['Koʻl (hudud ichida)', `${fmt(A.water.lakeM2)} m²`], ['Kanal (hudud ichida)', `${fmt(A.water.canalM)} m`], ['Balandlik', rel ? `${fmt(A.relief.min, 1)}–${fmt(A.relief.max, 1)} m` : '—'], ['Nishab > 5 % / > 8 %', rel ? `${fmt(A.relief.over5 * 100)} / ${fmt(A.relief.over8 * 100)} %` : '—'], ['Daraxtlar (tasdiqlangan)', `${fmt(A.trees.n)} (${fmt(A.trees.verified)})`], ['Toj soyasi', `${fmt(A.trees.canopy, 1)} %`], ['dbh median / P90', `${fmt(A.trees.dbhMed)} / ${fmt(A.trees.dbhP90)} sm`]], { rh: 5.6 }).g
        + para(c.x, c.y + c.h - 9, c.w, `Daraxtlar: ${REGISTRY_CITE}.`, 1.9, 1.3, K.mut).g;
    }
    push('joy', 'Joy tahlili', g);
  }

  /* 5. Imkoniyat va cheklovlar */
  {
    const CLS: [number, string, string][] = [[2, '#e7a39a', 'Qurilish mumkin emas: kanal sohili, binolar'], [1, '#f2d98f', 'Cheklangan: daraxt ildiz zonasi, > 8 %, shovqin, qirgʻoq'], [0, '#cfe3bf', 'Erkin']];
    const r = PL, P = proj(siteBB(S, 8), r);
    let m = ''; for (const [v, c] of CLS) { const mk = G.u8(); for (let k = 0; k < G.n; k++) mk[k] = S.cls[k] === v ? 1 : 0; m += fillD(maskD(P, G, mk), c); }
    for (const l of C.lakes) m += fillD(mp(P, l), K.water); for (const c of C.canals) m += strokeD(P.ln(c), K.waterL, Math.max(0.5, 5 * P.k));
    let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
    const Kc = A.constraints, Vm = V?.m;
    const t = table(X2, W.y, [[ua ? 'Talab (ДБН Б.2.2-12:2019)' : 'Talab (ShNQ 2.07.01-23)', W2 - 68], ['Norma', 30, 'r'], ['Loyiha', 30, 'r'], ['', 8, 'c']], [
      [ua ? 'Min. maydon (п. 8.2.5)' : `Min. maydon (481/490${site.rekonstruksiya ? ', −20 %' : ''})`, A.minHa == null ? '—' : `≥ ${fmt(A.minHa, ua ? 2 : 1)} ga`, `${fmt(A.areaHa, 2)} ga`, A.minOk ? '✓' : '✗'],
      ...(Vm ? [[ua ? 'Koʻkalamzor (табл. 8.2)' : 'Koʻkalamzor (491)', `≥ ${ua ? PN.green : 70} %`, `${fmt(Vm.greenPct, 1)} %`, Vm.greenPct >= (ua ? PN.green : 70) ? '✓' : '✗']] : []),
      ua ? ['Bir vaqtdagi tashrif (п. 8.2.4)', Vs.q == null ? '—' : `≤ ${Vs.q} kishi/ga`, '—', '—'] : ['Bir vaqtdagi tashrif (501)', `≤ ${Vs.q} kishi/ga`, `${fmt(Vs.perHa)}`, Vs.perHa <= (Vs.q ?? 0) ? '✓' : '✗'],
      [ua ? 'Daraxt, suv saqlanadi (п. 8.2.5)' : 'Daraxt, suv saqlanadi (480)', 'saqlash', Vm ? `${Vm.conflict} ziddiyat` : '—', Vm && Vm.conflictBig === 0 ? '✓' : '!']]);
    g += T(X2, W.y - 2, 'Normalar tekshiruvi', { s: 3, w: 700 }) + t.g;
    const lg = legB(g, X2, W.y + t.h + 8, [...CLS.map(c => ({ t: 'fill' as const, c: c[1], l: c[2] })), { t: 'fill', c: K.water, l: 'Suv' }, { t: 'line', c: RED, l: 'Loyiha chegarasi' }]);
    g += lg.g + table(X2, W.y + t.h + lg.h + 14, [['Mintaqa', W2 - 48], ['Maydon', 48, 'r']], [['Erkin', `${fmt(Kc.green / 1e4, 2)} ga`], ['Cheklangan', `${fmt(Kc.yellow / 1e4, 2)} ga`], ['Mumkin emas', `${fmt(Kc.red / 1e4, 2)} ga`], ['Suv', `${fmt(Kc.water / 1e4, 2)} ga`]]).g;
    g += para(X2, W.y + W.h - 22, W2, `Kanal sohil mintaqasi ${Kc.canalStrip} m, qirgʻoq ${Kc.shore} m, magistral shovqini ${Kc.noise} m — foydalanuvchi kiritgan qiymatlar (P); kanal uchun nizom matni tekshirilsin. Ildiz zonasi: 12 × dbh (A, BS 5837:2012).`, 2.2, 1.35, K.mut).g;
    push('cheklov', 'Imkoniyat va cheklovlar', g, `1:${fmt(P.N)}`);
  }

  /* 6. Tashrif modeli va dastur (Ukraina: tashrif ulushi va xizmatlar jadvali DBN da yoʻq — varaq chiqmaydi) */
  if (!ua) {
    let g = T(W.x, W.y + 6, `N₁ = min(A·q; P·s/k) = min(${fmt(Vs.A, 2)}·${Vs.q}; ${fmt(Vs.P)}·${fmt(Vs.s[0], 2)}/${Vs.k}) = min(${fmt(Vs.capacity)}; ${fmt(Vs.demand)}) = ${fmt(Vs.N1)} kishi`, { s: 4.6, w: 700 })
      + T(W.x, W.y + 13, `N kun = min(P·s; A·q·k) = ${fmt(Vs.Nday)} kishi/kun`, { s: 3.6 })
      + T(W.x, W.y + 19, 'A — maydon, ga; q — 501-band (N); P — 1 km aholisi (GHS-POP, A); s — tashrif ulushi (34-jadval, N); k — aylanma koeffitsiyenti (T)', { s: 2.4, c: K.mut });
    const kp: [string, string][] = [[fmt(Vs.N1), 'kishi — bir vaqtda'], [fmt(Vs.Nday), 'kishi/kun'], [fmt(Vs.perHa), 'kishi/ga'], [fmt(A.toilets), 'hojatxona (1 / 500 kishi, T)']];
    kp.forEach(([v, l], i) => { const x = W.x + i * (W.w / 4); g += L(x, W.y + 26, x, W.y + 50, K.line, 0.3) + T(x + 3, W.y + 40, v, { s: 10, w: 700, c: K.acc }) + T(x + 3, W.y + 47, l, { s: 2.6, c: K.mut }); });
    g += T(W.x, W.y + 62, `Xizmatlar dasturi — 33-jadval, ${fmt(Vs.N1)} kishiga`, { s: 3.2, w: 700 }) + table(W.x, W.y + 66, [['Xizmat', 90], ['1 000 kishiga (N)', 50, 'r'], ['Kerak', 50, 'r']], A.program.map(p => [p.k, p.norm, p.need]), { rh: 6 }).g;
    const bx = W.x + 210, B: [string, number, string][] = [['Sigʻim A·q (501)', Vs.capacity, K.green2], ['Talab P·s/k', Vs.demand, K.acc2], ['Hisobiy N₁', Vs.N1, K.acc]], mx = Math.max(...B.map(b => b[1]));
    g += T(bx, W.y + 62, `Sigʻim va talab: ${Vs.capacity <= Vs.demand ? 'maydon cheklaydi' : 'aholi talabi cheklaydi'}`, { s: 3.2, w: 700 });
    B.forEach(([l, v, c], i) => { const y = W.y + 70 + i * 12; g += T(bx, y + 5, l, { s: 2.8 }) + R(bx + 50, y, (W.x + W.w - bx - 78) * v / mx, 7, c, 'none', 0) + T(W.x + W.w, y + 5, `${fmt(v)} kishi`, { s: 2.8, a: 'end', c: K.mut }); });
    push('dastur', 'Tashrif modeli va dastur', g);
  }

  /* 7. Konsepsiya: uch variant */
  if (ids.length) {
    const n = ids.length, cw = (W.w - (n - 1) * 6) / n, ph = W.h - 62; let g = '';
    const bb = siteBB(S, 10), Pn = Math.max(...ids.map((_, i) => proj(bb, { x: 0, y: 0, w: cw, h: ph - 22 }).N + i * 0));
    ids.forEach((id, i) => {
      const Vi = S.D[id]!.V, x = W.x + i * (cw + 6), r = { x, y: W.y + 22, w: cw, h: ph - 22 }, P = proj(bb, r, Pn);
      g += T(x, W.y + 5, asl(tarj(Vi.name) + (id === S.chosen ? `  ✓ ${tarj('tanlandi')}` : '')), { s: 3.6, w: 700, c: id === S.chosen ? K.acc : K.ink }) + para(x, W.y + 7, cw, Vi.desc, 2.3, 1.35, K.mut, 4).g + clip(r, plan(S, Vi, P));
    });
    g += scaleBar(W.x + W.w - 40, W.y + ph - 6, proj(bb, { x: 0, y: 0, w: cw, h: ph - 22 }, Pn));
    const M = (k: string, f: (v: Variant) => string) => [k, ...ids.map(i => f(S.D[i]!.V))], cwT = (W.w - 70) / n;
    g += table(W.x, W.y + ph + 2, [['Koʻrsatkich', 70], ...ids.map(i => [i, cwT, 'r'] as [string, number, 'r'])], [M('Darvozalar / yoʻllar, m', v => `${v.m.gates} / ${fmt(v.m.pathLen)}`), M('Qattiq yuza, m² / yashil, %', v => `${fmt(v.m.hard)} / ${fmt(v.m.greenPct, 1)}`), M('Zina / rampa, m', v => `${fmt(v.m.zina)} / ${fmt(v.m.rampa)}`), M(C.ua ? 'Koʻpriklar / daraxt ziddiyati (≥ 40 sm)' : 'Koʻpriklar / daraxt ziddiyati (kesish taqiqlangan)', v => `${v.bridges.length} / ${v.m.conflict} (${v.m.conflictBig})`), M('Sugʻorish, m³/sut (P)', v => `${fmt(v.m.irrLo)}–${fmt(v.m.irrHi)}`)], { rh: 5.4 }).g;
    push('variant', 'Konsepsiya: uch variant', g, `1:${fmt(Pn)}`);
  }

  const suvBor = C.lakes.length + C.canals.length > 0;
  if (V && DO) {
    /* 8. Zonalar va oqimlar */
    {
      const r = PL, P = proj(siteBB(S, 8), r);
      let m = base(S, P, { trees: 'faint' });
      for (const [k, c] of PROG) if (V.prog[k]) m += fillD(mp(P, V.prog[k]), c);
      const fm = Math.max(1e-9, ...DO.ods.map(o => o.f));
      for (const o of [...DO.ods].sort((a, b) => a.f - b.f)) if (o.path.length > 1) m += strokeD(P.ln(o.path), K.acc, 0.25 + 2.2 * o.f / fm, ' stroke-opacity=".35"');
      for (const gt of V.gates) { const [x, y] = P.p(gt.p); m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(1.2 + 2 * gt.f / Math.max(1e-9, ...V.gates.map(q => q.f)))}" fill="#fff" stroke="${K.acc}" stroke-width=".45"/>`; }
      let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2;
      g += para(x2, W.y, w2, `Oqimlar: har manba (metro, bekatlar, turar joy sektorlari, ijtimoiy obyektlar) eng yaqin darvozaga, u yerdan ichki manzillarga; 3 m toʻrda eng arzon yoʻl — nishab (≤ 5 % ×1; 5–8 % ×1,6; 8–12 % ×3; > 12 % ×8), daraxt ildiz zonasi va mavjud yoʻl hisobga olinadi; umumiy yoʻllar birlashtiriladi (T). Chiziq qalinligi — oqim.`, 2.5, 1.4).g;
      g += legB(g, x2, W.y + 42, [{ t: 'line', c: K.acc, l: 'Manba–manzil oqimi' }, { t: 'dot', c: '#fff', s: K.acc, l: 'Darvoza (oʻlcham — oqim)' }, ...PROG.filter(([k]) => V.prog[k]?.length).map(([, c, l]) => ({ t: 'fill' as const, c, l })), { t: 'line', c: RED, l: 'Loyiha chegarasi' }]).g;
      push('zona', `Zonalar va oqimlar — ${V.name}`, g, `1:${fmt(P.N)}`);
    }
    /* 9. Bosh reja + eksplikatsiya */
    {
      const r = PL, P = proj(siteBB(S, 8), r);
      let g = clip(r, plan(S, V, P, { trees: 'full', items: true })) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2;
      const t = table(x2, W.y, [['№  Element', w2 * 0.42], ['Qoida / miqdor', w2 * 0.58, 'r']], [...V.items.map((it, i) => [asl(`${i + 1}  ${tarj(it.name.replace(' (suvga qaragan)', ''))}`), dec(it.rule.replace(' (tekislash)', ''))]),
        ['Asosiy / ikkinchi yoʻl', `${fmt(V.m.asosiy)} / ${fmt(V.m.ikkinchi)} m`], ['Soʻqmoq / sohil yoʻli', `${fmt(V.m.soqmoq)} / ${fmt(V.m.sohil)} m`], ['Rampa / zina', `${fmt(V.m.rampa)} / ${fmt(V.m.zina)} m`], ['Koʻpriklar', `${V.bridges.length} ta`], ['Oʻtloq', `${fmt(V.m.meadow)} m²`], ['Botqoq qirgʻoq', `${fmt(V.m.wetland)} m²`], ['Yomgʻir bogʻlari', `${fmt(V.m.rain)} m²`]], (() => { const rh = Math.min(5, (FR.y + FR.h - STH - 4 - W.y) * 0.6 / (V.items.length + 8)); return { fs: Math.min(2.15, rh * 0.62), rh }; })());
      g += T(x2, W.y - 2, 'Eksplikatsiya', { s: 3, w: 700 }) + t.g + legB(g, x2, W.y + t.h + 6, planLeg(V, suvBor), 'Shartli belgilar', 2.1, { maxY: FR.y + FR.h - STH - 4, colW: w2 / 2 }).g;
      push('bosh', `Bosh reja — ${V.name}`, g, `1:${fmt(P.N)}`);
    }
    /* 10. Daraxtlarni saqlash rejasi — ekish moduli qarorlari bilan */
    const PLT = PLT0!;
    if (C.trees.length || C.garageTrees?.length) {
      const r = PL, P = proj(siteBB(S, 8), r), D = PLT.decisions;
      const { counts: CC, rows, lawBal: LB } = inventoryBalance(C, PLT), taqiq = PLT.law.filter((q, i) => q && D[i] === 'kesiladi' && q.decision !== 'kesiladi' && q.decision !== 'kochiriladi').length;
      const COL: Record<string, string> = { kochiriladi: '#b5651d', yol_suriladi: '#7a3fa8', kesiladi: RED, protect: '#a22078', review: '#485c72' };
      let m = plan(S, V, P, { gates: false }).replace(/<circle[^>]*fill-opacity="\.25"\/>/g, '');
      if (rows.length) for (const ring of garageRings(S.data)) {
        m += `<path d="${P.d([ring])}" fill="none" stroke="#245fa6" stroke-width=".45" stroke-dasharray="2 1"/>`;
      }
      const drawTree = (t: typeof S.data.trees[number], c: string) => {
        const [x, y] = P.p(t.p), rr = Math.max(0.5, Math.max(1.5, t.c / 2) * P.k);
        if (c === 'protect' || c === 'review') {
          m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rr)}" fill="${COL[c]}" fill-opacity=".75" stroke="${COL[c]}" stroke-width=".3"/>`;
          return;
        }
        if (c === 'saqlanadi') m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rr)}" fill="${K.green2}" fill-opacity=".6" stroke="#4f7a45" stroke-width=".1"/>`;
        else if (c === 'yol_suriladi') m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rr)}" fill="${K.green2}" fill-opacity=".6" stroke="${COL[c]}" stroke-width=".45"/>`;
        else m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rr)}" fill="none" stroke="${COL[c]}" stroke-width=".3"/>` + L(x - rr * 0.7, y - rr * 0.7, x + rr * 0.7, y + rr * 0.7, COL[c], 0.3) + L(x - rr * 0.7, y + rr * 0.7, x + rr * 0.7, y - rr * 0.7, COL[c], 0.3);
      };
      C.trees.forEach((t, i) => drawTree(t, D[i]));
      for (const { tree, action } of rows) drawTree(tree, action);
      let g = clip(r, m) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2;
      const t = table(x2, W.y, [['Qaror', w2 - 26], ['Soni', 26, 'r']], [['Saqlanadi', fmt(CC.saqlanadi)], ...(ua ? [[rows.length ? 'Koʻchiriladi' : 'Koʻchiriladi (dbh < 40 sm, T)', fmt(CC.kochiriladi)], ['Saqlanadi, yoʻl suriladi (≥ 40 sm, п. 8.2.5)', fmt(CC.yol_suriladi)], [rows.length ? 'Kesiladi' : 'Kesiladi — Ailanthus (invaziv, T)', fmt(CC.kesiladi)]]
          : [['Koʻchiriladi: 15 sm gacha (VMQ-342)', fmt(CC.kochiriladi)], ['Saqlanadi, yoʻl suriladi (VMQ-464)', fmt(CC.yol_suriladi)], ['Kesiladi: kam qimmatli tur (VMQ-464)', fmt(CC.kesiladi)], ...(taqiq ? [['Olib tashlangan, lekin kesish taqiqlangan', fmt(taqiq)]] : []),
            ...(LB ? [['Ruxsatnoma toʻlovi, mln soʻm (VMQ-86)', fmt(LB.feeSom / 1e6, 1)], ['Kompensatsiya koʻchatlari (VMQ-86)', fmt(LB.compSaplings)], ...(LB.review ? [['Turi yoki diametri tekshiriladi', fmt(LB.review)]] : [])] : [])]),
        ...(CC.protect ? [['Saqlanishi shart obyektlar', fmt(CC.protect)]] : []), ...(CC.review ? [['Tekshirilsin', fmt(CC.review)]] : []),
        ['Jami (reyestr)', fmt(C.trees.length + rows.length)]]);
      const legendTrees = legB(g, x2, W.y + t.h + 6, [{ t: 'dot', c: K.green2, s: '#4f7a45', l: 'Saqlanadi' }, { t: 'dot', c: K.green2, s: COL.yol_suriladi, l: 'Saqlanadi — yoʻl suriladi' }, { t: 'x', c: COL.kochiriladi, l: 'Koʻchiriladi' }, ...(CC.kesiladi || !rows.length ? [{ t: 'x' as const, c: RED, l: rows.length || !ua ? 'Kesiladi' : 'Kesiladi (Ailanthus)' }] : []),
        { t: 'dot', c: COL.protect, l: 'Saqlanishi shart obyektlar' }, { t: 'dot', c: COL.review, l: 'Tekshirilsin' },
        { t: 'dash', c: '#245fa6', l: 'Yer osti avtoturargohi' }, { t: 'line', c: RED, l: 'Loyiha chegarasi' }]);
      g += T(x2, W.y - 2, 'Daraxtlar balansi', { s: 3, w: 700 }) + t.g + legendTrees.g;
      g += para(x2, W.y + t.h + (rows.length ? Math.max(40, legendTrees.h + 10) : 40), w2, `Ziddiyat — daraxt yangi qattiq qoplama, sport maydoni yoki amfiteatr ostida va mavjud yoʻlda emas. Kesish va koʻchirish rasmiy tartibi (moratoriy, kompensatsion ekish) alohida rasmiylashtiriladi. Ildiz zonasi 12 × dbh, 2–15 m (A, BS 5837:2012).`, 2.3, 1.4, K.mut).g + para(x2, W.y + W.h - 10, w2, REGISTRY_CITE, 1.9, 1.3, K.mut).g;
      push('saqlash', 'Daraxtlarni saqlash rejasi', g, `1:${fmt(P.N)}`);
    }
    /* 11. Ekish rejasi va vedomost */
    {
      const r = PL, P = proj(siteBB(S, 8), r);
      const spp = [...new Map([...PLT.trees.map(t => [t.sp.lat, t.sp] as const), ...PLT.shrubs.map(s => [s.sp.lat, s.sp] as const)]).values()];
      const code = new Map(spp.map((s, i) => [s.lat, i + 1]));
      let m = plan(S, V, P, { gates: false }).replace(/<circle[^>]*fill-opacity="\.25"\/>/g, '');
      C.trees.forEach((t, i) => { if (PLT.decisions[i] === 'kesiladi' || PLT.decisions[i] === 'kochiriladi') return; const [x, y] = P.p(t.p); m += sym('mavjud', x, y, Math.max(0.4, Math.max(1.5, t.c / 2) * P.k), '#9c9a94', 'none'); });
      let hasExisting = C.trees.some((_, i) => PLT.decisions[i] !== 'kesiladi' && PLT.decisions[i] !== 'kochiriladi');
      let hasReview = false;
      for (const { tree: t, action } of inventoryBalance(C, PLT).rows) {
        if (action !== 'protect' && action !== 'review') continue;
        if (action === 'review') hasReview = true;
        else hasExisting = true;
        const [x, y] = P.p(t.p);
        m += `<g data-garage="${action}">` + sym('mavjud', x, y, Math.max(0.4, Math.max(1.5, t.c / 2) * P.k), action === 'review' ? '#485c72' : '#9c9a94', 'none') + '</g>';
      }
      for (const t of PLT.trees) { const [x, y] = P.p(t.p), rr = t.crown / 2 * P.k; m += csym(symOf(t.sp), x, y, rr, { sh: rr * 0.18, fc: PHEN[t.sp.lat]?.fc, line: rr > 2 }) + T(x, y + 0.5, code.get(t.sp.lat), { s: Math.max(1.1, Math.min(1.8, rr * 0.8)), a: 'middle', w: 700, c: rr > 1.2 ? '#ffffff' : '#1d3a20' }); }
      for (const s of PLT.shrubs) { const [x, y] = P.p(s.p); m += csym('butaGuruh', x, y, 3 * P.k + 0.6, { fc: PHEN[s.sp.lat]?.fc }) + T(x + 3 * P.k + 1.4, y + 0.6, code.get(s.sp.lat), { s: 1.4, w: 700, c: '#5b4a2f' }); }
      let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2, cnt = (lat: string) => PLT.trees.filter(t => t.sp.lat === lat).length + PLT.shrubs.filter(s => s.sp.lat === lat).reduce((a, s) => a + s.n, 0);
      // 40 dan ortiq tur boʻlishi mumkin: roʻyxat ikki ustunda, harf oʻlchami ustunga sigʻadigan eng yirigi
      const yarim = spp.length > 22 ? Math.ceil(spp.length / 2) : spp.length, wt = spp.length > 22 ? (w2 - 5) / 2 : w2, qism = [spp.slice(0, yarim), spp.slice(yarim)].filter(q => q.length), user = ASSORT.filter(x => x.user).length;
      g += ustun(W.y, W.y + W.h, [
        (fs, y) => { const q = qism.map((sq, i) => jadval(x2 + i * (wt + 5), y, [['№', 8, 'c'], ['Tur', wt - 50], ['Boʻyi, m', 14, 'r'], ['Suv', 15], ['Soni', 13, 'r']], sq.map(s => [String(code.get(s.lat)), `${turNomi(s)}${s.native ? '*' : ''}${s.user ? '†' : ''}, ${asl(s.lat)}`, YETUK[s.size] ? fmt(YETUK[s.size]) : '—', s.water === 'НТ' ? 'kam' : 'koʻp', fmt(cnt(s.lat))]), fs * 0.92, 0.26)); return { g: q.map(a => a.g).join(''), h: Math.max(...q.map(a => a.h)) }; },
        (fs, y) => jadval(x2, y, [['Koʻrsatkich', w2 - 50], ['Qiymat', 50, 'r']], [['Toj qoplami: hozir va daraxtlar yetilganda', `${fmt(PLT.canopy0, 1)} va ${fmt(PLT.canopy1, 1)} %`], ['Yangi daraxtlar va buta guruhlari', `${fmt(PLT.trees.length)} va ${fmt(PLT.shrubs.length)}`], ['Tabiiy oʻsadigan turlar ulushi', `${fmt(PLT.native)} %`], ['Kam suv talab qiladigan turlar ulushi', `${fmt(PLT.lowWater)} %`]], fs * 0.92, 0.26),
        nomli(x2, 'Shartli belgilar', (fs, y) => belgilar(x2, y, [...tojBelgi(new Set(PLT.trees.map(t => symOf(t.sp))), PLT.shrubs.length > 0, PHEN[PLT.trees.find(t => symOf(t.sp) === 'gul')?.sp.lat ?? '']?.fc), ...(hasExisting ? [{ t: 'dot' as const, c: 'none', s: '#9c9a94', l: 'Mavjud daraxt, saqlanadi' }] : []), ...(hasReview ? [{ t: 'dot' as const, c: 'none', s: '#485c72', l: 'Tekshirilsin' }] : []), { t: 'line' as const, c: RED, l: 'Loyiha chegarasi' }], w2, fs * 0.92)),
        matn(x2, w2, `* Oʻzbekistonda tabiiy oʻsadigan tur (POWO). Boʻyi — daraxt yetilganda. Joylashuv qoidasi: yoʻl chetidan 2–6 m, bolalar maydoniga 15 m gacha, suv boʻyiga 20 m gacha; uy devoridan kamida 5 m (${ua ? 'ДБН В.2.3-5:2018, табл. 11.1' : 'ShNQ 2.07.01-23, 35-jadval'}). ${ASSORT_CITE}.${user ? ` † Foydalanuvchi qoʻshgan turlar: ${user}.` : ''}`, { c: K.mut, k: 0.86 }),
      ]).g;
      push('ekish', 'Ekish rejasi va vedomost', g, `1:${fmt(P.N)}`);
    }
    /* 12. Assortiment va fasllar */
    {
      const spp = [...new Map([...PLT.trees.map(t => [t.sp.lat, t.sp] as const), ...PLT.shrubs.map(s => [s.sp.lat, s.sp] as const)]).values()].slice(0, 20);
      const M0 = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], x0 = W.x + 92, cw = (W.w - 92 - 70) / 12, rh = Math.min(8.6, (W.h - 34) / (spp.length + 1));
      let g = T(W.x, W.y + 4, 'Tur', { s: 2.4, w: 700, c: K.mut }) + M0.map((m, i) => T(x0 + cw * (i + 0.5), W.y + 4, m, { s: 2.4, w: 700, a: 'middle', c: K.mut })).join('') + T(x0 + 12 * cw + 4, W.y + 4, 'Izoh', { s: 2.4, w: 700, c: K.mut });
      spp.forEach((s, j) => {
        const y = W.y + 7 + j * rh, ph = PHEN[s.lat] ?? {};
        const nm = turNomi(s); g += T(W.x, y + rh * 0.62, nm, { s: 2.3, w: 700 }) + T(W.x + matnEni(nm, 2.3, true) + 1.4, y + rh * 0.62, asl(s.lat), { s: 2.1, i: true, c: K.mut }) + L(W.x, y + rh, x0 + 12 * cw + 66, y + rh, K.line, 0.15);
        for (let mo = 1; mo <= 12; mo++) {
          const x = x0 + cw * (mo - 1); let c = ph.e ? '#5f8f5a' : mo >= 4 && mo <= 10 ? '#cfe3bf' : '#f1efe9';
          if (!ph.e && ph.a && (mo === 10 || mo === 11)) c = ph.a;
          g += R(x + 0.3, y + rh * 0.2, cw - 0.6, rh * 0.6, c, 'none', 0);
          if (ph.f?.includes(mo)) g += R(x + 0.3, y + rh * 0.2, cw - 0.6, rh * 0.3, ph.fc ?? '#f4c2cc', 'none', 0);
          if (ph.fr?.includes(mo)) g += `<circle cx="${f2(x + cw / 2)}" cy="${f2(y + rh * 0.65)}" r="${f2(Math.min(1, rh * 0.12))}" fill="#7a2e2e"/>`;
        }
        g += T(x0 + 12 * cw + 4, y + rh * 0.62, `${YETUK[s.size] ? `${fmt(YETUK[s.size])} m · ` : ''}${s.water === 'НТ' ? 'kam suv' : 'suvsevar'}${s.native ? ' · mahalliy' : ''}`, { s: 2.1, c: K.mut });
      });
      const yl = W.y + 9 + spp.length * rh;
      g += legB(g, W.x, yl, [{ t: 'fill', c: '#cfe3bf', l: 'Bargli davr (IV–X, P)' }, { t: 'fill', c: '#5f8f5a', l: 'Doim yashil' }, { t: 'fill', c: spp.map(s => PHEN[s.lat]).find(f => f?.f)?.fc ?? '#f4c2cc', l: 'Gullash (tur rangi)' }, { t: 'fill', c: spp.map(s => PHEN[s.lat]).find(f => f?.a && !f.e)?.a ?? '#e0a23a', l: 'Kuzgi barg rangi' }, { t: 'dot', c: '#7a2e2e', l: 'Meva (qushlar uchun ozuqa)' }], 'Shartli belgilar', 2.1).g;
      const R0 = PLT.r22_0, R1 = PLT.r22, rr = (v: [string, number], lim: number) => `${asl(v[0])} ${fmt(v[1], 1)} %${v[1] <= lim ? ' ✓' : ' ✗'}`;
      g += table(W.x + 110, yl, [['R22 xilma-xillik (tur ≤ 5 %, turkum ≤ 10 %, oila ≤ 20 %)', 110], ['Mavjud', 75, 'r'], ['Loyihadan keyin', 75, 'r']], [['Eng koʻp tur', rr(R0.sp, 5), rr(R1.sp, 5)], ['Eng koʻp turkum', rr(R0.genus, 10), rr(R1.genus, 10)], ['Eng koʻp oila', rr(R0.family, 20), rr(R1.family, 20)]], { rh: 5.4, fs: 2.2 }).g;
      g += para(W.x + 110, yl + 26, 260, 'Mavjud tarkibdagi ustunlik (Juniperus virginiana va boshqalar) yangi ekish bilan qisman kamayadi; toʻliq muvozanat uchun almashtirish ekishi bosqichma-bosqich rejalashtiriladi (T). Fenologiya — umumiy dendrologik maʼlumot (P), mahalliy kuzatuv bilan aniqlanadi.', 2.2, 1.4, K.mut).g;
      push('fasl', 'Assortiment va fasllar', g);
    }
    /* Kesimlar A–A, B–B (+ foydalanuvchi chiziqlari) — varaqqa koʻpi bilan 3 ta */
    const CE0 = S.CG?.C ?? C, allLines = sectionLines(C, DO).filter(l => profile(CE0, DO, PLT, site, l).pts.length > 10);
    for (let pg = 0; pg * 3 < allLines.length; pg++) {
      const CE = CE0, lines = allLines.slice(pg * 3, pg * 3 + 3), KP = { x: W.x, y: W.y, w: 70, h: 110 }, Pk = proj(siteBB(S, 25), KP, undefined, true);
      let g = clip(KP, plan(S, V, Pk, { gates: false })) + north(KP.x + KP.w - 5, KP.y + 1);
      lines.forEach(l => { const [ax, ay] = Pk.p(l.a), [bx, by] = Pk.p(l.b); g += L(ax, ay, bx, by, RED, 0.35, ' stroke-dasharray="2 .8 .4 .8"') + T(ax, ay - 1, l.name.split('–')[0], { s: 3, w: 700, c: RED, a: 'middle' }) + T(bx, by - 1, l.name.split('–')[1], { s: 3, w: 700, c: RED, a: 'middle' }); });
      g = clip(KP, g);
      const rx = W.x + 78, rw = W.x + W.w - rx, hh = Math.min(85, (W.h - 4 * lines.length) / Math.max(1, lines.length));
      const Ns: number[] = [], PR = lines.map(l => profile(CE, DO, PLT, site, l)), yz = new Set<string>(PR.flatMap(q => q.pts.map(p => p.surf)));
      lines.forEach((_, i) => { const d = drawSection(PR[i], { x: rx, y: W.y + i * (hh + 4), w: rw, h: hh }); Ns.push(d.N); g += tarjSvg(d.g); });
      g += legB(g, W.x, KP.y + KP.h + 6, [...(Object.keys(SURF) as Surf[]).filter(k => k !== 'tashqi' && yz.has(k)).map(k => ({ t: 'fill' as const, c: SURF[k][0], l: SURF[k][1].charAt(0).toUpperCase() + SURF[k][1].slice(1) }))], 'Shartli belgilar', 2).g;
      g += para(W.x, W.y + W.h - 34, 70, 'Kesim chiziqlari: A–A va B–B — qoidadan (amfiteatrdan koʻl markazi orqali va unga perpendikulyar; koʻl yoʻq boʻlsa — hududning eng uzun oʻqi), qolganlari — loyihachi chizgan. Relyef — SRTM (P); daraxt balandligi: mavjud — reyestr, yangi — yetuk holat (P).', 1.9, 1.35, K.mut).g;
      push(pg ? `kesim-${pg + 1}` : 'kesim', asl(`${tarj('Kesimlar')} ${lines.map(l => tarj(l.name)).join(', ')}`), g, Ns.map(n => `1:${fmt(n)}`).join(', '));
    }
    /* Qirgʻoq tipologiyalari */
    if (mainLake(C)) {
      const SH = shores(C, DO), r = { x: W.x, y: W.y, w: 150, h: W.h }, P = proj(expand(bbox(mainLake(C) ?? site.boundary), 30), r);
      let m = plan(S, V, P, { gates: false });
      for (const sg of SH.segs) m += strokeD(P.ln(sg.pts), SHORE[sg.t].c, 2.2) + strokeD(P.ln(sg.pts), K.ink, 0.12);
      let g = clip(r, m) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const types = (Object.keys(SHORE) as ShoreT[]).filter(t => SH.tot[t] > 1), x2 = r.x + r.w + 8, w2 = W.x + W.w - x2, cols = 2, cw = (w2 - 6) / cols, chh = Math.min(48, (W.h - 50) / Math.ceil(types.length / cols));
      types.forEach((t, i) => { const cx = x2 + (i % cols) * (cw + 6), cy = W.y + Math.floor(i / cols) * chh; g += tarjSvg(drawTypology(t, { x: cx, y: cy, w: cw, h: chh - 10 })) + para(cx, cy + chh - 10, cw, SHORE[t].d, 1.9, 1.3, K.mut, 2).g; });
      const ty = W.y + Math.ceil(types.length / cols) * chh + 2;
      g += table(x2, ty, [['Tipologiya', w2 - 60], ['Uzunlik, m', 30, 'r'], ['Ulush', 30, 'r']], types.map(t => [SHORE[t].n, fmt(SH.tot[t]), `${fmt(SH.tot[t] / SH.perim * 100)} %`]), { rh: 4.6, fs: 2.1 }).g;
      push('qirgoq', 'Qirgʻoq tipologiyalari', g, `1:${fmt(P.N)}`);
    }
    /* Aksonometriyalar — har varaqda 2 tagacha */
    if (S.akso?.length) {
      for (let s0 = 0; s0 < S.akso.length; s0 += 2) {
        const part = S.akso.slice(s0, s0 + 2), cw = (W.w - 8) / part.length; let g = '';
        part.forEach((q, i) => {
          const r = akso(S.CG?.C ?? C, S.data, DO, PLT, q), x = W.x + i * (cw + 8), sc = Math.min(cw / r.w, (W.h - 4) / r.h);
          const inner = r.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/akTop/g, `akTop${s0 + i}`).replace(/akN/g, `akN${s0 + i}`).replace(/akG/g, `akG${s0 + i}_`);
          const vb = /viewBox="([^"]+)"/.exec(r.svg)![1];
          g += `<svg x="${f2(x)}" y="${f2(W.y)}" width="${f2(r.w * sc)}" height="${f2(r.h * sc)}" viewBox="${vb}">${tarjSvg(inner)}</svg>`;
        });
        push(`akso${s0}`, S.akso.length > 2 ? `Aksonometriyalar (${s0 / 2 + 1})` : 'Aksonometriyalar', g);
      }
    }
    /* Yashash muhitlari va fauna */
    const FA = fauna(C, DO, PLT);
    {
      const r = PL, P = proj(siteBB(S, 8), r);
      let m = base(S, P, { grass: false, trees: false });
      for (const hr of habRings(C, FA)) m += fillD(P.d(hr.rings), HAB[hr.h].c, ' fill-opacity=".9"');
      for (const p of V.paths) m += strokeD(P.ln(p.g), '#fff', Math.max(0.2, p.w * P.k));
      for (const b of V.bridges) m += strokeD(P.ln(b.g), K.ink, b.w * P.k + 0.2);
      m += strokeD(maskD(P, G, FA.quiet), K.ink, 0.3, ' stroke-dasharray="1 .7"');
      for (const b of FA.boxes) { const [x, y] = P.p(b.p); m += b.kind === 'qush' ? `<path d="M${f2(x)} ${f2(y - 1.3)}l1.2 2.1h-2.4Z" fill="#fff" stroke="${K.ink}" stroke-width=".25"/>` : R(x - 0.9, y - 0.9, 1.8, 1.8, '#3b2f4a', '#fff', 0.2); }
      let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2, tot = Object.values(FA.areas).reduce((a, b) => a + b, 0);
      const t1 = table(x2, W.y, [['Yashash muhiti', w2 - 52], ['m²', 26, 'r'], ['%', 26, 'r']], (Object.keys(HAB) as (keyof typeof HAB)[]).filter(h => FA.areas[h] > 0).map(h => [HAB[h].n, fmt(FA.areas[h]), fmt(FA.areas[h] / tot * 100, 1)]), { rh: 4.4, fs: 2.05 });
      g += T(x2, W.y - 2, 'Muhitlar balansi', { s: 3, w: 700 }) + t1.g;
      let y = W.y + t1.h + 4;
      const t2 = table(x2, y, [['Koʻrsatkich', w2 - 42], ['Qiymat', 32, 'r'], ['Teg', 10, 'c']], [
        ['Shennon H′ / tekislik J (muhitlar)', `${fmt(FA.H, 2)} / ${fmt(FA.J, 2)}`, 'T'],
        ['Sokin hudud (yoʻl va maydondan ≥ 30 m)', `${fmt(FA.quietM2)} m²`, 'T'], ['   shundan suv yuzasi', `${fmt(FA.quietWaterM2)} m²`, 'T'],
        ['Yoʻldan ≥ 100 m (qushlar orientiri)', FA.quiet100M2 ? `${fmt(FA.quiet100M2)} m²` : `yoʻq (eng uzoq ${fmt(FA.maxQuiet)} m)`, 'A'],
        ['Keksa daraxtlar dbh ≥ 40 sm (saqlanadi)', fmt(FA.old), 'T'], ['Uya qutilari: qush / koʻrshapalak', `${FA.boxes.filter(b => b.kind === 'qush').length} / ${FA.boxes.filter(b => b.kind === 'kshap').length}`, 'T'],
        ['Yumshoq qirgʻoq (botqoq + tabiiy)', FA.perim ? `${fmt(FA.softShore / FA.perim * 100)} %` : '—', 'T']], { rh: 4.4, fs: 2.05 });
      g += t2.g; y += t2.h + 4;
      const M0 = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], cw = (w2 - 30) / 12, mx = Math.max(1, ...FA.fruit, ...FA.flower);
      g += T(x2, y + 3, 'Ozuqa kalendari (daraxt va buta soni, P)', { s: 2.5, w: 700 });
      M0.forEach((mo, i) => { const x = x2 + 30 + i * cw; g += R(x + 0.4, y + 14 - 9 * FA.flower[i] / mx, cw * 0.4, 9 * FA.flower[i] / mx, '#e59bb0', 'none', 0) + R(x + cw * 0.5, y + 14 - 9 * FA.fruit[i] / mx, cw * 0.4, 9 * FA.fruit[i] / mx, '#7a2e2e', 'none', 0) + T(x + cw / 2, y + 17.5, mo, { s: 1.8, a: 'middle', c: K.mut }); });
      g += T(x2, y + 9, 'gullash', { s: 1.9, c: '#c0607a' }) + T(x2, y + 13, 'meva', { s: 1.9, c: '#7a2e2e' }) + L(x2 + 30, y + 14, x2 + w2, y + 14, K.mut, 0.15);
      const gap = FA.flower.map((v, i) => (i >= 2 && i <= 9 && v === 0 ? M0[i] : '')).filter(Boolean);
      y += 20; if (gap.length) { const pp = para(x2, y, w2, `Gullashsiz oylar (III–X): ${gap.join(', ')} — changlatuvchilar uchun buta va koʻp yillik gullar bilan toʻldiriladi (T).`, 2, 1.3, RED); g += pp.g; y += pp.h; }
      const t3 = table(x2, y + 2, [['Fauna guruhi', 50], ['Muhit, m²', 18, 'r'], ['Loyiha chorasi', w2 - 68]], FA.guilds.map(x => [x.g.n, fmt(x.m2), qisqa(x.g.act, 92)]), { rh: 4.3, fs: 1.8 });
      g += t3.g; y += t3.h + 5;
      const quti = (k: string) => FA.boxes.some(b => b.kind === k), fl: LegIt[] = [...(FA.quietM2 > 0 ? [{ t: 'dash' as const, c: K.ink, l: 'Sokin hudud chegarasi (≥ 30 m)' }] : []), ...(quti('qush') ? [{ t: 'fill' as const, c: '#fff', s: K.ink, l: 'Qush uya qutisi (uchburchak) — keksa daraxtda' }] : []), ...(quti('kshap') ? [{ t: 'fill' as const, c: '#3b2f4a', s: '#fff', l: 'Koʻrshapalak qutisi (suvga ≤ 50 m)' }] : [])];
      g += fl.length ? legB(g, x2, y, fl, 'Shartli belgilar', 2).g : '';
      g += para(x2, W.y + W.h - 26, w2, FAUNA_CITE.join(' · '), 1.75, 1.3, K.mut, 9).g;
      push('fauna', 'Yashash muhitlari va fauna', g, `1:${fmt(P.N)}`);
    }
    /* 11. Suv va sugʻorish */
    {
      const lawn = V.m.lawn, mead = V.m.meadow, oth = V.m.other;
      const r = PL, P = proj(siteBB(S, 8), r);
      let m = '';
      { const site = G.u8(); for (let k = 0; k < G.n; k++) site[k] = C.site[k] && !C.water[k] ? 1 : 0; m += fillD(maskD(P, G, site), '#f4f1e6'); }
      let gr = ''; for (const f of S.data.osm) if (f.kind === 'pg' && f.k === 'landuse' && f.v === 'grass') gr += fillD(mp(P, f.g as MPoly), '#8fc1d6'); const id = `bgs${yangiId()}`; m += `<clipPath id="${id}"><path d="${P.d([site.boundary])}"/></clipPath><g clip-path="url(#${id})">${gr}</g>`;
      if (V.prog.otloq) m += fillD(mp(P, V.prog.otloq), '#cfe4ee'); if (V.prog.botqoq) m += fillD(mp(P, V.prog.botqoq), '#7fb7a6'); if (V.prog.yomgir_bogi) m += fillD(mp(P, V.prog.yomgir_bogi), '#5f9e8c');
      for (const l of C.lakes) m += fillD(mp(P, l), K.water, ` stroke="${K.waterL}" stroke-width=".2"`); for (const c of C.canals) m += strokeD(P.ln(c), K.waterL, Math.max(0.5, 5 * P.k));
      for (const p of V.paths) m += strokeD(P.ln(p.g), '#fff', Math.max(0.15, p.w * P.k));
      let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2;
      g += T(x2, W.y + 5, 'Q = Σ Aᵢ · nᵢ', { s: 5, w: 700 }) + T(x2, W.y + 11, 'Aᵢ — gidrozona maydoni, m²; nᵢ — sutkalik meʼyor, l/m² (P)', { s: 2.3, c: K.mut });
      const t = table(x2, W.y + 16, [['Gidrozona', w2 - 70], ['A, m²', 24, 'r'], ['n, l/m²', 18, 'r'], ['Q, m³/sut', 28, 'r']], [['1 Maysa (yuqori)', fmt(lawn), '15–20', `${fmt(lawn * 15 / 1000)}–${fmt(lawn * 20 / 1000)}`], ['2 Oʻtloq (past)', fmt(mead), '3–4', `${fmt(mead * 3 / 1000)}–${fmt(mead * 4 / 1000)}`], ['3 Daraxt-buta, qolgan (past)', fmt(oth), '3–4', `${fmt(oth * 3 / 1000)}–${fmt(oth * 4 / 1000)}`], ['Jami', '', '', `${fmt(V.m.irrLo)}–${fmt(V.m.irrHi)}`]]);
      g += t.g;
      const kp: [string, string][] = [[`${fmt(V.m.irrLo)}–${fmt(V.m.irrHi)}`, 'm³/sut — iyul choʻqqisi (P)'], [fmt(A.water.lakeM2), 'm² — koʻl suv sathi']];
      kp.forEach(([v, l], i) => { const y = W.y + 22 + t.h + i * 16; g += T(x2, y + 7, v, { s: 7, w: 700, c: K.acc2 }) + T(x2, y + 12, l, { s: 2.5, c: K.mut }); });
      g += legB(g, x2, W.y + 58 + t.h, [...(gr ? [{ t: 'fill' as const, c: '#8fc1d6', l: '1 — maysa, yuqori sugʻorish' }] : []), ...(V.prog.otloq?.length ? [{ t: 'fill' as const, c: '#cfe4ee', l: '2 — oʻtloq, past' }] : []), { t: 'fill' as const, c: '#f4f1e6', l: '3 — daraxt-buta va qolgan, past' }, ...(V.prog.botqoq?.length ? [{ t: 'fill' as const, c: '#7fb7a6', l: 'Botqoq qirgʻoq' }] : []), ...(V.prog.yomgir_bogi?.length ? [{ t: 'fill' as const, c: '#5f9e8c', l: 'Yomgʻir bogʻi (oqim toʻplanishi)' }] : []), ...(suvBor ? [{ t: 'fill' as const, c: K.water, l: 'Koʻl, kanal' }] : [])]).g;
      g += para(x2, W.y + W.h - 18, w2, 'Sutkalik meʼyorlar — prototip faraziyasi (P): mahalliy meʼyor va tomchilatib sugʻorish loyihasi bilan aniqlanadi. Koʻl suvli, chuqurlik 1,4 m — faraz.', 2.2, 1.35, K.mut).g;
      push('suv', 'Suv va sugʻorish', g, `1:${fmt(P.N)}`);
    }
    /* Muhandislik tarmoqlari */
    const NT = nets(C, A, DO, PLT, S.data, site.kind);
    {
      const r = PL, P = proj(siteBB(S, 25), r);
      let m = plan(S, V, P, { gates: false, trees: 'faint' });
      for (const n of S.data.nets ?? []) m += strokeD(P.ln(n.g), '#8d8a86', 0.35, ' stroke-dasharray="1.2 .6"');
      const off: Record<string, number> = { suv: -0.9, kanal: 0.9, sugorish: -0.3, elektr: 0.3, aloqa: 1.5 };
      for (const rt of NT.routes) for (const l of rt.lines) m += `<g transform="translate(${off[rt.kind] ?? 0} ${off[rt.kind] ?? 0})">` + strokeD(P.ln(l), NET[rt.kind].c, rt.kind === 'elektr' ? 0.35 : 0.5, NET[rt.kind].dash ? ` stroke-dasharray="${NET[rt.kind].dash}"` : '') + '</g>';
      for (const l of NT.lamps) { const [x, y] = P.p(l.p); m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${l.kind === 'ustun' ? 0.65 : 0.4}" fill="${l.conflict ? RED : '#f2c230'}" stroke="${K.ink}" stroke-width=".12"/>`; }
      const ico: Record<string, string> = { wc: 'WC', kafe: 'K', sahna: 'S', fav: 'F', sfav: 'F', cam: 'V', sport: 'E' };
      for (const c of NT.cons) { const key = Object.keys(ico).find(k => c.id.startsWith(k)); if (!key) continue; const [x, y] = P.p(c.p); m += `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.5" fill="#fff" stroke="${K.ink}" stroke-width=".25"/>` + T(x, y + 0.7, ico[key], { s: 1.5, w: 700, a: 'middle' }); }
      for (const rt of NT.routes) { const [x, y] = P.p(rt.src); m += R(x - 1.3, y - 1.3, 2.6, 2.6, rt.srcTu ? K.ink : '#fff', K.ink, 0.3); }
      for (const t of S.data.tu ?? []) { const [x, y] = P.p(t.p); m += T(x + 1.8, y - 1.2, `TU: ${({ sugorish: 'sugʻorish', yomgir: 'yomgʻir' } as Record<string, string>)[t.kind] ?? t.kind}, ${fmt(t.cap)} ${t.unit}`, { s: 1.6, w: 700 }); }
      let g = clip(r, m + border(S, P)) + north(r.x + r.w - 6, r.y + 2) + scaleBar(r.x + 4, r.y + r.h - 8, P);
      const x2 = X2, w2 = W2;
      const t1 = table(x2, W.y, [['Tarmoq', w2 - 78], ['Uzunlik, m', 20, 'r'], ['Ulanish', 22, 'c'], ['Daraxt ✗', 18, 'r'], ['Bino ✗', 18, 'r']], NT.routes.map(rt => [NET[rt.kind].n, fmt(rt.len), rt.srcTu ? 'TU' : 'P', String(rt.treeHits.length), String(rt.bldHits)]), { rh: 4.6, fs: 2.0 });
      g += T(x2, W.y - 2, 'Tarmoqlar (trassa — qoidalar bilan)', { s: 3, w: 700 }) + t1.g;
      let y = W.y + t1.h + 4;
      const TN: Record<string, string> = { asosiy: 'Asosiy yoʻl (markaziy xiyobon)', ikkinchi: 'Ikkinchi darajali (yon xiyobon)', sohil: 'Sohil yoʻli (past yoritkich)', rampa: 'Rampa', zina: 'Zina (past yoritkich)' };
      const t2 = table(x2, y, [['Yoritish', w2 - 64], ['E, lk', 14, 'r'], ['s, m', 16, 'r'], ['Soni', 16, 'r'], ['Teg', 18, 'c']], [...NT.light.map(l => [TN[l.tier] ?? l.tier, fmt(l.lux), fmt(l.s, 1), String(l.n), ua ? 'A' : 'N']), ['Kirishlar (bosh / yordamchi)', `${site.kind === 'shahar' ? 6 : 4} / ${site.kind === 'shahar' ? 2 : 1}`, '—', String(V.gates.length), ua ? 'A' : 'N'], ['Soʻqmoq — yoritilmaydi (qorongʻi yoʻlak)', '0', '—', '0', 'T']], { rh: 4.4, fs: 1.95 });
      g += t2.g; y += t2.h + 4;
      const lc = NT.lamps.filter(l => l.conflict).length;
      const t3 = table(x2, y, [['Yuklama va hajm', w2 - 40], ['Qiymat', 40, 'r']], [
        ['Elektr: yoritish / nasos / kafe', `${fmt(NT.kw.light, 1)} / ${fmt(NT.kw.pump, 1)} / ${fmt(NT.kw.kafe)} kVt`], ['Elektr jami (P)', `${fmt(NT.kw.total, 1)} kVt`],
        ['Ichimlik suvi (3 l/tashrifchi, P)', `${fmt(NT.water.day, 1)} m³/sut`], ['Sugʻorish (iyul, P)', `${fmt(NT.water.irr[0])}–${fmt(NT.water.irr[1])} m³/sut`],
        ['Yomgʻir: oqim (20 mm, ψ 0,9) / sigʻim', `${fmt(NT.storm.V)} / ${fmt(NT.storm.cap)} m³`], ['Yomgʻir bogʻlari qamrovi', `${fmt(Math.min(999, NT.storm.ratio * 100))} %`],
        [`Ustun daraxtga < ${lampTree(ua)} m (${ua ? 'В.2.3-5, табл. 11.1' : '35-jadval'})`, lc ? `${lc} ✗` : '0 ✓']], { rh: 4.4, fs: 1.95 });
      g += t3.g; y += t3.h + 4;
      const t4 = table(x2, y, [['Normativ masofa, m (N)', w2 - 44], ['Daraxt oʻqi', 22, 'r'], ['Bino', 22, 'r']], NKS.filter(k => k !== 'yomgir').map(k => [NET[k].n, fmt(netLim(k, ua).tree, 1), fmt(netLim(k, ua).bld, 1)]).concat([['Yoritish ustuni', fmt(lampTree(ua), 1), '—']]), { rh: 4.2, fs: 1.9 });
      g += t4.g; y += t4.h + 4;
      g += legB(g, x2, y, [...NT.routes.map(rt => ({ t: (NET[rt.kind].dash ? 'dash' : 'line') as 'line', c: NET[rt.kind].c, l: NET[rt.kind].n })), { t: 'dot', c: '#f2c230', s: K.ink, l: `Yoritkich (qizil — daraxtga < ${lampTree(ua)} m)` }, { t: 'fill', c: K.ink, s: K.ink, l: 'Ulanish nuqtasi: TU (qora) / taxminiy (oq)' }], 'Shartli belgilar', 1.9).g;
      g += para(x2, W.y + W.h - 15, w2, `${ua ? 'Daraxtgacha — ДБН В.2.3-5:2018, табл. 11.1, binogacha — ДБН Б.2.2-12:2019, дод. И.1 (N). Yoritilganlik — andoza (A), ДБН В.2.5-28:2018 bilan solishtirilsin.' : 'Daraxt va bino masofalari — ShNQ 2.07.01-23, 35- va 8-jadval (N). Yoritilganlik — ShNQ 2.01.05-24, 18-jadval (N).'} ${NT.tuN ? `TU: ${NT.tuN} ta nuqta.` : 'TU kiritilmagan — ulanish nuqtalari taxminiy (P), texnik shartlar olinsin.'} ${NT.exist ? `Mavjud tarmoqlar: ${NT.exist} ta (kulrang).` : 'Mavjud tarmoqlar syomkasi kiritilmagan.'}`, 1.8, 1.3, K.mut, 6).g;
      push('tarmoq', 'Muhandislik tarmoqlari', g, `1:${fmt(P.N)}`);
    }
    /* 12. TIK va balans */
    {
      const siteA = area(G, C.site), wA = A.water.lakeM2, bA = (() => { let n = 0; for (let k = 0; k < G.n; k++) if (C.site[k] && C.bld[k]) n++; return n * G.cellA; })();
      const hardNoB = V.m.hard - bA, bal: [string, number, string][] = [['Maysa', V.m.lawn, K.green], ['Oʻtloq', V.m.meadow, '#e3ecc4'], ['Daraxt-buta va boshqa yashil', Math.max(0, siteA - wA - V.m.hard - V.m.lawn - V.m.meadow), K.green2], ['Suv', wA, K.water], ['Qattiq qoplama, maydonlar', hardNoB, '#e6d8bd'], ['Binolar', bA, K.block]];
      const tot = bal.reduce((s, b) => s + b[1], 0);
      // 22.12: chizma yuritadi — jadvaldagi har yuza rejada shu rang bilan
      const P = proj(siteBB(S, 8), PL), sinf = (f: (k: number) => boolean) => { const mk = G.u8(); for (let k = 0; k < G.n; k++) mk[k] = C.site[k] && !C.water[k] && f(k) ? 1 : 0; return maskD(P, G, mk); }, ot = DO.masks.otloq, QK = ['sport_mavjud', 'sport_yangi', 'amfiteatr', 'terrasa', 'workout', 'xizmat', 'maydon', 'skeyt', 'suv_oyin', 'kattalar', 'xojalik'];
      let m = fillD(P.d([site.boundary]), K.green2) + fillD(sinf(k => !!C.grass[k]), K.green) + fillD(sinf(k => !!ot?.[k]), '#e3ecc4');
      for (const l of C.lakes) m += fillD(mp(P, l), K.water); for (const c of C.canals) m += strokeD(P.ln(c), K.water, Math.max(0.5, 5 * P.k));
      for (const p of V.paths) m += strokeD(P.ln(p.g), '#e6d8bd', Math.max(0.2, p.w * P.k));
      for (const k of QK) if (V.prog[k]?.length) m += fillD(mp(P, V.prog[k]), '#e6d8bd');
      for (const b of C.blds) m += fillD(mp(P, b), K.block);
      const x2 = X2, w2 = W2, id = `bgb${yangiId()}`;
      let g = clip(PL, `<clipPath id="${id}"><path d="${P.d([site.boundary])}"/></clipPath><g clip-path="url(#${id})">${m}</g>${border(S, P)}`) + north(PL.x + PL.w - 6, PL.y + 2) + scaleBar(PL.x + 4, PL.y + PL.h - 8, P);
      const t1 = table(x2, W.y, [['Element', w2 - 50], ['m²', 30, 'r'], ['%', 20, 'r']], [...bal.filter(b => b[1] > 0).map(([k, v]) => [k, fmt(v), fmt(v / tot * 100, 1)]), ['Jami', fmt(tot), '100']], { rh: 5 });
      g += T(x2, W.y - 2, 'Hudud balansi', { s: 3, w: 700 }) + t1.g;
      const lg = legend(x2, W.y + t1.h + 5, bal.filter(b => b[1] > 0).map(b => ({ t: 'fill' as const, c: b[2], l: b[0] })), 'Shartli belgilar', 2.1), y2 = W.y + t1.h + 5 + lg.h + 8;
      g += lg.g + T(x2, y2 - 2, `TIK — ${V.name}`, { s: 3, w: 700 }) + table(x2, y2, [['Koʻrsatkich', w2 - 56], ['Birlik', 22, 'c'], ['Qiymat', 34, 'r']], [
        ['Maydon', 'ga', fmt(A.areaHa, 2)], ['Koʻkalamzor ulushi', '%', fmt(V.m.greenPct, 1)], ['Bir vaqtdagi tashrifchilar', 'kishi', fmt(Vs.N1)], ['Kunlik tashrifchilar', 'kishi/kun', fmt(Vs.Nday)],
        ['Darvozalar', 'ta', String(V.m.gates)], ['Yoʻllar jami', 'm', fmt(V.m.pathLen)], ...(V.m.zina || V.m.rampa ? [['Zina / rampa', 'm', `${fmt(V.m.zina)} / ${fmt(V.m.rampa)}`]] : []), ...(V.bridges.length ? [['Koʻpriklar', 'ta', String(V.bridges.length)]] : []),
        ...(V.m.sport ? [['Sport maydonlari', 'm²', fmt(V.m.sport)]] : []), ...(V.m.earth ? [['Yer ishlari (sport maydonlari)', 'm³', fmt(V.m.earth)]] : []), ...(S.CG ? [['Vertikal rejalash: qazish / toʻkish (P)', 'm³', `${fmt(S.CG.cut)} / ${fmt(S.CG.fill)}`], ['Yer balansi (P)', 'm³', `${S.CG.cut - S.CG.fill >= 0 ? '+' : '−'}${fmt(Math.abs(S.CG.cut - S.CG.fill))}`]] : []), ['Sugʻorish (P)', 'm³/sut', `${fmt(V.m.irrLo)}–${fmt(V.m.irrHi)}`], ['Oʻrtacha aylanma koeffitsiyent', '—', fmt(V.m.prd, 2)]], { rh: 5 }).g;
      push('tik', 'TIK va hudud balansi', g, `1:${fmt(P.N)}`);
    }
    /* Smeta: hajm, narx oraligʻi va manba (smetavaraq.ts) */
    {
      const SM = smeta({ C, DO, PL: PLT, N: NT, hovli: false, uya: FA.boxes.length, earth: S.CG ? S.CG.cut + S.CG.fill : 0 }, S.prices);
      push('smeta', 'Taxminiy smeta', smetaVaraq(SM, { x: W.x, y: W.y, w: W.w, h: W.h, m2: mpArea([[site.boundary]]) }));
    }
  }
  /* 13. Normalar reyestri */
  {
    const rows: string[][] = [
      ...(ua ? [
        [PN.minSrc, 'Bogʻ minimal maydoni', A.minHa == null ? '—' : `≥ ${fmt(A.minHa, 2)} ga`, `${fmt(A.areaHa, 2)} ga`, 'N', A.minHa == null ? PN.none : A.minOk ? '✓' : '✗'],
        [PN.greenSrc, 'Koʻkalamzor ulushi', `≥ ${PN.green} %`, V ? `${fmt(V.m.greenPct, 1)} %` : '—', 'N', V ? (V.m.greenPct >= PN.green ? '✓' : '✗') : '—'],
        [PN.qSrc, 'Bir vaqtdagi tashrifchilar', Vs.q == null ? '—' : `≤ ${Vs.q} kishi/ga`, '—', 'N', Vs.q == null ? PN.none : '—'],
        [PN.tree, 'Mavjud daraxt va suv saqlanadi', 'saqlash', V ? `${V.m.conflict} ziddiyat (${V.m.conflictBig} ≥ 40 sm)` : '—', 'N', V && V.m.conflictBig === 0 ? '✓' : '!'],
        [PN.mgn, 'MGN yoʻllari nishabi', '≤ 5 %', V ? `> 5 % (zina/rampasiz): ${fmt(V.m.mgnOver)} m` : '—', 'N', V && V.m.mgnOver === 0 ? '✓' : '!'],
      ] : [
      ['ShNQ 2.07.01-23, 481/490', 'Bogʻ minimal maydoni (rekonstruksiyada −20 %)', `≥ ${fmt(A.minHa ?? 0, 1)} ga`, `${fmt(A.areaHa, 2)} ga`, 'N', A.minOk ? '✓' : '✗'],
      ['ShNQ 2.07.01-23, 491', 'Koʻkalamzor ulushi', '≥ 70 %', V ? `${fmt(V.m.greenPct, 1)} %` : '—', 'N', V ? (V.m.greenPct >= 70 ? '✓' : '✗') : '—'],
      ['ShNQ 2.07.01-23, 501', 'Bir vaqtdagi tashrifchilar', `${Vs.q} kishi/ga`, `${fmt(Vs.perHa)} kishi/ga`, 'N', Vs.perHa <= (Vs.q ?? 0) ? '✓' : '✗'],
      ['ShNQ 2.07.01-23, 34-jadval', 'Tashrif ulushi s', `${fmt(Vs.s[0], 2)}–${fmt(Vs.s[1], 2)}`, fmt(Vs.s[0], 2), 'N', '—'],
      ['ShNQ 2.07.01-23, 33-jadval', 'Xizmatlar dasturi (1 000 kishiga)', 'jadval', `${A.program.length} band`, 'N', '—'],
      ['ShNQ 2.07.01-23, 480', 'Mavjud daraxt va suv saqlanadi', 'saqlash', V ? `${V.m.conflict} ziddiyat` : '—', 'N', V && V.m.conflictBig === 0 ? '✓' : '!'],
      ['PF-46, 2; VMQ-464, 5, 31', 'Qimmatbaho turlarni kesishga moratoriy', 'kesilmaydi', V ? `${V.m.conflictBig} ziddiyat` : '—', 'N', V && V.m.conflictBig === 0 ? '✓' : '!'],
      ['ShNQ 2.07.02-24', 'MGN yoʻllari nishabi', '≤ 5 %', V ? `> 5 % (zina/rampasiz): ${fmt(V.m.mgnOver)} m` : '—', 'N', V && V.m.mgnOver === 0 ? '✓' : '!'],
      ['ShNQ 2.07.01-23, 494', 'Yoʻl nishabi (‰ — matn tekshirilsin)', '—', '—', 'P', '?'],
      ]),
      ['BS 5837:2012', 'Daraxt ildiz zonasi radiusi', '12 × dbh', '2–15 m', 'A', '—'],
      ['—', 'Kanal sohil mintaqasi', 'nizom topilmadi', `${A.constraints.canalStrip} m`, 'P', '?'],
      ['—', 'Sugʻorish meʼyori', '—', '15–20 / 3–4 l/m²·sut', 'P', '?'],
    ];
    const g = table(W.x, W.y, [['Manba', 60], ['Talab', 112], ['Norma', 42, 'r'], ['Loyiha', 82, 'r'], ['Teg', 16, 'c'], ['Holat', 18, 'c']], rows, { rh: 7, fs: 2.6 }).g
      + para(W.x, W.y + 7 * (rows.length + 1) + 6, 300, 'Teglar: N — norma (asl matndan), P — taxmin yoki tekshirilishi kerak, A — xorijiy orientir, T — talqin. «!» — loyihada tuzatish kerak; «?» — manba aniqlanmagan.', 2.5, 1.4, K.mut).g;
    push('norma', 'Normalar reyestri', g);
    if (V?.qc?.length) { const SY = { ok: '✓', ogoh: '!', xato: '✗' } as const, q = V.qc, nb = q.filter(r => r.s === 'xato').length, nw = q.filter(r => r.s === 'ogoh').length;
      const g2 = table(W.x, W.y, [['Tekshiruv', 96], ['Natija', 110], ['Qoida / manba', 130], ['Teg', 14, 'c'], ['Holat', 16, 'c']], q.map(r => [r.k, r.v, r.n ?? '—', r.t || '—', SY[r.s]]), { rh: 6.2, fs: 2.3 }).g
        + para(W.x, W.y + 6.2 * (q.length + 1) + 6, 300, `Jami: ${q.length} tekshiruv — ${nb} ta tuzatish kerak (✗), ${nw} ta eʼtibor talab qiladi (!). Tekshiruv avtomatik: joyida oʻlchash va ekspertiza oʻrnini bosmaydi.`, 2.5, 1.4, K.mut).g;
      push('nazorat', 'Loyiha tekshiruvi', g2); }
  }
  /* 2. Umumiy maʼlumotlar (varaqlar roʻyxati bilan) */
  {
    const list = out.map((s, i) => [String(i + 1), s.title, s.scale ?? '—']);
    let g = T(W.x, W.y - 2, 'Varaqlar roʻyxati', { s: 3, w: 700 }) + table(W.x, W.y, [['№', 12, 'c'], ['Nomi', 120], ['Masshtab', 28, 'r']], list, { rh: 6.2 }).g;
    const x2 = W.x + 178, w2 = W.w - 178;
    g += T(x2, W.y - 2, 'Maʼlumot manbalari', { s: 3, w: 700 });
    let y = W.y + 1;
    for (const s of [`Daraxtlar: ${REGISTRY_CITE}.`, `Xarita: OpenStreetMap hissadorlari (ODbL)${S.data.at ? `, ${S.data.at.slice(0, 10)}` : ''}.`, `Aholi: ${S.data.popSrc}.`, `Relyef: ${A.relief.src}.`, ua ? 'Normalar: ДБН Б.2.2-12:2019, ДБН В.2.3-5:2018, ДБН В.2.2-40:2018.' : 'Normalar: ShNQ 2.07.01-23 (joriy tahrir), ShNQ 2.07.02-24.']) { const p = para(x2, y, w2, s, 2.5, 1.4); g += p.g; y += p.h + 2; }
    if (S.brief && (S.brief.goal || S.brief.keep || S.brief.users.length || S.brief.budget != null)) {
      const UN: Record<string, string> = { bolalar: 'bolalar', oila: 'oilalar', yoshlar: 'yoshlar', keksalar: 'keksalar', sport: 'sportchilar', mgn: 'harakati cheklanganlar', sayyoh: 'sayyohlar', ishchi: 'atrofdagi ishchilar' };
      g += T(x2, y + 8, 'Topshiriq', { s: 3, w: 700 }); y += 10;
      for (const t of [S.brief.goal && `Maqsad: ${asl(S.brief.goal)}`, S.brief.users.length && `Asosiy foydalanuvchilar: ${S.brief.users.map(u => UN[u] ?? u).join(', ')}.`, S.brief.budget != null && `Byudjet chegarasi: ${fmt(S.brief.budget)} mln soʻm.`, S.brief.keep && `Saqlanishi shart: ${asl(S.brief.keep)}`].filter(Boolean) as string[]) { const p = para(x2, y, w2, t, 2.5, 1.4); g += p.g; y += p.h + 2; }
    }
    g += T(x2, y + 8, 'Hisob usuli', { s: 3, w: 700 });
    g += para(x2, y + 10, w2, 'Toʻr 3 m; masofalar — chamfer; yoʻllar — manba–manzil oqimi, nishabli narx va birlashtirish; dastur elementlari (amfiteatr, terrasa, koʻpriklar, qushxona, sport, yomgʻir bogʻlari, oʻtloq) qoidalar bilan topiladi, qoʻlda koordinata yoʻq.', 2.5, 1.4).g;
    out[1].body = g;
  }
  const n = out.length;
  return out.map((s, i) => ({ id: s.id, title: belgisiz(tarj(s.title)), w: PW, h: PH, svg: frame(i + 1, n, s.title, s.scale, s.body, site, S.author, date) }));
}

function frame(no: number, total: number, title: string, scale: string | undefined, body: string, site: BgSite, author: string | undefined, date: string): string {
  const sx = FR.x + FR.w - STW, sy = FR.y + FR.h - STH;
  const stamp = R(sx, sy, STW, STH, '#fff', K.ink, 0.5) + L(sx, sy + 8, sx + STW, sy + 8) + L(sx, sy + 18, sx + STW, sy + 18) + L(sx, sy + 28, sx + STW, sy + 28) + L(sx + 65, sy, sx + 65, sy + STH) + L(sx + 135, sy + 18, sx + 135, sy + STH) + L(sx + 160, sy + 18, sx + 160, sy + STH)
    + T(sx + 2, sy + 5.5, 'Archemistry Lab · Bogʻshunos', { s: 2.6, w: 700 }) + T(sx + 67, sy + 5.5, asl(site.name), { s: 3, w: 700 })
    + T(sx + 2, sy + 13.5, 'Bosqich: Konsepsiya (P)', { s: 2.4 }) + T(sx + 67, sy + 13.5, site.place, { s: 2.6 })
    + T(sx + 2, sy + 23.5, `Ishlab chiqdi: ${author ? asl(author) : '____________'}`, { s: 2.4 }) + T(sx + 67, sy + 23.5, qisqa(title, 34), { s: 2.8, w: 700 })
    + T(sx + 2, sy + 33.5, 'Tekshirdi: ______________', { s: 2.4 }) + T(sx + 67, sy + 36.5, scale ? `Masshtab ${scale}` : '', { s: 2.4 })
    + T(sx + 137, sy + 22, 'Varaq', { s: 2 }) + T(sx + 147.5, sy + 33, no, { s: 5, w: 700, a: 'middle' }) + T(sx + 162, sy + 22, 'Varaqlar', { s: 2 }) + T(sx + 172.5, sy + 33, total, { s: 5, w: 700, a: 'middle' })
    + T(sx + 2, sy + STH - 1.5, date, { s: 2, c: '#666' });
  const head = T(FR.x + 6, FR.y + 8.5, title, { s: 5, w: 700 }) + T(FR.x + FR.w - STW - 4, FR.y + 8.5, `${no} / ${total}`, { s: 2.6, c: K.mut, a: 'end' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}mm" height="${PH}mm" viewBox="0 0 ${PW} ${PH}"><rect width="${PW}" height="${PH}" fill="#fff"/>${head}${body}${R(FR.x, FR.y, FR.w, FR.h, 'none', K.ink, 0.6)}${stamp}</svg>`;
}
