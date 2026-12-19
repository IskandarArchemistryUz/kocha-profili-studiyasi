import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { putProject, getProject, exportJSON, _reset } from '../../src/storage/db';
import * as cloud from '../../src/storage/cloud';
import { getVia, setVia, pathOf, canWrite } from '../../src/storage/via';
import { openShared, addMember, setLink, sharedWithMe, memberUrl, linkUrl } from '../../src/storage/share';
import { saveText } from '../../src/ui/cloudui';

/** soxta server (server/src/collab.js qisqartirilgan): bitta egasining loyihasi, sk va token orqali kirish */
function fakeServer(doc: Project, role: 'edit' | 'comment' | 'owner' = 'edit') {
  const r2 = new Map<string, Uint8Array>();
  const st = { version: 1, key: 'k1', name: doc.name, role, calls: [] as string[], denyAll: false };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const proj = () => ({ id: doc.id, type: 'master', name: st.name, meta: {}, version: st.version, updated: '2026-12-01T06:00:00.000Z' });
  let n = 1; const pending = new Map<string, number>();
  const put = async (d: Project) => { r2.set(st.key, await cloud.gzip(exportJSON(d, {}))); };
  const f = async (url: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const u = new URL(String(url)); const method = init.method ?? 'GET';
    if (u.host === 'r2.test') {
      const key = decodeURIComponent(u.pathname.slice(1));
      if (method === 'PUT') { r2.set(key, new Uint8Array(init.body as Uint8Array)); return new Response(null, { status: 200 }); }
      const b = r2.get(key); return b ? new Response(b as BodyInit, { status: 200 }) : new Response('', { status: 404 });
    }
    st.calls.push(`${method} ${u.pathname}${u.search}`);
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (st.denyAll) return json(404, { error: 'not_found', message: 'loyiha topilmadi' });
    if (u.pathname === '/collab/SK_abcdefgh12345678' && method === 'GET') return json(200, { project: proj(), role: st.role, owner: 'ali@mail.uz', people: [], url: `https://r2.test/${st.key}` });
    if (u.pathname === '/link/TOKEN_abcdefgh1234567890' && method === 'GET') return json(200, { project: proj(), role: 'view', url: `https://r2.test/${st.key}` });
    if (u.pathname === '/collab/SK_abcdefgh12345678/upload') {
      if (st.role === 'comment') return json(403, { error: 'forbidden', message: 'bu loyihada faqat izoh yozishingiz mumkin' });
      if (body.base_version !== st.version) return json(409, { error: 'conflict', message: 'x', version: st.version });
      const key = `k${++n}`; pending.set(key, body.base_version);
      return json(200, { key, put: { url: `https://r2.test/${key}`, headers: {} } });
    }
    if (u.pathname === '/collab/SK_abcdefgh12345678/commit') { st.version = pending.get(body.key)! + 1; st.key = body.key; return json(200, { project: proj() }); }
    if (u.pathname === '/shared') return json(200, { items: [{ sk: 'SK_abcdefgh12345678', ...proj(), role: st.role, owner: 'ali@mail.uz' }] });
    if (u.pathname === `/projects/${doc.id}/share/members` && method === 'POST') return json(200, { sk: 'SK_abcdefgh12345678', link: null, members: [{ email: body.email, role: body.role, added: '' }], limits: { members: 20 }, invited: true, _lang: body.lang });
    if (u.pathname === `/projects/${doc.id}/share/link`) return json(200, { sk: 'SK_abcdefgh12345678', link: body.on ? 'TOKEN_abcdefgh1234567890' : null, members: [], limits: { members: 20 } });
    return json(404, { error: 'not_found', message: 'loyiha topilmadi' });
  };
  return { f: f as typeof fetch, st, put, r2 };
}
const SK = 'SK_abcdefgh12345678', TOKEN = 'TOKEN_abcdefgh1234567890';
let doc: Project;
const wipe = async () => { await _reset(); await new Promise(ok => { const r = indexedDB.deleteDatabase('archemistry-mr'); r.onsuccess = r.onerror = r.onblocked = () => ok(null); }); };
beforeEach(async () => { await wipe(); doc = { ...blankProject('Yunusobod 14'), id: 'p_egasiniki1' }; });

