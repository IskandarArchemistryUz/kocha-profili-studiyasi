/**
 * Zich shamol oqimi (16.12, egasi: «yengil shamol simulyatsiyasi, aynan shamol guli yoʻnalishlari boʻyicha»).
 * Jonli oqim bilan bir xil maydon (windflow.ts), lekin zarralar videokartada: holat — suzuvchi teksturada (x, y, yosh, umr),
 * har kadrda bitta toʻrtburchak oʻtishi bilan yangilanadi; iz — maydon boʻylab orqaga 3 boʻlak (tarix saqlanmaydi).
 * Yerda ixtiyoriy tezlik maydoni: tanlangan oqim(lar) yoki yillik oʻrtacha (16 yoʻnalish × EPW ulushi), m/s.
 * Sxematik model — CFD emas; m/s qiymatlari 10 m balandlikdagi stansiya tezligidan taxminiy.
 */
import * as THREE from 'three';
import { GLSL_LIB } from './windgpu-lib';
import { windVelocity, type XY } from './windflow';

/** windflow: v = 0,55 × ochiqlik (≤ 1,25) × pana — binolardan uzoq ochiq joyda shu nisbat stansiya tezligiga teng */
export const V_OPEN = 0.55 * 1.25;
/** Tezlik maydoni shkalasi (m/s) va ranglari: kunduzgi va tungi */
export const FIELD_MAX = 5;
export const FIELD_PAL = { day: ['#f4ecd2', '#a9d7bf', '#2e7f8c'], night: ['#1d2022', '#1f4a44', '#5fc9ad'] } as const;
export type FieldMode = 'none' | 'oqim' | 'yillik';
interface RoseIn { petals: number[]; rose: number[][]; bins: number[]; mean: number }

/** Tezlik teksturasi uchun n×n toʻr (qator — janubdan shimolga): [vx, vy, ochiq 0|1, yer balandligi] */
export function velTexData(vel: (x: number, y: number) => XY | null, R: number, n: number, H: (x: number, y: number) => number): Float32Array {
  const d = new Float32Array(n * n * 4), st = 2 * R / (n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -R + i * st, y = -R + j * st, w = vel(x, y), q = (j * n + i) * 4;
    d[q] = w ? w[0] : 0; d[q + 1] = w ? w[1] : 0; d[q + 2] = w ? 1 : 0; d[q + 3] = H(x, y) || 0;
  }
  return d;
}
/** Har 16 yoʻnalishning oʻrtacha tezligi (m/s): gul qatoridagi bin oʻrtalari boʻyicha; qator boʻsh boʻlsa — umumiy oʻrtacha */
export function dirMeans(w: RoseIn): number[] {
  const mids = w.bins.map((b, i) => i < w.bins.length - 1 ? (b + w.bins[i + 1]) / 2 : b + 1);
  return Array.from({ length: 16 }, (_, i) => { const r = w.rose[i] ?? [], t = r.reduce((a, b) => a + b, 0); return t > 0 ? r.reduce((a, b, k) => a + b * (mids[k] ?? 0), 0) / t : w.mean; });
}
/** Yillik oʻrtacha maydonga bitta yoʻnalish hissasi (acc — m/s, bino ichida NaN) */
export function annualStep(acc: Float32Array, blds: XY[][], w: RoseIn, k: number, R: number, n: number, hts?: number[], means = dirMeans(w)): void {
  const sh = w.petals[k] ?? 0; if (!(sh > 0)) return;
  const fn = windVelocity(blds, k * 22.5, R, hts), st = 2 * R / (n - 1), wv = sh * means[k];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, v = fn(-R + i * st, -R + j * st); acc[q] = v ? acc[q] + Math.hypot(v[0], v[1]) / V_OPEN * wv : NaN; }
}
/** Yillik oʻrtacha shamol tezligi, n×n toʻr (m/s): Σ ulush × yoʻnalish oʻrtachasi × mahalliy nisbat; shtil soatlari — 0 */
export function annualGrid(blds: XY[][], w: RoseIn, R: number, n: number, hts?: number[]): Float32Array {
  const acc = new Float32Array(n * n), m = dirMeans(w);
  for (let k = 0; k < 16; k++) annualStep(acc, blds, w, k, R, n, hts, m);
  return acc;
}
/** Zarralar soni: 500 m radiusda 40 ming, maydonga mos; sensorli yoki juda zich ekranda 0,3; kuchsiz qurilmada 0 (jonli oqim qoladi) */
export function gpuCount(R: number, coarse: boolean, lowEnd: boolean): number {
  if (lowEnd) return 0;
  return Math.round(Math.min(200000, 40000 * Math.max(1, (R / 500) ** 2)) * (coarse ? 0.3 : 1));
}
/** Videokarta imkoniyati: WebGL2 va suzuvchi (yoki yarim suzuvchi) teksturaga chizish */
export function gpuSupport(r: { capabilities: { isWebGL2: boolean }; extensions: { has(n: string): boolean } }): 'float' | 'half' | null {
  if (!r.capabilities.isWebGL2) return null;
  return r.extensions.has('EXT_color_buffer_float') ? 'float' : r.extensions.has('EXT_color_buffer_half_float') ? 'half' : null;
}

