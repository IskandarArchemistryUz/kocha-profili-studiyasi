/**
 * 24.12 (egasi: «yerlar, gazon, yoʻllar soxta»): toza kadrdagi yuzalar tekis boʻyoq emas — oʻt dogʻ-dogʻ va joy-joyida quruqroq, asfalt eskirgan,
 * trotuar plitkali. Sabab: model kadrdagi yuzani qanday boʻlsa shunday koʻchiradi, bir tekis yashil boʻyoq bir tekis yashil gazon boʻlib chiqadi.
 * Naqsh dunyo koordinatasida (sheyder), geometriya va chegaralar oʻzgarmaydi. Mayda donasi uzoqda oʻchadi (fwidth), kadr miltillamaydi.
 */
import * as THREE from 'three';

export type Yuza = 'ot' | 'asfalt' | 'plitka' | 'tekis' | 'atrof' | 'tom';

const v3 = (h: number): string => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/** Oʻt: soyadagi toʻq, oddiy, sargʻish va quruq joylari */
const OT = [0x4f6433, 0x687d42, 0x858a50, 0xa39869].map(v3), YER = [0xb3a68b, 0x9a8c70].map(v3);
/** Qoʻshni uylar tomi: shifer, ruxlangan tunuka, qoʻngʻir va qizgʻish tunuka */
const TOM = [0x8d8c88, 0xa5a7a8, 0x7a6256, 0x8a5748].map(v3);

const FN = `
float yH(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float yN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(yH(i), yH(i + vec2(1.0, 0.0)), f.x), mix(yH(i + vec2(0.0, 1.0)), yH(i + vec2(1.0, 1.0)), f.x), f.y); }
float yF(vec2 p) { return 0.5 * yN(p) + 0.3 * yN(p * 2.13 + 7.7) + 0.2 * yN(p * 4.71 + 3.1); }
vec3 yOt(vec2 p, float px) {
  vec3 c = mix(${OT[0]}, ${OT[1]}, smoothstep(0.28, 0.62, yF(p / 2.6)));
  c = mix(c, ${OT[2]}, 0.75 * smoothstep(0.42, 0.72, yF(p / 11.0 + 5.0)));
  c = mix(c, ${OT[3]}, 0.6 * smoothstep(0.56, 0.74, yF(p / 6.0 + 19.0)));
  return c * (1.0 + (yN(p * 5.0) - 0.5) * 0.4 * (1.0 - smoothstep(0.1, 0.35, px)));
}
`;
const RANG: Record<Yuza, string> = {
  ot: 'yC = yOt(yP, yPx);',
  asfalt: `yC *= 0.82 + 0.36 * yF(yP / 9.0); yC *= 1.0 + 0.16 * (yH(floor(yP / vec2(7.0, 5.0))) - 0.5) * step(0.6, yH(floor(yP / vec2(7.0, 5.0)) + 9.0));
  yC *= 1.0 + (yN(yP * 6.0) - 0.5) * 0.3 * (1.0 - smoothstep(0.08, 0.3, yPx));`,
  plitka: `vec2 yQ = yP / vec2(0.8, 0.4); yQ.x += 0.5 * mod(floor(yQ.y), 2.0); vec2 yE = min(fract(yQ), 1.0 - fract(yQ)) * vec2(0.8, 0.4);
  float yY = 1.0 - smoothstep(0.06, 0.3, yPx); yC *= 1.0 + yY * ((yH(floor(yQ)) - 0.5) * 0.2 - 0.2 * (1.0 - smoothstep(0.015, 0.04 + yPx, min(yE.x, yE.y))));
  yC *= 0.84 + 0.32 * yF(yP / 5.0);`,
  tekis: 'yC *= 0.88 + 0.24 * yF(yP / 4.0);',
  atrof: `yC = mix(mix(${YER[0]}, ${YER[1]}, yF(yP / 8.0)), yOt(yP, yPx), smoothstep(0.4, 0.58, yF(yP / 23.0 + 11.0)));`,
  tom: `float yK = yH(vec2(floor(vYF + 0.5), 3.0)); vec3 yT = yK < 0.45 ? ${TOM[0]} : yK < 0.7 ? ${TOM[1]} : yK < 0.88 ? ${TOM[2]} : ${TOM[3]};
  gl_FragColor.rgb *= yT * (0.8 + 0.4 * yF(yP / 2.5)); yC = gl_FragColor.rgb;`,
};

/** Kadr uchun nusxa: asl material va uning sheyderi (uchastka niqobi) saqlanadi, ustiga naqsh qoʻshiladi. Tugagach nusxa boʻshatiladi. asl = false — atrof qatlami: sahna tumanisiz (uzoq yoʻl va daraxt oqarmasin) */
export function yuzaNusxa<M extends THREE.Material>(m: M, tur: Yuza, rang?: number, asl = true): M {
  const n = m.clone() as M, C = (n as unknown as THREE.MeshBasicMaterial).color, fid = tur === 'tom';
  if (rang != null) C?.setHex(rang);
  n.onBeforeCompile = (sh, r) => {
    if (asl) m.onBeforeCompile.call(m, sh, r);
    sh.vertexShader = `varying vec3 vYP;\n${fid ? 'attribute int fid;\nvarying float vYF;\n' : ''}` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  vYP = (modelMatrix * vec4(position, 1.0)).xyz;${fid ? ' vYF = float(abs(fid) % 997);' : ''}`);
    sh.fragmentShader = `varying vec3 vYP;\n${fid ? 'varying float vYF;\n' : ''}${FN}` + sh.fragmentShader.replace('#include <tonemapping_fragment>', `{ vec2 yP = vYP.xz; float yPx = max(length(dFdx(yP)), length(dFdy(yP))); vec3 yC = gl_FragColor.rgb;
  ${RANG[tur]}
  gl_FragColor.rgb = yC; }
  #include <tonemapping_fragment>`);
  };
  n.customProgramCacheKey = () => `${asl ? m.customProgramCacheKey() : ''}|yuza-${tur}`;
  return n;
}
/** Loyiha yer yuzasi turi (core/pasport TOZA kaliti) → naqsh; suv naqshsiz */
export const YUZA: Record<string, Yuza> = { yashil: 'ot', qatnov: 'asfalt', parkovka: 'asfalt', avtobus: 'asfalt', trotuar: 'plitka', yongin: 'plitka', velo: 'tekis', tramvay: 'tekis', bolalar: 'tekis', sport: 'tekis', dam: 'tekis', xojalik: 'tekis', tashqi: 'atrof' };
/** Atrof (OSM) qatlami nomi → naqsh va rang */
export const ATROF: Record<string, [Yuza, number]> = { relyef: ['atrof', 0xffffff], yoʻlaklar: ['plitka', 0xc2b8a3], trotuarlar: ['plitka', 0xc2b8a3], yoʻllar: ['asfalt', 0x66686c], koʻpriklar: ['asfalt', 0x66686c], tomlar: ['tom', 0xffffff], yashil: ['ot', 0xffffff], suv: ['tekis', 0x4f7f8c], ariqlar: ['tekis', 0x4f7f8c] };
