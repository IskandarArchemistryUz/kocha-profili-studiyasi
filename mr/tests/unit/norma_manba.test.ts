/**
 * Meʼyor manbasi toʻsigʻi (REVIEW.md, 1-xato: «norma raqami yoki bandi manbasiz oʻzgargan» — avval CI ushlamas edi).
 * Har bir oʻzbek qoidasi (`RULES`) uchun:
 *   1) `source` da keltirilgan band / jadval / ilova band matnlari kutubxonasida (server/src/data/norms.json) haqiqatan bor;
 *   2) kutubxonada yoʻq hujjatga tayangan `verified: true` qoida — faqat ochiq roʻyxatda (MATNSIZ);
 *   3) manba yozuvi yoki band matni oʻzgarsa — sinov yiqiladi, `norma_manba.expected.json` ataylab yangilanadi:
 *        NORMA_WRITE=1 npx vitest run tests/unit/norma_manba.test.ts      (PR matnida: hujjat, band va «nega»)
 * Nimani tekshirMAYDI: koddagi chegara raqami band matniga mosligini. Uni inson solishtiradi (docs/NORMS.md, 4-boʻlim).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node turlari loyihada yoʻq (faqat sinov)
import { createHash } from 'node:crypto';
// @ts-ignore
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { RULES } from '../../src/norms/rules';

interface Doc { id: string; doc: string; clauses: Record<string, { text: string }>; tables?: Record<string, string>; annexes?: Record<string, string> }
type Kind = 'band' | 'jadval' | 'ilova';
interface Ref { doc: string; kind: Kind; key: string }
interface Src { doc: string; clause: string }

declare const process: { env: Record<string, string | undefined> };
const LIB: Doc[] = JSON.parse(readFileSync(new URL('../../../server/src/data/norms.json', import.meta.url), 'utf8')).docs;
const LOCK = new URL('../fixtures/norma/norma_manba.expected.json', import.meta.url);

/** `verified: true`, lekin hujjat matni kutubxonada yoʻq — avtomatik solishtirib boʻlmaydi. Matn qoʻshilsa, shu yerdan oʻchiriladi. */
const MATNSIZ: string[] = [];
/** Hujjat kutubxonada bor, lekin shu band yoʻq (keyingi oʻzgartirish matni qoʻshilmagan). Matn qoʻshilsa, shu yerdan oʻchiriladi. */
const BANDSIZ = ['fasad-yongin-6191: ShNQ 2.01.02-04 · 6.191-band'];   // buyruq 01/2-11, 18.03.2026 (lex.uz/docs/8107278)

const nrm = (s: string) => s.toLowerCase().replace(/[\s.\-–№ʻʼ'`]+/g, '');
const DOC = /(?:ShNQ|SHNQ|QMQ|SanQvaN|SanPiN)\s\d[\d.]*-\d+|VMQ? №? ?\d+(?:-son)?|OʻRQ-\d+/g;
const docKey = (s: string) => nrm(s.replace(/-son$/, ''));
const findDoc = (name: string) => LIB.find(d => nrm(d.doc).includes(docKey(name)) || docKey(name).includes(nrm(d.doc)));

/** «29, 34, 171¹, 675–677-bandlar» → [29, 34, 171¹, 675, 676, 677] */
function nums(s: string): string[] {
  return s.split(/\s*(?:,|va)\s*/).filter(Boolean).flatMap(p => {
    const m = p.match(/^((?:\d+\.)*)(\d+)–(?:(?:\d+\.)*)(\d+)$/); if (!m) return [p];   // «675–677», «6.16–6.18»
    return Array.from({ length: +m[3] - +m[2] + 1 }, (_x, i) => m[1] + (+m[2] + i));
  });
}
const N = '\\d+(?:\\.\\d+)*[⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:–\\d+(?:\\.\\d+)*)?';
const REF = new RegExp(`((?:${N}\\s*(?:,|va)\\s*)*${N})-(band|jadval|ilova|modda)`, 'g');

export function refsOf(src: Src): Ref[] {
  const docs = src.doc.split(';').map(s => s.match(DOC)?.[0]).filter((x): x is string => !!x);
  const segs = src.clause.replace(/\([^)]*\)/g, '').split(';');
  const out: Ref[] = [];
  segs.forEach((seg, i) => {
    let doc = docs.length === segs.length ? docs[i] : docs[0];
    // segment ichida boshqa hujjat tilga olinsa — undan keyingi havolalar oʻsha hujjatniki
    const marks = [...seg.matchAll(DOC)]; const cuts = [0, ...marks.map(m => m.index!)];
    cuts.forEach((from, j) => {
      let part = seg.slice(from, cuts[j + 1] ?? seg.length);
      if (j > 0) { doc = marks[j - 1][0]; part = part.slice(doc.length).replace(/^,\s*(\d+)\s*$/, '$1-band'); }
      if (!doc) return;
      let ilova = false;
      for (const m of part.matchAll(REF)) {
        // VM 101: kutubxonada faqat 1-ilova bor va bandlari bevosita `clauses` da — ilova emas, bandning oʻzi tekshiriladi
        if (m[2] === 'ilova' && /^VM 101/.test(doc)) continue;
        if (m[2] === 'ilova') ilova = true;
        // ilova ichidagi band yoki jadval — ilovaning oʻzi bilan tekshiriladi
        else if (ilova) continue;
        for (const k of nums(m[1])) out.push({ doc, kind: m[2] === 'modda' ? 'band' : m[2] as Kind, key: m[2] === 'modda' ? `${k}-modda` : k });
      }
    });
  });
  return out;
}
/** band matni; topilmasa — null */
function textOf(r: Ref): string | null {
  const d = findDoc(r.doc); if (!d) return null;
  if (r.kind === 'ilova') return d.annexes?.[r.key] ?? null;
  const k = r.kind === 'jadval' ? d.tables?.[r.key] : r.key;
  return (k && d.clauses[k]?.text) || null;
}
const label = (r: Ref) => `${r.doc} · ${r.key}${r.key.endsWith('modda') ? '' : `-${r.kind}`}`;
const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12);

