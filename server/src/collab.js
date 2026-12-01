/* Jamoa ishi (01.12.2026): loyihani ulashish, rejaga izoh, dahani odamga biriktirish. Faqat server va API.
   Rollar:  owner — loyiha egasi (hujjat uning hisobida va kvotasida turadi);
            edit  — muharrir: ochadi, saqlaydi (navbat bilan — versiya mos kelmasa 409), izoh, biriktirish;
            comment — izohchi: ochadi, izoh yozadi, oʻziga biriktirilgan daha holatini oʻzgartiradi.
   Havola (link_token) — hisobsiz, faqat hujjatni koʻrish: izohlar va pochta manzillari berilmaydi.
   Begona odamga loyiha borligi ham bildirilmaydi: ruxsat yoʻq = 404.
   Bir vaqtda jonli tahrir yoʻq — bu alohida bosqich. */
import { randomBytes } from 'node:crypto';
import { ProjectError } from './projects.js';

export const ROLES = Object.freeze(['comment', 'edit']);
export const STATUSES = Object.freeze(['todo', 'doing', 'review', 'done']);
export const COLLAB_LIMITS = Object.freeze({ members: 20, comments: 2000, body: 2000, note: 300, units: 500, invitesPerDay: 20 });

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

export function registerCollab(app, { db, requireUser, limited, invite = null, appUrl = 'https://archemistry.uz/app/', now = () => new Date() }) {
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
    const { rows } = await db.query(`SELECT sk, link_token FROM project_share WHERE owner_id=$1 AND id=$2`, [u.id, id]);
    return { sk: rows[0]?.sk ?? null, link: rows[0]?.link_token ?? null, members: await members(u.id, id), limits: { members: COLLAB_LIMITS.members } };
  }
  async function ensureShare(u, id) {
    await db.query(`INSERT INTO project_share (owner_id, id, sk, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (owner_id, id) DO NOTHING`, [u.id, id, token(), now()]);
  }

  /** sk boʻyicha kirish: { ownerId, ownerEmail, id, role, p } yoki 404 */
  async function access(u, req, need = 'comment') {
    const sk = String(req.params.sk ?? '');
    if (!SK_RE.test(sk)) throw gone();
    const { rows } = await db.query(
      `SELECT s.owner_id, s.id, o.email AS owner_email, p.type, p.name, p.meta, p.version, p.updated_at, p.deleted_at
       FROM project_share s JOIN projects p ON p.user_id = s.owner_id AND p.id = s.id JOIN users o ON o.id = s.owner_id
       WHERE s.sk = $1`, [sk]);
    const r = rows[0];
    if (!r || r.deleted_at) throw gone();
    const ownerId = Number(r.owner_id);
    let role = null;
    if (ownerId === u.id) role = 'owner';
    else if (emailOf(u)) {
      const m = await db.query(`SELECT role FROM project_members WHERE owner_id=$1 AND id=$2 AND email=$3`, [ownerId, r.id, emailOf(u)]);
      role = m.rows[0]?.role ?? null;
    }
    if (!role) throw gone();
    if (need === 'edit' && role === 'comment') throw new ProjectError(403, 'forbidden', 'bu loyihada faqat izoh yozishingiz mumkin');
    if (need === 'owner' && role !== 'owner') throw new ProjectError(403, 'forbidden', 'faqat loyiha egasi uchun');
    return { sk, ownerId, ownerEmail: r.owner_email ?? null, id: r.id, role, p: r, principal: { id: ownerId, email: r.owner_email ?? null } };
  }
  const me = (u) => emailOf(u) ?? `#${u.id}`;
  /** biriktirish mumkin boʻlgan odamlar: egasi + aʼzolar */
  async function people(a) {
    const ms = await members(a.ownerId, a.id);
    return [{ email: a.ownerEmail, role: 'owner' }, ...ms.map((m) => ({ email: m.email, role: m.role }))].filter((x) => x.email);
  }
  async function assigneeOk(a, email) {
    if (email == null || email === '') return null;
    const e = cleanEmail(email);
    if (!e || !(await people(a)).some((x) => x.email.toLowerCase() === e)) throw bad('bad_assignee', 'bu odam loyiha jamoasida yoʻq');
    return e;
  }

  /* ───── egasi: ulashish sozlamasi ───── */
  app.get('/projects/:id/share', guard(async (u, req) => { const id = idOf(req); await own(u, id); return shareState(u, id); }));

  /* jamoa kalitini yaratadi (izoh yozish uchun ham kerak) */
  app.post('/projects/:id/share', guard(async (u, req) => { const id = idOf(req); await own(u, id); await ensureShare(u, id); return shareState(u, id); }));

  app.post('/projects/:id/share/members', guard(async (u, req) => {
    const id = idOf(req); const p = await own(u, id);
    if (limited(`share:${u.id}`, 30)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    const email = cleanEmail(req.body?.email), role = String(req.body?.role ?? 'comment');
    if (!email) throw bad('bad_email', 'pochta manzili notoʻgʻri');
    if (!ROLES.includes(role)) throw bad('bad_role', 'rol notoʻgʻri');
    if (email === emailOf(u)) throw bad('bad_email', 'bu sizning oʻz manzilingiz');
    const ms = await members(u.id, id);
    const fresh = !ms.some((m) => m.email === email);
    if (fresh && ms.length >= COLLAB_LIMITS.members) throw new ProjectError(403, 'max_members', `jamoa chegarasi: ${COLLAB_LIMITS.members} kishi`);
    await ensureShare(u, id);
    await db.query(`INSERT INTO project_members (owner_id, id, email, role, created_at) VALUES ($1,$2,$3,$4,$5)
                    ON CONFLICT (owner_id, id, email) DO UPDATE SET role = EXCLUDED.role`, [u.id, id, email, role, now()]);
    /* taklif xati — faqat yangi aʼzoga, bir marta; rol oʻzgarsa yoki xat ketmasa ham aʼzolik saqlanadi.
       invited: true — ketdi; false — ketmadi (pochta oʻchiq, kunlik chegara yoki xato) */
    let invited = false;
    if (fresh && invite && emailOf(u) && req.body?.notify !== false && !limited(`inv:${u.id}`, COLLAB_LIMITS.invitesPerDay, 864e5)) {
      const lang = ['uz', 'en', 'ru'].includes(req.body?.lang) ? req.body.lang : (['uz', 'en', 'ru'].includes(u.lang) ? u.lang : 'uz');
      const { sk } = await shareState(u, id);
      try { await invite({ to: email, from: emailOf(u), name: p.name, role, url: `${appUrl}#/s/${sk}`, lang }); invited = true; }
      catch (e) { req.log.error({ err: e }, 'taklif xati'); }
    }
    return { ...(await shareState(u, id)), invited };
  }));

  app.delete('/projects/:id/share/members', guard(async (u, req) => {
    const id = idOf(req); await own(u, id);
    const email = cleanEmail(req.query?.email);
    if (!email) throw bad('bad_email', 'pochta manzili notoʻgʻri');
    await db.query(`DELETE FROM project_members WHERE owner_id=$1 AND id=$2 AND email=$3`, [u.id, id, email]);
    await db.query(`UPDATE project_assign SET email=NULL WHERE owner_id=$1 AND id=$2 AND email=$3`, [u.id, id, email]);
    return shareState(u, id);
  }));

  /* havola: { on: true } — yoqish (bor boʻlsa oʻsha), { on: true, rotate: true } — yangisi (eskisi oʻladi), { on: false } — oʻchirish */
  app.post('/projects/:id/share/link', guard(async (u, req) => {
    const id = idOf(req); await own(u, id);
    await ensureShare(u, id);
    const on = req.body?.on !== false, rotate = req.body?.rotate === true;
    if (!on) await db.query(`UPDATE project_share SET link_token=NULL WHERE owner_id=$1 AND id=$2`, [u.id, id]);
    else await db.query(`UPDATE project_share SET link_token=$3 WHERE owner_id=$1 AND id=$2 AND ($4::boolean OR link_token IS NULL)`, [u.id, id, token(24), rotate]);
    return shareState(u, id);
  }));

  /* ───── havola bilan koʻrish (hisobsiz) ───── */
  app.get('/link/:token', guard(async (_u, req) => {
    const t = String(req.params.token ?? '');
    if (limited(`link:${req.ip}`, 60)) throw new ProjectError(429, 'rate', 'juda koʻp soʻrov');
    if (!SK_RE.test(t)) throw gone();
    const { rows } = await db.query(
      `SELECT s.owner_id, s.id, p.deleted_at FROM project_share s JOIN projects p ON p.user_id = s.owner_id AND p.id = s.id WHERE s.link_token = $1`, [t]);
    if (!rows[0] || rows[0].deleted_at) throw gone();
    const d = await P().openDoc({ id: Number(rows[0].owner_id) }, rows[0].id);
    const { id, type, name, meta, version, updated } = d.project;
    return { project: { id, type, name, meta, version, updated }, role: 'view', url: d.url };
  }, { anon: true }));

  /* ───── men bilan ulashilgan loyihalar ───── */
  app.get('/shared', guard(async (u) => {
    const e = emailOf(u);
    if (!e) return { items: [] };
    const { rows } = await db.query(
      `SELECT s.sk, p.id, p.type, p.name, p.meta, p.version, p.updated_at, m.role, o.email AS owner_email
       FROM project_members m JOIN project_share s ON s.owner_id = m.owner_id AND s.id = m.id
       JOIN projects p ON p.user_id = m.owner_id AND p.id = m.id JOIN users o ON o.id = m.owner_id
       WHERE m.email = $1 AND p.deleted_at IS NULL ORDER BY p.updated_at DESC LIMIT 300`, [e]);
    return { items: rows.map((r) => ({ sk: r.sk, id: r.id, type: r.type, name: r.name, meta: r.meta ?? {}, version: r.version, updated: iso(r.updated_at), role: r.role, owner: r.owner_email })) };
  }));

  /* ───── jamoa aʼzosi: ochish va saqlash ───── */
  app.get('/collab/:sk', guard(async (u, req) => {
    const a = await access(u, req);
    const d = await P().openDoc(a.principal, a.id);
    const { id, type, name, meta, version, updated } = d.project;
    return { project: { id, type, name, meta, version, updated }, role: a.role, owner: a.ownerEmail, people: await people(a), url: d.url };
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
    await db.query(`DELETE FROM project_members WHERE owner_id=$1 AND id=$2 AND email=$3`, [a.ownerId, a.id, emailOf(u)]);
    await db.query(`UPDATE project_assign SET email=NULL WHERE owner_id=$1 AND id=$2 AND email=$3`, [a.ownerId, a.id, emailOf(u)]);
    return { ok: true };
  }));

  /* ───── izohlar ───── */
  const cRow = (r) => ({
    cid: Number(r.cid), parent: r.parent == null ? null : Number(r.parent), author: r.author, body: r.body, anchor: r.anchor ?? null,
    assignee: r.assignee ?? null, resolved: iso(r.resolved_at), resolvedBy: r.resolved_by ?? null, created: iso(r.created_at), edited: iso(r.edited_at),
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
    return { comment: cRow(rows[0]) };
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
      if (!cur || !cur.email || cur.email !== emailOf(u)) throw new ProjectError(403, 'forbidden', 'bu daha sizga biriktirilmagan');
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
    return { item: aRow(rows[0]) };
  }));
}
