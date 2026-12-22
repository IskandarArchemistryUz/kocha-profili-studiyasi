/**
 * Qatlamlar chizmasi: toʻrt xil material (tekislik, bino, chiziq, daraxt) va ularning geometriyasi.
 * Koordinata: x, y — rejada, z — balandlik (metr). Yorugʻlik hisobi yoʻq: ranglar chizmadagidek yassi, sRGB da toʻgʻridan-toʻgʻri.
 * Har varaq oʻz trafareti bilan chiziladi (stencil): uchastkadan chiqqan boʻlak koʻrinmaydi, ustma-ust soyalar bir marta qorayadi.
 */
import * as T from 'three';

export type XY = [number, number];
const u = <V>(value: V): { value: V } => ({ value });
export const rgb = (h: string): T.Vector3 => { const n = parseInt(h.slice(1), 16); return new T.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
type Rang = { value: T.Vector3 };

/** Hamma materialga umumiy qiymatlar; uQal — chiziq qalinligi koeffitsiyenti: chizma kichraysa, chiziq ham ingichkalashadi */
export const yangiUmumiy = () => ({ uRes: u(new T.Vector2(1, 1)), uDpr: u(1), uQogoz: u(new T.Vector3(1, 1, 1)), uBias: u(.00022), uQal: u(1) });
/** Bitta qatlam: uA — mazmun, uV — varaq shaffofligi, uD — soʻnish (boshqa qatlam ajratib koʻrsatilganda) */
export const yangiQatlam = () => ({ uA: u(1), uV: u(1), uD: u(0) });
export type Umumiy = ReturnType<typeof yangiUmumiy>;
export type QU = ReturnType<typeof yangiQatlam>;

const RANG = 'vec4 rang(vec3 c,float a){return vec4(mix(c,uQogoz,uD*.86),a);}', YOQ = 'const vec4 YOQ=vec4(2.,2.,2.,1.);';
const SOYA_BIT = 0x80;
/** trafaret: 'yoz' — varaq oʻz raqamini yozadi; 'ich' — faqat shu varaq ustiga; 'soya' — shu varaqqa va har pikselga bir marta */
type Trafaret = ['yoz' | 'ich' | 'soya', number] | null;
const trafaret = (t: Trafaret): T.ShaderMaterialParameters => !t ? {} : {
  stencilWrite: true, stencilRef: t[1], stencilFunc: t[0] === 'yoz' ? T.AlwaysStencilFunc : T.EqualStencilFunc, stencilFuncMask: t[0] === 'soya' ? 0xff : 0xff & ~SOYA_BIT,
  stencilWriteMask: t[0] === 'soya' ? SOYA_BIT : 0xff, stencilZPass: t[0] === 'yoz' ? T.ReplaceStencilOp : t[0] === 'soya' ? T.InvertStencilOp : T.KeepStencilOp,
};

export class Chizuvchi {
  readonly umumiy = yangiUmumiy();
  private mat(n: QU, extra: Record<string, { value: unknown }>, vs: string, fs: string, o: T.ShaderMaterialParameters = {}): T.ShaderMaterial {
    return new T.ShaderMaterial({ uniforms: { ...this.umumiy, ...n, ...extra }, vertexShader: vs, fragmentShader: fs, transparent: true, side: T.DoubleSide, toneMapped: false, ...o });
  }

  /** Tekislik: maysa, asfalt, suv, soya, varaqning oʻzi. Chuqurlikni faqat jism (varaq va yon yuzi) yozadi: ustidagi yuzalar tartib bilan qoʻyiladi va bir-birini kemirmaydi */
  tekis(n: QU, rang: Rang, { op = 1, varaq = false, jism = false, tr = null }: { op?: number; varaq?: boolean; jism?: boolean; tr?: Trafaret } = {}): T.ShaderMaterial {
    return this.mat(n, { uC: rang, uO: u(op) }, 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      `uniform vec3 uC,uQogoz;uniform float uO,uA,uV,uD;${RANG}void main(){float a=uO*${varaq ? 'uV' : 'uA'};if(a<.004)discard;gl_FragColor=rang(uC,a);}`,
      { depthWrite: jism, polygonOffset: jism, polygonOffsetFactor: 1, polygonOffsetUnits: 4, ...trafaret(tr) });
  }
  /** Koʻrinmas niqob: varaq yuzasini trafaretda belgilaydi (yigʻilgan holatda varaq oʻzi chizilmaydi, chegara esa kerak) */
  niqob(n: QU, raqam: number): T.ShaderMaterial { const m = this.tekis(n, { value: new T.Vector3() }, { tr: ['yoz', raqam] }); m.colorWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 2; return m; }

  /** Bino: tom oq, devor quyoshga qarab ikki tusda, noturar birinchi qavat biroz toʻqroq; ijtimoiy bino — aksent */
  bino(n: QU, r: Record<'uTom' | 'uYorug' | 'uSoya' | 'uAk' | 'uAkY' | 'uAkS', Rang>): T.ShaderMaterial {
    return this.mat(n, r, `
  attribute vec2 aM;uniform float uA;varying float vL,vT;${YOQ}
  void main(){vec3 p=position;p.z*=uA;vL=aM.x;vT=aM.y;gl_Position=uA<.015?YOQ:projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
  uniform vec3 uTom,uYorug,uSoya,uAk,uAkY,uAkS,uQogoz;uniform float uA,uD;varying float vL,vT;${RANG}
  void main(){bool ak=vT>1.5;vec3 c=vL>1.5?(ak?uAk:uTom):mix(ak?uAkS:uSoya,ak?uAkY:uYorug,vL);if(vL<1.5&&!ak&&vT>.5)c*=.93;gl_FragColor=rang(c,smoothstep(0.,.25,uA));}`);
  }

  /** Chiziq: ekranda doim bir xil qalinlik, cheti silliq. bino — bino qirrasi (balandlik bilan birga oʻsadi) */
  chiziq(n: QU, rang: Rang, { w = 1, op = 1, varaq = false, bino = false, uzuq = null, tr = null }: { w?: number; op?: number; varaq?: boolean; bino?: boolean; uzuq?: XY | null; tr?: Trafaret } = {}): T.ShaderMaterial {
    return this.mat(n, { uC: rang, uO: u(op), uW: u(w), uUz: u(new T.Vector2(...(uzuq ?? [0, 0]))) }, `
  attribute vec3 aS,aE;uniform vec2 uRes;uniform float uW,uQal,uDpr,uBias,uA,uV;varying float vD,vS,vA;${YOQ}
  void main(){vec3 s=aS,e=aE;vD=0.;vS=0.;vA=${varaq ? 'uV' : bino ? 'smoothstep(0.,.25,uA)' : 'uA'};${bino ? 's.z*=uA;e.z*=uA;' : ''}if(vA<.01){gl_Position=YOQ;return;}
    mat4 M=projectionMatrix*modelViewMatrix;vec4 c0=M*vec4(s,1.),c1=M*vec4(e,1.);vec2 p0=c0.xy*uRes*.5,p1=c1.xy*uRes*.5,d=p1-p0;float L=length(d);d=L>1e-3?d/L:vec2(1.,0.);
    float W=uW*uQal*uDpr,hw=W*.5+.8;vec2 p=mix(p0,p1,position.x)+d*(position.x*2.-1.)*W*.45+vec2(-d.y,d.x)*position.y*hw;vD=position.y*hw;vS=position.x*L/uDpr;
    gl_Position=vec4(p/(uRes*.5),mix(c0.z,c1.z,position.x)-uBias,1.);}`, `
  uniform vec3 uC,uQogoz;uniform vec2 uUz;uniform float uO,uD,uW,uQal,uDpr;varying float vD,vS,vA;${RANG}
  void main(){if(uUz.x>0.&&mod(vS,uUz.x+uUz.y)>uUz.x)discard;float w=uW*uQal*uDpr,a=clamp(max(w,1.)*.5+.5-abs(vD),0.,1.)*min(w,1.)*uO*vA;if(a<.004)discard;gl_FragColor=rang(uC,a);}`, { depthWrite: false, ...trafaret(tr) });
  }

  /** Daraxt: silliq shar, ikki tus */
  daraxt(n: QU, r: Record<'uBarg' | 'uBargS', Rang>): T.ShaderMaterial {
    return this.mat(n, r, `
  attribute vec4 aP;uniform float uA;varying vec3 vN;${YOQ}
  void main(){vN=normalize(position);float r=aP.z*uA;gl_Position=uA<.02?YOQ:projectionMatrix*modelViewMatrix*vec4(aP.x+position.x*r,aP.y+position.y*r,(aP.w+position.z*aP.z*1.04)*uA,1.);}`, `
  uniform vec3 uBarg,uBargS,uQogoz;uniform float uD;varying vec3 vN;${RANG}
  void main(){float l=dot(normalize(vN),normalize(vec3(-.55,-.12,.83)))*.5+.5;gl_FragColor=rang(mix(uBargS,uBarg,smoothstep(.22,.86,l)),1.);}`);
  }
}

/* ---------- geometriya ---------- */
const geo = (p: number[]): T.BufferGeometry => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g; };
/** Tayyor uchburchaklar [x0,y0,x1,y1,x2,y2 …] → z balandlikda */
export const uchGeo = (t: ArrayLike<number>, z: number): T.BufferGeometry => { const p: number[] = []; for (let i = 0; i + 1 < t.length; i += 2) p.push(t[i], t[i + 1], z); return geo(p); };
/** Halqali koʻpburchaklar → uchburchaklar */
export function tekisGeo(polys: XY[][][], z = 0): T.BufferGeometry {
  const p: number[] = [];
  for (const [tash, ...ich] of polys) {
    if (!tash || tash.length < 3) continue;
    const v = (r: XY[]) => r.map(q => new T.Vector2(q[0], q[1])), a = v(tash), h = ich.filter(r => r.length > 2).map(v), hammasi = [a, ...h].flat();
    for (const t of T.ShapeUtils.triangulateShape(a, h)) for (const i of t) p.push(hammasi[i].x, hammasi[i].y, z);
  }
  return geo(p);
}
/** Varaq yon yuzi: berilgan tomonlar boʻylab, qalinligi th */
export function yonGeo(tomon: [XY, XY][], th: number): T.BufferGeometry {
  return geo(tomon.flatMap(([a, b]) => [a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], -th, a[0], a[1], 0, b[0], b[1], -th, a[0], a[1], -th]));
}
/** Kesmalar [x0,y0,z0,x1,y1,z1] → bitta toʻr */
export type Kesma = [number, number, number, number, number, number];
export function chiziqGeo(seg: Kesma[]): T.InstancedBufferGeometry {
  const g = new T.InstancedBufferGeometry(), n = seg.length, S = new Float32Array(n * 3), E = new Float32Array(n * 3);
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  seg.forEach((q, i) => { S.set(q.slice(0, 3), i * 3); E.set(q.slice(3), i * 3); });
  g.setAttribute('aS', new T.InstancedBufferAttribute(S, 3)); g.setAttribute('aE', new T.InstancedBufferAttribute(E, 3)); g.instanceCount = n; return g;
}
export const halqa = (polys: XY[][][], z = 0): Kesma[] => polys.flatMap(p => p.flatMap(r => r.map((a, i): Kesma => { const b = r[(i + 1) % r.length]; return [a[0], a[1], z, b[0], b[1], z]; })));

