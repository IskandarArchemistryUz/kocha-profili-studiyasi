/**
 * Avtoturargoh: meʼyoriy talab (ShNQ 2.07.01-23, 416-band, 29-jadval) va joylarni modul boʻyicha
 * joylashtirish (Toshkent dizayn-kodi, 6.3: turargoh turlari va eng kichik oʻlchamlari).
 *
 * Modul — ikki tomonlama qator: joy qatori + manevr boʻlagi + joy qatori. Joylar haqiqiy toʻrtburchak
 * (burchakli modulda — aylantirilgan), manevr boʻlagi ular orasida; boʻlak yaroqsiz (chegaradan chiqadi yoki
 * binoga tegadi) boʻlgan joydagi oʻrinlar olinmaydi.
 */
import type { XY } from './geo';

export type ParkModule = 'p90' | 'p60' | 'p45' | 'par';
/** W — joy eni, L — uzunligi, A — manevr boʻlagi, deg — boʻlakka nisbatan burchak (dizayn-kod 6.3, eng kichik qiymatlar).
 * 07.11 (c73): SHNQ 2.05.07-24, 1-ilova 4-izohi — avtomobil-oʻrinlarining minimal oʻlchamlari 5,5 × 2,5 m (NORMA); SHNQ qamrovi —
 * barcha avtoturargohlar, shu jumladan ochiq turdagilar (muqaddima, 14-band: sigʻim 1-ilova oʻlchamlari boʻyicha). Shuning uchun
 * 90°, 60° va 45° modullarda joy uzunligi 5,3 / 5,0 → 5,5 m; parallel 6,0 × 2,5 m — talabdan katta. Boʻlak eni normada berilmagan — ANDOZA. */
export const PARK_MOD: Record<ParkModule, { short: string; W: number; L: number; A: number; deg: number; name: string; src: string }> = {
  p90: { short: '90°', W: 2.5, L: 5.5, A: 6.0, deg: 90, name: 'Perpendikulyar 90°', src: '5–5,5 × 2,5–2,7 m, boʻlak ≥ 6 m' },
  p60: { short: '60°', W: 2.5, L: 5.5, A: 5.0, deg: 60, name: 'Burchakli 60°', src: '4,5–5 × 2,5 m, boʻlak 4,5–5 m' },
  p45: { short: '45°', W: 2.5, L: 5.5, A: 4.5, deg: 45, name: 'Burchakli 45°', src: '4,5–5 × 2,5 m, boʻlak 4,5–5 m' },
  par: { short: 'Parallel', W: 2.5, L: 6.0, A: 3.5, deg: 0, name: 'Parallel', src: '5,5–6 × 2,3–2,5 m, boʻlak ≥ 3 m' },
};
export const PARK_MODS = Object.keys(PARK_MOD) as ParkModule[];

/** Toshkent shahri (SOATO 1726) va Toshkent viloyati (1727) — 29-jadval 1-qatori; boshqa viloyatlar — 2-qatori */
export const isTashkent = (district: string): boolean => /^172[67]/.test(district);
/** 04.11 (audit): mehmonxona oʻrni va poliklinika qatnovi binoning GFA sidan — ANDOZA (meʼyor matnida maydon↔sigʻim nisbati yoʻq) */
export const HOTEL_M2_PER_BED = 35, CLINIC_M2_PER_VISIT = 20;

/**
 * 29-jadval (ShNQ 2.07.01-23, 416-band), «kamida»:
 * koʻp qavatli turar joy — Toshkent shahri va viloyatida 10 kvartiraga 7 (01/2-42 buyruq tahriri, 09.12.2025, AV 17.12.2025 № 380;
 *   avval kvartiraga 1), boshqa viloyatlarda 2 kvartiraga 1 (yakka uy va blokli uylar — kirmaydi);
 * 29-jadval izohining 1-bandi (500 m gacha uzoqlikdagi avtoturargohdan foydalanish) 01/2-42 bilan kuchini yoʻqotgan;
 * maʼmuriy binolar — binoning har 10 m² iga 1; savdo maydoni 200 m² dan ziyod savdo markazi — har 10 m² savdo maydoniga 1 (har bino alohida);
 * MTM — 25 bolaga 1, maktab — 25 oʻquvchiga 1; poliklinika — 5 qatnovchiga 1; mehmonxona — 5 oʻringa 1; madaniyat va istirohat bogʻi — har 0,05 ga ga 1
 */
/** 04.12 (sinov, 26-band; egasi: «aralash foydalanishda 1-qavat noturar boʻlsa — ularga mos normada hisoblaymiz»):
 *  turar joy binosining noturar qavatlari — oʻrnatilgan joylar. Har bino alohida obyekt: savdo maydoni (joy maydonining 0,7 qismi, TAXMIN)
 *  200 m² dan oshsa — 29-jadval «savdo markazlari» qatori (har 10 m² savdo maydoniga 1); oshmasa — «maishiy va kommunal xizmat
 *  koʻrsatish obyektlari» qatori (binoning har 10 m² maydoniga 1). Joy maydoni — noturar qavat GFA sidan kirish guruhi, zina-lift tuguni va
 *  texnik xonalar ulushi chiqarilgan (BUILTIN_CORE, ANDOZA). */
