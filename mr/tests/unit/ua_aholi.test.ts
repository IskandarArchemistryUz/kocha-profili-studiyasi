/**
 * Ukraina: aholi hromada boʻyicha (egasi, 22.12.2026: «butun Ukraina» — 8 ta qabul testining beshinchisi).
 * Avval Ukraina loyihasida aholi paneli boʻsh edi, GHS-POP modeli esa Irpin hromadasida 2,5 marta kam chiqardi.
 * Sonlar va chegaralar: data/ua-hromada.json (tools/aholi/ua_hromada.py).
 */
import { describe, it, expect } from 'vitest';
import { HROM_SANA, loadHromada, moslash } from '../../src/core/uaaholi';
import { readPop, readCogWindow, GHS_POP_URL, type PopWin } from '../../src/joyshunos/population';
import { loadPop } from '../../src/bogshunos/load';
import { frame } from '../../src/core/geo';
import { cog } from '../fixtures/aholi/cog';
import irpin from '../fixtures/aholi/irpin.json';

const ix = await loadHromada(), IRPIN: [number, number] = [30.2506, 50.5218], file = await cog(irpin);
const server = (async (_u: string, init?: RequestInit) => {
  const m = /bytes=(\d+)-(\d+)/.exec(String((init?.headers as Record<string, string>)?.Range))!;
  return new Response(file.slice(+m[1], +m[2] + 1) as BodyInit, { status: 206 });
}) as unknown as typeof fetch;
/** Markazi shu hromada ichidagi kataklar yigʻindisi */
const yigindi = (w: PopWin, nom: string) => {
  let s = 0;
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) { const v = w.v[j * w.w + i]; if (v > 0 && ix.at(w.lon0 + (i + 0.5) * w.dx, w.lat0 - (j + 0.5) * w.dy)?.nom === nom) s += v; }
  return s;
};

describe('Ukraina hromadasi: aholi soni, sanasi va manbasi', () => {
  it('Irpin markazi — Ірпінська міська: 102 482 kishi (НСЗУ deklaratsiyalari, 06.11.2026), rasmiy son 73 162 (Держстат, 01.01.2022)', () => {
    expect(ix.at(...IRPIN)).toMatchObject({ nom: 'Ірпінська міська', vil: 'Київська область', n26: 102_482, n22: 73_162 });
    expect(HROM_SANA).toEqual({ n26: '06.11.2026', n22: '01.01.2022' });
  });
  it('har viloyatdan: Kiyev shahri, Odesa, Lviv, Ujgorod, Xarkiv; Slavutich — Chernihiv viloyati ichidagi Kiyev viloyati hromadasi', () => {
    const at = (x: number, y: number) => { const q = ix.at(x, y); return q && [q.nom, q.vil, q.n26]; };
    expect(at(30.5238, 50.4501)).toEqual(['місто Київ', '', 2_437_805]);
    expect(at(30.7326, 46.4775)).toEqual(['Одеська міська', 'Одеська область', 903_706]);
    expect(at(24.0316, 49.8429)).toEqual(['Львівська міська', 'Львівська область', 798_462]);
    expect(at(22.2946, 48.6231)).toEqual(['Ужгородська міська', 'Закарпатська область', 146_260]);
    expect(at(36.2304, 49.9935)).toEqual(['Харківська міська', 'Харківська область', 983_797]);
    expect(at(30.7570, 51.5220)).toEqual(['Славутицька міська', 'Київська область', 19_390]);
  });
  it('chegaraning narigi tomonida va Oʻzbekistonda — hech narsa', () => {
    expect(ix.at(22.7679, 49.7838)).toBeNull();   // Peremishl, Polsha
    expect(ix.at(69.2401, 41.2995)).toBeNull();
  });
});

describe('Aholi modeli (GHS-POP) hromada soniga moslanadi', () => {
  it('Irpin: moslanmagan model 2,4 martadan koʻp kam; moslangani 102 482 dan 5 % dan ortiq farq qilmaydi', async () => {
    const xom = await readCogWindow(GHS_POP_URL, IRPIN, 20_000, server), w = await readPop(IRPIN, 20_000, server);
    expect(102_482 / yigindi(xom, 'Ірпінська міська')).toBeGreaterThan(2.4);
    expect(Math.abs(yigindi(w, 'Ірпінська міська') / 102_482 - 1)).toBeLessThan(0.05);
    expect(w.hromada).toMatchObject({ nom: 'Ірпінська міська' }); expect(w.cite).toContain('НСЗУ, 06.11.2026');
  });
  it('har katak oʻz hromadasining nisbati bilan: Bucha tomoni Irpinniki bilan koʻpaytirilmaydi; boʻsh kataklar boʻsh qoladi', async () => {
    const xom = await readCogWindow(GHS_POP_URL, IRPIN, 20_000, server), w = moslash(xom, ix, IRPIN), n = (nom: string) => yigindi(w, nom) / yigindi(xom, nom);
    const ir = ix.at(...IRPIN)!, bu = ix.at(30.2130, 50.5490)!; expect(bu.nom).toBe('Бучанська міська');
    expect(n(ir.nom)).toBeCloseTo(ir.k, 3); expect(n(bu.nom)).toBeCloseTo(bu.k, 3); expect(bu.k).toBeLessThan(1.5);
    expect([...w.v].map(Number.isNaN)).toEqual([...xom.v].map(Number.isNaN));
  });
  it('Bogʻshunos ham shu songa moslangan aholini oladi va manbasini yozadi', async () => {
    const r = await loadPop(IRPIN, 1500, frame(IRPIN), server), xom = await readCogWindow(GHS_POP_URL, IRPIN, 1500, server);
    expect(r.pop.reduce((s, p) => s + p.n, 0) / xom.v.reduce((s, v) => s + (v > 0 ? v : 0), 0)).toBeCloseTo(ix.at(...IRPIN)!.k, 1);
    expect(r.src).toContain('НСЗУ, 06.11.2026');
  });
  it('deklaratsiyalar 2022-yilgi sonning yarmidan kam yoki umuman yoʻq joyda model oʻzgarmaydi', () => {
    const kam = ix.at(32.3540, 49.1700)!;   // Medvedivka: 3 635 kishiga 2 ta deklaratsiya — shifokor qoʻshni hromadada
    expect(kam).toMatchObject({ nom: 'Медведівська сільська', n22: 3635, n26: 2, k: 1 });
    expect(ix.list.filter(q => q.k !== 1).every(q => q.n26 >= q.n22 / 2)).toBe(true);
  });
  it('butun Ukraina: 1 094 hromadada moslangan yigʻindi songa teng (moslanmagani faqat 158 tasida 5 % ichida edi)', () => {
    const L = ix.list.filter(q => q.k !== 1); expect(L.length).toBe(1094);
    expect(L.filter(q => Math.abs(q.ghs * q.k / q.n26 - 1) > 0.05)).toEqual([]);
    expect(L.filter(q => Math.abs(q.ghs / q.n26 - 1) < 0.05)).toHaveLength(158);
  });
  it('Ukrainadan tashqarida oyna oʻzgarmaydi (Toshkent)', async () => {
    const w: PopWin = { src: 'ghsl', lon0: 69.24, lat0: 41.31, dx: 1 / 1200, dy: 1 / 1200, w: 2, h: 2, v: Float32Array.of(5, 6, NaN, 8), cite: 'x' };
    expect(moslash(w, ix, [69.24, 41.31])).toBe(w);
  });
});
