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
import { signedArea } from '../core/geo';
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
#ifdef NZ_GLASS
    nzCol = nzMix(nzCol, vec3(0.12, 0.165, 0.195) * (0.75 + 0.25 * nzL), cu * cv);   // «Fasad» qadami: geometrik fasad oynasi rangida
#else
    nzCol = nzMix(nzCol, nzInk, cu * cv * (0.16 + 0.26 * (1.0 - 0.5 * nzL)) * (1.0 - 0.45 * near));
#endif
    if (near > 0.0) { float t = nzPr * nzK * 0.8, iu = nzPulse(u, wu, a0 + t * wu, a1 - t * wu) - nzPulse(u, wu, 0.5 - 0.35 * t * wu, 0.5 + 0.35 * t * wu), iv = f0 ? nzBand(v, wv, vNzF.y + t * wv, h1 - t * wv) : nzPulse(v / vNzF.w, wv / vNzF.w, (vNzF.y + t * wv) / vNzF.w, (h1 - t * wv) / vNzF.w);
      nzCol = nzMix(nzCol, nzInk, near * 0.5 * clamp(cu * cv - iu * iv, 0.0, 1.0)); } }`;
/** 24.12: alohida oyna yuzasi (scene/bkbino.ts, nzO — yuzadagi oʻrni va oʻlchami, m): tusi va yaqindagi rom chiziqlari devor sheyderidagi derazaniki bilan bir xil */
const OYNA = `float wu = max(fwidth(vNzO.x), 1e-4), wv = max(fwidth(vNzO.y), 1e-4), near = smoothstep(16.0, 34.0, 3.3 / wu / nzPr);
  nzCol = nzMix(nzCol, nzInk, (0.16 + 0.26 * (1.0 - 0.5 * nzL)) * (1.0 - 0.45 * near));
  if (near > 0.0) { float t = nzPr * nzK * 0.8, ich = nzBand(vNzO.x, wu, t * wu, vNzO.z - t * wu) * nzBand(vNzO.y, wv, t * wv, vNzO.w - t * wv), orta = vNzO.z > 0.95 ? nzBand(vNzO.x, wu, 0.5 * vNzO.z - 0.35 * t * wu, 0.5 * vNzO.z + 0.35 * t * wu) : 0.0;
    nzCol = nzMix(nzCol, nzInk, near * 0.5 * clamp(1.0 - ich + orta, 0.0, 1.0)); }`;
type Tur = 'win' | 'oyna' | null;
const ATR: Record<'win' | 'oyna', [string, string][]> = { win: [['nzW', 'vNzW'], ['nzF', 'vNzF']], oyna: [['nzO', 'vNzO']] };
const lamFn = (tur: Tur): THREE.Material['onBeforeCompile'] => sh => {
  Object.assign(sh.uniforms, FINE_U); const L = tur ? ATR[tur] : [];
  if (tur) sh.vertexShader = L.map(([a, v]) => `attribute vec4 ${a};\nvarying vec4 ${v};\n`).join('') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  ${L.map(([a, v]) => `${v} = ${a};`).join(' ')}`);
  sh.fragmentShader = `uniform vec2 nzSun;\nuniform vec3 nzInk;\nuniform vec3 nzShade;\nuniform float nzPr;\nuniform float nzK;\n${L.map(([, v]) => `varying vec4 ${v};\n`).join('')}${PULSE}` + sh.fragmentShader.replace('#include <opaque_fragment>', `${TONE}\n  ${tur === 'win' ? WIN : tur ? OYNA : ''}\n  outgoingLight = nzCol;\n#include <opaque_fragment>`);
};
const lamPlain = lamFn(null), lamWin = lamFn('win'), lamOyna = lamFn('oyna'), keyPlain = (): string => 'nozik-bino', keyWin = (): string => 'nozik-devor', keyOyna = (): string => 'nozik-oyna';
/** Lambert materialni ikki tusli chizmaga oʻtkazadi (bir marta) */
export function flatten(m: THREE.Material, win: boolean | 'oyna' = false): void {
  if (!(m as THREE.MeshLambertMaterial).isMeshLambertMaterial || m.userData.fine) return;
  m.userData.fine = true; m.onBeforeCompile = win === 'oyna' ? lamOyna : win ? lamWin : lamPlain; m.customProgramCacheKey = win === 'oyna' ? keyOyna : win ? keyWin : keyPlain; m.needsUpdate = true;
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
  /** «Fasad» qadami: oynalar shisha rangida (pastki qavatlarda — geometrik fasad) */
  glass?: boolean;
  /** pogʻonali bino yoki shunday qoʻshnisi bor bino: oʻz pogʻonalari va tegib turgan binolarniki */
  parts?: FinePart[]; near?: FinePart[];
}
/** Pogʻona: `y0`–`y1` balandlikda bir xil konturli hajm (`core/tiers.ts`) */
export interface FinePart { ring: [number, number][]; y0: number; y1: number; /** ustini qiya yuza yopgan */ slope?: boolean; /** ustida qiya tom: turi va oʻlchami — bir xil boʻlsa, ikki seksiya tomi davom etadi */ pitch?: string; /** shu tomning cheti (karniz chiqishi bilan) */ cheti?: P2[]; /** chok chizigʻini shu qoʻshnining oʻzi chizadi */ skip?: boolean }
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
/**
 * Pogʻonali (terrasa, kaskad, konsol) va qiya kesilgan binoda har pogʻona alohida hajm boʻlib keladi, shuning uchun hajm cheti bino cheti
 * boʻlmasligi mumkin: tekis davom etgan devorda u oddiy qavat chizigʻi, qiya yuza ostida esa umuman koʻrinmaydi.
 */
