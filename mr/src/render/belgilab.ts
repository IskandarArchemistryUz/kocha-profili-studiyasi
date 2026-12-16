/**
 * «Belgilab tahrirlash» (16.12.2026 prototip) — sof hisob: belgilar, niqob, chetini yumshatish, asl rasm ustiga qo'yish.
 * Oqim (belgilab-ui.ts): natija ustida mo'yqalam / kontur bilan joy belgilanadi, har belgiga izoh → Nano Banana 3 (niqob bilan,
 * server: engine 'nb3m') → natija brauzerda asl rasm ustiga faqat belgilangan joyda qo'yiladi. Shuning uchun belgilanmagan joy
 * piksel-piksel o'zgarmaydi, model u yerga tegsa ham (sinovda NB3 niqobdan tashqarida ~0,8 % o'zgartirgan).
 */

/** Nuqtalar — rasm eniga/bo'yiga nisbatan (0…1), shuning uchun istalgan o'lchamda qayta chiziladi */
export type Pt = [number, number];
/** brush / erase: r — mo'yqalam radiusi, rasm eniga nisbatan; lasso — yopiq kontur ichi to'ladi */
export type Stroke = { tool: 'brush' | 'erase'; r: number; pts: Pt[] } | { tool: 'lasso'; pts: Pt[] };
/** whole — «butun obyektga yoyish» (16.12, egasi): belgi obyektning bir qismi, o'zgarish butun obyektga (binoning butun seksiyasi) */
export interface Mark { id: string; text: string; strokes: Stroke[]; whole?: boolean }
/** whole berilmagan bo'lsa — yoqilgan */
export const isWhole = (m: Mark): boolean => m.whole !== false;

export const MAX_MARKS = 6;
export const MAX_TEXT = 240;
/** Server (belgilab.js MARK_COLOR_NAMES) bilan bir xil tartib: red, blue, yellow, green, magenta, cyan */
export const MARK_COLORS = ['#ff3b30', '#1e6bff', '#ffd60a', '#26c44b', '#ff2fd0', '#18d6e8'];
/** Tez izohlar — bosilsa izohga qo'shiladi */
export const QUICK: [string, string][] = [
  ['Olib tashlash', 'shu joydagi narsani olib tashla, atrofiga mos qilib toʻldir'],
  ['Realistik daraxtlar', 'daraxt va butalarni haqiqiy, tabiiy barg va shox bilan, fotodagidek qil'],
  ['Realistik odamlar', 'odamlarni haqiqiy, toʻgʻri masshtab va tabiiy yurish bilan, fotodagidek qil'],
  ['Koʻkalamzorlashtirish', 'shu joyga maysa, butalar va soya beruvchi daraxtlar qoʻsh'],
];

/** Model uchun kirish o'lchami: uzun tomoni ≤ max va maydoni ≤ 4,19 MP (Nano Banana 3 niqob rejimi chegarasi) */
export const MASK_MAX_PX = 4_194_304;
export function fitSize(w: number, h: number, max = 2048, maxPx = MASK_MAX_PX): { w: number; h: number } {
  let k = Math.min(1, max / Math.max(w, h));
  if (w * k * h * k > maxPx) k = Math.sqrt(maxPx / (w * h));
  return { w: Math.max(1, Math.floor(w * k)), h: Math.max(1, Math.floor(h * k)) };
}

/** Izohi bor, chizilgan belgilar (serverga ketadiganlari) */
export const readyMarks = (ms: Mark[]): Mark[] => ms.filter(m => m.strokes.length && m.text.trim());
/** Yuborishdan oldin nima yetishmaydi — bo'sh satr: hammasi joyida */
export function whyNot(ms: Mark[]): string {
  const drawn = ms.filter(m => m.strokes.length);
  if (!drawn.length) return 'Rasmda oʻzgartiriladigan joyni belgilang';
  const i = drawn.findIndex(m => !m.text.trim());
  if (i >= 0) return `${ms.indexOf(drawn[i]) + 1}-belgiga izoh yozing`;
  return '';
}

/* ---------- alfa qatlami (Uint8: 0 — saqlanadi, 255 — tahrirlanadi) ---------- */

