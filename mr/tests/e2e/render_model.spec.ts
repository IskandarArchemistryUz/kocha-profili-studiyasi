import { test, expect } from './fx';

test('3D model is centered, adjustable and creates local 2K views without an AI job', async ({ page }) => {
  const writes: string[] = [];
  await page.addInitScript(() => {
    localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', 'https://api.test');
  });
  await page.route('https://api.test/**', async r => {
    const path = new URL(r.request().url()).pathname;
    if (r.request().method() === 'POST' && path.startsWith('/render/')) writes.push(path);
    const headers = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = path === '/me' ? { id: 1, owner: false, email: 'a@example.test', balance: 2 } :
      path === '/render/config' ? { owner: false, enabled: true, engines: { nb3: { coins: 2 } }, maxSide: 2048, maxBytes: 8388608, maxRefs: 4 } : { items: [] };
    await r.fulfill({ headers, json });
  });
  await page.goto('./render.html?asosiy=1&p=model_examples');
  await page.locator('#ren-model').click();
  const modal = page.locator('#model-studio');
  const upload = modal.locator('input[type=file]');
  await upload.setInputFiles({ name: 'bad.obj', mimeType: 'text/plain', buffer: Buffer.from('no geometry') });
  await expect(modal.locator('[role=alert]')).toBeVisible();
  await upload.setInputFiles({ name: 'test.obj', mimeType: 'text/plain', buffer: Buffer.from(
    'g Wall FLAT_PART\nv 200000 100000 0\nv 220000 100000 0\nv 220000 100000 12000\nv 200000 112000 0\nf 1 2 3\nf 1 4 2\nf 1 3 4\nf 2 4 3\n') });
  await expect(modal.locator('canvas')).toBeVisible();
  await expect(modal.locator('#model-units')).toHaveValue('mm');
  await expect(modal.locator('#model-up')).toHaveValue('z');
  await modal.locator('#model-auto').click();
  await expect(modal.locator('.md-shot')).toHaveCount(5, { timeout: 30000 });
  await modal.locator('#model-use').click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator('#ren-sayr')).toHaveCount(0);
  const views = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve,reject) => {
      const req = indexedDB.open('archemistry-mr');
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    const rq = db.transaction('cache').objectStore('cache').get('render-src@model_examples');
    const sources = await new Promise<{img:string}[]>((resolve,reject)=>{
      rq.onsuccess=()=>resolve(rq.result.v); rq.onerror=()=>reject(rq.error);
    });
    db.close();
    const im=new Image(); im.src=sources[0].img; await im.decode();
    return [new Set(sources.map(s=>s.img)).size, im.naturalWidth, im.naturalHeight];
  });
  expect(views).toEqual([5,2048,1152]);
  expect(writes).toEqual([]);
});
