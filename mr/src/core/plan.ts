/**
 * Reja geometriyasi: koʻcha koridorlari (qizil chiziqlar orasi) va kvartallar = uchastka − koridorlar.
 * Hujjatda faqat koʻcha oʻqi va profili saqlanadi; kvartallar har safar shu yerda hisoblanadi.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Project, Use } from './doc';
import { centroid, frame, type XY } from './geo';
import { profileById, profileWidth } from './profiles';
import { endShapes } from './streetends';
import { limitZones } from './limits';
import { close, open, corridor, safeUnion, jitter } from './corridor';
import { streetFootprint, CURB_R, CURB_R_RECON } from '../scene/streets3d';
export { corridor, offsetLine, corridorOutlines, safeUnion } from './corridor';

/** Rejaning birligi: butun kvartal yoki uning parseli. grp — generator guruhi (parsel id si yoki kvartal belgisi id si) */
export interface Block { rings: XY[][]; area: number; use: Use; labelId: string | null; centroid: XY; parcelId?: string; blockKey: number }
export interface PlanGeo { corridors: XY[][][]; corridorArea: number; blocks: Block[] }

/** ikki halqaning umumiy chegara uzunligi (taxminiy: birinchi halqa segmentlari oʻrtasi ikkinchisiga ≤ 5 sm) */
function sharedLen(A: XY[], B: XY[]): number {
  const dSeg = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
  const dRing = (p: XY) => { let m = Infinity; for (let i = 0; i < B.length; i++) m = Math.min(m, dSeg(p, B[i], B[(i + 1) % B.length])); return m; };
  let t = 0;
  for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; const n = Math.max(1, Math.ceil(L / 2)); let on = 0; for (let k = 0; k < n; k++) { const q: XY = [a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n]; if (dRing(q) < 0.05) on++; } t += L * on / n; }
  return t;
}
const ringArea = (r: XY[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };

export function pointIn(p: XY, rings: XY[][]): boolean {
  const inR = (r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  return inR(rings[0]) && !rings.slice(1).some(inR);
}

/**
 * 07.12 (etalon-mu, Mirzo Ulugʻbek): koʻcha uchastka chegarasida tugasa, koridorning toʻgʻri uchi qiya chegara bilan bir necha
 * santimetrga mos kelmaydi — chegara boʻyida ingichka «ip» qoladi va ikki daha shu ip orqali bitta kvartal boʻlib hisoblanadi
 * (beshburchak lotda 4 daha → 3; generator birlashgan kvartalning faqat bir qismini qurdi, ikkinchisi boʻsh qoldi).
 * Kesish uchun oʻqning chegaradagi uchi tashqariga uzaytiriladi: half ÷ sin α + 1 m (α — oʻq va chegara qirrasi orasidagi burchak,
 * kamida 15°). Uzaytma uchastkaga qayta kirsa — kirish joyidan oldin toʻxtaydi (botiq chegara). Oʻzgarmasa — oʻsha massiv qaytadi.
 */
export function reachOut(axis: XY[], rings: XY[][], half: number, tol = 1): XY[] {
  if (axis.length < 2 || !rings.length || !rings[0].length) return axis;
  let out: XY[] | null = null;
  for (const [i, j] of [[0, 1], [axis.length - 1, axis.length - 2]] as const) {
    const p = axis[i], q = axis[j], dx = p[0] - q[0], dy = p[1] - q[1], L = Math.hypot(dx, dy); if (L < 0.01) continue;
    const ux = dx / L, uy = dy / L;
    let best = Infinity, ex = 0, ey = 0;
    for (const r of rings) for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length], sx = b[0] - a[0], sy = b[1] - a[1], L2 = sx * sx + sy * sy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * sx + (p[1] - a[1]) * sy) / L2)), d = Math.hypot(p[0] - a[0] - sx * t, p[1] - a[1] - sy * t);
      if (d < best) { best = d; ex = sx; ey = sy; }
    }
    if (best > tol) continue;
    const el = Math.hypot(ex, ey) || 1, sin = Math.abs(ux * ey - uy * ex) / el;
    const want = half / Math.max(sin, Math.sin(Math.PI / 12)) + 1;
    // tashqariga qaraganmi: 0,5 m dan keyin uchastkadan tashqarida boʻlsin; keyin har 0,5 m da qayta kirmaslik tekshiriladi
    if (pointIn([p[0] + ux * 0.5, p[1] + uy * 0.5], rings)) continue;
    let ext = 0.5;
    while (ext < want) { const s = Math.min(want, ext + 0.5); if (pointIn([p[0] + ux * s, p[1] + uy * s], rings)) break; ext = s; }
    out ??= axis.map(v => [v[0], v[1]] as XY);
    out[i] = [p[0] + ux * ext, p[1] + uy * ext];
  }
  return out ?? axis;
}

