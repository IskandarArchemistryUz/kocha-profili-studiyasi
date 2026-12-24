/**
 * 22.12 (egasi): «toza kadr» — Renderga ketadigan rasmda chizma belgilari yoʻq, har yuza turi oʻz aniq rangida.
 * Sabab: model cheklov shtrixini parkovka deb, deyarli oq trotuarni yoʻl deb oʻqirdi. Sahna oʻzgarmaydi: hammasi kadrdan keyin qaytadi.
 * Yashirish — `layers` orqali (visible ni yorliq va LOD kodi kadr ichida qayta yoqadi).
 */
import * as THREE from 'three';
import { TOZA } from '../core/pasport';
import { ATROF, YUZA, yuzaNusxa, type Yuza } from './tozayuza';

/** Kadrdagi osmon: oq fon emas — model ufqni aniq koʻrsin */
export const OSMON = 0xbcd6ec;

type U = Record<string, unknown>;
/** Chizma belgisi (qurilmaydigan narsa): cheklov, chegara, kesim, yozuv, strelka… ELU tayanch va simlari — haqiqiy obyekt, qoladi */
export function belgi(u: U, kirish = false): boolean {
  if (u.limit) return !(u.poles || u.sim);
  if (u.entries) return !(kirish && u.entries === 'podyezd');   // «Kirish detali» kadri tavsifi podyezd belgisiga tayanadi
  return !!(u.siteLine || u.parcelLine || u.redLine || u.prodSzz || u.joint || u.fireLane || u.fireOpen || u.glab || u.playEdge || u.selLine || u.ugPark || u.isoGhost || u.sec || u.cut);
}
/** Yer yuzasining turi (userData dan, rangdan emas — hamma sahna uslubida ishlaydi) */
export function yuzaTuri(u: U): string | null {
  if (typeof u.part === 'string') return u.part === 'chiziq' ? null : u.part in TOZA ? u.part : u.part === 'ajratuvchi' ? 'yashil' : null;
  if (u.fireCross) return 'yongin';
  if (u.block != null) return 'yashil';
  const o = u.yardOrder as number | undefined; if (o == null) return null;
  if (o === 1 || o === 3) return 'trotuar';
  if (o === 2 || o === 3.6) return 'yashil';
  if (o === 3.5) return 'yongin';
  if (o === 4) return ({ bolalar: 'bolalar', sport: 'sport', xojalik: 'xojalik', kattalar: 'dam', tajriba: 'dam' } as Record<string, string>)[u.yardKind as string] ?? null;
  return null;
}

const daraxtToj = (o: THREE.Object3D): boolean => o.userData.tree === 'crown' || o.name === 'daraxtlar' || o.name === 'shablon daraxtlari';

/**
 * 24.12 (egasi: «daraxtlar dumaloq, multfilm»): kadr paytidagi toj — silliq shar emas, bir necha shoxga boʻlingan mayda barglar. Model kadrdagi
 * shaklni aynan koʻchiradi, soʻzning oʻzi yetmaydi; notekis, lekin yaxlit sirt ham yaramaydi: qirralari gʻijimlangan qogʻozdek chiqadi.
 * Oʻlchami sharniki bilan teng (radius ≈ 1). Barg normali tashqariga: soya yumshoq. Umumiy, boʻshatilmaydi.
 */
