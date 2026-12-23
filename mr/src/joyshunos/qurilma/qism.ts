/** Joyshunos qismlari: grafik — bir vaqtda boshqaruv (barmoq yurgan joy xaritada yonadi), osmon — quyoshni ushlab soat va kunni tanlash, qatlamlar matni. */
import { h, svgIcon } from '../../ui/dom';
import { onTheme } from '../../ui/theme';
import { sokin } from '../../ui/kolba';
import { getLang, tr, tf } from '../../i18n';
import { IK as IK0, yur } from '../../ui/telefon/qism';
import { IK as IKB } from '../../bogshunos/qurilma/umumiy';
import { tebran } from '../../ui/telefon/barmoq';
import { fmt } from '../../bogshunos/qurilma/chizma';
import { kunOy, OYLAR } from '../../bogshunos/qurilma/tasma';
import { svcDef, type Svc } from '../../core/services';
import { aholiSon, chek, oyKun, qiy, quyoshli, soatM, type Quyosh } from './hisob';
import { ISR, NRX, SVR } from './chizma';
import type { Hol, Joy } from './manba';

export const IK = {
  ...IK0, ulash: IKB.ulash, orqaga: IKB.orqaga, qalam: IKB.qalam, barmoq: IKB.barmoq, ochir: IKB.ochir,
  joy: '<path d="M12 21c4.6-5 6.8-8.6 6.8-11.4A6.8 6.8 0 0 0 5.2 9.6C5.2 12.4 7.4 16 12 21z"/><circle cx="12" cy="9.6" r="2.4"/>', hisobot: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  issiq: '<path d="M10 13.5V5a2.2 2.2 0 0 1 4.4 0v8.5a4.2 4.2 0 1 1-4.4 0zM12.2 9v7"/>', relyef: '<path d="M3 19l6-10 4 6 2.5-3.5L21 19z"/>', shamol: '<path d="M3 9h11a2.6 2.6 0 1 0-2.6-2.6M3 13h15.4a2.6 2.6 0 1 1-2.6 2.6M3 17h7.4a2 2 0 1 1-2 2"/>', shovqin: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.600 7.600 0 0 1 0 11"/>',
  narx: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.300" cy="8.300" r="1.300"/>', bekat: '<path d="M6 4h12v13H6zM6 11h12M8.500 17v2.500M15.500 17v2.500M9 14.200h.010M15 14.200h.010"/>', metro: '<circle cx="12" cy="12" r="8.500"/><path d="M8 16V8.500l4 5 4-5V16"/>', maktab: '<path d="M3 9l9-4 9 4-9 4zM7 11v5c2.800 2 7.200 2 10 0v-5"/>', savdo: '<path d="M5 9h14l-1 11H6zM9 9V7.500a3 3 0 0 1 6 0V9"/>',
  mtm: '<circle cx="12" cy="8" r="4"/><path d="M12 12v9M8 16l4-2 4 2"/>', dorixona: '<path d="M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z"/>', poliklinika: '<path d="M4 20V6h16v14M12 9v6M9 12h6M3 20h18"/>', yurish: '<circle cx="13" cy="4.500" r="1.800"/><path d="M9 21l2.500-6 3 2.500V21M11.500 15l1-6-3.500 2-.500 3M12.500 9l2.500 2.500 3 .5"/>', velo: '<circle cx="6" cy="16" r="3.600"/><circle cx="18" cy="16" r="3.600"/><path d="M6 16l4-7h5l3 7M10 9l4 7M15 9l-1-3h2.500"/>', strelka: '<path d="M4 12h15M13 6l6 6-6 6"/>',
};
export { fmt };

