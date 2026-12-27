import { describe, expect, it } from 'vitest';
import { canOpen, plan, loadQuote, checkQuote, confirmable, routeOrder, type Quote } from '../../src/render/sayr/plan';

describe('AI sayr · egasi uchun sinov', () => {
  it('checks server owner, valid project scope and a live provider before charging', () => {
    expect(canOpen(true, 'p_80a')).toBe(true);
    for (const flag of [undefined, false]) expect(canOpen(flag, 'p_80a')).toBe(false);
    for (const id of [null, '', '../invalid']) expect(canOpen(true, id)).toBe(false);
  });

  it('makes one still, one loop and one onward flight per view and returns to the balcony', () => {
    expect(routeOrder.slice(0, 5)).toEqual(['balkon', 'hovli', 'kirish', 'dron', 'detal']);
    for (const n of [2, 5, 6, 14]) {
      const tasks = plan(n);
      expect(tasks).toHaveLength(n * 3);
      expect(tasks.slice(0, n).every(t => t.kind === 'image')).toBe(true);
      expect(tasks.filter(t => t.kind === 'loop').every(t => t.index === t.end)).toBe(true);
      expect(tasks.at(-1)).toEqual({kind: 'flight', index: n - 1, end: 0});
    }
    expect(() => plan(1)).toThrow();
    expect(() => plan(15)).toThrow();
    expect(() => plan(2.5)).toThrow();
  });

  const q: Quote = { stops: 5, images: 5, loops: 5, flights: 5, seconds: 4, imageUsd: .09, videoUsd: .4, totalUsd: 4.45, availableUsd: 5, coins: 0, allowed: true, quote: 'test' };
  it('requires an explicit confirmation and a fresh server price including a retry', async () => {
    const result = await loadQuote('p_80a', 5, undefined, async b => {
      expect(b).toEqual({project:'p_80a', stops:5}); return q;
    });
    expect(confirmable(result, false)).toBe(false);
    expect(confirmable(result, true)).toBe(true);
    expect(confirmable({...q, allowed: false}, true)).toBe(false);
    for (const patch of [{quote:''}, {coins:1}, {totalUsd:NaN}, {totalUsd:-1}, {stops:4}, {flights:4}]) {
      expect(() => checkQuote({...q, ...patch},5)).toThrow();
    }
    expect(() => checkQuote(q,5,'flight')).toThrow();
    const one = {...q,images:0,loops:0,flights:1,totalUsd:.4};
    expect(checkQuote(one,5,'flight')).toEqual(one);
  });
});
