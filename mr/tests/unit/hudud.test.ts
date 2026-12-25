import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
// @ts-ignore — node modullari (faqat test)
import { readFileSync } from 'fs';
import type { OwnerHudud } from '../../src/account/session';
import { birlashtir, davrKaliti, davrlar, nomalum, oylar, pogonalar, rang, soni, yigindi } from '../../src/account/hudud-hisob';

/* 25.12.2026 (egasi: «Faqat hudud nomi, hisobsiz»): foydalanish xaritasi, brauzer tomoni */
const oqi = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const CHORSU: [number, number] = [69.235, 41.326], NAYROBI: [number, number] = [36.82, -1.29];
const uchastka = ([x, y]: [number, number]) => ({ rings: [[[x - 1e-3, y - 1e-3], [x + 1e-3, y - 1e-3], [x + 1e-3, y + 1e-3], [x - 1e-3, y + 1e-3]] as [number, number][]] });
const loyiha = (o: object = {}) => ({ id: 'p1', created: '2026-12-31T20:30:00Z', site: uchastka(CHORSU), ...o });

let yuborildi: { url: string; body: any }[];
let H: typeof import('../../src/core/hudud');
async function muhit(o: { dnt?: string; host?: string; ls?: Record<string, string> } = {}): Promise<void> {
  vi.resetModules(); yuborildi = [];
  const ls = new Map(Object.entries(o.ls ?? {}));
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('localStorage', { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => ls.set(k, v), removeItem: (k: string) => ls.delete(k) });
  vi.stubGlobal('location', { hostname: o.host ?? 'archemistry.uz', protocol: 'https:', search: '', hash: '', pathname: '/app/' });
  vi.stubGlobal('navigator', { webdriver: false, doNotTrack: o.dnt ?? null, languages: ['uz'], language: 'uz' });
  vi.stubGlobal('fetch', async (url: string, i?: { body?: string }) => {
    if (url.endsWith('.json')) return { ok: true, json: async () => oqi(`../../public/chizmadon/${url.split('/').pop()}`) };
    yuborildi.push({ url, body: JSON.parse(i?.body ?? '{}') }); return { ok: true, status: 204, json: async () => ({}) };
  });
  H = await import('../../src/core/hudud');
}
beforeEach(async () => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); await muhit(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const kut = async () => { await vi.advanceTimersByTimeAsync(31e3); await vi.waitFor(() => { if (!yuborildi.length) throw new Error('kutilmoqda'); }, { timeout: 5000 }); await vi.advanceTimersByTimeAsync(0); };

describe('hudud nomi', () => {
  it('Chorsu — Shayxontohur, Nayrobi — Keniya, Samarqand — oʻz viloyatida; okean — nomsiz', async () => {
    expect(await H.hududTop(...CHORSU)).toBe('Uzbekistan|Tashkent|Shaykhantokhur');
    expect(await H.hududTop(...NAYROBI)).toBe('Kenya');
    expect(await H.hududTop(66.96, 39.65)).toMatch(/^Uzbekistan\|Samarqand Region\|/);
    expect(await H.hududTop(-30, 0)).toBeNull();
  });
  it('server roʻyxati xarita fayllari bilan bir xil (aks holda: node scripts/hudud-royxat.mjs)', () => {
    const uz = oqi('../../public/chizmadon/uz-geo.json'), dunyo = oqi('../../public/chizmadon/world.json');
    const kerak = new Set([...dunyo.map((d: any) => d.n), ...uz.r.map((r: any) => `Uzbekistan|${r.n}`), ...uz.d.map((d: any) => `Uzbekistan|${d.r}|${d.n}`)]);
    expect(oqi('../../../server/src/data/hudud.json')).toEqual([...kerak].sort());
  });
});

describe('loyihani sanash', () => {
  it('30 soniyadan keyin bir marta; faqat hudud nomi va oy ketadi', async () => {
    const belgi = vi.fn();
    for (let i = 0; i < 3; i++) H.hududKuzat(loyiha(), belgi);
    expect(yuborildi).toEqual([]);
    await kut();
    expect(yuborildi.map(y => y.body)).toEqual([{ h: 'Uzbekistan|Tashkent|Shaykhantokhur', oy: '2027-01' }]);   // Toshkentda 01.01.2027
    expect(yuborildi[0].url).toMatch(/\/hudud$/);
    expect(belgi).toHaveBeenCalledWith('p1');
    H.hududKuzat(loyiha({ hududSanaldi: true }), belgi);
    await vi.advanceTimersByTimeAsync(60e3);
    expect(yuborildi.length).toBe(1);
  });
  it('uchastkasiz, namuna, Chizmadon loyihasi va avval sanalgani — sanalmaydi', async () => {
    await muhit({ ls: { 'mr-namuna-id': 'nm' } });
    for (const o of [{ site: null }, { id: 'nm' }, { svc: 'chz' }, { hududSanaldi: true }]) { H.hududKuzat(loyiha(o) as never, () => {}); await vi.advanceTimersByTimeAsync(40e3); }
    expect(yuborildi).toEqual([]);
  });
  it('«Do Not Track», egasi va mahalliy kompyuter — hech narsa ketmaydi, toʻlovga ham qoʻshilmaydi', async () => {
    for (const o of [{ dnt: '1' }, { ls: { kps_owner: '1' } }, { host: 'localhost' }]) {
      await muhit(o);
      H.hududKuzat(loyiha(), () => {});
      await vi.advanceTimersByTimeAsync(40e3);
      expect(await H.hududNomi(), JSON.stringify(o)).toBeUndefined();
      expect(yuborildi).toEqual([]);
    }
  });
  it('toʻlov soʻroviga hudud nomi qoʻshiladi; loyihasiz sahifada — yoʻq', async () => {
    expect(await H.hududNomi()).toBeUndefined();
    H.hududKuzat(loyiha({ site: uchastka(NAYROBI) }), () => {});
    expect(await H.hududNomi()).toBe('Kenya');
  });
  it('belgi hujjatda saqlanadi va nusxaga oʻtadi', async () => {
    const D = await import('../../src/core/doc'), C = await import('../../src/core/commands');
    const p = C.apply(D.newMrProject('t'), { type: 'hududSanaldi' });
    expect(p.hududSanaldi).toBe(true);
    expect(D.migrate(JSON.parse(JSON.stringify(p))).hududSanaldi).toBe(true);
  });
});

describe('davrlar hisobi', () => {
  const q = (oy: string, h: string, tur: 'loyiha' | 'tanga' | 'fayl', nima: string, n: number, tanga = 0) => ({ oy, h, tur, nima, soni: n, tanga });
  const X: OwnerHudud = { at: '', oy: '2027-02',
    hudud: [q('2026-11', 'Kenya', 'loyiha', '', 2), q('2026-12', 'Uzbekistan|Tashkent|Chilanzar', 'loyiha', '', 3), q('2026-12', 'Uzbekistan|Tashkent|Chilanzar', 'tanga', 'mr.dxf', 1, 12), q('2027-02', 'Uzbekistan|Samarqand Region|Samarkand', 'loyiha', '', 1)],
    jami: [{ oy: '2026-12', tur: 'tanga', nima: 'mr.dxf', soni: 2, tanga: 24 }, { oy: '2026-10', tur: 'fayl', nima: 'mr.album', soni: 4, tanga: 0 }] };
  it('oylar uzluksiz, 4 oylik va yil kalitlari', () => {
    expect(oylar(X)).toEqual(['2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
    expect(davrlar('chorak', oylar(X))).toEqual(['2026/2', '2027/0']);
    expect([davrKaliti('chorak', '2027-04'), davrKaliti('chorak', '2027-05'), davrKaliti('yil', '2027-05')]).toEqual(['2027/0', '2027/1', '2027']);
  });
  it('davlatga viloyat va tumanlari kiradi; nomaʼlum — jamidan hududdagisi ayirilgani', () => {
    expect(soni(yigindi(X, ['Uzbekistan'], 'oy', '2026-12'), 'loyiha')).toBe(3);
    expect(soni(yigindi(X, ['Uzbekistan|Tashkent'], 'yil', '2026'), 'tanga')).toBe(12);
    expect(soni(yigindi(X, ['Uzbekistan', 'Kenya'], 'yil', '2026'), 'loyiha')).toBe(5);
    const n = nomalum(X, 'yil', '2026');
    expect([soni(n, 'tanga'), soni(n, 'fayl'), n.loyiha]).toEqual([12, 4, 0]);
    expect(soni(birlashtir(n, yigindi(X, ['Uzbekistan'], 'yil', '2026')), 'tanga')).toBe(24);
  });
  it('rang pogʻonalari: 0 — kulrang, eng kattasi — toʻq', () => {
    const p = pogonalar(400); expect(p[4]).toBe(400);
    expect([rang(0, p), rang(1, p), rang(400, p)]).toEqual([0, 1, 5]);
    expect(pogonalar(5)).toEqual([1, 2, 3, 4, 5]);
  });
});
