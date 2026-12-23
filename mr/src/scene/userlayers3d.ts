/**
 * Foydalanuvchi qatlamlari sahnada: binolar — hajm (toifa rangida), chegaralar — kontur va nom,
 * yerdan foydalanish — yarim shaffof toʻldirish, chiziqlar — chiziq. Har toifa — alohida obyekt:
 * yoqish/oʻchirish qayta qurmasdan (visible) ishlaydi; qayta qurish faqat geometriya oʻzgarganda.
 *
 * Ranglar vertex rangi sifatida beriladi (`color` atributi): toifa rangi, alohida obyekt rangi (meta.overrides) va
 * tanlov belgisi geometriyani qayta qurmasdan, faqat shu atributni yangilab qoʻllanadi (12 000 binoda ham tez).
 * Har vertexda `fid` — obyekt indeksi (qatlam roʻyxatidagi oʻrni): sahnada bosib tanlash shu orqali.
 */
import * as THREE from 'three';
import type { Frame, XY } from '../core/geo';
import { centroid, polyArea } from '../core/geo';
import { coverage } from '../core/doiralar';
import { catOf, featureColor, heightOf, nearPts, type ULFeature, type UserLayerMeta } from '../core/userlayers';
import { buildingMeshes, type HeightFn } from './context3d';
import { paleHex } from './styles2';

export interface UL3D {
  group: THREE.Group; byCat: Map<string, THREE.Object3D[]>; fills: THREE.Material[]; labels: THREE.Sprite[]; ghost?: boolean;
  /** bosib tanlanadigan sirtlar (`fid` atributli): binolar devori va tomi, toʻldirishlar */
  pickable: THREE.Mesh[];
  /** 22.12: nuqtalar (`fid` atributli, bosib tanlanmaydi — ramka bilan) — ranglari pickable bilan birga boʻyaladi */
  dots: THREE.Points[];
  /** obyektlar markazi (mahalliy metr) — ramka bilan tanlash uchun; markazsiz (chiziq) obyektlarda NaN */
  centers: Float32Array;
  /** oxirgi qoʻllangan ranglar kaliti (qayta boʻyash kerakmi) */
  paintKey: string;
  dispose(): void;
}
/** toifasiz obyektlar kaliti */
export const NOCAT = '\u0000';
/** qamrov (toifaga bogʻliq emas) kaliti */
const COVER = '\u0001';
/** tanlangan obyekt rangi (DS: --sel) — asl rang bilan aralashtiriladi */
const SEL = new THREE.Color(0x2a6fb0);
/** 09.12: «faqat kontur» qatlam (toʻldirish ~0, masalan kadastr uchastkalari) — tanlangan obyekt baribir koʻrinsin: toʻldirish vertex alfasi bilan */
const GHOST = 0.05, GHOST_SEL = 0.4;
const ghost = (m: Pick<UserLayerMeta, 'opacity' | 'kind'>): boolean => m.kind !== 'nuqta' && m.opacity < GHOST;

