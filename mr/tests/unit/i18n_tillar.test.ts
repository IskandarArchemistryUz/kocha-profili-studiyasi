import { describe, it, expect, beforeAll } from 'vitest';
// @ts-ignore — node modullari (faqat test)
import { readFileSync } from 'fs';

/** 10 til: yangi 7 til lugʻati strings.json dagi har kalitni qamraydi, ${…} joy egalari aynan saqlangan */
const EXT = ['es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'] as const;
const S = JSON.parse(readFileSync(new URL('../../src/i18n/strings.json', import.meta.url), 'utf8')).strings as Record<string, [string, string, string]>;
const PH = (s: string) => (s.match(/\$\{[^}]*\}/g) ?? []).sort();

describe('yangi tillar lugʻati', () => {
  for (const l of EXT) {
    it(`${l}: barcha kalitlar, boʻsh emas, joy egalari mos`, () => {
      const D = JSON.parse(readFileSync(new URL(`../../src/i18n/lang/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
      const miss = Object.keys(S).filter(k => !(k in D) || !String(D[k]).trim());
      expect(miss.slice(0, 5), `${l}: yetishmaydi ${miss.length}`).toEqual([]);
      const bad = Object.keys(S).filter(k => { const ref = S[k][1] || k; return JSON.stringify(PH(ref)) !== JSON.stringify(PH(D[k])); });
      expect(bad.slice(0, 5), `${l}: joy egasi farqi ${bad.length}`).toEqual([]);
    });
  }
});

/** Tarjima oʻrniga inglizcha matn qolmaydi (22.12.2026: har tilda 50 tadan edi). Kirill yozuvida ≥ 2, lotin yozuvida ≥ 4 inglizcha soʻz; manba (©) va mahsulot nomi bundan mustasno */
it('yetti tilda tarjima oʻrniga inglizcha matn qolmagan', () => {
  const soz = (s: string) => (s.replace(/\$\{[^}]*\}/g, '').replace(/\S+@\S+/g, '').match(/[A-Za-z]{3,}/g) ?? []).length;
  for (const l of EXT) {
    const D = JSON.parse(readFileSync(new URL(`../../src/i18n/lang/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>, eng = l === 'uk' || l === 'kk' ? 2 : 4;
    const ingliz = Object.keys(S).filter(k => D[k] === S[k][1] && D[k] !== k && !/^©|Archemistry Lab/.test(D[k]) && soz(D[k]) >= eng);
    expect(ingliz.slice(0, 5), `${l}: inglizcha ${ingliz.length}`).toEqual([]);
  }
});

describe('tr() yangi tilda', () => {
  let I: typeof import('../../src/i18n');
  beforeAll(async () => { (globalThis as any).document = { documentElement: {} }; I = await import('../../src/i18n'); });
  it('es: tayyor kalit, birlik va brend', async () => {
    await I.setLang('es');
    expect(I.getLang()).toBe('es');
    expect(I.tr('Oldingi')).not.toBe('Oldingi');
    expect(I.tr('12 kishi/ga')).toContain('hab./ha');
    expect(I.tr('84-band')).toBe('apdo. 84');
    expect(I.tr('15-band, 1-xatboshi')).toBe('cl. 15, párr. 1');
    expect(I.brand('Koʻchasoz')).toBe('Diseñador de calles');
  });
  it('kk: kirill birliklar va norma kodi', async () => {
    await I.setLang('kk');
    expect(I.tr('5-jadval')).toBe('5-кесте');
    expect(I.tr('Toshkent tumani')).toContain('ауданы');
    await I.setLang('ru');
    expect(I.tr('Toshkent tumani')).toBe('Ташкентский район');
    await I.setLang('tr');
    expect(I.tr('Toshkent tumani')).toBe('Taşkent ilçesi');
    await I.setLang('en');
  });
  it('22.12: tipologiya, Render va suv yorliqlari boshqa tilda oʻzbekcha qolmaydi', async () => {
    for (const l of ['en', 'ru', ...EXT] as const) {
      await I.setLang(l);
      for (const k of ['Ochiq kvartal', 'Siniq lamel', 'Kamera burchagi', 'Usti yopiq']) expect(I.tr(k), `${l}: ${k}`).not.toBe(k);
    }
    await I.setLang('en');
  });
  it('37-varaq kichik sarlavhasi yetti tilda tarjima qilinadi', async () => {
    const key = 'tipik qavat · kvartiralar xonalar soni boʻyicha';
    const expected = {
      es: 'planta tipo · viviendas por número de habitaciones', pt: 'pavimento-tipo · apartamentos por número de quartos', fr: 'étage type · logements par nombre de pièces', az: 'tipik mərtəbə · mənzillər otaq sayına görə', uk: 'типовий поверх · квартири за кількістю кімнат', tr: 'tipik kat · daireler oda sayısına göre', kk: 'үлгілік қабат · пәтерлер бөлме саны бойынша',
    } as const;
    for (const [lang, value] of Object.entries(expected)) { await I.setLang(lang as keyof typeof expected); expect(I.tr(key)).toBe(value); }
    await I.setLang('en');
  });
});