/** Koʻpburchak ichidagi nuqta (markaz tashqarida boʻlsa — gorizontal kesim oʻrtasi) */
export function interiorPoint(rings: XY[][]): XY {
  const r = rings[0]; let cx = 0, cy = 0; r.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r.length; cy /= r.length;
  if (pointIn([cx, cy], rings)) return [cx, cy];
  const xs: number[] = [];
  for (const rr of rings) for (let i = 0, j = rr.length - 1; i < rr.length; j = i++) if ((rr[i][1] > cy) !== (rr[j][1] > cy)) xs.push(rr[i][0] + (cy - rr[i][1]) / (rr[j][1] - rr[i][1]) * (rr[j][0] - rr[i][0]));
  xs.sort((a, b) => a - b);
  return xs.length >= 2 ? [(xs[0] + xs[1]) / 2, cy] : [cx, cy];
}

/** 27.10 yengillik: bir oʻzgarishda 5+ joydan chaqiriladi — natija faqat uchastka, koʻchalar, zonalar, parsellar yoki markaz oʻzgarsa qayta hisoblanadi */
let planMemo: { k: unknown[]; v: PlanGeo } | null = null;
/** 05.12: bundan kichik qoldiq (m²) daha hisoblanmaydi — «Koʻchalar va boshqa» ga qoladi (TALQIN: eng kichik ijtimoiy maydoncha ~300 m²) */
export const MIN_BLOCK_M2 = 300;
export function computePlan(doc: Project): PlanGeo {
  const k = [doc.site, doc.streets, doc.zones, doc.parcels, doc.origin, doc.rounds, doc.limits, doc.streetGeometry, doc.settings.recon, doc.profiles];
  if (planMemo && planMemo.k.every((x, i) => x === k[i])) return planMemo.v;
  const v = computePlanRaw(doc); planMemo = { k, v }; return v;
}
// Yoyda koʻp nuqta bor. Oddiy oʻrtacha qiymat yozuvni yoʻl tomon tortadi.
function blockCenter(rings: XY[][]): XY {
  const c = centroid(rings[0]);
  return pointIn(c, rings) ? c : interiorPoint(rings);
}

function planFootprint(doc: Project): MultiPolygon {
  const fr = frame(doc.origin);
  return doc.streets.length ? streetFootprint(doc.streets.map(s => ({
    id: s.id, axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts,
  })), doc.settings.recon ? CURB_R_RECON : CURB_R) : [];
}

