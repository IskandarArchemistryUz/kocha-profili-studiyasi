/* Ovozni matnga aylantirish (23.12.2026, egasi: Master reja va Binokorda vazifani ovoz bilan berish — brauzerda ham,
   desktop ilovada ham, iPhone da ham). Brauzerning oʻz tanishi bor joyda (Chrome) server chaqirilmaydi.
   Oqim: brauzer 16 kHz mono WAV yozadi → POST /speech/url (presigned PUT) → R2 → POST /speech → fal (ElevenLabs Scribe v2) → matn.
   API orqali yuborilmaydi: nginx tanani 128 KB bilan cheklaydi. Ovoz tanilgach darhol oʻchiriladi, matn hech qayerga yozilmaydi.
   Pul himoyasi: davomiylik WAV hajmidan aniq hisoblanadi, kunlik vaqt hisob boʻyicha va butun sayt boʻyicha qulf ostida band qilinadi. */
import { randomUUID } from 'node:crypto';
import { FalError } from './render/fal.js';
import { dayStart } from './agent.js';

export const SPEECH_DEFAULTS = Object.freeze({
  maxSec: 60,            // bitta yozuv
  userSec: 600,          // hisob boʻyicha kuniga (SPEECH_USER_SEC)
  dailyUsd: 3,           // butun sayt boʻyicha kuniga (SPEECH_DAILY_USD)
  uploadTtl: 120,        // presigned PUT
});
export const MODEL = 'fal-ai/elevenlabs/speech-to-text/scribe-v2';
/** $0.008 / daqiqa (fal, 23.12.2026) */
const MICRO_PER_SEC = 8000 / 60;
const LANGS = Object.freeze({ uz: 'uzb', ru: 'rus', en: 'eng', es: 'spa', pt: 'por', fr: 'fra', az: 'aze', uk: 'ukr', tr: 'tur', kk: 'kaz' });
const RATE = 16000, BPS = RATE * 2, HEAD = 44, OFF_MSG = 'Ovozni tanish vaqtincha ishlamayapti';

class SpeechError extends Error {
  constructor(status, code, msg) { super(msg); this.status = status; this.code = code; }
}

/** WAV davomiyligi (s) yoki null. Faqat brauzer modulimiz yozadigan koʻrinish: PCM16, mono, 16 kHz, 44 baytlik sarlavha —
 *  siqilgan yoki sekin chastotali fayl kelsa, hisoblangan vaqt va fal hisobi mos kelmay qolardi */
export function wavSec(b) {
  if (b.length <= HEAD || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.toString('latin1', 36, 40) !== 'data') return null;
  if (b.readUInt32LE(16) !== 16 || b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== RATE || b.readUInt16LE(34) !== 16) return null;
  return b.readUInt32LE(40) === b.length - HEAD ? (b.length - HEAD) / BPS : null;
}

