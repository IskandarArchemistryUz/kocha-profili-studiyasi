/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): taqdimotning oʻz sahnasi — yengil model (model.ts), yorugʻlik, bino kesimi va render.
 * Render rasm boʻlib ustini yopmaydi: u olingan kamerasidan modelning oʻziga «proyektor» kabi tushiriladi. Koʻrinishda turganda ekran —
 * aynan render, joydan qoʻzgʻalganda render model ustida eriydi. Proyektor ikkita: hozirgi va boriladigan koʻrinish uchun.
 * Sahna oʻqlari: x — sharq, y — balandlik, z = −shimol. Lab geometriyasi va rasmlari oʻzgarmaydi, yopilganda xotira boʻshatiladi.
 */
import * as THREE from 'three';
import type { XY } from '../core/geo';
import { TOZA } from '../core/pasport';
import { OSMON } from '../scene/tozakadr';
import { KADR, kesimUzoq, type Joy, type JoyId } from './joylar';
import { MAYSA, type Qism, type Toj } from './model';
import { aksoHol, joyHol, silliq, type Hol } from './parvoz';
import { ODATIY, yoruglik } from './quyosh';

/** Kamera va atrofga qarash: ox, oy — render kadri ichida surish, dy, dp — burilish va egilish qoʻshimchasi, zum — yaqinlashtirish (1 — asl kadr) */
export interface Qarash extends Hol { ox?: number; oy?: number; dy?: number; dp?: number; zum?: number }
/** Ekran kadri (tangenslarda): yarim eni va boʻyi, markazi; ox, oy — kadr ichida qancha surish mumkin */
export interface Kadr { hw: number; hh: number; cx: number; cy: number; ox: number; oy: number }
/** Proyektor uyasi. kuch — rasmning ogʻirligi 0…1 */
export interface Uya { joy: Joy | null; kalit: string; holat: Hol | null; kuch: number; nishon: THREE.WebGLRenderTarget }
export interface Chizish { /** bino kesimi: s — 0 yopiq, 1 toʻliq ochiq */ kesim?: { j: Joy; s: number } | null; /** 0 — kunduzi, 1 — oqshom */ tun?: number; /** render va model chegarasi, ekran ulushi (1 — faqat render) */ parda?: number; /** old plani chiziladigan koʻrinishlar */ faol?: (JoyId | undefined)[]; /** quyoshga qaragan birlik vektor (berilmasa — odatiy) */ quyosh?: THREE.Vector3; /** osmonda quyosh gardishi, 0…1 */ gardish?: number }

/** Aksonometriya: kamera shuncha marta uzoqlashadi — deyarli parallel proyeksiya */
export const AKSO_UZOQ = 70;
const CHUQ: [number, number] = [1280, 720], UFQ = 'vec3(.972, .972, .964)';
/** Atrof (loyihadan tashqari) — och maket: diqqat loyihada qoladi */
const ATROF_RANG: Record<string, number> = { qatnov: 0xdcdad4, trotuar: 0xe9e6e0, yashil: 0xdde6d2, suv: 0xc6d8e4, tashqi: 0xeeedea }, ATROF_BINO = 0xe8e6e1, FON = 0xeeedea, SUV = 0xb9d2e2;

const cheg = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** Render kadri (16:9) ekranni toʻldiradi, ortiqchasi kesiladi */
export function kadr(h: Qarash, eni: number, boyi: number): Kadr {
  const a = eni / boyi, T = h.tv * KADR, z = h.zum ?? 1; let hh = h.tv, hw = hh * a; if (hw > T) { hw = T; hh = T / a; }
  hh *= z; hw *= z; return { hw, hh, cx: h.ox ?? 0, cy: h.sy + (h.oy ?? 0), ox: Math.max(0, T - hw), oy: Math.max(0, h.tv - hh) };
}
/** ox, oy — kadr markazidan surilish (kadrning yarim boʻyi ulushida: kamera uzoqlashganda ham ekranda bir xil turadi), zum — kadrga nisbatan qamrov (1 — kadrning oʻzi) */
export interface Orin { ox: number; oy: number; zum: number }
/**
 * Render kadrining ekrandagi oʻrni. Kadrning oʻzi oʻzgarmaydi (render aniq tushaveradi), faqat ekranda suriladi yoki uzoqroqdan koʻrinadi:
 * kesimda yer chizigʻi pastki panellardan yuqoriga chiqadi, aksonometriyada hamma bino sigʻadi va jadval ostida qolmaydi, derazadan manzara panel ostida qolmaydi.
 * band — pastki panellar egallagan ulush (boʻyi), chap — matn panelining oʻng cheti (eni ulushi).
 */
