import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
// 10.12: «Fasad va tom» / «Kvartiralar» qadamlarida tahrir — kvartira rejasi (planApartments) har tahrirda qayta hisoblanadimi
test('fasad: qadam ichida tahrir vaqti', async ({ page, context }) => {
  test.setTimeout(900_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(8000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const out: any[] = [];
    const t = async (name: string, act: () => void, ms = 2500) => { const t0 = performance.now(); act(); out.push([name, Math.round(performance.now() - t0)]); await wait(ms); };
    const go = (id: string) => (document.querySelector(`[data-step="${id}"]`) as HTMLElement).click();
    const B = () => e.store.doc.buildings;
    await t('hajm: qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: B()[0].id, patch: { floors: B()[0].floors + 1 } }));
    await t('fasad qadamini ochish', () => go('fasad'), 4000);
    await t('fasad: bino tanlash', () => { e.sel = B()[3].id; e.scene.select(B()[3].id); e.renderAll(); });
    await t('fasad: material oʻzgartirish', () => e.store.dispatch({ type: 'updateBuilding', id: B()[3].id, patch: { mat: 'gisht' } }));
    await t('fasad: yana material', () => e.store.dispatch({ type: 'updateBuilding', id: B()[3].id, patch: { mat: 'suvoq' } }));
    await t('fasad: balkon turi', () => e.store.dispatch({ type: 'updateBuilding', id: B()[3].id, patch: { bal: 'lodjiya' } }));
    await t('kvartira qadamini ochish', () => go('kvartira'), 4000);
    await t('kvartira: qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: B()[3].id, patch: { floors: B()[3].floors + 1 } }));
    await t('hajm qadamiga qaytish', () => go('hajm'));
    await t('hajm: qavat −1', () => e.store.dispatch({ type: 'updateBuilding', id: B()[3].id, patch: { floors: B()[3].floors - 1 } }));
    return out;
  });
  fs.writeFileSync('/tmp/loyiha/fasad.json', JSON.stringify(r));
  console.log(JSON.stringify(r));
});
