import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import { AKSO_IDS, AksoNavbat, type AksoSahna } from '../../src/chizmadon/albom/aksoplan';
import { kattaDoc } from './kattadoc';

/**
 * 17–22.12 (egasi: «Chizmadonga oʻtish juda ogʻir kechdi»). Aksonometriya suratlari navbati: sahifa darhol (kontur bilan) chiqadi, suratlar
 * boʻlaklab olinadi, bir xil uslubdagilar ketma-ket, bir marta olingani qayta olinmaydi; eksport esa hammasi tayyor boʻlguncha kutadi.
 */
const doc = kattaDoc(importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 'e'));
const SAHIFA = { w: 391.5, h: 225.4, akso: 'sahifa' as const };
const id = (k: string) => `p:axo:${k}`;

/** soxta sahna: har surat 3 qadam, jurnalga yozib boradi */
function muhit(o: { url?: (n: number) => string } = {}) {
  const L: string[] = [], R: string[][] = []; let gen: Generator<void, void> | null = null, n = 0, ctx = '', D = doc;
  const S: AksoSahna = {
    H: () => 0, get ctxSig() { return ctx; }, get longBusy() { return !!gen; }, useColor: () => 0xccbb99,
    setShotStyle: q => { L.push(`uslub ${JSON.stringify(q)}`); }, endShotStyle: s => { L.push(`qaytdi ${s}`); },
    drawingShotG: function* (fn) { L.push('boshlandi'); yield* fn(); L.push('tugadi'); },
    maketG: function* (_K, m) { yield; yield; yield; n++; L.push(`surat ${m.W}x${m.H}`); return o.url ? o.url(n) : `data:,${n}`; },
    startLong: g => { gen = g; }, stepLong: () => { if (!gen) return true; if (gen.next().done) { gen = null; return true; } return false; }, stopLong: () => { gen?.return(); gen = null; },
  };
  const N = new AksoNavbat({ scene: () => S, doc: () => D, same: (a, b) => a === b, look: () => 'chizma' as never, gs: () => undefined, demo: () => ({ kept: 0, gone: 0 }), ready: x => { R.push(x); }, tr: s => s });
  return { N, L, R, S, son: () => n, atrof: (v: string) => { ctx = v; }, loyiha: (d: Project) => { D = d; } };
}

