import { describe, it, expect } from 'vitest';
import { lenLimit, blockShape, checkBlock } from '../../src/core/seysmik';
import type { XY } from '../../src/core/geo';

const R = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
describe('seysmik boʻlmalar (QMQ 2.01.03-19, 3.1-jadval, 3.1.1)', () => {
  it('uzunlik chegarasi: monolit 60/45/36, karkas 100/80/60, gʻisht 40/30/20; 6 ball — cheklanmagan', () => {
    expect(lenLimit('monolit', 7)).toBe(60); expect(lenLimit('monolit', 8)).toBe(45); expect(lenLimit('monolit', 9)).toBe(36);
    expect(lenLimit('karkas', 8)).toBe(80); expect(lenLimit('gisht', 9)).toBe(20); expect(lenLimit('monolit', 6)).toBeNull(); expect(lenLimit('toldirgich', 10)).toBe(24);   // 04.11: «>9» ustuni (avval 9 ustuni olinardi)
  });
  it('toʻrtburchak 48 × 15 — chiqish yoʻq; L 48 × 36 (qanot 15) — chiqish 21 m; kichik L (burchak 21 × 21) — 6 m', () => {
    expect(blockShape(R(0, 0, 48, 15))).toMatchObject({ rect: true, proj: [] });
    const L: XY[] = [[0, 0], [48, 0], [48, 15], [15, 15], [15, 36], [0, 36]];
    const s = blockShape(L); expect(s.rect).toBe(false); expect(s.proj.length).toBe(1); expect(s.proj[0]).toBeCloseTo(21, 0);
    const C: XY[] = [[0, 0], [21, 0], [21, 15], [15, 15], [15, 21], [0, 21]];
    expect(blockShape(C).proj[0]).toBeCloseTo(6, 0);
  });
  it('yoysimon va salgina egilgan fasad (23.12, K7, K10): sinadagi kichik burilish chiqiq emas, chiqish — yoy balandligi; 45° dan boshlab — qanot', () => {
    const P = (r: number, a: number): XY => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)], arc = (Ro: number, Ri: number, deg: number): XY[] => { const k = Array.from({ length: deg / 10 + 1 }, (_, i) => 90 - deg / 2 + i * 10); return [...k.map(a => P(Ro, a)), ...k.reverse().map(a => P(Ri, a))]; };
    expect(blockShape(arc(60, 45, 30)).proj.every(p => p < 2)).toBe(true); expect(Math.max(...blockShape(arc(45, 30, 60)).proj)).toBeCloseTo(3.9, 0);   // 30·(1 − cos 30°) = 4,0
    const bend = (deg: number): XY[] => { const t = deg * Math.PI / 180, U: XY = [Math.cos(t), Math.sin(t)], s = 15 / Math.tan(t / 2); return [[0, 0], [27, 0], [27, 15], [s, 15], [27 * U[0] + 15 * U[1], 27 * U[1] - 15 * U[0]], [27 * U[0], 27 * U[1]]]; };
    expect(Math.max(...blockShape(bend(165)).proj)).toBeLessThan(4); expect(Math.max(...blockShape(bend(135)).proj)).toBeGreaterThan(20);
    expect(Math.max(...blockShape(bend(165), true).proj)).toBeGreaterThan(20);   // generator uchun — har ichki burchak qanot
  });
  it('tekshiruv: 8 ball monolit — 48 m toʻrtburchak uzun (45), 21 × 21 L mos; gʻisht — 6 m chiqish 2 dan katta', () => {
    const a = checkBlock(R(0, 0, 48, 15), 'monolit', 8); expect(a.lenOk).toBe(false); expect(a.projOk).toBe(true); expect(a.limit).toBe(45);
    const C: XY[] = [[0, 0], [21, 0], [21, 15], [15, 15], [15, 21], [0, 21]];
    expect(checkBlock(C, 'monolit', 8)).toMatchObject({ lenOk: true, projOk: true });
    expect(checkBlock(C, 'gisht', 8).projOk).toBe(false);
  });
});

import { generate, DEFAULT_GEN } from '../../src/core/generator';
describe('seysmik rejimda generatsiya (maxLen 45, maxProj 6)', () => {
  const g = { ...DEFAULT_GEN, secLen: 45, maxLen: 45, maxProj: 6 };
  for (const [nm, ring] of [['toʻgʻri kvartal 200 × 120', R(0, 0, 200, 120)], ['burilgan L kvartal', [[0, 0], [180, 0], [180, 70], [90, 110], [0, 110]] as XY[]], ['uchburchak', [[0, 0], [160, 0], [0, 112]] as XY[]]] as const) {
    it(`${nm}: har seksiya ≤ 45 m, chiqib turgan qism ≤ 6 m`, () => {
      const r = generate(ring as XY[], g);
      expect(r.sections.length).toBeGreaterThan(2);
      for (const s of r.sections.filter(x => x.kind !== 'arka')) { const c = checkBlock(s.ring, 'monolit', 8); expect(c.lenOk, `${s.kind} ${c.len} m`).toBe(true); expect(c.projOk, `${s.kind} chiqish ${c.proj} m`).toBe(true); }
    });
  }
  it('seysmik rejimsiz ham — toʻgʻri burchak L qoʻli 6 m (22.12, egasi J5 / K4; avval 8 m)', () => {
    const r = generate(R(0, 0, 200, 120), DEFAULT_GEN), corner = r.sections.find(s => s.kind === 'burchak');
    expect(corner).toBeTruthy(); expect(checkBlock(corner!.ring, 'monolit', 8).proj).toBeCloseTo(6, 1);
  });
});

