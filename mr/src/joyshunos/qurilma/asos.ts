/** Joyshunos: telefon va planshet uchun umumiy holat va hisoblar (kuzatuvchi, yurish boshi, sanash joylari, joy qidirish). Ekranlar faqat chizadi. */
import type { LngLat } from '../../core/doc';
import { ctxProject, projectHref } from '../../core/projctx';
import { geocode } from '../../context/geocode';
import { tr, tf } from '../../i18n';
import { h, svgIcon, toast } from '../../ui/dom';
import { izohlar, type Izohlar } from '../../bogshunos/qurilma/izoh';
import { toliqTanla } from '../../ui/telefon/qurilma';
import { ichida, kesma, kocha, quyoshli, tolqin, ufq, ulan, uzunlik, yaqin, type Bino, type Tekis, type Tolqin } from './hisob';
import { boshJoy, manba, type Joy, type Manba, type Nima, type Sanoq } from './manba';
import { gaMatn, IK, meyor, qayerda, YUR, type PQ } from './qism';

export interface Joylik { i: number; x: number; y: number; v: number; nom: string; /** koʻchaning oʻz nomi bor (boʻlmasa nom — oʻrni) */ bor: boolean }
export interface Darvoza { q: Joylik; p: Tekis; U: number[]; m: number; ux: number; uy: number; chap: string; ong: string }
export interface Yozuv { qat: PQ; yil: number; kun: number; soat: number; kx: number; ky: number; daq: number; bx: number; by: number; R: number; loy: 0 | 1 }
export interface Asos {
  M: Manba; J(): Joy; d: Yozuv; tolq(): Tolqin | null; qator(): Bino[]; nuqtaga(x: number, y: number): boolean; quyoshSoat(): number; joylar(): Joylik[]; darvoza(q: Joylik): Darvoza; soat(s: Sanoq): number; koef(): number; nom(x: number, y: number): string; sanoqQosh(s: Sanoq): void; sanoqi(x: number, y: number): Sanoq | null;
  /** joy almashdi yoki yoʻl qoʻshildi */ yangila(n: Nima): void; I: Izohlar; chiqish(): void; toliq(): void; ufq(): Float32Array; jami(s: Sanoq): number; loyihaId: string | null; dispose(): void;
}
/** gap boshidagi harf */
export const bosh = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);
export async function asos(ozgardi: (n: Nima) => void, izohda: () => void): Promise<Asos> {
  const b = await boshJoy(), p = ctxProject(); let tk = '', T: Tolqin | null = null, JL: Joylik[] | null = null, tugadi = false;
  const yil = new Date(), d: Yozuv = { qat: 'issiq', yil: yil.getFullYear(), kun: 81, soat: 15, kx: 0, ky: 0, daq: 15, bx: 0, by: 0, R: 1000, loy: b.loyiha?.blds.length ? 1 : 0 };
  const M = manba(b, n => { yangila(n); if (tugadi) ozgardi(n); }), J = (): Joy => M.J;
  const qator = (): Bino[] => (d.loy ? J().B.concat(J().lo) : J().B), band = (x: number, y: number): boolean => qator().some(q => Math.abs(q.x - x) < 200 && Math.abs(q.y - y) < 200 && ichida(q.r, x, y));
  /** kuzatuvchi bino ichida turmaydi: uchastka markazidan eng yaqin ochiq joyga */
  const kuzQoy = (): void => { const [mx, my] = J().mk; for (let r = 0; r < 200; r += 8) for (let a = 0; a < 8; a++) { const x = mx + r * Math.sin(a * Math.PI / 4), y = my + r * Math.cos(a * Math.PI / 4); if (!band(x, y)) { d.kx = x; d.ky = y; return; } if (!r) break; } d.kx = mx; d.ky = my; };
  function yangila(n: Nima): void { if (n === 'yol' || n === 'bino' || n === 'ah' || n === 'joy') { tk = ''; JL = null; } if (n === 'joy' && (d.bx !== J().mk[0] || d.by !== J().mk[1]) && J().hol.yol === 'kut') { [d.bx, d.by] = J().mk; } if (n === 'bino' || (n === 'joy' && J().hol.bino === 'kut')) kuzQoy(); if (n === 'oqim') JL = null; if (n === 'lst' && J().lst && !J().lst!.T.has(d.yil)) d.yil = J().lst!.yillar.at(-1)!; }
  [d.bx, d.by] = J().mk; kuzQoy();
  const jami = (s: Sanoq): number => Object.values(s.n).reduce((a, q) => a + q[0] + q[1], 0), soat = (s: Sanoq): number => jami(s) / Math.max(1 / 6, s.daq) * 60;
  const nom = (x: number, y: number): string => { let e = 24, o = ''; for (const r of J().R) { if (!r.nom) continue; for (let i = 2; i < r.p.length; i += 2) { const q = kesma(x, y, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]); if (q < e) { e = q; o = r.nom; } } } return o; };
  const kuch = (x: number, y: number): number => { const q = J(), u = q.T && ulan(q.T.N, x, y, 60); return u && q.oqim ? q.oqim[u.i] : 0; };
  function joylar(): Joylik[] {
    if (JL) return JL; const q = J(); if (!q.oqim && q.T) M.oqimOl(); if (!q.T || !q.oqim) return []; const N = q.T.N, o: Joylik[] = [];
    const L = N.segs.map((g, i) => ({ i, x: (N.xy[g[0]][0] + N.xy[g[1]][0]) / 2, y: (N.xy[g[0]][1] + N.xy[g[1]][1]) / 2, v: q.oqim![i] })).filter(z => z.v > 0 && Math.hypot(z.x, z.y) < 1600).sort((a, b_) => b_.v - a.v);
    for (const z of L) { if (o.length === 3) break; if (o.every(r => Math.hypot(r.x - z.x, r.y - z.y) > 500)) { const m = nom(z.x, z.y); o.push({ ...z, nom: m || qayerda(z.x - q.mk[0], z.y - q.mk[1]), bor: !!m }); } } return JL = o;
  }
  function darvoza(q: Joylik): Darvoza {
    const k = kocha(J().T!.N, q.i, q.x, q.y, 140); let P = k.p, o = k.o * 2, i0 = Math.max(0, o - 2), i1 = Math.min(P.length - 2, o + 2), ux = P[i1] - P[i0], uy = P[i1 + 1] - P[i0 + 1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    if (ux < 0) { const r: Tekis = []; for (let i = P.length - 2; i >= 0; i -= 2) r.push(P[i], P[i + 1]); P = r; o = P.length - 2 - o; ux = -ux; uy = -uy; i0 = i1 = 0; } const U = [0]; for (let i = 2; i < P.length; i += 2) U.push(U[U.length - 1] + Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]));
    const a = Math.atan2(ux, uy) * 180 / Math.PI; return { q, p: P, U, m: U[o / 2], ux, uy, chap: bosh(gaMatn(a + 180)), ong: bosh(gaMatn(a)) };
  }
  const bshq = J, I = izohlar({ site: () => ({ origin: bshq().c, name: bshq().nom, boundary: [[-3e4, -3e4], [3e4, -3e4], [3e4, 3e4], [-3e4, 3e4]] }), loyiha: () => (b.loyiha ? { id: b.loyiha.id, origin: b.loyiha.origin } : null), chiqish: () => { location.href = p ? projectHref(p) : './'; } }, izohda);
  tugadi = true;
  return {
    M, J, d, qator, yangila, I, soat, jami, nom, joylar, darvoza, loyihaId: b.loyiha?.id ?? null, dispose: () => { M.dispose(); I.dispose(); },
    tolq: () => { const q = J(), k = `${d.bx.toFixed(1)},${d.by.toFixed(1)},${d.loy},${q.T?.yangi.length ?? 0}`; if (k !== tk) { tk = k; T = q.T ? tolqin(q.T, q.B.concat(q.lo, q.qosh), q.A, d.bx, d.by, 26 * YUR) : null; } return T; },
    nuqtaga: (x, y) => { if (band(x, y)) return false; d.kx = x; d.ky = y; return true; }, ufq: () => ufq(d.kx, d.ky, qator()), quyoshSoat: () => quyoshli(J().Q, ufq(d.kx, d.ky, qator()), d.kun).s,
    koef: () => { let a = 0, k = 0; for (const s of M.sanoq()) { const v = kuch(s.x, s.y); if (v > 0) { a += soat(s); k += v; } } return k ? a / k : 0; },
    sanoqQosh: s => M.sanoqYoz([...M.sanoq().filter(q => Math.hypot(q.x - s.x, q.y - s.y) > 30), s]), sanoqi: (x, y) => M.sanoq().find(s => Math.hypot(s.x - x, s.y - y) <= 30) ?? null,
    chiqish: () => { location.href = p ? projectHref(p) : './'; }, toliq: () => { toliqTanla(true); location.reload(); },
  };
}
/** eng yaqin xizmat: [masofa m, meʼyorga mosmi] */
export function xizmat(T: Tolqin | null, k: string): { q: NonNullable<ReturnType<typeof yaqin>>; mos: boolean } | null { const q = yaqin(T, k); return q ? { q, mos: q.d <= meyor(k) } : null; }
export const yolUzun = (L: Tekis[]): number => L.reduce((a, p) => a + uzunlik(p), 0);

