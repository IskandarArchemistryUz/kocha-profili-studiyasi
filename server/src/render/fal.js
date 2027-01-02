/* fal.ai mijozi: queue (yuborish, holat, natija) va webhook imzosini tekshirish.
   Kalit faqat serverdagi .env da (FAL_KEY). Dvigatel nomlari oʻzimizniki (Archemistry Tez / Pro) — provayder brauzerga koʻrinmaydi.
   Webhook imzosi (fal hujjati): ED25519; xabar = request_id \n user_id \n timestamp \n sha256hex(body);
   ochiq kalitlar — JWKS (24 soat keshlanadi); vaqt farqi ±300 s. */
import { createHash, createPublicKey, verify as edVerify } from 'node:crypto';

export const QUEUE = 'https://queue.fal.run';
/** Navbatsiz (javob shu soʻrovning oʻzida) — qisqa ishlar uchun: ovoz → matn */
export const SYNC = 'https://fal.run';
export const JWKS_URL = 'https://rest.fal.ai/.well-known/jwks.json';

/**
 * Dvigatellar. usd — taxminiy tannarx (fal narxlari 13.11.2026; kunlik chegara shu bilan hisoblanadi).
 * Model identifikatori va kirish sxemasi — kalit qoʻyilgach fal playground da bir marta tekshiring.
 */
/** Kirish oʻlchami (uzun tomoni ≤ 2048) — modelga aniq oʻlcham beriladi, kadr qayta kesilmasin */
const sizeOf = (p) => {
  if (!(p.w > 0 && p.h > 0)) return undefined;
  return { width: Math.max(16, Math.round(p.w / 16) * 16), height: Math.max(16, Math.round(p.h / 16) * 16) };
};
// GPT Image 2: tomonlar 16 ga karrali, ≤ 3:1 va ≤ 8 294 400 px. Masalan, kvadrat 4K → 2880².
// 3:1 dan uzun kesimni majburan siqmaymiz. Bunday kadrda nisbatni modelning o‘zi tanlaydi.
function gptSize(p, maxEdge) {
  const ratio = Math.max(p.w, p.h) / Math.min(p.w, p.h);
  if (!(p.w > 0 && p.h > 0 && ratio <= 3)) return 'auto';
  const limit = 8294400 / (16 * 16);
  const long = Math.min(maxEdge / 16, Math.floor(Math.sqrt(limit * ratio)));
  const short = Math.min(Math.floor(limit / long), Math.max(Math.ceil(long / 3), Math.round(long / ratio)));
  const [width, height] = p.w >= p.h ? [long, short] : [short, long];
  return { width: width * 16, height: height * 16 };
}
const KONTEXT_AR = new Set(['21:9', '16:9', '4:3', '3:2', '1:1', '2:3', '3:4', '9:16', '9:21']);


/** Clarity kattalashtirish (Muvozanat / Ijodiy) — creativity: qancha detal qoʻshadi, resemblance: asliga qanchalik yaqin.
 *  18.11 (egasi, variant b): fal Clarity $0.03 / chiqish MP — natijaning uzun tomoni CLARITY_MAX dan oshmaydi:
 *  koeffitsiyent kirish oʻlchamiga qarab kamaytiriladi (×4 2048 px dan → 6144 px, ×3 narxida). */
