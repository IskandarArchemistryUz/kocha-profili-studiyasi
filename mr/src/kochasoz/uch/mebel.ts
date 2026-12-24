/**
 * Koʻcha mebeli 3D (24.12.2026): 12 model, oʻzimiz chizgan umumiy shakllar, brendsiz.
 * Gabaritlar — Toshkent dizayn kodi, 4-jild katalogi (kod — `dk`); shakl ishlab chiqaruvchi buyumining nusxasi emas.
 * Ranglar — katalogdagi RAL 7016 + och dubning ekran uchun yumshatilgan tusi (hujjatda asl kod yoziladi).
 * Oʻqlar: uzunlik X boʻylab, old tomon +Z, +Y tepaga; nol nuqta — yer sathida, markazda. Fonarda yoʻl tomoni +Z.
 */
import * as THREE from 'three';
import { tr } from '../../i18n';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type MebelKind = 'fonar1' | 'fonar2' | 'fonarp' | 'skameyka' | 'skameyka_s' | 'urna' | 'bekat' | 'velo' | 'bollard' | 'vazon' | 'panjara' | 'kafe' | 'brt' | 'trambekat'
  | 'iqlim' | 'svetofor' | 'belgi' | 'stela' | 'favvoracha' | 'zaryad' | 'tosiq' | 'kiosk' | 'urna3' | 'vazon_d' | 'samokat' | 'pergola' | 'velonaves' | 'parklet' | 'shpalera' | 'buta' | 'pavilyon' | 'peshtaxta' | 'yuk' | 'taksibelgi';
export const MEBEL: Record<MebelKind, { name: string; w: number; d: number; h: number; dk: string }> = {
  fonar1: { name: 'Yoʻl fonari, bir shoxli', w: 0.3, d: 1.9, h: 8, dk: 'О2.2' }, fonar2: { name: 'Yoʻl fonari, ikki shoxli', w: 0.3, d: 3.8, h: 10, dk: 'О1.2' }, fonarp: { name: 'Piyoda fonari', w: 0.5, d: 0.5, h: 4, dk: 'О4.1' },
  skameyka: { name: 'Skameyka, suyanchiqli', w: 1.8, d: 0.6, h: 0.84, dk: 'С2' }, skameyka_s: { name: 'Skameyka, suyanchiqsiz', w: 1.8, d: 0.5, h: 0.43, dk: 'С4' }, urna: { name: 'Urna', w: 0.4, d: 0.4, h: 0.6, dk: 'У1.1' },
  bekat: { name: 'Bekat pavilyoni', w: 4.295, d: 1.855, h: 2.55, dk: 'ПВ2.1' }, velo: { name: 'Velo tirgak', w: 0.8, d: 0.06, h: 0.816, dk: 'В1.1' }, bollard: { name: 'Bollard', w: 0.114, d: 0.114, h: 1, dk: 'Б2.2' },
  vazon: { name: 'Vazon, chiziqli', w: 1.5, d: 0.45, h: 0.45, dk: 'И5.1' }, panjara: { name: 'Daraxt panjarasi', w: 1.84, d: 1.84, h: 0.058, dk: 'И14.3' }, kafe: { name: 'Kafe soyaboni, stol va stullar', w: 1.8, d: 1.8, h: 2.46, dk: 'И3.1' },
  /* oʻrtadagi platformalar: L — tekis qismi, ikki uchida qoʻshimcha 3,6 m rampa (1:12).
   * brt — 30 × 4 m: ShNQ 2.07.01-23, 394-band (bir necha yoʻnalishli bekat ≥ 30 m), eni — Koʻchasoz qoidasi (ITDP).
   * trambekat — 32 × 3 m: vagon 27 m + 5 m (SNiP 2.05.09-90, eni ≥ 1,5 m); oʻzbek normasi bilan solishtirilmagan. Balandlik 0,3 m — andoza. */
  brt: { name: 'BRT bekati (yoʻl oʻrtasida)', w: 37.2, d: 4, h: 3.6, dk: '' }, trambekat: { name: 'Tramvay bekati', w: 39.2, d: 3, h: 3.2, dk: '' },
  /* Issiqqa moslangan bekat: quyosh hisobi bilan (41,3° sh.k., 21-iyul 9–18). Kozirok osti 2,3 m, tablo osti 2,25 m — bosh tegmaydi. */
  iqlim: { name: 'Bekat, issiq iqlim uchun', w: 7.2, d: 3.2, h: 3.02, dk: '' },
  svetofor: { name: 'Piyoda svetofori', w: 0.3, d: 0.4, h: 3.1, dk: '' }, belgi: { name: 'Yoʻl belgisi', w: 0.6, d: 0.1, h: 2.9, dk: '' }, stela: { name: 'Navigatsiya stelasi', w: 0.62, d: 0.16, h: 2.3, dk: '' },
  favvoracha: { name: 'Ichimlik favvorasi', w: 0.36, d: 0.36, h: 0.95, dk: 'И7.1' }, zaryad: { name: 'Zaryad stansiyasi', w: 0.32, d: 0.33, h: 0.8, dk: 'И11.1' }, tosiq: { name: 'Transport toʻsigʻi', w: 1.47, d: 0.05, h: 0.7, dk: 'И13.1' },
  kiosk: { name: 'Kiosk', w: 3, d: 2.5, h: 3, dk: '' }, urna3: { name: 'Saralash urnasi', w: 1.2, d: 0.4, h: 1, dk: 'У5.3' }, vazon_d: { name: 'Vazon, doira', w: 1.3, d: 1.3, h: 0.75, dk: 'И4.1' },
  samokat: { name: 'Samokat turargohi', w: 3, d: 1.5, h: 1.15, dk: '' }, pergola: { name: 'Pergola', w: 3.5, d: 2.9, h: 3.09, dk: 'ПВ5.1' }, velonaves: { name: 'Velo turargoh, tomli', w: 4, d: 2, h: 2.75, dk: 'В3.1' },
  parklet: { name: 'Parklet', w: 5, d: 2.1, h: 2.5, dk: '' },   // avtoturargoh oʻrnida; old tomoni (+Z) — yoʻlak
  shpalera: { name: 'Shpalera (2 m boʻlak)', w: 2, d: 0.55, h: 1.75, dk: '' }, buta: { name: 'Buta', w: 1.1, d: 1.0, h: 0.8, dk: '' },
  pavilyon: { name: 'Savdo pavilyoni', w: 6.4, d: 3.2, h: 3.4, dk: 'P2.3 4.4.3' }, peshtaxta: { name: 'Ochiq savdo peshtaxtasi', w: 2, d: 1.2, h: 2.6, dk: 'P2.3 4.4.5' },
  yuk: { name: 'Yuk tushirish joyi belgisi', w: 7.6, d: 2.2, h: 0.02, dk: '' }, taksibelgi: { name: 'Taksi joyi belgisi', w: 5.8, d: 2.2, h: 0.02, dk: '' },
};
const RANG: Record<string, [string, number, number]> = { metall: ['#6b757b', 0.5, 0.15], yogoch: ['#d3b688', 0.75, 0], beton: ['#dedbd5', 0.9, 0], mato: ['#f5f3ec', 0.9, 0], nur: ['#fff3d2', 0.4, 0], shisha: ['#b4c6cf', 0.08, 0.1], tuproq: ['#93806f', 1, 0], barg: ['#93ad86', 0.9, 0], barg2: ['#a9c09b', 0.9, 0], ekran: ['#eef1f1', 0.4, 0], ichi: ['#565f65', 0.9, 0], plita: ['#e3dfd6', 0.95, 0], taktil: ['#ead3a0', 0.9, 0], yashil: ['#7db58f', 0.6, 0], oq: ['#f2f1ec', 0.55, 0], kok: ['#7d9cc0', 0.6, 0], dk: ['#4f8f97', 0.6, 0], qizil: ['#cf8a80', 0.6, 0], tiniq: ['#c3d2d8', 0.05, 0.1], panel: ['#66768a', 0.35, 0.1], sariq: ['#dcb65f', 0.85, 0], suv: ['#a9cbd8', 0.15, 0.1] };
const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (n: string): THREE.MeshStandardMaterial => { let m = mats.get(n); if (!m) { const [c, r, me] = RANG[n]; m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }); m.name = n; if (n === 'nur') { m.emissive.set('#ffe9b8'); m.emissiveIntensity = 0.5; } if (n === 'shisha' || n === 'tiniq') { m.transparent = true; m.opacity = n === 'tiniq' ? 0.16 : 0.38; m.side = THREE.DoubleSide; m.depthWrite = false; } if (n === 'mato') m.side = THREE.DoubleSide; mats.set(n, m); } return m; };

