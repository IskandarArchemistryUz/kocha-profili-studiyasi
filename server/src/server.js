/* Ishga tushirish: node src/server.js
   Muhit oʻzgaruvchilari (.env.example ga qarang). Maxfiy qiymatlar repoga yozilmaydi. */
import { SIGNUP_BONUS } from './prices.js';
import pg from 'pg';
import { fromPool, migrate } from './db.js';
import { pruneEvents } from './events.js';
import { buildApp } from './app.js';
import { makeSender, makeInviter } from './mailer.js';
import { makeGoogleVerifier } from './google.js';
import { makeCache } from './data/cache.js';
import { makeEra5 } from './data/era5.js';
import { makePower } from './data/power.js';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { makeFal } from './render/fal.js';
import { makeR2 } from './render/r2.js';
import { makeGeoIp } from './geoip.js';

const env = process.env;
const need = (k) => { if (!env[k]) { console.error(`${k} berilmagan`); process.exit(1); } return env[k]; };

const pool = new pg.Pool({ connectionString: need('DATABASE_URL'), max: 10 });
const db = fromPool(pool);
await migrate(db);
// foydalanish hodisalari: 400 kundan eskisini kuniga bir marta tozalash
const prune = () => pruneEvents(db).catch((e) => console.error('events prune', e));
void prune(); setInterval(prune, 24 * 3600e3).unref();