/* ---------- oʻzi oʻlchanadigan kanvas ---------- */
type Rang = (n: string) => string;
interface Taxta { q(): void; ol(): [number, number]; dispose(): void }
export function taxta(el: HTMLElement, chiz: (c: CanvasRenderingContext2D, w: number, b: number, r: Rang) => void): Taxta {
  const cv = h('canvas', { 'aria-hidden': 'true' }) as HTMLCanvasElement, c = cv.getContext('2d')!; let w = 0, b = 0; el.prepend(cv);
  const q = (): void => { if (!w || !el.isConnected) return; const d = Math.min(3, (devicePixelRatio || 1) * 1.25), W = Math.round(w * d), B = Math.round(b * d), st = getComputedStyle(el); if (cv.width !== W || cv.height !== B) { cv.width = W; cv.height = B; } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, b); chiz(c, w, b, n => st.getPropertyValue(n).trim() || '#888'); };
  const ro = new ResizeObserver(() => { w = el.clientWidth; b = el.clientHeight; q(); }); ro.observe(el); const mav = onTheme(() => { if (el.isConnected) requestAnimationFrame(q); else { mav(); ro.disconnect(); } }); void document.fonts?.ready.then(q);
  return { q, ol: () => [w, b], dispose: () => { mav(); ro.disconnect(); } };
}
/** bosilgan joy bilan surish (px, elementga nisbatan); ichidagi surish tashqariga chiqmaydi */
export function ushla(el: HTMLElement, o: { bos?(x: number, y: number): void; sur(x: number, y: number): void; qoy(x: number, y: number, surildi: boolean): void }): void {
  let id = -1, x0 = 0, y0 = 0, s = false; const p = (e: PointerEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('pointerdown', e => { if (id >= 0 || e.button > 0) return; e.stopPropagation(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; s = false; try { el.setPointerCapture(id); } catch { /* */ } o.bos?.(...p(e)); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!s && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return; s = true; o.sur(...p(e)); });
  const t = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; o.qoy(...p(e), s); }; el.addEventListener('pointerup', t); el.addEventListener('pointercancel', t);
}
const ton = '500 11.5px Archivo,Arial,sans-serif';

/* ---------- grafik ---------- */
export interface GO { tur: 'ustun' | 'maydon'; n: number; f(i: number): number; /** 0 chizigʻi */ asos?: number; v?: number; oq?: [number, string][]; belgi?: [number, string][]; /** meʼyor chizigʻi */ me?: number; otgan?: boolean; /** uchastka oraligʻi */ soha?: [number, number]; eng?: number; jim?: boolean; tik?: number; nom: string; id?: string; matn?(i: number): string; ozgar?(i: number, oxirgi: boolean): void }
export interface Grafik { el: HTMLElement; bor(q: number, ms?: number): void; jim(q: number): void; v(): number; yangi(f?: Partial<GO>): void; tox(): void }
export function grafik(o: GO): Grafik {
  const el = h('div', { class: 'jgr', ...(o.jim ? { 'aria-hidden': 'true' } : { role: 'slider', tabindex: '0', 'aria-label': o.nom, 'aria-valuemin': '0', 'aria-valuemax': String(o.n - 1), ...(o.id ? { id: o.id } : {}) }) }), ich = o.belgi ? h('div', { class: 'jgb' }) : null;
  let v = o.v ?? 0, F: number[] = [], mn = 0, mk = 1, ock = o.jim ? 1 : 0, tox: (() => void) | null = null, E: HTMLElement[] = [], es = -1;
  const ol = (): void => { F = []; mn = 1e9; mk = -1e9; for (let i = 0; i < o.n; i++) { const q = o.f(i); F.push(q); mn = Math.min(mn, q); mk = Math.max(mk, q); } for (const q of [o.asos, o.me]) if (q !== undefined) { mn = Math.min(mn, q); mk = Math.max(mk, q); } if (o.eng) mk = Math.max(mk, o.eng); const d = (mk - mn) * .08 || 1; if (o.asos === undefined || mn < o.asos) mn -= d; mk += d; }; ol();
  const PL = 10, PB = o.oq ? 18 : 4, PT = o.belgi ? 30 : 6, us = o.tur === 'ustun', X = (i: number, w: number): number => (us ? PL + (i + .5) * (w - 2 * PL) / o.n : PL + i * (w - 2 * PL) / Math.max(1, o.n - 1)), Y = (q: number, b: number): number => b - PB - (q - mn) / (mk - mn) * (b - PB - PT);
  const qv = (t: number): number => { const i = chek(Math.floor(t), 0, Math.max(0, o.n - 2)), k = t - i; return F[i] * (1 - k) + (F[i + 1] ?? F[i]) * k; };
  const T = taxta(el, (c, w, b, R) => {
    const r = R('--bz'), s = R('--ink'), xo = R('--faint'), e = ock, y0 = Y(o.asos ?? mn, b), soya = (): void => { c.beginPath(); c.moveTo(X(0, w), y0); F.forEach((q, i) => c.lineTo(X(i, w), y0 + (Y(q, b) - y0) * e)); c.lineTo(X(o.n - 1, w), y0); c.closePath(); };
    if (us) { const en = Math.max(2, Math.min(20, (w - 2 * PL) / o.n - 3)); F.forEach((q, i) => { const y = y0 + (Y(q, b) - y0) * chek(e * 1.6 - i / o.n * .6, 0, 1), t = Math.round(v) === i && !o.jim; c.fillStyle = t ? r : xo; c.globalAlpha = t ? 1 : .55; c.fillRect(X(i, w) - en / 2, Math.min(y, y0), en, Math.max(1.5, Math.abs(y - y0))); }); c.globalAlpha = 1; }
    else {
      soya(); c.fillStyle = xo; c.globalAlpha = .16; c.fill(); if (o.otgan) { c.save(); c.beginPath(); c.rect(0, 0, X(v, w), b); c.clip(); soya(); c.fillStyle = r; c.globalAlpha = .26; c.fill(); c.restore(); } c.globalAlpha = 1;
      c.beginPath(); F.forEach((q, i) => { const y = y0 + (Y(q, b) - y0) * e; if (i) c.lineTo(X(i, w), y); else c.moveTo(X(i, w), y); }); c.strokeStyle = s; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke(); if (o.soha) { c.fillStyle = r; c.globalAlpha = .5; c.fillRect(X(o.soha[0], w), y0 - 2.5, X(o.soha[1], w) - X(o.soha[0], w), 2.5); c.globalAlpha = 1; }
    }
    if (o.asos !== undefined) { c.beginPath(); c.moveTo(PL, y0 + .5); c.lineTo(w - PL, y0 + .5); c.strokeStyle = R('--hairline'); c.lineWidth = 1; c.stroke(); }
    if (o.me !== undefined && !o.jim) { const y = Math.round(Y(o.me, b)) + .5; c.beginPath(); c.setLineDash([4, 3]); c.moveTo(PL, y); c.lineTo(w - PL, y); c.strokeStyle = s; c.globalAlpha = .55; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1; c.setLineDash([]); }
    if (o.oq) { c.font = ton; c.fillStyle = R('--muted'); c.textBaseline = 'alphabetic'; for (const q of o.oq) { const x = X(q[0], w), t = x < 24 ? -1 : x > w - 24 ? 1 : 0; c.textAlign = t < 0 ? 'left' : t ? 'right' : 'center'; c.fillText(q[1], t < 0 ? PL : t ? w - PL : x, b - 3); } }
    if (o.jim || us) return; const x = X(v, w); c.beginPath(); c.moveTo(x, PT - 4); c.lineTo(x, b - PB); c.strokeStyle = r; c.lineWidth = 1.5; c.stroke(); c.beginPath(); c.arc(x, Y(qv(v), b), 6, 0, 7); c.fillStyle = r; c.fill(); c.lineWidth = 2.5; c.strokeStyle = R('--surface'); c.stroke();
  });
  /** yonma-yon tushgan belgilar bir-birini itaradi: oraliq kamida 25 px */
  const tarqat = (): void => { const w = el.clientWidth; if (!ich || !w) return; const Q = (o.belgi ?? []).map((b, i) => ({ x: X(b[0], w), i })).sort((a, b) => a.x - b.x); for (let t = 0; t < 12; t++) for (let i = 1; i < Q.length; i++) { const d = 25 - (Q[i].x - Q[i - 1].x); if (d > 0) { Q[i - 1].x -= d / 2; Q[i].x += d / 2; } } for (const q of Q) E[q.i].style.left = `${chek(q.x, 14, w - 14)}px`; };
  const yon = (): void => E.forEach((e, i) => e.classList.toggle('yetdi', o.belgi![i][0] <= v + .01)), belgilar = (): void => { if (!ich) return; E = (o.belgi ?? []).map(b => h('span', {}, svgIcon(b[1]))); ich.replaceChildren(...E); tarqat(); yon(); };
  if (ich) { el.append(ich); belgilar(); new ResizeObserver(tarqat).observe(el); }
  const aria = (): void => { if (o.jim) return; el.setAttribute('aria-valuenow', String(Math.round(v))); if (o.matn) el.setAttribute('aria-valuetext', o.matn(v)); }; aria();
  const qoy = (q: number, ox: boolean, jim = false): void => { v = chek(q, 0, o.n - 1); if (us) v = Math.round(v); T.q(); yon(); aria(); if (!jim) o.ozgar?.(v, ox); }, toxta = (): void => { tox?.(); tox = null; };
  if (!o.jim) {
    const bar = (x: number): void => { const w = T.ol()[0]; qoy((x - PL) / (w - 2 * PL) * (us ? o.n : o.n - 1) - (us ? .5 : 0), false); const i = Math.round(v / (o.tik ?? 1)); if (i !== es) { if (es >= 0) tebran(3); es = i; } };
    ushla(el, { bos: x => { toxta(); es = -1; bar(x); }, sur: x => bar(x), qoy: () => qoy(v, true) });
    el.addEventListener('keydown', e => { const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); toxta(); qoy(Math.round(v) + d, true); } }); yur(620, t => { ock = t; T.q(); });
  }
  return { el, tox: toxta, v: () => v, jim: q => { toxta(); qoy(q, true, true); }, yangi: f => { if (f) Object.assign(o, f); el.setAttribute('aria-valuemax', String(o.n - 1)); ol(); belgilar(); qoy(v, true, true); }, bor: (q, ms = 0) => { toxta(); if (!ms || sokin()) { qoy(q, true); return; } const a = v; tox = yur(ms, t => qoy(a + (q - a) * t, false), () => { tox = null; qoy(q, true); }); } };
}