export const BUILTIN_CORE = 0.15, SALES_SHARE = 0.7;
/** 05.12 (egasi): turar joy binosi noturar qavatining savdo/xizmat ulushi — butun qavat 1; koʻcha tomoni savdo, hovli tomoni yordamchi 0,5 (TALQIN:
 *  seksiya chuqurligining yarmi); faqat yordamchi xonalar (kladovka, kolyaska, kir yuvish, mehmon zali) 0 — ular turar joyga xizmat qiladi, 29-jadval qatori yoʻq */
export const groundShare = (g?: 'yarim' | 'yordamchi'): number => g === 'yarim' ? 0.5 : g === 'yordamchi' ? 0 : 1;
export function builtInSplit(premises: number[]): { savdo: number; xizmat: number; big: number; small: number } {
  let savdo = 0, xizmat = 0, big = 0, small = 0;
  for (const a of premises) { if (a <= 0) continue; const s = a * SALES_SHARE; if (s > 200) { savdo += Math.ceil(s / 10 - 1e-9); big++; } else { xizmat += Math.ceil(a / 10 - 1e-9); small++; } }
  return { savdo, xizmat, big, small };
}
export function parkingNeed(x: { apartments?: number; tashkent?: boolean; ofisGfa?: number; tradeArea?: number; tradeAreas?: number[]; builtIn?: number[]; school?: number; mtm?: number; greenArea?: number; hotelGfa?: number; clinicGfa?: number }): Record<string, number> {
  const trades = x.tradeAreas ?? (x.tradeArea != null ? [x.tradeArea] : []);
  const bi = builtInSplit(x.builtIn ?? []);
  const savdo = trades.reduce((t, a) => t + (a > 200 ? Math.ceil(a / 10) : 0), 0) + bi.savdo;
  const out: Record<string, number> = {
    kvartiralar: x.tashkent === false ? Math.ceil((x.apartments ?? 0) / 2) : Math.ceil((x.apartments ?? 0) * 7 / 10 - 1e-9), ofis: Math.ceil((x.ofisGfa ?? 0) / 10), savdo, xizmat: bi.xizmat,
    maktab: Math.ceil((x.school ?? 0) / 25), mtm: Math.ceil((x.mtm ?? 0) / 25), park: Math.floor((x.greenArea ?? 0) / 500),
  };
  if (x.hotelGfa) out.mehmonxona = Math.ceil(x.hotelGfa / HOTEL_M2_PER_BED / 5);
  if (x.clinicGfa) out.poliklinika = Math.ceil(x.clinicGfa / CLINIC_M2_PER_VISIT / 5);
  return out;
}
/**
 * Ukraina: ДБН Б.2.2-12:2019 (Зміна № 1), табл. 10.5 va 10.7, «не менше» qatorlari.
 *  - kvartira (2+ xonali): markaziy zona 1,00 / oʻrta 0,80 / periferiya 0,50 + mehmonlar 0,15; bir xonali — 0,5 koeffitsiyent.
 *    Zona — settings.uaZone (bosh rejadan); tanlanmagan boʻlsa periferiya (eng kichik talab) va ua-park-105 — koʻrib chiqish (22.12);
 *  - savdo zali: 100–500 m² — 100 m² ga 1, 500–2000 — 2, 2000–5000 — 3, undan katta — 5; ofis va maishiy xizmat — 100 xodim va tashrifchiga 5;
 *  - maktab, bogʻcha — 100 xodimga 5; mehmonxona — 100 nomerga 10.
 *  ANDOZA (jadvalda maydon ↔ odam nisbati yoʻq): ofis va xizmatda 10 m² ga 1 kishi, maktabda 10 oʻquvchiga va bogʻchada 5 bolaga 1 xodim. Park (tashrifchi soni nomaʼlum) va poliklinika (qator yoʻq) hisoblanmaydi.
 */
