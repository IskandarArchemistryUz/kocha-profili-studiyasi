/* Tanga hamyoni, toza eksport ruxsatnomasi va haftalik sinovlar.
   Balans — ledger yigʻindisi. Yechish foydalanuvchi qatorini qulflab (FOR UPDATE) bajariladi:
   bir vaqtda kelgan ikki soʻrov balansni minusga tushira olmaydi. */
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { priceOf, areaK, projectCap, TRIALS, TRIALS_PER_WEEK, GEN_FREE, GEN_FREE_WEEK, ctxAreaCoins } from './prices.js';

export class WalletError extends Error {
  constructor(code, msg, extra) { super(msg); this.code = code; Object.assign(this, extra); }
}

export const TICKET_TTL_MIN = 15;

/** Toshkent vaqti (UTC+5) boʻyicha haftaning dushanbasi: '2026-10-19' */
export function weekKey(d) {
  const t = new Date(d.getTime() + 5 * 3600e3);
  const dow = (t.getUTCDay() + 6) % 7; // 0 = dushanba
  t.setUTCDate(t.getUTCDate() - dow);
  return t.toISOString().slice(0, 10);
}

export function makeWallet({ db, secret, now = () => new Date() }) {
  if (!secret || secret.length < 32) throw new Error('TICKET_SECRET kamida 32 belgi boʻlishi kerak');
  const sign = (s) => createHmac('sha256', secret).update(s).digest('base64url');

  async function balance(userId, q = db) {
    const { rows } = await q.query(`SELECT COALESCE(SUM(delta), 0)::int AS b FROM ledger WHERE user_id = $1`, [userId]);
    return rows[0].b;
  }

  /** Kirim (toʻlov, sovgʻa). (reason, ref) takrorlansa — ikkinchi marta yozilmaydi. */
  async function credit(userId, coins, reason, ref, note) {
    if (!Number.isInteger(coins) || coins <= 0) throw new WalletError('bad_amount', 'miqdor notoʻgʻri');
    const r = await db.query(
      `INSERT INTO ledger (user_id, delta, reason, ref, note) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, reason, ref) DO NOTHING RETURNING id`, [userId, coins, reason, ref, note ?? null]);
    return { applied: r.rows.length === 1, balance: await balance(userId) };
  }

  /** Tranzaksiya ichida yechish; yetmasa — WalletError('insufficient') */
  async function debitIn(q, userId, coins, reason, ref, note) {
    await q.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [userId]);
    const b = await balance(userId, q);
    if (b < coins) throw new WalletError('insufficient', 'tanga yetarli emas', { need: coins, balance: b });
    await q.query(`INSERT INTO ledger (user_id, delta, reason, ref, note) VALUES ($1, $2, $3, $4, $5)`,
      [userId, -coins, reason, ref, note ?? null]);
    return b - coins;
  }

  function makeTicket(userId, items, stateHash) {
    const body = Buffer.from(JSON.stringify({
      u: userId, i: items, h: stateHash, e: Math.floor(now().getTime() / 1000) + TICKET_TTL_MIN * 60,
    })).toString('base64url');
    return `${body}.${sign(body)}`;
  }

  /**
   * Toza eksport: narx serverda hisoblanadi, tanga yechiladi va imzolangan ruxsatnoma qaytadi.
   * Shu holatni (stateHash) shu fayllar toʻplamida qayta yuklash — bepul.
   */
  const PROJ_RE = /^[\w-]{1,64}$/;
  /* 18.12 (audit C21): LIKE andozasida «_» va «%» istalgan belgiga mos keladi — loyiha/ref ichidagi bu belgilar aynan oʻzi boʻlib qolsin
     (PostgreSQL da LIKE ning standart ekranlash belgisi — teskari chiziq) */
  const likeEsc = (v) => String(v).replace(/[\\%_]/g, '\\$&');
  /** Loyiha shifti: shu loyihada qancha yechish mumkin (qolgan qismi bepul). Qatorni qulflaydi. */
  async function capIn(q, userId, project, areaHa, coins) {
    if (!project) return { pay: coins, spent: null, cap: null };
    const ha = await areaIn(q, userId, project, areaHa);
    const { rows } = await q.query(`SELECT spent, gen_used FROM project_spend WHERE user_id = $1 AND project = $2`, [userId, project]);
    const cap = projectCap(ha), spent = rows[0].spent;
    return { pay: Math.max(0, Math.min(coins, cap - spent)), spent, cap, genUsed: rows[0].gen_used, ha };
  }
  /**
   * 17.12 (toʻlov teshiklari): loyiha maydoni brauzerdan keladi — shuning uchun u shu loyihada hech qachon kamaymaydi:
   * narx va shift uchun shu paytgacha kelgan eng katta maydon olinadi (keyin 0 yuborib arzonlashtirib boʻlmaydi).
   * Loyiha qatorini qulflaydi. project boʻlmasa — kelgan maydon (shift ham yoʻq).
   */
  async function areaIn(q, userId, project, areaHa) {
    const a = Number(areaHa);
    const reported = Number.isFinite(a) && a > 0 ? a : 0;
    if (!project) return reported;
    if (!PROJ_RE.test(project)) throw new WalletError('bad_project', 'loyiha identifikatori notoʻgʻri');
    await q.query(`INSERT INTO project_spend (user_id, project) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [userId, project]);
    const { rows } = await q.query(
      `UPDATE project_spend SET max_ha = GREATEST(max_ha, $3) WHERE user_id = $1 AND project = $2 RETURNING max_ha`, [userId, project, reported]);
    return rows[0].max_ha;
  }
  const lockUser = (q, userId) => q.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [userId]);
  async function addSpent(q, userId, project, coins, gen = 0) {
    if (!project) return;
    await q.query(`UPDATE project_spend SET spent = spent + $3, gen_used = gen_used + $4, updated_at = now() WHERE user_id = $1 AND project = $2`, [userId, project, coins, gen]);
  }

  /* 18.12: Loyiha paketi — faol paket (muddati tugamagan, qaytarilmagan) shu loyiha va maydonni qoplasa — bepul.
     «Bitta fayl» (kind 'file') — bitta yangi toza fayl va katta uchastkani ochish. */
  async function passIn(q, userId, project, ha) {
    if (!project) return null;
    const { rows } = await q.query(
      `SELECT id, kind, tier, max_ha, files_left FROM project_pass WHERE user_id = $1 AND project = $2 AND revoked_at IS NULL AND starts_at <= $3 AND expires_at > $3 ORDER BY expires_at DESC`,
      [userId, project, now()]);
    return rows.find((r) => r.kind === 'pass' && (r.max_ha == null || ha <= r.max_ha + 1e-9))
      ?? rows.find((r) => r.kind === 'file' && r.files_left > 0) ?? null;
  }
  const passUsed = (q, id, file = false) => q.query(
    `UPDATE project_pass SET used_at = COALESCE(used_at, $2)${file ? ', files_left = files_left - 1' : ''} WHERE id = $1`, [id, now()]);
  /** Loyihaning paketlari (koʻrsatish uchun): faol paket, maydon pogʻonadan oshganmi, «Bitta fayl» qoldigʻi */
  async function passState(q, userId, project, ha) {
    const { rows } = await q.query(
      `SELECT kind, tier, max_ha, files_left, starts_at, expires_at FROM project_pass WHERE user_id = $1 AND project = $2 AND revoked_at IS NULL ORDER BY expires_at DESC`,
      [userId, project]);
    const t = now(), live = rows.filter((r) => new Date(r.starts_at) <= t && new Date(r.expires_at) > t);
    const pass = live.find((r) => r.kind === 'pass'), last = rows.find((r) => r.kind === 'pass');
    const file = live.find((r) => r.kind === 'file' && r.files_left > 0);
    const iso = (d) => new Date(d).toISOString();
    return {
      pass: pass ? { tier: pass.tier, maxHa: pass.max_ha, expiresAt: iso(pass.expires_at), covers: pass.max_ha == null || ha <= pass.max_ha + 1e-9 } : null,
      passExpired: !pass && last ? { tier: last.tier, expiredAt: iso(last.expires_at) } : null,
      filesLeft: file ? file.files_left : 0,
    };
  }

  /**
   * Toza eksport: narx serverda hisoblanadi, tanga yechiladi va imzolangan ruxsatnoma qaytadi.
   * Shu holatni (stateHash) shu fayllar toʻplamida qayta yuklash — bepul. project — loyiha shifti uchun.
   * yangi — shu holat birinchi marta olindi (foydalanish xaritasi: hudud.js).
   */
  async function exportTicket(userId, { items, areaHa = 0, stateHash, project, owner = false }) {
    if (typeof stateHash !== 'string' || !/^[a-f0-9]{16,64}$/.test(stateHash)) throw new WalletError('bad_state', 'loyiha holati xeshi notoʻgʻri');
    priceOf(items, 0);   // roʻyxat va id larni tranzaksiyadan oldin tekshirish
    return db.tx(async (q) => {
      await lockUser(q, userId);   // 17.12: takroriy tekshiruv qulfdan keyin — parallel bosishda ikki marta yechilmasin
      const ha = await areaIn(q, userId, project, areaHa);
      const p = priceOf(items, ha);
      const bundle = p.items.join('+');
      // 17.12: egasi — server hisobidan (OWNER_EMAILS), brauzer belgisi emas: ruxsatnoma bepul
      if (owner) return { ticket: makeTicket(userId, p.items, stateHash), price: p.coins, k: p.k, charged: 0, balance: await balance(userId, q), repeat: false, capped: false, owner: true };
      const pass = await passIn(q, userId, project, ha);
      if (pass && (pass.kind === 'pass' || bundle === 'mr.site')) {
        // paket (yoki «Bitta fayl» bilan katta uchastka) — bepul; uchastka ochilgani ham yoziladi
        const ins = await q.query(`INSERT INTO exports (user_id, bundle, state_hash, coins) VALUES ($1, $2, $3, 0) ON CONFLICT DO NOTHING RETURNING bundle`, [userId, bundle, bundle === 'mr.site' ? `pass:${project}:${pass.id}` : stateHash]);
        if (bundle === 'mr.site') await q.query(`UPDATE project_spend SET site_ha = GREATEST(site_ha, $3) WHERE user_id = $1 AND project = $2`, [userId, project, ha]);
        else await passUsed(q, pass.id);
        return { ticket: makeTicket(userId, p.items, stateHash), price: p.coins, k: p.k, charged: 0, balance: await balance(userId, q), repeat: false, capped: false, yangi: ins.rows.length > 0, pass: pass.kind, ...(bundle === 'mr.site' ? { siteHa: ha } : {}) };
      }
      if (bundle === 'mr.site') return siteIn(q, userId, p, stateHash, project, ha);
      const prev = await q.query(`SELECT coins FROM exports WHERE user_id = $1 AND bundle = $2 AND state_hash = $3`, [userId, bundle, stateHash]);
      let charged = 0, bal, capped = false;
      if (prev.rows.length) bal = await balance(userId, q);
      else if (pass?.kind === 'file') {
        await passUsed(q, pass.id, true);
        await q.query(`INSERT INTO exports (user_id, bundle, state_hash, coins) VALUES ($1, $2, $3, 0)`, [userId, bundle, stateHash]);
        return { ticket: makeTicket(userId, p.items, stateHash), price: p.coins, k: p.k, charged: 0, balance: await balance(userId, q), repeat: false, capped: false, yangi: true, pass: 'file', filesLeft: pass.files_left - 1 };
      } else {
        const c = await capIn(q, userId, project, areaHa, p.coins);
        capped = c.pay < p.coins;
        bal = c.pay > 0 ? await debitIn(q, userId, c.pay, 'export', `${bundle}@${stateHash}`, `k=${p.k}${project ? ` p=${project}` : ''}`) : await balance(userId, q);
        await q.query(`INSERT INTO exports (user_id, bundle, state_hash, coins) VALUES ($1, $2, $3, $4)`, [userId, bundle, stateHash, c.pay]);
        await addSpent(q, userId, project, c.pay);
        charged = c.pay;
      }
      return { ticket: makeTicket(userId, p.items, stateHash), price: p.coins, k: p.k, charged, balance: bal, repeat: !!prev.rows.length, yangi: !prev.rows.length, capped };
    });
  }

  /**
   * 17.12: katta uchastkani ochish (mr.site). Oldin brauzer pogʻonasi (≤15 ga — bir xil xesh) bilan bir marta toʻlab,
   * keyin uchastkani kattalashtirsa qayta soʻralmasdi. Endi: shu loyiha (yoki loyiha raqami boʻlmasa — xesh) uchun
   * avval toʻlangan summa ayiriladi va faqat farq yechiladi; ochilgan maydon serverda (project_spend.site_ha) saqlanadi.
   */
  async function siteIn(q, userId, p, stateHash, project, ha) {
    const key = project ? `p:${project}` : `h:${stateHash}`;
    const { rows } = await q.query(`SELECT COALESCE(SUM(coins), 0)::int AS paid, COUNT(*)::int AS n FROM exports WHERE user_id = $1 AND bundle = 'mr.site' AND (state_hash = $2 OR state_hash LIKE $3)`,
      [userId, stateHash, `${likeEsc(key)}:%`]);
    const paid = rows[0].paid, repeat = rows[0].n > 0;
    let charged = 0, bal, capped = false;
    if (p.coins > paid || !repeat) {
      const want = Math.max(0, p.coins - paid);
      const c = await capIn(q, userId, project, ha, want);
      capped = c.pay < want;
      bal = c.pay > 0 ? await debitIn(q, userId, c.pay, 'export', `mr.site@${key}:${p.coins}`, `k=${p.k}${project ? ` p=${project}` : ''}`) : await balance(userId, q);
      await q.query(`INSERT INTO exports (user_id, bundle, state_hash, coins) VALUES ($1, 'mr.site', $2, $3) ON CONFLICT DO NOTHING`, [userId, `${key}:${p.coins}`, c.pay]);
      await addSpent(q, userId, project, c.pay);
      charged = c.pay;
    } else bal = await balance(userId, q);
    if (project) await q.query(`UPDATE project_spend SET site_ha = GREATEST(site_ha, $3) WHERE user_id = $1 AND project = $2`, [userId, project, ha]);
    return { ticket: makeTicket(userId, p.items, stateHash), price: p.coins, k: p.k, charged, balance: bal, repeat: repeat && charged === 0, capped, siteHa: ha };
  }

  /** Ruxsatnomani tekshirish (serverda DXF/IFC yasashdan oldin ham shu ishlatiladi) */
  function verifyTicket(ticket) {
    const [body, sig] = String(ticket ?? '').split('.');
    if (!body || !sig) return null;
    const a = Buffer.from(sig), b = Buffer.from(sign(body));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    let t; try { t = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
    if (!t || t.e * 1000 < now().getTime()) return null;
    return { userId: t.u, items: t.i, stateHash: t.h, expires: new Date(t.e * 1000) };
  }

  /**
   * Ogʻir hisob: haftasiga TRIALS_PER_WEEK tasi bepul, keyin narx × k (loyiha shifti bilan).
   * gen («Variant taklif qil») — haftalik sinovga kirmaydi: har loyihada GEN_FREE tasi bepul.
   */
  async function useTrial(userId, kind, ref, project, areaHa = 0, owner = false) {
    const t = TRIALS[kind];
    if (!t) throw new WalletError('bad_kind', `nomaʼlum hisob turi: ${kind}`);
    const wk = weekKey(now());
    return db.tx(async (q) => {
      const ha = t.mr ? await areaIn(q, userId, kind === 'gen' || project ? project : null, areaHa) : 0;
      const coins = Math.round(t.coins * (t.mr ? areaK(ha) : 1));
      if (owner) return { free: true, left: TRIALS_PER_WEEK, charged: 0, balance: await balance(userId, q), price: coins, owner: true };
      const pass = project ? await passIn(q, userId, project, t.mr ? ha : await areaIn(q, userId, project, areaHa)) : null;
      if (pass?.kind === 'pass') { await passUsed(q, pass.id); return { free: true, left: TRIALS_PER_WEEK, charged: 0, balance: await balance(userId, q), price: coins, pass: true }; }
      if (kind === 'gen') {
        if (!project) throw new WalletError('bad_project', 'loyiha koʻrsatilmagan');
        const c = await capIn(q, userId, project, ha, coins);
        // 17.12: bepul generatsiya — loyihada GEN_FREE va hammasi boʻlib haftasiga GEN_FREE_WEEK (yangi loyiha raqami bilan cheksiz emas)
        await q.query(`INSERT INTO trials (user_id, week, used) VALUES ($1, $2, 0) ON CONFLICT DO NOTHING`, [userId, wk]);
        const w = (await q.query(`SELECT gen_used FROM trials WHERE user_id = $1 AND week = $2 FOR UPDATE`, [userId, wk])).rows[0].gen_used;
        if (c.genUsed < GEN_FREE && w < GEN_FREE_WEEK) {
          await addSpent(q, userId, project, 0, 1);
          await q.query(`UPDATE trials SET gen_used = gen_used + 1 WHERE user_id = $1 AND week = $2`, [userId, wk]);
          return { free: true, left: Math.min(GEN_FREE - c.genUsed - 1, GEN_FREE_WEEK - w - 1), charged: 0, balance: await balance(userId, q), price: coins };
        }
        const bal = c.pay > 0 ? await debitIn(q, userId, c.pay, 'trial', `gen@${project}@${ref ?? randomUUID()}`) : await balance(userId, q);
        await addSpent(q, userId, project, c.pay, 1);
        return { free: false, left: 0, charged: c.pay, balance: bal, price: coins, capped: c.pay < coins };
      }
      await q.query(`INSERT INTO trials (user_id, week, used) VALUES ($1, $2, 0) ON CONFLICT DO NOTHING`, [userId, wk]);
      const { rows } = await q.query(`SELECT used FROM trials WHERE user_id = $1 AND week = $2 FOR UPDATE`, [userId, wk]);
      if (rows[0].used < TRIALS_PER_WEEK) {
        await q.query(`UPDATE trials SET used = used + 1 WHERE user_id = $1 AND week = $2`, [userId, wk]);
        return { free: true, left: TRIALS_PER_WEEK - rows[0].used - 1, charged: 0, balance: await balance(userId, q), price: coins };
      }
      const c = await capIn(q, userId, project, ha, coins);
      const bal = c.pay > 0 ? await debitIn(q, userId, c.pay, 'trial', `${kind}@${wk}@${ref ?? randomUUID()}`) : await balance(userId, q);
      await addSpent(q, userId, project, c.pay);
      return { free: false, left: 0, charged: c.pay, balance: bal, price: coins, capped: c.pay < coins };
    });
  }

  /**
   * Atrof hududi (09.12): narx maydondan serverda hisoblanadi; bir xil ref (loyiha + hudud) ikkinchi marta yechilmaydi.
   * Haftalik bepul sinovlarga kirmaydi; loyiha shiftiga kiradi.
   */
  async function useCtxArea(userId, areaHa, ref, project, owner = false) {
    const coins = ctxAreaCoins(areaHa);
    if (typeof ref !== 'string' || !/^[\w:.@,-]{4,160}$/.test(ref)) throw new WalletError('bad_ref', 'ref notoʻgʻri');
    if (!coins || owner) return { free: true, charged: 0, price: coins, balance: await balance(userId), ...(owner ? { owner: true } : {}) };
    // 17.12: ref ni brauzer beradi — shu ref bilan kattaroq hudud endi bepul emas: kalitda narx ham bor,
    // avval shu ref uchun toʻlangan summa ayiriladi va faqat farq yechiladi
    const key = `ctx@${ref}`;
    return db.tx(async (q) => {
      await lockUser(q, userId);
      const pass = project ? await passIn(q, userId, project, await areaIn(q, userId, project, 0)) : null;
      if (pass?.kind === 'pass') { await passUsed(q, pass.id); return { free: true, charged: 0, price: coins, balance: await balance(userId, q), pass: true }; }
      const ex = await q.query(`SELECT COALESCE(SUM(-delta), 0)::int AS paid, COUNT(*)::int AS n FROM ledger WHERE user_id = $1 AND reason = 'ctx' AND (ref = $2 OR ref LIKE $3)`, [userId, key, `${likeEsc(key)}#%`]);
      const paid = ex.rows[0].paid;
      if (ex.rows[0].n && paid >= coins) return { free: false, already: true, charged: 0, price: coins, balance: await balance(userId, q) };
      const c = await capIn(q, userId, project, 0, coins - paid);
      const bal = c.pay > 0 ? await debitIn(q, userId, c.pay, 'ctx', ex.rows[0].n ? `${key}#${coins}` : key) : await balance(userId, q);
      await addSpent(q, userId, project, c.pay);
      return { free: false, charged: c.pay, price: coins, balance: bal, capped: c.pay < coins - paid };
    });
  }

  /** Loyiha holati: shu paytgacha sarf, shift, bepul generatsiyalar qoldigʻi */
  async function projectInfo(userId, project, areaHa = 0) {
    if (!PROJ_RE.test(String(project ?? ''))) throw new WalletError('bad_project', 'loyiha identifikatori notoʻgʻri');
    const { rows } = await db.query(`SELECT spent, gen_used, max_ha, site_ha FROM project_spend WHERE user_id = $1 AND project = $2`, [userId, project]);
    const spent = rows[0]?.spent ?? 0, gen = rows[0]?.gen_used ?? 0;
    const a = Number(areaHa), ha = Math.max(Number.isFinite(a) && a > 0 ? a : 0, rows[0]?.max_ha ?? 0);
    const wk = (await db.query(`SELECT gen_used FROM trials WHERE user_id = $1 AND week = $2`, [userId, weekKey(now())])).rows[0]?.gen_used ?? 0;
    // siteHa — shu loyihada serverda ochilgan uchastka maydoni (17.12: katta uchastka ruxsati brauzer xotirasida emas)
    const ps = await passState(db, userId, project, ha);
    return { spent, cap: projectCap(ha), k: areaK(ha), genFree: Math.max(0, Math.min(GEN_FREE - gen, GEN_FREE_WEEK - wk)), siteHa: rows[0]?.site_ha ?? 0, ha, ...ps };
  }

  /**
   * Umumiy yechish (agent va boshqalar): loyiha shifti hisobga olinadi. ref takrorlansa ham har safar yechiladi —
   * takrordan himoya chaqiruvchida (masalan, agent_runs qatori).
   */
  async function spend(userId, { coins, reason, ref, project, areaHa = 0, note }) {
    if (!Number.isInteger(coins) || coins <= 0) throw new WalletError('bad_amount', 'miqdor notoʻgʻri');
    return db.tx(async (q) => {
      const c = await capIn(q, userId, project, areaHa, coins);
      const bal = c.pay > 0 ? await debitIn(q, userId, c.pay, reason, ref, note) : await balance(userId, q);
      await addSpent(q, userId, project, c.pay);
      return { charged: c.pay, balance: bal, capped: c.pay < coins };
    });
  }

  /**
   * Tanga ushlab turish (render): ledger ga darhol manfiy yozuv (balans kamayadi) + holds qatori 'held'.
   * Loyiha shiftiga kirmaydi — har render real pul (fal.ai) turadi. q berilsa — chaqiruvchi tranzaksiyasida.
   */
  async function hold(userId, { coins, reason, ref, note }, q = null) {
    if (!Number.isInteger(coins) || coins <= 0) throw new WalletError('bad_amount', 'miqdor notoʻgʻri');
    if (typeof ref !== 'string' || !ref) throw new WalletError('bad_ref', 'ref kerak');
    const run = async (t) => {
      const bal = await debitIn(t, userId, coins, reason, ref, note);
      await t.query(`INSERT INTO holds (ref, user_id, reason, coins, created_at) VALUES ($1, $2, $3, $4, $5)`, [ref, userId, reason, coins, now()]);
      return { held: coins, balance: bal };
    };
    return q ? run(q) : db.tx(run);
  }
  /** Ushlangan tangani yakuniy yechish (natija bor). Takroriy chaqiruv — hech narsa qilmaydi. */
  async function capture(ref) {
    const r = await db.query(`UPDATE holds SET state = 'captured', settled_at = $2 WHERE ref = $1 AND state = 'held' RETURNING coins`, [ref, now()]);
    return { captured: r.rows[0]?.coins ?? 0 };
  }
  /** Ushlangan tangani qaytarish (xato). Faqat 'held' holatidan; ikki marta qaytmaydi. */
  async function release(ref, note) {
    return db.tx(async (q) => {
      const r = await q.query(`UPDATE holds SET state = 'released', settled_at = $2 WHERE ref = $1 AND state = 'held' RETURNING user_id, reason, coins`, [ref, now()]);
      if (!r.rows.length) return { released: 0 };
      const { user_id: u, reason, coins } = r.rows[0];
      await q.query(`INSERT INTO ledger (user_id, delta, reason, ref, note) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, reason, ref) DO NOTHING`,
        [u, coins, `${reason}_refund`, ref, note ?? null]);
      return { released: coins, balance: await balance(u, q) };
    });
  }

  async function trialsLeft(userId) {
    const { rows } = await db.query(`SELECT used FROM trials WHERE user_id = $1 AND week = $2`, [userId, weekKey(now())]);
    return Math.max(0, TRIALS_PER_WEEK - (rows[0]?.used ?? 0));
  }

  async function history(userId, limit = 50) {
    const { rows } = await db.query(
      `SELECT delta, reason, ref, created_at FROM ledger WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2`, [userId, limit]);
    return rows;
  }

  return { balance, credit, spend, hold, capture, release, exportTicket, verifyTicket, useTrial, useCtxArea, trialsLeft, history, projectInfo, areaOf: (userId, project, areaHa) => db.tx((q) => areaIn(q, userId, project, areaHa)) };
}
