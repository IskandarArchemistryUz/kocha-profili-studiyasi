/**
 * Seksiya oʻqlari (egasi 08.12, seksiya generatori 2-bosqich, `claude/seksiya-mantiq-tahlil-08-12.md` 11–16-boʻlimlar).
 *
 * Konstruktiv toʻr (`structGrid`) bino boʻyicha — har qanot oʻz boʻlagi (GridBlock). Chizmada esa har seksiyaning **bitta toʻri**:
 *  - nomlar har seksiyada 1 va A dan (egasi 08.12: «har seksiya 1 / A dan»; 05.11 dagi «bino boʻyicha yagona» oʻrniga);
 *  - bitta qoida (egasi 08.12 kech): chizmada tik oʻqlar — raqamlar (chapdan oʻngga), yotiq oʻqlar — harflar (pastdan yuqoriga);
 *    qiyshiq qanot oʻqlari — yaqin yoʻnalish boʻyicha, shtrix bilan (5′, E′); chok / seksiya chegarasida — ikki oʻq, har seksiyaga alohida;
 *  - har oʻq seksiya konturi ichida uzluksiz (burchakdan oʻtib ikkinchi qanot fasadigacha), bir chiziqdagi oʻqlar — bitta nom;
 *  - harflar lotincha (I va O yoʻq — 1 va 0 bilan adashmasin); rus interfeysida — kirillcha (GOST 21.101 roʻyxati).
 */
import { obb2, type XY } from './geo';
import polygonClipping from 'polygon-clipping';
import { ptOf, LETTERS, LETTERS_CYR, type StructGrid } from './axes';

export interface SecAxis {
  /** nom: «3», «12′», «B», «E′» (chok oʻqi — oddiy nom, har seksiyada alohida) */ id: string;
  /** raqamli (asosiy qanotga koʻndalang) yoki harfli */ fam: 'num' | 'let';
  /** qiyshiq qanot oʻqi */ prime: boolean;
  /** antiseysmik chok oʻqi */ joint: boolean;
  /** yoysimon bino: konsentrik oʻqning qolgan boʻlaklari — chizigʻi bor, nomi birinchi boʻlakda yozilgan */ quiet?: boolean; /** yorliq shu uchida tursin (yoysimon binoning ochiq uchi) */ side?: 'l' | 'r';
  /** chiziq: nuqta + birlik yoʻnalish; segs — seksiya konturi ichidagi boʻlaklar (t, m) */ p: XY; d: XY; segs: [number, number][];
  /** pogʻona qavati: oʻqning asosiy qavat konturidagi chetlari (t) — yorliq terrasadan tashqarida, hamma qavatda bir joyda turadi */ far?: [number, number];
}

const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
const at = (p: XY, d: XY, t: number): XY => [p[0] + d[0] * t, p[1] + d[1] * t];

/** Chiziqning kontur ichidagi boʻlaklari (t oraliqlari) */
function inside(p: XY, d: XY, ring: XY[]): [number, number][] {
  const ts: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], e: XY = [b[0] - a[0], b[1] - a[1]], den = cross(d, e);
    if (Math.abs(den) < 1e-12) continue;
    const w: XY = [a[0] - p[0], a[1] - p[1]], t = cross(w, e) / den, u = cross(w, d) / den;
    if (u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    if (ts[i + 1] - ts[i] < 1e-3 || !pin(at(p, d, (ts[i] + ts[i + 1]) / 2), ring)) continue;
    const l = out[out.length - 1];
    if (l && ts[i] - l[1] < 1e-3) l[1] = ts[i + 1]; else out.push([ts[i], ts[i + 1]]);
  }
  return out;
}
/** Fasad ustidagi chiziq (kontur qirrasida) — biroz ichkariga surib tekshiriladi */
function insideTol(p: XY, d: XY, ring: XY[]): [number, number][] {
  const s = inside(p, d, ring); if (s.length) return s;
  const n: XY = [-d[1], d[0]], len = (q: [number, number][]) => q.reduce((t, [a, b]) => t + b - a, 0);
  return [0.03, -0.03].map(e => inside(at(p, n, e), d, ring)).sort((x, y) => len(y) - len(x))[0];
}
function overlapArea(a: XY[], b: XY[]): number {
  try {
    const P = (r: XY[]) => [[...r, r[0]].map(q => [q[0], q[1]] as [number, number])];
    const m = polygonClipping.intersection(P(a) as never, P(b) as never);
    let s = 0; for (const poly of m) for (const [k, rr] of (poly as [number, number][][]).entries()) { let A = 0; for (let i = 0; i + 1 < rr.length; i++) A += rr[i][0] * rr[i + 1][1] - rr[i + 1][0] * rr[i][1]; s += (k ? -1 : 1) * Math.abs(A) / 2; }
    return s;
  } catch { return 0; }
}