/** ДБН Б.2.2-12, табл. 10.5: doimiy joylar 2+ xonali kvartiraga, zona boʻyicha; mehmon joylari — 0,15 */
export const UA_ZONE_RATE = { markaz: 1.0, orta: 0.8, chekka: 0.5 } as const;
export const UA_GUEST_RATE = 0.15;
export type UaZone = keyof typeof UA_ZONE_RATE;
export function parkingNeedUA(x: Parameters<typeof parkingNeed>[0] & { /** shundan bir xonali */ one?: number; /** табл. 10.5 zonasi (yoʻq — periferiya) */ zone?: UaZone }): Record<string, number> {
  const n = Math.max(0, x.apartments ?? 0), rate = UA_ZONE_RATE[x.zone ?? 'chekka'] + UA_GUEST_RATE, one = Math.min(n, x.one ?? 0), c = (v: number) => Math.ceil(v - 1e-9);
  const hall = (a: number) => a < 100 ? 0 : c(a / 100 * (a <= 500 ? 1 : a <= 2000 ? 2 : a <= 5000 ? 3 : 5));
  const bi = (x.builtIn ?? []).map(a => a * SALES_SHARE), trades = x.tradeAreas ?? (x.tradeArea != null ? [x.tradeArea] : []);
  const out: Record<string, number> = {
    kvartiralar: c((n - one + one * 0.5) * rate), ofis: c((x.ofisGfa ?? 0) / 10 * 0.05), savdo: [...trades, ...bi].reduce((t, a) => t + hall(a), 0), xizmat: c(bi.reduce((t, a) => t + (a < 100 ? a : 0), 0) / 10 * 0.05),
    maktab: c((x.school ?? 0) / 10 * 0.05), mtm: c((x.mtm ?? 0) / 5 * 0.05),
  };
  if (x.hotelGfa) out.mehmonxona = c(x.hotelGfa / HOTEL_M2_PER_BED * 0.1);
  return out;
}
export const sumNeed = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

/** Bitta joyga toʻgʻri keladigan maydon: joy qatori + boʻlakning yarmi (ikki tomonlama qatorda), m² */
export function stallGross(mod: ParkModule): number {
  const M = PARK_MOD[mod], a = M.deg * Math.PI / 180, d = M.deg === 0 ? M.W : M.L * Math.sin(a) + M.W * Math.cos(a), p = M.deg === 0 ? M.L : M.W / Math.sin(a);
  return (d + M.A / 2) * p;
}

export interface StallLayout { stalls: XY[][]; aisles: XY[][]; n: number; module: ParkModule; angle: number; /** 08.12: ustunlar (gap > 0 boʻlsa) */ cols?: XY[][]; /** 09.12: lift-zina tuguni kesgan boʻlak kataklari */ cut?: number }

const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function segD(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const segX = (a: XY, b: XY, c: XY, d: XY) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

/** Toʻsiq: halqa va undan bufer masofasi (m) */
export interface Obstacle { ring: XY[]; buf: number; /** 09.12 (egasi: «liftlar kolonnalar boʻladi»): bino lift-zina tuguni — boʻlakni kesmasin (kesgani jarima) */ hard?: boolean }

/** Toʻrtburchak (qavariq) maydon ichidami */
function inArea(q: XY[], area: XY[]): boolean {
  for (const p of q) if (!inside(p, area)) return false;
  for (let i = 0; i < q.length; i++) for (let j = 0; j < area.length; j++) if (segX(q[i], q[(i + 1) % q.length], area[j], area[(j + 1) % area.length])) return false;
  return true;
}
const boxes = new WeakMap<XY[], [number, number, number, number]>();
const boxOf = (r: XY[]): [number, number, number, number] => { let b = boxes.get(r); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of r) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } boxes.set(r, b); } return b; };
/** Toʻrtburchak (qavariq) toʻsiqlardan uzoqmi (22.12: uzoqdagi toʻsiq oʻrovchi toʻrtburchagi boʻyicha tashlab ketiladi — natija oʻzgarmaydi) */
function clearOf(q: XY[], obs: Obstacle[]): boolean {
  if (!obs.length) return true;
  let cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of q) { cx += p[0]; cy += p[1]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const c: XY = [cx / q.length, cy / q.length];
  for (const o of obs) {
    const b = boxOf(o.ring); if (b[0] - o.buf > x1 || b[2] + o.buf < x0 || b[1] - o.buf > y1 || b[3] + o.buf < y0) continue;
    if (inside(c, o.ring) || q.some(p => inside(p, o.ring)) || o.ring.some(p => inside(p, q))) return false;
    if (o.buf > 0 && (q.some(p => ringD(p, o.ring) < o.buf) || ringD(c, o.ring) < o.buf)) return false;
    for (let i = 0; i < q.length; i++) for (let j = 0; j < o.ring.length; j++) if (segX(q[i], q[(i + 1) % q.length], o.ring[j], o.ring[(j + 1) % o.ring.length])) return false;
  }
  return true;
}
const ok = (q: XY[], area: XY[], obs: Obstacle[]): boolean => inArea(q, area) && clearOf(q, obs);

/** Bitta yoʻnalish va siljish uchun joylashtirish (mahalliy u — boʻlak boʻylab, v — unga tik) */
/** gap — har COL_EVERY joydan keyin ustun uchun oraliq (m), 0 — ustunsiz (yer usti) */
export const COL_EVERY = 3, COL_W = 0.5;
/** 2-tur (egasi, 08.12): ustun oʻqlari berilsa (lines — U = (cos ang, sin ang) boʻylab mutlaq u, oʻsish tartibida) joylar oʻqlar orasiga
 *  teriladi (har oraliqqa ⌊(qadam − gap) / p⌋ joy), ustunlar oʻqlar ustida; berilmasa — har COL_EVERY joydan keyin gap */
