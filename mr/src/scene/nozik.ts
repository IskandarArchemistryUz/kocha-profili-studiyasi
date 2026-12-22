/**
 * 22.12 (egasi: telefon va planshet prototipidagi oq Master reja chizmasi yoqdi — «daraxtlar, yoʻllar, koʻchalar, binolar, konturlari
 * juda nozik» — shu usul kompyuterdagi Master rejaga ham qoʻshilsin): «Nozik» sahna uslubining chizish vositalari.
 *  - siyoh chiziq: eni piksel bilan beriladi (WebGL chizigʻi doim 1 px va silliqlanmaydi), chetlari sheyderda silliqlanadi;
 *  - yer konturi: koʻcha, yoʻlak va maydoncha yuzasining tashqi cheti yuza ostidan chiziladi — koʻpburchaklarni birlashtirish shart emas;
 *  - daraxt: toj — kameraga qaragan doira (2 uchburchak, sharcha oʻrniga 80), cheti yashil chiziq, tanasi ingichka siyoh;
 *  - bino: oq, ikki tusli (yorugʻ va soya tomon), derazalar devor sheyderida hisoblanadi — geometriya va tekstura yoʻq.
 * Sahna yengil qolishi shart: hamma narsa bir xil sheyderda, `batch.ts` ularni birlashtira oladi.
 */
import * as THREE from 'three';
import { distToRings, insideRings } from './fog';
import { withSiteFog, type SiteFogU } from './siteFade';

/** Uslub ranglari va chiziq kuchlari — `styles2.ts` dagi jadvalda beriladi */
export interface FinePal {
  ink: string;
  /** devor: soya tomoni (yorugʻ tomoni — loyiha toni) */
  shade: string;
  /** hudud qogʻozi va uning yon qirrasi */
  plate: string; plateSide: string;
  road: string; walk: string; mark: string; strip: string; velo: string; bus: string;
  pave: string; lawn: string; path: string; grid: string;
  play: string; sport: string; misc: string; water: string;
  tree: string; treeLine: string; treeOld: string;
  /** qizil chiziq — meʼyoriy, lekin sokin */
  red: string;
}

const lin = (hex: string | number): THREE.Color => new THREE.Color(hex as THREE.ColorRepresentation);

/** Barcha «Nozik» materiallari uchun umumiy uniformlar: har kadr oldidan `syncFine` yangilaydi */
export const FINE_U = {
  /** chizish buferi oʻlchami, piksel */
  nzRes: { value: new THREE.Vector2(1, 1) },
  /** qurilma pikseli / CSS piksel */
  nzPr: { value: 1 },
  /** chiziq enining masshtabga koʻpaytmasi: uzoqdan ingichkaroq, yaqindan qalinroq */
  nzK: { value: 1 },
  /** quyosh kuchi va balandligi sinusi (soya ulushini ajratib olish uchun) */
  nzSun: { value: new THREE.Vector2(1.6, 0.7) },
  nzInk: { value: lin('#141414') },
  nzShade: { value: lin('#e2e1dc') },
};

/** Kadr oldidan: bufer oʻlchami, masshtab (CSS piksel / m) va quyosh. cssH — sahna balandligi: katta suratda chiziqlar ham mutanosib qalinlashadi */
export function syncFine(r: THREE.WebGLRenderer, cssH: number, pxPerM: number, sun: THREE.DirectionalLight): void {
  const t = r.getRenderTarget(), u = FINE_U;
  if (t) u.nzRes.value.set(t.width, t.height); else r.getDrawingBufferSize(u.nzRes.value);
  u.nzPr.value = Math.max(0.5, u.nzRes.value.y / Math.max(1, cssH));
  u.nzK.value = Math.min(1.7, Math.max(0.75, Math.sqrt(0.7 * pxPerM)));
  const d = sun.position.clone().sub(sun.target.position).normalize();
  u.nzSun.value.set(Math.max(1e-3, sun.intensity), Math.max(0.05, d.y));
}
export function setFinePal(P: FinePal): void { FINE_U.nzInk.value.copy(lin(P.ink)); FINE_U.nzShade.value.copy(lin(P.shade)); }

/* ---------- siyoh chiziq ---------- */

const PROJ = '#include <project_vertex>';
const VERT_LINE = `${PROJ}
  { vec4 nzA = mvPosition, nzB = modelViewMatrix * vec4(transformed + nzD * (1.0 - 2.0 * nzS.w), 1.0);
    bool nzP = isPerspectiveMatrix(projectionMatrix);
    if (nzP) { float n = -abs(0.5 * projectionMatrix[3][2] / projectionMatrix[2][2]);   // kamera oldidagi eng yaqin tekislik
      if (nzA.z > n && nzB.z < n) nzA.xyz = mix(nzB.xyz, nzA.xyz, (n - nzB.z) / (nzA.z - nzB.z));
      else if (nzB.z > n && nzA.z < n) nzB.xyz = mix(nzA.xyz, nzB.xyz, (n - nzA.z) / (nzB.z - nzA.z)); }
    vec4 cA = projectionMatrix * nzA, cB = projectionMatrix * nzB;
    vec2 nzH = nzRes * 0.5, d = (cB.xy / cB.w - cA.xy / cA.w) * nzH; float l = length(d);
    d = l > 1e-3 ? d / l : vec2(1.0, 0.0);
    float hw = 0.5 * nzS.y * nzK * nzPr, e = hw + 1.0, s = 1.0 - 2.0 * nzS.w;
    vec2 o = vec2(-d.y, d.x) * s * nzS.x * e - d * hw * step(0.9, color.a);   // toʻliq siyoh burchakda ulanadi; och chiziq uchma-uch tugaydi, aks holda boʻgʻinlari nuqta boʻlib koʻrinadi
    cA.xy += o / nzH * cA.w;
    float wpp = (nzP ? -nzA.z : 1.0) / (projectionMatrix[1][1] * nzH.y);
    vec4 zb = projectionMatrix * vec4(nzA.xy, nzA.z + 1.6 * wpp + nzS.z, 1.0);
    cA.z = zb.z / zb.w * cA.w;
    gl_Position = cA; vNz = vec2(nzS.x * e, hw); }`;
function lineCompile(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }): void {
  Object.assign(sh.uniforms, FINE_U);
  sh.vertexShader = 'attribute vec3 nzD;\nattribute vec4 nzS;\nuniform vec2 nzRes;\nuniform float nzPr;\nuniform float nzK;\nvarying vec2 vNz;\n' + sh.vertexShader.replace(PROJ, VERT_LINE);
  sh.fragmentShader = 'varying vec2 vNz;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a *= clamp(min(abs(vNz.x) + 0.5, vNz.y) - max(abs(vNz.x) - 0.5, -vNz.y), 0.0, 1.0);
  if (diffuseColor.a < 0.004) discard;
#include <opaque_fragment>`);
}
const lineKey = (): string => 'nozik-chiziq';
/** Siyoh material: rang, kuch va en — uchlarda, shuning uchun barcha chiziqlar bitta paketga tushadi */
export function inkMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = lineCompile as THREE.Material['onBeforeCompile']; m.customProgramCacheKey = lineKey;
  return m;
}

export interface Pen { c: THREE.Color; /** CSS piksel */ w: number; a: number; /** kameraga yaqinlashtirish, m */ z?: number }
export const pen = (c: string | number, w: number, a = 1, z = 0): Pen => ({ c: lin(c), w, a, z });

