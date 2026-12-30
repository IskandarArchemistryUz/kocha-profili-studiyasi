/**
 * Ushlangan obyektga buyruq: bino, koʻcha, daha ichidagi joy, atrofdagi bino yoki yoʻl.
 * Buyruqda faqat amal nomi va oʻlcham keladi; yoʻnalish, sigʻish va joy topish — shu yerda, loyiha geometriyasidan.
 * Aynan soʻralgani sigʻmasa — eng yaqin mumkin boʻlgani bajariladi va sababi aytiladi; umuman joy boʻlmasa — boʻsh tomonlar koʻrsatiladi.
 */
import polygonClipping from 'polygon-clipping';
import { uid, type Building, type LngLat, type Project } from '../../core/doc';
import { frame, area, centroid, obb2, type XY } from '../../core/geo';
import { edgeOf, edgeSize, ringGap } from '../../core/snapbld';
import { pushEdge, tierParts, type Tier } from '../../core/tiers';
import { spacingIssues } from '../../core/spacing';
import { useCompatible } from '../../core/generator';
import { useDef, USES, type Use } from '../../core/uses';
import { MATS, ROOFS, hexStr, type Mat, type Roof } from '../../core/roof';
import { WINS, BALS, type Win, type Bal } from '../../core/facade';
import { PROFILES, CATS, checkProfile, profileById, profileWidth, type Cat, type Profile } from '../../core/profiles';
import { profileToKs, ksToProfile } from '../../kochasoz/fromMr';
import { clipLine } from '../../scene/context3d';
import { eni, jami, olib, qosh, turSimmetrik, type Zona } from '../../core/profiltahrir';
import { atrof } from './asos';
import { Xato, biri, holat, qulflangan, ichida, num, tutilgan, binoNomi, kochaNomi, type BinoX, type DahaX, type Holat, type KochaX, type Tutilgan } from './holat';
import type { AmalX, Qulf, Variant } from './tur';
import type { Baho, Jurnal } from './yadro';
import { kichik } from './kichik';
import { OBYEKT_AMAL } from './tur';
import { zanjir } from './zanjir';

/* ---------- lugʻat ---------- */
const S2 = Math.SQRT1_2;
const TOM: Record<string, XY> = { sharq: [1, 0], shimoli_sharq: [S2, S2], shimol: [0, 1], shimoli_garb: [-S2, S2], garb: [-1, 0], janubi_garb: [-S2, -S2], janub: [0, -1], janubi_sharq: [S2, -S2] };
const TOM_ID = Object.keys(TOM), TOMGA = ['sharqqa', 'shimoli-sharqqa', 'shimolga', 'shimoli-gʻarbga', 'gʻarbga', 'janubi-gʻarbga', 'janubga', 'janubi-sharqqa'], TOMON_S = ['sharqiy', 'shimoli-sharqiy', 'shimoliy', 'shimoli-gʻarbiy', 'gʻarbiy', 'janubi-gʻarbiy', 'janubiy', 'janubi-sharqiy'];
const rumb = (v: XY): number => ((Math.round(Math.atan2(v[1], v[0]) / (Math.PI / 4)) % 8) + 8) % 8;
export const YONLAR = [...TOM_ID, 'ong', 'chap', 'yuqori', 'past', 'kochaga', 'kochadan', 'hovliga', 'hovlidan', 'qoshniga', 'qoshnidan', 'oldinga', 'orqaga'] as const;
const DEVOR = [...TOM_ID, 'kocha', 'hovli', 'shu'] as const;
export const KOCHA_TUR = { velo: 'velo yoʻlak', yash: 'daraxt qatori', piy: 'piyoda yoʻlagi', park: 'avtoturargoh qatori', qat: 'harakat boʻlagi', bus: 'avtobus boʻlagi', tram: 'tramvay yoʻli', med: 'ajratuvchi yashil tasma', ariq: 'ariq' } as const;
export const MATERIALLAR = MATS.map(m => [m.id, m.name] as const), TOMLAR = ROOFS.map(r => [r.id, r.name] as const), DERAZALAR = WINS.map(w => [w.id, w.name] as const), BALKONLAR = BALS.map(b => [b.id, b.name] as const);

/** Amal qaysi turdagi obyektga beriladi */
export const AMAL_TURI: Record<string, 'bino' | 'daha' | 'kocha' | 'atrof' | 'yol' | 'bino+daha'> = {
  qavat: 'bino+daha', birinchi_qavat: 'bino+daha', tom: 'bino+daha', ochir: 'bino+daha', korinish: 'bino+daha', navbat: 'bino+daha',
  sur: 'bino', bur: 'bino', olcham: 'bino', devor: 'bino', pogona: 'bino', nusxa: 'bino', bol: 'bino', bino_funksiya: 'bino', dek: 'bino', birinchi_balandlik: 'bino',
  funksiya: 'daha', joylash: 'daha', yangi_bino: 'daha',
  qizildan: 'bino', kocha_profili: 'kocha', kocha_en: 'kocha', kocha_qism: 'kocha', kocha_sur: 'kocha', kocha_ochir: 'kocha', atrof_bino: 'atrof', atrof_yol: 'yol',
};
const TUR_NOM = { bino: 'Bino', daha: 'Daha', kocha: 'Koʻcha', atrof: 'Atrofdagi bino', yol: 'Mavjud yoʻl' } as const;
export { OBYEKT_AMAL };

export const son = (v: number, d = 1): string => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',').replace('-', '−');
export const nomlar = (xs: string[], birlik = 'bino'): string => (xs.length <= 4 ? xs.join(', ') : `${xs.length} ta ${birlik}`);
const birDeb = (v: number) => Math.floor(Math.abs(v) * 10 + 1e-6) / 10 * Math.sign(v);

