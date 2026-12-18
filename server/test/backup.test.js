import { describe, it, expect } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { signPut, upload } from '../deploy/backup-upload.mjs';
import { makeR2 } from '../src/render/r2.js';

// 18.12 (audit C46): shifrlangan zaxirani R2 ga yuklash
describe('zaxira — R2 ga yuklash', () => {
  const env = { BACKUP_R2_ACCOUNT_ID: 'acc', BACKUP_R2_ACCESS_KEY_ID: 'kid', BACKUP_R2_SECRET_ACCESS_KEY: 'sec', BACKUP_R2_BUCKET: 'zaxira' };
  const now = new Date('2026-12-18T03:30:00Z');
  it('imzo server r2.js bilan aynan bir xil', async () => {
    let seen; const f = async (url, init) => { seen = { url, headers: init.headers }; return new Response('', { status: 200 }); };
    await makeR2({ accountId: 'acc', keyId: 'kid', secret: 'sec', bucket: 'zaxira', fetchImpl: f, now: () => now }).put('db/a.dump.age', Buffer.alloc(5), { type: 'application/octet-stream', bytes: 5 });
    const mine = signPut({ accountId: 'acc', keyId: 'kid', secret: 'sec', bucket: 'zaxira', key: 'db/a.dump.age', type: 'application/octet-stream', bytes: 5, now });
    expect(mine.url).toBe(seen.url);
    expect(mine.headers).toEqual(seen.headers);
  });
  it('faqat .age fayl yuklanadi; PUT hajmi va kaliti toʻgʻri', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'zx-'));
    try {
      await writeFile(join(dir, 'archemistry-2026-12-18.dump'), 'ochiq');
      await expect(upload(join(dir, 'archemistry-2026-12-18.dump'), env, async () => new Response(''), now)).rejects.toThrow(/shifrlangan/);
      await writeFile(join(dir, 'archemistry-2026-12-18.dump.age'), 'age-encryption.org/v1 …');
      const calls = [];
      const r = await upload(join(dir, 'archemistry-2026-12-18.dump.age'), env, async (url, init) => { calls.push({ url, init, body: await new Response(init.body).text() }); return new Response('', { status: 200 }); }, now);
      expect(r.key).toBe('db/archemistry-2026-12-18.dump.age');
      expect(calls[0].url).toBe('https://acc.r2.cloudflarestorage.com/zaxira/db/archemistry-2026-12-18.dump.age');
      expect(calls[0].init.headers['content-length']).toBe(String(r.bytes));
      expect(calls[0].body).toBe('age-encryption.org/v1 …');
      await expect(upload(join(dir, 'archemistry-2026-12-18.dump.age'), { ...env, BACKUP_R2_BUCKET: '' }, async () => new Response(''), now)).rejects.toThrow(/BACKUP_R2/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