type G = Map<string, THREE.BufferGeometry[]>;
export type P3 = [number, number, number];
export class Q {
  g: G = new Map();
  add(m: string, x: THREE.BufferGeometry, at: P3 = [0, 0, 0], ry = 0): this { const y = x.index ? x.toNonIndexed() : x.clone(); y.deleteAttribute('uv'); if (ry) y.rotateY(ry); y.translate(...at); this.g.set(m, [...(this.g.get(m) ?? []), y]); return this; }
  box(m: string, w: number, h: number, d: number, x: number, y: number, z: number, r = 0): this { return this.add(m, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), [x, y, z]); }
  tube(m: string, p: P3[], r: number, seg = 14, k = 7, closed = false): this { return this.add(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(...a)), closed, 'centripetal'), seg, r, k, closed)); }
  lathe(m: string, p: [number, number][], seg = 12, at: P3 = [0, 0, 0]): this { return this.add(m, new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), seg), at); }
  bar(m: string, a: P3, b: P3, w: number, h = w): this { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3().subVectors(B, A), x = new THREE.BoxGeometry(w, d.length(), h); x.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return this.add(m, x, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); }
}
/** Konussimon ustun: tag plitasi, xizmat eshikchasi, ingichkalashgan tana */
function ustun(q: Q, H: number, r0: number, r1: number): void {
  q.lathe('metall', [[r0 * 2.1, 0], [r0 * 2.1, 0.03], [r0 * 1.35, 0.05], [r0 * 1.3, 0.9], [r0, 1.0], [r1, H]], 12); q.box('ichi', r0 * 1.1, 0.3, 0.012, 0, 0.6, -r0 * 1.27);
}
/** LED yoritgich boshi: yassi, uchi ingichka; pastida nur beruvchi yuza */
function bosh(q: Q, y: number, z: number, s: 1 | -1, L = 0.72): void {
  const sh = new THREE.Shape(); sh.moveTo(-0.06, 0); sh.lineTo(0.06, 0); sh.quadraticCurveTo(0.15, 0.16, 0.14, L * 0.6); sh.quadraticCurveTo(0.12, L, 0, L); sh.quadraticCurveTo(-0.12, L, -0.14, L * 0.6); sh.quadraticCurveTo(-0.15, 0.16, -0.06, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 4 }); g.rotateX(Math.PI / 2); if (s < 0) g.rotateY(Math.PI);
  q.add('metall', g, [0, y + 0.03, z]); q.box('nur', 0.19, 0.012, L * 0.55, 0, y - 0.036, z + s * L * 0.55);
}
type P2 = [number, number];
/** Egri chiziq boʻylab metall lenta (z, y): qalinligi t0 → t1, eni — X boʻylab. Skameyka va bekat qovurgʻalari shundan. */
function lenta(q: Q, m: string, p: P2[], t0: number, t1: number, eni: number, x: number, seg = 14): void {
  const c = p.length > 2 ? new THREE.SplineCurve(p.map(a => new THREE.Vector2(...a))) : new THREE.LineCurve(new THREE.Vector2(...p[0]), new THREE.Vector2(...p[1])), n = p.length > 2 ? seg : 1, A: THREE.Vector2[] = [], B: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n, o = c.getPointAt(u), t = c.getTangentAt(u), k = (t0 + (t1 - t0) * u) / 2; A.push(new THREE.Vector2(o.x - t.y * k, o.y + t.x * k)); B.unshift(new THREE.Vector2(o.x + t.y * k, o.y - t.x * k)); }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([...A, ...B]), { depth: eni, bevelEnabled: false }); g.translate(0, 0, -eni / 2); g.rotateY(-Math.PI / 2); q.add(m, g, [x, 0, 0]);
}
/** Reyka: boʻylama yogʻoch, qirralari olingan; (z, y) — markazi, a — qiyaligi */
function reyka(q: Q, w: number, b: number, h: number, x: number, y: number, z: number, a = 0): void {
  const f = 0.007, u = b / 2, v = h / 2, g = new THREE.ExtrudeGeometry(new THREE.Shape(([[-u, -v], [u, -v], [u, v - f], [u - f, v], [f - u, v], [-u, v - f]] as P2[]).map(e => new THREE.Vector2(...e))), { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateZ(a); g.rotateY(-Math.PI / 2); q.add('yogoch', g, [x, y, z]);
}
/** Skameyka: ikki yonida va oʻrtasida egma metall qovurgʻa, ustidan uzluksiz yogʻoch reykalar. Old tomoni +Z. */
const OTIR: P2[] = [[0.262, 0.396], [0.235, 0.428], [0.17, 0.44], [0.05, 0.432], [-0.07, 0.42], [-0.145, 0.434], [-0.19, 0.5], [-0.222, 0.6], [-0.252, 0.72], [-0.278, 0.83]];
function orindiq(q: Q, w: number, cx: number, cy: number, cz: number, back = true, tirsak: number[] = [-1, 1]): void {
  const b = new Q(), P: P2[] = back ? OTIR : [[0.225, 0.372], [0.2, 0.404], [0.14, 0.415], [0, 0.415], [-0.14, 0.415], [-0.2, 0.404], [-0.225, 0.372]];
  const c = new THREE.SplineCurve(P.map(a => new THREE.Vector2(...a))), L = c.getLength(), n = Math.round(L / 0.062);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, o = c.getPointAt(u), t = c.getTangentAt(u); reyka(b, w, L / n - 0.011, 0.03, 0, o.y, o.x, Math.atan2(-t.y, -t.x)); }
  // qovurgʻa — reykalar tagidan 34 mm ichkarida, oyoqlar undan silliq chiqadi
  const ich: P2[] = []; for (let i = 0; i <= 12; i++) { const u = 0.03 + 0.94 * i / 12, o = c.getPointAt(u), t = c.getTangentAt(u); ich.push([o.x - t.y * 0.034, o.y + t.x * 0.034]); }
  const oraliq = w > 2 ? 3 : 2, X = Array.from({ length: oraliq }, (_, i) => -w / 2 + 0.2 + i * (w - 0.4) / (oraliq - 1));
  for (const x of X) {
    lenta(b, 'metall', ich, 0.034, back ? 0.02 : 0.034, 0.05, x, 18);
    if (back) { lenta(b, 'metall', [[0.12, 0.395], [0.185, 0.33], [0.215, 0.18], [0.232, 0.012]], 0.05, 0.03, 0.05, x, 8); lenta(b, 'metall', [[-0.06, 0.385], [-0.135, 0.33], [-0.19, 0.18], [-0.232, 0.012]], 0.05, 0.03, 0.05, x, 8); }
    else for (const k of [-1, 1]) lenta(b, 'metall', [[k * 0.07, 0.372], [k * 0.135, 0.31], [k * 0.165, 0.17], [k * 0.182, 0.012]], 0.045, 0.03, 0.05, x, 8);
    for (const k of [-1, 1]) b.box('metall', 0.08, 0.012, 0.1, x, 0.006, k * (back ? 0.236 : 0.186)).box('ichi', 0.02, 0.01, 0.02, x, 0.016, k * (back ? 0.268 : 0.216));   // tovon plitasi, ankerlar
  }
  b.bar('metall', [X[0], 0.355, back ? 0.03 : 0], [X[X.length - 1], 0.355, back ? 0.03 : 0], 0.03);   // boʻylama bogʻlovchi
  if (back) for (const k of tirsak) { const x = k * (w / 2 - 0.2); lenta(b, 'metall', [[0.205, 0.43], [0.232, 0.53], [0.218, 0.622], [0.15, 0.652], [0, 0.645], [-0.222, 0.62]], 0.026, 0.02, 0.04, x, 14); reyka(b, 0.055, 0.27, 0.018, x, 0.668, 0.035); }
  b.g.forEach((l, m) => l.forEach(e => q.add(m, e, [cx, cy, cz])));
}
const barglar = (q: Q, x0: number, x1: number, y: number, dz: number, n: number): void => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.399, l = 0.3 + 0.16 * Math.abs(Math.sin(i * 1.7)), g = new THREE.ConeGeometry(0.026, l, 4, 1, true); g.translate(0, l / 2, 0); g.rotateZ(0.42 * Math.sin(a)); g.rotateX(0.42 * Math.cos(a * 1.3)); q.add(i % 3 ? 'barg' : 'barg2', g, [x0 + (x1 - x0) * t, y, dz * Math.sin(a)]); } };

