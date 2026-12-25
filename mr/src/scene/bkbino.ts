/**
 * Binokorda tahrirlangan bino sahnada (24.12.2026). Toʻliq koʻrinishi tayyor boʻlsa (scene/bktoliq.ts) — Binokordagi yuzalarning oʻzi: fasad boʻrtmasi, romlar, balkonlar, tom.
 * Boʻlmasa — yengil shakl (core/bkshakl.ts): devor, deraza, balkon, terrasa, tom. Ikkalasida ham bino oʻz qoplamasi rangida turadi («Nozik» da atrofdagi seksiyalar oq);
 * konturi boshqa binolarniki bilan bir xil: «Nozik» da siyoh (nozik.ts), qolgan uslublarda qirra chiziqlari. Uslub rangini `restyle` beradi.
 */
import * as THREE from 'three';
import { bkDunyo, bkYuzalar, type BkRom, type BkYengil, type BkYuza, type P2, chokmi, teng } from '../core/bkshakl';
import { flatten, Ink, pen, type FinePal, type Pen } from './nozik';
import type { ToliqQism } from './bktoliq';

export interface BkQur {
  bid: string; /** binoning yer sathi, m */ base: number; sel: boolean; /** boshqa bino tanlangan — bu bino sokin */ dim: boolean;
  /** «Nozik» ranglari; null — oddiy uslub */ fine: FinePal | null; /** tanlov chizigʻi rangi */ selC: string;
  /** hamma yuzasi shu rangda, derazasiz («Funksiya ranglari», varaq uslublari) */ bitta: number | null; /** oddiy uslubdagi qirra chizigʻi */ chiziq: () => THREE.LineBasicMaterial;
  /** toʻliq koʻrinishi, tayyor boʻlsa */ toliq?: ToliqQism[] | null;
}
type V3 = [number, number, number];
const yuza2 = (U: P2[]) => U.reduce((s, p, i) => { const n = U[(i + 1) % U.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0);
/** Yuzaning uchburchaklari: nuqtalar tartibi (demak, tashqi tomoni ham) saqlanadi */
function uchburchaklar(f: BkYuza): number[][] {
  const U = f.U; if (!U) return f.P.slice(2).map((_, i) => [0, i + 1, i + 2]); const s = Math.sign(yuza2(U));
  return THREE.ShapeUtils.triangulateShape(U.map(p => new THREE.Vector2(p[0], p[1])), []).map(([a, b, c]) => (Math.sign(yuza2([U[a], U[b], U[c]])) === s ? [a, b, c] : [a, c, b]));
}
const juft = (L: number[]): P2[] => { const P: P2[] = []; for (let i = 0; i < L.length; i += 2) P.push([L[i] * 10, L[i + 1] * 10]); return P; };
/** Konturning haqiqiy burchaklari: yoy boʻylab mayda burilishlarda tik chiziq chizilmaydi */
const burchaklar = (P: P2[]) => P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], l = Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]); return l > 0 && Math.abs(u[0] * v[1] - u[1] * v[0]) / l > 0.42; });
const choksiz = (Q: P2[]) => Q.filter((_, i) => !chokmi(Q, i) && !chokmi(Q, (i + Q.length - 1) % Q.length));
/** Q konturining tomonlari boʻlaklarga: umumiy — shu joyda N konturi ham oʻtadi (devor yuqoriga uzluksiz davom etadi) */
function bolaklar(Q: P2[], N: P2[]): { a: P2; b: P2; umumiy: boolean }[] {
  const out: { a: P2; b: P2; umumiy: boolean }[] = [];
  Q.forEach((a, i) => {
    const b = Q[(i + 1) % Q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) return; const u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], T: [number, number][] = [];
    N.forEach((c, j) => { const d = N[(j + 1) % N.length], uz = (p: P2) => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]), t = (p: P2) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; if (uz(c) > 15 || uz(d) > 15) return; const t0 = Math.max(0, Math.min(t(c), t(d))), t1 = Math.min(l, Math.max(t(c), t(d))); if (t1 - t0 > 10) T.push([t0, t1]); });
    const nuqta = (t: number): P2 => [a[0] + u[0] * t, a[1] + u[1] * t]; let z = 0; for (const [t0, t1] of T.sort((p, q) => p[0] - q[0])) { if (t0 > z + 10) out.push({ a: nuqta(z), b: nuqta(t0), umumiy: false }); if (t1 > z) out.push({ a: nuqta(Math.max(z, t0)), b: nuqta(t1), umumiy: true }); z = Math.max(z, t1); }
    if (z < l - 10) out.push({ a: nuqta(z), b, umumiy: false });
  });
  return out;
}
/** Tom sathi: raqam yozuvi va tanlov konturi uchun, mm (Binokor sathida). Qiya tomda — eng baland nuqtasi */
export function bkTomi(y: BkYengil): { z: number; /** parapet usti */ chet: number; ring: P2[]; qutilar: { ring: P2[]; z: number }[] } {
  const z = y.q.reduce((s, q) => s + q[0] * q[1] * 10, 0), ring = juft(y.k[y.q[y.q.length - 1][2]]), r = y.r;
  if ('f' in r) return { z: Math.max(z, ...r.f.flatMap(f => f.filter((_, i) => i > 0 && i % 3 === 0).map(v => v * 10))), chet: z, ring, qutilar: [] };
  return { z: z + r.o * 10, chet: z + (r.o + r.p) * 10, ring, qutilar: r.e.map(([x0, y0, x1, y1, , b]) => ({ ring: juft([x0, y0, x1, y0, x1, y1, x0, y1]), z: b * 10 })) };
}

