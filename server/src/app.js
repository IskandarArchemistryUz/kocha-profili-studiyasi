/* HTTP API (Fastify). Sayt (archemistry.uz) va API (api.archemistry.uz) bir domen ostida —
   sessiya HttpOnly cookie da, SameSite=Lax. */
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import { makePayments } from './payments.js';
import { makeAuth, AuthError } from './auth.js';
import { makeWallet, WalletError } from './wallet.js';
import { registerDwg } from './dwg/routes.js';
import { registerData } from './data/routes.js';
import { ownerStats, grantCoins, ownerUser, ownerReveal, geoOf } from './owner.js';
import { listNotices, markSeen, giftSignupAll } from './notices.js';
import { parseBatch, insertEvents, eventStats } from './events.js';
import { loyihaYoz, sarfYoz, hududHisobi } from './hudud.js';
import { makePrivate, parseBbox, PrivateError } from './private.js';
import { registerAgent } from './agent.js';
import { registerRender } from './render/routes.js';
import { registerSpeech } from './speech.js';
import { registerProjects } from './projects.js';
import { registerCollab } from './collab.js';
import { registerTelegram } from './telegram.js';
import { CTX_AREA, RENDER_COINS, AGENT_COINS, AGENT_FREE_PER_WEEK, ITEMS, TRIALS, TRIALS_PER_WEEK, GEN_FREE, VARIANT_FREE, PACKS, priceOf, projectCap, PriceError } from './prices.js';

export const COOKIE = 'ks_sess';

/**
 * @param {object} o
 * @param {object} o.db           db.js dagi interfeys
 * @param {string} o.pepper       OTP xeshi uchun maxfiy qoʻshimcha
 * @param {string} o.secret       ruxsatnoma imzosi uchun kalit
 * @param {(t:{kind:string,value:string}, code:string)=>Promise<void>} o.send  kod yuboruvchi
 * @param {((credential:string)=>Promise<object>)|null} [o.google]  Google ID token tekshiruvchi (google.js)
 * @param {string|null} [o.googleClientId]  brauzerga beriladi (ochiq qiymat)
 * @param {string[]} o.origins    ruxsat etilgan sayt manzillari (CORS)
 * @param {string} [o.cookieDomain] masalan '.archemistry.uz'
 * @param {boolean} [o.secure]    cookie Secure (ishda — true)
 * @param {{cache: object, fetchImpl?: Function, servers?: string[]}|null} [o.data]  hudud ma'lumoti keshi (data/cache.js); null — /data/* yo'q
 * @param {{arcgis?: string|null}} [o.mapKeys]  brauzerga beriladigan ochiq xarita kalitlari (ARCGIS_API_KEY)
 * @param {string|null} [o.dwgDir] serverdagi DWG oʻquvchi papkasi. Boʻlmasa yoʻnalish oʻchiq.
 * @param {object|null} [o.agent] agent «Maslahatchi» sozlamasi (agent.js: apiKey, services, …); null — agent oʻchiq
 * @param {object|null} [o.render] render navbati (render/routes.js: fal, r2, hookUrl, dailyUsd, notify …); null — «Render vaqtincha ishlamayapti»
 * @param {object|null} [o.speech] ovozni matnga aylantirish (speech.js: fal, r2, userSec, dailyUsd, notify); null — oʻchiq
 * @param {((o:object)=>Promise<void>)|null} [o.invite] jamoaga taklif xati yuboruvchi (mailer.js: makeInviter); null — xat yuborilmaydi
 * @param {number} [o.signupBonus] yangi hisobga bir martalik sovgʻa tanga (ledger reason 'signup'); 0 — yoʻq
 * @param {string[]} [o.owners]   egasi pochtalari (OWNER_EMAILS): /me da owner: true — ilova suv belgisisiz ishlaydi
 */