export interface ColGrid { ang: number; lines: number[]; /** 08.12: v oraligʻidagi qatorlar uchun oʻz chiziqlari (bino ostida) */ bands?: { v0: number; v1: number; lines: number[] }[];
  /** 22.12: har qatorning (v oraligʻi) oʻz chiziqlari — faqat shu qator ustidagi binolar oʻqlari, qolgan joyda hovli qadami */ at?: (v0: number, v1: number) => number[] }
function layoutAt(area: XY[], obs: Obstacle[], mod: ParkModule, ang: number, off: number, gap = 0, lines0?: number[], bands?: ColGrid['bands'], shift = true, rowAt?: ColGrid['at']): StallLayout {
  const M = PARK_MOD[mod], a = M.deg * Math.PI / 180;
  const U: XY = [Math.cos(ang), Math.sin(ang)], V: XY = [-U[1], U[0]];
  const loc = (p: XY): XY => [p[0] * U[0] + p[1] * U[1], p[0] * V[0] + p[1] * V[1]];
  const glob = (u: number, v: number): XY => [u * U[0] + v * V[0], u * U[1] + v * V[1]];
  const L = area.map(loc);
  // 08.12 (parkovka aniqligi): yer osti (gap > 0) — devorga tegib turgan qator chegarada «ichkarida emas» deb tushib qolmasin: 1 sm ichkaridan
  const eps = gap > 0 ? 0.01 : 0;
  const u0 = Math.min(...L.map(p => p[0])) + eps, u1 = Math.max(...L.map(p => p[0])) - eps, v0 = Math.min(...L.map(p => p[1])) + eps, v1 = Math.max(...L.map(p => p[1])) - eps;
  // qator chuqurligi d va boʻlak boʻylab qadam p
  const par = M.deg === 0;
  const d = par ? M.W : M.L * Math.sin(a) + M.W * Math.cos(a), p = par ? M.L : M.W / Math.sin(a);
  const mw = 2 * d + M.A;
  // joy: qatordagi i-oʻrin; side = -1 (boʻlak ostida), +1 (ustida); ve — boʻlak cheti
  const stall = (us: number, ve: number, side: number): XY[] => {
    if (par || M.deg === 90) return [[us, ve], [us + p, ve], [us + p, ve + side * d], [us, ve + side * d]].map(q => glob(q[0], q[1]));
    // aylantirilgan toʻrtburchak: qisqa tomoni boʻlak chetida, uzun oʻqi boʻlakdan α burchakda
    const e: XY = [Math.cos(a), side * Math.sin(a)], f: XY = [Math.sin(a), -side * Math.cos(a)];
    const s: XY = [us, ve];
    const c1: XY = [s[0] + f[0] * M.W, s[1] + f[1] * M.W];
    const pts: XY[] = [s, c1, [c1[0] + e[0] * M.L, c1[1] + e[1] * M.L], [s[0] + e[0] * M.L, s[1] + e[1] * M.L]];
    // boʻlak chetiga tegishi uchun: eng yaqin uch ve da
    const dv = Math.min(...pts.map(q => side * (q[1] - ve)));
    return pts.map(q => glob(q[0], q[1] - side * dv));
  };
  const stalls: XY[][] = [], aisles: XY[][] = [], cols: XY[][] = [];
  // 08.12: ustun oraligʻi — har COL_EVERY joydan keyin gap (ustun 0,5 × 0,5 m); uI — i-oʻrin boshi
  let pos: number[] = [], colAt: (number | null)[] = [];
  const posFor = (lines?: number[]) => {
    pos = []; colAt = [];
    if (lines && lines.length > 1 && gap > 0) {
      for (let k = 0; k + 1 < lines.length; k++) {
        const a0 = lines[k] + gap / 2, b0 = lines[k + 1] - gap / 2, n = Math.floor((b0 - a0) / p + 1e-6);
        for (let j = 0; j < n; j++) { pos.push(a0 + j * p); colAt.push(j === n - 1 ? lines[k + 1] : null); }
      }
    } else {
      const uG = (i: number) => u0 + i * p + Math.floor(i / COL_EVERY) * gap;
      for (let i = 0; uG(i) + p <= u1 + 1e-6; i++) { pos.push(uG(i)); colAt.push(gap > 0 && i % COL_EVERY === COL_EVERY - 1 ? uG(i) + p + gap / 2 : null); }
    }
  };
  const uI = (i: number) => pos[i];
  let nU = 0, cut = 0;
  const hard = obs.filter(o => o.hard), soft = obs.filter(o => !o.hard);
  const lnAt = (vb: number) => { if (rowAt) return rowAt(vb, vb + mw); let ln = lines0, bo = 2; for (const b of bands ?? []) { const o = Math.min(vb + mw, b.v1) - Math.max(vb, b.v0); if (o > bo) { bo = o; ln = b.lines; } } return ln; };
  // 09.12: lift-zina tuguni boʻlakni kesadimi (vb dagi modul uchun) — kesadigan boʻlsa modul tugundan oʻtib ketguncha suriladi (boʻlak berk boʻlmasin)
  const cutAt = (vb: number) => { posFor(lnAt(vb)); const lo = vb + d, hi = lo + M.A; for (let i = 0; i < pos.length; i++) { const c = [[pos[i], lo], [pos[i] + p, lo], [pos[i] + p, hi], [pos[i], hi]].map(q => glob(q[0], q[1])) as XY[]; if (!clearOf(c, hard) && ok(c, area, soft)) return true; } return false; };
  for (let vb = v0 + off; vb + d + M.A <= v1 + 1e-6; vb += mw) {
    if (shift && hard.length && cutAt(vb)) for (let dv = 0.5; dv <= mw + 1e-6 && vb + dv + d + M.A <= v1 + 1e-6; dv += 0.5) if (!cutAt(vb + dv)) { vb += dv; break; }
    // modul qaysi bino guruhi ostida (≥ 2 m ustma-ust) — oʻsha guruh chiziqlari; aks holda umumiy
    const ln = lnAt(vb);
    posFor(ln); nU = pos.length;
    const aLo = vb + d, aHi = aLo + M.A;
    // boʻlak katakchalari
    const cell = (i: number) => [[uI(i), aLo], [uI(i) + p, aLo], [uI(i) + p, aHi], [uI(i), aHi]].map(q => glob(q[0], q[1])) as XY[];
    const okA: boolean[] = []; for (let i = 0; i < nU; i++) { const c = cell(i), k = ok(c, area, obs); okA.push(k); if (!k && hard.length && ok(c, area, soft)) cut++; }
    const got: boolean[] = new Array(nU).fill(false), bay: XY[][] = [];
    for (let i = 0; i < nU; i++) {
      if (!okA[i]) continue;
      for (const side of [-1, 1]) {
        const q = stall(uI(i), side < 0 ? aLo : aHi, side);
        if (ok(q, area, obs)) {
          bay.push(q); got[i] = true;
          // ustunlar: joy guruhidan keyingi oraliqda, boʻlak chetidan 0,3 m ichkarida va qator orqasida
          if (colAt[i] != null && i + 1 < nU) {
            const ve = side < 0 ? aLo : aHi, uc = colAt[i]! - COL_W / 2;
            for (const t of [0.3, d - COL_W]) { const v0 = ve + side * t, v1 = v0 + side * COL_W; cols.push([[uc, v0], [uc + COL_W, v0], [uc + COL_W, v1], [uc, v1]].map(q => glob(q[0], q[1])) as XY[]); }
          }
        }
      }
    }
    if (!bay.length) continue;
    stalls.push(...bay);
    // uzluksiz boʻlak boʻlaklari (joyi bor kataklar orasida)
    for (let i = 0; i < nU;) {
      if (!okA[i]) { i++; continue; }
      let j = i; while (j + 1 < nU && okA[j + 1]) j++;
      let a0 = -1, a1 = -1; for (let k = i; k <= j; k++) if (got[k]) { if (a0 < 0) a0 = k; a1 = k; }
      if (a0 >= 0) aisles.push([[uI(a0), aLo], [uI(a1) + p, aLo], [uI(a1) + p, aHi], [uI(a0), aHi]].map(q => glob(q[0], q[1])) as XY[]);
      i = j + 1;
    }
  }
  return { stalls, aisles, n: stalls.length, module: mod, angle: ang, ...(gap > 0 ? { cols } : {}), ...(cut ? { cut } : {}) };
}
/** 09.12: bino lift-zina tuguni boʻlakni kesgan har katak uchun jarima (joy hisobida) — boʻlak berk boʻlib qoladi */
export const CUT_PEN = 8;
const score = (r: StallLayout) => r.n - CUT_PEN * (r.cut ?? 0);

