/**
 * 09.12 (egasi: «sahna juda ogʻir»): loyiha binolari minglab mayda obyektdan iborat (183 binoli loyihada ~4 200 obyekt,
 * 5 230 chizish chaqiruvi — RTX 3060 Ti da ham kadr 20–24 ms). Chizish paytida bir xil material, chizish tartibi va
 * soya sozlamasidagi obyektlar bitta paketga birlashtiriladi (mesh → bitta mesh, chiziq → bitta LineSegments,
 * InstancedMesh → bitta InstancedMesh). Asl obyektlar joyida qoladi (tanlash, uslub, LOD, tahrir — oʻzgarishsiz),
 * faqat ekranga chizishda yashiriladi. Material — oʻsha obyekt (bitta nusxa), shuning uchun rang/uslub oʻzgarishi
 * paketda darhol koʻrinadi. Paket «izi» (obyektlar roʻyxati, koʻrinishi, materiali, geometriyasi) oʻzgarsa qayta yigʻiladi.
 * Sahna rasmi / albom — asl obyektlar bilan (paket faqat jonli kadrda yoqiladi).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';


const isIdentity = (m: THREE.Matrix4): boolean => { const e = m.elements; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - ((i % 5) ? 0 : 1)) > 1e-9) return false; return true; };
const attrSig = (g: THREE.BufferGeometry): string | null => {
  if (Object.keys(g.morphAttributes).length) return null;
  const a: string[] = [];
  for (const [k, v] of Object.entries(g.attributes)) { if ((v as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return null; a.push(`${k}${v.itemSize}${v.normalized ? 'n' : ''}${(v.array as ArrayLike<number>).constructor.name}`); }
  return a.sort().join(',') + (g.index ? '|i' : '');
};


/** material «imzosi»: chizishda farq beradigan xossalar. Bir xil imzoli materiallar bitta paketda (birinchisi bilan) chiziladi */
const SIG_KEYS = ['type', 'transparent', 'opacity', 'side', 'vertexColors', 'alphaTest', 'depthWrite', 'depthTest', 'colorWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'flatShading', 'wireframe', 'fog', 'blending', 'toneMapped', 'dithering', 'linewidth', 'premultipliedAlpha', 'alphaToCoverage', 'clipShadows', 'shadowSide', 'stencilWrite'] as const;
const sigCache = new WeakMap<THREE.Material, { v: number; c: string; s: string }>();
/** funksiya identifikatori (onBeforeCompile / customProgramCacheKey) — three.js ning sukut customProgramCacheKey() onBeforeCompile.toString() qaytaradi (qimmat) */
const fnIds = new WeakMap<object, number>(); let fnSeq = 0;
const fnId = (f: unknown): number => { if (typeof f !== 'function') return 0; let id = fnIds.get(f); if (id === undefined) fnIds.set(f, id = ++fnSeq); return id; };
const colorHex = (c: unknown) => ((c as THREE.Color | undefined)?.isColor ? (c as THREE.Color).getHexString() : '');
export function matSig(m: THREE.Material): string {
  const M = m as unknown as Record<string, unknown>, col = colorHex(M.color) + colorHex(M.emissive);
  const ck = col + '|' + m.opacity + '|' + (((M.map as THREE.Texture | null)?.uuid) ?? '') + '|' + m.side + '|' + (m.transparent ? 1 : 0); const hit = sigCache.get(m); if (hit && hit.c === ck) return hit.s;
  const a: unknown[] = SIG_KEYS.map(k => M[k]);
  for (const k of ['map', 'alphaMap', 'aoMap', 'lightMap', 'emissiveMap', 'normalMap', 'bumpMap']) a.push((M[k] as THREE.Texture | null)?.uuid ?? '');
  a.push(col, fnId(m.onBeforeCompile), fnId(m.customProgramCacheKey), m.clippingPlanes?.length ?? 0, m.userData?.siteFog ? 1 : 0);
  const s = a.join('|'); sigCache.set(m, { v: m.version, c: ck, s }); return s;
}

/** geometriyaning bir boʻlagi (guruh) — faqat ishlatilgan uchlar bilan, alohida geometriya */
function piece(g: THREE.BufferGeometry, start: number, count: number): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(), idx = g.index;
  if (!idx) { for (const [k, a] of Object.entries(g.attributes)) { const A = a as THREE.BufferAttribute, n = A.itemSize; out.setAttribute(k, new THREE.BufferAttribute((A.array as Float32Array).slice(start * n, (start + count) * n), n, A.normalized)); } return out; }
  const map = new Map<number, number>(), src: number[] = [], ix: number[] = [];
  for (let i = start; i < start + count; i++) { const v = idx.getX(i); let j = map.get(v); if (j === undefined) { j = src.length; map.set(v, j); src.push(v); } ix.push(j); }
  for (const [k, a] of Object.entries(g.attributes)) { const A = a as THREE.BufferAttribute, n = A.itemSize, Ctor = (A.array as Float32Array).constructor as Float32ArrayConstructor, arr = new Ctor(src.length * n);
    for (let j = 0; j < src.length; j++) for (let c = 0; c < n; c++) arr[j * n + c] = (A.array as Float32Array)[src[j] * n + c];
    out.setAttribute(k, new THREE.BufferAttribute(arr, n, A.normalized)); }
  out.setIndex(src.length > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1)); return out;
}