/** Boshqa joyga oʻtish: qidiruv, «Shu yerdaman» va loyiha uchastkasi */
export function joyTanlov(A: Asos, yop: () => void): HTMLElement[] {
  const kr = h('input', { class: 'tel-kirit', id: 'joyQid', type: 'search', enterkeyhint: 'search', autocomplete: 'off', placeholder: tr('Manzil yoki koordinata'), 'aria-label': tr('Manzil yoki koordinata') }) as HTMLInputElement, ro = h('div', { id: 'joyNat' }); let n = 0, kut = 0;
  const bor = (c: LngLat, nom: string): void => { yop(); A.M.kochir(c, nom); }, izla = async (): Promise<void> => { const q = kr.value.trim(), my = ++n; if (q.length < 3) { ro.replaceChildren(); return; } const L = await geocode(q, A.J().c).catch(() => null); if (my !== n) return; ro.replaceChildren(...(L?.length ? L.slice(0, 6).map(x => h('button', { type: 'button', class: 'tel-qt', onclick: () => bor(x.at, x.name) }, svgIcon(IK.joy), h('span', { class: 'm' }, h('b', {}, x.name), x.detail ? h('small', {}, x.detail) : null))) : [h('p', { class: 'tel-nt' }, tr(L ? 'Hech narsa topilmadi' : 'Internet yoʻq'))])); };
  kr.oninput = () => { window.clearTimeout(kut); kut = window.setTimeout(() => void izla(), 420); }; kr.onkeydown = e => { if (e.key === 'Enter') { window.clearTimeout(kut); void izla(); } };
  const qr = (t: string, ik: string, id: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: fn }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, tr(t))));
  return [h('div', { class: 'tel-sr' }, h('h2', {}, tr('Qayerni koʻramiz?'))), kr, ro, qr('Shu yerdaman', IK.joy, 'joyGps', () => { if (!navigator.geolocation) { toast(tr('Joylashuv aniqlanmadi')); return; } navigator.geolocation.getCurrentPosition(g => bor([g.coords.longitude, g.coords.latitude], ''), () => toast(tr('Joylashuvga ruxsat berilmadi')), { enableHighAccuracy: true, timeout: 12000 }); })];
}
/** pasportning qisqa matni: messenjerga yuborish uchun */
export async function matnUlash(sarlavha: string, matn: string): Promise<void> { if (navigator.share) { try { await navigator.share({ title: sarlavha, text: matn }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } } try { await navigator.clipboard.writeText(matn); toast(tr('Nusxa olindi')); } catch { toast(tf('${n} ulashilmadi', { n: sarlavha })); } }
