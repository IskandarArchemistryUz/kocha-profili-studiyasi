/**
 * Koʻchasoz B — aksonometriya 3D (prototip, 26.10.2026): kesim maʼlumotidan (els, rl, bL, bR, U) uch oʻlchamli koʻcha boʻlagi.
 * Ortografik kamera, transport, mebel va odamlar — uch/ papkasidagi modellar. Uslublar: 'maket' (oq maket), 'rangli' (zona ranglari + kontur), 'qatlam' (yer osti ajratilgan).
 */
import * as THREE from 'three';
import { zamonaviy, type Yangi } from './uch/transport';
import { buildDaraxt, type DaraxtTur } from './uch/daraxt';
import { buildOdam, type OdamKind } from './uch/odam';
import { buildMebel, tabloYangila, type MebelKind } from './uch/mebel';

export type AxoStyle = 'maket' | 'rangli' | 'qatlam';
export interface AxoUtil { k: string; x: number; d: number; c?: string; dia?: number; lbl?: string }
export interface AxoSection { els: [string, number, Record<string, unknown>?][]; rl: number; bL: number; bR: number; U?: AxoUtil[]; /** rejaga qoʻyilgan elementlar: tur, zona, boshlanishi va uzunligi (m) */ PL?: { t: string; z: number; y: number; l: number }[] }

const SB = 1.5, BD = 12, LG0 = 40, DEP = 4.2;
export const AXO_GAP = 5;
/** Ajratuvchi zonadagi bekat turi va qaysi tomonga qaragani: platforma sigʻsa (avtobus ≥ 4 m, tramvay ≥ 3 m) va yonida oʻsha transport boʻlagi boʻlsa */
export function ortaTur(els: AxoSection['els'], i: number): ['brt' | 'trambekat', -1 | 1] | null {
  const e = els[i]; if (e?.[0] !== 'med' || !(e[2] as Record<string, unknown> | undefined)?.bekat) return null;
  for (const s of [1, -1] as const) { const n = els[i + s]?.[0]; if (n === 'bus' && e[1] >= 4) return ['brt', s]; if (n === 'tram' && e[1] >= 3) return ['trambekat', s]; }
  return null;
}
const ortaBor = (els: AxoSection['els']): boolean => els.some((_, i) => !!ortaTur(els, i));
const YOL = new Set(['qat', 'bus', 'park', 'tram']);
/** Oʻtish joyi qamrovi — rejadagi qoida (boards/b.ts, zSpanOf): chapdagi oxirgi trotuardan oʻngdagi birinchi trotuargacha uzluksiz. fr, lr — birinchi va oxirgi qatnov zonasi */
export function otishQamrov(els: AxoSection['els']): { a: number; b: number; fr: number; lr: number } | null {
  if (!ortaBor(els) && !els.some(e => (e[2] as Record<string, unknown> | undefined)?.zebra)) return null;
  const fr = els.findIndex(e => YOL.has(e[0])); if (fr < 0) return null; let lr = fr; els.forEach((e, i) => { if (YOL.has(e[0])) lr = i; });
  let a = -1, b = els.length; for (let i = fr - 1; i >= 0; i--) if (els[i][0] === 'piy') { a = i; break; } for (let i = lr + 1; i < els.length; i++) if (els[i][0] === 'piy') { b = i; break; }
  return { a, b, fr, lr };
}
/** Uchastka uzunligi: oʻrtadagi bekat boʻlsa — platforma va ikki uchidagi piyoda oʻtish joyi sigʻadigan 52 m */
export const axoLG = (els: AxoSection['els']): number => ortaBor(els) ? 52 : LG0;
export const ZH: Record<string, number> = { front: .15, piy: .15, mebel: .15, yash: .15, velo: .08, park: 0, qat: 0, bus: 0, tram: .02, med: .15, ariq: 0, kanal: 0 };
/** Zona ranglari — bir-biridan aniq ajralsin: gazon yashil, qatnov kulrang, piyoda iliq och, fasad oldi sargʻish, velo gʻishtrang, avtobus koʻkimtir */
const ZC: Record<string, string> = { front: '#ecd09a', piy: '#ecdccb', mebel: '#c4ab88', yash: '#a5cc80', velo: '#d67a62', park: '#b4bbc9', qat: '#9299a8', bus: '#7d95d2', tram: '#cdb48c', med: '#a5cc80', ariq: '#8fc4e4', kanal: '#8fc4e4' };
const UCOL: Record<string, string> = { V: '#3b82c4', K: '#8a6a4a', G: '#e0b020', E: '#d0453a', T: '#c2703a', A: '#6b7a8a', D: '#5aa0a0' };

