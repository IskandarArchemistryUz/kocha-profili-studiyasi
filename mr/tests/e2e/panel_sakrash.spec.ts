import { test, expect } from './fx';
import type { Page } from '@playwright/test';
import * as fs from 'node:fs';

/** 23.12 (egasi): «qavat qoʻshsam yoki tomda nimadir oʻzgartirsam, panel tepaga chiqib ketadi» — bosilgan boshqaruv ekrandagi joyida qoladi */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json';
const ochish = async (page: Page) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.goto('./'); await page.setInputFiles('#file', { name: 'a.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
};
/** `sel` ni panel oʻrtasiga keltirib bosadi; tugma ekranda necha piksel siljigani */
const bos = async (page: Page, sel: string) => {
  const joy = () => page.evaluate(q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().top : NaN; }, sel);
  await page.evaluate(q => document.querySelector(q)!.scrollIntoView({ block: 'center' }), sel); const a = await joy(); await page.locator(sel).first().click(); await page.waitForTimeout(700); return Math.abs(await joy() - a);
};

test('Panel: qiymat oʻzgarganda bosilgan tugma joyida qoladi, ochilgan boʻlim yopilmaydi', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message)); await ochish(page);
  // 1) bino oynasi: qavat va stilobat ustiga oshirish, ketma-ket
  await page.click('[data-step=hajm]');
  await page.evaluate(() => { const m = (window as any).__mr, id = m.store.doc.buildings.find((b: any) => !b.hall && !b.z0 && b.floors > 4).id; m.sel = id; m.scene.select(id); m.renderAll(); });
  const oshir = (id: string) => `.panel .stepper:has(#${id}) button:last-child`;
  for (const s of [oshir('iFloors'), oshir('iFloors'), oshir('iZ0'), oshir('iZ0')]) expect(await bos(page, s), s).toBeLessThan(3);
  // 2) qadam paneli: id siz boʻlim ochiq qoladi, tugma siljimaydi
  await page.evaluate(() => { const m = (window as any).__mr; m.sel = null; m.scene.select(null); m.renderAll(); }); await page.click('[data-step=kvartira]');
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('.panel .body details').forEach(d => { d.open = true; })); await page.waitForTimeout(100);
  const n = () => page.locator('.panel .body details[open]').count(), oldin = await n(); expect(oldin).toBeGreaterThan(1);
  expect(await bos(page, '#apt3d button:nth-child(3)')).toBeLessThan(3); expect(await n()).toBe(oldin);
  expect(errs).toEqual([]);
});

test('Panel: hisob ketayotganda qisqa chizilsa ham, natija kelgach oʻsha joyga qaytadi; foydalanuvchi aylantirsa — uniki', async ({ page }) => {
  test.setTimeout(120_000); await ochish(page); await page.click('[data-step=kvartira]');
  const r = await page.evaluate(async () => {
    const m = (window as any).__mr, B = () => document.querySelector('.panel .body')!, kadr = () => new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q))), asl = m.panelBody;
    const qisqa = async () => { m.panelBody = (_s: unknown, b: HTMLElement) => { b.append('hisoblanmoqda'); }; m.renderPanel(); m.panelBody = asl; await kadr(); const t = B().scrollTop; m.renderPanel(); await kadr(); return t; };
    B().scrollTop = 200; await kadr(); const kesik = await qisqa(), a = B().scrollTop; B().scrollTop = 90; await kadr(); await qisqa(); return { kesik, a, b: B().scrollTop };
  });
  expect(r).toEqual({ kesik: 0, a: 200, b: 90 });
});
