/**
 * Kuzov qobigʻi: silliq yuza (kontur × balandlik) + unga oʻyib tushirilgan qismlar (oyna, eshik, chiroq, chok, boʻyoq).
 * Qismlar yuzaga yopishtirilmaydi, uchburchaklar kesiladi — shuning uchun oyna kuzov bilan bir tekis va egrilikni takrorlaydi.
 * Oʻqlar: +Y tepaga, +Z old tomon, oʻng tomon −X.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type N6 = number[];                       // x y z nx ny nz
interface Tri { v: N6[]; m: string }
export type Pt = [number, number];
export type View = 'ong' | 'chap' | 'old' | 'orqa' | 'tepa';
const UV: Record<View, (p: N6) => Pt> = { ong: p => [p[2], p[1]], chap: p => [p[2], p[1]], old: p => [p[0], p[1]], orqa: p => [p[0], p[1]], tepa: p => [p[0], p[2]] };
const FACE: Record<View, (p: N6) => number> = { ong: p => -p[3], chap: p => p[3], old: p => p[5], orqa: p => -p[5], tepa: p => p[4] };

/** Chiziqli-silliq (monoton kubik) interpolyatsiya */
export function curve(pts: Pt[]): (x: number) => number {
  const n = pts.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * pts[i + 1][1] + (b - a) * h * m[i + 1];
  };
}
/** Yumaloq burchakli koʻpburchak (qavariq) */
export function round(p: Pt[], r: number, seg = 3): Pt[] {
  const o: Pt[] = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, la * 0.48, lc * 0.48);
    const s: Pt = [b[0] + (a[0] - b[0]) / la * k, b[1] + (a[1] - b[1]) / la * k], e: Pt = [b[0] + (c[0] - b[0]) / lc * k, b[1] + (c[1] - b[1]) / lc * k];
    for (let j = 0; j <= seg; j++) { const t = j / seg, q = 1 - t; o.push([q * q * s[0] + 2 * q * t * b[0] + t * t * e[0], q * q * s[1] + 2 * q * t * b[1] + t * t * e[1]]); }
  }
  return o;
}
export const rect = (u0: number, v0: number, u1: number, v1: number, r = 0, seg = 3): Pt[] => { const p: Pt[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; return r ? round(p, r, seg) : p; };
export const line = (a: Pt, b: Pt, w: number): Pt[] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / l * w / 2, y = (b[0] - a[0]) / l * w / 2; return [[a[0] + x, a[1] + y], [a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y]]; };

