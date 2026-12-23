import { describe, it, expect, beforeAll } from 'vitest';
// @ts-ignore — node modullari (faqat test)
import { readFileSync } from 'fs';
import { Chizgi } from '../../src/ui/jonli/chizgi';
import { KADR } from '../../src/ui/jonli/kadrlar';
import { STEPS } from '../../src/ui/steps';

/* Tanishtiruv va tugma izohlaridagi harakatlar: har kadri xatosiz chiziladi, havolalari butun, raqam va soʻzlari eskirmaydi */
const oqi = (f: string): string => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8') as string;
const tour = oqi('ui/tour.ts'), tips = oqi('ui/tips.ts');
const SOZ = JSON.parse(oqi('ui/jonli/soz.json')) as Record<string, string[]>, TT = JSON.parse(oqi('ui/tour.json')) as Record<string, string[]>, TP = JSON.parse(oqi('ui/tips.json')) as Record<string, string[]>;
const RUX = /\ba: '([a-z_]+)(?::([A-Za-z]+))?'/g;
const kerak = [...tour.matchAll(RUX), ...tips.matchAll(RUX)].map(m => [m[1], m[2]] as [string, string | undefined]);

/** Kanvas oʻrnida: chaqiriqlarni sanaydi, NaN va cheksiz sonni ushlaydi, save/restore juftligini kuzatadi */
function soxta() {
  const j = { chaqiriq: 0, yomon: [] as string[], chuqur: 0, eng: 0 };
  const xol: Record<string | symbol, unknown> = { measureText: (s: string) => ({ width: String(s).length * 6 }) };
  const c = new Proxy(xol, {
    get(t, k) {
      if (k in t) return t[k];
      return (...a: unknown[]) => {
        j.chaqiriq++; if (k === 'save') j.eng = Math.max(j.eng, ++j.chuqur); if (k === 'restore' && --j.chuqur < 0) j.yomon.push('ortiqcha restore');
        for (const v of a.flat(2)) if (typeof v === 'number' && !Number.isFinite(v)) j.yomon.push(`${String(k)}(${a.join()})`);
      };
    },
    set(t, k, v) { if ((typeof v === 'number' && !Number.isFinite(v)) || (typeof v === 'string' && /NaN|undefined|Infinity/.test(v))) j.yomon.push(`${String(k)} = ${String(v)}`); t[k] = v; return true; },
  });
  return { j, cv: { width: 0, height: 0, getContext: () => c } as unknown as HTMLCanvasElement };
}

describe('oʻrgatuvchi harakatlar', () => {
  beforeAll(() => { (globalThis as any).Path2D ??= class { }; });
  it('tanishtiruv va izohlar chaqirgan har harakat bor, ortiqchasi yoʻq', () => {
    expect(kerak.length).toBeGreaterThan(30);
    expect(kerak.filter(([id]) => !KADR[id]).map(k => k[0])).toEqual([]);
    const bor = new Set(kerak.map(k => k[0])); expect(Object.keys(KADR).filter(id => !bor.has(id))).toEqual([]);
  });

  const nusxa = [...new Map(kerak.map(([id, p]) => [`${id}:${p ?? ''}`, [id, p] as [string, string | undefined]])).values()], sozlar = new Set<string>();
  it.each(nusxa)('%s %s — boshidan oxirigacha chiziladi', (id, p) => {
    const K = KADR[id];
    for (const [W, H] of [[420, 120], [280, 132], [372, 264]]) for (const tun of [false, true]) for (let i = 0; i <= 24; i++) {
      const { j, cv } = soxta(), c = new Chizgi(cv); c.olcham(W, H, 2); c.boshla(tun); const bosh = j.chaqiriq;
      K.chiz(c, K.d * i / 24, s => { sozlar.add(s); return s; }, p);
      expect(j.yomon.slice(0, 3), `${id}${p ? ':' + p : ''} t=${(K.d * i / 24).toFixed(2)} ${W}×${H}`).toEqual([]);
      expect(j.chuqur, 'save va restore soni teng').toBe(0);
      if (i === 24) expect(j.chaqiriq - bosh, 'oxirgi kadr boʻsh emas').toBeGreaterThan(20);
    }
  });
  it('davomi 1,5–7 soniya: bir marta yuradi va toʻxtaydi', () => { for (const [id, K] of Object.entries(KADR)) { expect(K.d, id).toBeGreaterThanOrEqual(1.5); expect(K.d, id).toBeLessThanOrEqual(7); } });

  it('chizmadagi har soʻz 10 tilda bor', () => {
    const S = JSON.parse(oqi('i18n/strings.json')).strings as Record<string, string[]>, L = ['es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'].map(l => JSON.parse(oqi(`i18n/lang/${l}.json`)) as Record<string, string>);
    for (const [k, v] of Object.entries(SOZ)) { expect(v.length, k).toBe(9); for (const s of v) expect(s.trim(), k).not.toBe(''); }
    const yoq = [...sozlar].filter(s => !SOZ[s] && !(S[s]?.[1] && S[s]?.[2] && L.every(d => d[s]?.trim())) && !/^(m|ha|h)$/.test(s)); expect(sozlar.size).toBeGreaterThan(8); expect(yoq).toEqual([]);
  });
});