/* ---------- tekshiruv: shakl va chegaralar ---------- */
/** Qulf bilan kelgan amal: turi ushlangan obyektga mosmi; qamrov — faqat ushlangani, nima kelganidan qatʼi nazar */
export function qulfla(x: any, H: Holat, q: Qulf): any {
  const T = tutilgan(q, H), bor = [...(T.binolar.length ? ['bino'] : []), ...(T.dahalar.length ? ['daha'] : []), ...(T.kochalar.length ? ['kocha'] : []), ...(T.atrof.length ? ['atrof'] : []), ...(T.yol.length ? ['yol'] : [])] as (keyof typeof TUR_NOM)[];
  if (!bor.length) throw new Xato('Ushlangan obyekt loyihada topilmadi: u oʻchirilgan boʻlishi mumkin.');
  if (!x || typeof x !== 'object') throw new Xato('Amal notoʻgʻri');
  const y = { ...x };
  // butun daha soʻzi bitta binoga aytilganda ham maʼnosi bor
  if (y.amal === 'funksiya' && !T.dahalar.length && T.binolar.length) y.amal = 'bino_funksiya';
  if (y.amal === 'bino_funksiya' && !T.binolar.length && T.dahalar.length) y.amal = 'funksiya';
  if (y.amal === 'kocha_ochir' && T.yol.length && !T.kochalar.length) return { amal: 'atrof_yol', ish: 'olib' };
  if (y.amal === 'ochir' && !T.binolar.length && !T.dahalar.length) { if (T.kochalar.length) return { amal: 'kocha_ochir' }; if (T.atrof.length) return { amal: 'atrof_bino', ish: 'olib' }; if (T.yol.length) return { amal: 'atrof_yol', ish: 'olib' }; }
  const tur = AMAL_TURI[y.amal];
  if (!tur) throw new Xato(y.amal === 'xonadon' ? 'Xonadon tarkibi butun loyihaga tegishli, bitta obyektga emas.' : y.amal === 'meyor_tuzat' ? 'Meʼyor tuzatish boshqa binolarga ham tegadi, shuning uchun bitta obyektga berilmaydi.' : `«${String(y.amal)}» degan amal yoʻq`);
  if (!tur.split('+').some(t => bor.includes(t as any))) throw new Xato(`Bu buyruq tanlangan obyektga mos emas. Kerakli obyekt: ${tur.split('+').map(t => TUR_NOM[t as keyof typeof TUR_NOM]).join(' / ')}. Tanlangani: ${bor.map(t => TUR_NOM[t]).join(' / ')}.`);
  { // stilobat ustidagi seksiyalar havoda qolmasin
    const st = T.binolar.filter(b => b.kind === 'stilobat'), ust = st.length ? H.binolar.filter(b => b.kind !== 'stilobat' && !T.binolar.includes(b) && st.some(s => ichida(b.c, s.ring))) : [];
    if (y.amal === 'ochir' && ust.length) throw new Xato(`${st[0].nom} ustida ${nomlar(ust.map(b => b.nom), 'seksiya')} turibdi, yolgʻiz stilobat olib tashlansa, ular havoda qoladi.`, [{ nom: `Ustidagi ${ust.length} seksiya bilan olib tashla`, amallar: [{ amal: 'ochir' }], qosh: ust.map(b => b.id) }]);
    if (y.amal === 'qavat' && st.length && st.length === T.binolar.length) throw new Xato(`${st[0].nom} stilobat: uning balandligi ustidagi seksiyalarni ham koʻtaradi. Qavatni ustidagi seksiyaga bering.`, ust.length ? [{ nom: `Ustidagi ${ust.length} seksiyaga`, amallar: [x], orniga: ust.map(b => b.id) }] : undefined);
  }
  if (tur === 'bino+daha') y.qamrov = T.binolar.length ? { bino: T.binolar.map(b => b.nom) } : { daha: T.dahalar.map(d => d.nom) };
  if (tur === 'daha') y.qamrov = { daha: T.dahalar.map(d => d.nom) };
  if (y.amal === 'kocha_profili') y.kocha = T.kochalar.map(k => k.nom);
  return y;
}
export function tekshirObyekt(x: any, H: Holat): AmalX {
  const yon = (v: unknown) => biri(v, YONLAR, 'Yoʻnalish'), m = (v: unknown, lo: number, hi: number, nom: string) => (v === 'max' ? v : num(v, lo, hi, nom, false));
  switch (x.amal) {
    case 'sur': yon(x.yon); if (x.oraliq != null) { if (!/^qoshni/.test(x.yon)) x.yon = 'qoshnidan'; num(x.oraliq, 0, 200, 'Oraliq', false); } else { m(x.m, 0.1, 500, 'Masofa'); } return x;
    case 'qizildan': return x;
    case 'bur': if (x.kocha) return x; num(x.gradus, -180, 180, 'Burchak', false); if (!x.gradus) throw new Xato('Burchak nolga teng'); return x;
    case 'olcham': biri(x.nima, ['uzunlik', 'en'] as const, 'Oʻlcham'); biri(x.tur, ['aniq', 'farq'] as const, 'Tur'); num(x.m, x.tur === 'farq' ? -200 : 5, x.nima === 'en' ? 60 : 300, x.nima === 'en' ? 'Bino eni' : 'Bino uzunligi', false); if (!x.m) throw new Xato('Farq nolga teng'); return x;
    case 'devor': if (x.devor != null) biri(x.devor, DEVOR, 'Devor'); num(x.m, -100, 100, 'Masofa', false); if (!x.m) throw new Xato('Masofa nolga teng'); return x;
    case 'pogona': if (x.olib) return x; if (x.qavatdan != null) num(x.qavatdan, 2, 60, 'Qavat'); num(x.m, 0.5, 20, 'Chekinish', false); if (x.devor != null) biri(x.devor, ['hammasi', ...DEVOR] as const, 'Devor'); return x;
    case 'nusxa': num(x.soni ?? (x.soni = 1), 1, 6, 'Nusxa soni'); if (x.yon != null) yon(x.yon); return x;
    case 'bol': num(x.soni ?? (x.soni = 2), 2, 4, 'Boʻlak soni'); num(x.oraliq ?? (x.oraliq = 6), 0, 80, 'Oraliq', false); return x;
    case 'korinish':
      if (x.material != null) biri(x.material, MATS.map(q => q.id), 'Material'); if (x.deraza != null) biri(x.deraza, WINS.map(q => q.id), 'Deraza'); if (x.balkon != null) biri(x.balkon, BALS.map(q => q.id), 'Balkon'); if (x.tom != null) biri(x.tom, ROOFS.map(q => q.id), 'Tom');
      if (x.rang != null && !/^#[0-9a-f]{6}$/i.test(String(x.rang))) throw new Xato('Rang #rrggbb koʻrinishida boʻlishi kerak'); if ([x.material, x.rang, x.deraza, x.balkon, x.tom].every(v => v == null)) throw new Xato('Koʻrinishda nima oʻzgarishi aytilmagan'); return x;
    case 'bino_funksiya': biri(x.vazifa, USES.filter(u => u.build).map(u => u.id), 'Vazifa'); return x;
    case 'navbat': num(x.n, 1, 5, 'Navbat'); return x;
    case 'dek': if (!H.binolar.some(b => b.nom === x.bino)) throw new Xato(`Bino «${String(x.bino)}» loyihada yoʻq`); return x;
    case 'birinchi_balandlik': num(x.m, 2.7, 8, '1-qavat balandligi', false); return x;
    case 'yangi_bino': if (x.qavat != null) num(x.qavat, 1, 30, 'Qavat'); if (x.uzunlik != null) num(x.uzunlik, 6, 200, 'Uzunlik', false); if (x.en != null) num(x.en, 6, 60, 'En', false); if (x.vazifa != null) biri(x.vazifa, USES.filter(u => u.build).map(u => u.id), 'Vazifa'); return x;
    case 'kocha_en': biri(x.tur ?? (x.tur = 'aniq'), ['aniq', 'farq'] as const, 'Tur'); num(x.m, x.tur === 'farq' ? -60 : 3, 120, 'Koʻcha kengligi', false); if (!x.m) throw new Xato('Farq nolga teng'); return x;
    case 'kocha_qism': biri(x.qism, Object.keys(KOCHA_TUR), 'Koʻcha qismi'); biri(x.ish, ['qosh', 'olib', 'eni', 'farq', 'soni'] as const, 'Ish'); if (x.ish === 'soni') { x.tomon = 'ikki'; biri(x.qism, ['qat'] as const, 'Koʻcha qismi'); num(x.soni, 1, 8, 'Harakat boʻlaklari soni'); return x; } if (x.ish === 'farq') { num(x.m, -10, 10, 'Farq', false); if (!x.m) throw new Xato('Farq nolga teng'); } biri(x.tomon ?? (x.tomon = 'ikki'), ['ikki', ...TOM_ID] as const, 'Tomon'); if (x.ish === 'eni' || (x.m != null && x.ish !== 'farq')) num(x.m, 0.5, 30, 'Eni', false); return x;
    case 'kocha_sur': yon(x.yon); m(x.m, 0.1, 200, 'Masofa'); return x;
    case 'kocha_ochir': return x;
    case 'atrof_bino': biri(x.ish, ['saqla', 'buz', 'olib', 'qaytar', 'turar', 'noturar'] as const, 'Ish'); return x;
    case 'atrof_yol': biri(x.ish, ['olib', 'loyihaga', 'qaytar'] as const, 'Ish'); return x;
    default: throw new Xato(`«${String(x.amal)}» degan amal yoʻq`);
  }
}

/* ---------- maydon: chegara, qoʻshnilar, koʻcha yoʻlagi ---------- */
type MP = [number, number][][][];
const yop = (r: XY[]): [number, number][] => [...r, r[0]].map(p => [p[0], p[1]]);
const kes = (r: XY[], mp: MP): number => { try { return (polygonClipping.intersection([yop(r)], mp as any) as MP).reduce((t, p) => t + p.reduce((s, h, k) => s + (k ? -1 : 1) * area(h.slice(0, -1) as XY[]), 0), 0); } catch { return 0; } };
const bb = (r: XY[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
const uch = (p: number[], q: number[]) => p[0] <= q[2] && p[2] >= q[0] && p[1] <= q[3] && p[3] >= q[1];
interface Tosiq { id: string; nom: string; ring: XY[]; b: number[]; stil: boolean; ust: boolean }
interface Baza { ch: number; k: number; t: number[]; tag: number }
/** Yangi joyda bino nimaga tegishini aytadi. Avval ham tegib turgan joyi (tutash seksiya, stilobat) hisobga olinmaydi */
class Maydon {
  readonly tosiq: Tosiq[]; private readonly site: MP; private readonly cor: MP;
  constructor(doc: Project, H: Holat, olingan: Set<string>) {
    const z0 = new Map(doc.buildings.map(b => [b.id, b.z0 ?? 0])), keep = new Set(doc.keep);
    this.site = H.site.length > 2 ? [[yop(H.site)]] : []; this.cor = H.corridors.map(p => p.map(yop));
    this.tosiq = [...H.binolar.filter(b => !olingan.has(b.id)).map(b => ({ id: b.id, nom: b.nom, ring: b.ring, b: bb(b.ring), stil: b.kind === 'stilobat', ust: !!z0.get(b.id) })), ...atrof.inSite.filter(x => keep.has(x.id)).map(x => ({ id: `osm${x.id}`, nom: 'saqlangan mavjud bino', ring: x.rings[0], b: bb(x.rings[0]), stil: false, ust: false }))];
  }
  private olch(r: XY[], ust: boolean, stil: boolean): Baza {
    const B = bb(r); let tag = 0;
    const t = this.tosiq.map(o => { if (!uch(B, o.b)) return 0; const s = kes(r, [[yop(o.ring)]]); if (o.stil && ust) { tag += s; return 0; } return o.ust && stil ? 0 : s; });
    return { ch: this.site.length ? area(r) - kes(r, this.site) : 0, k: this.cor.length ? kes(r, this.cor) : 0, t, tag };
  }
  baza(r: XY[] | null, ust = false, stil = false): Baza { return r ? this.olch(r, ust, stil) : { ch: 0, k: 0, t: this.tosiq.map(() => 0), tag: 0 }; }
  /** null — joy bor; aks holda sababi */
  sabab(z: Baza, r: XY[], ust = false, stil = false): string | null {
    const y = this.olch(r, ust, stil), i = y.t.findIndex((v, k) => v > z.t[k] + 0.5);
    if (i >= 0) return `${this.tosiq[i].nom} ustiga tushadi`;
    if (y.ch > z.ch + 0.5) return 'uchastka chegarasidan chiqadi';
    if (y.k > z.k + 0.5) return 'koʻcha yoʻlagiga chiqadi';
    if (ust && y.tag < z.tag - 0.5) return 'stilobat chetidan chiqib qoladi';
    return null;
  }
  /** Eng yaqin boshqa bino; oʻtkaz — oʻsha binoning tutash seksiyalari (ular qoʻshni emas) */
  yaqin(r: XY[], otkaz?: Set<string>): { t: Tosiq; d: number } | null { let best: { t: Tosiq; d: number } | null = null; for (const t of this.tosiq) { if (otkaz?.has(t.id)) continue; const d = ringGap(r, t.ring); if (!best || d < best.d) best = { t, d }; } return best; }
}
/** |m| dan oshmaydigan eng katta mumkin qiymat (0,1 aniqlikda); aynan mumkin boʻlsa — oʻzi */
function engKop(ok: (m: number) => boolean, m: number): number {
  if (ok(m)) return m; const s = Math.sign(m), M = Math.abs(m), q = Math.max(0.25, M / 80);
  for (let x = M - q; x > 0.05; x -= q) if (ok(s * x)) { let lo = x, hi = Math.min(M, x + q); for (let i = 0; i < 6; i++) { const c = (lo + hi) / 2; if (ok(s * c)) lo = c; else hi = c; } const v = birDeb(s * lo); return ok(v) ? v : birDeb(s * x); }
  return 0;
}
/** Shu yoʻnalishda toʻsiqqacha borish: birinchi toʻsiqda toʻxtaydi */
function yolda(ok: (m: number) => boolean, chek = 300): number { let x = 0; while (x < chek && ok(x + 0.5)) x += 0.5; let lo = x, hi = x + 0.5; for (let i = 0; i < 4; i++) { const c = (lo + hi) / 2; if (ok(c)) lo = c; else hi = c; } return birDeb(lo); }

/* ---------- yordamchi geometriya ---------- */
const kochir = (r: XY[], v: XY, d: number): XY[] => r.map(p => [p[0] + v[0] * d, p[1] + v[1] * d]);
/** gradus — soat strelkasi boʻyicha musbat */
const burish = (r: XY[], c: XY, g: number): XY[] => { const a = -g * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); return r.map(p => [c[0] + (p[0] - c[0]) * cs - (p[1] - c[1]) * sn, c[1] + (p[0] - c[0]) * sn + (p[1] - c[1]) * cs]); };
const nuqtagacha = (p: XY, ax: XY[]): { d: number; q: XY; u: XY } => { let best = { d: Infinity, q: ax[0], u: [1, 0] as XY }; for (let i = 1; i < ax.length; i++) { const a = ax[i - 1], b = ax[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))), q: XY = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best.d) best = { d, q, u: [dx / L, dy / L] }; } return best; };
const birlik = (v: XY): XY => { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; };
const ogirlik = (rs: XY[][]): XY => { let s = 0, x = 0, y = 0; for (const r of rs) { const a = area(r), c = centroid(r); s += a; x += c[0] * a; y += c[1] * a; } return s ? [x / s, y / s] : [0, 0]; };
/** Eng yaqin koʻcha oʻqi: masofa, nuqta, yoʻnalish */
function kocha(H: Holat, p: XY): { k: KochaX; d: number; q: XY; u: XY } | null { let best: { k: KochaX; d: number; q: XY; u: XY } | null = null; for (const k of H.kochalar) { const n = nuqtagacha(p, k.axis); if (!best || n.d < best.d) best = { k, ...n }; } return best; }
/** Ikki halqaning eng yaqin nuqtalari: a dan b ga yoʻnalish */
function qarab(a: XY[], b: XY[]): XY { let best = Infinity, v: XY = [1, 0]; const say = (p: XY, r: XY[], sg: number) => { for (let j = 0; j < r.length; j++) { const n = nuqtagacha(p, [r[j], r[(j + 1) % r.length]]); if (n.d < best) { best = n.d; v = [(n.q[0] - p[0]) * sg, (n.q[1] - p[1]) * sg]; } } }; for (const p of a) say(p, b, 1); for (const p of b) say(p, a, -1); return best < 0.05 ? birlik([centroid(b)[0] - centroid(a)[0], centroid(b)[1] - centroid(a)[1]]) : birlik(v); }

interface Sahna { doc: Project; H: Holat; T: Tutilgan; fr: ReturnType<typeof frame>; bs: BinoX[]; M: Maydon; q: Qulf; /** ushlangan seksiyalarga tutash, lekin ushlanmagani */ tutash: Set<string> }
/** Ushlangan binolar; stilobat ushlangan boʻlsa — ustidagi seksiyalar ham birga (ular havoda qolmasin) */
function sahna(e: any, q: Qulf, J: Jurnal, birga = false): Sahna {
  const doc: Project = e.store.doc, H = holat(doc), T = tutilgan(q, H), bs = [...T.binolar];
  if (birga) for (const s of T.binolar.filter(b => b.kind === 'stilobat')) { const ust = H.binolar.filter(b => !bs.includes(b) && (doc.buildings.find(x => x.id === b.id)?.z0 ?? 0) > 0 && ichida(b.c, s.ring)); bs.push(...ust); J.ruxsat.push(...ust.map(b => b.id)); if (ust.length) J.izoh.push(`${s.nom} ustidagi ${nomlar(ust.map(b => b.nom), 'seksiya')} birga oʻzgardi.`); }
  const olingan = new Set(bs.map(b => b.id)); return { doc, H, T, fr: frame(doc.origin), bs, M: new Maydon(doc, H, olingan), q, tutash: new Set(zanjir(H.binolar.filter(b => b.kind !== 'stilobat'), olingan).map(b => b.id).filter(id => !olingan.has(id))) };
}
const ustmi = (S: Sahna, b: BinoX) => !!S.doc.buildings.find(x => x.id === b.id)?.z0;
const qulfXato = (id: string): Xato => new Xato(`${binoNomi(id)} qulflangan: oʻlchami, shakli va qavatlari oʻzgarmaydi. Oʻzgartirish uchun binoni tanlab, qulfini oching.`);
const yoz = (e: any, S: Sahna, b: BinoX, r: XY[], J: Jurnal, qosh: object = {}): void => { e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: r.map(p => S.fr.toGeo(p)), ...qosh } }); if (qulflangan(S.doc, [b.id]).length && e.store.doc.buildings.find((x: Building) => x.id === b.id)!.footprint === S.doc.buildings.find(x => x.id === b.id)!.footprint) throw qulfXato(b.id); J.bino++; };
/** Hamma ushlangan bino yangi joyida sigʻadimi */
const sababi = (S: Sahna, bz: Baza[], rs: XY[][]): string | null => { for (let i = 0; i < rs.length; i++) { const s = S.M.sabab(bz[i], rs[i], ustmi(S, S.bs[i]), S.bs[i].kind === 'stilobat'); if (s) return s; } return null; };
const bazalar = (S: Sahna): Baza[] => S.bs.map(b => S.M.baza(b.ring, ustmi(S, b), b.kind === 'stilobat'));