/** Barg sirti: nuqtalar notekis suriladi, yuzalar qirrali qoladi */
function barq(g: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = (a: number): number => Math.sin(x * 23.1 + a) * Math.cos(y * 19.7 + a * 1.7) + 0.7 * Math.sin(z * 27.3 + x * 11 + a * 2.3); P.setXYZ(i, x + k * 0.5 * n(1), y + k * 0.6 * n(2.4), z + k * n(4.1)); }
  const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f;
}
/** Yoʻl belgisi chizigʻi: joy konturi, qiya — ichida qiya chiziqlar (yuk tushirish). Boshidagi yozuv — buildMebel da */
function belgi(q: Q, w: number, d: number, qiya: boolean): void {
  for (const s of [-1, 1]) q.box('sariq', w, 0.012, 0.1, 0, 0.012, s * (d / 2 - 0.05)).box('sariq', 0.1, 0.012, d, s * (w / 2 - 0.05), 0.012, 0);
  if (qiya) for (let x = -w / 2 + 0.5; x < w / 2 - d + 0.3; x += 0.8) { if (x < -w / 2 + 1.0) continue; q.bar('sariq', [x, 0.012, -d / 2 + 0.1], [x + d - 0.2, 0.012, d / 2 - 0.1], 0.07, 0.012); }
}
/** Osma tablo korpusi: yoʻlakka koʻndalang (piyoda yurib kelayotganda oʻqiydi), ekranlari ikki yuzda — TABLO */
function osma(q: Q, x: number, yTom: number, z: number, h = 0.34): void { q.box('ichi', 0.09, h, 1.24, x, yTom - 0.03 - h / 2, z, 0.015); for (const k of [-1, 1]) q.box('metall', 0.03, 0.08, 0.03, x, yTom + 0.02, z + k * 0.45); }
/** Oʻrta platforma: +Z — chiqish (transport) tomoni, −Z — qatnov tomoni, panjara bilan toʻsilgan */
function platforma(q: Q, L: number, W: number, tomlar: [number, number][], H: number, ustQ: number): void {
  const y = 0.3, R = 3.6, zo = -W / 2 + 0.55, zt = W / 2 - 0.45;
  const pr = new THREE.Shape(); pr.moveTo(-L / 2 - R, 0); pr.lineTo(-L / 2 - R, 0.02); pr.lineTo(-L / 2, y); pr.lineTo(L / 2, y); pr.lineTo(L / 2 + R, 0.02); pr.lineTo(L / 2 + R, 0); pr.lineTo(-L / 2 - R, 0);
  q.add('plita', new THREE.ExtrudeGeometry(pr, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2)); q.box('beton', L, 0.05, 0.22, 0, y - 0.018, W / 2 - 0.11);
  q.box('taktil', L - 0.4, 0.012, 0.4, 0, y + 0.005, zt - 0.02);                          // taktil tasma: chetdan ≈ 0,5 m
  for (const s of [-1, 1]) q.box('taktil', 0.6, 0.012, W - 1.1, s * (L / 2 - 0.35), y + 0.006, -0.1);
  // qatnov tomonidagi panjara (rampada ham davom etadi)
  const n = Math.round(L / 2), st = L / n, zb = -W / 2 + 0.08; for (let i = 0; i <= n; i++) q.box('metall', 0.045, 1.05, 0.045, -L / 2 + i * st, y + 0.525, zb);
  q.box('metall', L, 0.05, 0.05, 0, y + 1.07, zb).box('metall', L, 0.03, 0.03, 0, y + 0.12, zb); for (let i = 0; i < n; i++) q.box('shisha', st - 0.1, 0.82, 0.01, -L / 2 + (i + 0.5) * st, y + 0.58, zb);
  for (const s of [-1, 1]) for (const z of [zb, -zb]) q.bar('metall', [s * L / 2, y + 1.07, z], [s * (L / 2 + R), 1.0, z], 0.045).bar('metall', [s * (L / 2 + R), 0, z], [s * (L / 2 + R), 1.0, z], 0.045).bar('metall', [s * (L / 2 + R / 2), 0.15, z], [s * (L / 2 + R / 2), 1.2, z], 0.04).bar('metall', [s * L / 2, y, z], [s * L / 2, y + 1.07, z], 0.045);
  for (const [xc, T] of tomlar) {
    // tom: yupqa, qatnov tomonga qiya, old cheti koʻtarilgan; tagida yorugʻlik chizigʻi
    const D = W - 0.5, t = new THREE.Shape(), a = -W / 2 + 0.1, b = a + D; t.moveTo(a, H - 0.3); t.lineTo(b, H - 0.1); t.lineTo(b, H); t.lineTo(a, H - 0.16); t.lineTo(a, H - 0.3); const g = new THREE.ExtrudeGeometry(t, { depth: T, bevelEnabled: false }); g.translate(0, 0, -T / 2); g.rotateY(-Math.PI / 2); g.translate(xc, 0, 0); q.add('metall', g);
    q.box('yogoch', T - 0.3, 0.02, D * 0.5, xc, H - 0.255, a + D * 0.42).box('nur', T - 0.6, 0.015, 0.05, xc, H - 0.16, b - 0.6); q.box('yashil', T + 0.01, 0.1, 0.012, xc, H - 0.05, b + 0.006);
    const m = Math.max(2, Math.round(T / ustQ) + 1), sx = (T - 1) / (m - 1);
    for (let i = 0; i < m; i++) { const x = xc - T / 2 + 0.5 + i * sx; q.box('metall', 0.11, H - 0.3 - y, 0.16, x, (H - 0.3 + y) / 2, zo).bar('metall', [x, H - 0.75, zo + 0.05], [x, H - 0.24, zo + D * 0.42], 0.07, 0.07);
      if (i < m - 1) { q.box('shisha', sx - 0.25, 1.9, 0.012, x + sx / 2, y + 1.25, zo).box('metall', sx - 0.12, 0.04, 0.04, x + sx / 2, y + 0.28, zo).box('metall', sx - 0.12, 0.04, 0.04, x + sx / 2, y + 2.22, zo);
        if (i % 2 === 0) orindiq(q, 1.8, x + sx / 2, y, zo + 0.42); else for (const h2 of [0.72, 0.98]) q.box('yogoch', 1.6, 0.05, 0.06, x + sx / 2, y + h2, zo + 0.14, 0.01); } }
    for (const k of [-1, 1]) osma(q, xc + k * T / 4, H - 0.3, 0.25);
    q.box('metall', 0.36, 0.45, 0.36, xc - T / 2 + 0.2, y + 0.225, zo + 0.35, 0.02);
  }
  for (const s of [-1, 1]) { const x = s * (L / 2 - 1.4); q.box('metall', 0.62, 2.5, 0.16, x, y + 1.25, zo - 0.1, 0.02).box('ekran', 0.5, 1.35, 0.17, x, y + 1.45, zo - 0.1).box('yashil', 0.63, 0.26, 0.17, x, y + 2.33, zo - 0.1); }   // navigatsiya stelasi
}
const QUR = {
  fonar1: (q: Q) => { ustun(q, 7.6, 0.085, 0.045); q.tube('metall', [[0, 7.5, 0], [0, 7.78, 0.05], [0, 7.93, 0.35], [0, 7.98, 1.1]], 0.034, 10); bosh(q, 7.965, 1.05, 1); },
  fonar2: (q: Q) => { ustun(q, 9.5, 0.1, 0.055); for (const s of [1, -1] as const) { q.tube('metall', [[0, 9.4, 0], [0, 9.68, s * 0.06], [0, 9.88, s * 0.4], [0, 9.95, s * 1.15]], 0.036, 10); bosh(q, 9.935, s * 1.1, s, 0.78); } },
  fonarp: (q: Q) => { q.lathe('metall', [[0.13, 0], [0.13, 0.02], [0.062, 0.03], [0.058, 3.89], [0.001, 3.89]], 12); q.lathe('metall', [[0.25, 3.89], [0.25, 3.985], [0.23, 4], [0.001, 4]], 24); q.lathe('nur', [[0.001, 3.885], [0.24, 3.885], [0.25, 3.89]], 24); q.box('ichi', 0.055, 0.22, 0.01, 0, 0.6, -0.058); },
  skameyka: (q: Q) => orindiq(q, 1.8, 0, 0, 0), skameyka_s: (q: Q) => orindiq(q, 1.8, 0, 0, 0, false),
  urna: (q: Q) => { const { w, h } = MEBEL.urna; q.box('beton', w, h - 0.08, w, 0, (h - 0.08) / 2, 0, 0.02).box('ichi', w - 0.08, 0.06, w - 0.08, 0, h - 0.06, 0); q.box('metall', w, 0.03, w, 0, h - 0.015, 0, 0.01); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) q.box('metall', 0.025, 0.07, 0.025, x * (w / 2 - 0.03), h - 0.06, z * (w / 2 - 0.03)); for (let i = -2; i <= 2; i++) q.box('yogoch', 0.055, h - 0.18, 0.012, i * 0.07, (h - 0.18) / 2 + 0.05, w / 2 + 0.004); },
  bekat: (q: Q) => {
    const { w, d, h } = MEBEL.bekat, x = w / 2 - 0.09, zb = -d / 2 + 0.25;
    const t = new THREE.Shape(); t.moveTo(-d / 2, h - 0.2); t.lineTo(d / 2, h - 0.07); t.lineTo(d / 2, h); t.lineTo(-d / 2, h - 0.08); t.lineTo(-d / 2, h - 0.2); const g = new THREE.ExtrudeGeometry(t, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); q.add('metall', g);   // tom: old tomoni koʻtarilgan
    q.box('nur', w - 0.5, 0.012, 0.05, 0, h - 0.155, 0.25);
    for (const px of [-x, -x / 3, x / 3, x]) q.box('metall', 0.08, h - 0.16, 0.08, px, (h - 0.16) / 2, zb);
    for (let i = 0; i < 3; i++) { const a = -x + i * 2 * x / 3 + 0.05, b = a + 2 * x / 3 - 0.1; q.box('shisha', b - a, 1.95, 0.012, (a + b) / 2, 1.24, zb); q.box('metall', b - a, 0.035, 0.035, (a + b) / 2, 0.25, zb).box('metall', b - a, 0.035, 0.035, (a + b) / 2, 2.23, zb); }
    q.box('metall', 0.14, 2.25, 1.2, -x, 1.125, zb + 0.68, 0.02).box('ekran', 0.012, 1.72, 1.02, -x + 0.075, 1.28, zb + 0.68).box('ekran', 0.012, 1.72, 1.02, -x - 0.075, 1.28, zb + 0.68);   // axborot paneli
    q.box('shisha', 0.012, 1.95, 0.85, x, 1.24, zb + 0.5).box('metall', 0.05, 2.25, 0.05, x, 1.125, zb + 0.95);
    orindiq(q, 1.8, 0.35, 0, zb + 0.4);
  },
  velo: (q: Q) => { const { w, h } = MEBEL.velo, r = 0.03, x = w / 2 - r; q.tube('metall', [[-x, 0, 0], [-x, 0.3, 0], [-x, h - 0.24, 0], [-x + 0.07, h - 0.09, 0], [-x + 0.22, h - r, 0], [x - 0.22, h - r, 0], [x - 0.07, h - 0.09, 0], [x, h - 0.24, 0], [x, 0.3, 0], [x, 0, 0]], r * 0.98, 30, 8); for (const s of [-1, 1]) q.lathe('metall', [[0.07, 0], [0.07, 0.01], [0.001, 0.01]], 12, [s * x, 0, 0]); q.box('metall', 2 * x, 0.04, 0.02, 0, 0.36, 0); },
  bollard: (q: Q) => { q.lathe('metall', [[0.08, 0], [0.08, 0.012], [0.057, 0.02], [0.057, 0.84]], 14); q.lathe('ekran', [[0.057, 0.84], [0.057, 0.9]], 14); q.lathe('metall', [[0.057, 0.9], [0.057, 0.985], [0.045, 1], [0.001, 1]], 14); },
  vazon: (q: Q) => {
    const { w, d, h } = MEBEL.vazon, v = (k: number, y: number): THREE.Vector3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * (w / 2 - k), y, b * (d / 2 - k))), A = v(0.05, 0), B = v(0, h), C = v(0.045, h), D = v(0.05, h - 0.06), p: number[] = [];
    [[A, B], [B, C], [C, D]].forEach(([a, b]) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const k of [a[i], b[j], a[j], a[i], b[i], b[j]]) p.push(k.x, k.y, k.z); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); q.add('beton', g).box('tuproq', w - 0.09, 0.01, d - 0.09, 0, h - 0.06, 0); barglar(q, -w / 2 + 0.06, w / 2 - 0.06, h - 0.06, 0.13, 70);
  },
  panjara: (q: Q) => {
    const { w } = MEBEL.panjara, t = 0.03, y = 0.0; for (const s of [-1, 1]) q.box('metall', w, t, 0.05, 0, y + t / 2, s * (w / 2 - 0.025)).box('metall', 0.05, t, w - 0.1, s * (w / 2 - 0.025), y + t / 2, 0);
    q.box('tuproq', w - 0.1, 0.008, w - 0.1, 0, 0.006, 0); const R = 0.32;
    for (let i = 0; i < 13; i++) { const x = -w / 2 + 0.1 + i * (w - 0.2) / 12, c = Math.abs(x) < R ? Math.sqrt(R * R - x * x) : 0, L = w / 2 - 0.05; if (c) for (const s of [-1, 1]) q.box('metall', 0.055, t, L - c, x, y + t / 2, s * (L + c) / 2); else q.box('metall', 0.055, t, 2 * L, x, y + t / 2, 0); }
    q.lathe('metall', [[R, 0.004], [R, t + 0.002], [R + 0.05, t + 0.002], [R + 0.05, 0.004]], 20);
  },
  kafe: (q: Q) => {
    const { w, h } = MEBEL.kafe, a = w / 2, y0 = h - 0.32, c = new THREE.Vector3(0, h - 0.04, 0), k: P3[] = [[-a, y0, -a], [0, y0 + 0.03, -a], [a, y0, -a], [a, y0 + 0.03, 0], [a, y0, a], [0, y0 + 0.03, a], [-a, y0, a], [-a, y0 + 0.03, 0]], p: number[] = [];
    k.forEach((u, i) => { const v = k[(i + 1) % 8]; p.push(c.x, c.y, c.z, ...v, ...u); p.push(...u, ...v, v[0], v[1] - 0.12, v[2], ...u, v[0], v[1] - 0.12, v[2], u[0], u[1] - 0.12, u[2]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); q.add('mato', g);
    k.forEach(u => q.bar('metall', [0, h - 0.09, 0], [u[0] * 0.97, u[1] - 0.03, u[2] * 0.97], 0.018)); q.lathe('metall', [[0.24, 0], [0.24, 0.05], [0.04, 0.07], [0.028, 0.1], [0.028, h - 0.02], [0.001, h]], 12);
    q.lathe('yogoch', [[0.001, 0.72], [0.35, 0.722], [0.35, 0.74], [0.34, 0.75], [0.001, 0.75]], 24);
    for (let i = 0; i < 4; i++) { const r = i * Math.PI / 2 + Math.PI / 4, s = new Q(), W = 0.44, D = 0.44; s.box('yogoch', W, 0.025, D, 0, 0.45, 0, 0.01); for (const x of [-1, 1]) s.bar('metall', [x * (W / 2 - 0.02), 0, D / 2 - 0.02], [x * (W / 2 - 0.04), 0.44, D / 2 - 0.05], 0.022).bar('metall', [x * (W / 2 - 0.02), 0, -D / 2], [x * (W / 2 - 0.03), 0.8, -D / 2 - 0.03], 0.022); s.box('yogoch', W - 0.05, 0.16, 0.018, 0, 0.7, -D / 2 - 0.012, 0.006).box('metall', W - 0.05, 0.02, 0.02, 0, 0.43, D / 2 - 0.05);
      s.g.forEach((l, m) => l.forEach(e => q.add(m, e, [Math.sin(r) * -0.62, 0, Math.cos(r) * -0.62], r))); }
  },
  brt: (q: Q) => platforma(q, 30, 4, [[0, 19]], 3.6, 3.6),
  trambekat: (q: Q) => platforma(q, 32, 3, [[0, 22]], 3.2, 3.6),
} as Record<MebelKind, (q: Q) => void>;
Object.assign(QUR, {
  /* Avtobus +X tomondan keladi (yoʻlga qaragan yoʻlovchining chapi). Shu tomon va butun old tomon OCHIQ: ustun ham, panjara ham yoʻq, yon devor — tiniq shisha. */
  iqlim: (q: Q) => {
    const L = 7.2, zb = -1.12, X = [-3.3, -1.1, 1.1, 3.3], Y = (z: number): number => 2.6 + (z + 1.5) * 0.045;   // Y — shift sathi: orqaga (tarnovga) qiya
    for (const x of X) {   // egma qovurgʻa: ustun bukilib konsolga aylanadi, uchiga qarab ingichkalashadi
      lenta(q, 'metall', [[zb, 0.02], [zb, 0.9], [zb, 1.75], [zb + 0.05, 2.2], [zb + 0.24, 2.5], [zb + 0.62, 2.625], [0.4, 2.69], [1.46, 2.735]], 0.17, 0.06, 0.09, x, 26);
      q.box('metall', 0.24, 0.016, 0.3, x, 0.008, zb, 0.004); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box('ichi', 0.026, 0.022, 0.026, x + a * 0.085, 0.026, zb + b * 0.115);
    }
    // shift: yogʻoch reykalar qovurgʻalar orasida; ikki LED chiziq
    for (let b = 0; b < 3; b++) for (let i = 0; i < 17; i++) { const z = -0.78 + i * 0.128; if (i === 5 || i === 12) q.box('nur', 2.06, 0.02, 0.05, (X[b] + X[b + 1]) / 2, Y(z) + 0.035, z); else reyka(q, 2.1, 0.088, 0.026, (X[b] + X[b + 1]) / 2, Y(z) + 0.045, z, 0.045); }
    // ustki qobiq: oq, old cheti yumaloq, shiftdan 15 sm yuqorida — orasidan issiq havo chiqib ketadi
    const t = new THREE.Shape(), T = (z: number): number => Y(z) + 0.24; t.moveTo(-1.5, T(-1.5) - 0.05); t.lineTo(1.5, T(1.5) - 0.06); t.quadraticCurveTo(1.6, T(1.5) - 0.055, 1.6, T(1.5) - 0.025); t.quadraticCurveTo(1.6, T(1.5), 1.48, T(1.48)); t.lineTo(-1.5, T(-1.5)); const g = new THREE.ExtrudeGeometry(t, { depth: L, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -L / 2); g.rotateY(-Math.PI / 2); q.add('oq', g);
    for (const x of X) for (const z of [-0.6, 0.45, 1.3]) q.box('metall', 0.05, 0.17, 0.05, x, Y(z) + 0.1, z);
    for (const x of [-2.65, -0.9, 0.9, 2.65]) { const p = new THREE.BoxGeometry(1.62, 0.03, 1.02); p.rotateX(-0.045); q.add('panel', p, [x, T(0.35) + 0.035, 0.35]); for (let k = 1; k < 4; k++) { const r = new THREE.BoxGeometry(0.012, 0.004, 1.0); r.rotateX(-0.045); q.add('oq', r, [x - 0.81 + k * 0.405, T(0.35) + 0.052, 0.35]); } }   // quyosh panellari: tablo va yoritgich uchun
    q.box('metall', L, 0.12, 0.1, 0, T(-1.5) - 0.06, -1.54).tube('metall', [[-3.42, T(-1.5) - 0.1, -1.53], [-3.42, 2.45, -1.5], [-3.38, 2.25, zb - 0.13], [-3.38, 0.1, zb - 0.13]], 0.032, 12, 8);   // tarnov va suv quvuri
    // past kozirok: ikki yupqa qiya plastina; osti 2,3 m — boshga tegmaydi, yoʻlni toʻsmaydi
    for (const [y, z] of [[2.6, 1.55], [2.47, 1.5], [2.34, 1.45]]) { const p = new THREE.BoxGeometry(L - 0.1, 0.012, 0.13); p.rotateX(0.7); q.add('metall', p, [0, y, z]); } for (const x of X) q.box('metall', 0.03, 0.4, 0.045, x, 2.52, 1.5);
    q.box('yashil', 2.5, 0.26, 0.035, 1.95, 2.5, 1.62, 0.008);   // bekat nomi taxtasi (NOM)
    // orqa devor: qalin shisha qisqichlarda, tagi ochiq (havo); tashqarida siyrak tik qanotlar — orqadan tushgan quyosh uchun
    for (let b = 0; b < 3; b++) { const c = (X[b] + X[b + 1]) / 2; q.box('shisha', 2.04, 1.95, 0.014, c, 1.225, zb + 0.03); for (const y of [0.5, 1.95]) for (const k of [-1, 1]) q.box('metall', 0.07, 0.055, 0.04, c + k * 1.02, y, zb + 0.03, 0.006);
      for (const y of [0.3, 2.12]) q.box('metall', 2.12, 0.035, 0.05, c, y, zb - 0.1); for (let i = 0; i < 13; i++) { const f = new THREE.BoxGeometry(0.022, 1.79, 0.11); q.add('yogoch', f, [c - 0.96 + i * 0.16, 1.21, zb - 0.1], 0.6); } }
    // yon devorlar: +X (avtobus keladigan tomon) — faqat tiniq shisha; −X — shisha va marshrut jadvali
    for (const s of [-1, 1]) { const w = s > 0 ? 0.95 : 1.25, z = zb + 0.14 + w / 2; q.box(s > 0 ? 'tiniq' : 'shisha', 0.014, 1.95, w, s * 3.3, 1.225, z); for (const y of [0.5, 1.95]) q.box('metall', 0.04, 0.055, 0.07, s * 3.3, y, zb + 0.14, 0.006); q.box('metall', 0.05, 0.07, 0.09, s * 3.3, 0.215, z + w / 2 - 0.14, 0.006).box('metall', 0.035, 0.2, 0.05, s * 3.3, 0.1, z + w / 2 - 0.14); for (const y of [0.95, 1.5]) for (let i = 0; i * 0.12 < w - 0.1; i++) q.box('oq', 0.017, 0.035, 0.035, s * 3.3, y, zb + 0.24 + i * 0.12); }
    for (const y of [0.95, 1.5]) for (let i = 0; i < 9; i++) q.box('oq', 0.035, 0.035, 0.017, 1.1 + 0.24 * (i + 0.6), y, zb + 0.03);   // shishadagi ogohlantiruvchi belgilar
    q.box('metall', 1.02, 1.32, 0.05, -2.2, 1.42, zb + 0.09, 0.012).box('ekran', 0.92, 1.12, 0.054, -2.2, 1.36, zb + 0.092).box('yashil', 0.92, 0.09, 0.054, -2.2, 1.99, zb + 0.092); for (const [a, b, c, d] of [[-2.5, 1.72, -1.95, 1.2], [-2.55, 1.15, -1.9, 1.55], [-2.35, 0.98, -2.15, 1.78]]) q.bar(a === -2.55 ? 'dk' : a === -2.5 ? 'kok' : 'qizil', [a, b, zb + 0.121], [c, d, zb + 0.121], 0.014, 0.003);   // marshrutlar xaritasi
    orindiq(q, 1.8, 0.05, 0, zb + 0.46, true, [-1, 1]); orindiq(q, 1.8, 2.12, 0, zb + 0.46, true, [-1, 1]);   // chapda (−X) aravacha uchun boʻsh joy, xarita oldida
    q.tube('metall', [[-3.2, Y(1.36) - 0.02, 1.36], [0, Y(1.36) - 0.02, 1.36], [3.2, Y(1.36) - 0.02, 1.36]], 0.012, 2, 5); for (let i = 0; i < 7; i++) q.lathe('ichi', [[0.001, 0], [0.016, 0.01], [0.016, 0.035]], 6, [-3 + i, Y(1.36) - 0.06, 1.36]);   // tuman sepgich
    for (const k of [-1, 1]) osma(q, k * 3.46, 2.62, 0.55); q.box('taktil', L, 0.012, 0.4, 0, 0.006, 1.95);
  },
  svetofor: (q: Q) => { q.lathe('metall', [[0.1, 0], [0.1, 0.02], [0.055, 0.03], [0.05, 3.1], [0.001, 3.1]], 12); q.box('ichi', 0.26, 0.56, 0.18, 0, 2.55, 0.16, 0.03); for (const [y, m] of [[2.68, 'qizil'], [2.42, 'yashil']] as const) { const g = new THREE.CylinderGeometry(0.085, 0.085, 0.02, 16); g.rotateX(Math.PI / 2); q.add(m, g, [0, y, 0.255]); q.box('ichi', 0.22, 0.015, 0.11, 0, y + 0.105, 0.3); } q.box('taktil', 0.1, 0.16, 0.08, 0, 1.05, 0.08, 0.015); },
  belgi: (q: Q) => { q.lathe('metall', [[0.09, 0], [0.09, 0.015], [0.03, 0.02], [0.03, 2.9], [0.001, 2.9]], 10); q.box('oq', 0.6, 0.6, 0.02, 0, 2.56, 0.045, 0.008).box('kok', 0.565, 0.565, 0.022, 0, 2.56, 0.046, 0.008); const t = new THREE.Shape(); t.moveTo(-0.2, -0.17); t.lineTo(0.2, -0.17); t.lineTo(0, 0.19); q.add('oq', new THREE.ExtrudeGeometry(t, { depth: 0.004, bevelEnabled: false }), [0, 2.55, 0.056]); const w = new Q(); for (let i = -1; i <= 1; i++) w.bar('ichi', [i * 0.075 - 0.02, -0.15, 0], [i * 0.05 - 0.01, -0.09, 0], 0.03, 0.004); w.bar('ichi', [0, -0.05, 0], [0.01, 0.05, 0], 0.045, 0.004).bar('ichi', [0, -0.05, 0], [-0.05, -0.13, 0], 0.022, 0.004).bar('ichi', [0.005, -0.05, 0], [0.05, -0.13, 0], 0.022, 0.004); w.g.forEach((l, m) => l.forEach(e => q.add(m, e, [0, 2.55, 0.064]))); },
  stela: (q: Q) => { q.box('metall', 0.62, 0.12, 0.2, 0, 0.06, 0).box('metall', 0.6, 2.2, 0.13, 0, 1.2, 0, 0.02).box('dk', 0.61, 0.42, 0.14, 0, 2.08, 0, 0.012).box('oq', 0.2, 0.2, 0.145, -0.15, 2.08, 0, 0.01).box('ekran', 0.5, 0.95, 0.138, 0, 1.32, 0); for (let i = 0; i < 4; i++) q.box('dk', 0.34 - i * 0.04, 0.025, 0.142, -0.05 - i * 0.02, 1.68 - i * 0.07, 0); q.box('suv', 0.4, 0.42, 0.141, 0, 1.12, 0); },
  favvoracha: (q: Q) => { q.lathe('metall', [[0.17, 0], [0.17, 0.02], [0.09, 0.05], [0.075, 0.5], [0.09, 0.78], [0.18, 0.9], [0.18, 0.93], [0.16, 0.93], [0.1, 0.87], [0.001, 0.86]], 20); q.lathe('suv', [[0.13, 0.885], [0.001, 0.885]], 16); q.tube('oq', [[-0.11, 0.9, 0], [-0.1, 0.96, 0], [-0.04, 0.975, 0]], 0.012, 6, 6); },
  zaryad: (q: Q) => { q.box('metall', 0.2, 0.3, 0.2, 0, 0.15, 0).box('metall', 0.32, 0.5, 0.33, 0, 0.55, 0, 0.03).box('yashil', 0.325, 0.05, 0.335, 0, 0.765, 0).box('ekran', 0.18, 0.12, 0.01, 0, 0.64, 0.167); for (const x of [-0.07, 0.07]) { const g = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12); g.rotateX(Math.PI / 2); q.add('ichi', g, [x, 0.47, 0.17]); } },
  tosiq: (q: Q) => { const w = 1.47, h = 0.7; for (const s of [-1, 1]) q.box('metall', 0.05, h, 0.05, s * (w / 2 - 0.025), h / 2, 0); q.box('metall', w, 0.05, 0.05, 0, h - 0.025, 0).box('metall', w - 0.1, 0.03, 0.03, 0, 0.12, 0); for (let i = 1; i < 10; i++) q.box('metall', 0.018, h - 0.16, 0.018, -w / 2 + 0.025 + i * (w - 0.05) / 10, h / 2 + 0.04, 0); },
  kiosk: (q: Q) => { const w = 3, d = 2.5; q.box('metall', w, 0.14, d, 0, 0.07, 0).box('metall', w + 0.3, 0.14, d + 0.4, 0, 2.93, 0.05, 0.03); for (const x of [-1, 1]) for (const z of [-1, 1]) q.box('metall', 0.09, 2.75, 0.09, x * (w / 2 - 0.05), 1.5, z * (d / 2 - 0.05)); for (let i = 0; i < 24; i++) q.box('yogoch', 0.1, 2.66, 0.03, -w / 2 + 0.15 + i * (w - 0.3) / 23, 1.5, -d / 2 + 0.05); for (const s of [-1, 1]) for (let i = 0; i < 19; i++) q.box('yogoch', 0.03, 2.66, 0.1, s * (w / 2 - 0.04), 1.5, -d / 2 + 0.15 + i * (d - 0.3) / 18); q.box('yogoch', w - 0.2, 0.9, 0.05, 0, 0.6, d / 2 - 0.05).box('oq', w - 0.1, 0.05, 0.42, 0, 1.08, d / 2 + 0.08, 0.012).box('shisha', w - 0.2, 1.35, 0.015, 0, 1.8, d / 2 - 0.06).box('dk', w - 0.2, 0.3, 0.05, 0, 2.66, d / 2 - 0.04).box('ichi', w - 0.3, 1.3, 0.02, 0, 1.8, -d / 2 + 0.12); const g = new THREE.BoxGeometry(w - 0.2, 0.03, 0.95); g.rotateX(0.2); q.add('oq', g, [0, 2.42, d / 2 + 0.42]); for (let i = 0; i < 3; i++) q.box('yogoch', w - 0.4, 0.03, 0.25, 0, 1.4 + i * 0.4, -d / 2 + 0.27); },
  urna3: (q: Q) => { const w = 1.2, c = ['kok', 'yashil', 'yogoch']; q.box('metall', w, 0.06, 0.4, 0, 0.03, 0).box('metall', w, 0.05, 0.4, 0, 0.975, 0, 0.012); for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.4; q.box('metall', 0.385, 0.9, 0.38, x, 0.5, 0, 0.012).box(c[i], 0.33, 0.1, 0.012, x, 0.86, 0.193).box('ichi', 0.22, 0.1, 0.014, x, 0.72, 0.193); for (let k = 0; k < 4; k++) q.box('yogoch', 0.075, 0.5, 0.014, x - 0.125 + k * 0.083, 0.36, 0.194); } },
  vazon_d: (q: Q) => { q.lathe('beton', [[0.5, 0], [0.54, 0.02], [0.65, 0.68], [0.65, 0.75], [0.57, 0.75], [0.56, 0.66], [0.001, 0.66]], 28); q.lathe('tuproq', [[0.56, 0.665], [0.001, 0.665]], 24); const b = new Q(); for (let i = 0; i < 90; i++) { const a = i * 2.399, r0 = 0.5 * Math.sqrt((i + 0.5) / 90), l = 0.34 + 0.2 * Math.abs(Math.sin(i * 1.3)) + 0.18 * (1 - r0 * 2), g = new THREE.ConeGeometry(0.03, l, 4, 1, true); g.translate(0, l / 2, 0); g.rotateX(r0 * 1.3); g.rotateY(a); b.add(i % 3 ? 'barg' : 'barg2', g, [Math.sin(a) * r0, 0.665, Math.cos(a) * r0]); } b.g.forEach((l, m) => l.forEach(e => q.add(m, e))); },
  samokat: (q: Q) => { q.box('plita', 3, 0.012, 1.5, 0, 0.006, 0); for (const [w, d, x, z] of [[3, 0.05, 0, 0.72], [3, 0.05, 0, -0.72], [0.05, 1.5, 1.475, 0], [0.05, 1.5, -1.475, 0]]) q.box('oq', w, 0.014, d, x, 0.008, z); q.box('metall', 2.6, 0.05, 0.05, 0, 0.32, -0.62); for (const x of [-1.25, 1.25]) q.box('metall', 0.05, 0.32, 0.05, x, 0.16, -0.62);
    for (let i = 0; i < 4; i++) { const x = -1.05 + i * 0.7, w = (z: number): void => { const g = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14); g.rotateZ(Math.PI / 2); q.add('ichi', g, [x, 0.11, z]); }; w(-0.42); w(0.52); q.box('metall', 0.14, 0.045, 0.72, x, 0.14, 0.08, 0.015).box('yashil', 0.1, 0.01, 0.5, x, 0.168, 0.08).bar('metall', [x, 0.13, -0.42], [x, 1.08, -0.27], 0.045).box('ichi', 0.44, 0.035, 0.035, x, 1.1, -0.265); q.box('ichi', 0.09, 0.05, 0.3, x, 0.23, 0.5, 0.015); } },
  pergola: (q: Q) => { const w = 3.5, d = 2.9, h = 3.09; for (const x of [-1, 1]) for (const z of [-1, 1]) q.box('metall', 0.11, h - 0.18, 0.11, x * (w / 2 - 0.12), (h - 0.18) / 2, z * (d / 2 - 0.12)).bar('metall', [x * (w / 2 - 0.12), h - 0.75, z * (d / 2 - 0.12)], [x * (w / 2 - 0.6), h - 0.2, z * (d / 2 - 0.12)], 0.06); for (const z of [-1, 1]) q.box('metall', w, 0.16, 0.08, 0, h - 0.18, z * (d / 2 - 0.12)); for (const x of [-1, 1]) q.box('metall', 0.08, 0.16, d, x * (w / 2 - 0.04), h - 0.18, 0); for (let i = 0; i < 20; i++) { const g = new THREE.BoxGeometry(0.03, 0.15, d - 0.04); g.rotateZ(0.5); q.add('yogoch', g, [-w / 2 + 0.16 + i * (w - 0.32) / 19, h - 0.06, 0]); } orindiq(q, 2.4, 0, 0, -d / 2 + 0.55); },
  velonaves: (q: Q) => { const L = 4, D = 2, H = 2.75; const t = new THREE.Shape(); t.moveTo(-D / 2, H - 0.32); t.lineTo(D / 2, H - 0.1); t.lineTo(D / 2, H); t.lineTo(-D / 2, H - 0.2); t.lineTo(-D / 2, H - 0.32); const g = new THREE.ExtrudeGeometry(t, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(-Math.PI / 2); q.add('metall', g); for (const x of [-1, 0, 1]) q.box('metall', 0.09, H - 0.28, 0.09, x * (L / 2 - 0.1), (H - 0.28) / 2, -D / 2 + 0.12).bar('metall', [x * (L / 2 - 0.1), H - 0.8, -D / 2 + 0.12], [x * (L / 2 - 0.1), H - 0.24, 0.1], 0.06); for (let i = 0; i < 15; i++) q.box('yogoch', L - 0.3, 0.07, 0.03, 0, 0.3 + i * 0.14, -D / 2 + 0.17); const v = new Q(); QUR.velo(v); for (let i = 0; i < 5; i++) v.g.forEach((l, m) => l.forEach(e => q.add(m, e, [-1.5 + i * 0.75, 0, 0.2], Math.PI / 2))); },
  parklet: (q: Q) => { const W = 5, D = 2.1, y = 0.15, zb = -D / 2;   // taxta sathi — yoʻlak bilan teng
    for (let i = 0; i < 15; i++) q.box('yogoch', W, 0.03, 0.13, 0, y - 0.015, zb + 0.07 + i * 0.14); q.box('metall', W, 0.11, 0.05, 0, 0.065, zb + 0.03).box('metall', 0.05, 0.11, D, -W / 2 + 0.025, 0.065, 0).box('metall', 0.05, 0.11, D, W / 2 - 0.025, 0.065, 0);
    for (const s of [-1, 1]) { q.box('beton', 0.4, 0.62, D - 0.1, s * (W / 2 - 0.22), y + 0.31, 0, 0.02).box('tuproq', 0.32, 0.02, D - 0.2, s * (W / 2 - 0.22), y + 0.615, 0); for (let i = 0; i < 26; i++) { const g = new THREE.ConeGeometry(0.03, 0.34 + 0.14 * Math.abs(Math.sin(i * 1.7)), 4, 1, true); g.translate(0, 0.2, 0); g.rotateZ(0.35 * Math.sin(i * 2.4)); g.rotateX(0.35 * Math.cos(i * 3.1)); q.add(i % 3 ? 'barg' : 'barg2', g, [s * (W / 2 - 0.22) + 0.09 * Math.sin(i * 2.4), y + 0.6, -D / 2 + 0.2 + i * (D - 0.4) / 25]); } }
    q.box('metall', W - 0.9, 0.05, 0.05, 0, y + 1.0, zb + 0.08); for (let i = 0; i < 27; i++) q.box('yogoch', 0.09, 0.88, 0.025, -W / 2 + 0.55 + i * 0.15, y + 0.52, zb + 0.08); for (let i = 0; i < 4; i++) q.box('metall', 0.05, 1.0, 0.05, -W / 2 + 0.5 + i * 1.333, y + 0.5, zb + 0.05);   // qatnov tomonidagi toʻsiq
    orindiq(q, 1.8, -1.05, y, zb + 0.5); orindiq(q, 1.8, 1.05, y, zb + 0.5);
    for (const x of [-1.05, 1.05]) q.lathe('metall', [[0.2, y], [0.2, y + 0.015], [0.03, y + 0.03], [0.03, y + 0.7]], 14, [x, 0, 0.12]).lathe('yogoch', [[0.001, y + 0.7], [0.32, y + 0.7], [0.32, y + 0.73], [0.001, y + 0.73]], 22, [x, 0, 0.12]);
    q.lathe('metall', [[0.24, y], [0.24, y + 0.05], [0.022, y + 0.06], [0.022, 2.5]], 12, [0, 0, 0.1]).lathe('mato', [[1.25, 2.12], [0.62, 2.33], [0.02, 2.48]], 8, [0, 0, 0.1]); },
  shpalera: (q: Q) => { q.box('beton', 2, 0.45, 0.55, 0, 0.225, 0, 0.015).box('tuproq', 1.9, 0.02, 0.45, 0, 0.445, 0); for (const x of [-0.88, 0, 0.88]) q.box('metall', 0.04, 1.3, 0.04, x, 1.05, 0); for (const y of [0.62, 0.98, 1.34, 1.68]) q.box('metall', 1.8, 0.025, 0.025, 0, y, 0);   // tutqich ustida oʻrmalovchi oʻsimlik
    q.add('barg', barq(new THREE.BoxGeometry(1.96, 1.22, 0.36, 22, 14, 4), 0.045), [0, 1.08, 0]); q.add('barg2', barq(new THREE.BoxGeometry(1.9, 0.1, 0.32, 22, 1, 4), 0.05), [0, 1.7, 0]); },
  buta: (q: Q) => [[0, 0.36, 0, 0.42, 0], [0.32, 0.27, 0.12, 0.3, 1], [-0.3, 0.29, -0.08, 0.32, 1], [0.05, 0.25, 0.3, 0.27, 0], [-0.08, 0.24, -0.32, 0.26, 0]].forEach(([x, y, z, r, k]) => { const g = new THREE.IcosahedronGeometry(r, 2); g.scale(1, 0.92, 1); q.add(k ? 'barg2' : 'barg', barq(g, 0.035), [x, y, z]); }),
  pavilyon: (q: Q) => { const w = 6.4, d = 3.2, H = 3.2; q.box('metall', w, 0.12, d, 0, 0.06, 0).box('metall', w + 0.4, 0.2, d + 0.5, 0, H + 0.1, 0.05, 0.03).box('nur', w - 0.6, 0.012, 0.05, 0, H - 0.01, d / 2 - 0.3);
    for (const x of [-1, -1 / 3, 1 / 3, 1]) q.box('metall', 0.09, H, 0.09, x * (w / 2 - 0.05), H / 2, d / 2 - 0.05); for (const x of [-1, 1]) q.box('metall', 0.09, H, 0.09, x * (w / 2 - 0.05), H / 2, -d / 2 + 0.05);
    for (let i = 0; i < 46; i++) q.box('yogoch', 0.11, H - 0.15, 0.03, -w / 2 + 0.13 + i * (w - 0.26) / 45, H / 2 + 0.04, -d / 2 + 0.04); for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) q.box('yogoch', 0.03, H - 0.15, 0.11, s * (w / 2 - 0.03), H / 2 + 0.04, -d / 2 + 0.13 + i * 0.14); q.box('shisha', 0.014, H - 0.75, d / 2 - 0.1, s * (w / 2 - 0.05), 1.55, d / 4); }
    for (const c of [-1, 1]) q.box('shisha', w / 3 - 0.14, H - 0.75, 0.014, c * w / 3 * 0.985, 1.55, d / 2 - 0.05).box('metall', w / 3 - 0.12, 0.05, 0.05, c * w / 3 * 0.985, 0.2, d / 2 - 0.05);   // ikki yonda vitrina, oʻrtada eshik
    for (const s of [-1, 1]) q.box('shisha', 0.94, 2.3, 0.014, s * 0.49, 1.29, d / 2 - 0.05).box('metall', 0.03, 0.9, 0.05, s * 0.09, 1.2, d / 2 - 0.01); q.box('metall', w / 3, 0.06, 0.06, 0, 2.48, d / 2 - 0.05).box('dk', w - 0.2, 0.42, 0.05, 0, H - 0.24, d / 2 - 0.02);
    for (const x of [-2.1, 2.1]) { q.box('yogoch', 1.7, 0.9, 0.45, x, 0.57, 0.5, 0.01); for (const y of [1.1, 1.6, 2.1]) q.box('yogoch', 1.8, 0.03, 0.32, x, y, -d / 2 + 0.28); for (let i = 0; i < 15; i++) q.box(['kok', 'oq', 'yashil', 'dk'][i % 4], 0.2, 0.26, 0.18, x - 0.72 + (i % 5) * 0.36, 1.245 + Math.floor(i / 5) * 0.5, -d / 2 + 0.28); }
    const m = new THREE.BoxGeometry(w - 0.4, 0.03, 0.9); m.rotateX(0.16); q.add('mato', m, [0, 2.72, d / 2 + 0.4]); },
  peshtaxta: (q: Q) => { const w = 2, d = 1.2; for (const x of [-1, 1]) for (const z of [-1, 1]) q.box('metall', 0.05, z > 0 ? 2.35 : 2.55, 0.05, x * (w / 2 - 0.05), z > 0 ? 1.175 : 1.275, z * (d / 2 - 0.05)); q.box('yogoch', w - 0.06, 0.62, 0.03, 0, 0.42, d / 2 - 0.16);
    for (const [y, z] of [[0.82, 0.32], [1.0, -0.06], [1.18, -0.4]]) { q.box('yogoch', w - 0.12, 0.03, 0.36, 0, y, z); for (let i = 0; i < 5; i++) { const x = -0.74 + i * 0.37, c = ['qizil', 'yashil', 'taktil', 'barg2', 'qizil', 'barg', 'taktil'][(i + Math.round(y * 10)) % 7]; q.box('yogoch', 0.33, 0.1, 0.32, x, y + 0.06, z, 0.008); for (let k = 0; k < 6; k++) q.add(c, new THREE.IcosahedronGeometry(0.055, 1), [x - 0.1 + (k % 3) * 0.1, y + 0.13, z - 0.06 + Math.floor(k / 3) * 0.12]); } }   // meva-sabzavot yashiklari
    for (let i = 0; i < 8; i++) { const g = new THREE.BoxGeometry((w + 0.24) / 8, 0.025, d + 0.5); g.rotateX(0.14); q.add(i % 2 ? 'mato' : 'yashil', g, [-(w + 0.24) / 2 + (i + 0.5) * (w + 0.24) / 8, 2.5, 0.08]); } },
  yuk: (q: Q) => belgi(q, 7.6, 2.2, true), taksibelgi: (q: Q) => belgi(q, 5.8, 2.2, false),
});
/** Osma tablo ekranlari: [x, y markaz, z] — ikki yuzli, X oʻqiga tik */
const TABLO: Partial<Record<MebelKind, P3[]>> = { iqlim: [[-3.46, 2.42, 0.55], [3.46, 2.42, 0.55]], brt: [[-4.75, 3.1, 0.25], [4.75, 3.1, 0.25]], trambekat: [[-5.5, 2.7, 0.25], [5.5, 2.7, 0.25]] };
let ek: { c: HTMLCanvasElement; t: THREE.CanvasTexture; m: THREE.MeshStandardMaterial } | null = null;
/** Tabloni chizish: soat — haqiqiy Toshkent vaqti (UTC+5). Yetib kelish vaqtlari NAMUNA: jonli maʼlumot (GPS) ulanmaguncha haqiqiy emas. */
export function tabloYangila(now = new Date(), kel: [string, string][] = [['51', '3'], ['67', '7'], ['12', '11']]): void {
  if (typeof document === 'undefined') return;
  if (!ek) { const c = document.createElement('canvas'); c.width = 768; c.height = 200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ek = { c, t, m: new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 }) }; ek.m.name = 'tablo'; }
  const g = ek.c.getContext('2d'); if (!g) return; const d = new Date(now.getTime() + 5 * 3600e3), p = (n: number) => String(n).padStart(2, '0');
  g.fillStyle = '#4b565d'; g.fillRect(0, 0, 768, 200); g.fillStyle = '#ffe2a6'; g.font = '700 118px Archivo, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`, 26, 106); g.fillStyle = '#7b878e'; g.fillRect(372, 22, 3, 156);
  kel.slice(0, 3).forEach(([no, mn], i) => { const y = 42 + i * 58; g.fillStyle = '#ffffff'; g.font = '700 48px Archivo, Arial, sans-serif'; g.textAlign = 'left'; g.fillText(no, 404, y); g.fillStyle = '#ffe2a6'; g.textAlign = 'right'; g.fillText(`${mn} daq`, 744, y); }); ek.t.needsUpdate = true;
}
/** Bekat nomi taxtasi — matn andoza, loyihada haqiqiy nom beriladi */
let nm: THREE.MeshStandardMaterial | null = null;
function nomMat(matn = 'Bekat nomi'): THREE.MeshStandardMaterial | null {
  if (nm || typeof document === 'undefined') return nm; const c = document.createElement('canvas'); c.width = 1200; c.height = 120; const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = '#6fa883'; g.fillRect(0, 0, 1200, 120); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(24, 22, 76, 76, 12); g.fill(); g.fillStyle = '#6fa883'; g.font = '700 60px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', 62, 63); g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = '700 62px Archivo, Arial, sans-serif'; g.fillText(matn, 128, 63);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; nm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); nm.name = 'nom'; return nm;
}
/** Yerdagi yozuv */
const yoz = new Map<string, THREE.MeshStandardMaterial>();
function yozuv(matn: string): THREE.MeshStandardMaterial | null {
  let m = yoz.get(matn); if (m || typeof document === 'undefined') return m ?? null; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = '#c99a35'; g.font = '700 170px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(matn, 256, 136, 500); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9 }); m.name = 'yozuv'; yoz.set(matn, m); return m;
}
const kesh = new Map<MebelKind, Map<string, THREE.BufferGeometry>>();
export function buildMebel(kind: MebelKind): THREE.Group {
  let g = kesh.get(kind); if (!g) { const q = new Q(); QUR[kind](q); g = new Map([...q.g].map(([m, a]) => [m, mergeVertices(mergeGeometries(a), 1e-4)] as const)); kesh.set(kind, g); }
  const o = new THREE.Group(); o.name = MEBEL[kind].name; o.userData.mebel = kind; g.forEach((geo, m) => { const e = new THREE.Mesh(geo, mat(m)); e.name = m; e.castShadow = m !== 'shisha' && m !== 'tiniq'; e.receiveShadow = true; o.add(e); });
  const tb = TABLO[kind]; if (tb) { if (!ek) tabloYangila(); if (ek) for (const [x, y, z] of tb) for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.307), ek.m); e.name = 'tablo'; e.position.set(x + s * 0.047, y, z); e.rotation.y = s * Math.PI / 2; o.add(e); } }
  if (kind === 'yuk') { const m = yozuv(tr('YUK')); if (m) { const e = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), m); e.name = 'yozuv'; e.rotation.x = -Math.PI / 2; e.rotation.z = Math.PI / 2; e.position.set(-3.3, 0.024, 0); o.add(e); } }
  if (kind === 'iqlim') { const m = nomMat(); if (m) { const e = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 0.248), m); e.name = 'nom'; e.position.set(1.95, 2.5, 1.6385); o.add(e); } }
  return o;
}
