/**
 * 22.12.2026 — DBN 1-toʻplam qabul testlari (egasi tasdiqladi: «Maqul»).
 * Har qoida: hujjat va band, kutilgan pass / fail / review / na natija.
 */
import { describe, it, expect, afterEach } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project, Street } from '../../src/core/doc';
import type { Derived } from '../../src/core/derive';
import { frame, type XY } from '../../src/core/geo';
import { UA_RULES } from '../../src/norms/ua';
import { parkingNeedUA } from '../../src/core/parking';
import { suvZones, eluZone, cleanLimit } from '../../src/core/limits';
import { withPN } from '../../src/core/plannorm';
import { setUserProfiles, type Profile } from '../../src/core/profiles';
import { migrate } from '../../src/core/doc';

const load = (): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_q1'); return { ...p, settings: { ...p.settings, normSet: 'UA' } }; };
const rule = (id: string) => UA_RULES.find(r => r.id === id)!;
const run = (id: string, d: Partial<Derived>, doc: Project) => rule(id).evaluate(d as Derived, doc);
/** koʻp kvartirali uy: namunadagi uylar 5 qavatli seksiyaga aylantiriladi */
const multi = (): Project => { const p = load(); return { ...p, buildings: [{ ...p.buildings[0], id: 'b_sek', floors: 5, use: 'turar', gen: undefined }] }; };

describe('1. Pana — Закон 3038-VI ст. 31 ч. 10; ДБН В.2.2-5:2023 п. 6.18, дод. Б', () => {
  it('koʻp kvartirali uy, 135 kishi, pana yoʻq → review, talab 81 m² (135 × 0,6)', () => {
    const r = run('ua-shelter-618', { population: 135, apartments: 54 }, multi());
    expect(r.status).toBe('review'); expect(r.value).toBe(81); expect(r.limit).toBe('≥ 81');
    expect(rule('ua-shelter-618').source.doc).toContain('ДБН В.2.2-5:2023');
    expect(rule('ua-shelter-618').source.clause).toContain('ст. 31 ч. 10');
  });
  it('40 kishi → na (50 dan koʻp emas)', () => expect(run('ua-shelter-618', { population: 40, apartments: 16 }, multi()).status).toBe('na'));
  it('faqat yakka va bloklangan uylar → na', () => expect(run('ua-shelter-618', { population: 90, apartments: 36 }, load()).status).toBe('na'));
});

