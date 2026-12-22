/** Tarjima lugʻatlari «bitta kalit — bitta qator» (26.11.2026): parallel PR lar toʻqnashmasligi uchun. Buzilsa: cd mr && node scripts/i18n-format.mjs */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
// @ts-ignore
import { format, FILES } from '../../scripts/i18n-format.mjs';

describe('tarjima lugʻatlari formati', () => {
  for (const f of FILES as string[]) it(`${f} — bitta kalit, bitta qator (tuzatish: cd mr && node scripts/i18n-format.mjs)`, () => {
    const raw = fs.readFileSync(`src/i18n/${f}`, 'utf8');
    expect(raw === format(f, JSON.parse(raw))).toBe(true);
  });
  // 22.12.2026: 26 kalit «strings» dan tashqarida turardi. Sayt faqat «strings» ni oʻqiydi, shuning uchun ular 9 tilda oʻzbekcha chiqardi
  it('strings.json: «strings» dan tashqarida qolgan kalit ichkariga koʻchadi, ichkarida bor tarjima oʻzgarmaydi', () => {
    const d = { _meta: { v: 1 }, 'Ochiq kvartal': ['', 'Open block', 'Открытый квартал'], Bor: ['', 'yangi', 'yangi'], strings: { Bor: ['', 'eski', 'eski'] } };
    expect(JSON.parse(format('strings.json', d))).toEqual({ _meta: { v: 1 }, strings: { Bor: ['', 'eski', 'eski'], 'Ochiq kvartal': ['', 'Open block', 'Открытый квартал'] } });
  });
});