/** Chiziqlar toʻplami: kesmalar qoʻshiladi, oxirida bitta mesh */
export class Ink {
  private p: number[] = []; private d: number[] = []; private s: number[] = []; private c: number[] = [];
  get empty(): boolean { return !this.p.length; }
  /** dunyo koordinatalarida (x, balandlik, −y) */
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, k: Pen): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az; if (dx * dx + dy * dy + dz * dz < 1e-8) return;
    const r = Math.round(k.c.r * 255), g = Math.round(k.c.g * 255), b = Math.round(k.c.b * 255), a = Math.round(k.a * 255), z = k.z ?? 0;
    for (const [e, sd] of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
      if (e) this.p.push(bx, by, bz); else this.p.push(ax, ay, az);
      this.d.push(dx, dy, dz); this.s.push(sd, k.w, z, e); this.c.push(r, g, b, a);
    }
  }
  /** (x, y, z) uchlar juftliklari */
  pairs(v: ArrayLike<number>, k: Pen): void { for (let i = 0; i + 5 < v.length; i += 6) this.seg(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5], k); }
  mesh(order: number): THREE.Mesh | null {
    if (this.empty) return null;
    const n = this.p.length / 3, g = new THREE.BufferGeometry(), ix = n > 65535 ? new Uint32Array(n / 4 * 6) : new Uint16Array(n / 4 * 6);
    for (let q = 0, i = 0; q < n; q += 4) { ix[i++] = q; ix[i++] = q + 1; ix[i++] = q + 2; ix[i++] = q; ix[i++] = q + 2; ix[i++] = q + 3; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('nzD', new THREE.Float32BufferAttribute(this.d, 3));
    g.setAttribute('nzS', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.Mesh(g, inkMaterial()); m.renderOrder = order; m.userData.fineInk = true; m.raycast = () => {};
    return m;
  }
}

/** Uchburchaklar toʻplamining tashqi cheti: faqat bitta uchburchakka tegishli qirralar (uchlar 2 sm aniqlikda solishtiriladi) */
export function rim(pos: ArrayLike<number>, index?: ArrayLike<number> | null): number[] {
  const n = index ? index.length : pos.length / 3, ids = new Map<number, number>(), vid = new Int32Array(n), at = (i: number) => (index ? index[i] : i) * 3;
  for (let i = 0; i < n; i++) { const o = at(i), k = (Math.round(pos[o] * 50) + 2 ** 25) * 2 ** 26 + Math.round(pos[o + 2] * 50) + 2 ** 25; let v = ids.get(k); if (v === undefined) ids.set(k, v = ids.size); vid[i] = v; }
  const once = new Map<number, number>();
  for (let t = 0; t + 2 < n; t += 3) for (let e = 0; e < 3; e++) {
    const i = t + e, j = t + (e + 1) % 3, a = vid[i], b = vid[j]; if (a === b) continue;
    const k = a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a; once.set(k, once.has(k) ? -1 : t * 3 + e);
  }
  const out: number[] = [];
  for (const v of once.values()) { if (v < 0) continue; const t = Math.floor(v / 3 / 3) * 3, e = v - t * 3, i = at(t + e), j = at(t + (e + 1) % 3); out.push(pos[i], pos[i + 1], pos[i + 2], pos[j], pos[j + 1], pos[j + 2]); }
  return out;
}

/* ---------- daraxtlar ---------- */

const QUAD = new THREE.PlaneGeometry(2, 2); QUAD.userData.cache = true;
/** Doira doim kameraga qarab turadi. `bias` — kameraga radiusning 0,35 ulushicha yaqin deb chiziladi: tepasi shardagidan baland chiqmaydi (tom ostidagi daraxt tomdan koʻrinib qolmaydi), devor yonida esa kesilmaydi */
const BILL = (bias: boolean): string => `${PROJ}
  { vec3 nzC = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float nzR = length(instanceMatrix[0].xyz);
    float nzQ = 1.0${bias ? ' + 1.5 * (isPerspectiveMatrix(projectionMatrix) ? -nzC.z : 1.0) / (projectionMatrix[1][1] * nzRes.y * 0.5 * nzR)' : ''};
    mvPosition = vec4(nzC + vec3(position.xy * nzR * nzQ, 0.0), 1.0); gl_Position = projectionMatrix * mvPosition; vNzT = position.xy * nzQ;
    ${bias ? 'vec4 zb = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + 0.35 * nzR, 1.0); gl_Position.z = zb.z / zb.w * gl_Position.w;' : ''} }`;
const crownFn = new Map<string, { f: THREE.Material['onBeforeCompile']; k: () => string }>();
function crownMat(fill: string | number, rimC: string | number, w: number, soft: boolean): THREE.MeshBasicMaterial {
  const key = `${fill}|${rimC}|${w}|${soft}`; let F = crownFn.get(key);
  if (!F) {
    const uL = { value: lin(rimC) }, uW = { value: w };
    crownFn.set(key, F = { k: () => (soft ? 'nozik-toj' : 'nozik-toj-qattiq'), f: sh => {
      Object.assign(sh.uniforms, FINE_U, { nzTL: uL, nzTW: uW });
      sh.vertexShader = 'uniform vec2 nzRes;\nvarying vec2 vNzT;\n' + sh.vertexShader.replace(PROJ, BILL(true));
      sh.fragmentShader = 'uniform vec3 nzTL;\nuniform float nzTW;\nuniform float nzPr;\nuniform float nzK;\nvarying vec2 vNzT;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `float nzD0 = length(vNzT), nzPx = max(fwidth(nzD0), 1e-4), nzW0 = nzTW * nzK * nzPr * nzPx;
  diffuseColor.a = clamp((1.0 - nzD0) / nzPx + 0.5, 0.0, 1.0); if (diffuseColor.a < ${soft ? '0.02' : '0.5'}) discard;
  outgoingLight = mix(outgoingLight, nzTL, 0.9 * clamp((nzD0 - 1.0 + nzW0) / nzPx + 0.5, 0.0, 1.0) * min(1.0, nzW0 / nzPx));
#include <opaque_fragment>`);
    } });
  }
  const m = new THREE.MeshBasicMaterial({ color: fill, side: THREE.DoubleSide });
  // chet silliqligi — MSAA namunalari orqali (saralash kerak emas). Kanvas shaffofligi yozilmaydi: aks holda doira chetidan sahifa foni oq hoshiya boʻlib koʻrinadi
  if (soft) { m.alphaToCoverage = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  m.onBeforeCompile = F.f; m.customProgramCacheKey = F.k; return m;
}
/** soya: quyosh tomondan qaralganda ham toʻliq doira */
const shadowFn: THREE.Material['onBeforeCompile'] = sh => {
  Object.assign(sh.uniforms, FINE_U);
  sh.vertexShader = 'uniform vec2 nzRes;\nvarying vec2 vNzT;\n' + sh.vertexShader.replace(PROJ, BILL(false));
  sh.fragmentShader = 'varying vec2 vNzT;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'if (dot(vNzT, vNzT) > 1.0) discard;\n#include <map_fragment>');
};
let shadowMat: THREE.MeshDepthMaterial | null = null;
function crownShadow(): THREE.MeshDepthMaterial {
  if (!shadowMat) { shadowMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); shadowMat.onBeforeCompile = shadowFn; shadowMat.customProgramCacheKey = () => 'nozik-toj-soya'; shadowMat.userData.cache = true; }
  return shadowMat;
}
/**
 * Daraxtlar: oʻlcham va balandlik `treeMeshes` (scene.ts) dagi bilan bir xil — faqat chizilishi boshqa.
 * Toj InstancedMesh matritsasi ham oʻsha (radius — masshtab): rakurs va soya hisoblari ularni shundan oʻqiydi.
 */
export function fineTrees(pts: [number, number, number?][], H: (x: number, y: number) => number, P: FinePal, old: boolean, soft: boolean, size = 1): THREE.Object3D[] {
  const crown = new THREE.InstancedMesh(QUAD, crownMat(old ? P.treeOld : P.tree, P.treeLine, 0.7, soft), pts.length), ink = new Ink(), k = pen(P.ink, 0.7, 0.62), m4 = new THREE.Matrix4();
  pts.forEach((p, i) => {
    const y = p[2] ?? H(p[0], p[1]), s = (2.4 + ((i * 37) % 10) / 10) * size, h = (3.5 + ((i * 53) % 10) / 5) * size;
    crown.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(p[0], y + h + s * 0.6, -p[1]));
    ink.seg(p[0], y + 0.3 * size, -p[1], p[0], y + h - s * 0.35, -p[1], k);
  });
  crown.castShadow = true; crown.customDepthMaterial = crownShadow(); crown.renderOrder = 12; crown.userData.tree = 'crown'; crown.userData.fine = true; crown.raycast = () => {};
  const trunk = ink.mesh(12)!; trunk.userData.tree = 'trunk';
  return [crown, trunk];
}

/* ---------- binolar ---------- */

