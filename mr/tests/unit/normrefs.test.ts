/** 11.12 (albom tekshiruvi 6): meʼyor havolalari va talqin izohlari — 10 til namunalari (strings.json dagi haqiqiy tarjimalar). */
import { describe, it, expect } from 'vitest';
import { stripRefs, stripNormRefs } from '../../src/core/normrefs';

describe('meʼyor havolalari (albom)', () => {
  it('qavs ichidagi havola — olib tashlanadi, qolgan maʼlumot qoladi', () => {
    const cases: [string, string][] = [
      ['Дворовые площадки (табл. 4)', 'Дворовые площадки'],
      ['Hovli maydonchalari (4-jadval)', 'Hovli maydonchalari'],
      ['Courtyard facilities (table 4)', 'Courtyard facilities'],
      ['Площадки и дорожки (п. 87, ≤ 30 %)', 'Площадки и дорожки (≤ 30 %)'],
      ['Проезжая часть и тротуар (пп. 666, 669)', 'Проезжая часть и тротуар'],
      ['Haydov qismi va trotuar (666, 669-band)', 'Haydov qismi va trotuar'],
      ['Место подъезда: 5–8 м от стены (п. 675)', 'Место подъезда: 5–8 м от стены'],
      ['H ≥ 28 м — с обеих длинных сторон (п. 666; дворовый проезд) (8)', 'H ≥ 28 м — с обеих длинных сторон (дворовый проезд) (8)'],
      ['Существующие — ближе 5 м к зданию (табл. 35) (0)', 'Существующие — ближе 5 м к зданию (0)'],
      ['Потребность (табл. 29), м/м', 'Потребность, м/м'],
      ['Demand (Table 29), spaces', 'Demand, spaces'],
      ['Сұраныс (29-кесте), орын', 'Сұраныс, орын'],
      ['Tələb (29-cu cədvəl), yer', 'Tələb, yer'],
      ['Besoin (tableau 29), places', 'Besoin, places'],
      ['Demanda (tabla 29), plazas', 'Demanda, plazas'],
      ['Procura (tabela 29), lugares', 'Procura, lugares'],
      ['Talep (Tablo 29), yer', 'Talep, yer'],
      ['Из них на кровле стилобата 120 м² (п. 92)', 'Из них на кровле стилобата 120 м²'],
      ['Dont sur la toiture du socle : 120 m² (art. 92)', 'Dont sur la toiture du socle : 120 m²'],
      ['Bunun podyum çatısındaki kısmı 120 m² (madde 92)', 'Bunun podyum çatısındaki kısmı 120 m²'],
      ['Das quais na cobertura do embasamento: 120 m² (item 92)', 'Das quais na cobertura do embasamento: 120 m²'],
      ['Оның ішінде стилобат шатырында 120 м² (92-тармақ)', 'Оның ішінде стилобат шатырында 120 м²'],
      ['Bunlardan stilobat damında 120 m² (92-ci bənd)', 'Bunlardan stilobat damında 120 m²'],
    ];
    for (const [a, b] of cases) expect(stripRefs(a)).toBe(b);
  });
  it('talqin izohi — har doim olib tashlanadi; havola yoqilgan boʻlsa havola qoladi', () => {
    expect(stripRefs('300 м от стоянки (п. 417; ТОЛКОВАНИЕ — ко всем стоянкам)')).toBe('300 м от стоянки');
    expect(stripRefs('300 м от стоянки (п. 417; ТОЛКОВАНИЕ — ко всем стоянкам)', true)).toBe('300 м от стоянки (п. 417)');
    expect(stripRefs('Avtoturargohdan 300 m (417-band; TALQIN — barcha avtoturargohlarga)', true)).toBe('Avtoturargohdan 300 m (417-band)');
    expect(stripRefs('300 m from parking (cl. 417; INTERPRETATION — applied to all parking)')).toBe('300 m from parking');
    expect(stripRefs('Stilobat tomi: maysa va maydonchalar (hisobga kiritildi, TALQIN)', true)).toBe('Stilobat tomi: maysa va maydonchalar (hisobga kiritildi)');
    expect(stripRefs('Дворовые площадки (табл. 4)', true)).toBe('Дворовые площадки (табл. 4)');
  });
  it('faqat havoladan iborat katak — boʻshaydi; oddiy qavslar va sonlar tegilmaydi', () => {
    expect(stripRefs('табл. 35')).toBe(''); expect(stripRefs('35-jadval')).toBe(''); expect(stripRefs('ШНК табл. 35')).toBe('');
    expect(stripRefs('табл. 35', true)).toBe('табл. 35');
    for (const s of ['Жильё — в радиусе (0 %)', 'Новые посадки (209)', 'D-1 · Многоэтажная жилая', '1 220 мест', 'Пешеходное расстояние 150–300 м', 'Jamoat transporti bekati (radius 400 m)', 'Yoʻlak eni (1,5 m)', 'Daraxt (d 12,5 sm; 3 ta)', 'Здание 1 · этажи 2–7', 'Риск подтопления (HAND)', 'ShNQ 2.07.01-23'])
      expect(stripRefs(s)).toBe(s);
  });
  it('moratoriy — har doim olib tashlanadi', () => {
    expect(stripRefs('Существующие — сохраняются, проект меняется (мораторий) (3)', true)).toBe('Существующие — сохраняются, проект меняется (3)');
    expect(stripRefs('мораторий', true)).toBe(''); expect(stripRefs('moratoriy')).toBe('');
  });
  it('SVG: data-notr matni (loyiha nomi) tegilmaydi', () => {
    const svg = '<g><text data-notr="1">Rohat (п. 5)</text><text x="1">Дворовые площадки (табл. 4)</text><text>табл. 35</text></g>';
    expect(stripNormRefs(svg)).toBe('<g><text data-notr="1">Rohat (п. 5)</text><text x="1">Дворовые площадки</text><text></text></g>');
  });
});
