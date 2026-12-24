/**
 * Daraxtlar — Kesim, Reja va Akso dagi chizmalarning oʻzi (boards/ua.json: T_bulut, T_bulut2, T_terak, T_tuxum), oʻsha ranglarda.
 * 24.12 (egasi: «daraxt eski Koʻchasoznikidek qolsin»): hajmli shakl oʻrniga yassi chizma, doim kuzatuvchiga qaragan (daraxtBur). Soyasini koʻrinmas toj beradi.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import UA_ from '../boards/ua.json';

export type DaraxtTur = 'T_bulut' | 'T_bulut2' | 'T_terak' | 'T_tuxum';
interface Chizma { d: [string, boolean][]; w: number; h: number; ox: number; oy: number }
const UA = UA_ as unknown as Record<DaraxtTur, Chizma>, TUS = ['#8fae78', '#a3bf88', '#7fa06b', '#b2c995'];   // boards/b.ts → AS.uaT bilan bir xil
const kesh = new Map<DaraxtTur, THREE.BufferGeometry>(), mats = new Map<string, THREE.Material>();
const tekis = (c: string, op: number): THREE.Material => { const k = c + op; let m = mats.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false, transparent: op < 1, opacity: op }); m.name = 'daraxt'; mats.set(k, m); } return m; };
const sirt = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** Balandligi 1 ga keltirilgan yassi geometriya; tana osti — (0, 0) */
function shakl(t: DaraxtTur): THREE.BufferGeometry {
  let g = kesh.get(t); if (g) return g;
  const a = UA[t], [birinchi, ...qolgan] = a.d.filter(p => !p[1]).map(p => p[0]), oq = a.d.filter(p => p[1]).map(p => p[0]).join('');   // chizmadagi oq dogʻ — shoxlar orasidagi ochiq joy: 3D da teshik
  const S = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${[birinchi + oq, ...qolgan].map(d => `<path fill-rule="evenodd" d="${d}"/>`).join('')}</svg>`).paths.flatMap(p => SVGLoader.createShapes(p));
  g = new THREE.ShapeGeometry(S, 5); g.translate(-a.ox, -a.oy, 0); g.scale(1 / a.h, -1 / a.h, 1); kesh.set(t, g); return g;
}
/** hm — balandligi, m; tus — 0–3 (rejadagidek zona va oʻrniga qarab); oq — maket uslubi */
export function buildDaraxt(t: DaraxtTur, hm: number, tus: number, oq = false): THREE.Group {
  const o = new THREE.Group(); o.userData.daraxt = t; if (typeof DOMParser === 'undefined') return o;
  const k = UA[t].w / UA[t].h, yuz = new THREE.Group(); yuz.name = 'yuz'; yuz.rotation.order = 'YXZ'; yuz.scale.setScalar(hm); o.add(yuz);
  yuz.add(new THREE.Mesh(shakl(t), tekis(oq ? '#cdd4c4' : TUS[((tus % 4) + 4) % 4], 0.88)));
  const toj = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), sirt); toj.scale.set(hm * k * 0.46, hm * 0.36, hm * k * 0.46); toj.position.y = hm * 0.62; toj.castShadow = true; o.add(toj);
  return o;
}
/** Daraxtlarni kuzatuvchiga burish: az, el — kamera burchagi (axo3dView) */
export function daraxtBur(s: THREE.Object3D, az: number, el: number): void { s.traverse(o => { if (o.name === 'yuz') { o.rotation.y = Math.PI - az; o.rotation.x = -el * 0.5; } }); }
