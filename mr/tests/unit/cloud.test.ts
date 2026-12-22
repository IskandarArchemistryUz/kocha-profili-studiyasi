import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { putProject, getProject, listProjects, putLayerData, getLayerData, _reset } from '../../src/storage/db';
import * as cloud from '../../src/storage/cloud';
import { saveText } from '../../src/ui/cloudui';
import { UL_KINDS } from '../../src/core/userlayers';
const KIND = UL_KINDS[0].id;

/** soxta server + R2 (server/src/projects.js mantigʻi qisqartirilgan) */
function fakeServer() {
  const r2 = new Map<string, Uint8Array>();
  const rows = new Map<string, { id: string; type: string; name: string; meta: any; version: number; key: string; bytes: number; updated: string }>();
  const pending = new Map<string, { id: string; base: number; bytes: number }>();
  let n = 0;
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const item = (r: any) => ({ id: r.id, type: r.type, name: r.name, meta: r.meta, version: r.version, bytes: r.bytes, created: r.updated, updated: r.updated, deleted: null });
  const f = async (url: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const u = new URL(String(url)); const method = init.method ?? 'GET';
    if (u.host === 'r2.test') {
      const key = decodeURIComponent(u.pathname.slice(5));
      if (method === 'PUT') { r2.set(key, new Uint8Array(init.body as Uint8Array)); return new Response(null, { status: 200 }); }
      const b = r2.get(key); return b ? new Response(b as BodyInit, { status: 200 }) : new Response('', { status: 404 });
    }
    const body = init.body ? JSON.parse(String(init.body)) : {};
    let m;
    if (u.pathname === '/projects' && method === 'GET') return json(200, { items: [...rows.values()].filter(r => r.type === (u.searchParams.get('type') ?? r.type)).map(item), usage: { bytes: [...rows.values()].reduce((a, r) => a + r.bytes, 0), count: rows.size, quota: 500 * 2 ** 20, max: 300 } });
    if ((m = u.pathname.match(/^\/projects\/([\w-]+)\/upload$/))) {
      const cur = rows.get(m[1]);
      if ((cur?.version ?? 0) !== body.base_version) return json(409, { error: 'conflict', message: 'loyiha boshqa qurilmada oʻzgargan', version: cur?.version ?? 0 });
      const key = `projects/1/${m[1]}/${++n}.json.gz`; pending.set(key, { id: m[1], base: body.base_version, bytes: body.bytes });
      return json(200, { key, put: { url: `https://r2.test/put/${key}`, headers: { 'content-type': 'application/gzip' } } });
    }
    if ((m = u.pathname.match(/^\/projects\/([\w-]+)\/commit$/))) {
      const pd = pending.get(body.key)!; const cur = rows.get(m[1]);
      if ((cur?.version ?? 0) !== pd.base) return json(409, { error: 'conflict', message: 'x', version: cur?.version ?? 0 });
      const r = { id: m[1], type: body.type, name: body.name, meta: body.meta, version: pd.base + 1, key: body.key, bytes: r2.get(body.key)!.byteLength, updated: new Date().toISOString() };
      rows.set(m[1], r); return json(200, { project: item(r) });
    }
    if ((m = u.pathname.match(/^\/projects\/([\w-]+)$/)) && method === 'GET') {
      const r = rows.get(m[1]); if (!r) return json(404, { error: 'not_found', message: 'loyiha topilmadi' });
      return json(200, { project: item(r), version: r.version, url: `https://r2.test/get/${r.key}` });
    }
    return json(404, { error: 'nf', message: 'nf' });
  };
  return { f: f as typeof fetch, r2, rows };
}
let srv: ReturnType<typeof fakeServer>;
const wipe = async () => { await _reset(); await new Promise(ok => { const r = indexedDB.deleteDatabase('archemistry-mr'); r.onsuccess = r.onerror = r.onblocked = () => ok(null); }); };
beforeEach(async () => { await wipe(); srv = fakeServer(); cloud._setFetch(srv.f); });
const tick = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('bulut — koʻchirish va boshqa qurilmada ochish', () => {
  it('gzip ↔ gunzip', async () => {
    const t = JSON.stringify({ a: 'Yunusobod'.repeat(500) });
    const z = await cloud.gzip(t);
    expect(z.byteLength).toBeLessThan(t.length / 10);
    expect(await cloud.gunzip(z)).toBe(t);
  });
  it('tanlab koʻchirish: R2 ga siqilgan fayl, server versiyasi 1, bogʻlanish yoziladi; brauzerdagi nusxa qoladi', async () => {
    const p = blankProject('Yunusobod 14'); await putProject(p);
    const it1 = await cloud.moveToCloud(p.id);
    expect(it1).toMatchObject({ id: p.id, name: 'Yunusobod 14', version: 1, meta: { buildings: 0, hasSite: false } });
    expect(await cloud.getLink(p.id)).toMatchObject({ version: 1 });
    expect(srv.r2.size).toBe(1);
    expect(await getProject(p.id)).not.toBeNull();
  });
  it('boshqa qurilma: brauzer boʻsh — bulutdan yuklanadi, import qilingan qatlam obyektlari bilan', async () => {
    const p = { ...blankProject('Noutbukda'), userLayers: [{ id: 'L1', name: 'Kadastr', kind: KIND, bbox: [69.2, 41.3, 69.21, 41.31], count: 1 } as any] };
    await putProject(p); await putLayerData(p.id, 'L1', [{ id: 1, h: 9 }]);
    await cloud.moveToCloud(p.id);
    await wipe();   // yangi qurilma
    expect(await listProjects()).toEqual([]);
    const got = await cloud.download(p.id);
    expect(got).toMatchObject({ id: p.id, name: 'Noutbukda' });
    expect(await getLayerData(p.id, 'L1')).toEqual([{ id: 1, h: 9 }]);
    expect(await cloud.getLink(p.id)).toMatchObject({ version: 1 });
  });
});

