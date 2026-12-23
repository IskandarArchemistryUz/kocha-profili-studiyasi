import { describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { createContext, runInContext } from 'node:vm';
// @ts-ignore
import { fileURLToPath } from 'node:url';

/** Binokor tarjimoni (public/binokor/til.js): sahifa kodi doim oʻzbekcha matn chiqaradi, ruscha va inglizchasi ekranga chiqish paytida
    oʻzbekcha matn boʻyicha lugʻatdan olinadi. Lugʻat kalitida son oʻrnida #, ichidagi nom oʻrnida {}. */
const manba = readFileSync(fileURLToPath(new URL('../../public/binokor/til.js', import.meta.url)), 'utf8') as string;
function och(lugat: Record<string, [string, string]>, til: string, { tillar = ['en-US'], saqlangan = til as string | null } = {}) {
  const c: any = createContext({ localStorage: { getItem: (k: string) => k === 'mr-lang' ? saqlangan : null }, navigator: { languages: tillar }, BINOKOR_LUGAT: lugat });
  c.window = c; runInContext(manba + '\n;globalThis.TIL = TIL;', c); return c.TIL as { til: string; t: (s: string) => string; html: (s: string) => string; tayyor: (s: string) => string; yoqlar: Set<string> };
}
const L: Record<string, [string, string]> = {
  'Deraza': ['Window', 'Окно'], 'Balkon': ['Balcony', 'Балкон'], 'PVX rom': ['PVC frame', 'ПВХ рама'], 'Qadami # mm': ['# mm pitch', 'Шаг # мм'], 'Koʻcha': ['Street', 'Улица'],
  '{} qoʻyildi': ['{} applied', '{}: применено'], '# ta': ['#', '# шт.'], '#-qavat': ['Floor #', '# этаж'], '{} dan {} gacha': ['{} to {}', 'от {} до {}'], '# tadan # tasi': ['#2 of #1', '#2 из #1'],
  'Tashqi qatlam': ['Outer layer', 'Наружный слой'], 'Issiq saqlaydi': ['Keeps heat', 'Держит тепло'], '3D koʻrinish': ['3D view', '3D-вид'], 'Kengligi': ['Width', 'Ширина'], 'kengligi # m': ['# m wide', 'шириной # м'],
};

describe('Binokor tarjimoni', () => {
  it('oʻzbekchada matnga tegilmaydi', () => { const T = och(L, 'uz'); expect(T.til).toBe('uz'); for (const s of ['Deraza', 'Qadami 1,2 mm', 'notanish gap']) expect(T.t(s)).toBe(s); expect(T.yoqlar.size).toBe(0); });
  it('til saqlangan tanlovdan, boʻlmasa brauzerdan olinadi; Binokorda bor til boʻlmasa, yaqini', () => {
    for (const [s, B, k] of [['ru', ['en-US'], 'ru'], ['uz', ['ru-RU'], 'uz'], [null, ['uz-UZ', 'ru'], 'uz'], [null, ['ru-RU'], 'ru'], [null, ['ky-KG'], 'ru'], [null, ['ja-JP'], 'en'], [null, ['de-DE', 'ru-RU'], 'ru'], ['kk', ['en'], 'ru'], ['fr', ['ru'], 'en'], ['tr', ['ru'], 'en']] as const)
      expect(och(L, '', { saqlangan: s as string | null, tillar: [...B] }).til, `${s} ${B}`).toBe(k);
  });
  it('matn lugʻatdan olinadi, chetidagi boʻshliq va oxiridagi belgi saqlanadi', () => {
    const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Deraza')).toBe('Window'); expect(R.t('Deraza')).toBe('Окно'); expect(E.t('  Deraza: ')).toBe('  Window: '); expect(R.t('Deraza.')).toBe('Окно.'); expect(E.t('«Deraza»')).toBe('«Window»');
  });
  it('bosh harf manbadagidek boʻladi, qisqartma kichraytirilmaydi', () => { const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('deraza')).toBe('window'); expect(R.t('balkon')).toBe('балкон'); expect(E.t('Kengligi 3 m')).toBe('3 m wide'); expect(R.t('Kengligi 3 m')).toBe('Шириной 3 м'); expect(R.t('pVX rom')).toBe('ПВХ рама'); });
  it('son qanday boʻlsa ham bitta kalit; inglizchada oʻnli vergul nuqta boʻladi', () => {
    const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Qadami 600 mm')).toBe('600 mm pitch'); expect(E.t('Qadami 1,5 mm')).toBe('1.5 mm pitch'); expect(R.t('Qadami 1,5 mm')).toBe('Шаг 1,5 мм'); expect(R.t('Qadami −1,5 mm')).toBe('Шаг −1,5 мм'); expect(E.t('Qadami 12\u00a0345,6 mm')).toBe('12\u00a0345.6 mm pitch');
  });
  it('meʼyor raqami va sana oʻzgarmaydi, chiziqcha sonlarni ajratadi', () => {
    const E = och({ 'ShNQ #-#, #-band': ['ShNQ #-#, clause #', 'ШНК #-#, п. #'], '#–# mm': ['#–# mm', '#–# мм'], '#D': ['#D', '#D'], '# m': ['# m', '# м'] }, 'en');
    expect(E.t('ShNQ 2.01.04-25, 54-band')).toBe('ShNQ 2.01.04-25, clause 54'); expect(E.t('13–20 mm')).toBe('13–20 mm'); expect(E.t('3D')).toBe('3D'); expect(E.t('−1,5 m')).toBe('−1.5 m'); expect(E.t('23.12.2026')).toBe('23.12.2026');
  });
  it('sonli matnning aynan oʻzi lugʻatda boʻlsa, oʻsha olinadi', () => { expect(och(L, 'ru').t('3D koʻrinish')).toBe('3D-вид'); });
  it('tarjimada sonlar oʻrni almashishi mumkin', () => { expect(och(L, 'en').t('15 tadan 3 tasi')).toBe('3 of 15'); });
  it('ichidagi nom alohida tarjima qilinadi', () => { const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Deraza qoʻyildi')).toBe('Window applied'); expect(R.t('PVX rom qoʻyildi')).toBe('ПВХ рама: применено'); expect(R.t('2-qavat dan 5-qavat gacha')).toBe('от 2 этаж до 5 этаж'); });
  it('yigʻma matn gap, vergul va qavs boʻyicha boʻlinadi', () => {
    const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Tashqi qatlam. Issiq saqlaydi.')).toBe('Outer layer. Keeps heat.'); expect(R.t('Deraza, balkon')).toBe('Окно, балкон'); expect(E.t('Deraza (Qadami 1,2 mm)')).toBe('Window (1.2 mm pitch)'); expect(R.t('Deraza: 4 ta; Balkon: 2 ta')).toBe('Окно: 4 шт.; Балкон: 2 шт.');
  });
  it('faqat son va birlikdan iborat matn lugʻatsiz oʻtadi', () => {
    const E = och({}, 'en'), R = och({}, 'ru'); expect(E.t('3,0 m')).toBe('3.0 m'); expect(E.t('90 sm')).toBe('90 cm'); expect(R.t('3,0 m')).toBe('3,0 м'); expect(R.t('1\u00a0250 m²')).toBe('1\u00a0250 м²'); expect(R.t('600 × 900 mm')).toBe('600 × 900 мм'); expect(R.t('+3,000')).toBe('+3,000'); expect(E.t('+3,000')).toBe('+3.000'); expect(R.t('1:50')).toBe('1:50'); expect(R.t('A–B')).toBe('A–B');
    expect([...E.yoqlar, ...R.yoqlar]).toEqual([]);
  });
  it('uzilmas boʻshliq va yumshoq chiziqcha qidirishga xalal bermaydi', () => { const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Qadami 5\u00a0mm')).toBe('5\u00a0mm pitch'); expect(R.t('Kengligi 3\u00a0m')).toBe('Шириной 3\u00a0м'); expect(E.t('Bal\u00adkon')).toBe('Balcony'); });
  it('tarjima qilingan matn qayta kelsa oʻzgarmaydi va «topilmadi» roʻyxatiga tushmaydi', () => {
    const E = och(L, 'en'); expect(E.t(E.t('Deraza, balkon'))).toBe('Window, balcony'); expect(E.t(E.tayyor('Outer la…'))).toBe('Outer la…'); expect(E.t('Outer')).toBe('Outer'); expect([...E.yoqlar]).toEqual(['Outer']);
  });
  it('tarjimasi yoʻq matn oʻzbekcha qoladi va roʻyxatga tushadi', () => { const E = och(L, 'en'); expect(E.t('Deraza, nomaʼlum narsa')).toBe('Window, nomaʼlum narsa'); expect([...E.yoqlar]).toEqual(['nomaʼlum narsa']); });
  it('belgilangan matn (varaq, PDF) ichidagi yozuvlar ham tarjima qilinadi, oʻzi buzilmaydi', () => {
    const R = och(L, 'ru'); expect(R.html('<text x="1">Deraza</text><text data-notr="">Deraza</text><g aria-label="Balkon"><tspan>Qadami 5 mm</tspan></g>')).toBe('<text x="1">Окно</text><text data-notr="">Deraza</text><g aria-label="Балкон"><tspan>Шаг 5 мм</tspan></g>');
    expect(och({ 'A & B': ['A & C', 'А & Б'] }, 'ru').html('<b>A &amp; B</b>')).toBe('<b>А &amp; Б</b>');
  });
});

/** Fasad tizimi yozuvlari (public/binokor/fasad-lugat.js) uning oʻz sinov roʻyxati bilan: haqiqiy matn, inglizchasi, ruschasi */
describe('Fasad tizimi lugʻati', () => {
  const ol = (yol: string): string => readFileSync(fileURLToPath(new URL(yol, import.meta.url)), 'utf8');
  it('roʻyxatdagi har matn ikki tilda ham aynan kutilgandek chiqadi', () => {
    const c: any = {}; runInContext(ol('../../public/binokor/fasad-lugat.js'), createContext({ window: c })); const L = c.BINOKOR_LUGAT_FASAD, S: [string, string, string][] = JSON.parse(ol('./binokor/fasad-lugat-sinov.json'));
    expect(Object.keys(L).length).toBeGreaterThan(700); expect(S.length).toBeGreaterThan(700);
    const E = och(L, 'en'), R = och(L, 'ru'); expect(S.filter(([u, e, r]) => E.t(u) !== e || R.t(u) !== r).map(([u, e, r]) => [u, E.t(u) === e ? '' : E.t(u), R.t(u) === r ? '' : R.t(u)])).toEqual([]);
    expect([...E.yoqlar, ...R.yoqlar]).toEqual([]);
  });
});
