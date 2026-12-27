/* AI sayr: narx va yuborish faqat egasiga ochiq. Ishlarni saqlash, webhook, tekshiruvchi,
   tarix va natijani olish oddiy render bilan umumiy (routes.js). */
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { ENGINES } from './fal.js';
import { compilePrompt, videoPrompt } from './prompt.js';

// NB3 tannarxi tokenlar soniga bogʻliq, render navbatidagi 2K bahosi bilan hisoblaymiz.
// fal.ai/models/alibaba/happy-wan/image-to-video — 720p, ovozsiz, $0.10/s.
const seconds = 4, imageMicro = Math.round(ENGINES.nb3.usd * 1e6), videoMicro = seconds * 100_000;
const kinds = ['image', 'loop', 'flight'];
const ttl = 4 * 3600_000;
const price = (kind) => kind === 'image' ? imageMicro : videoMicro;

export class SayrError extends Error {
  constructor(status, code, msg) { super(msg); this.status = status; this.code = code; }
}
const invalid = () => { throw new SayrError(400, 'bad_params', 'AI sayr maʼlumotlari notoʻgʻri'); };
const stale = () => { throw new SayrError(409, 'quote_expired', 'Narxni qayta tekshiring va tasdiqlang'); };

function clean(s, max) {
  if (s == null) return '';
  if (typeof s !== 'string' || s.length > max) invalid();
  return s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

function frame(x, uid, video) {
  const { key, w, h } = x ?? {};
  const prefix = 'in/u' + uid + '/';
  if (typeof key !== 'string' || !key.startsWith(prefix) || !/^[a-f0-9-]{36}\.(webp|png)$/.test(key.slice(prefix.length))
    || ![w, h].every(n => Number.isInteger(n) && n > 0 && n <= 2048)
    || (video && Math.abs(w * 9 - h * 16) > 16)) {
    throw new SayrError(400, 'bad_input', 'Oʻz rasmingizni tanlang. Video kadri 16:9, uzun tomoni 2048 px gacha');
  }
  return { key, w, h };
}

function promptFor({ kind, view, toView, hint }) {
  const action = {
    balkon: 'A seated adult on a real balcony chair sips coffee and gently lowers the cup.',
    hovli: 'Small children play ball near the court with a seated adult by the bench.',
    kirish: 'A resident at the doorway greets a neighbour with a small wave.',
    detal: 'A resident on an existing balcony glances toward the courtyard.',
    kocha: 'Pedestrians stay on the pavement. Parked cars remain fixed.',
    ichkari: 'Light curtains sway gently in the breeze.',
  }[view];
  const life = typeof action === 'string' ? action : 'Gentle movement of leaves where visible.';
  const scale = 'Preserve human scale against the same doors and benches, including children. Adults 1.7 m, children 1.1 m, doorway 2.1 m.';
  if (kind === 'image') {
    const style = view === 'kech' ? 'Warm evening light.' : view === 'tun' ? 'Night, soft window lighting.' : 'Soft warm Tashkent sunlight.';
    return compilePrompt({ subj: 'reja', fid: 'qatiy', hint }) + ' ' + style +
      ' Contemporary premium residential photography. Follow the supplied facade materials and colours, all openings, balconies, roof lines, paths, court with backboard, benches, trees and parked cars precisely where shown. Lifelike, varied foliage with muted greens, dappled shadows. ' + life + ' ' + scale;
  }
  if (kind === 'loop') return videoPrompt({ subj: 'reja', motion: 'statik', life: ['daraxt'] }) +
    ' One continuous seamless cycle. Only animate what is already present. ' + life + ' ' + scale +
    ' Match position, light and movement phase exactly at both ends. No freeze, reversal, splice or overlay.';
  const rise = view === 'kirish' && ['dron', 'qush'].includes(toView);
  return 'Single continuous camera move between the exact supplied start and end frames. Ease out briskly, then ease into the final pose. ' +
    (rise ? 'Pull back and rise through the open courtyard, keep the entrance and its building in view throughout. Never cross a roof or pass through a facade. ' : '') +
    'Use a clear, collision-free path with natural parallax. Keep each building rigid and present throughout, preserving roof edges, openings, materials, paths, benches, backboard, planted trees and parked cars. No cuts, dissolves, occlusion tricks, flicker, morphing, missing buildings or new geometry. Maintain consistent exposure and natural motion blur. ' + scale;
}

// Tasdiqlangan narx va ishlar roʻyxati egaga hamda loyihaga bogʻlangan. Imzo uchun
// eksport ruxsatnomasi bilan bir xil kalit, boshqa xabar formati ishlatiladi.
export function makeSayr({ secret, now, db, notify }) {
  const sign = body => createHmac('sha256', secret).update('sayr-1:' + body).digest('base64url');

  function quote(uid, { project, stops, kind, index }, left) {
    if (typeof project !== 'string' || !/^[\w-]{1,64}$/.test(project) || !Number.isInteger(stops) || stops < 2 || stops > 14
      || (kind != null && !kinds.includes(kind)) || (index != null && (!kind || !Number.isInteger(index) || index < 0 || index >= stops))) invalid();
    const [images, loops, flights] = kinds.map(k => kind ? Number(kind === k) : stops);
    const total = images * imageMicro + (loops + flights) * videoMicro;
    const allowed = left >= total;
    const expires = now().getTime() + ttl;
    const body = Buffer.from(JSON.stringify({ uid, project, stops, kind, index, expires, id: randomUUID(), imageMicro, videoMicro })).toString('base64url');
    return { stops, images, loops, flights, seconds, imageUsd: imageMicro / 1e6, videoUsd: videoMicro / 1e6,
      totalUsd: total / 1e6, coins: 0, availableUsd: left / 1e6, allowed, expiresAt: new Date(expires),
      quote: allowed ? body + '.' + sign(body) : null };
  }

  function readQuote(uid, { quote, project, kind, index, confirmed }) {
    if (confirmed !== true || !kinds.includes(kind) || !Number.isInteger(index) || index < 0) invalid();
    if (typeof quote !== 'string' || quote.length > 1024) stale();
    const [body, sig, ...rest] = quote.split('.');
    const a = Buffer.from(sig ?? ''), b = Buffer.from(sign(body));
    if (!body || rest.length || a.length !== b.length || !timingSafeEqual(a, b)) stale();
    const plan = JSON.parse(Buffer.from(body, 'base64url'));
    if (plan.uid !== uid || plan.project !== project || plan.expires <= now().getTime() ||
      plan.imageMicro !== imageMicro || plan.videoMicro !== videoMicro || (plan.kind && plan.kind !== kind)
      || (plan.index != null && plan.index !== index)) stale();
    if (index >= plan.stops) invalid();
    return plan;
  }

  function prepare(uid, b) {
    const plan = readQuote(uid, b);
    const { project, kind, index } = b;
    const video = kind !== 'image', engine = video ? 'hwan' : 'nb3';
    const frames = [frame(b.input, uid, video)];
    if (kind === 'flight') {
      const end = frame(b.end, uid, true);
      if (end.key === frames[0].key) invalid();
      frames.push(end);
    } else if (b.end != null) invalid();
    const view = clean(b.view, 80), toView = clean(b.toView, 80), hint = clean(b.hint, 1500);
    const tag = clean(b.tag, 40) || null;
    const prompt = promptFor({ kind, view, toView, hint });
    // Birlik hisobida bitta ish. Umumiy hisobda har bir (tur, tartib) faqat bir marta.
    const slot = plan.kind ? plan.id : [plan.id, kind, index].join(':');
    const fingerprint = createHash('sha256').update(JSON.stringify([index, frames, view, toView, hint, tag])).digest('hex');
    const body = { project, tag, engine, input: frames[0], subj: 'reja', source: 'mr',
      ...(video ? { dur: seconds, motion: kind === 'loop' ? 'statik' : 'dron' } : {}) };
    return { body, end: frames[1], micro: price(kind), prompt, expires: plan.expires,
      meta: { kind, index, slot, fingerprint, view, toView } };
  }

  function pending(status) {
    return status === 'uncertain' ? { uncertain: true,
      message: 'Provayderdan tasdiq kelmadi. Xarajat band. Qayta yubormang, holatni tarixdan tekshiring.' } : {};
  }

  // Foydalanuvchi qatori va byudjet qulfi olingach tekshiriladi. Yangi hisob ham
  // shu loyihadagi javobi nomaʼlum ishni ikkinchi marta yubormaydi.
  async function replay(q, uid, task) {
    if (task.expires <= now().getTime()) stale();
    const { slot, kind, index, fingerprint } = task.meta;
    const { rows } = await q.query(
      `SELECT id, status, params FROM render_jobs WHERE user_id = $1 AND
         (params->'sayr'->>'slot' = $2 OR (status IN ('queued','running','uncertain') AND
          params->>'project' = $3 AND params->'sayr'->>'kind' = $4 AND params->'sayr'->>'index' = $5))
       ORDER BY (params->'sayr'->>'slot' = $2) DESC, id DESC LIMIT 1`,
      [uid, slot, task.body.project, kind, String(index)]);
    if (!rows.length) return null;
    const { id, status, params } = rows[0];
    if (params.sayr.slot === slot && params.sayr.fingerprint !== fingerprint) stale();
    return { id: String(id), status, ...pending(status) };
  }

  // Uzilish oldidan fal soʻrovni olgan boʻlishi mumkin. Xarajat band qoladi,
  // tekshiruvchi qayta soʻramaydi, kech kelgan imzoli natija esa qabul qilinadi.
  async function uncertain(id, reason, beforeId = false) {
    const r = await db.query(
      `UPDATE render_jobs SET status = 'uncertain', claimed_at = NULL, err = $2
       WHERE id = $1 AND params ? 'sayr' AND status IN ('queued', 'running')
         AND (NOT $3::boolean OR fal_request_id IS NULL) RETURNING id`, [id, reason, beforeId]);
    if (r.rows.length) {
      notify('AI sayr: javobni tekshiring', 'Ish ' + id + '. ' + pending('uncertain').message);
      return 'uncertain';
    }
    // Webhook bizdan oldin qaytgan boʻlishi mumkin.
    return (await db.query('SELECT status FROM render_jobs WHERE id = $1', [id])).rows[0]?.status;
  }

  function hookUrl(base, id) {
    const url = new URL(base);
    url.searchParams.set('sayr', id + '.' + sign('hook:' + id));
    return url.href;
  }

  // Avval fal imzosi tekshiriladi. Ushbu imzo esa qaytish URLidagi ish raqamini
  // serverga bogʻlaydi. Boshqa soʻrovga tegishli natijani bu ishga yozib boʻlmaydi.
  async function recover(token, m, headerId) {
    if (typeof token !== 'string' || !/^[1-9]\d{0,17}\.[\w-]{43}$/.test(token) || !secret) return null;
    const [id, sig] = token.split('.');
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(sign('hook:' + id)))) return null;
    const rid = m?.request_id;
    if (typeof rid !== 'string' || !rid || (rid !== headerId && m.gateway_request_id !== headerId)
      || !headerId || !['OK', 'ERROR'].includes(m.status)) return null;
    const r = await db.query(
      `UPDATE render_jobs SET fal_request_id = $2, submitted_at = COALESCE(submitted_at, $3),
         status = 'running', err = NULL, claimed_at = CASE WHEN status = 'running' THEN claimed_at END
       WHERE id = $1 AND owner AND params ? 'sayr' AND status IN ('queued', 'running', 'uncertain')
         AND (fal_request_id IS NULL OR fal_request_id = $2)
         AND NOT EXISTS (SELECT 1 FROM render_jobs WHERE fal_request_id = $2 AND id <> $1)
       RETURNING id`, [id, rid, now()]);
    if (r.rows.length) return id;
    // Tugagan ishning webhooki takrorlansa ham fal ga muvaffaqiyat qaytaramiz.
    const known = await db.query("SELECT id FROM render_jobs WHERE id = $1 AND fal_request_id = $2 AND params ? 'sayr'", [id, rid]);
    return known.rows.length ? id : null;
  }

  return { quote, prepare, replay, pending, uncertain, hookUrl, recover };
}