const tojlar3: (THREE.BufferGeometry | undefined)[] = [];
/** Uch xil shakl: keng yoyilgan (chinor), choʻziq (qayragʻoch), bir yonga ogʻgan siyrak (zarang). Har shox: x, y, z, radius */
const SHOX = [
  [[0, 0.32, 0, 0.5], [0.5, 0.08, 0.16, 0.44], [-0.46, 0.14, 0.3, 0.42], [0.1, -0.02, -0.54, 0.42], [-0.42, -0.16, -0.32, 0.38], [0.22, -0.18, 0.52, 0.38], [0.52, -0.1, -0.36, 0.34], [-0.1, 0.5, 0.2, 0.34]],
  [[0.04, 0.62, 0, 0.36], [0.26, 0.24, 0.14, 0.42], [-0.26, 0.3, -0.12, 0.42], [0.06, -0.06, 0.36, 0.42], [-0.14, -0.16, -0.36, 0.42], [0.36, -0.3, -0.14, 0.38], [-0.38, -0.34, 0.16, 0.36], [0, -0.52, 0.02, 0.38]],
  [[-0.12, 0.42, 0.1, 0.42], [0.36, 0.26, -0.16, 0.4], [0.62, -0.08, 0.1, 0.34], [-0.52, 0.02, -0.08, 0.38], [-0.2, -0.12, 0.5, 0.4], [0.16, -0.14, -0.5, 0.38], [0.26, -0.26, 0.36, 0.34], [-0.44, -0.24, -0.42, 0.3]],
], BARG = 95;
export function bargToj(tur = 0): THREE.BufferGeometry {
  if (tojlar3[tur]) return tojlar3[tur];
  let h = 7 + tur * 101; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], d = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const yon = (v: THREE.Vector3) => v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
  for (const [x, y, z, r] of SHOX[tur]) {
    const sh = 0.9 + 0.2 * rnd();
    for (let i = 0; i < BARG; i++) {
      yon(d); c.set(x, y, z).addScaledVector(d, r * (0.66 + 0.44 * rnd())); n.copy(c).normalize().add(d).normalize();
      yon(e1); e2.crossVectors(e1, yon(d)).normalize(); const o = 0.07 + 0.07 * rnd(), t = sh * (0.72 + 0.4 * rnd()) * (0.86 + 0.2 * THREE.MathUtils.clamp(c.y + 0.4, 0, 1)), iliq = 0.94 + 0.16 * rnd();
      const A = c.clone().addScaledVector(e1, o), B = c.clone().addScaledVector(e1, -0.5 * o).addScaledVector(e2, 0.87 * o), C = c.clone().addScaledVector(e1, -0.5 * o).addScaledVector(e2, -0.87 * o);
      for (const v of [A, B, C, A, C, B]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(t * iliq, t, t * 0.9); }   // ikki tomoni ham, normal bir xil
    }
    // ichki oʻzak toʻqroq: barglar orasidan narigi tomon butunlay koʻrinib qolmasin, oraliq esa soya boʻlib tursin
    const g = new THREE.IcosahedronGeometry(r * 0.68, 1), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(0.5, 0.55, 0.5); } g.dispose();
  }
  const toj = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]] as const) toj.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  toj.userData.cache = true; return (tojlar3[tur] = toj);
}
/** Tabiiy barg tuslari: sahnadagi och yashil belgi rangi oʻrniga. Yashil boʻlmagan (gullagan, qizgʻish) daraxt oʻz rangida qoladi */
const BARG_RANG = [0x5d7538, 0x6f8543, 0x4d6732, 0x7b8a48, 0x59703f, 0x667a36].map(c => new THREE.Color(c));
/**
 * Shar tojning kadr uchun nusxasi: har daraxt oʻz burchagida va biroz boshqa enda. Asl toj qatlam (layers) bilan yashiriladi, geometriyasi
 * almashtirilmaydi: LOD kodi (setTreeLod, syncWorldTreeLod) uni kadr ichida qaytarib qoʻyadi.
 */
