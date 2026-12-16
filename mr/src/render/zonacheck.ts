/**
 * 16.12.2026 (egasi: «zonalarga oʻz ID si», «xarita + avtomat tekshirish») — ZONA TEKSHIRUVCHISI.
 * Koʻchasoz renderga rasm bilan birga zona pasportini yuboradi: har zona ID si (V1, Y2 …), turi, xaritadagi rangi va
 * ikkita xarita — asos bilan bir xil kadrda: `zona` (har zona oʻz rangida, oʻtish joyi ham oʻz zonasi rangida) va
 * `otish` (faqat oʻtish joyi oq). Natija shu xaritalar boʻyicha zona-zona oʻqiladi: velo yoʻlakda qizil qoplama bormi,
 * yashil tasmada oʻsimlik bormi, oʻtish joyi har zonada davom etadimi (zebra — oq chiziq, yashil tasmada — plita),
 * ikki tomondagi bir xil zonalar bir xilmi. Natija — «zona aniqligi %» va yiqilgan joylar niqobi (qayta chizish uchun).
 * Sof funksiyalar (DOM siz) — sinov: tests/unit/zonacheck.test.ts; prototip sinovi: /mnt/project-files/zona-xaritasi-16-12.
 */

export interface ZoneRef { id: string; t: string; c: string; x?: 'zebra' | 'plita' }
/** Koʻchasoz yuboradigan tekshiruv toʻplami (dataURL PNG lar — asos kadri bilan bir xil nisbat) */
export interface ZoneMaps { zona: string; otish: string; zones: ZoneRef[] }

/** ok — zona sirti, okx — undagi oʻtish joyi (null — tekshirilmadi: zona kadrda juda kichik yoki oʻtish yoʻq); veg/red — sirt ulushlari, x — oʻtish koʻrsatkichi (zebra: oq, plita: plita+oq) */
export interface ZoneItem { id: string; t: string; ok: boolean | null; okx: boolean | null; veg: number; red: number; x: number }
export interface ZoneSym { t: string; ok: boolean; a: string; b: string; va: number; vb: number }
export interface ZoneResult { score: number; n: number; items: ZoneItem[]; sym: ZoneSym[]; fail: Uint8ClampedArray }

const VEG = 1, RED = 2, WHITE = 4, PAVE = 8;

/** Piksel sinfi (HSV — PIL bilan bir xil: 0–255, kasr tashlanadi): oʻsimlik, qizil qoplama (velo), oq (zebra), ochiq plita */
export function classify(rgba: Uint8ClampedArray): Uint8Array {
  const n = rgba.length >> 2, out = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const V = mx, S = mx ? Math.floor(255 * d / mx) : 0;
    let H = 0;
    if (d) { const hh = mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d; H = Math.floor((((hh / 6) + 1) % 1) * 255); }
    let c = 0;
    if (H >= 35 && H <= 125 && S > 45 && V > 25 && g >= r) c |= VEG;
    if ((H <= 16 || H >= 240) && S > 70 && V > 60 && r > g + 25) c |= RED;
    if (V > 205 && S < 35) c |= WHITE;
    if (V > 130 && S < 70 && !(c & (WHITE | VEG | RED))) c |= PAVE;
    out[p] = c;
  }
  return out;
}

/**
 * Har yorliq (zona × oʻtish) oʻz niqobida 4-qoʻshni boʻyicha k marta qisqaradi — barchasi birga, bitta massivda.
 * Kadr cheti «tashqari» hisoblanmaydi (prototip tekshir.py bilan bir xil). Natija: qolgan pikselda 1.
 */