/* ---------- osmon ---------- */
/** Janubga qarab turgan odam koʻzidan. Uch yoy — dekabr, mart, iyun; pastda haqiqiy binolar ufqi. Quyosh yonga surilsa soat, tepaga surilsa kun oʻzgaradi. */
export const UCH: [number, string][] = [[356, 'dekabr'], [81, 'mart'], [173, 'iyun']];
export function osmonga(Q: Quyosh, az: number, bal: number): { kun: number; soat: number; tort: boolean } { const z = Q.osmon(180 + chek(az - 180, -122, 122), Math.max(.2, bal)); let yq: number | null = null; const b = Q.joy(z.soat, z.kun).bal; for (const u of UCH) if (Math.abs(Q.joy(z.soat, u[0]).bal - b) < 2.6) yq = u[0]; const kun = yq ?? z.kun, K = Q.chiq(kun); return { kun, soat: chek(z.soat, K[0] + .02, K[1] - .02), tort: yq !== null }; }
/** «22-mart»; boshqa tillarda oʻsha tilning oʻz yozilishi */
export const sana = (kun: number, qisqa = false): string => { const [m, d] = oyKun(kun), l = getLang(), oy = OYLAR[m - 1]; return l === 'uz' ? `${d}-${qisqa && oy.length > 4 ? oy.slice(0, 3) : tr(oy)}` : kunOy(l, m - 1, d, qisqa); };
export interface Osmon { el: HTMLElement; ufq(u: Float32Array, ms?: number): void; qoy(kun: number, soat: number): void; bor(kun: number, soat: number, ms: number): void; tox(): void }
export function osmon(o: { Q: Quyosh; kun: number; soat: number; id: string; ozgar(kun: number, soat: number, oxirgi: boolean): void }): Osmon {
  const el = h('div', { class: 'jos', id: o.id, role: 'slider', tabindex: '0', 'aria-label': tr('Quyosh: yonga surilsa soat, tepaga surilsa kun') }), Q = o.Q, OX = 128, OY = 78; let kun = o.kun, soat = o.soat, U: Float32Array | null = null, k = 1, ush = 0, tox: (() => void) | null = null, p0: [number, number] = [0, 0], s0: [number, number] = [0, 0];
  const X = (a: number, w: number): number => w / 2 + a / OX * (w / 2 - 6), Y = (b: number, B: number): number => B - 19 - b / OY * (B - 31), yoy = UCH.map(u => quyoshli(Q, null, u[0]).P);
  const ochiq = (): boolean => { const p = Q.joy(soat, kun), i = Math.round(p.az - 55); return p.bal > 0 && !(U && i >= 0 && i <= 250 && U[i] > p.bal); };
  const T = taxta(el, (c, w, B, R) => {
    const r = R('--bz'), s = R('--ink'), so = R('--muted'), H0 = Y(0, B), sn = Q.joy(soat, kun);
    if (U) { c.beginPath(); c.moveTo(X(-125, w), H0); for (let i = 0; i <= 250; i++) { const y = Y(Math.min(OY, U[i]) * k, B); if (i && Math.abs(U[i] - U[i - 1]) > 1.5) { c.lineTo(X(i - 125.5, w), Y(Math.min(OY, U[i - 1]) * k, B)); c.lineTo(X(i - 125.5, w), y); } c.lineTo(X(i - 125, w), y); } c.lineTo(X(125, w), H0); c.closePath(); c.fillStyle = R('--fill-2'); c.fill(); c.strokeStyle = R('--faint'); c.lineWidth = 1; c.stroke(); }
    UCH.forEach((u, j) => { c.beginPath(); yoy[j].forEach((p, i) => { if (i) c.lineTo(X(p[0], w), Y(p[1], B)); else c.moveTo(X(p[0], w), Y(p[1], B)); }); c.strokeStyle = s; c.globalAlpha = .3; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1; const m = Q.joy(Q.peshin(u[0]), u[0]); c.font = ton; c.textAlign = 'center'; c.fillStyle = so; if (Math.abs(X(sn.az - 180, w) - w / 2) > 34 || Math.abs(Y(sn.bal, B) - Y(m.bal, B)) > 20) c.fillText(tr(u[1]), w / 2, Y(m.bal, B) - 5); });
    const P = quyoshli(Q, U, kun).P; for (let i = 1; i < P.length; i++) { const ok = P[i][2] && P[i - 1][2]; c.beginPath(); c.moveTo(X(P[i - 1][0], w), Y(P[i - 1][1], B)); c.lineTo(X(P[i][0], w), Y(P[i][1], B)); c.strokeStyle = ok ? r : s; c.lineWidth = ok ? 3.4 : 1.2; c.globalAlpha = ok ? 1 : i % 2 ? .55 : 0; c.stroke(); } c.globalAlpha = 1;
    if (P.length) for (let i = Math.ceil(P[0][3]); i <= P[P.length - 1][3]; i++) { const m = Q.joy(i, kun); c.beginPath(); c.arc(X(m.az - 180, w), Y(m.bal, B), 2, 0, 7); c.fillStyle = R('--surface'); c.fill(); }
    c.beginPath(); c.moveTo(6, H0 + .5); c.lineTo(w - 6, H0 + .5); c.strokeStyle = s; c.lineWidth = 1.2; c.stroke(); c.font = ton; c.fillStyle = so; c.textAlign = 'center'; for (const [a, t] of [[-90, 'sharq'], [0, 'janub'], [90, 'gʻarb']] as const) { c.fillText(tr(t), X(a, w), B - 4); c.beginPath(); c.moveTo(X(a, w), H0); c.lineTo(X(a, w), H0 + 4); c.stroke(); }
    const px = X(sn.az - 180, w), py = Y(Math.max(0, sn.bal), B); c.beginPath(); c.arc(px, py, 11 + ush * 4, 0, 7); if (ochiq()) { c.fillStyle = r; c.fill(); } else { c.fillStyle = R('--surface'); c.fill(); c.strokeStyle = r; c.lineWidth = 2.6; c.stroke(); } if (ush > .01) { c.beginPath(); c.arc(px, py, 11 + ush * 18, 0, 7); c.strokeStyle = r; c.globalAlpha = .5 * ush; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1; } p0 = [px, py];
  });
  const ber = (ox: boolean): void => { el.setAttribute('aria-valuetext', `${sana(kun)}, ${soatM(soat)}`); o.ozgar(kun, soat, ox); }, toxta = (): void => { tox?.(); tox = null; };
  const nuq = (x: number, y: number): void => { const [w, B] = T.ol(), z = osmonga(Q, 180 + (x - w / 2) / (w / 2 - 6) * OX, (B - 19 - y) / (B - 31) * OY); if (z.kun !== kun && z.tort) tebran(8); kun = z.kun; soat = z.soat; T.q(); }, sun = (): void => { const a = ush; yur(200, t => { ush = a * (1 - t); T.q(); }); };
  ushla(el, {
    bos: (x, y) => { toxta(); const yq = Math.hypot(x - p0[0], y - p0[1]) < 46; s0 = yq ? [p0[0] - x, p0[1] - y] : [0, 0]; if (yq) yur(160, t => { ush = t; T.q(); }); }, sur: (x, y) => { nuq(x + s0[0], y + s0[1]); ber(false); },
    qoy: (x, y, s) => { sun(); if (s) { ber(true); return; } if (Math.hypot(x - p0[0], y - p0[1]) < 24) return; const [ax, ay] = p0; tox = yur(420, t => { nuq(ax + (x - ax) * t, ay + (y - ay) * t); ber(false); }, () => ber(true)); },
  });
  el.addEventListener('keydown', e => { const d = ({ ArrowRight: [.25, 0], ArrowLeft: [-.25, 0], ArrowUp: [0, 7], ArrowDown: [0, -7] } as Record<string, [number, number]>)[e.key]; if (!d) return; e.preventDefault(); toxta(); kun = chek(chek(kun === 356 ? -9 : kun, -9, 173) + d[1], -9, 173); const K = Q.chiq(kun); soat = chek(soat + d[0], K[0] + .02, K[1] - .02); T.q(); ber(true); });
  return { el, tox: toxta, ufq: (u, ms = 0) => { U = u; if (!ms) { k = 1; T.q(); return; } yur(ms, t => { k = t; T.q(); }); }, qoy: (a, b) => { kun = a; soat = b; T.q(); }, bor: (a, b, ms) => { toxta(); const k0 = kun, t0 = soat; tox = yur(ms, t => { kun = k0 + (a - k0) * t; soat = t0 + (b - t0) * t; T.q(); ber(false); }, () => ber(true)); } };
}