export const CLARITY_MAX = 6144;
/** fal Clarity chegarasi (422 xabaridan, 18.11): w·h·f² / 1024² ≤ 32 — kvadrat rasmda 6144 px ham oshib ketadi */
const CLARITY_MP = 32 * 1024 ** 2;
const clarityFactor = (factor, w, h) => {
  const W = Number(w) || 0, H = Number(h) || 0; if (!(W > 0 && H > 0)) return factor;
  const f = Math.min(factor, CLARITY_MAX / Math.max(W, H), Math.sqrt(CLARITY_MP / (W * H)) * 0.98);
  return Math.max(1, Math.floor(f * 100) / 100);
};
/** Tiniqlashtirish: ×2, lekin natija 4096 px dan oshmasin (kamida ×1) */
export const enhanceFactor = (w, h) => { const M = Math.max(Number(w) || 0, Number(h) || 0); return M > 0 ? Math.max(1, Math.floor(Math.min(2, 4096 / M) * 100) / 100) : 2; };
const CLARITY_DETAIL = {
  prompt: 'architectural photography, faithful material grain at true scale, crisp continuous edges, aligned window mullions, natural foliage, accurate human proportions, coherent reflections and contact shadows, original lighting and colours',
  negative_prompt: 'halos, ringing, oversharpening, plastic skin, repeated faces, extra windows, doubled edges, bent lines, distorted geometry, invented lettering, excessive contrast, blur',
};
function clarityUp(item, factor, creativity, resemblance) {
  return { item, kind: 'up', factor, clampOut: CLARITY_MAX, label: 'Kattalashtirish', model: 'fal-ai/clarity-upscaler', usd: +(0.3 * (Math.min(factor, 3) / 2) ** 2).toFixed(2),
    input: (p) => ({ image_url: p.images[0], upscale_factor: clarityFactor(factor, p.w, p.h), ...CLARITY_DETAIL, creativity, resemblance, enable_safety_checker: true }) };
}