/**
 * Seksiya oʻqlari: grid — bino konstruktiv toʻri, ring — seksiya konturi (bino koordinatalarida).
 * base — shu seksiyaning asosiy qavatdagi konturi (22.12, pogʻonali bino): oʻq nomi hamma qavatda bir xil — torayganda «3» oʻqi «2» boʻlib qolmaydi.
 */
export function sectionAxes(g: StructGrid, ring: XY[], cyr = false, base?: XY[]): SecAxis[] {
  if (ring.length < 3 || !g.blocks.length) return [];
  const L = cyr ? LETTERS_CYR : LETTERS;
  const ov = g.blocks.map(b => overlapArea(b.ring, ring));
  const ri = ov.reduce((m, v, i) => (v > ov[m] ? i : m), 0); if (ov[ri] < 1) return [];
  // chizma bino OBB siga buriladi: Ub — gorizontal, Vb — tik; raqamlar chapdan oʻngga, harflar pastdan yuqoriga
  const Ub = obb2(g.ring).U, Vb: XY = [-Ub[1], Ub[0]];
  const U = Ub, V = Vb, s3 = Math.sin(3 * Math.PI / 180);
  type C = { p: XY; d: XY; fam: 'num' | 'let'; prime: boolean; joint: boolean; /** 08.12 tun: toʻr boʻlagi — oʻq faqat oʻz boʻlagida (qiyshiq qanot oʻqi boshqa qanotni kesmaydi) */ blk?: XY[][]; /** yoysimon bino: konsentrik oʻq — fasaddan masofasi va boʻlak tartibi */ arc?: { v: number; i: number }; /** yoysimon bino: radial oʻq uchidan uchigacha uzunligi — chekka oʻq fasad chizigʻida yotadi, kontur bilan kesib boʻlmaydi */ len?: number };
  const cs: C[] = [];
  // yoysimon bino: konsentrik oʻqlar masofalari — yoʻlak chetki boʻlakkacha yetmasa ham, harf bino uchida yoziladi
  // harflar binoning ochiq uchida turadi: chapda qoʻshni seksiya boʻlsa — oʻng uchida
  const ab = g.blocks.map((b, i) => ({ b, i, k: dot(ptOf(b, (b.u0 + b.u1) / 2, b.v0), U) })).filter(q => ov[q.i] >= 0.5 && q.b.x.some(a => a.l)).sort((x, y) => x.k - y.k);
  const openAt = (q: (typeof ab)[number], sgn: number) => { const c = ptOf(q.b, (q.b.u0 + q.b.u1) / 2, (q.b.v0 + q.b.v1) / 2), s = dot(q.b.U, U) < 0 ? -sgn : sgn; return !pin(at(c, q.b.U, s * ((q.b.u1 - q.b.u0) / 2 + 1.5)), g.ring); };
  const right = ab.length > 0 && !openAt(ab[0], -1) && openAt(ab[ab.length - 1], 1), ends = ab.length ? ab[right ? ab.length - 1 : 0].i : -1, lev: number[] = [];
  for (const v of ab.flatMap(q => q.b.y.map(a => a.pos - q.b.v0)).sort((x, y) => x - y)) if (!lev.length || v - lev[lev.length - 1] > 0.4) lev.push(v);
  // chiziq yoʻnalishi chizma boʻyicha: tik — raqam, yotiq — harf; qiyshiq — yaqin yoʻnalish, shtrix bilan
  const famOf = (d: XY): { fam: 'num' | 'let'; prime: boolean } => { const a = Math.abs(dot(d, U)), b = Math.abs(dot(d, V)); return { fam: b >= a ? 'num' : 'let', prime: Math.min(a, b) > s3 }; };
  g.blocks.forEach((b, bi) => {
    if (ov[bi] < 0.5) return;
    // 23.12 (egasi, K10): yoysimon bino boʻlagi — raqamli oʻqlar radial (oʻz chizigʻi bilan), harflilari fasadlarga konsentrik
    if (b.x.some(a => a.l)) {
      for (const a of b.x) if (a.kind !== 'sub' && a.kind !== 'joint' && a.l) { const [p, q] = a.l, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d: XY = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], back = dot(d, V) < 0, m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (insideTol(at(m, [-d[1], d[0]], -0.05), d, ring).length || insideTol(at(m, [-d[1], d[0]], 0.05), d, ring).length) cs.push({ p: back ? q : p, d: back ? [-d[0], -d[1]] : d, fam: 'num', prime: false, joint: false, len: l }); }
      for (const v of bi === ends ? lev : b.y.map(a => a.pos - b.v0)) cs.push({ p: ptOf(b, (b.u0 + b.u1) / 2, b.v0 + v), d: b.U, fam: 'let', prime: false, joint: false, blk: [b.ring], arc: { v, i: bi } });
      return;
    }
    const mv = (b.v0 + b.v1) / 2, mu = (b.u0 + b.u1) / 2;
    for (const a of b.x) if (a.kind !== 'sub') cs.push({ p: ptOf(b, a.pos, mv), d: b.V, ...famOf(b.V), joint: a.kind === 'joint', blk: [b.ring] });
    for (const a of b.y) cs.push({ p: ptOf(b, mu, a.pos), d: b.U, ...famOf(b.U), joint: false, blk: [b.ring] });
  });
  // 08.12 kech (egasi: «oʻqlar chokda ikkita boʻladi, ikkita seksiya uchun alohida»): antiseysmik chok — har seksiyaning oʻz oʻqi
  // chok chizigʻidan ½ chok eni oʻz tomoniga; chok yonidagi (≤ 0,4 m) toʻr oʻqi shu oʻq bilan almashtiriladi
  const jw = g.jointMm / 1000;
  for (const [c0, c1] of g.joints) {
    const L0 = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]); if (L0 < 1) continue;
    const dj: XY = [(c1[0] - c0[0]) / L0, (c1[1] - c0[1]) / L0], nj: XY = [-dj[1], dj[0]];
    // 08.12 tun: chok shu seksiyaga tegmasa (U / Z ning boshqa qanoti) — oʻtkazilmaydi
    const mid: XY = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2];
    if (!ring.some((p, i) => { const q = ring[(i + 1) % ring.length], ex = q[0] - p[0], ey = q[1] - p[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((mid[0] - p[0]) * ex + (mid[1] - p[1]) * ey) / l2)); return Math.hypot(p[0] + ex * t - mid[0], p[1] + ey * t - mid[1]) < 1.0; }) && !pin(mid, ring)) continue;
    for (const sd of [1, -1]) {
      const pj = at(c0, nj, sd * jw / 2), sg = insideTol(pj, dj, ring);
      if (sg.reduce((t, [a, b]) => t + b - a, 0) < 0.5) continue;
      for (let i = cs.length - 1; i >= 0; i--) if (Math.abs(cross(cs[i].d, dj)) < s3 && Math.abs(cross(dj, [cs[i].p[0] - c0[0], cs[i].p[1] - c0[1]])) < 0.4) cs.splice(i, 1);
      cs.push({ p: pj, d: dj, ...famOf(dj), joint: true });
    }
  }
  // bir chiziqdagi oʻqlar (qoʻshni qanotlarda davom etadigan) — bitta; qiyshiq boʻlmagani ustun
  const same = (x: C, y: C) => !x.arc && !y.arc && x.fam === y.fam && x.joint === y.joint && Math.abs(cross(x.d, y.d)) < s3 && Math.abs(cross(x.d, [y.p[0] - x.p[0], y.p[1] - x.p[1]])) < (x.joint ? 0.01 : 0.15);
  const ms: C[] = [];
  for (const c of cs) { const m = ms.find(x => same(x, c)); if (!m) ms.push({ ...c }); else { const blk = m.blk && c.blk ? [...m.blk, ...c.blk] : undefined; if (m.prime && !c.prime) Object.assign(m, c); m.blk = blk; } }
  // seksiya konturi ichida va (bir nechta toʻr boʻlagi boʻlsa) oʻz boʻlagi ichida
  const multi = g.blocks.filter((_, bi) => ov[bi] >= 0.5).length > 1;
  const clipBlk = (c: C, sg: [number, number][]): [number, number][] => {
    if (!multi || !c.blk) return sg;
    const bs = c.blk.flatMap(r => insideTol(c.p, c.d, r).map(([a, b]) => [a - 0.05, b + 0.05] as [number, number]));
    const out: [number, number][] = [];
    for (const [a, b] of sg) for (const [x, y] of bs) { const lo = Math.max(a, x), hi = Math.min(b, y); if (hi - lo > 0.05) out.push([lo, hi]); }
    out.sort((x, y) => x[0] - y[0]); const m: [number, number][] = [];
    for (const q of out) { const l = m[m.length - 1]; if (l && q[0] <= l[1] + 1e-3) l[1] = Math.max(l[1], q[1]); else m.push([...q]); }
    return m;
  };
  const lines = ms.map(c => ({ ...c, segs: c.len ? [[0, c.len]] as [number, number][] : clipBlk(c, insideTol(c.p, c.d, ring)) })).filter(c => c.segs.length && c.segs.reduce((t, [a, b]) => t + b - a, 0) >= 0.5);
  const key = (c: (typeof lines)[number]) => { const t = (c.segs[0][0] + c.segs[c.segs.length - 1][1]) / 2, q = at(c.p, c.d, t); return dot(q, c.fam === 'num' ? U : V); };
  const out: SecAxis[] = [];
  // konsentrik oʻqlar: bir xil masofadagi boʻlaklar — bitta harf; nomi eng chapdagi boʻlakda, qolganlari faqat chiziq
  const arcs = lines.filter(c => c.arc).sort((x, y) => x.arc!.v - y.arc!.v || dot(at(x.p, x.d, 0), U) - dot(at(y.p, y.d, 0), U)), lv: (typeof lines)[] = [];
  for (const c of arcs) { const g0 = lv[lv.length - 1]; if (g0 && c.arc!.v - g0[0].arc!.v < 0.4) g0.push(c); else lv.push([c]); }
  lv.forEach((q, i) => q.sort((x, y) => (right ? -1 : 1) * (dot(x.p, U) - dot(y.p, U))).forEach((c, j) => out.push({ id: L[i] ?? `Z${i}`, fam: 'let', prime: false, joint: false, ...(j ? { quiet: true } : { side: right ? 'r' as const : 'l' as const }), p: c.p, d: c.d, segs: c.segs })));
  for (const fam of ['num', 'let'] as const) {
    const fl = lines.filter(c => c.fam === fam && !c.arc).sort((x, y) => (Number(x.prime) - Number(y.prime)) || (key(x) - key(y)));
    fl.forEach((c, i) => {
      const pr = c.prime ? '′' : '';
      const id = fam === 'num' ? `${i + 1}${pr}` : `${L[i] ?? `${L[L.length - 1]}${i - L.length + 2}`}${pr}`;
      out.push({ id, fam, prime: c.prime, joint: c.joint, p: c.p, d: c.d, segs: c.segs });
    });
  }
  if (base) {
    const low = sectionAxes(g, base, cyr);
    for (const a of out) {
      const b = low.find(b => a.fam === b.fam && a.joint === b.joint && Math.abs(cross(a.d, b.d)) < s3 && Math.abs(cross(a.d, [b.p[0] - a.p[0], b.p[1] - a.p[1]])) < 0.15); if (!b) continue;
      const S = b.segs.map(q => q.map(t => { const p = at(b.p, b.d, t); return dot([p[0] - a.p[0], p[1] - a.p[1]], a.d); }).sort((x, y) => x - y)), t0 = a.segs[0][0], t1 = a.segs[a.segs.length - 1][1], of = (t: number) => S.find(([x, y]) => t > x - 0.1 && t < y + 0.1);
      a.id = b.id; a.far = [Math.min(t0, of(t0)?.[0] ?? t0), Math.max(t1, of(t1)?.[1] ?? t1)];
    }
  }
  return out;
}