describe('2. Elektromobil joylari ≥ 10 % — ДБН Б.2.2-12 п. 10.8.34 (Зміна № 1)', () => {
  const doc = (ev?: number): Project => { const p = load(); return { ...p, settings: { ...p.settings, ...(ev != null ? { uaEv: ev } : {}) } }; };
  it('98 joy, 5 EV → fail (≥ 10)', () => { const r = run('ua-ev-10834', { parkingProv: 98 }, doc(5)); expect(r.status).toBe('fail'); expect(r.limit).toBe('≥ 10'); });
  it('98 joy, 10 EV → pass', () => expect(run('ua-ev-10834', { parkingProv: 98 }, doc(10)).status).toBe('pass'));
  it('soni kiritilmagan → review', () => expect(run('ua-ev-10834', { parkingProv: 98 }, doc()).status).toBe('review'));
  it('sozlama fayldan tozalanadi: notoʻgʻri qiymat olib tashlanadi, toʻgʻrisi qoladi', () => {
    const raw = JSON.parse(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8')).project;
    const bad = migrate({ ...raw, settings: { ...raw.settings, uaEv: -3, uaZone: 'xato' } }).settings, ok = migrate({ ...raw, settings: { ...raw.settings, uaEv: 12, uaZone: 'markaz' } }).settings;
    expect(bad.uaEv).toBeUndefined(); expect(bad.uaZone).toBeUndefined(); expect(ok.uaEv).toBe(12); expect(ok.uaZone).toBe('markaz');
  });
});

describe('3. Avtomobil joylari zonasi — ДБН Б.2.2-12 табл. 10.5', () => {
  it('100 ta ikki xonali kvartira: markaz 115 / oʻrta 95 / chekka 65', () => {
    expect(parkingNeedUA({ apartments: 100, zone: 'markaz' } as any).kvartiralar).toBe(115);
    expect(parkingNeedUA({ apartments: 100, zone: 'orta' } as any).kvartiralar).toBe(95);
    expect(parkingNeedUA({ apartments: 100, zone: 'chekka' } as any).kvartiralar).toBe(65);
  });
  it('zona tanlanmagan → review; tanlangan: yetarli → pass, kam → fail', () => {
    const p = load(), z = (uaZone?: 'orta'): Project => ({ ...p, settings: { ...p.settings, ...(uaZone ? { uaZone } : {}) } });
    expect(run('ua-park-105', { apartments: 100, parkingProv: 95, parkingParts: { kvartiralar: 65 } }, z()).status).toBe('review');
    expect(run('ua-park-105', { apartments: 100, parkingProv: 95, parkingParts: { kvartiralar: 95 } }, z('orta')).status).toBe('pass');
    expect(run('ua-park-105', { apartments: 100, parkingProv: 90, parkingParts: { kvartiralar: 95 } }, z('orta')).status).toBe('fail');
  });
});

/** 400 × 400 m uchastka; koʻchalar mahalliy metrda */
const site = (streets: { xy: XY[]; profile: string; ends?: Street['ends'] }[]): Project => {
  const p = load(), fr = frame(p.origin), R: XY[] = [[-200, -200], [200, -200], [200, 200], [-200, 200]];
  return { ...p, site: { rings: [R.map(fr.toGeo)] }, buildings: [], streets: streets.map((s, i) => ({ id: `s${i}`, axis: s.xy.map(fr.toGeo), profile: s.profile, ...(s.ends ? { ends: s.ends } : {}) })) };
};

describe('4. Proyezd eni — ДБН Б.2.2-12 п. 6.1.20 (5,5 m); ДБН В.2.3-5 табл. 5.1 (6,0 m)', () => {
  const pr = (w: number): Profile => ({ id: `t-drive-${w}`, name: 'proyezd', note: '', cat: 'otish', parts: [{ k: 'trotuar', w: 1.5 }, { k: 'qatnov', w, lanes: 2 }, { k: 'trotuar', w: 1.5 }] });
  afterEach(() => setUserProfiles([]));
  const at = (w: number) => { setUserProfiles([pr(w)]); return run('ua-drive-6120', {}, site([{ xy: [[-100, 0], [100, 0]], profile: `t-drive-${w}` }])).status; };
  it('5,0 m → fail', () => expect(at(5.0)).toBe('fail'));
  it('5,5 m → review', () => expect(at(5.5)).toBe('review'));
  it('6,0 m → pass', () => expect(at(6.0)).toBe('pass'));
});

describe('5. Berk proyezd — ДБН Б.2.2-12 п. 15.3.6, 6.1.20', () => {
  // asosiy koʻcha uchastkadan chiqib ketadi (berk emas); proyezd undan L m sharqqa boradi
  const dead = (L: number, end?: 'maydon' | 'T') => site([{ xy: [[-150, -260], [-150, 260]], profile: 'otish-8' }, { xy: [[-150, 0], [-150 + L, 0]], profile: 'otish-8', ...(end ? { ends: { b: end } } : {}) }]);
  it('120 m, 12 × 12 dan katta maydoncha → pass', () => expect(run('ua-deadend-1536', {}, dead(120, 'maydon')).status).toBe('pass'));
  it('160 m → fail', () => expect(run('ua-deadend-1536', {}, dead(160, 'maydon')).status).toBe('fail'));
  it('120 m, T 12 × 4 → review', () => expect(run('ua-deadend-1536', {}, dead(120, 'T')).status).toBe('review'));
  it('120 m, burilish joyi yoʻq → fail', () => expect(run('ua-deadend-1536', {}, dead(120)).status).toBe('fail'));
});

describe('6. Qirgʻoq himoya tasmasi qiyaligi — Водний кодекс України ст. 88', () => {
  const river = (slope?: number) => withPN('UA', () => suvZones({ suv: { t: 'daryo', q: 3 }, ...(slope != null ? { slope } : {}) }).shore);
  it('kichik daryo, qiyalik 2° → 25 m', () => expect(river(2).m).toBe(25));
  it('kichik daryo, qiyalik 5° → 50 m (avtomatik)', () => { expect(river(5).m).toBe(50); expect(river(5).ref).toContain('ст. 88'); });
  it('qiyalik fayldan oʻqiladi va tozalanadi', () => {
    const base = { id: 'l1', kind: 'suv', rings: [[[30.5, 50.4], [30.51, 50.4], [30.51, 50.41]]], status: 'saqlanadi', src: 'qolda' };
    expect(cleanLimit({ ...base, slope: 5 })!.slope).toBe(5);
    expect(cleanLimit({ ...base, slope: 120 })!.slope).toBeUndefined();
  });
});

describe('7. ЛЕП muhofaza zonasi — постанова КМУ № 1455, п. 7', () => {
  it('10 kV → chetki simdan 10 m (oʻqdan 10 + 1 m), manba tekshirilgan', () => {
    const z = withPN('UA', () => eluZone({ kv: 10 }));
    expect(z.m).toBe(11); expect(z.flag).toBe('NORMA'); expect(z.ref).toContain('№ 1455'); expect(z.ref).toContain('п. 7');
  });
  it('110 kV → 20 m chetki simdan, NORMA', () => { const z = withPN('UA', () => eluZone({ kv: 110 })); expect(z.m).toBe(23); expect(z.flag).toBe('NORMA'); });
});

describe('ukrain tilida: yangi qoidalar izohlari tarjima qilinadi', () => {
  it('pana, EV, berk proyezd, proyezd, avtomobil joylari', async () => {
    (globalThis as any).document = { documentElement: {} };
    const I = await import('../../src/i18n');
    await I.setLang('uk');
    try {
      const notes = [
        run('ua-shelter-618', { population: 135, apartments: 54 }, multi()).note!,
        run('ua-ev-10834', { parkingProv: 98 }, load()).note!,
        run('ua-park-105', { apartments: 100, parkingProv: 95, parkingParts: { kvartiralar: 65 } }, load()).note!,
        run('ua-deadend-1536', {}, site([{ xy: [[-150, -260], [-150, 260]], profile: 'otish-8' }, { xy: [[-150, 0], [-30, 0]], profile: 'otish-8', ends: { b: 'T' } }])).note!,
      ];
      const out = notes.map(n => I.tr(n));
      expect(out[0]).toContain('Укриття вміщує 100 %'); expect(out[0]).toContain('81 м²');
      expect(out[1]).toContain('Не менше 10 % місць'); expect(out[1]).toContain('Кількість у проєкті не вказано');
      expect(out[2]).toContain('Зону міста не вибрано');
      expect(out[3]).toContain('Тупиковий проїзд ≤ 150 м');
      for (const id of ['ua-shelter-618', 'ua-ev-10834', 'ua-drive-6120', 'ua-deadend-1536']) expect(I.tr(rule(id).title)).toMatch(/ДБН/);
    } finally { await I.setLang('uz'); }
  });
});