describe('Aksonometriya suratlari navbati', () => {
  it('sahifa darhol chiqadi (kontur), surat tayyor boʻlgach — xabar va surat', async () => {
    const M = muhit(), P = M.N.plans(), oq = P.find(p => p.id === id('oq'))!;
    expect(P.map(p => p.id)).toEqual(AKSO_IDS); expect(M.son(), 'ochilishda surat olinmaydi').toBe(0);
    const t0 = Date.now(), a = oq.get(SAHIFA)!; expect(Date.now() - t0).toBeLessThan(1500);
    expect(a.svg).toContain('data-akso-wait'); expect(M.son()).toBe(0);
    expect(await M.N.flush()).toBe(true);
    expect(M.R.flat()).toContain(id('oq')); expect(oq.get(SAHIFA)!.svg).toMatch(/<image[^>]*href="data:,1"/); expect(oq.get(SAHIFA)!.svg).not.toContain('data-akso-wait');
    expect(M.L[0]).toBe('boshlandi'); expect(M.L.at(-1)).toBe('tugadi'); expect(M.L.at(-2), 'ish uslubi qaytariladi').toBe('qaytdi chizma');
    expect(await M.N.flush(), 'ish qolmagan').toBe(false);
    M.N.close();
  });
  it('uslub har xil suratlarda bir martadan almashadi; tayyor surat qayta olinmaydi', async () => {
    const M = muhit(), P = M.N.plans(), T = ['oq', 'funksiya', 'fasad', 'yirik', 'qavatlilik', 'figura'];
    for (const k of T) expect(P.find(p => p.id === id(k))!.get(SAHIFA)!.svg, k).toContain('data-akso-wait');
    for (const k of T) P.find(p => p.id === id(k))!.get(SAHIFA);   // ikkinchi soʻrov navbatni koʻpaytirmaydi
    await M.N.flush(); expect(M.son()).toBe(T.length);
    const U = M.L.filter(x => x.startsWith('uslub')); expect(U.length, 'uslublar takrorlanmaydi').toBe(new Set(U).size);
    for (const k of T) expect(P.find(p => p.id === id(k))!.get(SAHIFA)!.svg, k).not.toContain('data-akso-wait');
    expect(await M.N.flush()).toBe(false); expect(M.son()).toBe(T.length);
    M.N.close();
  });
  it('sahna navbatni toʻxtatsa (oyna oʻlchami oʻzgardi) — qolgani keyin olinadi', async () => {
    const M = muhit(), P = M.N.plans(); for (const k of ['oq', 'fasad', 'qavatlilik']) P.find(p => p.id === id(k))!.get(SAHIFA);
    const asl = M.S.stepLong.bind(M.S); let q = 0; M.S.stepLong = () => { if (++q === 6) M.S.stopLong(); return asl(); };
    await M.N.flush(); expect(M.son()).toBeGreaterThanOrEqual(3);
    for (const k of ['oq', 'fasad', 'qavatlilik']) expect(P.find(p => p.id === id(k))!.get(SAHIFA)!.svg, k).toContain('<image');
    M.N.close();
  });
  it('surat olinmasa (videokarta xatosi) — kontur qoladi, kutish yozuvi yoʻq, navbat tugaydi', async () => {
    const M = muhit({ url: () => '' }), oq = M.N.plans().find(p => p.id === id('oq'))!; oq.get(SAHIFA); await M.N.flush();
    const s = oq.get(SAHIFA)!.svg; expect(s).not.toContain('<image'); expect(s).not.toContain('data-akso-wait'); expect(M.son()).toBe(1);
    M.N.close();
  });
  it('«loyiha va atrof» faqat atrof yuklangach chiqadi; atrof oʻzgarsa surat yangilanadi', async () => {
    const M = muhit(), k = M.N.plans().find(p => p.id === id('kontekst'))!;
    expect(k.get(SAHIFA)).toBeNull(); expect(k.get({ ...SAHIFA, akso: 'bor' })!.empty).toBe(true);
    M.atrof('a1'); M.N.atrof(); expect(M.R.at(-1)).toEqual(AKSO_IDS);
    expect(k.get({ ...SAHIFA, akso: 'bor' })!.empty).toBe(false); expect(k.get(SAHIFA)!.svg).toContain('data-akso-wait');
    await M.N.flush(); expect(k.get(SAHIFA)!.svg).toContain('<image'); expect(M.son()).toBe(1);
    M.atrof('a2'); expect(k.get(SAHIFA)!.svg).toContain('data-akso-wait'); await M.N.flush(); expect(M.son()).toBe(2);
    M.N.close();
  });
  it('loyiha geometriyasi oʻzgarsa eski surat ishlatilmaydi', async () => {
    const M = muhit(), oq = M.N.plans().find(p => p.id === id('oq'))!; oq.get(SAHIFA); await M.N.flush(); expect(M.son()).toBe(1);
    M.loyiha({ ...doc, buildings: doc.buildings.slice(1) }); expect(oq.get(SAHIFA)!.svg).toContain('data-akso-wait'); await M.N.flush(); expect(M.son()).toBe(2);
    M.N.close();
  });
  it('surat olinayotganda loyiha oʻzgarsa (kadr oʻsha) — eski surat yangi loyihaniki deb saqlanmaydi, qaytadan olinadi', async () => {
    const M = muhit(), oq = M.N.plans().find(p => p.id === id('oq'))!, asl = M.S.maketG.bind(M.S), i = Math.floor(doc.buildings.length / 2); let bir = true;
    M.S.maketG = function* (K, m) { yield; if (bir) { bir = false; M.loyiha({ ...doc, buildings: doc.buildings.map((b, k) => (k === i ? { ...b, floors: Math.max(1, b.floors - 1) } : b)) }); oq.get(SAHIFA); } return yield* asl(K, m); };
    oq.get(SAHIFA); await M.N.flush(); expect(M.son()).toBe(2); expect(oq.get(SAHIFA)!.svg).toMatch(/<image[^>]*href="data:,2"/);
    M.N.close();
  });
  it('yopilgach suratlar olinmaydi', async () => {
    const M = muhit(), oq = M.N.plans().find(p => p.id === id('oq'))!; oq.get(SAHIFA); M.N.close();
    await new Promise(r => setTimeout(r, 200)); expect(M.son()).toBe(0); expect(M.S.longBusy).toBe(false);
  });
});
