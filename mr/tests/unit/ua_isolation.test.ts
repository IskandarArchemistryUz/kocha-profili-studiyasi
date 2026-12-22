/**
 * 21.12.2026 — UA (ДБН) tanlansa Oʻzbekiston SONLARI ham ishlamasligi kerak (matn tozaligi — ua_normalar, ua_havolalar).
 * Usul: Oʻzbekiston doimiysi ataylab buziladi → UA natijasi oʻzgarmasligi, UZ natijasi oʻzgarishi shart.
 * Loyiha sunʼiy: 200 × 100 m, ikki qator past uy.
 */
import { describe, it, expect, vi } from 'vitest';

type Set = 'UA' | 'UZ';
/** Har chaqiriqda modullar yangidan — hovli keshi oldingi natijani qaytarmasin */
async function run(set: Set, uz?: Partial<Record<'bolalar' | 'kattalar' | 'sport' | 'xojalik', number>>, h = 100) {
  vi.resetModules();
  const [{ newMrProject, migrate }, { frame }, L, { derive }, { UA_RULES }] = await Promise.all([import('../../src/core/doc'), import('../../src/core/geo'), import('../../src/core/landscape'), import('../../src/core/derive'), import('../../src/norms/ua')]);
  if (uz) Object.assign(L.PLAY_NORM, uz);
  const O: [number, number] = [30.52, 50.45], fr = frame(O), rect = (x: number, y: number, w: number, d: number) => ([[x, y], [x + w, y], [x + w, y + d], [x, y + d]] as [number, number][]).map(fr.toGeo), p = newMrProject('t');
  const doc = migrate({ ...p, origin: O, settings: { ...p.settings, normSet: set, yards: true }, site: { rings: [rect(-100, -50, 200, h)] }, zones: [{ id: 'z1', at: fr.toGeo([0, -20]), use: 'yakka' }],
    buildings: [0, 1].flatMap(r => Array.from({ length: 6 }, (_, i) => ({ id: `b${r}${i}`, footprint: rect(-60 + i * 6, -45 + r * 25, 6, 10), floors: 2, nonRes: 0, use: 'turar' }))) } as never);
  const d = derive(doc), play = L.landscape(doc).flatMap(y => y.play), sum = (k: string) => play.filter(q => q.kind === k).reduce((t, q) => t + q.area, 0);
  return { d, doc, play, kids: sum('bolalar'), sport: sum('sport'), xoj: sum('xojalik'), own: doc.buildings.map(b => b.footprint.map(fr.toLocal)), rule: (id: string, x = d) => UA_RULES.find(r => r.id === id)!.evaluate(x, doc) };
}
const shape = (r: Awaited<ReturnType<typeof run>>) => r.play.map(q => [q.kind, Math.round(q.area * 10) / 10, q.ring.map(p => p.map(v => Math.round(v * 100) / 100))]);
const ODD = { bolalar: 1.9, kattalar: 1.3, sport: 0.6, xojalik: 1.1 };

describe('UA: maydonchalar faqat ДБН Б.2.2-12, табл. 6.4 boʻyicha', () => {
  it('Oʻzbekiston maydoncha meʼyori buzilsa: UA oʻzgarmaydi, UZ oʻzgaradi', async () => {
    const a = await run('UA'), b = await run('UA', ODD), c = await run('UZ'), e = await run('UZ', ODD);
    expect(a.play.length).toBeGreaterThan(0);
    expect(shape(b)).toEqual(shape(a)); expect(b.d.playNeed).toBe(a.d.playNeed);
    expect(shape(e)).not.toEqual(shape(c));   // nazorat: usulning oʻzi ishlaydi
  }, 60000);
  it('0,7 + 0,2 va 2,0 m²/kishi; ShNQ ning 150 m² eng kami va xoʻjalik maydonchasi yoʻq', async () => {
    const r = await run('UA'), P = r.d.population;
    expect(r.kids).toBeCloseTo(P * 0.9, 1); expect(r.kids).toBeLessThan(150);
    expect(r.sport).toBeCloseTo(P * 2, 1); expect(r.xoj).toBe(0);
    expect(r.d.playNeed).toBeCloseTo(P * 2.9, 6);
    // табл. 6.4, примітка 1: sport maydonchasidan uygacha ≥ 10 m
    const gap = Math.min(...r.play.flatMap(q => r.own.flatMap(o => o.flatMap(a => q.ring.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))))));
    expect(gap).toBeGreaterThanOrEqual(9.99);
  }, 60000);
  it('sport 2,0 — mos; 0,2–2,0 — koʻrib chiqish; kam — mos emas; sport bolalar oʻrnini yopmaydi', async () => {
    const r = await run('UA'), P = r.d.population, at = (sport: number) => r.rule('ua-sport-64', { ...r.d, playSport: sport }).status;
    expect([at(P * 2), at(P), at(P * 0.2), at(0)]).toEqual(['pass', 'review', 'review', 'fail']);
    expect(r.rule('ua-play-64', { ...r.d, playGot: P * 3, playSport: P * 3 }).status).toBe('fail');
  }, 60000);
});