function tojNusxa(im: THREE.InstancedMesh): THREE.InstancedMesh[] {
  const asl = im.material as THREE.MeshLambertMaterial, mat = new THREE.MeshLambertMaterial({ vertexColors: true });   // sahna tumanisiz: uzoqdagi daraxt oqarib ketmasin
  const qator: number[][] = [[], [], []]; for (let i = 0; i < im.count; i++) qator[(i * 7 + (i >> 2)) % 3].push(i);
  const m = new THREE.Matrix4(), b = new THREE.Matrix4(), s = new THREE.Matrix4(), c = new THREE.Color(), c0 = new THREE.Color();
  return qator.flatMap((q, tur) => {
    if (!q.length) return [];
    const n = new THREE.InstancedMesh(bargToj(tur), mat, q.length);
    q.forEach((i, k) => {
      im.getMatrixAt(i, m); const a = 0.8 + ((i * 29) % 11) / 27, en = 0.92 + ((i * 13) % 7) / 44;
      n.setMatrixAt(k, m.multiply(b.makeRotationY((i * 2.399) % (2 * Math.PI))).multiply(s.makeScale(a * en, a * (0.92 + ((i * 17) % 10) / 60), a * (2 - en))));
      c0.copy(asl.color ?? BARG_RANG[0]); if (im.instanceColor) { im.getColorAt(i, c); c0.multiply(c); }
      if (c0.g >= c0.r && c0.g >= c0.b) c0.copy(BARG_RANG[(i * 5 + (i >> 3)) % BARG_RANG.length]).multiplyScalar(0.88 + ((i * 37) % 13) / 50);
      n.setColorAt(k, c0);
    });
    n.name = 'kadr toji'; n.castShadow = true; n.receiveShadow = im.receiveShadow; n.renderOrder = im.renderOrder; n.frustumCulled = false;
    n.position.copy(im.position); n.quaternion.copy(im.quaternion); n.scale.copy(im.scale);
    return [n];
  });
}

/**
 * Atrofdagi binolar kadrda oq quti emas: devorida oddiy deraza toʻri (qavat 3 m, qadam 3,2 m), har bino oʻz suvoq rangida, tomi kulrang.
 * Oʻlchami oʻzgarmaydi. Sabab: oq qutini model baʼzan oq qutiligicha qoldiradi — matnning oʻzi yetmadi (qush parvozi sinovi, 24.12).
 */