/* ---------- qatlamlar: nomi, raqami, izohi, grafigi ---------- */
export type PQ = 'issiq' | 'relyef' | 'shamol' | 'shovqin' | 'aholi' | 'narx';
export const PQL: PQ[] = ['issiq', 'relyef', 'shamol', 'shovqin', 'aholi', 'narx'];
export type Son3 = [string, string, string];
export const YUR = 83, PR = 1500, PN = 101, px = (i: number): number => -PR + i * 2 * PR / (PN - 1), RAD_N = 45, radius = (i: number): number => 300 + i * 50;
const GA = ['shimolga', 'shimoli-sharqqa', 'sharqqa', 'janubi-sharqqa', 'janubga', 'janubi-gʻarbga', 'gʻarbga', 'shimoli-gʻarbga'], DAN = ['shimoldan', 'shimoli-sharqdan', 'sharqdan', 'janubi-sharqdan', 'janubdan', 'janubi-gʻarbdan', 'gʻarbdan', 'shimoli-gʻarbdan'], sakkiz = (a: number): number => Math.round((((a % 360) + 360) % 360) / 45) % 8;
/** 8 tomon kelishik bilan: «sharqqa», «sharqdan» */
export const gaMatn = (a: number): string => tr(GA[sakkiz(a)]), danMatn = (a: number): string => tr(DAN[sakkiz(a)]);
const DA = ['${n} shimolda', '${n} shimoli-sharqda', '${n} sharqda', '${n} janubi-sharqda', '${n} janubda', '${n} janubi-gʻarbda', '${n} gʻarbda', '${n} shimoli-gʻarbda'];
/** nomsiz koʻcha uchun oʻrni: «640 m sharqda» */
export const qayerda = (x: number, y: number): string => tf(DA[sakkiz(Math.atan2(x, y) * 180 / Math.PI)], { n: kmm(Math.hypot(x, y)) });
export const kmm = (m: number): string => (Math.abs(m) < 1000 ? `${fmt(Math.round(Math.abs(m) / 10) * 10, 0)} ${tr('m')}` : `${fmt(Math.abs(m) / 1000, 1)} ${tr('km')}`);
export const OY12 = OYLAR.map(o => o); const qisqaOy = (i: number): string => tr(OYLAR[i]).slice(0, 3);
/** kesimdagi joy: uchastkada yoki undan qancha gʻarbda/sharqda */
export const joyi = (J: Joy, x: number): string => { const y = J.yarim[0]; return Math.abs(x) <= y ? tr('uchastkada') : tf(x < 0 ? '${n} gʻarbda' : '${n} sharqda', { n: kmm(Math.abs(x) - y) }); };
/** maʼlumot hali yoki umuman yoʻq boʻlsa, ochiq aytiladi */
const HOLK: Record<PQ, keyof Joy['hol']> = { issiq: 'lst', relyef: 'dem', shamol: 'sham', shovqin: 'yol', aholi: 'ah', narx: 'narx' };
export const holi = (J: Joy, q: PQ): Hol => J.hol[HOLK[q]];
export const yoqMatn = (J: Joy, q: PQ): string => { const s = holi(J, q); return s === 'kut' ? tr('Yuklanmoqda…') : s === 'xato' ? tr('Maʼlumot kelmadi, internetni tekshiring') : q === 'shamol' ? tr('Yaqinda shamol stansiyasi yoʻq') : q === 'narx' ? tr('Narxlar hozircha faqat Toshkentda') : q === 'issiq' ? tr('Bu joy uchun sunʼiy yoʻldosh surati topilmadi') : tr('Maʼlumot yoʻq'); };
/** farq 12 km li oynaning oʻrtachasidan olinadi, shahar oʻrtachasi emas */
const farq = (d: number): string => (Math.abs(d) < .05 ? tr('atrof bilan teng') : tf(d < 0 ? 'atrofdan ${n}° salqin' : 'atrofdan ${n}° issiq', { n: fmt(Math.abs(d), 1) }));
export const lstFarq = (J: Joy, y: number): number | null => { const L = J.lst; return L && L.T.has(y) ? L.uch.get(y)! - L.ort.get(y)! : null; };
const kesO = (J: Joy): Pick<GO, 'tur' | 'n' | 'v' | 'oq' | 'soha' | 'nom'> => ({ tur: 'maydon', n: PN, v: 50, oq: [[0, tr('1,5 km gʻarbda')], [50, tr('uchastka')], [100, tr('1,5 km sharqda')]], soha: [50 - J.yarim[0] / 30, 50 + J.yarim[0] / 30], nom: tr('Gʻarbdan sharqqa kesim') });
export interface QD { nom: string; qisqa: string; ik: string; bor(J: Joy): boolean; kor(J: Joy): number[]; son(J: Joy, i?: number): Son3; grafik(J: Joy): GO }
const kvad = (r: number): number[] => [-r, -r, r, r];
export const QI: Record<PQ, QD> = {
  relyef: { nom: 'Relyef', qisqa: 'Relyef', ik: IK.relyef, bor: J => !!J.demS && !!J.U, kor: () => kvad(1500), son: (J, i) => (i === undefined ? [fmt(J.U!.z, 0), tr('m'), tf('nishab ${n} %, ${t}', { n: fmt(J.U!.nis, 1), t: gaMatn(J.U!.yon) })] : [fmt(qiy(J.demS!, J.mk[0] + px(i), J.mk[1]), 1), tr('m'), joyi(J, px(i))]), grafik: J => ({ ...kesO(J), f: i => qiy(J.demS!, J.mk[0] + px(i), J.mk[1]) }) },
  issiq: { nom: 'Yozgi harorat', qisqa: 'Harorat', ik: IK.issiq, bor: J => !!J.lst?.T.size, kor: () => kvad(1700), son: (J, i) => { const Y = J.lst!.yillar, k = i === undefined ? Y.length - 1 : Math.round(i), y = Y[k], f = lstFarq(J, y); return f === null ? ['…', '°C', tf('${y}-yil', { y })] : [fmt(J.lst!.uch.get(y)!, 1), '°C', (k === Y.length - 1 && i === undefined ? '' : `${tf('${y}-yil', { y })}, `) + farq(f)]; }, grafik: J => { const Y = J.lst!.yillar, o = Y.length >> 1; return { tur: 'ustun', n: Y.length, v: Y.length - 1, asos: 0, f: i => lstFarq(J, Y[i]) ?? 0, oq: (Y.length > 4 ? [0, o, Y.length - 1] : Y.map((_, i) => i)).map(i => [i, String(Y[i])]), nom: tr('Yil'), matn: i => String(Y[Math.round(i)]) }; } },
  shamol: { nom: 'Shamol', qisqa: 'Shamol', ik: IK.shamol, bor: J => !!J.sham, kor: () => kvad(420), son: (J, i) => { const s = J.sham!.s; if (i === undefined) return [fmt(s.mean, 1), tr('m/s'), tf('koʻproq ${t}', { t: danMatn(J.sham!.k * 22.5) })]; const t = s.monthT[i]; return [s.monthV[i] === null ? '–' : fmt(s.monthV[i]!, 1), tr('m/s'), t === null ? tr(OYLAR[i]) : tf('${m}, oʻrtacha ${t} °C', { m: tr(OYLAR[i]), t: fmt(t, 1) })]; }, grafik: J => ({ tur: 'ustun', n: 12, v: 6, asos: 0, f: i => J.sham!.s.monthV[i] ?? 0, oq: [0, 3, 6, 9].map(i => [i, qisqaOy(i)]), nom: tr('Oy'), matn: i => tr(OYLAR[Math.round(i)]) }) },
  shovqin: { nom: 'Shovqin', qisqa: 'Shovqin', ik: IK.shovqin, bor: J => !!J.shv, kor: () => kvad(1500), son: (J, i) => (i === undefined ? [fmt(shvEng(J), 0), tr('dB'), tr('uchastkadagi eng yuqori daraja, model')] : [fmt(qiy(J.shv!, J.mk[0] + px(i), J.mk[1]), 0), tr('dB'), joyi(J, px(i))]), grafik: J => ({ ...kesO(J), f: i => qiy(J.shv!, J.mk[0] + px(i), J.mk[1]) }) },
  aholi: { nom: 'Aholi', qisqa: 'Aholi', ik: IK.odamlar, bor: J => !!J.ah, kor: () => kvad(1040), son: (J, i) => { const R = i === undefined ? 1000 : radius(i); return [fmt(Math.round(aholiSon(J.ah!, R) / 10) * 10, 0), tr('kishi'), tf('${r} ichida', { r: kmm(R) })]; }, grafik: J => { const F = Array.from({ length: RAD_N }, (_, i) => aholiSon(J.ah!, radius(i))); return { tur: 'maydon', n: RAD_N, v: 14, otgan: true, f: i => F[i], oq: [[0, `300 ${tr('m')}`], [14, `1 ${tr('km')}`], [34, `2 ${tr('km')}`], [44, '2,5']], nom: tr('Radius'), matn: i => kmm(radius(i)), tik: 2 }; } },
  narx: { nom: 'Uy narxi', qisqa: 'Narx', ik: IK.narx, bor: J => !!J.narx?.qator.length, kor: J => narxKor(J), son: (J, i) => { const N = J.narx!; if (i !== undefined) { const k = Math.round(i); return [fmt(N.qator[k], 0), '$/m²', tf('shaharda ${n}-oʻrin, arzonidan sanaganda', { n: k + 1 })]; } const b = narxYaqin(J); return b.d < 700 && N.bu ? [fmt(N.bu.m, 0), '$/m²', tf('shu yerdagi ${n} ta eʼlon', { n: N.bu.n })] : [fmt(b.m, 0), '$/m²', tf('eng yaqin eʼlonlar ${n} narida', { n: kmm(b.d) })]; }, grafik: J => { const Q = J.narx!.qator, e = Q.length - 1; return { tur: 'maydon', n: Q.length, v: Math.max(0, Q.indexOf(narxYaqin(J).m)), f: i => Q[i], oq: [[0, fmt(Q[0], 0)], [e, fmt(Q[e], 0)]], me: J.narx!.shahar ?? undefined, nom: tr('Shahar narxlari qatori') }; } },
};
export function shvEng(J: Joy): number { const g = J.shv!; let e = 0; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (Math.abs(g.x0 + i * g.dx - J.mk[0]) <= J.yarim[0] && Math.abs(g.y0 + j * g.dy - J.mk[1]) <= J.yarim[1]) e = Math.max(e, g.v[j * g.nx + i]); return e || qiy(g, J.mk[0], J.mk[1]); }
export function narxYaqin(J: Joy): { m: number; d: number; x: number; y: number } { let o = { m: J.narx!.qator[0], d: 1e9, x: 0, y: 0 }; for (const q of J.narx!.katak) { if (q.n <= 0) continue; const d = Math.hypot(q.x, q.y); if (d < o.d) o = { m: q.m, d, x: q.x, y: q.y }; } return o; }
/** eng yaqin eʼlonlar ham koʻrinsin: kamida 4 km, uzogʻi 16 km */
function narxKor(J: Joy): number[] { const r = chek(narxYaqin(J).d * 1.15 + 1200, 4200, 16000); return kvad(r); }
export function mezon(q: PQ): HTMLElement | null {
  if (q === 'aholi') return h('div', { class: 'jymz jynq' }, h('i'), h('span', {}, tr('5 kishi'))); const B = (v: number): string => `${v < 0 ? '−' : '+'}${Math.abs(v)}°`, M = ({ issiq: [ISR, [[1, B(-6)], [3.5, tr('atrof')], [6, B(6)]]], shovqin: [SVR, [[1, '50'], [3, '60'], [5, `70 ${tr('dB')}`]]], narx: [NRX, [[.6, tr('arzon')], [6.2, tr('qimmat')]]] } as Partial<Record<PQ, [typeof ISR, [number, string][]]>>)[q]; if (!M) return null;
  const n = M[0][0].length, C = (a: number[]): string => `rgb(${a.map(Math.round).join(',')})`; return h('div', { class: 'jymz', 'aria-hidden': 'true' }, h('div', {}, ...M[0][0].map((a, i) => h('i', { style: `--a:${C(a)};--b:${C(M[0][1][i])}` }))), h('p', {}, ...M[1].map(t => h('span', { style: `left:${t[0] / n * 100}%` }, t[1]))));
}
/** xaritada bosilgan nuqtadagi qiymat */
export function oqi(J: Joy, q: string, x: number, y: number, yil: number): string | null {
  if (q === 'issiq') { const g = J.lst?.T.get(yil); return g ? `${fmt(qiy(g, x, y), 1)} °C` : null; } if (q === 'relyef') return J.demS ? `${fmt(qiy(J.demS, x, y), 1)} ${tr('m')}` : null; if (q === 'shovqin') return J.shv ? `${fmt(qiy(J.shv, x, y), 0)} ${tr('dB')}` : null;
  if (q === 'aholi' && J.ah) { const g = J.ah, i = Math.round((x - g.x0) / g.dx), j = Math.round((y - g.y0) / g.dy), v = i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : g.v[j * g.nx + i]; return tf('${n} kishi/ga', { n: fmt(Math.max(0, v || 0) / g.ha, 0) }); } return null;
}
/** pasport qatoridagi jim grafik */
export const kichik = (J: Joy, q: PQ): HTMLElement => grafik({ ...QI[q].grafik(J), jim: true, oq: undefined, belgi: undefined }).el;

/* ---------- xizmatlar ---------- */
export const XZ: Record<string, [string, string]> = { maktab: ['Maktab', IK.maktab], mtm: ['Bogʻcha', IK.mtm], savdo: ['Doʻkon', IK.savdo], bekat: ['Bekat', IK.bekat], metro: ['Metro', IK.metro], poliklinika: ['Poliklinika', IK.poliklinika], dorixona: ['Dorixona', IK.dorixona], sport: ['Sport', IK.ekran], mahalla: ['Mahalla markazi', IK.odamlar] };
/** ShNQ radiusi, m (metro — qabul qilingan 800 m) */
export const meyor = (k: string): number => svcDef(k as Svc).r;
