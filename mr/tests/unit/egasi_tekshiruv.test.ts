import { describe, it, expect, vi, beforeEach } from 'vitest';

/* 17.12 (toʻlov teshiklari): saytda localStorage kps_owner='1' egalik bermaydi — faqat server /me yoki havola kaliti */
function env(host: string, store: Record<string, string> = {}, search = ''): Record<string, string> {
  const ls = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
  };
  vi.stubGlobal('localStorage', ls);
  vi.stubGlobal('location', { hostname: host, search, pathname: '/', hash: '' });
  vi.stubGlobal('history', { replaceState: () => { /* */ } });
  return store;
}
const load = async () => { vi.resetModules(); return import('../../src/core/wm'); };

describe('egalik tekshiruvi', () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  it('saytda qoʻlda yozilgan kps_owner=1 — tekshiruvdan keyin egasi emas, belgi qoʻyiladi', async () => {
    env('archemistry.uz', { kps_owner: '1' });
    const wm = await load();
    expect(await wm.linkOwnerOk()).toBe(false);
    expect(wm.isOwner()).toBe(false);
    expect(wm.ownerChecked()).toBe(false);
    expect(wm.needWm()).toBe(true);
  });

  it('akkaunt belgisi soxta (kps_owner_acct=1), server /me owner=false — egasi emas, belgi oʻchiriladi', async () => {
    const st = env('archemistry.uz', { kps_owner: '1', kps_owner_acct: '1' });
    const wm = await load();
    await wm.initOwner();
    wm.syncAcctOwner(false);
    expect(wm.isOwner()).toBe(false);
    expect(st.kps_owner).toBeUndefined();
  });

  it('server /me owner=true — egasi (tekshirilgan)', async () => {
    env('archemistry.uz');
    const wm = await load();
    await wm.initOwner();
    wm.syncAcctOwner(true);
    expect(wm.isOwner()).toBe(true);
    expect(wm.ownerChecked()).toBe(true);
  });

  it('notoʻgʻri havola kaliti — egasi emas, kalit saqlanmaydi', async () => {
    const st = env('archemistry.uz', {}, '?egasi=notogri');
    const wm = await load();
    expect(await wm.linkOwnerOk()).toBe(false);
    expect(st.kps_owner_key).toBeUndefined();
    expect(wm.isOwner()).toBe(false);
  });

  it('localhost (sinovlar) — belgi «1» ga avvalgidek ishoniladi', async () => {
    env('127.0.0.1', { kps_owner: '1' });
    const wm = await load();
    expect(await wm.linkOwnerOk()).toBe(true);
    expect(wm.isOwner()).toBe(true);
  });
});
