/**
 * Yangi Binokor (23.12.2026): public/binokor/ dagi modullar brauzersiz, sahifadagi tartibda yuklanadi. Ular oddiy skript (modul emas),
 * shuning uchun har fayl oʻz tekshiruvini `binokor/<nomi>.mjs` da yozadi: J — kontekstda hisoblash, j — xatosini matn qilib qaytaradi,
 * ok — shart, rad — rad etilishi va sababi. Yiqilgan shartlar roʻyxat boʻlib chiqadi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as vm from 'node:vm';
// @ts-ignore
import * as fs from 'node:fs';
// @ts-ignore
import blok from './binokor/blok.mjs'; // @ts-ignore
import burish from './binokor/burish.mjs'; // @ts-ignore
import buyruq from './binokor/buyruq.mjs'; // @ts-ignore
import jihoz from './binokor/jihoz.mjs'; // @ts-ignore
import menyu from './binokor/menyu.mjs'; // @ts-ignore
import model from './binokor/model.mjs'; // @ts-ignore
import nusxa from './binokor/nusxa.mjs';

type Sinov = (o: { J: (s: string) => any; j: (s: string) => any; ok: (nom: string, shart: unknown, izoh?: unknown) => void; rad: (nom: string, f: string | (() => unknown), re: RegExp) => void }) => void;

/** Sahifadagi tartib; brauzerga bogʻliqlari (3D, ovoz, app) yoʻq. */
const FAYL = ['binokor-yadro', 'binokor-korinish', ...['namuna', 'material', 'modul', 'katalog', 'zina', 'mebel', 'jihoz', 'joylash', 'tomlar', 'chekin', 'model', 'tarkib', 'qobiq',
  'fasad-ulagich', 'fasadulash', 'kesim', 'chizma', 'olcham', 'kesimchizma', 'kesimoyna', 'ichkari', 'ushla', 'katalogbor', 'panel', 'varaq', 'nusxa', 'blok', 'menyu', 'buyruq'].map(n => `binokor/${n}`)];

export function yukla(): (s: string) => any {
  const c: any = vm.createContext({ console, performance }); c.window = c;
  vm.runInContext(FAYL.map(f => fs.readFileSync(`public/${f}.js`, 'utf8')).join('\n;\n'), c, { filename: 'binokor-hammasi.js' });
  return s => vm.runInContext(s, c);
}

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
  for (const [nom, sinov, kamida] of [['Model: bir nechta joyga birdan, nusxa', model, 40], ['Nusxa olish va qoʻyish', nusxa, 25], ['Jihozlar guruhi', jihoz, 25], ['Jihozni burish', burish, 30],
    ['Oʻng tugma menyusi', menyu, 60], ['Buyruqlar', buyruq, 100], ['Blok va seksiyalar', blok, 50]] as [string, Sinov, number][]) it(nom, () => {
    const { soni, xato } = tekshir(sinov);
    expect(xato).toEqual([]); expect(soni).toBeGreaterThanOrEqual(kamida);
  }, 120_000);
});