describe('bulut — avtomatik sinxron va ziddiyat', () => {
  it('bogʻlanmagan loyiha bulutga ketmaydi (faqat tanlab koʻchirilganlar)', async () => {
    const p = blankProject('Faqat brauzer'); await putProject(p);
    const st: string[] = []; const s = cloud.cloudSync(p.id, x => st.push(x), { delay: 5 });
    await tick(10); s.push({ ...p, name: 'B' }); await tick(30);
    expect(s.state).toBe('local'); expect(srv.r2.size).toBe(0); s.dispose();
  });
  it('bogʻlangan: oʻzgarish → bulutda versiya oshadi', async () => {
    const p = blankProject('A'); await putProject(p); await cloud.moveToCloud(p.id);
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5 });
    await tick(10); s.push({ ...p, name: 'A2' }); await tick(40); await s.flush();
    expect(s.state).toBe('cloud');
    expect(srv.rows.get(p.id)).toMatchObject({ name: 'A2', version: 2 });
    s.dispose();
  });
  it('ikki qurilma: eski versiyadan saqlash → «conflict»; «Bulutdagisini ochish» — shu nusxa alohida loyiha boʻlib qoladi', async () => {
    const p = blankProject('Umumiy'); await putProject(p); await cloud.moveToCloud(p.id);
    srv.rows.get(p.id)!.version = 5; srv.rows.get(p.id)!.name = 'Noutbukdagi';   // boshqa qurilma saqladi (fayl oʻsha)
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5, makeCopy: async d => { await putProject({ ...d, id: 'p_copy00001', name: `${d.name} (nusxa)` }); } });
    await tick(10); s.push({ ...p, name: 'Uydagi' }); await tick(40); await s.flush();
    expect(s.state).toBe('conflict');
    await s.resolve('theirs');
    expect((await getProject('p_copy00001'))!.name).toBe('Uydagi (nusxa)');
    expect(await cloud.getLink(p.id)).toMatchObject({ version: 5 });
    expect(s.state).toBe('cloud'); s.dispose();
  });
  it('«Shu nusxani bulutga yozish» — bulutdagi versiya ustiga (eski nusxa serverda qoladi)', async () => {
    const p = blankProject('Umumiy'); await putProject(p); await cloud.moveToCloud(p.id);
    srv.rows.get(p.id)!.version = 3;
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5 });
    await tick(10); s.push({ ...p, name: 'Meniki' }); await tick(40); await s.flush();
    expect(s.state).toBe('conflict');
    await s.resolve('mine');
    expect(srv.rows.get(p.id)).toMatchObject({ name: 'Meniki', version: 4 }); s.dispose();
  });
  it('internet yoʻq — «offline», keyin qayta urinadi', async () => {
    const p = blankProject('A'); await putProject(p); await cloud.moveToCloud(p.id);
    let down = true; cloud._setFetch(((u: any, i: any) => (down ? Promise.reject(new TypeError('net')) : srv.f(u, i))) as typeof fetch);
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5, retryMs: 20 });
    await tick(10); s.push({ ...p, name: 'B' });
    await expect.poll(() => s.state, { timeout: 2000, interval: 5 }).toBe('offline');   // CI sekin — vaqtga emas, holatga qaraymiz
    down = false; await tick(60); await s.flush();
    expect(s.state).toBe('cloud'); expect(srv.rows.get(p.id)!.name).toBe('B'); s.dispose();
  });
  /* «Ulashish» oynasi: muharrir loyihani koʻchirgandan keyin va oyna yopilganda relink() ni chaqiradi */
  it('ulashilgandan keyin loyiha oʻzgarmagan boʻlsa, qayta yuklanmaydi: bulutdagi versiya bekorga oshmaydi', async () => {
    const p = blankProject('A'), p2 = { ...p, name: 'Uchastka chizildi', updated: '2026-12-22T10:00:01.000Z' }; await putProject(p);
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5 });
    await tick(10); s.push(p2); await putProject(p2);   // hali bulutda emas: tahrir faqat brauzerda saqlandi
    await cloud.moveToCloud(p.id); await s.relink();    // oynada «Bulutga koʻchirish»
    await s.relink();                                   // oyna yopildi
    await tick(40); await s.flush();
    expect(srv.rows.get(p.id)).toMatchObject({ name: 'Uchastka chizildi', version: 1 });
    expect(s.state).toBe('cloud');
    s.push({ ...p2, name: 'B', updated: '2026-12-22T10:00:09.000Z' }); await tick(40); await s.flush();
    await s.relink(); await tick(40); await s.flush();   // «Ulashish» keyinroq yana ochib yopildi
    expect(srv.rows.get(p.id)).toMatchObject({ name: 'B', version: 2 }); s.dispose();
  });
  it('oyna ochiq turganda kelgan oʻzgarish yoʻqolmaydi: relink uni bulutga yuklaydi', async () => {
    const p = blankProject('A'); await putProject(p);
    const s = cloud.cloudSync(p.id, () => {}, { delay: 5 });
    await tick(10); await cloud.moveToCloud(p.id);
    s.push({ ...p, name: 'Oyna ochiqligida', updated: '2026-12-22T10:00:05.000Z' }); await s.relink();
    await tick(40); await s.flush();
    expect(srv.rows.get(p.id)).toMatchObject({ name: 'Oyna ochiqligida', version: 2 }); expect(s.state).toBe('cloud'); s.dispose();
  });
  it('holat matni', () => {
    expect(saveText('saved', 'cloud').s).toBe('saved');
    expect(saveText('saved', 'cloud').t).not.toBe(saveText('saved', 'local').t);
    expect(saveText('pending', 'cloud').s).toBe('pending');
    expect(saveText('saved', 'conflict').s).toBe('error');
  });
});