type Piece = { o: THREE.Object3D; m: THREE.Material; g: THREE.BufferGeometry; own: boolean; key: string };
/** obyekt paketga kira oladimi; kira olsa — boʻlaklari (material massivi boʻlsa har guruh alohida) kalitlari bilan */
function piecesOf(o: THREE.Object3D, skip: (o: THREE.Object3D) => boolean): Piece[] | null {
  if (!o.visible || o.layers.mask !== 1 || skip(o) || o.customDepthMaterial || o.customDistanceMaterial || (o as THREE.Mesh).morphTargetInfluences || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return null;
  const M = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
  const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!M || !g?.attributes?.position) return null;
  const base = `${o.renderOrder}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.frustumCulled ? 1 : 0}`;
  const im = o as THREE.InstancedMesh;
  if (im.isInstancedMesh) { if (Array.isArray(M) || !M.visible) return null; return [{ o, m: M, g, own: false, key: `I|${g.id}|${im.instanceColor ? 'c' : ''}|${matSig(M)}|${base}` }]; }
  if ((o as THREE.Line).isLine) { if (Array.isArray(M) || !M.visible || (M as THREE.LineDashedMaterial).isLineDashedMaterial) return null; return [{ o, m: M, g, own: false, key: `L|${g.attributes.color ? 'c' : ''}|${matSig(M)}|${base}` }]; }
  if (!(o as THREE.Mesh).isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh) return null;
  const sg = attrSig(g); if (!sg) return null;
  if (!Array.isArray(M)) { if (!M.visible) return null; return [{ o, m: M, g, own: false, key: `M|${sg}|${matSig(M)}|${base}` }]; }
  const out: Piece[] = [], n = g.index ? g.index.count : g.attributes.position.count;
  const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
  for (const gr of groups) { const m = M[gr.materialIndex ?? 0]; if (!m || !m.visible) continue; const c = Math.min(gr.count, n - gr.start); if (c <= 0) continue;
    const pg = piece(g, gr.start, c); out.push({ o, m, g: pg, own: true, key: `M|${attrSig(pg)}|${matSig(m)}|${base}` }); }
  return out;
}

/** chiziq (Line / LineLoop / LineSegments) → segmentlar juftligi, dunyo koordinatasida */
function lineSegs(o: THREE.Line, m: THREE.Matrix4, withColor: boolean): { p: number[]; c: number[] } {
  const g = o.geometry, P = g.attributes.position, C = g.attributes.color, idx = g.index;
  const n = idx ? idx.count : P.count, at = (i: number) => (idx ? idx.getX(i) : i);
  const r = g.drawRange, s0 = Math.max(0, r.start), s1 = Math.min(n, r.start + (Number.isFinite(r.count) ? r.count : n));
  const order: number[] = [];
  if ((o as THREE.LineSegments).isLineSegments) for (let i = s0; i + 1 < s1; i += 2) order.push(at(i), at(i + 1));
  else { for (let i = s0; i + 1 < s1; i++) order.push(at(i), at(i + 1)); if ((o as THREE.LineLoop).isLineLoop && s1 - s0 > 2) order.push(at(s1 - 1), at(s0)); }
  const v = new THREE.Vector3(), p: number[] = [], c: number[] = [];
  for (const i of order) { v.fromBufferAttribute(P, i).applyMatrix4(m); p.push(v.x, v.y, v.z); if (withColor && C) c.push(C.getX(i), C.getY(i), C.getZ(i)); }
  return { p, c };
}

export class WorldBatcher {
  /** paketlar — sahnaga (world yonida) qoʻshiladi, sukut boʻyicha yashirin: faqat jonli kadr chizilayotganda yoqiladi */
  readonly group = new THREE.Group();
  private items: THREE.Object3D[] = [];
  private fp = NaN;
  enabled = true;
  /** oxirgi yigʻish: obyektlar soni → paketlar soni, ms */
  stats = { items: 0, batches: 0, ms: 0, builds: 0 };
  constructor(private world: THREE.Object3D, private skip: (o: THREE.Object3D) => boolean = () => false) { this.group.name = 'paketlar'; this.group.visible = false; this.group.matrixAutoUpdate = false; }

