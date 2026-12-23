/**
 * Albom (TIA) — «Huquqiy rejim» sahifasi (17.12, prototip; albom kanvasi R1c uslubida, jonli loyihadan).
 * Chapda — bosh rejadan koʻchirma: Shahar bosh rejasi qatlami (dshk.shaffofqurilish.uz; editor genplanSheet, mahalliy metrda) rangsiz
 * shtrixlar bilan, 1-qadam cheklovlari (ELU oʻqi, kanal va ariqlar, SMZ obyektlari va zona chegarasi), uchastkaga tushgan cheklov
 * zonalari (core/limits limitZones), uchastka va loyiha binolari, chegara nuqtalari raqami, eng yaqin koʻcha koridorigacha oʻlcham.
 * Oʻngda — xulosa, «Huquqiy holat» (zona va ulushi, strategiya va ish turi, tahrir, qavatlilik, seysmiklik), «Chegara nuqtalari»
 * (WGS 84), «Cheklovlar» (zona kengligi, uchastkagacha masofa; zonasi uchastkaga yetganlari qalin) va izohlar.
 * Bosh reja qatlami ham, faol cheklov ham boʻlmasa — sahifa yoʻq. Rasmiy koʻchirma emas: zona va moslik — Lab talqini (core/gpsite gpFit).
 */
import { projNorm } from '../../core/projnorm';
import { withPN } from '../../core/plannorm';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { tf } from '../../i18n';
import type { Project } from '../../core/doc';
import { frame, polyArea, signedArea, type XY } from '../../core/geo';
import { pointIn } from '../../core/plan';
import type { SheetCtx } from '../../core/sheet';
import { isActive, szzOf, suvZones, eluZone, limitZones, landBalance, bufferLocal, limitAreaHa, LIMIT_NAMES, type Limit, type Szz } from '../../core/limits';
import { gpFit, type GpFit } from '../../core/gpsite';
import { INK, MUT, ACC, NEG, RULE, MID, G1, G2, G3, G4, PW, PH, mpx, n2, num, tx, tw, para, fnotes, mtable, niceStep, hit, lineBoxes, lead, esc, type Box } from './uslub';

export type GpSheet = NonNullable<SheetCtx['genplan']>;
export interface HuqIn { doc: Project; gp: GpSheet | null }

