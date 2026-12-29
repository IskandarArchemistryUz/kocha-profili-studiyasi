/** ДБН Б.2.2-12:2019 (Зміна № 1), 6.1.16.2, 6.1.18 va 6.1.26.
 * 15/20 m — fasadlar orasidagi masofa. Qirraning uzunligiga bunday shart yoʻq.
 * Qavatlar maʼlum boʻlsa, ularni bino balandligidan qayta taxmin qilmaymiz. */
import { signedArea, type XY } from './geo';

export const uaFacadeGap = (floors: number): number => floors <= 3 ? 15 : 20;
export const GAP_EPS = 1e-6; // faqat koordinata konversiyasidagi sonli xatolik, m
type Edge = { a: XY; b: XY; u: XY; n: XY; len: number; k: number };
type Face = { ring: XY[]; edges: Edge[]; x0: number; y0: number; x1: number; y1: number };
export interface Facing { d: number; seg: [XY, XY]; i: number; j: number }

export function facadeShape(ring: XY[], blind: readonly number[] = []): Face {
  const sign = signedArea(ring) > 0 ? 1 : -1, edges: Edge[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  ring.forEach((a,k) => {
    x0 = Math.min(x0,a[0]); y0 = Math.min(y0,a[1]); x1 = Math.max(x1,a[0]); y1 = Math.max(y1,a[1]);
    const b = ring[(k+1)%ring.length], x = b[0]-a[0], y = b[1]-a[1], len = Math.hypot(x,y);
    if (len <= GAP_EPS || blind.includes(k)) return;
    const u: XY = [x/len,y/len];
    edges.push({ a, b, u, n: [sign*u[1],-sign*u[0]], len, k });
  });
  return { ring, edges, x0, y0, x1, y1 };
}

const along = (p: XY, e: Edge, v: XY) => (p[0]-e.a[0])*v[0] + (p[1]-e.a[1])*v[1];
const ahead = (p: XY, e: Edge) => along(p,e,e.n);

// Boshqa seksiya ikki fasad oʻrtasini yopsa, faqat yopilgan qismini chiqaramiz.
// Masalan, tutash qatordagi 1- va 3-seksiya orasida 2-seksiya bor.
function clipFront(r: XY[], e: Edge): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i+1)%r.length], da = ahead(a,e)-GAP_EPS, db = ahead(b,e)-GAP_EPS;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da/(da-db);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return out;
}

/** Tashqi normallari qarama-qarshi, proyeksiyalari ustma-ust tushgan ochiq
 * qismlarning eng tor joyi. Qiya qirralar ikkala tomondan ham oʻlchanadi. */
export function facingGap(A: Face, B: Face, all: Face[], limit: number): Facing | undefined {
  if (A.x0-B.x1 >= limit || B.x0-A.x1 >= limit || A.y0-B.y1 >= limit || B.y0-A.y1 >= limit) return;
  let best: Facing | undefined;
  function measure(e: Edge, f: Edge, reverse: boolean) {
    const p = along(f.a,e,e.u), q = along(f.b,e,e.u);
    const lo = Math.max(0,Math.min(p,q)), hi = Math.min(e.len,Math.max(p,q));
    if (hi-lo <= GAP_EPS) return; // burchakkina tegsa, roʻpara fasad yoʻq
    const a = ahead(f.a,e), slope = (ahead(f.b,e)-a)/(q-p);
    const gap = (s: number) => a + (s-p)*slope;
    // Bir-biriga tutash seksiyalarning seysmik choki ochiq fasad emas.
    // Shu ikki binoning ajralib turgan qanotlari alohida tekshiriladi.
    if (Math.abs(slope) < GAP_EPS && gap(lo) < 0.5 && hi-lo >= 0.6 * Math.min(e.len, f.len)) return;
    const small = Math.min(gap(lo),gap(hi));
    if (small <= GAP_EPS || small >= (best?.d ?? limit)-GAP_EPS) return;
    let spans = [[lo, hi]];
    const x0 = Math.min(e.a[0],e.b[0],f.a[0],f.b[0]), x1 = Math.max(e.a[0],e.b[0],f.a[0],f.b[0]);
    const y0 = Math.min(e.a[1],e.b[1],f.a[1],f.b[1]), y1 = Math.max(e.a[1],e.b[1],f.a[1],f.b[1]);
    for (const c of all) {
      if (c === A || c === B || c.x1 <= x0 || c.x0 >= x1 || c.y1 <= y0 || c.y0 >= y1) continue;
      const mid = clipFront(clipFront(c.ring,e),f);
      if (mid.length < 3) continue;
      const xs = mid.map(v=>along(v,e,e.u)), l = Math.min(...xs), h = Math.max(...xs);
      if (l >= hi || h <= lo) continue;
      spans = spans.flatMap(([s,t]) => [[s,Math.min(t,l)],[Math.max(s,h),t]].filter(([u,v])=>v-u>GAP_EPS));
      if (!spans.length) return;
    }
    for (const [l,h] of spans) {
      const s = slope < 0 ? h : l, d = gap(s);
      if (d >= (best?.d ?? limit)-GAP_EPS) continue;
      const v: XY = [e.a[0]+s*e.u[0],e.a[1]+s*e.u[1]], w: XY = [v[0]+d*e.n[0],v[1]+d*e.n[1]];
      best = reverse ? { d, seg: [w,v], i: f.k, j: e.k } : { d, seg: [v,w], i: e.k, j: f.k };
    }
  }
  for (const e of A.edges) for (const f of B.edges) {
    const dot = e.n[0]*f.n[0]+e.n[1]*f.n[1];
    if (dot > -0.7) continue; // core/ends bilan bir xil qarama-qarshilik mezoni
    measure(e,f,false);
    if (dot > -1+1e-12) measure(f,e,true);
  }
  return best;
}
