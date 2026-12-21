/** 21.12.2026 — toʻrt xato: worker profillari, saqlangan akso masshtabi, bitta qator yongʻin oraligʻi, qoʻlda chizilgan uy = 1 xonadon */
import { describe, it, expect } from 'vitest';
import { newMrProject, migrate, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { frame, type XY } from '../../src/core/geo';
import { setUserProfiles } from '../../src/core/profiles';
import { computePlan } from '../../src/core/plan';
import { homeIds, rowGroups } from '../../src/core/lowhome';
import { UA_RULES } from '../../src/norms/ua';
import { orthoHalf, savedOrtho } from '../../src/scene/scene';

const O: [number, number] = [30.52, 50.45], fr = frame(O);
const rect = (x: number, y: number, w: number, h: number) => ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as XY[]).map(fr.toGeo);
/** 200 × 100 m, oʻrtada koʻcha; ikki qator: har birida 6 ta tutash uy 6 × 10 m; qatorlar orasi `gap` */
function make(set: 'UA' | 'UZ', gap = 10, use = 'yakka'): Project {
  const p = newMrProject('t');
  return migrate({ ...p, origin: O, settings: { ...p.settings, normSet: set }, site: { rings: [rect(-100, -50, 200, 100)] },
    zones: [{ id: 'z1', at: fr.toGeo([0, 0]), use }],
    buildings: [0, 1].flatMap(r => Array.from({ length: 6 }, (_, i) => ({ id: `b${r}${i}`, footprint: rect(-60 + i * 6, r * (10 + gap), 6, 10), floors: 2, nonRes: 0, use: 'turar' }))) });
}
const rule = (id: string, d: Project) => UA_RULES.find(r => r.id === id)!.evaluate(derive(d), d);

describe('1. foydalanuvchi koʻcha profili', () => {
  it('worker derive dan oldin profillarni oladi', () => {
    const W: { onmessage?: (e: unknown) => Promise<void>; out: any[] } = { out: [] };
    const doc = { ...make('UA'), profiles: [{ id: 'u_5', name: '5,5', note: '', cat: 'otish', parts: [{ k: 'qatnov', w: 5.5, lanes: 2 }] }], streets: [{ id: 's1', axis: [[-100, -30], [100, -30]].map(p => fr.toGeo(p as XY)), profile: 'u_5' }] } as unknown as Project;
    (globalThis as any).self = { postMessage: (m: any) => W.out.push(m), location: { pathname: '/' }, navigator: { hardwareConcurrency: 1 } };
    return import('../../src/workers/compute.worker').then(async () => {
      const fresh = () => structuredClone(doc);   // plan keshi koʻcha roʻyxati boʻyicha — har safar yangi nusxa
      setUserProfiles([]);
      const bad = computePlan(fresh()).corridorArea; setUserProfiles(doc.profiles); const good = computePlan(fresh()).corridorArea; setUserProfiles([]);
      expect(good).toBeLessThan(bad);
      await (globalThis as any).self.onmessage({ data: { id: 1, doc: fresh() } });
      const r = W.out.find(m => m.id === 1); expect(r.error).toBeUndefined();
      expect(r.d.streetArea).toBeCloseTo(good, 0);
    });
  });
});

describe('2. saqlangan akso masshtabi', () => {
  it('ochish va qayta saqlash masshtabni siljitmaydi', () => {
    const cam = { userData: { s: 190 as number }, zoom: 2.5 };
    const v = { zoom: cam.zoom, half: orthoHalf(cam) };
    for (let i = 0; i < 5; i++) { cam.userData.s = orthoHalf(cam) * (1 + i); cam.zoom = 1; /* setView va boshqa harakatlar */ const q = savedOrtho(v); cam.userData.s = q.s; cam.zoom = q.zoom; expect(orthoHalf(cam)).toBeCloseTo(76, 6); }
  });
  it('eski koʻrinish (half yoʻq) — har safar bir xil; half saqlanadi', () => {
    expect(savedOrtho({ zoom: 2 })).toEqual(savedOrtho({ zoom: 2 }));
    const d = migrate({ ...make('UZ'), views: [{ id: 'v1', name: 'a', mode: 'axo', pos: [1, 2, 3], target: [0, 0, 0], zoom: 1, lens: 35, twoPoint: false, frame: 'erkin', half: 76 }] } as never);
    expect(d.views[0].half).toBe(76);
  });
});

describe('3. bitta qatordagi uylar', () => {
  it('guruhlash', () => { const g = rowGroups(5, [[0, 1], [1, 2]]); expect(g[0]).toBe(g[2]); expect(g[3]).not.toBe(g[4]); });
  it('qator ichida buzilish yoʻq; qatorlar 5 m boʻlsa — bor', () => {
    expect(rule('ua-fire-152', make('UA', 10)).status).toBe('pass');
    const bad = rule('ua-fire-152', make('UA', 5)); expect(bad.status).toBe('review'); expect(bad.value).toBeGreaterThan(0);
  });
  it('6.1.26 (koʻp seksiyali) bloklangan uylarga qoʻllanmaydi', () => { expect(rule('ua-gap-6118', make('UA', 10)).status).toBe('pass'); });
});

describe('4. bitta uy — bitta xonadon', () => {
  it('DBN: 12 uy = 12 xonadon, avtoturargoh talabi yoʻq (oʻz uchastkasida)', () => {
    const d = derive(make('UA')); expect(d.apartments).toBe(12); expect(d.parkingParts.kvartiralar ?? 0).toBeCloseTo(0);
  });
  it('dahasi «Turar joy» boʻlsa yoki dogʻi katta boʻlsa — uy emas', () => {
    expect(homeIds(make('UA', 10, 'turar')).size).toBe(0);
    const d = make('UA'); expect(homeIds({ ...d, buildings: [{ ...d.buildings[0], footprint: rect(0, 0, 40, 12) }] }).size).toBe(0);
  });
  it('koʻcha dahani boʻlsa: belgisiz boʻlakdagi uylar ham sanaladi', () => {
    const d = make('UA', 20), st = { id: 's1', axis: [[-100, 20], [100, 20]].map(q => fr.toGeo(q as XY)), profile: 'otish-8' };
    const x = migrate({ ...d, streets: [st] } as Project);
    expect(computePlan(x).blocks.some(b => b.labelId == null)).toBe(true); expect(homeIds(x).size).toBe(12);
  });
  it('ShNQ toʻplami oʻzgarmaydi', () => { const d = make('UZ'); expect(homeIds(d).size).toBe(0); expect(derive(d).apartments).not.toBe(12); });
});
