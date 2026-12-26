/**
 * Foydalanish xaritasi: serverga faqat shu roʻyxatdagi hudud nomi yoziladi (server/src/hudud.js). Roʻyxat xarita fayllaridan yigʻiladi,
 * shunda brauzer yuborgan nom, server roʻyxati va paneldagi xarita bir-biriga aynan mos keladi.
 *   node scripts/hudud-royxat.mjs   — uz-geo.json yoki world.json oʻzgargandan keyin (sinov: tests/unit/hudud.test.ts)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const oqi = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const uz = oqi('../public/chizmadon/uz-geo.json'), dunyo = oqi('../public/chizmadon/world.json');
const royxat = [
  ...dunyo.map(d => d.n),
  ...uz.r.map(r => `Uzbekistan|${r.n}`),
  ...uz.d.map(d => `Uzbekistan|${d.r}|${d.n}`),
].sort();
writeFileSync(new URL('../../server/src/data/hudud.json', import.meta.url), `${JSON.stringify([...new Set(royxat)], null, 0).replace(/","/g, '",\n"')}\n`);