interface Steps {
  /** devor uchburchaklari: x, balandlik, −y */
  walls: number[];
  /** qiya yuza ostidagi yoki oʻrtasidagi chiziqlar: gorizontal (rejada) va tik */
  flat: { y: number; r: P2[] }[]; vert: { p: P2; y0: number; y1: number }[];
  /** qiya yuzaning yon chetlari: x, balandlik, −y juftlari */
  verge: number[][];
  /** qiya tom boshlanadigan sath: devor tepasi — tom ostida, uning chetini `pitchEdges` chizadi */
  tom?: number;
}
function stepsOf(objs: THREE.Object3D[], near: boolean): Steps | null {
  const G: Steps = { walls: [], flat: [], vert: [], verge: [] }; let n = 0;
  for (const o of objs) {
    const m = o as THREE.Mesh, u = o.userData; if (!m.isMesh || u.roofBox) continue; if (u.pitch) G.tom = (u.pitch as FinePitch).y;
    const p = m.geometry.attributes.position, ix = m.geometry.index, at = (i: number): number[] => { const k = ix ? ix.getX(i) : i; return [p.getX(k) + o.position.x, p.getY(k) + o.position.y, p.getZ(k) + o.position.z]; };
    const wall = (from: number, k: number): void => { n++; for (let i = from; i < from + k; i++) G.walls.push(...at(i)); };
    if (Array.isArray(m.material)) { for (const g of m.geometry.groups) if (g.materialIndex) wall(g.start, g.count); }
    else if (u.gable || u.front || u.parapet) wall(0, p.count);
    else if (u.wedgeWall) { wall(0, p.count); for (let i = 0; i + 2 < p.count; i += 3) G.verge.push([...at(i), ...at(i + 2)]); }
    else if (u.wedge) {   // `slantWedge`: har pogʻona ustidagi boʻlak 6 uch — pastki qirrasi 0–1, yuqorisi 5–2
      const seen = new Set<string>(), key = (v: number[]) => v.map(x => Math.round(x * 20)).join();
      for (let q = 0; q + 5 < p.count; q += 6) {
        const [a, b, c, d] = [0, 1, 2, 5].map(i => at(q + i)), r: P2[] = [[d[0], -d[2]], [c[0], -c[2]]];
        for (const [i, j] of [[a, b], [d, c]]) { const k = [key(i), key(j)].sort().join('|'); if (seen.has(k)) G.flat.push({ y: i[1], r: [[i[0], -i[2]], [j[0], -j[2]]] }); seen.add(k); }
        G.flat.push({ y: a[1], r }); for (const e of r) G.vert.push({ p: e, y0: a[1], y1: d[1] });
      }
    }
  }
  return n > 1 || near || G.tom != null ? G : null;
}
/** `h` balandlikdagi devor izlari, rejada */
function wallsAt(W: number[], h: number): P2[][] {
  const out: P2[][] = [];
  for (let i = 0; i + 8 < W.length; i += 9) {
    const q: P2[] = [];
    for (let e = 0; e < 3; e++) { const a = i + e * 3, b = i + ((e + 1) % 3) * 3, ya = W[a + 1] - h, yb = W[b + 1] - h; if (ya > 0 === yb > 0) continue; const s = ya / (ya - yb); q.push([W[a] + (W[b] - W[a]) * s, -(W[a + 2] + (W[b + 2] - W[a + 2]) * s)]); }
    if (q.length === 2) out.push(q);
  }
  return out;
}
/** a–b kesmaning devor izlaridan tashqaridagi (`free`) va ustidagi (`on`) qismlari */
function cutBy(a: P2, b: P2, rings: P2[][], tol: number): { free: [P2, P2][]; on: [P2, P2][] } {
  const free = offWalls(a, b, rings, tol, 0), on: [P2, P2][] = []; let t = a; const add = (q: P2): void => { if (Math.hypot(q[0] - t[0], q[1] - t[1]) > 0.1) on.push([t, q]); };
  for (const [p, q] of free) { add(p); t = q; } add(b); return { free, on };
}
/** `p` uchdan chiqqan devorlar: yoʻnalishi va yuzi qaragan tomon */
function raysAt(r: P2[], p: P2, tol: number): number[][] {
  const s = signedArea(r) >= 0 ? 1 : -1, out: number[][] = [];
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, t = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy; if (Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux) > tol || t < -tol || t > L + tol) return;
    if (t > tol) out.push([-ux, -uy, s * uy, -s * ux]); if (L - t > tol) out.push([ux, uy, s * uy, -s * ux]);
  });
  return out;
}
/** Tik qirraning koʻrinadigan qismlari: qoʻshni bino devori shu burchakdan toʻgʻri davom etgan balandlikda burchak yoʻq — u yerda chok */
function corner(p: P2, y0: number, y1: number, B: FineBld): { free: [number, number][]; seam: [number, number][] } {
  const near = (B.near ?? []).filter(n => Math.min(n.y1, y1) - Math.max(n.y0, y0) > 0.3), own = near.length ? (B.parts ?? []).filter(n => n.y0 < (y0 + y1) / 2 && n.y1 > (y0 + y1) / 2).flatMap(n => raysAt(n.ring, p, 0.1)) : [];
  const on = near.filter(n => raysAt(n.ring, p, 0.3).some(v => own.some(u => u[0] * v[0] + u[1] * v[1] < -0.996 && u[2] * v[2] + u[3] * v[3] > 0.996))).sort((a, b) => a.y0 - b.y0), free: [number, number][] = []; let t = y0;
  for (const n of on) { if (n.y0 - t > 0.3) free.push([t, n.y0]); t = Math.max(t, n.y1); } if (!on.length || y1 - t > 0.3) free.push([t, y1]);
  return { free, seam: on.filter(n => !n.skip).map(n => [Math.max(y0, n.y0), Math.min(y1, n.y1)]) };
}
/** seksiyalar choki qalamlari: tomda va devorda */
const seamPens = (P: FinePal, k = 1): [Pen, Pen] => [pen(P.ink, 0.55, 0.5 * k, 0.05), pen(P.ink, 0.5, 0.38 * k, 0.05)];
/**
 * Kesmalarni oʻrniga qarab ajratadi: tom cheti eng aniq, tik qirra ingichkaroq, qavat chiziqlari zoʻrgʻa koʻrinadi. `one` — hammasi bitta
 * qalamda (tanlangan bino konturi). `tan` — tanlangan binoning tom qirralari ham shu konturga qoʻshiladi.
 */