function fill(polys: { fid: number; rings: XY[][] }[], H: HeightFn, lift: number): THREE.BufferGeometry | null {
  const pos: number[] = [], fid: number[] = [];
  for (const { fid: id, rings } of polys) {
    if (!rings.length || rings[0].length < 3) continue;
    const outer = rings[0].map(p => new THREE.Vector2(p[0], p[1])), holes = rings.slice(1).filter(h => h.length >= 3).map(h => h.map(p => new THREE.Vector2(p[0], p[1])));
    let tris: number[][]; try { tris = THREE.ShapeUtils.triangulateShape(outer, holes); } catch { continue; }
    const all = [...outer, ...holes.flat()];
    for (const t of tris) for (const k of t) { const v = all[k]; pos.push(v.x, H(v.x, v.y) + lift, -v.y); fid.push(id); }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fid', new THREE.Int32BufferAttribute(fid, 1)); return g;
}
/** halqalar va chiziqlar → bitta LineSegments geometriyasi (relyef ustida; uzun qirralar 25 m dan boʻlinadi) */
function segs(lines: XY[][], closed: boolean, H: HeightFn, lift: number): THREE.BufferGeometry | null {
  const pos: number[] = [];
  for (const l of lines) {
    const n = closed ? l.length : l.length - 1;
    for (let i = 0; i < n; i++) {
      const a = l[i], b = l[(i + 1) % l.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25));
      for (let j = 0; j < k; j++) {
        const p = [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k], q = [a[0] + (b[0] - a[0]) * (j + 1) / k, a[1] + (b[1] - a[1]) * (j + 1) / k];
        pos.push(p[0], H(p[0], p[1]) + lift, -p[1], q[0], H(q[0], q[1]) + lift, -q[1]);
      }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** nuqta dumaloq koʻrinsin (rangi — vertex rangi); DOM yoʻq joyda (birlik sinovi) — kvadrat */
function dotMap(): THREE.Texture | null {
  const c = typeof document === 'undefined' ? null : document.createElement('canvas'); if (!c) return null;
  c.width = c.height = 64; const x = c.getContext('2d'); if (!x) return null;
  x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); return new THREE.CanvasTexture(c);
}
const darker = (c: number, k: number) => { const x = new THREE.Color(c); x.multiplyScalar(k); return x.getHex(); };

/** Bitta qatlamni qurish; label — sahnadagi yorliq yasovchi (ekranda doimiy oʻlchamda). Ranglar keyin paintUserLayer bilan beriladi */
export function buildUserLayer(m: UserLayerMeta, data: ULFeature[], fr: Frame, H: HeightFn, fh: number, label: (t: string) => THREE.Sprite): UL3D {
  const group = new THREE.Group(); group.name = `ul:${m.id}`;
  const byCat = new Map<string, THREE.Object3D[]>(), fills: THREE.Material[] = [], labels: THREE.Sprite[] = [], pickable: THREE.Mesh[] = [], dots: UL3D['dots'] = [];
  const key = (f: ULFeature) => (m.catField ? catOf(f, m)?.v ?? String(f.p[m.catField] ?? '') : NOCAT);
  const colorOf = (k: string) => (m.colorBy === 'toifa' ? m.cats.find(c => c.v === k)?.color : undefined) ?? m.color;
  const groups = new Map<string, number[]>();
  data.forEach((f, i) => { const k = key(f); (groups.get(k) ?? groups.set(k, []).get(k)!).push(i); });
  const put = (k: string, o: THREE.Object3D) => { group.add(o); (byCat.get(k) ?? byCat.set(k, []).get(k)!).push(o); };
  const L = (f: ULFeature) => (f.polys ?? []).map(pg => pg.map(r => r.map(fr.toLocal)));
  const centers = new Float32Array(data.length * 2).fill(NaN);
  data.forEach((f, i) => { const pg = f.polys?.[0]?.[0]; if (pg?.length || f.pts?.length) { const c = pg?.length ? centroid(pg.map(fr.toLocal)) : fr.toLocal(f.pts![0]); centers[2 * i] = c[0]; centers[2 * i + 1] = c[1]; } });

  for (const [k, idx] of groups) {
    const col = colorOf(k), fs = idx.map(i => data[i]);
    if (m.kind === 'bino') {
      const list = idx.flatMap(i => L(data[i]).map(rings => ({ id: i, rings, h: heightOf(data[i], m, fh), kind: 'ul' })));
      const objs = buildingMeshes(list, H, new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.LineBasicMaterial({ color: darker(col, 0.55), transparent: true, opacity: 0.45 }));
      objs.forEach(o => { o.renderOrder = 10; if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; pickable.push(o); } put(k, o); });
    } else if (m.kind === 'yer' || m.kind === 'chegara') {
      const polys = idx.flatMap(i => L(data[i]).map(rings => ({ fid: i, rings }))), g = fill(polys, H, m.kind === 'yer' ? 0.12 : 0.16);
      if (g) {
        const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: ghost(m) ? 1 : m.opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
        const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = m.kind === 'yer' ? 4 : 5; mesh.frustumCulled = false; put(k, mesh); fills.push(mat); pickable.push(mesh);
      }
      const e = segs(polys.flatMap(p => p.rings), true, H, 0.3);
      if (e) { const ln = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: m.kind === 'chegara' ? col : darker(col, 0.7), depthTest: m.kind !== 'chegara', transparent: m.kind === 'yer', opacity: m.kind === 'yer' ? 0.6 : 1 })); ln.renderOrder = m.kind === 'chegara' ? 45 : 6; ln.frustumCulled = false; put(k, ln); }
      if (m.labels && m.nameField) for (const f of fs) {
        const nm = String(f.p[m.nameField] ?? '').trim(); if (!nm) continue;
        // eng katta boʻlakning markazi
        const pg = L(f).sort((a, b) => polyArea(b) - polyArea(a))[0]; if (!pg) continue;
        const c = centroid(pg[0]), sp = label(nm); sp.position.set(c[0], H(c[0], c[1]) + 3, -c[1]); sp.center.set(0.5, 0.5); sp.renderOrder = 46; put(k, sp); labels.push(sp);
      }
    } else if (m.kind === 'nuqta') {
      const pts = idx.flatMap(i => (data[i].pts ?? []).map(q => ({ fid: i, p: fr.toLocal(q) }))); if (!pts.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(q => [q.p[0], H(q.p[0], q.p[1]) + 1, -q.p[1]]), 3)); g.setAttribute('fid', new THREE.Int32BufferAttribute(pts.map(q => q.fid), 1));
      const o = new THREE.Points(g, new THREE.PointsMaterial({ size: 10, sizeAttenuation: false, vertexColors: true, map: dotMap(), alphaTest: 0.5, depthTest: false, transparent: true })); o.renderOrder = 45; o.frustumCulled = false; put(k, o); dots.push(o);
    } else {
      const g = segs(fs.flatMap(f => (f.lines ?? []).map(l => l.map(fr.toLocal))), false, H, 0.25);
      if (g) { const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col })); ln.renderOrder = 8; ln.frustumCulled = false; put(k, ln); }
    }
  }
  if (m.kind === 'nuqta' && m.radius) {   // qamrov: yoqilgan toifalar nuqtalari boʻyicha bitta maydon va kontur
    const cv = coverage(nearPts(m, data, fr), m.radius), v3 = (P: XY[], lift: number) => new THREE.Float32BufferAttribute(P.flatMap(q => [q[0], H(q[0], q[1]) + lift, -q[1]]), 3);
    if (cv.tri.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', v3(cv.pts, 0.12)); g.setIndex(cv.tri);
      const mat = new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: m.opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
      const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 4; mesh.frustumCulled = false; put(COVER, mesh); fills.push(mat);
      const e = new THREE.BufferGeometry(); e.setAttribute('position', v3(cv.edge, 0.3));
      const ln = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: m.color, depthTest: false, transparent: true })); ln.renderOrder = 44; ln.frustumCulled = false; put(COVER, ln);
    }
  }
  return {
    group, byCat, fills, labels, pickable, dots, centers, paintKey: '',
    dispose() { group.traverse(o => { const x = o as THREE.Mesh; x.geometry?.dispose(); const mt = x.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach(q => { (q as THREE.SpriteMaterial).map?.dispose(); q.dispose(); }); }); },
  };
}