const COS30 = Math.cos(Math.PI / 6);
/** Soʻz → yoʻnalish. Bino oʻqiga 30° gacha yaqin boʻlsa — oʻq boʻyicha: bino qoʻshnilari bilan parallel qoladi */
function yonalish(yon: string, S: Sahna): { v: XY; oq: boolean } {
  const c = ogirlik(S.bs.map(b => b.ring)), katta = [...S.bs].sort((a, b) => area(b.ring) - area(a.ring))[0]; let v: XY;
  const e = S.q.ekran ?? { ong: [1, 0] as XY, yuqori: [0, 1] as XY };
  if (TOM[yon]) v = TOM[yon]; else if (yon === 'ong') v = e.ong; else if (yon === 'chap') v = [-e.ong[0], -e.ong[1]]; else if (yon === 'yuqori') v = e.yuqori; else if (yon === 'past') v = [-e.yuqori[0], -e.yuqori[1]];
  else if ((yon === 'oldinga' || yon === 'orqaga') && S.q.devor != null && S.bs.length === 1 && S.q.devor < S.bs[0].ring.length) { const n = edgeOf(S.bs[0].ring, S.q.devor).n; v = yon === 'oldinga' ? n : [-n[0], -n[1]]; }
  else if (yon === 'qoshniga' || yon === 'qoshnidan') { let best: { t: Tosiq; d: number; r: XY[] } | null = null; for (const b of S.bs) { const y = S.M.yaqin(b.ring, S.tutash); if (y && (!best || y.d < best.d)) best = { ...y, r: b.ring }; } if (!best) throw new Xato('Yonida boshqa bino yoʻq'); const w = qarab(best.r, best.t.ring); v = yon === 'qoshniga' ? w : [-w[0], -w[1]]; }
  else if (yon === 'hovliga' || yon === 'hovlidan') { const d = S.H.dahalar.find(x => x.nom === S.bs[0].daha); if (!d) throw new Xato('Bino dahaga tegishli emas: hovli tomoni nomaʼlum'); const w = birlik([d.c[0] - c[0], d.c[1] - c[1]]); v = yon === 'hovliga' ? w : [-w[0], -w[1]]; }
  else { const k = kocha(S.H, c); if (!k) throw new Xato('Loyihada koʻcha yoʻq'); const w = birlik([k.q[0] - c[0], k.q[1] - c[1]]); v = yon === 'kochaga' || yon === 'oldinga' ? w : [-w[0], -w[1]]; }
  v = birlik(v); const U = obb2(katta.ring).U, V: XY = [-U[1], U[0]]; let best = v, bd = COS30;
  for (const w of [U, V, [-U[0], -U[1]] as XY, [-V[0], -V[1]] as XY]) { const d = w[0] * v[0] + w[1] * v[1]; if (d > bd) { bd = d; best = w; } }
  return { v: best, oq: best !== v && bd < 0.9994 };
}
/** 79-band: shu binolar ishtirokidagi yangi qoidabuzar juftlar (tez tekshiruv, joy qidirishda) */
const juft = (doc: Project, ids: Set<string>): Set<string> => new Set(spacingIssues(doc).pairs.filter(p => (ids.has(p.a) || ids.has(p.b)) && (p.kind === 'ustma-ust' || p.kind === 'yakka' || ((p.kind === 'uzun' || p.kind === 'uzun-torets') && !p.red) || (p.kind === 'torets' && !p.red && p.d < p.need - 0.5))).map(p => [p.a, p.b].sort().join('|')));
const qoyib = (doc: Project, fr: Sahna['fr'], ids: string[], rs: XY[][]): Project => { const m = new Map(ids.map((id, i) => [id, rs[i]])); return { ...doc, buildings: doc.buildings.map(b => (m.has(b.id) ? { ...b, footprint: m.get(b.id)!.map(p => fr.toGeo(p)) } : b)) }; };

/** Seksiya boshqa seksiyalarga tutash boʻlsa: oʻsha amal butun binoga */
const butunTaklif = (S: Sahna, a: AmalX): Variant[] => (S.tutash.size ? [{ nom: `Butun bino (${S.bs.length + S.tutash.size} seksiya)`, amallar: [a], butun: true }] : []);
/** Soʻralgan tomonga joy yoʻq: boʻsh tomonlar masofasi bilan aytiladi va bosiladigan taklif boʻladi */
function joyYoq(S: Sahna, bz: Baza[], nom: string, qayoqqa: string, sabab: string, a: AmalX): never {
  const U = obb2(S.bs[0].ring).U, V: XY = [-U[1], U[0]], xs: { v: XY; d: number }[] = [];
  for (const v of [U, V, [-U[0], -U[1]] as XY, [-V[0], -V[1]] as XY]) { const d = yolda(m => !sababi(S, bz, S.bs.map(b => kochir(b.ring, v, m))), 60); if (d >= 1) xs.push({ v, d }); }
  xs.sort((a, b) => b.d - a.d); const yoz = xs.slice(0, 3).map(x => `${TOMGA[rumb(x.v)]} ${x.d >= 60 ? '60 m dan koʻp' : `${son(Math.floor(x.d))} m`}`);
  throw new Xato(`${nom}: ${qayoqqa} joy yoʻq, ${sabab}.${yoz.length ? ` Boʻsh tomonlar: ${yoz.join(', ')}.` : ' Boshqa tomonlarda ham boʻsh joy yoʻq.'}`, [...butunTaklif(S, a), ...xs.slice(0, 2).map(x => { const d = Math.min(10, Math.floor(x.d)); return { nom: `${TOMGA[rumb(x.v)][0].toUpperCase()}${TOMGA[rumb(x.v)].slice(1)} ${d} m`, amallar: [{ amal: 'sur', yon: TOM_ID[rumb(x.v)], m: d }] }; })]);
}

