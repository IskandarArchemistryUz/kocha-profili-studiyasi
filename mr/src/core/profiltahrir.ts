/**
 * Koʻcha profilini joyida tahrirlash: sof amallar (22.12.2026, egasi: «koʻchani oʻzini bosib, oʻsha joyda profil ochilsa — plus-minus
 * qilib ayirib yoki razmerini oʻzgartirib, funksiya qoʻshib»). Birlik — Koʻchasoz zonalari: [tur, eni (m), jihozlari].
 * Har amal yangi roʻyxat qaytaradi, kirish roʻyxati oʻzgarmaydi. `sim` — ikki tomon birga: chapdagi zona oʻzgarsa, oʻngdagi juftisi ham.
 */
import { CATS, type Cat } from './profiles';

export type Zona = [string, number, Record<string, boolean>];

/** «−» va «+» qadami, m. Meʼyordagi kengliklar (2,25 · 3,25 · 3,75) shu qadamga tushadi */
export const QADAM = 0.25;
/** Tahrirda eng kichik eni, m (meʼyor emas: meʼyorni zonaMeyor va checkProfile aytadi) */
const KAM: Record<string, number> = { piy: 1, yash: 0.5, velo: 1, park: 2, qat: 2.5, bus: 3, tram: 2.75, med: 0.5, ariq: 0.5, front: 0.5, mebel: 0.5, kanal: 2 };
/** Yangi zona eni, m (yoʻl boʻlagi — qoʻshnisining eni bilan) */
const YANGI: Record<string, number> = { piy: 2.25, yash: 2, velo: 1.5, park: 2.5, qat: 3.5, bus: 3.75, tram: 3.25, med: 2, ariq: 1, front: 1, mebel: 0.75, kanal: 6 };
/** Eni standart boʻlgan turlar: keng zona shunga almashtirilsa, ortigʻi avvalgi turida qoladi */
const TOR = new Set(['velo', 'park', 'qat', 'bus', 'tram']);
const YOL = new Set(['qat', 'bus', 'tram']);
/** Daraxt sigʻadigan eng kichik yashil tasma, m (Master reja profilidan Koʻchasozga oʻtishdagi qoida bilan bir xil) */
const DARAXT: Record<string, number> = { yash: 1.5, med: 2 };

const r2 = (v: number): number => Math.round(v * 100) / 100;
const nus = (z: Zona[]): Zona[] => z.map(e => [e[0], e[1], { ...e[2] }]);
const kam = (e: Zona): number => Math.min(e[1], KAM[e[0]] ?? 0.5);

export const jami = (z: Zona[]): number => r2(z.reduce((a, e) => a + e[1], 0));
/** Koʻzgu tartibida ikki tomon turlari bir xilmi */
export const turSimmetrik = (z: Zona[]): boolean => z.every((e, i) => e[0] === z[z.length - 1 - i][0]);
/** Turlari ham, eni ham koʻzgudagidek */
export const simmetrik = (z: Zona[]): boolean => turSimmetrik(z) && z.every((e, i) => Math.abs(e[1] - z[z.length - 1 - i][1]) < 0.011);
/** Zonaning narigi tomondagi jufti; oʻrtadagi zonada yoki sim oʻchiq boʻlsa — −1 */
export const jufti = (z: Zona[], i: number, sim: boolean): number => { const j = z.length - 1 - i; return sim && turSimmetrik(z) && j !== i ? j : -1; };

/** Jihozlar: yangi zonada — Koʻchasozdagi andoza */
export function jihoz(tur: string, w: number): Record<string, boolean> {
  switch (tur) {
    case 'yash': return { daraxt: w >= DARAXT.yash };
    case 'med': return { daraxt: w >= DARAXT.med, fonar: true };
    case 'park': return { mashina: true };
    case 'tram': return { tayanch: true };
    case 'mebel': return { fonar: true };
    default: return {};
  }
}
/** Eni oʻzgarganda daraxt: tasma sigʻadigan boʻlsa — chiqadi, torayib ketsa — yoʻqoladi */
function qoy(e: Zona, w: number): void {
  const d = DARAXT[e[0]], avval = e[1]; e[1] = r2(w);
  if (d && avval < d && w >= d) e[2].daraxt = true; else if (d && avval >= d && w < d) e[2].daraxt = false;
}

