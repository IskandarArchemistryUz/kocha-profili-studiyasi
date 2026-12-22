import { test, expect, rectSite } from './fx';
import { mock, newStore, SK, openShare, openTeam } from './jamoa_fx';

/** 01.12 (jamoa ishi): «Jamoa» paneli — rejaga izoh (nuqta), javob, hal qilindi; dahani biriktirish va holat. Soxta server — jamoa_fx.ts */
test('Jamoa: egasi rejaga izoh qoʻyadi va daha biriktiradi → izohchi javob yozadi, oʻz dahasi holatini oʻzgartiradi', async ({ page, browser }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  page.on('dialog', d => void d.accept());
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/, { timeout: 60_000 });
  const pid = page.url().split('#/p/')[1];
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  // uchastka 200 × 160 m va oʻrtasidan koʻcha → ikki daha (D-1, D-2)
  await page.click('[data-step=uchastka]');
  await rectSite(page, 200, 160);
  await page.evaluate(() => {
    const mr = (window as any).__mr, [lng, lat] = mr.store.doc.origin, k = 1 / 111320, kx = k / Math.cos(lat * Math.PI / 180);
    mr.store.dispatch({ type: 'addStreet', axis: [[lng - 110 * kx, lat], [lng + 110 * kx, lat]], profile: 'mahalla-15' });
  });

  /* bulutda boʻlmagan loyiha: panel sababini aytadi va «Ulashish» ga olib boradi */
  await openTeam(page);
  await expect(page.locator('#teamPanel #tmGate')).toBeVisible({ timeout: 20_000 });
  await page.locator('#tmShare').click();
  await expect(page.locator('#teamPanel')).toHaveCount(0);
  await page.locator('#shareDlg #shareToCloud').click();
  await page.locator('#shareEmail').fill('sami@mail.uz');
  await page.locator('#shareAdd').click();
  await expect(page.locator('#shareMembers li')).toHaveCount(1);
  await page.locator('#shareClose').click();

  /* izoh: «+ Izoh» → rejada joy → matn + masʼul */
  await openTeam(page);
  await expect(page.locator('#tmEmpty')).toBeVisible({ timeout: 20_000 });
  const before = await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc));
  await page.locator('#tmAdd').click();
  const sc = (await page.locator('#scene').boundingBox())!;
  await page.mouse.click(sc.x + sc.width * 0.45, sc.y + sc.height * 0.5);
  await expect(page.locator('#tmNew')).toBeVisible();
  await expect(page.locator('#tmDraftPin')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc))).toBe(before);   // bosish rejaga taʼsir qilmagan
  await page.locator('#tmNewText').fill('Bu yerda piyoda yoʻlagi tor <b>emas</b>');
  await page.locator('#tmNewWho').selectOption('sami@mail.uz');
  await page.locator('#tmNewSend').click();
  const th = page.locator('.tm-th[data-th="1"]');
  await expect(th).toBeVisible();
  await expect(th.locator('.tm-txt').first()).toHaveText('Bu yerda piyoda yoʻlagi tor <b>emas</b>');   // HTML emas — matn
  await expect(th).toContainText('sami@mail.uz');
  await expect(page.locator('.tm-pin[data-cid="1"]')).toBeVisible();
  expect(st.comments[0]).toMatchObject({ author: 'ali@mail.uz', assignee: 'sami@mail.uz', parent: null });
  const an = st.comments[0].anchor as { x: number; y: number; step: number };
  expect(Number.isFinite(an.x) && Number.isFinite(an.y)).toBe(true);
  expect(an.step).toBeGreaterThanOrEqual(1);
  // nuqta kamera bilan birga suriladi (ekranda qotib qolmaydi)
  const p0 = (await page.locator('.tm-pin[data-cid="1"]').boundingBox())!;
  await page.mouse.move(sc.x + sc.width * 0.6, sc.y + sc.height * 0.3);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => { const b = await page.locator('.tm-pin[data-cid="1"]').boundingBox(); return b ? Math.abs(b.x - p0.x) + Math.abs(b.y - p0.y) : 0; }, { timeout: 10_000 }).toBeGreaterThan(3);

  /* dahalar: birinchi dahaga masʼul */
  await page.locator('#tmTabU').click();
  const rows = page.locator('.tm-u');
  await expect(rows.first()).toBeVisible();
  const n = await rows.count();
  expect(n).toBeGreaterThan(1);
  const code = (await rows.first().getAttribute('data-u'))!, code2 = (await rows.nth(1).getAttribute('data-u'))!;
  expect(code).toMatch(/^D-\d+(\.\d+)?$/);
  await rows.first().locator('select[data-unit]').selectOption('sami@mail.uz');
  await expect.poll(() => st.assigns.get(code)?.email).toBe('sami@mail.uz');
  await rows.nth(1).locator('select[data-status]').selectOption('review');
  await expect.poll(() => st.assigns.get(code2)?.status).toBe('review');

  /* 08.12: qadamlar — 13 qadam; 11-qadamga masʼul, holat va eslatma; dahalar roʻyxatiga aralashmaydi */
  await page.locator('#tmTabQ').click();
  await expect(page.locator('.tm-q')).toHaveCount(13);
  const q11 = page.locator('.tm-q[data-q="iqtisod"]');
  await expect(q11).toContainText('Iqtisodiyot');
  await q11.locator('select[data-qstep]').selectOption('sami@mail.uz');
  await expect.poll(() => st.assigns.get('q/iqtisod')?.email).toBe('sami@mail.uz');
  await q11.locator('select[data-qstatus]').selectOption('doing');
  await expect.poll(() => st.assigns.get('q/iqtisod')?.status).toBe('doing');
  await q11.locator('input[data-qnote]').fill('Sotuv narxini tekshirish');
  await q11.locator('input[data-qnote]').press('Enter');
  await expect.poll(() => st.assigns.get('q/iqtisod')?.note).toBe('Sotuv narxini tekshirish');
  await expect(q11.locator('.tm-meta')).toContainText('ali');
  await page.locator('#tmTabU').click();
  await expect(page.locator('.tm-u[data-u="q/iqtisod"]')).toHaveCount(0);
  await expect(page.locator('.tm-u')).toHaveCount(n);
  await page.locator('#tmClose').click();
  await expect(page.locator('#tmPins')).toHaveCount(0);   // panel yopilsa nuqtalar ham ketadi

  // egasining kutayotgan saqlashi bulutga yetib boradi: aks holda u izohchi loyihani ochayotgan paytda tushib, unda «Bulutda yangiroq nusxa bor» oynasi
  // chiqadi va keyingi bosishlarni toʻsadi (sekin mashinada shunday boʻlardi)
  await page.evaluate(async () => { const ed = (window as any).__mr; await ed.saver.flush(); await ed.cloud.flush(); });
  /* izohchi */
  const base = new URL('.', page.url()).href;
  const c2 = await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 900 } });
  const p2 = await c2.newPage();
  await mock(p2, st, 'sami@mail.uz');
  await p2.goto(`./#/s/${SK}`);
  await p2.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 60_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await openTeam(p2);
  const t2 = p2.locator('.tm-th[data-th="1"]');
  await expect(t2).toBeVisible({ timeout: 20_000 });
  await p2.locator('.tm-pin[data-cid="1"]').click();   // nuqtani bosish — mavzuni ochadi
  await expect(t2).toHaveClass(/on/);
  await expect(t2.locator('[data-act="del"]')).toHaveCount(0);   // birovning izohini oʻchira olmaydi
  await t2.locator('textarea').fill('Kengaytiraman');
  await t2.locator('[data-act="reply"]').click();
  await expect(t2.locator('.tm-re')).toHaveCount(1);
  expect(st.comments[1]).toMatchObject({ parent: 1, author: 'sami@mail.uz', body: 'Kengaytiraman' });
  await t2.locator('[data-act="resolve"]').click();
  await expect.poll(() => st.comments[0].resolvedBy).toBe('sami@mail.uz');
  await expect(p2.locator('#tmDone')).toBeVisible();
  // dahalar: masʼulni oʻzgartira olmaydi; faqat oʻziga biriktirilgan daha holati
  await p2.locator('#tmTabU').click();
  const mine = p2.locator(`.tm-u[data-u="${code}"]`), other = p2.locator(`.tm-u[data-u="${code2}"]`);
  await expect(mine.locator('select[data-unit]')).toBeDisabled();
  await expect(mine.locator('select[data-status]')).toBeEnabled();
  await expect(other.locator('select[data-status]')).toBeDisabled();
  await mine.locator('select[data-status]').selectOption('doing');
  await expect.poll(() => st.assigns.get(code)?.status).toBe('doing');
  expect(st.assigns.get(code)?.email).toBe('sami@mail.uz');
  // qadamlar: izohchi faqat oʻziga biriktirilgan qadamni «Tekshiruvda» qiladi; «Tayyor» ni boshqa aʼzo qoʻysa — «Tekshirdi»
  await p2.locator('#tmTabQ').click();
  const m11 = p2.locator('.tm-q[data-q="iqtisod"]');
  await expect(m11.locator('select[data-qstep]')).toBeDisabled();
  await expect(m11.locator('select[data-qstatus]')).toBeEnabled();
  await expect(p2.locator('.tm-q[data-q="uchastka"] select[data-qstatus]')).toBeDisabled();
  await expect(m11.locator('input[data-qnote]')).toHaveValue('Sotuv narxini tekshirish');
  await m11.locator('select[data-qstatus]').selectOption('review');
  await expect.poll(() => st.assigns.get('q/iqtisod')?.status).toBe('review');
  expect(st.calls.filter(c => c.startsWith('sami') && /upload|commit/.test(c))).toEqual([]);   // izohchi rejani oʻzgartirmagan
  await c2.close();
  await openTeam(page);
  await page.locator('#tmTabQ').click();
  const o11 = page.locator('.tm-q[data-q="iqtisod"]');
  await expect(o11.locator('select[data-qstatus]')).toHaveValue('review', { timeout: 20_000 });
  await o11.locator('select[data-qstatus]').selectOption('done');
  await expect(o11.locator('.tm-meta .ok')).toContainText('ali');   // ✓ Tekshirdi: ali
  // 09.12 (namuna A): qadam sarlavhasi ostida «Masʼul · holat» (oxirida: qadam almashsa loyiha saqlanadi — izohchi sahifasida «yangi versiya» oynasi chiqmasin; bepul qadamlarda — 7+ toʻlov oynasini ochishi mumkin)
  await page.locator('#tmTabQ').click();
  const q1 = page.locator('.tm-q[data-q="uchastka"]');
  await q1.locator('select[data-qstep]').selectOption('sami@mail.uz');
  await expect.poll(() => st.assigns.get('q/uchastka')?.email).toBe('sami@mail.uz');
  await q1.locator('select[data-qstatus]').selectOption('review');
  await expect.poll(() => st.assigns.get('q/uchastka')?.status).toBe('review');
  await page.locator('#tmClose').click();
  await page.click('[data-step=uchastka]');
  await expect(page.locator('#stepOwner')).toContainText('sami');
  await expect(page.locator('#stepOwner')).toContainText('Tekshiruvda');
  await page.click('[data-step=kocha]');
  await expect(page.locator('#stepOwner')).toContainText('Masʼul biriktirish');
  await page.locator('#stepOwner').click();
  await expect(page.locator('#tmTabQ')).toHaveAttribute('aria-selected', 'true');
  await page.locator('.tm-q[data-q="uchastka"] select[data-qstatus]').selectOption('done');   // boshqa aʼzo (egasi) — tekshirdi
  await expect.poll(() => st.assigns.get('q/uchastka')?.status).toBe('done');
  await page.locator('#tmClose').click();
  await page.click('[data-step=uchastka]');
  await expect(page.locator('#stepOwner .so-ok')).toContainText('ali');   // ✓ Tekshirdi: ali
});