/* ---------- bino: joyi va shakli ---------- */
/** Yer osti avtoturargoh pandusi va shaxtalari shu dahalarda yangi joyga moslanadi; chetlanish kamaymasa, oʻz joyida qoladi */
export function garajMosla(e: any, grps: Set<string>, J: Jurnal, baho: Baho): boolean {
  const d0: Project = e.store.doc, gs = d0.garages.filter(g => g.grp && grps.has(g.grp)); if (!gs.length) return false; const n0 = baho(d0); if (!n0) return false;
  for (const g of gs) e.placeEntries(g.grp, true); if (e.store.doc === d0) return false;
  if (baho(e.store.doc) >= n0) { e.store.replace(d0, 'pandus'); return false; }
  J.garaj.push(...gs.map(g => g.grp!)); J.izoh.push('Yer osti avtoturargoh pandusi va shaxtalari yangi joyga moslandi.'); return true;
}
/** 79-band, 2-jadval: qizil chiziqqa H × 0,25 dan yaqin qolgan binolar ichkariga suriladi. Tutash seksiyalar bitta bino boʻlib yuradi, qavat va shakl oʻzgarmaydi */
function qizildan(e: any, _a: AmalX, q: Qulf, J: Jurnal, baho: Baho): void {
  const J0 = J.bino, jami = new Map<string, XY>(); let sabab: string | null = null;
  for (let it = 0; it < 4; it++) {
    const S = sahna(e, q, J), w = e.evalRule('redline-79', S.doc)?.where, yetmas = new Map<string, { v: XY; m: number }>();
    (w?.bids ?? []).forEach((id: string, i: number) => { const s = w.segs?.[i], n = w.need?.segs?.[i]; if (!s || !n || !S.bs.some(b => b.id === id)) return; const v = birlik([s[0][0] - s[1][0], s[0][1] - s[1][1]]); yetmas.set(id, { v, m: (n[1][0] - s[0][0]) * v[0] + (n[1][1] - s[0][1]) * v[1] + 0.05 }); });
    if (!yetmas.size) break; const kor = new Set<string>(); let surildi = false;
    for (const id of yetmas.keys()) {
      if (kor.has(id)) continue; const z = zanjir(S.bs.filter(b => b.kind !== 'stilobat'), [id]); z.forEach(b => kor.add(b.id)); const ys = z.map(b => yetmas.get(b.id)).filter(Boolean) as { v: XY; m: number }[], bosh = ys.sort((p, r) => r.m - p.m)[0]; if (bosh.m < 0.06) continue;
      const d = Math.max(...ys.map(y => y.m / Math.max(0.3, y.v[0] * bosh.v[0] + y.v[1] * bosh.v[1]))), ix = z.map(b => S.bs.indexOf(b)), bz = bazalar(S), xato = (m: number) => { for (const i of ix) { const s = S.M.sabab(bz[i], kochir(S.bs[i].ring, bosh.v, m), ustmi(S, S.bs[i])); if (s) return s; } return null; };
      const m = engKop(x => !xato(x), Math.ceil(d * 10) / 10); if (m < Math.ceil(d * 10) / 10 - 0.01) sabab ??= `${z[0].nom}: ${xato(Math.ceil(d * 10) / 10)}`; if (m < 0.05) continue; surildi = true;
      for (const i of ix) { yoz(e, S, S.bs[i], kochir(S.bs[i].ring, bosh.v, m), J); const o = jami.get(S.bs[i].id) ?? [0, 0]; jami.set(S.bs[i].id, [o[0] + bosh.v[0] * m, o[1] + bosh.v[1] * m]); }
    }
    if (!surildi) break;
  }
  if (!jami.size) throw new Xato(sabab ? `Ichkariga surishga joy yoʻq: ${sabab}.` : 'Ushlangan binolar qizil chiziqdan yetarli uzoqlikda.'); J.bino = J0 + jami.size;
  const g = new Map<string, string[]>(); for (const [id, v] of jami) { const k = `${TOMGA[rumb(birlik(v))]} ${son(Math.hypot(v[0], v[1]))} m`; g.set(k, [...(g.get(k) ?? []), binoNomi(id)]); }
  garajMosla(e, new Set(holat(e.store.doc).dahalar.filter(d => d.grp && d.bino.some(n => [...jami.keys()].some(id => binoNomi(id) === n))).map(d => d.grp!)), J, baho);
  // tutash seksiyalar bitta bino sanaladi
  const H = holat(e.store.doc), soni = (xs: string[]) => { const ids = H.binolar.filter(b => xs.includes(b.nom)).map(b => b.id), kor = new Set<string>(); let n = 0; for (const id of ids) if (!kor.has(id)) { n++; zanjir(H.binolar.filter(b => b.kind !== 'stilobat'), [id]).forEach(b => kor.add(b.id)); } return n; };
  for (const [k, xs] of [...g].slice(0, 4)) { const n = soni(xs); J.xulosa.push(`${xs.length <= 4 ? xs.join(', ') : n < xs.length ? `${n} ta bino (${xs.length} seksiya)` : `${n} ta bino`}: ${k} ichkariga surildi`); } if (g.size > 4) J.xulosa.push(`yana ${g.size - 4} guruh bino ichkariga surildi`); if (sabab) J.izoh.push(`Toʻliq sigʻmadi: ${sabab}.`);
}
function sur(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J, true), bz = bazalar(S), ids = S.bs.map(b => b.id), nom = nomlar(S.T.binolar.map(b => b.nom)), { v, oq } = yonalish(a.yon, S), qayoqqa = TOMGA[rumb(v)];
  const joy = (d: number) => S.bs.map(b => kochir(b.ring, v, d)), sabab = (d: number) => sababi(S, bz, joy(d)); let d: number, soralgan: number | null = null;
  if (a.oraliq != null) {
    const y = S.bs.map(b => S.M.yaqin(b.ring, S.tutash)).filter(Boolean).sort((p, r) => p!.d - r!.d)[0]!, orasi = (m: number) => Math.min(...joy(m).map(r => ringGap(r, y.t.ring))), uzoq = a.yon === 'qoshnidan' ? 1 : -1;
    d = uzoq * (a.oraliq - y.d); for (let i = 0; i < 6; i++) { const f = orasi(d) - a.oraliq; if (Math.abs(f) < 0.02) break; d -= uzoq * f; }
    if (Math.abs(d) < 0.05) throw new Xato(`${nom} va ${y.t.nom} orasi hozir ham ${son(y.d)} m.`); J.izoh.push(`${y.t.nom} bilan orasi ${son(y.d)} m edi.`); soralgan = d;
  } else if (a.m === 'max') {
    const S0 = juft(S.doc, new Set(ids)), ok = (m: number) => !sabab(m) && [...juft(qoyib(S.doc, S.fr, ids, joy(m)), new Set(ids))].every(k => S0.has(k)); d = yolda(ok);
    if (d < 0.5) joyYoq(S, bz, nom, qayoqqa, sabab(0.5) ?? 'qoʻshni bino bilan oraliq meʼyordan (79-band) kam boʻladi', a);
    J.izoh.push(`${son(d)} m dan keyin ${sabab(d + 0.6) ?? 'qoʻshni bino bilan oraliq meʼyordan (79-band) kam boʻladi'}.`);
  } else soralgan = d = a.m;
  if (soralgan != null) { const s = sabab(d); if (s) { const m = engKop(x => !sabab(x), d); if (Math.abs(m) < 0.3) joyYoq(S, bz, nom, qayoqqa, s, a); J.izoh.unshift(`${son(Math.abs(d))} m sigʻmadi: ${s}. Mumkin boʻlgan eng uzoq joy, ${son(Math.abs(m))} m.`); d = m; } }
  J.oxirgi = d; joy(d).forEach((r, i) => yoz(e, S, S.bs[i], r, J)); const w: XY = d < 0 ? [-v[0], -v[1]] : v;
  J.xulosa.push(`${nom}: ${TOMGA[rumb(w)]} ${son(Math.abs(d))} m surildi`); if (oq) J.izoh.push('Bino oʻz oʻqi boʻyicha surildi, qoʻshnilari bilan parallel qoldi.');
}
function bur(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J, true), bz = bazalar(S), nom = nomlar(S.T.binolar.map(b => b.nom));
  // tutash seksiyalar bitta bino boʻlib, oʻz markazi atrofida aylanadi
  const par = S.bs.map((_, i) => i), ildiz = (i: number): number => (par[i] === i ? i : (par[i] = ildiz(par[i]))); for (let i = 0; i < S.bs.length; i++) for (let j = i + 1; j < S.bs.length; j++) if (ringGap(S.bs[i].ring, S.bs[j].ring) < 0.5) par[ildiz(i)] = ildiz(j);
  const guruh = [...new Set(S.bs.map((_, i) => ildiz(i)))].map(k => { const ix = S.bs.map((_, i) => i).filter(i => ildiz(i) === k), rs = ix.map(i => S.bs[i].ring), c = ogirlik(rs); let g = a.gradus as number;
    if (a.kocha) { const y = kocha(S.H, c); if (!y) throw new Xato('Loyihada koʻcha yoʻq'); const U = obb2(rs.sort((p, r) => area(r) - area(p))[0]).U; g = ((Math.atan2(U[1], U[0]) - Math.atan2(y.u[1], y.u[0])) * 180 / Math.PI % 180 + 180) % 180; if (g > 90) g -= 180; if (Math.abs(g) > 45 + 1e-6) g -= Math.sign(g) * 90; }
    return { ix, c, g }; });
  if (guruh.every(x => Math.abs(x.g) < 0.05)) throw new Xato(`${nom} hozir ham koʻchaga parallel turibdi.`);
  const joyBor = (t: number) => !sababi(S, bz, joy(t)), joy = (t: number) => { const out: XY[][] = S.bs.map(b => b.ring); for (const x of guruh) for (const i of x.ix) out[i] = burish(S.bs[i].ring, x.c, x.g * t); return out; }, s = sababi(S, bz, joy(1)); let t = 1;
  if (s) { const G = Math.max(...guruh.map(x => Math.abs(x.g))), g = engKop(m => !sababi(S, bz, joy(m / G)), G); if (g < Math.max(2, G * 0.4)) throw new Xato(`${nom}: ${son(G)}° burishga joy yoʻq, ${s}.${g >= 2 ? ` Koʻpi bilan ${son(g)}°.` : ''}`, [...butunTaklif(S, { amal: 'bur', gradus: guruh[0].g }), ...(joyBor(-1) ? [{ nom: 'Teskari tomonga', amallar: [{ amal: 'bur', gradus: -guruh[0].g }] }] : []), ...(g >= 2 ? [{ nom: `${son(g)}° bur`, amallar: [{ amal: 'bur', gradus: Math.sign(guruh[0].g) * g }] }] : [])]); t = g / G; J.izoh.unshift(`${son(G)}° sigʻmadi: ${s}. Mumkin boʻlgani ${son(g)}°.`); }
  joy(t).forEach((r, i) => yoz(e, S, S.bs[i], r, J)); const g = guruh[0].g * t;
  J.xulosa.push(a.kocha ? `${nom} koʻchaga parallel qoʻyildi (${son(Math.abs(g))}° burildi)` : `${nom} soat strelkasi${g > 0 ? ' boʻyicha' : 'ga teskari'} ${son(Math.abs(g))}° burildi`);
}
/** Tomonga qaragan devor: koʻcha, hovli, tomon yoki barmoq bosgan devor */
function devorTop(S: Sahna, b: BinoX, nima: string | undefined): number {
  if ((nima == null || nima === 'shu') && S.q.devor != null && S.bs.length === 1 && S.q.devor < b.ring.length) return S.q.devor;
  if (nima == null || nima === 'shu') throw new Xato('Qaysi devor? Devorning ustidan ushlang yoki tomonini ayting: «janubiy devorini 2 m oldinga».');
  let v: XY; if (TOM[nima]) v = TOM[nima]; else if (nima === 'kocha') { const k = kocha(S.H, b.c); if (!k) throw new Xato('Loyihada koʻcha yoʻq'); v = birlik([k.q[0] - b.c[0], k.q[1] - b.c[1]]); } else { const d = S.H.dahalar.find(x => x.nom === b.daha); if (!d) throw new Xato('Bino dahaga tegishli emas: hovli tomoni nomaʼlum'); v = birlik([d.c[0] - b.c[0], d.c[1] - b.c[1]]); }
  let k = 0, bd = -Infinity; b.ring.forEach((_, i) => { const E = edgeOf(b.ring, i), w = (E.n[0] * v[0] + E.n[1] * v[1]) * 100 + Math.min(E.L, 60) * 0.2; if (w > bd) { bd = w; k = i; } }); return k;
}
const tutash = (S: Sahna, r: XY[], i: number): boolean => { const E = edgeOf(r, i), m: XY = [(E.a[0] + E.b[0]) / 2 + E.n[0] * 0.6, (E.a[1] + E.b[1]) / 2 + E.n[1] * 0.6]; return S.M.tosiq.some(t => ichida(m, t.ring)); };
function olcham(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J);
  for (const b of S.bs) {
    const o = obb2(b.ring), ax: XY = a.nima === 'uzunlik' ? o.U : [-o.U[1], o.U[0]], hozir = a.nima === 'uzunlik' ? o.L : o.S, kerak = a.tur === 'aniq' ? a.m : hozir + a.m, d = kerak - hozir, soz = a.nima === 'uzunlik' ? 'uzunligi' : 'eni';
    if (Math.abs(d) < 0.05) { J.izoh.push(`${b.nom} ${soz} hozir ham ${son(hozir)} m.`); continue; }
    if (kerak < 6) throw new Xato(`${b.nom} ${soz} ${son(hozir)} m: ${son(kerak)} m juda kichik (kamida 6 m).`);
    // ikki uchdagi devorlar; tutash seksiya tomoni — oxirgi navbatda (chok uzilmasin), barmoq bosgan devor — birinchi
    const uchlar = [ax, [-ax[0], -ax[1]] as XY].map(v => { let k = -1, bw = -Infinity; b.ring.forEach((_, i) => { const E = edgeOf(b.ring, i), c = E.n[0] * v[0] + E.n[1] * v[1]; if (c < 0.97) return; const w = E.a[0] * v[0] + E.a[1] * v[1] + E.L * 0.01; if (w > bw) { bw = w; k = i; } }); return k; }).filter(k => k >= 0);
    const z = S.M.baza(b.ring, ustmi(S, b), b.kind === 'stilobat'), xs = uchlar.map(k => { const ok = (m: number) => { const r = pushEdge(b.ring, k, m); return !!r && r.length === b.ring.length && edgeSize(r, k) > 5.9 && !S.M.sabab(z, r, ustmi(S, b), b.kind === 'stilobat'); }; const m = engKop(ok, d), bosh = d > 0 ? yolda(x => ok(d + x), 40) : 0; return { k, m, w: Math.abs(m) * 100 - (tutash(S, b.ring, k) ? 1e5 : 0) + (k === S.q.devor ? 1e4 : 0) + bosh, sabab: S.M.sabab(z, pushEdge(b.ring, k, d) ?? b.ring) }; }).sort((p, r) => r.w - p.w), t = xs.find(x => Math.abs(x.m) >= 0.3);
    if (!t) throw new Xato(`${b.nom} ${soz} ${son(hozir)} m: ${d > 0 ? 'kattalashtirishga' : 'kichraytirishga'} joy yoʻq.${xs[0]?.sabab ? ` Sababi: ${xs[0].sabab}.` : ''}`);
    if (Math.abs(t.m - d) > 0.05) J.izoh.unshift(`${son(kerak)} m sigʻmadi: ${t.sabab ?? 'devor qoʻshni devorga yetib qoladi'}. Mumkin boʻlgani ${son(hozir + t.m)} m.`);
    yoz(e, S, b, pushEdge(b.ring, t.k, t.m)!, J); J.xulosa.push(`${b.nom} ${soz} ${son(hozir)} m dan ${son(hozir + t.m)} m ga keldi (${TOMON_S[rumb(edgeOf(b.ring, t.k).n)]} devori surildi)`);
    if (a.nima === 'en' && useDef(b.vazifa).res > 0 && (kerak > 18 || kerak < 10)) J.izoh.push('Turar joy seksiyasi eni odatda 12–16 m: bu enda kvartira rejasi qiyinlashadi.');
  }
}
function devor(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J);
  for (const b of S.bs) {
    const k = devorTop(S, b, a.devor), z = S.M.baza(b.ring, ustmi(S, b), b.kind === 'stilobat'), E = edgeOf(b.ring, k), ok = (m: number) => { const r = pushEdge(b.ring, k, m); return !!r && r.length === b.ring.length && edgeSize(r, k) > 5.9 && !S.M.sabab(z, r, ustmi(S, b), b.kind === 'stilobat'); }, m = engKop(ok, a.m), s = S.M.sabab(z, pushEdge(b.ring, k, a.m) ?? b.ring) ?? 'bino eni 6 m dan kichik boʻladi';
    if (Math.abs(m) < 0.3) throw new Xato(`${b.nom} ${TOMON_S[rumb(E.n)]} devorini ${a.m > 0 ? 'tashqariga' : 'ichkariga'} surishga joy yoʻq: ${s}.`);
    if (m !== a.m) J.izoh.unshift(`${son(Math.abs(a.m))} m sigʻmadi: ${s}. Mumkin boʻlgani ${son(Math.abs(m))} m.`);
    const h = edgeSize(b.ring, k); yoz(e, S, b, pushEdge(b.ring, k, m)!, J); J.xulosa.push(`${b.nom} ${TOMON_S[rumb(E.n)]} devori ${son(Math.abs(m))} m ${m > 0 ? 'tashqariga' : 'ichkariga'} surildi (${son(h)} → ${son(h + m)} m)`);
  }
}
function pogona(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J);
  for (const b of S.bs) {
    const src = S.doc.buildings.find(x => x.id === b.id)!; if (a.olib) { if (!src.tiers?.length && !src.slant) { J.izoh.push(`${b.nom} pogʻonasiz.`); continue; } e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { tiers: undefined, slant: undefined } }); J.bino++; J.xulosa.push(`${b.nom} pogʻonasi olib tashlandi`); continue; }
    const f = a.qavatdan ?? (S.q.qavat && S.q.qavat >= 2 ? S.q.qavat : Math.max(2, Math.ceil(b.qavat * 0.7))); if (b.qavat < 2) throw new Xato(`${b.nom} bir qavatli: pogʻona uchun kamida 2 qavat kerak.`); if (f > b.qavat) throw new Xato(`${b.nom} ${b.qavat} qavatli: ${f}-qavati yoʻq.`, [{ nom: `${Math.max(2, b.qavat - 1)}-qavatdan boshlab`, amallar: [{ ...a, qavatdan: Math.max(2, b.qavat - 1) }] }]);
    const edge = a.devor && a.devor !== 'hammasi' ? devorTop(S, b, a.devor) : undefined, eski = (src.tiers ?? []).filter(t => !(t.from === f && t.edge === edge)), sinab = (m: number): Tier[] | null => { const ts = [...eski, { from: f, inset: m, ...(edge != null ? { edge } : {}) }].sort((p, r) => p.from - r.from), ps = tierParts(b.ring, b.qavat, ts), ust = ps[ps.length - 1]; const ichki = tierParts(b.ring, b.qavat, eski).at(-1)!; return ps.length > 1 && area(ust.ring) < area(ichki.ring) - 0.5 && area(ust.ring) >= 40 && obb2(ust.ring).S >= 5 ? ts : null; };
    const m = engKop(x => !!sinab(x), a.m), ts = m >= 0.5 ? sinab(m) : null; if (!ts) throw new Xato(`${b.nom} eni ${son(obb2(b.ring).S)} m: ${son(a.m)} m chekinsa, yuqori qavatlar 5 m dan tor boʻlib qoladi.`);
    if (m !== a.m) J.izoh.unshift(`${son(a.m)} m chekinsa, yuqori qavatlar 5 m dan tor boʻladi. Mumkin boʻlgani ${son(m)} m.`);
    if (src.slant) J.izoh.push('Avvalgi qiya hajm oʻrniga pogʻona qoʻyildi.'); e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { tiers: ts, ...(src.slant ? { slant: undefined } : {}) } }); J.bino++;
    J.xulosa.push(`${b.nom} ${f}-qavatdan boshlab ${edge != null ? `${TOMON_S[rumb(edgeOf(b.ring, edge).n)]} tomoni ` : 'hamma tomondan '}${son(m)} m ichkariga olindi`);
  }
}
const yangiBilan = (S: Sahna, bs: Building[]): Project => ({ ...S.doc, buildings: [...S.doc.buildings, ...bs] });
const NUSXA = ({ id: _i, footprint: _f, gen: _g, planEdit: _p, ...b }: any): Partial<Building> => b;
function qoshBino(e: any, S: Sahna, r: XY[], b: Partial<Building> & { floors: number; use: Use }, J: Jurnal): string { const id = uid('b_'); e.store.dispatch({ type: 'addBuilding', id, footprint: r.map(p => S.fr.toGeo(p)), floors: b.floors, nonRes: b.nonRes ?? 0, use: b.use }); const { floors: _a, nonRes: _b, use: _c, ...q } = b; if (Object.keys(q).length) e.store.dispatch({ type: 'updateBuilding', id, patch: q }); J.yangi.push(id); J.bino++; return id; }
/** Nusxa: qoʻshni binolar bilan meʼyoriy oraliq saqlanadigan eng yaqin boʻsh joy */
function nusxa(e: any, a: AmalX, q: Qulf, J: Jurnal, baho: Baho): void {
  for (let n = 0; n < a.soni; n++) {
    const S = sahna(e, q, J), M = new Maydon(S.doc, S.H, new Set()), z = M.baza(null), rs = S.bs.map(b => b.ring), nom = nomlar(S.bs.map(b => b.nom)), U = obb2([...S.bs].sort((x, y) => area(y.ring) - area(x.ring))[0].ring).U, V: XY = [-U[1], U[0]];
    if (S.bs.some(b => b.kind === 'stilobat' || ustmi(S, b))) throw new Xato('Stilobat va uning ustidagi seksiyadan nusxa olinmaydi: ular bir-biriga bogʻliq.');
    const bor = juft(S.doc, new Set(S.doc.buildings.map(b => b.id))), ids = S.bs.map(() => uid('b_')), sinov = (v: XY, d: number): boolean => { const r2 = rs.map(r => kochir(r, v, d)); if (r2.some(r => M.sabab(z, r))) return false; if (a.majbur) return r2.every(r => (M.yaqin(r)?.d ?? 99) >= 6); const d2 = { ...S.doc, buildings: [...S.doc.buildings, ...S.bs.map((b, i) => ({ ...S.doc.buildings.find(x => x.id === b.id)!, id: ids[i], footprint: r2[i].map(p => S.fr.toGeo(p)), gen: undefined }))] } as Project; return [...juft(d2, new Set(ids))].every(k => bor.has(k)); };
    const yonlar = a.yon ? [yonalish(a.yon, S).v] : [U, V, [-U[0], -U[1]] as XY, [-V[0], -V[1]] as XY, ...([[1, 1], [1, -1], [-1, 1], [-1, -1]] as XY[]).map(k => birlik([U[0] * k[0] + V[0] * k[1], U[1] * k[0] + V[1] * k[1]]))]; const nomzod: { v: XY; d: number }[] = [];
    for (const v of yonlar) for (let d = 6; d <= 260; d += 2) if (sinov(v, d)) { let x = d; for (const s of [1, 0.5]) if (sinov(v, x - s)) x -= s; nomzod.push({ v, d: x }); break; }
    // teng joylardan — boshqa qoidalarda (hovli, yongʻin yoʻlagi, pandus) ham eng kam chetlanish beradigani, keyin eng yaqini
    nomzod.sort((x, y) => x.d - y.d); const best = nomzod.length > 1 ? nomzod.slice(0, 6).map(k => ({ ...k, n: baho(yangiBilan(S, S.bs.map((b, i) => ({ ...S.doc.buildings.find(x => x.id === b.id)!, id: ids[i], gen: undefined, planEdit: undefined, footprint: kochir(rs[i], k.v, k.d).map(p => S.fr.toGeo(p)) } as unknown as Building)))) })).sort((x, y) => x.n - y.n || x.d - y.d)[0] : nomzod[0];
    if (!best) { if (n) { J.izoh.unshift(`${a.soni} ta nusxadan ${n} tasi sigʻdi: boshqa joyda qoʻshni binolar bilan oraliq (79-band) yetmaydi.`); return; } throw new Xato(`${nom} nusxasiga ${a.yon ? 'bu tomonda' : 'uchastkada'} joy yoʻq: qoʻshni binolar bilan meʼyoriy oraliq (79-band) qolmaydi.`, a.majbur ? undefined : [{ nom: 'Oraliqqa qaramay qoʻy', amallar: [{ ...a, majbur: true }] }]); }
    const yangi = S.bs.map((b, i) => qoshBino(e, S, kochir(rs[i], best.v, best.d), NUSXA(S.doc.buildings.find(x => x.id === b.id)!) as any, J)); J.xulosa.push(`${nom} nusxasi ${son(best.d)} m ${TOMGA[rumb(best.v)]} qoʻyildi: ${nomlar(yangi.map(binoNomi))}`);
    if (a.soni > 1) q = { ...q, bino: yangi };   // keyingi nusxa oldingisidan keyin
  }
}
function bol(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J);
  for (const b of S.bs) {
    if (b.kind === 'stilobat') throw new Xato('Stilobat boʻlinmaydi.'); const o = obb2(b.ring), n = a.soni as number, g = a.oraliq as number, w = (o.L - g * (n - 1)) / n;
    if (w < 8.95) throw new Xato(`${b.nom} uzunligi ${son(o.L)} m: ${n} ga boʻlinsa, har biri ${son(Math.max(0, w))} m boʻlib qoladi (kamida 9 m kerak).`, o.L >= 18 ? [{ nom: `Oraliqsiz ${Math.min(n, Math.floor(o.L / 9))} ga`, amallar: [{ amal: 'bol', soni: Math.min(n, Math.floor(o.L / 9)), oraliq: 0 }] }] : undefined);
    const U = o.U, V: XY = [-U[1], U[0]], ts = b.ring.map(p => p[0] * U[0] + p[1] * U[1]), t0 = Math.min(...ts), K = 1e3, rs: XY[][] = [];
    // chetki boʻlaklar bino konturidan 5 m tashqariga chiqariladi: kesish chizigʻi devor ustiga aynan tushsa, kesish hisobi adashadi
    for (let i = 0; i < n; i++) { const x0 = t0 + i * (w + g) - (i ? 0 : 5), x1 = t0 + i * (w + g) + w + (i < n - 1 ? 0 : 5), qq = ([[x0, -K], [x1, -K], [x1, K], [x0, K]] as XY[]).map(p => { const c = b.c[0] * V[0] + b.c[1] * V[1]; return [U[0] * p[0] + V[0] * (c + p[1]), U[1] * p[0] + V[1] * (c + p[1])] as XY; }); let y: XY[] | undefined; try { y = (polygonClipping.intersection([yop(b.ring)] as any, [yop(qq)] as any) as MP).map(p => p[0].slice(0, -1) as XY[]).sort((p, r) => area(r) - area(p))[0]; } catch { y = undefined; } if (!y || area(y) < 60) throw new Xato(`${b.nom} shakli bunday boʻlinmaydi.`); rs.push(y); }
    const src = S.doc.buildings.find(x => x.id === b.id)!; yoz(e, S, b, rs[0], J, { tiers: undefined, slant: undefined }); const yangi = rs.slice(1).map(r => qoshBino(e, S, r, { ...NUSXA(src), tiers: undefined, slant: undefined } as any, J)); if (src.tiers?.length || src.slant) J.izoh.push(`${b.nom} pogʻonasi boʻlinganda olib tashlandi.`);
    J.xulosa.push(`${b.nom} ${n} ta binoga boʻlindi, har biri ${son(w)} m${g ? `, orasi ${son(g)} m` : ''}: ${nomlar([b.nom, ...yangi.map(binoNomi)])}`);
  }
}