/** Zona enini berish (juftiga ham) */
export function eni(z: Zona[], i: number, w: number, sim: boolean): Zona[] {
  if (!z[i] || !Number.isFinite(w)) return z;
  const E = nus(z), v = Math.min(60, Math.max(KAM[E[i][0]] ?? 0.5, w)), j = jufti(z, i, sim);
  qoy(E[i], v); if (j >= 0) qoy(E[j], v);
  return E;
}
/** «−» / «+»: keyingi qadamga (5,7 → 5,75; 5,75 → 6,0) */
export function qadam(z: Zona[], i: number, yon: 1 | -1, sim: boolean): Zona[] {
  if (!z[i]) return z;
  const w = z[i][1], k = w / QADAM, v = yon > 0 ? (Math.floor(k + 1e-6) + 1) * QADAM : (Math.ceil(k - 1e-6) - 1) * QADAM;
  return eni(z, i, v, sim);
}
/**
 * Ichki chegara (i | i+1) surilishi: umumiy kenglik saqlanadi, biri kengaysa — qoʻshnisi torayadi. d > 0 — oʻngga.
 * Simmetriyada koʻzgudagi chegara ham suriladi; oʻrtadagi zona ikki tomondan oladi yoki beradi; oʻrta chiziqning oʻzi qoʻzgʻalmaydi.
 */
export function chegara(z: Zona[], i: number, d: number, sim: boolean, q = QADAM): Zona[] {
  const n = z.length; if (i < 0 || i >= n - 1) return z;
  const ikki = sim && turSimmetrik(z), j = n - 2 - i; if (ikki && i === j) return z;
  const orta = ikki ? (j === i + 1 ? i + 1 : j + 1 === i ? i : -1) : -1;   // ikkala chegaraga ham tegib turgan oʻrta zona
  const a = z[i], b = z[i + 1], ka = i === orta ? 2 : 1, kb = i + 1 === orta ? 2 : 1;
  // qadam — chetki (oʻrta boʻlmagan) zona eniga: chap yarimda a, oʻng yarimda b
  const bosh = ka === 2 ? b : a, yon = ka === 2 ? -1 : 1;
  let t = (Math.round((bosh[1] + yon * d) / q) * q - bosh[1]) * yon;
  t = Math.max(-(a[1] - kam(a)) / ka, Math.min((b[1] - kam(b)) / kb, t));
  if (Math.abs(t) < 0.004) return z;
  const E = nus(z);
  qoy(E[i], a[1] + t * ka); qoy(E[i + 1], b[1] - t * kb);
  if (ikki) { if (i !== orta) qoy(E[j + 1], E[i][1]); if (i + 1 !== orta) qoy(E[j], E[i + 1][1]); }
  return E;
}
/** Tashqi chet (qizil chiziq): yon −1 — chap, 1 — oʻng; d > 0 — koʻcha kengayadi */
export function chet(z: Zona[], yon: 1 | -1, d: number, sim: boolean, q = QADAM): Zona[] {
  if (!z.length) return z; const i = yon < 0 ? 0 : z.length - 1;
  return eni(z, i, Math.round((z[i][1] + d) / q) * q, sim);
}