export function atrofMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute int fid;\nvarying vec3 vAP;\nvarying vec3 vAN;\nvarying float vAF;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAP = (modelMatrix * vec4(position, 1.0)).xyz; vAN = normal; vAF = float(abs(fid) % 997);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAP;\nvarying vec3 vAN;\nvarying float vAF;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float aK = fract(floor(vAF + 0.5) * 0.61803);
  vec3 aD = aK < 0.3 ? vec3(0.80, 0.73, 0.62) : aK < 0.55 ? vec3(0.72, 0.68, 0.62) : aK < 0.8 ? vec3(0.84, 0.80, 0.72) : vec3(0.68, 0.50, 0.40);
  if (abs(vAN.y) > 0.5) { vec2 aR = floor(vAP.xz / 1.7); diffuseColor.rgb = (aK < 0.5 ? vec3(0.42, 0.41, 0.40) : vec3(0.52, 0.49, 0.45)) * (0.9 + 0.2 * fract(sin(dot(aR, vec2(12.9898, 78.233))) * 43758.5453)); }
  else {
    float aU = fract(dot(vAP.xz, normalize(vec2(-vAN.z, vAN.x))) / 3.2), aV = fract(vAP.y / 3.0);
    float aW = step(0.27, aU) * step(aU, 0.73) * step(0.3, aV) * step(aV, 0.8);
    diffuseColor.rgb = mix(aD, vec3(0.20, 0.24, 0.29), aW);
  }`);
  };
  m.customProgramCacheKey = () => 'atrof-kadr';
  return m;
}

/** Kadrda maket koʻrinishida qoladigan narsa (shar daraxt, derazasiz qoʻshni bino): pasport modelga uning asl maʼnosini aytadi */
export function maketBelgisi(o: THREE.Object3D): 'daraxt' | 'atrof' | null {
  const n = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : (o as THREE.Mesh).geometry?.attributes.position?.count ?? 0;
  if (!n) return null;
  return daraxtToj(o) ? 'daraxt' : o.name === 'binolar' ? 'atrof' : null;
}

/** Sahnani toza holatga oʻtkazadi; bor — uchragan yuza turlari, «daraxt» va «atrof», qaytar() — avvalgi holat */
export function tozala(scene: THREE.Object3D, kirish = false): { bor: Set<string>; qaytar: () => void } {
  const undo: (() => void)[] = [], bor = new Set<string>(), nusxa = new Map<string, THREE.Material>(), tojlar: THREE.InstancedMesh[] = [];
  /** Yuzaga kadr materiali: bitta asl material va tur — bitta nusxa. Shaffof emas: hamma yer yuzasi bitta navbatda, renderOrder boʻyicha (suv hovli ustida, koʻcha ostida) */
  const almash = (o: THREE.Mesh, m: THREE.MeshBasicMaterial, k: string, [y, c]: [Yuza | undefined, number]): void => {
    const id = m.uuid + k; let n = nusxa.get(id) as THREE.MeshBasicMaterial | undefined;
    if (!n) {
      if (y) n = yuzaNusxa(m, y, c, !k.startsWith('atrof ')); else { n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; n.color.setHex(c); }
      if (TOZA[k]) { n.opacity = 1; n.transparent = false; } nusxa.set(id, n); }
    o.material = n; undo.push(() => { o.material = m; });
  };
  const yur = (o: THREE.Object3D, yash: boolean): void => {
    if (!o.visible && !yash && !belgi(o.userData as U, kirish)) return;   // belgi hozir koʻrinmasa ham yashiriladi: yozuvlar kadr ichida yoqiladi (koʻcha nomi asfaltda chiqib qolardi)
    const u = o.userData as U; yash ||= belgi(u, kirish) || (o as THREE.Sprite).isSprite === true || (o as THREE.Mesh).type === 'GridHelper' || o instanceof THREE.GridHelper;
    if (yash) { const m = o.layers.mask; o.layers.mask = 0; undo.push(() => { o.layers.mask = m; }); }
    else {
      const b = maketBelgisi(o); if (b) bor.add(b);
      if (b === 'daraxt' && (o as THREE.InstancedMesh).isInstancedMesh && !u.fine && o.parent && (o as THREE.InstancedMesh).geometry.type === 'IcosahedronGeometry') tojlar.push(o as THREE.InstancedMesh);
      if (b === 'atrof' && (o as THREE.Mesh).geometry.attributes.fid) { const M = o as THREE.Mesh, m0 = M.material, t = atrofMaterial(); M.material = t; undo.push(() => { M.material = m0; t.dispose(); }); }
      const t = yuzaTuri(u), M = o as THREE.Mesh, m = M.material as THREE.MeshBasicMaterial | undefined, at = !t && m?.color && !m.map ? ATROF[o.name] : undefined;
      if (t && m?.color) { bor.add(t); almash(M, m, t, [YUZA[t], TOZA[t].c]); } else if (at && m) almash(M, m, `atrof ${o.name}`, at);
    }
    for (const ch of o.children) yur(ch, yash);
  };
  yur(scene, false);
  for (const o of tojlar) { const ns = tojNusxa(o), ota = o.parent!, q = o.layers.mask; o.layers.mask = 0; for (const n of ns) { n.layers.mask = q; ota.add(n); } undo.push(() => { for (const n of ns) { ota.remove(n); n.dispose(); } (ns[0]?.material as THREE.Material | undefined)?.dispose(); o.layers.mask = q; }); }
  // uchastka tashqarisi: yer tekisligi (nomi «yer») va osmon — soyasiz, tumansiz tekis rang
  const S = scene as THREE.Scene;
  if (S.isScene) { const f = S.background; S.background = new THREE.Color(OSMON); undo.push(() => { S.background = f; }); }
  const yer = scene.getObjectByName('yer') as THREE.Mesh | undefined;
  if (yer?.visible) { const m = yer.material, t0 = new THREE.MeshBasicMaterial({ color: TOZA.tashqi.c }), t = yuzaNusxa(t0, YUZA.tashqi); yer.material = t; bor.add('tashqi'); undo.push(() => { yer.material = m; t.dispose(); t0.dispose(); }); }
  return { bor, qaytar: () => { while (undo.length) undo.pop()!(); for (const n of nusxa.values()) n.dispose(); } };
}