const PULSE = `
float nzPulse(float x, float w, float a, float b) { w = max(w, 1e-4); float p = x - 0.5 * w, q = x + 0.5 * w;
  return ((floor(q) - floor(p)) * (b - a) + clamp(fract(q), a, b) - clamp(fract(p), a, b)) / w; }
float nzBand(float x, float w, float a, float b) { w = max(w, 1e-4); return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
vec3 nzMix(vec3 a, vec3 b, float t) { vec3 m = mix(sqrt(a), sqrt(b), t); return m * m; }
`;
/** ikki tusli yoritish: quyosh ulushi toʻgʻridan-toʻgʻri yorugʻlikdan olinadi, tekis tomda faqat tushgan soya qoladi */
const TONE = `vec3 nzN = normalize(vNormal), nzU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float nzUp = abs(dot(nzN, nzU));
  float nzL0 = reflectedLight.directDiffuse.g * PI / (nzSun.x * max(diffuseColor.g, 0.02)), nzL;
  vec3 nzCol;
  if (nzUp > 0.9) { nzL = smoothstep(0.2, 0.8, nzL0 / nzSun.y); nzCol = nzMix(diffuseColor.rgb, nzInk, 0.12 * (1.0 - nzL)); }
  else { nzL = clamp(nzL0 * 1.5, 0.0, 1.0); nzCol = nzMix(nzShade * diffuseColor.rgb, diffuseColor.rgb, nzL); }`;
const WIN = `if (vNzW.y > 1.7 && vNzF.x > 0.0) {
    float n = max(1.0, floor(vNzW.y / 3.3 + 0.5)), m = vNzW.y / n, u = vNzW.x / m, wu = fwidth(vNzW.x) / m, wv = fwidth(vNzW.z), a0 = 0.5 - 0.5 * vNzF.x, a1 = 0.5 + 0.5 * vNzF.x;
    bool f0 = vNzW.z < vNzW.w; float v = f0 ? vNzW.z : vNzW.z - vNzW.w, h1 = min(vNzF.z, (f0 ? vNzW.w : vNzF.w) - 0.2);
    float cv = f0 ? nzBand(v, wv, vNzF.y, h1) : nzPulse(v / vNzF.w, wv / vNzF.w, vNzF.y / vNzF.w, h1 / vNzF.w), cu = nzPulse(u, wu, a0, a1), px = 1.0 / max(wu, 1e-4);
    float near = smoothstep(16.0, 34.0, px / nzPr);
    nzCol = nzMix(nzCol, nzInk, cu * cv * (0.16 + 0.26 * (1.0 - 0.5 * nzL)) * (1.0 - 0.45 * near));
    if (near > 0.0) { float t = nzPr * nzK * 0.8, iu = nzPulse(u, wu, a0 + t * wu, a1 - t * wu) - nzPulse(u, wu, 0.5 - 0.35 * t * wu, 0.5 + 0.35 * t * wu), iv = f0 ? nzBand(v, wv, vNzF.y + t * wv, h1 - t * wv) : nzPulse(v / vNzF.w, wv / vNzF.w, (vNzF.y + t * wv) / vNzF.w, (h1 - t * wv) / vNzF.w);
      nzCol = nzMix(nzCol, nzInk, near * 0.5 * clamp(cu * cv - iu * iv, 0.0, 1.0)); } }`;
const lamFn = (win: boolean): THREE.Material['onBeforeCompile'] => sh => {
  Object.assign(sh.uniforms, FINE_U);
  if (win) sh.vertexShader = 'attribute vec4 nzW;\nattribute vec4 nzF;\nvarying vec4 vNzW;\nvarying vec4 vNzF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vNzW = nzW; vNzF = nzF;');
  sh.fragmentShader = `uniform vec2 nzSun;\nuniform vec3 nzInk;\nuniform vec3 nzShade;\nuniform float nzPr;\nuniform float nzK;\n${win ? 'varying vec4 vNzW;\nvarying vec4 vNzF;\n' : ''}${PULSE}` + sh.fragmentShader.replace('#include <opaque_fragment>', `${TONE}\n  ${win ? WIN : ''}\n  outgoingLight = nzCol;\n#include <opaque_fragment>`);
};
const lamPlain = lamFn(false), lamWin = lamFn(true), keyPlain = (): string => 'nozik-bino', keyWin = (): string => 'nozik-devor';
/** Lambert materialni ikki tusli chizmaga oʻtkazadi (bir marta) */
export function flatten(m: THREE.Material, win = false): void {
  if (!(m as THREE.MeshLambertMaterial).isMeshLambertMaterial || m.userData.fine) return;
  m.userData.fine = true; m.onBeforeCompile = win ? lamWin : lamPlain; m.customProgramCacheKey = win ? keyWin : keyPlain; m.needsUpdate = true;
}

export interface FineWin { w: number; sill: number; head: number }
export interface FineBld {
  /** qavat sathlari, dunyo balandligi: asos, 1-qavat tepasi … tom */
  z: number[];
  /** noturar qavatlar soni va ularning derazasi; yuqori qavatlar derazasi (null — derazasiz) */
  nr: number; low: FineWin | null; up: FineWin | null;
  sel: boolean; dim: boolean;
  /** yerda turgan bino: chiziqlar hovli qatlami (maysa, qoplama) ustidan boshlanadi, m */
  foot?: number;
  /** past uy: `buildingMeshes` devor asosini chizmaydi — kontur shu halqadan */
  ring?: [number, number][];
}
/** Devor uchlariga deraza oʻlchovlari: devor boʻylab masofa, devor uzunligi, qavat asosidan balandlik */
function wallAttrs(g: THREE.BufferGeometry, B: FineBld): void {
  const p = g.attributes.position as THREE.BufferAttribute, n = p.count, W = new Float32Array(n * 4), F = new Float32Array(n * 4);
  const gs = g.groups.filter(x => x.materialIndex === 1); g.setAttribute('nzW', new THREE.BufferAttribute(W, 4)); g.setAttribute('nzF', new THREE.BufferAttribute(F, 4));
  if (!gs.length || g.index || B.dim) return;
  let y0 = Infinity; for (const r of gs) for (let i = r.start; i < r.start + r.count; i++) y0 = Math.min(y0, p.getY(i));
  let f = 0; B.z.forEach((z, i) => { if (Math.abs(z - y0) < Math.abs(B.z[f] - y0)) f = i; });
  const S = f < B.nr ? B.low : B.up, at = (i: number) => B.z[Math.min(i, B.z.length - 1)]; if (!S || Math.abs(B.z[f] - y0) > 0.3) return;
  const h1 = Math.max(2, at(f + 1) - at(f)), fh = Math.max(2, (at(f + 2) - at(f + 1)) || h1);
  for (const r of gs) for (let q = r.start; q + 5 < r.start + r.count; q += 6) {   // oynasiz devor (bino uchi) boshqa material guruhida boʻlsa — derazasiz qoladi
    const ax = p.getX(q), az = p.getZ(q); let bx = ax, bz = az;
    for (let i = q + 1; i < q + 6; i++) if (Math.hypot(p.getX(i) - ax, p.getZ(i) - az) > Math.hypot(bx - ax, bz - az)) { bx = p.getX(i); bz = p.getZ(i); }
    const L = Math.hypot(bx - ax, bz - az);
    for (let i = q; i < q + 6; i++) { W.set([Math.hypot(p.getX(i) - ax, p.getZ(i) - az), L, p.getY(i) - y0, h1], i * 4); F.set([S.w, S.sill, S.head, fh], i * 4); }
  }
}
/** Kesmalarni oʻrniga qarab ajratadi: tom cheti eng aniq, tik qirra ingichkaroq, qavat chiziqlari zoʻrgʻa koʻrinadi */
function sortEdges(v: ArrayLike<number>, ink: Ink, P: FinePal, B: FineBld, box: boolean, roof: [number, number][][]): void {
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < v.length; i += 3) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
  const eave = B.z[B.z.length - 1], slope = !box && hi > eave + 0.5;
  const k = B.dim ? 0.4 : 1, top = pen(P.ink, 1.05, 0.95 * k), vert = pen(P.ink, 0.75, 0.72 * k), foot = pen(P.ink, 0.6, 0.6 * k), band = pen(P.ink, 0.5, 0.13 * k), bx = pen(P.ink, 0.55, 0.52 * k);
  for (let i = 0; i + 5 < v.length; i += 6) {
    const [ax, ay, az, bx0, by, bz] = [v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5]], flat = Math.abs(ay - by) < 0.05;
    const up = (y: number) => (!box && B.foot && y < lo + 0.08 ? y + B.foot : y);   // aks holda chiziq uchi maysadan pastga chiqib qoladi
    if (slope && Math.max(ay, by) > eave + 0.3) roof.push([[ax, -az], [bx0, -bz]]);
    ink.seg(ax, up(ay), az, bx0, up(by), bz, box ? bx : !flat || (slope && Math.abs(ay - eave) < 0.6) ? vert : ay > hi - 0.08 ? top : ay < lo + 0.08 ? foot : band);
  }
}
const segsOf = (o: THREE.Line): number[] => {
  const p = o.geometry.attributes.position as THREE.BufferAttribute, ix = o.geometry.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i), out: number[] = [], add = (i: number, j: number) => { for (const q of [at(i), at(j)]) out.push(p.getX(q) + o.position.x, p.getY(q) + o.position.y, p.getZ(q) + o.position.z); };
  if ((o as THREE.LineSegments).isLineSegments) for (let i = 0; i + 1 < n; i += 2) add(i, i + 1); else for (let i = 0; i + 1 < n; i++) add(i, i + 1);
  return out;
};
/** Tom zonasi konturi: yashil va terrasa — bitta ingichka chiziq, quyosh panellari — har qator va undagi modullar */
function zoneInk(m: THREE.Mesh, ink: Ink, P: FinePal): void {
  const p = m.geometry.attributes.position.array, pv = m.userData.roofZone === 'pv'; if (pv && !m.userData.pvTop) return;
  ink.pairs(rim(p, m.geometry.index?.array), pen(P.ink, 0.5, pv ? 0.5 : 0.28, 0.03)); if (!pv) return;
  const uv = m.geometry.userData.pvN as number[] | undefined, k = pen(P.ink, 0.4, 0.2, 0.03);
  uv?.forEach((n, r) => { const o = r * 18, at = (i: number, j: number, t: number) => [0, 1, 2].map(a => p[o + i * 3 + a] * (1 - t) + p[o + j * 3 + a] * t); for (let q = 1; q < n; q++) { const a = at(0, 1, q / n), b = at(5, 2, q / n); ink.seg(a[0], a[1], a[2], b[0], b[1], b[2], k); } });
}
/** chiziq obyektini (LineSegments / Line) toʻplamga oʻtkazadi */
export const inkOf = (o: THREE.Line, ink: Ink, k: Pen): void => ink.pairs(segsOf(o), k);
/**
 * Tayyor bino obyektlari (`buildOne` natijasi) → nozik chizma: devorlar derazali oq, WebGL chiziqlari oʻrniga bitta siyoh mesh.
 * Qaytadi — sahnaga qoʻyiladigan roʻyxat; almashtirilgan chiziqlar xotiradan boʻshatiladi.
 */
