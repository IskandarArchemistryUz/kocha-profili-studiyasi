/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): Master reja sahnasidan mijozga koʻrsatiladigan yengil model.
 * Chizma belgilari (cheklov, kesim, yozuv, strelka) olinmaydi; bir xil qismlar bitta chizishga yigʻiladi — telefon ham koʻtaradi.
 * Natija — qismlar roʻyxati, materialni taqdimot sahnasi (sahna.ts) qoʻyadi. Lab obyektlari oʻzgarmaydi.
 */
import * as THREE from 'three';
import { MOD_W } from '../core/apartments';
import type { XY } from '../core/geo';
import type { HeightFn } from '../scene/context3d';
import { belgi, yuzaTuri } from '../scene/tozakadr';

export interface Qism {
  /** devor — derazali; hajm — tom va boshqa jism; yer — yerdagi yuza (`tartib` boʻyicha ustma-ust); lavha — oʻz rasmi bor yuza; nusxa — takroriy jism (daraxt, balkon) */
  tur: 'devor' | 'hajm' | 'yer' | 'lavha' | 'chiziq' | 'nusxa';
  geo: THREE.BufferGeometry;
  /** deraza yoki qoplama rasmi */ rasm: THREE.Texture | null;
  /** bitta rang; null — rang har uchda */ rang: number | null;
  shaffof: number; tartib: number; soya: boolean;
  /** yer turi — toza kadrda oʻz rangi bilan (core/pasport TOZA) */ yuza: string | null;
  nusxa?: { soni: number; /** 4×4 matritsalar */ mat: Float32Array; rang: Float32Array | null };
  /** oqshomda yonib turadi (kirish eshigi oynasi) */ nur?: boolean; /** old plandagi odam va mebel hajmlari: render uchun kadrda turadi, ekranda chizilmaydi */ faqatRender?: boolean;
  /** atrof: geometriyasi Labniki bilan umumiy, joyi shu matritsada */ atrof: boolean; joy?: THREE.Matrix4;
}
/** Daraxt toji (sahna oʻqlarida): uchish yoʻli uni aylanib oʻtadi */
export interface Toj { x: number; h: number; z: number; r: number }

/** Daha yeri: vazifa rangi oʻrniga maysa */
export const MAYSA = 0xd5e4c4;
/** Hovli sathi Labda koʻchadan 25 sm baland chiziladi (ustma-ust tushmasligi uchun); taqdimotda odam boʻyi toʻgʻri chiqsin — tushiriladi */
const HOVLI_KOTARMA = 0.25;
const ATROF_YER: Record<string, string> = { yoʻllar: 'qatnov', yoʻlaklar: 'trotuar', trotuarlar: 'trotuar', yashil: 'yashil', suv: 'suv', ariqlar: 'suv', relyef: 'tashqi' };

type Mat = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };
interface Bolak { g: THREE.BufferGeometry; i0: number; n: number; m: THREE.Matrix4; c: THREE.Color; dy: number }
interface Uyum { q: Omit<Qism, 'geo'>; b: Bolak[]; uv: boolean }

/** Tozakadrdagi belgilardan tashqari chizma chiziqlari: seysmik chok, burilish radiusi, maysa toʻri, strelkalar */
const chizma = (o: THREE.Object3D, m: Mat): boolean => {
  const u = o.userData, chiziq = (o as THREE.Line).isLine, c0 = (m.userData.s0c as number | undefined) ?? m.color?.getHex();
  return !!(u.limFocus || u.jointScheme || u.alleyGrid || (chiziq && (u.entry || c0 === 0xf08c1e || (m as THREE.LineDashedMaterial).isLineDashedMaterial))) || m.depthTest === false;
};
const yashirin = (o: THREE.Object3D): boolean => !o.visible || !!(o as THREE.Sprite).isSprite || !!(o as THREE.Points).isPoints || o instanceof THREE.GridHelper || belgi(o.userData);

/** Shakl izi: turli obyektlardagi bir xil jism (daraxt, balkon plitasi) bitta chiziladi */
function shaklIzi(g: THREE.BufferGeometry): string {
  let h = 2166136261; for (const k of Object.keys(g.attributes).sort()) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1e4), 16777619); }
  return `${g.attributes.position.count}:${h >>> 0}`;
}

