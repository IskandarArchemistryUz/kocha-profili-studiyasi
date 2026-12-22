import { test, expect } from './fx';

/**
 * 22.12 (egasi): «Mebelirovkani master rejadan olib tashlaymiz, uni Binokorga qoldiramiz … faqat kvartiralarga boʻlsak yetadi».
 * Panel eskizi va albom: kvartira chegarasi, turi, maydoni; xona, mebel va ularning tahriri yoʻq (ichki tekshiruv rejimida ham).
 * Eski loyihada saqlangan ichki tahrir maʼlumoti oʻchib ketmaydi.
 */
const ICHI = '[data-furn], [data-shkaf], [data-norm], path[fill="url(#tile)"]';
for (const [w, dark, dev] of [[1440, false, false], [1024, true, true]] as const) test(`qavat faqat kvartiralarga boʻlinadi · ${w}px${dark ? ' · tungi' : ''}${dev ? ' · tekshiruv rejimi' : ''}`, async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  if (dev) await page.addInitScript(() => { try { localStorage.setItem('mr-dev', '1'); } catch { /* */ } });
  await page.addInitScript(() => { try { localStorage.setItem('mr-plan-look', '{"furn":true}'); } catch { /* */ } });   // avval «Mebel» yoqilgan brauzer
  await page.setViewportSize({ width: w, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.click('[data-step=kvartira]');
  await expect(page.locator('#aptPlan')).toContainText('xonadon');
  await expect(page.locator('#planBox svg path[data-apt]').first()).toBeAttached();
  await expect(page.locator('#planBox svg').locator(ICHI)).toHaveCount(0);

  await page.click('#planEditBtn');
  const svg = page.locator('#albPlan svg'), flats = svg.locator('path[data-apt]');
  await expect(flats.first()).toBeAttached();
  const n = await flats.count(); expect(n).toBeGreaterThan(2);
  await expect(svg.locator(ICHI)).toHaveCount(0);
  for (const nom of ['dahliz', 'yotoqxona', 'oshxona-mehmonxona']) await expect(svg.locator('text', { hasText: nom })).toHaveCount(0);
  await expect(svg.locator('text', { hasText: /^\dx$/ })).toHaveCount(n);
  await expect(page.locator('#albFurn, #albNormCnt, #albPass40')).toHaveCount(0);
  if (process.env.GX_SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.GX_SHOTS}/bolinish_${w}${dark ? 'd' : 'l'}.png` }); }

  // kvartirani tanlash: boʻlish va xonalar soni ishlaydi, xona tahriri yoʻq
  await flats.first().dispatchEvent('click');
  await expect(page.locator('#albSplit')).toBeEnabled();
  await expect(page.locator('#albInner, #albInNone, #albWalls, #albRooms, #albIn40, #albInNorm')).toHaveCount(0);
  const k = (await svg.locator('text', { hasText: /^A · \dx$/ }).textContent())!.includes('1x') ? 2 : 1;
  await page.click(`#albR${k}`);
  await expect(page.locator('#albSave')).toBeEnabled();
  await expect(svg.locator(ICHI)).toHaveCount(0);
  await page.click('#albSave');

  // eski loyiha: kvartirada ichki tahrir saqlangan — yangi tahrirdan keyin ham turadi
  await page.click('#albClose');
  await page.evaluate(() => { const S = (window as any).__mr.store, b = S.doc.buildings.find((x: any) => x.planEdit), e = structuredClone(b.planEdit); e.apts[e.apts.length - 1].inner = { flip: true }; S.dispatch({ type: 'updateBuilding', id: b.id, patch: { planEdit: e } }); });
  await page.click('#planEditBtn');
  await expect(svg.locator(ICHI)).toHaveCount(0);
  await flats.first().dispatchEvent('click'); await page.click(`#albR${k === 1 ? 2 : 1}`);
  await page.click('#albSave');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.buildings.flatMap((b: any) => b.planEdit?.apts ?? []).filter((a: any) => a.inner?.flip).length)).toBe(1);

  // oq-qora uslub va koʻndalang kesim avvalgidek
  await page.click('#albMono');
  expect(await flats.first().getAttribute('fill')).toBe('#ffffff');
  await page.click('#albMono');
  await page.click('[data-view=kesim]');
  await expect(svg.locator('text', { hasText: 'koʻndalang kesim' })).toBeAttached();
  await expect(svg.locator('text', { hasText: '22.12' })).toBeAttached();
  expect(errs).toEqual([]);
});
