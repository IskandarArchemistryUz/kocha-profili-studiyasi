/**
 * 16.12.2026 (egasi, «Avtomat rakurslar»): Master reja sahnasidan 6 professional kamera — koʻcha (odam boʻyi), hovli,
 * balkon, fasad detali (pastdan), dron, qush parvozi. Hammasi haqiqiy geometriyadan hisoblanadi (Nano Banana 3 rakursni oʻzi
 * oʻylab topmaydi — ufq egilmaydi). Sof modul: kirish — mahalliy metrdagi binolar va koʻchalar, chiqish — kamera (x, balandlik, y).
 * Metodika manbalari: MIR/Brick kadr kanoni; SceneViewer (TVCG 2023) — nomzodlar geometriyadan, ball = qamrov + kompozitsiya.
 */
import type { XY } from '../core/geo';

export type RkId = 'kocha' | 'hovli' | 'balkon' | 'detal' | 'dron' | 'qush'
  /** qoʻshimcha (ixtiyoriy) kadrlar — oynada sukut boʻyicha belgilanmagan */
  | 'kech' | 'ichkari' | 'kirish' | 'tun' | 'kesimp' | 'akso';
/** Bino: oyoq izi (mahalliy), tom balandligi, markaz, guruh (kvartal / hovli), qavatlar */
export interface RkBld { id: string; r: XY[]; top: number; c: XY; grp: string; floors: number }
/** Daraxt toji: markaz (mahalliy) va radiusi — koʻz balandligidagi kameralar uni old planga qoʻymaydi */
export interface RkTree { p: XY; r: number }
/** Koʻcha: oʻq (mahalliy) va kengligi */
export interface RkStreet { id: string; a: XY[]; w: number }
/** Kamera: pos/tgt — [x, balandlik, y] mahalliy metr (sahnaga oʻtkazishda z = −y) */
export interface RkCam { id: RkId; nom: string; pos: [number, number, number]; tgt: [number, number, number]; lens: number; two: boolean;
  /** promptga (server PROJECT DESCRIPTION) — kadr turi va old plan */ hint: string;
  /** server factsLine: kadrdagi binolar qavatlari (dron/qush — bino soni ham) */ facts: Record<string, number>;
  /** old plan — sahnaga faqat shu kadr uchun haqiqiy oʻlchamda chiziladi (balkon: plita, panjara 1,1 m, stol, stullar, oʻtirgan odam hajmi).
   *  at — fasad nuqtasi, n — fasaddan tashqariga, y — balkon poli (bino asosidan), w/d — panjara kengligi va balkon chiqishi, z0 — panjara fasaddan shuncha narida boshlanadi */
  fg?: { at: XY; n: XY; y: number; w: number; d: number; z0: number; /** 'xona' — balkon oʻrniga xona (pol, shift, yon devorlar, katta deraza, mebel hajmlari) */ kind?: 'xona' };
  /** aksonometriya: sahnaning «Akso» koʻrinishi, loyihaga moslab (pos/tgt ishlatilmaydi) */ axo?: true;
  /** vertikal kesim (mahalliy XY): a→b chizigʻining chap tomoni qoladi — kesim-perspektiva */ cut?: { a: XY; b: XY };
  /** Render uslubi (server STYLE): foydalanuvchi «Foto» ni tanlaganda shu kadr oʻz yorugʻligi bilan chiziladi (oqshom, tun → «kech») */ sty?: string }

