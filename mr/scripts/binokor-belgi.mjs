/* Binokor sahifasidagi har fayl manziliga mazmunining belgisini qoʻyadi: ./binokor/app.js?v=1a2b3c4d
   Nega: GitHub Pages fayllarni 10 daqiqa keshlaydi. Belgi boʻlmasa, yangi sahifa eski skript bilan ochilib qoladi.
   Alohida oqim (binokor/ishchi.js) ham oʻz modullarini shunday chaqiradi, Master reja esa ishchining oʻzini (src/scene/bktoliq.ts). Bir xil belgi — bitta nusxa: brauzer modullarni ikki marta yuklamaydi.
   Ishlatish: public/binokor/ yoki yadro oʻzgargach — node scripts/binokor-belgi.mjs (mr/ ichida). Unutilsa, binokor_manba.test.ts yiqiladi. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const pub = new URL('../public/', import.meta.url), belgi = fayl => createHash('sha256').update(readFileSync(new URL(fayl, pub))).digest('hex').slice(0, 8); let n = 0;
const yoz = (manzil, f) => { const eski = readFileSync(manzil, 'utf8'), yangi = f(eski); if (yangi !== eski) { writeFileSync(manzil, yangi); n++; } };
yoz(new URL('binokor.html', pub), t => t.replace(/((?:src|href)="\.\/(binokor[^"?]*\.(?:js|css)))(?:\?v=[^"]*)?"/g, (_, bosh, fayl) => `${bosh}?v=${belgi(fayl)}"`));
yoz(new URL('binokor/ishchi.js', pub), t => t.replace(/'(\.\.?\/[a-z-]+\.js)(?:\?v=[0-9a-f]*)?'/g, (_, m) => `'${m}?v=${belgi(new URL(m, new URL('binokor/', pub)))}'`));
yoz(new URL('../src/scene/bktoliq.ts', import.meta.url), t => t.replace(/(ishchi\.js\?v=)[0-9a-f]{8}/, (_, bosh) => bosh + belgi('binokor/ishchi.js')));
console.log(n ? 'belgilar yangilandi' : 'belgilar joyida');
