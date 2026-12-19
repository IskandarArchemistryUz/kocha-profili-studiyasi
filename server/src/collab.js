/* Jamoa ishi (01.12.2026): loyihani ulashish, rejaga izoh, dahani odamga biriktirish. Faqat server va API.
   Rollar:  owner — loyiha egasi (hujjat uning hisobida va kvotasida turadi);
            edit  — muharrir: ochadi, saqlaydi (navbat bilan — versiya mos kelmasa 409), izoh, biriktirish;
            comment — izohchi: ochadi, izoh yozadi, oʻziga biriktirilgan daha holatini oʻzgartiradi.
   Havola (link_token) — hisobsiz, faqat hujjatni koʻrish: izohlar va pochta manzillari berilmaydi.
   Begona odamga loyiha borligi ham bildirilmaydi: ruxsat yoʻq = 404.
   Bir vaqtda jonli tahrir yoʻq — bu alohida bosqich.
   18.12 (1-bosqich prototipi): aʼzo telefon raqami bilan ham taklif qilinadi (project_members.email ustunida «+998…»);
   bildirishnomalar (team_inbox: @eslatish, javob, biriktirish, holat, buyurtmachi); versiyalar tarixi jamoaga;
   havola «review» rejimida — buyurtmachi hisobsiz izoh qoldiradi va «Maʼqulladim» bosadi (ichki muhokamani koʻrmaydi). */
import { randomBytes } from 'node:crypto';
import { ProjectError } from './projects.js';
import { normalizeTarget } from './auth.js';

export const ROLES = Object.freeze(['comment', 'edit']);
export const STATUSES = Object.freeze(['todo', 'doing', 'review', 'done']);
export const COLLAB_LIMITS = Object.freeze({ members: 20, comments: 2000, body: 2000, note: 300, units: 500, invitesPerDay: 20, guestName: 60, inbox: 100 });
export const LINK_MODES = Object.freeze(['view', 'review']);

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const SK_RE = /^[A-Za-z0-9_-]{16,64}$/;
const EMAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[^\s@<>"',;.]{2,24}$/;
const UNIT_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._\-/]{0,31}$/u;
const bad = (code, msg) => new ProjectError(400, code, msg);
const gone = () => new ProjectError(404, 'not_found', 'loyiha topilmadi');
const iso = (d) => (d ? (d.toISOString?.() ?? String(d)) : null);
const token = (n = 18) => randomBytes(n).toString('base64url');

export function cleanEmail(v) {
  const s = String(v ?? '').trim().toLowerCase();
  return s.length <= 254 && EMAIL_RE.test(s) ? s : null;
}
/** aʼzo: pochta yoki telefon (+998XXXXXXXXX); notoʻgʻri — null */
export function cleanWho(v) {
  const s = String(v ?? '').trim();
  if (s.includes('@')) return cleanEmail(s);
  try { const t = normalizeTarget(s); return t.kind === 'phone' ? t.value : null; } catch { return null; }
}
export const isPhone = (w) => typeof w === 'string' && w.startsWith('+');
/** @eslatish: «@ali», «@ali@mail.uz», «@901234567» — jamoadagi odamlarga moslanadi (boshqalari eʼtiborsiz) */
export function mentions(body, people) {
  const out = new Set();
  for (const m of String(body ?? '').matchAll(/@([\p{L}\p{N}._+\-]+(?:@[\p{L}\p{N}.\-]+)?)/gu)) {
    const t = m[1].toLowerCase().replace(/[.,]+$/, ''), digits = t.replace(/\D/g, '');
    for (const p of people) {
      const w = p.toLowerCase();
      if (w === t || (!isPhone(w) && w.split('@')[0] === t) || (isPhone(w) && digits.length >= 7 && w.endsWith(digits))) out.add(p);
    }
  }
  return [...out];
}
export function cleanText(v, max) {
  const s = String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\r/g, '').trim();
  return s.slice(0, max);
}
export function cleanUnit(v) {
  const s = String(v ?? '').trim();
  return UNIT_RE.test(s) ? s : null;
}
/** izoh nuqtasi: loyiha koordinatasi (x, y), ixtiyoriy daha kodi va qadam */
export function cleanAnchor(v) {
  if (v == null) return null;
  if (typeof v !== 'object' || Array.isArray(v)) throw bad('bad_anchor', 'izoh nuqtasi notoʻgʻri');
  const o = {};
  for (const k of ['x', 'y']) {
    if (v[k] == null) continue;
    const n = Number(v[k]);
    if (!Number.isFinite(n) || Math.abs(n) > 1e8) throw bad('bad_anchor', 'izoh nuqtasi notoʻgʻri');
    o[k] = Math.round(n * 1e6) / 1e6;
  }
  if ((o.x == null) !== (o.y == null)) throw bad('bad_anchor', 'izoh nuqtasi notoʻgʻri');
  if (v.unit != null) { const u = cleanUnit(v.unit); if (!u) throw bad('bad_anchor', 'daha kodi notoʻgʻri'); o.unit = u; }
  if (v.step != null) { const n = Number(v.step); if (Number.isInteger(n) && n >= 0 && n <= 99) o.step = n; }
  return Object.keys(o).length ? o : null;
}