test('Jamoa: havola bilan ochilgan loyihada izohlar yoʻq; tor ekranda panel «Sozlamalar» menyusidan', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await openShare(page);
  await page.locator('#shareToCloud').click();
  await page.locator('#shareLinkOn').click();
  const url = await page.locator('#shareLink').inputValue();
  await page.locator('#shareClose').click();
  // yangi loyihada daha yoʻq
  await openTeam(page);
  await page.locator('#tmTabU').click();
  await expect(page.locator('#tmNoUnits')).toBeVisible({ timeout: 20_000 });

  const c2 = await browser.newContext({ baseURL: new URL('.', page.url()).href, viewport: { width: 1024, height: 800 } });
  const p2 = await c2.newPage();
  await mock(p2, st, null);
  await p2.goto(url);
  await p2.waitForURL(/#\/p\/p_/, { timeout: 60_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p2.locator('#teamPop')).toBeHidden();
  await p2.locator('#prefPop').click();
  await p2.locator('#teamMenu').click();
  await expect(p2.locator('#teamPanel #tmGate')).toContainText('Havola orqali');
  const b = (await p2.locator('#teamPanel').boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(1024);
  expect(st.calls.filter(c => c.startsWith('mehmon') && c.includes('/comments'))).toEqual([]);
  await c2.close();
});