const rgb = (hex: string) => { const c = new THREE.Color(); c.setStyle(hex, THREE.SRGBColorSpace); c.convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };
const VEL = 'uniform sampler2D uVel; uniform float uR, uVS, uVN; vec2 vuv(vec2 p){ return ((p + uR) / uVS + 0.5) / uVN; }';
const QV = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const UPD = `${GLSL_LIB}
${VEL}
uniform sampler2D uPos; uniform float uDt, uSpeed, uTime, uFrame, uInit, uSeed; in vec2 vUv; out vec4 oc;
void main(){
  vec4 s = texture(uPos, vUv); vec2 p = s.xy; float age = s.z + uDt, life = s.w;
  vec4 v = texture(uVel, vuv(p));
  if (life <= 0.0 || age > life || v.z < 0.5 || dot(p, p) > uR * uR * 0.96) {
    uvec2 c = uvec2(gl_FragCoord.xy); uint f = uint(uFrame) + uint(uSeed) * 100003u;
    vec3 h = uintToUnit(pcg3d(uvec3(c, f))), g = uintToUnit(pcg3d(uvec3(c, f + 7919u)));
    float r = sqrt(h.x) * uR * 0.98, a = h.y * TAU;
    p = vec2(sin(a), cos(a)) * r; life = 1.6 + h.z * 2.2; age = uInit > 0.5 ? g.x * life : 0.0;
  } else {
    vec2 w = v.xy; float m = length(w);
    w += curlNoise(p * 0.018 + vec2(uSeed * 17.0, uTime * 0.12)) * 0.16 * m;
    p += w * uSpeed * uDt;
  }
  oc = vec4(p, age, life);
}`;
const DRAWV = `${VEL}
uniform sampler2D uPos; uniform float uLen, uW, uOff, uOp;
in vec2 aRef; in float aSeg, aSide; out float vA;
void main(){
  vec4 s = texture(uPos, aRef); vec2 q = s.xy;
  vec4 v0 = texture(uVel, vuv(q)); float m0 = length(v0.xy), sp = clamp(m0 / 0.69, 0.0, 1.0);
  float stp = uLen * (0.35 + 0.65 * sp) / 3.0;
  vec2 d = m0 > 1e-5 ? v0.xy / m0 : vec2(1.0, 0.0);
  for (int i = 0; i < 3; i++) { if (float(i) >= aSeg) break; q -= d * stp; vec2 w = texture(uVel, vuv(q)).xy; if (length(w) > 1e-5) d = normalize(w); }
  float g = texture(uVel, vuv(q)).w;
  float t = 1.0 - aSeg / 3.0, lf = sin(3.14159265 * clamp(s.z / max(s.w, 1e-3), 0.0, 1.0));
  vA = uOp * lf * (0.55 + 0.45 * sp) * pow(t, 1.4) * step(0.5, v0.z) * step(0.001, s.w);
  vec2 n = vec2(-d.y, d.x) * aSide * uW * 0.5 * (0.25 + 0.75 * t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x + n.x, g + uOff, -(q.y + n.y), 1.0);
}`;
const DRAWF = 'uniform vec3 uCol; in float vA; out vec4 oc; void main(){ if (vA < 0.004) discard; oc = vec4(uCol, vA); }';
const FIELDF = `${GLSL_LIB}
uniform sampler2D uA, uB, uC, uAnn; uniform vec3 uW, uV, uC0, uC1, uC2; uniform float uMode, uR, uVS, uVN, uAS, uAN, uOp, uMax; in vec2 vP; out vec4 oc;
void main(){
  if (dot(vP, vP) > uR * uR) discard;
  vec2 t = ((vP + uR) / uVS + 0.5) / uVN;
  float ms, ok;
  if (uMode < 0.5) { vec4 a = texture(uA, t), b = texture(uB, t), c = texture(uC, t); ms = (uW.x * length(a.xy) * uV.x + uW.y * length(b.xy) * uV.y + uW.z * length(c.xy) * uV.z) / ${V_OPEN.toFixed(4)}; ok = a.z; }
  else { vec4 q = texture(uAnn, ((vP + uR) / uAS + 0.5) / uAN); ms = q.x; ok = q.y; }
  float s = clamp(ms / uMax, 0.0, 1.0);
  vec3 c0 = srgbToLinear(uC0), c1 = srgbToLinear(uC1), c2 = srgbToLinear(uC2);
  vec3 col = s < 0.4 ? mixOklab(c0, c1, s / 0.4) : mixOklab(c1, c2, (s - 0.4) / 0.6);
  oc = vec4(linearToSrgb(col) + ditherTPDF(gl_FragCoord.xy, 0), uOp * smoothstep(0.2, 0.5, ok));
}`;

