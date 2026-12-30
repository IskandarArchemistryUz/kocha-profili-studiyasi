import { endShapes } from './streetends';
/**
 * 14.12 (egasi: «export qilganda faqat liniya chiqyapti … yana bitta export fayl barcha layerlar bilan»): toʻliq DXF —
 * sahnadagi koʻrinish kabi: loyiha (uchastka, dahalar toʻldirmasi, koʻchalar qatnov qismi, qizil chiziqlar, binolar hajmi bilan,
 * yozuvlar), atrof (OSM: binolar, yoʻllar, temir yoʻl, suv, yashil hududlar, daraxtlar), kadastr, shahar bosh rejasi, cheklovlar.
 *
 * Format — DXF AC1021 (AutoCAD 2007; @tarikjabiri/dxf): HATCH (toʻldirma), LWPOLYLINE, true color, qatlam ranglari.
 * DWG emas: DWG — yopiq ikkilik format, brauzerda ishonchli yozuvchi yoʻq (ODA — pullik, LibreDWG — GPL va yozishi chala);
 * AutoCAD bu DXF ni toʻgʻridan-toʻgʻri ochadi va «Save As → DWG» bilan saqlaydi.
 *
 * Koordinatalar — mahalliy metr (X sharq, Y shimol), loyiha markazidan (oddiy DXF bilan bir xil).
 * Qatlam nomlari va yozuvlar — interfeys tilida (t — tarjimon; oʻzbekchada kalitning oʻzi).
 */
import { DXF2007_TPL } from './dxf2007tpl';
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Project } from './doc';
import type { SheetCtx } from './sheet';
import { bLevels } from './levels';
import { frame, centroid, type XY } from './geo';
import { computePlan, drawingFaces } from './plan';
import { useDef } from './uses';
import { limitZones, isActive, LIMIT_NAMES } from './limits';
import { profileById } from './profiles';
import { projectStreetsGeo, CURB_R, CURB_R_RECON } from '../scene/streets3d';

export interface FullDxfIn {
  doc: Project;
  /** atrof (OSM), kadastr, bosh reja — varaqlar bilan bitta manba (editor.sheetCtx) */
  ctx: SheetCtx | null;
  /** saqlanadigan mavjud binolar (uchastka ichida) */
  kept?: { rings: XY[][]; h: number }[];
  /** tarjimon (interfeys tili) */
  t: (s: string) => string;
}