export class Qobiq {
  tris: Tri[] = [];
  /** Toʻr (qatorlar × ustunlar, +X tomoni) → ikki tomonga aks ettirilgan silliq yuza */
  grid(P: THREE.Vector3[][], m: string, mirror = true): this {
    const R = P.length, C = P[0].length, nn = P.map(r => r.map(() => new THREE.Vector3())), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), q: [number, number][][] = [];
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      q.push([[i, j], [i, j + 1], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i + 1, j]]);
    }
    let sg = 0;
    const fn = q.map(t => { const [a, b, c] = t.map(([i, j]) => P[i][j]); const f = new THREE.Vector3().crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)); sg += f.x; return f; });
    const flip = sg < 0; if (flip) fn.forEach(f => f.negate());
    q.forEach((t, k) => t.forEach(([i, j]) => nn[i][j].add(fn[k])));
    // simmetriya oʻqidagi va ustma-ust tushgan nuqtalar normalini birlashtirish
    const at = new Map<string, THREE.Vector3>(), key = (p: THREE.Vector3) => `${Math.round(p.x * 5e3)},${Math.round(p.y * 5e3)},${Math.round(p.z * 5e3)}`;
    P.forEach((r, i) => r.forEach((p, j) => { const k = key(p), s = at.get(k) ?? new THREE.Vector3(); s.add(nn[i][j]); at.set(k, s); }));
    const V = P.map(r => r.map(p => { const s = at.get(key(p))!.clone(); if (Math.abs(p.x) < 1e-4 && mirror) s.x = 0; s.normalize(); return [p.x, p.y, p.z, s.x, s.y, s.z]; }));
    q.forEach((t, k) => {
      if (fn[k].lengthSq() < 1e-14) return;
      const v = t.map(([i, j]) => V[i][j]), o = flip ? [v[0], v[2], v[1]] : v;
      this.tris.push({ v: o, m });
      if (mirror) this.tris.push({ v: [o[0], o[2], o[1]].map(p => [-p[0], p[1], p[2], -p[3], p[4], p[5]]), m });
    });
    return this;
  }
  /** Proyeksiyadagi qavariq koʻpburchak ichini `m` materialiga oʻtkazish. only — faqat shu materiallardan kesiladi */
  cut(view: View, poly: Pt[], m: string, only?: string[], min = 0.25): this {
    const uv = UV[view], face = FACE[view];
    let ar = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; ar += a[0] * b[1] - b[0] * a[1]; });
    const P = ar < 0 ? [...poly].reverse() : poly, us = P.map(p => p[0]), vs = P.map(p => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const ed = P.map((p, i) => [p, P[(i + 1) % P.length]] as const).sort((p, q) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));   // uzun qirralar oldin: mayda boʻlaklar kamayadi
    const out: Tri[] = [];
    for (const t of this.tris) {
      const w = t.v.map(uv);
      if ((only && !only.includes(t.m)) || t.v[0].length < 6 || (face(t.v[0]) + face(t.v[1]) + face(t.v[2])) / 3 < min
        || Math.max(w[0][0], w[1][0], w[2][0]) <= u0 || Math.min(w[0][0], w[1][0], w[2][0]) >= u1 || Math.max(w[0][1], w[1][1], w[2][1]) <= v0 || Math.min(w[0][1], w[1][1], w[2][1]) >= v1) { out.push(t); continue; }
      let cur = t.v; const rest: N6[][] = [];
      for (let i = 0; i < P.length && cur.length > 2; i++) {
        const [a, b] = ed[i], ex = b[0] - a[0], ey = b[1] - a[1], ln = Math.hypot(ex, ey); if (ln < 1e-9) continue;
        const ds = cur.map(p => { const q = uv(p), d = (ex * (q[1] - a[1]) - ey * (q[0] - a[0])) / ln; return Math.abs(d) < 1e-6 ? 0 : d; }), I: N6[] = [], O: N6[] = [];
        cur.forEach((p, k) => { const k2 = (k + 1) % cur.length, d = ds[k], e = ds[k2]; if (d >= 0) I.push(p); if (d <= 0) O.push(p); if (d * e < 0) { const f = d / (d - e), q = p.map((c, z) => c + (cur[k2][z] - c) * f); I.push(q); O.push(q); } });
        if (O.length > 2 && ds.some(d => d < 0)) rest.push(O);
        cur = ds.some(d => d > 0) ? I : [];
      }
      if (cur.length < 3 || area(cur) < 1e-8) { out.push(t); continue; }
      const fan = (p: N6[], mm: string): void => { for (let k = 1; k + 1 < p.length; k++) { const v = [p[0], p[k], p[k + 1]]; if (area(v) > 1e-9) out.push({ v, m: mm }); } };
      fan(cur, m); rest.forEach(r => fan(r, t.m));
    }
    this.tris = out; return this;
  }
  geo(): Map<string, THREE.BufferGeometry> {
    const by = new Map<string, number[][]>(); this.tris.forEach(t => { const a = by.get(t.m) ?? [[], []]; t.v.forEach(p => { const l = Math.hypot(p[3], p[4], p[5]) || 1; a[0].push(p[0], p[1], p[2]); a[1].push(p[3] / l, p[4] / l, p[5] / l); }); by.set(t.m, a); });
    const o = new Map<string, THREE.BufferGeometry>();
    by.forEach(([p, n], m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.set(m, mergeVertices(g, 1e-4)); });
    return o;
  }
}
function area(p: N6[]): number { const s = [0, 0, 0]; for (let k = 1; k + 1 < p.length; k++) { const a = [0, 1, 2].map(i => p[k][i] - p[0][i]), b = [0, 1, 2].map(i => p[k + 1][i] - p[0][i]); s[0] += a[1] * b[2] - a[2] * b[1]; s[1] += a[2] * b[0] - a[0] * b[2]; s[2] += a[0] * b[1] - a[1] * b[0]; } return Math.hypot(s[0], s[1], s[2]) / 2; }