import { layoutSection } from '../../src/core/apartments';
import { planChecks } from '../../src/core/sectionplan';
describe('seysmik burchak boʻlmasi rejasi (kichik L 21 × 21, chok sharq va shimolda)', () => {
  it('yadro ichki burchakda emas — qanotda; xoll koʻcha va hovli fasadiga chiqadi; zina bor; barcha tekshiruvlar oʻtadi', () => {
    const ring: XY[] = [[0, 0], [21, 0], [21, 15], [15, 15], [15, 21], [0, 21]];
    const L = layoutSection(ring, p => p[0] > 20.5 || p[1] > 20.5, [20, 40, 30, 10], 3.3, 'M'), pl = L.plan!;
    // 12.12: zanjir generatori burchak yadrosini ham sinaydi (egasi 11.12) — talab xoll ikki fasadga chiqishi («kirish» quyida), yadro joyi emas
    expect(pl.sections.length).toBe(1); expect(pl.stairs.length).toBe(1);
    const ch = planChecks(pl, 25, L.mods as never);
    for (const id of ['kirish', 'stairs', 'win', 'light']) expect([id, ch.find(c => c.id === id)!.ok]).toEqual([id, true]);
    expect(pl.apts.length).toBeGreaterThanOrEqual(4);
  });
  it('15 × 15 qanot boʻlagi (janub tomoni chok): oʻq chokka perpendikulyar, yadro sigʻadi — zina bor, xoll ikki yon fasadga chiqadi', () => {
    const L = layoutSection([[0, 21], [15, 21], [15, 36], [0, 36]], p => p[1] < 21.5, [20, 40, 30, 10], 3.3, 'M'), pl = L.plan!;
    expect(pl.stairs.length).toBe(1); expect(pl.lifts.length).toBeGreaterThan(0);
    const ch = planChecks(pl, 25, L.mods as never);
    for (const id of ['stairs', 'kirish', 'win', 'light']) expect([id, ch.find(c => c.id === id)!.ok]).toEqual([id, true]);
  });
  it('gʻisht 17 × 17 burchak boʻlmasi (sharq va shimol chok): yadro berk burchakda, kvartiralar faqat koʻcha fasadlarida — derazasiz va qorongʻi kvartira yoʻq; kirish ikki koʻcha fasadiga', () => {
    const L = layoutSection([[0, 0], [17, 0], [17, 17], [0, 17]], p => p[0] > 16.5 || p[1] > 16.5, [20, 40, 30, 10], 3.3, 'M'), pl = L.plan!;
    expect(pl.stairs.length).toBe(1); expect(pl.apts.length).toBeGreaterThanOrEqual(3);
    const ch = planChecks(pl, 25, L.mods as never);
    for (const id of ['stairs', 'win', 'light', 'mop']) expect([id, ch.find(c => c.id === id)!.ok]).toEqual([id, true]);
    expect(ch.find(c => c.id === 'kirish')!.ok).toBe(true);   // ikki koʻcha fasadiga (janub va gʻarb, 90°) chiqadi — ikki tomonlama sanaladi
  });
  it('12 × 30 qanot: ikki tomonlama koridor (5,2 m chuqurlik), yadro, kirish ikki tomonga', () => {
    const L = layoutSection([[0, 0], [12, 0], [12, 30], [0, 30]], p => p[1] < 0.5, [20, 40, 30, 10], 3.3, 'M'), pl = L.plan!;
    expect(pl.kind).toBe('ikki'); expect(pl.stairs.length).toBe(1);
    const ch = planChecks(pl, 25, L.mods as never);
    for (const id of ['stairs', 'kirish', 'win', 'light']) expect([id, ch.find(c => c.id === id)!.ok]).toEqual([id, true]);
  });
});

