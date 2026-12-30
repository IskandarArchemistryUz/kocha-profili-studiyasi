import { test, expect } from './fx';
import { frame } from '../../src/core/geo';

declare const process: { env: { GX_SHOTS?: string } };

test('Aylanma kartasi orqali BRT markazini yopish va qayta ochish', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.goto('./');
  await page.click('#newP');
  await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300');
  await page.fill('#rh', '220');
  await page.click('#rectSite');
  const { toGeo } = frame(await page.evaluate(() => (window as any).__mr.store.doc.origin));
  await page.evaluate(({ main, side }) => {
    const { store } = (window as any).__mr;
    store.dispatch({ type: 'addStreet', axis: main, profile: 's-r4brt' });
    store.dispatch({ type: 'addStreet', axis: side, profile: 's-r2b' });
  }, {
    main: [toGeo([-150, 0]), toGeo([150, 0])],
    side: [toGeo([0, -110]), toGeo([0, 110])],
  });
  await page.click('[data-step=kocha]');
  await page.evaluate(() => {
    const scene = (window as any).__mr.scene;
    scene.setView('plan');
    scene.frameView(-20, 0, 95);
  });

  const card = page.locator('#tugunKarta');
  const transit = card.locator('#roundTransit');
  const open = async () => {
    const box = (await page.locator('#scene canvas').first().boundingBox())!;
    const p = await page.evaluate(() => {
      const scene = (window as any).__mr.scene;
      return scene.toScreen(0, 0, scene.H(0, 0));
    });
    await page.mouse.move(box.x + p.x, box.y + p.y);
    await page.mouse.click(box.x + p.x, box.y + p.y);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-t', 'jn');
  };
  const read = () => page.evaluate(() =>
    (window as any).__mr.store.doc.rounds.map((r: any) => [r.kind, r.transit]));
  const capture = async (name: string) => {
    if (!process.env.GX_SHOTS) return;
    await page.mouse.move(4, 4);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${process.env.GX_SHOTS}/${name}.png` });
  };

  await open();
  await card.locator('[data-rk=katta]').click();
  await expect(card).toBeHidden();
  await open();
  await expect(transit).toHaveValue('auto');
  await capture('halqa-karta');
  const phase = card.locator('#roundPhase');
  const green = page.locator('.ktg-s [data-state=go]');
  await phase.selectOption('1');
  await expect(green).toHaveCount(10);
  await phase.selectOption('2');
  await expect(green).toHaveCount(0);
  await phase.selectOption('3');
  await expect(green).toHaveCount(2);
  await expect(page.locator('.ktg-s [data-flow=transit][data-state=go]')).toHaveCount(2);
  await capture('halqa-signal');
  await phase.selectOption('4');
  await expect(green).toHaveCount(0);
  await phase.selectOption('0');
  await expect(page.locator('.ktg-s [data-flow]')).toHaveCount(0);
  await expect.poll(read).toEqual([['katta', undefined]]);

  await transit.selectOption('around');
  await expect.poll(read).toEqual([['katta', 'around']]);
  if (!(await card.isVisible())) await open();
  await expect(transit).toHaveValue('around');

  // Kichraytirilgan aylanmada tanlov saqlanadi. 12 m avtobus R 8 m ga sigʻmaydi.
  await card.locator('[data-rk=mini]').click();
  await expect(card).toBeHidden();
  await expect.poll(read).toEqual([['mini', 'around']]);
  await open();
  await expect(transit).toHaveValue('around');
  await expect(card.locator('.ktk-warn').filter({ hasText: 'Avtobus tasmaga' })).toBeVisible();
  await capture('halqa-tor');

  await card.locator('[data-rk=katta]').click();
  await expect(card).toBeHidden();
  await open();
  await transit.selectOption('auto');
  await expect.poll(read).toEqual([['katta', 'auto']]);
  if (!(await card.isVisible())) await open();
  await expect(transit).toHaveValue('auto');
  await expect(card.locator('.ktk-warn').filter({ hasText: 'Avtobus tasmaga' })).toHaveCount(0);
});
