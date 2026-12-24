/** Joyshunos planshetda: A3 yotiq varaq. Ekrandagi koʻrinish va ulashiladigan rasm bitta chizma, faqat oʻlchami boshqa. Varaq tunda ham oq. */
import { tr, tf } from '../../i18n';
import type { Asos } from './asos';
import { yadro, qh, type Holat } from './chizma';
import { yaqin, yetgan, type Tolqin } from './hisob';
import { fmt, kmm, meyor, QI, shvEng, XZ, YUR, type PQ } from './qism';
import { daqM } from './telefon';

export type VQ = Exclude<PQ, 'narx'> | 'quyosh';
export const VQAT: VQ[] = ['issiq', 'relyef', 'shovqin', 'aholi', 'shamol', 'quyosh'];
/** t: 0…1 — xaritalar `dan` nuqtasidan (mm) oʻz joyiga uchib keladi */
export interface Varaq { chiz(cv: HTMLCanvasElement, t: number, dan?: [number, number]): void }
const DAQ = 25, NOM: Record<VQ, string> = { issiq: 'Yozgi harorat', relyef: 'Relyef', shovqin: 'Shovqin', aholi: 'Aholi', shamol: 'Shamol', quyosh: 'Quyosh' }, MASH: Record<VQ, number> = { issiq: 50, relyef: 50, shovqin: 50, aholi: 50, shamol: 15, quyosh: 5 };
/** u — bitta mm necha piksel */
export function varaqYasa(A: Asos, Q: VQ[], T: Tolqin | null, u: number): Varaq {
  const J = A.J(), d = A.d, [mx, my] = J.mk;
  const xarita = (w: number, b: number, mash: number, q: Partial<Holat>): HTMLCanvasElement => { const cv = document.createElement('canvas'), Y = yadro(cv, A.J); Y.olcham(w * u, b * u, 1); Object.assign(Y.H, qh(), { cx: mx, cy: my, k: u / mash, tun: 0, varaq: 1, m: u * .27, yil: J.lst?.yillar.at(-1) ?? d.yil, R: 1000, daq: DAQ, To: T, kun: d.kun, soat: d.soat, kx: d.kx, ky: d.ky }, q); Y.draw(); return cv; };
  const qiymat = (q: VQ): string => { if (q === 'quyosh') return `${fmt(A.quyoshSoat(), 1)} ${tr('soat')}`; if (q === 'shovqin') return `${fmt(shvEng(J), 0)} ${tr('dB')}`; const s = QI[q].son(J); return `${s[0]} ${s[1]}`; };
  const BX = xarita(172, 232, 20, { yur: T ? 1 : 0 }), K = Q.map((q, i) => ({ q, x: 210 + (i % 3) * 66.7, y: 30 + Math.floor(i / 3) * 84, cv: xarita(63, 63, MASH[q], q === 'quyosh' ? { soya: 1, tik: 1, kuz: 1, yoy: 1, yR: 27 * u, reja: d.loy, cx: d.kx, cy: d.ky } : { [q]: 1, oqim: 1 }), v: qiymat(q) })), ming = (n: number): string => `1:${n} 000`;
  return { chiz: (cv, t, dan = [0, 0]) => {
    const W = Math.round(420 * u), B = Math.round(297 * u); if (cv.width !== W || cv.height !== B) { cv.width = W; cv.height = B; } const c = cv.getContext('2d')!, soz = (s: string, x: number, y: number, p: number, o: { q?: number; r?: string; t?: CanvasTextAlign; eng?: number } = {}): void => { let z = p; c.textAlign = o.t ?? 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = o.r ?? '#141414'; do c.font = `${o.q ?? 500} ${z * u}px Archivo,Arial,sans-serif`; while (o.eng && c.measureText(s).width > o.eng * u && (z -= .2) > 2); c.fillText(s, x * u, y * u); }, SO = '#66665f', XA = '#b3392c';
    const chz = (x: number, y: number, w: number, r = '#141414', l = .2): void => { c.fillStyle = r; c.fillRect(x * u, y * u, w * u, l * u); }, rasm = (m: HTMLCanvasElement, x: number, y: number, w: number, b: number, i: number, k0: number): number => { const e = Math.max(0, Math.min(1, t * 1.6 - i * .085)), f = 1 - (1 - e) ** 3, k = k0 + (1 - k0) * f; c.globalAlpha = Math.min(1, f * 1.6); const X = (dan[0] + (x - dan[0]) * f) * u, Y = (dan[1] + (y - dan[1]) * f) * u; c.drawImage(m, X, Y, w * u * k, b * u * k); c.strokeStyle = '#141414'; c.lineWidth = .25 * u; c.strokeRect(X, Y, w * u * k, b * u * k); return f; };
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(0, 0, W, B); c.strokeStyle = '#141414'; c.lineWidth = .5 * u; c.strokeRect(20 * u, 5 * u, 395 * u, 287 * u);
    soz(tr('Joy pasporti'), 28, 18.6, 8.4, { q: 700 }); soz(J.nom, 28, 25.4, 3.9, { r: SO, eng: 170 }); rasm(BX, 28, 30, 172, 232, 0, .25); c.globalAlpha = 1;
    soz(tf('${m} daqiqa yursa', { m: DAQ }), 28, 268.4, 3.6, { r: SO }); soz(T ? `${fmt(Math.round(yetgan(T, DAQ * YUR).odam / 10) * 10, 0)} ${tr('kishi')}` : '–', 28, 276.6, 7.6, { q: 700 }); soz(ming(20), 200, 268.4, 3, { r: SO, t: 'right' });
    K.forEach((z, i) => { c.globalAlpha = rasm(z.cv, z.x, z.y, 63, 63, i + 1, .16); soz(tr(NOM[z.q]), z.x, z.y + 68.2, 3.6, { eng: 44 }); soz(ming(MASH[z.q]), z.x + 63, z.y + 68.2, 2.9, { r: SO, t: 'right' }); soz(z.v, z.x, z.y + 74.6, 5.8, { q: 700, eng: 63 }); c.globalAlpha = 1; });
    let y = 36 + Math.ceil(K.length / 3) * 84; for (const k of ['bekat', 'maktab', 'savdo']) { const q = yaqin(T, k); chz(210, y, 196.4, '#d9d9d4', .25); y += 7; soz(tr(XZ[k][0]), 210, y, 3.9, { q: 600 }); soz(q ? kmm(q.d) : tf('${m} daqiqadan uzoq', { m: DAQ }), 262, y, 3.9, { eng: 48 }); soz(tf('meʼyor ${n}', { n: kmm(meyor(k)) }), 314, y, 3.9, { r: SO }); soz(tf('${m} daq', { m: q ? daqM(q.d) : `${DAQ}+` }), 406.4, y, 3.9, { q: 700, t: 'right', r: q && q.d <= meyor(k) ? undefined : XA }); y += 3.6; } chz(210, y, 196.4, '#d9d9d4', .25);
    chz(295, 268, 120, '#141414', .35); c.fillRect(295 * u, 268 * u, .35 * u, 24 * u); soz(tr('Joy pasporti'), 300, 276, 4.4, { q: 700 }); soz(J.nom, 300, 283, 3.4, { r: SO, eng: 84 }); soz(new Date().toLocaleDateString('ru-RU'), 300, 288.6, 2.9, { r: SO }); soz('A3', 409, 276, 4.4, { q: 700, t: 'right' }); soz('OpenStreetMap', 409, 288.6, 2.9, { r: SO, t: 'right' });
  } };
}
