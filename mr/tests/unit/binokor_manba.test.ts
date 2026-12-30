/**
 * Binokor manbasi — repo (26.11.2026). Sahifa artifaktdan qayta yigʻilsa (ichki 1 MB skript bilan) yoki skriptlar tartibi buzilsa,
 * bu sinov yiqiladi. Qoida: CLAUDE.md, 7-boʻlim.
 * 23.12: ikki sahifa. binokor.html — hammaga ochiq yangi Binokor (modullari binokor/ papkasida); binokor-toliq.html — oldingi toʻliq
 * muharrir, faqat egasida. Yadro bitta: ikkalasi ham binokor-yadro.js va binokor-korinish.js dan oladi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
// @ts-ignore
import { createHash } from 'node:crypto';

// 22.12: yuklanish pardasi, tugma harakati va umumiy koʻrinish (hamma xizmatda bir xil) — sahifa kodidan oldin, unga tegmaydi
const UMUMIY = ['kolba.js', 'harakat.js', 'sodda.js'], YADRO = ['binokor-yadro.js', 'binokor-korinish.js'];
const TOLIQ = ['binokor-ikon.js', ...YADRO, 'binokor-ifc-gl.js', 'binokor-muharrir.js', 'binokor-param.js',
  'binokor-i18n.js', 'binokor-lab.js', 'binokor-ai.js', 'binokor-loyiha.js', 'binokor-safe.js'];
const YANGI = [...YADRO, ...['fasad-lugat', 'lugat', 'til', 'loyiha', 'namuna', 'minora', 'material', 'modul', 'katalog', 'zina', 'mebel', 'jihoz', 'joylash', 'tomlar', 'chekin', 'oqlar', 'yoydevor', 'tashqiyoy', 'burchak', 'qiyshiq', 'egri', 'qism', 'model',
  'tarkib', 'qobiq', 'karkas', 'fasad-ulagich', 'fasadulash', 'kesim', 'uch', 'chizma', 'olcham', 'kesimchizma', 'kesimoyna', 'ichkari', 'ushla', 'katalogbor', 'panel',
  'varaq', 'pdf', 'tekis', 'nusxa', 'blok', 'mrulash', 'menyu', 'korinish', 'buyruq', 'uslubgap', 'gap', 'yaqin'].map(n => `binokor/${n}.js`),
  'nutq/nutq.js', 'ovoz-manba.js', ...['ovoz', 'blokoyna', 'app', 'satr', 'sozlama', 'royxat'].map(n => `binokor/${n}.js`)];   // 24.12: oʻzbekcha nutq sahifaning oʻzida taniladi (nutq/)
const skriptlar = (html: string): string[] => [...html.matchAll(/<script[^>]*\bsrc="\.\/([^"?]+)/g)].map(m => m[1]);

for (const [sahifa, tartib] of [['binokor.html', YANGI], ['binokor-toliq.html', TOLIQ]] as const) describe(sahifa, () => {
  for (const dir of ['public', '../app']) it(`${dir}: ichki katta skript yoʻq, skriptlar tartibi saqlangan`, () => {
    const html: string = fs.readFileSync(`${dir}/${sahifa}`, 'utf8');
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1].length);
    expect(Math.max(0, ...inline)).toBeLessThan(2000);
    expect(skriptlar(html)).toEqual([...UMUMIY, ...tartib]);
    for (const f of [...UMUMIY, ...tartib]) expect(fs.existsSync(`${dir}/${f}`), f).toBe(true);
  });
});

describe('Yangi Binokor sahifasi', () => {
  const html = (): string => fs.readFileSync('public/binokor.html', 'utf8');
  /** GitHub Pages fayllarni 10 daqiqa keshlaydi: fayl oʻzgarsa manzili ham oʻzgarishi kerak, aks holda yangi sahifa eski skript bilan ochiladi */
  it('har fayl manzilida mazmunining belgisi bor (node scripts/binokor-belgi.mjs)', () => {
    const L = [...html().matchAll(/(?:src|href)="\.\/(binokor[^"?]*\.(?:js|css))(?:\?v=([^"]*))?"/g)]; expect(L.length).toBeGreaterThan(40);
    for (const [, f, v] of L) expect(v, f).toBe(createHash('sha256').update(fs.readFileSync(`public/${f}`)).digest('hex').slice(0, 8));
  });
  const belgi = (...F: string[]): string => { const h = createHash('sha256'); F.forEach(f => h.update(fs.readFileSync(`public/${f}`))); return h.digest('hex').slice(0, 8); };
  it('ovoz fayllari ham shunday: nutq.js belgisi papkadagi hamma skriptniki, u oʻzi chaqiradiganlariga oʻtadi', () => {
    expect(html()).toContain(`<script src="./ovoz-manba.js?v=${belgi('ovoz-manba.js')}" data-server="yoq" defer></script>`);
    expect(html()).toContain(`<script src="./nutq/nutq.js?v=${belgi(...['nutq.js', 'ishchi.js', 'tanish.js', 'yozuvchi.js', 'ort.wasm.bundle.min.mjs'].map(f => `nutq/${f}`))}" defer></script>`);
  });
  it('26 MB lik nutq modeli faqat mikrofon bosilganda yuklanadi, litsenziyasi yonida turadi', () => {
    const eslaydi = [html(), ...YANGI.map(f => fs.readFileSync(`public/${f}`, 'utf8'))].filter(x => /uzbekcha\.wasm|rel="(?:preload|prefetch|modulepreload)"/.test(x)); expect(eslaydi).toEqual([]);
    for (const dir of ['public', '../app']) { expect(fs.statSync(`${dir}/nutq/uzbekcha.wasm`).size).toBe(+/JAMI = (\d+)/.exec(fs.readFileSync('public/nutq/ishchi.js', 'utf8'))![1]); expect(fs.readFileSync(`${dir}/nutq/LITSENZIYA.txt`, 'utf8')).toContain('Apache License'); }
  });
  /** Master reja sahnasi uchun binoni alohida oqim hisoblaydi (binokor/ishchi.js). Yangi modul faqat sahifaga qoʻshilsa, Binokorda chiqadi, Master rejada chiqmaydi */
  it('alohida oqim oʻsha modullarni oʻsha tartibda va oʻsha belgi bilan oladi', () => {
    const L = [...fs.readFileSync('public/binokor/ishchi.js', 'utf8').matchAll(/'(\.\.?\/[a-z-]+\.js)\?v=([0-9a-f]{8})'/g)].map((m: RegExpMatchArray) => [m[1].replace('../', '').replace('./', 'binokor/'), m[2]]), ozi = ['binokor/earcut.js', 'binokor/toliq.js'];
    const kerakmas = ['fasad-lugat', 'lugat', 'til', 'loyiha', 'minora', 'uch', 'pdf', 'tekis', 'menyu', 'korinish', 'buyruq', 'uslubgap', 'gap', 'yaqin', 'ovoz', 'blokoyna', 'app', 'satr', 'sozlama', 'royxat'].map(n => `binokor/${n}.js`).concat('nutq/nutq.js', 'ovoz-manba.js');   // oyna, yozuv va boshqaruv: hisobga taʼsir qilmaydi
    expect(L.map(x => x[0])).toEqual([...YANGI.filter(f => !kerakmas.includes(f)), ...ozi]); for (const [f, v] of L) { expect(v, f).toBe(belgi(f)); if (!ozi.includes(f)) expect(html(), f).toContain(`./${f}?v=${v}"`); }
    expect(fs.readFileSync('src/scene/bktoliq.ts', 'utf8')).toContain(`ishchi.js?v=${belgi('binokor/ishchi.js')}`);
  });
  it('claude.ai sahifasiga xos narsa qolmagan', () => {
    const src = [html(), ...YANGI.filter(f => !['binokor/uch.js', 'binokor/fasad-ulagich.js', 'ovoz-manba.js'].includes(f)).map(f => fs.readFileSync(`public/${f}`, 'utf8'))].join('\n');
    for (const x of ['window.claude', 'claude-comment', 'claude-share', 'claude:search', 'AGENT.']) expect(src.includes(x), x).toBe(false);
  });
  it('tashqi shrift va kutubxona yoʻq: hammasi saytning oʻzidan', () => {
    const tashqi = [...html().matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map(m => m[1]).filter(u => !/^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(u));
    expect(tashqi).toEqual([]);
  });
});