/** 22.12: toʻr berilganda hamma siljishlar (6 boshlanish × modulni tugundan surish yoki surmaslik) — tanlov chaqiruvchida; clear — tugun yoʻlakni kesmasin deb surilgan */
export function layoutVariants(area: XY[], obs: Obstacle[], mod: ParkModule, gap: number, grid: ColGrid, noCut = false): { L: StallLayout; clear: boolean }[] {
  const shs = obs.some(o => o.hard) ? (noCut ? [true] : [false, true]) : [false], out: { L: StallLayout; clear: boolean }[] = [];
  const M = PARK_MOD[mod], d = M.deg === 0 ? M.W : M.L * Math.sin(M.deg * Math.PI / 180) + M.W * Math.cos(M.deg * Math.PI / 180), mw = 2 * d + M.A;
  for (let k = 0; k < 6; k++) for (const sh of shs) out.push({ L: layoutAt(area, obs, mod, grid.ang, k / 6 * mw, gap, grid.lines, grid.bands, sh, grid.at), clear: sh });
  return out;
}
/** Eng koʻp joy beradigan yoʻnalish (maydon qirralari boʻyicha) va siljish */
/** noCut — 09.12: lift-zina tuguni boʻlakni kesmaydigan (modul suriladigan) variantlargina */
export function layoutStalls(area: XY[], obs: Obstacle[], mod: ParkModule, gap = 0, grid?: ColGrid, noCut = false): StallLayout {
  const shs = obs.some(o => o.hard) ? (noCut ? [true] : [false, true]) : [false];
  const angs: number[] = [];
  if (grid) {
    let best: StallLayout = { stalls: [], aisles: [], n: 0, module: mod, angle: grid.ang };
    for (const { L } of layoutVariants(area, obs, mod, gap, grid, noCut)) if (!best.n || score(L) > score(best)) best = L;
    return best;
  }
  for (let i = 0; i < area.length; i++) {
    const a = area[i], b = area[(i + 1) % area.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8) continue;
    const t = ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI;
    if (!angs.some(x => Math.abs(x - t) < 0.03 || Math.abs(Math.abs(x - t) - Math.PI) < 0.03)) angs.push(t);
  }
  if (!angs.length) angs.push(0);
  const M = PARK_MOD[mod], d = M.deg === 0 ? M.W : M.L * Math.sin(M.deg * Math.PI / 180) + M.W * Math.cos(M.deg * Math.PI / 180), mw = 2 * d + M.A;
  let best: StallLayout = { stalls: [], aisles: [], n: 0, module: mod, angle: 0 };
  for (const t of angs.slice(0, 6)) for (const ang of [t, t + Math.PI / 2]) for (const f of [0, 1 / 3, 2 / 3]) {
    for (const sh of shs) { const r = layoutAt(area, obs, mod, ang, f * mw, gap, undefined, undefined, sh); if (!best.n || score(r) > score(best)) best = r; }
  }
  return best;
}