/** Bino hajmi: r — konturi (soat miliga teskari), z0 va h — pasti va tepasi yerdan. tur: 0 — oddiy, 1 — pastki qavatlari noturar (past — ularning tepasi), 2 — ijtimoiy (aksent) */
export interface Hajm { r: XY[]; z0: number; h: number; tur: 0 | 1 | 2; past?: number }
export function binoGeo(bino: Hajm[], quyosh: XY): T.BufferGeometry {
  const p: number[] = [], m: number[] = [];
  for (const { r, z0: ost, h, tur, past = 0 } of bino) {
    for (const f of T.ShapeUtils.triangulateShape(r.map(q => new T.Vector2(q[0], q[1])), [])) for (const j of f) { p.push(r[j][0], r[j][1], h); m.push(2, tur === 2 ? 2 : 0); }
    r.forEach((a, j) => {
      const c = r[(j + 1) % r.length], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, l = Math.max(0, Math.min(1, (dy / L * quyosh[0] - dx / L * quyosh[1] - .1) / .8));
      const z = tur === 1 && past > ost && past < h ? [ost, past, h] : [ost, h];   // devor noturar qavatlar tepasidan boʻlinadi: tusi ravon emas, aniq oʻzgaradi
      for (let k = 0; k + 1 < z.length; k++) { const z0 = z[k], z1 = z[k + 1] - .001; p.push(a[0], a[1], z0, c[0], c[1], z0, c[0], c[1], z1, a[0], a[1], z0, c[0], c[1], z1, a[0], a[1], z1); for (let s = 0; s < 6; s++) m.push(l, tur === 1 && z0 >= past ? 0 : tur); }
    });
  }
  const g = geo(p); g.setAttribute('aM', new T.Float32BufferAttribute(m, 2)); return g;
}