/** Magi 2 qabul qiladigan nisbatlar — kirish kadriga eng yaqini */
const MAGI_AR = [['21:9', 21 / 9], ['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 0.75], ['9:16', 9 / 16]];
const magiAR = (w, h) => (w > 0 && h > 0 ? MAGI_AR.reduce((b, x) => (Math.abs(Math.log(x[1] / (w / h))) < Math.abs(Math.log(b[1] / (w / h))) ? x : b))[0] : '16:9');

export const ENGINES = Object.freeze({
  /* 13.11 kechqurun (egasi tasdiqladi, project claude/render-model-taqqoslov-13-11.md):
     Tez — Seedream 5 Lite (aniq o'lcham — kadr saqlanadi); Pro / Pro 4K — GPT Image 2 (eng realistik, kamera saqlanadi) */
  fast: { item: 'ren.fast', model: 'fal-ai/bytedance/seedream/v5/lite/edit', usd: 0.035, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, output_format: 'png', ...(sizeOf(p) ? { image_size: sizeOf(p) } : {}), enable_safety_checker: true }) },
  pro: { item: 'ren.pro', model: 'openai/gpt-image-2/edit', usd: 0.08, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, image_size: gptSize(p, 2048), quality: 'medium', output_format: 'png' }) },
  pro4k: { item: 'ren.pro4k', model: 'openai/gpt-image-2/edit', usd: 0.45, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, image_size: gptSize(p, 3840), quality: 'high', output_format: 'png' }) },
  /* eski Pro (Nano Banana Pro) — egasi sinovi uchun saqlanadi */
  nbpro: { item: 'ren.pro', lab: true, model: 'fal-ai/nano-banana-pro/edit', usd: 0.15, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, resolution: '2K', aspect_ratio: p.aspect ?? 'auto', output_format: 'png' }) },
  /* 11.12.2026: Nano Banana 3 (Google, 08.12.2026) — hammaga, oʻz nomi bilan «Nano Banana 3» (egasi 11.12). aspect 'auto' = kirish kadri nisbati (3:1 dan uzun kesim ham).
     Prototip (7 sahna + 13 uslub, fal usage.cost): 2K ≈ $0.07–0.12, oʻrtacha ~30 s; masshtab barcha uslublarda saqlangan */
  nb3: { item: 'ren.pro', model: 'google/nano-banana-3/edit', usd: 0.09, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, resolution: '2K', aspect_ratio: p.sayr ? '16:9' : 'auto', output_format: 'png' }) },
  /* 16.12 prototip — «Belgilab tahrirlash» (kind: 'mask'): images[0] — asos, images[1] — raqamli yo'l-yo'riq, mask — oq/qora PNG (asos o'lchamida).
     Niqob rejimida resolution / aspect_ratio berilmaydi — natija asos o'lchamida. Egasi ko'rib chiqquncha faqat egasiga (lab). */
  nb3m: { item: 'ren.pro', kind: 'mask', model: 'google/nano-banana-3/edit', usd: 0.09, input: (p) => ({ prompt: p.prompt, image_urls: p.images, mask_url: p.mask, num_images: 1, output_format: 'png' }) },
  /* Kattalashtirish (kind: 'up'): kirish — tayyor natija. SeedVR2 — asliga sodiq; Clarity — detal qo'shadi (Magnific uslubi) */
  up2: { item: 'ren.up2', kind: 'up', factor: 2, label: 'Kattalashtirish', model: 'fal-ai/seedvr/upscale/image', usd: 0.02, input: (p) => ({ image_url: p.images[0], upscale_mode: 'factor', upscale_factor: 2, noise_scale: 0.1, output_format: 'jpg' }) },
  up3: { item: 'ren.up3', kind: 'up', factor: 3, label: 'Kattalashtirish', model: 'fal-ai/seedvr/upscale/image', usd: 0.04, input: (p) => ({ image_url: p.images[0], upscale_mode: 'factor', upscale_factor: 3, noise_scale: 0.1, output_format: 'jpg' }) },
  up4: { item: 'ren.up4', kind: 'up', factor: 4, label: 'Kattalashtirish', model: 'fal-ai/seedvr/upscale/image', usd: 0.06, input: (p) => ({ image_url: p.images[0], upscale_mode: 'factor', upscale_factor: 4, noise_scale: 0.1, output_format: 'jpg' }) },
  /* 18.11: kattalashtirish rejimlari — Aniq = up2/3/4 (SeedVR), Muvozanat / Ijodiy = Clarity (detal qoʻshadi).
     Clarity narxi fal'da eʼlon qilinmagan — usd taxminiy (enhance ×2 ≈ $0.3, maydon bilan oʻsadi), kunlik $ chegarasi uchun */
  um2: clarityUp('ren.um2', 2, 0.35, 0.6), um3: clarityUp('ren.um3', 3, 0.35, 0.6), um4: clarityUp('ren.um4', 4, 0.35, 0.6),
  ui2: clarityUp('ren.ui2', 2, 0.6, 0.4), ui3: clarityUp('ren.ui3', 3, 0.6, 0.4), ui4: clarityUp('ren.ui4', 4, 0.6, 0.4),
  /* 16.12 prototip — «Realizm» (kind: 'up', tile): rasm boʻlaklarga kesiladi, har boʻlak ~f marta yaqindan Nano Banana 3 da qayta chiziladi
     va yumshoq chet bilan tikiladi (realizm.js). Odam, daraxt, mashina haqiqiy boʻladi; kattalashtirish ham shu amalda.
     usd — BITTA boʻlak narxi (ish narxi = usd × boʻlaklar soni). fal ga bitta soʻrov emas — routes.js runTiles boʻlaklarni oʻzi yuboradi.
     17.12 egasi: hammaga ochildi (oldin faqat egasiga, lab). */
  real3: { item: 'ren.real3', kind: 'up', tile: true, factor: 3, clampOut: true, label: 'Realizm', model: 'google/nano-banana-3/edit', usd: 0.09, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, resolution: '2K', aspect_ratio: 'auto', output_format: 'png' }) },
  real4: { item: 'ren.real4', kind: 'up', tile: true, factor: 4, clampOut: true, label: 'Realizm', model: 'google/nano-banana-3/edit', usd: 0.09, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, resolution: '2K', aspect_ratio: 'auto', output_format: 'png' }) },
  /* 16.12 (saytda sinov): Nano Banana 3 natijasi 2720 px — ×2 = 5440 > 4096 boʻlib «up_too_big» bilan rad etilardi. Endi koeffitsiyent kamaytiriladi
     (natija ≤ 4096 px, kamida ×1 — kattaligi oshmasa ham tiniqlashtiradi) */
  enhance: { item: 'ren.enhance', kind: 'up', factor: 2, maxOut: 4096, clampOut: 4096, label: 'Tiniqlashtirish', model: 'fal-ai/clarity-upscaler', usd: 0.3, input: (p) => ({ image_url: p.images[0], upscale_factor: enhanceFactor(p.w, p.h), ...CLARITY_DETAIL, creativity: 0.3, resemblance: 0.7, enable_safety_checker: true }) },
  /* Sinov modellari (13.11, lab: true) — hozircha faqat egasiga: geometriya taqqoslovi, keyin eng yaxshisi «Tez» boʻladi */
  qwen: { item: 'ren.fast', lab: true, model: 'fal-ai/qwen-image-edit-2511', usd: 0.07, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, output_format: 'png', enable_safety_checker: true }) },
  kontext: { item: 'ren.fast', lab: true, model: 'fal-ai/flux-pro/kontext', usd: 0.04, refs: false, input: (p) => ({ prompt: p.prompt, image_url: p.images[0], num_images: 1, output_format: 'png', safety_tolerance: '2', ...(KONTEXT_AR.has(p.aspect) ? { aspect_ratio: p.aspect } : {}) }) },
  seedream5: { item: 'ren.fast', lab: true, model: 'fal-ai/bytedance/seedream/v5/lite/edit', usd: 0.035, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, output_format: 'png', ...(sizeOf(p) ? { image_size: sizeOf(p) } : {}), enable_safety_checker: true }) },
  gptimg: { item: 'ren.pro', lab: true, model: 'openai/gpt-image-2/edit', usd: 0.2, input: (p) => ({ prompt: p.prompt, image_urls: p.images, num_images: 1, image_size: 'auto', quality: 'medium', output_format: 'png' }) },
  /* 12.12 (egasi: «Magi 2 yoʻq ekanmi?»): Magi 2 (Sand AI) — 1080p, fal $0.10 / soniya (5 s = $0.50), 12.12 egasi: hammaga ochiq (Seedance 2.5 va FLUX 3.1 Video olib tashlandi).
     aspect_ratio sukut boʻyicha 16:9 — kirish kadriga eng yaqin nisbat beriladi; prompt kengaytirish oʻchiq (geometriya bandi saqlansin) */
  magi2: { item: 'ren.magi2', kind: 'vid', refs: false, model: 'sand-ai/magi-2/image-to-video', usd: 0.5, p: 1080,
    input: (p) => ({ prompt: p.prompt, image_url: p.images[0], duration: p.dur ?? 5, aspect_ratio: magiAR(p.w, p.h), generate_audio: false, enable_prompt_expansion: false }) },
  /* Happy Wan (Alibaba, 7.12): fal $0.20 / s 1080p (5 s = $1.00; 14.01.2027 gacha −50 %), 2–45 s, boshlangʻich kadr — start_image_url. 12.12 egasi: hammaga ochiq */
  hwan: { item: 'ren.hwan', kind: 'vid', refs: false, model: 'alibaba/happy-wan/image-to-video', usd: 1.0, p: 1080,
    input: (p) => ({ prompt: p.prompt, start_image_url: p.images[0], duration: p.dur ?? 5, audio: false,
      ...(p.sayr ? { end_image_url: p.images[1] ?? p.images[0], resolution: '720p', aspect_ratio: '16:9' }
        : { resolution: '1080p', aspect_ratio: 'adaptive' }) }) },
  /* 17.12 (egasi: «muse 2 bor yoʻqligini tekshir va saytga chiqar»): Muse Video 2 (Meta, 16.12.2026) — fal $0.08 / s 720p (5 s = $0.40), 4–30 s.
     Ovoz har doim bor (oʻchirish parametri yoʻq). aspect_ratio — Magi 2 bilan bir xil roʻyxat, kirish kadriga eng yaqini */
  muse2: { item: 'ren.muse2', kind: 'vid', refs: false, model: 'meta/muse-video-2/image-to-video', usd: 0.4, p: 720,
    input: (p) => ({ prompt: p.prompt, image_url: p.images[0], duration: p.dur ?? 5, resolution: '720p', aspect_ratio: magiAR(p.w, p.h) }) },
  /* 17.12 prototip (egasi: «kattalashtirish bormi?» → «ok»): videoni 1080p ga kattalashtirish (kind: 'vup') — kirish: shu foydalanuvchining
     tayyor videosi (from), faqat `p` < 1080 boʻlgan dvigateldan (Muse Video 2 — 720p). Topaz Proteus — asliga sodiq, generativ emas;
     fal $0.20 / 10 s 1080p → $0.10 / 5 s. H264 — brauzerlar H265 ni oʻynatmaydi. 17.12 18:04 egasi: «ochaver» — hammaga (1080p 1 tanga, 4K 3 tanga / 5 s) */
  vup: { item: 'ren.vup', kind: 'vup', refs: false, label: '1080p', target: 1080, model: 'topaz/upscale/video/precision', usd: 0.1,
    input: (p) => ({ video_url: p.images[0], model: 'Proteus', upscale_factor: p.factor ?? 1.5, H264_output: true }) },
  /* 17.12 egasi: «4k ham qoʻshaylik» — 4K (2160p): 720p dan ×3, 1080p dan ×2; fal $0.60 / 10 s 4K → $0.30 / 5 s */
  vup4k: { item: 'ren.vup4k', kind: 'vup', refs: false, label: '4K', target: 2160, model: 'topaz/upscale/video/precision', usd: 0.3,
    input: (p) => ({ video_url: p.images[0], model: 'Proteus', upscale_factor: p.factor ?? 2, H264_output: true }) },
  /* 17.12 prototip (egasi: «taxtada rakurslarni tayyorlab, ulardan 30 s yaxlit animatsiya — Higgsfield emas, oʻzimizning Render servisida»):
     «Film» — Muse Video 2 referens rejimi: 2–12 kadr (rakurslar, yaqin kadrlar) @Image1… tartibida, bitta yaxlit video 15–30 s, 720p, ovozli.
     fal $0.08 / s (30 s = $2.40); usd — 5 soniyalik birlik narxi. Egasi koʻrib chiqquncha faqat egasiga (lab) */
  film: { item: 'ren.film', kind: 'vid', film: true, lab: true, model: 'meta/muse-video-2/reference-to-video', usd: 0.4,
    input: (p) => ({ prompt: p.prompt, reference_image_urls: p.images, duration: p.dur ?? 30, resolution: '720p', aspect_ratio: magiAR(p.w, p.h) }) },
});
/** Video davomiyligi (soniya) — narx va tannarx 5 soniyalik birlikda */
export const VID_DURS = Object.freeze([5, 10]);
/** «Film» davomiyligi (soniya) va kadrlar soni (Muse 2 referens rejimi 20 tagacha rasm oladi; taxtada 12 tagacha) */
export const FILM_DURS = Object.freeze([5, 10, 15, 20, 30]);
// 17.12 egasi «5-10-15 ham»: har kadrga kamida ≈1,25 s — 5 s → 4 kadr, 10 s → 8, 15 s va undan koʻp → 12
export const filmMaxShots = (dur) => Math.min(12, Math.floor(dur / 1.25));
export const FILM_SHOTS = Object.freeze({ min: 2, max: 12 });

