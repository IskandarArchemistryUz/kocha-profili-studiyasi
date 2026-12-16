/**
 * 16.12.2026 — zona tekshiruvi Render natijasida (brauzer qismi): rasm va xaritalarni yuklash, «zona aniqligi» hisobi,
 * xatolar qatlami va «Tuzatish» uchun niqob / asl rasm ustiga qoʻyish. Tarmoq va saqlash — main.ts da (Belgilab bilan bir xil yoʻl).
 */
import { checkZones, type ZoneMaps, type ZoneResult } from './zonacheck';
import { composite, colorShift, dilate, feather, fitSize, maskPad } from './belgilab';

export interface ZoneRun { r: ZoneResult; w: number; h: number }
/** tekshiruv oʻlchami: uzun tomon (prototip shu oʻlchamda — 2K natija — sozlangan) */
const MAX_SIDE = 2400;

const load = (src: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('rasm yuklanmadi')); im.src = src; });
function pixels(im: CanvasImageSource, w: number, h: number, smooth = true): Uint8ClampedArray {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = smooth; if (smooth) g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}
const toBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number): Promise<Blob> => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), type, q));
/** 0/255 niqob → oq-qora rasm (model niqobi) */
function maskCanvas(a: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!, d = g.createImageData(w, h);
  for (let p = 0; p < a.length; p++) { const v = a[p] > 127 ? 255 : 0; d.data[p * 4] = d.data[p * 4 + 1] = d.data[p * 4 + 2] = v; d.data[p * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
/** niqobni boshqa oʻlchamga (chiziqli + ostona) */
function resample(a: Uint8ClampedArray, w: number, h: number, W: number, H: number): Uint8ClampedArray {
  const d = pixels(maskCanvas(a, w, h), W, H), o = new Uint8ClampedArray(W * H);
  for (let p = 0; p < o.length; p++) o[p] = d[p * 4] > 127 ? 255 : 0;
  return o;
}

/**
 * Natijani zona xaritasi boʻyicha tekshirish. Natija kadri asos nisbatidan ±3 % dan koʻp farq qilsa (model kadrni kesgan
 * yoki choʻzgan) — null: xarita natijaga toʻgʻri kelmaydi.
 */
export async function runZoneCheck(img: string, zm: ZoneMaps): Promise<ZoneRun | null> {
  const [im, zi, oi] = await Promise.all([load(img), load(zm.zona), load(zm.otish)]);
  const W0 = im.naturalWidth, H0 = im.naturalHeight;
  if (!W0 || !zi.naturalWidth || Math.abs(W0 / H0 / (zi.naturalWidth / zi.naturalHeight) - 1) > 0.03) return null;
  const k = Math.min(1, MAX_SIDE / Math.max(W0, H0)), w = Math.round(W0 * k), h = Math.round(H0 * k);
  const r = checkZones(pixels(im, w, h), pixels(zi, w, h, false), pixels(oi, w, h, false), w, h, zm.zones);
  return { r, w, h };
}

/** Xatolar qatlami: natija ustida yiqilgan joylar qizil (tekshiruv oʻlchamida, JPEG) */
export async function zoneOverlay(img: string, z: ZoneRun): Promise<string> {
  const im = await load(img), c = document.createElement('canvas'); c.width = z.w; c.height = z.h;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0, z.w, z.h);
  const d = g.getImageData(0, 0, z.w, z.h), f = z.r.fail;
  for (let p = 0; p < f.length; p++) if (f[p]) { const i = p * 4; d.data[i] = d.data[i] * 0.4 + 235 * 0.6; d.data[i + 1] = d.data[i + 1] * 0.4 + 40 * 0.6; d.data[i + 2] = d.data[i + 2] * 0.4 + 40 * 0.6; }
  g.putImageData(d, 0, 0);
  return c.toDataURL('image/jpeg', 0.85);
}

/** «Tuzatish» uchun modelga: asos (≤ 2048 px) va niqob (yiqilgan joylar, atrof bilan ulash uchun biroz kengroq) */
export async function zoneFixInput(img: string, z: ZoneRun): Promise<{ input: Blob; mask: Blob; w: number; h: number }> {
  const im = await load(img), sz = fitSize(im.naturalWidth, im.naturalHeight);
  const base = document.createElement('canvas'); base.width = sz.w; base.height = sz.h;
  const bg = base.getContext('2d')!; bg.fillStyle = '#fff'; bg.fillRect(0, 0, sz.w, sz.h); bg.imageSmoothingQuality = 'high'; bg.drawImage(im, 0, 0, sz.w, sz.h);
  // model niqobi yiqilgan joydan 2×grow kengroq: qoʻyishda yumshoq chet yiqilgan joydan tashqarida, lekin model chizgan joy ichida qoladi
  const m = dilate(resample(z.r.fail, z.w, z.h, sz.w, sz.h), sz.w, sz.h, 2 * maskPad(sz.w).grow + 2);
  const [input, mask] = await Promise.all([toBlob(base, 'image/webp', 0.92), toBlob(maskCanvas(m, sz.w, sz.h))]);
  return { input: input.type === 'image/webp' ? input : await toBlob(base), mask, w: sz.w, h: sz.h };
}

/**
 * Model natijasini asl oʻlchamda asl rasm ustiga faqat yiqilgan joylarda qoʻyish (yumshoq chet, rang siljishi tuzatiladi).
 * Qolgan joy asl piksellar — PNG (siqishsiz). sw — model niqobi eni (yumshatish radiusini moslash uchun).
 */
export async function zoneCompose(img: string, raw: Blob, z: ZoneRun, sw: number): Promise<Blob> {
  const im = await load(img), ed = await load(URL.createObjectURL(raw)), W = im.naturalWidth, H = im.naturalHeight;
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const og = oc.getContext('2d', { willReadFrequently: true })!; og.drawImage(im, 0, 0);
  const orig = og.getImageData(0, 0, W, H), edit = pixels(ed, W, H);
  // yiqilgan joy toʻliq (alfa 255) model natijasidan: niqob soft ga kengaytirilib, soft ga yumshatiladi (oʻtish chiziqlari ensiz — chetda aralashmasin)
  const soft = maskPad(sw).soft * (W / sw), alpha = feather(dilate(resample(z.r.fail, z.w, z.h, W, H), W, H, soft), W, H, soft);
  const out = composite(orig.data, edit, alpha, colorShift(orig.data, edit, alpha));
  og.putImageData(new ImageData(out as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
  return toBlob(oc);
}