// Egasiga xabar (render chegarasi, fal balansi): SMTP boʻlsa — pochta, boʻlmasa — jurnal
const ownerMails = (env.OWNER_EMAILS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const mailer = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
const notifyOwner = async (subject, text) => {
  console.warn(`[egasiga] ${subject}: ${text}`);
  if (mailer && ownerMails.length) await mailer.sendMail({ from: env.MAIL_FROM || 'Archemistry Lab <kod@archemistry.uz>', to: ownerMails.join(','), subject: `Archemistry Lab — ${subject}`, text });
};
// Render: FAL_KEY va R2 toʻliq boʻlmasa — oʻchiq (/render/* → 503 «Render vaqtincha ishlamayapti»)
const r2On = !!(env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);
const r2 = r2On ? makeR2({ accountId: env.R2_ACCOUNT_ID.trim(), keyId: env.R2_ACCESS_KEY_ID.trim(), secret: env.R2_SECRET_ACCESS_KEY.trim(), bucket: (env.R2_BUCKET || 'archemistry-render').trim() }) : null;
const renderOn = !!(env.FAL_KEY && r2On);
if (!renderOn) console.warn('render: FAL_KEY yoki R2_* berilmagan — render oʻchiq');

// 18.11: IP → davlat (DB-IP Lite, CC BY 4.0); kuniga bir marta tekshiriladi, oyda bir yangilanadi. GEOIP=0 — oʻchiq
const geoip = env.GEOIP === '0' ? null : makeGeoIp({ dir: env.GEOIP_DIR || fileURLToPath(new URL('../geoip', import.meta.url)) });
if (geoip) { void geoip.refresh(); setInterval(() => void geoip.refresh(), 24 * 3600e3).unref(); }
const app = await buildApp({
  dwgDir: env.DWG_READER_DIR === '0' ? null :
    env.DWG_READER_DIR || fileURLToPath(new URL('../node_modules/@mlightcad/libredwg-web/', import.meta.url)),
  db,
  pepper: need('OTP_PEPPER'),
  secret: need('TICKET_SECRET'),
  send: makeSender(env.OTP_SENDER || 'log'),
  invite: makeInviter(env.OTP_SENDER || 'log'),
  geoip,
  // Telegram bot (18.12): @BotFather dan token; boʻlmasa bildirishnomalar faqat ilovada
  telegram: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_BOT_NAME ? { token: env.TELEGRAM_BOT_TOKEN.trim(), botName: env.TELEGRAM_BOT_NAME.trim().replace(/^@/, ''), secret: (env.TELEGRAM_WEBHOOK_SECRET || '').trim() } : null,
  signupBonus: env.SIGNUP_BONUS !== undefined ? Math.max(0, parseInt(env.SIGNUP_BONUS, 10) || 0) : SIGNUP_BONUS,
  googleClientId: env.GOOGLE_CLIENT_ID || null,
  google: env.GOOGLE_CLIENT_ID ? makeGoogleVerifier(env.GOOGLE_CLIENT_ID) : null,
  payme: env.PAYME_MERCHANT_ID && env.PAYME_KEY ? { merchantId: env.PAYME_MERCHANT_ID, key: env.PAYME_KEY, test: env.PAYME_TEST === '1' } : null,
  click: env.CLICK_SERVICE_ID && env.CLICK_MERCHANT_ID && env.CLICK_SECRET ? { serviceId: env.CLICK_SERVICE_ID, merchantId: env.CLICK_MERCHANT_ID, secret: env.CLICK_SECRET } : null,
  multicard: env.MULTICARD_APP_ID && env.MULTICARD_SECRET && env.MULTICARD_STORE_ID ? {
    appId: env.MULTICARD_APP_ID.trim(), secret: env.MULTICARD_SECRET.trim(), storeId: env.MULTICARD_STORE_ID.trim(),
    base: env.MULTICARD_BASE || 'https://mesh.multicard.uz',
    callbackUrl: env.MULTICARD_CALLBACK_URL || 'https://api.archemistry.uz/pay/multicard/callback',
    mxik: env.OFD_MXIK || '10305008002000000', packageCode: env.OFD_PACKAGE_CODE || '1514296',
    unit: env.MULTICARD_AMOUNT_UNIT === 'sum' ? 'sum' : 'tiyin',
    ips: (env.MULTICARD_IPS ?? '195.158.26.90').split(',').map((s) => s.trim()).filter(Boolean),
  } : null,
  returnUrl: env.PAY_RETURN_URL || 'https://archemistry.uz/app/',
  origins: (env.ORIGINS || 'https://archemistry.uz,https://www.archemistry.uz').split(','),
  cookieDomain: env.COOKIE_DOMAIN || undefined,
  // hudud ma'lumoti keshi: sukut — server/cache (xizmat faqat /srv/archemistry/server ga yoza oladi), 20 GB
  data: { cache: makeCache({ dir: env.DATA_CACHE_DIR || fileURLToPath(new URL('../cache', import.meta.url)), maxBytes: Number(env.DATA_CACHE_GB || 20) * 2 ** 30 }), era5: makeEra5({ key: env.CDS_API_KEY || null }), power: env.NASA_POWER === '0' ? null : makePower(),
    // tayyor maʼlumot fayllari nusxasi: sukut — server/files (kesh kabi, xizmat yoza oladigan joy)
    files: { dir: env.DATA_FILES_DIR || fileURLToPath(new URL('../files', import.meta.url)) } },
  mapKeys: { arcgis: env.ARCGIS_API_KEY || null },
  // agent «Maslahatchi»: kalit boʻlmasa oʻchiq. Narx/chegara — .env (AGENT_*), sukut agent.js: AGENT_DEFAULTS
  agent: env.ANTHROPIC_API_KEY ? {
    apiKey: env.ANTHROPIC_API_KEY.trim(),
    services: (env.AGENT_SERVICES || 'mr,joy,bk,ys').split(',').map((s) => s.trim()).filter(Boolean),
    models: { ...(env.AGENT_MODEL_SHORT ? { short: env.AGENT_MODEL_SHORT } : {}), ...(env.AGENT_MODEL_LONG ? { long: env.AGENT_MODEL_LONG, mid: env.AGENT_MODEL_LONG, img: env.AGENT_MODEL_LONG } : {}), ...(env.AGENT_MODEL_MID ? { mid: env.AGENT_MODEL_MID } : {}), ...(env.AGENT_MODEL_IMG ? { img: env.AGENT_MODEL_IMG } : {}) },
    ...(env.AGENT_PRICES ? { prices: JSON.parse(env.AGENT_PRICES) } : {}),
    ...(env.AGENT_FREE_DAILY_USD ? { freeDailyUsd: Number(env.AGENT_FREE_DAILY_USD) } : {}),
    ...(env.AGENT_DAILY_USD ? { dailyUsd: Number(env.AGENT_DAILY_USD) } : {}),
  } : null,
  render: renderOn ? {
    fal: makeFal({ key: env.FAL_KEY.trim() }),
    r2,
    hookUrl: `${(env.RENDER_HOOK_BASE || 'https://api.archemistry.uz').replace(/\/$/, '')}/render/hook`,
    dailyUsd: Number(env.RENDER_DAILY_USD_CAP || 20),
    notify: notifyOwner,
  } : null,
  // ovoz → matn (23.12): render bilan bir xil kalitlar (fal + R2). Chegaralar: SPEECH_USER_SEC (hisobga, kuniga), SPEECH_DAILY_USD (butun sayt)
  speech: renderOn ? {
    fal: makeFal({ key: env.FAL_KEY.trim(), timeoutMs: 25_000 }), r2, notify: notifyOwner,   // nginx 30 s kutadi
    ...(env.SPEECH_USER_SEC ? { userSec: Number(env.SPEECH_USER_SEC) } : {}), ...(env.SPEECH_DAILY_USD ? { dailyUsd: Number(env.SPEECH_DAILY_USD) } : {}),
  } : null,
  // loyihalar bulutda: R2 boʻlsa yoqiladi (projects/ prefiksi; render lifecycle faqat in/ ga tegadi)
  projects: r2On ? { r2, ...(env.PROJECTS_QUOTA_MB ? { quotaBytes: Number(env.PROJECTS_QUOTA_MB) * 2 ** 20 } : {}) } : null,
  owners: (env.OWNER_EMAILS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  secure: env.COOKIE_SECURE !== '0',
  logger: true,
});
await app.listen({ host: env.HOST || '127.0.0.1', port: Number(env.PORT || 8080) });
// Telegram webhookni har ishga tushishda oʻrnatamiz (manzil oʻzgarmasa — zarari yoʻq)
if (app.telegram.enabled) {
  const hook = env.TELEGRAM_WEBHOOK_URL || 'https://api.archemistry.uz/telegram/webhook';
  app.telegram.setWebhook(hook).then((r) => console.warn(`telegram webhook: ${r?.ok ? 'oʻrnatildi' : 'XATO ' + JSON.stringify(r?.body ?? r)}`)).catch((e) => console.error('telegram webhook', e));
}