/** Daraxt: [x, y, toj radiusi, toj markazi balandligi] */
export type Daraxt = [number, number, number, number];
export function daraxtGeo(ts: Daraxt[], mayda = false): T.InstancedBufferGeometry {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.IcosahedronGeometry(1, mayda ? 2 : 3).getAttribute('position'));
  g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(ts.flat()), 4)); g.instanceCount = ts.length; return g;
}

/* Soya: gʻarbdan tushadi, uzunligi balandlikning 0,55 qismi. Boʻlaklar ustma-ust tushishi mumkin — trafaret bir marta chizadi */
const SOYA: XY = [.53, .15];
export function soyaGeo(bino: Hajm[], daraxt: Daraxt[], z: number): T.BufferGeometry {
  const p: number[] = [];
  for (const { r, z0, h } of bino) {   // yerdan koʻtarilgan hajm (arka, stilobat ustidagi seksiya) soyasi oʻz pastidan boshlanadi
    const o: XY = [SOYA[0] * z0, SOYA[1] * z0], s: XY = [SOYA[0] * h, SOYA[1] * h], q = T.ShapeUtils.triangulateShape(r.map(a => new T.Vector2(a[0], a[1])), []);
    for (const f of q) for (const j of f) p.push(r[j][0] + s[0], r[j][1] + s[1], z);
    r.forEach((a, j) => { const b = r[(j + 1) % r.length]; p.push(a[0] + o[0], a[1] + o[1], z, b[0] + o[0], b[1] + o[1], z, b[0] + s[0], b[1] + s[1], z, a[0] + o[0], a[1] + o[1], z, b[0] + s[0], b[1] + s[1], z, a[0] + s[0], a[1] + s[1], z); });
  }
  for (const [x, y, r, h] of daraxt) {
    const X = x + SOYA[0] * h * .75, Y = y + SOYA[1] * h * .75, N = 14, q = (i: number): XY => { const a = i / N * Math.PI * 2; return [X + Math.cos(a) * r * 1.06, Y + Math.sin(a) * r * .9]; };
    for (let i = 0; i < N; i++) { const a = q(i), b = q(i + 1); p.push(X, Y, z, a[0], a[1], z, b[0], b[1], z); }
  }
  return geo(p);
}