export function registerCollab(app, { db, requireUser, limited, invite = null, push = null, appUrl = 'https://archemistry.uz/app/', now = () => new Date() }) {
  const P = () => app.projects;
  const guard = (fn, { anon = false } = {}) => async (req, reply) => {
    try {
      if (!P()?.on) throw new ProjectError(503, 'projects_off', 'Bulutda saqlash vaqtincha ishlamayapti');
      if (anon) return await fn(null, req, reply);
      const u = await requireUser(req, reply); if (!u) return;
      return await fn(u, req, reply);
    } catch (e) {
      if (e instanceof ProjectError) return reply.code(e.status).send({ error: e.code, message: e.message, ...(e.extra ?? {}) });
      throw e;
    }
  };
  const idOf = (req) => { const id = String(req.params.id ?? ''); if (!ID_RE.test(id)) throw bad('bad_id', 'loyiha identifikatori notoʻgʻri'); return id; };
  const emailOf = (u) => (u.email ? String(u.email).toLowerCase() : null);
  /** foydalanuvchining jamoadagi «kim» lari: pochta va telefon */
  const whos = (u) => [emailOf(u), u.phone ? String(u.phone) : null].filter(Boolean);

  async function own(u, id) {
    const { rows } = await db.query(`SELECT id, type, name, meta, version, updated_at, deleted_at FROM projects WHERE user_id=$1 AND id=$2`, [u.id, id]);
    if (!rows[0] || rows[0].deleted_at) throw gone();
    return rows[0];
  }
  async function members(ownerId, id) {
    const { rows } = await db.query(`SELECT email, role, created_at FROM project_members WHERE owner_id=$1 AND id=$2 ORDER BY created_at, email`, [ownerId, id]);
    return rows.map((r) => ({ email: r.email, role: r.role, added: iso(r.created_at) }));
  }
  async function shareState(u, id) {
    const { rows } = await db.query(`SELECT sk, link_token, link_mode FROM project_share WHERE owner_id=$1 AND id=$2`, [u.id, id]);
    return { sk: rows[0]?.sk ?? null, link: rows[0]?.link_token ?? null, linkMode: rows[0]?.link_mode ?? 'view', members: await members(u.id, id), limits: { members: COLLAB_LIMITS.members } };
  }
  async function ensureShare(u, id) {
    await db.query(`INSERT INTO project_share (owner_id, id, sk, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (owner_id, id) DO NOTHING`, [u.id, id, token(), now()]);
  }

  /** sk boʻyicha kirish: { ownerId, ownerEmail, id, role, p } yoki 404 */
  async function access(u, req, need = 'comment') {
    const sk = String(req.params.sk ?? '');
    if (!SK_RE.test(sk)) throw gone();
    const { rows } = await db.query(
      `SELECT s.owner_id, s.id, COALESCE(o.email, o.phone) AS owner_email, p.type, p.name, p.meta, p.version, p.updated_at, p.deleted_at
       FROM project_share s JOIN projects p ON p.user_id = s.owner_id AND p.id = s.id JOIN users o ON o.id = s.owner_id
       WHERE s.sk = $1`, [sk]);
    const r = rows[0];
    if (!r || r.deleted_at) throw gone();
    const ownerId = Number(r.owner_id);
    let role = null;
    if (ownerId === u.id) role = 'owner';
    else if (whos(u).length) {
      const m = await db.query(`SELECT role FROM project_members WHERE owner_id=$1 AND id=$2 AND email = ANY($3::text[]) ORDER BY (role='edit') DESC LIMIT 1`, [ownerId, r.id, whos(u)]);
      role = m.rows[0]?.role ?? null;
    }
    if (!role) throw gone();
    if (need === 'edit' && role === 'comment') throw new ProjectError(403, 'forbidden', 'bu loyihada faqat izoh yozishingiz mumkin');
    if (need === 'owner' && role !== 'owner') throw new ProjectError(403, 'forbidden', 'faqat loyiha egasi uchun');
    return { sk, ownerId, ownerEmail: r.owner_email ?? null, id: r.id, role, p: r, principal: { id: ownerId, email: r.owner_email ?? null } };
  }
  const me = (u) => emailOf(u) ?? (u.phone ? String(u.phone) : `#${u.id}`);
  const isMe = (u, w) => !!w && whos(u).includes(String(w).toLowerCase().startsWith('+') ? String(w) : String(w).toLowerCase());
  /** biriktirish mumkin boʻlgan odamlar: egasi + aʼzolar */
  async function people(a) {
    const ms = await members(a.ownerId, a.id);
    return [{ email: a.ownerEmail, role: 'owner' }, ...ms.map((m) => ({ email: m.email, role: m.role }))].filter((x) => x.email);
  }
  async function assigneeOk(a, email) {
    if (email == null || email === '') return null;
    const e = cleanWho(email);
    if (!e || !(await people(a)).some((x) => x.email.toLowerCase() === e)) throw bad('bad_assignee', 'bu odam loyiha jamoasida yoʻq');
    return e;
  }

  /* ───── bildirishnomalar (18.12, prototip) ─────
     Faqat jamoadagilarga (egasi + aʼzolar) va harakat qilgan odamning oʻziga emas. Bir hodisada bir odamga — bitta yozuv. */
  async function notify(a, list, { actor, text = null, ref = null }) {
    const team = new Set((await people(a)).map((x) => x.email.toLowerCase().startsWith('+') ? x.email : x.email.toLowerCase()));
    const seen = new Set(actor ? [String(actor)] : []);
    for (const [who0, kind] of list) {
      if (!who0) continue;
      const who = isPhone(who0) ? who0 : String(who0).toLowerCase();
      if (seen.has(who) || !team.has(who)) continue;
      seen.add(who);
      await db.query(`INSERT INTO team_inbox (who, owner_id, id, kind, actor, text, ref, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [who, a.ownerId, a.id, kind, String(actor ?? ''), text ? String(text).slice(0, 160) : null, ref ? JSON.stringify(ref) : null, now()]);
      // Telegram (ulangan boʻlsa): kutilmaydi, xato bildirishnomani toʻxtatmaydi
      if (push) void push({ who, kind, actor, text, name: a.p?.name ?? a.name, sk: a.sk, id: a.id, owner: !!a.ownerEmail && who === (isPhone(a.ownerEmail) ? a.ownerEmail : String(a.ownerEmail).toLowerCase()) }).catch(() => undefined);
    }
  }
  const editors = async (a) => [[a.ownerEmail, 'owner'], ...(await members(a.ownerId, a.id)).filter((m) => m.role === 'edit').map((m) => [m.email, 'edit'])];

  /* ───── egasi: ulashish sozlamasi ───── */
  app.get('/projects/:id/share', guard(async (u, req) => { const id = idOf(req); await own(u, id); return shareState(u, id); }));

  /* jamoa kalitini yaratadi (izoh yozish uchun ham kerak) */
  app.post('/projects/:id/share', guard(async (u, req) => { const id = idOf(req); await own(u, id); await ensureShare(u, id); return shareState(u, id); }));

  app.post('/projects/:id/share/members', guard(async (u, req) => {
    const id = idOf(req); const p = await own(u, id);
    if (limited(`share:${u.id}`, 30)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const email = cleanWho(req.body?.email), role = String(req.body?.role ?? 'comment');
    if (!email) throw bad('bad_email', 'pochta yoki telefon raqami notoʻgʻri');
    if (!ROLES.includes(role)) throw bad('bad_role', 'rol notoʻgʻri');
    if (whos(u).includes(email)) throw bad('bad_email', 'bu sizning oʻz manzilingiz');
    const ms = await members(u.id, id);
    const fresh = !ms.some((m) => m.email === email);
    if (fresh && ms.length >= COLLAB_LIMITS.members) throw new ProjectError(403, 'max_members', `jamoa chegarasi: ${COLLAB_LIMITS.members} kishi`);
    await ensureShare(u, id);
    await db.query(`INSERT INTO project_members (owner_id, id, email, role, created_at) VALUES ($1,$2,$3,$4,$5)
                    ON CONFLICT (owner_id, id, email) DO UPDATE SET role = EXCLUDED.role`, [u.id, id, email, role, now()]);
    /* taklif xati — faqat yangi aʼzoga, bir marta; rol oʻzgarsa yoki xat ketmasa ham aʼzolik saqlanadi.
       invited: true — ketdi; false — ketmadi (pochta oʻchiq, kunlik chegara yoki xato) */
    let invited = false;
    if (fresh && invite && !isPhone(email) && emailOf(u) && req.body?.notify !== false && !limited(`inv:${u.id}`, COLLAB_LIMITS.invitesPerDay, 864e5)) {
      const lang = ['uz', 'en', 'ru'].includes(req.body?.lang) ? req.body.lang : (['uz', 'en', 'ru'].includes(u.lang) ? u.lang : 'uz');
      const { sk } = await shareState(u, id);
      try { await invite({ to: email, from: emailOf(u), name: p.name, role, url: `${appUrl}#/s/${sk}`, lang }); invited = true; }
      catch (e) { req.log.error({ err: e }, 'taklif xati'); }
    }
    return { ...(await shareState(u, id)), invited };
  }));

  app.delete('/projects/:id/share/members', guard(async (u, req) => {
    const id = idOf(req); await own(u, id);
    const email = cleanWho(req.query?.email);
    if (!email) throw bad('bad_email', 'pochta yoki telefon raqami notoʻgʻri');
    await db.query(`DELETE FROM project_members WHERE owner_id=$1 AND id=$2 AND email=$3`, [u.id, id, email]);
    await db.query(`UPDATE project_assign SET email=NULL WHERE owner_id=$1 AND id=$2 AND email=$3`, [u.id, id, email]);
    return shareState(u, id);
  }));

  /* havola: { on: true } — yoqish (bor boʻlsa oʻsha), { on: true, rotate: true } — yangisi (eskisi oʻladi), { on: false } — oʻchirish */
  app.post('/projects/:id/share/link', guard(async (u, req) => {
    const id = idOf(req); await own(u, id);
    await ensureShare(u, id);
    const on = req.body?.on !== false, rotate = req.body?.rotate === true;
    if (req.body?.mode !== undefined && !LINK_MODES.includes(req.body.mode)) throw bad('bad_mode', 'havola rejimi notoʻgʻri');
    if (!on) await db.query(`UPDATE project_share SET link_token=NULL WHERE owner_id=$1 AND id=$2`, [u.id, id]);
    else await db.query(`UPDATE project_share SET link_token=$3 WHERE owner_id=$1 AND id=$2 AND ($4::boolean OR link_token IS NULL)`, [u.id, id, token(24), rotate]);
    if (req.body?.mode !== undefined) await db.query(`UPDATE project_share SET link_mode=$3 WHERE owner_id=$1 AND id=$2`, [u.id, id, req.body.mode]);
    return shareState(u, id);
  }));

  /* ───── havola bilan koʻrish (hisobsiz) ───── */
  app.get('/link/:token', guard(async (_u, req) => {
    const t = String(req.params.token ?? '');
    if (limited(`link:${req.ip}`, 60)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    if (!SK_RE.test(t)) throw gone();
    const { rows } = await db.query(
      `SELECT s.owner_id, s.id, s.link_mode, p.deleted_at FROM project_share s JOIN projects p ON p.user_id = s.owner_id AND p.id = s.id WHERE s.link_token = $1`, [t]);
    if (!rows[0] || rows[0].deleted_at) throw gone();
    const d = await P().openDoc({ id: Number(rows[0].owner_id) }, rows[0].id);
    const { id, type, name, meta, version, updated } = d.project;
    return { project: { id, type, name, meta, version, updated }, role: 'view', mode: rows[0].link_mode ?? 'view', url: d.url };
  }, { anon: true }));

  /* ───── men bilan ulashilgan loyihalar ───── */
  app.get('/shared', guard(async (u) => {
    if (!whos(u).length) return { items: [] };
    const { rows } = await db.query(
      `SELECT DISTINCT ON (p.updated_at, s.sk) s.sk, p.id, p.type, p.name, p.meta, p.version, p.updated_at, m.role, COALESCE(o.email, o.phone) AS owner_email
       FROM project_members m JOIN project_share s ON s.owner_id = m.owner_id AND s.id = m.id
       JOIN projects p ON p.user_id = m.owner_id AND p.id = m.id JOIN users o ON o.id = m.owner_id
       WHERE m.email = ANY($1::text[]) AND p.deleted_at IS NULL ORDER BY p.updated_at DESC, s.sk LIMIT 300`, [whos(u)]);
    return { items: rows.map((r) => ({ sk: r.sk, id: r.id, type: r.type, name: r.name, meta: r.meta ?? {}, version: r.version, updated: iso(r.updated_at), role: r.role, owner: r.owner_email })) };
  }));

  /* ───── jamoa aʼzosi: ochish va saqlash ───── */
  app.get('/collab/:sk', guard(async (u, req) => {
    const a = await access(u, req);
    const d = await P().openDoc(a.principal, a.id, req.query?.version);
    const { id, type, name, meta, version, updated } = d.project;
    return { project: { id, type, name, meta, version, updated }, version: d.version, role: a.role, owner: a.ownerEmail, people: await people(a), url: d.url };
  }));
  app.post('/collab/:sk/upload', guard(async (u, req) => {
    const a = await access(u, req, 'edit');
    return P().upload(a.principal, a.id, req.body ?? {}, { actor: u, create: false });
  }));
  app.post('/collab/:sk/commit', guard(async (u, req) => {
    const a = await access(u, req, 'edit');
    const r = await P().commit(a.principal, a.id, req.body ?? {}, { actor: u, create: false, rename: a.role === 'owner' });
    const { id, type, name, meta, version, updated } = r.project;
    return { project: { id, type, name, meta, version, updated } };
  }));
  /* aʼzo oʻzi chiqib ketadi */
  app.post('/collab/:sk/leave', guard(async (u, req) => {
    const a = await access(u, req);
    if (a.role === 'owner') throw bad('owner', 'egasi loyihadan chiqa olmaydi');
    await db.query(`DELETE FROM project_members WHERE owner_id=$1 AND id=$2 AND email = ANY($3::text[])`, [a.ownerId, a.id, whos(u)]);
    await db.query(`UPDATE project_assign SET email=NULL WHERE owner_id=$1 AND id=$2 AND email = ANY($3::text[])`, [a.ownerId, a.id, whos(u)]);
    return { ok: true };
  }));

  /* ───── izohlar ───── */
  const cRow = (r) => ({
    cid: Number(r.cid), parent: r.parent == null ? null : Number(r.parent), author: r.author, body: r.body, anchor: r.anchor ?? null,
    assignee: r.assignee ?? null, resolved: iso(r.resolved_at), resolvedBy: r.resolved_by ?? null, created: iso(r.created_at), edited: iso(r.edited_at), ext: !!r.ext,
  });
  async function comment(a, req) {
    const cid = Number(req.params.cid);
    if (!Number.isSafeInteger(cid) || cid <= 0) throw new ProjectError(404, 'not_found', 'izoh topilmadi');
    const { rows } = await db.query(`SELECT * FROM project_comments WHERE cid=$1 AND owner_id=$2 AND id=$3`, [cid, a.ownerId, a.id]);
    if (!rows[0]) throw new ProjectError(404, 'not_found', 'izoh topilmadi');
    return rows[0];
  }

  app.get('/collab/:sk/comments', guard(async (u, req) => {
    const a = await access(u, req);
    const { rows } = await db.query(`SELECT * FROM project_comments WHERE owner_id=$1 AND id=$2 ORDER BY cid`, [a.ownerId, a.id]);
    return { items: rows.map(cRow), role: a.role, me: me(u) };
  }));

  app.post('/collab/:sk/comments', guard(async (u, req) => {
    const a = await access(u, req);
    if (limited(`cmt:${u.id}`, 30)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const b = req.body ?? {};
    const body = cleanText(b.body, COLLAB_LIMITS.body);
    if (!body) throw bad('bad_body', 'izoh matni boʻsh');
    let parent = null, anchor = null, assignee = null;
    if (b.parent != null) {
      const { rows } = await db.query(`SELECT cid, parent FROM project_comments WHERE cid=$1 AND owner_id=$2 AND id=$3`, [Number(b.parent) || 0, a.ownerId, a.id]);
      if (!rows[0] || rows[0].parent != null) throw bad('bad_parent', 'javob faqat mavzuga yoziladi');
      parent = Number(rows[0].cid);
    } else {
      anchor = cleanAnchor(b.anchor);
      assignee = await assigneeOk(a, b.assignee);
    }
    const n = await db.query(`SELECT COUNT(*) AS n FROM project_comments WHERE owner_id=$1 AND id=$2`, [a.ownerId, a.id]);
    if (Number(n.rows[0].n) >= COLLAB_LIMITS.comments) throw new ProjectError(403, 'max_comments', `izohlar chegarasi: ${COLLAB_LIMITS.comments}`);
    const { rows } = await db.query(
      `INSERT INTO project_comments (owner_id, id, parent, author_id, author, body, anchor, assignee, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [a.ownerId, a.id, parent, u.id, me(u), body, anchor ? JSON.stringify(anchor) : null, assignee, now()]);
    const c = rows[0], team = (await people(a)).map((x) => x.email);
    const list = mentions(body, team).map((w) => [w, 'mention']);
    if (parent == null) { if (assignee) list.push([assignee, 'assign']); }
    else {
      const th = (await db.query(`SELECT author, author_id, assignee, ext FROM project_comments WHERE owner_id=$1 AND id=$2 AND (cid=$3 OR parent=$3)`, [a.ownerId, a.id, parent])).rows;
      for (const r of th) if (!r.ext && Number(r.author_id) !== u.id) list.push([r.author, 'reply']);
      if (th[0]?.assignee) list.push([th[0].assignee, 'reply']);
    }
    await notify(a, list, { actor: me(u), text: body, ref: { cid: Number(parent ?? c.cid), ...(anchor?.unit ? { unit: anchor.unit } : {}) } });
    return { comment: cRow(c) };
  }));

  /* matn — faqat muallif; hal qilindi / qayta ochish va biriktirish — jamoadagi har kim (faqat mavzuda) */
  app.patch('/collab/:sk/comments/:cid', guard(async (u, req) => {
    const a = await access(u, req);
    const c = await comment(a, req);
    const b = req.body ?? {};
    let { body, assignee, resolved_at: rAt, resolved_by: rBy, edited_at: eAt } = c;
    if (b.body !== undefined) {
      if (Number(c.author_id) !== u.id) throw new ProjectError(403, 'forbidden', 'izohni faqat muallifi tahrirlaydi');
      body = cleanText(b.body, COLLAB_LIMITS.body);
      if (!body) throw bad('bad_body', 'izoh matni boʻsh');
      eAt = now();
    }
    if (b.resolved !== undefined || b.assignee !== undefined) {
      if (c.parent != null) throw bad('bad_parent', 'bu amal faqat mavzu uchun');
      if (b.resolved !== undefined) { rAt = b.resolved ? (rAt ?? now()) : null; rBy = b.resolved ? (rBy ?? me(u)) : null; }
      if (b.assignee !== undefined) assignee = await assigneeOk(a, b.assignee);
    }
    const { rows } = await db.query(`UPDATE project_comments SET body=$2, assignee=$3, resolved_at=$4, resolved_by=$5, edited_at=$6 WHERE cid=$1 RETURNING *`,
      [c.cid, body, assignee, rAt, rBy, eAt]);
    const list = [];
    if (assignee && assignee !== c.assignee) list.push([assignee, 'assign']);
    if (rAt && !c.resolved_at && !c.ext) list.push([c.author, 'resolved']);
    if (list.length) await notify(a, list, { actor: me(u), text: c.body, ref: { cid: Number(c.cid) } });
    return { comment: cRow(rows[0]) };
  }));

  /* oʻchirish — muallif yoki egasi; mavzu oʻchsa javoblari ham */
  app.delete('/collab/:sk/comments/:cid', guard(async (u, req) => {
    const a = await access(u, req);
    const c = await comment(a, req);
    if (Number(c.author_id) !== u.id && a.role !== 'owner') throw new ProjectError(403, 'forbidden', 'izohni muallifi yoki loyiha egasi oʻchiradi');
    await db.query(`DELETE FROM project_comments WHERE owner_id=$1 AND id=$2 AND (cid=$3 OR parent=$3)`, [a.ownerId, a.id, c.cid]);
    return { ok: true };
  }));

  /* ───── dahani biriktirish ───── */
  const aRow = (r) => ({ unit: r.unit, email: r.email ?? null, status: r.status, note: r.note ?? null, by: r.updated_by, updated: iso(r.updated_at) });
  app.get('/collab/:sk/assign', guard(async (u, req) => {
    const a = await access(u, req);
    const { rows } = await db.query(`SELECT * FROM project_assign WHERE owner_id=$1 AND id=$2 ORDER BY unit`, [a.ownerId, a.id]);
    return { items: rows.map(aRow), people: await people(a), role: a.role, me: me(u) };
  }));

  /* { unit, email?, status?, note? }; { unit, clear: true } — biriktirishni olib tashlash.
     Egasi va muharrir — hammasi; izohchi — faqat oʻziga biriktirilgan daha holati va eslatmasi. */
  app.post('/collab/:sk/assign', guard(async (u, req) => {
    const a = await access(u, req);
    if (limited(`asg:${u.id}`, 60)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const b = req.body ?? {};
    const unit = cleanUnit(b.unit);
    if (!unit) throw bad('bad_unit', 'daha kodi notoʻgʻri');
    const cur = (await db.query(`SELECT * FROM project_assign WHERE owner_id=$1 AND id=$2 AND unit=$3`, [a.ownerId, a.id, unit])).rows[0] ?? null;
    const full = a.role !== 'comment';
    if (!full) {
      if (!cur || !cur.email || !isMe(u, cur.email)) throw new ProjectError(403, 'forbidden', 'bu daha sizga biriktirilmagan');
      if (b.email !== undefined || b.clear) throw new ProjectError(403, 'forbidden', 'biriktirishni egasi yoki muharrir oʻzgartiradi');
    }
    if (b.clear) {
      await db.query(`DELETE FROM project_assign WHERE owner_id=$1 AND id=$2 AND unit=$3`, [a.ownerId, a.id, unit]);
      return { item: null };
    }
    const email = b.email !== undefined ? await assigneeOk(a, b.email) : (cur?.email ?? null);
    const status = b.status !== undefined ? String(b.status) : (cur?.status ?? 'todo');
    if (!STATUSES.includes(status)) throw bad('bad_status', 'holat notoʻgʻri');
    const note = b.note !== undefined ? (cleanText(b.note, COLLAB_LIMITS.note) || null) : (cur?.note ?? null);
    if (!cur) {
      const n = await db.query(`SELECT COUNT(*) AS n FROM project_assign WHERE owner_id=$1 AND id=$2`, [a.ownerId, a.id]);
      if (Number(n.rows[0].n) >= COLLAB_LIMITS.units) throw new ProjectError(403, 'max_units', `dahalar chegarasi: ${COLLAB_LIMITS.units}`);
    }
    const { rows } = await db.query(
      `INSERT INTO project_assign (owner_id, id, unit, email, status, note, updated_by, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (owner_id, id, unit) DO UPDATE SET email=EXCLUDED.email, status=EXCLUDED.status, note=EXCLUDED.note, updated_by=EXCLUDED.updated_by, updated_at=EXCLUDED.updated_at
       RETURNING *`, [a.ownerId, a.id, unit, email, status, note, me(u), now()]);
    const list = [];
    if (email && email !== (cur?.email ?? null)) list.push([email, 'assign']);
    if (status !== (cur?.status ?? 'todo')) { if (email) list.push([email, 'status']); list.push([a.ownerEmail, 'status']); if (cur?.updated_by) list.push([cur.updated_by, 'status']); }
    if (list.length) await notify(a, list, { actor: me(u), text: status !== (cur?.status ?? 'todo') ? status : note, ref: { unit, status } });
    return { item: aRow(rows[0]) };
  }));

  /* ───── 18.12: bildirishnomalar qutisi ─────
     Faqat hozir ham jamoada boʻlgan loyihalardagi yozuvlar (chiqarilgan aʼzo eski xabarlarni koʻrmaydi). */
  const inboxRow = (r) => ({ nid: Number(r.nid), kind: r.kind, actor: r.actor, text: r.text ?? null, ref: r.ref ?? null, created: iso(r.created_at), read: !!r.read_at,
    project: { id: r.id, name: r.name, type: r.type, mine: Number(r.owner_id) === Number(r.uid), sk: r.sk ?? null } });
  app.get('/inbox', guard(async (u) => {
    const w = whos(u);
    const { rows } = await db.query(
      `SELECT n.*, p.name, p.type, s.sk, $2::bigint AS uid FROM team_inbox n
       JOIN projects p ON p.user_id = n.owner_id AND p.id = n.id AND p.deleted_at IS NULL
       LEFT JOIN project_share s ON s.owner_id = n.owner_id AND s.id = n.id
       WHERE n.who = ANY($1::text[]) AND (n.owner_id = $2 OR EXISTS (SELECT 1 FROM project_members m WHERE m.owner_id = n.owner_id AND m.id = n.id AND m.email = n.who))
       ORDER BY n.nid DESC LIMIT $3`, [w, u.id, COLLAB_LIMITS.inbox]);
    return { items: rows.map(inboxRow), unread: rows.filter((r) => !r.read_at).length };
  }));
  /* { all: true } yoki { nids: [..] } */
  app.post('/inbox/read', guard(async (u, req) => {
    const b = req.body ?? {}, w = whos(u);
    if (b.all) await db.query(`UPDATE team_inbox SET read_at=$2 WHERE who = ANY($1::text[]) AND read_at IS NULL`, [w, now()]);
    else {
      const ids = (Array.isArray(b.nids) ? b.nids : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 200);
      if (ids.length) await db.query(`UPDATE team_inbox SET read_at=$3 WHERE who = ANY($1::text[]) AND nid = ANY($2::bigint[]) AND read_at IS NULL`, [w, ids, now()]);
    }
    return { ok: true };
  }));

  /* ───── 18.12: versiyalar tarixi jamoaga (kim saqlagan, muhim/nomlangan nusxalar) va buyurtmachi tasdiqlari ───── */
  async function approvals(ownerId, id) {
    const { rows } = await db.query(`SELECT aid, version, name, note, created_at FROM project_approvals WHERE owner_id=$1 AND id=$2 ORDER BY aid DESC LIMIT 50`, [ownerId, id]);
    return rows.map((r) => ({ aid: Number(r.aid), version: r.version, name: r.name, note: r.note ?? null, created: iso(r.created_at) }));
  }
  app.get('/collab/:sk/versions', guard(async (u, req) => {
    const a = await access(u, req);
    return { items: await P().versions(a.ownerId, a.id), approvals: await approvals(a.ownerId, a.id), role: a.role };
  }));
  app.post('/collab/:sk/versions/:v/label', guard(async (u, req) => {
    const a = await access(u, req, 'edit');
    return P().labelVersion(a.ownerId, a.id, req.params.v, req.body?.label);
  }));

  /* ───── 18.12: buyurtmachi havolasi (link_mode = review) — hisobsiz izoh va «Maʼqulladim» ─────
     Buyurtmachi faqat oʻz (ext) mavzularini va ularga jamoa javoblarini koʻradi; jamoa ichki muhokamasi va pochtalar berilmaydi. */
  async function linkAccess(req) {
    const t = String(req.params.token ?? '');
    if (!SK_RE.test(t)) throw gone();
    const { rows } = await db.query(
      `SELECT s.owner_id, s.id, s.sk, s.link_mode, p.name, p.version, p.deleted_at, COALESCE(o.email, o.phone) AS owner_email FROM project_share s
       JOIN projects p ON p.user_id = s.owner_id AND p.id = s.id JOIN users o ON o.id = s.owner_id WHERE s.link_token = $1`, [t]);
    const r = rows[0];
    if (!r || r.deleted_at) throw gone();
    if (r.link_mode !== 'review') throw new ProjectError(403, 'view_only', 'bu havola faqat koʻrish uchun');
    return { ownerId: Number(r.owner_id), id: r.id, sk: r.sk, name: r.name, version: r.version, ownerEmail: r.owner_email };
  }
  const guestName = (v) => { const n = cleanText(v, COLLAB_LIMITS.guestName).replace(/[@<>]/g, ''); if (!n) throw bad('bad_name', 'ismingizni yozing'); return n; };
  const pubAuthor = (r) => (r.ext ? r.author : String(r.author).startsWith('+') ? 'Loyiha jamoasi' : String(r.author).split('@')[0]);
  app.get('/link/:token/comments', guard(async (_u, req) => {
    if (limited(`lnkr:${req.ip}`, 60)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const l = await linkAccess(req);
    const { rows } = await db.query(
      `SELECT * FROM project_comments c WHERE owner_id=$1 AND id=$2 AND (ext OR parent IN (SELECT cid FROM project_comments WHERE owner_id=$1 AND id=$2 AND ext AND parent IS NULL)) ORDER BY cid`, [l.ownerId, l.id]);
    const items = rows.filter((r) => r.parent == null ? r.ext : true).map((r) => ({ cid: Number(r.cid), parent: r.parent == null ? null : Number(r.parent), author: pubAuthor(r), team: !r.ext, body: r.body, anchor: r.anchor ?? null, resolved: iso(r.resolved_at), created: iso(r.created_at) }));
    return { items, version: l.version, approvals: (await approvals(l.ownerId, l.id)).map(({ version, name, created }) => ({ version, name, created })) };
  }, { anon: true }));
  app.post('/link/:token/comments', guard(async (_u, req) => {
    if (limited(`lnkc:${req.ip}`, 20, 3600e3)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const l = await linkAccess(req), b = req.body ?? {};
    const name = guestName(b.name), body = cleanText(b.body, COLLAB_LIMITS.body);
    if (!body) throw bad('bad_body', 'izoh matni boʻsh');
    let parent = null, anchor = null;
    if (b.parent != null) {
      const { rows } = await db.query(`SELECT cid FROM project_comments WHERE cid=$1 AND owner_id=$2 AND id=$3 AND parent IS NULL AND ext`, [Number(b.parent) || 0, l.ownerId, l.id]);
      if (!rows[0]) throw bad('bad_parent', 'javob faqat buyurtmachi mavzusiga yoziladi');
      parent = Number(rows[0].cid);
    } else anchor = cleanAnchor(b.anchor);
    const n = await db.query(`SELECT COUNT(*) AS n FROM project_comments WHERE owner_id=$1 AND id=$2`, [l.ownerId, l.id]);
    if (Number(n.rows[0].n) >= COLLAB_LIMITS.comments) throw new ProjectError(403, 'max_comments', `izohlar chegarasi: ${COLLAB_LIMITS.comments}`);
    const { rows } = await db.query(
      `INSERT INTO project_comments (owner_id, id, parent, author_id, author, body, anchor, ext, created_at) VALUES ($1,$2,$3,0,$4,$5,$6,true,$7) RETURNING *`,
      [l.ownerId, l.id, parent, name, body, anchor ? JSON.stringify(anchor) : null, now()]);
    await notify(l, (await editors(l)).map(([w]) => [w, 'client']), { actor: `${name} (buyurtmachi)`, text: body, ref: { cid: Number(parent ?? rows[0].cid) } });
    const r = rows[0];
    return { comment: { cid: Number(r.cid), parent: r.parent == null ? null : Number(r.parent), author: r.author, team: false, body: r.body, anchor: r.anchor ?? null, resolved: null, created: iso(r.created_at) } };
  }, { anon: true }));
  app.post('/link/:token/approve', guard(async (_u, req) => {
    if (limited(`lnka:${req.ip}`, 10, 3600e3)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const l = await linkAccess(req), b = req.body ?? {};
    const name = guestName(b.name), note = cleanText(b.note, COLLAB_LIMITS.note) || null;
    const v = Number(b.version ?? l.version);
    if (v !== l.version) throw new ProjectError(409, 'stale', 'loyiha yangilangan — sahifani qayta oching', { extra: { version: l.version } });
    await db.query(`INSERT INTO project_approvals (owner_id, id, version, name, note, created_at) VALUES ($1,$2,$3,$4,$5,$6)`, [l.ownerId, l.id, v, name, note, now()]);
    await notify(l, (await editors(l)).map(([w]) => [w, 'approve']), { actor: `${name} (buyurtmachi)`, text: note ?? `v${v}`, ref: { version: v } });
    return { ok: true, version: v };
  }, { anon: true }));
}
