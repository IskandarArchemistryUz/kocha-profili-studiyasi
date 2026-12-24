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
  c.window = c; runInContext(manba + '\n;globalThis.TIL = TIL;', c); return c.TIL as { til: string; t: (s: string) => string; html: (s: string) => string; tayyor: (s: string) => string; kalit: (s: string) => string; bogin: (s: string) => string; yoqlar: Set<string> };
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
    const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Deraza')).toBe('Window'); expect(R.t('Deraza')).toBe('Окно'); expect(E.t('  Deraza: ')).toBe('  Window: '); expect(R.t('Deraza.')).toBe('Окно.'); expect(E.t('«Deraza»')).toBe('“Window”'); expect(R.t('«Deraza»')).toBe('«Окно»');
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
  it('boʻlingan matnda bir necha gap bitta kalit boʻlsa, oʻsha kalit olinadi', () => {
    const E = och({ ...L, 'Paxta yelimlanadi, ustiga suvoq beriladi. Eng arzon yechim': ['Wool is glued and rendered. The cheapest option', 'Вату клеят и штукатурят. Самый дешёвый вариант'], 'Zich, yengil': ['Dense yet light', 'Плотный и лёгкий'] }, 'en');
    expect(E.t('Paxta yelimlanadi, ustiga suvoq beriladi. Eng arzon yechim. Qadami 5 mm.')).toBe('Wool is glued and rendered. The cheapest option. 5 mm pitch.');
    expect(E.t('Deraza. Paxta yelimlanadi, ustiga suvoq beriladi. Eng arzon yechim.')).toBe('Window. Wool is glued and rendered. The cheapest option.'); expect(E.t('Deraza, zich, yengil, balkon')).toBe('Window, dense yet light, balcony'); expect([...E.yoqlar]).toEqual([]);
  });
  it('qolipdagi nom gap chegarasidan oʻtmaydi va ikki nuqta bilan tugamaydi', () => {
    const R = och({ ...L, 'Balkon qoʻyildi': ['Balcony added', 'Балкон добавлен'], 'qoʻyildi': ['added', 'добавлено'] }, 'ru'); expect(R.t('Deraza. PVX rom qoʻyildi')).toBe('Окно. ПВХ рама: применено'); expect(R.t('Deraza: qoʻyildi')).toBe('Окно: добавлено');
  });
  it('qavs ichidagi vergul gapni boʻlmaydi', () => {
    const E = och({ ...L, 'ShNQ #-#, #-band': ['ShNQ #-#, clause #', 'ШНК #-#, п. #'], 'Baland': ['Tall', 'Высокая'] }, 'en'); expect(E.t('Deraza, balkon (ShNQ 2.08.01-24, 38-band)')).toBe('Window, balcony (ShNQ 2.08.01-24, clause 38)'); expect(E.t('Deraza (Baland), balkon (Baland)')).toBe('Window (Tall), balcony (Tall)');
  });
  it('nom va yonidagi son uchun alohida kalit kerak emas', () => {
    const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('balkon 1,2 m')).toBe('balcony 1.2 m'); expect(R.t('Deraza, balkon 12,5 → 12,3 m²')).toBe('Окно, балкон 12,5 → 12,3 м²'); expect(E.t('Balkon 38 % → 36 %')).toBe('Balcony 38 % → 36 %');
    expect(E.t('Deraza PVX rom')).toBe('Deraza PVX rom'); expect(E.t('begona 3 m')).toBe('begona 3 m'); expect([...E.yoqlar]).toEqual(['Deraza PVX rom', 'begona 3 m']);
  });
  it('«→» bilan yozilgan oʻzgarishning ikki tomoni alohida tarjima qilinadi', () => { expect(och(L, 'ru').t('Deraza → balkon')).toBe('Окно → балкон'); });
  it('faqat son va birlikdan iborat matn lugʻatsiz oʻtadi', () => {
    const E = och({}, 'en'), R = och({}, 'ru'); expect(E.t('3,0 m')).toBe('3.0 m'); expect(E.t('90 sm')).toBe('90 cm'); expect(R.t('3,0 m')).toBe('3,0 м'); expect(R.t('1\u00a0250 m²')).toBe('1\u00a0250 м²'); expect(R.t('600 × 900 mm')).toBe('600 × 900 мм'); expect(R.t('+3,000')).toBe('+3,000'); expect(E.t('+3,000')).toBe('+3.000'); expect(R.t('1:50')).toBe('1:50'); expect(R.t('A–B')).toBe('A–B');
    expect([...E.yoqlar, ...R.yoqlar]).toEqual([]);
  });
  it('uzilmas boʻshliq va yumshoq chiziqcha qidirishga xalal bermaydi', () => { const E = och(L, 'en'), R = och(L, 'ru'); expect(E.t('Qadami 5\u00a0mm')).toBe('5\u00a0mm pitch'); expect(R.t('Kengligi 3\u00a0m')).toBe('Шириной 3\u00a0м'); expect(E.t('Bal\u00adkon')).toBe('Balcony'); });
  it('tarjima qilingan matn qayta kelsa oʻzgarmaydi va «topilmadi» roʻyxatiga tushmaydi', () => {
    const E = och(L, 'en'); expect(E.t(E.t('Deraza, balkon'))).toBe('Window, balcony'); expect(E.t(E.tayyor('Outer la…'))).toBe('Outer la…'); expect(E.t('Outer')).toBe('Outer'); expect([...E.yoqlar]).toEqual(['Outer']);
  });
  it('tarjimaga keyin uzilmas boʻshliq qoʻyilsa ham u tayyor hisoblanadi', () => { const E = och(L, 'en'); expect(E.t('Qadami 5 mm')).toBe('5 mm pitch'); expect(E.t('5\u00a0mm pitch')).toBe('5\u00a0mm pitch'); expect([...E.yoqlar]).toEqual([]); });
  it('tarjima qilingan boʻlaklardan qayta yigʻilgan matn oʻzgarmaydi', () => {
    const E = och(L, 'en'); const a = E.t('Kengligi'), b = E.t('1 dan 4 gacha'); expect(E.t(`${a}: ${b}`)).toBe('Width: 1 to 4'); expect(E.t(`«${E.tayyor('sink')}» qoʻyildi`)).toBe('“sink” applied'); expect([...E.yoqlar]).toEqual([]);
  });
  it('tarjimasiz qolgan matn tayyor tarjima deb hisoblanmaydi', () => { // u keyin boshqa matn ichida kelsa, toʻgʻri qolip oʻrniga tarjimasiz boʻlak tanlanib qolardi
    const E = och({ ...L, '{} surildi': ['{} moved', '{}: сдвинуто'], '# sm chapga surildi': ['moved # cm left', 'сдвинуто влево на # см'] }, 'en'); expect(E.t('5 sm chapga')).toBe('5 sm chapga'); expect(E.t('Deraza: 5 sm chapga surildi')).toBe('Window: moved 5 cm left');
  });
  it('son bilan boshlangan boʻlak gap oʻrtasida kichik harf bilan yoziladi', () => {
    const E = och({ ...L, '#-oraliq': ['Bay #', 'Пролёт #'] }, 'en'), R = och({ '#-qavat': ['Floor #', '#-й этаж'], '#-oraliq': ['Bay #', 'Пролёт #'], 'Devor': ['Wall', 'Стена'], 'Uslub': ['Style', 'Стиль'] }, 'ru');
    expect(R.t('1-qavat, 3-oraliq: devor')).toBe('1-й этаж, пролёт 3: стена'); expect(E.t('Deraza, 2-qavat, 3-oraliq')).toBe('Window, floor 2, bay 3'); expect(R.t('Devor. 3-oraliq')).toBe('Стена. Пролёт 3'); expect(R.t('3-oraliq')).toBe('Пролёт 3');
  });
  it('qavatlar roʻyxati («2, 5–9-qavat») bitta nom: oxirgisi «va» bilan ulanadi, gap boshida bosh harf', () => {
    const N: Record<string, [string, string]> = { ...L, '#-oraliq': ['Bay #', 'Пролёт #'], '#…-qavat': ['Floors #…', '#-й… этажи'], '#…-oraliq': ['Bays #…', 'Пролёты #…'], '#…-qavat rejasi': ['Floors #… plan', 'План #-го… этажей'], '{}: {} surildi': ['{}: {k} moved', '{}: {k}, сдвинуто'], '{}, {}: {} tor': ['{}, {}: {k} is narrow', '{}, {}: {k}, узко'], 'Kesim #–#': ['Section #–#', 'Разрез #–#'] };
    const E = och(N, 'en'), R = och(N, 'ru');
    for (const [s, e, r] of [['5–9-qavat', 'Floors 5–9', '5–9-й этажи'], ['2, 3-qavat', 'Floors 2 and 3', '2-й и 3-й этажи'], ['2, 5–9-qavat', 'Floors 2 and 5–9', '2-й и 5–9-й этажи'], ['1, 3, 5–9, 12-qavat', 'Floors 1, 3, 5–9 and 12', '1-й, 3-й, 5–9-й и 12-й этажи'],
      ['3-qavat', 'Floor 3', '3 этаж'], ['Deraza, 2, 5–9-qavat', 'Window, floors 2 and 5–9', 'Окно, 2-й и 5–9-й этажи'], ['2, 5–9-qavat, 1, 3-oraliq: deraza surildi', 'Floors 2 and 5–9, bays 1 and 3: window moved', '2-й и 5–9-й этажи, пролёты 1 и 3: окно, сдвинуто'],
      ['2, 5–9-qavat, balkon: deraza tor', 'Floors 2 and 5–9, balcony: window is narrow', '2-й и 5–9-й этажи, балкон: окно, узко'], ['2, 5–9-qavat rejasi', 'Floors 2 and 5–9 plan', 'План 2-го и 5–9-го этажей'], ['Balkon (1–4-qavat)', 'Balcony (floors 1–4)', 'Балкон (1–4-й этажи)'], ['Kesim 1–1', 'Section 1–1', 'Разрез 1–1']] as const) {
      expect(E.t(s)).toBe(e); expect(R.t(s)).toBe(r);
    }
    expect([...E.yoqlar, ...R.yoqlar]).toEqual([]);
  });
  it('uzun ruscha soʻz boʻgʻin orasidan boʻlinadi, qisqasi va inglizchasi oʻzgarmaydi', () => {
    const R = och(L, 'ru'), E = och(L, 'en'), k = (x: string) => R.bogin(x).replace(/\u00ad/g, '-');
    expect(k('Четырёхскатная')).toBe('Че-ты-рёх-скат-ная'); expect(k('Стеклофибробетон')).toBe('Стек-ло-фиб-ро-бе-тон'); expect(k('Горизонтальная лента')).toBe('Го-ри-зон-таль-ная лента'); expect(k('Окно')).toBe('Окно');
    expect(k('Двустворчатое')).toBe('Дву-створ-ча-тое'); expect(k('Односкатная')).toBe('Од-но-скат-ная');
    expect(E.bogin('Checkerboard')).toBe('Checkerboard'); expect(R.kalit(R.bogin(R.t('Balandligi')))).toBe(R.kalit('Balandligi'));
  });
  it('kalit: oʻzbekcha yozuv ham, uning ekrandagi tarjimasi ham bitta kalit beradi', () => {
    const E = och(L, 'en'), U = och(L, 'uz'); expect(E.kalit('Balkon')).toBe(E.kalit(E.t('Balkon'))); expect(E.kalit(' Qadami 5 mm ')).toBe(E.kalit('5\u00a0mm pitch')); expect(E.kalit('Balkon')).not.toBe(E.kalit('Deraza')); expect(U.kalit('Bal\u00adkon\u00a02')).toBe('Balkon 2');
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
  it('qavat va oraliqlar roʻyxati lugʻatda #… bilan yozilgan: «#–#-qavat» yoki «#, #-qavat» kaliti hech qachon topilmaydi', () => {
    const K = ['fasad-lugat', 'lugat'].flatMap(f => [...ol(`../../public/binokor/${f}.js`).matchAll(/^\s*"([^"\n]+)":\[/gm)].map(m => m[1])); expect(K.length).toBeGreaterThan(2500);
    expect(K.filter(k => /#(?:–|, )#-(?:qavat|oraliq)(?:lar)?(?!\p{L})/u.test(k))).toEqual([]);
  });
});