function computePlanRaw(doc: Project): PlanGeo {
  const fr = frame(doc.origin);
  const rounded = doc.streetGeometry === 2;
  const center = rounded ? blockCenter : interiorPoint;
  const footprint = rounded ? planFootprint(doc) : [];
  const corr: MultiPolygon[] = rounded
    ? (footprint.length ? [footprint] : [])
    : doc.streets.map(s => corridor(s.axis.map(fr.toLocal), profileWidth(profileById(s.profile)) / 2)).filter(m => m.length);
  // berk koʻcha burilish joylari va chorraha aylanmalari ham qizil chiziq ichida (57-band; 27-band)
  for (const e of endShapes(doc)) corr.push([[close(e.outer)]]);
  const corrU: MultiPolygon = corr.length === 1 ? corr[0] : corr.length ? safeUnion(corr) : [];
  if (!doc.site) return { corridors: corrU.map(p => p.map(open)), corridorArea: 0, blocks: [] };
  const site: Polygon = doc.site.rings.map(r => close(r.map(fr.toLocal)));
  const tryOp = <T>(f: () => T, fb: T): T => { try { return f(); } catch { return fb; } };
  const inSite = corrU.length ? tryOp(() => polygonClipping.intersection(site, corrU), []) : [];
  // 07.12 (etalon-mu): kvartallarni kesish uchun — chegarada tugagan koʻcha oxiri tashqariga uzaytiriladi (qizil chiziq va koʻcha maydoni oʻzgarmaydi)
  const siteL = doc.site.rings.map(r => r.map(fr.toLocal)), cutExt = doc.streets.map(s => { const hw = profileWidth(profileById(s.profile)) / 2, ax = s.axis.map(fr.toLocal), ex = reachOut(ax, siteL, hw); if (ex === ax) return null;
    if (!rounded) return corridor(ex, hw);
    // burilish yoyi bor: faqat uzaytirilgan uchlar, aks holda oʻtkir burchakli xom koridor yoyni yana yopib qoʻyadi
    const n = ax.length, uch = [[ex[0], ax[0], ax[1]], [ex[n - 1], ax[n - 1], ax[n - 2]]].filter(([e, p]) => e[0] !== p[0] || e[1] !== p[1]).map(([e, p, q]) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(0.1, L) / L; return corridor([e, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]], hw); });
    return uch.length ? safeUnion(uch) : null; });
  const cutU: MultiPolygon = cutExt.some(Boolean) ? tryOp(() => safeUnion([...corr, ...cutExt.filter((m): m is MultiPolygon => !!m && m.length > 0)]), corrU) : corrU;
  let blocksMP = cutU.length ? tryOp(() => polygonClipping.difference(site, cutU), [site]) : [site];
  // 02.11: qurib boʻlmaydigan joy (saqlanadigan cheklov konturi, temir yoʻl, ELU muhofaza zonasi — core/limits.ts) kvartallardan ayiriladi
  // 04.11 (egasi): ELU muhofaza zonasi kvartaldan kesilmaydi (koʻkalam, yoʻl mumkin) — faqat bino qoʻyilmaydi (generator toʻsigʻi, elu-1050)
  const LZ = doc.limits?.length ? limitZones(doc) : null;
  let hard: XY[][][] = LZ?.hard ?? [];
  // 23.12 (egasi): usti yopiladigan suv ham shunday — daha ikkiga boʻlinmaydi
  const kesmas = LZ ? [...LZ.elu, ...LZ.yopiq] : [];
  if (kesmas.length && hard.length) { try { hard = (polygonClipping.difference(hard.map(p => p.map(close)), kesmas.map(p => p.map(close))) as [number, number][][][]).map(p => p.map(open)); } catch { /* */ } }
  if (hard.length) blocksMP = tryOp(() => polygonClipping.difference(blocksMP, hard.map(p => p.map(close))), blocksMP);
  const area = (mp: MultiPolygon) => mp.reduce((s, p) => s + p.reduce((t, r, k) => t + (k ? -1 : 1) * Math.abs(ringArea(open(r))), 0), 0);
  const labels = doc.zones.map(z => ({ z, p: fr.toLocal(z.at) }));
  const whole = blocksMP.map(p => {
    const rings = p.map(open);
    const a = Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((s, h) => s + Math.abs(ringArea(h)), 0);
    const lab = labels.find(l => pointIn(l.p, rings));
    return { rings, area: a, use: lab?.z.use ?? 'turar', labelId: lab?.z.id ?? null, centroid: center(rings), blockKey: 0 } as Block;
  }).filter(b => b.area > MIN_BLOCK_M2).sort((a, b) => b.area - a.area);   // 05.12 (qayta sinov 23): koʻcha va chegara orasidagi parchalar (0,00–0,02 ga) daha emas
  whole.forEach((b, i) => { b.blockKey = i; });
  // Yoy eski daha belgisini kesib qolsa, belgini ham, qoʻlda chizilgan parselni ham siljitmaymiz.
  // Eski hisobda shu belgi turgan dahaga eng katta maydon bilan mos kelgan boʻlakni topamiz.
  if (footprint.length && labels.length && whole.some(b => !b.labelId)) {
    const assigned = new Set(whole.map(b => b.labelId));
    const clipped = new Set(labels.filter(({ z, p }) => !assigned.has(z.id) && corrU.some(r => pointIn(p, r))).map(l => l.z.id));
    if (clipped.size) {
      const previous = computePlanRaw({ ...doc, streetGeometry: undefined, rounds: doc.rounds?.map(r => ({ ...r, network: undefined })), parcels: [] });
      for (const old of previous.blocks) {
        if (!old.labelId || !clipped.has(old.labelId)) continue;
        const parent = old.rings.map(close);
        let best: Block | undefined, overlap = 0;
        for (const b of whole) {
          if (b.area <= overlap) break; // maydon boʻyicha kamayish tartibida
          const a = tryOp(() => area(polygonClipping.intersection(parent, b.rings.map(close))), 0);
          if (a > overlap) { best = b; overlap = a; }
        }
        if (best && !best.labelId) { best.labelId = old.labelId; best.use = old.use; }
      }
    }
  }
  // parsellarga boʻlingan kvartallar — parsellar bilan almashtiriladi (kvartal chegarasiga qirqib)
  const blocks: Block[] = [];
  for (const b of whole) {
    const ps = b.labelId ? doc.parcels.filter(p => p.block === b.labelId) : [];
    if (!ps.length) { blocks.push(b); continue; }
    const bp: Polygon = b.rings.map(close), got: { p: typeof ps[number]; poly: Polygon }[] = [];
    for (const p of ps) {
      let mp: MultiPolygon = [];
      try { mp = polygonClipping.intersection(p.rings.map(r => close(r.map(fr.toLocal))), bp); } catch { continue; }
      for (const q of mp) { const rings = q.map(open), a = Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((s, h) => s + Math.abs(ringArea(h)), 0); if (a > 20) got.push({ p, poly: q }); }
    }
    // koʻcha siljiganda kvartal kengaygan boʻlsa (30.10): parsellar qoplamagan boʻlaklar qoʻshni parsellarga boʻlib beriladi — kvartal ichi ochiq qolmaydi
    fillGaps(bp, got);
    for (const g of got) {
      const rings = g.poly.map(open), a = Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((s, h) => s + Math.abs(ringArea(h)), 0);
      if (a > 20) blocks.push({ rings, area: a, use: g.p.use, labelId: b.labelId, centroid: center(rings), parcelId: g.p.id, blockKey: b.blockKey });
    }
  }
  return { corridors: corrU.map(p => p.map(open)), corridorArea: area(inSite), blocks };
}