/** Boʻlaklarni dunyo koordinatasida bitta geometriyaga yigʻish */
function yigish({ q, b, uv }: Uyum): THREE.BufferGeometry {
  const N = b.reduce((s, x) => s + x.n, 0), yer = q.tur === 'yer', chiziq = q.tur === 'chiziq', P = new Float32Array(N * 3), O = yer || chiziq ? null : new Float32Array(N * 3), C = yer ? null : new Float32Array(N * 3), U = uv ? new Float32Array(N * 2) : null;
  const v = new THREE.Vector3(), w = new THREE.Vector2(), nm = new THREE.Matrix3(), a = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(); let j = 0;
  for (const { g, i0, n, m, c, dy } of b) {
    const p = g.attributes.position, o = g.attributes.normal, t = g.attributes.uv as THREE.BufferAttribute | undefined, ix = g.index; nm.getNormalMatrix(m);
    for (let k = 0; k < n; k++, j++) {
      const i = ix ? ix.getX(i0 + k) : i0 + k;
      v.fromBufferAttribute(p, i).applyMatrix4(m); P[j * 3] = v.x; P[j * 3 + 1] = v.y + dy; P[j * 3 + 2] = v.z;
      if (O && o) { v.fromBufferAttribute(o, i).applyMatrix3(nm).normalize(); O[j * 3] = v.x; O[j * 3 + 1] = v.y; O[j * 3 + 2] = v.z; }
      if (C) { C[j * 3] = c.r; C[j * 3 + 1] = c.g; C[j * 3 + 2] = c.b; }
      if (U && t) { w.fromBufferAttribute(t, i); if (q.tur === 'devor') w.applyMatrix3(q.rasm!.matrix); U[j * 2] = w.x; U[j * 2 + 1] = w.y; }
    }
    if (O && !o) for (let k = j - n; k < j; k += 3) { a.fromArray(P, k * 3); e.fromArray(P, k * 3 + 3).sub(a); f.fromArray(P, k * 3 + 6).sub(a); e.cross(f).normalize(); for (let s = 0; s < 3; s++) e.toArray(O, (k + s) * 3); }
    if (U && q.tur === 'devor') derazalar(P, U, j - n, n);
  }
  const g = new THREE.BufferGeometry(), qoy = (nom: string, x: Float32Array | null, s: number) => { if (x) g.setAttribute(nom, new THREE.BufferAttribute(x, s)); };
  qoy('position', P, 3); qoy('normal', O, 3); qoy('color', C, 3); qoy('uv', U, 2); return g;
}

/** Derazalar: devor boʻlagi (6 uch) butun sonli modulga teng boʻlinadi — Labning yaqindan koʻrinadigan fasadi (facade3d) bilan bir xil. Qiya devor — oʻz holicha.
 *  Raqamlash har devorda boshqa butun sondan boshlanadi: oqshomda yonadigan oynalar hamma devorda bir xil takrorlanmaydi */
function derazalar(P: Float32Array, U: Float32Array, i0: number, n: number): void {
  for (let i = i0; i + 5 < i0 + n; i += 6) {
    let a = i, z = i, L = 0; const uz = (p: number, q: number) => Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 2] - P[q * 3 + 2]);
    for (let q = i; q < i + 6; q++) for (let w = q + 1; w < i + 6; w++) { const d = uz(q, w); if (d > L) { L = d; a = q; z = w; } }
    if (L < 1e-3) continue;
    let tekis = true; for (let q = i; q < i + 6; q++) if (Math.min(uz(q, a), uz(q, z)) > 0.02) tekis = false; if (!tekis) continue;
    const k = L >= 2.6 ? Math.max(1, Math.round(L / MOD_W)) : 0, bosh = (i / 6 * 17) % 1021; for (let q = i; q < i + 6; q++) U[q * 2] = bosh + (uz(q, a) < 0.02 ? 0 : k);
  }
}

/** Chiziq → juft uchlar */
function kesmalar(o: THREE.Line): THREE.BufferGeometry {
  const g = o.geometry; if ((o as THREE.LineSegments).isLineSegments) return g;
  const p = g.attributes.position, n = g.index?.count ?? p.count, at = (i: number) => (g.index ? g.index.getX(i) : i), ix: number[] = []; for (let i = 0; i + 1 < n; i++) ix.push(at(i), at(i + 1)); if ((o as THREE.LineLoop).isLineLoop && n > 2) ix.push(at(n - 1), at(0));
  const r = new THREE.BufferGeometry(); r.setAttribute('position', p); r.setIndex(ix); return r;
}