/** Talabdan ortiqcha joylarni olib tashlash: maydon chetiga (koʻchaga) yaqinlari qoladi; boʻlaklar qisqartiriladi */
export function trimStalls(L: StallLayout, need: number, area: XY[]): StallLayout {
  if (L.n <= need) return L;
  const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
  // yaxlit guruh: boʻlak boʻylab bir uchidan (koʻchaga yaqin uchidan) toʻldiriladi — boʻlaklar qisqa boʻladi
  const U: XY = [Math.cos(L.angle), Math.sin(L.angle)], pr = (q: XY[]) => { const c = cen(q); return c[0] * U[0] + c[1] * U[1]; };
  const all = L.stalls.map(q => ({ q, t: pr(q), d: ringD(cen(q), area) }));
  const t0 = Math.min(...all.map(x => x.t)), t1 = Math.max(...all.map(x => x.t));
  // qaysi uch chegaraga yaqin: oʻsha uchidan boshlanadi
  const near = (t: number) => Math.min(...all.filter(x => Math.abs(x.t - t) < 4).map(x => x.d));
  const sgn = near(t0) <= near(t1) ? 1 : -1;
  const keep = all.sort((a, b) => sgn * (a.t - b.t) || a.d - b.d).slice(0, Math.max(0, need)).map(x => x.q);
  // boʻlak — saqlangan joylarga tegadigan qismi
  const aisles: XY[][] = [];
  for (const a of L.aisles) {
    const U: XY = [a[1][0] - a[0][0], a[1][1] - a[0][1]], len = Math.hypot(U[0], U[1]); if (len < 1e-6) continue;
    const u: XY = [U[0] / len, U[1] / len], V: XY = [a[3][0] - a[0][0], a[3][1] - a[0][1]], wid = Math.hypot(V[0], V[1]), v: XY = [V[0] / (wid || 1), V[1] / (wid || 1)];
    let t0 = Infinity, t1 = -Infinity;
    for (const q of keep) {
      const c = cen(q), du = (c[0] - a[0][0]) * u[0] + (c[1] - a[0][1]) * u[1], dv = (c[0] - a[0][0]) * v[0] + (c[1] - a[0][1]) * v[1];
      if (du < -3 || du > len + 3 || dv < -9 || dv > wid + 9) continue;
      for (const p of q) { const t = (p[0] - a[0][0]) * u[0] + (p[1] - a[0][1]) * u[1]; t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    }
    if (t1 <= t0) continue;
    t0 = Math.max(0, t0); t1 = Math.min(len, t1);
    const P = (t: number, w: number): XY => [a[0][0] + u[0] * t + v[0] * w, a[0][1] + u[1] * t + v[1] * w];
    aisles.push([P(t0, 0), P(t1, 0), P(t1, wid), P(t0, wid)]);
  }
  return { ...L, stalls: keep, aisles, n: keep.length };
}

/** Ikki qavariq koʻpburchak kesishadimi (ajratuvchi oʻq teoremasi) */
function convexHit(a: XY[], b: XY[]): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], n: XY = [q[1] - p[1], p[0] - q[0]];
    const pr = (R: XY[]) => R.map(x => x[0] * n[0] + x[1] * n[1]);
    const A = pr(a), B = pr(b);
    if (Math.max(...A) <= Math.min(...B) + 1e-6 || Math.max(...B) <= Math.min(...A) + 1e-6) return false;
  }
  return true;
}
/** p dan q gacha, eni w boʻlgan toʻrtburchak (oʻq — pq) */
function band(p: XY, q: XY, w: number): XY[] {
  const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
  return [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]];
}
export interface ParkAccess { lanes: XY[][]; len: number; removed: number; exit: XY }
/**
 * Kechki roʻyxat (26.10, #25): yer usti avtoturargoh boʻlaklari bir-biriga va kvartal chegarasidagi koʻchaga ulanadi.
 *  1) yigʻuvchi boʻlak — boʻlaklarning koʻchaga yaqin uchlarini koʻndalang birlashtiradi (bitta boʻlak boʻlsa — kerak emas);
 *  2) kirish yoʻli — yigʻuvchi (yoki boʻlak uchi) dan kvartal chegarasigacha eng qisqa, binolarni kesib oʻtmaydigan;
 *     chegaradagi chiqish nuqtasi kvartal burchagidan ≥ gap (ShNQ 2.07.01-23, 414-band: turargoh kirish-chiqishi
 *     mahalliy koʻcha chorrahasidan ≥ 20 m; kvartal burchagi — chorraha deb olinadi, taxmin);
 *  eni — 5,5 m (ShNQ 2.07.06-24, 106-band: turar joyga kirish yoʻli). Yoʻl ustidagi joylar olib tashlanadi.
 */