export function olib(z: Zona[], i: number, sim: boolean): Zona[] {
  if (!z[i]) return z; const j = jufti(z, i, sim), E = nus(z).filter((_, k) => k !== i && k !== j);
  return E.length ? E : z;
}
/** Joyini almashtirish: yon −1 — chapga, 1 — oʻngga. Simmetriyada oʻrta chiziqdan oʻtmaydi */
export function sur(z: Zona[], i: number, yon: 1 | -1, sim: boolean): { z: Zona[]; i: number } {
  const n = z.length, k = i + yon; if (!z[i] || !z[k]) return { z, i };
  const j = jufti(z, i, sim), E = nus(z);
  if (sim && turSimmetrik(z)) { if (j < 0 || k === j || k === n - 1 - k) return { z, i }; const m = n - 1 - k; [E[j], E[m]] = [E[m], E[j]]; }
  [E[i], E[k]] = [E[k], E[i]];
  return { z: E, i: k };
}
/** Turini almashtirish. Keng tasma velo, turargoh yoki yoʻl boʻlagiga almashsa — ortigʻi avvalgi turida qoladi, umumiy kenglik saqlanadi */
export function almashtir(z: Zona[], i: number, tur: string, sim: boolean): { z: Zona[]; i: number } {
  if (!z[i] || z[i][0] === tur) return { z, i };
  const j = jufti(z, i, sim), out: Zona[] = []; let yangi = i;
  z.forEach((e, k) => {
    if (k !== i && k !== j) { out.push([e[0], e[1], { ...e[2] }]); return; }
    const w = YANGI[tur] ?? 2, qol = r2(e[1] - w), bol = TOR.has(tur) && !TOR.has(e[0]) && qol >= (KAM[e[0]] ?? 0.5);
    const y: Zona = bol ? [tur, w, jihoz(tur, w)] : [tur, Math.max(KAM[tur] ?? 0.5, e[1]), jihoz(tur, e[1])], q: Zona = [e[0], qol, { ...e[2], ...(DARAXT[e[0]] ? { daraxt: qol >= DARAXT[e[0]] && e[2].daraxt !== false } : {}) }];
    // yangi zona yoʻlga yaqin tomonga tushadi
    const chapda = k < (z.length - 1) / 2; if (!bol) out.push(y); else if (chapda) out.push(q, y); else out.push(y, q);
    if (k === i) yangi = out.indexOf(y);
  });
  return { z: out, i: yangi };
}

/** Yangi zona qayerga tushadi: p — shu indeksdan oldin (simmetriyada ikkita); keng — yangi zona emas, shu zona kengayadi */
export interface Joy { p: number[]; keng?: number }
/**
 * Joyni topish: har turning koʻchadagi oʻz oʻrni bor (chetdan oʻrtaga): piyoda · ariq · yashil · velo · turargoh · avtobus · harakat · tramvay · ajratuvchi.
 * Oʻsha yerda xuddi shunday zona turgan boʻlsa — tanlangan zonaning yoniga (oʻrta tomoniga); tanlangani ham shu turda boʻlsa — oʻzi kengayadi.
 */
export function joy(z: Zona[], tur: string, tan: number, sim: boolean): Joy {
  const n = z.length, ikki = sim && turSimmetrik(z), T = z.map(e => e[0]);
  const y0 = T.findIndex(t => YOL.has(t)), y1 = T.length - 1 - [...T].reverse().findIndex(t => YOL.has(t)), yol = y0 >= 0;
  const chapda = tan >= 0 ? tan < n / 2 : false;
  /** yoʻl chetidan boshlab `otib` turlarini oʻtkazib yuborish; qaytgan son — kiritish indeksi */
  const tash = (yon: -1 | 1, otib: string[]): number => { if (!yol) return yon < 0 ? Math.floor(n / 2) : Math.ceil(n / 2); let p = yon < 0 ? y0 : y1 + 1; while (yon < 0 ? p > 0 && otib.includes(T[p - 1]) : p < n && otib.includes(T[p])) p += yon; return p; };
  const orta = (): number[] => (n % 2 ? [Math.floor(n / 2), Math.floor(n / 2) + 1] : [n / 2, n / 2]);
  let L: number, R: number;
  switch (tur) {
    case 'qat': { const a = T.indexOf('qat'), b = T.lastIndexOf('qat'); if (a >= 0) { L = a; R = b + 1; } else { L = tash(-1, []); R = tash(1, []); } break; }
    case 'bus': case 'park': L = tash(-1, []); R = tash(1, []); break;
    case 'velo': L = tash(-1, ['park', 'med']); R = tash(1, ['park', 'med']); break;
    case 'yash': case 'mebel': L = tash(-1, ['park', 'med', 'velo']); R = tash(1, ['park', 'med', 'velo']); break;
    case 'ariq': { let a = 0, b = n; while (a < n && (T[a] === 'front' || T[a] === 'piy')) a++; while (b > 0 && (T[b - 1] === 'front' || T[b - 1] === 'piy')) b--; L = Math.min(a, Math.floor(n / 2)); R = Math.max(b, Math.ceil(n / 2)); break; }
    case 'tram': [L, R] = orta(); break;
    case 'med': case 'kanal': { const c = orta(); if (n % 2 && T[(n - 1) / 2] === tur) { L = tash(-1, []); R = tash(1, []); break; } if (n % 2 && !ikki) { L = R = yol ? orYol(T, y0, y1) : c[1]; } else [L, R] = c; break; }
    default: L = 0; R = n;   // piyoda, fasad oldi — chetda
  }
  const tegadi = (p: number): boolean => !YOL.has(tur) && (T[p - 1] === tur || T[p] === tur);
  if (tegadi(L) || tegadi(R)) {
    const i = tan >= 0 && tan < n ? tan : Math.floor((n - 1) / 2), m = n - 1 - i;
    if (ikki) { const a = Math.min(i, m); L = a + (a === m ? 0 : 1); R = n - L; if (L > R) [L, R] = [R, L]; } else L = R = i < n / 2 ? i + 1 : i;
    if (tegadi(L)) return { p: [], keng: T[i] === tur ? i : T[L - 1] === tur ? L - 1 : L };
  }
  if (ikki) return { p: L === R && tur !== 'tram' && tur !== 'qat' ? [L] : [L, R] };
  return { p: [L === R ? L : chapda ? L : R] };
}
/** Yoʻnalishlar chegarasi: harakat boʻlaklarining oʻrtasi */
function orYol(T: string[], a: number, b: number): number { const q = T.map((t, i) => (t === 'qat' && i >= a && i <= b ? i : -1)).filter(i => i >= 0); return q.length ? q[Math.ceil(q.length / 2) - 1] + 1 : Math.ceil((a + b + 1) / 2); }