function sortEdges(v: ArrayLike<number>, ink: Ink, P: FinePal, B: FineBld, box: boolean, roof: [number, number][][], G: Steps | null, one?: Pen, tan?: { ink: Ink; k: Pen } | null): void {
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < v.length; i += 3) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
  const eave = B.z[B.z.length - 1], slope = !box && hi > eave + 0.5;
  const k = B.dim ? 0.4 : 1, top = tan?.k ?? pen(P.ink, 1.05, 0.95 * k, G?.flat.length ? 0.12 : 0), vert = tan?.k ?? pen(P.ink, 0.75, 0.72 * k), foot = pen(P.ink, 0.6, 0.6 * k), band = pen(P.ink, 0.5, 0.13 * k), bx = pen(P.ink, 0.55, 0.52 * k), [chok, chokD] = seamPens(P, k);
  const chiz = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, q: Pen): void => (q === tan?.k ? tan.ink : ink).seg(ax, ay, az, bx, by, bz, q);
  for (let i = 0; i + 5 < v.length; i += 6) {
    const [ax, ay, az, bx0, by, bz] = [v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5]], flat = Math.abs(ay - by) < 0.05;
    const up = (y: number) => (!box && !one && B.foot && y < lo + 0.08 ? y + B.foot : y);   // aks holda chiziq uchi maysadan pastga chiqib qoladi
    if (slope && !one && Math.max(ay, by) > eave + 0.3) roof.push([[ax, -az], [bx0, -bz]]);
    const c = box ? bx : !flat || (slope && Math.abs(ay - eave) < 0.6) ? vert : ay > hi - 0.08 ? top : ay < lo + 0.08 ? foot : band;
    if (G && !box && !flat && G.vert.some(e => [[ax, az], [bx0, bz]].every(([x, z]) => Math.hypot(x - e.p[0], z + e.p[1]) < 0.1) && Math.min(ay, by) > e.y0 - 0.1 && Math.max(ay, by) < e.y1 + 0.1)) continue;
    if (G && !box && !one && !tan && B.near?.length && Math.hypot(bx0 - ax, bz - az) < 0.05) {
      const { free, seam } = corner([ax, -az], Math.min(ay, by), Math.max(ay, by), B); for (const [y0, y1] of free) ink.seg(ax, up(y0), az, ax, y1, az, vert); for (const [y0, y1] of seam) ink.seg(ax, up(y0), az, ax, y1, az, chokD); continue;
    }
    if (!G || box || !flat || c === band || ay < B.z[0] + 0.5) { chiz(ax, up(ay), az, bx0, up(by), bz, one ?? c); continue; }
    // hajm cheti: devor shu chiziqdan tepaga (tubida — pastga) davom etsa, bu bino cheti emas
    const ost = c === foot, W = wallsAt(G.walls, ay + (ost ? -0.05 : 0.05)), line = (l: [P2, P2][], q: Pen): void => { for (const [a, b] of l) chiz(a[0], ay, -a[1], b[0], ay, -b[1], q); };
    if (!ost && G.tom != null && Math.abs(ay - G.tom) < 0.1) { if (!one) line(cutBy([ax, -az], [bx0, -bz], W, 0.05).on, band); continue; }   // fronton ostida devor davom etadi, qolgan joyda chetni tomning oʻzi chizadi
    const near = one || ost || tan ? [] : B.near ?? [], tepa = near.filter(n => n.y0 < ay + 0.3 && n.y1 > ay + 0.6).map(n => n.ring), teng = near.filter(n => n.y0 < ay - 0.3 && Math.abs(n.y1 - ay) <= 0.6), sof = teng.filter(n => !n.skip).map(n => n.ring);
    for (const [a, b] of offWalls([ax, -az], [bx0, -bz], G.flat.filter(f => Math.abs(f.y - ay) < 0.1).map(f => f.r), 0.05)) {
      const { free, on } = cutBy(a, b, W, 0.05); if (!ost && !one) line(on, band);
      if (!near.length) { line(free, one ?? c); continue; }
      for (const s of free) {   // qoʻshni devori tepaga davom etsa — tomning devorga tutashgan joyi, teng balandlikda — chok, qolgani — ochiq chet
        const h = cutBy(s[0], s[1], tepa, 0.3); line(h.on, vert);
        for (const f of h.free) { const e = cutBy(f[0], f[1], teng.map(n => n.ring), 0.3); line(e.free, c); for (const g of e.on) line(cutBy(g[0], g[1], sof, 0.3).on, chok); }
      }
    }
  }
}
/** Tom chetidagi devorcha: halqa (tashqi cheti), qalinligi, balandliklari; `on` — qaysi tomonlarida bor (qoʻshni seksiya bilan umumiy tomonda yoʻq) */
export interface FineParapet { ring: P2[]; th: number; y0: number; y1: number; on: boolean[] }
/** Parapet: tashqi cheti — binoning tom cheti (`chet`), ichki cheti ingichka; burchaklari tik chiziq bilan. Ichki chiziqlar burchakda uchrashadi, parapet uzilgan joyda qoʻshnigacha boradi */
function parapetInk({ ring, th, y0, y1, on }: FineParapet, ink: Ink, P: FinePal, dim: boolean, tan: { ink: Ink; k: Pen } | null): void {
  const k = dim ? 0.4 : 1, n = ring.length, s = signedArea(ring) >= 0 ? 1 : -1, ich = pen(P.ink, 0.5, 0.35 * k, 0.03), top = tan?.k ?? pen(P.ink, 1.05, 0.95 * k), vert = tan?.k ?? pen(P.ink, 0.75, 0.72 * k), chet = tan?.ink ?? ink;
  const T = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, d = on[i] ? s * th : 0; return { l, ux, uy, x: a[0] - uy * d, y: a[1] + ux * d }; });
  /** ikki tomon ichki chiziqlarining kesishgan joyi: bir chiziqda boʻlsa — yoʻq */
  const uch = (i: number, j: number): P2 | null => { const a = T[i], b = T[j], c = a.ux * b.uy - a.uy * b.ux; if (Math.abs(c) < 0.02) return null; const t = ((b.x - a.x) * b.uy - (b.y - a.y) * b.ux) / c; return [a.x + a.ux * t, a.y + a.uy * t]; };
  ring.forEach((a, i) => {
    if (!on[i]) return; const j = (i + 1) % n, h = (i + n - 1) % n, b = ring[j], q = T[i], p0 = uch(h, i), c: P2 = p0 ?? [q.x, q.y], d: P2 = uch(i, j) ?? [q.x + q.ux * q.l, q.y + q.uy * q.l];
    chet.seg(a[0], y1, -a[1], b[0], y1, -b[1], top); ink.seg(c[0], y1, -c[1], d[0], y1, -d[1], ich);
    if (p0 && on[h]) { chet.seg(a[0], y0, -a[1], a[0], y1, -a[1], vert); ink.seg(c[0], y0, -c[1], c[0], y1, -c[1], ich); }
  });
}
/** Fasadga taqalgan ustqurma (zina chiqishi) kesmalaridan parapet toʻsgan pastki qismini oladi — ikkalasi bir tekislikda, aks holda parapet yuzidan koʻrinib qoladi */
function overParapet(v: number[], q: FineParapet): number[] {
  const out: number[] = [], yon = (...p: P2[]) => q.ring.some((a, i) => q.on[i] && p.every(e => distToRings(e, [[a, q.ring[(i + 1) % q.ring.length]]]) < q.th + 0.05));
  for (let i = 0; i + 5 < v.length; i += 6) {
    const s = v.slice(i, i + 6), a: P2 = [s[0], -s[2]], b: P2 = [s[3], -s[5]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.min(s[1], s[4]) < q.y1 - 0.05) {
      if (yon(a, b)) { if (Math.max(s[1], s[4]) < q.y1 + 0.05) continue; s[1] = Math.max(s[1], q.y1); s[4] = Math.max(s[4], q.y1); }
      else if (l > 1) { const u = (q.th + 0.1) / l; if (yon(a)) { s[0] += (b[0] - a[0]) * u; s[2] -= (b[1] - a[1]) * u; } if (yon(b)) { s[3] -= (b[0] - a[0]) * u; s[5] += (b[1] - a[1]) * u; } }   // tomdagi yon chiziq parapet ortidan boshlanadi
    }
    out.push(...s);
  }
  return out;
}
/** Qiya kesilgan yuza konturi: yon chetlari — tom cheti kabi aniq, ikki qiyalik chokidagi qirra ingichkaroq; gorizontal qirralari pogʻonalardan keladi */
function wedgeEdges(v: number[], ink: Ink, P: FinePal, B: FineBld, G: Steps | null, one?: Pen): void {
  const k = B.dim ? 0.4 : 1, top = pen(P.ink, 1.05, 0.95 * k), vert = pen(P.ink, 0.75, 0.72 * k), [chok] = seamPens(P, k), near = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]) < 0.1);
  for (let i = 0; i + 5 < v.length; i += 6) {
    const s = v.slice(i, i + 6), t = [...s.slice(3), ...s.slice(0, 3)]; if (Math.abs(s[1] - s[4]) < 0.05) continue; if (one) { ink.pairs(s, one); continue; }
    const [x, y, z] = s[1] > s[4] ? s : t, q = B.near?.find(n => n.slope && Math.abs(n.y1 - y) < 0.35 && n.ring.some(e => Math.hypot(e[0] - x, e[1] + z) < 0.3));   // yonidagi seksiya ham shu qiyalikda
    const devor = () => B.near?.some(n => n.y0 < Math.min(s[1], s[4]) + 0.3 && n.y1 > y - 0.1 && !cutBy([s[0], -s[2]], [s[3], -s[5]], [n.ring], 0.3).free.length);   // baland qoʻshni devoriga tutashgan — ochiq chet emas
    if (!q) ink.pairs(s, G?.verge.some(e => near(e, s) || near(e, t)) && !devor() ? top : vert); else if (!q.skip) ink.pairs(s, chok);
  }
}
/** Qiya tom (`buildOne`): boshlanish sathi va cheti rejada (karniz chiqishi bilan) */
export interface FinePitch { y: number; ring: P2[] }
/** a–b kesma halqalar bilan qayerda kesishadi yoki ular qirrasiga qayerda yopishadi: boʻlak chegaralari, 0…1 ulushda */
function splitBy(a: P2, b: P2, R: P2[][], tol: number): number[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy, T = [0, 1]; if (n < 0.01) return T;
  for (const r of R) { crossAt(a, b, r, T); for (const p of r) { const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n; if (t > 0 && t < 1 && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) < tol * Math.sqrt(n)) T.push(t); } }
  return T.sort((p, q) => p - q);
}
/**
 * Qiya tom: ochiq cheti (karniz, fronton qirrasi) va tizma — tekis tom cheti kabi aniq, nishablar orasidagi qirra, mansarda bukilmasi va
 * baland devor burchagi (`tik`) ingichkaroq. Shu tom qoʻshni seksiyada davom etsa — chok, qoʻshnining devori balandroq boʻlsa — ingichkaroq.
 * Karniz chiqib tursa, ikki tom bir-birining ustiga tushadi: chok ularning chetida emas, devor choki ustida chiziladi.
 */
