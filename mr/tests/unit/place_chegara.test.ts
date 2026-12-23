/**
 * Joy mamlakati davlat chegarasi boʻyicha (egasi, 22.12.2026: «butun Ukraina» — 8 ta qabul testining ikkinchisi).
 * Avval mamlakat vaqt mintaqasidan olinardi: Ukrainaning 1 651 punktidan 395 tasida (Qrim, Sevastopol, chegara yaqini) DBN,
 * Oʻzbekistonda Shumanay va Shohimardonda ShNQ tanlanmasdi. Roʻyxat manbasi: tests/fixtures/chegara/punktlar.json.
 */
import { describe, it, expect } from 'vitest';
import ct from 'countries-and-timezones';
import { placeOf } from '../../src/core/place';
import { suggestNorm } from '../../src/core/normctx';
import punktlar from '../fixtures/chegara/punktlar.json';

type P = [string, number, number];
const F = punktlar as unknown as { UA: P[]; UZ: P[]; qoshni: [string, ...P][] };
const at = (p: P) => placeOf(p[1], p[2]);

describe('Joy mamlakati — davlat chegarasi boʻyicha', () => {
  it('Ukrainaning 1 651 aholi punktining hammasida DBN tanlanadi', () => {
    expect(F.UA).toHaveLength(1651);
    expect(F.UA.filter(p => at(p).country !== 'UA' || suggestNorm([p[1], p[2]]) !== 'UA').map(p => p[0])).toEqual([]);
  });
  it('Oʻzbekistonning 190 aholi punktining hammasida ShNQ tanlanadi (Shumanay va Shohimardon ham)', () => {
    expect(F.UZ).toHaveLength(190);
    expect(F.UZ.filter(p => at(p).country !== 'UZ' || suggestNorm([p[1], p[2]]) !== 'UZ').map(p => p[0])).toEqual([]);
  });
  it('chegaraning narigi tomonidagi 586 punktda DBN ham, ShNQ ham tanlanmaydi', () => {
    expect(F.qoshni).toHaveLength(586);
    expect(F.qoshni.filter(([, ...p]) => suggestNorm([p[1], p[2]]) !== 'intl' || ['UA', 'UZ', null].includes(at(p).country)).map(q => `${q[0]} ${q[1]}`)).toEqual([]);
  });
  it('narigi tomonda mamlakat nomi — qoʻshni davlatniki', () => {
    const cc = (lng: number, lat: number) => placeOf(lng, lat).country;
    expect(cc(22.17614, 48.40906)).toBe('HU');   // Zaxon, Chopning roʻparasi
    expect(cc(23.88603, 47.93195)).toBe('RO');   // Sigetu-Marmatsiey, Solotvinoning roʻparasi
    expect(cc(27.79912, 48.43285)).toBe('MD');   // Otach, Mogilyov-Podilskiyning roʻparasi
    expect(cc(40.14723, 49.38451)).toBe('RU');   // Chertkovo, Milovening narigi yarmi
  });
  it('vaqt mintaqasi shu mamlakatniki (quyosh va soya soati shunga bogʻliq)', () => {
    const tzs = (L: P[]) => [...new Set(L.map(p => at(p).tz))].sort();
    expect(tzs(F.UA)).toEqual(['Europe/Kyiv', 'Europe/Simferopol']);
    expect(tzs(F.UZ)).toEqual(['Asia/Samarkand', 'Asia/Tashkent']);
    expect(F.qoshni.filter(([, ...p]) => { const q = at(p); return !ct.getTimezone(q.tz)?.countries.includes(q.country as never); }).map(q => q[1])).toEqual([]);
  });
  it('Oʻzbekiston ichidagi anklav (Sarvak, Tojikiston) — boshqa mamlakat; yaroqsiz koordinatada avvalgidek Toshkent', () => {
    expect(placeOf(70.613, 40.967).norms).toBe('intl');
    expect(placeOf(NaN, NaN)).toMatchObject({ tz: 'Asia/Tashkent', country: 'UZ' });
    expect(placeOf(10, 95)).toMatchObject({ tz: 'Asia/Tashkent', country: 'UZ' });
  });
  it('bitta 0,01° katakning ikki tomoni aralashmaydi: Milove (UA) va Chertkovo (RU) bir koʻcha bilan ajralgan', () => {
    expect(placeOf(40.1365, 49.38).norms).toBe('UA');
    expect(placeOf(40.1435, 49.38).norms).toBe('intl');
  });
});
