import { test, expect } from './fx';
import { mock, newStore, SK, TOKEN, openShare } from './jamoa_fx';

test('Ulashish: egasi taklif qiladi va havola yoqadi → muharrir saqlaydi → mehmon faqat koʻradi', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  page.on('dialog', d => void d.accept());
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  const pid = page.url().split('#/p/')[1];
  await page.waitForFunction(() => !!(window as any).__mr?.store);

  /* egasi: loyiha hali faqat brauzerda — avval bulutga */
  await openShare(page);
  const dlg = page.locator('#shareDlg');
  await expect(dlg).toBeVisible();
  await dlg.locator('#shareToCloud').click();
  await expect(dlg.locator('#shareEmail')).toBeVisible({ timeout: 20_000 });
  expect(st.rows.get(pid)).toMatchObject({ version: 1, type: 'master' });

  /* taklif: muharrir */
  await dlg.locator('#shareEmail').fill('Vali@Mail.uz');
  await dlg.locator('#shareRoleNew').selectOption('edit');
  await dlg.locator('#shareAdd').click();
  await expect(dlg.locator('#shareMsg')).toContainText('taklif xati yuborildi');
  await expect(dlg.locator('#shareMembers li')).toHaveCount(1);
  await expect(dlg.locator('#shareMembers li')).toContainText('vali@mail.uz');
  expect(st.mails).toEqual(['Vali@Mail.uz']);
  expect(st.members.get('vali@mail.uz')).toBe('edit');

  /* koʻrish havolasi */
  await dlg.locator('#shareLinkOn').click();
  await expect(dlg.locator('#shareLink')).toHaveValue(new RegExp(`#/l/${TOKEN}$`));
  const linkUrl = await dlg.locator('#shareLink').inputValue();
  await dlg.locator('#shareClose').click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator('.save')).toContainText('bulutda', { timeout: 20_000 });   // sinxron qayta ulangan

  /* muharrir — boshqa brauzer */
  const base = new URL('.', page.url()).href;
  const c2 = await browser.newContext({ baseURL: base });
  const p2 = await c2.newPage();
  await mock(p2, st, 'vali@mail.uz');
  await p2.goto('./#/');
  const card = p2.locator(`#sharedCards [data-shared-id="${pid}"]`);
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText('Muharrir');
  await expect(card).toContainText('ali@mail.uz');
  await card.click();
  await p2.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p2.locator('.save')).toContainText('bulutda', { timeout: 20_000 });
  // oʻzgarish: egasining loyihasiga /collab orqali saqlanadi
  await p2.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Muharrir oʻzgartirdi' }));
  await expect.poll(() => st.rows.get(pid)?.version, { timeout: 30_000 }).toBe(2);
  expect(st.calls).toContain(`vali@mail.uz POST /collab/${SK}/commit`);
  expect(st.calls.some(c => c.startsWith('vali@mail.uz POST /projects/'))).toBe(false);
  // «Ulashish» — aʼzoga sozlama emas, maʼlumot
  await openShare(p2);
  await expect(p2.locator('#shareWho')).toContainText('ali@mail.uz');
  await expect(p2.locator('#shareRole')).toContainText('Muharrir');
  await expect(p2.locator('#shareEmail')).toHaveCount(0);
  await p2.locator('#shareClose').click();
  // loyihalar sahifasida — «ulashilgan» belgisi bilan, «Men bilan ulashilgan» boʻlimida takrorlanmaydi
  await p2.goto('./#/');
  await expect(p2.locator(`[data-pid="${pid}"] [data-shared="edit"]`)).toBeVisible({ timeout: 20_000 });
  await expect(p2.locator('#sharedCards')).toHaveCount(0);
  await c2.close();

  /* mehmon — hisobsiz, havola bilan */
  const c3 = await browser.newContext({ baseURL: base });
  const p3 = await c3.newPage();
  await mock(p3, st, null);
  await p3.goto(linkUrl);
  await p3.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p3.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p3.locator('.save')).toContainText('faqat koʻrish', { timeout: 20_000 });
  const before = st.rows.get(pid)!.version;
  await p3.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Mehmon buzmoqchi' }));
  await p3.waitForTimeout(6000);   // sinxron kechikishi 4 s — hech narsa ketmasligi kerak
  expect(st.rows.get(pid)!.version).toBe(before);
  expect(st.calls.filter(c => c.startsWith('mehmon') && !c.includes(' GET '))).toEqual([]);
  await c3.close();

  /* havola oʻchirilsa — ishlamaydi */
  st.link = null;
  const c4 = await browser.newContext({ baseURL: base });
  const p4 = await c4.newPage();
  await mock(p4, st, null);
  await p4.goto(linkUrl);
  await p4.waitForURL(/#\/$/, { timeout: 30_000 });
  await c4.close();
});

test('Ulashish: izohchi saqlay olmaydi; taklif qilinmagan odamga loyiha ochilmaydi', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  const pid = page.url().split('#/p/')[1];
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await openShare(page);
  await page.locator('#shareToCloud').click();
  await page.locator('#shareEmail').fill('sami@mail.uz');
  await page.locator('#shareAdd').click();
  await expect(page.locator('#shareMembers li')).toHaveCount(1);
  expect(st.members.get('sami@mail.uz')).toBe('comment');
  const base = new URL('.', page.url()).href;

  const c2 = await browser.newContext({ baseURL: base });
  const p2 = await c2.newPage();
  await mock(p2, st, 'sami@mail.uz');
  await p2.goto(`./#/s/${SK}`);
  await p2.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p2.locator('.save')).toContainText('faqat koʻrish', { timeout: 20_000 });
  await p2.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Izohchi' }));
  await p2.waitForTimeout(6000);
  expect(st.rows.get(pid)!.version).toBe(1);
  expect(st.calls.filter(c => c.startsWith('sami') && c.includes('POST'))).toEqual([]);
  await c2.close();

  const c3 = await browser.newContext({ baseURL: base });
  const p3 = await c3.newPage();
  await mock(p3, st, 'gani@mail.uz');
  await p3.goto(`./#/s/${SK}`);
  await p3.waitForURL(/#\/$/, { timeout: 30_000 });
  await expect(p3.locator('#sharedCards')).toHaveCount(0);
  await c3.close();
});

test('Ulashish: tor ekranda (1024 px) belgi oʻrniga «Sozlamalar» menyusida', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await mock(page, newStore(), 'ali@mail.uz');
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(page.locator('#teamPop')).toBeHidden();
  await page.locator('#prefPop').click();
  await expect(page.locator('#shareMenu')).toBeVisible();
  await page.locator('#shareMenu').click();
  await expect(page.locator('#shareDlg #shareToCloud')).toBeVisible();
  // oyna tor ekranga sigʻadi
  const b = await page.locator('#shareDlg').boundingBox();
  expect(b!.x).toBeGreaterThanOrEqual(0); expect(b!.x + b!.width).toBeLessThanOrEqual(1024);
});
