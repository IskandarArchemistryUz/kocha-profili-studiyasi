import type { Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

/* Render telefon va planshet sinovlari uchun soxta server (tanga sarflanmaydi) va namuna loyiha: ikki kadr, bitta natija. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
export const API = 'https://api.test', R2 = 'https://r2.test';

/** bir rangli PNG (model «hamma joyni qizil qilib yubordi» — belgidan tashqarisi baribir asl qolishi kerak) */
function solidPng(w: number, h: number, rgb: [number, number, number]): Buffer {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}
const RED = solidPng(256, 256, [230, 20, 20]);

export async function mock(page: Page, owner: boolean): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 0, created: new Date().toISOString(), finished: null, downgraded: false,
      params: { refs: 0, style: j.body.style }, tag: j.body.tag ?? 'x', ...(done ? { thumb: `${R2}/get/th/${id}.png`, out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'boss@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, up2: { coins: 1 }, nb3m: { coins: 2 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner, parallel: 4 });
    if (u.pathname === '/render/upload-url') return json(200, { key: `in/u1/${posted.length}-${Math.random().toString(36).slice(2, 6)}.webp`, url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 0, downgraded: false, balance: 40 }); }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { jobs.get(jm[1])!.n++; return json(200, view(jm[1])); }
    const fm = /^\/render\/jobs\/(\d+)\/file$/.exec(u.pathname);
    if (fm && jobs.has(fm[1])) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: jobs.get(fm[1])!.body.engine === 'nb3m' ? RED : Buffer.from(B64, 'base64') });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const cors = { 'access-control-allow-origin': '*' };
    if (r.request().method() === 'PUT') return r.fulfill({ status: 200, headers: cors, body: '' });
    return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from(B64, 'base64') });
  });
  await page.addInitScript(([a, o]) => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', o ? '1' : '0'); }, [API, owner] as const);
  return posted;
}

export async function seed(page: Page, bosh = false): Promise<void> {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await page.goto(`./render.html?asosiy=1`);
  await page.waitForFunction(() => !!(window as any).renderStudio);
  if (!bosh) await page.evaluate(async b64 => {
    const img = `data:image/png;base64,${b64}`, t = new Date().toISOString();
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const put = (k: string, v: unknown) => new Promise<void>((ok, no) => { const tx = db.transaction('cache', 'readwrite'); tx.objectStore('cache').put({ k, v, t: Date.now() }); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); });
    await put('render-src', [{ id: 'sMR1', name: 'Hovli tomondan', from: 'mr', subj: 'reja', t, img, w: 256, h: 256 }, { id: 'sMR2', name: 'Bulvardan', from: 'mr', subj: 'reja', t, img, w: 256, h: 256 }]);
    await put('render-out', [{ id: 'r1', srcId: 'sMR1', src: img, orig: img, name: 'Hovli tomondan · Foto', prompt: '…', model: 'Nano Banana 3', t, sty: 'foto', fid: 'qatiy', refs: 0 }]);
  }, B64);
  await page.goto(`./render.html?asosiy=1#/s/sMR1`);
}