function pitchEdges(v: number[], T: FinePitch, ink: Ink, P: FinePal, B: FineBld, roof: P2[][], tik: boolean, tan: { ink: Ink; k: Pen } | null): void {
  const k = B.dim ? 0.4 : 1, top = tan?.k ?? pen(P.ink, 1.05, 0.95 * k), vert = tan?.k ?? pen(P.ink, 0.75, 0.72 * k), [chok] = seamPens(P, k), near = (B.near ?? []).filter(n => n.y1 > T.y - 0.6), oz = B.parts?.[B.parts.length - 1], teng = oz?.pitch ? near.filter(n => n.pitch === oz.pitch && Math.abs(n.y1 - T.y) <= 0.6) : [];
  const R = (n: FinePart): P2[] => (tik ? n.ring : n.cheti ?? n.ring), ustida = (p: P2, n: FinePart, tol: number) => insideRings(p, [R(n)]) || distToRings(p, [R(n)]) < tol;
  let hi = -Infinity; for (let i = 1; i < v.length; i += 3) hi = Math.max(hi, v[i]);
  for (let i = 0; i + 5 < v.length; i += 6) {
    const a: P2 = [v[i], -v[i + 2]], b: P2 = [v[i + 3], -v[i + 5]], y0 = v[i + 1], y1 = v[i + 4], y = Math.max(y0, y1), m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (tik && (l > 0.05 || Math.abs(y1 - y0) < 0.3)) continue;
    if (!tik && y > T.y + 0.3) roof.push([a, b]);
    const ochiq = tik || distToRings(m, [T.ring]) < 0.05, asl = tik ? vert : ochiq || (Math.abs(y1 - y0) < 0.05 && y > hi - 0.08) ? top : vert, U = ochiq ? splitBy(a, b, near.map(R), 0.3) : teng.some(n => ustida(a, n, 0.05) || ustida(b, n, 0.05)) ? splitBy(a, b, [oz!.ring], 0.05) : [0, 1];
    let w: P2 = tik ? [0, 0] : [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; if (insideRings([m[0] + w[0] * 0.05, m[1] + w[1] * 0.05], [T.ring])) w = [-w[0], -w[1]];   // tom chetidan tashqariga
    for (let j = 0; j + 1 < U.length; j++) {
      let [p, q] = [U[j], U[j + 1]]; const at = (t: number, s = 0): P2 => [a[0] + (b[0] - a[0]) * t + w[0] * s, a[1] + (b[1] - a[1]) * t + w[1] * s], c = at((p + q) / 2, 0.35); if (U.length > 2 && (q - p) * l < 0.1) continue;
      const o = at((p + q) / 2), yon = ochiq ? near.filter(n => (tik ? ustida(m, n, 0.3) : insideRings(c, [R(n)]))) : [], d = teng.find(n => yon.includes(n));
      if (d?.skip || (!ochiq && teng.some(n => ustida(o, n, 0.02)) && !insideRings(o, [oz!.ring]) && distToRings(o, [oz!.ring]) > 0.02)) continue;   // tizma va qirraning qoʻshni karnizi ustidagi boʻlagi: ikki tom bitta tekislikda
      const g = d ? chok : asl === top && yon.some(n => n.y1 > y + 0.3) ? vert : asl, e = d && !tik ? distToRings(o, [oz!.ring]) : 0, past = e > 0.01 && Math.abs(y1 - y0) < 0.05 && y < T.y; if (past && (q - p) * l > 3 * e) { p += e / l; q -= e / l; }   // karnizi tutashgan nishablar: jarlik devor burchagidan burchagigacha
      const [A, Z] = [at(p, -e), at(q, -e)]; (g === tan?.k ? tan.ink : ink).seg(A[0], past ? T.y : y0 + (y1 - y0) * p, -A[1], Z[0], past ? T.y : y0 + (y1 - y0) * q, -Z[1], g);
    }
  }
}
/**
 * Qiya tizmali bino: karnizdan yuqori devorda ham derazalar — tom ostiga toʻliq sigʻadigan qavatlarda, butun modullar bilan (deraza
 * qiyalik bilan kesilmaydi) va pastki devor derazalari bilan bir oʻqda (`WIN` dagi modul hisobi).
 */
function gableWins(m: THREE.Mesh, B: FineBld): THREE.Mesh | null {
  const w = B.up, p = m.geometry.attributes.position, pos: number[] = [], W: number[] = [], F: number[] = [], D: { a: P2; b: P2; y: number; top: P2[] }[] = []; if (!w || B.dim) return null;
  for (let i = 0; i + 5 < p.count; i += 6) {   // `slantRidge`: har boʻlak 6 uch — 0, 1 pastda, 2 va 5 tom ostida
    const a: P2 = [p.getX(i), -p.getZ(i)], b: P2 = [p.getX(i + 1), -p.getZ(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = D[D.length - 1], L = d && Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]); if (l < 0.05) continue;
    if (d && Math.hypot(d.b[0] - a[0], d.b[1] - a[1]) < 0.05 && ((d.b[0] - d.a[0]) * (b[0] - a[0]) + (d.b[1] - d.a[1]) * (b[1] - a[1])) / (L * l) > 0.9999) { d.b = b; d.top.push([L + l, p.getY(i + 2)]); }
    else D.push({ a, b, y: p.getY(i), top: [[0, p.getY(i + 5)], [l, p.getY(i + 2)]] });
  }
  for (const { a, b, y, top } of D) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(L / 3.3 + 0.5)), s = L / n;
    const h = (u: number): number => { let i = 1; while (i < top.length - 1 && u > top[i][0]) i++; const [p0, q0] = [top[i - 1], top[i]]; return p0[1] + (q0[1] - p0[1]) * (u - p0[0]) / (q0[0] - p0[0]); };
    for (let f = 0; f + 1 < B.z.length; f++) {
      const z0 = B.z[f], z1 = B.z[f + 1]; if (z0 < y - 0.1) continue;
      const ok = (j: number) => j < n && Math.min(h(j * s), h((j + 1) * s), ...top.filter(t => t[0] > j * s && t[0] < (j + 1) * s).map(t => t[1])) > z1 - 0.01;
      for (let j = 0; j < n; j++) {
        if (!ok(j)) continue; const from = j; while (ok(j + 1)) j++;
        for (const [u, z] of [[from, z0], [j + 1, z0], [j + 1, z1], [from, z0], [j + 1, z1], [from, z1]]) { pos.push(a[0] + (b[0] - a[0]) * u / n, z, -(a[1] + (b[1] - a[1]) * u / n)); W.push(u * s, L, z - z0, z1 - z0); F.push(w.w, w.sill, w.head, z1 - z0); }
      }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(), x = (m.material as THREE.MeshLambertMaterial).clone(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nzW', new THREE.Float32BufferAttribute(W, 4)); g.setAttribute('nzF', new THREE.Float32BufferAttribute(F, 4)); g.computeVertexNormals();
  Object.assign(x, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, userData: {}, ...(B.glass ? { defines: { NZ_GLASS: '' } } : {}) }); flatten(x, true);
  const o = new THREE.Mesh(g, x); o.receiveShadow = true; o.userData = { ...m.userData, gable: undefined, gableWin: true }; return o;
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
  const out: THREE.Object3D[] = [], ink = new Ink(), blue = new Ink(), roof: [number, number][][] = [], tris: number[] = [], G = stepsOf(objs, !!B.near?.length), kok = pen(selC, 1.7, 1, G?.flat.length ? 0.15 : 0.1), par = objs.find(o => o.userData.parapet)?.userData.parapet as FineParapet | undefined, nishab = objs.find(o => o.userData.pitch)?.userData.pitch as FinePitch | undefined, tan = B.sel ? { ink: blue, k: kok } : null; let box = false;
  for (const o of objs) {
    const m = o as THREE.Mesh, ln = o as THREE.Line;
    if (ln.isLine) {
      const c = (ln.material as THREE.LineBasicMaterial).color?.getHex();
      if (c === 0x2a6fb0) sortEdges(segsOf(ln), blue, P, B, false, roof, G, kok); else if (o.userData.terrRail) ink.pairs(segsOf(ln), pen(P.ink, 0.5, 0.45 * (ln.material as THREE.Material).opacity, 0.04));   // terrasa va tom panjarasi
      else if (o.userData.roofWin) ink.pairs(segsOf(ln), pen(P.ink, 0.5, B.dim ? 0.16 : 0.42, 0.03));   // mansarda derazachalari
      else if (o.userData.pitch) pitchEdges(segsOf(ln), o.userData.pitch as FinePitch, ink, P, B, roof, false, tan);
      else if (o.userData.wedge) { if (B.sel) wedgeEdges(segsOf(ln), blue, P, B, G, kok); else wedgeEdges(segsOf(ln), ink, P, B, G); } else if (!o.userData.wedgeWall) sortEdges(box && par ? overParapet(segsOf(ln), par) : segsOf(ln), ink, P, B, box, roof, G, undefined, box ? null : tan);
      ln.geometry.dispose(); (ln.material as THREE.Material).dispose(); continue;
    }
    if (m.isMesh) {
      if (o.userData.houseDetail) { const e = new THREE.EdgesGeometry(m.geometry, 25); const v = Array.from(e.attributes.position.array), y0 = B.z[0] + (B.foot ?? 0); for (let i = 1; i < v.length; i += 3) v[i] = Math.max(v[i], y0); ink.pairs(v, pen(P.ink, 0.5, B.dim ? 0.16 : 0.42, 0.06)); e.dispose(); flatten(m.material as THREE.Material); out.push(o); continue; }   // past uy: deraza, eshik, ayvon, balkon
      if (o.userData.parapet) parapetInk(o.userData.parapet as FineParapet, ink, P, B.dim, tan);
      if (o.userData.front && nishab) { const e = new THREE.EdgesGeometry(m.geometry, 25); pitchEdges(Array.from(e.attributes.position.array), nishab, ink, P, B, roof, true, tan); e.dispose(); }   // bir nishabli tomning baland devori burchaklari
      if (o.userData.roofZone) { flatten(m.material as THREE.Material); zoneInk(m, ink, P); out.push(o); continue; }
      box = !!o.userData.roofBox;
      if (Array.isArray(m.material)) { wallAttrs(m.geometry, box ? { ...B, dim: true } : B); m.material.forEach((x, i) => { if (i === 1 && B.glass && !box) x.defines = { ...x.defines, NZ_GLASS: '' }; flatten(x, i === 1); }); m.material[1].userData.fineWin = true; }
      else if (m.material) { const w = o.userData.gable && gableWins(m, B); if (w) out.push(w); flatten(m.material as THREE.Material); }
    }
    out.push(o);
  }
  if (B.ring) { const y = B.z[0] + (B.foot ?? 0), k = pen(P.ink, 0.6, B.dim ? 0.24 : 0.6); B.ring.forEach((p, i) => { const q = B.ring![(i + 1) % B.ring!.length]; ink.seg(p[0], y, -p[1], q[0], y, -q[1], k); }); }
  // chiziqlar yer qatlamlari va daraxtlardan keyin chiziladi (chuqurlik boʻyicha yashirinadi) — aks holda yer boʻyogʻi chetini yeb qoʻyadi
  for (const i of [ink.mesh(13), blue.mesh(14)]) if (i) out.push(i);
  const wedge = out.find(o => o.userData.wedge);
  if (roof.length || wedge) {   // qiya tom yoki qiya kesilgan yuza: qirralari va yuzalari — raqam joylari uchun (`roofSpots`)
    const eave = wedge ? -Infinity : (nishab?.y ?? B.z[B.z.length - 1]) + 0.3;
    for (const o of out) { const m = o as THREE.Mesh; if (!m.isMesh || (wedge && o !== wedge) || o.userData.fineInk || o.userData.houseDetail || o.userData.roofWin || o.userData.roofBox || o.userData.roofZone || o.userData.tree) continue;
      const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
      for (let i = 0; i + 2 < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (Math.max(...t.map(k => p.getY(k))) > eave) for (const k of t) tris.push(p.getX(k) + o.position.x, p.getY(k) + o.position.y, -(p.getZ(k) + o.position.z)); } }
    out[out.length - 1].userData.fineRoof = { edges: roof, tris } satisfies FineRoof;
  }
  return out;
}
export interface FineRoof { /** tizma va qiya qirralar, rejada */ edges: [number, number][][]; /** yuzalar: x, balandlik, y */ tris: number[] }

/** Uchastka toʻsigʻining ustki cheti */
export function fineFence(top: number[], P: FinePal): THREE.Mesh | null { const ink = new Ink(); ink.pairs(top, pen(P.ink, 0.55, 0.5, 0.04)); const m = ink.mesh(13); if (m) m.userData.fence = true; return m; }
/** Toʻsiq kesmasi a–b dan bino devoriga yopishgan qismini chiqarib tashlaydi (ikki yuza bir joyda miltillaydi): qolgan kesmalar. `min` — hisobga olinadigan eng qisqa yopishish, m */
export function offWalls(a: [number, number], b: [number, number], rings: [number, number][][], tol = 0.3, min = 0.2): [[number, number], [number, number]][] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return [];
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, cut: [number, number][] = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], px = p[0] - a[0], py = p[1] - a[1], qx = q[0] - a[0], qy = q[1] - a[1];
    if (Math.abs(px * uy - py * ux) > tol || Math.abs(qx * uy - qy * ux) > tol) continue;
    const t = px * ux + py * uy, w = qx * ux + qy * uy, lo = Math.max(0, Math.min(t, w)), hi = Math.min(L, Math.max(t, w)); if (hi - lo > min) cut.push([lo, hi]);
  }
  const at = (t: number): [number, number] => [a[0] + ux * t, a[1] + uy * t], out: [[number, number], [number, number]][] = []; let t = 0;
  for (const [lo, hi] of cut.sort((x, y) => x[0] - y[0])) { if (lo - t > 0.1) out.push([at(t), at(lo)]); t = Math.max(t, hi); }
  if (L - t > 0.1) out.push([at(t), at(L)]);
  return out;
}