export function fineBuilding(objs: THREE.Object3D[], P: FinePal, B: FineBld, selC: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [], ink = new Ink(), blue = new Ink(), roof: [number, number][][] = [], tris: number[] = []; let box = false;
  for (const o of objs) {
    const m = o as THREE.Mesh, ln = o as THREE.Line;
    if (ln.isLine) {
      const c = (ln.material as THREE.LineBasicMaterial).color?.getHex();
      if (c === 0x2a6fb0) blue.pairs(segsOf(ln), pen(selC, 1.7, 1, 0.1)); else if (o.userData.terrRail) ink.pairs(segsOf(ln), pen(P.ink, 0.5, 0.45, 0.04)); else sortEdges(segsOf(ln), ink, P, B, box, roof);
      ln.geometry.dispose(); (ln.material as THREE.Material).dispose(); continue;
    }
    if (m.isMesh) {
      if (o.userData.houseDetail) { const e = new THREE.EdgesGeometry(m.geometry, 25); const v = Array.from(e.attributes.position.array), y0 = B.z[0] + (B.foot ?? 0); for (let i = 1; i < v.length; i += 3) v[i] = Math.max(v[i], y0); ink.pairs(v, pen(P.ink, 0.5, B.dim ? 0.16 : 0.42, 0.06)); e.dispose(); flatten(m.material as THREE.Material); out.push(o); continue; }   // past uy: deraza, eshik, ayvon, balkon
      if (o.userData.roofZone) { flatten(m.material as THREE.Material); zoneInk(m, ink, P); out.push(o); continue; }
      box = !!o.userData.roofBox;
      if (Array.isArray(m.material)) { wallAttrs(m.geometry, box ? { ...B, dim: true } : B); m.material.forEach((x, i) => flatten(x, i === 1)); m.material[1].userData.fineWin = true; }
      else if (m.material) flatten(m.material as THREE.Material);
    }
    out.push(o);
  }
  if (B.ring) { const y = B.z[0] + (B.foot ?? 0), k = pen(P.ink, 0.6, B.dim ? 0.24 : 0.6); B.ring.forEach((p, i) => { const q = B.ring![(i + 1) % B.ring!.length]; ink.seg(p[0], y, -p[1], q[0], y, -q[1], k); }); }
  // chiziqlar yer qatlamlari va daraxtlardan keyin chiziladi (chuqurlik boʻyicha yashirinadi) — aks holda yer boʻyogʻi chetini yeb qoʻyadi
  for (const i of [ink.mesh(13), blue.mesh(14)]) if (i) out.push(i);
  if (roof.length) {   // qiya tom: qirralari va yuzalari — raqam joylari uchun (`roofSpots`)
    const eave = B.z[B.z.length - 1] + 0.3;
    for (const o of out) { const m = o as THREE.Mesh; if (!m.isMesh || o.userData.fineInk || o.userData.houseDetail || o.userData.roofBox || o.userData.roofZone || o.userData.tree) continue;
      const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
      for (let i = 0; i + 2 < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (Math.max(...t.map(k => p.getY(k))) > eave) for (const k of t) tris.push(p.getX(k) + o.position.x, p.getY(k) + o.position.y, -(p.getZ(k) + o.position.z)); } }
    out[out.length - 1].userData.fineRoof = { edges: roof, tris } satisfies FineRoof;
  }
  return out;
}
export interface FineRoof { /** tizma va qiya qirralar, rejada */ edges: [number, number][][]; /** yuzalar: x, balandlik, y */ tris: number[] }

/** Uchastka toʻsigʻining ustki cheti */
export function fineFence(top: number[], P: FinePal): THREE.Mesh | null { const ink = new Ink(); ink.pairs(top, pen(P.ink, 0.55, 0.5, 0.04)); const m = ink.mesh(13); if (m) m.userData.fence = true; return m; }
/** Toʻsiq kesmasi a–b dan bino devoriga yopishgan qismini chiqarib tashlaydi (ikki yuza bir joyda miltillaydi): qolgan kesmalar */
export function offWalls(a: [number, number], b: [number, number], rings: [number, number][][], tol = 0.3): [[number, number], [number, number]][] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return [];
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, cut: [number, number][] = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], px = p[0] - a[0], py = p[1] - a[1], qx = q[0] - a[0], qy = q[1] - a[1];
    if (Math.abs(px * uy - py * ux) > tol || Math.abs(qx * uy - qy * ux) > tol) continue;
    const t = px * ux + py * uy, w = qx * ux + qy * uy, lo = Math.max(0, Math.min(t, w)), hi = Math.min(L, Math.max(t, w)); if (hi - lo > 0.2) cut.push([lo, hi]);
  }
  const at = (t: number): [number, number] => [a[0] + ux * t, a[1] + uy * t], out: [[number, number], [number, number]][] = []; let t = 0;
  for (const [lo, hi] of cut.sort((x, y) => x[0] - y[0])) { if (lo - t > 0.1) out.push([at(t), at(lo)]); t = Math.max(t, hi); }
  if (L - t > 0.1) out.push([at(t), at(L)]);
  return out;
}

/** Seksiya choklari: teng balandlikda — zoʻrgʻa koʻrinadigan chiziq, baland qoʻshni devoriga tutashgan tom cheti — aniqroq */
export function fineSeams(list: { p: { ring: [number, number][]; base: number; top: number }; s: { edgeTop: number[] } }[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), soft = pen(P.ink, 0.55, 0.3, 0.05), wall = pen(P.ink, 0.5, 0.22, 0.05), step = pen(P.ink, 0.75, 0.6, 0.05);
  for (const { p, s } of list) s.edgeTop.forEach((t, k) => {
    if (t === -Infinity) return;
    const a = p.ring[k], b = p.ring[(k + 1) % p.ring.length], z = Math.min(p.top, t), up = t > p.top + 0.6, eq = Math.abs(t - p.top) <= 0.6;
    if (up || eq) ink.seg(a[0], z + 0.04, -a[1], b[0], z + 0.04, -b[1], up ? step : soft);
    if (eq) for (const q of [a, b]) ink.seg(q[0], p.base, -q[1], q[0], z, -q[1], wall);
  });
  return ink.mesh(13);
}

