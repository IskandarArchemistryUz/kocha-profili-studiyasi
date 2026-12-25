/**
 * 06.11 (egasi, 22:40 va 23:10): loyiha koʻchasi geometriyasi uchastka chegarasida kesilmaydi — mavjud koʻchagacha ulanib chiqaveradi.
 * Uchastka ichidagi qismi loyiha uslubida (profil ranglari), tashqarisi esa atrofdagi mavjud (OSM) koʻchalar uslubida — oʻsha rang
 * (asfalt, trotuar, chiziq), qizil chiziq va daraxtlarsiz. Geometriyaga tegmaydi: fragment sheyderida nuqta uchastka halqalari
 * ichidami (juft-toq qoidasi) tekshiriladi, tashqarida rang kontekst yoʻli rangiga almashtiriladi (shaffoflik yoʻq — tartib oʻzgarmaydi).
 * Pozitsiyalar sahnaning mahalliy tizimida: (x, balandlik, −y) — shuning uchun tekshiruv (position.x, −position.z) da.
 */
import * as THREE from 'three';
import type { XY } from '../core/geo';
import { FOG } from './fog';

/** uniform massiv uzunligi (qirralar soni): WebGL fragment uniform chegarasidan ancha past */
const MAXE = 128;

export interface SiteMask { edges: THREE.Vector4[]; n: number }

/** Halqalardan qirralar roʻyxati; MAXE dan koʻp boʻlsa — har k-uchidan biri olinadi (shakl saqlanadi, aniqlik ~ bir necha m) */
export function siteMask(rings: XY[][] | null | undefined): SiteMask | null {
  const rs = (rings ?? []).filter(r => r.length >= 3);
  if (!rs.length) return null;
  const total = rs.reduce((t, r) => t + r.length, 0), step = Math.max(1, Math.ceil(total / MAXE));
  const edges: THREE.Vector4[] = [];
  for (const r0 of rs) {
    const r = step > 1 ? r0.filter((_, i) => i % step === 0) : r0; if (r.length < 3) continue;
    for (let i = 0; i < r.length && edges.length < MAXE; i++) { const a = r[i], b = r[(i + 1) % r.length]; edges.push(new THREE.Vector4(a[0], a[1], b[0], b[1])); }
  }
  const n = edges.length;
  while (edges.length < MAXE) edges.push(new THREE.Vector4());
  return { edges, n };
}

/** 22.12 (albom «maket» surati, scene/maket.ts): 1 — uchastkadan tashqari qism umuman chizilmaydi (barcha niqobli materiallar uchun umumiy) */
export const SITE_CUT = { value: 0 };

/** Materialga uchastka niqobi: ichida — oʻzgarmaydi, tashqarida — rang `outside` (kontekst yoʻli rangi) */
export function outsideAs<M extends THREE.Material>(mat: M, m: SiteMask, outside: THREE.Color): M {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.sfE = { value: m.edges }; sh.uniforms.sfN = { value: m.n }; sh.uniforms.sfC = { value: outside }; sh.uniforms.sfX = SITE_CUT;
    sh.vertexShader = 'varying vec2 vSfP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSfP = vec2(position.x, -position.z);');
    sh.fragmentShader = `uniform vec4 sfE[${MAXE}];\nuniform int sfN;\nuniform vec3 sfC;\nuniform float sfX;\nvarying vec2 vSfP;\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
  { bool sfIn = false;
    for (int i = 0; i < ${MAXE}; i++) { if (i >= sfN) break; vec4 e = sfE[i];
      if (((e.y > vSfP.y) != (e.w > vSfP.y)) && (vSfP.x < (e.z - e.x) * (vSfP.y - e.y) / (e.w - e.y) + e.x)) sfIn = !sfIn; }
    if (!sfIn) { if (sfX > 0.5) discard; gl_FragColor.rgb = sfC; } }`);
  };
  mat.customProgramCacheKey = () => 'siteOut' + MAXE;
  mat.userData.siteOut = outside.getHex();
  return mat;
}

/**
 * 08.12 (egasi: «atrof tuman boʻlib qolmayapti»): niqobli tuman (`fog.ts`, R2) — atrof uchastkadan uzoqlashgan sari uslub foniga
 * singadi. Masofa maydoni (`fogField`, m) R16F tekstura sifatida, uniformlar bitta obyektda — barcha materiallar bir xil qiymatni oʻqiydi
 * (sfgM = minX, minY, oʻlcham, kuch; kuch 0 — tuman yoʻq). 09.12: uzoqda (maydon ≥ 0,85) kuchdan qatʼi nazar toʻliq fon. Rang tonemapping oldidan aralashtiriladi — `outsideAs` dan keyin.
 */