const WATER = '#8fb8d6', WATERF = '#dce9f1', GREEN = '#e2e9d8', GREENS = '#b7c4a6';
/** bosh reja zonalari — rangsiz guruhlar (kanvas R1c): shtrix, toʻr, nuqta, plyus; yashil va suv — och tus */
export type ZK = 'aholi' | 'jamoat' | 'sanoat' | 'infra' | 'qishloq' | 'yashil' | 'suv' | 'qabriston' | 'sanitar' | 'street' | 'other';
const ZORDER: ZK[] = ['qishloq', 'aholi', 'jamoat', 'sanoat', 'infra', 'yashil', 'suv', 'qabriston', 'sanitar', 'street', 'other'];
const ZNAME: Record<Exclude<ZK, 'other'>, string> = {
  qishloq: 'Qishloq xoʻjaligi zonasi', aholi: 'Aholi yashash joyi', jamoat: 'Jamoat markazi', sanoat: 'Sanoat hududi',
  infra: 'Muhandislik va transport infratuzilmasi', yashil: 'Yashil hudud', suv: 'Suv havzasi', qabriston: 'Qabriston',
  sanitar: 'Muhofaza sanitariya hududi', street: 'Koʻcha koridori, qizil chiziq',
};
const nk = (s: string) => s.toLowerCase().replace(/[ʻʼ'`‘’]/g, '').replace(/[^a-zа-яё0-9]+/g, ' ').trim();
function zk(cat: string, street: boolean): ZK {
  if (street) return 'street';
  const z = nk(cat);
  if (/qizil chiziq|kocha koridori/.test(z)) return 'street';
  if (/qabriston/.test(z)) return 'qabriston';
  if (/sanitariya|muhofaza/.test(z)) return 'sanitar';
  if (/\bsuv\b/.test(z)) return 'suv';
  if (/yashil|ormon|\bpark|\bbog/.test(z)) return 'yashil';
  if (/qishloq/.test(z)) return 'qishloq';
  if (/sanoat|ishlab chiqarish|texnologik/.test(z)) return 'sanoat';
  if (/infratuzilma|muhandislik|transport|aeroport|temir yol|kommunal/.test(z)) return 'infra';
  if (/aholi yashash|turar|aralash|rivojlanish/.test(z)) return 'aholi';
  if (/jamoat|markaz|ijtimoiy|talim|maktab|sogliq|savdo|xizmat|\bmtt\b|\bmtm\b/.test(z)) return 'jamoat';
  return 'other';
}
const zname = (k: ZK, cat: string, tr: (s: string) => string) => tr(k === 'other' ? cat : ZNAME[k]);
/** bosh reja zonasi nomi (guruh boʻyicha tarjima qilingan; «Qisqa xulosa» lead i uchun) */
export const gpZoneName = (cat: string, tr: (s: string) => string): string => zname(zk(cat, false), cat, tr);
/** strategiya va ish turi (bosh reja maydonlari) — maʼlum qiymatlar tarjima qilinadi, qolganlari asl holicha */
function strat(s: string | undefined, tr: (s: string) => string): string {
  if (!s) return '';
  const k = nk(s), w = ['konservatsiya', 'rekonstruksiya', 'renovatsiya'].find(x => k.startsWith(x));
  return w ? tr(w) : s;
}
const ISH: [RegExp, string][] = [[/muhofaza/, 'muhofaza qilish'], [/qayta shakllantirish/, 'qayta shakllantirish'], [/takomillashtirish/, 'takomillashtirish'], [/yangi qurilish/, 'yangi qurilish'], [/rivojlantirish/, 'rivojlantirish']];
function ish(s: string | undefined, tr: (s: string) => string): string {
  if (!s) return '';
  const m = s.match(/^([A-ZА-ЯЎҚҒҲ][A-Za-zА-Яа-я0-9]{0,3})\s+(.+)$/), code = m ? m[1] : '', rest = m ? m[2] : s, t = ISH.find(([r]) => r.test(nk(rest)));
  return (code ? code + ', ' : '') + (t ? tr(t[1]) : rest);
}
const hudud = (s: string | undefined, tr: (s: string) => string) => (!s ? '' : /shahar atrofi/.test(nk(s)) ? tr('shahar atrofi hududi') : /umumiy shahar/.test(nk(s)) ? tr('umumiy shahar hududi') : s);

/* ---------- geometriya (mahalliy metr) ---------- */
const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
function ptSeg(p: XY, a: XY, b: XY): { d: number; q: XY } {
  const ab = sub(b, a), L = ab[0] * ab[0] + ab[1] * ab[1], t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L)) : 0;
  const q: XY = [a[0] + ab[0] * t, a[1] + ab[1] * t];
  return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q };
}
function cross(a: XY, b: XY, c: XY, d: XY): boolean {
  const o = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
const segs = (pts: XY[], closed: boolean): [XY, XY][] => pts.slice(0, closed ? pts.length : pts.length - 1).map((p, i) => [p, pts[(i + 1) % pts.length]]);
/** ikki chiziq / halqa orasidagi eng yaqin nuqtalar (kesishsa — 0) */
function closest(A: XY[], ca: boolean, B: XY[], cb: boolean): { d: number; a: XY; b: XY } {
  const SA = segs(A, ca), SB = segs(B, cb);
  let best = { d: Infinity, a: A[0], b: B[0] };
  for (const [a0, a1] of SA) for (const [b0, b1] of SB) if (cross(a0, a1, b0, b1)) return { d: 0, a: a0, b: a0 };
  for (const p of A) for (const [b0, b1] of SB) { const r = ptSeg(p, b0, b1); if (r.d < best.d) best = { d: r.d, a: p, b: r.q }; }
  for (const p of B) for (const [a0, a1] of SA) { const r = ptSeg(p, a0, a1); if (r.d < best.d) best = { d: r.d, a: r.q, b: p }; }
  return best;
}
/** obyekt (chiziq yoki halqa) uchastkagacha: ichida yoki kesib oʻtsa — 0 */
function toSite(pts: XY[], closed: boolean, site: XY[][]): { d: number; a: XY; b: XY } {
  const inn = pts.find(p => pointIn(p, site));
  if (inn) return { d: 0, a: inn, b: inn };
  if (closed && site[0].some(p => pointIn(p, [pts]))) return { d: 0, a: site[0][0], b: site[0][0] };
  const r = closest(site[0], true, pts, closed);
  return { d: r.d, a: r.a, b: r.b };
}
/** halqani ≤ max nuqtagacha soddalashtirish (Visvalingam–Uayt: eng kichik uchburchakli nuqta birma-bir olinadi; asl indekslar) */
function simplify(r: XY[], max: number): number[] {
  const n = r.length > 3 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.length - 1 : r.length, idx = Array.from({ length: n }, (_, i) => i);
  const tri = (a: XY, b: XY, c: XY) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
  while (idx.length > max) {
    let bi = 0, ba = Infinity;
    for (let k = 0; k < idx.length; k++) { const a = tri(r[idx[(k - 1 + idx.length) % idx.length]], r[idx[k]], r[idx[(k + 1) % idx.length]]); if (a < ba) { ba = a; bi = k; } }
    idx.splice(bi, 1);
  }
  return idx;
}
const pathD = (pts: XY[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${n2(p[0])} ${n2(p[1])}`).join('');
function thin(pts: XY[], tol = 0.7): XY[] {
  const out: XY[] = [];
  for (const p of pts) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= tol) out.push(p);
  return out;
}
const closeR = (r: XY[]): [number, number][] => { const o = r.map(p => [p[0], p[1]] as [number, number]); if (o.length) o.push([o[0][0], o[0][1]]); return o; };
function dms(v: number): string {
  const s = Math.round(Math.abs(v) * 3600), d = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return `${d}°${String(m).padStart(2, '0')}′${String(ss).padStart(2, '0')}″`;
}
/** meʼyor manbasining qisqa nomi: hujjat va band (Szz.ref uzun oʻzbekcha izoh — sahifada faqat hujjat va band) */
function basisOf(ref: string, tr: (s: string) => string): string {
  if (/^(?:ДБН|ДСП|Водний|постанова)/.test(ref)) return ref.split(' · ')[0];
  const m = ref.match(/SanQvaN 0103-25|VMQ № 1050|VM 101-son|VM 981-son|ShNQ \d[\d.]*-\d+/);
  if (!m) return '';
  const d = m[0].replace('-son', ''), rest = ref.slice((m.index ?? 0) + m[0].length).replace(/\s*\([^)]*\)/g, '');
  const b = rest.match(/^[^,]*?,\s*(?:1-ilova,\s*)?((?:\d+, )*\d+)(-bandlar|-band)?/);
  if (!b) return d;
  // band raqamlari alohida tarjima qilinadi: «${d}, ${b}-bandlar» kabi umumiy andoza kalitlari boshqa satrlarni ham ushlab qolardi (hisobot_til)
  return `${d}, ${b[1].split(', ').map(n => tr(`${n}-band`)).join(', ')}`;
}

interface LRow { key: string; name: string; note?: number; basis: string; m: number; d: number[]; flag: Szz['flag']; kind: Limit['kind'] }

export interface HuqPart { k: ZK; cat: string; strat?: string; ish?: string; m2: number; p: Record<string, string | number | null> }
export interface HuqGeom { l: Limit; pts: XY[]; closed: boolean; z: Szz; d: number }
/**
 * Hisob (sahifadan alohida — sinov uchun): uchastka × bosh reja zonalari (m², zona, strategiya va ish turi boʻyicha), eng yaqin koʻcha
 * koridori (qizil chiziq), faol cheklovlar — zona kengligi (core/limits) va obyekt chetidan / liniya oʻqidan uchastkagacha masofa
 * (nom va zona boʻyicha guruhlangan; zonasi uchastkaga yetganlari oldinda), cheklov zonalari ostidagi maydon (landBalance).
 */
export function huqCalc(doc: Project, gp0: GpSheet | null, tr: (s: string) => string = s => s) {
  if (!doc.site) return null;
  const act = (doc.limits ?? []).filter(isActive), gp = gp0 && gp0.zones.length ? gp0 : null;
  const fr = frame(doc.origin), L = (p: [number, number]) => fr.toLocal(p) as XY;
  const site = doc.site.rings.map(r => r.map(L)), siteM2 = polyArea(site), siteP: Polygon = site.map(closeR);
  /* ---------- hisob: bosh reja ulushlari, cheklovlar ---------- */
  const parts: HuqPart[] = [];
  let streetGeo: XY[][] = [];
  if (gp) {
    const acc = new Map<string, HuqPart>();
    for (const z of gp.zones) {
      const k = zk(z.cat, z.street);
      if (k === 'street') streetGeo = streetGeo.concat(z.polys.map(pl => pl[0]).filter(r => r && r.length >= 3));
      let m2 = 0;
      for (const pl of z.polys) { try { for (const c of polygonClipping.intersection(siteP, pl.map(closeR))) m2 += polyArea(c.map(r => r.slice(0, -1).map(p => [p[0], p[1]] as XY))); } catch { /* */ } }
      if (m2 < 1) continue;
      const s = z.p.strategiya != null ? String(z.p.strategiya) : undefined, w = z.p.ish_turi != null ? String(z.p.ish_turi) : undefined, key = `${z.cat}|${s ?? ''}|${w ?? ''}`, a = acc.get(key);
      if (a) a.m2 += m2; else acc.set(key, { k, cat: z.cat, strat: s, ish: w, m2, p: z.p });
    }
    parts.push(...[...acc.values()].sort((a, b) => b.m2 - a.m2));
  }
  // eng yaqin koʻcha koridori (qizil chiziq)
  let street: { d: number; a: XY; b: XY } | null = null;
  for (const r of streetGeo) { const c = toSite(r, true, site); if (!street || c.d < street.d) street = c; }

  // cheklovlar: zona kengligi va uchastkagacha masofa (obyekt chetidan yoki oʻqidan)
  const rows = new Map<string, LRow>();
  const geoms: HuqGeom[] = [];
  for (const l of act) {
    const line = l.kind === 'elu' || (l.kind === 'suv' && !l.rings?.length);
    const pts = line ? (l.axis ?? []).map(L) : (l.rings?.[0] ?? []).map(L);
    if (pts.length < (line ? 2 : 3)) continue;
    const z: Szz = withPN(projNorm(doc), () => {
      if (l.kind === 'elu') return eluZone(l);
      if (l.kind === 'suv') { const s = suvZones(l); return s.zone.m >= s.shore.m ? s.zone : s.shore; }
      return szzOf(l, limitAreaHa(l, doc.origin));
    });
    const d = toSite(pts, !line, site).d;
    geoms.push({ l, pts, closed: !line, z, d });
    if (d > Math.max(1000, z.m + 300)) continue;
    let name: string, note: number | undefined;
    if (l.kind === 'elu') {
      if (l.elu === 'kabel') name = tr('Kabel liniyasi');
      else if (l.kv) name = tf(tr('ELU ${kv} kV'), { kv: num(l.kv) });
      else { name = tr('ELU, kuchlanishi berilmagan'); note = -1; }
    } else if (l.kind === 'suv') {
      const t = l.suv?.t ?? 'daryo', q = l.suv?.q;
      name = t === 'kanal' ? (q === 2 ? tr('Sugʻorish kanali, ariq') : q === 1 ? tr('Ichimlik suvi kanali') : tr('Kanal')) : t === 'kol' ? tr('Koʻl, suv ombori') : t === 'bezak' ? tr('Bezak suvi') : tr('Daryo');
    } else if (l.kind === 'sanoat') { name = tr('Sanoat korxonasi') + (l.name ? ` «${l.name}»` : ''); if (!l.cls && l.szz == null) note = -2; }
    else if (l.kind === 'obyekt') { name = (z.name ? tr(z.name) : tr(LIMIT_NAMES.obyekt)) + (l.name ? ` «${l.name}»` : ''); if (z.flag === 'TAXMIN') note = -3; }
    else { name = tr(LIMIT_NAMES[l.kind]) + (l.name ? ` «${l.name}»` : ''); if (z.flag === 'TAXMIN') note = -3; }
    const key = `${name}|${z.m}`, r = rows.get(key);
    if (r) r.d.push(d);
    else rows.set(key, { key, name, note, basis: basisOf(z.ref, tr), m: z.m, d: [d], flag: z.flag, kind: l.kind });
  }
  const LR = [...rows.values()].map(r => ({ ...r, d: r.d.sort((a, b) => a - b) }))
    .sort((a, b) => Number(b.d[0] < b.m) - Number(a.d[0] < a.m) || a.d[0] - b.d[0]);
  const lb = act.length ? landBalance(doc) : null;
  const restricted = lb ? lb.hardHa + lb.szzHa : 0;
  return { act, gp, fr, L, site, siteM2, parts, street, streetGeo, geoms, LR, lb, restricted };
}

/** `past` — xarita ostida shartli belgilarga qoldiriladigan joy; belgilar soni oyna chizilgach maʼlum boʻladi: sigʻmasa, sahifa pastroq xarita
 *  bilan, oʻsha `masshtab` da qayta chiziladi (23.12, egasi: belgilarning oxirgi qatorlari varaq chetida kesilib qolgan edi) */
export function huqPage(H: HuqIn, tr: (s: string) => string, uid = 'hq', past = 84, masshtab?: number): string | null {
  const C = huqCalc(H.doc, H.gp, tr); if (!C) return null;
  const doc = H.doc, { act, gp, fr, L, site, siteM2, parts, street, streetGeo, geoms, LR, lb, restricted } = C;
  if (!gp && !act.length) return null;
  const fit = (p: HuqPart): GpFit => gpFit({ zona: p.cat, strategiya: p.strat, ish: p.ish });
  const notes: [number, string][] = [];
  let nn = 0;
  const gpNote = gp ? ++nn : 0, limNote = act.length ? ++nn : 0;
  const o: string[] = [];


  /* ---------- xarita: masshtab va oyna ---------- */
  // 22.12 (egasi: «katta hududda hech nimani ilgʻab boʻlmayapti»): uchastka oynaning 70 % igacha (oldin 34 %), belgilar xaritaning ostida —
  // ustida emas; oyna bosh reja maʼlumoti yuklangan joydan kengaymaydi (atrofida boʻsh oq hoshiya qolardi)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of site[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const MX = 0, MY = 26, MAXW = 636, MAXH = PH - MY - past, ATROF = 80;
  const SC = [500, 1000, 2000, 2500, 5000, 10000, 15000, 20000, 25000, 50000];
  const sigar = (len: number, max: number, n: number) => len * mpx(n) <= max * 0.7 && max / mpx(n) - len >= 2 * ATROF;
  const N = masshtab ?? SC.find(n => sigar(x1 - x0, MAXW, n) && sigar(y1 - y0, MAXH, n)) ?? SC[SC.length - 1], S = mpx(N);
  const oyna = (a: number, b: number, max: number, min: number, d0: number, d1: number): [number, number] => {
    const c = (a + b) / 2, w = max / S, m = 24 / S; let lo = c - w / 2, hi = c + w / 2;
    if (d1 > d0) { lo = Math.min(a - m, Math.max(lo, d0)); hi = Math.max(b + m, Math.min(hi, d1)); }
    const q = min / S - (hi - lo); return q > 0 ? [lo - q / 2, hi + q / 2] : [lo, hi];
  };
  const G4b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const z of gp?.zones ?? []) for (const pl of z.polys) for (const p of pl[0] ?? []) { G4b[0] = Math.min(G4b[0], p[0]); G4b[1] = Math.min(G4b[1], p[1]); G4b[2] = Math.max(G4b[2], p[0]); G4b[3] = Math.max(G4b[3], p[1]); }
  const [wx0, wx1] = oyna(x0, x1, MAXW, 470, G4b[0], G4b[2]), [wy0, wy1] = oyna(y0, y1, MAXH, 380, G4b[1], G4b[3]);
  const W = { x0: wx0, x1: wx1, y0: wy0, y1: wy1 }, MW = (wx1 - wx0) * S, MH = (wy1 - wy0) * S, RX = Math.max(MW + 32, PW - 560), RW = PW - RX;
  const P = (p: XY): XY => [MX + (p[0] - W.x0) * S, MY + (W.y1 - p[1]) * S];
  const winP: Polygon = [closeR([[W.x0, W.y0], [W.x1, W.y0], [W.x1, W.y1], [W.x0, W.y1]])];
  const inWin = (q: XY, m = 0) => q[0] > MX + m && q[0] < MX + MW - m && q[1] > MY + m && q[1] < MY + MH - m;
  const bbHit = (r: XY[]) => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const p of r) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return a < W.x1 && b > W.x0 && c < W.y1 && d > W.y0; };
  const clip = `${uid}-mc`;
  const pat = (id: string, body: string, size: number, rot = 0) => `<pattern id="${uid}-${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"${rot ? ` patternTransform="rotate(${rot})"` : ''}>${body}</pattern>`;
  o.push(`<defs><clipPath id="${clip}"><rect x="${MX}" y="${MY}" width="${MW}" height="${MH}"/></clipPath>`
    + pat('h45', `<line x1="0" y1="0" x2="0" y2="6" stroke="${G3}" stroke-width=".5"/>`, 6, 45)
    + pat('h135', `<line x1="0" y1="0" x2="0" y2="6" stroke="${G3}" stroke-width=".5"/>`, 6, -45)
    + pat('hx', `<path d="M0 0V7M0 0H7" stroke="${G3}" stroke-width=".45" fill="none"/>`, 7, 45)
    + pat('dot', `<circle cx="2.5" cy="2.5" r=".65" fill="${G4}"/>`, 5)
    + pat('plus', `<path d="M4 2.2V5.8M2.2 4H5.8" stroke="${G4}" stroke-width=".6"/>`, 8)
    + pat('ng', `<line x1="0" y1="0" x2="0" y2="4" stroke="${NEG}" stroke-width=".7"/>`, 4, 45)
    + pat('ns', `<line x1="0" y1="0" x2="0" y2="5" stroke="${NEG}" stroke-width=".45"/>`, 5, -45)
    + `</defs>`);
  const ZST: Record<ZK, { f: string; s: string; w: number; d?: string }> = {
    qishloq: { f: G1, s: G3, w: 0.45 }, aholi: { f: `url(#${uid}-h45)`, s: G3, w: 0.5 }, jamoat: { f: `url(#${uid}-h135)`, s: G3, w: 0.5 },
    sanoat: { f: `url(#${uid}-hx)`, s: G3, w: 0.5 }, infra: { f: G2, s: G3, w: 0.5 }, yashil: { f: GREEN, s: GREENS, w: 0.5 }, suv: { f: WATERF, s: WATER, w: 0.6 },
    qabriston: { f: `url(#${uid}-plus)`, s: G4, w: 0.5 }, sanitar: { f: `url(#${uid}-dot)`, s: G4, w: 0.5, d: '3 2' }, street: { f: '#fff', s: NEG, w: 0.8 }, other: { f: MID, s: G3, w: 0.4 },
  };
  const m: string[] = [`<rect x="${MX}" y="${MY}" width="${MW}" height="${MH}" fill="#fff"/>`];
  const ringD = (r: XY[]) => pathD(thin(r.map(P))) + 'Z';
  const shownZ = new Set<ZK>();
  /** har zona guruhi uchun eng katta koʻrinadigan boʻlak (yorliq uchun) */
  const big = new Map<ZK, { a: number; piece: XY[][]; p: Record<string, string | number | null>; cat: string }>();
  if (gp) {
    const zs = gp.zones.map(z => ({ z, k: zk(z.cat, z.street) })).sort((a, b) => Number(a.k === 'street') - Number(b.k === 'street'));
    for (const { z, k } of zs) {
      const st = ZST[k];
      const vis = z.polys.filter(pl => pl[0] && pl[0].length >= 3 && bbHit(pl[0]));
      if (!vis.length) continue;
      m.push(`<path d="${vis.map(pl => pl.map(ringD).join('')).join('')}" fill="${st.f}" stroke="${st.s}" stroke-width="${st.w}"${st.d ? ` stroke-dasharray="${st.d}"` : ''} fill-rule="evenodd"/>`);
      shownZ.add(k);
      for (const pl of vis) {
        let cut: Polygon[] = []; try { cut = polygonClipping.intersection(pl.map(closeR), winP) as Polygon[]; } catch { cut = []; }
        for (const c of cut) { const rr = c.map(r => r.slice(0, -1).map(p => [p[0], p[1]] as XY)), a = polyArea(rr), b = big.get(k); if (!b || a > b.a) big.set(k, { a, piece: rr, p: z.p, cat: z.cat }); }
      }
    }
  }
  // cheklov obyektlari: SMZ zona chegarasi (≥ 10 m, uchastkaga yaqin), obyekt konturi, ELU oʻqi, kanal va ariqlar
  const lineBusy: XY[][] = [];
  let anyElu = false, anyWater = false, anyZb = false, anyObj = false;
  for (const g of geoms) {
    if (g.l.kind === 'elu' || g.l.kind === 'suv' || g.z.m < 10 || g.d > g.z.m + 600) continue;
    try {
      const b = bufferLocal(g.pts, g.z.m, g.closed);
      const d = b.map(p => p.map(r => ringD(r.slice(0, -1).map(q => [q[0], q[1]] as XY))).join('')).join('');
      m.push(`<path d="${d}" fill="none" stroke="${NEG}" stroke-width=".6" stroke-dasharray="4 2.5"/>`); anyZb = true;
    } catch { /* */ }
  }
  for (const g of geoms) {
    if (!bbHit(g.pts)) continue;
    const q = thin(g.pts.map(P));
    if (g.l.kind === 'elu') {
      if (g.z.m >= 4 && g.d <= g.z.m + 600) { try { const b = bufferLocal(g.pts, g.z.m, false); m.push(`<path d="${b.map(p => p.map(r => ringD(r.slice(0, -1).map(x => [x[0], x[1]] as XY))).join('')).join('')}" fill="none" stroke="${NEG}" stroke-width=".5" stroke-dasharray="4 2.5"/>`); anyZb = true; } catch { /* */ } }
      m.push(`<path d="${pathD(q)}" fill="none" stroke="${INK}" stroke-width=".7" stroke-dasharray="8 2.5 1.2 2.5"/>`); anyElu = true; lineBusy.push(q);
    } else if (g.l.kind === 'suv') {
      if (g.closed) m.push(`<path d="${pathD(q)}Z" fill="${WATERF}" stroke="${WATER}" stroke-width=".8"/>`);
      else m.push(`<path d="${pathD(q)}" fill="none" stroke="${WATER}" stroke-width="1.2" stroke-linejoin="round"/>`);
      anyWater = true; lineBusy.push(q);
    } else {
      const f = gp ? 'none' : g.l.kind === 'qabriston' ? `url(#${uid}-plus)` : g.l.kind === 'sanoat' ? `url(#${uid}-hx)` : G1;
      m.push(`<path d="${pathD(q)}Z" fill="${f}" stroke="${INK}" stroke-width=".55"/>`); anyObj = true; lineBusy.push([...q, q[0]]);
    }
  }
  // uchastkaga tushgan cheklov zonalari: qurib boʻlmaydigan joy (obyekt, ELU zonasi, qirgʻoq boʻyi) va SMZ (turar joy taqiqlangan)
  let anyHard = false, anySoft = false;
  if (act.length) {
    const Z = limitZones(doc);
    const polysD = (ps: XY[][][]) => ps.map(pl => pl.map(r => pathD(r.map(P)) + 'Z').join('')).join('');
    const soft = [...Z.soft.flatMap(s => s.polys), ...Z.qab.flatMap(s => s.polys)];
    if (soft.length) { m.push(`<path d="${polysD(soft)}" fill="url(#${uid}-ns)" fill-rule="evenodd"/>`); anySoft = true; }
    if (Z.hard.length) { m.push(`<path d="${polysD(Z.hard)}" fill="url(#${uid}-ng)" fill-rule="evenodd"/>`); anyHard = true; }
  }
  // uchastka va loyiha binolari
  const sp = site.map(r => r.map(P));
  m.push(`<path d="${doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => pathD(b.footprint.map(L).map(P)) + 'Z').join('')}" fill="#fff" stroke="${INK}" stroke-width=".5"/>`);
  m.push(`<path d="${sp.map(r => pathD(r) + 'Z').join('')}" fill="none" stroke="${ACC}" stroke-width="3.2" stroke-linejoin="round"/><path d="${sp.map(r => pathD(r) + 'Z').join('')}" fill="none" stroke="${INK}" stroke-width=".6"/>`);
  // eng yaqin koʻcha koridorigacha oʻlcham chizigʻi
  const dimBoxes: Box[] = [];
  if (street && street.d > 1) {
    const a = P(street.a), b0 = P(street.b);
    // koridor oynadan tashqarida boʻlsa — chiziq oyna chetigacha
    let t1 = 1; for (let t = 1; t > 0; t -= 0.02) { const q: XY = [a[0] + (b0[0] - a[0]) * t, a[1] + (b0[1] - a[1]) * t]; if (inWin(q, 6)) { t1 = t; break; } }
    const b: XY = [a[0] + (b0[0] - a[0]) * t1, a[1] + (b0[1] - a[1]) * t1], dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.hypot(dx, dy) || 1, nx = -dy / ln * 3.5, ny = dx / ln * 3.5;
    if (ln > 12) {
      m.push(`<line x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}" stroke="${INK}" stroke-width=".6"/>`,
        `<line x1="${n2(a[0] - nx)}" y1="${n2(a[1] - ny)}" x2="${n2(a[0] + nx)}" y2="${n2(a[1] + ny)}" stroke="${INK}" stroke-width=".8"/>`,
        t1 === 1 ? `<line x1="${n2(b[0] - nx)}" y1="${n2(b[1] - ny)}" x2="${n2(b[0] + nx)}" y2="${n2(b[1] + ny)}" stroke="${INK}" stroke-width=".8"/>` : '');
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, s = tf(tr('${d} m'), { d: num(street.d) }), w = tw(s, 9, 600), up = ny > 0 ? -1 : 1;
      const lx = mx + (nx / 3.5) * 9 * up * -1, ly = my + (ny / 3.5) * 9 * up * -1 + 3;
      m.push(tx(lx, ly, s, { fs: 9, w: 600, a: 'middle', halo: true }));
      dimBoxes.push({ x0: lx - w / 2 - 2, y0: ly - 10, x1: lx + w / 2 + 2, y1: ly + 3 }, ...lineBoxes([a, b], 2));
    }
  }
  o.push(`<g clip-path="url(#${clip})">${m.join('')}</g>`);
  o.push(`<rect x="${MX}" y="${MY}" width="${MW}" height="${MH}" fill="none" stroke="${G3}" stroke-width=".6"/>`);
  o.push(tx(MX, 12, tf(tr(gp ? 'Bosh rejadan koʻchirma, M 1:${n}' : 'Vaziyat rejasi va cheklovlar, M 1:${n}'), { n: num(N) }), { fs: 11, w: 600 }));

  // chegara nuqtalari: ≤ 12 ta (koʻp boʻlsa soddalashtiriladi), shimoli-gʻarbdan soat yoʻnalishida
  const ring0 = doc.site!.rings[0], loc0 = site[0];
  let idx = simplify(loc0, 12);
  if (signedArea(idx.map(i => loc0[i])) > 0) idx = idx.reverse();
  { const s0 = idx.reduce((bi, i, k) => (loc0[i][1] - loc0[i][0] > loc0[idx[bi]][1] - loc0[idx[bi]][0] ? k : bi), 0); idx = [...idx.slice(s0), ...idx.slice(0, s0)]; }
  const cpx = idx.map(i => P(loc0[i]));
  const cc: XY = [cpx.reduce((s, p) => s + p[0], 0) / cpx.length, cpx.reduce((s, p) => s + p[1], 0) / cpx.length];
  const placed: Box[] = [];
  cpx.forEach((q, k) => {
    const v = sub(q, cc), l = Math.hypot(v[0], v[1]) || 1, lx = q[0] + v[0] / l * 9, ly = q[1] + v[1] / l * 9 + 3;
    o.push(`<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="1.8" fill="${INK}"/>`, tx(lx, ly, String(k + 1), { fs: 9, w: 600, a: 'middle', halo: true }));
    placed.push({ x0: lx - 6, y0: ly - 10, x1: lx + 6, y1: ly + 3 });
  });

  // shartli belgilar
  const LG: [string, string][] = [];
  for (const k of ZORDER) if (shownZ.has(k) && k !== 'other') LG.push(['z:' + k, tr(ZNAME[k])]);
  if (shownZ.has('other')) LG.push(['z:other', tr('Boshqa zonalar')]);
  if (anyWater) LG.push(['water', tr('Kanal va ariq')]);
  if (anyElu) LG.push(['elu', tr('Elektr uzatish liniyasi')]);
  if (anyObj) LG.push(['obj', tr('Cheklov obyekti')]);
  if (anyZb) LG.push(['zb', tr('Muhofaza zonasi chegarasi')]);
  if (anyHard) LG.push(['hard', tr('Qurib boʻlmaydigan joy')]);
  if (anySoft) LG.push(['soft', tr('SMZ: turar joy taqiqlangan')]);
  LG.push(['site', tr('Uchastka, loyiha binolari')]);
  const lgT = gp ? tr('Bosh reja zonalari') : tr('Shartli belgilar');
  const lineBx = lineBusy.flatMap(l => lineBoxes(l, 2));
  {
    // belgilar xarita ostida, ustunlarda (yuqoridan pastga oʻqiladi)
    // ustun eni — oʻz yozuvlariga qarab: bitta uzun nom qolgan ustunlarni kengaytirib, qatorlarni koʻpaytirmaydi
    const eni = LG.map(([, s]) => tw(s, 9.5) * 0.92 + 40), ustunlar = (n: number) => Array.from({ length: n }, (_, c) => { const q = Math.ceil(LG.length / n); return Math.max(0, ...eni.slice(c * q, (c + 1) * q)); });
    const nc = [4, 3, 2].find(n => ustunlar(n).reduce((a, b) => a + b, 0) <= MW + 14) ?? 1, nr = Math.ceil(LG.length / nc), cw = ustunlar(nc), bosh = Math.max(0, MW + 14 - cw.reduce((a, b) => a + b, 0)) / nc;
    const kerak = Math.ceil(18 + 17 + (nr - 1) * 14.5 + 5); if (kerak > past) return huqPage(H, tr, uid, kerak, N);
    const cx0 = cw.map((_, c) => MX + cw.slice(0, c).reduce((a, b) => a + b + bosh, 0)), ly = MY + MH + 18, g: string[] = [tx(MX, ly, lgT, { fs: 10, w: 600 })];
    LG.forEach(([k, s], i) => {
      const x = cx0[Math.floor(i / nr)], y = ly + 17 + (i % nr) * 14.5, cy = y - 3.5, r = (f: string, st: string, w = 0.6, d = '') => `<rect x="${n2(x)}" y="${n2(cy - 5)}" width="18" height="10" fill="${f}" stroke="${st}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
      if (k.startsWith('z:')) { const st = ZST[k.slice(2) as ZK]; g.push(r(st.f, st.s, Math.max(0.6, st.w), st.d)); }
      else if (k === 'water') g.push(`<line x1="${n2(x)}" y1="${n2(cy)}" x2="${n2(x + 18)}" y2="${n2(cy)}" stroke="${WATER}" stroke-width="1.3"/>`);
      else if (k === 'elu') g.push(`<line x1="${n2(x)}" y1="${n2(cy)}" x2="${n2(x + 18)}" y2="${n2(cy)}" stroke="${INK}" stroke-width=".8" stroke-dasharray="8 2.5 1.2 2.5"/>`);
      else if (k === 'obj') g.push(r(gp ? 'none' : G1, INK, 0.6));
      else if (k === 'zb') g.push(`<line x1="${n2(x)}" y1="${n2(cy)}" x2="${n2(x + 18)}" y2="${n2(cy)}" stroke="${NEG}" stroke-width=".7" stroke-dasharray="4 2.5"/>`);
      else if (k === 'hard') g.push(r(`url(#${uid}-ng)`, NEG, 0.5));
      else if (k === 'soft') g.push(r(`url(#${uid}-ns)`, NEG, 0.5));
      else if (k === 'site') g.push(`<rect x="${n2(x + 1)}" y="${n2(cy - 4.5)}" width="16" height="9" fill="none" stroke="${ACC}" stroke-width="2.6"/><rect x="${n2(x + 1)}" y="${n2(cy - 4.5)}" width="16" height="9" fill="none" stroke="${INK}" stroke-width=".5"/><rect x="${n2(x + 5.5)}" y="${n2(cy - 2)}" width="7" height="4" fill="#fff" stroke="${INK}" stroke-width=".5"/>`);
      g.push(tx(x + 26, y, s, { fs: 9.5 }));
    });
    o.push(g.join(''));
  }
  // masshtab chizgʻichi va shimol — xarita sarlavhasi qatorida, oʻngda (xaritani toʻsmaydi)
  {
    const st = niceStep(MW * 0.11 / S, 1), bw = st * S * 2, bx = MX + MW - bw - 26, by = 12;
    const lab = (v: number) => (v >= 1000 ? tf(tr('${d} km'), { d: num(v / 1000, v % 1000 ? 1 : 0) }) : tf(tr('${d} m'), { d: num(v) }));
    o.push(`<rect x="${n2(bx)}" y="${n2(by)}" width="${n2(bw / 2)}" height="3" fill="${INK}"/><rect x="${n2(bx + bw / 2)}" y="${n2(by)}" width="${n2(bw / 2)}" height="3" fill="#fff" stroke="${INK}" stroke-width=".6"/>`,
      tx(bx, by - 4, '0', { fs: 8.5, c: MUT }), tx(bx + bw / 2, by - 4, num(st), { fs: 8.5, c: MUT, a: 'middle' }), tx(bx + bw, by - 4, lab(st * 2), { fs: 8.5, c: MUT, a: 'middle' }),
      `<path d="M${n2(MX + MW - 9)} ${n2(by + 7)}L${n2(MX + MW - 5)} ${n2(by - 7)}L${n2(MX + MW - 1)} ${n2(by + 7)}L${n2(MX + MW - 5)} ${n2(by + 4)}Z" fill="${INK}"/>`,
      tx(MX + MW - 5, by - 9, tr('Sh'), { fs: 8, w: 600, a: 'middle' }));
  }
  // geografik toʻr belgilari (WGS 84) — ramka ichida, yozuvlar boʻsh joyda
  {
    const g0 = fr.toGeo([W.x0, W.y0]), g1 = fr.toGeo([W.x1, W.y1]);
    const step = [5, 10, 15, 20, 30, 60, 120, 300, 600, 900].find(s => (g1[0] - g0[0]) * 3600 / s <= 4) ?? 900, stepY = [5, 10, 15, 20, 30, 60, 120, 300, 600, 900].find(s => (g1[1] - g0[1]) * 3600 / s <= 4) ?? 900;
    for (let v = Math.ceil(g0[0] * 3600 / step) * step; v <= g1[0] * 3600; v += step) {
      const x = P(L([v / 3600, doc.origin[1]]))[0]; if (x < MX + 30 || x > MX + MW - 30) continue;
      const s = dms(v / 3600), w = tw(s, 7.5), b = { x0: x - w / 2, y0: MY + 6, x1: x + w / 2, y1: MY + 18 };
      o.push(`<line x1="${n2(x)}" y1="${MY}" x2="${n2(x)}" y2="${MY + 5}" stroke="${G4}" stroke-width=".6"/>`);
      if (!placed.some(z => hit(z, b))) { o.push(tx(x, MY + 15, s, { fs: 7.5, c: MUT, a: 'middle', halo: true })); placed.push(b); }
    }
    for (let v = Math.ceil(g0[1] * 3600 / stepY) * stepY; v <= g1[1] * 3600; v += stepY) {
      const y = P(L([doc.origin[0], v / 3600]))[1]; if (y < MY + 30 || y > MY + MH - 30) continue;
      const s = dms(v / 3600), w = tw(s, 7.5), b = { x0: MX + 6, y0: y - w / 2, x1: MX + 18, y1: y + w / 2 };
      o.push(`<line x1="${MX}" y1="${n2(y)}" x2="${MX + 5}" y2="${n2(y)}" stroke="${G4}" stroke-width=".6"/>`);
      if (!placed.some(z => hit(z, b))) { o.push(`<text x="${n2(MX + 14)}" y="${n2(y)}" font-size="7.5" fill="${MUT}" text-anchor="middle" transform="rotate(-90 ${n2(MX + 14)} ${n2(y)})" stroke="#fff" stroke-width="2.4" paint-order="stroke">${esc(s)}</text>`); placed.push(b); }
    }
  }
  // yorliqlar: tirsakli chiqarma, chiziqlar va bir-birining ustiga tushmasin
  {
    const busy: Box[] = [...lineBx, ...dimBoxes, ...streetGeo.filter(bbHit).flatMap(r => lineBoxes(thin(r.map(P), 4), 2))];
    const uch = (b: Box) => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1], [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]].some(q => pointIn(q as XY, sp)) || sp.some(r => r.some(q => q[0] > b.x0 && q[0] < b.x1 && q[1] > b.y0 && q[1] < b.y1));
    const put = (ax: number, ay: number, l1: string, l2: string) => {
      const w = Math.max(tw(l1, 10, 500), tw(l2, 9)) * 0.94 + 4;
      let best: { s: number; tx0: number; ty0: number; a: 'start' | 'end'; b: Box; v: Box } | null = null;
      for (const dy of [-30, 30, -4, -48, 48, -70, 70, -96, 96, -130, 130, -170, 170]) for (const a of ['start', 'end'] as const) for (const gap of [10, 30, 60, 95, 135]) {
        const ty0 = ay + dy, tx0 = a === 'start' ? ax + gap : ax - gap;
        const b = { x0: a === 'start' ? tx0 - 2 : tx0 - w, y0: ty0 - 11, x1: a === 'start' ? tx0 + w : tx0 + 2, y1: ty0 + (l2 ? 17 : 6) };
        const v = { x0: ax - 1, y0: Math.min(ay, ty0 + 4), x1: ax + 1, y1: Math.max(ay, ty0 + 4) };
        let s = Math.abs(dy) * 0.04 + gap * 0.03 + (Math.abs(dy) < 10 ? 4 : 0);
        if (b.x0 < MX + 4 || b.x1 > MX + MW - 4 || b.y0 < MY + 4 || b.y1 > MY + MH - 4) s += 1000;
        // uchastka (loyiha binolari) ustiga yozuv tushmaydi — tashqarida joy topilmasa yozuv qoʻyilmaydi, zona nomi baribir belgilarda bor;
        // zona chiziqlari ustida mumkin (yozuv hoshiyasi oq)
        let n = 0; for (const z of busy) if (hit(z, b)) n++;
        s += Math.min(60, n * 3) + (uch(b) ? 300 : 0);
        for (const z of placed) { if (hit(z, b, 3)) s += 300; if (hit(z, v)) s += 40; }
        if (!best || s < best.s) best = { s, tx0, ty0, a, b, v };
      }
      if (!best || best.s >= 300) return;
      placed.push(best.b, best.v);
      o.push(lead(ax, ay, best.tx0, best.ty0, l1, l2, best.a));
    };
    // uchastka — pastki chetidan
    {
      const yb = Math.max(...sp[0].map(p => p[1])), xs = sp[0].filter(p => p[1] > yb - 3).map(p => p[0]), ax = xs.reduce((s, x) => s + x, 0) / xs.length;
      put(ax, yb, tf(tr('Uchastka, ${a} ga'), { a: num(siteM2 / 1e4, 2) }), tr('loyiha binolari, taklif'));
    }
    if (gp) {
      for (const k of ['street', ...ZORDER.filter(x => x !== 'street')] as ZK[]) {
        const b = big.get(k); if (!b || b.a * S * S < (k === 'street' ? 200 : 900)) continue;
        // ichki nuqta: boʻlak ichida, uchastkadan tashqarida, chetidan eng uzoq (toʻr boʻyicha)
        const pr = b.piece.map(r => r.map(P));
        let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity; for (const p of pr[0]) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); }
        let anc: XY | null = null, ad = -1;
        for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) {
          const q: XY = [bx0 + (bx1 - bx0) * (i + 0.5) / 15, by0 + (by1 - by0) * (j + 0.5) / 15];
          if (!pointIn(q, pr) || uch({ x0: q[0] - 6, y0: q[1] - 6, x1: q[0] + 6, y1: q[1] + 6 }) || placed.some(z => hit(z, { x0: q[0], y0: q[1], x1: q[0], y1: q[1] }, 4))) continue;
          let dd = Infinity; for (const r of pr) for (const [a0, a1] of segs(r, true)) dd = Math.min(dd, ptSeg(q, a0, a1).d);
          if (dd > ad) { ad = dd; anc = q; }
        }
        if (k === 'street' && street && street.d > 1 && inWin(P(street.b), 12)) { anc = P(street.b); ad = 9; }
        if (!anc || ad < (k === 'street' ? 2 : 4)) continue;
        const p = b.p, bits: string[] = [];
        if (typeof p.maydon_ga === 'number' && k !== 'street') bits.push(tf(tr('${a} ga'), { a: num(p.maydon_ga, p.maydon_ga < 10 ? 2 : 0) }));
        const s = strat(p.strategiya != null ? String(p.strategiya) : undefined, tr); if (s) bits.push(s);
        if (typeof p.qavat === 'number' && p.qavat > 0) bits.push(tf(tr('${n} qavatgacha'), { n: p.qavat }));
        put(anc[0], anc[1], zname(k, b.cat, tr), bits.join(', '));
      }
    } else {
      const near = geoms.filter(g => g.closed && g.l.kind !== 'suv' && bbHit(g.pts)).sort((a, b) => a.d - b.d).slice(0, 5);
      for (const g of near) {
        const pr = g.pts.map(P), q: XY = [pr.reduce((s, p) => s + p[0], 0) / pr.length, pr.reduce((s, p) => s + p[1], 0) / pr.length];
        if (!inWin(q, 8)) continue;
        put(q[0], q[1], g.l.kind === 'obyekt' && g.z.name ? tr(g.z.name) : tr(LIMIT_NAMES[g.l.kind]), [g.l.name ?? '', g.z.m > 0 ? tf(tr('zona ${d} m'), { d: num(g.z.m) }) : ''].filter(Boolean).join(', '));
      }
    }
  }

  /* ---------- oʻng ustun: xulosa ---------- */
  const leadT: string[] = [];
  if (gp) {
    if (!parts.length) leadT.push(tr('Uchastka yuklangan bosh reja qatlami doirasidan tashqarida: qatlamni 1-qadamda uchastka atrofida qayta yuklang.'));
    else {
      const top = parts[0], sh = top.m2 / siteM2, s = strat(top.strat, tr);
      const z = zname(top.k, top.cat, tr);
      leadT.push(sh >= 0.985 ? tf(tr(s ? 'Shahar bosh rejasida uchastka toʻliq «${z}» hududida, strategiyasi — ${s}.' : 'Shahar bosh rejasida uchastka toʻliq «${z}» hududida.'), { z, s })
        : tf(tr(s ? 'Shahar bosh rejasida uchastkaning ${p} % i «${z}» hududida, strategiyasi — ${s}.' : 'Shahar bosh rejasida uchastkaning ${p} % i «${z}» hududida.'), { p: num(sh * 100), z, s }));
      if (sh < 0.985 && parts[1]) leadT.push(tf(tr('Qolgan qismi asosan «${z}» (${p} %).'), { z: zname(parts[1].k, parts[1].cat, tr), p: num(parts[1].m2 / siteM2 * 100) }));
      const F = parts.filter(p => p.m2 / siteM2 >= 0.01).map(fit);
      if (F.includes('no')) leadT.push(tr('Turar joy qurish uchun bosh rejaga oʻzgartirish yoki batafsil rejalashtirish loyihasi kerak.'));
      else if (F.includes('?')) leadT.push(tr('Zonaning turar joyga mosligi aniqlanmagan: hokimlikda tekshiriladi.'));
      else if (F.includes('ok')) leadT.push(tr('Zona turar joy qurilishiga mos keladi.'));
      const stM2 = parts.filter(p => p.k === 'street').reduce((t, p) => t + p.m2, 0);
      if (stM2 / siteM2 >= 0.005) leadT.push(tf(tr('Uchastkaning ${p} % i koʻcha koridori (qizil chiziq) ichida.'), { p: num(stM2 / siteM2 * 100) }));
    }
    if (street && street.d > 1) leadT.push(tf(tr('Eng yaqin koʻcha koridori ${d} m narida.'), { d: num(street.d) }));
  } else leadT.push(tr('Shahar bosh rejasi qatlami loyihaga yuklanmagan: zona va strategiya 1-qadamda tekshiriladi.'));
  if (lb && restricted > 0.0005) {
    const p = restricted / Math.max(1e-9, lb.siteHa) * 100;
    leadT.push(tf(tr('Cheklov zonalari uchastkaning ${p} % ini egallaydi (${a} ga).'), { p: num(p, p < 10 ? 1 : 0), a: num(restricted, 2) }));
  } else if (act.length) leadT.push(tr('Atrofdagi cheklov zonalari uchastkaga yetmaydi.'));
  const LP = para(RX, 0, RW, leadT.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);
  let y = LP.h + 18;

  // izohlar (avval matni — jadvallar balandligini hisoblash uchun)
  if (gpNote) notes.push([gpNote, tf(tr('${s}, loyihaga ${d} da yuklangan; rasmiy koʻchirma emas. Xulosa — Lab talqini, hokimlik bilan aniqlanadi.'), { s: gp!.src, d: gp!.date })]);
  if (limNote) notes.push([limNote, tr('Cheklovlar 1-qadam roʻyxatidan (OpenStreetMap va qoʻlda kiritilgan). Masofa — obyekt chetidan yoki liniya oʻqidan uchastka chegarasigacha; qalin — zonasi uchastkaga yetadi.')]);
  const noteOf = (code: number): number => {
    const txt = code === -1 ? tr('Kuchlanish berilmagan: 6–20 kV deb olingan (taxmin), 1-qadamda kiriting.')
      : code === -2 ? tr('Korxona sanitariya sinfi kiritilmagan: 4-sinf (100 m) deb olingan (taxmin).')
        : tr('Qiymat taxminiy: 1-qadamda obyekt turini aniqlashtiring.');
    const f = notes.find(([, s]) => s === txt); if (f) return f[0];
    notes.push([++nn, txt]); return nn;
  };

  /* Huquqiy holat */
  {
    const R: [string, string, string?][] = [];
    const top = parts[0], p = top?.p ?? {};
    if (gp && top) {
      const zs = parts.filter(q => q.m2 / siteM2 >= 0.01).slice(0, 2);
      R.push([tr('Bosh reja zonasi'), zs.length === 1 && zs[0].m2 / siteM2 >= 0.985 ? tf(tr('${z}, uchastkaning 100 %'), { z: zname(zs[0].k, zs[0].cat, tr).toLowerCase() }) : zs.map(q => `${zname(q.k, q.cat, tr).toLowerCase()} ${num(q.m2 / siteM2 * 100)} %`).join(', '), String(gpNote)]);
      const si = [strat(top.strat, tr), ish(top.ish, tr)].filter(Boolean).join('; ');
      if (si) R.push([tr('Strategiya va ish turi'), si]);
      if (typeof p.qavat === 'number' && p.qavat > 0) R.push([tr('Ruxsat etilgan qavatlilik'), tf(tr('${n} qavatgacha'), { n: p.qavat })]);
      const hd = hudud(p.hudud != null ? String(p.hudud) : undefined, tr), th = p.tahrir != null ? String(p.tahrir).split('-').reverse().join('.') : '';
      if (th || hd) R.push([tr('Bosh reja tahriri'), [th, hd].filter(Boolean).join(', ')]);
    } else R.push([tr('Bosh reja zonasi'), gp ? tr('uchastka qatlam doirasidan tashqarida') : tr('qatlam yuklanmagan')]);
    const sb = typeof p.seysmik_ball === 'number' ? p.seysmik_ball : doc.settings.seismic;
    if (sb) R.push([tr('Seysmiklik'), tf(tr('${v} ball'), { v: sb })]);
    R.push([tr('Uchastka maydoni'), tf(tr('${a} ga'), { a: num(siteM2 / 1e4, 2) })]);
    if (lb && restricted > 0.0005) R.push([tr('Shundan cheklov zonalarida'), tf(tr('${a} ga'), { a: num(restricted, 2) }), limNote ? String(limNote) : undefined]);
    const T = kvt(RX, y, RW, tr('Huquqiy holat'), R);
    o.push(T.svg); y += T.h + 16;
  }
  /* Chegara nuqtalari (WGS 84) */
  {
    const pts = idx.map(i => ring0[i]), n = pts.length, two = n > 5, half = two ? Math.ceil(n / 2) : n, w = two ? (RW - 24) / 2 : RW;
    const rowsOf = (a: number, b: number) => pts.slice(a, b).map((q, k) => [String(a + k + 1), num(q[1], 6) + '°', num(q[0], 6) + '°']);
    // ikki ustunda sarlavha alohida qatorda (tor jadvalga sigʻmaydi)
    if (two) { o.push(tx(RX, y + 11, tr('Chegara nuqtalari'), { fs: 11, w: 600 })); y += 16; }
    const T1 = mtable(RX, y, w, two ? '' : tr('Chegara nuqtalari'), [tr('kenglik'), tr('uzunlik')], rowsOf(0, half), { cw: [92, 92] });
    o.push(T1.svg);
    if (two) o.push(mtable(RX + w + 24, y, w, '', [tr('kenglik'), tr('uzunlik')], rowsOf(half, n), { cw: [92, 92] }).svg);
    y += T1.h + 4;
    const sides = idx.map((i, k) => Math.hypot(loc0[idx[(k + 1) % n]][0] - loc0[i][0], loc0[idx[(k + 1) % n]][1] - loc0[i][1]));
    const per = sides.reduce((s, v) => s + v, 0);
    const sl = idx.length < loc0.length ? tf(tr('WGS 84. Chegara ${n} nuqtadan ${k} tasiga soddalashtirilgan; perimetri ${p} m.'), { n: loc0.length, k: n, p: num(per) })
      : n <= 6 ? tf(tr('WGS 84. Tomonlar: ${s}.'), { s: sides.map((v, k) => `${k + 1}–${(k + 1) % n + 1} ${num(v)}`).join(', ') + ' ' + tr('m') })
        : tf(tr('WGS 84. Perimetri ${p} m.'), { p: num(per) });
    const SP = para(RX, y, RW, sl, { fs: 9, lh: 12.5, c: MUT });
    o.push(SP.svg); y += SP.h + 14;
  }
  /* Cheklovlar */
  for (const r of LR) if (r.note != null && r.note < 0) r.note = noteOf(r.note);
  const FNh = fnotes(RX, 0, RW, notes).h;
  if (LR.length) {
    const rh = 28, room = PH - y - FNh - 14 - 17, k = Math.max(1, Math.min(LR.length, Math.floor(room / rh)));
    const show = LR.slice(0, k), c1 = RX + RW - 104, c2 = RX + RW;
    const g: string[] = [tx(RX, y + 11, tr('Cheklovlar'), { fs: 11, w: 600 }), tx(c1, y + 11, tr('zona'), { fs: 10, c: MUT, a: 'end' }), tx(c2, y + 11, tr('uchastkagacha'), { fs: 10, c: MUT, a: 'end' })];
    let yy = y + 17;
    g.push(`<line x1="${RX}" y1="${n2(yy)}" x2="${RX + RW}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".8"/>`);
    for (const r of show) {
      const on = r.d[0] < r.m, bw = on ? 600 : 400, b1 = yy + 13;
      let nm = r.d.length > 1 ? `${r.name} × ${r.d.length}` : r.name; const room2 = c1 - 70 - RX;
      if (tw(nm, 10, bw) * 0.92 > room2) { while (nm.length > 4 && tw(nm + '…', 10, bw) * 0.92 > room2) nm = nm.slice(0, -1); nm = nm.trimEnd() + '…'; }
      g.push(r.note ? tx(RX, b1, nm, { fs: 10, w: bw }).replace('</text>', `<tspan dx="1.5" dy="-4" font-size="7">${r.note}</tspan></text>`) : tx(RX, b1, nm, { fs: 10, w: bw }));
      if (r.basis) g.push(tx(RX, b1 + 12, r.basis, { fs: 9, c: MUT }));
      g.push(tx(c1, b1, r.m > 0 ? tf(tr('${d} m'), { d: num(r.m, r.m % 1 ? 1 : 0) }) : '—', { fs: 10, w: bw, a: 'end' }));
      const dt = r.d[0] < 0.5 ? tr('ichida') : r.d.length === 2 ? tf(tr('${a} va ${b} m'), { a: num(r.d[0]), b: num(r.d[1]) }) : r.d.length > 2 ? tf(tr('${a} m dan'), { a: num(r.d[0]) }) : tf(tr('${d} m'), { d: num(r.d[0]) });
      g.push(tx(c2, b1, dt, { fs: 10, w: bw, a: 'end' }));
      yy += rh; g.push(`<line x1="${RX}" y1="${n2(yy)}" x2="${RX + RW}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".7"/>`);
    }
    if (show.length < LR.length) { g.push(tx(RX, yy + 11, tf(tr('va yana ${n} ta uzoqroq cheklov'), { n: LR.length - show.length }), { fs: 9, c: MUT })); yy += 14; }
    o.push(g.join('')); y = yy + 12;
  }
  o.push(fnotes(RX, Math.max(y, PH - FNh), RW, notes).svg);
  return o.join('');
}