/** Ustma-ust qirralarda suzuvchi nuqta xatosi bo‘lsa ikkala tomonni bir xil toʻrga yaxlitlaymiz. */
function clipBlock(rings: XY[][], footprint: MultiPolygon): XY[][][] {
  const poly = rings.map(close);
  const cut = (b: Polygon, streets: MultiPolygon) => polygonClipping.difference(b, streets).map(p => p.map(open));
  try { return cut(poly, footprint); }
  catch {
    const snap = (p: Polygon): Polygon => p.map(r => r.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]));
    try { return cut(snap(poly), footprint.map(snap)); } catch { return [rings]; }
  }
}

/** OSM tutashuvlari chizmada maʼlum. Qirqish bo‘laklari yangi parsel emas. */
export function drawingFaces(plan: PlanGeo, footprint?: MultiPolygon) {
  return plan.blocks.flatMap((b, index) => {
    const faces = footprint?.length ? clipBlock(b.rings, footprint) : [b.rings];
    return faces.map(rings => ({ ...b, index, rings }));
  });
}

/** koordinatalarni mm ga yaxlitlash — polygon-clipping aniqlik xatolarini kamaytiradi */
const snapP = (p: Polygon): Polygon => p.map(r => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] as [number, number]));
const mpArea = (mp: MultiPolygon) => mp.reduce((s, p) => s + Math.abs(ringArea(open(p[0]))) - p.slice(1).reduce((t, h) => t + Math.abs(ringArea(open(h))), 0), 0);
function segDist(p: XY, R: XY[]): number { let m = Infinity; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); m = Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)); } return m; }

/**
 * Kvartalning parsellar qoplamagan qismi (koʻcha surilib kvartal kengaygan joy) qoʻshni parsellarga boʻlinadi (31.10, 1-slayd):
 * parsellar orasidagi ichki chegaralar eski kvartal chegarasidan nur boʻlib davom ettiriladi, boʻsh joy shu nurlar bilan boʻlaklarga
 * ajraladi va har boʻlak eng uzun umumiy chegarali parselga qoʻshiladi. Hamma amal mm ga yaxlitlangan koordinatalarda, xatoda —
 * zaxira (boʻlak butunligicha eng yaqin parselga).
 */