/** Lab geometriyasining oʻzi (nusxasiz) alohida obyektda: taqdimot yopilganda Labnikiga tegilmaydi */
function ulush(g: THREE.BufferGeometry): THREE.BufferGeometry { const r = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) if (g.attributes[k]) r.setAttribute(k, g.attributes[k]); r.setIndex(g.index); return r; }

/** Bino kesimidagi yer: kesim chizigʻi boʻylab yer sathiga ergashadigan toʻq yuza, qoladigan tomondan kameraga qarab turadi; pastga 60 m — panel ostida boʻsh fon qolmaydi */
export function yerKesimi({ a, b }: { a: XY; b: XY }, H: HeightFn): THREE.Mesh {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / L, y = (b[1] - a[1]) / L, n = Math.ceil(L / 4), e = 0.03, P: number[] = [], N: number[] = [], I: number[] = [];
  const sath = Array.from({ length: n + 1 }, (_, i) => H(a[0] + x * L * i / n, a[1] + y * L * i / n) - 0.05), past = Math.min(...sath) - 60;
  sath.forEach((h, i) => {
    const X = a[0] + x * L * i / n - y * e, Y = a[1] + y * L * i / n + x * e, k = i * 2; P.push(X, h, -Y, X, past, -Y); N.push(y, 0, x, y, 0, x); if (i < n) I.push(k, k + 1, k + 3, k, k + 3, k + 2);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x3a3733 }));
}