/* ---------- bino: vazifa va koʻrinish ---------- */
const yaqinRang = (hex: string, pal: number[]): number => { const c = parseInt(hex.slice(1), 16), f = (x: number) => [x >> 16 & 255, x >> 8 & 255, x & 255], A = f(c); return [...pal].sort((p, r) => { const d = (x: number) => f(x).reduce((s, v, i) => s + (v - A[i]) ** 2 * [2, 4, 3][i], 0); return d(p) - d(r); })[0]; };
const binolari = (S: Sahna): BinoX[] => (S.T.binolar.length ? S.T.binolar : S.H.binolar.filter(b => b.daha && S.T.dahalar.some(d => d.nom === b.daha)));
function korinish(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J), bs = binolari(S); if (!bs.length) throw new Xato('Bu yerda bino yoʻq'); const nom = nomlar(bs.map(b => b.nom)), ids = bs.map(b => b.id), soz: string[] = [];
  if (a.material || a.rang) for (const b of bs) { const mat = (a.material ?? S.doc.buildings.find(x => x.id === b.id)!.mat ?? 'suvoq') as Mat, M = MATS.find(m => m.id === mat)!; let col = a.rang ? String(a.rang).toLowerCase() : undefined; if (col && M.paint === 'palitra' && !M.pal.includes(parseInt(col.slice(1), 16))) { col = hexStr(yaqinRang(col, M.pal)); const s = `${M.name} tabiiy material: eng yaqin oʻz rangi olindi.`; if (!J.izoh.includes(s)) J.izoh.push(s); } e.store.dispatch({ type: 'styleBuildings', ids: [b.id], ...(a.material ? { mat } : {}), ...(col ? { col } : {}) }); }
  if (a.material) soz.push(`fasadi ${MATS.find(m => m.id === a.material)!.name.toLowerCase()}`); if (a.rang) soz.push('rangi oʻzgardi');
  if (a.deraza) { e.store.dispatch({ type: 'styleBuildings', ids, win: a.deraza as Win }); soz.push(`derazasi «${WINS.find(w => w.id === a.deraza)!.name}»`); } if (a.balkon) { e.store.dispatch({ type: 'styleBuildings', ids, bal: a.balkon as Bal }); soz.push(a.balkon === 'yoq' ? 'balkonsiz' : `balkoni «${BALS.find(w => w.id === a.balkon)!.name}»`); }
  if (a.tom) { e.store.dispatch({ type: 'styleBuildings', ids, roof: a.tom as Roof }); soz.push(`tomi «${ROOFS.find(r => r.id === a.tom)!.name}»`); }
  J.bino += bs.length; J.xulosa.push(`${nom}: ${soz.join(', ')}`);
}
function binoFunksiya(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J), n = useDef(a.vazifa).name;
  for (const b of S.bs) {
    const d = S.H.dahalar.find(x => x.nom === b.daha); if (b.vazifa === a.vazifa) { J.izoh.push(`${b.nom} hozir ham «${n}».`); continue; }
    if (d && !useCompatible(d.vazifa, a.vazifa)) throw new Xato(`${d.nom} «${useDef(d.vazifa).name}» dahasi: unda «${n}» binosi mumkin emas. Avval daha vazifasi oʻzgarishi kerak.`);
    const nonRes = useDef(a.vazifa as Use).res > 0 ? Math.min(b.noturar, b.qavat - 1) : 0; e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { use: a.vazifa, nonRes, ground: undefined } }); J.bino++; J.xulosa.push(`${b.nom}: «${useDef(b.vazifa).name}» oʻrniga «${n}»`);
  }
}
function navbat(e: any, a: AmalX, q: Qulf, J: Jurnal): void { const S = sahna(e, q, J), bs = binolari(S); if (!bs.length) throw new Xato('Bu yerda bino yoʻq'); for (const b of bs) { e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { stage: a.n === 1 ? undefined : a.n } }); J.bino++; } J.xulosa.push(`${nomlar(bs.map(b => b.nom))}: ${a.n}-qurilish navbatiga oʻtdi`); }
function dek(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J), o = S.H.binolar.find(b => b.nom === a.bino)!, src: any = S.doc.buildings.find(x => x.id === o.id)!, bs = S.bs.filter(b => b.id !== o.id && b.kind !== 'stilobat'); if (!bs.length) throw new Xato('Bino oʻziga oʻxshatilmaydi: boshqa binoni ayting.');
  const patch: any = { floors: src.floors, nonRes: src.nonRes }; for (const k of ['ground', 'use', 'mat', 'col', 'acp', 'base', 'roof', 'roofUse', 'rail', 'parapet', 'shade', 'win', 'bal', 'winPat', 'balPat', 'ayvon', 'gh', 'antresol']) patch[k] = src[k];
  for (const b of bs) { const d = S.H.dahalar.find(x => x.nom === b.daha); e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: d && !useCompatible(d.vazifa, src.use) ? { ...patch, use: b.vazifa } : patch }); J.bino++; }
  J.xulosa.push(`${nomlar(bs.map(b => b.nom))}: ${o.nom} ga oʻxshatildi, ${src.floors} qavat, oʻsha fasad va tom`); J.izoh.push('Oʻlchami va joyi oʻzgarmadi.');
}
function balandlik(e: any, a: AmalX, q: Qulf, J: Jurnal): void { const S = sahna(e, q, J); for (const b of S.bs) { e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { gh: a.m } }); J.bino++; } J.xulosa.push(`${nomlar(S.bs.map(b => b.nom))}: 1-qavat balandligi ${son(a.m, 2)} m`); }