describe('meʼyor manbasi', () => {
  const checked = RULES.filter(r => r.source.verified);

  it('keltirilgan har bir band kutubxonada bor', () => {
    const miss = checked.flatMap(r => refsOf(r.source).filter(x => findDoc(x.doc) && textOf(x) === null).map(x => `${r.id}: ${label(x)}`));
    expect(miss).toEqual(BANDSIZ);
  });

  it('matni yoʻq hujjatga tayangan «tekshirilgan» qoida — faqat ochiq roʻyxatda', () => {
    const docs = new Set(checked.flatMap(r => [...`${r.source.doc}; ${r.source.clause}`.matchAll(DOC)].map(m => m[0])).filter(d => !findDoc(d)));
    expect([...docs].sort()).toEqual([...MATNSIZ].sort());
  });

  it('har bir «tekshirilgan» qoidada band yoki matnsiz hujjat bor', () => {
    const bare = checked.filter(r => !refsOf(r.source).length && !MATNSIZ.some(d => r.source.doc.includes(d))).map(r => r.id);
    expect(bare).toEqual([]);
  });

  it('manba yozuvi va band matni qulflangan', () => {
    const now = Object.fromEntries(RULES.map(r => [r.id, {
      manba: `${r.source.doc} | ${r.source.clause} | ${r.source.edition} | ${r.source.verified ? 'tekshirilgan' : 'tekshirilmagan'}`,
      matn: Object.fromEntries(refsOf(r.source).flatMap(x => { const t = textOf(x); return t === null ? [] : [[label(x), sha(t)]]; })),
    }]));
    if (process.env.NORMA_WRITE === '1') writeFileSync(LOCK, JSON.stringify(now, null, 1) + '\n');
    expect(existsSync(LOCK)).toBe(true);
    expect(now).toEqual(JSON.parse(readFileSync(LOCK, 'utf8')));
  });

  it('ajratgich: roʻyxat, oraliq, yuqori indeks, ikkinchi hujjat', () => {
    expect(refsOf({ doc: 'ShNQ 2.07.01-23', clause: '641, 651¹-bandlar; 675–677-bandlar, 56-jadval' }).map(r => `${r.key}/${r.kind}`))
      .toEqual(['641/band', '651¹/band', '675/band', '676/band', '677/band', '56/jadval']);
    expect(refsOf({ doc: 'SanQvaN 0103-25', clause: '12-band (taqiq); temir yoʻl — ShNQ 2.07.01-23, 359' }).map(label))
      .toEqual(['SanQvaN 0103-25 · 12-band', 'ShNQ 2.07.01-23 · 359-band']);
    expect(refsOf({ doc: 'QMQ 2.01.03-19; ShNQ 2.01.02-04', clause: '3.1-jadval, 3.1.1, 3.7.2-bandlar; 6.16–6.18, 6.20-bandlar' }).map(label))
      .toEqual(['QMQ 2.01.03-19 · 3.1-jadval', 'QMQ 2.01.03-19 · 3.1.1-band', 'QMQ 2.01.03-19 · 3.7.2-band', ...['6.16', '6.17', '6.18', '6.20'].map(k => `ShNQ 2.01.02-04 · ${k}-band`)]);
    expect(textOf({ doc: 'ShNQ 2.07.01-23', kind: 'band', key: '9999' })).toBeNull();
  });
});
