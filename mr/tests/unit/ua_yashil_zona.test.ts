/**
 * 22.12.2026 — DBN 2-toʻplam, 8-qabul testi (egasi tasdiqladi: «Hammasi maʼqul»): kishi boshiga koʻkalamzor talabi zonaga bogʻliq.
 * «Turar joy tumani uchun I zonada (Chernigiv) 6, IV zonada (Odesa) 7, V zonada (Ujgorod) 8 m²/kishi talab chiqadi».
 * ДБН Б.2.2-12:2019, табл. 8.1, «Житлових районів, мікрорайонів», від 10 тис. осіб: І–ІІ зони 6, ІІІ 6, ІV 7, V та VI 8 м²/особу;
 * п. 8.1.3 — «з урахуванням фізико-географічного районування території України згідно з додатком А»; п. 6.1.5 — «не менше ніж 6 м2 на одну особу».
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import type { Derived } from '../../src/core/derive';
import { derive } from '../../src/core/derive';
import { UA_RULES } from '../../src/norms/ua';
import { levelOf } from '../../src/norms/sets';
import { tepRows } from '../../src/core/tep';
import { uaGreenNeed, uaZoneAt } from '../../src/core/uazona';
import { LANGS, setCite, setLang, tr } from '../../src/i18n';

const base = ((): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_zona'); return { ...p, settings: { ...p.settings, normSet: 'UA' } }; })();
type LL = [number, number];
const CHERNIHIV: LL = [31.2893, 51.4982], ODESA: LL = [30.7326, 46.4775], UZHHOROD: LL = [22.2879, 48.6208], CHERNIVTSI: LL = [25.9358, 48.2921], KROPYVNYTSKYI: LL = [32.2623, 48.5079], VARSHAVA: LL = [21.0118, 52.2298];
const rule = UA_RULES.find(r => r.id === 'ua-green-81')!;
/** pp — kishi boshiga koʻkalamzor, m² (100 kishi, 1 ga asosdan) */
const run = (origin: LL, pp: number, population = 100) => rule.evaluate({ population, greenShareTotal: pp * population / 1e4, greenBase: 1e4 } as Derived, { ...base, origin });

