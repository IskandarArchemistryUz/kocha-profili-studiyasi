/** Yakuniy reja: konstruktiv toʻrga moslangan koʻrinishi va nuqsonlari (22.12) */
import { signedArea, type XY } from './geo';
import { facadeMods, gridMods, MOD_W, type Module } from './facademods';
import { gridChecks, stepSet, structGrid } from './axes';
import { fixLiftAdj, liftAdj } from './liftadj';
import { finishPlan, planChecks, type GridSys, type RulePlan, type SecOpts } from './sectionplan';

/**
 * 22.12: rejaning yakuniy koʻrinishi va undagi nuqsonlar, planWithMix dagi tartib bilan: derazalar kvartira devorlari oʻqlariga, keyin konstruktiv toʻrga
 * moslanadi. Zanjir yoʻnalishini tanlash (sectionplan.chainOnce) shunga tayanadi: oraliq toʻrda oʻtgan rejada yakunda liftga tutash xona yoki oʻqdan
 * tashqari devor chiqishi mumkin (24 × 12,5 m seksiya, 120° burchak)
 */
export function finalPlan(plan0: RulePlan, ring0: XY[], blindAt: (p: XY) => boolean, size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): { plan: RulePlan; mods: Module[]; /** yashash xonasi liftga tutash kvartiralar */ lift: number; /** oʻtmagan tekshiruvlar (liftdan tashqari) */ fails: string[] } {
  const plan = structuredClone(plan0), R = plan.extRing ?? ring0, ring = signedArea(R) < 0 ? [...R].reverse() : R, topZ = so.topZ ?? 0;
  let mods = facadeMods(ring, blindAt, MOD_W, plan.axisLines, stepSet(gs.system, gs.seismic)); finishPlan(plan, mods, size, true); fixLiftAdj(plan, mods);
  const grid = structGrid(ring, plan, { sys: gs.system === 'frame' ? 'karkas' : 'monolit', seismic: gs.seismic, H: topZ + (so.floorH ?? 3), floors: so.floors ?? 1 }), m3 = plan.axisLines?.length ? gridMods(ring, blindAt, grid) : [];
  if (m3.length) { mods = m3; finishPlan(plan, m3, size, true); }
  return { plan, mods, lift: new Set(liftAdj(plan, mods).lift.map(h => h.apt)).size, fails: [...planChecks(plan, topZ, mods), ...gridChecks(grid, plan, mods, so.floors ?? 1)].filter(c => c.ok === false).map(c => c.id) };
}
