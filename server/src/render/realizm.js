/* 16.12.2026 prototip — «Realizm» kattalashtirish (egasi: GPT renderida odam va daraxtlar sunʼiy; enhance da realistik qilish).
   Sinov xulosasi (project enhance-realizm-16-12): butun rasmni bir marta NB3 dan oʻtkazish deyarli farq bermaydi;
   rasm boʻlaklarga kesilib, har boʻlak ~3–4× kattalashtirilib Nano Banana 3 da qayta chizilsa — odam, daraxt, mashina,
   velosiped haqiqiy boʻladi. Boʻlaklar yumshoq chet bilan qayta tikiladi: kattalashtirish va realizm bitta amal.
   Bu fayl — sof qismlar (boʻlaklash, prompt) va sharp bilan kesish/tikish. Tarmoq va navbat — routes.js da. */

/** NB3 2K natijasining uzun tomoni (boʻlak shu oʻlchamga yaqin qaytadi) */
export const TILE_OUT = 2048;
/** Boʻlaklar ustma-ust tushadigan joy (manba px) — tikishda yumshoq oʻtish shu kenglikda */
export const TILE_OVERLAP = 64;
export const TILE_MAX = 24;
/** Natija chegarasi: uzun tomon (maxUpSide) va jami piksel (VPS xotirasi) */
export const REAL_MAX_MP = 40e6;

/** Haqiqiy koeffitsiyent: soʻralgani, lekin natija uzun tomoni ≤ maxSide va maydoni ≤ REAL_MAX_MP */
export function realFactor(f, W, H, maxSide = 8192) {
  if (!(W > 0 && H > 0)) return f;
  const k = Math.min(f, maxSide / Math.max(W, H), Math.sqrt(REAL_MAX_MP / (W * H)));
  return Math.max(1, Math.floor(k * 100) / 100);
}

/** Bir oʻq boʻyicha boʻlaklar: n ta teng boʻlak, qoʻshnilar kamida `ov` px ustma-ust */
function axis(L, t, ov) {
  if (L <= t) return [[0, L]];
  const n = Math.ceil((L - ov) / (t - ov));
  const s = Math.ceil((L + (n - 1) * ov) / n);
  return Array.from({ length: n }, (_, i) => [Math.round((i * (L - s)) / (n - 1)), s]);
}

/**
 * Boʻlaklar toʻri. f — kattalashtirish; boʻlak (manba px) ≈ TILE_OUT / f, shunda NB3 har boʻlakni ~f marta yaqindan koʻradi.
 * → { tiles: [{ x, y, w, h, i, j }], cols, rows }
 */
export function tileGrid(W, H, f, { out = TILE_OUT, overlap = TILE_OVERLAP } = {}) {
  if (!(W > 0 && H > 0 && f >= 1)) throw new Error('tileGrid: oʻlcham notoʻgʻri');
  const t = Math.max(overlap * 3, Math.round(out / f));
  const xs = axis(W, t, overlap), ys = axis(H, t, overlap);
  const tiles = [];
  ys.forEach(([y, h], j) => xs.forEach(([x, w], i) => tiles.push({ x, y, w, h, i, j })));
  return { tiles, cols: xs.length, rows: ys.length };
}

/** Boʻlak prompti. guide — ikkinchi rasm: shu joyning loyiha chizmasi (yoʻl belgilari, piyodalar oʻtish joyi, yoʻlaklar) */
export function tilePrompt({ guide = false } = {}) {
  return [
    'This image is one tile cut from a larger architectural visualization and enlarged. Re-render it as a sharp, high-resolution real photograph of exactly the same place.',
    'Keep the same framing, perspective, geometry, positions and sizes of every building, window, road, marking, car, person and tree, so the tile can be stitched back seamlessly at its edges: do not crop, zoom, shift, rotate or reframe; objects cut by the tile border stay cut at the same place.',
    'PEOPLE: every person becomes a real photographed person at the same position, size, pose and walking direction; a natural mix of Tashkent residents, different ages, body types and everyday clothing (no clones, no identical outfits), correct anatomy, soft contact shadows.',
    'VEGETATION: trees become real photographed Tashkent street trees (plane tree, elm, maple, sophora) with irregular natural crowns (not round balls), visible branches, leaf clusters and sky gaps; trunks stay in place. Shrubs, hedges and grass with real leaves and texture.',
    'OBJECTS: cars, bicycles, benches, lamps, railings and playground items become real objects with real materials. Facade materials, paving joints and road markings become crisp.',
    ...(guide ? ['IMAGE 2 is the design drawing of this same tile area. Road markings, pedestrian crossings (zebra stripes), lanes, curbs, paths and the boundaries of lawns and paving must follow IMAGE 2 exactly: where IMAGE 2 shows a crossing or a paved path, do not cover it with grass or planting. Take only layout from IMAGE 2, not its colors or style.'] : []),
    'Do not add or remove objects: no new kiosks, scooters, signs or vehicles. Keep the same light, sun direction and color grading. No text, no watermark.',
  ].join('\n');
}

