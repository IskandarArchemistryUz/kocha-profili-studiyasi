import { describe, it, expect } from 'vitest';
import { blankProject, migrate } from '../../src/core/doc';

/** 07.12 (sinov S9): loyiha qayta ochilganda (`migrate` — IndexedDB, bulut, fayl) ekonomika sozlamalari yoʻqolmasin */
describe('settings.cost — migrate saqlaydi', () => {
  it('sinf, majburiyatlar, tushum/foyda, oqim, navbatlar soni, SWOT — qayta ochilganda oʻzgarmaydi', () => {
    const p = blankProject('t');
    const cost = {
      rate: 12500, rateAt: '2026-12-04', region: 0.9, piles: true,
      prices: { bino_monolit: { mid: 9e6, at: '2026-12' } }, pct: { boshqaruv: { pct: 3 }, qqs: { on: true } },
      cls: 'biznes', place: 'yangi-toshkent', mode: 'batafsil', payer: { maktab: 'byudjet' },
      feas: { saleRes: 14e6, saleCom: 15e6, salePark: 2e8, land: 5e9, salesPct: 3, parkSold: 30, tax: 15, target: 18,
        flow: { build: 3, step: 2, sell: 4, escrow: true, debt: 40, rate: 22, phases: 3 } },
      swot: { off: ['park', 'svc:Maktab'], add: [{ q: 'O', t: 'Metro liniyasi 2028' }] },
    };
    const q = migrate(JSON.parse(JSON.stringify({ ...p, settings: { ...p.settings, cost } })));
    expect(q.settings.cost).toEqual(cost);
  });
  it('notoʻgʻri qiymatlar tashlanadi, toʻgʻrilari qoladi', () => {
    const p = blankProject('t');
    const q = migrate(JSON.parse(JSON.stringify({ ...p, settings: { ...p.settings, cost: {
      cls: 'lyuks', mode: 'oddiy', payer: { maktab: 'investor', mtm: 'byudjet' },
      feas: { salesPct: 140, parkSold: -5, land: 'koʻp', target: 20, flow: { phases: 9, build: 0, escrow: 'ha' } },
      swot: { off: [1, 'park'], add: [{ q: 'X', t: 'a' }, { q: 'T', t: 'Inflyatsiya' }] } } } })));
    expect(q.settings.cost).toEqual({ payer: { mtm: 'byudjet' }, feas: { target: 20 }, swot: { off: ['park'], add: [{ q: 'T', t: 'Inflyatsiya' }] } });
  });
});
