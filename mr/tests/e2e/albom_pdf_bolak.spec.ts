import { test, expect, rectSite } from './fx';

/** 10.12 (egasi: «ha» — albom PDF ni boʻlaklab chizish; 23:12 «yengillashtirish» — PDF bosqichi ham): «Albom — PDF» varaqlarni bittadan chizadi — jarayon oynasi («N / M varaq chizildi»)
 *  chizish davomida yangilanib turadi (avval hamma varaq bitta uzun vazifada chizilib, oyna qotardi); Esc / «Bekor qilish» — toʻxtatadi,
 *  fayl yuklanmaydi; oxirida PDF avvalgidek yuklanadi. */
type P = import('@playwright/test').Page;
const house = (page: P) => page.evaluate(() => {
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
/** har kadrda jarayon yozuvini yozib boradi — chizish davomida brauzer kadr chiza oladimi */
const sampleFrames = (page: P) => page.evaluate(() => { const w = window as any; w.__busyFrames = []; const f = () => { const t = document.querySelector('#shBusyN')?.textContent; if (t) w.__busyFrames.push(t); w.__busyRaf = requestAnimationFrame(f); }; f(); });

test('albom PDF: varaqlar bittadan chiziladi, jarayon koʻrinadi, bekor qilish mumkin', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]'); await page.click('#exGx');
  await expect(page.locator('#albumPick')).toBeVisible();
  await page.click('[data-pre=asosiy]'); await page.click('#apGo');
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const n = await page.locator('[data-sheet]').count(); expect(n).toBeGreaterThan(10);

  // 1) Esc — chizish toʻxtaydi, fayl yuklanmaydi, Varaqlar oynasi ochiq qoladi
  let downloads = 0; page.on('download', () => { downloads++; });
  // bosish va Esc bitta vazifada — birinchi varaq chizilishidan oldin (keyingi bosqichdagi varaqlar keshda boʻlmasin)
  const shown = await page.evaluate(() => { (document.querySelector('#shAlbum') as HTMLElement).click(); const v = !!document.querySelector('#shBusy'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return v; });
  expect(shown).toBe(true);
  await expect(page.locator('#shBusy')).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator('.toast, [role=status]').filter({ hasText: 'Albom bekor qilindi' }).first()).toBeVisible();
  await expect(page.locator('.gx.sh')).toBeVisible();
  await page.waitForTimeout(1000); expect(downloads).toBe(0);

  // 2) toʻliq: jarayon chizish davomida bir necha marta yangilanadi (kadrlar chiziladi), oxirida PDF yuklanadi
  await sampleFrames(page);
  const dl = page.waitForEvent('download', { timeout: 150_000 });
  await page.click('#shAlbum');
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/_albom\.pdf$/);
  const seen: string[] = await page.evaluate(() => { const w = window as any; cancelAnimationFrame(w.__busyRaf); return [...new Set(w.__busyFrames as string[])]; });
  expect(seen.length, seen.join(' | ')).toBeGreaterThanOrEqual(3);   // avval: bitta uzun vazifa — orada birorta kadr yoʻq edi
  expect(seen.every(t => t.includes(`/ ${n}`))).toBe(true);
  await expect(page.locator('#shBusy')).toHaveCount(0);

  // 3) PDF bosqichi ham boʻlaklab (ui/pdf.ts): «N / M sahifa PDF ga yozildi» chiqqanda «Bekor qilish» — fayl saqlanmaydi
  const before = downloads;
  await page.evaluate(() => { const mo = new MutationObserver(() => { if (/sahifa/.test(document.querySelector('#shBusyN')?.textContent ?? '')) { mo.disconnect(); (document.querySelector('#shBusyStop') as HTMLElement).click(); } }); mo.observe(document.body, { subtree: true, childList: true, characterData: true }); });
  await page.click('#shAlbum');
  await expect(page.locator('.toast').filter({ hasText: 'Albom bekor qilindi' }).first()).toBeVisible({ timeout: 60000 });
  await expect(page.locator('#shBusy')).toHaveCount(0);
  await page.waitForTimeout(2000); expect(downloads).toBe(before);
});
