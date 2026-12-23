/* Binokor sahifasidagi har fayl manziliga mazmunining belgisini qoʻyadi: ./binokor/app.js?v=1a2b3c4d
   Nega: GitHub Pages fayllarni 10 daqiqa keshlaydi. Belgi boʻlmasa, yangi sahifa eski skript bilan ochilib qoladi.
   Ishlatish: public/binokor/ yoki yadro oʻzgargach — node scripts/binokor-belgi.mjs (mr/ ichida). Unutilsa, binokor_manba.test.ts yiqiladi. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const pub = new URL('../public/', import.meta.url), sahifa = new URL('binokor.html', pub), eski = readFileSync(sahifa, 'utf8');
const yangi = eski.replace(/((?:src|href)="\.\/(binokor[^"?]*\.(?:js|css)))(?:\?v=[^"]*)?"/g, (_, bosh, fayl) => `${bosh}?v=${createHash('sha256').update(readFileSync(new URL(fayl, pub))).digest('hex').slice(0, 8)}"`);
if (yangi !== eski) writeFileSync(sahifa, yangi);
console.log(yangi === eski ? 'belgilar joyida' : 'belgilar yangilandi');
