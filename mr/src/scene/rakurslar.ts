/**
 * 16.12.2026 (egasi, «Avtomat rakurslar»): Master reja sahnasidan 6 professional kamera — koʻcha (odam boʻyi), hovli,
 * balkon, fasad detali (pastdan), dron, qush parvozi. Hammasi haqiqiy geometriyadan hisoblanadi (Nano Banana 3 rakursni oʻzi
 * oʻylab topmaydi — ufq egilmaydi). Sof modul: kirish — mahalliy metrdagi binolar va koʻchalar, chiqish — kamera (x, balandlik, y).
 * Metodika manbalari: MIR/Brick kadr kanoni; SceneViewer (TVCG 2023) — nomzodlar geometriyadan, ball = qamrov + kompozitsiya.
 */
import type { XY } from '../core/geo';

export type RkId = 'kocha' | 'hovli' | 'balkon' | 'detal' | 'dron' | 'qush';
/** Bino: oyoq izi (mahalliy), tom balandligi, markaz, guruh (kvartal / hovli), qavatlar */
export interface RkBld { id: string; r: XY[]; top: number; c: XY; grp: string; floors: number }
/** Koʻcha: oʻq (mahalliy) va kengligi */
export interface RkStreet { id: string; a: XY[]; w: number }
/** Kamera: pos/tgt — [x, balandlik, y] mahalliy metr (sahnaga oʻtkazishda z = −y) */
export interface RkCam { id: RkId; nom: string; pos: [number, number, number]; tgt: [number, number, number]; lens: number; two: boolean;
  /** promptga (server PROJECT DESCRIPTION) — kadr turi va old plan */ hint: string;
  /** server factsLine: kadrdagi binolar qavatlari (dron/qush — bino soni ham) */ facts: Record<string, number>;
  /** old plan — sahnaga faqat shu kadr uchun haqiqiy oʻlchamda chiziladi (balkon: plita, panjara 1,1 m, stol, stullar, oʻtirgan odam hajmi).
   *  at — fasad nuqtasi, n — fasaddan tashqariga, y — balkon poli (bino asosidan), w/d — panjara kengligi va balkon chiqishi, z0 — panjara fasaddan shuncha narida boshlanadi */
  fg?: { at: XY; n: XY; y: number; w: number; d: number; z0: number } }

/** 6 kadrning nomlari (tartib — egasi 16.12: 6 kadr toʻplami) */
export const RK_NOM: Record<RkId, string> = {
  kocha: 'Koʻcha, odam boʻyi', hovli: 'Hovli ichi', balkon: 'Balkondan', detal: 'Fasad detali, pastdan', dron: 'Dron, qiya', qush: 'Qush parvozi',
};
const HINT: Record<RkId, string> = {
  kocha: 'Street view at eye level (1.6 m) from the roadway, 28 mm lens, two-point perspective. Keep the exact floor count of every building as in the base image; ground floors with shops and entrances along the sidewalk.',
  hovli: 'Inner residential courtyard at eye level (1.6 m), 24 mm lens: playgrounds, lawns and paths as in the base image; residents, children, benches, mature trees.',
  balkon: 'View from inside an apartment through the open balcony door, eye height 1.6 m, 24 mm lens, looking straight out, perpendicular to the facade. THE FOREGROUND IS MODELLED IN THE BASE IMAGE AT TRUE SCALE, keep its exact size and position: a balcony only 1.5 m deep, a metal railing 1.1 m high with a timber handrail, a small round table, two chairs and a grey block figure seated on the left chair. Replace the grey block figure with one realistic adult sitting relaxed, same size and pose; real bistro table and chairs. MOOD: cozy and lived-in, warm soft sunlight, a knitted throw on the empty chair, a cup of tea and an open book on the table, potted herbs and flowers by the railing, timber deck floor. Do not enlarge or deepen the balcony, do not move the railing. Keep everything beyond the railing exactly as in the base image: no new roads, cars or buildings.',
  detal: 'Low-angle facade detail from the sidewalk, 20 mm wide lens, strong upward perspective. Realistic facade materials, window frames and ground-floor details as in the base image.',
  dron: 'Oblique drone view from about 100 m, 35 degrees downward, 35 mm lens, from the sun side. Roofs, courtyards and streets exactly as in the base image.',
  qush: "High bird's-eye view along the main street axis from about 180 m, 50 mm lens. The whole block layout, roofs and street grid exactly as in the base image.",
};