function fillGaps(bp: Polygon, got: { poly: Polygon }[]): void {
  if (!got.length) return;
  let rest: MultiPolygon;
  try { rest = polygonClipping.difference(snapP(bp), ...got.map(g => snapP(g.poly))); } catch { try { rest = polygonClipping.difference(jitter(snapP(bp)), ...got.map(g => snapP(g.poly))); } catch { return; } }
  rest = rest.filter(p => mpArea([p]) > 1);
  if (!rest.length) return;
  const rings = got.map(g => g.poly[0].slice(0, -1) as XY[]);
  // nurlar: v — ikki parselning umumiy chegarasi uchi, boʻsh joy chegarasida; yoʻnalish — umumiy chegara davomi
  const restRings = rest.map(p => p[0].slice(0, -1) as XY[]);
  const rays: [XY, XY][] = [];
  rings.forEach((R, i) => {
    for (let k = 0; k < R.length; k++) {
      const v = R[k];
      if (!restRings.some(rr => segDist(v, rr) < 0.05)) continue;
      for (const w of [R[(k + 1) % R.length], R[(k - 1 + R.length) % R.length]]) {
        const mid: XY = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
        if (!rings.some((o, j) => j !== i && segDist(mid, o) < 0.05)) continue;
        if (restRings.some(rr => segDist(mid, rr) < 0.05)) continue;   // qirra boʻsh joy chegarasida yotibdi — ichki chegara emas
        const L = Math.hypot(v[0] - w[0], v[1] - w[1]); if (L < 3) continue;   // qisqa (< 3 m) umumiy qirra — avvalgi toʻldirishdan qolgan uchi, nur emas
        const d: XY = [(v[0] - w[0]) / L, (v[1] - w[1]) / L];
        if (!rays.some(([u, e]) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.05 && e[0] * d[0] + e[1] * d[1] > 0.99)) rays.push([v, d]);
      }
    }
  });
  // har nur boʻlakni v dan birinchi chiqish nuqtasigacha vatar boʻylab ikkiga boʻladi (sof geometriya, clipping yoʻq)
  let pieces: XY[][] = rest.map(p => p[0].slice(0, -1) as XY[]);
  for (const [v, d] of rays) {
    const next: XY[][] = [];
    for (const R of pieces) { const sp = splitByRay(R, v, d); if (sp) next.push(...sp); else next.push(R); }
    pieces = next;
  }
  // boʻlaklar navbat bilan qoʻshiladi: avval eng uzun umumiy chegarali parselga; birlashma ikki qismga boʻlinsa — keyingi nomzodga;
  // qoʻshilmaganlar keyingi aylanishda (qoʻshnisi kattalashgandan keyin) qayta uriniladi
  const tryUnion = (a: Polygon, b: Polygon): MultiPolygon | null => { try { return polygonClipping.union(snapP(a), b); } catch { try { return polygonClipping.union(jitter(snapP(a)), b); } catch { return null; } } };
  let queue = pieces.filter(R => Math.abs(ringArea(R)) >= 0.5);
  for (let pass = 0; pass < 3 && queue.length; pass++) {
    const left: XY[][] = [];
    for (const R of queue) {
      const pc: Polygon = snapP([close(R)]);
      const cand = got.map((g, i) => ({ i, l: sharedLen(R, g.poly[0].slice(0, -1) as XY[]) })).filter(c => c.l > 0.3).sort((x, y) => y.l - x.l);
      let done = false;
      for (const c of cand) {
        // boʻlak uchlari parsel uchlariga / qirralariga yopishtiriladi (≤ 2 sm) — umumiy chegara aniq ustma-ust tushsin
        const G = snapP(got[c.i].poly)[0].slice(0, -1) as XY[];
        const glue = (p: XY): XY => { for (const q of G) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02) return q; for (let k = 0; k < G.length; k++) { const a = G[k], b = G[(k + 1) % G.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2; if (t > 0 && t < 1) { const f: XY = [a[0] + dx * t, a[1] + dy * t]; if (Math.hypot(p[0] - f[0], p[1] - f[1]) < 0.02) return f; } } return p; };
        const pg: Polygon = [close((pc[0].slice(0, -1) as XY[]).map(p => glue(p as XY)))];
        let u = tryUnion(got[c.i].poly, pg);
        // zaxira: boʻlak markazi atrofida ~1 sm kattalashtiriladi (degenerat uchlar bilan aniq tegmasa)
        if (pass === 2 && (!u || u.length !== 1)) { const R0 = pg[0].slice(0, -1) as XY[], cc = interiorPoint([R0]), k = 1 + 0.01 / Math.sqrt(Math.abs(ringArea(R0)) || 1); u = tryUnion(got[c.i].poly, [close(R0.map(p => [cc[0] + (p[0] - cc[0]) * k, cc[1] + (p[1] - cc[1]) * k] as XY))]); }
        if (u && u.length === 1) { got[c.i].poly = [u[0][0], ...u[0].slice(1).filter(h => Math.abs(ringArea(open(h))) > 0.5)]; done = true; break; }
      }
      if (!done) left.push(R);
    }
    queue = left;
  }
}

