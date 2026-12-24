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
const YANGI = [...YADRO, ...['fasad-lugat', 'lugat', 'til', 'loyiha', 'namuna', 'material', 'modul', 'katalog', 'zina', 'mebel', 'jihoz', 'joylash', 'tomlar', 'chekin', 'oqlar', 'model',
  'tarkib', 'qobiq', 'fasad-ulagich', 'fasadulash', 'kesim', 'uch', 'chizma', 'olcham', 'kesimchizma', 'kesimoyna', 'ichkari', 'ushla', 'katalogbor', 'panel',
  'varaq', 'pdf', 'tekis', 'nusxa', 'blok', 'mrulash', 'menyu', 'korinish', 'buyruq', 'ovoz', 'blokoyna', 'app', 'satr', 'sozlama', 'royxat'].map(n => `binokor/${n}.js`)];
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
  it('claude.ai sahifasiga xos narsa qolmagan', () => {
    const src = [html(), ...YANGI.filter(f => f !== 'binokor/uch.js' && f !== 'binokor/fasad-ulagich.js').map(f => fs.readFileSync(`public/${f}`, 'utf8'))].join('\n');
    for (const x of ['window.claude', 'claude-comment', 'claude-share', 'claude:search', 'AGENT.']) expect(src.includes(x), x).toBe(false);
  });
  it('tashqi shrift va kutubxona yoʻq: hammasi saytning oʻzidan', () => {
    const tashqi = [...html().matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map(m => m[1]).filter(u => !/^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(u));
    expect(tashqi).toEqual([]);
  });
});