/** 3b-1: xizmatlar holati (`kalit@id`) loyiha bilan bulutga ketadi va boshqa qurilmada tiklanadi */
class MemLS { m = new Map<string, string>(); get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } }
describe('bulut — xizmatlar holati', () => {
  it('collect/restore: faqat shu loyiha kalitlari, @id olib tashlanadi', async () => {
    const { collectSvc, restoreSvc } = await import('../../src/storage/svcstate');
    const s = new MemLS(); s.setItem('joy-state@p_aaaa1', '{"c":[1]}'); s.setItem('joy-state@p_bbbb2', 'x'); s.setItem('mr-lite', 'sodda');
    expect(collectSvc('p_aaaa1', s)).toEqual({ 'joy-state': '{"c":[1]}' });
    const t = new MemLS(); expect(restoreSvc('p_cccc3', { 'kps_site': 'R', 'yomon kalit!': 'x', n: 5 }, t)).toBe(1);
    expect(t.getItem('kps_site@p_cccc3')).toBe('R');
  });
  it('yuklash → boshqa qurilmada tiklanadi; oʻzgarsa svcDirty', async () => {
    const mem = new MemLS(); (globalThis as any).localStorage = mem;
    try {
      const p = blankProject('Tahlil'); await putProject(p);
      mem.setItem(`joy-state@${p.id}`, '{"on":["relyef"]}'); mem.setItem(`render-base@${p.id}`, 'k1');
      await cloud.moveToCloud(p.id);
      expect(await cloud.svcDirty(p.id)).toBe(false);
      mem.setItem(`render-base@${p.id}`, 'k2');
      expect(await cloud.svcDirty(p.id)).toBe(true);
      await cloud.moveToCloud(p.id);
      await wipe(); mem.clear();   // yangi qurilma
      await cloud.download(p.id);
      expect(mem.getItem(`joy-state@${p.id}`)).toBe('{"on":["relyef"]}');
      expect(mem.getItem(`render-base@${p.id}`)).toBe('k2');
      expect(await cloud.svcDirty(p.id)).toBe(false);
    } finally { delete (globalThis as any).localStorage; }
  });
});
