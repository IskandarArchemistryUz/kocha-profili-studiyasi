import { test, expect } from './fx';
import type { Page } from '@playwright/test';

/**
 * Koʻchani bosib turish (22.12, egasi: «koʻchani ushlab turib, uni faqat Koʻchasozga oʻtkazib tahrirlash mumkinmi? Koʻcha, daraxt, boshqa» va
 * «birorta obyektni ushlab turib, oʻshanga alohida buyruq bersa ham»): bosib turilsa — koʻchaning oynasi, birinchi tugmasi (Enter ham) Koʻchasozni shu koʻcha bilan ochadi;
 * qisqa bosish avvalgidek kartani ochadi; qoʻl surilsa — sahna aylanadi. Koʻchasozda daraxti olib tashlangan tasma Master reja sahnasida ham daraxtsiz qoladi.
 */
const boshla = async (page: Page): Promise<void> => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); ed.store.dispatch({ type: 'addStreet', axis: [[o[0] - 60 / mx, o[1]], [o[0] + 60 / mx, o[1]]], profile: 'mahalla-15' }); });
  await page.click('[data-step=kocha]');
};
const scr = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, (window as any).__mr.scene.H(x, y) + 0.8), [x, y]);
/** Bosib turish, keyin oynadagi «Koʻchasozda tahrirlash» */
const ushla = async (page: Page, x: number, y: number): Promise<void> => { const s = await scr(page, x, y); await page.mouse.move(s.x, s.y); await page.mouse.down(); await expect(page.locator('.oq-k')).toBeVisible(); await page.mouse.up(); };
const kochasoz = async (page: Page): Promise<void> => { await ushla(page, 30, 0); await page.click('#oqXizmat'); await expect(page.locator('#ksWin')).toBeVisible(); };
/** Ushlab turilganda chizilgan halqalar: [x, y, radius] ekran nuqtasida */
const halqaYoz = (page: Page): Promise<void> => page.evaluate(() => {
  const w = window as any; w.__halqa = [];
  new MutationObserver(ms => { for (const m of ms) { const k = m.target as Element, q = k.querySelector?.('.kt-h') as SVGElement | null; if (!q || !k.classList.contains('kt') || !k.classList.contains('on') || k.classList.contains('tayyor')) continue; const b = k.getBoundingClientRect(), t = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(q.getAttribute('transform') ?? ''); if (t && q.style.display !== 'none') w.__halqa.push([+t[1] + b.left, +t[2] + b.top, +q.querySelector('.kt-y')!.getAttribute('r')!]); } })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
});
/** «Buyruq» yoqiq: bosib turish obyekt oynasini ochadi. Saytdagi sukut — oʻchiq (agent/buyruq/yoqiq.ts), uning sinovi oxirida */
const yoqiq = (page: Page): Promise<void> => page.addInitScript(() => localStorage.setItem('lab-buyruq', '1'));
const kamera = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify((window as any).__mr.scene.getCamera()));
const daraxt = (page: Page): Promise<number> => page.evaluate(() => (window as any).__mr.streetTrees());