/** Oddiy halqani v (chegarada) dan d yoʻnalishidagi nur bilan birinchi chiqish nuqtasigacha boʻlish; nur ichkariga kirmasa — null */
function splitByRay(R: XY[], v: XY, d: XY): XY[][] | null {
  const n = R.length; if (n < 3) return null;
  // v qaysi qirrada
  let iv = -1, bd = 0.05;
  for (let i = 0; i < n; i++) { const dd = segDist(v, [R[i], R[(i + 1) % n]]); if (dd < bd) { bd = dd; iv = i; } }
  if (iv < 0) return null;
  const probe: XY = [v[0] + d[0] * 0.05, v[1] + d[1] * 0.05];
  if (!pointIn(probe, [R])) return null;
  // nurning halqa bilan birinchi kesishuvi (v dan > 5 sm)
  let bt = Infinity, ix = -1;
  for (let i = 0; i < n; i++) {
    const a = R[i], b = R[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) continue;
    const t = ((a[0] - v[0]) * ey - (a[1] - v[1]) * ex) / den, u = ((a[0] - v[0]) * d[1] - (a[1] - v[1]) * d[0]) / den;
    if (t > 0.05 && u >= -1e-9 && u <= 1 + 1e-9 && t < bt) { bt = t; ix = i; }
  }
  if (ix < 0 || ix === iv) return null;
  const x: XY = [v[0] + d[0] * bt, v[1] + d[1] * bt];
  const A: XY[] = [v], B: XY[] = [x];
  for (let k = (iv + 1) % n; ; k = (k + 1) % n) { A.push(R[k]); if (k === ix) break; }
  A.push(x);
  for (let k = (ix + 1) % n; ; k = (k + 1) % n) { B.push(R[k]); if (k === iv) break; }
  B.push(v);
  const clean = (P: XY[]) => P.filter((p, i) => Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]) > 1e-6);
  const a1 = clean(A), b1 = clean(B);
  if (a1.length < 3 || b1.length < 3 || Math.abs(ringArea(a1)) < 0.01 || Math.abs(ringArea(b1)) < 0.01) return null;
  return [a1, b1];
}

/** Butun kvartal (parsellarsiz) — blockKey boʻyicha */
export function computeWhole(doc: Project, key: number): { rings: XY[][]; centroid: XY } | null {
  const d = { ...doc, parcels: [] }, b = computePlan(d).blocks.find(x => x.blockKey === key);
  if (!b) return null;
  if (doc.streets.length && (doc.streetGeometry !== 2 || doc.rounds?.some(r => !r.network))) {
    // Dastlabki boʻlish eskizida yangi chegarani ishlatamiz. Saqlangan
    // maydon faqat tahrirni tasdiqlashda oʻzgaradi.
    const borders = [planFootprint(doc)];
    if (doc.rounds?.length) {
      const future = endShapes({ ...doc, rounds: doc.rounds.map(r => ({ ...r, network: 1 })) });
      for (const e of future) if (e.kind === 'halqa') borders.push([[close(e.outer)]]);
    }
    const faces = clipBlock(b.rings, borders.length > 1 ? safeUnion(borders) : borders[0]);
    const rings = faces.find(r => pointIn(b.centroid, r)) ?? faces[0];
    return rings ? { rings, centroid: blockCenter(rings) } : null;
  }
  return { rings: b.rings, centroid: b.centroid };
}
