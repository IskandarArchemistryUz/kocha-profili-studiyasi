import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { planApartments } from '../../src/core/apartments';
import { sectionPlan } from '../../src/core/floorplan';
import { aptInterior } from '../../src/core/aptplan';
import { bLevels } from '../../src/core/levels';
import { frame, type XY } from '../../src/core/geo';
import type { Project } from '../../src/core/doc';

/* Mijozga taqdimot — ekransiz tekshiriladigan qabul shartlari (22.12.2026): bitta namunada emas, toʻrt xil loyihada
   (Yangi Toshkent, Murad Buildings, Olmaota, koʻchasiz 4 bino). Brauzer sinovlari: tests/e2e/taqdimot_{1,2,3}_*.spec.ts.
   Kod kutilayotgan joy: mr/src/taqdimot/{joylar,parvoz,yol}.ts. */
type Nuqta = [x: number, y: number, h: number];
interface Joy { id: string; nom: string; matn: string; /** kamera */ p: Nuqta; /** qarash nuqtasi */ t: Nuqta }
interface Qadam { p: Nuqta; qayer: 'tashqari' | 'bino' | 'uy'; /** kadr xiralashib, reja uzilgan joydan oʻtilgan */ xira?: boolean }
interface Joylar { joylar(doc: Project): Joy[] }
interface Parvoz { /** ikki koʻrinish orasidagi yoʻl: vaqt — soniya, at(0…1) — kamera joyi */ parvoz(doc: Project, a: Joy, b: Joy): { vaqt: number; at(u: number): Nuqta } }
interface Yol { /** koʻchadan kvartiragacha; tartib va qavat — planApartments dagidek, 0 dan */ uygaYol(doc: Project, u: { sek: number; tartib: number; qavat: number }): { vaqt: number; iz: Qadam[] } | null }

const kod = import.meta.glob('../../src/taqdimot/*.ts');
async function modul<T>(nom: string): Promise<T> { const f = kod[`../../src/taqdimot/${nom}.ts`]; if (!f) throw new Error(`mr/src/taqdimot/${nom}.ts hali yozilmagan`); return await f() as T; }

const ichida = ([x, y]: XY, r: XY[]) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
const och = (f: string) => {
  const doc = importJSON(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8'), () => f);
  const b = doc.buildings.map(x => ({ id: x.id, r: x.footprint.map(frame(doc.origin).toLocal), tepa: bLevels(doc.settings, x).top }));
  return { doc, bino: ([x, y, h]: Nuqta) => b.find(q => h < q.tepa && ichida([x, y], q.r))?.id ?? '' };
};

for (const f of ['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino']) describe(`Mijozga taqdimot · ${f}`, () => {
  it('6–10 koʻrinish loyihaning oʻzidan; kamera bino ichida emas, koʻcha va hovlida koʻz yerdan 1,6 m', async () => {
    const { joylar } = await modul<Joylar>('joylar'), { doc, bino } = och(f), l = joylar(doc);
    expect(l.length).toBeGreaterThanOrEqual(6); expect(l.length).toBeLessThanOrEqual(10); expect(new Set(l.map(j => j.nom)).size).toBe(l.length);
    for (const j of l) { expect(j.matn.length, j.id).toBeGreaterThan(20); if (j.id !== 'ichkari') expect(bino(j.p), j.id).toBe(''); }
    for (const j of l.filter(q => ['kocha', 'hovli', 'kirish'].includes(q.id))) expect(j.p[2], j.id).toBeCloseTo(1.6, 1);
    expect(l.some(j => j.id === 'hovli')).toBe(true);
  });

  it('har ikki qoʻshni koʻrinish orasida uchish 6 soniyagacha, bino ichidan oʻtmaydi', async () => {
    const { joylar } = await modul<Joylar>('joylar'), { parvoz } = await modul<Parvoz>('parvoz'), { doc, bino } = och(f), l = joylar(doc);
    for (let i = 1; i < l.length; i++) {
      const y = parvoz(doc, l[i - 1], l[i]), nom = `${l[i - 1].id} → ${l[i].id}`; expect(y.vaqt, nom).toBeLessThanOrEqual(6);
      // xona ichidan chiqish va kirish deraza orqali — chetlarda oʻz binosi hisobga olinmaydi
      for (let u = 0.02; u < 0.985; u += 0.01) { const p = y.at(u), b = bino(p); if (b && ![bino(l[i - 1].p), bino(l[i].p)].includes(b)) expect.fail(`${nom}: ${Math.round(u * 100)} % da bino ichida`); }
    }
  });

  it('har seksiyadagi har kvartiraga koʻchadan yetib boriladi: 40 soniyagacha, devorsiz joydan; yoʻllarning 90 foizidan koʻpi uzilmagan', async () => {
    const { uygaYol } = await modul<Yol>('yol'), { doc, bino } = och(f); let jami = 0, uzilgan = 0;
    planApartments(doc).forEach((pl, sek) => sectionPlan(pl)!.apts.forEach((a, tartib) => {
      if (!aptInterior(a, pl.layout.mods)) return; const qavat = pl.f1 - 1, nom = `${sek + 1}-seksiya, ${tartib + 1}-kvartira`, y = uygaYol(doc, { sek, tartib, qavat });
      expect(y, nom).not.toBeNull(); const { vaqt, iz } = y!; jami++; if (iz.some(q => q.xira)) uzilgan++;
      expect(vaqt, nom).toBeLessThanOrEqual(40); expect(iz[0].qayer, nom).toBe('tashqari'); expect(iz.at(-1)!.qayer, nom).toBe('uy');
      iz.forEach((q, i) => {
        const b = bino([q.p[0], q.p[1], 1]); if (q.qayer === 'tashqari' ? b !== '' : b !== pl.bid) expect.fail(`${nom}: ${i}-qadam (${q.qayer}) devor ichida yoki boshqa binoda`);
        if (i && !q.xira && Math.hypot(q.p[0] - iz[i - 1].p[0], q.p[1] - iz[i - 1].p[1]) > 1) expect.fail(`${nom}: ${i}-qadamda sakradi`);
      });
    }));
    expect(jami).toBeGreaterThan(10); expect(uzilgan / jami).toBeLessThan(0.1);
  }, 120_000);
});
