/**
 * Albom aksonometriyasi surati — «maket» (22.12, egasi: «aksonometriyada aniq, chiroyli koʻrinmayapti model; atrofdagi qora modellar ham
 * qoʻshilib qolgan; modelni yaxshiroq koʻrsatish kerak»). Sahnaning oʻzi chiziladi, faqat shu kadr uchun:
 *  1) kadrda faqat loyiha qoladi (binolar, koʻchalar, hovli, daraxtlar) — cheklov va elektr uzatish liniyalari, belgilar, yozuvlar,
 *     kesim va qizil chiziqlar yoʻq (oq roʻyxat: yangi turdagi obyekt qoʻshilsa ham albomga oʻzi tushib qolmaydi);
 *  2) uchastkadan tashqari hamma narsa kesiladi (oldin loyiha koʻchalarining qora boʻlaklari chiqib turardi); «loyiha va atrof»da — atrof och;
 *  3) ostida yupqa asos va uning soyasi — haqiqiy maketdek;
 *  4) yorugʻlik — quyosh doirasi va osmon gumbazidan navbat bilan, har oʻtishda kadr piksel ichida siljiydi: soya yumshoq, chekka tishsiz.
 *     Sekin qurilmada (vaqt byudjeti) — kichikroq rasm, bitta oʻtish: quyosh soyasi va tarqoq yorugʻlik.
 * Oʻtishlar boʻlak-boʻlak bajariladi (generator, har boʻlak ≈ 60 ms): orada brauzer javob beradi, sahifa qotmaydi.
 * Kamera, oʻlcham va natija ekran oynasiga bogʻliq emas (alohida kamera va chizish nishoni). Sahna holati keyin aynan qaytadi.
 */
import * as THREE from 'three';
import type { XY } from '../core/geo';
import type { HeightFn } from './context3d';
import { axoBasis, type AxoKadr } from '../core/axokadr';
import { SITE_CUT, withSiteFog, type SiteFogU } from './siteFade';
import { FOG } from './fog';

export interface MaketScene {
  R: THREE.WebGLRenderer; scene: THREE.Scene; world: THREE.Group; ctx: THREE.Group | null; far: THREE.Object3D[]; hide: THREE.Object3D[];
  ground: THREE.Mesh; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight | null; H: HeightFn; fog: SiteFogU;
  drape: (g: THREE.BufferGeometry, H: HeightFn, lift: number, maxEdge: number) => THREE.BufferGeometry;
}
export interface MaketOpts {
  /** rasm oʻlchami, px */ W: number; H: number;
  /** uchastka halqalari (mahalliy metr) */ site: XY[][];
  /** atrof (mavjud shahar) koʻrinsin — «loyiha va atrof» */ ctx?: boolean;
  /** buziladigan binolar izi koʻrinsin — «saqlanadi va buziladi» */ gone?: boolean;
  /** daraxt toji rangi; null — sahnadagi rang */ tree?: number | null;
  /** qirra chizigʻi rangi va kuchi; null — sahnadagi */ edge?: [number, number] | null;
  /** quyosh azimuti, gradus (core/axokadr quyoshAz) */ sunAz: number;
  /** bino devor va tomlarini oqqa yaqinlashtirish 0..1 (material rangi albomda ochroq, derazalar oʻqiladi) */ lift?: number;
  /** yer sathi (koʻcha, hovli, maydoncha) ranglarini oqqa yaqinlashtirish 0..1 — hajmlar ustun koʻrinsin */ soft?: number;
  /** vaqt byudjeti, ms (sukut 2600) */ ms?: number;
  /** sekin qurilmada ham rasm kichraytirilmasin (bosma sinov) */ full?: boolean;
}

type Lit = THREE.Material & { color?: THREE.Color; emissive?: THREE.Color; map?: THREE.Texture | null };
const mats = (o: THREE.Object3D): Lit[] => { const m = (o as THREE.Mesh).material as Lit | Lit[] | undefined; return !m ? [] : Array.isArray(m) ? m : [m]; };

