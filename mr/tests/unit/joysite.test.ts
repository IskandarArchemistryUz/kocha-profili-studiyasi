import { describe, it, expect } from 'vitest';
import { queueSite, takeSite } from '../../src/core/joysite';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
// 05.12 (sinov 11): Joyshunos uchastkasi → Master reja navbati
describe('joysite navbati', () => {
  it('qoʻyiladi va bir marta olinadi', () => {
    const s = mem(); expect(queueSite('p1', [[69, 41], [69.1, 41], [69.1, 41.1]], s)).toBe(true);
    expect(takeSite('p2', s)).toBeNull();
    expect(takeSite('p1', s)).toEqual([[69, 41], [69.1, 41], [69.1, 41.1]]);
    expect(takeSite('p1', s)).toBeNull();
  });
  it('3 nuqtadan kam — qoʻyilmaydi', () => expect(queueSite('p', [[0, 0], [1, 1]], mem())).toBe(false));
});