/**
 * Seksiya choklari (`top` — devor tepasi): devorda umumiy balandlikda ingichka tik chiziq; tomda teng balandlikda — zoʻrgʻa koʻrinadigan
 * chiziq, past tomning baland devorga tutashgan cheti — aniqroq. Umumiy qirra ikki seksiyada ham bor, lekin bir marta chiziladi.
 * `tom` — nishabli tom: uning ustidagi chiziqlarni `pitchEdges` chizadi.
 */
export function fineSeams(list: { p: { ring: [number, number][]; base: number; top: number }; s: { edgeTop: number[] }; tom?: boolean }[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), [soft, wall] = seamPens(P), step = pen(P.ink, 0.75, 0.6, 0.05), bor = new Set<string>(), key = (...n: number[]) => n.map(v => v.toFixed(1)).join('|');
  const bir = (...K: string[]) => { if (K.some(k => bor.has(k))) return false; bor.add(K[0]); return true; };
  for (const { p, s, tom } of list) s.edgeTop.forEach((t, k) => {
    if (t === -Infinity) return;
    const a = p.ring[k], b = p.ring[(k + 1) % p.ring.length], m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = Math.min(p.top, t), past = t < p.top - 0.6;
    const nishab = past ? list.some(n => n.tom && Math.abs(n.p.top - t) < 0.05 && (insideRings(m, [n.p.ring]) || distToRings(m, [n.p.ring]) < 0.3)) : tom;
    if (!nishab && bir(key(...a, ...b, z), key(...b, ...a, z))) ink.seg(a[0], z + 0.04, -a[1], b[0], z + 0.04, -b[1], Math.abs(t - p.top) <= 0.6 ? soft : step);
    for (const q of [a, b]) if (bir(key(...q, z))) ink.seg(q[0], p.base, -q[1], q[0], z, -q[1], wall);
  });
  return ink.mesh(13);
}

/** Bino ichidagi avtomatik choklar (oʻsha maʼno): `v` — tayyor kesmalar, uchtadan; birinchisi tomda, qolgan ikkitasi devorda */
export function fineCuts(v: number[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), [soft, wall] = seamPens(P, 0.6);
  for (let i = 0; i + 5 < v.length; i += 6) ink.seg(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5], (i / 6) % 3 ? wall : soft);
  return ink.mesh(13);
}

/* ---------- tomdagi qavat raqami ---------- */

type P2 = [number, number];
/** Reja toʻrida eng yaxshi nuqta: `ok` — ruxsat etilgan joy, qolgani — chetdan (`ring`) va toʻsiqlardan (`far`) uzoqlik, markazga yaqinrogʻi afzal */
function bestSpot(box: P2[], c: P2, ok: (p: P2) => boolean, ring: P2[], far: P2[][], n = 12, /** qimmat shart — faqat hozirgisidan yaxshi nuqtada tekshiriladi */ last?: (p: P2) => boolean, /** joyning kamchiligi, m */ kam?: (p: P2) => number): P2 | null {
  const xs = box.map(p => p[0]), ys = box.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, D = Math.hypot(w, h) || 1; let best: P2 | null = null, top = -Infinity;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p: P2 = [x0 + w * (i + 0.5) / n, y0 + h * (j + 0.5) / n]; if (!ok(p)) continue;
    const d = Math.min(8, ...far.map(b => distToRings(p, [b]))); let v = Math.min(1.4 * distToRings(p, [ring]), 7, d) + 0.5 * d - 2 * Math.hypot(p[0] - c[0], p[1] - c[1]) / D; if (kam && v > top) v -= kam(p); if (v > top && (!last || last(p))) { top = v; best = p; }   // ensiz tomda chetdan masofa hamma joyda bir xil — ustqurmadan nariroq (0,5 d)
  }
  return best;
}
/** Raqam joyi: tom ichida chetdan va ustqurmalardan eng uzoq nuqta; `soft` — sigʻsa ulardan ham tashqarida (quyosh panellari).
 *  `yon` — baland qoʻshnilar, `y` — tom sathi: raqam ulardan aksonometriyadagidek (35°, tangensi 0,7) qaralganda toʻsilmaydigan uzoqlikka intiladi */