/** Kadrda qoladigan loyiha obyektlari (qolgan hammasi — yashiriladi); gone — buziladigan binolar izi ham («saqlanadi va buziladi») */
export function isModel(o: THREE.Object3D, gone = false): boolean {
  const u = o.userData;
  if ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) return false;
  if (u.limit != null || u.joint != null || u.jointScheme != null || u.glab || u.entry != null || u.pvMark || u.ugPark || u.redLine || u.fireOpen) return false;
  if (u.bOwner != null) return true;                                                     // loyiha binolari
  if (u.cid != null) return !!u.kept || gone;                                            // mavjud binolar: saqlanadigani
  if (u.tree || u.canopy || u.playKit || u.sport || u.ramp || u.fence || u.existTrees) return true;
  if (!(o as THREE.Mesh).isMesh) return false;                                           // yongʻin yoʻli, parsel, bordyur va boshqa chiziqlar — yoʻq
  return u.part != null || u.yardOrder != null || u.block != null || !!u.corrBase || !!u.fireCross || (u.garage != null && !u.entry) || !!u.docks;
}

/** yoʻnalishlar: quyosh doirasi (± 2,4°) va osmon gumbazi (kosinus vaznli emas — devorlar ham yorisin) */
function lights(az: number, alt: number, nSun: number, nSky: number, sun: number, sky: number): { d: THREE.Vector3; I: number; w: number; sun: boolean }[] {
  const out: { d: THREE.Vector3; I: number; w: number; sun: boolean }[] = [], D = Math.PI / 180, T = sun + sky;
  const dir = (a: number, h: number) => new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
  for (let i = 0; i < nSun; i++) {
    const q = i * 2.399963, r = nSun > 1 ? 2.4 * Math.sqrt((i + 0.5) / nSun) : 0, h = (alt + r * Math.sin(q)) * D;
    const w = sun / T / nSun; out.push({ d: dir((az + r * Math.cos(q)) * D, h), I: sun * Math.PI / nSun / Math.sin(alt * D) / w, w, sun: true });
  }
  const zs = Array.from({ length: nSky }, (_, i) => 0.14 + 0.84 * (i + 0.5) / nSky), sz = zs.reduce((t, z) => t + z, 0);
  zs.forEach((z, i) => { const q = i * 2.399963 + 0.7, r = Math.sqrt(1 - z * z), w = sky / T / nSky; out.push({ d: new THREE.Vector3(r * Math.cos(q), z, r * Math.sin(q)), I: sky * Math.PI / sz / w, w, sun: false }); });
  return out;
}
/** piksel ichidagi siljish (Halton 2, 3) */
const halton = (i: number, b: number) => { let f = 1, r = 0; for (let k = i + 1; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b); } return r; };

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** oʻtishni yigʻindiga qoʻshish (vazni bilan) */
const ADD = 'uniform sampler2D t; uniform float w; varying vec2 vU; void main(){ gl_FragColor = vec4(texture2D(t, vU).rgb * w, 1.0); }';
/** yigʻindi (chiziqli) → sRGB, qatorlar tepadan pastga */
const OUT = 'uniform sampler2D t; varying vec2 vU; void main(){ vec3 c = clamp(texture2D(t, vec2(vU.x, 1.0 - vU.y)).rgb, 0.0, 1.0); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0); }';

/**
 * «loyiha va atrof»: mavjud shahar bir tusda — och iliq kulrang (loyiha oq va rangli hovlilar bilan ajraladi), daraxtlari xira.
 * Rangning yarmi yorugʻlikka bogʻliq emas: soyadagi devor ham och qoladi (egasi: «atrofdagi qora modellar»).
 */
const ATROF: Record<string, number> = { binolar: 0xeeeae3, tomlar: 0xf4f1ec, 'bino qirralari': 0xcbc6bc, daraxtlar: 0xdde4d6, 'shablon daraxtlari': 0xdde4d6 };