/** 6 kadrning nomlari (tartib — egasi 16.12: 6 kadr toʻplami) */
export const RK_NOM: Record<RkId, string> = {
  kocha: 'Koʻcha, odam boʻyi', hovli: 'Hovli ichi', balkon: 'Balkondan', detal: 'Fasad detali, pastdan', dron: 'Dron, qiya', qush: 'Qush parvozi',
  kech: 'Balkondan, oqshom', ichkari: 'Xonadan, deraza orqali', kirish: 'Kirish detali', tun: 'Koʻcha, tun', kesimp: 'Kesim-perspektiva', akso: 'Aksonometriya',
};
const HINT: Record<RkId, string> = {
  kocha: 'Street view at eye level (1.6 m) from the roadway, 28 mm lens, two-point perspective. Keep the exact floor count of every building as in the base image; ground floors with shops and entrances along the sidewalk.',
  hovli: 'Inner residential courtyard at eye level (1.6 m), 24 mm lens: playgrounds, lawns and paths as in the base image; residents, children, benches, mature trees.',
  balkon: 'View from inside an apartment through the open balcony door, eye height 1.6 m, 24 mm lens, looking straight out, perpendicular to the facade. THE FOREGROUND IS MODELLED IN THE BASE IMAGE AT TRUE SCALE, keep its exact size and position: a balcony only 1.5 m deep, a metal railing 1.1 m high with a timber handrail, a small round table, two chairs and a grey block figure seated on the left chair. Replace the grey block figure with one realistic adult sitting relaxed, same size and pose; real bistro table and chairs. MOOD: cozy and lived-in, warm soft sunlight, a knitted throw on the empty chair, a cup of tea and an open book on the table, potted herbs and flowers by the railing, timber deck floor. Do not enlarge or deepen the balcony, do not move the railing. Keep everything beyond the railing exactly as in the base image: no new roads, cars or buildings.',
  detal: 'Low-angle facade detail from the sidewalk, 20 mm wide lens, strong upward perspective. Realistic facade materials, window frames and ground-floor details as in the base image.',
  dron: 'Oblique drone view from about 100 m, 35 degrees downward, 35 mm lens, from the sun side. Roofs, courtyards and streets exactly as in the base image.',
  qush: "High bird's-eye view along the main street axis from about 180 m, 50 mm lens. The whole block layout, roofs and street grid exactly as in the base image.",
  kech: 'Evening view from inside an apartment through the open balcony door, eye height 1.6 m, 24 mm lens, perpendicular to the facade. THE FOREGROUND IS MODELLED IN THE BASE IMAGE AT TRUE SCALE, keep its exact size and position: a balcony only 1.5 m deep, a metal railing 1.1 m high with a timber handrail, a small round table, two chairs and a grey block figure seated on the left chair. Replace the grey block figure with one realistic adult relaxing, same size and pose. MOOD: blue hour just after sunset, warm string lights along the railing, a lantern and two cups on the table, a blanket, potted plants; across the courtyard many apartment windows glow warm, path lamps are on. Do not enlarge the balcony or move the railing. Keep everything beyond the railing exactly as in the base image: no new roads, cars or buildings.',
  ichkari: 'View from inside a living room, eye height 1.5 m, 20 mm lens, looking straight out through a large window, perpendicular to the facade. THE ROOM IS MODELLED IN THE BASE IMAGE AT TRUE SCALE, keep its exact size: 4.5 m wide, 2.8 m ceiling, a window opening 3.4 m wide and 2.5 m high; the grey blocks are a sofa on the left, a coffee table, a rug and an armchair on the right. Turn them into a real, calm modern interior, same size and position: light oak floor, white walls, linen sofa, wool rug, floor lamp, plants, sheer curtains, a few books. Soft daylight from the window. Keep the window size and everything seen through it exactly as in the base image: no new buildings, roads or cars.',
  kirish: 'Building entrance detail at eye level (1.6 m), 28 mm lens, two-point perspective, about 12 m from the facade at a three-quarter angle. The entrance is where the small dark square marks the ground at the facade (centre of the frame): a glazed entrance door with a slim canopy, house number, intercom and wall lights, a bench, bike racks and planters, a resident walking in. Keep the floors, windows and proportions of the building exactly as in the base image; realistic facade materials.',
  tun: 'Street view at night, eye level 1.6 m, 28 mm lens, two-point perspective. Deep blue night sky, warm street lights, lit shop windows on the ground floors, many apartment windows glowing (not all), people walking, soft reflections on the pavement. Keep the exact floor count and geometry of every building as in the base image.',
  kesimp: 'Architectural section perspective, one-point perspective, 24 mm lens: the buildings are cut by a vertical plane facing the camera. The dark grey bands on the cut are the floor slabs and end walls (keep their count and position) and the dark band at the bottom is the ground in section: render them as solid dark poché with crisp edges; behind the cut show apartment interiors on every floor with furniture and people, then the courtyard and the buildings beyond in realistic daylight. Keep the cut line, floor count and all geometry exactly as in the base image. Clean, precise presentation style.',
  akso: 'Axonometric parallel projection from above, no perspective distortion. The whole block as a refined architectural model view: roofs, courtyards, trees, paths and streets exactly as in the base image; soft daylight with crisp shadows.',
};
/** Qoʻshimcha kadrlar tartibi (oynada «Qoʻshimcha kadrlar» qatori) */
export const RK_QOSH: RkId[] = ['kech', 'ichkari', 'kirish', 'tun', 'kesimp', 'akso'];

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
/** Koʻz balandligidagi kamera (pos, d yoʻnalish, obyektiv) kadrining qancha enini yaqin (≤ 25 m) daraxt tojlari toʻsadi: 0 — ochiq, 1 — toʻliq.
 *  Har toj — burchak kengligi 2·asin(r/m), kadr chegarasi bilan kesishgani; yaqin toj kattaroq (vertikal ham toʻsadi) — ogʻirligi (25 − m)/25 + 0,5. Kamera toj ichida — 5. */
