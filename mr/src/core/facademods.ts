/** Fasad modullari: qirra ~3,3 m li boʻlaklarga (bir modul — bitta deraza) yoki konstruktiv oʻqlar oraligʻiga boʻlinadi (22.12: apartments.ts dan ajratildi — reja generatori ham shu yerdan oladi) */
import { signedArea, type XY } from './geo';
import { axisLine, fillSpan, ptOf, stepSet, type StructGrid } from './axes';

export interface Module { a: XY; b: XY; /** deraza nuqtasi (fasaddan 0,3 m tashqarida) */ p: XY; /** tashqi normal azimuti, ° */ az: number; blind: boolean; /** 05.11: chegaralari konstruktiv oʻqda */ grid?: true }
export const MOD_W = 3.3;
const az = (n: XY) => ((Math.atan2(n[0], n[1]) * 180 / Math.PI) + 360) % 360;
/**
 * Fasad modullari. lines yoʻq — har qirra ~modW li teng boʻlaklar (eski yoʻl). lines bor (05.11) — qirraga perpendikulyar konstruktiv
 * oʻqlar qirrani kesgan joylar modul chegarasi; oraliq ≥ 4,5 m (karkas, yadro oraligʻi) — teng 2–3 boʻlakka; oʻqsiz qirra (torets) — eski yoʻl.
 */
