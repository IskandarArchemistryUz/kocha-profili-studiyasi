import { test, expect } from './fx';

/**
 * 09.12 (egasi): Qatlamlar oynasi — (1) toifalarda «Hammasini oʻchirish» bosilsa kalitlar oʻchadi va tugma «Hammasini yoqish»ga almashadi;
 * (2) hudud cheklovlari turi boʻyicha alohida kalit (faqat sahna); (3) 1-qadam cheklovlar roʻyxatida tanlangan qatori bor guruh ham yigʻiladi.
 */
const fc = (features: unknown[]) => JSON.stringify({ type: 'FeatureCollection', features });

test('qatlamlar: toifalarni hammasini oʻchirish, cheklovlar alohida qatlam, guruhni yigʻish', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
  const feats = await page.evaluate(() => {
    const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (a: number, b: number) => [o[0] + a / mx, o[1] + b / 111132];
    const sq = (x: number, y: number, w = 20) => [[g(x, y), g(x + w, y), g(x + w, y + w), g(x, y + w)]];
    let n = 0; const add = (id: string, kind: string, extra = {}) => m.store.dispatch({ type: 'addLimit', limit: { id, kind, status: 'saqlanadi', src: 'qolda', rings: sq(-260 + 45 * n++, 60), ...extra } });
    add('o1', 'obyekt'); add('q1', 'qabriston');
    for (let i = 0; i < 7; i++) add(`b${i}`, 'boshqa', { status: 'buziladi' });
    add('w1', 'suv');
    m.renderPanel();
    const F = (x: number, t: string) => ({ type: 'Feature', properties: { turi: t }, geometry: { type: 'Polygon', coordinates: [[...sq(x, 300, 60)[0], g(x, 300)]] } });
    return [F(-500, 'Koʻp kvartirali uy'), F(-420, 'Noturar'), F(-340, 'Noturar')];
  });

  // (3) tanlangan qatori bor guruh yigʻiladi va yana ochiladi
  const secL = page.locator('#secLimits'); if (await secL.getAttribute('aria-expanded') === 'false') await secL.click();
  await page.evaluate(() => (window as any).__mr.pickLimit('b1'));
  const hd = page.locator('#limList [data-llg=boshqa]');
  await expect(hd).toHaveAttribute('aria-expanded', 'true');
  await hd.click();
  await expect(page.locator('#limList [data-llg=boshqa]')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#limList [data-lim=b1]')).toBeHidden();
  await page.locator('#limList [data-llg=boshqa]').click();
  await expect(page.locator('#limList [data-lim=b1]')).toBeVisible();
  // yangi tanlov — guruhi oʻzi ochiladi
  await page.locator('#limList [data-llg=boshqa]').click();
  await page.evaluate(() => (window as any).__mr.pickLimit('b2'));
  await expect(page.locator('#limList [data-lim=b2]')).toBeVisible();
  await page.evaluate(() => (window as any).__mr.pickLimit(null));

  // (1) «Hammasini oʻchirish» — kalitlar oʻchadi, tugma almashadi
  await page.click('#layPop'); await page.locator('#ulSec').waitFor();
  await page.setInputFiles('#ulFile', { name: 'kadastr.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(fc(feats)) });
  await page.click('#ulKind button:has-text("Yerdan foydalanish")');
  await page.selectOption('#ulCat', 'turi');
  await page.click('#ulOk');
  await page.locator('#ulList [data-ul] button[aria-label=Sozlash]').first().click();
  await expect(page.locator('.ulcats [data-cat] .switch.on')).toHaveCount(2);
  await page.locator('.ulset button:has-text("Hammasini oʻchirish")').click();
  await expect(page.locator('.ulcats [data-cat] .switch.on')).toHaveCount(0);
  await expect(page.locator('.ulset button:has-text("Hammasini yoqish")')).toBeVisible();
  await page.locator('.ulset button:has-text("Hammasini yoqish")').click();
  await expect(page.locator('.ulcats [data-cat] .switch.on')).toHaveCount(2);

  // (2) hudud cheklovlari — turi boʻyicha kalitlar, faqat sahnada; hisob oʻzgarmaydi
  const lay = page.locator('#limLay');
  await expect(lay.locator('[data-limk]')).toHaveCount(4);
  await expect(lay.locator('[data-limk=boshqa] b')).toHaveText('7');
  const limObjs = () => page.evaluate(() => { let n = 0; (window as any).__mr.scene.world.traverse((o: any) => { if (o.userData.limit) n++; }); return n; });
  const before = await limObjs();
  await lay.locator('[data-limk=boshqa] .switch').click();
  await expect(page.locator('#limLay [data-limk=boshqa] .switch')).not.toHaveClass(/\bon\b/);
  await expect(page.locator('#limLayNote')).toBeVisible();
  expect(await page.evaluate(() => [...(window as any).__mr.scene.limitHidden])).toEqual(['boshqa']);
  expect(await limObjs()).toBeLessThan(before);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.limits.length)).toBe(10);
  await page.locator('#limLayAll').click();   // «Hammasini yoqish»
  await expect(page.locator('#limLay [data-limk] .switch.on')).toHaveCount(4);
  await page.locator('#limLayAll').click();   // «Hammasini oʻchirish»
  await expect(page.locator('#limLay [data-limk] .switch.on')).toHaveCount(0);
  await expect(page.locator('#limLayAll')).toHaveText('Hammasini yoqish');
  // brauzerda saqlanadi
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mr-limhide') ?? '[]').length)).toBe(4);
});
