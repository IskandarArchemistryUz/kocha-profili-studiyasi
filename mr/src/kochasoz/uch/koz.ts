/**
 * Koʻz balandligidan koʻrinish (25.12.2026, egasi): piyoda, bola, velosipedchi va haydovchi koʻchani qanday koʻradi. Aksonometriyadagi sahnaning oʻzi, faqat kamera koʻcha ichida.
 * Uchastka boʻylama takrorlanadi — koʻcha davom etadi, yurganda oxiriga yetib qolinmaydi. Kuzatuvchi koʻchaning oʻng yarmida, harakat yoʻnalishi boʻyicha (−Z) qaraydi.
 */
import * as THREE from 'three';
import { ZH, axoLG, type AxoSection } from '../axo3d';

export type Koz = 3 | 4 | 5 | 6;
/** Koʻz balandligi, m — eski koʻrinishdagi qiymatlar (boards/b.ts, perspDraw) */
export const KOZ: Record<Koz, { nom: string; qisqa: string; m: number }> = {
  3: { nom: 'Piyoda koʻzi', qisqa: 'Piyoda', m: 1.6 }, 4: { nom: 'Bola koʻzi', qisqa: 'Bola', m: 1 }, 5: { nom: 'Velosipedchi koʻzi', qisqa: 'Velosipedchi', m: 1.45 }, 6: { nom: 'Haydovchi koʻzi', qisqa: 'Haydovchi', m: 1.15 },
};
export const UZOQ = 78;   // shu masofada koʻcha fonga singadi
interface Narsa { o: THREE.Object3D; b: THREE.Box3; tur: 'odam' | 'transport' | 'mebel' | 'daraxt' }
export interface KozSahna { narsa: Narsa[]; yuz: THREE.Object3D[]; LG: number }

/** Kuzatuvchi oʻrni: koʻndalang x va yer balandligi y. Kerakli zona boʻlmasa — eng yaqin mosi */
export function kozJoy(sec: AxoSection, k: Koz): { x: number; y: number; zona: string } {
  let a = 0; const Z = sec.els.map(e => { const x0 = a; a += e[1]; return { t: e[0], w: e[1], c: x0 + e[1] / 2 }; }), o = (t: string) => { const q = Z.filter(z => z.t === t); return q.filter(z => z.c > sec.rl / 2).pop() ?? q.pop(); };
  const z = (k === 5 ? o('velo') ?? o('qat') ?? o('piy') : k === 6 ? o('qat') ?? o('bus') ?? o('piy') : o('piy') ?? o('front') ?? o('velo')) ?? Z[0];
  if (!z) return { x: 0, y: 0, zona: '' };
  const dx = k === 6 ? -0.35 : k === 4 ? -Math.min(0.4, z.w / 4) : k === 5 ? (z.t === 'velo' ? (z.w >= 2.4 ? z.w / 4 : 0) : z.w / 2 - 0.7) : 0;   // rul chapda; velosipedchi oʻz yoʻnalishida yoki qatnov chetida
  return { x: z.c + dx, y: ZH[z.t] ?? 0, zona: z.t };
}
/** Uchastkani ikki tomonga takrorlaydi, tuman qoʻshadi va kuzatuvchiga xalal beradigan narsalarni roʻyxatga oladi */
export function kozQur(scene: THREE.Scene, sec: AxoSection, fon: THREE.Color): KozSahna {
  const LG = axoLG(sec.els), root = scene.children[0], N = Math.ceil(UZOQ / LG);
  for (let i = -N; i <= N; i++) if (i) { const c = root.clone(); c.position.z = i * LG; scene.add(c); }
  scene.fog = new THREE.Fog(fon, UZOQ * 0.45, UZOQ); scene.updateMatrixWorld(true);
  const narsa: Narsa[] = [], yuz: THREE.Object3D[] = [];
  scene.traverse(o => { const u = o.userData, tur = u.odam ? 'odam' : u.transport ? 'transport' : u.mebel ? 'mebel' : u.daraxt ? 'daraxt' : null; if (tur) narsa.push({ o, b: new THREE.Box3().setFromObject(o), tur }); if (o.name === 'yuz') yuz.push(o); });
  return { narsa, yuz, LG };
}
/** Boshlangʻich joy: oldi eng uzoqqacha ochiq nuqta (z, 0…LG) */
export function kozBosh(S: KozSahna, x: number): number {
  const T = S.narsa.filter(n => n.tur !== 'daraxt' && n.b.min.x < x + 0.6 && n.b.max.x > x - 0.6); let eng = -1, z0 = S.LG / 2;
  for (let z = 0.5; z < S.LG; z += 0.5) { if (T.some(n => n.b.min.z < z + 0.8 && n.b.max.z > z - 0.8)) continue; const d = Math.min(UZOQ, ...T.filter(n => n.b.max.z <= z).map(n => z - n.b.max.z)); if (d > eng) { eng = d; z0 = z; } }
  return z0;
}
/** Kamera qoʻyiladigan joydagi narsalar yashiriladi (odam ichidan qaralmasin), daraxtlar kuzatuvchiga buriladi */
export function kozKadr(S: KozSahna, cam: THREE.Camera): void {
  const p = cam.position, C = { odam: 0.45, transport: 0.5, mebel: 0.35, daraxt: 0 }, v = new THREE.Vector3();
  for (const n of S.narsa) { if (n.tur === 'daraxt') { n.o.visible = Math.hypot(n.o.position.x - p.x, (n.b.min.z + n.b.max.z) / 2 - p.z) > 1.3; continue; } const c = C[n.tur]; n.o.visible = !(p.x > n.b.min.x - c && p.x < n.b.max.x + c && p.z > n.b.min.z - c && p.z < n.b.max.z + c); }
  for (const y of S.yuz) { y.getWorldPosition(v); y.rotation.y = Math.atan2(p.x - v.x, p.z - v.z); y.rotation.x = 0; }
}