export function moslash(j: Joy, eni: number, boyi: number, band: number, chap = 0): Orin {
  if (!j.kesim && !j.akso && !j.oyna) return { ox: 0, oy: 0, zum: 1 }; const h = joyHol(j), k = kadr(h, eni, boyi);
  if (j.oyna) return { ox: -chap * k.hw / h.tv, oy: 0, zum: eni < boyi ? 1.35 : 1 };   // deraza roʻparasi — panel yonidagi ochiq joyning oʻrtasida; tik ekranda kengroq
  if (j.akso) { const e = j.akso.en / j.akso.s * h.tv / k.hw, zum = Math.max(1, e / (1 - chap), j.akso.boy / j.akso.s * h.tv / k.hh), s = Math.max(0, e / zum - 1 + 2 * chap); return { ox: s ? -s * k.hw * zum / h.tv : 0, oy: 0, zum }; }
  const D = kesimUzoq(j), v = (z: number): number => (z - j.p[2]) / D; return { ox: 0, zum: 1, oy: Math.min(0, Math.max(v(j.kesim!.yer) + k.hh * (1 - 2 * band), v(j.kesim!.tepa) - k.hh * 0.78) - h.sy) / h.tv };
}
/** Koʻrish oraligʻi [yaqin, uzoq], m. R — loyiha radiusi, yer — kamera ostidagi yer sathi */
export function oraliq(h: Hol, R: number, yer: number): [number, number] {
  const r = Math.max(700, R * 3.5); return h.uz ? [Math.max(20, h.uz - r), h.uz + r] : [Math.max(0.22, 0.05 * (h.p.y - yer - 4)), Math.max(5200, R * 12)];
}
/** Kesim tekisligi: a → b chizigʻining chap tomoni qoladi. s — 0…1 ochilishi, uzoq — kesiladigan tomondagi eng uzoq nuqta, m */
export function kesimTekis(k: Pick<NonNullable<Joy['kesim']>, 'a' | 'b'>, s: number, uzoq: number, t: THREE.Plane): THREE.Plane {
  const x = k.b[0] - k.a[0], y = k.b[1] - k.a[1], L = Math.hypot(x, y) || 1, nx = -y / L, ny = x / L;
  t.normal.set(nx, 0, -ny); t.constant = -(nx * k.a[0] + ny * k.a[1]) + (1 - s) * uzoq; return t;
}

const GLSL = /* glsl */`
uniform sampler2D uRasm0, uRasm1; uniform highp sampler2D uChuq0, uChuq1;
uniform highp mat4 uMat0, uMat1; uniform vec4 uVazn0, uVazn1, uOraliq0, uOraliq1; uniform float uParda, uTun, uKesim, uToza;
float metr(float z, vec2 n) { return n.x * n.y / (n.y - z * (n.y - n.x)); }
// W: x — ogʻirlik, y — toʻsilishni hisobga olish, z — chetlarni yumshatish, w — pastki qatori (yer kesimi) kadrdan pastga davom etadi · N: yaqin, uzoq, joizlik, joizlik koʻpaytmasi
vec4 proyeksiya(sampler2D rasm, highp sampler2D chuq, highp mat4 M, vec4 W, vec4 N, highp vec4 nuq, bool osmon) {
  highp vec4 c = M * nuq; highp vec2 uv = c.xy / max(c.w, 1e-6) * .5 + .5;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  if (W.x < .003 || c.w <= 0.) return vec4(0.);
  float z = W.z + 1e-4, a = W.x * smoothstep(-1e-3, z, uv.x) * smoothstep(-1e-3, z, 1. - uv.x) * (W.w > .5 ? 1. : smoothstep(-1e-3, z, uv.y));
  if (!osmon) a *= smoothstep(-1e-3, z, 1. - uv.y);
  if (a < .003) return vec4(0.);
  vec2 s = clamp(uv, vec2(.001), vec2(.999));
  if (W.y > .002) {
    float k = 0.; vec2 q = vec2(.0007, .0012);
    for (int i = 0; i < 4; i++) {
      float m = metr(textureLod(chuq, s + q * vec2(i < 2 ? -.5 : .5, (i == 0 || i == 2) ? -.5 : .5), 0.).r, N.xy);
      k += osmon ? step(N.y * .8, m) : step(c.w - N.z - c.w * N.w, m);
    }
    a *= mix(1., uv.y > 1. ? 1. : k * .25, W.y);
  }
  vec3 r = textureGrad(rasm, s, dx, dy).rgb;
  if (osmon && uv.y > .97) r = mix(r, textureLod(rasm, vec2(s.x, .985), 5.).rgb, smoothstep(.97, 1.04, uv.y));
  return vec4(r, a);
}
vec3 renderBilan(vec3 rang, highp vec4 nuq, bool osmon) {
  float p = uParda < 0. ? 1. : 1. - smoothstep(uParda - .75, uParda + .75, gl_FragCoord.x);
  vec4 a = proyeksiya(uRasm0, uChuq0, uMat0, uVazn0, uOraliq0, nuq, osmon), b = proyeksiya(uRasm1, uChuq1, uMat1, uVazn1, uOraliq1, nuq, osmon);
  return mix(mix(rang, a.rgb, a.a * p), b.rgb, b.a * p);
}
vec3 oqshom(vec3 r) { return mix(r, r * vec3(.30, .34, .47) + vec3(.012, .016, .035), uTun); }
`;