describe('Kishi boshiga koʻkalamzor — 8.1-jadval, zona boʻyicha', () => {
  it('Chernigiv (I zona) 6, Odesa (IV) 7, Ujgorod (V) 8 m²/kishi', () => {
    for (const [o, z, n] of [[CHERNIHIV, 'I', 6], [ODESA, 'IV', 7], [UZHHOROD, 'V', 8]] as const) {
      const r = run(o, 20); expect(r.limit, z).toBe(`≥ ${n}`); expect(r.unit).toBe('m²/kishi'); expect(r.value).toBeCloseTo(20, 6); expect(r.status).toBe('pass');
      expect(r.note).toContain(`${z}-zona`); expect(r.note).toContain('8.1-jadval');
    }
  });
  it('viloyat markazlari A ilovasi xaritasidagi zonasida', () => {
    const Z: Record<string, [string, LL][]> = {
      I: [['Chernigiv', CHERNIHIV], ['Irpin', [30.25, 50.5218]]],
      II: [['Lviv', [24.0297, 49.8397]], ['Ternopil', [25.5948, 49.5535]]],
      III: [['Vinnitsa', [28.4682, 49.2331]], ['Sumi', [34.7981, 50.9077]], ['Xarkiv', [36.2304, 49.9935]], ['Poltava', [34.5514, 49.5883]], ['Cherkasi', [32.0598, 49.4444]]],
      IV: [['Odesa', ODESA], ['Dnipro', [35.0462, 48.4647]], ['Zaporijjya', [35.1396, 47.8388]], ['Mikolayiv', [31.9946, 46.975]], ['Xerson', [32.6169, 46.6354]], ['Donetsk', [37.8028, 48.0159]], ['Lugansk', [39.3078, 48.574]], ['Izmayil', [28.837, 45.3491]]],
      V: [['Ujgorod', UZHHOROD], ['Mukachevo', [22.7178, 48.4414]]],
      VI: [['Yalta', [34.1663, 44.4952]], ['Sevastopol', [33.5254, 44.6167]]],
    };
    for (const [z, cs] of Object.entries(Z)) for (const [n, c] of cs) expect(uaZoneAt(...c), n).toBe(z);
  });
  it('holati: talabdan past, lekin 6 dan kam emas — koʻrib chiqish (10 mingdan kam aholi punktida 6 yetadi); 6 dan kam — mos emas', () => {
    expect(run(ODESA, 7).status).toBe('pass'); expect(run(ODESA, 5.9).status).toBe('fail');
    const r = run(ODESA, 6.5); expect(r.status).toBe('review'); expect(r.note).toContain('10 ming');
    expect(run(CHERNIHIV, 6).status).toBe('pass'); expect(run(CHERNIHIV, 5.9).status).toBe('fail'); expect(run(CHERNIHIV, 6).note).not.toContain('10 ming');
    expect(run(ODESA, 0, 0).status).toBe('na');
  });
  it('zona chizigʻiga 10 km dan yaqin joyda katta talab olinadi va xaritadan aniqlash soʻraladi', () => {
    // Chernivtsi — V va II zona chizigʻida (8 va 6), Kropivnitskiy — IV va III (7 va 6)
    expect(uaGreenNeed(CHERNIVTSI)).toEqual({ zone: 'V', need: 8, near: 'II' }); expect(uaGreenNeed(KROPYVNYTSKYI)).toEqual({ zone: 'IV', need: 7, near: 'III' });
    const r = run(CHERNIVTSI, 7); expect(r.limit).toBe('≥ 8'); expect(r.status).toBe('review'); expect(r.note).toContain('II-zona'); expect(r.note).toContain('A ilovasi');
    // chiziqning narigi tomoni: oʻz zonasi 6, yaqindagi zona 8 — 8 olinadi
    const o: LL = [25.95, 48.35]; expect(uaZoneAt(...o)).toBe('II'); expect(uaGreenNeed(o)).toEqual({ zone: 'II', need: 8, near: 'V' });
    // chiziqdan uzoqda ham, qiymati bir xil zonalar orasida ham ogohlantirish yoʻq (Kiyev — I va III chizigʻida, ikkalasida 6)
    for (const c of [ODESA, UZHHOROD, [30.5238, 50.4547] as LL]) expect(uaGreenNeed(c).near).toBeUndefined();
  });
  it('Ukrainadan tashqarida zona yoʻq: umumiy talab 6 m² (п. 6.1.5)', () => {
    expect(uaZoneAt(...VARSHAVA)).toBeNull(); expect(uaZoneAt(69.24, 41.31)).toBeNull();
    const r = run(VARSHAVA, 6); expect(r.limit).toBe('≥ 6'); expect(r.note).toContain('tashqarida');
  });
  it('TEP da ham shu talab va manbasi', () => {
    const note = (origin: LL) => { const p = { ...base, origin }; return tepRows({ ...derive(base) }, p).find(x => x.name === 'Yashil zona, kishi boshiga')!.note; };
    expect(note(ODESA)).toBe('ДБН Б.2.2-12:2019, табл. 8.1: ≥ 7'); expect(note(UZHHOROD)).toBe('ДБН Б.2.2-12:2019, табл. 8.1: ≥ 8'); expect(note(VARSHAVA)).toBe('ДБН Б.2.2-12:2019, п. 6.1.5: ≥ 6');
    const uz = { ...base, origin: ODESA, settings: { ...base.settings, normSet: 'UZ' as const } }; expect(tepRows(derive(uz), uz).find(x => x.name === 'Yashil zona, kishi boshiga')!.note).toBe('36-jadval: ≥ 3–4');
  });
  it('faqat Ukraina toʻplamida; darajasi — majburiy', () => { expect(levelOf('ua-green-81', 'UA')).toBe('majburiy'); expect(levelOf('ua-green-81', 'UZ')).toBeNull(); });
  it('sarlavha va izohlar 10 tilda toʻliq', async () => {
    const notes = [rule.title, ...[CHERNIHIV, [24.0297, 49.8397] as LL, [34.5514, 49.5883] as LL, ODESA, UZHHOROD, [34.1663, 44.4952] as LL, VARSHAVA].map(o => run(o, 20).note!), run(ODESA, 6.5).note!, run(CHERNIVTSI, 7).note!];
    (globalThis as any).document ??= { documentElement: {} };   // setLang <html lang> ni yozadi (i18n.test.ts bilan bir xil)
    setCite('UA');   // Ukraina loyihasidagi kabi: Oʻzbekiston havolalari olib tashlanadigan rejim, DBN jadvali raqami qolishi kerak
    for (const l of LANGS) {
      await setLang(l.id);
      for (const n of notes) { const o = tr(n); if (n.includes('8.1')) expect(o, l.id).toMatch(/8[.,]1/); if (l.id !== 'uz') { expect(o, l.id).not.toBe(n); expect(o, l.id).not.toMatch(/kishiga|koʻkalamzor|jadval|oʻrmon|togʻ|talab|ilova|tashqarida|yetadi|boʻyicha/i); } }
    }
    await setLang('uz'); setCite('UZ');
  });
});
