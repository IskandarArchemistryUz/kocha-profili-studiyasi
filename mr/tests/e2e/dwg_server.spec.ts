import { test, expect } from './fx';

test('DWG faqat rozilik bilan yuboriladi, bekor qilish oldingi relyefni saqlaydi', async ({ page }) => {
  const uploads: string[] = [], modules: string[] = [];
  const dxf = Buffer.from(['0','SECTION','2','ENTITIES', ...[[5000,7000,410],[5100,7000,411],[5000,7100,412],[5100,7100,413]]
    .flatMap(([x,y,z]) => [0,'POINT',10,x,20,y,30,z]), 0,'ENDSEC',0,'EOF'].join('\n'));
  const file = { name: 'sample.dwg', mimeType: 'application/octet-stream', buffer: Buffer.from('AC1032sample') };
  page.on('request', r => { if (/libredwg|dwg-reader/.test(r.url())) modules.push(r.url()); });
  await page.route('**/dwg/convert', async route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { enabled: true } });
    uploads.push(req.postDataBuffer()?.toString() ?? '');
    expect(req.method()).toBe('POST');
    expect(req.url()).toBe(new URL('/dwg/convert', page.url()).href);
    expect(req.headers()['content-type']).toBe('application/octet-stream');
    if (uploads.length === 2) return route.fulfill({ status: 429 });
    await route.fulfill({ status: 200, contentType: 'application/dxf', headers: { 'content-length': String(dxf.length) }, body: dxf });
  });
  await page.goto('./');
  await page.click('#newP'); await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await expect(page.locator('#secJoy')).toBeAttached();
  if (await page.getAttribute('#secJoy','aria-expanded') === 'false') await page.click('#secJoy');
  const pick = async () => {
    const fc = page.waitForEvent('filechooser');
    await page.click('#topoAdd');
    await (await fc).setFiles(file);
    await expect(page.locator('#dwg-upload')).toBeVisible();
  };
  await pick();
  expect(uploads).toHaveLength(0);
  await page.click('#dwg-decline');
  await expect(page.locator('#topoAdd')).toBeEnabled();
  expect(uploads).toHaveLength(0);
  await pick();
  await page.click('#dwg-upload');
  await page.selectOption('#dwg-xy','1');
  await page.selectOption('#dwg-z','1');
  await page.click('#dwg-use');
  await expect(page.locator('#topoSt')).toContainText('sample.dwg');
  const topo = () => page.evaluate(() => (window as any).__mr.store.doc.topo);
  const first = await topo();
  expect(first).toMatchObject({ nPts: 4, zmin: 410, zmax: 413 });
  await pick(); await page.click('#dwg-upload');
  await expect(page.locator('#topoAdd')).toBeEnabled();
  expect(await topo()).toEqual(first);
  expect(uploads).toEqual(['AC1032sample', 'AC1032sample']);
  expect(modules).toHaveLength(0);
});

test('DWG tayyor boʻlmasa fayl yuborilmaydi va DXF saqlanadi', async ({ page }) => {
  const methods: string[] = [];
  await page.route('**/dwg/convert', async route => {
    methods.push(route.request().method());
    await route.fulfill({ json: { enabled: false } });
  });
  await page.goto('./');
  await page.click('#newP'); await page.click('#newP-mr');
  await page.click('[data-step=uchastka]');
  await expect.poll(() => methods).toEqual(['GET']);
  await expect(page.locator('#topoWaiting')).toBeAttached();
  const picker = page.waitForEvent('filechooser');
  await page.evaluate(() => (window as any).__mr.pickTopo());
  const input = (await picker).element();
  const accept = await input.getAttribute('accept');
  expect(accept).toContain('.dxf');
  expect(accept).not.toContain('.dwg');
  expect(methods).toEqual(['GET']);
});