  /** arzon iz: bevosita bolalar roʻyxati, koʻrinish, material, geometriya, instansiya soni, soya, tartib */
  private fingerprint(): number {
    let h = 2166136261 >>> 0; const mix = (x: number) => { h = Math.imul(h ^ x, 16777619) >>> 0; };
    for (const o of this.world.children) {
      if (!(o as THREE.Mesh).isMesh && !(o as THREE.Line).isLine) continue;
      mix(o.id); mix(o.visible ? 1 : 2); mix(o.renderOrder); mix(o.castShadow ? 3 : 4); mix(this.skip(o) ? 5 : 6);
      // material.version qoʻllanmaydi: three.js shaffof ikki tomonlama materialga har kadrda needsUpdate qoʻyadi (version +2) — iz beqaror boʻlardi
      const M = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (M) for (const m of Array.isArray(M) ? M : [M]) { const L = m as THREE.MeshLambertMaterial; mix((m as unknown as { id: number }).id); mix(m.visible ? 7 : 8); if (L.color?.isColor) mix(L.color.getHex()); mix((m.opacity * 1000) | 0); mix(m.transparent ? 11 : 12); mix(m.side); mix(L.map ? (L.map as unknown as { id: number }).id + 1 : 0); mix(m.depthWrite ? 13 : 14); mix(m.colorWrite ? 15 : 16); }
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g) { mix(g.id); mix((g.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0); }
      const e = o.matrixWorld.elements; mix((e[12] * 100) | 0); mix((e[13] * 100) | 0); mix((e[14] * 100) | 0); mix((e[0] * 1000) | 0); mix((e[5] * 1000) | 0);
      const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { mix(im.count); mix(im.instanceMatrix.version); }
    }
    return h;
  }

