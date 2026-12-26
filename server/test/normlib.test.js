import { describe, it, expect } from 'vitest';
import { lookup, parseClause, findDoc, loadLib } from '../src/normlib.js';

describe('band matnlari kutubxonasi', () => {
  it('ShNQ 2.07.01-23 — toʻliq, uzluksiz, 86-band soʻzma-soʻz', () => {
    const d = findDoc('SHNQ 2.07.01-23');
    const nums = Object.keys(d.clauses).filter(k => /^\d+$/.test(k)).map(Number);
    expect(Math.max(...nums)).toBe(nums.length);   // 1…N, bitta ham tushib qolmagan
    const r = lookup('ShNQ 2.07.01-23', '86-band');
    expect(r.found).toBe(true);
    expect(r.text).toContain('30 foizdan kam boʻlmasligi kerak');
    expect(r.amend[0]).toContain('01/2-15');
  });
  it('yuqori indeks, jadval, ilova', () => {
    expect(lookup('ShNQ 2.07.01-23', '6511').clause).toBe('651¹-band');
    expect(lookup('ShNQ 2.07.01-23', '2-jadval').clause).toBe('2-jadval (79-band)');
    expect(lookup('SHNQ 2.05.07-24', '171^1').text).toMatch(/^171¹\. /);
    expect(lookup('SHNQ 2.05.07-24', '1-ilova').found).toBe(true);
    expect(lookup('VM 101-son qarori (04.04.2011)', '1-ilova, 50-band').text).toContain('СҲЗ');
  });
  it('kutubxonada yoʻq — found: false', () => {
    expect(lookup('QMQ 2.04.03-19', '5')).toMatchObject({ found: false, reason: 'doc_not_in_library' });
    expect(lookup('SHNQ 2.05.07-24', '107')).toMatchObject({ found: false, reason: 'not_in_library' });   // oʻz kuchini yoʻqotgan
  });
  it('13.11: normalar papkasidan qoʻshilgan hujjatlar — uzluksiz', () => {
    for (const [doc, max] of [['SHNQ 2.05.07-24', 265], ['ShNQ 2.07.06-24', 128], ['ShNQ 2.08.01-24', 349], ['SanQvaN 0102-25', 125], ['ShNQ 2.08.02-23', 903], ['VMQ № 1050', 56]]) {
      const d = findDoc(doc), nums = new Set(Object.keys(d.clauses).filter(k => /^\d+$/.test(k)).map(Number));
      expect(Math.max(...nums), doc).toBe(max);
      // tushib qolgan raqamlar faqat «oʻz kuchini yoʻqotgan» bandlar
      expect([...Array(max).keys()].map(i => i + 1).filter(n => !nums.has(n)).every(n => [107, 165].includes(n)), doc).toBe(true);
    }
    expect(lookup('OʻRQ-1149', '36-modda')).toMatchObject({ found: true, clause: '36-modda' });
    expect(lookup('SanQvaN 0103-25', '1-ilova').text).toContain('Azot birikmalarni');
    expect(lookup('SHNQ 2.08.01-24', '142¹').found).toBe(true);
  });
  it('07.12: tom va quyosh normalari — ShNQ 2.03.10-24, ShNQ 2.04.15-23 uzluksiz', () => {
    for (const [doc, max] of [['ShNQ 2.03.10-24', 376], ['ShNQ 2.04.15-23', 107]]) {
      const d = findDoc(doc), nums = new Set(Object.keys(d.clauses).filter(k => /^\d+$/.test(k)).map(Number));
      expect(Math.max(...nums), doc).toBe(max);
      expect([...Array(max).keys()].every(i => nums.has(i + 1)), doc).toBe(true);
    }
    const r = lookup('SHNQ 2.03.10-24', '65');
    expect(r.text).toContain('камида 1,2 m');
    expect(r.amend[0]).toContain('01/2-10');
    expect(lookup('ShNQ 2.03.10-24', '353¹').found).toBe(true);
    expect(lookup('ShNQ 2.03.10-24', '7-ilova').found).toBe(true);
    expect(lookup('ShNQ 2.04.15-23', '93').text).toContain('Кйўқ');
    expect(lookup('ShNQ 2.04.15-23', '2-ilova').text).toContain('1 684');
  });
  it('24.12: nuqtali raqamlash — QMQ 2.01.03-19, ShNQ 2.01.02-04; ShNQ 2.01.06-25 uzluksiz', () => {
    expect(lookup('QMQ 2.01.03-19', '3.7.2-band').text).toContain('3.1-жадвалда келтирилган ўлчамлардан ошмаслиги керак');
    const t = lookup('QMQ 2.01.03-19', '3.1-jadval');
    expect(t.clause).toBe('3.1-jadval (3.1.1-band)');
    expect(t.text).toMatch(/80\(20\)\s+65\(16\)\s+50\(12\)\s+12\(3\)\s+9\(2\)/);
    expect(t.text).toContain('ҳал қилувчиси қаватлар сони');   // 9-izoh kesilib qolmagan
    expect(lookup('ShNQ 2.01.02-04', '6.16').found).toBe(true);
    expect(lookup('ShNQ 2.01.02-04', '6.191')).toMatchObject({ found: false, reason: 'not_in_library' });   // 01/2-11 matni qoʻshilmagan
    const nums = Object.keys(findDoc('ShNQ 2.01.06-25').clauses).map(Number);
    expect(Math.max(...nums)).toBe(nums.length); expect(nums.length).toBe(558);
    expect(lookup('ShNQ 2.01.06-25', '5-jadval').text).toContain('BBS = 1');
  });
  it('band yozuvini ajratish', () => {
    expect(parseClause('86')).toMatchObject({ kind: 'clause', key: '86' });
    expect(parseClause('jadval 5')).toEqual({ kind: 'table', key: '5' });
    expect(loadLib().length).toBeGreaterThanOrEqual(4);
  });
});
