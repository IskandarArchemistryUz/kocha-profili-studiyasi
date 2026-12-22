/**
 * Uchastka atrofidagi mavjud binolar (22.12, egasi: «avval atrofdagi binolarni qoʻsh»): bino uchi qoʻshnisiga qarab oynali yoki oynasiz
 * boʻlishi uchun faqat kerakli qismi (kontur, balandlik, vazifa) hujjatda saqlanadi (Project.nbrs). Shunda natija internetga bogʻliq emas va
 * hisob worker, kvartira rejasi, fasad bir xil maʼlumotni koʻradi. Atrof yuklanganda yoki foydalanuvchi binoni olib tashlaganda / vazifasini
 * belgilaganda editor.syncNbrs qayta hisoblaydi (tarixga yozilmaydi).
 */
import { frame, type XY } from './geo';
import type { LngLat, Project } from './doc';

/** t: turar — turar joy; noturar — noturar; past — vazifasi nomaʼlum past bino. u — vazifasi nomaʼlum (3+ qavatli: ehtiyot uchun turar deb olinadi); g — balandligi taxminiy */
export interface Nbr { id: number; ring: LngLat[]; h: number; t: 'turar' | 'noturar' | 'past'; u?: true; g?: true }
export interface NbrSrc { id: number; rings: LngLat[][]; h: number; hSrc?: string; kind: string }

/** uchastka chegarasidan shu masofagacha, m — jadval talabi (0,3·(H1 + H2)) 25 qavatli juftda ≈ 45 m */
export const NBR_R = 60;
export const RES_KINDS = new Set(['apartments', 'residential', 'house', 'detached', 'semidetached_house', 'terrace', 'dormitory', 'bungalow', 'hotel']);
/** atrofdagi bino vazifasi: foydalanuvchi belgisi, keyin OSM «building» tegi; null — nomaʼlum */
export const ctxUseOf = (use: Project['ctxUse'], x: { id: number; kind: string }): 'turar' | 'noturar' | null => use?.[String(x.id)] ?? (RES_KINDS.has(x.kind) ? 'turar' : x.kind === 'yes' || !x.kind ? null : 'noturar');

const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const segD = (p: XY, a: XY, b: XY) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]); };
/** ikki kontur orasidagi eng yaqin masofa (choʻqqi ↔ qirra, ikki tomonlama) */
const gap = (a: XY[], b: XY[]) => { let d = Infinity; for (const [A, B] of [[a, b], [b, a]]) for (const p of A) for (let i = 0; i < B.length; i++) d = Math.min(d, segD(p, B[i], B[(i + 1) % B.length])); return d; };

export function nbrsOf(src: NbrSrc[], doc: Pick<Project, 'origin' | 'site' | 'keep' | 'removed' | 'ctxUse'>): Nbr[] {
  if (!doc.site) return [];
  const fr = frame(doc.origin), S = doc.site.rings[0].map(fr.toLocal) as XY[], xs = S.map(p => p[0]), ys = S.map(p => p[1]);
  const x0 = Math.min(...xs) - NBR_R, x1 = Math.max(...xs) + NBR_R, y0 = Math.min(...ys) - NBR_R, y1 = Math.max(...ys) + NBR_R, keep = new Set(doc.keep), rm = new Set(doc.removed ?? []), out: Nbr[] = [];
  for (const b of src) {
    if (rm.has(b.id) || !(b.h > 0)) continue;
    let ring = b.rings[0]; if (!ring || ring.length < 3) continue;
    const l = ring[ring.length - 1]; if (ring.length > 3 && ring[0][0] === l[0] && ring[0][1] === l[1]) ring = ring.slice(0, -1);
    const r = ring.map(fr.toLocal) as XY[]; if (!r.some(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1)) continue;
    const c: XY = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], ins = inside(c, S);
    if (ins ? !keep.has(b.id) : gap(r, S) > NBR_R && !r.some(p => inside(p, S))) continue;   // uchastka ichidagi, saqlanmaydigani — buziladi
    const u = ctxUseOf(doc.ctxUse, b), tall = b.h >= 8.5;
    out.push({ id: b.id, ring: ring.map(p => [p[0], p[1]] as LngLat), h: Math.round(b.h * 10) / 10, t: u ?? (tall ? 'turar' : 'past'), ...(u == null ? { u: true as const } : {}), ...(b.hSrc === 'taxmin' ? { g: true as const } : {}) });
  }
  return out.sort((a, b) => a.id - b.id);
}
export const sameNbrs = (a: Nbr[] | undefined, b: Nbr[]): boolean => JSON.stringify(a ?? []) === JSON.stringify(b);
export function cleanNbrs(v: unknown): Nbr[] {
  const n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  return (Array.isArray(v) ? v : []).filter(x => x && n(x.id) && n(x.h) && x.h > 0 && ['turar', 'noturar', 'past'].includes(x.t) && Array.isArray(x.ring) && x.ring.length >= 3 && x.ring.every((p: unknown) => Array.isArray(p) && n(p[0]) && n(p[1]))).slice(0, 2000)
    .map(x => ({ id: x.id, ring: x.ring.map((p: LngLat) => [p[0], p[1]] as LngLat), h: x.h, t: x.t, ...(x.u === true ? { u: true as const } : {}), ...(x.g === true ? { g: true as const } : {}) }));
}