/** ikki ustunli klassik jadval: nom (yuqori indeks bilan) | qiymat (oʻngda, sigʻmasa qisqaradi) */
function kvt(x: number, y: number, w: number, title: string, rows: [string, string, string?][]): { svg: string; h: number } {
  const fs = 10, rh = fs * 1.55 + 2;
  let g = tx(x, y + 11, title, { fs: 11, w: 600 }), yy = y + 17;
  g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(x + w)}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".8"/>`;
  for (const [k, v0, nt] of rows) {
    const base = yy + rh - 5.5, room = w - tw(k, fs) * 0.9 - 26;
    let v = v0; if (tw(v, fs) * 0.9 > room) { while (v.length > 4 && tw(v + '…', fs) * 0.9 > room) v = v.slice(0, -1); v = v.trimEnd() + '…'; }
    g += (nt ? tx(x, base, k, { fs }).replace('</text>', `<tspan dx="1.5" dy="-4" font-size="7">${esc(nt)}</tspan></text>`) : tx(x, base, k, { fs })) + tx(x + w, base, v, { fs, a: 'end' });
    yy += rh;
    g += `<line x1="${n2(x)}" y1="${n2(yy)}" x2="${n2(x + w)}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".7"/>`;
  }
  return { svg: g, h: yy - y };
}