/** relyef — yer notekis: hovli sathi tushirilmaydi (tepalik ostida qolib ketmasin) */
export function yengilModel(loyiha: THREE.Object3D[], atrof: THREE.Object3D[] = [], relyef = false): { qismlar: Qism[]; toj: Toj[] } {
  const uyum = new Map<string, Uyum>(), nus = new Map<string, { o: THREE.InstancedMesh; mat: Mat }[]>(), toj: Toj[] = [], qismlar: Qism[] = [];
  const M4 = new THREE.Matrix4(), v = new THREE.Vector3(), k3 = new THREE.Vector3(), qt = new THREE.Quaternion();
  const tojlar = (o: THREE.InstancedMesh): void => {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere!, y = (x: number) => Math.round(x * 100) / 100 + 0;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); M4.premultiply(o.matrixWorld).decompose(v, qt, k3); if (k3.x < 1e-3) continue; v.copy(s.center).applyMatrix4(M4); toj.push({ x: y(v.x), h: y(v.y), z: y(v.z), r: y(s.radius * Math.max(k3.x, k3.z)) }); }
  };
  const qosh = (kalit: string, q: Omit<Qism, 'geo'>, b: Bolak, uv = false): void => { const u = uyum.get(kalit); if (u) u.b.push(b); else uyum.set(kalit, { q, b: [b], uv }); };

  const yur = (o: THREE.Object3D): void => {
    if (yashirin(o)) return; for (const c of o.children) yur(c);
    const X = o as THREE.Mesh, g = X.geometry as THREE.BufferGeometry | undefined; if (!g?.attributes.position || !X.material) return;
    const T = o.renderOrder, hovli = !relyef && ((T >= 6 && T < 8.5) || o.userData.entry) ? -HOVLI_KOTARMA : 0, mm = X.material as Mat | Mat[], n = g.index?.count ?? g.attributes.position.count;
    const asos = { rasm: null, rang: null, shaffof: 1, tartib: 0, soya: false, yuza: null, atrof: false };
    for (const gr of Array.isArray(mm) ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
      const m = Array.isArray(mm) ? mm[gr.materialIndex ?? 0] : mm; if (!m?.visible || !m.colorWrite || !m.color || chizma(o, m)) continue;
      const op = m.transparent ? Math.round(m.opacity * 100) / 100 : 1, b: Bolak = { g, i0: gr.start, n: Math.min(gr.count, n - gr.start), m: o.matrixWorld, c: m.color, dy: hovli }; if (op < 0.02) continue;
      if ((o as THREE.InstancedMesh).isInstancedMesh) { const i = o as THREE.InstancedMesh, k = `${shaklIzi(g)}|${m.color.getHex()}|${op}|${i.instanceColor ? 1 : 0}|${o.castShadow}`; if (o.userData.tree === 'crown') tojlar(i); nus.set(k, [...(nus.get(k) ?? []), { o: i, mat: m }]); continue; }
      if ((o as THREE.Line).isLine) { const l = kesmalar(o as THREE.Line); qosh(`c|${op}`, { ...asos, tur: 'chiziq', shaffof: op }, { ...b, g: l, n: l.index?.count ?? l.attributes.position.count }); continue; }
      const oyna = m.userData.winMap as THREE.Texture | undefined;
      if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        if (m.map) continue;   // yerdagi yozuv
        const yuza = o.userData.entry ? 'qatnov' : yuzaTuri(o.userData), rang = o.userData.block != null ? MAYSA : o.userData.entry && m.color.getHex() === 0xd9a441 ? 0xc8c6c1 : m.color.getHex();
        qosh(`y|${T.toFixed(4)}|${yuza}|${rang}`, { ...asos, tur: 'yer', tartib: +T.toFixed(4), rang, yuza }, b); continue;
      }
      if (oyna) { oyna.updateMatrix(); qosh(`d|${oyna.uuid}|${op}|${o.castShadow}`, { ...asos, tur: 'devor', rasm: oyna, shaffof: op, soya: o.castShadow }, b, true); continue; }
      const uv = !!(m.map && g.attributes.uv), fr = o.userData.faqatRender ? { faqatRender: true } : {}; qosh(`h|${uv ? m.map!.uuid : ''}|${op}|${o.castShadow}|${!!fr.faqatRender}`, { ...asos, ...fr, tur: uv ? 'lavha' : 'hajm', rasm: uv ? m.map! : null, shaffof: op, soya: o.castShadow }, b, uv);
    }
  };
  for (const o of loyiha) { o.updateWorldMatrix(true, true); yur(o); }
  for (const u of uyum.values()) qismlar.push({ ...u.q, geo: yigish(u) });
  for (const l of nus.values()) {
    const soni = l.reduce((s, x) => s + x.o.count, 0), mat = new Float32Array(soni * 16), rang = l[0].o.instanceColor ? new Float32Array(soni * 3) : null; let j = 0;
    for (const { o } of l) for (let i = 0; i < o.count; i++, j++) { o.getMatrixAt(i, M4); M4.premultiply(o.matrixWorld).toArray(mat, j * 16); if (rang) for (let s = 0; s < 3; s++) rang[j * 3 + s] = o.instanceColor!.array[i * 3 + s]; }
    const { o, mat: m } = l[0]; qismlar.push({ tur: 'nusxa', geo: ulush(o.geometry), rasm: null, rang: m.color!.getHex(), shaffof: m.transparent ? m.opacity : 1, tartib: 0, soya: o.castShadow, yuza: null, nusxa: { soni, mat, rang }, atrof: false });
  }
  qismlar.sort((a, b) => a.tartib - b.tartib);

  // atrof (shahar): katta boʻlishi mumkin — nusxa olinmaydi, Lab geometriyasi oʻz joyida chiziladi
  const atrofga = (o: THREE.Object3D): void => {
    if (yashirin(o) || o.userData.ownColor) return; for (const c of o.children) atrofga(c);
    const X = o as THREE.Mesh, g = X.geometry as THREE.BufferGeometry | undefined, m = X.material as Mat | undefined; if (!g?.attributes.position || !m?.color || Array.isArray(m) || chizma(o, m)) return;
    const im = o as THREE.InstancedMesh, daraxt = im.isInstancedMesh, tekis = !!(m as THREE.MeshBasicMaterial).isMeshBasicMaterial || o.name === 'relyef'; if (daraxt && /daraxtlar/.test(o.name)) tojlar(im);
    qismlar.push({ tur: daraxt ? 'nusxa' : (o as THREE.Line).isLine ? 'chiziq' : tekis ? 'yer' : 'hajm', geo: ulush((o as THREE.Line).isLine ? kesmalar(o as THREE.Line) : g), rasm: null, rang: m.color.getHex(), shaffof: m.transparent && !tekis ? m.opacity : 1, tartib: tekis ? o.renderOrder : 0, soya: o.castShadow, yuza: ATROF_YER[o.name] ?? null,
      ...(daraxt ? { nusxa: { soni: im.count, mat: im.instanceMatrix.array as Float32Array, rang: (im.instanceColor?.array as Float32Array | undefined) ?? null } } : {}), atrof: true, joy: o.matrixWorld.clone() });
  };
  for (const o of atrof) { o.updateWorldMatrix(true, true); atrofga(o); }
  return { qismlar, toj };
}