/** Kvadrat maksimum filtri (kengaytirish), ajraladigan: O(w·h) har radiusda emas, oddiy ikki o'tish */
export function dilate(a: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  r = Math.round(r); if (r < 1) return a.slice();
  const t = new Uint8ClampedArray(a.length), o = new Uint8ClampedArray(a.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = 0; const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      for (let i = x0; i <= x1; i++) { const v = a[row + i]; if (v > m) { m = v; if (m === 255) break; } }
      t[row + x] = m;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let m = 0; const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
      for (let i = y0; i <= y1; i++) { const v = t[i * w + x]; if (v > m) { m = v; if (m === 255) break; } }
      o[y * w + x] = m;
    }
  }
  return o;
}

/** Bir o'lchovli quti xiralash (yig'indi bilan, O(n)) — chiziq bo'ylab */
function boxLine(src: Uint8ClampedArray | Float32Array, dst: Float32Array, off: number, step: number, n: number, r: number): void {
  let s = 0; const d = 2 * r + 1;
  for (let i = -r; i <= r; i++) s += src[off + Math.min(n - 1, Math.max(0, i)) * step];
  for (let i = 0; i < n; i++) {
    dst[off + i * step] = s / d;
    s += src[off + Math.min(n - 1, i + r + 1) * step] - src[off + Math.max(0, i - r) * step];
  }
}
/** Chetini yumshatish: uch marta quti xiralash ≈ Gauss; taʼsiri chegaradan ±r pikselgacha (undan uzoqda qiymat oʻzgarmaydi) */
export function feather(a: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  r = Math.max(1, Math.floor(r / 3));
  const A = new Float32Array(a), B = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) boxLine(A, B, y * w, 1, w, r);
    for (let x = 0; x < w; x++) boxLine(B, A, x, w, h, r);
  }
  const o = new Uint8ClampedArray(a.length); for (let i = 0; i < o.length; i++) o[i] = A[i];
  return o;
}

/** Niqob ulushi (0…1) — belgilangan joy rasmning qancha qismi */
export function share(a: Uint8ClampedArray, thr = 127): number { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] > thr) n++; return a.length ? n / a.length : 0; }

/**
 * Model belgidan tashqarida rangni umumiy siljitgan bo'lsa (yorug'lik, oq balans) — o'rtacha farq (asl − natija), RGB.
 * Faqat niqobdan tashqaridagi (keep: 0) piksellar, har 4-piksel; ±limit bilan cheklanadi.
 */
export function colorShift(orig: Uint8ClampedArray, edit: Uint8ClampedArray, keep: Uint8ClampedArray, limit = 24): [number, number, number] {
  let r = 0, g = 0, b = 0, n = 0;
  for (let p = 0; p < keep.length; p += 4) {
    if (keep[p] > 0) continue;
    const i = p * 4; r += orig[i] - edit[i]; g += orig[i + 1] - edit[i + 1]; b += orig[i + 2] - edit[i + 2]; n++;
  }
  const c = (v: number) => Math.max(-limit, Math.min(limit, n ? v / n : 0));
  return [c(r), c(g), c(b)];
}

/** Model belgidan tashqarida qancha o'zgartirgan (piksellar ulushi, farq > thr) — asl holiga qaytarilgani haqida yozuv uchun */
export function outsideChange(orig: Uint8ClampedArray, edit: Uint8ClampedArray, keep: Uint8ClampedArray, thr = 24): number {
  let n = 0, ch = 0;
  for (let p = 0; p < keep.length; p += 2) {
    if (keep[p] > 0) continue;
    const i = p * 4; n++;
    if (Math.abs(orig[i] - edit[i]) + Math.abs(orig[i + 1] - edit[i + 1]) + Math.abs(orig[i + 2] - edit[i + 2]) > thr * 3) ch++;
  }
  return n ? ch / n : 0;
}

/**
 * Qo'yish: out = asl·(1−α) + (natija + siljish)·α. α = 0 bo'lgan joyda — aynan asl piksel (o'zgarmaydi).
 * Hammasi bir xil o'lchamda (RGBA); natija asl o'lchamiga oldindan cho'zilgan bo'ladi.
 */
export function composite(orig: Uint8ClampedArray, edit: Uint8ClampedArray, alpha: Uint8ClampedArray, shift: [number, number, number] = [0, 0, 0]): Uint8ClampedArray {
  const o = new Uint8ClampedArray(orig.length);
  for (let p = 0; p < alpha.length; p++) {
    const i = p * 4, a = alpha[p];
    if (a === 0) { o[i] = orig[i]; o[i + 1] = orig[i + 1]; o[i + 2] = orig[i + 2]; o[i + 3] = orig[i + 3]; continue; }
    const k = a / 255, q = 1 - k;
    o[i] = orig[i] * q + (edit[i] + shift[0]) * k;
    o[i + 1] = orig[i + 1] * q + (edit[i + 1] + shift[1]) * k;
    o[i + 2] = orig[i + 2] * q + (edit[i + 2] + shift[2]) * k;
    o[i + 3] = 255;
  }
  return o;
}