/** Yangi bino: ushlangan nuqta yonida, eng yaqin koʻchaga parallel, qoʻshnilar bilan meʼyoriy oraliqda */
function yangiBino(e: any, a: AmalX, q: Qulf, J: Jurnal, baho: Baho): void {
  const S = sahna(e, q, J), d: DahaX | undefined = S.T.dahalar[0]; if (!d) throw new Xato('Daha ushlanmagan'); const M = new Maydon(S.doc, S.H, new Set()), z = M.baza(null), bs = S.H.binolar.filter(b => b.daha === d.nom && b.kind !== 'stilobat' && b.ring.length === 4), orta = (xs: number[], s: number) => (xs.length ? xs.sort((p, r) => p - r)[xs.length >> 1] : s);
  const L = a.uzunlik ?? Math.round(orta(bs.map(b => obb2(b.ring).L), 48)), E = a.en ?? Math.round(orta(bs.map(b => obb2(b.ring).S), 15)), use = (a.vazifa ?? (useDef(d.vazifa).build ? d.vazifa : 'turar')) as Use, floors = a.qavat ?? orta(bs.map(b => b.qavat), use === 'turar' ? 9 : 3), p0 = q.nuqta ?? d.c, k = kocha(S.H, p0), U = k ? k.u : bs[0] ? obb2(bs[0].ring).U : [1, 0] as XY, V: XY = [-U[1], U[0]];
  if (!useCompatible(d.vazifa, use)) throw new Xato(`${d.nom} «${useDef(d.vazifa).name}» dahasi: unda «${useDef(use).name}» binosi mumkin emas.`);
  const shakl = (c: XY, tik: boolean): XY[] => { const A = tik ? V : U, B = tik ? U : V; return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as XY[]).map(s => [c[0] + A[0] * s[0] * L / 2 + B[0] * s[1] * E / 2, c[1] + A[1] * s[0] * L / 2 + B[1] * s[1] * E / 2]); };
  const id = uid('b_'), bor = juft(S.doc, new Set(S.doc.buildings.map(b => b.id))), sinov = (r: XY[], qat: boolean) => !M.sabab(z, r) && r.every(p => ichida(p, d.ring)) && (!qat || [...juft({ ...S.doc, buildings: [...S.doc.buildings, { id, footprint: r.map(p => S.fr.toGeo(p)), floors, nonRes: 0, use }] } as Project, new Set([id]))].every(x => bor.has(x)));
  let joy: { r: XY[]; s: number } | null = null, yaqin = false;
  // koʻrsatilgan nuqtadan boshlab kengayib boruvchi halqalar; topilgan joylardan boshqa qoidalarda ham eng kam chetlanish beradigani olinadi
  for (const qat of [true, false]) { const nz: { r: XY[]; s: number }[] = []; let oxir = 90; for (let R = 0; R <= oxir && nz.length < 10; R += 3) for (let i = 0, n = R ? Math.max(8, Math.round(R / 1.5)) : 1; i < n && nz.length < 10; i++) { const t = i / n * 2 * Math.PI, c: XY = [p0[0] + Math.cos(t) * R, p0[1] + Math.sin(t) * R]; for (const tik of [false, true]) { const r = shakl(c, tik); if (nz.some(x => Math.hypot(centroid(x.r)[0] - c[0], centroid(x.r)[1] - c[1]) < 4 && x.s < R)) continue; if (sinov(r, qat) && (qat || (M.yaqin(r)?.d ?? 99) >= 6)) { nz.push({ r, s: R }); oxir = Math.min(oxir, R + 24); } } }
    if (nz.length) { yaqin = !qat; let bn = Infinity; for (const x of nz) { const n = baho(yangiBilan(S, [{ id, footprint: x.r.map(p => S.fr.toGeo(p)), floors, nonRes: 0, use } as Building])); if (n < bn) { bn = n; joy = x; } if (!n) break; } break; } }
  if (!joy) throw new Xato(`${d.nom} da ${son(L)} × ${son(E)} m bino sigʻadigan joy yoʻq.`, L > 24 ? [{ nom: `${son(Math.max(18, Math.round(L * 0.6)))} × ${son(E)} m`, amallar: [{ ...a, uzunlik: Math.max(18, Math.round(L * 0.6)), en: E }] }] : undefined);
  const yangi = qoshBino(e, S, joy.r, { floors, use, nonRes: 0 }, J); if (yaqin) J.izoh.unshift('Qoʻshni binolar bilan toʻliq meʼyoriy oraliq qolmadi: eng yaqin mumkin joyga qoʻyildi.'); if (joy.s > 1) J.izoh.push(`Siz koʻrsatgan nuqtadan ${son(joy.s, 0)} m narida: oraliq va chegara shuni talab qildi.`);
  J.xulosa.push(`${d.nom}: ${binoNomi(yangi)} qoʻyildi, ${son(L)} × ${son(E)} m, ${floors} qavat, ${kichik(useDef(use).name)}`);
}