/** Koʻrinish (qayta qurmasdan): qatlam, toifalar, shaffoflik */
export function applyVisibility(u: UL3D, m: UserLayerMeta): void {
  u.group.visible = m.visible;
  const off = new Set(m.cats.filter(c => !c.on).map(c => c.v));
  for (const [k, objs] of u.byCat) for (const o of objs) o.visible = !off.has(k);
  for (const f of u.fills) (f as THREE.MeshBasicMaterial).opacity = ghost(m) ? 1 : m.opacity;
  if (ghost(m) !== u.ghost) u.paintKey = '';   // alfa qayta boʻyaladi
}

/** Ranglar kaliti: toifa ranglari, qatlam rangi, alohida ranglar, tanlov, qogʻoz — oʻzgarsa qayta boʻyaladi (qurilmaydi) */
export function paintKey(m: UserLayerMeta, sel: Set<number> | null, paper: number | null = null): string {
  return JSON.stringify([m.colorBy, m.color, m.cats.map(c => [c.v, c.color]), m.overrides ?? 0, sel ? [...sel].sort((a, b) => a - b) : 0, ghost(m), paper]);
}

/**
 * Vertex ranglarini qoʻyish: har obyekt uchun featureColor (alohida rang → toifa → qatlam); tanlanganlar — koʻk bilan aralashgan.
 * `fid` atributi boʻyicha ishlaydi; `color` atributi yoʻq boʻlsa yaratiladi.
 * paper — «Nozik» yoki «Studiya» qogʻozi (`ulPaper`): ranglar unga suyultiriladi (`paleHex`), chegara chiziqlari ham; null — asl ranglar.
 */