/** Belgi markazi (raqam yozuvi uchun): barcha nuqtalarning o'rtasi; o'chirg'ich hisobga olinmaydi */
export function markCenter(m: Mark): Pt | null {
  let x = 0, y = 0, n = 0;
  for (const s of m.strokes) if (s.tool !== 'erase') for (const [px, py] of s.pts) { x += px; y += py; n++; }
  return n ? [x / n, y / n] : null;
}

/** Niqob radiuslari (piksel, rasm eniga qarab): model niqobi belgidan grow ga kengroq (atrof bilan ulash uchun joy);
 *  qo'yishda chegara ±soft ga yumshaydi — soft ≤ grow, shuning uchun yumshoq chet ham model tahrirlagan joy ichida qoladi */
export function maskPad(w: number): { grow: number; soft: number } {
  const grow = Math.max(3, Math.round(w * 0.006));
  return { grow, soft: grow };
}

/** Toraytirish (kvadrat minimum) */
export function erode(a: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  const inv = new Uint8ClampedArray(a.length); for (let i = 0; i < a.length; i++) inv[i] = 255 - a[i];
  const d = dilate(inv, w, h, r); for (let i = 0; i < d.length; i++) d[i] = 255 - d[i];
  return d;
}

/** «Butun obyekt» uchun model niqobi: belgidan shuncha kengroq (rasm uzun tomoniga nisbatan) — model obyektni to'liq qamray olsin */
export const WHOLE_REACH = 0.14;

/**
 * 16.12 (egasi: «faqat bo'yalgan joy o'zgardi, seksiyaning qolgani eski rangda qoldi»): model butun obyektni o'zgartiradi,
 * lekin qat'iy niqob uni belgigacha kesardi. Endi: model o'zgartirgan (farq > thr) va belgiga TUTASH joylar qabul qilinadi —
 * belgidan boshlab o'zgargan piksellar bo'ylab to'ldirish (8 qo'shni), limit ichida. Uzoqdagi tasodifiy o'zgarish (shovqin,
 * boshqa bino) belgiga tutash bo'lmagani uchun asl holida qoladi. Hammasi kichik o'lchamda (≤2048) — tez.
 * orig, edit — RGBA; seed, limit — alfa (0/255). Natija: seed ∪ tutash o'zgargan joy (0/255).
 */
export function growByChange(orig: Uint8ClampedArray, edit: Uint8ClampedArray, seed: Uint8ClampedArray, limit: Uint8ClampedArray, w: number, h: number, shift: [number, number, number] = [0, 0, 0], thr = 54): Uint8ClampedArray {
  const n = w * h;
  let ch: Uint8ClampedArray = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) {
    if (!limit[p]) continue;
    const i = p * 4;
    const d = Math.abs(orig[i] - edit[i] - shift[0]) + Math.abs(orig[i + 1] - edit[i + 1] - shift[1]) + Math.abs(orig[i + 2] - edit[i + 2] - shift[2]);
    if (d > thr) ch[p] = 255;
  }
  // ochish (1 px): ingichka shovqin ko'priklari uziladi; keyin yopish (2 px): deraza, chok kabi kichik teshiklar to'ladi
  ch = dilate(erode(ch, w, h, 1), w, h, 1);
  ch = erode(dilate(ch, w, h, 2), w, h, 2);
  const out = new Uint8ClampedArray(n), st = new Int32Array(n); let top = 0;
  for (let p = 0; p < n; p++) if (seed[p] > 127) { out[p] = 255; st[top++] = p; }
  while (top) {
    const p = st[--top], x = p % w, y = (p - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx; if (xx < 0 || xx >= w) continue;
        const q = yy * w + xx;
        if (!out[q] && ch[q]) { out[q] = 255; st[top++] = q; }
      }
    }
  }
  // yopiq teshiklar (oyna oynasi o'zgarmagan bo'lsa ham obyekt ichida) — chegarasi yo'q bo'lsa ham farqi yo'q, shuning uchun qoldiriladi
  return out;
}
