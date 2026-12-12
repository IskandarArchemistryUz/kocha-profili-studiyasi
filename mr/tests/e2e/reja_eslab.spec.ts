import { test, expect } from './fx';
import type { Page } from '@playwright/test';

/** 10.12: kvartira rejalari brauzer xotirasida (IndexedDB «mr-reja-kesh», workers/plankesh.ts) — loyiha qayta ochilganda hisob takrorlanmaydi */
const stored = (page: Page) => page.evaluate(() => new Promise<{ plans: number; proj: number }>(ok => {
  const r = indexedDB.open('mr-reja-kesh');
  r.onerror = () => ok({ plans: -1, proj: -1 });
  r.onsuccess = () => {
    const db = r.result; if (!db.objectStoreNames.contains('plans')) { db.close(); ok({ plans: 0, proj: 0 }); return; }
    const tx = db.transaction(['plans', 'proj']), a = tx.objectStore('plans').count(), p = tx.objectStore('proj').count();
    tx.oncomplete = () => { db.close(); ok({ plans: a.result, proj: p.result }); };
  };
}));
const ready = (page: Page) => page.waitForFunction(() => { const m = (window as any).__mr; return !!m?.last && m.last.d.buildings === m.store.doc.buildings.length && m.last.d.apartments > 0; }, null, { timeout: 120_000, polling: 200 });
const kpi = (page: Page) => page.evaluate(() => { const d = (window as any).__mr.last.d; return { n: d.apartments, by: d.aptByRooms, pop: d.population }; });

test('reja keshi: sahifa yangilangach rejalar brauzer xotirasidan oʻqiladi, koʻrsatkichlar oʻsha', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '260'); await page.fill('#rh', '220'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await page.click('[data-gpre=barselona]'); await page.click('#gridApply');
  await page.click('[data-step=hajm]'); await page.click('#genAll');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.length > 6, null, { timeout: 60_000 });
  await ready(page);
  const k1 = await kpi(page);
  expect(await page.evaluate(() => (window as any).__mr.compute.stats.stored), 'yangi loyihada xotiradan oʻqiladigan narsa yoʻq').toBe(0);
  // yozish — hisobdan 2 s keyin (ketma-ket tahrirlarda bitta yozuv)
  await expect.poll(async () => (await stored(page)).plans, { timeout: 30_000 }).toBeGreaterThan(0);
  const s1 = await stored(page); expect(s1.proj).toBe(1);

  // sahifa yangilanadi: oʻsha loyiha ochiladi, rejalar xotiradan keladi
  await page.reload();
  await page.waitForFunction(() => (window as any).__mr?.store?.doc?.buildings?.length > 6, null, { timeout: 60_000 });
  await ready(page);
  expect(await kpi(page)).toEqual(k1);
  expect(await page.evaluate(() => (window as any).__mr.compute.stats.stored)).toBe(s1.plans);
  // qayta yozilgandan keyin ham oʻsha yozuvlar (ortiqcha yoki yetishmagan reja yoʻq)
  await page.waitForTimeout(3500);
  expect(await stored(page)).toEqual(s1);

  // tahrir: bitta binoda qavat +2 — natija yangilanadi, xotirada loyihaning faqat joriy rejalari qoladi
  await page.evaluate(() => { const m = (window as any).__mr, b = m.store.doc.buildings.find((x: any) => x.floors - x.nonRes >= 3); m.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors + 2 } }); });
  await page.waitForFunction(n => (window as any).__mr.last?.d.apartments !== n, k1.n, { timeout: 120_000, polling: 200 });
  await page.waitForTimeout(3500);
  const s2 = await stored(page); expect(s2.proj).toBe(1); expect(s2.plans).toBeGreaterThan(0); expect(s2.plans).toBeLessThanOrEqual(s1.plans + 2);
});