/** Bino ichidagi avtomatik choklar (oʻsha maʼno): `v` — tayyor kesmalar, uchtadan; birinchisi tomda, qolgan ikkitasi devorda */
export function fineCuts(v: number[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), soft = pen(P.ink, 0.55, 0.3, 0.05), wall = pen(P.ink, 0.5, 0.22, 0.05);
  for (let i = 0; i + 5 < v.length; i += 6) ink.seg(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5], (i / 6) % 3 ? wall : soft);
  return ink.mesh(13);
}

/* ---------- tomdagi qavat raqami ---------- */

type P2 = [number, number];
/** Reja toʻrida eng yaxshi nuqta: `ok` — ruxsat etilgan joy, qolgani — chetdan (`ring`) va toʻsiqlardan (`far`) uzoqlik, markazga yaqinrogʻi afzal */
function bestSpot(box: P2[], c: P2, ok: (p: P2) => boolean, ring: P2[], far: P2[][], n = 12): P2 | null {
  const xs = box.map(p => p[0]), ys = box.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, D = Math.hypot(w, h) || 1; let best: P2 | null = null, top = -Infinity;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p: P2 = [x0 + w * (i + 0.5) / n, y0 + h * (j + 0.5) / n]; if (!ok(p)) continue;
    const v = Math.min(1.4 * distToRings(p, [ring]), 7, ...far.map(b => distToRings(p, [b]))) - 2 * Math.hypot(p[0] - c[0], p[1] - c[1]) / D; if (v > top) { top = v; best = p; }
  }
  return best;
}
/** Raqam joyi: tom ichida chetdan va ustqurmalardan eng uzoq nuqta; `soft` — sigʻsa ulardan ham tashqarida (quyosh panellari) */
export function roofSpot(ring: P2[], boxes: P2[][], soft: P2[][] = []): P2 {
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), c: P2 = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const at = (B: P2[][]) => bestSpot(ring, c, p => insideRings(p, [ring]) && !B.some(b => insideRings(p, [b])), ring, B), all = [...boxes, ...soft], a = soft.length ? at(all) : null;
  return a && Math.min(...[ring, ...all].map(b => distToRings(a, [b]))) > 1.5 ? a : at(boxes) ?? c;
}
/** Qiya tom: eng katta ikki yuzaning har birida bittadan raqam joyi va yuza yoʻnalishi — kameraga qaragani sheyderda tanlanadi */
export interface RoofSpot { /** x, balandlik, y */ at: [number, number, number]; /** yuza normali: x, yuqoriga, −y */ n: [number, number, number] }
export function roofSpots(R: FineRoof, ring: P2[]): RoofSpot[] {
  type Tri = number[]; type Face = { n: THREE.Vector3; a: number; c: P2; t: Tri[] };
  const F: Face[] = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i + 8 < R.tris.length; i += 9) {
    const t = R.tris.slice(i, i + 9), n = u.set(t[3] - t[0], t[4] - t[1], t[2] - t[5]).cross(v.set(t[6] - t[0], t[7] - t[1], t[2] - t[8])).clone(), L = n.length(); if (L < 1e-6) continue;
    n.divideScalar(n.y < 0 ? -L : L); if (n.y < 0.3) continue;   // tik yuzalar (toʻsin uchi, moʻri) — raqam uchun emas
    const a = L * n.y / 2, c: P2 = [(t[0] + t[3] + t[6]) / 3, (t[2] + t[5] + t[8]) / 3], f = F.find(q => q.n.dot(n) > 0.985);
    if (f) { f.c = [(f.c[0] * f.a + c[0] * a) / (f.a + a), (f.c[1] * f.a + c[1] * a) / (f.a + a)]; f.a += a; f.t.push(t); } else F.push({ n, a, c, t: [t] });
  }
  const one = F.sort((a, b) => b.a - a.a)[0]; if (!one) return [];
  const turn = (f: Face) => (one.n.x * f.n.x + one.n.z * f.n.z) / (Math.hypot(one.n.x, one.n.z) * Math.hypot(f.n.x, f.n.z) || 1), two = F.slice(1).filter(f => f.a > one.a * 0.25).sort((a, b) => b.a * (1.4 - turn(b)) - a.a * (1.4 - turn(a)))[0];   // ikkinchisi — imkon boricha qarama-qarshi yuza
  const high = (T: Tri[], [x, y]: P2): number | null => { for (const [ax, az, ay, bx, bz, by, cx, cz, cy] of T) { const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-6) continue; const p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (p > -1e-6 && q > -1e-6 && p + q < 1 + 1e-6) return p * az + q * bz + (1 - p - q) * cz; } return null; };
  return [one, two].flatMap(f => { if (!f) return []; const p = bestSpot(f.t.flatMap(t => [[t[0], t[2]], [t[3], t[5]], [t[6], t[8]]] as P2[]), f.c, q => high(f.t, q) !== null, ring, R.edges, 14); return p ? [{ at: [p[0], high(f.t, p)! + 0.05, p[1]], n: [f.n.x, f.n.y, f.n.z] } as RoofSpot] : []; });
}

/** Yozuv nuqtasini kameradan bino toʻsadimi (prizmalar boʻyicha): `d` — nuqtadan kameraga yoʻnalish (x, balandlik, −y) */
export function hiddenBy(at: [number, number, number], d: THREE.Vector3, P3: { ring: [number, number][]; top: number }[]): boolean {
  const h = Math.hypot(d.x, d.z); if (h < 0.02) return false;
  const ux = d.x / h, uy = -d.z / h, k = d.y / h;
  for (const { ring, top } of P3) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ex = b[0] - a[0], ey = b[1] - a[1], q = ux * ey - uy * ex; if (Math.abs(q) < 1e-9) continue;
    const wx = a[0] - at[0], wy = a[1] - at[1], s = (wx * ey - wy * ex) / q, t = (wx * uy - wy * ux) / q; if (s > 0 && t >= 0 && t <= 1 && at[2] + s * k < top) return true;
  }
  return false;
}
/** Koʻcha davomi: uchastka chetida tugagan qatnov qismi chetlari uzuq chiziq boʻlib uzoqlashib soʻnadi (atrof yuklanmaganda) */
export function fineAhead(streets: { axis: [number, number][]; l: number; r: number }[], onEdge: (p: [number, number]) => boolean, H: (x: number, y: number) => number, P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), c = mixH(hx(P.ink), hx(P.plate), 0.2);
  for (const s of streets) for (const [e, q] of [[s.axis[0], s.axis[1]], [s.axis[s.axis.length - 1], s.axis[s.axis.length - 2]]]) {
    if (!e || !q || !onEdge(e)) continue;
    const L = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, ux = (e[0] - q[0]) / L, uy = (e[1] - q[1]) / L, sg = e === s.axis[0] ? -1 : 1, z = H(e[0], e[1]) + 0.25;
    for (const o of [s.l, s.r]) for (let t = 1.5; t < 46; t += 5.6) { const x = e[0] + uy * o * sg, y = e[1] - ux * o * sg, t1 = t + 3.4; ink.seg(x + ux * t, z, -(y + uy * t), x + ux * t1, z, -(y + uy * t1), pen(c, 0.7, 0.5 * (1 - t / 46))); }
  }
  return ink.mesh(9.3);
}