export function facadeMods(ring: XY[], blindAt: (p: XY) => boolean, modW: number, lines?: [XY, XY][], S?: ReturnType<typeof stepSet>): Module[] {
  const mods: Module[] = [], sg = signedArea(ring) < 0 ? -1 : 1;   // import qilingan kontur soat mili boʻyicha ham boʻladi — normal baribir tashqariga
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.5) continue;
    const ux = dx / l, uy = dy / l, n: XY = [sg * dy / l, -sg * dx / l];
    let ts: number[] = [];
    if (lines) for (const [p, q] of lines) {
      const lx = q[0] - p[0], ly = q[1] - p[1], ll = Math.hypot(lx, ly) || 1; if (Math.abs((lx * ux + ly * uy) / ll) > 0.1) continue;
      // qirra va chiziq kesishuvi: qirradagi t, chiziq ichida (± 0,4 m)
      const den = ux * ly / ll - uy * lx / ll; if (Math.abs(den) < 1e-9) continue;
      const t = ((p[0] - a[0]) * ly / ll - (p[1] - a[1]) * lx / ll) / den, X: XY = [a[0] + ux * t, a[1] + uy * t];
      const s = ((X[0] - p[0]) * lx + (X[1] - p[1]) * ly) / ll; if (s < -0.4 || s > ll + 0.4) continue;
      if (t > 1.0 && t < l - 1.0) ts.push(t);
    }
    ts = ts.sort((x, y) => x - y).filter((t, k, arr) => k === 0 || t - arr[k - 1] > 0.6);
    let cuts: number[];
    if (lines && ts.length) {
      const B = [0, ...ts, l]; cuts = [0];
      // oraliq qadamdan katta — konstruktiv toʻr kabi (core/axes fillSpan) boʻlinadi; oraliq ≥ 4,5 m (karkas) — 2–3 deraza moduli
      for (let k = 1; k < B.length; k++) {
        const sp = B[k] - B[k - 1], bays = S && sp > S.max + 0.05 ? fillSpan(sp, S) : [sp]; let t = B[k - 1];
        bays.forEach((bw, bi) => { const t1 = bi === bays.length - 1 ? B[k] : t + bw, w = t1 - t, nn = w >= 4.5 ? Math.max(1, Math.round(w / modW)) : 1; for (let j = 1; j < nn; j++) cuts.push(t + w * j / nn); cuts.push(t1); t = t1; });
      }
    } else {
      const cnt = Math.floor(l / modW + 0.2); if (cnt < 1) continue;
      cuts = Array.from({ length: cnt + 1 }, (_, k) => l * k / cnt);
    }
    // 06.12 (2-PR): berk chegara (qoʻshni seksiya devorining uchi) modul ichidan oʻtsa — modul shu nuqtada boʻlinadi: bir qismi berk, bir qismi
    // ochiq. Avval butun modul markazi boʻyicha berk yoki ochiq sanalardi: deraza qisman qoʻshni devor orqasida qolardi yoki 1,5 m gacha
    // haqiqiy deraza «berk» boʻlib yoʻqolardi — yadroni berk qism chetiga qoʻyganda xoll derazasi va kirish notoʻgʻri baholanardi
    const bAt = (t: number) => blindAt([a[0] + ux * t + n[0] * 0.8, a[1] + uy * t + n[1] * 0.8]);
    // Chegara qirra uchiga 1,2 m dan yaqin boʻlsa — eʼtiborga olinmaydi (burchakdagi qoʻshni devor — modul markazi boʻyicha avvalgidek);
    // oddiy boʻlinishda (toʻrsiz) eng yaqin kesim (≤ 1,2 m) chegaraga suriladi — tor (< 1,2 m) modul chiqmasin; toʻr boʻyicha boʻlinishda
    // kesimlar oʻqlarda qoladi (T2: deraza oʻq ustida boʻlmasin) — chegara ikkala tomonda ≥ 1,2 m qoldirsa qoʻshiladi
    // tez yoʻl: namunalar faqat qirra uchlari va kesim oʻrtalarida (blindAt — barcha binolar boʻyicha, qimmat); qoʻshni holat oʻzgargan
    // oraliqdagina ikkiga boʻlib (bisection) chegara topiladi
    { const ts = [0.1, ...cuts.slice(0, -1).map((c, k) => (c + cuts[k + 1]) / 2), l - 0.1].filter((t, k, arr) => k === 0 || t - arr[k - 1] > 0.05), bs = ts.map(bAt);
      for (let i = 1; i < ts.length; i++) { if (bs[i] === bs[i - 1]) continue; const prev = bs[i - 1]; let x0 = ts[i - 1], x1 = ts[i]; for (let k = 0; k < 8; k++) { const m = (x0 + x1) / 2; if (bAt(m) === prev) x0 = m; else x1 = m; } const tb = (x0 + x1) / 2;
      if (tb < 1.2 || tb > l - 1.2) continue;
      const near = cuts.map((c, k) => ({ c, k })).filter(({ c }) => c > 0.05 && c < l - 0.05).sort((x, y) => Math.abs(x.c - tb) - Math.abs(y.c - tb))[0];
      if (near && Math.abs(near.c - tb) < 0.3) continue;
      if (!lines && near && Math.abs(near.c - tb) < 1.2) cuts[near.k] = tb; else if (cuts.every(c => Math.abs(c - tb) >= 1.2)) cuts.push(tb); } }
    cuts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const t0 = cuts[k], t1 = cuts[k + 1], w = t1 - t0;
      const ma: XY = [a[0] + ux * t0, a[1] + uy * t0], mb: XY = [a[0] + ux * t1, a[1] + uy * t1], mid: XY = [(ma[0] + mb[0]) / 2, (ma[1] + mb[1]) / 2];
      mods.push({ a: sg < 0 ? mb : ma, b: sg < 0 ? ma : mb, /* a dan b ga yurganda bino doim chapda: xonadon derazasi shu tomondan qidiriladi (winsIn) */ p: [mid[0] + n[0] * 0.3, mid[1] + n[1] * 0.3], az: az(n), blind: blindAt([mid[0] + n[0] * 0.8, mid[1] + n[1] * 0.8]) || w < (lines ? 1.2 : 2.4), ...(lines && ts.length ? { grid: true as const } : {}) });   // toʻr oraliqlarida: ≥ 1,2 m — kichik deraza
    }
  }
  return mods;
}
/** 05.11 (T2): fasad modullari konstruktiv toʻrning barcha oʻqlari (raqamli va harfli) orasida */
export const gridLines = (grid: StructGrid): [XY, XY][] => grid.blocks.flatMap(b => [...b.x.filter(a => a.kind !== 'sub').map(a => axisLine(b, a)), ...b.y.map(a => [ptOf(b, b.u0, a.pos), ptOf(b, b.u1, a.pos)] as [XY, XY])]);
export const gridMods = (ring: XY[], blindAt: (p: XY) => boolean, grid: StructGrid): Module[] => facadeMods(ring, blindAt, MOD_W, gridLines(grid), stepSet(grid.system, grid.seismic));