/** Material xossalari: chiziq; yer — normali doim tepaga; lavha — oʻz rasmi bor yuza (deraza emas); nusxa — takroriy jism (kesimda oʻz rangida); nur — oqshomda yonadi; ufq — uzoqda ufqqa qoʻshiladi [boshi, oxiri], m */
interface Xos { rang?: number; rasm?: THREE.Texture | null; shaffof?: number; uchRang?: boolean; chiziq?: boolean; yer?: boolean; lavha?: boolean; nusxa?: boolean; nur?: boolean; ufq?: [number, number] }
/** Dunyo koordinatasi fragment sheyderga */
const dunyo = (s: { vertexShader: string }): void => {
  s.vertexShader = s.vertexShader.replace('void main() {', 'varying highp vec3 vDun;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 dun = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      dun = instanceMatrix * dun;
    #endif
    vDun = (modelMatrix * dun).xyz; }`);
};

export class TaqSahna {
  readonly uy: [Uya, Uya];
  readonly toj: Toj[];
  private r: THREE.WebGLRenderer;
  private s = new THREE.Scene();
  private kam = new THREE.PerspectiveCamera();
  private pr = new THREE.PerspectiveCamera();
  private kesim = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6);
  private osmonN = new THREE.HemisphereLight('#ffffff', '#e2ded4', 2.05);
  private quyoshN = new THREE.DirectionalLight('#fff9ef', 1.9);
  /** soya xaritasi quyoshning shu oʻrni uchun hisoblangan */
  private soya = new THREE.Vector3();
  private U: Record<string, THREE.IUniform>;
  private osmon!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private chuq: THREE.MeshBasicMaterial;
  private chiziq: THREE.Object3D[] = [];
  private old = new Map<JoyId, { m: THREE.Mesh[]; yashirin: THREE.Object3D[]; p: THREE.Vector3; chet: number }>();
  /** yer yuzalari: toza kadrda oʻz aniq rangida (TOZA) */
  private yer: { m: THREE.MeshLambertMaterial; rang: number; toza: number }[] = [];
  private rasmlar = new Map<string, Promise<THREE.Texture | null>>();
  private tashlanadi: { dispose(): void }[] = [];
  private oxirgi: [Qarash, Chizish] | null = null;
  eni = 1; boyi = 1;

  /** markaz va R — loyiha markazi va radiusi, H — yer sathi, past — atrofdagi eng past sath, uzoqda — chiziqdan kesiladigan tomondagi eng uzoq nuqta */
  constructor(readonly tuval: HTMLCanvasElement, model: { qismlar: Qism[]; toj: Toj[] }, private o: { markaz: XY; R: number; H: (x: number, y: number) => number; past?: number; kichik?: boolean; kesimUzoq?: number }) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.clippingPlanes = [this.kesim];
    const uya = (): Uya => { const n = new THREE.WebGLRenderTarget(...CHUQ, { depthBuffer: true }); n.depthTexture = new THREE.DepthTexture(...CHUQ, THREE.UnsignedIntType); n.depthTexture.minFilter = n.depthTexture.magFilter = THREE.NearestFilter; return { joy: null, kalit: '', holat: null, kuch: 0, nishon: n }; };
    this.uy = [uya(), uya()]; this.toj = model.toj;
    const bosh = new THREE.DataTexture(new Uint8Array([248, 248, 246, 255]), 1, 1); bosh.needsUpdate = true; this.tashlanadi.push(bosh);
    this.U = { uQuyosh: { value: new THREE.Vector4(0, 1, 0, 0) }, uParda: { value: -1 }, uTun: { value: 0 }, uKesim: { value: 0 }, uToza: { value: 0 }, uMarkaz: { value: new THREE.Vector2(o.markaz[0], -o.markaz[1]) } };
    for (const n of [0, 1]) Object.assign(this.U, { ['uRasm' + n]: { value: bosh }, ['uChuq' + n]: { value: this.uy[n].nishon.depthTexture }, ['uMat' + n]: { value: new THREE.Matrix4() }, ['uVazn' + n]: { value: new THREE.Vector4() }, ['uOraliq' + n]: { value: new THREE.Vector4(1, 2, 0, 0) } });
    this.chuq = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); this.tashlanadi.push(this.chuq);
    this.osmonQur(); this.yoruglik(); this.zamin(); for (const q of model.qismlar) this.qism(q);
  }

  private osmonQur(): void {
    const m = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { ...this.U, uTes: { value: new THREE.Matrix4() }, uOsmon: { value: new THREE.Color().setHex(OSMON, THREE.LinearSRGBColorSpace) } },
      vertexShader: 'varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `varying vec2 vN; uniform highp mat4 uTes; uniform vec3 uOsmon; uniform vec4 uQuyosh; ${GLSL}
        void main() { highp vec4 q = uTes * vec4(vN, 1., 1.); highp vec3 d = normalize(q.xyz / q.w);
          vec3 kun = mix(${UFQ}, vec3(.835, .886, .925), smoothstep(.02, .7, d.y));
          vec3 kech = mix(vec3(.60, .50, .49), vec3(.13, .18, .30), smoothstep(-.02, .45, d.y)), osmon = mix(kun, kech, uTun);
          float b = acos(clamp(dot(d, uQuyosh.xyz), -1., 1.));   // quyosh gardishi va atrofidagi yorugʻlik; ufqqa yaqin — iliqroq
          osmon = mix(osmon, mix(vec3(1., .80, .56), vec3(1., .985, .94), smoothstep(.05, .42, uQuyosh.y)), uQuyosh.w * max(smoothstep(.021, .015, b), .62 * exp(-b * b * 26.)));
          gl_FragColor = vec4(renderBilan(mix(osmon, uOsmon, uToza), vec4(d, 0.), true), 1.); }`,
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.osmon = new THREE.Mesh(g, m); this.osmon.frustumCulled = false; this.osmon.renderOrder = -10; this.s.add(this.osmon);
  }

  /** Quyosh va osmon yorugʻligi; soya xaritasi loyihani toʻliq qoplaydi */
  private yoruglik(): void {
    const { markaz: [x, y], R, H, kichik } = this.o, q = this.quyoshN, uz = this.quyoshUz, yon = R + 15, n = kichik ? 2048 : 4096, c = q.shadow.camera;
    q.target.position.set(x, H(x, y), -y); q.castShadow = true; q.shadow.mapSize.set(n, n); c.left = c.bottom = -yon; c.right = c.top = yon; c.near = uz - R - 160; c.far = uz + R + 160;
    q.shadow.bias = -0.0006; q.shadow.normalBias = Math.max(0.25, yon * 2 / n * 2.4); q.shadow.radius = 2.4; q.shadow.intensity = 0.55; this.s.add(this.osmonN, q, q.target); this.tashlanadi.push(q); this.quyoshQoy(ODATIY);
  }
  private get quyoshUz(): number { return Math.max(500, this.o.R * 2.5); }
  /** Quyosh oʻrni. Model qimirlamaydi: soya faqat quyosh siljiganda (yarim gradusdan) qayta hisoblanadi */
  private quyoshQoy(v: THREE.Vector3): void {
    const q = this.quyoshN, y = yoruglik(v); q.intensity = y.kuch; q.color.copy(y.rang); this.osmonN.intensity = y.osmon; q.position.copy(v).multiplyScalar(this.quyoshUz).add(q.target.position);
    if (y.kuch > 0 && this.soya.distanceTo(v) > 0.008) { this.soya.copy(v); this.r.shadowMap.needsUpdate = true; }
  }

  /** Loyiha tagidagi cheksiz yer: uzoqda ufqqa qoʻshilib ketadi */
  private zamin(): void {
    const { markaz: [x, y], R, past = 0 } = this.o, m = this.mat({ rang: FON, yer: true, ufq: [Math.max(140, R * 0.75), Math.max(620, R * 3.2)] }) as THREE.MeshLambertMaterial;
    m.depthWrite = false; const g = new THREE.CircleGeometry(Math.max(4000, R * 10), 64).rotateX(-Math.PI / 2), z = new THREE.Mesh(g, m); z.position.set(x, past - 0.02, -y); z.renderOrder = -1; z.receiveShadow = true; z.frustumCulled = false; this.s.add(z);
    this.yer.push({ m, rang: FON, toza: TOZA.tashqi.c });
  }

  /** Lambert yoki chiziq materiali: Lab rangi, deraza oynasi, oqshom, kesim va ustiga render */
  private mat({ rang, rasm = null, shaffof = 1, uchRang = false, chiziq = false, yer = false, lavha = false, nusxa = false, nur = false, ufq }: Xos): THREE.Material {
    const o = { vertexColors: uchRang, color: new THREE.Color(rang ?? 0xffffff), transparent: shaffof < 1, opacity: shaffof, depthWrite: shaffof > 0.6 };
    const m = chiziq ? new THREE.LineBasicMaterial(o) : new THREE.MeshLambertMaterial({ ...o, map: rasm, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.U); if (ufq) sh.uniforms.uUfq = { value: new THREE.Vector2(...ufq) }; dunyo(sh);
      let f = sh.fragmentShader.replace('void main() {', `varying highp vec3 vDun; uniform highp vec2 uMarkaz; ${ufq ? 'uniform highp vec2 uUfq;' : ''}\n${GLSL}\nvoid main() { float oyna = 0., rom = 0.;`);
      // yer: yuza qatlamlari normalsiz, har doim tepaga qaragan deb yoritiladi
      if (yer) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;');
      // deraza: rasmda och devor, jigarrang rom va oyna — oyna koʻkimtir, rom toʻq
      if (rasm && !lavha) f = f.replace('#include <map_fragment>', `float dv = texture2D(map, vMapUv).r; oyna = smoothstep(.93, .66, dv); rom = smoothstep(.36, .2, dv);
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.19, .27, .335), oyna), vec3(.075, .09, .105), rom);`);
      sh.fragmentShader = f.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        ${chiziq || yer ? '' : `if (uKesim > .001 && !gl_FrontFacing) gl_FragColor.rgb = mix(gl_FragColor.rgb, ${nusxa ? 'gl_FragColor.rgb * .85' : 'vec3(.23, .225, .215)'}, min(1., uKesim * 4.));`}
        ${ufq ? `gl_FragColor.rgb = mix(gl_FragColor.rgb, ${UFQ}, smoothstep(uUfq.x, uUfq.y, distance(vDun.xz, uMarkaz)) * (1. - uToza));` : ''}
        gl_FragColor.rgb = oqshom(gl_FragColor.rgb);
        ${rasm && !lavha ? `{ float son = fract(sin(dot(floor(vMapUv), vec2(12.99, 78.23))) * 43758.5); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .80, .50), uTun * smoothstep(.45, .95, oyna) * (1. - rom) * step(.52, son) * .9); }` : ''}
        ${nur ? 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .82, .55), uTun * .95);' : ''}
        gl_FragColor.rgb = renderBilan(gl_FragColor.rgb, vec4(vDun, 1.), false);`);
    };
    m.customProgramCacheKey = () => `taq${+chiziq}${+yer}${+lavha}${+nusxa}${+nur}${+!!ufq}`; return m;
  }

  /** Model qismini sahnaga qoʻyish */
  private qism(q: Qism, old = false): THREE.Object3D {
    const { R } = this.o, uch = q.rang == null, atrofU: [number, number] = [R + 120, R * 2 + 900], relyef = q.atrof && q.yuza === 'tashqi', yer = q.tur === 'yer' && !relyef;
    const rang = q.atrof ? ATROF_RANG[q.yuza ?? ''] ?? (q.tur === 'nusxa' ? q.rang! : ATROF_BINO) : q.yuza === 'suv' ? SUV : q.yuza === 'yashil' && q.rang === TOZA.yashil.c ? MAYSA : q.rang ?? undefined;
    const rasm = q.rasm?.clone() ?? null; if (rasm) { if (q.tur === 'devor') { rasm.repeat.set(1, 1); rasm.offset.set(0, 0); rasm.rotation = 0; rasm.wrapS = rasm.wrapT = THREE.RepeatWrapping; } rasm.anisotropy = 4; this.tashlanadi.push(rasm); }
    const m = this.mat({ rang, rasm, shaffof: q.shaffof, uchRang: uch, chiziq: q.tur === 'chiziq', yer, lavha: q.tur === 'lavha', nusxa: q.tur === 'nusxa', nur: q.nur, ufq: q.atrof ? atrofU : undefined });
    let x: THREE.Object3D;
    if (q.tur === 'chiziq') { x = new THREE.LineSegments(q.geo, m as THREE.LineBasicMaterial); this.chiziq.push(x); }
    else if (q.nusxa) {
      const i = new THREE.InstancedMesh(q.geo, m, 0); i.instanceMatrix = new THREE.InstancedBufferAttribute(q.nusxa.mat, 16); if (q.nusxa.rang) i.instanceColor = new THREE.InstancedBufferAttribute(q.nusxa.rang, 3); i.count = q.nusxa.soni; x = i;
    } else x = new THREE.Mesh(q.geo, m);
    if (q.joy) { x.matrixAutoUpdate = false; x.matrix.copy(q.joy); }
    if (q.tur === 'yer') {   // qatlamlar bir sathda: tartib bilan ustma-ust, binolardan keyin chiziladi
      const l = m as THREE.MeshLambertMaterial; l.polygonOffset = true; l.polygonOffsetFactor = l.polygonOffsetUnits = relyef ? 2 : -2; if (relyef) x.renderOrder = 0; else { l.depthWrite = false; x.renderOrder = Math.max(0.01, q.tartib); }
      this.yer.push({ m: l, rang: rang ?? 0xffffff, toza: TOZA[q.yuza ?? '']?.c ?? rang ?? 0xffffff });
    }
    x.frustumCulled = false; x.receiveShadow = !old; x.castShadow = q.soya && !old; this.s.add(x); return x;
  }

  /** Old plan (balkon, kesim yuzalari): faqat oʻz koʻrinishida chiziladi, uzoqlashganda eriydi */
  oldQoy(j: Joy, qismlar: Qism[]): void {
    const yashirin: THREE.Object3D[] = [], m = qismlar.filter(q => q.tur !== 'chiziq').map(q => { const x = this.qism(q, true) as THREE.Mesh, t = x.material as THREE.Material; t.transparent = true; t.depthWrite = true; x.renderOrder = 5; x.visible = false; if (q.faqatRender) yashirin.push(x); return x; });
    this.old.set(j.id, { m, yashirin, p: joyHol(j).p, chet: 1.7 });
  }

  /** Render rasmi: bir marta ochiladi, xotirada eng koʻpi bilan 6 tasi turadi */
  rasm(kalit: string, manba: () => Promise<Blob | null>): Promise<THREE.Texture | null> {
    let y = this.rasmlar.get(kalit); if (y) { this.rasmlar.delete(kalit); this.rasmlar.set(kalit, y); return y; }
    y = manba().then(async b => {
      if (!b) return null; const url = URL.createObjectURL(b), i = new Image(); i.src = url;
      try { await i.decode(); } finally { URL.revokeObjectURL(url); }
      const t = new THREE.Texture(i); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
    }).catch(() => { this.rasmlar.delete(kalit); return null; });
    this.rasmlar.set(kalit, y);
    for (const k of this.rasmlar.keys()) { if (this.rasmlar.size <= 6) break; if (k !== kalit && !this.uy.some(u => u.kalit === k)) this.rasmUnut(k); }
    return y;
  }
  rasmUnut(kalit: string): void { const p = this.rasmlar.get(kalit); this.rasmlar.delete(kalit); void p?.then(t => t?.dispose()); this.uy.forEach((u, n) => { if (u.kalit === kalit) this.bosat(n as 0 | 1); }); }

  /** Renderni uyaga oʻrnatish: proyektor matritsasi va chuqurlik xaritasi (proyektor koʻrmagan joyga rasm tushmaydi) */
  uyala(n: 0 | 1, j: Joy, kalit: string, t: THREE.Texture): Uya {
    const u = this.uy[n]; if (u.kalit === kalit) return u;
    const h = j.akso ? aksoHol(j, j.akso.uz * AKSO_UZOQ) : joyHol(j), [a, z] = this.oraliq(h), T = h.tv * KADR, P = this.pr;
    P.position.copy(h.p); P.rotation.set(h.pit, h.yaw, 0, 'YXZ'); P.updateMatrixWorld(true); P.projectionMatrix.makePerspective(-T * a, T * a, (h.sy + h.tv) * a, (h.sy - h.tv) * a, a, z); P.projectionMatrixInverse.copy(P.projectionMatrix).invert();
    Object.assign(u, { joy: j, kalit, holat: h, kuch: 0 });
    (this.U['uMat' + n].value as THREE.Matrix4).multiplyMatrices(P.projectionMatrix, P.matrixWorldInverse); this.U['uRasm' + n].value = t; (this.U['uOraliq' + n].value as THREE.Vector4).set(a, z, j.akso ? 1.6 : 0.14, j.akso ? 0 : 0.006);
    const r = this.r, kz = this.kesim.clone(), kor: [THREE.Object3D, boolean][] = [], qoy = (o: THREE.Object3D, v: boolean): void => { kor.push([o, o.visible]); o.visible = v; };
    this.kesimQoy(j, j.kesim ? 1 : 0); for (const [id, l] of this.old) for (const o of l.m) qoy(o, id === j.id && !l.yashirin.includes(o)); for (const o of [this.osmon, ...this.chiziq]) qoy(o, false);
    this.s.overrideMaterial = this.chuq; const sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.setRenderTarget(u.nishon); r.clear(); r.render(this.s, P); r.setRenderTarget(null);
    this.s.overrideMaterial = null; r.shadowMap.needsUpdate = sh; for (const [o, v] of kor) o.visible = v; this.kesim.copy(kz); r.initTexture(t); return u;
  }
  /** Uyalarni almashtirish: boriladigan koʻrinish hozirgisiga aylanadi */
  almash(): void { this.uy.reverse(); for (const k of ['uRasm', 'uChuq', 'uMat', 'uVazn', 'uOraliq']) { const a = this.U[k + 0].value; this.U[k + 0].value = this.U[k + 1].value; this.U[k + 1].value = a; } }
  bosat(n: 0 | 1): void { Object.assign(this.uy[n], { joy: null, kalit: '', kuch: 0 }); }
  /** Uyadagi render hozir ekranda qancha koʻrinyapti, 0…1 (masofa bilan) */
  ogirlik(n: 0 | 1): number { return this.uy[n].joy ? (this.U['uVazn' + n].value as THREE.Vector4).x : 0; }
  /** Sheyderlarni oldindan yigʻish: brauzer ularni fonda tayyorlaydi, birinchi kadr qotib qolmaydi */
  async tayyorla(): Promise<void> { await this.r.compileAsync(this.s, this.kam); }

  private oraliq(h: Hol): [number, number] { return oraliq(h, this.o.R, h.uz ? 0 : this.o.H(h.p.x, -h.p.z)); }
  private kesimQoy(j: Joy | null, s: number): void { if (j?.kesim && s > 0) kesimTekis(j.kesim, s, this.o.kesimUzoq ?? 200, this.kesim); else this.kesim.set(new THREE.Vector3(0, 0, 1), 1e6); }
  olcham(eni: number, boyi: number): void { this.eni = eni; this.boyi = boyi; this.r.setSize(eni, boyi, false); }
  kadr(h: Qarash): Kadr { return kadr(h, this.eni, this.boyi); }

  chiz(h: Qarash, o: Chizish = {}): void {
    const K = this.kam, q = this.kadr(h), [a, z] = this.oraliq(h), { kesim = null, tun = 0, parda = 1, faol = [], quyosh = ODATIY, gardish = 0 } = o, kes = kesim?.s ?? 0; this.quyoshQoy(quyosh); (this.U.uQuyosh.value as THREE.Vector4).set(quyosh.x, quyosh.y, quyosh.z, gardish * silliq(-0.03, 0.01, quyosh.y));
    K.position.copy(h.p); K.rotation.set(h.pit + (h.dp ?? 0), h.yaw + (h.dy ?? 0), 0, 'YXZ'); K.updateMatrixWorld(true);
    K.projectionMatrix.makePerspective((q.cx - q.hw) * a, (q.cx + q.hw) * a, (q.cy + q.hh) * a, (q.cy - q.hh) * a, a, z); K.projectionMatrixInverse.copy(K.projectionMatrix).invert();
    // osmon yoʻnalishi: joylashuvsiz, faqat burilish — uzoqda ham aniq
    (this.osmon.material.uniforms.uTes.value as THREE.Matrix4).extractRotation(K.matrixWorld).multiply(new THREE.Matrix4().makePerspective(q.cx - q.hw, q.cx + q.hw, q.cy + q.hh, q.cy - q.hh, 1, 10).invert());
    const burildi = cheg((Math.abs(h.dy ?? 0) + Math.abs(h.dp ?? 0)) * 9, 0, 1);
    this.uy.forEach((u, n) => {
      const W = this.U['uVazn' + n].value as THREE.Vector4, j = u.joy; if (!j || u.kuch <= 0) { W.set(0, 0, 0, 0); return; }
      const m = j.akso ? (h.uz ? 100 * (j.akso.uz / h.uz - 1 / AKSO_UZOQ) : 1e3) : h.uz ? 1e3 : h.p.distanceTo(u.holat!.p), Y = j.akso ? 40 : j.yaqin;
      W.set(u.kuch * (1 - silliq(Y * 0.05, Y, m)), silliq(Y * 0.01, Y * 0.12, m), Math.max(burildi * 0.05, silliq(0, Y * 0.3, m) * 0.08), j.kesim ? 1 : 0);
    });
    for (const [id, l] of this.old) {
      const k = !faol.includes(id) ? 0 : id === 'kesimp' ? silliq(0.965, 1, kesim?.j.id === id ? kes : 0) : h.uz ? 0 : 1 - silliq(0.25, l.chet, h.p.distanceTo(l.p));
      for (const x of l.m) { const t = x.material as THREE.Material; x.visible = k > 0.01 && (!l.yashirin.includes(x) || this.U.uToza.value > 0); t.opacity = k; t.depthWrite = k > 0.6; }
    }
    this.kesimQoy(kesim?.j ?? null, kes); this.U.uKesim.value = kes; this.U.uTun.value = tun; this.U.uParda.value = parda >= 0.995 ? -1 : parda * this.eni * this.r.getPixelRatio();
    const past = !h.uz && h.p.y - this.o.H(h.p.x, -h.p.z) < 130; for (const x of this.chiziq) x.visible = past;
    this.r.render(this.s, K); this.oxirgi = [h, o];
  }

  /** Koʻrinish 16:9 da, alohida kanvasga. Ekrandagi kadr oʻzgarmaydi: oʻlcham va oxirgi holat joyiga qaytadi */
  private surat(j: Joy, eni: number, tun: number): HTMLCanvasElement {
    const r = this.r, pr = r.getPixelRatio(), e = this.eni, b = this.boyi, kuch = this.uy.map(u => u.kuch), eski = this.oxirgi, c = document.createElement('canvas');
    this.uy.forEach(u => { u.kuch = 0; }); r.setPixelRatio(1); this.olcham(eni, Math.round(eni / KADR));
    try { this.chiz(j.akso ? aksoHol(j, j.akso.uz * AKSO_UZOQ) : joyHol(j), { kesim: j.kesim ? { j, s: 1 } : null, faol: [j.id], tun }); c.width = this.eni; c.height = this.boyi; c.getContext('2d')!.drawImage(this.tuval, 0, 0); }
    finally { r.setPixelRatio(pr); this.olcham(e, b); this.uy.forEach((u, n) => { u.kuch = kuch[n]; }); if (eski) this.chiz(...eski); }
    return c;
  }
  /** Roʻyxatdagi kichik rasm */
  kichik(j: Joy, tun = 0): HTMLCanvasElement { return this.surat(j, 480, tun); }
  /**
   * Toza kadr: koʻrinishning oʻzi, rendersiz. Yer yuzalari oʻz aniq rangida, osmon va ufq tekis (scene/tozakadr bilan bir xil) —
   * tayyor render shu rasm ustiga chizilsa, model bilan aynan mos tushadi.
   */
  toza(j: Joy, eni = 1920): Promise<Blob> {
    const rang = (t: boolean): void => { this.U.uToza.value = +t; for (const y of this.yer) y.m.color.setHex(t ? y.toza : y.rang); }; let c: HTMLCanvasElement;
    rang(true); try { c = this.surat(j, eni, 0); } finally { rang(false); }
    if (this.oxirgi) this.chiz(...this.oxirgi);   // ekranga — yana taqdimot ranglarida
    return new Promise((ok, xato) => c.toBlob(x => (x ? ok(x) : xato(new Error('PNG'))), 'image/png'));
  }

  /** Ekrandagi nuqtadan (px) sahnaga nur; kes — bino kesimi ochiq boʻlsa, uning tekisligi */
  nur(x: number, y: number): { bosh: THREE.Vector3; yon: THREE.Vector3; kes?: THREE.Plane } {
    const bosh = this.kam.position.clone(); return { bosh, yon: new THREE.Vector3(x / this.eni * 2 - 1, 1 - y / this.boyi * 2, 0.5).unproject(this.kam).sub(bosh).normalize(), ...(this.U.uKesim.value > 0 ? { kes: this.kesim } : {}) };
  }
  /** Sahnadagi nuqta → ekran (px); kamera orqasida boʻlsa null */
  ekranda(v: THREE.Vector3): [number, number] | null { const c = v.clone().project(this.kam); return c.z > 1 || c.z < -1 ? null : [(c.x + 1) / 2 * this.eni, (1 - c.y) / 2 * this.boyi]; }

  /** Kamera yerning qaysi qismini koʻryapti: rejadagi koʻpburchak */
  iz(h: Qarash, chek = 85): XY[] {
    const q = this.kadr(h), e = new THREE.Euler(h.pit + (h.dp ?? 0), h.yaw + (h.dy ?? 0), 0, 'YXZ'), boy = h.p.y - (h.uz ? 0 : this.o.H(h.p.x, -h.p.z)), uz = boy > 45 ? 1e5 : chek, past: XY[] = [], uzoq: XY[] = [];
    for (let i = 0; i <= 8; i++) for (const [w, l] of [[-1, past], [1, uzoq]] as const) { const d = new THREE.Vector3(q.cx + (i / 4 - 1) * q.hw, q.cy + w * q.hh, -1).applyEuler(e).normalize(), g = Math.hypot(d.x, d.z) || 1e-6, t = Math.min(d.y < -1e-4 ? boy / -d.y : 1e9, uz / g); l.push([h.p.x + d.x * t, -(h.p.z + d.z * t)]); }
    return [...past, ...uzoq.reverse()];
  }

  /** Yopish: xotira va WebGL konteksti boʻshatiladi (Lab geometriyasi umumiy boʻlsa ham unga tegilmaydi) */
  yop(): void {
    this.s.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose(); });
    for (const k of [...this.rasmlar.keys()]) this.rasmUnut(k); for (const u of this.uy) { u.nishon.depthTexture?.dispose(); u.nishon.dispose(); } for (const x of this.tashlanadi) x.dispose();
    this.s.clear(); this.r.dispose(); this.r.forceContextLoss();
  }
}