const GL = '0123456789+', CW = 40, CH = 64, FS = 52;
let digits: { t: THREE.CanvasTexture; w: number[] } | null = null;
function digitAtlas(): { t: THREE.CanvasTexture; w: number[] } {
  if (digits) return digits;
  const cv = document.createElement('canvas'); cv.width = CW * GL.length; cv.height = CH; const g = cv.getContext('2d')!;
  g.fillStyle = '#fff'; g.font = `600 ${FS}px Archivo, Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = [...GL].map((ch, i) => { g.fillText(ch, CW * (i + 0.5), CH / 2 + 2); return g.measureText(ch).width / FS; });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.userData.cache = true; digits = { t, w }; return digits;
}
const numFn: THREE.Material['onBeforeCompile'] = sh => {
  Object.assign(sh.uniforms, FINE_U);
  sh.vertexShader = 'attribute vec2 nzG;\nattribute vec3 nzN;\nattribute vec3 nzB;\nattribute vec3 nzM;\nuniform vec2 nzRes;\nuniform float nzPr;\n' + sh.vertexShader.replace(PROJ, `${PROJ}
  { bool nzP = isPerspectiveMatrix(projectionMatrix); vec3 eye = nzP ? -normalize(mvPosition.xyz) : vec3(0.0, 0.0, 1.0), n = normalize((viewMatrix * vec4(nzN, 0.0)).xyz), n2 = normalize((viewMatrix * vec4(nzM, 0.0)).xyz);
    if (dot(n2, eye) > dot(n, eye) + 0.02) { n = n2; mvPosition = modelViewMatrix * vec4(nzB, 1.0); }   // qiya tomda — kameraga koʻproq qaragan yuza
    float k = projectionMatrix[1][1] * nzRes.y * 0.5 / nzPr / (nzP ? max(-mvPosition.z, 0.1) : 1.0), s = k > 0.82 ? clamp(8.6 * sqrt(k), 9.5, 15.0) : 0.0;
    float e = smoothstep(0.2, 0.32, dot(n, eye)); vec2 o = nzG * s * (e < 0.7 ? 0.0 : e) / k;   // yuzaga yonboshdan (≈ 16° dan past) yoki orqasidan qaralsa — raqam chizilmaydi
    vec4 v = vec4(mvPosition.xy + o, mvPosition.z, 1.0); gl_Position = projectionMatrix * v;
    vec3 q = nzP ? v.xyz * clamp(dot(n, mvPosition.xyz) / min(dot(n, v.xyz), -1e-3), 0.5, 2.0) : vec3(v.xy, v.z - dot(n.xy, o) / max(n.z, 0.2));   // shu pikselda tom yuzasi qayerda: perspektivada nur kameradan chiqadi, aksoda parallel
    vec4 zb = projectionMatrix * vec4(q.xy, q.z + 0.5, 1.0); gl_Position.z = zb.z / zb.w * gl_Position.w; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a;');
};
const numKey = (): string => 'nozik-raqam';
export interface FineNum { x: number; y: number; z: number; text: string; /** boshqa bino tanlangan — bu raqam sokin turadi */ dim?: boolean; /** qiya tom: yuza normali va narigi yuzadagi joyi */ n?: [number, number, number]; two?: { at: [number, number, number]; n: [number, number, number] } }
/** Raqamlar tom tekisligida «yotadi» (chuqurlik boʻyicha), lekin ekranda doim tik oʻqiladi */
export function fineNumbers(list: FineNum[], P: FinePal): THREE.Mesh | null {
  if (!list.length) return null;
  const A = digitAtlas(), p: number[] = [], q: number[] = [], uv: number[] = [], ix: number[] = [], N: number[] = [], B: number[] = [], M: number[] = [], C: number[] = [], hw = CW / FS / 2, hh = CH / FS / 2;
  for (const n of list) {
    const g = [...n.text].map(c => GL.indexOf(c)).filter(i => i >= 0), W = g.reduce((s, i) => s + A.w[i], 0); let x = -W / 2;
    for (const i of g) {
      const c = x + A.w[i] / 2, b = p.length / 3; x += A.w[i];
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(n.x, n.y, n.z); N.push(...(n.n ?? [0, 1, 0])); B.push(...(n.two?.at ?? [n.x, n.y, n.z])); M.push(...(n.two?.n ?? n.n ?? [0, 1, 0])); C.push(1, 1, 1, n.dim ? 0.34 : 0.82); q.push(c + sx * hw, sy * hh); uv.push((i + (sx + 1) / 2) / GL.length, (sy + 1) / 2); }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('nzG', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('nzN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('nzB', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('nzM', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.MeshBasicMaterial({ map: A.t, color: P.ink, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.onBeforeCompile = numFn; m.customProgramCacheKey = numKey; m.userData.fineSkip = true;
  const o = new THREE.Mesh(g, m); o.renderOrder = 15; o.raycast = () => {}; o.userData.fineNum = true; return o;
}

/** Daha yozuvi: raqami siyoh, qolgani sokin — bitta qatorda («kod\tmaydon»). Kanvas ikki baravar oʻlchamda chiziladi */
export function fineLabel(text: string, P: FinePal): { t: THREE.CanvasTexture; w: number; h: number } {
  const parts = text.split('\t').filter(Boolean), font = (i: number) => `${i ? '500 23' : '600 25'}px Archivo, system-ui, sans-serif`, c = document.createElement('canvas'), x = c.getContext('2d')!, pad = 13, gap = 14;
  const w = parts.map((t, i) => { x.font = font(i); return x.measureText(t).width; });
  c.width = Math.ceil((w.reduce((s, v) => s + v, 0) + gap * (parts.length - 1)) / 2) * 2 + pad * 2; c.height = 42; x.textBaseline = 'alphabetic';
  x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 10); x.fill();   // oq varaqcha: yozuv daraxt va maydoncha ustida ham tiniq
  let at = pad; parts.forEach((t, i) => { x.font = font(i); x.fillStyle = i ? '#5d5c57' : P.ink; x.fillText(t, at, 30); at += w[i] + gap; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, w: c.width / 2, h: c.height / 2 };
}

/** Atrofdagi koʻcha nomi: sokin yozuv, hoshiyasi — qogʻozning oʻzi */
export function fineStreet(text: string, bg: string): { t: THREE.CanvasTexture; w: number; h: number } {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, font = '500 21px Archivo, system-ui, sans-serif'; x.font = font;
  c.width = Math.ceil(x.measureText(text).width) + 14; c.height = 34; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = 6; x.strokeStyle = bg; x.fillStyle = '#7b786e'; x.strokeText(text, c.width / 2, 18); x.fillText(text, c.width / 2, 18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, w: c.width / 2, h: c.height / 2 };
}
/** Materialni oʻz nuri boʻylab kameraga `d` metr yaqin deb chizish: ekranda joyi oʻzgarmaydi, koʻcha nomini oʻz koʻchasining daraxtlari kesmaydi (binolar toʻsadi) */
export function nearer<M extends THREE.Material>(m: M, d: number): M {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace(PROJ, `${PROJ}
  { vec4 q = mvPosition; if (isPerspectiveMatrix(projectionMatrix)) q.xyz *= 1.0 - min(0.5, ${d.toFixed(1)} / length(q.xyz)); else q.z += ${d.toFixed(1)};
    q = projectionMatrix * q; gl_Position.z = q.z / q.w * gl_Position.w; }`);
  };
  m.customProgramCacheKey = () => `nozik-yaqin${d}|${key()}`; return m;
}

/* ---------- atrof ---------- */

/**
 * Atrofdagi mavjud bino materiali: ikki tusli chizmaga oʻtadi (on) yoki asliga qaytadi. Material atrof bilan yashaydi va uslubdan uslubga
 * oʻtadi — shuning uchun qaytariladi; tuman yamogʻi (`siteFade.ts`) qaysi tartibda qoʻyilgan boʻlsa ham saqlanadi.
 */
export function flatCtx(m: THREE.Material, on: boolean): void {
  const u = m.userData as { nzOn?: boolean; nzHook?: boolean };
  if (!(m as THREE.MeshLambertMaterial).isMeshLambertMaterial || !!u.nzOn === on) return;
  if (!u.nzHook) {
    u.nzHook = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (sh, r) => { if (u.nzOn) lamPlain(sh, r); prev?.call(m, sh, r); };
    m.customProgramCacheKey = () => (u.nzOn ? 'nozik-atrof|' : '') + key();
  }
  u.nzOn = on; m.needsUpdate = true;
}
/**
 * Kvartira hajmlari («Xonadonlar» qadami): rangi (turi yoki insolyatsiya natijasi) uchlarda turadi. Nozikda — qavat rejasidagi och
 * ohang va ikki tusli yoritish; boshqa uslubda asliga qaytadi.
 */
export function fineApt(o: THREE.Object3D, on: boolean): void {
  const m = o as THREE.Mesh, a = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined, u = o.userData as { nzApt?: boolean; nzCol?: Float32Array };
  if (!a || o.userData.fineInk || !!u.nzApt === on) return;
  u.nzApt = on; flatCtx(m.material as THREE.Material, on);
  const v = a.array as Float32Array, s = u.nzCol ??= v.slice(), c = new THREE.Color(), memo = new Map<number, [number, number, number]>();
  if (!on) v.set(s);
  else for (let i = 0; i < v.length; i += 3) {
    const h = c.setRGB(s[i], s[i + 1], s[i + 2]).getHex(); let t = memo.get(h);
    if (!t) { c.setHex(mixH(h, 0xffffff, 0.45)); memo.set(h, t = [c.r, c.g, c.b]); }
    v.set(t, i);
  }
  a.needsUpdate = true;
}
/**
 * Kvartira hajmlarining siyoh qirralari: bino konturi qalinroq, kvartiralar orasidagi chegara ingichka, tik burchaklar. Bir ustundagi
 * qavatlar bitta hajm deb olinadi — qavat chokini ular orasidagi tirqish koʻrsatadi.
 */
export function fineAptInk(list: { bid: string; ring: [number, number][]; y0: number; y1: number }[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), chet = pen(P.ink, 0.9, 0.85, 0.05), ichki = pen(P.ink, 0.55, 0.35, 0.05), tik = pen(P.ink, 0.6, 0.5, 0.04);
  type Ustun = { ring: [number, number][]; y0: number; y1: number };
  const cols = new Map<string, Ustun>(), bino = new Map<string, Ustun[]>();
  for (const v of list) {
    const [x, y] = v.ring[0], k = `${v.bid}|${v.ring.length}|${Math.round(x * 20)}|${Math.round(y * 20)}`, q = cols.get(k);
    if (q) { q.y0 = Math.min(q.y0, v.y0); q.y1 = Math.max(q.y1, v.y1); } else { const c = { ring: v.ring, y0: v.y0, y1: v.y1 }, b = bino.get(v.bid); cols.set(k, c); if (b) b.push(c); else bino.set(v.bid, [c]); }
  }
  // yonma-yon kvartiralar orasi 12 sm: burchaklari bitta tik chiziq
  const C = 0.5, near = new Map<string, { x: number; y: number; y0: number; y1: number }[]>();
  for (const U of bino.values()) for (const { ring, y0, y1 } of U) ring.forEach(([x, y], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], l = Math.hypot(bx - x, by - y) || 1, nx = (by - y) / l * 0.3, ny = (x - bx) / l * 0.3, mx = (x + bx) / 2, my = (y + by) / 2;
    const yopiq = (s: number) => U.some(u => u.y1 > y1 - 0.5 && insideRings([mx + s * nx, my + s * ny], [u.ring]));   // shu balandlikda ikki tomonida ham hajm bor — ichki chegara
    ink.seg(x, y1, -y, bx, y1, -by, yopiq(1) && yopiq(-1) ? ichki : chet);
    const cx = Math.floor(x / C), cy = Math.floor(y / C);
    for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) for (const t of near.get(`${cx + u}|${cy + w}`) ?? []) if (Math.hypot(t.x - x, t.y - y) < 0.3) { t.y0 = Math.min(t.y0, y0); t.y1 = Math.max(t.y1, y1); return; }
    const t = { x, y, y0, y1 }, c = near.get(`${cx}|${cy}`); if (c) c.push(t); else near.set(`${cx}|${cy}`, [t]);
  });
  for (const c of near.values()) for (const t of c) ink.seg(t.x, t.y0, -t.y, t.x, t.y1, -t.y, tik);
  return ink.mesh(13);
}
/** Fon xaritasi (atrof yuklanmaganda, joy topish uchun): qogʻozga yaqin och va deyarli rangsiz — oʻqiladi, lekin chizma bilan bahslashmaydi */
export function paleMap(m: THREE.Material, on: boolean, bg: { value: THREE.Color }): void {
  const u = m.userData as { nzOn?: { value: number } };
  if (!u.nzOn) {
    if (!on) return;
    const v = u.nzOn = { value: 0 }, prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (sh, r) => {
      Object.assign(sh.uniforms, { nzMap: v, nzBg: bg });
      sh.fragmentShader = 'uniform float nzMap;\nuniform vec3 nzBg;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), nzBg, 0.45), 0.8 * nzMap);');
      prev?.call(m, sh, r);
    };
    m.customProgramCacheKey = () => 'nozik-xarita|' + key(); m.needsUpdate = true;
  }
  u.nzOn.value = on ? 1 : 0;
}
/** Atrof daraxtlari: loyihanikidan och doiralar; oʻrni va oʻlchami asl tojlardan (`context3d.ts`), nusxalar tartibi ham oʻsha — uchastka niqobi ishlaydi */
export function fineCtxTrees(crown: THREE.InstancedMesh, trunk: THREE.InstancedMesh, P: FinePal, bg: string, soft: boolean): THREE.InstancedMesh[] {
  const copy = (g: THREE.BufferGeometry, m: THREE.Material, o: THREE.InstancedMesh, tree: string) => {
    const x = new THREE.InstancedMesh(g, m, o.count); (x.instanceMatrix.array as Float32Array).set(o.userData.m0 as Float32Array);
    x.userData = { tree, fine: true, ownColor: true }; x.renderOrder = 12; x.raycast = () => {}; return x;
  };
  const c = copy(QUAD, crownMat(mixH(hx(P.tree), hx(bg), 0.45), mixH(hx(P.treeLine), hx(bg), 0.55), 0.6, soft), crown, 'crown');
  c.castShadow = true; c.customDepthMaterial = crownShadow();
  return [c, copy(trunk.geometry, new THREE.MeshBasicMaterial({ color: mixH(hx(P.ink), hx(bg), 0.6) }), trunk, 'trunk')];
}