/* ---------- koʻcha ---------- */
const profNom = (p: Profile) => p.name.replace(/ — Koʻcha \d+$/, '');
/** Kesimni bitta koʻchaga yozish: boshqa koʻcha shu profilda boʻlsa — yangi nusxa ochiladi, u oʻzgarmaydi */
function kesimYoz(e: any, k: KochaX, base: Profile, z: Zona[]): Profile {
  const doc: Project = e.store.doc, ks = profileToKs(base), isUser = (doc.profiles ?? []).some(p => p.id === base.id), yakka = isUser && doc.streets.filter(s => s.profile === base.id).length === 1, id = yakka ? base.id : uid('u_');
  const p = ksToProfile({ els: z, sk: ks.sk, uk: ks.uk }, base, id, yakka ? base.name : `${profNom(base)} — Koʻcha ${k.nom.slice(2)}`); e.store.dispatch({ type: 'applyProfile', profile: p, streets: [k.id] }); return p;
}
const ORNI: Record<Cat, number> = { otish: 0, mahalliy: 1, 'tuman-magistral': 2, 'shahar-magistral-3': 3, piyoda: 1 };
/** Kenglikni qismlarga taqsimlash: avval yashil, keyin piyoda; toraytirishda meʼyordan pastga tushmaydi */
function enKel(cat: Cat, z0: Zona[], T: number): { z: Zona[]; eng: number } {
  let z = z0.map(x => [x[0], x[1], { ...x[2] }] as Zona); const N = CATS[cat], yur = N.walk ?? 1.5, bola = N.lane?.[0] ?? 2.75;
  const past: Record<string, number> = { med: 1, yash: 1.5, park: 2.25, velo: 1.5, piy: yur, qat: bola }, yuq: Record<string, number> = { yash: 4, piy: 4, med: 6 };
  const taqsim = (tur: string, chek: number): void => { const ix = z.map((x, i) => (x[0] === tur ? i : -1)).filter(i => i >= 0); if (!ix.length) return; for (let it = 0; it < 6; it++) { const d = T - jami(z); if (Math.abs(d) < 0.01) return; const bor = ix.filter(i => (d > 0 ? z[i][1] < chek - 0.005 : z[i][1] > chek + 0.005)); if (!bor.length) return; for (const i of bor) { const w = z[i][1] + d / bor.length; z = eni(z, i, Math.round((d > 0 ? Math.min(chek, w) : Math.max(chek, w)) * 100) / 100, false); } } };
  if (T > jami(z)) { for (const t of ['yash', 'piy', 'med']) taqsim(t, yuq[t]); for (const t of ['yash', 'piy']) taqsim(t, 60); } else for (const t of ['med', 'yash', 'park', 'piy', 'velo', 'qat']) taqsim(t, Math.min(past[t], ...z.filter(x => x[0] === t).map(x => x[1])));
  const f = T - jami(z), i = z.findIndex(x => x[0] === 'piy' || x[0] === 'yash'); if (Math.abs(f) > 0 && Math.abs(f) < 0.06 && i >= 0) z = eni(z, i, z[i][1] + f, false); return { z, eng: jami(z) };
}
function chetIzoh(e: any, S: Sahna, k: KochaX, J: Jurnal): void {   // qizil chiziq surildi: yonidagi binolar joyida qoldi
  const H = holat(e.store.doc), eski = new Map(S.H.dahalar.map(d => [d.grp, d.ga])), oz = H.dahalar.filter(d => d.grp && eski.has(d.grp) && Math.abs(eski.get(d.grp)! - d.ga) > 0.002 && d.bino.length).map(d => d.nom); if (oz.length) J.izoh.push(`${oz.join(', ')} chegarasi ${k.nom} bilan birga surildi, binolar joyida qoldi.`);
}
function kochaEn(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J);
  for (const k of S.T.kochalar) {
    const base = profileById(k.profil), W = profileWidth(base), T = Math.round((a.tur === 'farq' ? W + a.m : a.m) * 100) / 100; if (Math.abs(T - W) < 0.02) { J.izoh.push(`${k.nom} hozir ham ${son(W, 2)} m.`); continue; }
    // tayyor kesim aynan shu kenglikda boʻlsa (20 m, 40 m) — oʻsha: qismlari meʼyor bilan tuzilgan
    const tayyor = a.tur === 'aniq' && !a.kesim ? PROFILES.filter(p => Math.abs(profileWidth(p) - T) < 0.02 && (p.cat === 'piyoda') === (base.cat === 'piyoda') && ORNI[p.cat] <= Math.max(1, ORNI[base.cat]) + (T >= 40 ? 2 : 0))[0] : undefined;
    if (tayyor) { e.store.dispatch({ type: 'updateStreet', id: k.id, patch: { profile: tayyor.id } }); J.xulosa.push(`${k.nom}: ${son(W, 2)} m dan ${son(T, 2)} m ga, «${tayyor.name}» kesimi`); }
    else { const { z, eng } = enKel(base.cat, profileToKs(base).els as Zona[], T); if (Math.abs(eng - T) > 0.05) throw new Xato(`${k.nom} ${son(T, 2)} m ga sigʻmaydi: piyoda yoʻlagi, yashil va harakat qismlari meʼyorda qolsa, eng tori ${son(eng, 2)} m.`, [{ nom: `${son(eng, 2)} m qil`, amallar: [{ amal: 'kocha_en', tur: 'aniq', m: eng, kesim: true }] }]); const p = kesimYoz(e, k, base, z); J.xulosa.push(`${k.nom}: ${son(W, 2)} m dan ${son(T, 2)} m ga`); const f = kesimFarq(profileToKs(base).els as Zona[], z); if (f) J.izoh.push(f); xatoIzoh(p, J); }
    chetIzoh(e, S, k, J);
  }
}
const yigindi = (z: Zona[], t: string) => z.filter(x => x[0] === t).reduce((s, x) => s + x[1], 0);
const kesimFarq = (a: Zona[], b: Zona[]): string => [...new Set([...a, ...b].map(x => x[0]))].filter(t => Math.abs(yigindi(a, t) - yigindi(b, t)) > 0.02).map(t => `${(KOCHA_TUR as any)[t] ?? t} ${son(yigindi(a, t), 2)} → ${son(yigindi(b, t), 2)} m`).join(', ').replace(/^./, c => c.toUpperCase());
const xatoIzoh = (p: Profile, J: Jurnal): void => { for (const x of checkProfile(p).slice(0, 2)) J.izoh.push(`${x.what}: ${x.value}, meʼyor ${x.norm}.`); };
function kochaQism(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J), soz = (KOCHA_TUR as any)[a.qism] as string;
  for (const k of S.T.kochalar) {
    const base = profileById(k.profil), z0 = profileToKs(base).els as Zona[], W = jami(z0), sim = a.tomon === 'ikki' && turSimmetrik(z0); let z = z0;
    const t = a.tomon === 'ikki' ? '' : ` (${TOMON_S[TOM_ID.indexOf(a.tomon)]} tomonda)`;
    // 0-qism oʻqning oʻng tomonida turadi (sahnadagi chizish tartibi)
    let boshi: boolean | null = null; if (a.tomon !== 'ikki') { const A = k.axis[0], B = k.axis[k.axis.length - 1], ong = birlik([B[1] - A[1], A[0] - B[0]]), t = TOM[a.tomon], d = ong[0] * t[0] + ong[1] * t[1]; if (Math.abs(d) < 0.2) throw new Xato(`${k.nom} ${k.yon} yoʻnalishida: uning ${a.tomon === 'shimol' ? 'shimoliy' : a.tomon === 'janub' ? 'janubiy' : a.tomon === 'sharq' ? 'sharqiy' : a.tomon === 'garb' ? 'gʻarbiy' : 'bunday'} tomoni yoʻq.`); boshi = d > 0; }
    const yarim = (i: number) => boshi == null || (boshi ? i < z.length / 2 - 0.5 + (z.length % 2 ? 0 : 0.01) : i > (z.length - 1) / 2), bor = () => z.map((x, i) => (x[0] === a.qism && yarim(i) ? i : -1)).filter(i => i >= 0);
    let hajm = '';
    if (a.ish === 'soni') {   // harakat boʻlaklari soni: ikki tomondan teng qoʻshiladi yoki olinadi, eni bittasinikidek
      const n0 = bor().length; if (!n0) throw new Xato(`${k.nom} da harakat boʻlagi yoʻq: bu piyoda koʻchasi.`, [{ nom: 'Mahalla koʻchasi qil', amallar: [{ amal: 'kocha_profili', profil: 'mahalla-15' }] }]); if (n0 === a.soni) { J.izoh.push(`${k.nom} da hozir ham ${a.soni} ta harakat boʻlagi bor.`); continue; }
      for (let it = 0; it < 16 && bor().length !== a.soni; it++) { const f = a.soni - bor().length, ix = bor(); if (f > 0) z = qosh(z, 'qat', it % 2 ? z.length - 1 : 0, f >= 2 && turSimmetrik(z)).z; else { z = olib(z, it % 2 ? ix[ix.length - 1] : ix[0], false); if (f <= -2 && bor().length) { const jx = bor(); z = olib(z, jx[jx.length - 1], false); } } }
      if (bor().length !== a.soni) throw new Xato(`${k.nom} da ${a.soni} ta harakat boʻlagi hosil boʻlmadi.`); hajm = `harakat boʻlaklari ${n0} → ${a.soni} ta`;
    } else if (a.ish === 'qosh') {
      if (bor().length && !['qat', 'piy', 'yash'].includes(a.qism)) { J.izoh.push(`${k.nom}: ${soz} bor edi, yana qoʻshilmadi.`); if (a.m == null) continue; }
      else if (a.tomon === 'ikki' && !sim) { const o = qosh(z, a.qism, 0, false); z = o.z; const p = qosh(z, a.qism, z.length - 1, false); z = p.z; } else z = qosh(z, a.qism, boshi == null ? 0 : boshi ? 0 : z.length - 1, sim).z;
    } else if (!bor().length) throw new Xato(`${k.nom} da ${soz} yoʻq.`, a.ish !== 'olib' ? [{ nom: `Qoʻshish: ${soz}`, amallar: [{ amal: 'kocha_qism', qism: a.qism, ish: 'qosh', tomon: a.tomon, ...(a.ish === 'eni' ? { m: a.m } : {}) }] }] : undefined);
    if (a.ish === 'olib') { if (a.qism === 'qat' && bor().length === z.filter(x => x[0] === 'qat').length && base.cat !== 'piyoda') { if (bor().length <= 2) throw new Xato(`${k.nom} da harakat boʻlagi qolmaydi. Piyoda koʻchasi qilish mumkin.`, [{ nom: 'Piyoda koʻchasi', amallar: [{ amal: 'kocha_profili', profil: 'piyoda-12' }] }]); const ix = bor(); z = olib(z, ix[ix.length - 1], false); z = olib(z, bor()[0], false); } else for (let i = bor()[0]; i != null; i = bor()[0]) { const n = z.length; z = olib(z, i, false); if (z.length === n) break; } }
    if (a.ish === 'farq') { const w0 = z[bor()[0]][1]; for (const i of bor()) z = eni(z, i, Math.max(0.5, z[i][1] + a.m), false); hajm = `${soz}${t} eni ${son(w0, 2)} → ${son(z[bor()[0]][1], 2)} m`; }
    else if (a.m != null) for (const i of bor()) z = eni(z, i, a.m, false);
    // umumiy eni berilgan boʻlsa — ortgani yashil va piyoda qismidan (meʼyordan pastga tushmay) olinadi
    if (a.jami != null) { const T = a.jami === 'shu' ? W : a.jami as number, r = enKel(base.cat, z, T); if (Math.abs(r.eng - T) > 0.05) throw new Xato(`${k.nom} ${son(T, 2)} m da qolsa, ${soz} sigʻmaydi: qolgan qismlari meʼyorda boʻlsa, eng tori ${son(r.eng, 2)} m.`, [{ nom: `${son(r.eng, 2)} m bilan`, amallar: [{ ...a, jami: Math.round(r.eng * 100) / 100 }] }]); z = r.z; }
    if (JSON.stringify(z) === JSON.stringify(z0)) { if (!J.izoh.length) J.izoh.push(`${k.nom} allaqachon shunday.`); continue; }
    const p = kesimYoz(e, k, base, z), W2 = jami(z); J.xulosa.push(`${k.nom}: ${hajm ? hajm : `${soz}${t} ${a.ish === 'qosh' ? 'qoʻshildi' : a.ish === 'olib' ? 'olib tashlandi' : `eni ${son(a.m, 2)} m`}`}, ${Math.abs(W - W2) < 0.02 ? `koʻcha ${son(W, 2)} m ligicha qoldi` : `kengligi ${son(W, 2)} → ${son(W2, 2)} m`}`); if (a.jami != null) { const f = kesimFarq(z0.filter(x => x[0] !== a.qism), z.filter(x => x[0] !== a.qism)); if (f) J.izoh.push(f); } xatoIzoh(p, J); chetIzoh(e, S, k, J);
  }
}
/** Oʻqni yonga surish: uchlari oʻsha koʻcha yoki chegarada qoladi, unga taqalgan koʻchalar yangi oʻqqa yetkaziladi */
function kochaSur(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const S = sahna(e, q, J), k = S.T.kochalar[0]; if (S.T.kochalar.length > 1) throw new Xato('Koʻchalar bittadan suriladi: bittasini ushlang.');
  const A = k.axis[0], B = k.axis[k.axis.length - 1], u = birlik([B[0] - A[0], B[1] - A[1]]), n: XY = [-u[1], u[0]], ek = q.ekran ?? { ong: [1, 0] as XY, yuqori: [0, 1] as XY }, v0: XY | undefined = TOM[a.yon] ?? ({ ong: ek.ong, chap: [-ek.ong[0], -ek.ong[1]], yuqori: ek.yuqori, past: [-ek.yuqori[0], -ek.yuqori[1]] } as Record<string, XY>)[a.yon]; if (!v0) throw new Xato('Koʻchani qaysi tomonga surish aytilmagan: shimol, janub, sharq yoki gʻarb.');
  const c = n[0] * v0[0] + n[1] * v0[1]; if (Math.abs(c) < 0.35) throw new Xato(`${k.nom} ${k.yon} yoʻnalishida: uni faqat yonga surish mumkin.`, [n, [-n[0], -n[1]] as XY].map(w => ({ nom: `${TOMGA[rumb(w)][0].toUpperCase()}${TOMGA[rumb(w)].slice(1)}`, amallar: [{ ...a, yon: TOM_ID[rumb(w)] }] })));
  const v: XY = c > 0 ? n : [-n[0], -n[1]], boshqa = S.H.kochalar.filter(x => x.id !== k.id), chiziqlar: XY[][] = [...boshqa.map(x => x.axis), ...(S.H.site.length ? [[...S.H.site, S.H.site[0]]] : [])];
  const kesish = (p: XY, d: XY, ax: XY[]): XY | null => { let best: XY | null = null, bd = 60; for (let i = 1; i < ax.length; i++) { const s: XY = [ax[i][0] - ax[i - 1][0], ax[i][1] - ax[i - 1][1]], den = d[0] * s[1] - d[1] * s[0]; if (Math.abs(den) < 1e-6) continue; const w: XY = [ax[i - 1][0] - p[0], ax[i - 1][1] - p[1]], t = (w[0] * s[1] - w[1] * s[0]) / den, g = (w[0] * d[1] - w[1] * d[0]) / den; if (g < -1e-6 || g > 1 + 1e-6) continue; if (Math.abs(t) < bd) { bd = Math.abs(t); best = [p[0] + d[0] * t, p[1] + d[1] * t]; } } return best; };
  const oqi = (m: number): XY[] => { const ax = kochir(k.axis, v, m); for (const [i, j] of [[0, 1], [ax.length - 1, ax.length - 2]]) { const e0 = k.axis[i], tegish = chiziqlar.find(l => nuqtagacha(e0, l).d < 2); if (!tegish) continue; const p = kesish(ax[i], birlik([ax[i][0] - ax[j][0], ax[i][1] - ax[j][1]]), tegish); if (p) ax[i] = p; } return ax; };
  const yarim = k.eni / 2, band = (m: number): string | null => { const ax = oqi(m); for (const b of S.H.binolar) { const f = (x: XY[]) => { let d = Infinity; for (const p of b.ring) d = Math.min(d, nuqtagacha(p, x).d); for (const p of x) if (ichida(p, b.ring)) d = 0; for (let i = 1; i < x.length; i++) for (let j = 0; j < b.ring.length; j++) { const r = b.ring[j], s = b.ring[(j + 1) % b.ring.length], o = (p: XY, y: XY, w: XY) => (y[0] - p[0]) * (w[1] - p[1]) - (y[1] - p[1]) * (w[0] - p[0]); if (o(x[i - 1], x[i], r) * o(x[i - 1], x[i], s) < 0 && o(r, s, x[i - 1]) * o(r, s, x[i]) < 0) d = 0; } return d; }; if (f(ax) < yarim - 0.05 && f(ax) < f(k.axis) - 0.05) return `yoʻlak ${b.nom} ustidan oʻtadi`; } return S.H.site.length && !ax.slice(1, -1).concat([[(ax[0][0] + ax[ax.length - 1][0]) / 2, (ax[0][1] + ax[ax.length - 1][1]) / 2]]).every(p => ichida(p, S.H.site)) ? 'uchastka chegarasidan chiqadi' : null; };
  let m: number = a.m === 'max' ? yolda(x => !band(x), 200) : a.m; const s = band(a.m === 'max' ? m + 0.6 : m);
  if (a.m !== 'max' && s) { m = engKop(x => !band(x), m); if (m < 0.3) throw new Xato(`${k.nom} ni ${TOMGA[rumb(v)]} surishga joy yoʻq: ${s}.`, [{ nom: `Teskari tomonga ${son(a.m)} m`, amallar: [{ ...a, yon: TOM_ID[rumb([-v[0], -v[1]])] }] }]); J.izoh.unshift(`${son(a.m)} m sigʻmadi: ${s}. Mumkin boʻlgani ${son(m)} m.`); } else if (a.m === 'max') { if (m < 0.3) throw new Xato(`${k.nom} ni ${TOMGA[rumb(v)]} surishga joy yoʻq: ${s}.`); if (s) J.izoh.push(`${son(m)} m dan keyin ${s}.`); }
  J.oxirgi = m; const ax = oqi(m); e.store.dispatch({ type: 'updateStreet', id: k.id, patch: { axis: ax.map(p => S.fr.toGeo(p)) } });
  for (const x of boshqa) for (const [i, j] of [[0, 1], [x.axis.length - 1, x.axis.length - 2]]) { if (nuqtagacha(x.axis[i], k.axis).d > 2) continue; if (nuqtagacha(k.axis[0], x.axis).d < 2 || nuqtagacha(k.axis[k.axis.length - 1], x.axis).d < 2) continue; const p = kesish(x.axis[i], birlik([x.axis[i][0] - x.axis[j][0], x.axis[i][1] - x.axis[j][1]]), ax); if (!p) continue; const y = x.axis.map(r => [r[0], r[1]] as XY); y[i] = p; e.store.dispatch({ type: 'updateStreet', id: x.id, patch: { axis: y.map(r => S.fr.toGeo(r)) } }); J.ruxsat.push(x.id); J.izoh.push(`${x.nom} uchi yangi oʻqqa ulandi.`); }
  J.xulosa.push(`${k.nom}: ${TOMGA[rumb(v)]} ${son(m)} m surildi`); chetIzoh(e, S, k, J);
}
function kochaOchir(e: any, _a: AmalX, q: Qulf, J: Jurnal): void { const S = sahna(e, q, J); for (const k of S.T.kochalar) { const s = S.doc.streets.find(x => x.id === k.id)!; if (s.osm != null) J.yolRuxsat.push(s.osm); e.store.dispatch({ type: 'removeStreet', id: k.id }); } const H = holat(e.store.doc); J.xulosa.push(`${nomlar(S.T.kochalar.map(k => k.nom), 'koʻcha')} olib tashlandi`); if (H.dahalar.length < S.H.dahalar.length) J.izoh.push(`Dahalar ${S.H.dahalar.length} tadan ${H.dahalar.length} taga tushdi: ikki tomoni birlashdi, binolar joyida.`); }