describe('raqamlar qadamlar roʻyxati bilan bir xil', () => {
  const n = (id: string): number => STEPS.find(s => s.id === id)!.n;
  it('ish tartibi oynasi: har qator — bor qadam, chizma bosqichlari ham shu tartibda', () => {
    const q = [...tour.matchAll(/\{ id: '(\w+)', d: /g)].map(m => m[1]); expect(q.length).toBe(5);
    for (const id of q) expect(STEPS.some(s => s.id === id), id).toBe(true);
    expect(q.map(n)).toEqual([...q.map(n)].sort((a, b) => a - b));
    const b = KADR.hikoya.b!; expect(b.map(x => x.id)).toEqual(q); for (let i = 1; i < b.length; i++) expect(b[i].a, b[i].id).toBeCloseTo(b[i - 1].b, 6); expect(b[b.length - 1].b).toBeCloseTo(KADR.hikoya.d, 6);
  });
  it('«Ish 13 qadamdan iborat» va guruhlar chap ustundagi ajratgichlarga mos', () => {
    const t = [...tour.matchAll(/ t: '([^']+)'/g)].map(m => m[1]).find(s => /qadamdan iborat/.test(s))!, b = [...tour.matchAll(/ b: '([^']+)'/g)].map(m => m[1]).find(s => /Joy \(/.test(s))!;
    expect(+t.match(/\d+/)![0]).toBe(STEPS.length);
    const chiziq = oqi('ui/editor.ts').match(/i === (\d+) \|\| i === (\d+) \|\| i === (\d+)\)\) r\.append\(h\('hr'\)\)/)!.slice(1).map(Number), kut = [0, ...chiziq].map((a, i) => [a + 1, chiziq[i] ?? STEPS.length]);
    const matnda = (s: string): number[][] => [...s.matchAll(/\((\d+)–(\d+)\)/g)].map(m => [+m[1], +m[2]]);
    expect(matnda(b)).toEqual(kut); for (const s of TT[b]) expect(matnda(s), s).toEqual(kut);
    expect([...oqi('ui/jonli/oynalar.ts').matchAll(/\{ n: '\w+', a: (\d+), b: (\d+) \}/g)].map(m => [+m[1], +m[2]])).toEqual(kut);
  });
  it('matndagi «…-qadam» raqami shu ishning qadami', () => {
    for (const k of [...Object.keys(TT), ...Object.keys(TP)]) for (const m of k.matchAll(/(\d+)-qadam/g)) expect([n('uchastka'), n('eksport')], k).toContain(+m[1]);
    for (const k of [...Object.keys(TT), ...Object.keys(TP)]) if (/Loyiha fayli \(JSON\)/.test(k)) expect(k).toContain(`${n('eksport')}-qadam`);
  });
  it('tarjimada raqam tushib qolmagan', () => {
    const son = (s: string): string => (s.match(/\d+/g) ?? []).filter(x => +x > 2).sort().join();   // «1» va «2» soʻz bilan yozilishi mumkin
    for (const T of [TT, TP]) for (const [k, v] of Object.entries(T)) for (const s of v) expect(son(s), `${k} → ${s}`).toBe(son(k));
  });
});
