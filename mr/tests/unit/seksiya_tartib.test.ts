/**
 * Seksiya rejasi faqat oʻz kirishlaridan kelib chiqadi (10.12.2026). Generator ichidagi eslab qolish jadvallari (sectionplan.ts: BAD_MEMO, NET_MEMO,
 * KDOWN_MEMO) faqat tezlik uchun — natija oldin nima hisoblanganiga bogʻliq boʻlmasligi shart. Avval kalitda fasad modullarining geometriyasi yoʻq
 * edi (faqat tartib raqamlari) va koordinatalar 1 sm ga yaxlitlanardi: oʻsha kvartira oldin boshqa modullar bilan tekshirilgan boʻlsa, jadvaldan
 * oʻsha eski qiymat olinardi (sof maydon 0,1 m² ga, chegarada — xonalar soni ham siljiydi). Shu sabab bir xil loyiha hisob tartibiga qarab (kesh,
 * parallel oqimlar, tahrirlar tarixi) biroz boshqacha chiqardi: 183 binoli loyihada 358 rejadan 2 tasi.
 * Sinov: reja avval siljitilgan modullar bilan, keyin asl modullar bilan yakunlanadi (finishPlan) — natija toza moduldagi natija bilan bir xil.
 */
import { describe, it, expect, vi } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import type { FacadeMod, RulePlan } from '../../src/core/sectionplan';

const load = (n: string): Project => importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${n}.archemistry.json`, import.meta.url), 'utf8'), () => 'tartib');
/** modullar fasad boʻylab d metrga siljiydi — tartib raqamlari oʻsha, geometriya boshqa */
const shift = (mods: FacadeMod[], d: number): FacadeMod[] => mods.map(m => { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], L = Math.hypot(dx, dy) || 1; return { ...m, a: [m.a[0] + dx / L * d, m.a[1] + dy / L * d], b: [m.b[0] + dx / L * d, m.b[1] + dy / L * d] }; });
const sig = (pl: RulePlan): string => JSON.stringify(pl.apts.map(a => [a.rooms, a.net ?? null, a.area]));

describe('seksiya rejasi hisob tartibiga bogʻliq emas', () => {
  for (const name of ['sintetik-4bino', 'etalon-yt', 'etalon-mu', 'etalon-olmaota']) it(name, async () => {
    const doc = load(name), size = (doc.settings.aptSize ?? 'M') as 'S' | 'M' | 'L';
    vi.resetModules();
    const plans = (await import('../../src/core/apartments')).planApartments(structuredClone(doc)).filter(p => p.layout.plan);
    expect(plans.length).toBeGreaterThan(0);
    // toza modul: asl modullar bilan
    vi.resetModules(); const S1 = await import('../../src/core/sectionplan');
    const ref = plans.map(p => sig(S1.finishPlan(structuredClone(p.layout.plan!), p.layout.mods, size, true)));
    // boshqa toza modul: avval siljitilgan modullar bilan (jadvallar toʻladi), keyin asl modullar bilan
    vi.resetModules(); const S2 = await import('../../src/core/sectionplan');
    for (const p of plans) S2.finishPlan(structuredClone(p.layout.plan!), shift(p.layout.mods, 0.6), size, true);
    const got = plans.map(p => sig(S2.finishPlan(structuredClone(p.layout.plan!), p.layout.mods, size, true)));
    expect(plans.filter((_p, i) => got[i] !== ref[i]).map(p => p.bid), 'oldingi hisobdan keyin boshqacha chiqqan seksiyalar').toEqual([]);
  }, 300_000);
});