  /** eski paketlar sahnadan darhol olinadi, GPU xotirasidan boʻshatish — boʻsh vaqtda, boʻlib-boʻlib (buffer oʻchirish 400 paket uchun ~200 ms edi) */
  private retired: THREE.Object3D[] = [];
  private idle = 0;
  private clear(): void { this.retired.push(...this.group.children); this.group.clear(); this.items = []; this.retireSoon(); }
  private retireSoon(): void {
    if (this.idle || !this.retired.length) return;
    const run = () => { this.idle = 0; const t0 = performance.now(); while (this.retired.length && performance.now() - t0 < 4) { const c = this.retired.pop()!; if (!c.userData.sharedGeo) (c as THREE.Mesh).geometry?.dispose(); if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose(); } this.retireSoon(); };
    this.idle = typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 2000 }) : window.setTimeout(run, 50);
  }
  private retireNow(): void { if (this.idle) { (typeof cancelIdleCallback === 'function' ? cancelIdleCallback : clearTimeout)(this.idle); this.idle = 0; } for (const c of this.retired) { if (!c.userData.sharedGeo) (c as THREE.Mesh).geometry?.dispose(); if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose(); } this.retired = []; }
  dispose(): void { clearTimeout(this.timer); this.clear(); this.retireNow(); this.group.removeFromParent(); }

  private build(): void {
    const t0 = performance.now(); this.clear();
    this.world.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.world.matrixWorld).invert();
    this.group.matrix.copy(this.world.matrixWorld); this.group.matrixWorld.copy(this.world.matrixWorld);
    const buckets = new Map<string, Piece[]>(), whole: THREE.Object3D[] = [];
    for (const o of this.world.children) { const P = piecesOf(o, this.skip); if (!P) continue; whole.push(o); for (const p of P) { let b = buckets.get(p.key); if (!b) buckets.set(p.key, b = []); b.push(p); } }
    const relC = new Map<THREE.Object3D, THREE.Matrix4>(), rel = (o: THREE.Object3D) => { let r = relC.get(o); if (!r) relC.set(o, r = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); return r; };
    let nb = 0;
    for (const [k, list] of buckets) {
      const p0 = list[0], kind = k[0];
      let out: THREE.Object3D | null = null;
      if (kind === 'M') {
        const own: THREE.BufferGeometry[] = [];
        const geos = list.map(p => { const r = rel(p.o); if (!p.own && isIdentity(r) && !p.g.groups.length && !Object.keys(p.g.morphAttributes).length) return p.g;   // joyida turgan geometriya — nusxasiz
          const g = p.own ? p.g : p.g.clone(); if (!isIdentity(r)) g.applyMatrix4(r); g.morphAttributes = {}; g.clearGroups(); own.push(g); return g; });
        const merged = geos.length === 1 ? (own.length ? geos[0] : geos[0].clone()) : mergeGeometries(geos, false); if (geos.length > 1) own.forEach(g => g.dispose());
        if (merged) out = new THREE.Mesh(merged, p0.m);
      } else if (kind === 'L') {
        const withC = k[2] === 'c', P: number[] = [], C: number[] = [];
        for (const p of list) { const s = lineSegs(p.o as THREE.Line, rel(p.o), withC); for (const x of s.p) P.push(x); for (const x of s.c) C.push(x); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (withC) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        out = new THREE.LineSegments(g, p0.m);
      } else {
        const ims = list.map(p => p.o as THREE.InstancedMesh), n = ims.reduce((s, x) => s + x.count, 0);
        const im = new THREE.InstancedMesh(p0.g, p0.m, n), m4 = new THREE.Matrix4(), col = new THREE.Color(); let j = 0;
        for (const x of ims) { const r = rel(x); for (let i = 0; i < x.count; i++, j++) { x.getMatrixAt(i, m4); im.setMatrixAt(j, m4.premultiply(r)); if (x.instanceColor) { x.getColorAt(i, col); im.setColorAt(j, col); } } }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); out = im;
        out.userData.sharedGeo = true;   // geometriya asl obyekt bilan umumiy — paket tozalanganda dispose qilinmaydi
      }
      if (!out) continue;
      const o0 = p0.o; out.renderOrder = o0.renderOrder; out.castShadow = o0.castShadow; out.receiveShadow = o0.receiveShadow; out.frustumCulled = o0.frustumCulled; out.matrixAutoUpdate = false;
      this.group.add(out); out.updateMatrixWorld(true); nb++;
    }
    this.items = whole;
    this.stats = { items: this.items.length, batches: nb, ms: Math.round(performance.now() - t0), builds: this.stats.builds + 1 };
  }

  /** paket yigʻish kechiktiriladi: tahrir / sudrash paytida har oʻzgarishda yigʻilmaydi (kadr asl obyektlar bilan chiziladi),
   *  oʻzgarish toʻxtagach DELAY ms da bir marta yigʻiladi va onReady chaqiriladi (keyingi kadrlar — paket bilan) */
  static DELAY = 300;
  onReady: (() => void) | null = null;
  private pend = NaN; private timer = 0;
  private schedule(fp: number): void {
    if (fp === this.pend) return; this.pend = fp; clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { const f = this.fingerprint(); if (f !== this.pend) { this.pend = NaN; this.schedule(f); return; } this.build(); this.fp = this.fingerprint(); this.pend = NaN; this.onReady?.(); }, WorldBatcher.DELAY);   // iz — yigʻishdan KEYIN (updateMatrixWorld yangi obyektlar matritsasini oʻzgartiradi)
  }
  /** jonli kadr oldidan: paket dolzarb boʻlsa — yoqadi va asl obyektlarni yashiradi; qaytgan funksiya holatni tiklaydi */
  /**
   * 10.12: sahna oʻzgarganda — tinch holatdan keyingi BIRINCHI oʻzgarish va oxirgi yigʻish tez boʻlsa (SYNC_MAX) darhol yigʻiladi:
   * paketli kadr (3 ms) + yigʻish (35–50 ms) ≈ bitta paketsiz kadr (5 000 chaqiruv, 40 ms), keyingi kadrlar esa tez va 300 ms
   * kutish yoʻq. Ketma-ket oʻzgarishlar (surish, animatsiya) — avvalgidek kechiktirib (paketsiz kadrlar)
   */
  static SYNC_MAX = 120;
  static QUIET = 250;
  private lastChange = -Infinity;
  begin(): () => void {
    if (!this.enabled) return () => {};
    const fp = this.fingerprint();
    if (fp !== this.fp) {
      const now = performance.now(), quiet = now - this.lastChange > WorldBatcher.QUIET; this.lastChange = now;
      if (!quiet || (this.stats.builds > 0 && this.stats.ms > WorldBatcher.SYNC_MAX)) { this.schedule(fp); return () => {}; }
      clearTimeout(this.timer); this.pend = NaN; this.build(); this.fp = this.fingerprint();
    }
    if (!this.items.length) return () => {};
    for (const o of this.items) o.visible = false; this.group.visible = true;
    return () => { for (const o of this.items) o.visible = true; this.group.visible = false; };
  }
  /** darhol yigʻish (sinov va oʻlchov uchun) */
  flush(): void { clearTimeout(this.timer); this.pend = NaN; this.build(); this.fp = this.fingerprint(); }
}