export function roofSpot(ring: P2[], boxes: P2[][], soft: P2[][] = [], yon: { ring: P2[]; top: number }[] = [], y = 0): P2 {
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), c: P2 = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const baland = yon.filter(b => b.top > y + 0.5), kam = baland.length ? (p: P2) => Math.max(0, ...baland.map(b => (b.top - y) / 0.7 - distToRings(p, [b.ring]))) : undefined;
  const at = (B: P2[][]) => bestSpot(ring, c, p => insideRings(p, [ring]) && !B.some(b => insideRings(p, [b])), ring, B, 12, undefined, kam), all = [...boxes, ...soft], a = soft.length ? at(all) : null;
  return a && Math.min(...[ring, ...all].map(b => distToRings(a, [b]))) > 1.5 ? a : at(boxes) ?? c;
}
/** Raqamning ikkinchi joyi: lift uyi birinchisini (`a`) toʻsadigan tomondan qaralganda shu joy ishlatiladi — u yerdan na ustqurma, na baland qoʻshni bino toʻsadi.
 *  `y` — tom sathi, `P3` — binolar. Natijada `n` — yuza normali emas, shu tomonlar konusi: rejadagi yoʻnalish × (2 + cos yarim burchak), oʻrtada — toʻsiq balandligining tangensi (`numFn`) */
