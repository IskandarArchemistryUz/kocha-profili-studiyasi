import { afterEach, describe, expect, it, vi } from 'vitest';
import Fastify from 'fastify';
import { registerDwg } from '../src/dwg/routes.js';
import { convertDwg, MAX_INPUT } from '../src/dwg/convert.js';

const origin = 'https://example.test';
const raw = Buffer.from('AC1032' + 'x'.repeat(80));
const dxf = Buffer.from('0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n');
const apps = [];
afterEach(async () => { await Promise.all(apps.splice(0).map(a => a.close())); });

function setup(options = {}) {
  const app = Fastify({ bodyLimit: 64 * 1024 });
  apps.push(app);
  const convert = vi.fn(async () => dxf);
  registerDwg(app, {
    origins: [origin], limited: () => false, convert,
    requireUser: async (req, reply) => {
      if (req.headers.authorization === 'session') return { id: 'user' };
      reply.code(401).send({ error: 'auth' });
      return null;
    }, ...options,
  });
  app.post('/other', async () => 'other');
  const upload = (payload = raw, headers = {}, url = '/dwg/convert') => app.inject({
    method: 'POST', url, payload: Buffer.from(payload), headers: { origin, 'x-archemistry-dwg': 'stream-v1', authorization: 'session', 'content-type': 'application/octet-stream', ...headers },
  });
  return { app, upload, convert };
}

describe('DWG → DXF', () => {
  it('enables uploads only when both the reader and streaming proxy are ready', async () => {
    const headers = { 'x-archemistry-dwg': 'stream-v1' };
    const url = '/dwg/convert';
    const { app, upload, convert } = setup();
    expect((await app.inject({ url })).json()).toEqual({ enabled: false });
    expect((await upload(raw, { 'x-archemistry-dwg': 'missing' })).statusCode).toBe(503);
    expect(convert).not.toHaveBeenCalled();
    const ready = await app.inject({ url, headers });
    expect(ready.json()).toEqual({ enabled: true });
    expect(ready.headers['cache-control']).toBe('no-store');
    const missing = setup({ dir: '/missing', convert: undefined });
    expect((await missing.app.inject({ url, headers })).json()).toEqual({ enabled: false });
  });
  it('finds the exact production dependency installed by npm ci', async () => {
    const { fileURLToPath } = await import('node:url');
    const dir = fileURLToPath(new URL('../node_modules/@mlightcad/libredwg-web/', import.meta.url));
    const { app } = setup({ dir, convert: undefined });
    const ready = await app.inject({ url: '/dwg/convert', headers: { 'x-archemistry-dwg': 'stream-v1' } });
    expect(ready.json()).toEqual({ enabled: true });
  });
  it('is disabled without a reader', async () => {
    const { upload } = setup({ convert: undefined });
    expect((await upload()).statusCode).toBe(404);
  });
  it('clears the input after use and recovers after a failed conversion', async () => {
    const { upload, convert } = setup();
    convert.mockRejectedValueOnce(Object.assign(new Error('bad input'), { code: 'invalid' }));
    expect((await upload(Buffer.from(raw))).statusCode).toBe(422);
    expect(convert.mock.calls[0][0].every(byte => !byte)).toBe(true);
    expect((await upload(Buffer.from(raw))).statusCode).toBe(200);
    expect(convert.mock.calls[1][0].every(byte => !byte)).toBe(true);
  });
  it('returns binary DXF without caches or file names, leaves other routes alone', async () => {
    const { upload, convert } = setup();
    const input = Buffer.concat([raw, Buffer.alloc(70000)]);
    const r = await upload(input);
    expect(r.statusCode).toBe(200);
    expect(r.rawPayload).toEqual(dxf);
    expect(r.headers['content-type']).toContain('application/dxf');
    expect(r.headers['cache-control']).toContain('no-store');
    expect(r.headers['content-disposition']).toBeUndefined();
    expect(convert).toHaveBeenCalledOnce();
    expect((await upload(raw, {}, '/other')).statusCode).toBe(415);
  });
  it('requires a trusted origin, login, size, binary content and an accepted signature', async () => {
    const { upload, convert } = setup();
    expect((await upload(raw, { origin: 'https://other.test' })).statusCode).toBe(403);
    expect((await upload(raw, { authorization: '' })).statusCode).toBe(401);
    expect((await upload(raw, { 'content-type': 'text/plain' })).statusCode).toBe(415);
    expect((await upload(raw, { 'content-encoding': 'gzip' })).statusCode).toBe(415);
    expect((await upload(raw, { 'content-length': String(MAX_INPUT + 1) })).statusCode).toBe(413);
    expect((await upload(Buffer.from('not a drawing'))).statusCode).toBe(422);
    expect(convert).not.toHaveBeenCalled();
  });
  it('declines requests over the user limit', async () => {
    const { upload, convert } = setup({ limited: () => true });
    expect((await upload()).statusCode).toBe(429);
    expect(convert).not.toHaveBeenCalled();
  });
  it('refuses concurrent work, releases capacity after completion and errors', async () => {
    let finish, entered;
    const ready = new Promise(resolve => { entered = resolve; });
    const { upload, convert } = setup();
    convert.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; entered(); }));
    const pending = upload().then(r => r.statusCode);
    await ready;
    expect((await upload()).statusCode).toBe(429);
    finish(dxf);
    expect(await pending).toBe(200);
    convert.mockRejectedValueOnce(new Error('private metadata'));
    const failed = await upload();
    expect(failed.statusCode).toBe(503);
    expect(failed.body).not.toContain('private');
    expect((await upload()).statusCode).toBe(200);
  });
  it('stops before launching if the browser cancelled', async () => {
    await expect(convertDwg(raw, '/unused', AbortSignal.abort())).rejects.toMatchObject({ code: 'cancelled' });
  });
});

describe('Bir martalik jarayon', () => {
  it('detects an unavailable reader without returning a local path', async () => {
    const { upload } = setup({ dir: '/missing', convert: undefined });
    const r = await upload();
    expect(r.statusCode).toBe(503);
    expect(r.body).not.toContain('missing');
  });
  it('tugash muddatida jarayonni toʻxtatadi', async () => {
    await expect(convertDwg(raw, '/unused', new AbortController().signal, 1)).rejects.toMatchObject({ code:'timeout' });
  });
  it('yangi ishga tushgan jarayonni bekor qiladi', async () => {
    const ctl = new AbortController();
    const job = convertDwg(raw, '/unused', ctl.signal);
    ctl.abort();
    await expect(job).rejects.toMatchObject({ code: 'cancelled' });
  });
});
