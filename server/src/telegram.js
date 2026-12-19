/* Telegram bot (18.12): jamoa bildirishnomalarini Telegramga yuborish.
   Ulash: foydalanuvchi ilovada «Telegramga ulash» ni bosadi → bir martalik kod bilan t.me/<bot>?start=<kod>
   havolasi ochiladi → bot /start <kod> ni oladi va chatni shu hisobga bogʻlaydi. /stop — uzish.
   Sozlama (.env): TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_NAME, TELEGRAM_WEBHOOK_SECRET. Boʻlmasa — oʻchiq
   (GET /me/telegram → enabled: false, push hech narsa qilmaydi). Token faqat serverdagi .env da. */
import { randomBytes, timingSafeEqual } from 'node:crypto';

const CODE_TTL = 15 * 60e3;
const CODE_RE = /^[a-f0-9]{24}$/;

/** bildirishnoma matni — foydalanuvchi tilida (uz/en/ru), qolganlari inglizcha */
const T = {
  uz: { mention: '${a} sizni eslatdi', reply: '${a} javob yozdi', assign: '${a} sizni masʼul qildi', status: '${a} holatni oʻzgartirdi', resolved: '${a} mavzuni hal qildi', client: '${a} izoh qoldirdi', approve: '${a} loyihani maʼqulladi', open: 'Ochish', linked: 'Ulandi. Endi Archemistry Lab dagi jamoa bildirishnomalari shu yerga keladi. Uzish uchun /stop yozing.', unlinked: 'Uzildi. Bildirishnomalar endi kelmaydi.', bad: 'Havola eskirgan. Ilovada «Telegramga ulash» ni qayta bosing.', hello: 'Bu bot Archemistry Lab jamoa bildirishnomalarini yuboradi. Ulash uchun ilovada qoʻngʻiroqcha → «Telegramga ulash» ni bosing.' },
  en: { mention: '${a} mentioned you', reply: '${a} replied', assign: '${a} assigned you', status: '${a} changed the status', resolved: '${a} resolved the thread', client: '${a} left a comment', approve: '${a} approved the project', open: 'Open', linked: 'Connected. Archemistry Lab team notifications will now arrive here. Send /stop to disconnect.', unlinked: 'Disconnected. Notifications will no longer arrive.', bad: 'The link has expired. Press «Connect Telegram» in the app again.', hello: 'This bot sends Archemistry Lab team notifications. To connect, open the bell in the app → «Connect Telegram».' },
  ru: { mention: '${a} упомянул(а) вас', reply: '${a} ответил(а)', assign: '${a} назначил(а) вас ответственным', status: '${a} изменил(а) статус', resolved: '${a} закрыл(а) обсуждение', client: '${a} оставил(а) комментарий', approve: '${a} одобрил(а) проект', open: 'Открыть', linked: 'Подключено. Уведомления команды Archemistry Lab теперь будут приходить сюда. Чтобы отключить, отправьте /stop.', unlinked: 'Отключено. Уведомления больше не придут.', bad: 'Ссылка устарела. Нажмите «Подключить Telegram» в приложении ещё раз.', hello: 'Этот бот присылает уведомления команды Archemistry Lab. Чтобы подключить, откройте колокольчик в приложении → «Подключить Telegram».' },
};
const L = (lang) => T[lang] ?? T.uz;
const fill = (s, v) => s.replace(/\$\{(\w+)\}/g, (_, k) => v[k] ?? '');
/** pochtaning @ dan oldingi qismi yoki telefonning oxirgi 4 raqami — begonaga toʻliq manzil koʻrsatilmaydi */
const shortWho = (w) => { const s = String(w ?? ''); if (!s) return '—'; if (s.startsWith('+')) return `…${s.slice(-4)}`; return s.includes('@') ? s.split('@')[0] : s; };
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function registerTelegram(app, { db, requireUser, limited, cfg = null, appUrl = 'https://archemistry.uz/app/', now = () => new Date() }) {
  const on = !!(cfg?.token && cfg?.botName);
  const doFetch = cfg?.fetchImpl ?? globalThis.fetch;
  const api = async (method, body) => {
    const r = await doFetch(`https://api.telegram.org/bot${cfg.token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let j = null; try { j = await r.json(); } catch { /* boʻsh javob */ }
    return { status: r.status, ok: !!j?.ok, body: j };
  };
  // chat_id BIGINT: pg uni satr qilib qaytaradi; Telegram id lari 52 bitdan oshmaydi
  const say = (chatId, text, extra = {}) => api('sendMessage', { chat_id: Number(chatId), text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

  const guard = (fn) => async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    return fn(u, req, reply);
  };
  const state = async (u) => {
    const { rows } = await db.query(`SELECT username, linked_at FROM tg_links WHERE user_id=$1`, [u.id]);
    return { enabled: on, bot: on ? cfg.botName : null, linked: !!rows[0], username: rows[0]?.username ?? null };
  };

  app.get('/me/telegram', guard(async (u) => state(u)));
  app.post('/me/telegram/link', guard(async (u, req, reply) => {
    if (!on) return reply.code(503).send({ error: 'tg_off', message: 'Telegram bot hali sozlanmagan' });
    if (limited(`tg:${u.id}`, 10)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const code = randomBytes(12).toString('hex');
    await db.query(`DELETE FROM tg_codes WHERE user_id=$1 OR expires_at < $2`, [u.id, now()]);
    await db.query(`INSERT INTO tg_codes (code, user_id, expires_at) VALUES ($1,$2,$3)`, [code, u.id, new Date(now().getTime() + CODE_TTL)]);
    return { url: `https://t.me/${cfg.botName}?start=${code}` };
  }));
  app.delete('/me/telegram', guard(async (u) => {
    const { rows } = await db.query(`DELETE FROM tg_links WHERE user_id=$1 RETURNING chat_id`, [u.id]);
    const lang = u.lang;
    if (on && rows[0]) void say(rows[0].chat_id, L(lang).unlinked).catch(() => undefined);
    return state(u);
  }));

  /* Telegram webhook: setWebhook secret_token bilan; sarlavha mos kelmasa — 401 */
  const secretOk = (h) => {
    const want = Buffer.from(String(cfg?.secret ?? '')), got = Buffer.from(String(h ?? ''));
    return want.length > 0 && want.length === got.length && timingSafeEqual(want, got);
  };
  app.post('/telegram/webhook', async (req, reply) => {
    if (!on || !secretOk(req.headers['x-telegram-bot-api-secret-token'])) return reply.code(401).send({ ok: false });
    const m = req.body?.message;
    const chatId = m?.chat?.id, text = String(m?.text ?? '').trim();
    if (!chatId || m.chat.type !== 'private' || !text.startsWith('/')) return { ok: true };
    const [cmd, arg] = text.split(/\s+/, 2);
    try {
      if (cmd === '/start' && arg && CODE_RE.test(arg)) {
        const { rows } = await db.query(`DELETE FROM tg_codes WHERE code=$1 AND expires_at >= $2 RETURNING user_id`, [arg, now()]);
        const uid = rows[0]?.user_id;
        if (!uid) { await say(chatId, L(m.from?.language_code).bad); return { ok: true }; }
        // bitta chat — bitta hisob: chat boshqa hisobga ulangan boʻlsa, oʻsha ulanish olib tashlanadi
        await db.query(`DELETE FROM tg_links WHERE chat_id=$1 AND user_id<>$2`, [chatId, uid]);
        await db.query(`INSERT INTO tg_links (user_id, chat_id, username, linked_at) VALUES ($1,$2,$3,$4)
                        ON CONFLICT (user_id) DO UPDATE SET chat_id=EXCLUDED.chat_id, username=EXCLUDED.username, linked_at=EXCLUDED.linked_at`,
          [uid, chatId, m.from?.username ?? null, now()]);
        const lang = (await db.query(`SELECT lang FROM users WHERE id=$1`, [uid])).rows[0]?.lang;
        await say(chatId, L(lang).linked);
      } else if (cmd === '/stop') {
        await db.query(`DELETE FROM tg_links WHERE chat_id=$1`, [chatId]);
        await say(chatId, L(m.from?.language_code).unlinked);
      } else if (cmd === '/start' || cmd === '/help') {
        await say(chatId, L(m.from?.language_code).hello);
      }
    } catch (e) { req.log.error({ err: e }, 'telegram webhook'); }
    return { ok: true };
  });

  /** bildirishnomani Telegramga yuboradi (kutmaydi, xato bildirishnomani toʻxtatmaydi).
      who — pochta yoki +998 telefon; owner — loyiha egasimi (havola turi uchun) */
  async function push({ who, kind, actor, text, name, sk, id, owner }) {
    if (!on || !who) return;
    const { rows } = await db.query(`SELECT l.chat_id, u.lang FROM tg_links l JOIN users u ON u.id = l.user_id WHERE u.email=$1 OR u.phone=$1`, [who]);
    for (const r of rows) {
      const t = L(r.lang);
      const head = fill(t[kind] ?? t.client, { a: esc(shortWho(actor)) });
      const body = [`<b>${head}</b>`, text ? `«${esc(String(text).slice(0, 300))}»` : null, `<i>${esc(name ?? '')}</i>`].filter(Boolean).join('\n');
      const url = owner || !sk ? `${appUrl}#/p/${encodeURIComponent(id)}` : `${appUrl}#/s/${sk}`;
      try {
        const res = await say(r.chat_id, body, { reply_markup: { inline_keyboard: [[{ text: t.open, url }]] } });
        // foydalanuvchi botni bloklagan yoki chat yoʻq — ulanishni olib tashlaymiz
        if (res.status === 403 || (res.status === 400 && /chat not found/i.test(res.body?.description ?? ''))) await db.query(`DELETE FROM tg_links WHERE chat_id=$1`, [r.chat_id]);
      } catch (e) { app.log.warn({ err: e }, 'telegram push'); }
    }
  }

  /** ishga tushganda webhookni oʻrnatadi (url — https://api.archemistry.uz/telegram/webhook) */
  async function setWebhook(url) {
    if (!on || !cfg.secret) return null;
    return api('setWebhook', { url, secret_token: cfg.secret, allowed_updates: ['message'], drop_pending_updates: true });
  }

  return { push, setWebhook, enabled: on };
}