export function erodeLabels(lab: Uint16Array, w: number, h: number, k: number): Uint8Array {
  let a = new Uint8Array(lab.length).fill(1);
  for (let s = 0; s < k; s++) {
    const e = new Uint8Array(a.length);
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
      if (!a[p]) continue;
      const L = lab[p];
      e[p] = (x === 0 || (a[p - 1] && lab[p - 1] === L)) && (x === w - 1 || (a[p + 1] && lab[p + 1] === L)) && (y === 0 || (a[p - w] && lab[p - w] === L)) && (y === h - 1 || (a[p + w] && lab[p + w] === L)) ? 1 : 0;
    }
    a = e;
  }
  return a;
}
/** 4-qoʻshni boʻyicha k marta kengaytirish (qayta chizish niqobi atrof bilan ulanishi uchun) */
export function grow(m: Uint8Array, w: number, h: number, k: number): Uint8Array {
  let a = m;
  for (let s = 0; s < k; s++) {
    const e = a.slice();
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) if (a[p]) { if (x > 0) e[p - 1] = 1; if (x < w - 1) e[p + 1] = 1; if (y > 0) e[p - w] = 1; if (y < h - 1) e[p + w] = 1; }
    a = e;
  }
  return a;
}

const hexRgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/**
 * res — natija RGBA, zona / otish — xaritalar RGBA (natija oʻlchamiga «eng yaqin piksel» bilan keltirilgan), w×h.
 * Qoidalar (prototip, NB3 bilan 8 renderda sozlangan): velo — qizil ≥ 30 %, oʻsimlik ≤ 25 %; yashil tasma/ajratuvchi — oʻsimlik ≥ 30 %;
 * trotuar/fasad oldi — oʻsimlik ≤ 25 %, qizil ≤ 15 %; yoʻl — oʻsimlik ≤ 20 %, qizil ≤ 12 %; oʻtish joyi: zebra — oq ≥ 18 %,
 * plita — plita+oq ≥ 45 % va oʻsimlik ≤ 35 %; ikki tomon (velo qizili, yashil tasma oʻsimligi) farqi ≤ 30 punkt.
 */
export function checkZones(res: Uint8ClampedArray, zona: Uint8ClampedArray, otish: Uint8ClampedArray, w: number, h: number, zones: ZoneRef[], growFail = 0): ZoneResult {
  const C = classify(res), n = w * h, k = Math.max(2, Math.floor(w / 500)), kx = Math.max(1, k >> 1), Z = zones.length, NONE = 0xffff;
  // yorliq: zona tartibi × 2 + (oʻtish joyimi) — rangi hech bir zonaga yaqin boʻlmagan piksel (bino, daraxt, osmon) — NONE
  const cols = zones.map(z => hexRgb(z.c)), lab = new Uint16Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    let L = NONE;
    for (let j = 0; j < Z; j++) { const c = cols[j]; if (Math.abs(zona[i] - c[0]) + Math.abs(zona[i + 1] - c[1]) + Math.abs(zona[i + 2] - c[2]) < 24) { L = j * 2 + (otish[i] > 128 ? 1 : 0); break; } }
    lab[p] = L;
  }
  const ax = erodeLabels(lab, w, h, kx), as = k === kx ? ax : erodeLabels(lab, w, h, k);
  // har yorliq boʻyicha: piksel soni va sinflar soni [n, veg, red, white, pave]
  const cnt = new Float64Array(Z * 2 * 5);
  for (let p = 0; p < n; p++) {
    const L = lab[p]; if (L === NONE || !(L & 1 ? ax[p] : as[p])) continue;
    const q = C[p], o = L * 5; cnt[o]++; if (q & VEG) cnt[o + 1]++; if (q & RED) cnt[o + 2]++; if (q & WHITE) cnt[o + 3]++; if (q & PAVE) cnt[o + 4]++;
  }
  const frac = (L: number) => { const o = L * 5, c = cnt[o]; return { n: c, veg: c ? cnt[o + 1] / c : 0, red: c ? cnt[o + 2] / c : 0, white: c ? cnt[o + 3] / c : 0, pave: c ? cnt[o + 4] / c : 0 }; };
  const items: ZoneItem[] = [], bad = new Uint8Array(Z * 2);
  zones.forEach((z, j) => {
    const f = frac(j * 2), fx = frac(j * 2 + 1);
    let ok: boolean | null = null;
    if (f.n >= 400) {
      if (z.t === 'velo') ok = f.red >= 0.30 && f.veg <= 0.25;
      else if (z.t === 'yash' || z.t === 'med') ok = f.veg >= 0.30;
      else if (z.t === 'piy' || z.t === 'front') ok = f.veg <= 0.25 && f.red <= 0.15;
      else if (z.t === 'qat' || z.t === 'bus') ok = f.veg <= 0.20 && f.red <= 0.12;
    }
    let okx: boolean | null = null, x = 0;
    if (z.x && fx.n >= 150) {
      if (z.x === 'zebra') { x = fx.white; okx = x >= 0.18; }
      else { x = fx.pave + fx.white; okx = x >= 0.45 && fx.veg <= 0.35; }
    }
    items.push({ id: z.id, t: z.t, ok, okx, veg: f.veg, red: f.red, x });
    if (ok === false) bad[j * 2] = 1; if (okx === false) bad[j * 2 + 1] = 1;
  });
  // ikki tomon bir xilligi: bir turdagi chetki zonalar (V1 / V2, Y1 / Y2); trotuarlar yoritilishi farq qiladi — solishtirilmaydi
  const sym: ZoneSym[] = [];
  for (const [t, key] of [['velo', 'red'], ['yash', 'veg']] as const) {
    const zs = items.filter(i => i.t === t && i.ok !== null);
    if (zs.length >= 2) { const A = zs[0], B = zs[zs.length - 1], va = A[key], vb = B[key]; sym.push({ t, ok: Math.abs(va - vb) <= 0.30, a: A.id, b: B.id, va, vb }); }
  }
  const checks = [...items.map(i => i.ok), ...items.map(i => i.okx), ...sym.map(s => s.ok)].filter((v): v is boolean => v !== null);
  let fm: Uint8Array = new Uint8Array(n);
  for (let p = 0; p < n; p++) { const L = lab[p]; if (L !== NONE && bad[L] && (L & 1 ? ax[p] : as[p])) fm[p] = 1; }
  if (growFail) fm = grow(fm, w, h, growFail);
  const fail = new Uint8ClampedArray(n); for (let p = 0; p < n; p++) fail[p] = fm[p] ? 255 : 0;
  return { score: checks.length ? checks.filter(Boolean).length / checks.length : 0, n: checks.length, items, sym, fail };
}

