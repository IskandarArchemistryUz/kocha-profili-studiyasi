/* Mijozga taqdimot sinovlari uchun: Labdagi kabi chizilgan binolar (scene.ts buildOne). Derazalar roʻyxati shu yerda qoʻlda yozilmaydi —
   taqdimotning oʻz modeli (model.ts) ularni chizilgan devordan oʻqiydi. */
import * as THREE from 'three';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { bLevels } from '../../src/core/levels';
import { roofFloors } from '../../src/core/roof';
import type { Prism } from '../../src/core/sun';
import { tierParts } from '../../src/core/tiers';
import { hajmlar } from '../../src/taqdimot/joylar';
import { yengilModel } from '../../src/taqdimot/model';
import { Derazalar } from '../../src/taqdimot/deraza';

export const lam = (color: number, o: object = {}) => new THREE.MeshLambertMaterial({ color, ...o });
/** Deraza rasmi: takrorlanishi (3,3 m modul) va chizilgan oyna oʻlchami — Labdagi facadeTex kabi */
export const rasm = (fh = 3.3, oyna = { w: 0.55, sill: 0.9, head: 2.4 }) => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3.3, -1 / fh); t.offset.set(0, 1 / fh); t.userData = oyna; return t; };
/** Bitta hajm: rejasi ring, tom [0] va derazali devor [1]; y — ostining sathi */
export const bino = (ring: XY[], h: number, map: THREE.Texture | null = rasm(), y = 0, bid = 'a') => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), w = lam(0xe9e0d1, { map }); if (map) w.userData.winMap = map;
  const o = new THREE.Mesh(g, [lam(0xf6f5f2), w]); o.castShadow = o.receiveShadow = true; o.userData.bid = bid; return o;
};
export const sahna = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

export const och = (f: string): Project => importJSON(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8'), () => f);
const ASL = och('sintetik-4bino');
/** Faqat berilgan binolardan iborat loyiha; r — rejasi, mahalliy metrda */
export const loyiha = (...l: { id: string; r: XY[]; floors: number; [xos: string]: unknown }[]): Project => ({ ...ASL, streets: [], buildings: l.map(({ r, ...b }) => ({ ...ASL.buildings[0], nonRes: 0, ...b, footprint: r.map(frame(ASL.origin).toGeo) })) });
export const FH = ASL.settings.floorHeight;

type Yer = (x: number, y: number) => number;
/** Loyihaning hamma binosi: har pogʻona alohida hajm, noturar pastki qavatlar vitrinali, tom ichidagi qavatlarda devor yoʻq */
export function devorlar(d: Project, H: Yer = () => 0) {
  const L = frame(d.origin).toLocal, fh = d.settings.floorHeight, res = rasm(fh), dokon = rasm(fh, { w: 0.86, sill: 0.15, head: Math.min(fh - 0.5, 3.2) });
  return yengilModel([sahna(...d.buildings.filter(b => b.floors > 0).flatMap(b => {
    const r = b.footprint.map(L), g = Math.min(...r.map(p => H(p[0], p[1]))), V = bLevels(d.settings, b), nr = Math.min(b.nonRes ?? 0, b.floors - 1), tepa = b.floors - roofFloors(b);
    return tierParts(r, b.floors, b.tiers).flatMap(t => ([[t.f0, Math.min(t.f1, nr), dokon], [Math.max(t.f0, nr), Math.min(t.f1, tepa), res]] as const).filter(([a, z]) => z > a).map(([a, z, m]) => bino(t.ring, V.at(z) - V.at(a), m, g + V.at(a), b.id)));
  }))]).devor;
}
/** Soya beradigan hajmlar — Labdagi quyosh hisobiga beriladigani bilan bir xil (Scene3D.prisms): har bino bitta prizma */
export const prizmalar = (d: Project, H?: Yer): Prism[] => hajmlar(d, H).map(h => ({ ring: h.r, top: h.asos + bLevels(d.settings, d.buildings.find(b => b.id === h.id)!).top }));
export const derazalar = (d: Project, o: Partial<ConstructorParameters<typeof Derazalar>[1]> = {}) => new Derazalar(d, { devor: devorlar(d, o.H), ...o });