function rng(seed: number): () => number { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function buildAxo(sec: AxoSection, style: AxoStyle, /** qaysi yon kuzatuvchiga yaqin (oʻsha bino shaffof); null — koʻcha ichidan: ikkala bino yaxlit, yer osti yoʻq */ nearRight: boolean | null = true): { scene: THREE.Scene; target: THREE.Vector3; span: number } {
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  const LG = axoLG(sec.els), OB = ortaBor(sec.els), OT = [4, LG - 4], ZQ = otishQamrov(sec.els), O = OB ? OT : ZQ ? [3.5] : []; tabloYangila();   // OT — platformaga oʻtish joylari (eni 4 m); O — hamma oʻtish joylari, oddiysi rejadagidek 1,5–5,5 m da
  const otish = (z: number, r = 2.6): boolean => O.some(o => Math.abs(z - o) < r);
  const maket = style === 'maket', layered = style === 'qatlam', R = rng(7);
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const M = (c: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial => { const k = c + JSON.stringify(o); let m = mats.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, flatShading: true, ...o }); mats.set(k, m); } return m; };
  const clay = (c: string): string => maket ? new THREE.Color(c).lerp(new THREE.Color('#f4f2ee'), 0.55).getStyle() : c;
  const edge = new THREE.LineBasicMaterial({ color: maket ? '#9c978d' : '#34322e', transparent: true, opacity: maket ? 0.55 : 0.8 });
  /** Koʻcha ichidan: uchastka takrorlanadi — ulangan joyidagi (z = 0 va LG) koʻndalang chiziqlar olinadi */
  const choksiz = (g: THREE.BufferGeometry, z: number): void => { const p = g.getAttribute('position').array, q: number[] = [], ch = (v: number): boolean => Math.abs(v + z) < 0.05 || Math.abs(v + z - LG) < 0.05; for (let i = 0; i < p.length; i += 6) if (!(ch(p[i + 2]) && ch(p[i + 5]) && Math.abs(p[i + 2] - p[i + 5]) < 0.1)) q.push(...p.slice(i, i + 6)); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); };
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, opt: { cast?: boolean; recv?: boolean; edges?: boolean; parent?: THREE.Object3D } = {}): THREE.Mesh => {
    const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = opt.cast ?? true; me.receiveShadow = opt.recv ?? true; (opt.parent ?? root).add(me);
    if (opt.edges ?? true) { const eg = new THREE.EdgesGeometry(geo, 30); if (nearRight === null) choksiz(eg, z); me.add(new THREE.LineSegments(eg, edge)); }
    return me;
  };
  const box = (w: number, h: number, l: number, x: number, y: number, z: number, c: string, opt: Parameters<typeof add>[5] = {}): THREE.Mesh => add(new THREE.BoxGeometry(w, h, l), M(clay(c)), x + w / 2, y + h / 2, z + l / 2, opt);

  const els = sec.els, rl = sec.rl; const zx: [number, number][] = []; let acc = 0; els.forEach(e => { zx.push([acc, acc + e[1]]); acc += e[1]; });
  const xL = -SB - BD, xR = rl + SB + BD;
  // ---- yer osti (kesilgan blok)
  const under = new THREE.Group(); root.add(under); if (nearRight === null) under.visible = false; if (layered) under.position.y = -AXO_GAP;
  add(new THREE.BoxGeometry(xR - xL, DEP, LG), M(maket ? '#e9e4da' : '#e6d9c1'), (xL + xR) / 2, -DEP / 2, LG / 2, { parent: under, cast: false, edges: true });
  // tuproq qatlamlari (old yuzada chiziqlar)
  for (let d = 0.6; d < DEP; d += 0.9) add(new THREE.BoxGeometry(xR - xL, 0.02, 0.02), M(maket ? '#d6d0c4' : '#cbbb9f'), (xL + xR) / 2, -d, -0.01, { parent: under, cast: false, edges: false });
  (sec.U ?? []).forEach(u => { const r = Math.max(0.18, (u.dia ?? 0.3) / 2 * 1.6); const g = new THREE.CylinderGeometry(r, r, LG + 0.04, 14); g.rotateX(Math.PI / 2); add(g, M(maket ? '#bdb7ab' : (u.c ?? UCOL[u.k] ?? '#888')), u.x, -u.d, LG / 2, { parent: under, edges: false }); });
  // ---- yer usti: qizil chiziq oraligʻidan tashqari tasma va bino oldi
  box(SB, 0.15, LG, -SB, 0, 0, '#e8e4dc'); box(SB, 0.15, LG, rl, 0, 0, '#e8e4dc');
  els.forEach((e, i) => {
    const [t, w] = e, [x0, x1] = zx[i], bk = t === 'med' && !!(e[2] as Record<string, unknown> | undefined)?.bekat, h = bk ? 0 : ZH[t] ?? 0;   // platformali oraliq — maysa emas
    const rang = bk ? '#e3dfd6' : ZC[t] ?? '#ddd', H = Math.max(0.02, h);
    // oʻtish joyi: orolcha yoʻl sathida, trotuar cheti 1:10 pandus bilan tushadi; gazon va jihoz tasmasi yoʻlak qoplamasi bilan kesiladi
    const ich = !!ZQ && i > ZQ.a && i < ZQ.b, orol = !!ZQ && i > ZQ.fr && i < ZQ.lr, chap = !!ZQ && i < ZQ.fr, d = (x: number): number => chap ? zx[ZQ!.fr][0] - x : x - zx[ZQ!.lr][1], yq = (x: number): number => orol ? 0.02 : Math.min(H, 0.02 + Math.max(0, d(x)) * 0.1);
    const kes = !!ZQ && !bk && !YOL.has(t) && (ich || ((i === ZQ.a || i === ZQ.b) && Math.min(d(x0), d(x1)) < 1.29));
    if (!kes) box(w, H, LG, x0, 0, 0, rang, { cast: false });
    else {
      let z0 = 0; for (const o of [...O, LG + 2]) { if (o - 2 > z0) box(w, H, o - 2 - z0, x0, 0, z0, rang, { cast: false }); z0 = o + 2; }
      const xb = chap ? zx[ZQ!.fr][0] - (H - 0.02) * 10 : zx[ZQ!.lr][1] + (H - 0.02) * 10, X = [x0, ...(!orol && xb > x0 + 0.01 && xb < x1 - 0.01 ? [xb] : []), x1], sh = new THREE.Shape([new THREE.Vector2(x1, 0), ...[...X].reverse().map(x => new THREE.Vector2(x, yq(x))), new THREE.Vector2(x0, 0)].reverse());
      for (const o of O) {
        const m = add(new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: false }), M(clay(['yash', 'med', 'mebel', 'ariq', 'kanal'].includes(t) ? ZC.piy : rang)), 0, 0, o - 2, { cast: false }); m.name = 'otish';
        if (t === 'velo') for (let q = x0 + 0.25; q < x1 - 0.4; q += 0.9) box(0.45, 0.012, 4, q, yq(q + 0.22) + 0.004, o - 2, '#ffffff', { cast: false, edges: false });
        if (orol && w >= 2 && t !== 'velo') for (const q of [x0 + 0.15, x1 - 0.55]) box(0.4, 0.014, 4, q, 0.02, o - 2, '#ead3a0', { cast: false, edges: false });
        const tx = chap ? zx[ZQ!.fr][0] - 1.55 : zx[ZQ!.lr][1] + 1.55; if (!orol && t !== 'velo' && tx >= x0 && tx < x1) box(0.4, 0.014, 4, tx - 0.2, yq(tx), o - 2, '#ead3a0', { cast: false, edges: false });   // taktil — pandus boshida
      }
    }
    if (ich && (t === 'qat' || t === 'bus' || t === 'park')) for (const o of O) for (let q = x0 + 0.25; q < x1 - 0.4; q += 0.9) box(0.45, 0.012, 4, q, 0.021, o - 2, '#ffffff', { cast: false, edges: false });
    const nx = els[i + 1];
    if (t === 'qat' && nx && nx[0] === 'qat') for (let z = 2; z < LG; z += 6) if (!otish(z + 1.5, 3.6)) box(0.12, 0.012, 3, x1 - 0.06, 0.021, z, '#ffffff', { cast: false, edges: false });
    if (t === 'tram') [0.27, 0.73].forEach(f => box(0.08, 0.04, LG, x0 + (x1 - x0) * f - 0.04, h, 0, '#6d6a64', { cast: false, edges: false }));
  });
  // ---- binolar: chap — baland, oʻng — bL/bR qavat
  // yaqin bino shaffof: toʻliq balandlikda, qirralari uzuq chiziq — ortidagi koʻcha koʻrinib turadi (egasi, 25.12)
  const uzuq = new THREE.LineDashedMaterial({ color: maket ? '#a5a096' : '#77736b', dashSize: 1.1, gapSize: 0.7 }), uzuq2 = new THREE.LineDashedMaterial({ color: maket ? '#cfcac0' : '#b4afa5', dashSize: 0.7, gapSize: 0.7 });
  const bld = (x0: number, floors: number, side: -1 | 1, near: boolean): void => {
    const H = floors * 3.2, g = new THREE.Group(), xc = x0 + BD / 2; root.add(g);
    if (near) {
      box(BD, 0.02, LG, x0, 0, 0, '#efece5', { cast: false, parent: g });
      const parda = add(new THREE.BoxGeometry(BD, H, LG), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }), xc, H / 2, LG / 2, { parent: g, cast: false, recv: false, edges: false }); parda.name = 'shaffof';
      const L = (p: number[], m: THREE.LineDashedMaterial): void => { const q = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), m); q.computeLineDistances(); g.add(q); };
      const X = [x0, x0 + BD], K: number[] = []; for (const y of [0.03, H]) { for (const x of X) K.push(x, y, 0, x, y, LG); for (const z of [0, LG]) K.push(X[0], y, z, X[1], y, z); } for (const x of X) for (const z of [0, LG]) K.push(x, 0, z, x, H, z); L(K, uzuq);
      const Q: number[] = []; for (let f = 1; f < floors; f++) for (const x of X) Q.push(x, f * 3.2, 0, x, f * 3.2, LG); if (Q.length) L(Q, uzuq2); return;
    }
    const facadeX = side < 0 ? x0 + BD : x0, ghost = layered && floors > 2, hb = ghost ? 2 * 3.2 : H;
    const bodyMat = ghost ? new THREE.MeshStandardMaterial({ color: '#f2f0eb', transparent: true, opacity: 0.35, flatShading: true, depthWrite: false }) : M(maket ? '#f7f6f3' : '#efede8');
    add(new THREE.BoxGeometry(BD, hb, LG), M(maket ? '#f7f6f3' : '#efede8'), xc, hb / 2, LG / 2, { parent: g, edges: true });
    if (ghost) add(new THREE.BoxGeometry(BD, H - hb, LG), bodyMat, xc, hb + (H - hb) / 2, LG / 2, { parent: g, cast: false, edges: true });
    // birinchi qavat vitrinasi va derazalar (koʻcha fasadi) — uchastka uzunligiga teng taqsimlanadi
    const fx = facadeX - side * 0.03, glass = M(maket ? '#dedcd6' : '#a9bccb', { roughness: 0.3 }), n = Math.floor((LG - 1) / 4.4), z0 = (LG - n * 4.4 + 0.6) / 2;
    for (let k = 0; k < n; k++) { const z = z0 + k * 4.4;
      add(new THREE.BoxGeometry(0.06, 2.6, 3.4), glass, fx, 1.6, z + 1.9, { parent: g, cast: false, edges: false });
      for (let f = 1; f < (ghost ? 2 : floors); f++) for (const d of [1, 2.8]) add(new THREE.BoxGeometry(0.06, 1.5, 1.4), glass, fx, f * 3.2 + 1.65, z + d, { parent: g, cast: false, edges: false });
    }
    for (let f = 1; f < (ghost ? 3 : floors); f++) add(new THREE.BoxGeometry(BD + 0.06, 0.12, LG + 0.06), M(maket ? '#e7e4de' : '#dcd8d0'), xc, f * 3.2, LG / 2, { parent: g, cast: false, edges: false });
  };
  if (sec.bL > 0) bld(xL, Math.min(sec.bL, 6), -1, nearRight === false); if (sec.bR > 0) bld(rl + SB, Math.min(sec.bR, 6), 1, nearRight === true);
  // ---- obyektlar
  /** Daraxt: turi — Akso qoidasi bilan (keng zonada bulut, ajratuvchida terak, torida tuxum) */
  const tree = (x: number, z: number, y: number, hm: number, tur: DaraxtTur, tus: number): void => { const g = buildDaraxt(tur, hm, tus, maket); g.position.set(x, y, z); root.add(g); };
  /** Koʻcha mebeli. face: +1 — old tomoni +X ga, −1 — −X ga */
  const meb = (kind: MebelKind, x: number, z: number, y: number, face: number): void => {
    const g = buildMebel(kind); g.position.set(x, y, z); g.rotation.y = face * Math.PI / 2;
    if (maket) g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name !== 'shisha') m.material = M('#f4f2ee'); }); root.add(g);
  };
  /** Odam yoki velosipedchi; rot — Y atrofida burilish (0 — +Z tomonga qaragan) */
  const odam = (kind: OdamKind, x: number, z: number, y: number, rot: number, v = Math.floor(R() * 6)): void => { const g = buildOdam(kind, v, maket); g.position.set(x, y, z); g.rotation.y = rot; root.add(g); };
  const YURAR: OdamKind[] = ['erkak', 'ayol', 'talaba', 'kolyaska', 'erkak', 'keksa', 'ayol', 'talaba', 'aravacha'];
  /** Bekat atrofidagi odamlar: bekatning oʻz koordinatasida (lx — boʻylama, lz — yoʻlga), face — meb() dagi yoʻnalish */
  const kutish = (l: [OdamKind, number, number, number][], x: number, z: number, y: number, face: number): void => l.forEach(([k, lx, lz, a], n) => odam(k, x + face * lz, z - face * lx, y, face * Math.PI / 2 + a, n + 1));
  const veh = (kind: Yangi, x: number, z: number, back: boolean): void => {
    const v = zamonaviy(kind); v.position.set(x, 0, z); if (back) v.rotation.y = Math.PI;
    v.traverse(o => { if ((o as THREE.Mesh).isMesh && o.name !== 'kontur') { if (maket) { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; (o as THREE.Mesh).material = M(mm.name === 'oyna' ? '#d8d6d0' : mm.name === 'shina' ? '#9a968e' : '#f4f2ee'); } } });
    root.add(v);
  };
  /** Oʻrtadagi bekat: ajratuvchi zonada, yonidagi avtobus yoki tramvay boʻlagiga qaragan (−1/+1 — qoʻshni tomoni) */
  const orta = (i: number): ['brt' | 'trambekat', -1 | 1] | null => ortaTur(els, i);
  const brt = (i: number): boolean => [i - 1, i + 1].some(j => ortaTur(els, j)?.[0] === 'brt');
  els.forEach((e, i) => {
    const [t, w] = e, f = (e[2] ?? {}) as Record<string, boolean>, [x0, x1] = zx[i], cx = (x0 + x1) / 2, h = ZH[t] ?? 0, left = cx < rl / 2;
    const ob = orta(i); if (ob) { meb(ob[0], cx, LG / 2, 0, ob[1]); kutish([['kutayotgan', 9, 0.45, 0.3], ['ayol', 5.5, 0.3, 1.2], ['kutayotgan', 1.5, 0.5, -0.3], ['talaba', -4, 0.35, -1.2], ['kutayotgan', -8, 0.5, 0.4], ['aravacha', -11, 0.3, 0.2]], cx, LG / 2, 0.3, ob[1]); OT.forEach((o, k) => { for (const q of [x0 + 0.1, x1 - 0.5]) box(0.4, 0.014, 4, q, 0.005, o - 2, '#ead3a0', { cast: false, edges: false }); meb('svetofor', left ? x0 + 0.3 : x1 - 0.3, o + (k ? -2.5 : 2.5), 0, left ? -1 : 1); }); return; }
    /** zonaning a–b boʻlagida rejaga qoʻyilgan element bormi — mashina va daraxt ustiga tushmasin */
    const band = (a: number, b: number): boolean => (sec.PL ?? []).some(p => p.z === i && p.y < b && p.y + p.l > a) || (t === 'park' && ((!!f.parklet && a < 18.7 && b > 13.3) || (!!f.bekat && a < 36.5 && b > 31.5)));
    if ((t === 'yash' || t === 'med') && f.daraxt) for (let z = 3; z < LG; z += 9) if (!otish(z, 3.4) && !band(z - 1, z + 2)) { const j = (z - 3) / 9; tree(cx, z + R(), h, w >= 2.9 ? 7.2 : 8, w >= 2.9 ? (j % 2 ? 'T_bulut2' : 'T_bulut') : t === 'med' ? 'T_terak' : 'T_tuxum', i + j); }
    if (t === 'park' && f.mashina) for (let z = 1.5; z < LG - 5; z += 6.2) { if (band(z, z + 4.8) || O.some(o => z + 4.8 > o - (left ? 7 : 2) && z < o + (left ? 2 : 7))) continue; if (f.dchontak && Math.abs(z - 20) < 3) { meb('panjara', cx, z + 2.5, 0, 1); tree(cx, z + 2.5, 0, 6.4, 'T_tuxum', i); continue; } veh(R() < 0.45 ? 'krossover' : 'sedan', cx, z + 2.4, !left); }
    if (t === 'qat' && f.mashina !== false) { const n = [[12.4, 0], [33, 1]]; n.forEach(([z, s]) => { if ((i + s) % 2) return; veh(s ? 'krossover' : 'sedan', cx, z, !left); }); if (i % 2 === 1) veh('avtobus12', cx, 22, !left); }
    if (t === 'bus' && f.avtobus !== false) { if (brt(i)) veh('avtobus18', cx, LG / 2, !left); else veh('avtobus12', cx, 18, !left); }
    if (t === 'tram' && f.tramvay !== false) veh('tramvay', cx, 20, !left);
    const yol = left ? 1 : -1;   // qatnov qismi qaysi tomonda
    if (ZQ && i >= ZQ.a && i <= ZQ.b) O.forEach((o, k) => {   // tramvay yoʻlidan oʻtish; platforma oldida svetofor
      if (t === 'tram') { box(w, 0.03, 4, x0, 0.03, o - 2, '#dcd8cf', { cast: false }); for (let q = x0 + 0.25; q < x1 - 0.4; q += 0.9) box(0.45, 0.008, 4, q, 0.062, o - 2, '#ffffff', { cast: false, edges: false }); }
      if (!OB) return; const rd = ['qat', 'bus', 'tram', 'park'], near = els[i + (left ? 1 : -1)]?.[0]; if (!rd.includes(t) && t !== 'med' && rd.includes(near ?? '')) { const xe = left ? x1 : x0, s = left ? -1 : 1; meb('svetofor', xe + s * 0.35, o + (k ? -2.4 : 2.4), h, yol); }
    });
    if (t === 'yash' && f.buta) for (let z = 1.5; z < LG - 1; z += 1.5) if (!otish(z, 3) && !band(z - 0.8, z + 0.8) && !(f.orin && [7.5, 25.5].some(q => Math.abs(z - (OB ? q + 9 : q) - 0.4) < 2.3)) && !(f.velot && z > 19 && z < 24)) meb('buta', cx + (Math.round(z * 2) % 2 ? 0.25 : -0.25) * Math.min(1, w / 2), z, h, Math.round(z) % 2);
    if (t === 'mebel' && f.belgi) for (const z of [10, 31]) meb('belgi', cx, z, h, 0);
    if ((t === 'mebel' || t === 'med') && f.fonar) for (let z = 7; z < LG; z += 24) meb(t === 'med' ? 'fonar2' : 'fonar1', cx, z, h, yol);   // qadam 20–25 m (dizayn kod, 2-jild, 3.1.2)
    if (t === 'piy' && f.odam !== false) {
      const nb = els[left ? i + 1 : i - 1], bk = nb?.[0] === 'bus' && !!(nb[2] as Record<string, unknown> | undefined)?.bekat && w >= 3.4;
      for (let j = 0, n = Math.floor(LG / 5.4); j < n; j++) {   // oʻng tomondan yurish: yoʻnalish yoʻlakdagi oʻrniga bogʻliq
        const k = YURAR[(j * 2 + i) % YURAR.length], z = 2 + j * 5.4 + R() * 2, u = R(), en = bk && Math.abs(z - 30) < 5.2 ? Math.max(0.8, w - 4) : w, x = left ? x0 + 0.5 + u * (en - 1) : x1 - 0.5 - u * (en - 1), rot = ((x - x0) / w < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.25;
        odam(k, x, z, h, rot); if (k === 'ayol' && j % 3 === 1 && en > 2) odam('bola', x + (x - x0 > w / 2 ? -0.55 : 0.55), z + 0.1, h, rot);
      }
    }
    if (t === 'velo' && f.velochi !== false) { const V: OdamKind[] = ['velosipedchi_ayol', 'kuryer', 'velosipedchi']; for (let j = 0; j < 3; j++) odam(V[(j + (left ? 0 : 1)) % 3], w >= 2.4 ? cx + (left ? 1 : -1) * w / 4 : cx, (O.length ? 7.5 : 6) + j * 12.5 + R() * 3, h, left ? 0 : Math.PI); if (w >= 2.4) odam('velosipedchi', cx - (left ? 1 : -1) * w / 4, 14 + R() * 4, h, left ? Math.PI : 0); }
    if (t === 'front' && f.kafe) for (let z = 4; z < LG; z += 9) meb('kafe', cx, z, h, 1);
    if ((t === 'yash' || t === 'front') && f.orin) [7.5, 25.5].map(z => OB ? z + 9 : z).forEach(z => { const fc = t === 'front' ? yol : -yol; if (t === 'yash') { const pw = Math.min(w, w / 2 + 0.42); box(pw, 0.02, 2.9, left ? x0 : x1 - pw, h, z - 1.05, '#dcd8cf', { cast: false }); }   // qoplama faqat skameyka ostida, yoʻlakka tutash; qolgani gazon
      meb('skameyka', cx, z, h, fc); kutish(z < 20 ? [['otirgan', -0.4, -0.08, 0], ['otirgan_ayol', 0.32, -0.08, 0]] : [['otirgan', 0.35, -0.08, 0]], cx, z, h, fc); meb('urna', cx, z + 1.45, h, fc); });
    if ((t === 'yash' || t === 'front') && f.velot) for (let k = 0; k < 4; k++) meb('velo', cx, 20 + k * 0.9, h, 0);
    if (t === 'front' && f.gul) for (let z = 2; z < LG; z += 9) meb('vazon', cx, z - 0.2, h, yol);
    if (f.parklet && t === 'park') meb('parklet', cx, 16, 0, -yol);
    if (f.bekat && t === 'park') meb('bekat', cx, 34, 0.15, yol);
    if (f.bekat && t === 'bus') { const nb = els[left ? i - 1 : i + 1], katta = !!nb && nb[1] >= 3.4, o = katta ? 2.3 : 1.15, bx = left ? x0 - o : x1 + o, by = nb ? ZH[nb[0]] ?? 0 : 0.15; meb(katta ? 'iqlim' : 'bekat', bx, 30, by, yol); if (katta) kutish([['otirgan_ayol', 2.45, -0.74, 0], ['otirgan', 0.4, -0.74, 0], ['aravacha', -2.2, -0.2, 0.2], ['kutayotgan', -0.7, 0.75, 0.6], ['kutayotgan', 3.9, 0.95, 1.1]], bx, 30, by, yol); }   // joy yetsa — issiqqa moslangan bekat
    (sec.PL ?? []).forEach(p => {
      if (p.z !== i || p.y + p.l / 2 > LG) return; const z = p.y + p.l / 2, fc = t === 'front' ? yol : -yol, qator = (kind: MebelKind, step: number, face: number): void => { const n = Math.max(1, Math.floor(p.l / step)); for (let k = 0; k < n; k++) meb(kind, cx, z + (k - (n - 1) / 2) * step, h, face); };
      if (p.t === 'orindiq') qator('skameyka', 2, fc); else if (p.t === 'axlat') meb('urna', cx, z, h, fc); else if (p.t === 'gul') meb('vazon', cx, z, h, fc); else if (p.t === 'velopark') qator('velo', 0.9, 0); else if (p.t === 'bekat') meb('bekat', cx, z, Math.max(h, 0.15), yol); else if (p.t === 'parklet') qator('parklet', 5, fc); else if (p.t === 'kiosk') meb('kiosk', cx, z, h, fc); else if (p.t === 'samokat') qator('samokat', 3, fc);
      else if (p.t === 'shpalera') qator('shpalera', 2, fc); else if (p.t === 'buta') { for (let k = 0.5; k < p.l; k += 1) meb('buta', cx + (Math.round(k) % 2 ? 0.3 : -0.3) * Math.min(1, w / 2), p.y + k, h, k % 2 > 1 ? 1 : 0); }
      else if (p.t === 'pavilyon') meb('pavilyon', cx, z, h, fc); else if (p.t === 'peshtaxta') meb('peshtaxta', cx, z, h, fc);
      else if (p.t === 'yuklash') { meb('yuk', cx, z, 0, fc); veh('furgon', cx, z, !left); } else if (p.t === 'taksi') { meb('taksibelgi', cx, z, 0, fc); veh('taksi', cx, z, !left); }
      else if (p.t === 'terrasa') qator('kafe', 2.6, 1); else if (p.t === 'daraxt') { meb('panjara', cx, z, h, 1); tree(cx, z, h, 8, 'T_bulut', i); }
    });
  });
  const target = new THREE.Vector3(rl / 2, layered ? -1 : 2, LG / 2);
  return { scene, target, span: xR - xL };
}
