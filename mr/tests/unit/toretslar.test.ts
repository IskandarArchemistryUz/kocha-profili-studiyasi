/** 22.12 qabul sinovi: torets roʻparasidagi binoga qarab oynali yoki oynasiz; reja, fasad va 79-band bitta manbadan */
import { describe, expect, it } from 'vitest';
import { blankProject, type Project, type Building } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { blankOn, endStates } from '../../src/core/ends';
import { tierParts } from '../../src/core/tiers';
import { bLevels } from '../../src/core/levels';
import { clearAptCaches, planApartments } from '../../src/core/apartments';
import { spacingIssues } from '../../src/core/spacing';
import { buildFacade } from '../../src/scene/facade3d';

const base = () => ({ ...blankProject('t'), origin: [69.28, 41.31] } as Project), fr = frame(base().origin);
const bld = (id: string, x0: number, x1: number, floors = 9, y0 = 0, y1 = 15, p: Partial<Building> = {}): Building => ({ id, footprint: ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as XY[]).map(fr.toGeo), floors, nonRes: 0, use: 'turar', ...p } as Building);
const doc = (...b: Building[]): Project => ({ ...base(), buildings: b });
const H = (f: number) => bLevels(base().settings, { floors: f, nonRes: 0 } as Building).top;
const st = (d: Project, id: string, k: number) => endStates(d).get(id)!.find(e => e.k === k)!;
const pair = (gap: number, f1 = 9, f2 = 9, p: Partial<Building> = {}) => doc(bld('a', 0, 30, f1, 0, 15, p), bld('b', 30 + gap, 60 + gap, f2));
const S = 2 * H(9);

