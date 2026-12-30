import { expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { binoRejasi } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, bkTosiq } from '../../src/core/binokor';
import { bkL, bkShakl } from '../../src/core/bkshakl';
import { frame } from '../../src/core/geo';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla();
for (const i of [12, 14, 31]) it('B-' + i + ' asl konturi bilan qaytadi', () => {
  const b = doc.buildings[i - 1], r = b.footprint.map(frame(doc.origin).toLocal);
  expect(bkTosiq(r, b)).toBeNull();
  const p = bkPaket(doc, b, binoRejasi(doc, b.id), 'B-' + i, 1)!;
  expect(p.lsh).toBeTruthy();
  const x = JSON.parse(J(`(() => {
    const p = ${JSON.stringify(p)}, S = MRU.yasa(p), ox = MRU.chet(S), Z = ZN.yad(S);
    return JSON.stringify({ N: MRU.natija(S,p,ox,2), lift: Z.filter(ZN.lift).length,
      ustma: Z.some((a,i) => Z.slice(i+1).some(c => ZN.ustma(ZN.quti(S,a),ZN.quti(S,c)))) });
  })()`));
  expect(x.ustma).toBe(false);
  expect(x.lift).toBeGreaterThan(0);
  const N = bkNatija(x.N)!;
  expect(N).toBeTruthy();
  const patch = bkQabul(doc, b, N)!;
  expect(patch.footprint).toBeUndefined();
  expect(bkShakl({ ...b, ...patch }, r)).toBeTruthy();
  if (i === 31) expect(bkL(r)).toBeNull(); // asldagi qiya chet to‘g‘ri burchak hisoblanmaydi
}, 60000);