/** Surat: JPEG dataURL. Sahna uslubi (setShotStyle) oldindan oʻrnatilgan boʻladi */
export function* maketGen(S: MaketScene, K: AxoKadr, o: MaketOpts): Generator<void, string> {
  const { R, scene, sun, hemi } = S, undo: (() => void)[] = [], tmp: THREE.Object3D[] = [];
  const maxT = Math.min(R.capabilities.maxTextureSize, 4096), kS = Math.min(1, maxT / Math.max(o.W, o.H));
  let W = Math.round(o.W * kS), H = Math.round(o.H * kS);
  const hide = (x: THREE.Object3D) => { const v = x.visible; if (!v) return; x.visible = false; undo.push(() => { x.visible = v; }); };
  const setC = (c: THREE.Color, h: number) => { const v = c.getHex(); c.setHex(h); undo.push(() => { c.setHex(v); }); };
  const seen = new Set<THREE.Material>();
  const add = (m: THREE.Mesh) => { scene.add(m); tmp.push(m); return m; };
  const rtOld = R.getRenderTarget(), clearOld = R.getClearColor(new THREE.Color()), alphaOld = R.getClearAlpha(), autoOld = R.autoClear, clipOld = R.clippingPlanes;
  let rtA: THREE.WebGLRenderTarget | null = null, rtS: THREE.WebGLRenderTarget | null = null, rtO: THREE.WebGLRenderTarget | null = null;
  const own: { dispose(): void }[] = [];
  try {
    /* 1) faqat loyiha */
    for (const x of S.world.children) if (!isModel(x, o.gone)) hide(x);
    for (const x of S.hide) hide(x);
    if (!o.ctx) { if (S.ctx) hide(S.ctx); S.far.forEach(hide); hide(S.ground); }
    for (const x of scene.children) if (x !== S.world && x !== S.ctx && x !== S.ground && !S.far.includes(x) && ((x as THREE.Mesh).isMesh || (x as THREE.Line).isLine || (x as THREE.Points).isPoints || (x as THREE.Sprite).isSprite || (x as THREE.Group).isGroup)) hide(x);
    { const b = scene.background; scene.background = new THREE.Color(0xffffff); undo.push(() => { scene.background = b; }); }
    /* 2) uchastkadan tashqarisi */
    { const v = SITE_CUT.value; SITE_CUT.value = o.ctx ? 0 : 1; undo.push(() => { SITE_CUT.value = v; }); }
    { const f = S.fog.sfgM.value.w, c = S.fog.sfgC.value.getHex(); S.fog.sfgM.value.w = o.ctx && S.fog.sfgM.value.z > 1 ? 0.9 : 0; S.fog.sfgC.value.setHex(0xffffff); undo.push(() => { S.fog.sfgM.value.w = f; S.fog.sfgC.value.setHex(c); }); }
    { const k = S.fog.sfgK.value, x = k.x, y = k.y; k.set(FOG.far, 0); undo.push(() => { k.set(x, y); }); }   // albom surati siljitkichga bogʻliq emas
    /* 3) ranglar: daraxt — ochroq, soyasi yumshoq; qirralar — ingichka kulrang */
    for (const x of S.world.children) {
      if (!x.visible) continue;
      if (x.userData.tree === 'crown' && o.tree != null) {
        const im = x as THREE.InstancedMesh;
        if (im.instanceColor) { const ic = im.instanceColor; im.instanceColor = null; mats(x).forEach(m => { m.needsUpdate = true; }); undo.push(() => { im.instanceColor = ic; mats(x).forEach(m => { m.needsUpdate = true; }); }); }
        for (const m of mats(x)) if (!seen.has(m)) { seen.add(m); const c = new THREE.Color(o.tree); if (m.color) setC(m.color, c.clone().multiplyScalar(0.72).getHex()); if (m.emissive) setC(m.emissive, c.clone().multiplyScalar(0.3).getHex()); }
      } else if (x.userData.tree === 'trunk') { for (const m of mats(x)) if (m.color && !seen.has(m)) { seen.add(m); setC(m.color, 0xbdb5a6); } }
      else if (o.soft && x.userData.bOwner == null && x.userData.cid == null) x.traverse(y => { for (const m of mats(y)) if (m.color && !seen.has(m) && !m.map) { seen.add(m); setC(m.color, m.color.clone().lerp(new THREE.Color(0xffffff), o.soft!).getHex()); } });
      else if (o.lift && x.userData.bOwner != null && !(x as THREE.LineSegments).isLineSegments) x.traverse(y => { for (const m of mats(y)) if (m.color && !seen.has(m)) { seen.add(m); setC(m.color, m.color.clone().lerp(new THREE.Color(0xffffff), o.lift!).getHex()); } });
      else if (o.edge && (x as THREE.LineSegments).isLineSegments && x.userData.bOwner != null) for (const m of mats(x)) if (m.color && !seen.has(m)) { seen.add(m); setC(m.color, o.edge[0]); const p = m.opacity; m.opacity = o.edge[1]; undo.push(() => { m.opacity = p; }); }
    }
    if (o.ctx) S.ctx?.children.forEach(x => { const c = ATROF[x.name]; if (c == null || !x.visible) return;
      const im = x as THREE.InstancedMesh; if (im.isInstancedMesh && im.instanceColor) { const ic = im.instanceColor; im.instanceColor = null; mats(x).forEach(m => { m.needsUpdate = true; }); undo.push(() => { im.instanceColor = ic; mats(x).forEach(m => { m.needsUpdate = true; }); }); }
      for (const m of mats(x)) if (m.color && !seen.has(m)) { seen.add(m); if (!m.emissive) { setC(m.color, c); continue; } const h = new THREE.Color(c).multiplyScalar(0.5).getHex(); setC(m.color, h); setC(m.emissive, h); } });
    // binolar bir-biriga ham soya tashlaydi (sahnada tezlik uchun oʻchiq)
    const recv = (x: THREE.Object3D) => { const m = x as THREE.Mesh; if (m.isMesh && m.castShadow && !m.receiveShadow) { m.receiveShadow = true; undo.push(() => { m.receiveShadow = false; }); } };
    S.world.traverse(recv); if (o.ctx) S.ctx?.traverse(recv);
    /* 4) soya ushlagich va asos */
    const pts = o.site.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), size = Math.max(x1 - x0, y1 - y0), zs = pts.map(p => S.H(p[0], p[1])), zMin = Math.min(...zs);
    const flat = Math.max(...zs) - zMin < 0.05, edge = flat ? 1e9 : 8;
    const shape = () => { const sh = new THREE.Shape(o.site[0].map(p => new THREE.Vector2(p[0], p[1]))); o.site.slice(1).forEach(r => sh.holes.push(new THREE.Path(r.map(p => new THREE.Vector2(p[0], p[1]))))); return new THREE.ShapeGeometry(sh); };
    const shadowM = (op: number) => { const m = new THREE.ShadowMaterial({ opacity: op, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }); own.push(m); return m; };
    const catchers: THREE.ShadowMaterial[] = [];
    let table: THREE.ShadowMaterial | null = null;
    if (o.ctx) {
      const r = size * 1.6, g = S.drape(new THREE.PlaneGeometry(2 * r, 2 * r, 1, 1).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), S.H, 0.9, flat ? 1e9 : 14), m = add(new THREE.Mesh(g, shadowM(0.5)));
      m.receiveShadow = true; m.renderOrder = 20; own.push(g); withSiteFog(m.material as THREE.Material, S.fog); catchers.push(m.material as THREE.ShadowMaterial);   // uzoqda soya ham soʻnadi — uysiz «chiziqchalar» qolmaydi
      // uchastka ichida atrof xaritasi (eski hovuz, yoʻl) loyiha qatlamlari orasidan koʻrinmasin
      const gb = S.drape(shape(), S.H, 0.05, edge), mb = new THREE.MeshBasicMaterial({ color: 0xf3f2ee, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }); add(new THREE.Mesh(gb, mb)).renderOrder = 5; own.push(gb, mb);
    } else {
      const th = Math.min(14, Math.max(1.2, size * 0.011)), zb = zMin - th;
      const gc = S.drape(shape(), S.H, 0.4, edge), mc = add(new THREE.Mesh(gc, shadowM(0.5))); mc.receiveShadow = true; mc.renderOrder = 20; own.push(gc); catchers.push(mc.material as THREE.ShadowMaterial);
      // asos usti (loyiha qatlamlari orasidan fon koʻrinmasin) va yon devori
      const gt = S.drape(shape(), S.H, -0.12, edge), mt = new THREE.MeshBasicMaterial({ color: 0xf3f2ee, side: THREE.DoubleSide }); const top = add(new THREE.Mesh(gt, mt)); top.castShadow = true; own.push(gt, mt);
      const v: number[] = [];
      for (const r of o.site) r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], n = flat ? 1 : Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
        for (let k = 0; k < n; k++) { const p: XY = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q: XY = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n], zp = S.H(p[0], p[1]) + 0.05, zq = S.H(q[0], q[1]) + 0.05;
          v.push(p[0], zp, -p[1], p[0], zb, -p[1], q[0], zq, -q[1], q[0], zq, -q[1], p[0], zb, -p[1], q[0], zb, -q[1]); }
      });
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gs.computeVertexNormals();
      const ms = new THREE.MeshLambertMaterial({ color: 0xece9e2, side: THREE.DoubleSide }), side = add(new THREE.Mesh(gs, ms)); side.castShadow = true; own.push(gs, ms);
      // stol usti: asosning yumshoq soyasi
      const r = size * 1.5, gp = new THREE.PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, zb, -(y0 + y1) / 2), mp = add(new THREE.Mesh(gp, shadowM(0.42))); mp.receiveShadow = true; mp.renderOrder = -5; own.push(gp); table = mp.material as THREE.ShadowMaterial; catchers.push(table);
    }
    /* 5) kamera */
    const B = axoBasis(K.az, K.tilt), v3 = (p: readonly [number, number, number]) => new THREE.Vector3(p[0], p[2], -p[1]), t = v3(K.c);
    const cam = new THREE.OrthographicCamera(-K.w / 2, K.w / 2, K.h / 2, -K.h / 2, 1, 12000); cam.position.copy(t).add(v3(B.d).multiplyScalar(5000)); cam.up.set(0, 1, 0); cam.lookAt(t); cam.updateMatrixWorld(true);
    /* 6) yorugʻlik: quyosh, osmon va yerdan qaytgan yorugʻlik (yarimshar chirogʻining pastki rangi — soyadagi devor kulrang boʻlib qolmaydi) */
    const aS = o.sunAz, alt = 44;
    if (hemi) { setC(hemi.color, 0x000000); setC(hemi.groundColor, 0xfff9f0); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, C = sun.shadow.camera;
    const keep = { p: sun.position.clone(), I: sun.intensity, t: sun.target.position.clone(), c: [C.left, C.right, C.top, C.bottom, C.near, C.far], b: sun.shadow.bias, nb: sun.shadow.normalBias, m: sun.shadow.mapSize.x, r: sun.shadow.radius, h: hemi?.intensity ?? 0, au: R.shadowMap.autoUpdate };
    undo.push(() => {
      sun.position.copy(keep.p); sun.intensity = keep.I; sun.target.position.copy(keep.t); sun.target.updateMatrixWorld(); [C.left, C.right, C.top, C.bottom, C.near, C.far] = keep.c; C.updateProjectionMatrix();
      sun.shadow.bias = keep.b; sun.shadow.normalBias = keep.nb; sun.shadow.radius = keep.r; if (hemi) hemi.intensity = keep.h; R.shadowMap.autoUpdate = keep.au;
      if (sun.shadow.mapSize.x !== keep.m) { sun.shadow.mapSize.setScalar(keep.m); sun.shadow.map?.dispose(); (sun.shadow as { map: unknown }).map = null; } R.shadowMap.needsUpdate = true;
    });
    // soya kamerasi: kadrda koʻrinadigan joy (yirik koʻrinishda — faqat boʻlak va atrofi), xarita aniqligi shunga yetadi
    const gd = K.h / Math.sin(K.tilt * Math.PI / 180), rad = Math.min(Math.hypot(x1 - x0, y1 - y0) / 2 * (o.ctx ? 1.5 : 1.04), Math.hypot(K.w, gd) / 2 + 60), whole = rad >= Math.hypot(x1 - x0, y1 - y0) / 2;
    sun.target.position.set(whole ? cx : K.c[0], zMin, -(whole ? cy : K.c[1])); sun.target.updateMatrixWorld();
    C.left = C.bottom = -rad; C.right = C.top = rad; C.near = 50; C.far = 5000; C.updateProjectionMatrix();
    const mapN = Math.min(4096, R.capabilities.maxTextureSize); if (sun.shadow.mapSize.x !== mapN) { sun.shadow.mapSize.setScalar(mapN); sun.shadow.map?.dispose(); (sun.shadow as { map: unknown }).map = null; }
    const texel = 2 * rad / mapN; sun.shadow.bias = -0.35 / 4950; sun.shadow.normalBias = Math.max(0.12, texel * 1.1);
    const place = (d: THREE.Vector3) => { sun.position.copy(d).multiplyScalar(2500).add(sun.target.position); sun.updateMatrixWorld(); R.shadowMap.needsUpdate = true; };
    /* 7) chizish */
    R.clippingPlanes = []; R.shadowMap.autoUpdate = false;
    const half = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'), type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const fs = new THREE.Scene(), fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qg = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(qg); quad.frustumCulled = false; fs.add(quad); own.push(qg);
    const SUN = 0.5, SKY = 0.58, BOUNCE = 0.17, budget = o.ms ?? 2600, px = new Uint8Array(4);
    let src: THREE.Texture | null = null;
    // 1 × 1 nishonga chizib oʻqish — GPU ishini haqiqatan kutish (vaqt oʻlchovi aniq boʻlsin, navbat toʻlib ketmasin)
    const outM = new THREE.ShaderMaterial({ uniforms: { t: { value: null as THREE.Texture | null } }, vertexShader: VS, fragmentShader: OUT, depthTest: false, depthWrite: false }); own.push(outM);
    const rt1 = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); own.push(rt1);
    const wait = (t: THREE.Texture) => { outM.uniforms.t.value = t; quad.material = outM; R.autoClear = true; R.setRenderTarget(rt1); R.render(fs, fc); R.readRenderTargetPixels(rt1, 0, 0, 1, 1, px); };
    const probe = lights(aS, alt, 1, 1, SUN, SKY)[0];
    /** bitta oʻtish vaqti (ms): birinchisi shaderlarni tayyorlaydi, ikkinchisi oʻlchanadi */
    const measure = (w: number, h: number): number => {
      const rt = new THREE.WebGLRenderTarget(w, h, { type }); let t = 0;
      place(probe.d); sun.intensity = probe.I; R.autoClear = true;
      for (let i = 0; i < 2; i++) { const t0 = performance.now(); R.shadowMap.needsUpdate = true; R.setRenderTarget(rt); R.render(scene, cam); wait(rt.texture); t = performance.now() - t0; if (t > 900) break; }
      rt.dispose(); return Math.max(1, t);
    };
    const m1 = measure(Math.round(W / 3), Math.round(H / 3)); yield;
    // juda sekin qurilma (videokartasiz): rasm kichikroq — aks holda bitta rasm uchun 5–10 s ketardi
    if (m1 > 220 && !o.full) { const k = Math.min(1, 1700 / W); W = Math.round(W * k); H = Math.round(H * k); }
    if (half) {
      rtA = new THREE.WebGLRenderTarget(W, H, { type }); rtS = new THREE.WebGLRenderTarget(W, H, { type, depthBuffer: false });
      const A = rtA, S2 = rtS;
      const addM = new THREE.ShaderMaterial({ uniforms: { t: { value: A.texture }, w: { value: 1 } }, vertexShader: VS, fragmentShader: ADD, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true }); own.push(addM);
      if (hemi) hemi.intensity = BOUNCE * 2 * Math.PI;   // devorga yarmi tushadi
      const pass = (q: ReturnType<typeof lights>[number], i: number) => {
        place(q.d); sun.intensity = q.I; catchers.forEach(m => { m.opacity = q.sun ? 0.62 : m === table && q.d.y < 0.8 ? 0 : 0.4; });   // stolga faqat tik tushgan osmon soyasi: qiya izlar oq qogʻozda dogʻ boʻlib qolardi
        cam.setViewOffset(W, H, halton(i, 2) - 0.5, halton(i, 3) - 0.5, W, H);
        R.autoClear = true; R.setRenderTarget(A); R.render(scene, cam);
        addM.uniforms.w.value = q.w; quad.material = addM; R.autoClear = false; R.setRenderTarget(S2); R.render(fs, fc);
      };
      const clear = () => { R.setRenderTarget(S2); R.setClearColor(0x000000, 0); R.clear(); };
      // sinov oʻtishi: oʻtishlar soni vaqt byudjetidan tanlanadi (shu oʻtish hisobga kirmaydi)
      clear(); const T0 = performance.now(); pass(probe, 0); wait(S2.texture); const dt = Math.max(1, performance.now() - T0), n = Math.floor(budget / dt);
      if (n >= 10) {
        const [a, b] = n >= 56 ? [14, 42] : n >= 28 ? [9, 19] : n >= 18 ? [6, 12] : [4, 6], L = lights(aS, alt, a, b, SUN, SKY), step = Math.max(1, Math.floor(60 / dt));
        clear();
        for (let i = 0; i < L.length; i++) { pass(L[i], i); if ((i + 1) % step === 0) { wait(S2.texture); yield; } }
        src = S2.texture;
      }
      cam.clearViewOffset();
    }
    if (!src) {   // bitta oʻtish: tekislash — MSAA, tarqoq yorugʻlik — yarimshar
      yield;
      rtA?.dispose(); rtA = new THREE.WebGLRenderTarget(W, H, { type, samples: 4 });
      const q = lights(aS, alt, 1, 0, SUN, 0)[0]; place(q.d); sun.intensity = SUN * Math.PI / Math.sin(alt * Math.PI / 180); if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0xd6d0c6); hemi.intensity = SKY * Math.PI; } catchers.forEach(m => { m.opacity = m === table ? 0.2 : 0.3; });
      R.autoClear = true; R.setRenderTarget(rtA); R.render(scene, cam); src = rtA.texture;
    }
    /* 8) sRGB ga oʻtkazish va oʻqish (qator tepadan pastga) */
    rtO = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    outM.uniforms.t.value = src; quad.material = outM; R.autoClear = true; R.setRenderTarget(rtO); R.render(fs, fc); yield;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g2 = cv.getContext('2d')!, im = g2.createImageData(W, H);
    R.readRenderTargetPixels(rtO, 0, 0, W, H, im.data as unknown as Uint8Array); g2.putImageData(im, 0, 0);
    return cv.toDataURL('image/jpeg', 0.92);
  } finally {
    R.setRenderTarget(rtOld); R.setClearColor(clearOld, alphaOld); R.autoClear = autoOld; R.clippingPlanes = clipOld;
    tmp.forEach(m => scene.remove(m));
    for (let i = undo.length - 1; i >= 0; i--) undo[i]();
    own.forEach(d => d.dispose()); rtA?.dispose(); rtS?.dispose(); rtO?.dispose();
  }
}
