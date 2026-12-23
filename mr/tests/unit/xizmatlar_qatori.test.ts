import { describe, expect, it, beforeAll } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { fileURLToPath } from 'node:url';
// @ts-ignore
import vm from 'node:vm';

/** 22.12 (egasi: «bir xil koʻrinishga keltirib olaylik»). Xizmatlar qatori toʻrt joyda yoziladi: ilova (ui/xizmatlar.ts), sayt ildizidagi
    eski sahifalar (js/eko.js: Dizayn-kod, Joyshunos asboblari), Koʻchasozning «Tarmoq» rejimi (js/ks-tarmoq.js), Yershunos va Binokor (statik HTML).
    Xizmat qoʻshilsa, tartibi yoki nomi oʻzgarsa — hammasida birga oʻzgarishi kerak: shu sinov qaysi biri qolib ketganini aytadi. */
const oqi = (p: string): string => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), 'utf8');
const HAMMA = [...oqi('mr/src/ui/xizmatlar.ts').matchAll(/\{ id: '(\w+)', name: '([^']+)', color: '([^']+)' \}/g)].map(m => ({ id: m[1], nom: m[2], rang: m[3] }));
const ILOVA = HAMMA.filter(x => x.id !== 'dk');
type Eko = { qator: (cur: string, l?: string) => string; mavzu: (t?: string) => string; belgi: string };

/** js/eko.js ni soxta oynada yurgizadi: sarlavhasiz sahifada u faqat window.EKO ni qoldiradi */
function eko(tanlov: Record<string, string> = {}, tungiEkran = false): { E: Eko; html: { dataset: Record<string, string> }; xotira: Record<string, string> } {
  const html = { dataset: {} as Record<string, string> }, xotira = { ...tanlov };
  const w: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => xotira[k] ?? null, setItem: (k: string, v: string) => { xotira[k] = v; } },
    document: { documentElement: html, readyState: 'complete', querySelector: () => null, addEventListener: () => { /* */ } },
    location: { search: '' }, URLSearchParams, matchMedia: () => ({ matches: tungiEkran, addEventListener: () => { /* */ } }),
  };
  w.window = w; vm.runInNewContext(oqi('js/eko.js'), w);
  return { E: w.EKO as Eko, html, xotira };
}
/** 23.12 (egasi): Dizayn-kod saytda yashirin — qatorda faqat oʻz sahifasida (roʻyxatda qoladi) */
const havolalar = (s: string) => [...s.matchAll(/<a\s[^>]*data-svc="(\w+)"[^>]*>\s*<i style="([^"]*)"><\/i>([^<]*)<\/a>/g)].map(m => ({ id: m[1], rang: m[2].replace(/^[\w-]+:/, ''), nom: m[3] }));

describe('Xizmatlar qatori hamma joyda bitta', () => {
  let I: typeof import('../../src/i18n');
  beforeAll(async () => { (globalThis as any).document ??= { documentElement: {} }; I = await import('../../src/i18n'); });

  // 23.12 (egasi: «Darrov hammaga, tekin»): Binokor qatorga qaytdi; Dizayn-kod roʻyxatda qoladi, lekin yashirin
  it('ilovada toʻqqiz xizmat', () => expect(HAMMA.map(x => x.id)).toEqual(['mr', 'ks', 'joy', 'bin', 'bg', 'ys', 'chz', 'dk', 'ren']));

  it('eski sahifalar (js/eko.js) — shu tartib, shu rang, oʻn tilda shu nom', async () => {
    const { E } = eko();
    for (const l of ['uz', 'en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'] as const) {
      await I.setLang(l);
      expect(havolalar(E.qator('ks', l)), l).toEqual(ILOVA.map(x => ({ id: x.id, rang: x.rang, nom: I.tr(x.nom) })));
    }
    await I.setLang('uz');
    expect(havolalar(E.qator('dk', 'uz')).map(x => x.id)).toEqual(HAMMA.map(x => x.id));
    expect(E.qator('ks', 'uz').match(/class="on" aria-current="page" data-svc="(\w+)"/)?.[1]).toBe('ks');
  });

  for (const [nom, fayl] of [['Yershunos', 'mr/public/yershunos/index.html'], ['Binokor', 'mr/public/binokor.html']])
    it(`${nom} (statik sahifa) — shu tartib va nom`, () => {
      const nav = oqi(fayl).match(/<nav class="svc"[\s\S]*?<\/nav>/)![0];
      expect(havolalar(nav).map(x => [x.id, x.nom])).toEqual(ILOVA.map(x => [x.id, x.nom]));
    });

  it('«Tarmoq» rejimi qatorni js/eko.js dan oladi, oʻzicha yozmaydi', () => {
    const html = oqi('tarmoq.html'), js = oqi('js/ks-tarmoq.js');
    expect(html).toMatch(/<html[^>]*class="sodda"/); expect(html.indexOf('js/eko.js')).toBeGreaterThan(0);
    expect(html.indexOf('js/eko.js')).toBeLessThan(html.indexOf('js/ks-tarmoq.js'));
    expect(js).toContain("EKO.qator('ks'"); expect(js).not.toMatch(/data-svc="joy"/);
  });
});

describe('Bitta kunduzgi yoki tungi tanlov (mr-theme)', () => {
  it('tanlanmagan boʻlsa ekran sozlamasiga ergashadi, tanlansa hamma sahifa uchun saqlanadi', () => {
    expect(eko({}, false).html.dataset.theme).toBe('light'); expect(eko({}, true).html.dataset.theme).toBe('dark');
    expect(eko({ 'mr-theme': 'light' }, true).html.dataset.theme).toBe('light');
    const s = eko({}, false); s.E.mavzu('dark');
    expect([s.html.dataset.theme, s.xotira['mr-theme'], s.E.mavzu()]).toEqual(['dark', 'dark', 'dark']);
  });
});