/* ---------- yer sathi ---------- */

/** Yer qatlamining chizmadagi rangi; null — rangi oʻzgarmaydi */
export function groundColor(u: Record<string, unknown>, c0: number, P: FinePal): string | null {
  const part = u.part as string | undefined;
  if (part) return ({ trotuar: P.walk, yashil: P.strip, velo: P.velo, parkovka: P.road, qatnov: P.road, avtobus: P.bus, tramvay: P.bus, chiziq: P.mark } as Record<string, string>)[part] ?? P.walk;
  if (u.fireCross) return P.path;
  const o = u.yardOrder as number | undefined;
  if (o != null) {
    if (o === 1) return P.pave; if (o === 2) return P.lawn; if (o < 3.6) return P.path; if (o === 3.6) return P.grid;
    if (o === 4) return ({ bolalar: P.play, sport: P.sport } as Record<string, string>)[u.yardKind as string] ?? P.misc;
    // sport hududi: maydon — yashil, basseyn — suv, qolgan qoplama — och
    return ({ 0xe6ebe2: P.sport, 0xeee6e2: P.play, 0xe0ecf2: P.water, 0xeee8e0: P.misc, 0xe2e8ee: P.misc, 0xe8e8e8: P.misc } as Record<number, string>)[c0] ?? null;
  }
  return null;
}
/** Qaysi yer qatlamlarining cheti chiziladi: [kuch, en] */
function edgeOf(u: Record<string, unknown>): [number, number] | null {
  switch (u.part) { case 'qatnov': case 'avtobus': case 'tramvay': return [0.5, 0.7]; case 'parkovka': case 'velo': return [0.28, 0.5]; case 'trotuar': return u.corrBase ? null : [0.3, 0.5]; }
  const o = u.yardOrder as number | undefined;
  if (u.fireCross || o === 3 || o === 3.5) return [0.24, 0.5];
  if (o != null && o >= 4) return [0.3, 0.55];
  return null;
}
/**
 * Yer qatlamlari konturi: har yuzaning cheti oʻsha yuza OSTIDAN chiziladi — ichki yarmini yuzaning oʻzi yopadi, ustma-ust tushgan
 * boʻlaklar (chorraha, burilish) orasida ortiqcha chiziq qolmaydi. Yuzalar shaffof oʻtishda chiziladi (chiziq bilan bir navbatda).
 */
