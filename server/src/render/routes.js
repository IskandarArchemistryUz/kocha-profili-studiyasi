/* Render navbati (1-bosqich, 13.11.2026; topshiriq — project claude/topshiriq-render-1-bosqich-pr1-13-11.md).
   Oqim: brauzer kirish rasmini R2 ga oʻzi yuklaydi (POST /render/upload-url → presigned PUT) → POST /render/jobs
   (tekshiruv, parallel cheklov, kunlik $ chegarasi, tanga HOLD, prompt kompilyatori, fal queue + webhook) →
   POST /render/hook (imzo, natija R2 ga stream, 512 px WebP eskiz, CAPTURE; xatoda RELEASE) →
   brauzer GET /render/jobs/:id ni 3 s da soʻraydi. Webhook kelmasa — har 5 daqiqada «osilgan» ishlar fal dan soʻraladi.
   Egasi (OWNER_EMAILS): markaziy kalit, tanga yechilmaydi. Kalitlar boʻlmasa — 503 «Render vaqtincha ishlamayapti». */
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { ENGINES, FalError, nearAR, VID_DURS, FILM_DURS, FILM_SHOTS, filmMaxShots } from './fal.js';
import { compilePrompt, videoPrompt, filmPrompt, PromptError, REF_ROLES } from './prompt.js';
import { cleanMarks, editPrompt, MarkError } from './belgilab.js';
import { RENDER_COINS } from '../prices.js';
import { tileGrid, realFactor, tilePrompt, cutTiles, stitch, TILE_MAX } from './realizm.js';
import { dayStart } from '../agent.js';
import { makeSayr, SayrError } from './sayr.js';

export const RENDER_DEFAULTS = Object.freeze({
  dailyUsd: 20,          // RENDER_DAILY_USD_CAP — kunlik fal xarajati chegarasi
  warnShare: 0.8,        // shu ulushga yetganda egasiga xabar (kuniga bir marta)
  userMax: 2,            // bir foydalanuvchining bir vaqtdagi ishlari
  freeMax: 1,            // hali toʻlov qilmagan foydalanuvchi
  siteMax: 20,           // butun sayt boʻyicha
  maxBytes: 8 * 2 ** 20, // kirish rasmi ≤ 8 MB
  maxRefs: 4,
  uploadTtl: 300,        // presigned PUT — 5 daqiqa
  getTtl: 3600,          // brauzer va fal uchun GET havolasi — 1 soat
  maxOutBytes: 80 * 2 ** 20,
  maxVidBytes: 400 * 2 ** 20,   // 17.12: 4K video (10 s, H264) 80 MB dan oshishi mumkin
  maxUpSide: 8192,       // kattalashtirilgan natijaning uzun tomoni
  sweepMs: 5 * 60e3,     // «osilgan» ishlarni tekshirish oraligʻi
  staleMin: 2,           // webhook shu daqiqada kelmasa — fal dan soʻraladi
  stuckMin: 30,          // shundan keyin ham natija yoʻq — xato, tanga qaytadi
  keepInDays: 30,        // kirish rasmlari
  keepOutDays: 30,       // natija: bepul foydalanuvchi
  keepOutPaidDays: 365,  // natija: toʻlov qilgan (tasdiqlanmagan — egasi qarori kutilmoqda)
});
const TYPES = new Set(['image/webp', 'image/png']);
const ROLES_IN = new Set(['input', 'ref', 'depth', 'mask']);
const OFF_MSG = 'Render vaqtincha ishlamayapti';

class RenderError extends Error {
  constructor(status, code, msg, extra) { super(msg); this.status = status; this.code = code; Object.assign(this, extra); }
}

/** Eskiz: 512 px WebP (sharp, bir vaqtda ≤ 2 ta — VPS xotirasini asrash) */
let sharpP = null, busyThumbs = 0;
const waiters = [];
export async function defaultThumb(input) {
  if (busyThumbs >= 2) await new Promise((ok) => waiters.push(ok));
  busyThumbs++;
  try {
    sharpP ??= import('sharp').then((m) => m.default);
    const sharp = await sharpP;
    // 18.11: asl oʻlcham ham — fal (Seedream va b.) natijada width/height bermasa, kattalashtirish koeffitsiyenti shundan hisoblanadi
    const src = sharp({ limitInputPixels: 80e6 }), metaP = src.clone().metadata();
    const t = src.clone().rotate().resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 });
    if (Buffer.isBuffer(input)) src.end(input); else Readable.fromWeb(input).pipe(src);
    const [{ data, info }, meta] = await Promise.all([t.toBuffer({ resolveWithObject: true }), metaP]);
    return { buf: data, w: info.width, h: info.height, srcW: meta.width, srcH: meta.height };
  } finally { busyThumbs--; waiters.shift()?.(); }
}

/** fal webhook xatosi → qisqa matn: umumiy xato + birinchi tafsilot (masalan 422 «32 MP dan oshadi») */
export function falErr(m) {
  const d = m?.payload?.detail, first = Array.isArray(d) ? d[0] : d;
  const det = typeof first === 'string' ? first : first?.msg ?? (typeof m?.payload_error === 'string' ? m.payload_error : '');
  return `fal: ${String(m?.error ?? 'error')}${det ? ` — ${det}` : ''}`.slice(0, 500);
}

const days = (d, n) => new Date(d.getTime() + n * 864e5);

/**
 * @param {object} o
 * @param {object|null} o.cfg  { fal, r2, hookUrl, thumb?, notify?, fetchImpl?, ...RENDER_DEFAULTS } — null: render oʻchiq
 */