const len = (a: XY[]): number => Math.hypot(a[a.length - 1][0] - a[0][0], a[a.length - 1][1] - a[0][1]);
const mean = (ps: XY[]): XY => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
const unit = (v: XY): XY => { const m = Math.hypot(v[0], v[1]) || 1; return [v[0] / m, v[1] / m]; };
const rot = (v: XY, a: number): XY => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
/** koʻcha kadri: oʻqdan binolar tomonga burilish (radian) */
const KA = 0.32;
const lensFov = (mm: number): number => 2 * Math.atan(36 / (2 * mm));   // gorizontal (36 mm kadr)
const inPoly = (p: XY, r: XY[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const segDist = (p: XY, a: XY, b: XY): number => { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t); };
/** Nuqta binolardan tashqarida va devorlardan kamida d metr uzoqda (kamera bino ichida yoki devorga tiqilib qolmasin) */
export function clear(p: XY, b: RkBld[], d = 3): boolean {
  return b.every(x => !inPoly(p, x.r) && x.r.every((q, i) => segDist(p, q, x.r[(i + 1) % x.r.length]) >= d));
}

/** Kadr konusidagi binolar (gorizontal burchak ≤ FOV/2, masofa ≤ R) */
export function inCone(cam: Pick<RkCam, 'pos' | 'tgt' | 'lens'>, b: RkBld[], R = 160): RkBld[] {
  const d = unit([cam.tgt[0] - cam.pos[0], cam.tgt[2] - cam.pos[2]]), half = lensFov(cam.lens) / 2 + 0.05;
  return b.filter(x => {
    const v: XY = [x.c[0] - cam.pos[0], x.c[1] - cam.pos[2]], m = Math.hypot(v[0], v[1]);
    if (m > R) return false;
    const cos = (v[0] * d[0] + v[1] * d[1]) / (m || 1);
    return Math.acos(Math.max(-1, Math.min(1, cos))) <= half;
  });
}
function facts(sel: RkBld[], all: RkBld[], count: boolean): Record<string, number> {
  const fl = (sel.length ? sel : all).map(b => b.floors).filter(n => n > 0);
  const f: Record<string, number> = {};
  if (fl.length) { f.floorsMin = Math.min(...fl); f.floorsMax = Math.max(...fl); }
  if (count && all.length) f.buildings = all.length;
  return f;
}

/**
 * 6 kamera. sunAz — quyosh azimuti (gradus, shimoldan soat yoʻnalishida): dron quyosh tomondan qaraydi.
 * Koʻcha yoʻq boʻlsa — bosh oʻq sifatida binolar qamrovining uzun tomoni olinadi.
 */
export function rakurslar(bld: RkBld[], streets: RkStreet[], sunAz = 225): RkCam[] {
  const B = bld.filter(b => b.r.length >= 3); if (!B.length) return [];
  const C = mean(B.map(b => b.c));
  // bosh koʻcha: eng uzuni; yoʻq boʻlsa — qamrov uzun tomoni boʻylab markazdan oʻtuvchi oʻq
  const main = streets.filter(s => s.a.length >= 2).slice().sort((p, q) => len(q.a) - len(p.a))[0];
  let A: XY, Bp: XY, w: number;
  if (main) { A = main.a[0]; Bp = main.a[main.a.length - 1]; w = main.w; }
  else {
    const xs = B.flatMap(b => b.r.map(p => p[0])), ys = B.flatMap(b => b.r.map(p => p[1]));
    const dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
    // koʻcha yoʻq: xayoliy oʻq — qamrovning uzun tomoni boʻylab, tashqi chetdan 12 m narida (kamera binolar ichiga tushmaydi)
    A = dx >= dy ? [Math.min(...xs) - 20, Math.min(...ys) - 12] : [Math.min(...xs) - 12, Math.min(...ys) - 20]; Bp = dx >= dy ? [Math.max(...xs) + 20, Math.min(...ys) - 12] : [Math.min(...xs) - 12, Math.max(...ys) + 20]; w = 15;
  }
  const L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) || 1, u = unit([Bp[0] - A[0], Bp[1] - A[1]]), n: XY = [-u[1], u[0]];
  const out: RkCam[] = [];

  // 1 Koʻcha, odam boʻyi: kamera qatnov qismida (oʻqdan 2 m, binolarga qarshi tomonda) — koʻcha daraxtlari kamera oldini toʻsmaydi,
  //   koʻcha boʻylab 18° binolar tomonga (koʻcha yoʻlagi koʻrinadi, fasad kadrni toʻldirib yubormaydi), nishon 5,5 m — yer va trotuar kadrda. Nomzodlar: oʻq boʻylab 15…75 %, ikki tomon, ikki yoʻnalish; ball = konusdagi binolar (qamrov) —
  //   SceneViewer usuli, soddalashtirilgan. Bino ichida yoki devorga 3 m dan yaqin nomzod olinmaydi.
  { let best: RkCam | null = null, bs = -1e9;
    for (const side of [1, -1]) for (let t = 0.15; t <= 0.76; t += 0.1) {
      const nn: XY = [n[0] * side, n[1] * side], P: XY = [A[0] + u[0] * L * t, A[1] + u[1] * L * t], off = Math.min(2, w / 4);
      const pos: XY = [P[0] - nn[0] * off, P[1] - nn[1] * off];
      if (!clear(pos, B)) continue;
      for (const dir of [1, -1]) {
        const d: XY = [u[0] * dir * Math.cos(KA) + nn[0] * Math.sin(KA), u[1] * dir * Math.cos(KA) + nn[1] * Math.sin(KA)];
        const cam: RkCam = { id: 'kocha', nom: RK_NOM.kocha, pos: [pos[0], 1.6, pos[1]], tgt: [pos[0] + d[0] * 80, 5.5, pos[1] + d[1] * 80], lens: 28, two: true, hint: HINT.kocha, facts: {} };
        const sel = inCone(cam, B, 140), near = sel.filter(x => Math.hypot(x.c[0] - pos[0], x.c[1] - pos[1]) < 70).length;
        const s = sel.length + Math.min(2, near) * 0.5 + (near ? 0 : -3);   // yaqin bino boʻlmasa — boʻsh kadr
        if (s > bs + 1e-9) { bs = s; best = { ...cam, facts: facts(sel.filter(x => Math.hypot(x.c[0] - pos[0], x.c[1] - pos[1]) < 110), B, false) }; }
      }
    }
    if (!best) {   // hech bir nomzod boʻsh emas — tashqaridan, markazga qarab
      const R = Math.max(...B.flatMap(b => b.r.map(p => Math.hypot(p[0] - C[0], p[1] - C[1])))), pos: XY = [C[0] - n[0] * (R + 25), C[1] - n[1] * (R + 25)];
      best = { id: 'kocha', nom: RK_NOM.kocha, pos: [pos[0], 1.6, pos[1]], tgt: [C[0], 9, C[1]], lens: 28, two: true, hint: HINT.kocha, facts: facts(B, B, false) };
    }
    out.push(best); }

  // guruhlar (kvartal / hovli): eng koʻp binoli guruh = hovli; guruh yoʻq — hamma binolar
  const G = new Map<string, RkBld[]>(); for (const b of B) { const k = b.grp || ''; if (!G.has(k)) G.set(k, []); G.get(k)!.push(b); }
  const grp = [...G.entries()].filter(([k, v]) => k && v.length >= 2).sort((p, q) => q[1].length - p[1].length)[0]?.[1] ?? B;
  const Hc = mean(grp.map(b => b.c));
  const far = grp.slice().sort((p, q) => Math.hypot(q.c[0] - Hc[0], q.c[1] - Hc[1]) - Math.hypot(p.c[0] - Hc[0], p.c[1] - Hc[1]))[0];
  const e = unit([far.c[0] - Hc[0], far.c[1] - Hc[1]]);
  // 2 Hovli ichi: markazdan 22 m chetga, eng uzoq bino tomonga, 1,6 m, 24 mm
  { const pos: XY = [Hc[0] - e[0] * 22, Hc[1] - e[1] * 22];
    const cam: RkCam = { id: 'hovli', nom: RK_NOM.hovli, pos: [pos[0], 1.6, pos[1]], tgt: [Hc[0] + e[0] * 20, 7, Hc[1] + e[1] * 20], lens: 24, two: true, hint: HINT.hovli, facts: {} };
    out.push({ ...cam, facts: facts(inCone(cam, B), B, false) }); }
  // 3 Balkondan (16.12, egasi: balkon fasadga yopishgan, chiqishi 1–2 m, panjara 1,1 m, toʻgʻridan): hovliga qaragan eng uzun OCHIQ fasad
  //   oʻrtasi, 5-qavat (daraxtlar ustidan; past binoda — oxirgi qavat). Kamera xonada, balkon eshigidan 1 m ichkarida turgandek: 1,6 m, fasadga tik, 24 mm, 8° pastga.
  //   Bino devori orqali qarab boʻlmaydi — kamera fasaddan 0,3 m tashqarida, balkon (chiqishi 1,5 m) undan 1,0–2,5 m oldinda chiziladi (fg): kadrda xuddi shu koʻrinish.
  { let bf: { m: XY; n: XY; b: RkBld; sc: number } | null = null;
    for (const b of grp) for (let i = 0; i < b.r.length; i++) {
      const p = b.r[i], q = b.r[(i + 1) % b.r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 8) continue;
      const m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; let n = unit([-(q[1] - p[1]), q[0] - p[0]]);
      if ((m[0] - b.c[0]) * n[0] + (m[1] - b.c[1]) * n[1] < 0) n = [-n[0], -n[1]];
      const dC = Math.hypot(Hc[0] - m[0], Hc[1] - m[1]), al = dC ? ((Hc[0] - m[0]) * n[0] + (Hc[1] - m[1]) * n[1]) / dC : 0;
      if (al < 0.6 || ![4, 10, 18, 26].every(d => B.every(x => !inPoly([m[0] + n[0] * d, m[1] + n[1] * d], x.r)))) continue;
      const sc = al * Math.min(L, 30) / 30 + Math.min(dC, 60) / 120;
      if (!bf || sc > bf.sc) bf = { m, n, b, sc };
    }
    if (!bf) bf = { m: [far.c[0] - e[0] * 10, far.c[1] - e[1] * 10], n: [-e[0], -e[1]], b: far, sc: 0 };   // ochiq fasad topilmadi — eski nuqta, markazga qarab
    const { m, n, b } = bf, y = Math.max(0, Math.min(b.floors - 1, 4)) * (b.top / Math.max(1, b.floors)), eye = y + 1.6;
    const pos: XY = [m[0] + n[0] * 0.3, m[1] + n[1] * 0.3];
    const cam: RkCam = { id: 'balkon', nom: RK_NOM.balkon, pos: [pos[0], eye, pos[1]], tgt: [pos[0] + n[0] * 30, eye - 30 * Math.tan(8 * Math.PI / 180), pos[1] + n[1] * 30], lens: 24, two: false, hint: HINT.balkon, facts: {},
      fg: { at: m, n, y, w: 3.4, d: 1.5, z0: 1.3 } };
    out.push({ ...cam, facts: facts(inCone(cam, B), B, false) }); }
  // 4 Fasad detali, pastdan: eng baland bino, uning eng uzun OCHIQ fasadi (oldi boʻsh) — fasad oʻrtasidan 35 % chetga, devordan
  //   max(12, 0,8·H) m narida, 1,2 m, 20 mm, 3/4 burchak. Ochiq fasad topilmasa — diagonal boʻylab tashqaridan (eski usul).
  { const t = B.slice().sort((p, q) => q.top - p.top)[0], n4 = t.r.length;
    const others = B.filter(x => x !== t), dist = Math.max(12, Math.min(26, t.top * 0.8));
    const sign = Math.sign(t.r.reduce((a, p, i) => { const q = t.r[(i + 1) % n4]; return a + (p[0] * q[1] - q[0] * p[1]); }, 0)) || 1;   // CCW → +1
    let best: { pos: XY; at: XY; s: number } | null = null;
    for (let i = 0; i < n4; i++) {
      const a = t.r[i], b = t.r[(i + 1) % n4], el = Math.hypot(b[0] - a[0], b[1] - a[1]); if (el < 8) continue;
      const eu = unit([b[0] - a[0], b[1] - a[1]]), on: XY = [eu[1] * sign, -eu[0] * sign];   // tashqi normal
      for (const k of [0.35, -0.35]) {
        const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pos: XY = [mid[0] + eu[0] * el * k + on[0] * dist, mid[1] + eu[1] * el * k + on[1] * dist];
        if (!clear(pos, others, 4) || inPoly(pos, t.r)) continue;
        const away = (pos[0] - C[0]) * on[0] + (pos[1] - C[1]) * on[1] > 0 ? 6 : 0;   // loyihadan tashqariga qaragan fasad (koʻcha tomoni) afzal
        const sc = el + away; if (!best || sc > best.s + 1e-9) best = { pos, at: [mid[0] - eu[0] * el * k * 0.3, mid[1] - eu[1] * el * k * 0.3], s: sc };
      }
    }
    if (!best) { const e0 = unit([t.c[0] - C[0], t.c[1] - C[1]]), ed = rot(e0[0] || e0[1] ? e0 : [1, 0], 0.35), rad = Math.max(...t.r.map(p => Math.hypot(p[0] - t.c[0], p[1] - t.c[1])));
      best = { pos: [t.c[0] + ed[0] * (rad + 18), t.c[1] + ed[1] * (rad + 18)], at: t.c, s: 0 }; }
    out.push({ id: 'detal', nom: RK_NOM.detal, pos: [best.pos[0], 1.2, best.pos[1]], tgt: [best.at[0], t.top * 0.55, best.at[1]], lens: 20, two: false, hint: HINT.detal, facts: facts([t], B, false) }); }
  // 5 Dron qiya: 100 m, 35°, quyosh tomondan
  { const z = sunAz * Math.PI / 180, d = 100 / Math.tan(35 * Math.PI / 180);
    out.push({ id: 'dron', nom: RK_NOM.dron, pos: [C[0] + Math.sin(z) * d, 100, C[1] + Math.cos(z) * d], tgt: [C[0], 0, C[1]], lens: 35, two: false, hint: HINT.dron, facts: facts(B, B, true) }); }
  // 6 Qush parvozi: bosh oʻq boʻylab, 180 m, 50 mm — kamera oʻq boshidan 160 m orqada
  { const M: XY = main ? [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2] : C;
    out.push({ id: 'qush', nom: RK_NOM.qush, pos: [A[0] - u[0] * 160, 180, A[1] - u[1] * 160], tgt: [M[0], 0, M[1]], lens: 50, two: false, hint: HINT.qush, facts: facts(B, B, true) }); }
  return out;
}