describe('ulashish — kirish yoʻli (via)', () => {
  it('manzil: oʻz loyihasi, jamoa, havola; yozish huquqi', () => {
    expect(pathOf('p_1', null)).toBe('/projects/p_1');
    expect(pathOf('p_1', { sk: SK, role: 'edit' })).toBe(`/collab/${SK}`);
    expect(pathOf('p_1', { token: TOKEN, role: 'view' })).toBe(`/link/${TOKEN}`);
    expect([canWrite(null), canWrite({ sk: SK, role: 'edit' }), canWrite({ sk: SK, role: 'comment' }), canWrite({ token: TOKEN, role: 'view' })]).toEqual([true, true, false, false]);
    expect(memberUrl(SK)).toMatch(/#\/s\/SK_abcdefgh12345678$/);
    expect(linkUrl(TOKEN)).toMatch(/#\/l\/TOKEN_abcdefgh1234567890$/);
  });

  it('taklif bilan ochish: hujjat brauzerga tushadi, yoʻl va versiya yoziladi', async () => {
    const s = fakeServer(doc); await s.put(doc); cloud._setFetch(s.f);
    const r = await openShared('sk', SK);
    expect(r).toEqual({ id: doc.id, mine: false, role: 'edit' });
    expect((await getProject(doc.id))?.name).toBe('Yunusobod 14');
    expect(await getVia(doc.id)).toEqual({ sk: SK, role: 'edit', owner: 'ali@mail.uz' });
    expect((await cloud.getLink(doc.id))?.version).toBe(1);
    expect((await sharedWithMe()).items[0]).toMatchObject({ sk: SK, role: 'edit', owner: 'ali@mail.uz' });
  });

  it('muharrir saqlaydi: /collab orqali, /projects ga soʻrov ketmaydi; eski versiya — conflict', async () => {
    const s = fakeServer(doc); await s.put(doc); cloud._setFetch(s.f);
    await openShared('sk', SK); s.st.calls.length = 0;
    const p = await cloud.upload({ ...doc, name: 'Oʻzgargan' });
    expect(p.version).toBe(2);
    expect(s.st.calls).toEqual([`POST /collab/${SK}/upload`, `POST /collab/${SK}/commit`]);
    expect((await cloud.getLink(doc.id))?.version).toBe(2);
    s.st.version = 5;   // egasi oraliqda saqlagan
    await expect(cloud.upload(doc)).rejects.toMatchObject({ code: 'conflict' });
    expect((await cloud.info(doc.id)).version).toBe(5);
  });

  it('izohchi: bulutga yozilmaydi (soʻrov ham ketmaydi); sinxron holati «view»', async () => {
    const s = fakeServer(doc, 'comment'); await s.put(doc); cloud._setFetch(s.f);
    await openShared('sk', SK); s.st.calls.length = 0;
    await expect(cloud.upload(doc)).rejects.toMatchObject({ code: 'readonly' });
    expect(s.st.calls).toEqual([]);
    const states: string[] = [];
    const sync = cloud.cloudSync(doc.id, x => states.push(x), { delay: 5 });
    await sync.relink(); sync.push({ ...doc, name: 'x' });
    await new Promise(r => setTimeout(r, 40)); await sync.flush(); sync.dispose();
    expect(sync.state).toBe('view');
    expect(states).not.toContain('pending');
    expect(s.st.calls).toEqual([]);
    expect(saveText('saved', 'view')).toMatchObject({ s: 'saved' });
    expect(saveText('saved', 'view').t).not.toBe(saveText('saved', 'cloud').t);   // «saqlandi · bulutda» emas
  });

  it('rol serverda oʻzgarsa — keyingi soʻrovda brauzerdagi yozuv yangilanadi', async () => {
    const s = fakeServer(doc, 'comment'); await s.put(doc); cloud._setFetch(s.f);
    await openShared('sk', SK);
    s.st.role = 'edit';
    await cloud.info(doc.id);
    expect((await getVia(doc.id))?.role).toBe('edit');
    expect((await cloud.upload(doc)).version).toBe(2);
  });

  it('havola bilan ochish: hisobsiz, rol «view», yozib boʻlmaydi', async () => {
    const s = fakeServer(doc); await s.put(doc); cloud._setFetch(s.f);
    const r = await openShared('token', TOKEN);
    expect(r).toEqual({ id: doc.id, mine: false, role: 'view' });
    expect(await getVia(doc.id)).toEqual({ token: TOKEN, role: 'view', mode: 'view' });
    await expect(cloud.upload(doc)).rejects.toMatchObject({ code: 'readonly' });
    expect((await cloud.info(doc.id)).version).toBe(1);
  });

  it('egasi oʻz havolasini ochsa — brauzerdagi loyihasiga tegilmaydi', async () => {
    const s = fakeServer(doc, 'owner'); await s.put({ ...doc, name: 'Bulutdagi eski nom' }); cloud._setFetch(s.f);
    await putProject({ ...doc, name: 'Mening joriy ishim' });
    expect(await openShared('sk', SK)).toEqual({ id: doc.id, mine: true, role: 'owner' });
    expect(await openShared('token', TOKEN)).toMatchObject({ mine: true });
    expect((await getProject(doc.id))?.name).toBe('Mening joriy ishim');
    expect(await getVia(doc.id)).toBeNull();
  });

  it('jamoa aʼzosi havolani ham ochsa — huquqi pasaymaydi', async () => {
    const s = fakeServer(doc); await s.put(doc); cloud._setFetch(s.f);
    await openShared('sk', SK);
    expect(await openShared('token', TOKEN)).toEqual({ id: doc.id, mine: false, role: 'edit' });
    expect(await getVia(doc.id)).toMatchObject({ sk: SK, role: 'edit' });
  });

  it('ruxsat yoʻq (404): hech narsa yozilmaydi', async () => {
    const s = fakeServer(doc); s.st.denyAll = true; cloud._setFetch(s.f);
    await expect(openShared('sk', SK)).rejects.toMatchObject({ code: 'not_found' });
    expect(await getVia(doc.id)).toBeNull();
    expect(await getProject(doc.id)).toBeNull();
  });

  it('egasi: taklif (interfeys tili bilan) va havolani yoqish', async () => {
    const s = fakeServer(doc); cloud._setFetch(s.f);
    const a = await addMember(doc.id, 'vali@mail.uz', 'edit') as any;
    expect(a).toMatchObject({ invited: true, members: [{ email: 'vali@mail.uz', role: 'edit' }] });
    expect(typeof a._lang).toBe('string');
    expect((await setLink(doc.id, true)).link).toBe(TOKEN);
    expect((await setLink(doc.id, false)).link).toBeNull();
  });

  it('oʻz loyihasi avvalgidek /projects orqali', async () => {
    const s = fakeServer(doc); cloud._setFetch(s.f);
    await putProject(doc);
    await expect(cloud.info(doc.id)).rejects.toMatchObject({ code: 'not_found' });
    expect(s.st.calls).toEqual([`GET /projects/${doc.id}`]);
    await setVia('p_boshqa', { sk: SK, role: 'edit' });
    expect(await getVia(doc.id)).toBeNull();
  });
});