/** Zona qoʻshish; i — yangi zonaning oʻrni (tanlash uchun), yangi — barcha yangi zonalar oʻrni */
export function qosh(z: Zona[], tur: string, tan: number, sim: boolean): { z: Zona[]; i: number; yangi: number[] } {
  const { p, keng } = joy(z, tur, tan, sim); if (keng != null) return { z: eni(z, keng, z[keng][1] + 2 * QADAM, sim), i: keng, yangi: [] };
  const E = nus(z), qoshni = tur === 'qat' ? z.find(e => e[0] === 'qat')?.[1] : undefined, w = qoshni ?? YANGI[tur] ?? 2;
  const yangi: number[] = [];
  p.forEach((at, k) => { E.splice(at + k, 0, [tur, w, jihoz(tur, w)]); yangi.push(at + k); });
  const i = yangi.length > 1 && tan >= z.length / 2 ? yangi[1] : yangi[0];
  return { z: E, i, yangi };
}

export interface Chek { kam?: number; kop?: number }
/** Zonaning meʼyori (ShNQ 2.07.01-23, 20-jadval va 404-band: core/profiles CATS bilan bitta manba) */
export function zonaMeyor(cat: Cat, tur: string): Chek {
  const n = CATS[cat];
  if (tur === 'qat' && n.lane) return { kam: n.lane[0], kop: n.lane[1] };
  if (tur === 'piy' && n.walk) return { kam: n.walk };
  if (tur === 'velo') return { kam: 1 };
  return {};
}
/** Meʼyordan chetdagi zonalar. Yonma-yon piyoda hududi, fasad oldi va texnik polosa bitta trotuar boʻlib oʻlchanadi */
export function zonaXato(cat: Cat, z: Zona[]): boolean[] {
  const TR = new Set(['piy', 'front', 'mebel']);
  return z.map((e, i) => {
    const m = zonaMeyor(cat, e[0]); let w = e[1];
    if (e[0] === 'piy') { for (let k = i - 1; k >= 0 && TR.has(z[k][0]); k--) w += z[k][1]; for (let k = i + 1; k < z.length && TR.has(z[k][0]); k++) w += z[k][1]; }
    return (m.kam != null && w < m.kam - 1e-6) || (m.kop != null && w > m.kop + 1e-6);
  });
}