describe('toretslar', () => {
  it('yakka seksiya: ikkala torets oynali', () => { const d = doc(bld('a', 0, 30)); expect(endStates(d).get('a')!.map(e => [e.k, e.win])).toEqual([[1, true], [3, true]]); });
  it('masofa pogʻonalari: 0,30 / 0,25 / 0,15', () => {
    const w = (g: number) => { const d = pair(g); return [st(d, 'a', 1).win, st(d, 'b', 3).win, !!st(d, 'a', 1).kam]; };
    expect(w(S * 0.31)).toEqual([true, true, false]);
    expect(w(S * 0.27)).toEqual([true, false, false]);   // a sharqqa, b gʻarbga qaraydi: sharqi oynali qoladi
    expect(w(S * 0.2)).toEqual([false, false, false]);
    expect(w(S * 0.12)).toEqual([false, false, true]);
    expect(w(0)).toEqual([false, false, false]); expect(st(pair(0), 'a', 1).why).toBe('tutash');
  });
  it('uzaytirish: devor surilgan sari holat oʻzi almashadi; qoʻshni ham', () => {
    const at = (x1: number) => { const d = doc(bld('a', 0, x1), bld('b', 60, 90)); return [st(d, 'a', 1).win, st(d, 'b', 3).win]; };
    expect(at(30)).toEqual([true, true]); expect(at(48)).toEqual([false, false]); expect(at(60)).toEqual([false, false]);
  });
  it('qavat koʻpaysa talab oshadi', () => { const g = S * 0.31; expect(st(pair(g), 'a', 1).win).toBe(true); expect(st(pair(g, 9, 16), 'a', 1).win).toBe(false); });
  it('yonidan oʻtgan (roʻpara boʻlmagan) bino taʼsir qilmaydi', () => { const d = doc(bld('a', 0, 30), bld('b', 36, 66, 9, 40, 55)); expect(st(d, 'a', 1).win).toBe(true); });
  it('torets uzun fasadga qarasa: masofa yetsa oynali, yetmasa oynasiz va «kam»', () => {
    const f = (g: number) => doc(bld('a', 0, 30), bld('b', 30 + g, 45 + g, 9, -10, 25)); const n = 0.6 * H(9);
    expect(st(f(n + 1), 'a', 1).win).toBe(true); expect(st(f(n - 2), 'a', 1)).toMatchObject({ win: false, why: 'uzun', kam: true });
  });
  it('minora torets emas', () => { const d = doc(bld('a', 0, 20, 16, 0, 20), bld('b', 30, 50, 16, 0, 20)); expect(endStates(d).size).toBe(0); });
  it('burchak seksiyasining uzun fasadlari torets emas: yaqin minora ularni derazasiz qoldirmaydi, haqiqiy uchlari esa qoida boʻyicha', () => {
    const L = (dx: number): Building => ({ id: 'c', footprint: ([[0, 0], [27, 0], [27, 15], [15, 15], [15, 21], [0, 21]] as XY[]).map(p => fr.toGeo([p[0] + dx, p[1]])), floors: 9, nonRes: 0, use: 'turar' } as Building);
    // ikki uchi qoʻshni seksiyaga tutash; tashqi 21 m li gʻarb fasadi roʻparasida, 14 m da minora
    const row = doc(L(0), bld('s', 27, 54), bld('t', 0, 15, 9, 21, 48), bld('m', -34, -14, 9, 0, 20)), e = endStates(row).get('c')!;
    expect(e.map(x => [x.k, x.win, x.why])).toEqual([[1, false, 'tutash'], [4, false, 'tutash']]);
    clearAptCaches(); const west = planApartments(row).find(x => x.bid === 'c')!.layout.mods.filter(m => Math.abs(m.az - 270) < 1);
    expect(west.length).toBeGreaterThan(0); expect(west.every(m => !m.blind)).toBe(true);
    // yakka burchak bino: faqat ikki uchi torets, ichki burchakdagi 12 va 6 m li qirralar emas
    expect(endStates(doc(L(0))).get('c')!.map(x => [x.k, x.win])).toEqual([[1, true], [4, true]]);
    expect(endStates(doc(L(0), bld('b', 27 + S * 0.2, 60 + S * 0.2))).get('c')!.map(x => [x.k, x.win])).toEqual([[1, false], [4, true]]);
  });
  it('qoʻlda tanlov ustun, 79-band buni koʻradi', () => {
    const g = S * 0.2; expect(spacingIssues(pair(g)).pairs).toEqual([]);
    const d = pair(g, 9, 9, { ends: { 1: 'oynali' } }); expect(st(d, 'a', 1)).toMatchObject({ win: true, why: 'qolda' }); expect(spacingIssues(d).pairs.length).toBe(1);
  });
  it('kvartira rejasi: oynasiz toretsda deraza yoʻq, ochilganda qaytadi; kvartiralar derazasiz qolmaydi', () => {
    for (const [g, win] of [[S * 0.2, false], [S * 0.4, true]] as const) {
      clearAptCaches(); const p = planApartments(pair(g)).find(x => x.bid === 'a')!, east = p.layout.mods.filter(m => Math.abs(m.az - 90) < 1);
      expect(east.length).toBeGreaterThan(0); expect(east.some(m => !m.blind)).toBe(win);
      expect(p.layout.mods.filter(m => Math.abs(m.az) < 1 || Math.abs(m.az - 180) < 1).some(m => !m.blind)).toBe(true);
      for (const a of p.layout.apts) expect(a.living.length).toBeGreaterThan(0);
    }
  });
  it('fasad: oynasiz toretsda shisha va balkon yoʻq', () => {
    const ring: XY[] = [[0, 0], [30, 0], [30, 15], [0, 15]], P = { ring, z0: 0, floors: 5, fh: 3, kind: 'res' as const, spec: { id: 'klassik', w: 0.5, sill: 0.9, head: 2.4 }, bal: 'ochiq' as const, skip: () => false, floor0: 0, bands: true };
    const onEast = (p: number[]) => { let n = 0; for (let i = 0; i < p.length; i += 3) if (p[i] > 29.7 && -p[i + 2] > 0.3 && -p[i + 2] < 14.7) n++; return n; };
    expect(onEast(buildFacade([P]).glass.pos)).toBeGreaterThan(0);
    for (const look of ['yaxlit', 'relyef', 'naqsh'] as const) { const G = buildFacade([{ ...P, blank: (k: number) => k === 1, look }]); expect(onEast(G.glass.pos)).toBe(0); expect(onEast(G.slab.pos)).toBe(0); expect(G.glass.pos.length).toBeGreaterThan(0); }
  });
  it('pogʻona (terrasa) devori: oynasiz uch qirra raqami emas, joylashuvi boʻyicha topiladi', () => {
    // gʻarb uchi oynasiz. Iz soat strelkasi boʻyicha va gʻarb uchidan boshlanadi: tierParts yuqori halqani teskari aylantiradi (core/tiers.ts insetRing)
    const r: XY[] = [[0, 0], [0, 15], [30, 15], [30, 0]], west = (c: XY[], k: number) => { const a = c[k], q = c[(k + 1) % c.length]; return Math.abs(a[0] - q[0]) < 1e-6 && a[0] < 15; };
    for (const tiers of [[{ from: 7, inset: 3 }], [{ from: 7, inset: 3, edge: 0 }], [{ from: 4, inset: 2 }, { from: 7, inset: 2 }]]) {
      const parts = tierParts(r, 9, tiers); expect(parts.length).toBeGreaterThan(1);
      for (const t of parts) { const on = blankOn(r, [0], t.ring); expect(t.ring.map((_, k) => on(k))).toEqual(t.ring.map((_, k) => west(t.ring, k))); }
    }
    // raqam boʻyicha moslash shu yerda adashardi: yuqori halqada 0-qirra gʻarb uchi emas
    const up = tierParts(r, 9, [{ from: 7, inset: 3 }])[1].ring; expect(west(up, 0)).toBe(false);
    // oʻsha halqaning oʻzi va oynasiz uch yoʻq holat
    expect(r.map((_, k) => blankOn(r, [0, 2], r.map(p => [...p] as XY))(k))).toEqual([true, false, true, false]);
    expect(r.map((_, k) => blankOn(r, [], up)(k))).toEqual([false, false, false, false]);
    // G shaklli iz: sharqqa qaragan ikki qirradan faqat oynasiz uchning ortidagisi
    const g: XY[] = [[0, 0], [40, 0], [40, 15], [15, 15], [15, 40], [0, 40]], gu = tierParts(g, 9, [{ from: 7, inset: 3 }])[1].ring, onG = blankOn(g, [1], gu);
    const east = gu.map((_, k) => k).filter(k => { const a = gu[k], q = gu[(k + 1) % gu.length]; return Math.abs(a[0] - q[0]) < 1e-6 && q[1] > a[1]; });
    expect(east.length).toBe(2); expect(east.filter(k => onG(k)).map(k => Math.round(gu[k][0]))).toEqual([37]);
  });
});