export interface GpuFlow { col: string; share: number; v: number; vel: Float32Array }
interface Sys { k: number; a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; upd: THREE.ShaderMaterial; draw: THREE.ShaderMaterial; mesh: THREE.Mesh; t: number; fr: number }

/** Videokartadagi zarralar va yerdagi tezlik maydoni. root — «shamol» qatlami guruhiga qoʻshiladi. */
export class WindGpu {
  readonly root = new THREE.Group();
  private sys: Sys[] = [];
  private tex: THREE.DataTexture[] = [];
  private ann: THREE.DataTexture | null = null;
  private field: THREE.Mesh | null = null;
  private fieldMat: THREE.ShaderMaterial;
  private qScene = new THREE.Scene(); private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private R = 1; private VN = 256; private flows: GpuFlow[] = []; private show: number[] = [];
  constructor(private ren: THREE.WebGLRenderer, private kind: 'float' | 'half') {
    this.root.name = 'zich-shamol'; this.root.userData.gpu = true; this.qScene.add(this.quad);
    this.fieldMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uA: { value: null }, uB: { value: null }, uC: { value: null }, uAnn: { value: null }, uW: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uMode: { value: 0 }, uR: { value: 1 }, uVS: { value: 1 }, uVN: { value: 1 }, uAS: { value: 1 }, uAN: { value: 1 },
        uC0: { value: new THREE.Vector3() }, uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() }, uOp: { value: 0.82 }, uMax: { value: FIELD_MAX } },
      vertexShader: 'out vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = vec2(position.x, -position.z); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: FIELDF });
  }
  get count(): number { return this.sys.reduce((a, s) => a + (s.mesh.userData.n as number), 0); }
  /** Teksturalar, zarralar va maydon toʻri. vn — tezlik teksturasi oʻlchami (flows[].vel — vn×vn×4). show — koʻrsatiladigan oqimlar. */
  build(o: { R: number; H: (x: number, y: number) => number; flows: GpuFlow[]; show: number[]; count: number; dark: boolean; vn: number }): void {
    this.clear(); this.R = o.R; this.VN = o.vn; this.flows = o.flows; this.show = o.show;
    this.tex = o.flows.map(f => {
      const d = new Uint16Array(f.vel.length); for (let q = 0; q < d.length; q++) d[q] = THREE.DataUtils.toHalfFloat(f.vel[q]);
      const t = new THREE.DataTexture(d, o.vn, o.vn, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
    });
    const tot = o.show.reduce((a, k) => a + (o.flows[k]?.share ?? 0), 0) || 1, dense = o.count / Math.max(1, (o.R / 500) ** 2);
    for (const k of o.show) if (o.flows[k]) this.sys.push(this.mkSys(k, o.show.length > 1 ? o.count * o.flows[k].share / tot : o.count, dense));
    const g = new THREE.PlaneGeometry(2 * o.R, 2 * o.R, 160, 160); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (o.H(p.getX(i), -p.getZ(i)) || 0) + 0.6);
    this.field = new THREE.Mesh(g, this.fieldMat); this.field.renderOrder = 30; this.field.visible = false; this.field.frustumCulled = false; this.root.add(this.field);
    this.look(o.dark);
  }
  private mkSys(k: number, count: number, dense: number): Sys {
    const f = this.flows[k], R = this.R, VS = 2 * R / (this.VN - 1), S = Math.max(8, Math.ceil(Math.sqrt(count))), N = S * S;
    const VU = () => ({ uVel: { value: this.tex[k] }, uR: { value: R }, uVS: { value: VS }, uVN: { value: this.VN } });
    const mk = () => new THREE.WebGLRenderTarget(S, S, { type: this.kind === 'float' ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const upd = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: QV, fragmentShader: UPD,
      uniforms: { ...VU(), uPos: { value: null }, uDt: { value: 0 }, uSpeed: { value: R / 4.2 * (0.75 + 0.5 * Math.min(1, f.v / 8)) / 0.55 }, uTime: { value: 0 }, uFrame: { value: 0 }, uInit: { value: 1 }, uSeed: { value: k + 1 } } });
    // zich boʻlsa ingichka va shaffofroq — yaxlit «tuman» emas, oqim chiziqlari koʻrinsin
    const wv = dense > 60000 ? 1.1 : dense > 20000 ? 1.6 : 2.4, op = dense > 60000 ? 0.42 : dense > 20000 ? 0.6 : 0.9;
    const draw = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: DRAWV, fragmentShader: DRAWF,
      uniforms: { ...VU(), uPos: { value: null }, uLen: { value: Math.max(18, R * 0.052) }, uW: { value: wv * Math.max(1, R / 500) }, uOff: { value: Math.max(2.5, R * 0.008) + k * 0.2 }, uOp: { value: op }, uCol: { value: new THREE.Vector3() } } });
    const ref = new Float32Array(N * 16), seg = new Float32Array(N * 8), side = new Float32Array(N * 8), idx = new Uint32Array(N * 18);
    for (let p = 0; p < N; p++) {
      const u = (p % S + 0.5) / S, v = (Math.floor(p / S) + 0.5) / S;
      for (let q = 0; q < 8; q++) { const o = p * 8 + q; ref[o * 2] = u; ref[o * 2 + 1] = v; seg[o] = q >> 1; side[o] = q & 1 ? 1 : -1; }
      for (let q = 0; q < 3; q++) { const b = p * 8 + q * 2; idx.set([b, b + 1, b + 3, b, b + 3, b + 2], (p * 3 + q) * 6); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 24), 3));
    g.setAttribute('aRef', new THREE.BufferAttribute(ref, 2)); g.setAttribute('aSeg', new THREE.BufferAttribute(seg, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, draw); mesh.frustumCulled = false; mesh.renderOrder = 36 + k; mesh.userData.n = N; this.root.add(mesh);
    const s: Sys = { k, a: mk(), b: mk(), upd, draw, mesh, t: 0, fr: 0 };
    this.stepSys(s, 0); upd.uniforms.uInit.value = 0;
    return s;
  }
  private stepSys(s: Sys, dt: number): void {
    s.t += dt; s.fr++; const u = s.upd.uniforms; u.uPos.value = s.a.texture; u.uDt.value = dt; u.uTime.value = s.t; u.uFrame.value = s.fr;
    this.quad.material = s.upd; const prev = this.ren.getRenderTarget(); this.ren.setRenderTarget(s.b); this.ren.render(this.qScene, this.qCam); this.ren.setRenderTarget(prev);
    [s.a, s.b] = [s.b, s.a]; s.draw.uniforms.uPos.value = s.a.texture;
  }
  step(dt: number): void { for (const s of this.sys) this.stepSys(s, dt); }
  /** Kunduzgi / tungi koʻrinish: tunda zarralar yorqinroq va qoʻshiluvchi aralashtirish */
  look(dark: boolean): void {
    for (const s of this.sys) {
      const c = new THREE.Color(); c.setStyle(this.flows[s.k].col, THREE.SRGBColorSpace); if (dark) c.lerp(new THREE.Color(1, 1, 1), 0.35);
      c.convertLinearToSRGB(); (s.draw.uniforms.uCol.value as THREE.Vector3).set(c.r, c.g, c.b);
      s.draw.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending; s.draw.needsUpdate = true;
    }
    const P = dark ? FIELD_PAL.night : FIELD_PAL.day, u = this.fieldMat.uniforms;
    u.uC0.value.copy(rgb(P[0])); u.uC1.value.copy(rgb(P[1])); u.uC2.value.copy(rgb(P[2]));
  }
  /** Yerdagi maydon: «oqim» — koʻrsatilgan oqim(lar) tezligi (ulush boʻyicha), «yillik» — tayyor toʻr (an×an, m/s, bino ichida NaN) */
  setField(mode: FieldMode, annual: Float32Array | null = null, an = 0): void {
    if (!this.field) return;
    const u = this.fieldMat.uniforms, R = this.R, F = this.flows, tot = this.show.reduce((a, k) => a + (F[k]?.share ?? 0), 0) || 1;
    u.uR.value = R; u.uVS.value = 2 * R / (this.VN - 1); u.uVN.value = this.VN;
    u.uA.value = this.tex[0] ?? null; u.uB.value = this.tex[1] ?? this.tex[0] ?? null; u.uC.value = this.tex[2] ?? this.tex[0] ?? null;
    (u.uW.value as THREE.Vector3).set(...([0, 1, 2].map(k => this.show.includes(k) && F[k] ? F[k].share / tot : 0) as [number, number, number]));
    (u.uV.value as THREE.Vector3).set(...([0, 1, 2].map(k => (F[k] ?? F[0])?.v ?? 0) as [number, number, number]));
    u.uMode.value = mode === 'yillik' ? 1 : 0;
    if (mode === 'yillik' && annual && an > 1) {
      const d = new Uint16Array(an * an * 4); for (let q = 0; q < an * an; q++) { const v = annual[q], ok = Number.isNaN(v) ? 0 : 1; d[q * 4] = THREE.DataUtils.toHalfFloat(ok ? v : 0); d[q * 4 + 1] = THREE.DataUtils.toHalfFloat(ok); d[q * 4 + 3] = THREE.DataUtils.toHalfFloat(1); }
      this.ann?.dispose(); this.ann = new THREE.DataTexture(d, an, an, THREE.RGBAFormat, THREE.HalfFloatType); this.ann.magFilter = this.ann.minFilter = THREE.LinearFilter; this.ann.needsUpdate = true;
      u.uAnn.value = this.ann; u.uAS.value = 2 * R / (an - 1); u.uAN.value = an;
    }
    this.field.visible = mode === 'oqim' ? !!this.tex.length : mode === 'yillik' ? !!(this.ann && u.uAnn.value) : false;
  }
  /** Zarralar va teksturalarni boʻshatadi (maydon materiali qoladi) */
  clear(): void {
    for (const s of this.sys) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.a.dispose(); s.b.dispose(); s.upd.dispose(); s.draw.dispose(); }
    this.sys = []; this.tex.forEach(t => t.dispose()); this.tex = [];
    this.ann?.dispose(); this.ann = null; this.fieldMat.uniforms.uAnn.value = null;
    if (this.field) { this.field.removeFromParent(); this.field.geometry.dispose(); this.field = null; }
  }
  dispose(): void { this.clear(); this.fieldMat.dispose(); this.quad.geometry.dispose(); this.root.removeFromParent(); }
}