/* ---------- atrof ---------- */
const orta = (r: LngLat[]): LngLat => { const n = r.length - (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? 1 : 0); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += r[i][0]; b += r[i][1]; } return [a / n, b / n]; };
function atrofBino(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const doc: Project = e.store.doc, fr = frame(doc.origin), osm = atrof.osm?.buildings ?? [], ids = q.atrof, ich = new Map(atrof.inSite.map(x => [x.id, x])), n = ids.length, soz = n === 1 ? 'Atrofdagi bino' : `Atrofdagi ${n} ta bino`;
  const markaz = Object.fromEntries(ids.flatMap(id => { const x = ich.get(id), o = osm.find(b => b.id === id); return x ? [[id, fr.toGeo(centroid(x.rings[0]))]] : o?.rings[0]?.length ? [[id, orta(o.rings[0] as LngLat[])]] : []; })), om = Object.fromEntries(ids.flatMap(id => { const o = osm.find(b => b.id === id); return o?.rings[0]?.length ? [[id, orta(o.rings[0] as LngLat[])]] : []; }));
  if (a.ish === 'saqla' || a.ish === 'buz') {
    const uchastkada = ids.filter(id => ich.has(id)); if (!uchastkada.length) throw new Xato(a.ish === 'saqla' ? 'Bu bino uchastkadan tashqarida: u shundoq ham saqlanadi.' : 'Bu bino uchastkadan tashqarida: uni loyiha buzmaydi. Xaritadan yashirish mumkin.', a.ish === 'buz' ? [{ nom: 'Xaritadan yashir', amallar: [{ amal: 'atrof_bino', ish: 'olib' }] }] : undefined);
    const keep = new Set(doc.keep); uchastkada.forEach(id => (a.ish === 'saqla' ? keep.add(id) : keep.delete(id)));
    if (a.ish === 'saqla') { const H = holat(doc), ust = H.binolar.filter(b => uchastkada.some(id => kes(b.ring, [[yop(ich.get(id)!.rings[0])]]) > 1)); if (ust.length) J.izoh.push(`${nomlar(ust.map(b => b.nom))} shu bino ustida turibdi: ularni surish yoki olib tashlash kerak boʻladi.`); }
    e.store.dispatch({ type: 'setKeep', keep: [...keep], at: markaz, rings: Object.fromEntries(uchastkada.map(id => [id, ich.get(id)!.rings[0].map(p => fr.toGeo(p))])) }); J.xulosa.push(`${soz} ${a.ish === 'saqla' ? 'saqlanadi, yangi binolar uni chetlab oʻtadi' : 'buziladi'}`);
  } else if (a.ish === 'olib') { e.store.dispatch({ type: 'setRemoved', removed: [...(doc.removed ?? []), ...ids], at: om }); if (doc.keep.some(k => ids.includes(k))) e.store.dispatch({ type: 'setKeep', keep: doc.keep.filter(k => !ids.includes(k)) }); J.xulosa.push(`${soz} xaritadan olib tashlandi`); }
  else if (a.ish === 'qaytar') { e.store.dispatch({ type: 'setRemoved', removed: (doc.removed ?? []).filter(k => !ids.includes(k)) }); J.xulosa.push(`${soz} qaytarildi`); }
  else { e.store.dispatch({ type: 'setCtxUse', ids, use: a.ish }); J.xulosa.push(`${soz}: ${a.ish === 'turar' ? 'turar joy' : 'noturar'} deb belgilandi`); }
}
/** OSM toifasi → kesim: loyihaga olinganda boshlangʻich profil */
const YOL_PROFIL = (cls: string): string => (/motorway|trunk|primary/.test(cls) ? 'magistral-45' : /secondary/.test(cls) ? 'tuman-40' : /tertiary/.test(cls) ? 'turar-20' : /service|track/.test(cls) ? 'otish-8' : /pedestrian|footway|path|steps/.test(cls) ? 'piyoda-12' : 'mahalla-15');
function atrofYol(e: any, a: AmalX, q: Qulf, J: Jurnal): void {
  const doc: Project = e.store.doc, fr = frame(doc.origin), R = doc.context.radius;
  for (const id of q.yol) {
    const o = atrof.osm?.roads.find(r => r.id === id), nom = o?.name ? `«${o.name}»` : 'Mavjud yoʻl';
    if (a.ish === 'olib') { e.store.dispatch({ type: 'setRemovedRoads', ids: [...(e.store.doc.removedRoads ?? []), id] }); J.xulosa.push(`${nom} olib tashlandi`); }
    else if (a.ish === 'qaytar') { e.store.dispatch({ type: 'setRemovedRoads', ids: (e.store.doc.removedRoads ?? []).filter((x: number) => x !== id) }); J.xulosa.push(`${nom} qaytarildi`); }
    else { if (!o) throw new Xato('Bu yoʻl atrof maʼlumotida topilmadi'); const pts = o.pts.map(p => fr.toLocal(p)), ax = clipLine(pts, -R, -R, R, R).sort((x, y) => y.length - x.length)[0] ?? pts, prof = YOL_PROFIL(o.cls), sid = uid('s_'); e.store.dispatch({ type: 'addStreet', id: sid, axis: ax.map(p => fr.toGeo(p)), profile: prof, osm: id }); J.ruxsat.push(sid); J.xulosa.push(`${nom} loyihaga olindi: ${kochaNomi(sid)}, «${profileById(prof).name}» kesimi`); }
  }
}

const ISH: Record<string, (e: any, a: AmalX, q: Qulf, J: Jurnal, baho: Baho) => void> = { sur, qizildan, bur, olcham, devor, pogona, nusxa, bol, korinish, bino_funksiya: binoFunksiya, navbat, dek, birinchi_balandlik: balandlik, yangi_bino: yangiBino, kocha_en: kochaEn, kocha_qism: kochaQism, kocha_sur: kochaSur, kocha_ochir: kochaOchir, atrof_bino: atrofBino, atrof_yol: atrofYol };
/** Binoning oʻlchami, shakli yoki qavatini oʻzgartiradigan amallar */
const SHAKL_AMAL = new Set(['olcham', 'devor', 'pogona', 'bol', 'dek', 'birinchi_balandlik']);
export function bajarObyekt(e: any, a: AmalX, q: Qulf, J: Jurnal, baho: Baho): void { const f = ISH[a.amal]; if (!f) throw new Xato(`«${a.amal}» degan amal yoʻq`); if (SHAKL_AMAL.has(a.amal)) { const k = qulflangan(e.store.doc, q.bino)[0]; if (k) throw qulfXato(k); } f(e, a, q, J, baho); }

/* ---------- qulf: begona narsa oʻzgarmaganini dastur oʻzi tekshiradi ---------- */
const VAQT = new Set(['updated', 'profiles']);
/** Taklif faqat ushlangan obyektga tegadimi. Qaytgani boʻsh boʻlmasa — taklif koʻrsatilmaydi */
export function begona(a: Project, b: Project, q: Qulf, J: Jurnal): string[] {
  const H = holat(a), T = tutilgan(q, H), out: string[] = [], bino = new Set([...q.bino, ...J.yangi, ...J.ruxsat, ...H.binolar.filter(x => x.daha && T.dahalar.some(d => d.nom === x.daha)).map(x => x.id)]), kch = new Set([...q.kocha, ...J.ruxsat]), grp = new Set(T.dahalar.map(d => d.grp).filter(Boolean)), fr = frame(b.origin);
  const farq = <X extends { id: string }>(p: X[] | undefined, r: X[] | undefined, ok: (x: X, yangi: boolean) => boolean, nom: (x: X) => string) => { const m = new Map((p ?? []).map(x => [x.id, x])); for (const x of r ?? []) { const o = m.get(x.id); m.delete(x.id); if (o === x || (o && JSON.stringify(o) === JSON.stringify(x))) continue; if (!ok(x, !o)) out.push(nom(x)); } for (const x of m.values()) if (!ok(x, false)) out.push(`${nom(x)} (yoʻqoldi)`); };
  farq(a.buildings, b.buildings, (x, yangi) => bino.has(x.id) || (yangi && T.dahalar.some(d => ichida(centroid(x.footprint.map(fr.toLocal)), d.ring))), x => binoNomi(x.id));
  farq(a.streets, b.streets, x => kch.has(x.id), x => kochaNomi(x.id)); farq(a.zones, b.zones, x => grp.has(x.id) || T.dahalar.some(d => ichida(fr.toLocal(x.at), d.ring)), () => 'daha belgisi'); farq(a.parcels, b.parcels, x => grp.has(x.id), () => 'yer uchastkasi'); farq(a.garages, b.garages, x => grp.has(x.grp) || J.garaj.includes(x.grp!), () => 'avtoturargoh');
  farq(a.cuts, b.cuts, x => kch.has(x.street), () => 'kesim chizigʻi');
  // yangi kesim faqat yangi id bilan yoki faqat shu koʻcha ishlatadigan boʻlsa
  farq(a.profiles, b.profiles, (x, yangi) => yangi || a.streets.filter(s => s.profile === x.id).every(s => kch.has(s.id)), x => `«${x.name}» kesimi`);
  const royxat = (p: number[] | undefined, r: number[] | undefined, ok: Set<number>, nom: string) => { const P = new Set(p ?? []), R = new Set(r ?? []); if ([...P].some(x => !R.has(x) && !ok.has(x)) || [...R].some(x => !P.has(x) && !ok.has(x))) out.push(nom); };
  royxat(a.keep, b.keep, new Set(q.atrof), 'saqlanadigan binolar'); royxat(a.removed, b.removed, new Set(q.atrof), 'atrofdagi binolar'); royxat(a.removedRoads, b.removedRoads, new Set([...q.yol, ...J.yolRuxsat]), 'atrofdagi yoʻllar');
  const alohida = new Set(['buildings', 'streets', 'zones', 'parcels', 'garages', 'cuts', 'keep', 'keepAt', 'keepRings', 'removed', 'removedAt', 'removedRoads', 'ctxUse', ...VAQT]);
  // Birinchi yoʻl/parsel tahririning hisob belgisi. Obyektlarning oʻzi yuqorida tekshirildi.
  if (!out.length && b.streetGeometry === 2 &&
      (a.streetGeometry === undefined || a.rounds !== b.rounds) &&
      (JSON.stringify(a.streets) !== JSON.stringify(b.streets) || JSON.stringify(a.parcels) !== JSON.stringify(b.parcels))) {
    if (a.streetGeometry === undefined) alohida.add('streetGeometry');
    // Faqat apply() qoʻshgan belgi. Radius, tartib, yoʻnalish va markaz oʻzgarishi taqiqlangan.
    if (a.rounds?.some(r => r.network === undefined) &&
        JSON.stringify(a.rounds.map(r => ({ ...r, network: 1 }))) === JSON.stringify(b.rounds)) {
      alohida.add('rounds');
    }
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!alohida.has(k) && (a as any)[k] !== (b as any)[k] && JSON.stringify((a as any)[k]) !== JSON.stringify((b as any)[k])) out.push(k);
  { const p = a.ctxUse ?? {}, r = b.ctxUse ?? {}, ok = new Set(q.atrof.map(String)); if ([...new Set([...Object.keys(p), ...Object.keys(r)])].some(k => p[k] !== r[k] && !ok.has(k))) out.push('atrofdagi bino vazifasi'); }
  return [...new Set(out)];
}
/** Amal oʻlchamini s marta kichraytirish (moslashda): faqat davomli oʻlchamli amallar */
export function kichrayt(a: AmalX, s: number): AmalX | null {
  const f = (v: number, d = 1) => Math.round(v * s * 10 ** d) / 10 ** d;
  if (a.amal === 'sur' && typeof a.m === 'number') return { ...a, m: f(a.m) }; if (a.amal === 'bur' && typeof a.gradus === 'number') return { ...a, gradus: f(a.gradus) }; if (a.amal === 'devor') return { ...a, m: f(a.m) };
  if (a.amal === 'olcham' && a.tur === 'farq') return { ...a, m: f(a.m) }; if (a.amal === 'kocha_en' && a.tur === 'farq') return { ...a, m: f(a.m, 2) }; if (a.amal === 'kocha_sur' && typeof a.m === 'number') return { ...a, m: f(a.m) }; return null;
}
export type { Variant };
