import { test, expect } from './fx';

/** Toretslar (22.12, core/ends.ts): qoʻshnigacha masofaga qarab oynali yoki oynasiz (ShNQ 2.07.01-23, 79-band, 2-jadval); panelda qoʻlda belgilash va koʻrinish */
test('toretslar: yaqin seksiyalar uchi oynasiz, uzoqlashsa oynali; qoʻlda belgilash', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.getByRole('button', { name: 'Qoʻyish' }).first().click();   // uchastka 120 × 100 m — 5-qadam ochiladi
  // ikki 9 qavatli seksiya toretsi bilan 10 m oraliqda
  const id = await page.evaluate(() => {
    const mr = (window as any).__mr, [lng, lat] = mr.store.doc.origin, kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110574;
    const R = (x: number) => [[0, 0], [30, 0], [30, 15], [0, 15]].map(([a, b]) => [lng + (a + x) / kx, lat + b / ky]);
    mr.store.dispatch({ type: 'addBuilding', footprint: R(0), floors: 9 });
    mr.store.dispatch({ type: 'addBuilding', footprint: R(40), floors: 9 });
    return mr.store.doc.buildings[0].id as string;
  });
  await page.locator('[data-step=hajm]').first().click();
  await page.evaluate(i => { const mr = (window as any).__mr; mr.sel = i; mr.scene.select(i); mr.renderAll(); }, id);
  const ends = page.locator('#iEnds'), near = ends.locator('[data-end="1"]'), far = ends.locator('[data-end="3"]');
  await expect(far).toHaveAttribute('data-win', '1');
  await expect(near).toHaveAttribute('data-win', '0');
  await expect(near).toContainText('10');
  await expect(page.locator('#iEndLook [data-endlook=relyef]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#iEndLook [data-endlook=naqsh]').click();
  await expect(page.locator('#iEndLook [data-endlook=naqsh]')).toHaveAttribute('aria-pressed', 'true');
  // qoʻlda oynali — avtoga qaytarish
  await near.locator('[data-endset=oynali]').click();
  await expect(near).toHaveAttribute('data-win', '1');
  await near.locator('[data-endset=avto]').click();
  await expect(near).toHaveAttribute('data-win', '0');
  // qoʻshni uzoqlashdi (40 m) — oyna oʻzi qaytadi, bekor qilinsa yana oynasiz
  await page.evaluate(() => { const mr = (window as any).__mr, b = mr.store.doc.buildings[1], [, lat] = mr.store.doc.origin, kx = 111320 * Math.cos(lat * Math.PI / 180);
    mr.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: b.footprint.map(([x, y]: number[]) => [x + 30 / kx, y]) } }); });
  await expect(near).toHaveAttribute('data-win', '1');
  await page.evaluate(() => (window as any).__mr.store.undo());
  await expect(near).toHaveAttribute('data-win', '0');
});

test('DBN: ikki derazali yon devor orasidagi 9 m va 20 m talab inspektorda koʻrinadi', async ({ page }) => {
  // Ilk kirishda izohlar yopiq. Ogohlantirishni matn bilan birga ekranda ham tekshiramiz.
  await page.addInitScript(() => { sessionStorage.setItem('sodda-test','1'); localStorage.removeItem('lab-izoh'); });
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr');
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.getByRole('button', { name: 'Qoʻyish' }).first().click();
  const id = await page.evaluate(() => {
    const { store } = (window as any).__mr, [lng, lat] = store.doc.origin;
    store.dispatch({ type:'setSettings', patch:{ normSet:'UA' } });
    for (const dx of [0,39]) {
      const footprint = [[0,0],[30,0],[30,15],[0,15]].map(([x,y]) => [lng+(dx+x)/(111320*Math.cos(lat*Math.PI/180)), lat+y/110574]);
      store.dispatch({ type:'addBuilding', footprint, floors:9 });
    }
    return store.doc.buildings[0].id as string;
  });
  await page.locator('[data-step=hajm]').first().click();
  await page.evaluate(i => { const mr = (window as any).__mr; mr.sel = i; mr.scene.select(i); mr.renderAll(); }, id);
  const near = page.locator('#iEnds [data-end="1"]');
  await expect(near).toHaveAttribute('data-win','1');
  await expect(page.locator('html')).not.toHaveClass(/\bizohli\b/);
  await expect(near.locator('.sub')).toBeVisible();
  await expect(near).toContainText('9');
  await expect(near).toContainText('20');
  await expect(near).toContainText('masofa meʼyordan kam');
  await near.locator('[data-endset=oynasiz]').click();
  await expect(near).not.toContainText('masofa meʼyordan kam');
  await near.locator('[data-endset=avto]').click();
  await expect(near).toContainText('20');
  await expect(near.locator('.sub')).toBeVisible();
});