/** Boʻlaklarni kesish → PNG buferlar (grid tartibida). scale — boshqa oʻlchamdagi rasm (loyiha chizmasi) uchun koeffitsiyent */
export async function cutTiles(sharp, buf, grid, { scaleX = 1, scaleY = 1, W = 0, H = 0 } = {}) {
  const out = [];
  for (const t of grid.tiles) {
    let left = Math.round(t.x * scaleX), top = Math.round(t.y * scaleY), width = Math.round(t.w * scaleX), height = Math.round(t.h * scaleY);
    if (W) { width = Math.min(width, W - left); }
    if (H) { height = Math.min(height, H - top); }
    out.push(await sharp(buf).extract({ left, top, width: Math.max(1, width), height: Math.max(1, height) }).png({ compressionLevel: 3 }).toBuffer());
  }
  return out;
}

/** Ichki chetlarda (chap, yuqori — oldingi boʻlak bilan ustma-ust) 0 → 255 chiziqli oʻtish; tashqi chetlar toʻliq */
export function featherAlpha(w, h, { left = 0, top = 0 }) {
  const a = Buffer.alloc(w * h, 255);
  if (!left && !top) return a;
  for (let y = 0; y < h; y++) {
    const ay = top && y < top ? (y + 0.5) / top : 1;
    for (let x = 0; x < w; x++) {
      const ax = left && x < left ? (x + 0.5) / left : 1;
      const v = ax * ay;
      if (v < 1) a[y * w + x] = Math.round(v * 255);
    }
  }
  return a;
}

/**
 * Tikish: fon — manba rasm f marta kattalashtirilgan (boʻlak chetidagi boʻshliq qolmasin); ustiga boʻlaklar satr boʻyicha,
 * chap/yuqori ichki chetda yumshoq oʻtish bilan. Har boʻlak rangi manbadagi oʻsha joy rangiga moslanadi (NB3 rangni biroz siljitadi —
 * aks holda choklar koʻrinadi). → { buf (JPEG), w, h }
 */
export async function stitch(sharp, srcBuf, grid, results, f, { quality = 90 } = {}) {
  const meta = await sharp(srcBuf).metadata();
  const W = meta.width, H = meta.height, OW = Math.round(W * f), OH = Math.round(H * f);
  const sx = OW / W, sy = OH / H;
  const layers = [];
  for (let k = 0; k < grid.tiles.length; k++) {
    const t = grid.tiles[k];
    const left = Math.round(t.x * sx), top = Math.round(t.y * sy);
    const tw = Math.min(OW - left, Math.round((t.x + t.w) * sx) - left), th = Math.min(OH - top, Math.round((t.y + t.h) * sy) - top);
    // rang moslash: manba boʻlagi va natija oʻrtacha rangi (kanal boʻyicha), siljish ±15 % bilan cheklangan
    const [s, r] = await Promise.all([
      // diqqat: sharp stats() amallarni (extract) hisobga olmaydi — boʻlak avval alohida buferga kesiladi
      sharp(await sharp(srcBuf).extract({ left: t.x, top: t.y, width: t.w, height: t.h }).removeAlpha().raw().toBuffer(), { raw: { width: t.w, height: t.h, channels: 3 } }).stats(),
      sharp(results[k]).removeAlpha().stats(),
    ]);
    const gain = [0, 1, 2].map((c) => Math.min(1.15, Math.max(0.85, (s.channels[c].mean + 1) / (r.channels[c].mean + 1))));
    const ovL = t.x > 0 ? Math.round(TILE_OVERLAP * sx) : 0, ovT = t.y > 0 ? Math.round(TILE_OVERLAP * sy) : 0;
    const rgb = await sharp(results[k]).removeAlpha().resize(tw, th, { fit: 'fill', kernel: 'lanczos3' }).linear(gain, [0, 0, 0]).raw().toBuffer();
    const alpha = featherAlpha(tw, th, { left: Math.min(ovL, tw), top: Math.min(ovT, th) });
    const png = await sharp(rgb, { raw: { width: tw, height: th, channels: 3 } }).joinChannel(alpha, { raw: { width: tw, height: th, channels: 1 } }).png({ compressionLevel: 1 }).toBuffer();
    layers.push({ input: png, left, top });
  }
  const base = await sharp(srcBuf).removeAlpha().resize(OW, OH, { fit: 'fill', kernel: 'lanczos3' }).png({ compressionLevel: 1 }).toBuffer();
  const buf = await sharp(base, { limitInputPixels: 80e6 }).composite(layers).jpeg({ quality, chromaSubsampling: '4:4:4' }).toBuffer();
  return { buf, w: OW, h: OH };
}