export function fineGround(objs: THREE.Object3D[], P: FinePal, each?: (m: THREE.Material) => void): THREE.Object3D[] {
  const by = new Map<number, Ink>(), out: THREE.Object3D[] = [];
  for (const o of objs) {
    const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || !(m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial || o.userData.fineInk) continue;
    const e = edgeOf(o.userData); if (o.userData.part || o.userData.fireCross) { (m.material as THREE.Material).transparent = true; }
    if (!e) continue;
    const k = m.renderOrder - 0.001; let ink = by.get(k); if (!ink) by.set(k, ink = new Ink());
    const g = m.geometry; ink.pairs(rim(g.attributes.position.array, g.index?.array ?? null), pen(P.ink, e[1], e[0], 0.4));
  }
  for (const [k, ink] of by) { const m = ink.mesh(k); if (m) { each?.(m.material as THREE.Material); out.push(m); } }
  return out;
}

const hx = (s: string): number => parseInt(s.slice(1), 16);
const mixH = (a: number, b: number, t: number): number => { let r = 0; for (const s of [16, 8, 0]) r |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return r; };
/** Cheklovlar: kulranglari — siyoh, maʼnoli ranglari (ELU tayanchi va simi, ELU oʻqi, suv) — oʻsha rangning och ohangi */
const LIM: Record<number, number> = { 0x4b4b4b: 0xc3c0b8, 0x6a6a6a: 0xc3c0b8, 0x2f2f2f: 0x7d7b75, 0x8a8780: 0xb1aea6, 0x4a3f6b: 0x9a94ad, 0x7a4fb0: 0xbcaed2, 0x2f7fb5: 0x8db7d2 };
/** Cheklov chizigʻi uzoqda atrofdagi shahar bilan birga tumanga singadi; ELU tayanchi — mayda nuqta */
export function fineLimit(o: THREE.Object3D, fog: SiteFogU): void {
  const m = (o as THREE.Points).material as THREE.PointsMaterial; if (m.isPointsMaterial) m.size = 3.5; withSiteFog(m, fog, false, true);
}
export interface FineCtx { P: FinePal; own: boolean; sel: boolean; /** «Fasad va tom» qadami: devor va fasad qismlari oʻz rangida */ mat?: boolean; selBlock: boolean; selC: number; line: boolean }
/**
 * Obyektning chizmadagi rangi va shaffofligi (`restyle` chaqiradi). null — uslubning umumiy qoidasi ishlaydi (cheklovlar, tanlov,
 * buziladigan binolar — maʼnoli ranglar). `hide` — oʻrniga siyoh kontur chizilgan WebGL chiziqlari.
 */
export function fineColor(o: THREE.Object3D, c0: number, k: number, q: FineCtx): { c?: number; a?: number; hide?: boolean } | null {
  const u = o.userData, P = q.P, white = 0xffffff;
  if (u.tree || u.finePlate || u.fineNum || u.fineInk) return {};
  if (q.own) {
    if (q.line) return null;
    const z = u.pvTop ? 0xdbe5ef : u.roofZone === 'pv' ? 0xd2d0ca : (u.roofZone ?? u.cover) === 'green' ? mixH(hx(P.tree), white, 0.25) : (u.roofZone ?? u.cover) === 'terr' ? 0xf4ece0 : null;
    if (z == null && q.mat && !u.roofBox) return { c: c0 };   // fasad materiallari binolar oʻrtasida umumiy — tanlov rangi qoʻshilmaydi, tanlangan bino konturi koʻk
    return { c: q.sel ? mixH(z ?? white, q.selC, k === 0 && !u.roofBox ? 0.2 : 0.08) : z ?? white };
  }
  const g = groundColor(u, c0, P); if (g) return { c: hx(g), a: 1 };
  if (u.fireLane || u.playEdge) return { hide: true };
  if (u.block != null) return { c: q.selBlock ? mixH(hx(P.plate), q.selC, 0.1) : hx(P.plate), a: 1 };
  if (u.redLine) return { c: hx(P.red) };
  if (u.limit && !u.limFocus) { const g = LIM[c0]; if (g != null) return { c: g }; }   // tanlangani va sinf ranglari (SMZ) — oʻzida qoladi
  if (u.parcelLine) return { c: 0xcfccc4 };
  if (u.entries) return { c: u.entries === 'podyezd' ? 0xa19e97 : 0xbab7af };
  if (u.alleyGrid) return { c: 0xc4d3b9 };
  if (u.playKit) return { c: ({ qum: 0xf0e4cf, jihoz: 0xc4a79c, yogoch: 0xc8bda9, oq: white, chiziq: 0xb5b2ab, gul: 0xecd5dc, ekin: 0xdbe6d3 } as Record<string, number>)[u.playKit as string] ?? 0xd9d6cf };
  if (u.fence) return { c: q.line ? 0x8d8b86 : 0xf4f3ef };
  if (u.canopy || u.sport || u.ramp) return q.line ? { c: 0x8d8b86 } : { c: white };
  if (u.ugPark) return q.line ? { c: 0xa3afbb } : { c: 0x92a6bd, a: 0.05 };   // yer osti avtoturargohi: faqat och uzuq kontur
  if (u.entry) return q.line ? { c: hx(P.ink), a: 0.75 } : { c: c0 === 0xd9a441 ? 0xf4e4c2 : 0xe3e1db };   // pandus va shamollatish shaxtasi
  if (u.garage && !q.line) {   // avtoturargoh: yoʻlak va joylar — yoʻl rangida, orolcha — yashil, nogironlar joyi — och koʻk, pandus — och sariq, zina — kulrang
    if (c0 === 0x8fbd68) return { c: hx(P.lawn) }; if (c0 === 0x3d7cc9) return { c: 0xdde8f3 }; if (c0 === 0xd9a441) return { c: 0xf4e4c2 }; if (c0 === 0x5f6369) return { c: 0xdcdad3 }; if (c0 === 0xa7b48f) return { c: hx(P.grid) };
    if (c0 === 0x8e9298 || c0 === 0x7f8389 || c0 === 0xc2bdb2) return { c: hx(P.road) }; return { c: 0xf6f5f2 };
  }
  if (q.line && c0 === white && o.renderOrder > 6) return { c: 0xb9b6b0 };   // joy belgilari: oq yoʻl ustida oq chiziq koʻrinmaydi
  if (u.kept) return q.line ? { c: 0x6b6965, a: 0.8 } : { c: white };
  return null;
}

/** hudud varagʻi qalinligi, m (faqat atrof yuklanmaganda) */
export const PLATE = 2.6;
/** Hudud qogʻozi: oq varaq, siyoh chet; `depth` > 0 boʻlsa — ingichka taxta qalinligi (atrof yuklanmaganda) */
export function finePlate(top: THREE.BufferGeometry, rings: [number, number][][], H: (x: number, y: number) => number, P: FinePal, depth: number): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const m = new THREE.Mesh(top, new THREE.MeshBasicMaterial({ color: P.plate, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 5.9; m.userData.finePlate = true; out.push(m);
  const ink = new Ink(), k = pen(mixH(hx(P.ink), hx(P.plate), 0.1), 1, 1, 0.3), k2 = pen(mixH(hx(P.ink), hx(P.plate), 0.42), 0.75, 1, 0.3), side: number[] = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], p = r[(i + r.length - 1) % r.length], za = H(a[0], a[1]) + 0.2, zb = H(b[0], b[1]) + 0.2;
    const ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - a[0], vy = b[1] - a[1], corner = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) > 0.12;   // halqa zichlashtirilgan — tik qirra faqat haqiqiy burchakda
    ink.seg(a[0], za, -a[1], b[0], zb, -b[1], k); if (!(depth > 0)) continue;
    side.push(a[0], za, -a[1], b[0], zb, -b[1], b[0], zb - depth, -b[1], a[0], za, -a[1], b[0], zb - depth, -b[1], a[0], za - depth, -a[1]);
    ink.seg(a[0], za - depth, -a[1], b[0], zb - depth, -b[1], k2); if (corner) ink.seg(a[0], za, -a[1], a[0], za - depth, -a[1], k2);
  }
  if (side.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(side, 3)); const s = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: P.plateSide, side: THREE.DoubleSide })); s.renderOrder = 1; s.userData.finePlate = true; out.push(s); }
  const l = ink.mesh(9.6); if (l) { l.userData.siteLine = true; out.push(l); }
  return out;
}
