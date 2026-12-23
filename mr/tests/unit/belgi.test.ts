import { describe, it, expect } from 'vitest';
// @ts-ignore — node turlari
import { readFileSync } from 'node:fs';
import * as shakl from '../../src/ui/belgi-shakl';
// @ts-ignore — skript
import { FAYL, BOSH, OXIR, blok } from '../../scripts/belgi-yig.mjs';

/* 22.12.2026: xizmat belgilari — «Qalin chiziq» (egasi tanladi): logotip butun turadi, faqat qalin chizigʻi xizmatning oʻz materialidan. */
const { belgi, BELGILAR, BELGI_RANG, BELGI_HARAKAT } = shakl, oqi = (p: string): string => readFileSync(p, 'utf8');
const sonlar = (d: string): number[] => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('Xizmat belgilari — «Qalin chiziq»', () => {
  it('toʻqqiz belgi: ingichka chizigʻi hammasida bitta (logotipniki), qalin chizigʻi har birida oʻzicha', () => {
    expect(BELGILAR).toHaveLength(9);
    for (const px of [16, 18, 23, 48, 96]) {
      const siyoh = new Set(BELGILAR.map(id => belgi(id, px).siyoh)), rang = new Set(BELGILAR.map(id => JSON.stringify(belgi(id, px).rang)));
      expect(siyoh.size, `${px} px`).toBe(1); expect(rang.size, `${px} px`).toBe(9);
    }
  });
  it('har oʻlchamda shakl toʻgʻri sonlardan va belgi maydonidan chiqmaydi', () => {
    for (const id of BELGILAR) for (const px of [16, 18, 23, 48, 96]) for (const q of [{ d: belgi(id, px).siyoh }, ...belgi(id, px).rang]) {
      expect(q.d, `${id} · ${px}`).not.toMatch(/NaN|undefined|Infinity/); expect(q.d).toMatch(/^M.*Z$/);
      if (!/a/.test(q.d)) for (const v of sonlar(q.d)) { expect(v, `${id} · ${px}`).toBeGreaterThan(-12); expect(v, `${id} · ${px}`).toBeLessThan(120); }
    }
  });
  it('rang xizmatning oʻz rangi (css/ds2.css), tunda ochroq', () => {
    const css = oqi('src/ui/ds2.css'), yorug = (h: string): number => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0);
    for (const id of ['ks', 'joy', 'bg', 'chz', 'dk', 'ren'] as const) expect(css.match(new RegExp(`--svc-${id}:(#[0-9a-f]{6})`))![1], id).toBe(BELGI_RANG[id][0]);
    for (const id of BELGILAR) if (id !== 'mr') expect(yorug(BELGI_RANG[id][1]), id).toBeGreaterThan(yorug(BELGI_RANG[id][0]));
    expect(BELGI_RANG.mr[0]).toContain('--ink'); expect(Object.keys(BELGI_HARAKAT).sort()).toEqual([...BELGILAR].sort());
  });
  it('sodda.css va min.css dagi niqoblar shu manbadan (node scripts/belgi-yig.mjs)', () => {
    for (const [f, ...q] of FAYL as [string, string, string, object][]) { const css = oqi(f), i = css.indexOf(BOSH); expect(i, f).toBeGreaterThan(0); expect(css.slice(i, css.indexOf(OXIR) + OXIR.length), f).toBe(blok(shakl, ...q)); }
  });
  it('bosh sahifada har xizmat oʻz belgisi bilan', () => {
    const html = oqi('../index.html'), ids = (s: string): string[] => [...s.matchAll(/data-svc="(\w+)"/g)].map(m => m[1]);
    const nuqta = ids(html.match(/<nav class="dots"[\s\S]*?<\/nav>/)![0]), karta = [...html.matchAll(/<a[^>]*class="xk[^>]*data-svc="(\w+)"|<a[^>]*data-svc="(\w+)"[^>]*class="xk/g)].map(m => m[1] ?? m[2]);
    expect(nuqta.length).toBe(7); expect(karta.length).toBe(8); expect([...nuqta, ...karta]).not.toContain('dk');   // 23.12 (egasi): Dizayn-kod yashirin, Binokor qaytdi
    expect(nuqta).toContain('bin'); expect(karta).toContain('bin');
    for (const id of [...nuqta, ...karta]) expect(BELGILAR as readonly string[]).toContain(id);
  });
});