/** Qatlam guruhlari va nomlari — oʻzbekcha kalit (tarjima lugʻatida) */
const G = { loyiha: 'Loyiha', atrof: 'Atrof (OSM)', kadastr: 'Yer uchastkalari (kadastr)', genplan: 'Shahar bosh rejasi', cheklov: 'Cheklovlar' } as const;
const PART_COL: Record<string, number> = { chiziq: 0xffffff, trotuar: 0xffffff, yashil: 0xdfe9d3, velo: 0xf2d9cf, parkovka: 0xecebe7, qatnov: 0xe4e2dd, ajratuvchi: 0xdfe9d3, avtobus: 0xf0d9d3, tramvay: 0xe2dfd8 };
const PART_NAME: Record<string, string> = { chiziq: 'Yoʻl chiziqlari', trotuar: 'Trotuar', yashil: 'Koʻkalamzorlashtirish', velo: 'Velosiped yoʻlagi', parkovka: 'Avtoturargoh', qatnov: 'Qatnov qismi', ajratuvchi: 'Ajratuvchi tasma', avtobus: 'Avtobus yoʻlagi', tramvay: 'Tramvay yoʻli' };
const mixW = (c: number, f: number) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, m = (v: number) => Math.round(v + (255 - v) * f); return (m(r) << 16) | (m(g) << 8) | m(b); };
const hexN = (s: string) => parseInt(s.replace('#', ''), 16) || 0;
/** ACI (qatlam rangi) — true color ga yaqin standart rang (eski oʻquvchilar uchun) */
const ACI: [number, number][] = [[1, 0xff0000], [2, 0xffff00], [3, 0x00ff00], [4, 0x00ffff], [5, 0x0000ff], [6, 0xff00ff], [7, 0xffffff], [8, 0x808080], [9, 0xc0c0c0], [30, 0xff7f00], [40, 0xffbf00], [62, 0x7f7f00], [94, 0x007f00], [140, 0x007fff], [150, 0x0080ff], [211, 0xff00bf], [252, 0x969696], [254, 0xdddddd]];
const aci = (c: number) => { let best = 7, bd = Infinity; for (const [n, v] of ACI) { const d = ((v >> 16) - (c >> 16)) ** 2 + (((v >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((v & 255) - (c & 255)) ** 2; if (d < bd) { bd = d; best = n; } } return best; };

/** AutoCAD qatlam nomida taqiqlangan belgilar: < > / \ " : ; ? * | = ` va vergul (AutoCAD uni roʻyxat ajratgichi deb oladi).
 *  17.12: «Woodland, scrub» qatlami Autodesk Viewer ni yiqitdi (E1 ochildi, E2 — faqat qatlam nomlari qoʻshilgan — yiqildi).
 *  ASCII apostrof (koʻrsatish yozuvidagi ') — ʻ (U+02BB, oʻzbek harfi; DXF 2007 da xom UTF-8). */
export const layerSafe = (s: string) => s.replace(/,/g, '').replace(/['’‘`]/g, 'ʻ').replace(/[<>/\\":;?*|=]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);

export async function toDxfFull({ doc, ctx, kept = [], t }: FullDxfIn): Promise<string> {
  const X = await import('@tarikjabiri/dxf');
  const w = new X.DxfWriter();
  w.setUnits(X.Units.Meters);
  w.addLType('LAB_UZUQ', '__ __ __', [4, -2]);
  w.addLType('LAB_NUQTA', '. . . .', [0.5, -1.5]);
  const fr = frame(doc.origin);
  const made = new Map<string, string>();
  /** qatlam: guruh · nom (tarjima qilingan), birinchi chaqiruvda yaratiladi */
  const L = (grp: string, name: string, col: number, lt = 'CONTINUOUS'): string => {
    const key = `${grp}|${name}`; const have = made.get(key); if (have) return have;
    const n = layerSafe([grp, ...name.split(' - ')].map(t).join(' - ')); made.set(key, n);
    if (!w.layer(n)) { const ly = w.addLayer(n, aci(col), lt); ly.trueColor = col; }
    return n;
  };
  const hex = (c: number) => String(c & 0xffffff);
  const pl = (ly: string, r: XY[], closed: boolean, col: number, o: { elev?: number; thick?: number; width?: number; lt?: string } = {}) => {
    if (r.length < 2) return;
    w.addLWPolyline(r.map(p => ({ point: X.point2d(p[0], p[1]) })), { layerName: ly, trueColor: hex(col), flags: closed ? X.LWPolylineFlags.Closed : X.LWPolylineFlags.None,
      ...(o.elev ? { elevation: o.elev } : {}), ...(o.thick ? { thickness: o.thick } : {}), ...(o.width ? { constantWidth: o.width } : {}), ...(o.lt ? { lineType: o.lt } : {}) });
  };
  /** toʻldirma (HATCH): halqalar (tashqi + teshiklar); pattern — SOLID yoki ANSI31 shtrix */
  const fill = (ly: string, rings: XY[][], col: number, pat: 'SOLID' | 'ANSI31' = 'SOLID', scale = 1) => {
    const bp = new X.HatchBoundaryPaths();
    for (const r of rings) if (r.length >= 3) bp.addPolylineBoundary(new X.HatchPolylineBoundary(r.map(q => X.vertex(q[0], q[1]))));
    if (bp.length) w.addHatch(bp, X.pattern({ name: pat === 'SOLID' ? X.HatchPredefinedPatterns.SOLID : X.HatchPredefinedPatterns.ANSI31, ...(pat === 'SOLID' ? {} : { scale }) }), { layerName: ly, trueColor: hex(col) } as never);
  };
  const text = (ly: string, p: XY, h: number, s: string, col = 0x1d1d1b, z = 0) => {
    const q = X.point3d(p[0], p[1], z);
    w.addText(q, h, s, { layerName: ly, trueColor: hex(col), horizontalAlignment: X.TextHorizontalAlignment.Center, verticalAlignment: X.TextVerticalAlignment.Middle, secondAlignmentPoint: q });
  };
  const mpRings = (mp: MultiPolygon): XY[][][] => mp.map(p => p.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY)));

  // 0. markaz va manba — (0,0) nuqtada
  const lyM = L(G.loyiha, 'Markaz va manba', 0x808080);
  text(lyM, [0, 0], 2, `Archemistry Lab: ${doc.name}. (0,0) = WGS84 ${doc.origin[1].toFixed(6)}, ${doc.origin[0].toFixed(6)}. ${t('Birlik: metr.')}`, 0x808080);

  // 1. shahar bosh rejasi (pastda — ustiga qolganlar chiziladi): zona toifasi — alohida qatlam, och rangli toʻldirma + kontur
  for (const z of ctx?.genplan?.zones ?? []) {
    const c = hexN(z.color), ly = L(G.genplan, z.cat, c);
    for (const poly of z.polys) { fill(ly, poly, mixW(c, 0.72)); poly.forEach(r => pl(ly, r, true, c)); }
  }

  const adopted = new Set([...doc.streets.filter(s => s.osm != null).map(s => s.osm!), ...(doc.removedRoads ?? [])]);
  // 2. atrof (OSM)
  if (ctx) {
    const keep = new Set(doc.keep), rmv = new Set(doc.removed ?? []);
    const lyGr = L(G.atrof, 'Yashil hududlar', 0x9cc27f), lyWd = L(G.atrof, 'Oʻrmon, butazor', 0x7fa865);
    for (const a of ctx.green) if (a.rings[0]) { const wd = /wood|forest|scrub/.test(a.kind); fill(wd ? lyWd : lyGr, a.rings, wd ? 0xcfe0bf : 0xdfeacd); }
    const lyW = L(G.atrof, 'Suv', 0x7fb3d5);
    for (const a of ctx.water) if (a[0]) { fill(lyW, a, 0xcfe3f0); a.forEach(r => pl(lyW, r, true, 0x7fb3d5)); }
    for (const ww of ctx.waterways) pl(L(G.atrof, 'Suv oqimlari', 0x7fb3d5), ww.pts, false, 0x7fb3d5, { width: Math.max(0.5, ww.w) });
    const ped = /^(footway|path|steps|track|bridleway|corridor|cycleway|pedestrian)$/;
    for (const r of ctx.roads) {
      if (adopted.has(r.id)) continue;
      const isPed = ped.test(r.cls), ly = isPed ? L(G.atrof, 'Piyoda yoʻlaklari', 0xb7b2a8) : L(G.atrof, 'Yoʻllar (qatnov qismi)', 0xc8c4bc);
      pl(ly, r.pts, false, isPed ? 0xb7b2a8 : 0xd9d6cf, { width: Math.max(isPed ? 1.5 : 3, r.w) });
      if (!isPed) pl(L(G.atrof, 'Yoʻl oʻqlari', 0x9a978f), r.pts, false, 0x9a978f, { lt: 'LAB_UZUQ' });
      if (r.name && !isPed && r.pts.length >= 2) { const m = r.pts[Math.floor(r.pts.length / 2)]; text(L(G.atrof, 'Koʻcha nomlari', 0x6b6862), m, 3, r.name, 0x6b6862); }
    }
    for (const l of ctx.rails) pl(L(G.atrof, 'Temir yoʻl', 0x6b6862), l, false, 0x6b6862, { lt: 'LAB_UZUQ' });
    const siteL = doc.site?.rings.map(r => r.map(fr.toLocal)) ?? [];
    const inSite = (p: XY) => siteL.some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; });
    const lyB = L(G.atrof, 'Mavjud binolar', 0x9a978f), lyD = L(G.atrof, 'Buziladigan binolar', 0xc0392b, 'LAB_UZUQ');
    for (const b of ctx.buildings) {
      if (!b.rings[0] || rmv.has(b.id)) continue;
      const gone = inSite(centroid(b.rings[0])) && !keep.has(b.id);
      if (gone) { b.rings.forEach(r => pl(lyD, r, true, 0xc0392b, { lt: 'LAB_UZUQ' })); continue; }
      fill(lyB, b.rings, 0xe6e3dd);
      b.rings.forEach(r => pl(lyB, r, true, 0x9a978f, { thick: b.h > 0 ? b.h : 0 }));
    }
    const lyT = L(G.atrof, 'Daraxtlar', 0x7d9a5c);
    for (const p of ctx.trees) w.addCircle(X.point3d(p[0], p[1], 0), 2.5, { layerName: lyT, trueColor: hex(0x7d9a5c) });
    const lyS = L(G.atrof, 'Bekatlar', 0x2a6fb0);
    for (const s of ctx.stops ?? []) { w.addCircle(X.point3d(s.p[0], s.p[1], 0), 4, { layerName: lyS, trueColor: hex(s.kind === 'metro' ? 0xc0392b : 0x2a6fb0) }); text(lyS, s.p, 3, s.kind === 'metro' ? 'M' : 'A', s.kind === 'metro' ? 0xc0392b : 0x2a6fb0); }
  }

  // 3. kadastr — uchastkalar konturi, turi boʻyicha qatlam
  for (const p of ctx?.kadastr?.parcels ?? []) {
    const c = hexN(p.color), ly = L(G.kadastr, p.turi, c);
    for (const poly of p.polys) poly.forEach(r => pl(ly, r, true, c));
  }

  // 4. loyiha: dahalar va yer uchastkalari (funksiya rangida toʻldirma), kodi va maydoni
  const plan = computePlan(doc), idx = new Map<number, number>();
  const osmR = (ctx?.roads ?? []).filter(r => !adopted.has(r.id));
  const sg = doc.streets.length || doc.rounds?.length || (doc.site && osmR.length) ? projectStreetsGeo(doc.streets.map(s => ({ id: s.id, axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), () => 0, osmR, { rounds: endShapes(doc), site: doc.site?.rings.map(r => r.map(fr.toLocal)), curbR: doc.settings.recon ? CURB_R_RECON : CURB_R }) : undefined;
  const faces = drawingFaces(plan, doc.streetGeometry === 2 && !osmR.length ? undefined : sg?.footprint);
  const lyLbl = L(G.loyiha, 'Yer uchastkalari yozuvlari', 0x1d1d1b);
  for (const b of plan.blocks) {
    const n = (idx.get(b.blockKey) ?? 0) + 1; idx.set(b.blockKey, n);
    const u = useDef(b.use), c = u.color, ly = L(G.loyiha, `Yer uchastkalari - ${u.name}`, c);
    for (const face of faces) if (plan.blocks[face.index] === b) {
      fill(ly, face.rings, mixW(c, 0.55));
      face.rings.forEach(r => pl(ly, r, true, c));
    }
    const code = b.parcelId ? `D-${b.blockKey + 1}.${n}` : `D-${b.blockKey + 1}`;
    text(lyLbl, [b.centroid[0], b.centroid[1] + 2.5], 4, code);
    text(lyLbl, [b.centroid[0], b.centroid[1] - 2.5], 3, `${(b.area / 1e4).toFixed(2)} ${t('ga')}`, 0x4a4844);
  }

  // 5. loyiha koʻchalari — sahna geometriyasi (qatnov, trotuar, yashil …) toʻldirma; qizil chiziqlar; oʻqlar
  if (sg) {
    const site: Polygon | null = doc.site ? doc.site.rings.map(r => { const q = r.map(fr.toLocal).map(p => [p[0], p[1]] as [number, number]); return [...q, q[0]]; }) : null;
    for (const k of ['trotuar', 'yashil', 'velo', 'parkovka', 'qatnov', 'avtobus', 'tramvay', 'ajratuvchi', 'chiziq']) {
      const arr = sg.layers[k]; if (!arr?.length) continue;
      const tris: Polygon[] = [];
      for (let i = 0; i + 8 < arr.length; i += 9) {
        const a: [number, number] = [arr[i], -arr[i + 2]], b: [number, number] = [arr[i + 3], -arr[i + 5]], c: [number, number] = [arr[i + 6], -arr[i + 8]];
        if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) continue;
        tris.push([[a, b, c, a]]);
      }
      if (!tris.length) continue;
      let mp: MultiPolygon = [];
      try { mp = polygonClipping.union(tris[0], ...tris.slice(1)); if (site) mp = polygonClipping.intersection(mp, site); } catch { continue; }
      const col = PART_COL[k] ?? 0xe4e2dd, ly = L(G.loyiha, `Koʻchalar - ${PART_NAME[k] ?? k}`, col === 0xffffff ? 0xbdb9b1 : col);
      for (const poly of mpRings(mp)) { fill(ly, poly, col); poly.forEach(r => pl(ly, r, true, 0xbdb9b1)); }
    }
    const lyR = L(G.loyiha, 'Qizil chiziqlar', 0xd0342c);
    for (const r of sg.red) pl(lyR, r, false, 0xd0342c);
    const lyA = L(G.loyiha, 'Koʻcha oʻqlari', 0x808080);
    for (const s of doc.streets) pl(lyA, s.axis.map(fr.toLocal), false, 0x808080, { lt: 'LAB_UZUQ' });
  } else {
    const lyR = L(G.loyiha, 'Qizil chiziqlar', 0xd0342c);
    plan.corridors.forEach(mp => mp.forEach(r => pl(lyR, r, true, 0xd0342c)));
  }

  // 6. cheklovlar: obyekt konturi / oʻqi, SMZ va zonalar (uchastka bilan kesishgan — hisobdagi), qurib boʻlmaydigan joy (shtrix)
  if (doc.limits?.length) {
    for (const l of doc.limits.filter(isActive)) {
      const ly = L(G.cheklov, LIMIT_NAMES[l.kind], 0x8e6bb5);
      l.rings?.forEach(r => pl(ly, r.map(fr.toLocal), true, 0x8e6bb5));
      if (l.axis && l.axis.length > 1) pl(ly, l.axis.map(fr.toLocal), false, 0x8e6bb5, { lt: l.kind === 'elu' ? 'LAB_UZUQ' : undefined });
      if (l.name && l.rings?.[0]) text(ly, centroid(l.rings[0].map(fr.toLocal)), 3, l.name, 0x8e6bb5);
    }
    const z = limitZones(doc);
    const lySmz = L(G.cheklov, 'Sanitariya muhofaza zonalari (SMZ)', 0xd9822b, 'LAB_UZUQ');
    for (const s of z.soft) s.rings.forEach(r => pl(lySmz, r, true, 0xd9822b, { lt: 'LAB_UZUQ' }));
    const lyWz = L(G.cheklov, 'Suvni muhofaza qilish zonasi', 0x2f7fb5, 'LAB_UZUQ');
    for (const s of z.water) s.rings.forEach(r => pl(lyWz, r, true, 0x2f7fb5, { lt: 'LAB_UZUQ' }));
    const lyQ = L(G.cheklov, 'Qabristondan 100 m', 0x5b4a6e, 'LAB_UZUQ');
    for (const s of z.qab.filter(q => q.smz < q.m)) s.rings.forEach(r => pl(lyQ, r, true, 0x5b4a6e, { lt: 'LAB_UZUQ' }));
    const lyH = L(G.cheklov, 'Qurib boʻlmaydigan joy', 0x1d1d1b);
    for (const p of z.hard) { fill(lyH, p, 0x1d1d1b, 'ANSI31', 2); p.forEach(r => pl(lyH, r, true, 0x1d1d1b)); }
  }

  // 7. uchastka chegarasi (loyiha chegarasi)
  const lyU = L(G.loyiha, 'Uchastka chegarasi', 0xc0392b, 'LAB_UZUQ');
  doc.site?.rings.forEach(r => pl(lyU, r.map(fr.toLocal), true, 0xc0392b, { lt: 'LAB_UZUQ', width: 0.6 }));

  // 8. binolar — hajm bilan (balandlik + qalinlik: 3D koʻrinishda prizma), qavatlar yozuvi
  const lyBn = L(G.loyiha, 'Binolar (turar)', 0x4a4844), lyBnr = L(G.loyiha, 'Binolar (noturar qavatlar)', 0xb5651d), lyBy = L(G.loyiha, 'Binolar yozuvlari', 0x1d1d1b);
  for (const b of doc.buildings) {
    const r = b.footprint.map(fr.toLocal), Lv = bLevels(doc.settings, b), z0 = Lv.z0, nr = Math.min(b.nonRes, b.floors);
    fill(b.floors > nr ? lyBn : lyBnr, [r], 0xffffff);
    if (nr > 0) pl(lyBnr, r, true, 0xb5651d, { elev: z0, thick: Lv.at(nr) - z0 });
    if (b.floors > nr) pl(lyBn, r, true, 0x4a4844, { elev: Lv.at(nr), thick: Lv.top - Lv.at(nr) });
    text(lyBy, centroid(r), 2.2, `${b.floors} ${t('q.')}`, 0x1d1d1b, 0);
  }
  const lyK = L(G.loyiha, 'Saqlanadigan binolar', 0x2a6fb0);
  kept.forEach(k => k.rings.slice(0, 1).forEach(r => { fill(lyK, [r], 0xdde8f3); pl(lyK, r, true, 0x2a6fb0, { thick: k.h }); }));

  return dxfAutocad(w.stringify(), DXF2007_TPL);
}

type Rec = [string, string][];
const recs = (src: string): Rec[] => {
  const s = src.replace(/\r\n/g, '\n').split('\n'), out: Rec[] = []; let cur: Rec | null = null;
  for (let i = 0; i + 1 < s.length; i += 2) {
    const k = s[i].trim(), v = s[i + 1];
    if (k === '0') { cur = [[k, v]]; out.push(cur); } else if (cur) cur.push([k, v]);
  }
  return out;
};
const val = (r: Rec, k: string) => r.find(p => p[0] === k)?.[1];

/** AutoCAD uchun yakuniy fayl (14.12–16.12: egasining AutoCAD i faylni ochmadi).
 *  Kutubxona (@tarikjabiri/dxf) DXF 2007 ni juda «yupqa» yozadi: CLASSES boʻsh, OBJECTS da LAYOUT,
 *  ACAD_LAYOUT, plot uslubi lugʻati yoʻq, BLOCK_RECORD → LAYOUT (340) havolasi yoʻq — AutoCAD bunday faylni rad etadi.
 *  Shu sabab qatlam, chiziq turi va obyektlar toʻliq shablonga (DXF2007_TPL) koʻchiriladi:
 *  yangi tutqichlar, egasi — *Model_Space, $HANDSEED — keyingi boʻsh tutqich. Matn — xom UTF-8 (DXF 2007 kodirovkasi). */
export function dxfAutocad(src: string, tpl: string): string {
  const R = recs(src), T = recs(tpl);
  // $HANDSEED shablonda: HEADER yozuvi ichida «9 $HANDSEED / 5 XX»
  const hdr = T.find(r => r[0][1] === 'SECTION' && r[1]?.[1] === 'HEADER')!;
  const hsI = hdr.findIndex(p => p[0] === '9' && p[1] === '$HANDSEED');
  let h = parseInt(hdr[hsI + 1][1], 16);
  const next = () => (h++).toString(16).toUpperCase();
  const ms = val(T.find(r => r[0][1] === 'BLOCK_RECORD' && val(r, '2') === '*Model_Space')!, '5')!;
  const tl = (name: string) => T.find(r => r[0][1] === 'TABLE' && val(r, '2') === name)!;
  const ltT = val(tl('LTYPE'), '5')!, lyT = val(tl('LAYER'), '5')!;
  const ly0 = T.find(r => r[0][1] === 'LAYER' && val(r, '2') === '0')!;
  const ps = val(ly0, '390'), mat = val(ly0, '347');
  const have = (type: string) => new Set(T.filter(r => r[0][1] === type).map(r => (val(r, '2') ?? '').toUpperCase()));
  const lts = have('LTYPE'), lys = have('LAYER');
  const LT = (n: string) => (n.toUpperCase() === 'CONTINUOUS' ? 'Continuous' : n.toUpperCase() === 'BYLAYER' ? 'ByLayer' : n.toUpperCase() === 'BYBLOCK' ? 'ByBlock' : n);
  const body = (r: Rec) => { const i = r.findIndex(p => p[0] === '100' && p[1] !== 'AcDbSymbolTableRecord'); return r.slice(i + 1); };
  const newLt: Rec[] = R.filter(r => r[0][1] === 'LTYPE' && !lts.has((val(r, '2') ?? '').toUpperCase()))
    .map(r => [['0', 'LTYPE'], ['5', next()], ['330', ltT], ['100', 'AcDbSymbolTableRecord'], ['100', 'AcDbLinetypeTableRecord'], ...body(r)]);
  const newLy: Rec[] = R.filter(r => r[0][1] === 'LAYER' && !lys.has((val(r, '2') ?? '').toUpperCase())).map(r => {
    const b = body(r).filter(p => !['370', '390', '347'].includes(p[0])).map(([k, v]): [string, string] => [k, k === '6' ? LT(v) : v]);
    const out: Rec = [['0', 'LAYER'], ['5', next()], ['330', lyT], ['100', 'AcDbSymbolTableRecord'], ['100', 'AcDbLayerTableRecord'], ...b, ['370', '-3']];
    if (ps) out.push(['390', ps]); if (mat) out.push(['347', mat]);
    return out;
  });
  const es = R.findIndex(r => r[0][1] === 'SECTION' && r[1]?.[1] === 'ENTITIES');
  const ents: Rec[] = [];
  for (let i = es + 1; i < R.length && R[i][0][1] !== 'ENDSEC'; i++) {
    const r = R[i], i1 = r.findIndex(p => p[0] === '100'), i2 = r.findIndex((p, j) => j > i1 && p[0] === '100');
    const ent = r.slice(i1 + 1, i2 < 0 ? r.length : i2), rest = i2 < 0 ? [] : r.slice(i2);
    const ord = ['8', '6', '62', '420', '370', '48', '60'], g = (k: string) => ent.filter(p => p[0] === k);
    const e: Rec = [['0', r[0][1]], ['5', next()], ['330', ms], ['100', 'AcDbEntity'], ...ord.flatMap(g).map(([k, v]): [string, string] => [k, k === '6' ? LT(v) : v]), ...ent.filter(p => !ord.includes(p[0]))];
    ents.push([...e, ...rest.map(([k, v]): [string, string] => [k, k === '7' && v.toUpperCase() === 'STANDARD' ? 'Standard' : v])]);
  }
  // shablonga joylash
  const out: Rec[] = [];
  let inTab = '', inEnt = false;
  for (const r of T) {
    const t = r[0][1];
    if (t === 'TABLE') inTab = val(r, '2') ?? '';
    if (t === 'ENDTAB') { if (inTab === 'LTYPE') out.push(...newLt); if (inTab === 'LAYER') out.push(...newLy); inTab = ''; }
    if (t === 'ENDSEC' && inEnt) { out.push(...ents); inEnt = false; }
    if (t === 'SECTION' && r[1]?.[1] === 'ENTITIES') inEnt = true;
    if (t === 'TABLE' && (inTab === 'LTYPE' || inTab === 'LAYER')) {
      const add = inTab === 'LTYPE' ? newLt.length : newLy.length;
      out.push(r.map(([k, v]): [string, string] => [k, k === '70' ? String(+v + add) : v]));
      continue;
    }
    out.push(r);
  }
  hdr[hsI + 1] = ['5', h.toString(16).toUpperCase()];
  // chegaralar ($EXTMIN/$EXTMAX) va ochilishdagi koʻrinish (VPORT *Active) — chizma toʻliq koʻrinsin
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of ents) for (let j = 0; j + 1 < e.length; j++) if (e[j][0] === '10' && e[j + 1][0] === '20') {
    const x = +e[j][1], y = +e[j + 1][1]; if (isFinite(x) && isFinite(y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x0 < x1) {
    const setPt = (name: string, x: number, y: number) => { const i = hdr.findIndex(p => p[0] === '9' && p[1] === name); if (i >= 0) { hdr[i + 1] = ['10', String(x)]; hdr[i + 2] = ['20', String(y)]; if (hdr[i + 3]?.[0] === '30') hdr[i + 3] = ['30', '0']; } };
    setPt('$EXTMIN', x0, y0); setPt('$EXTMAX', x1, y1);
    const vp = out.find(r => r[0][1] === 'VPORT' && val(r, '2') === '*Active');
    if (vp) for (const p of vp) { if (p[0] === '12') p[1] = String((x0 + x1) / 2); if (p[0] === '22') p[1] = String((y0 + y1) / 2); if (p[0] === '40') p[1] = String((y1 - y0) * 1.1); if (p[0] === '41') p[1] = String(Math.max(0.5, Math.min(3, (x1 - x0) / Math.max(1, y1 - y0)))); }
  }
  return out.map(r => r.map(([k, v]) => `${k}\r\n${v}`).join('\r\n')).join('\r\n') + '\r\n';
}