test('koʻcha bosib turilsa — oynasi, birinchi tugmasi Koʻchasoz; qisqa bosish kartani ochadi; surilsa — bekor', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await yoqiq(page); await boshla(page); await halqaYoz(page);
  // bosib turish: koʻrsatkich atrofida halqa toʻladi, keyin koʻchaning oynasi; birinchi tugmasi — Koʻchasoz, oʻsha koʻcha bilan
  const n0 = await scr(page, 30, 0); await ushla(page, 30, 0); const hq = await page.evaluate(() => (window as any).__halqa as [number, number, number][]); expect(new Set(hq.map(String)).size).toBe(1);   // bitta halqa, bitta joyda
  expect(Math.hypot(hq[0][0] - n0.x, hq[0][1] - n0.y)).toBeLessThan(1.5); expect(hq[0][2]).toBe(21);
  await expect(page.locator('.oq-h b')).toHaveText('Koʻcha 1'); await expect(page.locator('.oq-u .oq-t button').first()).toHaveText('Koʻchasozda tahrirlash'); await expect(page.locator('#ksWin')).toHaveCount(0);
  await expect(page.locator('#klKarta')).toHaveCount(0);   // qoʻyib yuborish — alohida bosish emas
  await page.click('#oqXizmat'); await expect(page.locator('#ksWin')).toBeVisible(); await expect(page.locator('.ksw-hd b')).toHaveText('Koʻcha 1'); await expect(page.locator('.oq')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(page.locator('#ksWin')).toHaveCount(0);
  // buyruq yozilmagan boʻlsa, Enter ham shu tugma
  await ushla(page, 30, 0); await expect(page.locator('#oqMatn')).toBeFocused(); await page.keyboard.press('Enter'); await expect(page.locator('#ksWin')).toBeVisible(); await expect(page.locator('.oq')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(page.locator('#ksWin')).toHaveCount(0);
  // sahna yana aylanadi: bosib surilsa — oyna ham, kontur ham yoʻq
  const k0 = await kamera(page); let s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.mouse.move(s.x + 80, s.y + 30, { steps: 4 });
  await page.waitForTimeout(800); await expect(page.locator('.oq')).toHaveCount(0); await expect(page.locator('#ksWin')).toHaveCount(0); await page.mouse.up();
  expect(await kamera(page)).not.toBe(k0);
  // qisqa bosish — karta
  s = await scr(page, 30, 0); await page.mouse.click(s.x, s.y); await expect(page.locator('#klKarta')).toBeVisible(); await expect(page.locator('.oq')).toHaveCount(0);
  // yopilayotgan (soʻnayotgan) karta sahnani toʻsmaydi: shu zahoti qilingan bosish sahnaga tegadi
  s = await scr(page, 30, 45); expect(await page.evaluate(async ([x, y]) => { const k = document.querySelector('#klKarta')!.getBoundingClientRect(), ustida = x > k.left && x < k.right && y > k.top && y < k.bottom; document.getElementById('klX')!.click(); await new Promise(r => setTimeout(r, 0)); return [ustida, document.elementFromPoint(x, y)?.tagName]; }, [s.x, s.y])).toEqual([true, 'CANVAS']);
  // koʻchadan tashqarida — oʻsha joydagi daha, Koʻchasoz tugmasi yoʻq
  await ushla(page, 30, 45); await expect(page.locator('.oq-h b')).toHaveText(/^D-\d+$/); await expect(page.locator('#oqXizmat')).toHaveCount(0); await page.keyboard.press('Escape'); await expect(page.locator('.oq')).toHaveCount(0);
  // boshqa qadamda ham shu harakat
  await page.click('[data-step=hajm]'); await kochasoz(page);
  await expect(page.locator('.rail [data-step=hajm]')).toHaveAttribute('aria-current', 'step');
  expect(errs).toEqual([]);
});

test('Koʻchasozda daraxt olib tashlansa — Master reja sahnasida ham yoʻqoladi', async ({ page }) => {
  test.setTimeout(90_000);
  await yoqiq(page); await boshla(page); expect(await daraxt(page)).toBeGreaterThan(5);
  await kochasoz(page);
  await expect.poll(() => !!page.frame({ url: /kochasoz\.html/ })).toBe(true); const f = page.frame({ url: /kochasoz\.html/ })!;
  await f.waitForFunction(() => (window as any).__ks?.id === 'b'); await expect(page.locator('#kswApply')).toBeEnabled();
  await f.evaluate(() => { const i = (window as any).__ks.m.inst; i.setState({ els: i.state.els.map((e: any) => [e[0], e[1], { ...e[2], daraxt: false }]) }); });
  await expect(page.locator('#kswSt')).toContainText('qoʻllanmagan'); await page.click('#kswApply');
  await expect(page.locator('#ksWin')).toHaveCount(0); await expect.poll(() => daraxt(page)).toBe(0);
  await page.click('#undo'); await expect.poll(() => daraxt(page)).toBeGreaterThan(5);
});

test('«Buyruq» oʻchiq (saytdagi sukut): koʻcha bosib turilsa — toʻgʻridan-toʻgʻri Koʻchasoz; boshqa obyektda hech narsa; tugma va Ctrl+K yoʻq', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await boshla(page); await expect(page.locator('#undo')).toBeVisible(); await expect(page.locator('#buyruqTb, #buyruqBtn')).toHaveCount(0);
  await page.keyboard.press('Control+k'); await expect(page.locator('#buyruqPanel')).toHaveCount(0);
  await halqaYoz(page); let s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down(); await expect(page.locator('#ksWin')).toBeVisible(); await page.mouse.up();
  expect(await page.evaluate(() => (window as any).__halqa.length)).toBeGreaterThan(0);   // halqa toʻldi
  await expect(page.locator('.ksw-hd b')).toHaveText('Koʻcha 1'); await expect(page.locator('.oq')).toHaveCount(0); await expect(page.locator('#klKarta')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(page.locator('#ksWin')).toHaveCount(0); await expect(page.locator('.kt.on')).toHaveCount(0);
  // qoʻyib yuborilgach sahna yana suriladi
  const k0 = await kamera(page); await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.mouse.move(s.x + 80, s.y + 30, { steps: 4 }); await page.mouse.up(); expect(await kamera(page)).not.toBe(k0);
  // oʻng tugma: koʻchada Koʻchasoz bandi, dahada buyruq bandi yoʻq
  s = await scr(page, 30, 0); await page.mouse.click(s.x, s.y, { button: 'right' }); await expect(page.locator('.cmenu button').first()).toHaveText('Koʻchasozda tahrirlash'); await page.keyboard.press('Escape'); await expect(page.locator('.cmenu')).toHaveCount(0);
  s = await scr(page, 30, 45); await page.mouse.click(s.x, s.y, { button: 'right' }); await expect(page.locator('.cmenu')).toBeVisible(); await expect(page.locator('.cmenu')).not.toContainText('Buyruq'); await page.keyboard.press('Escape');
  await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up(); await expect(page.locator('.oq, #ksWin')).toHaveCount(0);
  expect(errs).toEqual([]);
});
