import { expect, test } from './fx';

// The origin is 185 m away. The floor plate is 48 × 20 m, the roof sits 21 m above grade.
const obj = [
  'g Walls FLAT_PART', 'usemtl Facade',
  'v -209000 -50000 0', 'v -161000 -50000 0', 'v -161000 -30000 0', 'v -209000 -30000 0',
  'v -209000 -50000 21000', 'v -161000 -50000 21000', 'v -161000 -30000 21000', 'v -209000 -30000 21000',
  'f 4 3 2 1', 'f 5 6 7 8', 'f 1 2 6 5', 'f 2 3 7 6', 'f 3 4 8 7', 'f 4 1 5 8',
].join('\n');

test('Joyshunos • markazdan uzoq OBJ avtomatik joylashadi, birlikni almashtirish va qayta ochish', async ({page}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(/overpass|kumi\.systems|mail\.ru|private\.coffee/, r => r.fulfill({json:{elements:[]}}));
  await page.route(/elevation-tiles-prod/, r => r.fulfill({path: 'tests/e2e/fixtures/terrarium.png'}));
  await page.goto('./joyshunos.html?asosiy=1#/axo');
  await page.waitForFunction(() => !!(window as any).joyAxo?.inp, undefined, {timeout: 45_000});
  const picker = page.waitForEvent('filechooser');
  await page.locator('#axModel').click({timeout: 45_000});
  await (await picker).setFiles({ name: 'Example.obj', mimeType: 'text/plain', buffer: Buffer.from(obj) });
  const toolbar = page.locator('#joyModelTools');
  await expect(toolbar).toBeVisible();
  await expect(toolbar.locator('summary')).toContainText('mm');
  await toolbar.locator('summary').click();
  await expect(toolbar.locator('[name=up]')).toHaveValue('z');
  await expect(toolbar.locator('output')).toHaveText('48 × 20 × 21 m');
  const pos = await page.evaluate(() => {
    const a = (window as any).joyAxo;
    let first: any;
    a.exportState().model.traverse((o: any) => { if (o.isMesh && !first) first = o; });
    first.updateWorldMatrix(true, false);
    first.geometry.computeBoundingBox();
    return first.geometry.boundingBox.clone().applyMatrix4(first.matrixWorld).getCenter(a.scene.position.clone()).toArray();
  });
  expect(pos[0]).toBeCloseTo(0);
  expect(pos[2]).toBeCloseTo(0);
  const offsets = await page.evaluate(() => {
    const a = (window as any).joyAxo;
    return [260, 340, 0].map(gap => {
      a.setExplode(gap > 0, gap || 260);
      const root = a.exportState().model;
      root.updateWorldMatrix(true, false);
      return Math.abs(a.ctl.target.y - root.matrixWorld.elements[13] - 10.5);
    });
  });
  for (const offset of offsets) expect(offset).toBeLessThan(.01);
  await toolbar.locator('[name=up]').selectOption('y');
  await expect(toolbar.locator('output')).toHaveText('48 × 21 × 20 m');
  await page.reload();
  await expect(toolbar).toBeVisible({timeout: 45_000});
  await toolbar.locator('summary').click();
  await expect(toolbar.locator('[name=up]')).toHaveValue('y');
  await toolbar.locator('[data-auto]').click();
  await expect(toolbar.locator('[name=up]')).toHaveValue('z');
  await page.locator('#axModel').locator('..').locator('button').last().click();
  await expect(toolbar).toHaveCount(0);
});

test('Joyshunos • DXF chizmasini xaritaga tashlash va qayta ochish', async ({page}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(/overpass|kumi\.systems|mail\.ru|private\.coffee/, r => r.fulfill({json:{elements:[]}}));
  await page.route(/elevation-tiles-prod/, r => r.fulfill({path: 'tests/e2e/fixtures/terrarium.png'}));
  await page.goto('./joyshunos.html?asosiy=1#/axo');
  await page.waitForFunction(() => !!(window as any).joyAxo?.inp, undefined, {timeout: 45_000});
  const dxf = [
    '0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC',
    '0','SECTION','2','ENTITIES','0','LWPOLYLINE','70','1',
    '10','0','20','0','10','40000','20','0','10','40000','20','10000','0','ENDSEC','0','EOF',
  ].join('\n');
  await page.locator('#joyAxoView').evaluate((host, text) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([text], 'Plan.dxf'));
    host.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  }, dxf);
  const toolbar = page.locator('#joyModelTools');
  await expect(toolbar).toBeVisible({timeout: 20_000});
  await toolbar.locator('summary').click();
  await expect(toolbar.locator('output')).toHaveText('40 × 10 × 0 m');
  await toolbar.locator('[data-rotate]').click();
  expect(await page.evaluate(() => (window as any).joyAxo.modelRot)).toBe(15);
  await page.reload();
  await expect(toolbar).toBeVisible({timeout: 45_000});
  await toolbar.locator('summary').click();
  await expect(toolbar.locator('output')).toHaveText('40 × 10 × 0 m');
  expect(await page.evaluate(() => (window as any).joyAxo.modelRot)).toBe(15);
});
