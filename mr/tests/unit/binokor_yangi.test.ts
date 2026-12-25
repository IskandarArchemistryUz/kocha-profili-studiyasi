/**
 * Yangi Binokor (23.12.2026): public/binokor/ dagi modullar brauzersiz, sahifadagi tartibda yuklanadi. Ular oddiy skript (modul emas),
 * shuning uchun har fayl oʻz tekshiruvini `binokor/<nomi>.mjs` da yozadi: J — kontekstda hisoblash, j — xatosini matn qilib qaytaradi,
 * ok — shart, rad — rad etilishi va sababi. Yiqilgan shartlar roʻyxat boʻlib chiqadi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import blok from './binokor/blok.mjs'; // @ts-ignore
import burish from './binokor/burish.mjs'; // @ts-ignore
import buyruq from './binokor/buyruq.mjs'; // @ts-ignore
import jihoz from './binokor/jihoz.mjs'; // @ts-ignore
import karkas from './binokor/karkas.mjs'; // @ts-ignore
import menyu from './binokor/menyu.mjs'; // @ts-ignore
import minora from './binokor/minora.mjs'; // @ts-ignore
import burchakli from './binokor/burchakli.mjs'; // @ts-ignore
import qiyshiqli from './binokor/qiyshiqli.mjs'; // @ts-ignore
import yoyli from './binokor/yoyli.mjs'; // @ts-ignore
import model from './binokor/model.mjs'; // @ts-ignore
import nusxa from './binokor/nusxa.mjs'; // @ts-ignore
import ogoh from './binokor/ogoh.mjs'; // @ts-ignore
import oqlar from './binokor/oqlar.mjs'; // @ts-ignore
import qism from './binokor/qism.mjs'; // @ts-ignore
import uslubgap from './binokor/uslubgap.mjs'; // @ts-ignore
import { yukla } from './binokor/yukla.mjs';

type Sinov = (o: { J: (s: string) => any; j: (s: string) => any; ok: (nom: string, shart: unknown, izoh?: unknown) => void; rad: (nom: string, f: string | (() => unknown), re: RegExp) => void }) => void;

function tekshir(sinov: Sinov): { soni: number; xato: string[] } {
  const J = yukla(), xato: string[] = []; let soni = 0;
  const yoz = (v: unknown): string => typeof v === 'string' ? v : JSON.stringify(v) ?? '';
  const j = (s: string): any => { try { return J(s); } catch (e: any) { return 'XATO: ' + e.message; } };
  sinov({
    J, j,
    ok: (nom, shart, izoh = '') => { soni++; if (!shart || typeof shart === 'string' && shart.startsWith('XATO: ')) xato.push(`${nom} → ${yoz(izoh === '' ? shart : izoh)}`.slice(0, 400)); },
    rad: (nom, f, re) => { soni++; try { typeof f === 'string' ? J(f) : f(); xato.push(`${nom} rad etilmadi`); } catch (e: any) { if (!re.test(e.message)) xato.push(`${nom} → ${e.message}`.slice(0, 400)); } },
  });
  return { soni, xato };
}

describe('Yangi Binokor modullari', () => {
  for (const [nom, sinov, kamida] of [['Model: bir nechta joyga birdan, nusxa', model, 40], ['Boʻsh loyiha: oʻqlar, devor va eshik', oqlar, 29], ['Qismlar: har qismning oʻz rejasi va konturi', qism, 110], ['Nusxa olish va qoʻyish', nusxa, 25], ['Jihozlar guruhi', jihoz, 25], ['Jihozni burish', burish, 30],
    ['Oʻng tugma menyusi', menyu, 60], ['Buyruqlar', buyruq, 100], ['Buyruq qatorida uslub', uslubgap, 200], ['Blok va seksiyalar', blok, 50], ['Qismli fasad', karkas, 60], ['L shaklli bino', burchakli, 30], ['Yon uchi qiya kesilgan bino', qiyshiqli, 120], ['Yoysimon bino va halqa', yoyli, 35], ['«Uch qismli minora» namunasi', minora, 13], ['Ogohlantirish gaplari', ogoh, 30]] as [string, Sinov, number][]) it(nom, () => {
    const { soni, xato } = tekshir(sinov);
    expect(xato).toEqual([]); expect(soni).toBeGreaterThanOrEqual(kamida);
  }, 120_000);
});