export function paintUserLayer(u: UL3D, m: UserLayerMeta, data: ULFeature[], sel: Set<number> | null, paper: number | null = null): void {
  const key = paintKey(m, sel, paper); if (u.paintKey === key) return; u.paintKey = key;
  const cache = new Map<number, [number, number, number, number]>(), c = new THREE.Color(), gh = ghost(m); u.ghost = gh;
  const rgb = (i: number): [number, number, number, number] => {
    let v = cache.get(i);
    if (!v) {
      const f = data[i], on = !!sel?.has(i), c0 = f ? featureColor(m, f, i) : m.color; c.set(paper == null ? c0 : paleHex(c0, paper));
      if (on) c.lerp(SEL, 0.55);
      v = [c.r, c.g, c.b, gh ? (on ? GHOST_SEL : 0) : 1]; cache.set(i, v);
    }
    return v;
  };
  for (const mesh of [...u.pickable, ...u.dots]) {
    const g = mesh.geometry, fid = g.getAttribute('fid') as THREE.BufferAttribute | undefined; if (!fid) continue;
    let col = g.getAttribute('color') as THREE.BufferAttribute | undefined;
    const n = u.fills.includes(mesh.material as THREE.Material) ? 4 : 3;   // toʻldirish — RGBA (three: 4 komponentli rang — vertex alfasi)
    if (!col || col.count !== fid.count || col.itemSize !== n) { col = new THREE.Float32BufferAttribute(new Float32Array(fid.count * n), n); g.setAttribute('color', col); }
    const a = col.array as Float32Array, ids = fid.array as Int32Array;
    for (let k = 0; k < ids.length; k++) { const v = rgb(ids[k]); for (let j = 0; j < n; j++) a[n * k + j] = v[j]; }
    col.needsUpdate = true;
  }
  u.group.traverse(o => {
    if (!(o instanceof THREE.LineSegments)) return;
    const q = o.material as THREE.LineBasicMaterial, d = q.userData as { c0?: number }; d.c0 ??= q.color.getHex();
    q.color.setHex(paper == null ? d.c0 : paleHex(d.c0, paper, 0.3));
  });
}

/** Qayta qurish kerakmi — shu kalit oʻzgarsa (ranglar kirmaydi: ular paintUserLayer bilan) */
export function geomKey(m: UserLayerMeta): string {
  return JSON.stringify([m.kind, m.catField, m.colorBy, m.color, m.heightField, m.floorsField, m.nameField, m.labels, m.cats.map(c => c.v), ...(m.kind === 'nuqta' ? [m.radius ?? 0, m.cats.map(c => c.on)] : [])]);
}
