/**
 * Videoni mahalliy tekshirish. Geometriya va oʻlcham belgilari faqat
 * shubhali joyni bildiradi. Yetti kadrni baribir koʻz bilan solishtirish kerak.
 */
type Kind = 'flight' | 'hold';
type Picture = Uint8Array; // 192 × 108 yorqinlik, 0–255
const W = 192, H = 108, N = W * H, STEPS = 24;

function difference(a: Picture, b: Picture): number {
  let sum = 0;
  for (let i = 0; i < N; i++) sum += Math.abs(a[i] - b[i]);
  return sum / N;
}

// Fasad toʻrining yoʻnalishi. Mayda barglar va yengil shovqinni hisobga olmaymiz.
function edgeBalance(frame: Picture): number {
  let vertical = 0, horizontal = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const v = Math.abs(frame[i - 1] - frame[i + 1]);
    const h = Math.abs(frame[i - W] - frame[i + W]);
    if (v > 22 && v > 1.5 * h) vertical++;
    if (h > 22 && h > 1.5 * v) horizontal++;
  }
  return (vertical - horizontal) / (vertical + horizontal + N * 0.025);
}

// Faqat joyida turgan kamerada bitta ixcham harakat maydonini taqqoslaymiz.
// Barglar, tarqoq harakat, sahna boʻylab siljish va yaqin rejani chetga olamiz.
function motionBox(frame: Picture, base: Picture) {
  let left = W, right = 0, top = H, bottom = 0, count = 0;
  for (let i = 0; i < N; i++) {
    if (Math.abs(frame[i] - base[i]) < 32) continue;
    const x = i % W, y = Math.floor(i / W);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = y; count++;
  }
  const w = right - left + 1, height = bottom - top + 1;
  if (height < 7 || height > H / 2 || w < 2 || w > height || count < w * height * 0.3) return;
  return { x: (left + right) / 2, bottom, height };
}

/** 25 ta teng vaqt oraliqli namuna. Koʻrinish almashuvini parvozning oʻzidan ajratish uchun
 * bitta qadamdagi oʻzgarishni ikkala qoʻshni qadamga ham solishtiramiz. */
export function clipWarnings(samples: Picture[], a: Picture, b: Picture, kind: Kind): string[] {
  if (samples.length !== STEPS + 1 || [a, b, ...samples].some(f => f.length !== N)) return ['decode'];
  const warnings: string[] = [];
  if (difference(samples[0], a) > 14) warnings.push('start');
  if (difference(samples[STEPS], b) > 14) warnings.push('end');
  const steps = samples.slice(1).map((frame, i) => difference(frame, samples[i]));
  if (steps.some((d, i) => d > 35 && d > 2.2 * Math.max(steps[i - 1] ?? 0, steps[i + 1] ?? 0))) warnings.push('cut');
  let frozen = 0;
  if (steps.some(d => (frozen = d < (kind === 'flight' ? 0.6 : 0.025) ? frozen + 1 : 0) >= 6)) warnings.push('freeze');
  if (kind === 'flight') {
    // Parvoz ichida taxminan 0,7 soniyada paydo boʻlib yana yoʻqolgan qirralar.
    const edges = samples.map(edgeBalance);
    if (edges.some((v, i) => {
      if (i < 4 || i + 4 > STEPS) return false;
      const l = v - edges[i - 4], r = v - edges[i + 4];
      return l * r > 0 && Math.min(Math.abs(l), Math.abs(r)) > 0.135;
    })) warnings.push('geometry');
  } else {
    if (samples.some(f => difference(f, samples[0]) > 16)) warnings.push('geometry');
    const boxes = samples.map(f => motionBox(f, samples[0]));
    if (boxes.some((p, i) => {
      const q = boxes[i + 3];
      return p && q && Math.abs(p.x - q.x) <= 5 && Math.abs(p.bottom - q.bottom) <= 4 &&
        Math.max(p.height, q.height) > 2.3 * Math.min(p.height, q.height);
    })) warnings.push('scale');
  }
  return warnings;
}

function ready(video: HTMLVideoElement, event: 'loadeddata' | 'seeked', begin: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => finish(true);
    const failed = () => finish(false);
    const timer = setTimeout(failed, 5000);
    function finish(ok: boolean) {
      clearTimeout(timer);
      video.removeEventListener(event, done);
      video.removeEventListener('error', failed);
      if (ok && video.readyState >= 2) resolve(); else reject(new Error('decode'));
    }
    video.addEventListener(event, done);
    video.addEventListener('error', failed);
    try { begin(); } catch { failed(); }
  });
}

/** Kadrlar serverga uzatilmaydi. Belgilar tarjimasi va tasdiqlash oynasi chaqiruvchi tomonda. */
export async function inspectClip(video: Blob, start: Blob, end: Blob, kind: Kind):
Promise<{ warnings: string[]; frames: string[]; duration: number }> {
  const failure = { warnings: ['decode'], frames: [], duration: 0 };
  if (!start.size || !end.size || video.size < 12) return failure;
  const player = document.createElement('video');
  const url = URL.createObjectURL(video);
  try {
    player.muted = true;
    player.playsInline = true;
    player.preload = 'auto';
    await ready(player, 'loadeddata', () => { player.src = url; });
    const { duration, videoWidth, videoHeight } = player;
    if (!Number.isFinite(duration) || duration <= 0 || !videoWidth || !videoHeight) return failure;
    const warnings: string[] = [];
    const header = new Uint8Array(await video.slice(4, 8).arrayBuffer());
    if (String.fromCharCode(...header) !== 'ftyp' || videoWidth !== 1280 || videoHeight !== 720) warnings.push('format');
    if (duration < 3.8 || duration > 4.5) warnings.push('duration');

    const canvas = document.createElement('canvas');
    canvas.width = W * 2; canvas.height = H * 2;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return failure;
    ctx.imageSmoothingQuality = 'high';
    function sample(source: CanvasImageSource, context: CanvasRenderingContext2D): Picture {
      context.drawImage(source, 0, 0, W * 2, H * 2);
      const pixels = context.getImageData(0, 0, W * 2, H * 2).data;
      const gray = new Uint8Array(N);
      const lum = (i: number) => pixels[i] * 77 + pixels[i + 1] * 150 + pixels[i + 2] * 29;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const p = (y * W * 2 + x) * 8, q = p + W * 8;
        gray[y * W + x] = (lum(p) + lum(p + 4) + lum(q) + lum(q + 4)) >> 10;
      }
      return gray;
    }
    const reference = async (image: Blob) => {
      const bitmap = await createImageBitmap(image);
      try { return sample(bitmap, ctx); } finally { bitmap.close(); }
    };
    const first = await reference(start);
    const last = end === start ? first : await reference(end);
    const samples: Picture[] = [], frames: string[] = [];
    for (let i = 0; i <= STEPS; i++) {
      if (i) await ready(player, 'seeked', () => { player.currentTime = (duration - 0.001) * i / STEPS; });
      samples.push(sample(player, ctx));
      if (i % 4 === 0) frames.push(canvas.toDataURL('image/jpeg', 0.86));
    }
    warnings.push(...clipWarnings(samples, first, last, kind));
    return { warnings, frames, duration };
  } catch {
    return failure;
  } finally {
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(url);
  }
}