describe('«+», «U», «T» shakllar (30.10): markaz va tutashuvlar', () => {
  const run = (ring: XY[]) => { const L = layoutSection(ring, () => false, [20, 40, 30, 10], 3.3, 'M'), pl = L.plan!; return { pl, bad: planChecks(pl, 25, L.mods as never).filter(c => c.ok === false).map(c => c.id) }; };
  it('«+» 36 × 36 — minora rejasi: yadro markazda, qanotlarda 8 kvartira, ikkita zina (> 500 m²), tekshiruvlar oʻtadi', () => {
    const { pl, bad } = run([[12, 0], [24, 0], [24, 12], [36, 12], [36, 24], [24, 24], [24, 36], [12, 36], [12, 24], [0, 24], [0, 12], [12, 12]]);
    // 12.11 (eski navbat, 8-band): ikkala zina qanotlar yon devorida — fasadda, tabiiy yorugʻlik bilan (325-band); qanot boshidagi
    // zina tasmasi hisobiga bitta kvartira kamayishi mumkin (8 → 7)
    expect(pl.sections.length).toBe(1); expect(pl.apts.length).toBeGreaterThanOrEqual(7); expect(pl.stairs.length).toBe(2); expect(bad.filter(b => b !== 'corrlight')).toEqual([]);
  });
  it('«U» 45 × 30 va 60 × 36 — har seksiya xolli koʻcha va hovliga chiqadi (burchakda 90°), tupik xoll yoʻq', () => {
    for (const ring of [[[0, 0], [45, 0], [45, 30], [33, 30], [33, 12], [12, 12], [12, 30], [0, 30]], [[0, 0], [60, 0], [60, 36], [45, 36], [45, 15], [15, 15], [15, 36], [0, 36]]] as XY[][]) {
      // 05.11: «evac» endi ShNQ 2.08.01-24, 172–175-band bilan baholanadi — U 45 × 30 burchak seksiyasida eng uzoq eshik ≈ 36 m (> 25 m) — generatorning
      // maʼlum kamchiligi (alohida vazifa); bu test xoll va zinani tekshiradi
      const { pl, bad } = run(ring); expect(bad.filter(b => b !== 'evac')).toEqual([]); for (const s of pl.sections) if (s.apts.length) expect(s.stairs.length).toBeGreaterThan(0);
    }
  });
  it('«T» 36 × 24 va «L» 45 × 45 — tekshiruvlar oʻtadi', () => {
    for (const ring of [[[0, 0], [36, 0], [36, 12], [24, 12], [24, 24], [12, 24], [12, 12], [0, 12]], [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]]] as XY[][]) expect(run(ring).bad).toEqual([]);
  });
});

import { jointScheme, splitBlocks } from '../../src/core/seysmik';
import { structGrid } from '../../src/core/axes';
describe('3.1.1 — chiqib turgan qism ≤ 6 m: chok yoʻq (06.12, egasi 1-misoli)', () => {
  const L59: XY[] = [[0, 0], [33, 0], [33, 20.9], [18.2, 20.9], [18.2, 15], [0, 15]];   // 33 × 21, qoʻl 5,9 m
  const L82: XY[] = [[0, 0], [23, 0], [23, 23], [8, 23], [8, 15], [0, 15]];             // 23 × 23, qoʻl 8 m (15 m eni)
  it('qoʻl 5,9 m (monolit, 6 m) — bitta boʻlma, chok yoʻq; gʻisht (2 m) — chok bor', () => {
    expect(splitBlocks(L59, 6)).toBeNull();
    const m = jointScheme(L59, 45, undefined, [], 6); expect(m.parts.length).toBe(1); expect(m.cuts.length).toBe(0);
    const g = jointScheme(L59, 30, undefined, [], 2); expect(g.parts.length).toBe(2); expect(g.cuts.length).toBe(1);
  });
  it('qoʻl 8 m — ichki burchakdan chok (ikki boʻlma); proj berilmasa — avvalgi yoʻl (har L da chok)', () => {
    expect(jointScheme(L82, 45, undefined, [], 6).parts.length).toBe(2);
    expect(jointScheme(L59, 45).parts.length).toBe(2);
  });
  it('T shakl (qanot 23 m) — tana va qanot (ikki boʻlma, bitta chok); T (qanot 5 m) — bitta; 21 × 23 L (qoʻl 8, lekin yon boʻlagi 6 m) — 3.1.1 ichida', () => {
    const T: XY[] = [[0, 0], [50, 0], [50, 15], [32, 15], [32, 38], [18, 38], [18, 15], [0, 15]];
    expect(jointScheme(T, 60, undefined, [], 6).parts.length).toBe(2);
    expect(jointScheme([[0, 0], [21, 0], [21, 23], [6, 23], [6, 15], [0, 15]], 60, undefined, [], 6).parts.length).toBe(1);   // 15 × 23 ustun + chapda 6 × 15 boʻlak
    const T5: XY[] = [[0, 0], [50, 0], [50, 15], [32, 15], [32, 20], [18, 20], [18, 15], [0, 15]];
    expect(jointScheme(T5, 60, undefined, [], 6).parts.length).toBe(1);
  });
  it('structGrid: 33 × 21 L (qoʻl 5,9) — bitta seysmik boʻlma, choksiz (toʻr boʻlaklari — har qanot alohida); reja bitta yadro', () => {
    const g = structGrid(L59, null, { sys: 'monolit', seismic: 8, H: 23 });
    expect(g.seisBlocks?.length).toBe(1); expect(g.joints.length).toBe(0); expect(g.blocks.length).toBe(2); expect(g.blocks.every(b => b.seis === 0 && !b.joint0 && !b.joint1)).toBe(true);
    const pl = layoutSection(L59, () => false, [20, 40, 30, 10], 3.3, 'M', null, g.joints, { system: 'wall', seismic: 8 }, { floors: 7, topZ: 19.8 }).plan!;
    expect(pl.sections.filter(s => s.apts.length).length).toBe(1); expect(pl.stairs.length).toBe(1);
  });
});