export function numBack(ring: P2[], boxes: { ring: P2[]; h: number }[], a: P2, y: number, P3: { ring: P2[]; top: number }[]): NonNullable<FineNum['two']> | null {
  const near = boxes.map(b => ({ b, d: distToRings(a, [b.ring]) })).sort((p, q) => p.d - q.d)[0]; if (!near || near.d > 14) return null;
  const R = boxes.map(b => b.ring), G = boxes.filter(b => b === near.b || b.ring.some(p => insideRings(p, [near.b.ring]) || distToRings(p, [near.b.ring]) < 1)), P = G.flatMap(b => b.ring), c: P2 = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
  const g0 = Math.atan2(c[1] - a[1], c[0] - a[0]); let lo = 0, hi = 0;
  for (const p of P) { const x = p[0] - a[0], q = p[1] - a[1], d = Math.atan2(Math.sin(Math.atan2(q, x) - g0), Math.cos(Math.atan2(q, x) - g0)), m = Math.asin(Math.min(1, 1.5 / Math.hypot(x, q))); lo = Math.min(lo, d - m); hi = Math.max(hi, d + m); }   // 1,5 m — raqamning yarim eni
  const g = g0 + (lo + hi) / 2, w = Math.min(1.3, (hi - lo) / 2), L = 2 + Math.cos(w), qutilar = boxes.map(b => ({ ring: b.ring, top: y + b.h })), baland = P3.filter(b => b.top > y + 0.5 && Math.hypot(b.ring[0][0] - a[0], b.ring[0][1] - a[1]) < 90);
  const ochiq = (q: P2, W: typeof P3, k: number) => [-w, 0, w].every(t => { const d = new THREE.Vector3(Math.cos(g + t), k, -Math.sin(g + t)); return [-1.2, 0, 1.2].every(s => !hiddenBy([q[0] + d.z * s + d.x * 2.5, q[1] + d.x * s - d.z * 2.5, y], d, W)); });   // 2,5 m — raqamning pasti kameraga yaqinroq
  for (const k of [0.36, 0.7]) {   // ustqurmalar 20° dan ham toʻsmasin; baland qoʻshni — iloji boʻlsa 20° dan, boʻlmasa 35° dan
    const p = bestSpot(ring, [2 * c[0] - a[0], 2 * c[1] - a[1]], q => insideRings(q, [ring]) && !R.some(b => insideRings(q, [b])), ring, R, 12, q => ochiq(q, qutilar, 0.36) && ochiq(q, baland, k));
    if (p && Math.min(...[ring, ...R].map(b => distToRings(p, [b]))) > 1.2) return { at: [p[0], y, -p[1]], n: [Math.cos(g) * L, Math.max(...G.map(b => b.h)) / Math.max(1, near.d - 2.5), -Math.sin(g) * L] };
  }
  return null;
}
/** Qiya tom: eng katta ikki yuzaning har birida bittadan raqam joyi va yuza yoʻnalishi — kameraga qaragani sheyderda tanlanadi. Oldini baland qoʻshni (`yon`) toʻsgan yuza olinmaydi */
export interface RoofSpot { /** x, balandlik, y */ at: [number, number, number]; /** yuza normali: x, yuqoriga, −y */ n: [number, number, number] }
export function roofSpots(R: FineRoof, ring: P2[], yon: { ring: P2[]; top: number }[] = []): RoofSpot[] {
  type Tri = number[]; type Face = { n: THREE.Vector3; a: number; c: P2; t: Tri[] };
  const F: Face[] = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i + 8 < R.tris.length; i += 9) {
    const t = R.tris.slice(i, i + 9), n = u.set(t[3] - t[0], t[4] - t[1], t[2] - t[5]).cross(v.set(t[6] - t[0], t[7] - t[1], t[2] - t[8])).clone(), L = n.length(); if (L < 1e-6) continue;
    n.divideScalar(n.y < 0 ? -L : L); if (n.y < 0.3) continue;   // tik yuzalar (toʻsin uchi, moʻri) — raqam uchun emas
    const a = L * n.y / 2, c: P2 = [(t[0] + t[3] + t[6]) / 3, (t[2] + t[5] + t[8]) / 3], f = F.find(q => q.n.dot(n) > 0.985);
    if (f) { f.c = [(f.c[0] * f.a + c[0] * a) / (f.a + a), (f.c[1] * f.a + c[1] * a) / (f.a + a)]; f.a += a; f.t.push(t); } else F.push({ n, a, c, t: [t] });
  }
  const high = (T: Tri[], [x, y]: P2): number | null => { for (const [ax, az, ay, bx, bz, by, cx, cz, cy] of T) { const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-6) continue; const p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (p > -1e-6 && q > -1e-6 && p + q < 1 + 1e-6) return p * az + q * bz + (1 - p - q) * cz; } return null; };
  // yuzaning oʻz cheti — tizma ham, ikki nishab orasidagi past chiziq ham (siniq tomda raqam chuqur tubiga tushib, oldingi devor ortida qolmasin)
  const chet = (T: Tri[]): P2[][] => { const e = rim(T.flat()), o: P2[][] = []; for (let i = 0; i < e.length; i += 6) o.push([[e[i], e[i + 2]], [e[i + 3], e[i + 5]]]); return o; };
  const M = new Map<Face, RoofSpot | null>(), joy = (f: Face): RoofSpot | null => { let s = M.get(f); if (s === undefined) { const p = bestSpot(f.t.flatMap(t => [[t[0], t[2]], [t[3], t[5]], [t[6], t[8]]] as P2[]), f.c, q => high(f.t, q) !== null, ring, [...R.edges, ...chet(f.t)], 14); M.set(f, s = p ? { at: [p[0], high(f.t, p)! + 0.05, p[1]], n: [f.n.x, f.n.y, f.n.z] } : null); } return s; };
  const ochiq = (f: Face): boolean => { const s = joy(f), h = Math.hypot(f.n.x, f.n.z); return !!s && (h < 0.02 || !hiddenBy([s.at[0], s.at[2], s.at[1]], u.set(f.n.x / h, 0.7, f.n.z / h), yon)); };   // yuzaga toʻgʻridan, aksonometriyadagidek yuqoridan qaralganda
  F.sort((a, b) => b.a - a.a); const kam = (F[0]?.a ?? 0) * 0.25, bir = yon.length ? F.find(f => f.a > kam && ochiq(f)) : undefined, one = bir ?? F[0]; if (!one) return [];   // hech biri ochiq boʻlmasa — toʻsiqqa qaralmaydi
  const turn = (f: Face) => (one.n.x * f.n.x + one.n.z * f.n.z) / (Math.hypot(one.n.x, one.n.z) * Math.hypot(f.n.x, f.n.z) || 1), two = F.slice(F.indexOf(one) + 1).filter(f => f.a > one.a * 0.25 && (!bir || f.a > kam)).sort((a, b) => b.a * (1.4 - turn(b)) - a.a * (1.4 - turn(a))).find(f => !bir || ochiq(f));   // ikkinchisi — imkon boricha qarama-qarshi yuza
  return [one, two].flatMap(f => { const s = f && joy(f); return s ? [s] : []; });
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
/** `y` sathidan yuqoridagi raqamni toʻsishi mumkin boʻlgan binolar: undan baland va 20° li (tangensi 0,36) nur yetadigan yaqinlikda; 3 m — raqamning oʻz eni. Natija hamma bino bilan tekshirilgandek */
export function tallNear<T extends { ring: P2[]; top: number }>(ring: P2[], y: number, P3: T[], self?: T): T[] {
  const quti = (r: P2[]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of r) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; }, q = quti(ring);
  return P3.filter(b => { if (b === self || b.top <= y) return false; const c = quti(b.ring); return Math.hypot(Math.max(0, c[0] - q[2], q[0] - c[2]), Math.max(0, c[1] - q[3], q[1] - c[3])) < (b.top - y) / 0.36 + 3; });
}
/** Raqam joylari xotirasi: tom (`R`) va kirish raqamlari (`k`) oʻzgarmaguncha qayta hisoblanmaydi — bitta bino tahrirlansa, qolganlari turadi */
export class NumMemo<T> {
  private M = new Map<string, { R: unknown; k: string; v: T }>();
  get(id: string, R: unknown, k: string, hisob: () => T): T { const h = this.M.get(id); if (h && h.R === R && h.k === k) return h.v; const v = hisob(); this.M.set(id, { R, k, v }); return v; }
  /** faqat shu binolar qoladi */
  keep(ids: Set<string>): void { for (const id of [...this.M.keys()]) if (!ids.has(id)) this.M.delete(id); }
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

const GL = '0123456789+', CW = 48, CH = 64, FS = 52;
/** raqamlar atlasi: tepada raqam, pastda uning hoshiyasi — ensiz tomda raqam ostidan oʻtgan qirra uni kesmasin (xaritadagi yozuv kabi) */
let digits: { t: THREE.CanvasTexture; w: number[] } | null = null;
function digitAtlas(): { t: THREE.CanvasTexture; w: number[] } {
  if (digits) return digits;
  const cv = document.createElement('canvas'); cv.width = CW * GL.length; cv.height = CH * 2; const g = cv.getContext('2d')!;
  g.fillStyle = g.strokeStyle = '#fff'; g.font = `600 ${FS}px Archivo, Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 15;
  const w = [...GL].map((ch, i) => { const x = CW * (i + 0.5); g.fillText(ch, x, CH / 2 + 2); g.fillText(ch, x, CH * 1.5 + 2); g.strokeText(ch, x, CH * 1.5 + 2); return g.measureText(ch).width / FS; });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.userData.cache = true; digits = { t, w }; return digits;
}
const numFn: THREE.Material['onBeforeCompile'] = sh => {
  Object.assign(sh.uniforms, FINE_U);
  sh.vertexShader = 'attribute vec2 nzG;\nattribute vec3 nzN;\nattribute vec3 nzB;\nattribute vec3 nzM;\nuniform vec2 nzRes;\nuniform float nzPr;\n' + sh.vertexShader.replace(PROJ, `${PROJ}
  { bool nzP = isPerspectiveMatrix(projectionMatrix), nzS2; vec3 eye = nzP ? -normalize(mvPosition.xyz) : vec3(0.0, 0.0, 1.0), n = normalize((viewMatrix * vec4(nzN, 0.0)).xyz); float nzL = length(nzM.xz);
    if (nzL > 1.5) { vec3 w = (vec4(eye, 0.0) * viewMatrix).xyz; float lw = length(w.xz); nzS2 = dot(w.xz, nzM.xz) > (nzL - 2.0) * lw * nzL && w.y < nzM.y * lw; }   // tekis tom: kamera raqamni lift uyi ortidan koʻrsa — ikkinchi joyi (numBack)
    else { vec3 n2 = normalize((viewMatrix * vec4(nzM, 0.0)).xyz); nzS2 = dot(n, eye) < 0.55 && dot(n2, eye) > dot(n, eye) + 0.02; if (nzS2) n = n2; }   // qiya tom: asosiy yuza yonboshdan koʻrinsa — kameraga koʻproq qaragani
    if (nzS2) mvPosition = modelViewMatrix * vec4(nzB, 1.0);
    float k = projectionMatrix[1][1] * nzRes.y * 0.5 / nzPr / (nzP ? max(-mvPosition.z, 0.1) : 1.0), s = k > 0.82 ? clamp(8.6 * sqrt(k), 9.5, 15.0) : 0.0;
    float e = smoothstep(0.2, 0.32, dot(n, eye)); vec2 o = nzG * s * (e < 0.7 ? 0.0 : e) / k;   // yuzaga yonboshdan (≈ 16° dan past) yoki orqasidan qaralsa — raqam chizilmaydi
    vec4 v = vec4(mvPosition.xy + o, mvPosition.z, 1.0); gl_Position = projectionMatrix * v;
    vec3 q = nzP ? v.xyz * clamp(dot(n, mvPosition.xyz) / min(dot(n, v.xyz), -1e-3), 0.5, 2.0) : vec3(v.xy, v.z - dot(n.xy, o) / max(n.z, 0.2));   // shu pikselda tom yuzasi qayerda: perspektivada nur kameradan chiqadi, aksoda parallel
    vec4 zb = projectionMatrix * vec4(q.xy, q.z + 0.5, 1.0); gl_Position.z = zb.z / zb.w * gl_Position.w; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a;');
};
const numKey = (): string => 'nozik-raqam';
export interface FineNum { x: number; y: number; z: number; text: string; /** boshqa bino tanlangan — bu raqam sokin turadi */ dim?: boolean; /** qiya tom: yuza normali; `two` — ikkinchi joyi: narigi yuzada (normali bilan) yoki lift uyining boshqa tomonida (`numBack`) */ n?: [number, number, number]; two?: { at: [number, number, number]; n: [number, number, number] } }
/** Raqamlar tom tekisligida «yotadi» (chuqurlik boʻyicha), lekin ekranda doim tik oʻqiladi */
export function fineNumbers(list: FineNum[], P: FinePal): THREE.Mesh | null {
  if (!list.length) return null;
  const A = digitAtlas(), p: number[] = [], q: number[] = [], uv: number[] = [], ix: number[] = [], N: number[] = [], B: number[] = [], M: number[] = [], C: number[] = [], hw = CW / FS / 2, hh = CH / FS / 2, ink = lin(P.ink), oq = lin('#ffffff');
  for (const n of list) for (const hosh of [true, false]) {   // avval hoshiyalar, ustidan raqamlar: qoʻshni raqamning hoshiyasi oldingisini yopmaydi
    const g = [...n.text].map(c => GL.indexOf(c)).filter(i => i >= 0), W = g.reduce((s, i) => s + A.w[i], 0), k = hosh ? oq : ink; let x = -W / 2;
    for (const i of g) {
      const c = x + A.w[i] / 2, b = p.length / 3; x += A.w[i];
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(n.x, n.y, n.z); N.push(...(n.n ?? [0, 1, 0])); B.push(...(n.two?.at ?? [n.x, n.y, n.z])); M.push(...(n.two?.n ?? n.n ?? [0, 1, 0])); C.push(k.r, k.g, k.b, (hosh ? 0.95 : 0.82) * (n.dim ? 0.41 : 1)); q.push(c + sx * hw, sy * hh); uv.push((i + (sx + 1) / 2) / GL.length, (sy + 1) / 4 + (hosh ? 0 : 0.5)); }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('nzG', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('nzN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('nzB', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('nzM', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.MeshBasicMaterial({ map: A.t, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.onBeforeCompile = numFn; m.customProgramCacheKey = numKey; m.userData.fineSkip = true;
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
 * Kvartira hajmlarining siyoh qirralari: bino konturi qalinroq, kvartiralar orasidagi chegara ingichka, tik burchaklar. Konturi bir xil
 * ketma-ket qavatlar bitta hajm deb olinadi — qavat chokini ular orasidagi tirqish koʻrsatadi. Pogʻonali binoda har qavat oraligʻi oʻz
 * rejasida: hajm ustida (konsolda — ostida) boshqasi davom etgan joyda chet chizilmaydi. Tom ichidagi (kesilgan) hajm — oʻz qirralari bilan.
 */
export function fineAptInk(list: { bid: string; ring: [number, number][]; y0: number; y1: number; kesim?: { chet: number[] } }[], P: FinePal): THREE.Mesh | null {
  const ink = new Ink(), chet = pen(P.ink, 0.9, 0.85, 0.05), ichki = pen(P.ink, 0.55, 0.35, 0.05), tik = pen(P.ink, 0.6, 0.5, 0.04);
  type Ustun = { ring: P2[]; y0: number; y1: number; q: number[] };
  const nom = new Map<P2[], string>(), cols = new Map<string, Ustun>(), bino = new Map<string, Ustun[]>();
  for (const v of list) {
    if (v.kesim) { const e = v.kesim.chet; for (let i = 0; i < e.length; i += 6) ink.seg(e[i], e[i + 2], -e[i + 1], e[i + 3], e[i + 5], -e[i + 4], ichki); continue; }
    let k = nom.get(v.ring); if (!k) nom.set(v.ring, k = `${v.bid}|${v.ring.map(q => `${Math.round(q[0] * 20)},${Math.round(q[1] * 20)}`).join(' ')}`);   // qavatlar bitta halqani baham koʻradi
    const q = cols.get(k); if (q && v.y0 < q.y1 + 0.5 && v.y1 > q.y0 - 0.5) { q.y0 = Math.min(q.y0, v.y0); q.y1 = Math.max(q.y1, v.y1); continue; }
    const xs = v.ring.map(e => e[0]), ys = v.ring.map(e => e[1]), c = { ring: v.ring, y0: v.y0, y1: v.y1, q: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }, b = bino.get(v.bid); cols.set(k, c); if (b) b.push(c); else bino.set(v.bid, [c]);
  }
  /** `y` sathdagi chetlar: hajm shu yerda davom etsa (`davom`) — chiziqsiz, yonida shu sathda boshqasi boʻlsa (`yon`) — `chegara`, qolgani — `ochiq` */
  const chetlar = (r: P2[], y: number, davom: P2[][], yon: P2[][], ochiq: Pen, chegara: Pen | null): void => {
    const s = signedArea(r) >= 0 ? 0.3 : -0.3, ichida = (q: P2, R: P2[][]) => R.some(x => insideRings(q, [x]));
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) return;
      const nx = (b[1] - a[1]) / l * s, ny = (a[0] - b[0]) / l * s, at = (t: number, k: number): P2 => [a[0] + (b[0] - a[0]) * t + k * nx, a[1] + (b[1] - a[1]) * t + k * ny], T = [0, 1];
      for (const [R, k] of [[davom, -1], [yon, 1]] as const) for (const x of R) crossAt(at(0, k), at(1, k), x, T);
      T.sort((p, q) => p - q); let from = 0, was: Pen | null | undefined;
      const put = (t: number, k: Pen | null): void => { if (k === was) return; if (was) { const [p, q] = [at(from, 0), at(t, 0)]; ink.seg(p[0], y, -p[1], q[0], y, -q[1], was); } if (was !== undefined) from = t; was = k; };
      let p0 = 0; for (const t of T.slice(1)) { if ((t - p0) * l < Math.min(0.35, l / 2)) continue; const m = (p0 + t) / 2; put(p0, ichida(at(m, -1), davom) ? null : ichida(at(m, 1), yon) ? chegara : ochiq); p0 = t; }   // kvartiralar orasidagi 12 sm tirqish alohida boʻlak emas
      put(1, null);
    });
  };
  // yonma-yon kvartiralar orasi 12 sm: burchaklari bitta tik chiziq
  const C = 0.5, near = new Map<string, { x: number; y: number; h: [number, number][] }[]>();
  for (const U of bino.values()) {
    const yer = Math.min(...U.map(u => u.y0)), yaqin = (u: Ustun, c: Ustun) => u.q[0] < c.q[2] + 0.4 && u.q[2] > c.q[0] - 0.4 && u.q[1] < c.q[3] + 0.4 && u.q[3] > c.q[1] - 0.4;
    const sath = (c: Ustun, a: number, b: number) => U.filter(u => u !== c && u.y0 < a && u.y1 > b && yaqin(u, c)).map(u => u.ring);
    for (const c of U) {
      const { ring, y0, y1 } = c; chetlar(ring, y1, sath(c, y1 + 0.5, y1 + 0.5), sath(c, y1 - 0.5, y1 - 0.5), chet, ichki);
      if (y0 > yer + 1) chetlar(ring, y0, sath(c, y0 - 0.5, y0 - 0.5), sath(c, y0 + 0.5, y0 + 0.5), tik, null);
      nuqta: for (const [x, y] of ring) {
        const cx = Math.floor(x / C), cy = Math.floor(y / C);
        for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) for (const t of near.get(`${cx + u}|${cy + w}`) ?? []) if (Math.hypot(t.x - x, t.y - y) < 0.3) { t.h.push([y0, y1]); continue nuqta; }
        const t = { x, y, h: [[y0, y1]] as [number, number][] }, g = near.get(`${cx}|${cy}`); if (g) g.push(t); else near.set(`${cx}|${cy}`, [t]);
      }
    }
  }
  for (const c of near.values()) for (const { x, y, h } of c) {
    let [lo, hi] = h.sort((a, b) => a[0] - b[0])[0]; const seg = (): void => ink.seg(x, lo, -y, x, hi, -y, tik);
    for (const [a, b] of h) if (a > hi + 0.5) { seg(); lo = a; hi = b; } else hi = Math.max(hi, b);
    seg();
  }
  return ink.mesh(13);
}
/** a–b kesmaning halqa bilan kesishgan joylari: `out` ga, 0…1 ulushda */
function crossAt(a: P2, b: P2, r: P2[], out: number[]): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], u = (p[0] - a[0]) * dy - (p[1] - a[1]) * dx, v = (q[0] - a[0]) * dy - (q[1] - a[1]) * dx; if (u > 0 === v > 0) continue;
    const s = u / (u - v), t = ((p[0] + (q[0] - p[0]) * s - a[0]) * dx + (p[1] + (q[1] - p[1]) * s - a[1]) * dy) / n; if (t > 0 && t < 1) out.push(t);
  }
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
    if (u.bkRang) return { c: c0 };   // 24.12: Binokorda tahrirlangan bino — hamma qadamda oʻz rangida, atrofdagi oq seksiyalardan ajralib turadi
    const z = u.pvTop ? 0xdbe5ef : u.roofZone === 'pv' ? 0xd2d0ca : (u.roofZone ?? u.cover) === 'green' ? mixH(hx(P.tree), white, 0.25) : (u.roofZone ?? u.cover) === 'terr' ? 0xf4ece0 : null;
    if (z == null && q.mat && !u.roofBox) return { c: c0 };   // fasad materiallari binolar oʻrtasida umumiy — tanlov rangi qoʻshilmaydi, tanlangan bino konturi koʻk
    return { c: q.sel ? mixH(z ?? white, q.selC, k === 0 && !(u.roofBox || u.gable || u.gableWin || u.front || u.wedgeWall || u.parapet) ? 0.2 : 0.08) : z ?? white };   // tom — toʻqroq, devor — ochroq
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