/** Kadr nisbati → fal qabul qiladigan eng yaqin qiymat */
const ARS = [['1:1', 1], ['4:3', 4 / 3], ['3:2', 1.5], ['16:9', 16 / 9], ['21:9', 21 / 9], ['3:4', 0.75], ['2:3', 2 / 3], ['9:16', 9 / 16]];
export const nearAR = (w, h) => (w > 0 && h > 0 ? ARS.reduce((b, x) => (Math.abs(Math.log(x[1] / (w / h))) < Math.abs(Math.log(b[1] / (w / h))) ? x : b))[0] : 'auto');

/** queue holat yoʻli — faqat «egasi/ilova» (ichki boʻlimsiz) */
const appOf = (engine) => ENGINES[engine].model.split('/').slice(0, 2).join('/');

export class FalError extends Error {
  constructor(status, msg, kind) { super(msg); this.status = status; this.kind = kind; }
}

export function makeFal({ key, fetchImpl = globalThis.fetch, base = QUEUE, syncBase = SYNC, jwksUrl = JWKS_URL, now = () => new Date(), timeoutMs = 30_000 }) {
  if (!key) throw new Error('FAL_KEY berilmagan');
  const auth = { authorization: `Key ${key}` };
  async function call(url, init = {}) {
    let r;
    try { r = await fetchImpl(url, { ...init, headers: { ...auth, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(timeoutMs) }); }
    catch (e) { throw new FalError(0, `fal: ${e?.name === 'TimeoutError' ? 'vaqt tugadi' : 'aloqa yoʻq'}`, 'network'); }
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const detail = typeof j?.detail === 'string' ? j.detail : JSON.stringify(j?.detail ?? j ?? '').slice(0, 200);
      // balans tugasa fal 403 «Exhausted balance» qaytaradi — egasiga xabar beriladi
      throw new FalError(r.status, `fal ${r.status}: ${detail}`, /balance|locked/i.test(detail) ? 'balance' : r.status === 422 ? 'input' : 'upstream');
    }
    return j;
  }

  let jwks = null, jwksAt = 0;
  async function keys() {
    if (jwks && now().getTime() - jwksAt < 24 * 3600e3) return jwks;
    const r = await fetchImpl(jwksUrl, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new FalError(r.status, 'fal JWKS olinmadi', 'jwks');
    const j = await r.json();
    jwks = (j.keys ?? []).filter((k) => k.kty === 'OKP' && k.crv === 'Ed25519' && k.x).map((k) => createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: k.x }, format: 'jwk' }));
    jwksAt = now().getTime();
    return jwks;
  }

  return {
    /** Navbatsiz chaqiruv: model javobining oʻzi qaytadi (speech.js) */
    run: (model, input) => call(`${syncBase}/${model}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }),
    /** Navbatga qoʻyish → { request_id } */
    async submit(engine, params, webhookUrl) {
      const e = ENGINES[engine];
      if (!e) throw new FalError(400, 'dvigatel notoʻgʻri', 'input');
      const url = `${base}/${e.model}${webhookUrl ? `?fal_webhook=${encodeURIComponent(webhookUrl)}` : ''}`;
      const j = await call(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e.input(params)) });
      if (!j?.request_id) throw new FalError(502, 'fal: request_id yoʻq', 'upstream');
      // holat va natija manzillari javobda keladi — saqlanadi (model yoʻli ichki boʻlimli boʻlsa ham toʻgʻri)
      return { request_id: j.request_id, status_url: j.status_url ?? null, response_url: j.response_url ?? null };
    },
    /** Holat: IN_QUEUE · IN_PROGRESS · COMPLETED (xato boʻlsa ham COMPLETED + error) */
    status: (engine, id, url) => call(url || `${base}/${appOf(engine)}/requests/${encodeURIComponent(id)}/status`),
    result: (engine, id, url) => call(url || `${base}/${appOf(engine)}/requests/${encodeURIComponent(id)}`),
    /** Webhook imzosi: true — haqiqiy fal xabari */
    async verifyWebhook(headers, raw) {
      const h = (n) => headers[n] ?? headers[n.toLowerCase()];
      const rid = h('x-fal-webhook-request-id'), uid = h('x-fal-webhook-user-id'), ts = h('x-fal-webhook-timestamp'), sig = h('x-fal-webhook-signature');
      if (!rid || !uid || !ts || !sig || !/^[0-9a-f]+$/i.test(sig)) return false;
      if (!/^\d+$/.test(ts) || Math.abs(now().getTime() / 1000 - Number(ts)) > 300) return false;
      const msg = Buffer.from([rid, uid, ts, createHash('sha256').update(raw).digest('hex')].join('\n'), 'utf8');
      const s = Buffer.from(sig, 'hex');
      for (const k of await keys()) { try { if (edVerify(null, msg, k, s)) return true; } catch { /* boshqa kalit */ } }
      return false;
    },
  };
}
