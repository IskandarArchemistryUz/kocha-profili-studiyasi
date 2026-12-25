import { test, expect } from './fx';

/* 25.12.2026 (egasi): Windows da `contextmenu` oʻng tugma QOʻYIB YUBORILGANDA, yaʼni ilova menyusi ochilib boʻlgandan keyin keladi va
   kursor ostidagi yangi elementga (menyuga) tushadi. Linux va macOS da u bosilganda keladi, shuning uchun bu yerda Windows tartibi qoʻlda takrorlanadi. */
test('oʻng tugma: sahnada faqat ilova menyusi, brauzerniki chiqmaydi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-view=axo]');
  const bb = (await page.locator('#scene canvas').boundingBox())!, x = bb.x + bb.width * 0.62, y = bb.y + bb.height * 0.32;
  // brauzer menyusi ochilarmidi: hodisa bekor qilinmasa — ha
  const brauzer = (px: number, py: number) => page.evaluate(([a, b]) => { const el = document.elementFromPoint(a!, b!)!; return { ochiladi: el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: a, clientY: b })), menyuda: !!el.closest('.cmenu') }; }, [px, py]);

  // bino ustida
  await page.mouse.click(x, y, { button: 'right' });
  await expect(page.locator('.cmenu')).toContainText('Qavat qoʻshish');
  expect(await brauzer(x + 2, y + 2), 'menyu ochilgan zahoti').toEqual({ ochiladi: false, menyuda: true });
  // ochiq menyuning oʻzida yana oʻng tugma
  await page.mouse.click(x + 20, y + 40, { button: 'right' });
  expect(await brauzer(x + 20, y + 40), 'ochiq menyu ustida').toEqual({ ochiladi: false, menyuda: true });
  await page.keyboard.press('Escape'); await expect(page.locator('.cmenu')).toHaveCount(0);

  // oʻng tugma bilan surib, panel ustida qoʻyib yuborish
  const p = (await page.locator('.panel').boundingBox())!, px = p.x + p.width / 2, py = p.y + p.height / 2;
  await page.mouse.move(x, y); await page.mouse.down({ button: 'right' }); await page.mouse.move(px, py, { steps: 5 }); await page.mouse.up({ button: 'right' });
  expect((await brauzer(px, py)).ochiladi, 'surish panel ustida tugadi').toBe(false);
  // panelning oʻzida bosilsa brauzer menyusi (nusxalash, qoʻyish) joyida qoladi
  await page.mouse.click(px, py, { button: 'right' });
  expect((await brauzer(px, py)).ochiladi, 'panelda oʻzgarish yoʻq').toBe(true);
});