/** Toʻliq koʻrinish qismlari oʻz oʻqlarida turadi (geometriya qayta hisoblanmaydi), binoning joyiga matritsa bilan qoʻyiladi. Bosish yengil shaklning koʻrinmas toʻrida: minglab uchburchak tekshirilmaydi */
const bosilmas = () => {}, SHAFFOF: Partial<Record<ToliqQism['t'], number>> = { o: 0.34, t: 0.62 };
function toliqQismlar(R: BkRom, L: ToliqQism[], q: BkQur): THREE.Object3D[] {
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(R.u[0], 0, -R.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(R.d[0], 0, -R.d[1])).setPosition(R.O[0], q.base, -R.O[1]), xira = new THREE.Color(0xf4f3f0);
  return L.map(({ t, c, g }) => {
    const a = SHAFFOF[t], m = new THREE.MeshLambertMaterial({ color: q.dim ? new THREE.Color(c).lerp(xira, 0.6) : c, side: THREE.DoubleSide, shadowSide: THREE.BackSide, ...(g.attributes.color ? { vertexColors: true } : {}), ...(a ? { transparent: true, opacity: a, depthWrite: false } : {}) });
    m.userData.soyali = true; if (q.fine) flatten(m); const o = new THREE.Mesh(g, m); o.applyMatrix4(M); o.castShadow = t !== 'o'; o.receiveShadow = true; o.raycast = bosilmas; if (a) o.renderOrder = 12; o.userData.bid = q.bid; o.userData.bkRang = o.userData.toliq = true; return o;
  });
}

