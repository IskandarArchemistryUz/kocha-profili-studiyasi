/**
 * Narsalar konturi: har mashina, odam va mebel alohida raqamli rangda koʻrinmas kadrga chiziladi, soʻng raqam almashgan joyga chiziq tortiladi.
 * Chiziq qalinligi ekranda doimiy — uzoqdan ham, yaqindan ham bir xil koʻrinadi (egasi, 25.12: «konturi koʻrinarliroq boʻlsin»).
 */
import * as THREE from 'three';

interface Juft { a: THREE.Object3D; b: THREE.Mesh }
export interface Kontur { scene: THREE.Scene; juft: Juft[]; mats: THREE.Material[] }
const YASSI = new Set(['yuk', 'taksibelgi', 'panjara']);   // yerdagi belgilar — kontursiz
const QATOR = new Set(['shpalera']);   // boʻlaklari bitta narsa boʻlib koʻrinadi

export function konturQur(asl: THREE.Scene): Kontur {
  const scene = new THREE.Scene(), juft: Juft[] = [], mats: THREE.Material[] = []; scene.matrixWorldAutoUpdate = false; scene.background = new THREE.Color(0, 0, 0);
  const mk = (n: number): THREE.Material => { const m = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }); m.color.setRGB((n & 255) / 255, (n >> 8) / 255, 0); mats.push(m); return m; }, yer = mk(0), barg = mk(0), birga = new Map<string, THREE.Material>(); (barg as THREE.MeshBasicMaterial).color.setRGB(0, 0, 1); let id = 0;
  asl.updateMatrixWorld(true);
  const yur = (o: THREE.Object3D, m: THREE.Material): void => {
    const u = o.userData; if ((u.mebel && !YASSI.has(u.mebel as string)) || u.odam || u.transport) { const k = QATOR.has(u.mebel as string) ? String(u.mebel) : ''; m = birga.get(k) ?? mk(++id); if (k) birga.set(k, m); } else if (u.daraxt) m = barg;
    const e = o as THREE.Mesh, em = e.isMesh ? e.material as THREE.Material : null;
    if (em && em.colorWrite && o.name !== 'shaffof') { const b = new THREE.Mesh(e.geometry, m); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; b.matrixWorld.copy(o.matrixWorld); b.userData.narsa = m !== yer && m !== barg; scene.add(b); juft.push({ a: o, b }); }
    o.children.forEach(c => yur(c, m));
  };
  yur(asl, yer); return { scene, juft, mats };
}
const kv = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, c: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform vec3 c;
    // chiziq narsaning tashqarisiga tushadi (oʻzi toʻsilib qolmaydi); daraxt chetida chizilmaydi
    float n(vec4 q){ return q.r * 255. + q.g * 65280.; }
    void main(){ vec4 a = texture2D(t, u); if (a.b > .5) discard; float k = 0.; for (int i = 0; i < 12; i++) { float w = float(i) * .5236; vec4 b = texture2D(t, u + vec2(cos(w), sin(w)) * d); if (b.b < .5) k += step(n(a) + .5, n(b)); } if (k < .5) discard; gl_FragColor = vec4(c, min(1., k / 3.) * .92); }`,
})), kvS = new THREE.Scene(), kvC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); kv.frustumCulled = false; kvS.add(kv);
const nish = new WeakMap<THREE.WebGLRenderer, THREE.WebGLRenderTarget>();

/** Asosiy kadr ustiga konturni chizadi. px — chiziq qalinligi, ekran nuqtasida */
export function konturChiz(r: THREE.WebGLRenderer, K: Kontur, cam: THREE.Camera, rang: string, px = 1.2, /** shu masofadan narida chizilmaydi (koʻz balandligidan), m */ uzoq = 0): void {
  const s = r.getDrawingBufferSize(new THREE.Vector2()); let t = nish.get(r); if (!t) { t = new THREE.WebGLRenderTarget(s.x, s.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); nish.set(r, t); } if (t.width !== s.x || t.height !== s.y) t.setSize(s.x, s.y);
  for (const j of K.juft) {
    j.b.matrixWorld.copy(j.a.matrixWorld); if (!uzoq) continue;
    const m = j.b.matrixWorld.elements; let k = !j.b.userData.narsa || Math.hypot(m[12] - cam.position.x, m[14] - cam.position.z) < uzoq; for (let o: THREE.Object3D | null = j.a; k && o; o = o.parent) k = o.visible; j.b.visible = k;
  }
  const sh = r.shadowMap.enabled, ac = r.autoClear; r.shadowMap.enabled = false; r.setRenderTarget(t); r.render(K.scene, cam); r.setRenderTarget(null);
  const u = (kv.material as THREE.ShaderMaterial).uniforms, p = px * r.getPixelRatio(); u.t.value = t.texture; u.d.value.set(p / s.x, p / s.y); u.c.value.set(rang).convertLinearToSRGB();
  r.autoClear = false; r.render(kvS, kvC); r.autoClear = ac; r.shadowMap.enabled = sh;
}
export function konturYop(K: Kontur): void { K.mats.forEach(m => m.dispose()); }