export async function buildApp({ db, pepper, secret, send, google = null, googleClientId = null, payme = null, click = null, multicard = null, fetchImpl, returnUrl, origins, cookieDomain, secure = true, owners = [], data = null, dwgDir = null, mapKeys = {}, agent = null, render = null, speech = null, projects = null, invite = null, telegram = null, signupBonus = 0, geoip = null, now, logger = false, trustProxy = '127.0.0.1,::1' }) {
  // 18.12 (audit C44): faqat oʻz nginx imiz (shu mashina) ishonchli proksi. `true` da mijoz yozgan X-Forwarded-For ning birinchi
  // manzili req.ip boʻlardi — barcha IP chegaralari (kod soʻrash, Overpass, havola) soxta sarlavha bilan chetlab oʻtilardi.
  const app = Fastify({ logger, trustProxy, bodyLimit: 64 * 1024 });
  const auth = makeAuth({ db, pepper, send, now });
  const wallet = makeWallet({ db, secret, now });
  /** Yangi hisob — bir martalik sovgʻa; (user, 'signup', 'signup') takrorlanmaydi. Xato kirishni toʻxtatmaydi. */
  async function welcome(r, log) {
    if (!r.isNew || !(signupBonus > 0)) return;
    try { await wallet.credit(r.userId, signupBonus, 'signup', 'signup', 'Roʻyxatdan oʻtish sovgʻasi'); }
    catch (e) { log?.error?.({ err: e }, 'signup bonus'); }
  }
  const OWN = new Set(owners.map((e) => String(e).trim().toLowerCase()).filter(Boolean));

  await app.register(cookie);
  await app.register(formbody);   // Click soʻrovlari — application/x-www-form-urlencoded
  await app.register(cors, { origin: origins, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'] });

  const setSession = (reply, token) => reply.setCookie(COOKIE, token, {
    httpOnly: true, secure, sameSite: 'lax', path: '/', domain: cookieDomain, maxAge: 60 * 864e2,
  });

  // IP boʻyicha oddiy cheklov: kod soʻrash — daqiqasiga 5 ta
  const hits = new Map();
  const limited = (ip, max = 5, winMs = 60e3) => {
    const t = Date.now(), a = (hits.get(ip) || []).filter((x) => t - x < winMs);
    a.push(t); hits.set(ip, a);
    if (hits.size > 5e4) hits.clear();
    return a.length > max;
  };

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AuthError || err instanceof WalletError || err instanceof PriceError || err instanceof PrivateError) {
      const status = err.code === 'insufficient' ? 402 : err.code === 'rate' || err.code === 'cooldown' ? 429 : err.code === 'not_found' ? 404 : 400;
      return reply.code(status).send({ error: err.code ?? 'bad_request', message: err.message, need: err.need, balance: err.balance });
    }
    if (err.validation) return reply.code(400).send({ error: 'bad_request', message: err.message });
    req.log.error(err);
    return reply.code(500).send({ error: 'server', message: 'server xatosi' });
  });

  async function requireUser(req, reply) {
    const u = await auth.userByToken(req.cookies[COOKIE]);
    if (!u) { reply.code(401).send({ error: 'auth', message: 'tizimga kiring' }); return null; }
    return u;
  }

  app.get('/health', async () => ({ ok: true }));
  // brauzer uchun ochiq xarita kalitlari (referrer bilan cheklangan; repoga yozilmaydi — .env dan)
  app.get('/config/maps', async (req, reply) => { reply.header('cache-control', 'public, max-age=3600'); return { arcgis: mapKeys.arcgis || null }; });

  app.get('/prices', async () => ({ items: ITEMS, trials: TRIALS, trialsPerWeek: TRIALS_PER_WEEK, signupBonus, genFree: GEN_FREE, variantFree: VARIANT_FREE, caps: [3, 10, 25, 60, 150, Infinity].map(ha => ({ ha: Number.isFinite(ha) ? ha : null, coins: projectCap(ha) })), packs: PACKS, render: RENDER_COINS, ctxArea: CTX_AREA }));

  app.post('/quote', async (req) => {
    const { items, areaHa } = req.body ?? {};
    return priceOf(items, areaHa);
  });

  app.post('/auth/code', async (req, reply) => {
    if (limited(req.ip)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const r = await auth.requestCode(req.body?.target, req.body?.lang);
    return { sent: true, kind: r.kind };
  });

  app.post('/auth/verify', async (req, reply) => {
    if (limited('v:' + req.ip, 20)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const r = await auth.verifyCode(req.body?.target, req.body?.code, geoOf(req.headers, req.ip, geoip));
    setSession(reply, r.token);
    await welcome(r, req.log);
    return { ok: true, isNew: r.isNew, bonus: r.isNew ? signupBonus : 0 };
  });

  /** Brauzerga: qaysi kirish usullari yoqilgan */
  app.get('/auth/config', async () => ({ email: true, phone: false, google: googleClientId }));

  app.post('/auth/google', async (req, reply) => {
    if (!google) return reply.code(404).send({ error: 'google_off', message: 'Google bilan kirish yoqilmagan' });
    if (limited('g:' + req.ip, 20)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    let claims;
    try { claims = await google(req.body?.credential); }
    catch { return reply.code(401).send({ error: 'google', message: 'Google tokeni tasdiqlanmadi' }); }
    const r = await auth.loginGoogle(claims, geoOf(req.headers, req.ip, geoip));
    setSession(reply, r.token);
    await welcome(r, req.log);
    return { ok: true, isNew: r.isNew, bonus: r.isNew ? signupBonus : 0 };
  });

  app.post('/auth/logout', async (req, reply) => {
    await auth.logout(req.cookies[COOKIE]);
    reply.clearCookie(COOKIE, { path: '/', domain: cookieDomain });
    return { ok: true };
  });

  app.get('/me', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    return { id: u.id, email: u.email, phone: u.phone, name: u.name ?? null, balance: await wallet.balance(u.id), trialsLeft: await wallet.trialsLeft(u.id), owner: !!u.email && OWN.has(u.email.toLowerCase()), notices: await listNotices(db, u.id) };
  });

  // Sovgʻa xabari koʻrildi (notices.js)
  app.post('/me/notices/seen', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    return { ok: await markSeen(db, u.id, req.body?.upTo) };
  });

  // Egasi paneli — faqat OWNER_EMAILS dagi hisob; boshqalarga 403
  app.get('/owner/stats', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!u.email || !OWN.has(u.email.toLowerCase())) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    reply.header('cache-control', 'no-store');
    return ownerStats(db, now ? now() : new Date());
  });

  const isOwner = (u) => !!u.email && OWN.has(u.email.toLowerCase());

  // Foydalanish hodisalari (brauzerdan sendBeacon — text/plain JSON). Javob har doim 204; egasi va robotlar yozilmaydi.
  app.addContentTypeParser('text/plain', { parseAs: 'string', bodyLimit: 32 * 1024 }, (req, body, done) => done(null, body));
  app.post('/ev', { logLevel: 'warn' }, async (req, reply) => {
    if (limited('e:' + req.ip, 120)) return reply.code(204).send();
    const b = parseBatch(req.body);
    if (!b || !b.rows.length) return reply.code(204).send();
    let u = null;
    try { u = await auth.userByToken(req.cookies[COOKIE]); } catch { /* sessiyasiz ham yoziladi */ }
    if (u && isOwner(u)) return reply.code(204).send();
    await insertEvents(db, b, u?.id ?? null, geoOf(req.headers, req.ip, geoip)?.country ?? null);
    return reply.code(204).send();
  });

  // Egasi: voronka, qaytish, eng koʻp harakatlar (alohida — /owner/stats ni sekinlashtirmasin)
  app.get('/owner/usage', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!isOwner(u)) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    reply.header('cache-control', 'no-store');
    return eventStats(db, now ? now() : new Date());
  });
  // Foydalanish xaritasi: yangi loyiha hududi. Hisob soʻralmaydi va yozilmaydi (sessiya faqat egasini chiqarib tashlash uchun); javob har doim 204
  app.post('/hudud', { logLevel: 'warn' }, async (req, reply) => {
    if (limited('h:' + req.ip, 20)) return reply.code(204).send();
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    let u = null;
    try { u = await auth.userByToken(req.cookies[COOKIE]); } catch { /* sessiyasiz ham sanaladi */ }
    if (!(u && isOwner(u))) await xaritaga(req, () => loyihaYoz(db, b?.h, b?.oy, now ? now() : new Date()));
    return reply.code(204).send();
  });
  /** Statistika yozilmay qolsa ham toʻlov va yuklash toʻxtamaydi */
  const xaritaga = (req, yoz) => yoz().catch((e) => req.log.warn({ err: e.message }, 'foydalanish xaritasi yozilmadi'));
  app.get('/owner/hudud', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!isOwner(u)) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    reply.header('cache-control', 'no-store');
    return hududHisobi(db, now ? now() : new Date());
  });
  // Pochtani ochib koʻrsatish: roʻyxat sukut boʻyicha yashirin, «Koʻrsatish» bosilganda shu id lar uchun toʻliq pochta/telefon
  app.post('/owner/reveal', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!isOwner(u)) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    reply.header('cache-control', 'no-store');
    const r = await ownerReveal(db, req.body?.ids);
    req.log.info({ reveal: { by: u.id, n: Object.keys(r.contacts).length } }, 'egasi: pochtalar ochildi');
    return r;
  });

  // Foydalanuvchi kartochkasi: kirishlar (davlat bilan), tanga harakati, buyurtmalar, loyihalar
  app.get('/owner/user/:id', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!isOwner(u)) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    reply.header('cache-control', 'no-store');
    const card = await ownerUser(db, req.params.id);
    if (!card) return reply.code(404).send({ error: 'not_found', message: 'foydalanuvchi topilmadi' });
    return card;
  });

  // Sinov kirishi: egasi pochta boʻyicha tanga beradi (sotuv emas — daftarda 'promo'); daqiqasiga 10 tadan koʻp emas
  app.post('/owner/grant', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!u.email || !OWN.has(u.email.toLowerCase())) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    if (limited(`grant:${u.id}`, 10)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const b = req.body ?? {};
    const r = await grantCoins(db, wallet, { email: b.email, coins: b.coins, note: b.note, key: b.key, by: u.email.toLowerCase() });
    req.log.info({ grant: { by: u.id, who: r.who, coins: r.coins, applied: r.applied } }, 'sinov kirishi: tanga berildi');
    return r;
  });

  // Roʻyxatdan oʻtish sovgʻasini hali olmagan barcha hisoblarga (16.11) — bir marta; kirganda xabar chiqadi
  app.post('/owner/gift-signup', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!isOwner(u)) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    if (limited(`giftall:${u.id}`, 3)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    if (!(signupBonus > 0)) return reply.code(400).send({ error: 'off', message: 'roʻyxatdan oʻtish sovgʻasi oʻchiq (SIGNUP_BONUS=0)' });
    const r = await giftSignupAll(db, signupBonus, [...OWN]);
    req.log.info({ giftSignup: { by: u.id, credited: r.credited, coins: r.coins } }, 'roʻyxatdan oʻtish sovgʻasi orqaga berildi');
    return r;
  });

  /* ---------- shaxsiy maʼlumot qatlami (12.11): hozircha faqat egasi; maʼlumot faqat yuklagan hisobga koʻrinadi ---------- */
  const priv = makePrivate(db);
  async function requireOwner(req, reply) {
    const u = await requireUser(req, reply); if (!u) return null;
    if (!isOwner(u)) { reply.code(403).send({ error: 'forbidden', message: 'hozircha faqat egasi uchun' }); return null; }
    reply.header('cache-control', 'no-store');
    return u;
  }
  app.get('/private/layers', async (req, reply) => { const u = await requireOwner(req, reply); if (!u) return; return { layers: await priv.layers(u.id) }; });
  app.post('/private/layers', async (req, reply) => { const u = await requireOwner(req, reply); if (!u) return; return priv.create(u.id, req.body ?? {}); });
  // nginx tanasi ≤ 128 KB — brauzer boʻlib yuboradi
  app.post('/private/layers/:id/features', { bodyLimit: 124 * 1024 }, async (req, reply) => {
    const u = await requireOwner(req, reply); if (!u) return;
    if (limited(`priv:${u.id}`, 240)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    return priv.add(u.id, req.params.id, req.body?.features);
  });
  app.post('/private/layers/:id/delete', async (req, reply) => { const u = await requireOwner(req, reply); if (!u) return; return priv.remove(u.id, req.params.id); });
  app.get('/private/features', async (req, reply) => { const u = await requireOwner(req, reply); if (!u) return; return priv.features(u.id, parseBbox(req.query?.bbox)); });

  app.get('/me/history', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    return { items: await wallet.history(u.id) };
  });

  /* 17.12 (toʻlov teshiklari): pul yechadigan yoʻllarda foydalanuvchi boʻyicha soʻrovlar chegarasi; egasi — faqat server hisobidan */
  const payLimited = (u, reply, max = 60) => {
    if (!limited(`pay:${u.id}`, max)) return false;
    reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov — bir daqiqadan keyin urinib koʻring' }); return true;
  };
  app.post('/export/ticket', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply)) return;
    const { items, areaHa, stateHash, project, hudud } = req.body ?? {};
    const r = await wallet.exportTicket(u.id, { items, areaHa, stateHash, project, owner: isOwner(u) });
    const nima = [...new Set(items)].sort().join('+');
    await xaritaga(req, () => sarfYoz(db, hudud, nima, r, now ? now() : new Date(), nima !== 'mr.site'));
    return r;
  });

  app.post('/export/verify', async (req, reply) => {
    if (limited(`verify:${req.ip}`, 120)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const t = wallet.verifyTicket(req.body?.ticket);
    return t ? { valid: true, items: t.items, stateHash: t.stateHash, expires: t.expires } : { valid: false };
  });

  app.post('/trial', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply)) return;
    const r = await wallet.useTrial(u.id, req.body?.kind, req.body?.ref, req.body?.project, req.body?.areaHa, isOwner(u));
    await xaritaga(req, () => sarfYoz(db, req.body?.hudud, req.body?.kind, r, now ? now() : new Date()));
    return r;
  });

  // 09.12: atrof hududi (toʻrtburchak / doira) — maydon boʻyicha tanga, bir hudud uchun bir marta
  app.post('/ctx/area', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply)) return;
    const r = await wallet.useCtxArea(u.id, req.body?.areaHa, req.body?.ref, req.body?.project, isOwner(u));
    await xaritaga(req, () => sarfYoz(db, req.body?.hudud, 'ctx', r, now ? now() : new Date()));
    return r;
  });

  app.post('/project/info', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply, 120)) return;
    return wallet.projectInfo(u.id, req.body?.project, req.body?.areaHa);
  });

  /* ---------- toʻlovlar ---------- */
  const pay = makePayments({ db, wallet, payme, click, multicard, fetchImpl, returnUrl, now });
  app.get('/pay/config', async () => pay.config());
  app.post('/pay/order', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply, 30)) return;
    const b = req.body ?? {};
    try { return await pay.createOrder(u.id, b.pack, b.provider, { project: b.project, areaHa: b.areaHa, back: b.back }); }
    catch (e) { if (e.code) return reply.code(e.code === 'provider_error' ? 502 : 400).send({ error: e.code, message: e.message }); throw e; }
  });
  // 18.12: Loyiha paketi narxi (pogʻona, asoschilar narxi, yangilash, «Bitta fayl» hisobi) — server hisobi
  app.post('/pass/quote', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (payLimited(u, reply, 120)) return;
    try { return await pay.passQuote(u.id, req.body?.project, req.body?.areaHa); }
    catch (e) { if (e.code) return reply.code(400).send({ error: e.code, message: e.message }); throw e; }
  });
  app.get('/pass/founders', async () => { const used = await pay.foundersUsed(); return { used, left: Math.max(0, pay.config().pass.founders - used) }; });
  // Egasi: hisob-faktura bilan toʻlangan paketni yozish (pochta + loyiha)
  app.post('/owner/pass', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    if (!u.email || !OWN.has(u.email.toLowerCase())) return reply.code(403).send({ error: 'forbidden', message: 'faqat egasi uchun' });
    if (limited(`opass:${u.id}`, 20)) return reply.code(429).send({ error: 'rate', message: 'juda koʻp soʻrov' });
    const b = req.body ?? {};
    const who = (await db.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [String(b.email ?? '').trim()])).rows[0];
    if (!who) return reply.code(404).send({ error: 'no_user', message: 'bu pochta bilan hisob yoʻq' });
    try { const r = await pay.invoicePass(Number(who.id), { project: b.project, areaHa: b.areaHa, kind: b.kind === 'file' ? 'file' : 'pass', amount: b.amount }); req.log.info({ invoicePass: { by: u.id, to: who.id, ...r } }, 'hisob-faktura: paket yozildi'); return r; }
    catch (e) { if (e.code) return reply.code(400).send({ error: e.code, message: e.message }); throw e; }
  });
  app.get('/pay/order/:id', async (req, reply) => {
    const u = await requireUser(req, reply); if (!u) return;
    const o = await pay.orderOf(u.id, Number(req.params.id));
    if (!o) return reply.code(404).send({ error: 'not_found', message: 'buyurtma topilmadi' });
    return { ...o, balance: await wallet.balance(u.id) };
  });
  // Payme Merchant API (JSON-RPC): javob har doim 200, xato — error maydonida
  app.post('/pay/payme', async (req) => pay.paymeRpc(req.headers.authorization, req.body));
  // Click Shop API
  app.post('/pay/click/prepare', async (req) => pay.clickPrepare(req.body));
  app.post('/pay/click/complete', async (req) => pay.clickComplete(req.body));
  // Multicard «Callback (success)»
  app.post('/pay/multicard/callback', async (req, reply) => {
    const r = await pay.multicardCallback(req.body, req.ip);
    if (r.status !== 200 || r.body?.success !== true) {
      // Tashxis: sabab va so'rov tuzilmasi (telefon va karta tokeni yozilmaydi; sign — faqat uzunligi)
      const b = req.body && typeof req.body === 'object' ? req.body : {};
      req.log.warn({ mc: { reason: r.body?.message, status: r.status, keys: Object.keys(b), store_id: b.store_id, invoice_id: b.invoice_id, amount: b.amount, uuid: b.uuid, ps: b.ps, signLen: b.sign ? String(b.sign).length : 0, ctype: req.headers['content-type'], ourStore: r.ourStore && JSON.stringify(r.ourStore) } }, 'multicard callback rad etildi');
    }
    return reply.code(r.status).send(r.body);
  });

  /* ---------- agent «Maslahatchi» (13.11): kalit .env da; boʻlmasa /agent/config → enabled: false ---------- */
  registerAgent(app, {
    db, wallet, requireUser, isOwner, limited, cfg: agent, now: now ?? (() => new Date()),
    optionalUser: (req) => auth.userByToken(req.cookies[COOKIE]),
  });

  /* ---------- Render navbati (13.11): fal.ai + R2; kalitlar boʻlmasa /render/* → 503 ---------- */
  registerRender(app, {
    db, wallet, requireUser, isOwner, limited, cfg: render, sayrSecret: secret, now: now ?? (() => new Date()),
    optionalUser: (req) => auth.userByToken(req.cookies[COOKIE]),
  });

  /* ---------- Ovoz → matn (23.12): brauzer nutqni tanimaydigan joylar (desktop ilova, iPhone); kalitlar boʻlmasa → 503 ---------- */
  registerSpeech(app, {
    db, requireUser, isOwner, limited, cfg: speech, now: now ?? (() => new Date()),
    optionalUser: (req) => auth.userByToken(req.cookies[COOKIE]),
  });

  /* ---------- Loyihalar bulutda (14.11): hujjat R2 da; R2 boʻlmasa /projects/* → 503 ---------- */
  registerDwg(app, { dir: dwgDir, origins, requireUser, limited });
  registerProjects(app, { db, requireUser, isOwner, limited, cfg: projects, now: now ?? (() => new Date()) });
  /* Telegram bot (18.12): jamoa bildirishnomalari; token boʻlmasa oʻchiq */
  const tg = registerTelegram(app, { db, requireUser, limited, cfg: telegram, appUrl: returnUrl, now: now ?? (() => new Date()) });
  app.decorate('telegram', tg);
  registerCollab(app, { db, requireUser, limited, invite, push: tg.push, appUrl: returnUrl, now: now ?? (() => new Date()) });

  app.decorate('wallet', wallet);
  app.decorate('auth', auth);
  if (data?.cache) registerData(app, { ...data, limited });

  return app;
}
