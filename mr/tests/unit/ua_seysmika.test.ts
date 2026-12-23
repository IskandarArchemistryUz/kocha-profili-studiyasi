/**
 * Ukraina seysmikasi (egasi tasdiqlagan qabul testi, 22.12.2026): «ДБН В.1.1-12:2025 ning 338 punktli roʻyxatidagi A xarita balli chiqadi:
 * Odesa 7, Izmayil 8, Kiyevda seysmik cheklov yoʻq. Roʻyxatda yoʻq joyda «xaritadan aniqlang» degan ogohlantirish chiqadi».
 * Avval butun Ukrainada 6 ball turardi. A xarita — balandligi 73,5 m gacha uylar uchun (п. 7.2.6: ЕГ 2).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Derived } from '../../src/core/derive';
import type { LngLat, Project } from '../../src/core/doc';
import { UA_SEIS_PLACES, uaSeis } from '../../src/core/uaseysmik';
import { heightLimit, lenLimit } from '../../src/core/seysmik';
import { UA_RULES } from '../../src/norms/ua';
import { LANGS, setLang, tr } from '../../src/i18n/index';

const doc = (origin: LngLat, patch: Partial<Project['settings']> = {}): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_s'); return { ...p, origin, settings: { ...p.settings, normSet: 'UA', seismicSet: undefined, ...patch } }; };
const run = (d: Project) => UA_RULES.find(r => r.id === 'ua-seis-a')!.evaluate({} as Derived, d);
const by = (n: string) => UA_SEIS_PLACES.find(p => p.n === n)!;
/** shahar ichidagi nuqtalar (markazdan emas) */
const ODESA: LngLat = [30.72, 46.40], IZMAYIL: LngLat = [28.85, 45.34], KIYEV: LngLat = [30.62, 50.50], UJGOROD: LngLat = [22.31, 48.61], CHERNIVTSI: LngLat = [25.95, 48.26], ANDIJON: LngLat = [72.3442, 40.7829];

describe('ДБН В.1.1-12:2025, табл. А.1 — 338 aholi punkti', () => {
  it('roʻyxat toʻliq: 338 punkt, 27 hudud, har xaritada ballar soni jadvaldagidek', () => {
    expect(UA_SEIS_PLACES).toHaveLength(338); expect(new Set(UA_SEIS_PLACES.map(p => p.obl)).size).toBe(27);
    const n = (k: 'a' | 'b' | 'c') => Object.fromEntries([0, 6, 7, 8, 9, 10].map(b => [b, UA_SEIS_PLACES.filter(p => p[k] === b).length]).filter(x => x[1]));
    expect(n('a')).toEqual({ 0: 159, 6: 80, 7: 51, 8: 48 });   // 6***) Chernivtsi — 7 (3-izoh)
    for (const p of UA_SEIS_PLACES) { expect(p.a).toBeLessThanOrEqual(p.b || p.a); expect(p.b).toBeLessThanOrEqual(p.c); expect(p.at[0]).toBeGreaterThan(22); expect(p.at[0]).toBeLessThan(40.3); expect(p.at[1]).toBeGreaterThan(44.3); expect(p.at[1]).toBeLessThan(52.4); }
    expect([by('Алупка'), by('Львів'), by('Харків'), by('Болград')].map(p => [p.a, p.b, p.c])).toEqual([[8, 9, 10], [6, 6, 7], [0, 0, 6], [8, 9, 9]]);
  });
  it('Odesa 7, Izmayil 8, Ujgorod 7, Chernivtsi 7 (***-izoh); Kiyevda 6 balldan kam — cheklov yoʻq', () => {
    expect([ODESA, IZMAYIL, UJGOROD, CHERNIVTSI, KIYEV].map(o => [uaSeis(o).place?.n, uaSeis(o).ball])).toEqual([['Одеса', 7], ['Ізмаїл', 8], ['Ужгород', 7], ['Чернівці', 7], ['Київ', 5]]);
    const k = uaSeis(KIYEV).ball; for (const s of ['monolit', 'karkas', 'toldirgich', 'gisht'] as const) { expect(heightLimit(s, k, 'UA')).toBeNull(); expect(lenLimit(s, k, 'UA')).toBeNull(); }
    expect(heightLimit('monolit', uaSeis(ODESA).ball, 'UA')!.f).toBe(24); expect(lenLimit('monolit', uaSeis(IZMAYIL).ball, 'UA')).toBe(80);
  });
  it('har punktning oʻz markazida — shu punkt; ichma-ich turganlarda (Yalta va Livadiya) yaqini', () => {
    expect(UA_SEIS_PLACES.filter(p => uaSeis(p.at).place !== p).map(p => p.n)).toEqual([]);
    expect(uaSeis([34.145, 44.471]).place?.n).toBe('Лівадія');
  });
  it('roʻyxatda yoʻq joy: punkt aniqlanmaydi, eng yaqin punkt va masofasi aytiladi', () => {
    const q = uaSeis([30.142, 50.526]);   // Mixaylivka-Rubejivka, Irpindan gʻarbda
    expect(q.place).toBeNull(); expect(q.near.n).toBe('Буча'); expect(q.km).toBeGreaterThan(5); expect(q.km).toBeLessThan(10); expect(q.ball).toBe(5);
    const b = uaSeis([28.95, 45.60]); expect(b.place).toBeNull(); expect(b.ball).toBe(b.near.a); expect(b.ball).toBe(8);   // Izmayil tumani qishlogʻi
  });
  it('Ukrainadan tashqarida (DBN qoʻlda tanlangan Andijon): eng yaqin punktniki olinmaydi, ball avvalgidek 6', () => {
    expect(uaSeis(ANDIJON)).toMatchObject({ place: null, out: true, ball: 6 });
    for (const o of [ODESA, KIYEV, [30.142, 50.526], [28.95, 45.60]] as LngLat[]) expect(uaSeis(o).out).toBe(false);
    expect(UA_SEIS_PLACES.filter(p => uaSeis(p.at).out).map(p => p.n)).toEqual([]);
  });
});

