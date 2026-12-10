import { it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
import 'fake-indexeddb/auto';
import { importJSON } from '../../src/storage/db';
import { frame, area } from '../../src/core/geo';
import { slantTiers, slantCenter } from '../../src/core/slant';
import { tieredGfa } from '../../src/core/tiers';
it('namuna: 11 qavat, past tomon 4, hovliga', () => {
  const p = importJSON(readFileSync('../data/namuna-mahalla.archemistry.json', 'utf8'), () => 'p_x'), fr = frame(p.origin);
  let full = 0, sl = 0, n = 0;
  for (const b of p.buildings) { if (!b.gen || !['oddiy', 'burchak'].includes(b.gen.kind)) continue; b.floors = 11; }
  for (const b of p.buildings) { if (!b.gen || !['oddiy', 'burchak'].includes(b.gen.kind)) continue;
    const r = b.footprint.map(fr.toLocal), t = slantTiers(r, 11, { lo: 4, edge: 'hovli', mode: 'qiya' }, slantCenter(p.buildings, b, fr.toLocal));
    full += area(r) * 11; sl += tieredGfa(r, 11, t); n++; }
  const six = p.buildings.filter(b => b.gen && ['oddiy', 'burchak'].includes(b.gen.kind)).reduce((s, b) => s + area(b.footprint.map(fr.toLocal)) * 6, 0);
  console.log(JSON.stringify({ n, full11: Math.round(full), slant: Math.round(sl), k: +(sl / full).toFixed(3), six: Math.round(six), vsSix: +(sl / six).toFixed(3) }));
});