export interface SiteFogU { sfgT: { value: THREE.Texture }; sfgM: { value: THREE.Vector4 }; sfgC: { value: THREE.Color }; /** yer yoritilishini qoplash (π / soyasiz tekis yer yorugʻligi) */ sfgG: { value: number }; /** 25.12: x — toʻliq fon masofasi (m, siljitkich), y — 1: sunʼiy yoʻldosh fonida sekin egri chiziq */ sfgK: { value: THREE.Vector2 } }
export function siteFogUniforms(): SiteFogU {
  const t = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); t.needsUpdate = true;
  return { sfgT: { value: t }, sfgM: { value: new THREE.Vector4(0, 0, 1, 0) }, sfgC: { value: new THREE.Color(0xffffff) }, sfgG: { value: 1 }, sfgK: { value: new THREE.Vector2(FOG.far, 0) } };
}
/** `fog.ts` fogAt ning aynan oʻzi (GLSL) */
const n2 = (v: number) => v.toFixed(4);
const FOG_GLSL = `float sfgAt(float d) { float r = max(sfgK.x, 1.0);
  if (sfgK.y > 0.5) return smoothstep(0.0, r, d);
  float c = r * ${n2(FOG.clear / FOG.far)}, m = r * ${n2(FOG.mid / FOG.far)};
  return d <= m ? ${n2(FOG.midF)} * smoothstep(c, m, d) : mix(${n2(FOG.midF)}, ${n2(FOG.farF)}, smoothstep(m, r, d)); }
/* sunʼiy yoʻldosh fonida aralashtirish koʻz idroki boʻyicha (gamma 2): chiziqli fazoda toʻq tasvir och fonda juda tez oqaradi, qorongʻi fonda esa chetigacha yorqin qoladi */
vec3 sfgMix(vec3 c, float f) { if (sfgK.y < 0.5) return mix(c, sfgC, f); vec3 q = mix(sqrt(max(c, 0.0)), sqrt(sfgC), f); return q * q; }
`;
/**
 * Materialga tuman (bir marta; takror chaqirish xavfsiz). Sprite va ShaderMaterial — tegilmaydi.
 * ground — yer (relyef): 09.12 (egasi: uchastka atrofida «qoramtir» halqa) — yoritilgan Lambert yer fondan ~10 % toʻq chiqardi va
 * tuman oraligʻida koʻrinardi; uslubda soyasiz tekis yer aynan oʻz rangida (≈ fon) chiqadi, soyalar saqlanadi. Yer binolardan tezroq
 * (≈ 150 m da) toʻliq fonga oʻtadi — Studiyada ham iliq halqa qolmaydi. 25.12: sunʼiy yoʻldosh fonida (sfgK.y) — hamma bilan bir xil,
 * aks holda toʻq tasvir uchastka atrofida ~35 m da keskin tugab, «yoy» koʻrinardi.
 * alfa — chiziq uchun: rang fonga emas, shaffoflikka soʻnadi (23.12: ostida yuklangan qatlam boʻlsa, oq iz qolmasin).
 */
export function withSiteFog(mat: THREE.Material, U: SiteFogU, ground = false, alfa = false): void {
  if (mat.userData.siteFog || (mat as THREE.ShaderMaterial).isShaderMaterial || (mat as THREE.SpriteMaterial).isSpriteMaterial) return;
  mat.userData.siteFog = true;
  const shadow = !!(mat as THREE.ShadowMaterial).isShadowMaterial;   // 09.12: soya tutqich (ShadowMaterial) — rang emas, shaffoflik soʻnadi; yer kabi tez (aks holda uzoq binolar soyasi tumanda «dogʻ»)
  if (shadow) ground = true; if (alfa) mat.transparent = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec2 vSfg;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 sfgW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    sfgW = instanceMatrix * sfgW;
  #endif
    sfgW = modelMatrix * sfgW; vSfg = vec2(sfgW.x, -sfgW.z); }`);
    sh.fragmentShader = 'uniform sampler2D sfgT;\nuniform vec4 sfgM;\nuniform vec3 sfgC;\nuniform float sfgG;\nuniform vec2 sfgK;\nvarying vec2 vSfg;\n' + FOG_GLSL + sh.fragmentShader.replace('#include <tonemapping_fragment>', `if (sfgM.w > 0.0) {${ground && !shadow ? ' gl_FragColor.rgb *= sfgG;' : ''} float sfgT0 = sfgAt(texture2D(sfgT, (vSfg - sfgM.xy) / sfgM.z).r); float sfgF = mix(sfgT0 * sfgM.w, 1.0, smoothstep(0.85, 1.0, sfgT0));${ground ? ' if (sfgK.y < 0.5) sfgF = max(sfgF, smoothstep(0.0, 0.25, sfgT0));' : ''}${shadow || alfa ? ' gl_FragColor.a *= 1.0 - clamp(sfgF, 0.0, 1.0);' : ' gl_FragColor.rgb = sfgMix(gl_FragColor.rgb, clamp(sfgF, 0.0, 1.0));'} }
#include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => prevKey() + (shadow ? '|sfgS' : alfa ? '|sfgA' : ground ? '|sfgG' : '|sfg');
  mat.needsUpdate = true;
}