describe('qoida «Seysmik intensivlik (DBN)» — п. 6.1.1, дод. А', () => {
  it('manbasi va bandi', () => { const s = UA_RULES.find(r => r.id === 'ua-seis-a')!.source; expect(s.doc).toBe('ДБН В.1.1-12:2025'); expect(s.clause).toContain('дод. А'); expect(s.verified).toBe(true); });
  it('roʻyxatdagi shahar → pass, balli va uch xarita qiymati', () => {
    const r = run(doc(ODESA)); expect(r.status).toBe('pass'); expect(r.value).toBe(7); expect(r.note).toContain('Одеса'); expect(r.note).toMatch(/A xarita — 7, B — 7, C — 8/); expect(r.note).not.toContain('aniqlang');
    const k = run(doc(KIYEV)); expect(k.status).toBe('pass'); expect(k.limit).toBe('< 6'); expect(k.value).toBeUndefined(); expect(k.note).toContain('Seysmik cheklov yoʻq');
    expect(run(doc(CHERNIVTSI)).note).toContain('grunt'); expect(run(doc(IZMAYIL)).note).toContain('III toifa');
  });
  it('roʻyxatda yoʻq joy → review, «xaritadan aniqlang»; ball qoʻlda kiritilsa → pass', () => {
    const r = run(doc([28.95, 45.60])); expect(r.status).toBe('review'); expect(r.note).toContain('xaritasidan aniqlang'); expect(r.note).toContain('km'); expect(r.value).toBe(8);
    expect(run(doc([28.95, 45.60], { seismicSet: true, seismic: 8 })).status).toBe('pass');
  });
  it('Ukrainadan tashqarida → review: jadval bu joyni qamramaydi, ballni qoʻlda tanlash kerak; qoʻlda tanlansa → pass', () => {
    const r = run(doc(ANDIJON)); expect(r.status).toBe('review'); expect(r.value).toBeUndefined(); expect(r.note).toContain('Ukrainadan tashqarida'); expect(r.note).toContain('qoʻlda tanlang'); expect(r.note).not.toMatch(/ЗСР|км|km/);
    const q = run(doc(ANDIJON, { seismicSet: true, seismic: 9 })); expect(q.status).toBe('pass'); expect(q.value).toBe(9); expect(q.note).toContain('Ukrainadan tashqarida'); expect(q.note).not.toContain('tanlang');
  });
  it('izohlar 9 tilda toʻliq tarjima qilingan — jadvaldagi har xil ball toʻplami, roʻyxatda yoʻq joy va qoʻlda kiritilgan ball', async () => {
    (globalThis as any).document ??= { documentElement: {} };
    const turi = [...new Map(UA_SEIS_PLACES.map(p => [[p.a, p.b, p.c, p.izoh].join(), p])).values()], N = [...turi.map(p => run(doc(p.at)).note!), run(doc([28.95, 45.60])).note!, run(doc([30.142, 50.526])).note!, run(doc([28.95, 45.60], { seismicSet: true, seismic: 8 })).note!, run(doc(ODESA, { seismicSet: true, seismic: 6 })).note!, run(doc(IZMAYIL, { seismicSet: true, seismic: 7 })).note!, run(doc(ANDIJON)).note!];
    const uz = /[ʻʼ]|\b(xarita|jadval|ball|izoh|Hisobda|uchun|bilan|aniqlang|punktniki|Seysmik cheklov)\b/i, bad: string[] = [];
    try { for (const l of LANGS.filter(x => x.id !== 'uz')) { await setLang(l.id); for (const s of N) { const t = tr(s).replace(/\b(bal|puan)\b/g, ''); if (uz.test(t)) bad.push(`${l.id}: ${t}`); } } } finally { await setLang('uz'); }
    expect(bad).toEqual([]);
  });
  it('roʻyxatdagidan past ball qoʻlda qoʻyilsa → review (п. 6.1.4 kamaytirishga yoʻl qoʻymaydi), yuqorisi → pass', () => {
    const r = run(doc(ODESA, { seismicSet: true, seismic: 6 })); expect(r.status).toBe('review'); expect(r.note).toContain('6.1.4');
    expect(run(doc(ODESA, { seismicSet: true, seismic: 8 })).status).toBe('pass');
  });
});