/** qavariq koʻpburchakni yarim tekislik bilan kesish: (x − o)·n ≥ 0 qismi */
function clipHalf(r: XY[], o: XY, n: XY): XY[] {
  const f = (p: XY) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1], out: XY[] = [];
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}
function accessGroup(L: StallLayout, aisles: XY[][], A: XY[], blds: XY[][], w: number, gap: number): { lanes: XY[][]; len: number; exit: XY } | null {
  if (!aisles.length) return null;
  const u: XY = [Math.cos(L.angle), Math.sin(L.angle)], v: XY = [-u[1], u[0]];
  const T = (p: XY) => p[0] * u[0] + p[1] * u[1], Vv = (p: XY) => p[0] * v[0] + p[1] * v[1], G = (t: number, s: number): XY => [u[0] * t + v[0] * s, u[1] * t + v[1] * s];
  const ais = aisles.map(a => { const ts = a.map(T), vs = a.map(Vv); return { t0: Math.min(...ts), t1: Math.max(...ts), v0: Math.min(...vs), v1: Math.max(...vs) }; });
  const blocked = (q: XY[]) => blds.some(b => convexHit(q, b) || b.some(p => inside(p, q)) || q.some(p => inside(p, b)));
  const inA = (q: XY[]) => q.every(p => inside(p, A) || ringD(p, A) < 0.5);
  /** p dan eng yaqin chiqish (burchakdan ≥ gap): yoʻl va uzunligi; p chegarada boʻlsa — yoʻlsiz */
  const exitFrom = (p: XY): { lane: XY[] | null; len: number; q: XY } | null => {
    let b: { lane: XY[] | null; len: number; q: XY } | null = null;
    for (let i = 0; i < A.length; i++) {
      const a = A[i], c = A[(i + 1) % A.length], ex = c[0] - a[0], ey = c[1] - a[1], el = Math.hypot(ex, ey);
      if (el < 2 * gap + w) continue;
      let t = ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (el * el);
      t = Math.max((gap + w / 2) / el, Math.min(1 - (gap + w / 2) / el, t));
      const q: XY = [a[0] + ex * t, a[1] + ey * t], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (b && len >= b.len) continue;
      // 09.12 (aniqlik): qiya yoʻlning chegaradan chiqib turgan uchi — chiqish qirrasi boʻyicha kesiladi (yoʻl kvartal ichida qoladi)
      const lane0 = len > 1 ? band(p, q, w) : null, nIn: XY = [-ey / el, ex / el], sgn = inside([q[0] + nIn[0] * 0.5, q[1] + nIn[1] * 0.5], A) ? 1 : -1;
      const lane = lane0 ? clipHalf(lane0, a, [nIn[0] * sgn, nIn[1] * sgn]) : null;
      if (lane && (lane.length < 3 || blocked(lane) || !inside([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], A) || !lane.every(x => inside(x, A) || ringD(x, A) < 0.05))) continue;
      b = { lane, len, q };
    }
    return b;
  };
  let best: { lanes: XY[][]; len: number; exit: XY; cost: number } | null = null;
  // narx: yoʻl uzunligi + yoʻqotilgan joylar (bitta joy ≈ 3 m yoʻl)
  const take = (lanes: XY[][], len: number, exit: XY) => {
    const lost = L.stalls.filter(q => lanes.some(l => convexHit(q, l))).length, cost = len + 3 * lost;
    if (!best || cost < best.cost) best = { lanes, len, exit, cost };
  };
  for (const side of [-1, 1] as const) {
    const end = (a: typeof ais[number]) => (side < 0 ? a.t0 : a.t1);
    const tEnd = side < 0 ? Math.min(...ais.map(a => a.t0)) : Math.max(...ais.map(a => a.t1));
    // A) yigʻuvchi: boʻlaklar uchidan tashqarida koʻndalang, bitta kirish yoʻli bilan
    // yigʻuvchi boʻlaklar uchidan tashqarida (oʻrin boʻlsa) yoki ichkarida — oxirgi joylar ustidan (joylar olinadi)
    if (ais.length > 1) for (const inward of [false, true]) {
      const vLo = Math.min(...ais.map(a => a.v0)), vHi = Math.max(...ais.map(a => a.v1)), tc = tEnd + (inward ? -1 : 1) * side * w / 2, spine = band(G(tc, vLo), G(tc, vHi), w);
      const ext = ais.filter(a => Math.abs(end(a) - tEnd) > 0.3).map(a => [G(end(a), a.v0), G(tEnd, a.v0), G(tEnd, a.v1), G(end(a), a.v1)] as XY[]);
      if (inA(spine) && !blocked(spine) && !ext.some(blocked))
        for (let k = 0; k <= 12; k++) { const e = exitFrom(G(tc, vLo + w / 2 + (vHi - vLo - w) * k / 12)); if (e) take([spine, ...ext, ...(e.lane ? [e.lane] : [])], e.len, e.q); }
    }
  }
  // B) har boʻlak oʻzining qulayroq uchidan koʻchaga (uchi chegarada boʻlsa — yoʻlsiz)
  const lost = (l: XY[] | null) => (l ? L.stalls.filter(q => convexHit(q, l)).length : 0);
  const lanes: XY[][] = []; let tot = 0, first: XY | null = null, okB = true;
  for (const a of ais) {
    const es = [a.t0, a.t1].map(t => exitFrom(G(t, (a.v0 + a.v1) / 2))).filter((e): e is NonNullable<typeof e> => !!e).sort((x, y) => x.len + 3 * lost(x.lane) - y.len - 3 * lost(y.lane));
    const e = es[0]; if (!e) { okB = false; break; } if (e.lane) lanes.push(e.lane); tot += e.len; first ??= e.q;
  }
  if (okB && first) take(lanes, tot, first);
  return best;
}
export function parkAccess(L: StallLayout, A: XY[], blds: XY[][], w = 5.5, gap = 20): ParkAccess | null {
  if (!L.aisles.length) return null;
  // boʻlaklar guruhlari: boʻylama oraliqlari kesishadiganlar (bino bilan ajralgan qatorlar — alohida guruh, oʻz kirishi bilan)
  const u: XY = [Math.cos(L.angle), Math.sin(L.angle)], T = (p: XY) => p[0] * u[0] + p[1] * u[1];
  const rs = L.aisles.map(a => ({ a, t0: Math.min(...a.map(T)), t1: Math.max(...a.map(T)) })).sort((x, y) => x.t0 - y.t0);
  const groups: XY[][][] = [];
  let cur: typeof rs = [], hi = -Infinity;
  for (const r of rs) { if (cur.length && r.t0 > hi - 1) { groups.push(cur.map(x => x.a)); cur = []; hi = -Infinity; } cur.push(r); hi = Math.max(hi, r.t1); }
  if (cur.length) groups.push(cur.map(x => x.a));
  const lanes: XY[][] = []; let len = 0, exit: XY | null = null;
  for (const g of groups) { const b = accessGroup(L, g, A, blds, w, gap); if (!b) return null; lanes.push(...b.lanes); len += b.len; exit ??= b.exit; }
  if (!exit) return null;
  const n0 = L.stalls.length, keep = L.stalls.filter(s => !lanes.some(l => convexHit(s, l)));
  L.stalls.splice(0, L.stalls.length, ...keep); L.n = keep.length;
  L.aisles.push(...lanes);
  return { lanes, len, removed: n0 - keep.length, exit };
}
