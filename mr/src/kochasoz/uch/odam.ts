/**
 * Odamlar va velosipedchilar: yengil, silliq shakllar (kesim halqalari boʻylab loft), pozalar ikki boʻgʻinli IK bilan.
 * Uslub: odam — rangsiz och shakl, toʻq kontur bilan (nigoh koʻchada qolsin); velosiped, aravacha va yuk — oʻz rangida.
 * Oʻlchov — metr; +Y tepa, old tomoni +Z, kelib chiqishi — oyoq ostida. Yuz chizilmaydi: bular masshtab uchun shakllar.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Q, type P3 } from './mebel';

export type OdamKind = 'erkak' | 'ayol' | 'talaba' | 'bola' | 'keksa' | 'kutayotgan' | 'otirgan' | 'otirgan_ayol' | 'kolyaska' | 'aravacha' | 'velosipedchi' | 'velosipedchi_ayol' | 'kuryer';
export const ODAM: Record<OdamKind, string> = { erkak: 'Erkak, yurayotgan', ayol: 'Ayol, yurayotgan', talaba: 'Talaba, sumkali', bola: 'Bola', keksa: 'Keksa kishi, hassali', kutayotgan: 'Kutayotgan yoʻlovchi', otirgan: 'Oʻtirgan yoʻlovchi', otirgan_ayol: 'Oʻtirgan ayol', kolyaska: 'Bolalar aravachasi bilan', aravacha: 'Nogironlik aravachasida', velosipedchi: 'Velosipedchi', velosipedchi_ayol: 'Velosipedchi ayol', kuryer: 'Kuryer velosipedda' };
type H = [number, number, number, number, number];   // x, y, z, yarim eni, yarim qalinligi
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Halqalar boʻylab silliq qobiq, uchlari yumaloq */
function loft(q: Q, m: string, r: H[], n = 9, k = 2, uch = 0.45): void {
  const c = new THREE.CatmullRomCurve3(r.map(a => V(a[0], a[1], a[2])), false, 'centripetal'), N = (r.length - 1) * k, p: number[] = [], id: number[] = [], P: THREE.Vector3[] = [], S: [number, number][] = [];
  for (let i = 0; i <= N; i++) { const f = i / k, j = Math.min(Math.floor(f), r.length - 2), t = f - j, e = t * t * (3 - 2 * t), a = r[j], b = r[j + 1]; P.push(c.getPoint(i / N)); S.push([a[3] + (b[3] - a[3]) * e, a[4] + (b[4] - a[4]) * e]); }
  const tg = (i: number): THREE.Vector3 => P[Math.min(i + 1, N)].clone().sub(P[Math.max(i - 1, 0)]).normalize(), T0 = tg(0), T1 = tg(N);
  for (let i = 0; i <= N; i++) { const t = tg(i), u = V(1, 0, 0).addScaledVector(t, -t.x).normalize(), v = t.clone().cross(u); for (let a = 0; a < n; a++) { const w = a / n * Math.PI * 2, o = P[i].clone().addScaledVector(u, Math.cos(w) * S[i][0]).addScaledVector(v, Math.sin(w) * S[i][1]); p.push(o.x, o.y, o.z); } }
  for (let i = 0; i < N; i++) for (let a = 0; a < n; a++) { const b = (a + 1) % n, A = i * n + a, B = i * n + b, C = A + n, D = B + n; id.push(A, B, C, B, D, C); }
  const h0 = P[0].clone().addScaledVector(T0, -uch * Math.min(...S[0])), h1 = P[N].clone().addScaledVector(T1, uch * Math.min(...S[N])), o = (N + 1) * n; p.push(h0.x, h0.y, h0.z, h1.x, h1.y, h1.z);
  for (let a = 0; a < n; a++) { const b = (a + 1) % n; id.push(o, b, a, o + 1, N * n + a, N * n + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); q.add(m, g);
}
/** Ikki boʻgʻinli IK: a dan b gacha, d — boʻgʻin chiqadigan tomon. Yetmasa, uchi b yoʻnalishida toʻxtaydi. */
function ik(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, d: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const ab = b.clone().sub(a), L = Math.min(ab.length(), (l1 + l2) * 0.998), u = ab.normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), v = d.clone().addScaledVector(u, -d.dot(u)).normalize();
  return [a.clone().addScaledVector(u, x).addScaledVector(v, h), a.clone().addScaledVector(u, L)];
}
interface Poza { bel: P3; egil: number; bosh?: number; oyoq: [P3, P3]; tovon: [number, number]; qol: [P3, P3]; tirsak?: P3 }
interface Kiyim { ayol?: boolean; koylak?: boolean; uzunYeng?: boolean; shorti?: boolean; bosh?: 'soch' | 'uzun' | 'kepka' | 'doppi' | 'dubulgʻa' | 'romol' }
/** Odam tonlari: ust, past, teri, soch, poyabzal, bosh kiyim — hammasi oqish; konturi KON */
const TON = { ust: '#e9edf2', past: '#a3abb7', teri: '#dfe4eb', soch: '#bfc6d0', poya: '#e4e8ee', bosh: '#ccd2da' }, SHARPA = new Set<string>(Object.values(TON)), KON = '#434d58';
function gavda(q: Q, z: Poza, k0: Kiyim): (x: number, y: number, zz: number) => THREE.Vector3 {
  const k = { ...k0, ...TON, bosh: k0.bosh, rang2: TON.bosh };
  const f = !!k.ayol, sn = Math.sin(z.egil), cs = Math.cos(z.egil), [bx, by, bz] = z.bel;
  const T = (x: number, y: number, d: number): THREE.Vector3 => V(bx + x, by + y * cs - d * sn, bz + y * sn + d * cs);   // gavda koordinatasi: beldan yuqoriga
  const R = (a: H[]): H[] => a.map(([x, y, d, w, t]) => { const o = T(x, y, d); return [o.x, o.y, o.z, w, t]; });
  // oyoqlar
  const otir = Math.abs(z.oyoq[0][2] - bz) > 0.3 && Math.abs(z.oyoq[1][2] - bz) > 0.3 && z.oyoq[0][2] > bz && z.oyoq[1][2] > bz;
  for (const i of [0, 1]) { const s = i ? 1 : -1, h = V(bx + s * (f ? 0.078 : 0.085), by - 0.03, bz), [t, a] = ik(h, V(...z.oyoq[i]), 0.44, 0.42, V(s * 0.05, 0.15, 1)), M = (A: THREE.Vector3, B: THREE.Vector3, u: number): THREE.Vector3 => A.clone().lerp(B, u), r = (o: THREE.Vector3, w: number, d = w): H => [o.x, o.y, o.z, w, d];
    const teri = k.koylak || k.shorti; loft(q, teri ? k.teri : k.past, teri ? [r(M(h, t, 0.5), 0.062), r(t, 0.05, 0.054), r(M(t, a, 0.35), 0.047, 0.054), r(a, 0.031, 0.036)] : [r(h, 0.082, 0.088), r(M(h, t, 0.5), 0.074, 0.08), r(t, 0.058, 0.063), r(M(t, a, 0.4), 0.056, 0.062), r(M(t, a, 0.98), 0.05, 0.056)], 8);
    if (k.shorti) loft(q, k.past, [r(h, 0.085, 0.09), r(M(h, t, 0.5), 0.08, 0.085), r(M(h, t, 0.92), 0.07, 0.074)], 8);
    const g = z.tovon[i], S = (y: number, d: number): THREE.Vector3 => V(a.x, a.y + y * Math.cos(g) + d * Math.sin(g), a.z + d * Math.cos(g) - y * Math.sin(g)), sh = (y: number, d: number, w: number, hh: number): H => { const o = S(y, d); return [o.x, o.y, o.z, w, hh]; };
    loft(q, k.poya, [sh(-0.03, -0.06, 0.034, 0.04), sh(-0.032, 0.0, 0.041, 0.047), sh(-0.045, 0.09, 0.045, 0.034), sh(-0.055, 0.17, 0.034, 0.02)], 8, 1); const o = S(-0.079, 0.055), b = new THREE.BoxGeometry(0.082, 0.014, 0.245); b.rotateX(-g); q.add('#d8dde4', b, [o.x, o.y, o.z]); }
  // tana
  if (k.koylak) { const etak: H[] = otir ? [...R([[0, 0.1, 0, 0.125, 0.095], [0, 0.0, 0.02, 0.165, 0.115]]), [bx, by - 0.005, bz + 0.22, 0.17, 0.085], [bx, by - 0.03, bz + 0.4, 0.165, 0.075], [bx, by - 0.2, bz + 0.47, 0.165, 0.07]] : [...R([[0, 0.12, 0, 0.122, 0.09], [0, 0.0, 0, 0.17, 0.122]]), [bx, by - 0.25, bz + 0.03, 0.205, 0.225], [bx, by - 0.5, bz + 0.03, 0.225, 0.265]]; loft(q, k.ust, etak, 14, 2, 0.05); }
  else loft(q, k.past, R([[0, -0.09, 0, 0.13, 0.09], [0, 0, 0, f ? 0.158 : 0.15, 0.108], [0, 0.1, 0, 0.14, 0.098]]), 12, 1);
  loft(q, k.ust, R(f ? [[0, k.koylak ? 0.09 : -0.01, 0, k.koylak ? 0.137 : 0.174, k.koylak ? 0.102 : 0.122], [0, 0.15, 0, 0.125, 0.096], [0, 0.29, 0.012, 0.142, 0.118], [0, 0.4, 0, 0.152, 0.095], [0, 0.455, -0.002, 0.135, 0.078], [0, 0.49, -0.004, 0.085, 0.062], [0, 0.52, -0.004, 0.056, 0.055]] : [[0, -0.02, 0, 0.16, 0.115], [0, 0.12, 0, 0.15, 0.108], [0, 0.29, 0.008, 0.172, 0.12], [0, 0.4, 0, 0.18, 0.108], [0, 0.455, -0.002, 0.162, 0.086], [0, 0.495, -0.004, 0.1, 0.066], [0, 0.525, -0.004, 0.062, 0.06]]), 12, 2, 0.1);
  // qoʻllar
  const e = V(...(z.tirsak ?? [0, -0.25, -1]));
  for (const i of [0, 1]) { const s = i ? 1 : -1, h = T(s * (f ? 0.152 : 0.18), 0.425, 0), [t, a] = ik(h, V(...z.qol[i]), 0.285, 0.25, V(e.x + s * 0.35, e.y, e.z)), M = (A: THREE.Vector3, B: THREE.Vector3, u: number): THREE.Vector3 => A.clone().lerp(B, u), r = (o: THREE.Vector3, w: number): H => [o.x, o.y, o.z, w, w], w = f ? 0.88 : 1;
    if (k.uzunYeng) loft(q, k.ust, [r(h, 0.057 * w), r(M(h, t, 0.2), 0.057 * w), r(M(h, t, 0.55), 0.049 * w), r(t, 0.044 * w), r(M(t, a, 0.95), 0.034 * w)], 9, 2, 0.8); else { loft(q, k.teri, [r(M(h, t, 0.4), 0.04 * w), r(t, 0.036 * w), r(M(t, a, 0.4), 0.036 * w), r(a, 0.025 * w)], 7); loft(q, k.ust, [r(h, 0.058 * w), r(M(h, t, 0.2), 0.059 * w), r(M(h, t, 0.66), 0.053 * w)], 9, 2, 0.8); }
    const d = a.clone().sub(t).normalize(), H1 = (u: number, x: number, y: number): H => { const o = a.clone().addScaledVector(d, u); return [o.x, o.y, o.z, x, y]; }; loft(q, k.teri, [H1(-0.01, 0.022, 0.026), H1(0.05, 0.024, 0.038), H1(0.115, 0.018, 0.028), H1(0.155, 0.012, 0.018)], 7, 1); const bm = a.clone().addScaledVector(d, 0.02), bu = V(-s * 0.3, 0, 1).addScaledVector(d, -d.dot(V(-s * 0.3, 0, 1))).normalize(), b1 = bm.clone().addScaledVector(bu, 0.03), b2 = bm.clone().addScaledVector(bu, 0.048).addScaledVector(d, 0.055); loft(q, k.teri, [[b1.x, b1.y, b1.z, 0.012, 0.012], [b2.x, b2.y, b2.z, 0.009, 0.009]], 5, 1); }
  // bosh: boʻyin oʻqi gavdadan, bosh esa tikroq
  const b0 = T(0, 0.478, 0), be = z.bosh ?? z.egil * 0.25, B = (a: H[]): H[] => a.map(([x, y, d, w, t]) => [b0.x + x, b0.y + y * Math.cos(be) - d * Math.sin(be), b0.z + y * Math.sin(be) + d * Math.cos(be), w, t]);
  loft(q, k.teri, B([[0, -0.02, 0, f ? 0.052 : 0.062, 0.06], [0, 0.07, 0.004, f ? 0.047 : 0.056, 0.055], [0, 0.1, 0.022, 0.053, 0.066], [0, 0.145, 0.016, 0.07, 0.088], [0, 0.2, 0.008, 0.076, 0.096], [0, 0.255, 0.002, 0.066, 0.085], [0, 0.285, 0, 0.038, 0.05]]), 12, 2);
  loft(q, '#dfe4ec', B([[0, 0.185, 0.1, 0.009, 0.007], [0, 0.155, 0.116, 0.015, 0.012]]), 5, 1);
  const t = k.bosh ?? 'soch';
  if (t !== 'romol') loft(q, k.soch, B([[0, 0.135, -0.05, 0.058, 0.045], [0, 0.18, -0.026, 0.081, 0.078], [0, 0.235, -0.01, 0.081, 0.092], ...(t === 'doppi' ? [] : [[0, 0.282, -0.006, 0.058, 0.072], [0, 0.302, -0.006, 0.03, 0.04]] as H[])]), 12, 2);
  if (t === 'uzun') loft(q, k.soch, B([[0, 0.24, -0.05, 0.075, 0.055], [0, 0.13, -0.066, 0.078, 0.045], [0, 0.0, -0.075, 0.07, 0.034], [0, -0.09, -0.085, 0.045, 0.02]]), 10, 2);
  if (t === 'romol') { loft(q, k.rang2, B([[0, 0.055, -0.012, 0.078, 0.07], [0, 0.12, -0.018, 0.084, 0.083], [0, 0.2, -0.014, 0.088, 0.096], [0, 0.262, -0.008, 0.076, 0.094], [0, 0.3, -0.006, 0.042, 0.055]]), 12, 2); loft(q, k.rang2, B([[0, 0.07, -0.01, 0.075, 0.07], [0, 0.0, -0.005, 0.105, 0.088], [0, -0.05, 0, 0.13, 0.1]]), 12, 1); }
  if (t === 'kepka') { loft(q, k.rang2, B([[0, 0.215, -0.004, 0.085, 0.1], [0, 0.27, -0.006, 0.078, 0.092], [0, 0.312, -0.006, 0.04, 0.05]]), 12, 2); loft(q, k.rang2, B([[0, 0.222, 0.07, 0.07, 0.01], [0, 0.216, 0.165, 0.055, 0.006]]), 8, 1); }
  if (t === 'doppi') loft(q, TON.past, B([[0, 0.222, -0.006, 0.09, 0.107], [0, 0.3, -0.008, 0.08, 0.094], [0, 0.318, -0.008, 0.05, 0.06]]), 8, 1, 0.1);
  if (t === 'dubulgʻa') loft(q, k.rang2, B([[0, 0.215, -0.008, 0.094, 0.115], [0, 0.268, -0.012, 0.092, 0.115], [0, 0.318, -0.014, 0.065, 0.085], [0, 0.338, -0.014, 0.03, 0.045]]), 12, 2, 0.2);
  return T;
}
const PO = '#5d666c', RZ = '#4f565b';
const gildirak = (q: Q, x: number, y: number, z: number, r: number, k = 0.017, spitsa = 9): void => { q.add(RZ, new THREE.TorusGeometry(r, k, 5, 22), [x, y, z], Math.PI / 2); q.add('#aeb6ba', new THREE.TorusGeometry(r - k * 1.35, k * 0.42, 4, 22), [x, y, z], Math.PI / 2); for (let i = 0; i < spitsa; i++) { const a = i / spitsa * Math.PI, d = r - k * 1.4; q.bar('#b9c0c3', [x, y - Math.sin(a) * d, z - Math.cos(a) * d], [x, y + Math.sin(a) * d, z + Math.cos(a) * d], 0.0035); } const h = new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8); h.rotateZ(Math.PI / 2); q.add(PO, h, [x, y, z]); };
const truba = (q: Q, m: string, a: P3, b: P3, r: number): void => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const o = A.add(B).multiplyScalar(0.5); q.add(m, g, [o.x, o.y, o.z]); };
/** Shahar velosipedi: rama (past — ayollar ramasi), loyqaqaytargich, yukxona, chiroqlar. kr — krivoship burchagi */
function velosiped(q: Q, c: string, past: boolean, kr: number, savat: boolean): [P3, P3] {
  const O: P3 = [0, 0.345, -0.53], F: P3 = [0, 0.345, 0.56], K: P3 = [0, 0.29, -0.07], S: P3 = [0, 0.76, -0.235], E: P3 = [0, 0.92, -0.29], T: P3 = [0, 0.86, 0.345], U: P3 = [0, 0.71, 0.395];
  gildirak(q, ...O, 0.325); gildirak(q, ...F, 0.325); truba(q, c, K, S, 0.017); truba(q, c, K, U, 0.02); if (past) q.tube(c, [[0, 0.48, -0.137], [0, 0.5, 0.05], [0, 0.63, 0.25], [0, 0.8, 0.365]], 0.017, 10, 7); else truba(q, c, [0, 0.74, -0.228], [0, 0.82, 0.358], 0.017); truba(q, c, U, T, 0.022); truba(q, '#aeb6ba', S, E, 0.013);
  for (const s of [-1, 1]) { truba(q, c, [s * 0.02, 0.29, -0.09], [s * 0.055, O[1], O[2]], 0.009); truba(q, c, [s * 0.018, 0.74, -0.23], [s * 0.055, O[1], O[2]], 0.008); q.tube(c, [[s * 0.03, 0.71, 0.395], [s * 0.05, 0.58, 0.43], [s * 0.052, F[1], F[2]]], 0.011, 6, 6); }
  loft(q, '#565047', [[0, 0.945, -0.43, 0.075, 0.03], [0, 0.95, -0.35, 0.085, 0.032], [0, 0.95, -0.24, 0.035, 0.025], [0, 0.945, -0.15, 0.018, 0.018]], 9, 1);
  truba(q, PO, T, [0, 0.99, 0.31], 0.014); q.tube(PO, [[-0.29, 1.03, 0.15], [-0.25, 1.04, 0.24], [-0.09, 1.0, 0.315], [0.09, 1.0, 0.315], [0.25, 1.04, 0.24], [0.29, 1.03, 0.15]], 0.011, 16, 6); for (const s of [-1, 1]) truba(q, '#565047', [s * 0.292, 1.03, 0.13], [s * 0.262, 1.038, 0.225], 0.017);
  for (const [w, a0, L] of [[O, 0.25, 2.6], [F, 0.55, 1.75]] as const) { const g = new THREE.TorusGeometry(0.362, 0.02, 4, 14, L); g.rotateZ(a0); g.scale(1, 1, 1.3); g.rotateY(-Math.PI / 2); q.add(c, g, [w[0], w[1], w[2]]); }
  q.box(PO, 0.14, 0.014, 0.36, 0, 0.735, -0.56); for (const s of [-1, 1]) truba(q, PO, [s * 0.062, 0.735, -0.62], [s * 0.06, O[1], O[2]], 0.006); q.box('#cf8a80', 0.05, 0.035, 0.02, 0, 0.7, -0.75, 0.005).box('#fff3d2', 0.055, 0.05, 0.04, 0, 0.86, 0.4, 0.01);
  const zv = new THREE.CylinderGeometry(0.095, 0.095, 0.006, 18); zv.rotateZ(Math.PI / 2); q.add(PO, zv, [-0.045, K[1], K[2]]); truba(q, PO, [-0.07, K[1], K[2]], [0.07, K[1], K[2]], 0.018); q.box(PO, 0.018, 0.05, 0.42, -0.055, 0.33, -0.3, 0.006);
  if (savat) { for (const y of [0.88, 0.98, 1.08]) for (const [a, b, w, d] of [[0, 0.37, 0.3, 0.012], [0, 0.6, 0.3, 0.012], [-0.15, 0.485, 0.012, 0.24], [0.15, 0.485, 0.012, 0.24]]) q.box(PO, w, 0.012, d, a, y, b); q.box(PO, 0.3, 0.01, 0.24, 0, 0.86, 0.485); for (let i = 0; i < 6; i++) for (const z of [0.37, 0.6]) q.box(PO, 0.008, 0.22, 0.008, -0.15 + i * 0.06, 0.97, z); }
  const P = [0, 1].map(i => { const s = i ? 1 : -1, a = kr + i * Math.PI, p: P3 = [s * 0.13, K[1] + Math.cos(a) * -0.17, K[2] + Math.sin(a) * 0.17]; truba(q, PO, [s * 0.07, K[1], K[2]], [s * 0.075, p[1], p[2]], 0.01); q.box(RZ, 0.09, 0.02, 0.08, p[0], p[1], p[2]); return p; });
  return P as [P3, P3];
}
const VELO = ['#7fa3a3', '#c08a78', '#e6e2d8', '#7d8fa6'];
const YUR = (u: number, ko: number): Poza => ({ bel: [0, 0.905, 0], egil: 0.05, oyoq: [[-0.08, 0.095, 0.29 * u], [0.08, 0.16, -0.33 * u]], tovon: [0.22 * u, -0.6 * u], qol: [[-0.25, 0.9, -0.17 * ko], [0.25, 0.95, 0.27 * ko]] });
const OTIR = (y: number, z = 0): Poza => ({ bel: [0, y + 0.1, z], egil: -0.12, bosh: 0.05, oyoq: [[-0.1, 0.085, z + 0.42], [0.11, 0.085, z + 0.47]], tovon: [0, 0], qol: [[-0.12, y + 0.17, z + 0.24], [0.13, y + 0.17, z + 0.26]], tirsak: [0, -0.7, -0.6] });
function qur(kind: OdamKind, v: number): Q {
  const q = new Q(), p = <T>(a: T[], k = 1): T => a[(v * k + k) % a.length], k: Kiyim = {};
  const velo = (ay: boolean, savat: boolean, kiy: Kiyim): ((x: number, y: number, z: number) => THREE.Vector3) => { const kr = 0.55 + (v % 3) * 0.5, P = velosiped(q, p(VELO), ay, kr, savat); return gavda(q, { bel: [0, 1.045, -0.285], egil: 0.3, bosh: 0.06, oyoq: P.map(a => [a[0] * 0.92, a[1] + 0.1, a[2] - 0.075]) as [P3, P3], tovon: [-0.12, -0.2], qol: [[-0.272, 1.075, 0.12], [0.272, 1.075, 0.12]], tirsak: [0, -1, -0.35] }, kiy); };
  const ryukzak = (T: (x: number, y: number, z: number) => THREE.Vector3): void => { const c = TON.soch; const a = (y: number, z: number): H => { const o = T(0, y, z); return [o.x, o.y, o.z, 0.13, 0.075]; }; loft(q, c, [a(0.06, -0.18), a(0.2, -0.185), a(0.36, -0.175), a(0.44, -0.15)], 10, 1, 0.5); for (const s of [-1, 1]) q.tube(c, [[0.45, -0.09], [0.47, 0.03], [0.36, 0.125], [0.2, 0.1], [0.12, -0.08]].map(([y, z]) => { const o = T(s * 0.105, y, z); return [o.x, o.y, o.z] as P3; }), 0.014, 10, 5); };
  switch (kind) {
    case 'erkak': gavda(q, YUR(1, 1), { ...k, uzunYeng: v % 2 === 0 }); break;
    case 'ayol': { gavda(q, { ...YUR(v % 3 !== 2 ? 0.3 : 0.8, 0.5), qol: [[-0.235, 0.9, 0.12], [0.24, 0.95, 0.1]] }, { ...k, ayol: true, koylak: v % 3 !== 2, bosh: v % 3 === 1 ? 'romol' : 'uzun' }); const c = TON.soch; loft(q, c, [[-0.25, 0.5, 0.12, 0.035, 0.13], [-0.25, 0.64, 0.12, 0.045, 0.14]], 8, 1, 0.1); q.tube(c, [[-0.25, 0.64, 0.02], [-0.25, 0.83, 0.1], [-0.25, 0.83, 0.15], [-0.25, 0.64, 0.23]], 0.007, 10, 5); break; }
    case 'talaba': ryukzak(gavda(q, { ...YUR(0.95, 0.8), qol: [[-0.24, 0.92, -0.12], [0.1, 1.27, 0.2]] }, { ...k, bosh: v % 2 ? 'kepka' : 'soch' })); break;
    case 'bola': ryukzak(gavda(q, YUR(0.85, 0.8), { ...k, shorti: v % 2 === 0, bosh: v % 2 ? 'uzun' : 'kepka' })); break;
    case 'keksa': gavda(q, { bel: [0, 0.905, 0], egil: 0.16, oyoq: [[-0.09, 0.085, 0.15], [0.09, 0.12, -0.17]], tovon: [0.08, -0.3], qol: [[-0.24, 0.92, -0.06], [0.27, 0.93, 0.27]] }, { ...k, uzunYeng: true, bosh: 'doppi' }); truba(q, PO, [0.28, 0.0, 0.42], [0.275, 0.87, 0.335], 0.011); truba(q, PO, [0.275, 0.87, 0.28], [0.275, 0.87, 0.4], 0.013); break;
    case 'kutayotgan': gavda(q, { bel: [0, 0.925, 0], egil: 0.0, bosh: v % 2 ? 0.05 : 0.3, oyoq: [[-0.1, 0.085, 0.03], [0.11, 0.085, -0.04]], tovon: [0, 0], qol: v % 2 ? [[-0.24, 0.88, 0.02], [0.24, 0.88, 0.03]] : [[-0.25, 0.88, 0.03], [0.09, 1.2, 0.24]] }, { ...k, uzunYeng: v % 3 === 0, ayol: v % 2 === 1, bosh: v % 2 ? 'uzun' : 'soch' }); if (v % 2 === 0) { const g = new THREE.BoxGeometry(0.072, 0.15, 0.009); g.rotateX(-0.6); q.add(PO, g, [0.05, 1.28, 0.3]); } break;
    case 'otirgan': gavda(q, OTIR(0.44), { ...k, uzunYeng: v % 2 === 1 }); break;
    case 'otirgan_ayol': gavda(q, OTIR(0.44), { ...k, ayol: true, koylak: v % 2 === 0, bosh: 'uzun' }); break;
    case 'kolyaska': { gavda(q, { ...YUR(0.8, 0), egil: 0.1, qol: [[-0.2, 1.02, 0.37], [0.2, 1.02, 0.37]] }, { ...k, ayol: true, bosh: 'uzun', uzunYeng: true }); const c = p(['#8a9aa6', '#b59a88', '#8fa38f']); truba(q, PO, [-0.24, 1.03, 0.44], [0.24, 1.03, 0.44], 0.016);
      for (const s of [-1, 1]) { truba(q, PO, [s * 0.24, 1.03, 0.44], [s * 0.24, 0.2, 1.22], 0.011); truba(q, PO, [s * 0.24, 0.62, 0.83], [s * 0.24, 0.17, 0.62], 0.011); gildirak(q, s * 0.27, 0.15, 0.6, 0.135, 0.016, 4); gildirak(q, s * 0.27, 0.11, 1.24, 0.095, 0.016, 4); }
      loft(q, c, [[0, 0.62, 0.56, 0.17, 0.05], [0, 0.6, 0.7, 0.21, 0.12], [0, 0.6, 0.98, 0.21, 0.12], [0, 0.65, 1.2, 0.17, 0.06]], 10, 2); const kz = new THREE.SphereGeometry(0.235, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5); kz.scale(0.95, 1, 1.05); kz.rotateX(-0.75); q.add(c, kz, [0, 0.7, 0.8]); q.box(PO, 0.4, 0.02, 0.4, 0, 0.27, 0.88); break; }
    case 'aravacha': { gavda(q, { ...OTIR(0.5, -0.04), oyoq: [[-0.09, 0.2, 0.42], [0.09, 0.2, 0.42]], qol: [[-0.285, 0.68, 0.08], [0.285, 0.68, 0.08]], egil: 0.03 }, { ...k, uzunYeng: v % 2 === 0 }); q.box(PO, 0.42, 0.05, 0.42, 0, 0.475, 0.03, 0.015); const o = new THREE.BoxGeometry(0.42, 0.44, 0.035); o.rotateX(-0.1); q.add(PO, o, [0, 0.72, -0.2]);
      for (const s of [-1, 1]) { gildirak(q, s * 0.29, 0.305, -0.08, 0.29, 0.015, 9); q.add('#aeb6ba', new THREE.TorusGeometry(0.262, 0.007, 4, 20), [s * 0.325, 0.305, -0.08], Math.PI / 2); gildirak(q, s * 0.2, 0.075, 0.33, 0.058, 0.016, 2); truba(q, PO, [s * 0.215, 0.92, -0.24], [s * 0.215, 0.3, -0.16], 0.012); truba(q, PO, [s * 0.215, 0.92, -0.24], [s * 0.215, 0.92, -0.34], 0.015); truba(q, PO, [s * 0.215, 0.46, -0.16], [s * 0.215, 0.46, 0.26], 0.012); truba(q, PO, [s * 0.215, 0.46, 0.26], [s * 0.12, 0.13, 0.45], 0.011); truba(q, PO, [s * 0.2, 0.46, 0.24], [s * 0.2, 0.1, 0.32], 0.01); q.box(PO, 0.12, 0.015, 0.2, s * 0.1, 0.115, 0.47); } break; }
    case 'velosipedchi': velo(false, false, { ...k, bosh: 'dubulgʻa', uzunYeng: v % 2 === 0 }); break;
    case 'velosipedchi_ayol': velo(true, true, { ...k, ayol: true, bosh: v % 2 ? 'uzun' : 'dubulgʻa' }); break;
    case 'kuryer': { const T = velo(false, false, { ...k, uzunYeng: true, bosh: 'dubulgʻa' }), o = T(0, 0.27, -0.3), g = new THREE.BoxGeometry(0.42, 0.44, 0.38), t = new THREE.BoxGeometry(0.43, 0.03, 0.39); g.rotateX(0.3); t.rotateX(0.3); q.add('#7db58f', g, [o.x, o.y, o.z]); const u = T(0, 0.5, -0.3); q.add('#f2f1ec', t, [u.x, u.y, u.z]); break; }
  }
  return q;
}
/** Kontur: sharpa qismlari normal boʻylab 11 mm kengaytirilib, faqat orqa yuzlari chiziladi */
function kontur(q: Q, w = 0.011): THREE.BufferGeometry | null {
  const a = [...q.g].filter(([m]) => SHARPA.has(m)).flatMap(([, l]) => l).map(g => { const c = g.clone(), P = c.attributes.position, N = c.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * w, P.getY(i) + N.getY(i) * w, P.getZ(i) + N.getZ(i) * w); return c; });
  return a.length ? mergeVertices(mergeGeometries(a), 1e-4) : null;
}
const mats = new Map<string, THREE.Material>(), kesh = new Map<string, Map<string, THREE.BufferGeometry>>();
const mat = (c: string, oq: boolean): THREE.Material => { const key = c + (oq ? 'o' : ''); let m = mats.get(key); if (!m) { const sh = SHARPA.has(c); m = c === KON ? new THREE.MeshBasicMaterial({ color: oq ? '#9c978d' : KON, side: THREE.BackSide }) : new THREE.MeshStandardMaterial({ color: oq && !sh ? new THREE.Color(c).lerp(new THREE.Color('#f4f2ee'), 0.6) : c, roughness: 0.9, ...(sh ? { emissive: new THREE.Color(c), emissiveIntensity: 0.16 } : {}) }); m.name = c === KON ? 'kontur' : c; mats.set(key, m); } return m; };
/** v — qomat, bosh kiyim va poza varianti (0–5); oq — oq maket uslubi. Geometriya keshlanadi. */
export function buildOdam(kind: OdamKind, v = 0, oq = false): THREE.Group {
  v = ((v % 6) + 6) % 6; const id = `${kind}/${v}`; let g = kesh.get(id); if (!g) { const q = qur(kind, v), k = kontur(q); g = new Map([...q.g].map(([m, a]) => [m, mergeVertices(mergeGeometries(a), 1e-4)] as const)); if (k) g.set(KON, k); kesh.set(id, g); }
  const o = new THREE.Group(); o.name = ODAM[kind]; o.userData.odam = kind; if (kind === 'bola') o.scale.setScalar(0.72); else if (kind.startsWith('ayol') || kind === 'otirgan_ayol') o.scale.setScalar(0.95);
  g.forEach((geo, c) => { const e = new THREE.Mesh(geo, mat(c, oq)); e.castShadow = e.receiveShadow = c !== KON; o.add(e); });
  return o;
}