export function treeBlock(pos: XY, dir: XY, lens: number, trees: RkTree[]): number {
  const d = unit(dir), h = lensFov(lens) / 2; let s = 0;
  for (const t of trees) {
    const v: XY = [t.p[0] - pos[0], t.p[1] - pos[1]], m = Math.hypot(v[0], v[1]);
    if (m > 25) continue;
    if (m < t.r + 0.8) { s += 5; continue; }
    const a = Math.atan2(d[0] * v[1] - d[1] * v[0], d[0] * v[0] + d[1] * v[1]), w = Math.asin(Math.min(1, t.r / m));
    const ov = Math.min(a + w, h) - Math.max(a - w, -h); if (ov <= 0) continue;
    s += ov / (2 * h) * ((25 - m) / 25 + 0.5);
  }
  return s;
}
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
 * Vertikal kesim chizigʻi a→b binolarni kesgan oraliqlar: s0 < s1 — a dan chiziq boʻylab masofa (m).
 * o0, o1 — shu joylardagi fasadning ogʻishi: chiziqning chap tomoniga 1 m kirganda chiziq boʻylab necha metr suriladi (tik kesilsa — 0)
 */
export function kesimOraliq(a: XY, b: XY, B: Pick<RkBld, 'r'>[]): { i: number; s0: number; s1: number; o0: number; o1: number }[] {
  const u = unit([b[0] - a[0], b[1] - a[1]]), out: ReturnType<typeof kesimOraliq> = [];
  B.forEach((x, i) => {
    const ss: { s: number; o: number }[] = [];
    for (let k = 0; k < x.r.length; k++) {
      const p = x.r[k], q = x.r[(k + 1) % x.r.length];
      const sp = (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0], sq = (q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0];   // chiziqdan ishorali masofa
      if ((sp > 0) === (sq > 0) || sp === sq) continue;
      const t = sp / (sp - sq), X: XY = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      ss.push({ s: (X[0] - a[0]) * u[0] + (X[1] - a[1]) * u[1], o: Math.max(-2, Math.min(2, ((q[0] - p[0]) * u[0] + (q[1] - p[1]) * u[1]) / (sp - sq))) });
    }
    ss.sort((m, n) => m.s - n.s);
    for (let k = 0; k + 1 < ss.length; k += 2) if (ss[k + 1].s - ss[k].s > 0.5) out.push({ i, s0: ss[k].s, s1: ss[k + 1].s, o0: ss[k].o, o1: ss[k + 1].o });
  });
  return out;
}
/** Hovliga qaragan OCHIQ fasadlar (uzunligi ≥ 8 m, oldi 26 m gacha boʻsh), ball boʻyicha kamayib: hovliga qaraganlik × uzunlik + markazdan uzoqlik */
function hovliFasadlar(grp: RkBld[], B: RkBld[], Hc: XY): { m: XY; n: XY; t: XY; b: RkBld; sc: number }[] {
  const out: { m: XY; n: XY; t: XY; b: RkBld; sc: number }[] = [];
  for (const b of grp) for (let i = 0; i < b.r.length; i++) {
    const p = b.r[i], q = b.r[(i + 1) % b.r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 8) continue;
    const m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; let n = unit([-(q[1] - p[1]), q[0] - p[0]]);
    if ((m[0] - b.c[0]) * n[0] + (m[1] - b.c[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const dC = Math.hypot(Hc[0] - m[0], Hc[1] - m[1]), al = dC ? ((Hc[0] - m[0]) * n[0] + (Hc[1] - m[1]) * n[1]) / dC : 0;
    if (al < 0.6 || ![4, 10, 18, 26].every(d => B.every(x => !inPoly([m[0] + n[0] * d, m[1] + n[1] * d], x.r)))) continue;
    out.push({ m, n, t: unit([q[0] - p[0], q[1] - p[1]]), b, sc: al * Math.min(L, 30) / 30 + Math.min(dC, 60) / 120 });
  }
  return out.sort((x, y) => y.sc - x.sc);
}
/** Hovli guruhi: eng koʻp binoli guruh (guruh yoʻq — hamma binolar), uning markazi, eng uzoq binosi va markazdan unga yoʻnalish */
function hovliGuruh(B: RkBld[]): { grp: RkBld[]; Hc: XY; far: RkBld; e: XY } {
  const G = new Map<string, RkBld[]>(); for (const b of B) { const k = b.grp || ''; if (!G.has(k)) G.set(k, []); G.get(k)!.push(b); }
  const grp = [...G.entries()].filter(([k, v]) => k && v.length >= 2).sort((p, q) => q[1].length - p[1].length)[0]?.[1] ?? B;
  const Hc = mean(grp.map(b => b.c));
  const far = grp.slice().sort((p, q) => Math.hypot(q.c[0] - Hc[0], q.c[1] - Hc[1]) - Math.hypot(p.c[0] - Hc[0], p.c[1] - Hc[1]))[0];
  return { grp, Hc, far, e: unit([far.c[0] - Hc[0], far.c[1] - Hc[1]]) };
}

/**
 * 6 kamera. sunAz — quyosh azimuti (gradus, shimoldan soat yoʻnalishida): dron quyosh tomondan qaraydi.
 * Koʻcha yoʻq boʻlsa — bosh oʻq sifatida binolar qamrovining uzun tomoni olinadi.
 */
export function rakurslar(bld: RkBld[], streets: RkStreet[], sunAz = 225, trees: RkTree[] = []): RkCam[] {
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
  const { grp, Hc, far, e } = hovliGuruh(B);
  // 2 Hovli ichi: markazdan 22 m chetga, eng uzoq bino tomonga, 1,6 m, 24 mm.
  //   16.12 (saytda sinov, 183 bino): old plandagi daraxt toji kadrning ~40 % ini toʻsdi → nomzodlar (orqaga 12–34 m, yonga ±16 m, oʻsha yoʻnalish);
  //   bino ichida / devorga 3 m dan yaqin nomzod olinmaydi; ball = 25 m ichidagi tojlar kadrning qancha enini toʻsadi (treeBlock) + siljish jarimasi.
  { const p: XY = [-e[1], e[0]]; let best: { pos: XY; lat: number } | null = null, bs = 1e9;
    for (const k of [22, 16, 28, 12, 34]) for (const lat of [0, -8, 8, -16, 16]) {
      const pos: XY = [Hc[0] - e[0] * k + p[0] * lat, Hc[1] - e[1] * k + p[1] * lat];
      if (!clear(pos, B)) continue;
      const s = treeBlock(pos, e, 24, trees) + (Math.abs(k - 22) + Math.abs(lat)) * 0.004;
      if (s < bs - 1e-9) { bs = s; best = { pos, lat }; }
    }
    const pos = best?.pos ?? [Hc[0] - e[0] * 22, Hc[1] - e[1] * 22] as XY, lat = best?.lat ?? 0;
    const cam: RkCam = { id: 'hovli', nom: RK_NOM.hovli, pos: [pos[0], 1.6, pos[1]], tgt: [Hc[0] + e[0] * 20 + p[0] * lat, 7, Hc[1] + e[1] * 20 + p[1] * lat], lens: 24, two: true, hint: HINT.hovli, facts: {} };
    out.push({ ...cam, facts: facts(inCone(cam, B), B, false) }); }
  // 3 Balkondan (16.12, egasi: balkon fasadga yopishgan, chiqishi 1–2 m, panjara 1,1 m, toʻgʻridan): hovliga qaragan eng uzun OCHIQ fasad
  //   oʻrtasi, 5-qavat (daraxtlar ustidan; past binoda — oxirgi qavat). Kamera xonada, balkon eshigidan 1 m ichkarida turgandek: 1,6 m, fasadga tik, 24 mm, 8° pastga.
  //   Bino devori orqali qarab boʻlmaydi — kamera fasaddan 0,3 m tashqarida, balkon (chiqishi 1,5 m) undan 1,0–2,5 m oldinda chiziladi (fg): kadrda xuddi shu koʻrinish.
  { const bf = hovliFasadlar(grp, B, Hc)[0] ?? { m: [far.c[0] - e[0] * 10, far.c[1] - e[1] * 10] as XY, n: [-e[0], -e[1]] as XY, b: far, sc: 0 };   // ochiq fasad topilmadi — eski nuqta, markazga qarab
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
    // 16.12 (saytda sinov, 46 m bino): nishon 0,55·H da boʻlsa kamera 40° yuqoriga qarardi — kadrda yer yoʻq, model «baland nuqtadan» deb oʻqidi.
    //   Endi qiyalik ≤ 18° (20 mm, 16:9 — tik koʻrish yarmi ~26°): kadr pastida yer, vertikallar yuqoriga torayadi
    const hd = Math.hypot(best.at[0] - best.pos[0], best.at[1] - best.pos[1]), ty = Math.min(t.top * 0.55, 1.2 + hd * Math.tan(18 * Math.PI / 180));
    out.push({ id: 'detal', nom: RK_NOM.detal, pos: [best.pos[0], 1.2, best.pos[1]], tgt: [best.at[0], ty, best.at[1]], lens: 20, two: false, hint: HINT.detal, facts: facts([t], B, false) }); }
  // 5 Dron qiya: 100 m, 35°, quyosh tomondan
  { const z = sunAz * Math.PI / 180, d = 100 / Math.tan(35 * Math.PI / 180);
    out.push({ id: 'dron', nom: RK_NOM.dron, pos: [C[0] + Math.sin(z) * d, 100, C[1] + Math.cos(z) * d], tgt: [C[0], 0, C[1]], lens: 35, two: false, hint: HINT.dron, facts: facts(B, B, true) }); }
  // 6 Qush parvozi: bosh oʻq boʻylab, 180 m, 50 mm — kamera oʻq boshidan 160 m orqada
  { const M: XY = main ? [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2] : C;
    out.push({ id: 'qush', nom: RK_NOM.qush, pos: [A[0] - u[0] * 160, 180, A[1] - u[1] * 160], tgt: [M[0], 0, M[1]], lens: 50, two: false, hint: HINT.qush, facts: facts(B, B, true) }); }
  return out;
}

/**
 * 16.12 (egasi: «birin-ketin» — 2-band): qoʻshimcha 6 kadr, oynada ixtiyoriy (sukut boʻyicha belgilanmagan).
 * kech / tun — balkon va koʻcha kamerasi oʻzi, kayfiyat promptda; ichkari — boshqa hovli fasadi, 3-qavat, xona old plani sahnada;
 * kirish — uchinchi fasad, odam boʻyi, fasaddan 10 m, 3/4 burchak; kesimp — hovli markazidan oʻtuvchi vertikal kesim, kamera kesilgan tomonda;
 * akso — sahnaning «Akso» koʻrinishi. Asosiy 6 kadr kamerasi oʻzgarmaydi (rakurslar()).
 */
export function rakurslarQosh(bld: RkBld[], streets: RkStreet[], sunAz = 225, podyezd: XY[] = []): RkCam[] {
  const base = rakurslar(bld, streets, sunAz); if (!base.length) return [];
  const B = bld.filter(b => b.r.length >= 3), by = new Map(base.map(c => [c.id, c]));
  const { grp, Hc, far, e } = hovliGuruh(B), fas = hovliFasadlar(grp, B, Hc);
  const C = mean(B.map(b => b.c)), out: RkCam[] = [];
  const bal = by.get('balkon')!, koc = by.get('kocha')!;
  out.push({ ...bal, id: 'kech', nom: RK_NOM.kech, hint: HINT.kech, sty: 'kech' });
  // ichkari: balkon fasadidan boshqa fasad (boʻlmasa — oʻsha), 3-qavat; kamera xona orqa devorida (fasaddan 2,3 m; xona 2 m dan boshlanadi), 20 mm, gorizontal.
  //   Xona (chuqurligi 5,5 m) fasad oldiga chiziladi — balkon kabi: kadrda xuddi ichkaridan koʻrinadi, tashqi koʻrinish 5,5 m ga siljiydi xolos.
  { const used = bal.fg!.at, f = fas.find(x => Math.hypot(x.m[0] - used[0], x.m[1] - used[1]) > 6) ?? fas[0] ?? { m: [far.c[0] - e[0] * 10, far.c[1] - e[1] * 10] as XY, n: [-e[0], -e[1]] as XY, t: [e[1], -e[0]] as XY, b: far, sc: 0 };
    const y = Math.max(0, Math.min(f.b.floors - 1, 2)) * (f.b.top / Math.max(1, f.b.floors)), eye = y + 1.5, pos: XY = [f.m[0] + f.n[0] * 2.3, f.m[1] + f.n[1] * 2.3];   // 16.12 (saytda sinov: xona chetida fasad balkoni panjarasi chiqdi): xona fasaddan 2 m narida — balkonlar (≤ 1,5 m) xona ichiga kirmaydi
    const cam: RkCam = { id: 'ichkari', nom: RK_NOM.ichkari, pos: [pos[0], eye, pos[1]], tgt: [pos[0] + f.n[0] * 30, eye, pos[1] + f.n[1] * 30], lens: 20, two: true, hint: HINT.ichkari, facts: {},
      fg: { at: f.m, n: f.n, y, w: 4.5, d: 5.5, z0: 2, kind: 'xona' } };
    out.push({ ...cam, facts: facts(inCone(cam, B), B, false) }); }
  // kirish: podyezd belgisi boʻlsa — hovli guruhidagi, oldi ochiq podyezd (fasad oʻrtasiga eng yaqini); yoʻq boʻlsa — yana boshqa hovli fasadi oʻrtasi.
  //   Kamera fasaddan 10 m, fasad boʻylab 8 m chetda (≈ 40°, 3/4 koʻrinish), odam boʻyi; nishon — kirish nuqtasi, 3 m balandlikda.
  { const usedA = [bal.fg!.at, out[1].fg!.at];
    const ff = fas.find(x => usedA.every(u => Math.hypot(x.m[0] - u[0], x.m[1] - u[1]) > 6)) ?? fas[1] ?? fas[0] ?? { m: [far.c[0] - e[0] * 10, far.c[1] - e[1] * 10] as XY, n: [-e[0], -e[1]] as XY, t: [e[1], -e[0]] as XY, b: far, sc: 0 };
    type K = { at: XY; n: XY; t: XY; b: RkBld; s: number };
    const kand: K[] = [];
    for (const p of podyezd) {   // eng yaqin devor: normal tashqariga, oldi 10 m ochiq
      let best: K | null = null, bd = 4;
      for (const b of grp) for (let i = 0; i < b.r.length; i++) {
        const a = b.r[i], q = b.r[(i + 1) % b.r.length], d = segDist(p, a, q); if (d >= bd) continue;
        const t = unit([q[0] - a[0], q[1] - a[1]]); let n: XY = [-t[1], t[0]]; if ((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
        bd = d; best = { at: p, n, t, b, s: 0 };
      }
      if (best && [4, 10].every(d => B.every(x => !inPoly([p[0] + best!.n[0] * d, p[1] + best!.n[1] * d], x.r)))) { best.s = -Math.hypot(p[0] - ff.m[0], p[1] - ff.m[1]); kand.push(best); }
    }
    const k: K = kand.sort((x, y) => y.s - x.s)[0] ?? { at: ff.m, n: ff.n, t: ff.t, b: ff.b, s: 0 };
    let pos: XY = [k.at[0] + k.n[0] * 10 + k.t[0] * 8, k.at[1] + k.n[1] * 10 + k.t[1] * 8];
    if (!clear(pos, B, 2)) pos = [k.at[0] + k.n[0] * 10 - k.t[0] * 8, k.at[1] + k.n[1] * 10 - k.t[1] * 8];
    if (!clear(pos, B, 2)) pos = [k.at[0] + k.n[0] * 10, k.at[1] + k.n[1] * 10];
    out.push({ id: 'kirish', nom: RK_NOM.kirish, pos: [pos[0], 1.6, pos[1]], tgt: [k.at[0], 3, k.at[1]], lens: 28, two: true, hint: HINT.kirish, facts: facts([k.b], B, false) }); }
  out.push({ ...koc, id: 'tun', nom: RK_NOM.tun, hint: HINT.tun, sty: 'kech' });
  // kesim-perspektiva: hovli markazidan e boʻylab vertikal kesim (chap tomoni qoladi); kamera oʻng (kesilgan) tomonda, kesimga tik, 24 mm, gorizontal;
  //   kadrga kesilgan binolar oraligʻi sigʻadi, koʻz — eng baland kesilgan bino balandligining 40 % i. Kesim yuzasi (poché, qavat plitalari) sahnada chiziladi.
  { // yoʻnalish: hovli markazidan 12 ta yoʻnalish (15° qadam) — markazdan ±90 m ichida kamida 2 bino kesiladigan eng ixcham kesim; yoʻq boʻlsa — e
    let ed: XY = e, bw = 1e9;
    for (let k = 0; k < 12; k++) {
      const d: XY = [Math.cos(k * Math.PI / 12), Math.sin(k * Math.PI / 12)];
      const iv0 = kesimOraliq([Hc[0] - d[0] * 600, Hc[1] - d[1] * 600], [Hc[0] + d[0] * 600, Hc[1] + d[1] * 600], B).filter(x => Math.abs((x.s0 + x.s1) / 2 - 600) < 90);
      if (iv0.length < 2 || !iv0.some(x => x.s1 < 600) || !iv0.some(x => x.s0 > 600)) continue;   // hovlining ikki tomonida bino
      const w = Math.max(...iv0.map(x => x.s1)) - Math.min(...iv0.map(x => x.s0)); if (w < bw) { bw = w; ed = d; }
    }
    const ln: XY = [-ed[1], ed[0]], a: XY = [Hc[0] - ed[0] * 600, Hc[1] - ed[1] * 600], bb: XY = [Hc[0] + ed[0] * 600, Hc[1] + ed[1] * 600];
    const iv = kesimOraliq(a, bb, B).filter(x => Math.abs((x.s0 + x.s1) / 2 - 600) < 90), tan = Math.tan(lensFov(24) / 2);
    // kadr: kesilgan binolar oraligʻi (+12 m chetlar); kesilgan bino yoʻq — guruh qamrovi
    const s0 = iv.length ? Math.min(...iv.map(x => x.s0)) - 12 : 600 - Math.max(20, ...grp.flatMap(b => b.r).map(p => Math.abs((p[0] - Hc[0]) * ed[0] + (p[1] - Hc[1]) * ed[1]))) - 10;
    const s1 = iv.length ? Math.max(...iv.map(x => x.s1)) + 12 : 1200 - s0;
    const hmax = iv.length ? Math.max(...iv.map(x => B[x.i].top)) : Math.max(...grp.map(b => b.top));
    // kadr boʻyi: yer kesimidan 6 m pastdan eng baland bino tepasidan 3 m yuqorigacha (2 nuqtali — vertikallar tik, kadr siljiydi)
    const P: XY = [a[0] + ed[0] * (s0 + s1) / 2, a[1] + ed[1] * (s0 + s1) / 2], eye = Math.max(1.6, hmax * 0.4);
    const D = Math.max(25, (s1 - s0) / 2 / tan, (hmax + 9) / 2 / (tan * 9 / 16)), half = D * tan * 9 / 16, bot = -4, cy = bot + half;   // 16.12 (saytda sinov: keng hovlida kadrning pastki ~⅓ i qora yer edi): yer kesimidan faqat 4 m, ortiqcha boʻy — osmonga
    const pos: XY = [P[0] - ln[0] * D, P[1] - ln[1] * D];
    out.push({ id: 'kesimp', nom: RK_NOM.kesimp, pos: [pos[0], eye, pos[1]], tgt: [P[0], cy, P[1]], lens: 24, two: true, hint: HINT.kesimp, facts: facts(iv.length ? iv.map(x => B[x.i]) : grp, B, false), cut: { a, b: bb } }); }
  // aksonometriya: sahna «Akso» koʻrinishi, loyihaga moslab (kamera sahnada hisoblanadi)
  out.push({ id: 'akso', nom: RK_NOM.akso, pos: [C[0] - 300, 345, C[1] - 300], tgt: [C[0], 0, C[1]], lens: 35, two: false, hint: HINT.akso, facts: facts(B, B, true), axo: true });
  return out;
}