/**
 * Yiqilgan joylar → modelga koʻrsatmalar (Belgilab serveri: ≤ 6 ta, har biri ≤ 240 belgi). Model zona ID larini koʻrmaydi
 * (yoʻl-yoʻriq rasmisiz) — shuning uchun koʻrsatma turga qarab yoziladi, niqob esa faqat yiqilgan joylarni qamraydi.
 */
export function fixMarks(r: ZoneResult): { text: string; whole: false }[] {
  const road = (t: string) => t === 'velo' || t === 'qat' || t === 'bus', out: string[] = [];
  if (r.items.some(i => i.okx === false && road(i.t))) out.push('Where the pedestrian crossing meets the carriageway and the red bike lanes, continue it as white zebra stripes in line with the existing zebra, from kerb to kerb.');
  if (r.items.some(i => i.okx === false && !road(i.t))) out.push('Where the pedestrian crossing passes the green strips or the median, continue it as a flat light-grey paving path of the same width, with no grass or plants on it.');
  const bad = new Set(r.items.filter(i => i.ok === false).map(i => i.t));
  if (bad.has('velo')) out.push('Bike lanes are continuous red asphalt with white edge lines and bicycle symbols; no grass, plants or paving slabs on them.');
  if (bad.has('yash') || bad.has('med')) out.push('Green buffer strips and the central median are lawn with low planting along their whole length.');
  if (bad.has('piy') || bad.has('front')) out.push('Sidewalks are grey or beige paving for pedestrians; no planting beds and no red asphalt on them.');
  if (bad.has('qat') || bad.has('bus')) out.push('Traffic and bus lanes are dark asphalt with lane markings; no grass or red paint on them.');
  return out.slice(0, 6).map(text => ({ text, whole: false as const }));
}
