/* Yangi Binokor modullarini brauzersiz yuklaydi: hammasi oddiy skript, sahifadagi tartibda bitta kontekstga oʻqiladi.
   Brauzerga bogʻliqlari (3D, ovoz, app) yoʻq. til berilsa, tarjimon va lugʻatlar ham yuklanadi (sahifada foydalanuvchi shu tilni tanlagandek). */
import * as fs from 'node:fs';
import * as vm from 'node:vm';

export const FAYL = ['binokor-yadro', 'binokor-korinish', ...['namuna', 'material', 'modul', 'katalog', 'zina', 'mebel', 'jihoz', 'joylash', 'tomlar', 'chekin', 'oqlar', 'yoydevor', 'tashqiyoy', 'burchak', 'qiyshiq', 'egri', 'qism', 'model', 'tarkib', 'qobiq', 'karkas',
  'fasad-ulagich', 'fasadulash', 'kesim', 'chizma', 'olcham', 'kesimchizma', 'kesimoyna', 'ichkari', 'ushla', 'katalogbor', 'panel', 'varaq', 'nusxa', 'blok', 'mrulash', 'menyu', 'buyruq', 'uslubgap', 'gap', 'yaqin', 'earcut', 'toliq'].map(n => `binokor/${n}`)];
const LUGAT = ['fasad-lugat', 'lugat', 'til'].map(n => `binokor/${n}`);

export function yukla(til) {
  const c = vm.createContext({ console, performance, ...(til ? { localStorage: { getItem: k => k === 'mr-lang' ? til : null }, navigator: { languages: ['en'] } } : {}) }); c.window = c;
  vm.runInContext([...(til ? LUGAT : []), ...FAYL].map(f => fs.readFileSync(`public/${f}.js`, 'utf8')).join('\n;\n'), c, { filename: 'binokor-hammasi.js' });
  return s => vm.runInContext(s, c);
}