export function registerSpeech(app, { db, requireUser, optionalUser, isOwner, limited, cfg, now }) {
  const c = cfg?.fal && cfg?.r2 ? { ...SPEECH_DEFAULTS, ...cfg } : null;
  const maxBytes = HEAD + BPS * (c?.maxSec ?? SPEECH_DEFAULTS.maxSec);
  const today = () => dayStart(now()).toISOString();
  const told = new Map();   // xabar turi → kun: egasiga kuniga bir marta
  const notify = (k, subject, text) => {
    if (told.get(k) === today()) return; told.set(k, today());
    try { void Promise.resolve(c.notify?.(subject, text)).catch(() => {}); } catch { /* xabar ixtiyoriy */ }
  };
  const guard = (fn) => async (req, reply) => {
    try {
      const u = await requireUser(req, reply); if (!u) return;
      if (!c) throw new SpeechError(503, 'speech_off', OFF_MSG);
      reply.header('cache-control', 'no-store');
      return await fn(u, req.body ?? {}, req);
    } catch (e) {
      if (e instanceof SpeechError) return reply.code(e.status).send({ error: e.code, message: e.message });
      throw e;
    }
  };
  const used = async (userId, q = db) => Number((await q.query(`SELECT seconds FROM speech_days WHERE user_id = $1 AND day = $2`, [userId, today()])).rows[0]?.seconds ?? 0);
  const left = async (u) => (isOwner(u) ? null : Math.max(0, Math.floor(c.userSec - await used(u.id))));
  const limitErr = () => new SpeechError(429, 'speech_limit', 'bugungi ovoz vaqti tugadi — ertaga yangilanadi, vazifani yozib yuborsangiz boʻladi');

  /** Vaqtni band qilish: ikki chegara ham qulf ostida tekshiriladi, parallel soʻrovlar oshib ketmaydi */
  async function hold(u, sec) {
    const own = isOwner(u), day = today();
    await db.tx(async (q) => {
      await q.query(`INSERT INTO budget_lock (k) VALUES ('speech') ON CONFLICT DO NOTHING`);
      await q.query(`SELECT k FROM budget_lock WHERE k = 'speech' FOR UPDATE`);
      if (!own) {
        if (await used(u.id, q) + sec > c.userSec) throw limitErr();
        const all = Number((await q.query(`SELECT COALESCE(SUM(seconds), 0) AS s FROM speech_days WHERE day = $1 AND NOT owner`, [day])).rows[0].s);
        if ((all + sec) * MICRO_PER_SEC > c.dailyUsd * 1e6) throw new SpeechError(503, 'speech_budget', OFF_MSG);
      }
      await q.query(`INSERT INTO speech_days (user_id, day, owner, seconds, n) VALUES ($1, $2, $3, $4, 1)
        ON CONFLICT (day, user_id) DO UPDATE SET seconds = speech_days.seconds + EXCLUDED.seconds, n = speech_days.n + 1`, [u.id, day, own, sec]);
    });
    return () => db.query(`UPDATE speech_days SET seconds = GREATEST(0, seconds - $3), n = GREATEST(0, n - 1) WHERE user_id = $1 AND day = $2`, [u.id, day, sec]);
  }

  /** Brauzer mikrofonni ochishdan oldin soʻraydi: yoqilganmi, kirilganmi, bugun qancha vaqt qoldi */
  app.get('/speech/config', async (req, reply) => {
    reply.header('cache-control', 'no-store');
    let u = null;
    try { u = await optionalUser(req); } catch { /* kirmagan */ }
    return { enabled: !!c, maxSec: c?.maxSec ?? SPEECH_DEFAULTS.maxSec, langs: Object.keys(LANGS), user: !!u, leftSec: c && u ? await left(u) : null };
  });

  app.post('/speech/url', guard(async (u, b) => {
    if (limited(`nutq:${u.id}`, 30)) throw new SpeechError(429, 'rate', 'juda koʻp soʻrov');
    if (!Number.isInteger(b.bytes) || b.bytes <= HEAD) throw new SpeechError(400, 'bad_audio', 'yozuv boʻsh');
    if (b.bytes > maxBytes) throw new SpeechError(413, 'too_long', `yozuv ${c.maxSec} soniyadan oshmasin`);
    if (await left(u) === 0) throw limitErr();
    // in/ — R2 da eskirgan kirishlar oʻzi oʻchadi: brauzer yuklab, davom etmasa ham ovoz qolib ketmaydi
    const key = `in/u${u.id}/nutq-${randomUUID()}.wav`, p = c.r2.presignPut(key, { type: 'audio/wav', bytes: b.bytes, expires: c.uploadTtl });
    return { key, url: p.url, method: 'PUT', headers: p.headers, expiresIn: c.uploadTtl };
  }));

  app.post('/speech', guard(async (u, b, req) => {
    if (limited(`nutq:${u.id}`, 30)) throw new SpeechError(429, 'rate', 'juda koʻp soʻrov');
    const key = typeof b.key === 'string' ? b.key : '';
    if (/^in\/u(\d+)\/nutq-[0-9a-f-]{36}\.wav$/.exec(key)?.[1] !== String(u.id)) throw new SpeechError(400, 'bad_key', 'yozuv topilmadi');
    try {
      const lang = Object.hasOwn(LANGS, b.lang) ? LANGS[b.lang] : null;
      if (!lang) throw new SpeechError(400, 'bad_lang', 'til notoʻgʻri');
      const r = await c.r2.get(key);
      if (!r) throw new SpeechError(400, 'no_audio', 'yozuv yuklanmagan');
      if (Number(r.headers.get('content-length')) > maxBytes) throw new SpeechError(413, 'too_long', `yozuv ${c.maxSec} soniyadan oshmasin`);
      const sec = wavSec(Buffer.from(await r.arrayBuffer()));
      if (!sec) throw new SpeechError(400, 'bad_audio', 'yozuv oʻqilmadi');
      const s = Math.max(0.1, Math.ceil(sec * 10) / 10), refund = await hold(u, s).catch((e) => {
        if (e.code === 'speech_budget') notify('budget', 'ovoz: kunlik chegara', `Ovozni tanish bugun $${c.dailyUsd} ga yetdi va ertagacha toʻxtadi. Chegara: SPEECH_DAILY_USD.`);
        throw e;
      });
      try {
        const j = await c.fal.run(MODEL, { audio_url: c.r2.presignGet(key, 300), language_code: lang, tag_audio_events: false, diarize: false });
        return { text: String(j?.text ?? '').trim(), sec: s, leftSec: await left(u) };
      } catch (e) {
        await refund();
        if (!(e instanceof FalError)) throw e;
        req.log.warn({ speech: { kind: e.kind, status: e.status, sec: s } }, 'ovoz tanilmadi');
        if (e.kind === 'balance') { notify('balance', 'fal balansi tugadi', 'Ovozni tanish toʻxtadi: fal.ai hisobini toʻldiring.'); throw new SpeechError(503, 'speech_off', OFF_MSG); }
        throw new SpeechError(502, 'speech_fail', 'ovoz tanilmadi — yana bir marta ayting');
      }
    } finally { await c.r2.del(key).catch((e) => req.log.error({ err: e }, 'ovoz oʻchirilmadi')); }
  }));
}