export function registerRender(app, { db, wallet, requireUser, optionalUser, isOwner, limited, cfg, sayrSecret, now = () => new Date() }) {
  const c = cfg?.fal && cfg?.r2 ? { ...RENDER_DEFAULTS, ...cfg } : null;
  const fetchImpl = c?.fetchImpl ?? globalThis.fetch;
  const thumb = c?.thumb ?? defaultThumb;
  const pending = new Set();
  let warnedDay = '';

  const fail = (reply, e) => reply.code(e.status).send({ error: e.code, message: e.message, ...(e.need != null ? { need: e.need, balance: e.balance } : {}) });
  const guard = (fn) => async (req, reply) => {
    try {
      if (!c) throw new RenderError(503, 'render_off', OFF_MSG);
      return await fn(req, reply);
    } catch (e) {
      if (e instanceof RenderError || e instanceof SayrError) return fail(reply, e);
      if (e instanceof PromptError) return fail(reply, new RenderError(400, e.code, e.message));
      throw e; // WalletError (insufficient → 402) — umumiy ishlovchida
    }
  };
  const notify = (subject, text) => { try { void Promise.resolve(c?.notify?.(subject, text)).catch(() => {}); } catch { /* xabar ixtiyoriy */ } };
  const prefixOf = (userId) => `in/u${userId}/`;
  const paidUser = async (userId) => (await db.query(`SELECT 1 FROM orders WHERE user_id = $1 AND state = 'paid' LIMIT 1`, [userId])).rows.length > 0;

  async function spentTodayMicro(q = db) {
    const { rows } = await q.query(`SELECT COALESCE(SUM(usd_micro), 0)::bigint AS s FROM render_jobs
      WHERE status NOT IN ('failed', 'refunded') AND (created_at >= $1 OR
        (params ? 'sayr' AND (status IN ('queued', 'running', 'uncertain') OR finished_at >= $1)))`, [dayStart(now())]);
    return Number(rows[0].s);
  }

  app.get('/render/config', async (req) => {
    let u = null;
    try { u = await optionalUser(req); } catch { /* kirmagan */ }
    return {
      enabled: !!c, message: c ? null : OFF_MSG,
      // sinov modellari (lab) — faqat egasiga koʻrinadi
      engines: Object.fromEntries(Object.entries(ENGINES).filter(([, e]) => !e.lab || (u && isOwner(u))).map(([k, e]) => [k, { coins: RENDER_COINS[e.item], ...(e.lab ? { lab: true } : {}) }])),
      maxBytes: c?.maxBytes ?? RENDER_DEFAULTS.maxBytes, maxSide: 2048, maxRefs: RENDER_DEFAULTS.maxRefs, types: [...TYPES],
      ...(u ? { owner: isOwner(u), parallel: isOwner(u) || await paidUser(u.id) ? (c?.userMax ?? RENDER_DEFAULTS.userMax) : (c?.freeMax ?? RENDER_DEFAULTS.freeMax) } : {}),
    };
  });

  /** R2 ga yuklash havolasi: faqat WebP/PNG, ≤ 8 MB, 5 daqiqa */
  app.post('/render/upload-url', guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (limited(`renup:${u.id}`, 30)) throw new RenderError(429, 'rate', 'juda koʻp soʻrov');
    const { type, bytes } = req.body ?? {};
    if (!TYPES.has(type)) throw new RenderError(400, 'bad_type', 'faqat WebP yoki PNG');
    if (!Number.isInteger(bytes) || bytes <= 0 || bytes > c.maxBytes) throw new RenderError(413, 'too_big', `rasm ${Math.round(c.maxBytes / 2 ** 20)} MB dan oshmasin`);
    const key = `${prefixOf(u.id)}${randomUUID()}.${type === 'image/png' ? 'png' : 'webp'}`;
    const p = c.r2.presignPut(key, { type, bytes, expires: c.uploadTtl });
    return { key, url: p.url, method: 'PUT', headers: p.headers, expiresIn: c.uploadTtl };
  }));

  const sayr = makeSayr({ secret: sayrSecret, now, db, notify });
  function requireSayr(own) {
    if (!own) throw new RenderError(403, 'forbidden', 'AI sayr faqat egasiga ochiq');
    if (!sayrSecret || !c.hookUrl || !Number.isSafeInteger(Math.round(c.dailyUsd * 1e6)) || c.dailyUsd < 0)
      throw new RenderError(503, 'render_off', OFF_MSG);
  }
  app.post('/render/sayr/quote', guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    requireSayr(isOwner(u));
    if (limited('sayrquote:' + u.id, 30)) throw new RenderError(429, 'rate', 'Juda koʻp soʻrov');
    reply.header('cache-control', 'no-store');
    const left = Math.max(0, Math.round(c.dailyUsd * 1e6) - await spentTodayMicro());
    return sayr.quote(u.id, req.body ?? {}, left);
  }));

  /** Ish yaratish. Sayr rejimini faqat marshrut belgilaydi, soʻrov tanasi emas. */
  const createJob = (tour) => guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    const own = isOwner(u);
    if (tour) requireSayr(own);
    if (limited('renjob:' + u.id, 12)) throw new RenderError(429, 'rate', 'juda koʻp soʻrov');
    const task = tour ? sayr.prepare(u.id, req.body ?? {}) : null;
    const b = task?.body ?? req.body ?? {};
    let engine = String(b.engine ?? '');
    if (!ENGINES[engine] || (ENGINES[engine].lab && !own)) throw new RenderError(400, 'bad_engine', 'dvigatel notoʻgʻri');

    // Kattalashtirish / tiniqlashtirish (kind: 'up'): kirish — shu foydalanuvchining tayyor natijasi (from)
    const up = ENGINES[engine].kind === 'up';
    let fromJob = null;
    if (up && b.from == null && b.input?.key) {
      // 16.12 (egasi): brauzerda tayyorlangan natija (masalan «Belgilab tahrirlash» — asl ustiga qoʻyilgan) serverda ish emas —
      // uni foydalanuvchi oʻzi yuklaydi va kattalashtiradi; kalit va hajm pastda boshqa kirishlar kabi tekshiriladi
      const w = Number(b.input.w), h = Number(b.input.h);
      if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && Math.max(w, h) <= c.maxUpSide)) throw new RenderError(400, 'bad_input', 'kirish rasmi notoʻgʻri');
      fromJob = { id: null, engine: null, source: 'natija', params: { tag: typeof b.tag === 'string' && /^[\w-]{1,40}$/.test(b.tag) ? b.tag : null }, r2_key: b.input.key, w, h, bytes: null };
      const lim = ENGINES[engine].maxOut ?? c.maxUpSide;
      if (!ENGINES[engine].clampOut && Math.max(w, h) * ENGINES[engine].factor > lim) throw new RenderError(400, 'up_too_big', `natija ${lim} px dan oshadi — kichikroq koeffitsiyent tanlang`);
    } else if (up) {
      const from = Number(b.from);
      if (!Number.isSafeInteger(from) || from <= 0) throw new RenderError(400, 'bad_from', 'natija tanlanmagan');
      const r = await db.query(
        `SELECT j.id, j.engine, j.source, j.params, a.r2_key, a.w, a.h, a.bytes FROM render_jobs j JOIN render_assets a ON a.job_id = j.id AND a.role = 'out'
         WHERE j.id = $1 AND j.user_id = $2 AND j.status = 'done'`, [from, u.id]);
      if (!r.rows.length) throw new RenderError(400, 'bad_from', 'natija topilmadi');
      if (['vid', 'vup'].includes(ENGINES[r.rows[0].engine]?.kind)) throw new RenderError(400, 'bad_from', 'videoni kattalashtirib boʻlmaydi');
      fromJob = r.rows[0];
      const side = Math.max(fromJob.w || 0, fromJob.h || 0) * ENGINES[engine].factor;
      const lim = ENGINES[engine].maxOut ?? c.maxUpSide;
      // clampOut (Clarity): koeffitsiyentning oʻzi kamaytiriladi — rad etilmaydi
      if (!ENGINES[engine].clampOut && side > lim) throw new RenderError(400, 'up_too_big', `natija ${lim} px dan oshadi — kichikroq koeffitsiyent tanlang`);
    }

    // 17.12 prototip: videoni 1080p ga kattalashtirish (kind: 'vup') — kirish: shu foydalanuvchining tayyor videosi, faqat 720p dvigateldan
    const vup = ENGINES[engine].kind === 'vup';
    let vupDur = 0, vupFactor = 0;
    if (vup) {
      const from = Number(b.from);
      if (!Number.isSafeInteger(from) || from <= 0) throw new RenderError(400, 'bad_from', 'video tanlanmagan');
      const r = await db.query(
        `SELECT j.id, j.engine, j.source, j.params, a.r2_key, a.w, a.h, a.bytes FROM render_jobs j JOIN render_assets a ON a.job_id = j.id AND a.role = 'out'
         WHERE j.id = $1 AND j.user_id = $2 AND j.status = 'done'`, [from, u.id]);
      const src = r.rows[0], se = src && ENGINES[src.engine];
      if (!src || se?.kind !== 'vid') throw new RenderError(400, 'bad_from', 'video topilmadi');
      const target = ENGINES[engine].target;
      if (!(se.p < target)) throw new RenderError(400, 'bad_from', `video allaqachon ${ENGINES[engine].label}`);
      fromJob = src; vupDur = Number(src.params?.dur) || 5; vupFactor = +(target / se.p).toFixed(3);
    }

    // 12.12: Animatsiya (kind: 'vid') — boshlangʻich kadr + harakat; davomiylik 5 / 10 s, narx va tannarx 5 soniyalik birlikda
    const vid = ENGINES[engine].kind === 'vid';
    // 17.12 prototip: «Film» — taxtadagi 2–12 kadr (b.shots: { key, w, h, kind }) bitta yaxlit videoga; birinchi kadr — asosiy kirish
    const film = !!ENGINES[engine].film;
    const shots = film ? (Array.isArray(b.shots) ? b.shots : []) : null;
    if (film && (shots.length < FILM_SHOTS.min || shots.length > FILM_SHOTS.max)) throw new RenderError(400, 'bad_params', `filmda ${FILM_SHOTS.min}–${FILM_SHOTS.max} kadr boʻladi`);
    if (film) b.input = shots[0];
    const dur = vid ? Number(b.dur ?? (film ? 30 : 5)) : 0;
    if (vid && !task && !(film ? FILM_DURS : VID_DURS).includes(dur)) throw new RenderError(400, 'bad_params', 'davomiylik notoʻgʻri');
    if (film && shots.length > filmMaxShots(dur)) throw new RenderError(400, 'bad_params', `${dur} s filmda koʻpi bilan ${filmMaxShots(dur)} kadr`);
    const units = vid ? dur / 5 : vup ? Math.max(1, Math.ceil(vupDur / 5)) : 1;
    // 16.12 prototip: «Realizm» (tile) — tannarx boʻlaklar soniga qarab (oʻlcham nomaʼlum boʻlsa — eng koʻp boʻlak deb olinadi), tanga bitta ish uchun
    const tile = !!ENGINES[engine].tile;
    let tiles = 0, realF = 0, guideKey = null;
    if (tile) {
      const W0 = Number(fromJob.w) || 0, H0 = Number(fromJob.h) || 0;
      realF = realFactor(ENGINES[engine].factor, W0, H0, c.maxUpSide);
      tiles = W0 && H0 ? tileGrid(W0, H0, realF).tiles.length : TILE_MAX;
      if (tiles > TILE_MAX) throw new RenderError(400, 'up_too_big', 'rasm juda katta — kichikroq koeffitsiyent tanlang');
      guideKey = fromJob.id != null ? await designOf(fromJob.id, u.id) : null;
    }
    // 16.12 prototip: «Belgilab tahrirlash» (kind: 'mask') — asos + niqob (oq/qora PNG, asos oʻlchamida) + ixtiyoriy yoʻl-yoʻriq rasmi; izohlar — belgilar
    const mask = ENGINES[engine].kind === 'mask';
    let marks = null;
    if (mask) {
      try { marks = cleanMarks(b.marks); } catch (e) { if (e instanceof MarkError) throw new RenderError(400, 'bad_marks', e.message); throw e; }
      if (Number(b.mask?.w) !== Number(b.input?.w) || Number(b.mask?.h) !== Number(b.input?.h)) throw new RenderError(400, 'bad_mask', 'niqob oʻlchami asos rasm bilan bir xil boʻlishi kerak');
    }

    // kirishlar: faqat shu foydalanuvchi yuklagan kalitlar (videoda referens yoʻq — faqat boshlangʻich kadr)
    const pre = prefixOf(u.id);
    const inputs = up || vup ? [{ role: 'input', key: fromJob.r2_key, w: fromJob.w, h: fromJob.h, bytes: fromJob.bytes, own: fromJob.id != null }]
      : mask ? [{ role: 'input', key: b.input?.key, w: b.input?.w, h: b.input?.h }, ...(b.guide?.key ? [{ role: 'ref', key: b.guide.key, refRole: 'belgi' }] : []), { role: 'mask', key: b.mask?.key, w: b.mask?.w, h: b.mask?.h }]
      : film ? shots.map((x, i) => ({ role: i ? 'ref' : 'input', key: x?.key, w: x?.w, h: x?.h, refRole: i ? 'film' : undefined }))
      : [{ role: 'input', key: b.input?.key, w: b.input?.w, h: b.input?.h }, ...(!vid && Array.isArray(b.refs) ? b.refs : []).map((r) => ({ role: 'ref', key: r?.key, refRole: r?.role }))];
    if (task?.end) inputs.push({ ...task.end, role: 'ref', refRole: 'sayr' });
    if (!film && inputs.length - 1 > c.maxRefs) throw new RenderError(400, 'bad_refs', `referens ${c.maxRefs} tadan koʻp emas`);
    for (const x of inputs) {
      if (x.own) continue;
      if (typeof x.key !== 'string' || !x.key.startsWith(pre) || !/^[\w/.-]{8,200}$/.test(x.key) || x.key.includes('..')) throw new RenderError(400, 'bad_input', 'kirish rasmi notoʻgʻri');
      if (x.role === 'ref' && !task && !(mask && x.refRole === 'belgi') && !(film && x.refRole === 'film') && !REF_ROLES.includes(x.refRole)) throw new RenderError(400, 'bad_refs', 'referens roli notoʻgʻri');
    }
    const prompt = task ? task.prompt : vup ? `Video → ${ENGINES[engine].label}` : up ? `${ENGINES[engine].label} ×${ENGINES[engine].factor}` : mask ? editPrompt(marks, { guide: !!b.guide?.key }) : film ? filmPrompt({ shots: shots.map((x) => x?.kind), dur, extra: b.extra }) : vid ? videoPrompt({ engine, dur, subj: b.subj, hint: b.source === 'mr' ? b.hint : undefined, motion: b.motion, life: b.life, extra: b.extra }) : compilePrompt({ subj: b.subj, style: b.style || '', fid: b.fid, refs: inputs.slice(1).map((x) => x.refRole), extra: b.extra, facts: b.facts, view: b.view || '', hint: b.hint });   // 16.12: rakurs va xizmat tavsifi (Bogʻshunos)
    const source = up || vup ? fromJob.source : ['mr', 'joy', 'ks', 'chz', 'bg', 'fayl', 'natija'].includes(b.source) ? b.source : 'fayl';
    const project = typeof b.project === 'string' && /^[\w-]{1,64}$/.test(b.project) ? b.project : null;
    // brauzerdagi manba belgisi (IndexedDB dagi asos rasm id si) — tarixni shu asosga bogʻlash uchun
    const tag = up || vup ? (fromJob.params?.tag ?? null) : typeof b.tag === 'string' && /^[\w-]{1,40}$/.test(b.tag) ? b.tag : null;

    // R2 da bormi, turi va hajmi toʻgʻrimi (brauzer imzodan tashqari narsa yuklay olmaydi, lekin yuklamagan boʻlishi mumkin)
    for (const x of inputs) {
      if (x.own) continue;
      const hd = await c.r2.head(x.key);
      if (!hd) throw new RenderError(400, 'upload_missing', 'rasm yuklanmagan — qayta urinib koʻring');
      if (task && (!Number.isSafeInteger(hd.bytes) || hd.bytes < 1 || hd.type !== (x.key.endsWith('.png') ? 'image/png' : 'image/webp')))
        throw new RenderError(400, 'bad_input', 'Yuklangan kadrni tekshiring');
      if (hd.bytes > c.maxBytes || (hd.type && !TYPES.has(hd.type))) throw new RenderError(400, 'bad_input', 'kirish rasmi notoʻgʻri');
      x.bytes = hd.bytes;
    }

    const cap = c.dailyUsd * 1e6;
    let downgraded = false, usdMicro = 0, coins = 0;
    const usdUnits = tile ? tiles : units;
    const costMicro = () => task?.micro ?? ENGINES[engine].usd * usdUnits * 1e6;
    const max = own || await paidUser(u.id) ? c.userMax : c.freeMax;
    const t = now();

    // parallel cheklov + kunlik $ chegarasi + hold + ish qatori — bitta tranzaksiyada (foydalanuvchi qatori va byudjet qulfi)
    const job = await db.tx(async (q) => {
      await q.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [u.id]);
      // 18.12 (audit C42): kunlik $ chegarasi qulf ostida — parallel soʻrovlar eski summani koʻrib chegaradan oshmaydi.
      // Pro sigʻmasa — Tez; Tez ham sigʻmasa — rad. Ish qatori (usd_micro) shu tranzaksiyada yoziladi = rezerv.
      await q.query(`INSERT INTO budget_lock (k) VALUES ('render') ON CONFLICT DO NOTHING`);
      await q.query(`SELECT k FROM budget_lock WHERE k = 'render' FOR UPDATE`);
      if (task) {
        const previous = await sayr.replay(q, u.id, task);
        if (previous) return previous;
      }
      const spent = await spentTodayMicro(q);
      if (spent + costMicro() > cap) {
        if ((engine === 'pro' || engine === 'pro4k') && spent + ENGINES.fast.usd * 1e6 <= cap) { engine = 'fast'; downgraded = true; }
        else {
          notify('Render: kunlik chegara tugadi', `Bugungi fal xarajati $${(spent / 1e6).toFixed(2)} (chegara $${c.dailyUsd}). Yangi renderlar ertaga ochiladi.`);
          throw new RenderError(503, 'render_budget', 'bugungi render chegarasi tugadi — ertaga urinib koʻring');
        }
      }
      usdMicro = Math.round(costMicro());
      coins = own ? 0 : RENDER_COINS[ENGINES[engine].item] * units;
      const a = await q.query(`SELECT COUNT(*) FILTER (WHERE user_id = $1)::int AS mine, COUNT(*)::int AS all FROM render_jobs WHERE status IN ('queued', 'running')`, [u.id]);
      if (a.rows[0].mine >= max) throw new RenderError(429, 'parallel', max === 1 ? 'oldingi render tugashini kuting' : `bir vaqtda ${max} tadan koʻp render boʻlmaydi — oldingisi tugashini kuting`, { limit: max });
      if (a.rows[0].all >= c.siteMax) throw new RenderError(503, 'busy', 'render navbati band — bir daqiqadan keyin urinib koʻring');
      const params = { subj: b.subj, style: b.style || '', fid: b.fid ?? 'qatiy', refs: inputs.slice(1).map((x) => x.refRole), extra: b.extra ? String(b.extra).slice(0, 400) : '', ...(b.view ? { view: String(b.view) } : {}), ...(b.hint ? { hint: String(b.hint).slice(0, 1500) } : {}), w: Number(b.input?.w) || null, h: Number(b.input?.h) || null, project, tag, downgraded, asked: String(b.engine), ...(vid ? { motion: film ? 'film' : b.motion ?? 'aylanma', dur, life: [...new Set(b.life ?? [])] } : {}), ...(film ? { shots: shots.map((x) => x.kind) } : {}), ...(up ? { from: fromJob.id != null ? Number(fromJob.id) : null, factor: ENGINES[engine].factor, w: fromJob.w, h: fromJob.h } : {}), ...(vup ? { from: Number(fromJob.id), factor: vupFactor, dur: vupDur, w: fromJob.w, h: fromJob.h } : {}), ...(tile ? { real: { tiles, f: realF, guide: !!guideKey } } : {}) };
      if (task) params.sayr = task.meta;
      const r = await q.query(
        `INSERT INTO render_jobs (user_id, engine, source, params, prompt, coins, owner, usd_micro, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [u.id, engine, source, JSON.stringify(params), prompt, coins, own, usdMicro, t]);
      const id = r.rows[0].id;
      if (coins > 0) await wallet.hold(u.id, { coins, reason: 'render', ref: `render:${id}`, note: engine }, q);
      for (const x of inputs) {
        await q.query(`INSERT INTO render_assets (job_id, role, r2_key, w, h, bytes, meta, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, x.role, x.key, Number.isInteger(x.w) ? x.w : null, Number.isInteger(x.h) ? x.h : null, x.bytes, x.refRole ? JSON.stringify({ role: x.refRole }) : null, days(t, c.keepInDays)]);
      }
      return { id: String(id), params };
    });
    if (job.status) return { ...job, engine, coins: 0, downgraded: false, balance: await wallet.balance(u.id) };

    // 16.12 prototip: «Realizm» — fal ga bitta soʻrov emas: boʻlaklar fonda yuboriladi (runTiles); tekshiruvchi uni fal dan soʻramaydi
    if (tile) {
      await db.query(`UPDATE render_jobs SET status = 'running', fal_request_id = $2, submitted_at = $3 WHERE id = $1`, [job.id, `tiles:${job.id}`, now()]);
      track(runTiles({ id: job.id, user_id: u.id, engine, coins, owner: own }, { key: fromJob.r2_key, guideKey, f: realF }));
      return { id: job.id, status: 'running', engine, coins, downgraded, balance: await wallet.balance(u.id) };
    }

    // fal navbatiga
    let dispatched = false;
    try {
      // bitta rasm qabul qiladigan model (refs: false) — faqat asos rasm
      const ins = inputs.filter((x) => x.role !== 'mask');
      const images = (ENGINES[engine].refs === false && !task ? ins.slice(0, 1) : ins).map((x) => c.r2.presignGet(x.key, c.getTtl));
      const maskUrl = mask ? c.r2.presignGet(inputs.find((x) => x.role === 'mask').key, c.getTtl) : undefined;
      // eski natijalarda oʻlcham yozilmagan boʻlishi mumkin: Clarity uchun ehtiyot — eng katta odatiy natija (Tez ≈ 4240 px) deb olinadi
      const unk = up && ENGINES[engine].clampOut && !(fromJob.w > 0 && fromJob.h > 0);
      const w = unk ? 4320 : up ? fromJob.w : Number(b.input?.w), h = unk ? 4320 : up ? fromJob.h : Number(b.input?.h);
      const webhook = task ? sayr.hookUrl(c.hookUrl, job.id) : c.hookUrl;
      dispatched = true;
      const s = await c.fal.submit(engine, { prompt, images, ...(task ? { sayr: true } : {}), aspect: nearAR(w, h), w: Number.isFinite(w) ? w : 0, h: Number.isFinite(h) ? h : 0, ...(vid ? { dur } : {}), ...(vup ? { factor: vupFactor } : {}), ...(mask ? { mask: maskUrl } : {}) }, webhook);
      await db.query(`UPDATE render_jobs SET status = 'running', fal_request_id = $2, submitted_at = $3, params = params || $4::jsonb WHERE id = $1 AND (NOT (params ? 'sayr') OR status = 'queued')`,
        [job.id, s.request_id, now(), JSON.stringify({ fal: { status_url: s.status_url, response_url: s.response_url } })]);
    } catch (e) {
      const kind = e instanceof FalError ? e.kind : 'server';
      const rejected = e instanceof FalError && e.status >= 400 && e.status < 500 && ![408, 409].includes(e.status);
      if (task && dispatched && !rejected) {
        const status = await sayr.uncertain(job.id, 'submit:' + kind, true);
        return { id: job.id, status, ...sayr.pending(status), engine, coins: 0, downgraded: false, balance: await wallet.balance(u.id) };
      }
      req.log.warn({ render: { job: job.id, kind, msg: e.message } }, 'render: fal ga yuborilmadi');
      await failJob(job.id, `submit:${kind}: ${String(e.message).slice(0, 300)}`);
      if (kind === 'balance') notify('Render: fal balansi tugadi', 'fal.ai hisobida mablagʻ qolmadi — renderlar toʻxtadi, tangalar qaytarildi. Balansni toʻldiring.');
      throw new RenderError(503, 'render_busy', 'render xizmati javob bermadi — tanga qaytarildi, birozdan keyin urinib koʻring');
    }

    const after = await spentTodayMicro();
    if (after >= cap * c.warnShare && warnedDay !== dayStart(now()).toISOString()) {
      warnedDay = dayStart(now()).toISOString();
      notify('Render: kunlik chegaraga yaqin', `Bugungi fal xarajati $${(after / 1e6).toFixed(2)} — chegara $${c.dailyUsd} ning ${Math.round(c.warnShare * 100)} %. Chegarada Pro → Tez ga oʻtadi.`);
    }
    return { id: job.id, status: 'running', engine, coins, downgraded, balance: await wallet.balance(u.id) };
  });
  app.post('/render/jobs', createJob(false));
  app.post('/render/sayr/jobs', createJob(true));

  /** Ishni yakunlash huquqi: webhook va tekshiruvchi bir vaqtda kelsa — faqat bittasi bajaradi */
  async function claim(id) {
    const r = await db.query(
      `UPDATE render_jobs SET claimed_at = $2 WHERE id = $1 AND status IN ('queued', 'running') AND (claimed_at IS NULL OR claimed_at < $3) RETURNING *`,
      [id, now(), new Date(now().getTime() - 10 * 60e3)]);
    return r.rows[0] ?? null;
  }
  async function failJob(id, err) {
    const r = await db.query(`UPDATE render_jobs SET status = 'failed', err = $2, finished_at = $3 WHERE id = $1 AND status IN ('queued', 'running') RETURNING coins`, [id, String(err).slice(0, 200), now()]);
    if (!r.rows.length) return;
    if (r.rows[0].coins > 0) {
      const rel = await wallet.release(`render:${id}`, String(err).slice(0, 60));
      if (rel.released > 0) await db.query(`UPDATE render_jobs SET status = 'refunded' WHERE id = $1`, [id]);
    }
  }

  /** 16.12 «Realizm»: natija zanjiri boshidagi loyiha chizmasi (render kirish rasmi). Kattalashtirilgan natijadan — 3 qadamgacha orqaga */
  async function designOf(jobId, userId) {
    let id = jobId;
    for (let k = 0; k < 4 && id != null; k++) {
      const r = await db.query(`SELECT j.engine, j.params, a.r2_key FROM render_jobs j LEFT JOIN render_assets a ON a.job_id = j.id AND a.role = 'input' WHERE j.id = $1 AND j.user_id = $2`, [id, userId]);
      const row = r.rows[0]; if (!row) return null;
      const e = ENGINES[row.engine];
      if (!e || e.kind === 'vid' || e.kind === 'vup' || e.kind === 'mask') return null;
      // Yangi rakursda tomonlar nisbati bir xil bo‘lsa ham chizma detallari boshqa piksellarga tushadi.
      if (e.kind !== 'up') return row.params?.view ? null : row.r2_key ?? null;
      id = row.params?.from ?? null;
    }
    return null;
  }

  /** fal ga bitta boʻlak (webhooksiz navbat + soʻrash) → natija rasmi (Buffer) */
  async function falTile(images, prompt) {
    const s = await c.fal.submit('nb3', { prompt, images, aspect: 'auto', w: 0, h: 0 });
    const t0 = Date.now(), poll = c.tilePollMs ?? 4000, limit = (c.tileMin ?? 10) * 60e3;
    for (;;) {
      const st = await c.fal.status('nb3', s.request_id, s.status_url);
      if (st?.status === 'COMPLETED') break;
      if (Date.now() - t0 > limit) throw new Error('boʻlak vaqti tugadi');
      await new Promise((ok) => setTimeout(ok, poll));
    }
    const out = await c.fal.result('nb3', s.request_id, s.response_url);
    const img = out?.images?.[0];
    if (!img?.url) throw new Error('boʻlak natijasi yoʻq');
    const res = await fetchImpl(img.url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`boʻlak yuklanmadi: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  /** «Realizm»: kesish → har boʻlak NB3 (4 tadan parallel, xatoda 1 marta qayta) → tikish → saqlash. Vaqtinchalik boʻlaklar R2 dan oʻchiriladi */
  async function runTiles(job, { key, guideKey, f }) {
    const tmp = [];
    try {
      sharpP ??= import('sharp').then((m) => m.default);
      const sharp = await sharpP;
      const get = async (k) => { const r = await c.r2.get(k); if (!r) throw new Error('rasm topilmadi'); return Buffer.from(await r.arrayBuffer()); };
      const src = await get(key);
      const m = await sharp(src).metadata();
      const W = m.width, H = m.height;
      const ff = realFactor(f || ENGINES[job.engine].factor, W, H, c.maxUpSide);
      const grid = tileGrid(W, H, ff);
      if (grid.tiles.length > TILE_MAX) throw new Error('boʻlaklar juda koʻp');
      const parts = await cutTiles(sharp, src, grid);
      // loyiha chizmasi: nisbati bir xil boʻlsa (±2 %) — har boʻlakka oʻsha joyning chizmasi ikkinchi rasm
      let guides = null;
      if (guideKey) {
        try {
          const g = await get(guideKey), gm = await sharp(g).metadata();
          if (Math.abs(gm.width / gm.height - W / H) / (W / H) < 0.02) guides = await cutTiles(sharp, g, grid, { scaleX: gm.width / W, scaleY: gm.height / H, W: gm.width, H: gm.height });
        } catch (e) { app.log.warn({ render: { job: job.id, msg: e.message } }, 'realizm: loyiha chizmasi olinmadi'); }
      }
      const prompt = tilePrompt({ guide: !!guides });
      const put = async (name, buf) => { const k = `${prefixOf(job.user_id)}real-${job.id}-${name}.png`; await c.r2.put(k, buf, { type: 'image/png', bytes: buf.length }); tmp.push(k); return c.r2.presignGet(k, c.getTtl); };
      const results = new Array(parts.length);
      let next = 0;
      const worker = async () => {
        while (next < parts.length) {
          const k = next++;
          const images = [await put(`t${k}`, parts[k]), ...(guides ? [await put(`g${k}`, guides[k])] : [])];
          try { results[k] = await falTile(images, prompt); }
          catch (e) { if (e instanceof FalError && e.kind === 'balance') throw e; results[k] = await falTile(images, prompt); }
        }
      };
      await Promise.all(Array.from({ length: Math.min(c.tileParallel ?? 4, parts.length) }, worker));
      const { buf, w, h } = await stitch(sharp, src, grid, results, ff);
      if (buf.length > c.maxOutBytes) throw new Error('natija juda katta');
      await saveBuf(job, buf, 'image/jpeg', w, h);
    } catch (e) {
      app.log.warn({ render: { job: job.id, msg: e.message } }, 'realizm: bajarilmadi');
      const kind = e instanceof FalError ? e.kind : 'tile';
      await failJob(job.id, `${kind}: ${String(e.message).slice(0, 150)}`);
      if (kind === 'balance') notify('Render: fal balansi tugadi', 'fal.ai hisobida mablagʻ qolmadi — renderlar toʻxtadi, tangalar qaytarildi. Balansni toʻldiring.');
    } finally {
      for (const k of tmp) await c.r2.del(k).catch(() => {});
    }
  }

  /** Server ichida yasalgan natija (Buffer) → R2, eskiz, done, CAPTURE */
  async function saveBuf(job, buf, type, w, h) {
    const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
    const outKey = `out/u${job.user_id}/${job.id}.${ext}`, thKey = `th/u${job.user_id}/${job.id}.webp`;
    await c.r2.put(outKey, buf, { type, bytes: buf.length });
    const th = await thumb(buf);
    await c.r2.put(thKey, th.buf, { type: 'image/webp', bytes: th.buf.length });
    const t = now(), keep = job.owner || await paidUser(job.user_id) ? c.keepOutPaidDays : c.keepOutDays;
    const ok = await db.tx(async (q) => {
      const r = await q.query(`UPDATE render_jobs SET status = 'done', finished_at = $2, err = NULL WHERE id = $1 AND status IN ('queued', 'running') RETURNING id`, [job.id, t]);
      if (!r.rows.length) return false;
      await q.query(`INSERT INTO render_assets (job_id, role, r2_key, w, h, bytes, expires_at) VALUES ($1, 'out', $2, $3, $4, $5, $6), ($1, 'thumb', $7, $8, $9, $10, $6)`,
        [job.id, outKey, w, h, buf.length, days(t, keep), thKey, th.w, th.h, th.buf.length]);
      return true;
    });
    if (ok && job.coins > 0) await wallet.capture(`render:${job.id}`);
  }

  /** Natijani R2 ga koʻchirish, eskiz, CAPTURE. output — fal natijasi ({ images: [...] }) */
  // Provayder ishni bajargan, lekin natijani saqlash yakunlanmagan boʻlishi mumkin.
  const outputError = (job, reason) => job.params?.sayr ? sayr.uncertain(job.id, 'output_missing') : failJob(job.id, reason);

  async function finish(job, output) {
    if (ENGINES[job.engine]?.kind === 'vid' || ENGINES[job.engine]?.kind === 'vup') return finishVideo(job, output);
    // generatorlar `images: [...]` qaytaradi, kattalashtirgichlar (SeedVR, Clarity) — bitta `image`
    const img = output?.images?.[0] ?? output?.image;
    if (!img?.url) return outputError(job, 'no_image');
    try {
      const res = await fetchImpl(img.url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok || !res.body) throw new Error(`natija yuklanmadi: ${res.status}`);
      const type = (res.headers.get('content-type') || img.content_type || 'image/png').split(';')[0];
      if (!/^image\/(png|jpeg|webp)$/.test(type)) throw new Error(`natija turi: ${type}`);
      const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
      const len = Number(res.headers.get('content-length')) || 0;
      if (len > c.maxOutBytes) throw new Error('natija juda katta');
      const outKey = `out/u${job.user_id}/${job.id}.${ext}`, thKey = `th/u${job.user_id}/${job.id}.webp`;
      let bytes, th;
      if (len > 0) {
        // stream: bitta oqim R2 ga, ikkinchisi eskizga — VPS diskiga ham, xotirasiga ham toʻliq rasm yozilmaydi
        const [a, z] = res.body.tee();
        [, th] = await Promise.all([c.r2.put(outKey, a, { type, bytes: len }), thumb(z)]);
        bytes = len;
      } else {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > c.maxOutBytes) throw new Error('natija juda katta');
        await c.r2.put(outKey, buf, { type, bytes: buf.length });
        th = await thumb(buf); bytes = buf.length;
      }
      await c.r2.put(thKey, th.buf, { type: 'image/webp', bytes: th.buf.length });
      const t = now(), keep = job.owner || await paidUser(job.user_id) ? c.keepOutPaidDays : c.keepOutDays;
      const ok = await db.tx(async (q) => {
        const r = await q.query(`UPDATE render_jobs SET status = 'done', finished_at = $2, err = NULL WHERE id = $1 AND status IN ('queued', 'running') RETURNING id`, [job.id, t]);
        if (!r.rows.length) return false;
        await q.query(`INSERT INTO render_assets (job_id, role, r2_key, w, h, bytes, expires_at) VALUES ($1, 'out', $2, $3, $4, $5, $6), ($1, 'thumb', $7, $8, $9, $10, $6)`,
          [job.id, outKey, Number.isInteger(img.width) ? img.width : Number.isInteger(th.srcW) ? th.srcW : null, Number.isInteger(img.height) ? img.height : Number.isInteger(th.srcH) ? th.srcH : null, bytes, days(t, keep), thKey, th.w, th.h, th.buf.length]);
        return true;
      });
      if (ok && job.coins > 0) await wallet.capture(`render:${job.id}`);
    } catch (e) {
      app.log.warn({ render: { job: job.id, msg: e.message } }, 'render: natija saqlanmadi');
      await outputError(job, `store:${String(e.message).slice(0, 80)}`);
    }
  }
  /** 12.12: video natija (Seedance: { video: { url } }) — mp4 R2 ga stream; eskiz boshlangʻich kadrdan (sharp videoni oʻqimaydi) */
  async function finishVideo(job, output) {
    const v = output?.video;
    if (!v?.url) return outputError(job, 'no_video');
    try {
      // 17.12: kattalashtirilgan videoda (vup) kirish — mp4; eskiz ota videoning eskizidan
      const vupJob = ENGINES[job.engine]?.kind === 'vup';
      const inp = (await db.query(`SELECT r2_key FROM render_assets WHERE job_id = $1 AND role = $2`, vupJob ? [Number(job.params?.from), 'thumb'] : [job.id, 'input'])).rows[0];
      const src = inp ? await c.r2.get(inp.r2_key) : null;
      if (!src) throw new Error('boshlangʻich kadr topilmadi');
      const th = await thumb(Buffer.from(await src.arrayBuffer()));
      const res = await fetchImpl(v.url, { signal: AbortSignal.timeout(300_000) });
      if (!res.ok || !res.body) throw new Error(`natija yuklanmadi: ${res.status}`);
      let type = (res.headers.get('content-type') || v.content_type || '').split(';')[0];
      if ((!type || /octet-stream$/.test(type)) && /\.mp4(\?|$)/i.test(v.url)) type = 'video/mp4';   // CDN turini aytmasa — kengaytmadan
      if (!/^video\/(mp4|quicktime)$/.test(type)) throw new Error(`natija turi: ${type}`);
      const ext = type === 'video/quicktime' ? 'mov' : 'mp4';
      const len = Number(res.headers.get('content-length')) || 0;
      if (len > c.maxVidBytes) throw new Error('natija juda katta');
      const outKey = `out/u${job.user_id}/${job.id}.${ext}`, thKey = `th/u${job.user_id}/${job.id}.webp`;
      let bytes;
      if (len > 0) { await c.r2.put(outKey, res.body, { type, bytes: len }); bytes = len; }
      else {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > c.maxVidBytes) throw new Error('natija juda katta');
        await c.r2.put(outKey, buf, { type, bytes: buf.length }); bytes = buf.length;
      }
      await c.r2.put(thKey, th.buf, { type: 'image/webp', bytes: th.buf.length });
      const t = now(), keep = job.owner || await paidUser(job.user_id) ? c.keepOutPaidDays : c.keepOutDays;
      const ok = await db.tx(async (q) => {
        const r = await q.query(`UPDATE render_jobs SET status = 'done', finished_at = $2, err = NULL WHERE id = $1 AND status IN ('queued', 'running') RETURNING id`, [job.id, t]);
        if (!r.rows.length) return false;
        await q.query(`INSERT INTO render_assets (job_id, role, r2_key, w, h, bytes, meta, expires_at) VALUES ($1, 'out', $2, $3, $4, $5, $6, $7), ($1, 'thumb', $8, $9, $10, $11, NULL, $7)`,
          [job.id, outKey, Number.isInteger(th.srcW) ? th.srcW : null, Number.isInteger(th.srcH) ? th.srcH : null, bytes, JSON.stringify({ video: true, dur: job.params?.dur ?? null, ...(vupJob ? { p: ENGINES[job.engine].target } : {}) }), days(t, keep), thKey, th.w, th.h, th.buf.length]);
        return true;
      });
      if (ok && job.coins > 0) await wallet.capture(`render:${job.id}`);
    } catch (e) {
      app.log.warn({ render: { job: job.id, msg: e.message } }, 'render: video saqlanmadi');
      await outputError(job, `store:${String(e.message).slice(0, 80)}`);
    }
  }
  const track = (p) => { pending.add(p); p.finally(() => pending.delete(p)); return p; };

  /** fal webhook: xom tana kerak (imzo) — alohida kontekstda JSON parser Buffer qaytaradi */
  app.register(async (scope) => {
    scope.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: 256 * 1024 }, (req, body, done) => done(null, body));
    scope.post('/render/hook', { logLevel: 'warn' }, async (req, reply) => {
      if (!c) return reply.code(503).send({ error: 'render_off' });
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : '');
      let okSig = false;
      try { okSig = await c.fal.verifyWebhook(req.headers, raw); } catch (e) { req.log.warn({ render: { msg: e.message } }, 'render: JWKS'); return reply.code(503).send({ error: 'jwks' }); }
      if (!okSig) return reply.code(401).send({ error: 'signature' });
      let m; try { m = JSON.parse(raw.toString('utf8')); } catch { return reply.code(400).send({ error: 'bad_json' }); }
      let id;
      if (req.query?.sayr !== undefined) {
        id = await sayr.recover(req.query.sayr, m, req.headers['x-fal-webhook-request-id']);
        if (!id) return reply.code(400).send({ error: 'bad_callback' });
      } else {
        const rid = String(m?.request_id ?? req.headers['x-fal-webhook-request-id'] ?? '');
        const { rows } = await db.query("SELECT id FROM render_jobs WHERE fal_request_id = $1 AND NOT (params ? 'sayr')", [rid]);
        if (!rows.length) return reply.code(200).send({ ok: true, unknown: true });
        id = rows[0].id;
      }
      const job = await claim(id);
      if (!job) {
        if (req.query?.sayr !== undefined) {
          const active = await db.query("SELECT 1 FROM render_jobs WHERE id = $1 AND status = 'running'", [id]);
          if (active.rows.length) return reply.code(503).send({ error: 'busy' });
        }
        return reply.code(200).send({ ok: true, repeat: true });
      }
      // fal ga darhol javob (u ~15 s kutadi), qolgani fonda; tekshiruvchi zaxira
      if (job.params?.sayr && m.status === 'OK' && m.payload_error) track(outputError(job, 'payload_error'));
      else track(m.status === 'OK' && !m.payload_error ? finish(job, m.payload) : failJob(job.id, falErr(m)));
      return reply.code(200).send({ ok: true });
    });
  });

  /** «Osilgan» ishlar: webhook kelmagan yoki yoʻqolgan — fal dan soʻraladi */
  async function sweep() {
    if (!c) return { checked: 0 };
    const t = now();
    const { rows } = await db.query(
      `SELECT id FROM render_jobs WHERE status IN ('queued', 'running') AND created_at < $1 AND (claimed_at IS NULL OR claimed_at < $2) ORDER BY id LIMIT 50`,
      [new Date(t.getTime() - c.staleMin * 60e3), new Date(t.getTime() - 10 * 60e3)]);
    let checked = 0;
    for (const { id } of rows) {
      const job = await claim(id); if (!job) continue;
      checked++;
      const age = (t.getTime() - new Date(job.created_at).getTime()) / 60e3;
      // «Realizm» ishi server ichida bajariladi (fal soʻrovi bitta emas): faqat muddat tekshiriladi — server qayta ishga tushsa tanga qaytadi
      if (ENGINES[job.engine]?.tile && job.fal_request_id) { if (age > c.stuckMin) await failJob(id, 'timeout'); else await db.query(`UPDATE render_jobs SET claimed_at = NULL WHERE id = $1`, [id]); continue; }
      if (job.status === 'queued' || !job.fal_request_id) {
        if (age > 5) {
          if (job.params?.sayr) await sayr.uncertain(id, 'submit:unknown', true);
          else await failJob(id, 'never_submitted');
        } else await db.query(`UPDATE render_jobs SET claimed_at = NULL WHERE id = $1`, [id]);
        continue;
      }
      const timeout = () => job.params?.sayr ? sayr.uncertain(id, 'timeout') : failJob(id, 'timeout');
      const f = job.params?.fal ?? {};
      try {
        const s = await c.fal.status(job.engine, job.fal_request_id, f.status_url);
        if (s?.status === 'COMPLETED') {
          try { await finish(job, await c.fal.result(job.engine, job.fal_request_id, f.response_url)); }
          catch (e) {
            if (e instanceof FalError && e.status >= 400 && (!job.params?.sayr || e.status === 422)) await failJob(id, `fal:${e.status}`);
            else throw e;
          }
        } else if (age > c.stuckMin) await timeout();
        else await db.query(`UPDATE render_jobs SET claimed_at = NULL WHERE id = $1`, [id]);
      } catch (e) {
        app.log.warn({ render: { job: id, msg: e.message } }, 'render: holat soʻralmadi');
        if (age > c.stuckMin) await timeout(); else await db.query(`UPDATE render_jobs SET claimed_at = NULL WHERE id = $1`, [id]);
      }
    }
    return { checked };
  }

  /** Brauzerga ish koʻrinishi: natija va eskiz — qisqa muddatli GET havolalari */
  /** owner: true — egasiga xato sababi (err: «fal: …», «submit: …») ham koʻrinadi; boshqalarga faqat umumiy matn */
  async function view(job, assets, full = true, owner = false) {
    const a = (role) => assets.find((x) => x.role === role);
    const out = a('out'), th = a('thumb');
    return {
      id: String(job.id), status: job.status, engine: job.engine, source: job.source, coins: job.coins,
      created: job.created_at, finished: job.finished_at, downgraded: !!job.params?.downgraded,
      ...(job.params?.sayr ? sayr.pending(job.status) : {}),
      params: { subj: job.params?.subj, style: job.params?.style, fid: job.params?.fid, refs: job.params?.refs?.length ?? 0, ...(job.params?.view ? { view: job.params.view } : {}), ...(job.params?.from ? { from: String(job.params.from), factor: job.params.factor } : {}), ...(job.params?.dur ? { motion: job.params.motion, dur: job.params.dur, life: job.params.life ?? [] } : {}) }, tag: job.params?.tag ?? null,
      ...(job.status === 'failed' || job.status === 'refunded' ? { error: 'render bajarilmadi', ...(owner && job.err ? { errDetail: String(job.err) } : {}) } : {}),
      ...(th ? { thumb: c.r2.presignGet(th.r2_key, c.getTtl) } : {}),
      ...(full && out ? { out: c.r2.presignGet(out.r2_key, c.getTtl), w: out.w, h: out.h, prompt: job.prompt } : {}),
    };
  }

  app.get('/render/jobs/:id', guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new RenderError(400, 'bad_id', 'ish notoʻgʻri');
    const { rows } = await db.query(`SELECT * FROM render_jobs WHERE id = $1 AND user_id = $2`, [id, u.id]);
    if (!rows.length) throw new RenderError(404, 'not_found', 'ish topilmadi');
    const as = await db.query(`SELECT role, r2_key, w, h FROM render_assets WHERE job_id = $1`, [id]);
    reply.header('cache-control', 'no-store');
    return view(rows[0], as.rows, true, isOwner(u));
  }));

  /** 18.11: natija faylini server orqali uzatish — R2 da CORS yoʻq, shuning uchun brauzer
   *  presigned havolani fetch/canvas bilan oʻqiy olmaydi (PNG saqlash, Chizmadonga yuborish, asos qilish).
   *  ?dl=1 — «attachment» (toʻgʻridan-toʻgʻri yuklab olish havolasi sifatida ham ishlaydi). */
  app.get('/render/jobs/:id/file', guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new RenderError(400, 'bad_id', 'ish notoʻgʻri');
    const role = req.query?.role === 'thumb' ? 'thumb' : 'out';
    const { rows } = await db.query(`SELECT a.r2_key FROM render_assets a JOIN render_jobs j ON j.id = a.job_id WHERE a.job_id = $1 AND j.user_id = $2 AND a.role = $3`, [id, u.id, role]);
    if (!rows.length) throw new RenderError(404, 'not_found', 'fayl topilmadi');
    const r = await c.r2.get(rows[0].r2_key);
    if (!r) throw new RenderError(404, 'not_found', 'fayl topilmadi');
    const type = r.headers.get('content-type') || 'application/octet-stream';
    const ext = type.includes('jpeg') ? 'jpg' : type.includes('webp') ? 'webp' : type.includes('png') ? 'png' : type.includes('mp4') ? 'mp4' : type.includes('quicktime') ? 'mov' : 'bin';
    reply.header('content-type', type).header('cache-control', 'private, max-age=3600');
    const len = r.headers.get('content-length'); if (len) reply.header('content-length', len);
    if (req.query?.dl) reply.header('content-disposition', `attachment; filename="render-${id}.${ext}"`);
    return reply.send(Buffer.from(await r.arrayBuffer()));
  }));

  app.get('/render/history', guard(async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    const limit = Math.min(60, Math.max(1, Number(req.query?.limit) || 30)), own = isOwner(u);
    const { rows } = await db.query(`SELECT * FROM render_jobs WHERE user_id = $1 ORDER BY id DESC LIMIT $2`, [u.id, limit]);
    const ids = rows.map((r) => r.id);
    const as = ids.length ? (await db.query(`SELECT job_id, role, r2_key, w, h FROM render_assets WHERE job_id = ANY($1::bigint[]) AND role IN ('thumb', 'out')`, [ids])).rows : [];
    reply.header('cache-control', 'no-store');
    return { items: await Promise.all(rows.map((j) => view(j, as.filter((a) => String(a.job_id) === String(j.id)), false, own))) };
  }));

  let timer = null;
  if (c && c.sweepMs > 0 && c.sweep !== false) {
    timer = setInterval(() => { void sweep().catch((e) => app.log.error(e)); }, c.sweepMs);
    timer.unref?.();
  }
  app.addHook('onClose', async () => { if (timer) clearInterval(timer); await Promise.allSettled([...pending]); });
  app.decorate('render', { sweep, flush: () => Promise.allSettled([...pending]), enabled: !!c });
}