export interface Uch { len: number; n: number; prof?: (y: number) => number; ta?: number }   // tumshuq: uzunligi, superellips darajasi, yon profil siljishi, taʼsir uzunligi
export interface Arka { z: number; r: number; y: number }
/** Uzun kuzov (avtobus, tramvay): kontur × balandlik qatorlari + tom */
export function uzunKuzov(o: { L: number; W: number; y0: number; H: number; old?: Uch; orqa?: Uch; arka: Arka[]; ys: number[]; ich: (y: number) => number; tomR: number; tomIch: number }, m = 'kuzov'): Qobiq {
  const h = o.L / 2, a = h - (o.old?.len ?? 0), b = -h + (o.orqa?.len ?? 0), col: Pt[] = [], K = 9;
  const end = (u: Uch, z: number, s: 1 | -1): Pt[] => Array.from({ length: K }, (_, i) => { const t = (i + 1) / K * Math.PI / 2; return [Math.pow(Math.max(0, Math.cos(t)), 2 / u.n), z + s * u.len * Math.pow(Math.sin(t), 2 / u.n)] as Pt; });
  const zs = new Set<number>([b, a]);
  o.arka.forEach(k => { for (let i = 0; i <= 12; i++) zs.add(+(k.z - k.r * Math.cos(i / 12 * Math.PI)).toFixed(4)); });
  if (o.orqa) end(o.orqa, b, -1).reverse().forEach(p => col.push(p));
  [...zs].sort((p, q) => p - q).forEach(z => col.push([1, z]));
  if (o.old) end(o.old, a, 1).forEach(p => col.push(p));
  const bot = (z: number): number => { let y = o.y0; o.arka.forEach(k => { const d = k.r * k.r - (z - k.z) ** 2; if (d > -1e-6) y = Math.max(y, k.y + Math.sqrt(Math.max(0, d))); }); return y; };
  const pt = (c: Pt, y: number, ins: number): THREE.Vector3 => {
    const [f, z] = c; let zz = z; const w = o.W / 2 - ins;
    const sh = (u: Uch | undefined, s: 1 | -1): void => { if (!u?.prof) return; const T = u.ta ?? 2, d = Math.max(0, Math.min(1, 1 - (h - s * z) / T)); zz -= s * u.prof(y) * d * d * (3 - 2 * d); };
    sh(o.old, 1); sh(o.orqa, -1);
    return new THREE.Vector3(f * w, y, zz);
  };
  const rows: THREE.Vector3[][] = [col.map(c => pt(c, bot(c[1]), o.ich(o.y0)))];
  o.ys.forEach(y => rows.push(col.map(c => pt(c, Math.max(y, bot(c[1]) + 0.02), o.ich(y)))));
  const yt = o.ys[o.ys.length - 1], hh = o.H - yt;
  // tom qirrasi — chorak ellips; oldi va orqasi ham shu boʻyicha ichkariga
  const zin = (c: Pt, k: number): Pt => { const nf = o.old ? Math.max(0, (c[1] - a) / (o.old.len || 1)) : 0, nb = o.orqa ? Math.max(0, (b - c[1]) / (o.orqa.len || 1)) : 0; return [c[0], c[1] - nf * k + nb * k]; };
  for (let i = 1; i <= 4; i++) { const t = i / 4 * Math.PI / 2, k = o.tomR * (1 - Math.cos(t)); rows.push(col.map(c => pt(zin(c, k), yt + hh * Math.sin(t) * 0.94, o.ich(yt) + k * (c[0] > 0.01 ? 1 : 0)))); }
  [0.5, 0].forEach(f => rows.push(rows[o.ys.length + 4].map(p => new THREE.Vector3(p.x * f, yt + hh * (f ? 0.985 : 1), p.z))));
  return new Qobiq().grid(rows, m);
}