export function bkBino(R: BkRom, y: BkYengil, q: BkQur): THREE.Object3D[] {
  const out: THREE.Object3D[] = [], W = (x: number, z: number, d: number): V3 => { const w = bkDunyo(R, x, d); return [w[0], q.base + z / 1000, -w[1]]; }, toliq = q.bitta == null ? q.toliq ?? null : null; if (toliq) out.push(...toliqQismlar(R, toliq, q));
  const CHOK = y.k.flatMap(k => { const Q = juft(k); return Q.flatMap((a, i): [P2, P2][] => (chokmi(Q, i) ? [[a, Q[(i + 1) % Q.length]]] : [])); }), ichki = (f: BkYuza) => !f.U && f.P.length === 4 && CHOK.some(([a, b]) => f.P.every(p => { const d: P2 = [p[0], p[2]]; return teng(d, a) || teng(d, b); }));
  /* yuzalar: rang va turi boʻyicha bittadan toʻr — bino necha derazali boʻlmasin, sahnaga 5–10 ta obyekt qoʻshiladi */
  const toplam = new Map<string, number[]>(), qirra: number[] = [], oyna = new Map<string, number[]>();   // oyna — har uchining yuzadagi oʻrni va yuza oʻlchami, m: rom chizigʻini sheyder shundan chizadi
  for (const f of bkYuzalar(y)) {
    if (ichki(f)) continue; if (f.k && (toliq || q.bitta != null)) continue; const tur = f.k ? 'oyna' : f.U ? 'tom' : 'devor', kalit = toliq || q.bitta != null ? tur : `${tur}|${f.c}`, V = f.P.map(p => W(...p)); let L = toplam.get(kalit), O = oyna.get(kalit); if (!L) { toplam.set(kalit, L = []); if (f.k) oyna.set(kalit, O = []); }
    const en = Math.hypot(V[1][0] - V[0][0], V[1][2] - V[0][2]), bal = V[2][1] - V[1][1], UV = [[0, 0], [en, 0], [en, bal], [0, bal]];   // oyna doim toʻrtburchak: past chap, past oʻng, yuqori oʻng, yuqori chap
    for (const [a, b, c] of uchburchaklar(f)) { if (O) for (const i of [a, b, c]) O.push(UV[i][0], UV[i][1], en, bal); L.push(...V[a], ...V[b], ...V[c]); if (!f.k && !q.fine) qirra.push(...V[a], ...V[b], ...V[c]); }
  }
  for (const [kalit, L] of toplam) {
    const [tur, c] = kalit.split('|'), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.computeVertexNormals(); const O = oyna.get(kalit); if (O) g.setAttribute('nzO', new THREE.Float32BufferAttribute(O, 4));
    const m = new THREE.MeshLambertMaterial({ color: q.bitta ?? (q.dim ? (tur === 'oyna' ? 0xe4e7e8 : 0xf4f3f0) : c), side: THREE.DoubleSide, shadowSide: THREE.BackSide, ...(tur === 'oyna' ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 } : {}) }); if (q.fine) flatten(m, O ? 'oyna' : false);
    const o = new THREE.Mesh(g, m); o.castShadow = tur !== 'oyna'; o.receiveShadow = true; o.userData.bid = q.bid; if (toliq) o.visible = false; else if (q.bitta == null) o.userData.bkRang = true; out.push(o);
  }
  /* chiziqlar */
  if (!q.fine) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(qirra, 3)); const e = new THREE.EdgesGeometry(g, 25); g.dispose();
    const l = new THREE.LineSegments(e, q.sel ? new THREE.LineBasicMaterial({ color: 0x2a6fb0, depthTest: false, transparent: true, opacity: 0.9 }) : q.chiziq()); if (q.sel) l.renderOrder = 30; out.push(l); return out;
  }
  const P = q.fine, ink = new Ink(), kok = new Ink(), K = q.dim ? 0.4 : 1, p = (w: number, a: number, z = 0): Pen => pen(P.ink, w, a * K, z), TK = pen(q.selC, 1.7, 1, 0.1), YER = 340, T = bkTomi(y), qiya = 'f' in y.r;
  const seg = (a: P2, za: number, b: P2, zb: number, k: Pen, I = ink) => { const A = W(a[0], za, a[1]), B = W(b[0], zb, b[1]); I.seg(...A, ...B, k); }, aylana = (Q: P2[], z: number, k: Pen, I = ink) => Q.forEach((a, i) => { if (!chokmi(Q, i)) seg(a, z, Q[(i + 1) % Q.length], z, k, I); });
  const guruh: { k: number; Q: P2[]; z0: number; z1: number }[] = []; let z = 0;
  y.q.forEach(([n, h, k]) => { for (let i = 0; i < n; i++) { const o = guruh[guruh.length - 1]; if (z > 0 && o?.k === k && !toliq) aylana(o.Q, z, p(0.5, 0.13, 0.03)); if (o?.k === k) o.z1 += h * 10; else guruh.push({ k, Q: juft(y.k[k]), z0: z, z1: z + h * 10 }); z += h * 10; } });
  guruh.forEach((o, i) => {
    const kel = guruh[i + 1], ost = guruh[i - 1], tepa = kel ? o.z1 : T.chet, B = burchaklar(o.Q).filter(a => choksiz(o.Q).includes(a)), z0 = i ? o.z0 : YER;
    for (const I of q.sel ? [ink, kok] : [ink]) {
      const s = I === kok; B.forEach(a => seg(a, z0, a, tepa, s ? TK : p(0.75, 0.72), I));
      if (!kel) { if (!qiya) aylana(o.Q, tepa, s ? TK : p(1.05, 0.95), I); } else for (const e of bolaklar(o.Q, kel.Q)) if (!e.umumiy) seg(e.a, tepa, e.b, tepa, s ? TK : p(1.05, 0.95), I); else if (!s && !toliq) seg(e.a, tepa, e.b, tepa, p(0.5, 0.13, 0.03), I);   // devor yuqorida davom etsa — faqat xira qavat chizigʻi
      if (!ost) aylana(o.Q, YER, s ? TK : p(0.6, 0.6), I); else for (const e of bolaklar(o.Q, ost.Q)) if (!e.umumiy) seg(e.a, z0, e.b, z0, s ? TK : p(0.75, 0.6), I);
    }
  });
  if (!toliq) for (const e of T.qutilar) { aylana(e.ring, e.z, p(0.55, 0.52)); e.ring.forEach(a => seg(a, T.z, a, e.z, p(0.55, 0.52))); }   // toʻliq koʻrinishda tomdagi daraxt va soyabonning oʻzi bor, qutisi emas
  if ('f' in y.r) {   // qiya tom: qirralar yuzalarning oʻzidan; fronton kabi tik yuzalar qoʻshilmaydi, ular pastdagi devorning davomi
    const L: number[] = []; for (const [, ...f] of y.r.f) { const V: V3[] = [], U: P2[] = []; for (let i = 0; i < f.length; i += 3) { V.push(W(f[i] * 10, f[i + 2] * 10, f[i + 1] * 10)); U.push([f[i], f[i + 1]]); } if (Math.abs(yuza2(U)) < 1000) continue; V.slice(2).forEach((_, i) => L.push(...V[0], ...V[i + 1], ...V[i + 2])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const e = new THREE.EdgesGeometry(g, 12), v = e.attributes.position.array; ink.pairs(v, p(0.9, 0.85, 0.05)); if (q.sel) kok.pairs(v, TK); g.dispose(); e.dispose();
  }
  /* balkon va terrasa toʻsiqlari */
  let zq = 0; const T1 = 1100, PL = 180, bal = p(0.5, 0.45, 0.04);
  if (!toliq) y.q.forEach(([n, h, , , b]) => { for (let i = 0; i < n; i++) { for (const L of y.b[b]) { const N = juft(L); N.slice(0, -1).forEach((a, j) => { seg(a, zq + T1, N[j + 1], zq + T1, bal); seg(a, zq - PL, N[j + 1], zq - PL, bal); }); N.forEach(a => seg(a, zq - PL, a, zq + T1, bal)); } zq += h * 10; } });
  if (!toliq) for (const [z0, ...L] of y.p) { const N = juft(L); N.slice(0, -1).forEach((a, j) => seg(a, z0 * 10 + T1, N[j + 1], z0 * 10 + T1, bal)); N.forEach(a => seg(a, z0 * 10, a, z0 * 10 + T1, bal)); }
  for (const m of [ink.mesh(13), kok.mesh(14)]) if (m) out.push(m);
  return out;
}
