import { describe, it, expect } from 'vitest';
import { navbat, chegara, type Ishchi } from '../../src/bogshunos/navbat';

/* 02.01.2027: hisob oqimi yiqilsa sahifa qotib qolmaydi — soʻrov xato javobi oladi, keyingi soʻrov yangi oqimda avvalgi holat bilan bajariladi */
type I = { t: string }; type O = { t: string; msg?: string };
function soxta(yiqil: (m: I, n: number) => boolean) {
  const log: string[] = []; let n = 0;
  const yarat = (): Ishchi<I, O> => { const id = ++n, w: Ishchi<I, O> = { onmessage: null, onerror: null, onmessageerror: null, terminate: () => { log.push(`${id}:toʻxtadi`); },
    postMessage: m => { log.push(`${id}:${m.t}`); setTimeout(() => { if (yiqil(m, id)) w.onerror?.({ message: 'xotira' } as ErrorEvent); else { w.onmessage?.({ data: { t: 'progress' } } as MessageEvent<O>); w.onmessage?.({ data: { t: `${m.t}-ok` } } as MessageEvent<O>); } }, 0); } }; return w; };
  return { log, yarat };
}
const och = (s: ReturnType<typeof soxta>, tiklash: (m: I) => I[] = () => [{ t: 'analyze' }, { t: 'edits' }]) => navbat<I, O>(s.yarat, { oraliq: m => m.t === 'progress', xato: () => ({ t: 'error' }), tiklash });

describe('hisob navbati', () => {
  it('yiqilgan soʻrov xato oladi, keyingisi tiklangan holatda bajariladi', async () => {
    const s = soxta((m, n) => n === 1 && m.t === 'albom'), ask = och(s), a = ask({ t: 'plant' }), b = ask({ t: 'albom' }), c = ask({ t: 'modul' });
    expect([(await a).t, (await b).t, (await c).t]).toEqual(['plant-ok', 'error', 'modul-ok']);
    expect(s.log).toEqual(['1:plant', '1:albom', '1:toʻxtadi', '2:analyze', '2:edits', '2:modul']);
  });
  it('tiklashning oʻzi yiqilsa ham cheksiz aylanmaydi, soʻrov javobsiz qolmaydi', async () => {
    const s = soxta(m => m.t !== 'plant'), ask = och(s);
    expect((await ask({ t: 'albom' })).t).toBe('error'); expect((await ask({ t: 'albom' })).t).toBe('error'); expect(s.log.length).toBeLessThan(8);
  });
  it('yuborib boʻlmagan xabar ham xato javobi oladi', async () => {
    const s = soxta(() => false), ask = navbat<I, O>(() => ({ ...s.yarat(), postMessage: () => { throw new Error('DataCloneError'); } }), { oraliq: () => false, xato: () => ({ t: 'error' }), tiklash: () => [] });
    expect((await ask({ t: 'plant' })).t).toBe('error');
  });
});
it('kiritilgan son chegarada qoladi, boʻsh yoki xato yozuv avvalgi qiymatni qaytaradi', () => {
  expect([chegara('0', 1, 6, 2), chegara('99', 1, 6, 2), chegara('', 1, 6, 2), chegara('abc', 1, 6, 2), chegara('3.5', 1, 6, 2), chegara('3,5', 1, 6, 2), chegara(Number.NaN, 1, 6, 2)]).toEqual([1, 6, 2, 2, 3.5, 3.5, 2]);
});
