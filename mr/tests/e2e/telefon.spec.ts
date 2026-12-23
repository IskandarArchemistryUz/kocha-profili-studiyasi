import { test, expect, type Page } from './fx';
import { mock, newStore } from './jamoa_fx';
import { readFileSync } from 'fs';
import { gunzipSync, gzipSync } from 'zlib';

/* 23.12 (egasi: «Ilova kodini boshlasa boʻladi») — Master reja telefonda: koʻrish, tekshirish, javob berish.
   Qabul testi: chizma butun ekranda, pastda toʻrt boʻlim, raqam va meʼyorlar Labning oʻz hisobidan, savol rejadagi joyga bogʻlanadi. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const T = (page: Page, s: string) => page.locator(`.tel ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) });
  await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.tel .tel-past'), null, { timeout: 90_000 });
  await page.waitForTimeout(900);
}
/** bino markazining ekrandagi joyi (tom sathi) */
const binoJoy = (page: Page): Promise<{ id: string; x: number; y: number; f: number }> => page.evaluate(() => {
  const m = (window as any).__mr, d = m.store.doc, [ox, oy] = d.origin, kx = 111320 * Math.cos(oy * Math.PI / 180);
  const past = document.querySelector('.tel .tel-vq')!.getBoundingClientRect().top;
  for (const b of d.buildings) {
    const x = b.footprint.reduce((s: number, p: number[]) => s + (p[0] - ox) * kx, 0) / b.footprint.length, y = b.footprint.reduce((s: number, p: number[]) => s + (p[1] - oy) * 111320, 0) / b.footprint.length;
    const s = m.scene.toScreen(x, y, 0);
    if (s.x > 40 && s.x < 330 && s.y > 90 && s.y < past - 60 && m.scene.pickBuilding(s.x, s.y) === b.id) return { id: b.id, x: s.x, y: s.y, f: b.floors };
  }
  throw new Error('bino topilmadi');
});

test('telefon: chizma butun ekranda, toʻrt boʻlim, hech narsa ekrandan chiqmaydi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page);
  const k = await page.evaluate(() => { const r = document.querySelector('#scene canvas')!.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  expect(k).toEqual([0, 0, 390, 844]);
  for (const s of ['.top', '.rail', '.panel.sp', '.kpibar', '.tb', '.mapctl']) await expect(page.locator(s).first(), s).toBeHidden();
  await expect(T(page, '.tel-past button')).toHaveText([/Reja/, /Savollar/, /Meʼyorlar/, /Raqamlar/]);
  for (const b of ['reja', 'savol', 'meyor', 'raqam']) {
    await T(page, `.tel-past [data-b=${b}]`).tap(); await page.waitForTimeout(550);
    const yomon = await page.evaluate(() => { const out: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.tel button, .tel [role=slider], .tel input, .tel textarea')) {
      const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[data-yon]')) continue;
      if (r.left < -.5 || r.right > innerWidth + .5) out.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) out.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); }
      if (document.documentElement.scrollWidth > innerWidth) out.push('yon skroll'); return out; });
    expect(yomon, b).toEqual([]);
    // uchastkaning toʻrt burchagi varaq ustidagi ochiq qismda koʻrinadi
    await expect.poll(() => page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc, kx = 111320 * Math.cos(d.origin[1] * Math.PI / 180), past = document.querySelector('.tel .tel-vq')!.getBoundingClientRect().top;
      return d.site.rings[0].every((a: number[]) => { const s = m.scene.toScreen((a[0] - d.origin[0]) * kx, (a[1] - d.origin[1]) * 111320, 0); return s.x > 0 && s.x < innerWidth && s.y > 52 && s.y < past + 2; }); }), { timeout: 8000, message: `${b}: uchastka koʻrinadi` }).toBe(true);
  }
  expect(errs).toEqual([]);
});

test('telefon: meʼyorlar va raqamlar Labning oʻz hisobidan', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page);
  // seksiya tekshiruvlari fonda tugaydi — raqamlar Lab hisobi bilan birga yangilanadi
  await T(page, '.tel-past [data-b=meyor]').tap();
  const hisob = () => page.evaluate(() => { const m = (window as any).__mr, r = m.allRules(true) as { status: string }[]; const n = (x: string) => r.filter(q => q.status === x).length; return { fail: n('fail'), pass: n('pass'), review: n('review'), apt: m.last.d.apartments, gfa: Math.round(m.last.d.gfa) }; });
  await expect.poll(async () => { const h = await hisob(), u = await T(page, '.tel-ulm').innerText(), q = await T(page, '[data-meyor][data-st=fail]').count(), b = await T(page, '.tel-past [data-b=meyor] .tel-son').innerText(); return h.fail > 0 && u.includes(`${h.pass} mos`) && u.includes(`${h.review} koʻrib chiqish`) && q === h.fail && b === String(h.fail); }, { timeout: 30_000 }).toBe(true);
  const s = await hisob();
  await T(page, '[data-meyor][data-st=fail]').first().tap();
  await expect(T(page, '.tel-manba')).not.toBeEmpty();
  await T(page, '.tel-past [data-b=raqam]').tap();
  const son = async (k: string) => Number((await T(page, `[data-son=${k}]`).innerText()).replace(/\D/g, ''));
  expect(await son('apt')).toBe(s.apt); expect(await son('gfa')).toBe(s.gfa);
  expect(errs).toEqual([]);
});

test('telefon: bino bosilsa kartasi ochiladi, qavat taklifi loyihani oʻzgartirmaydi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page);
  const oldin = await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc)), b = await binoJoy(page);
  await page.touchscreen.tap(b.x, b.y);
  const cz = T(page, '[role=slider][data-cz=qavat]'); await expect(cz).toHaveAttribute('aria-valuenow', String(b.f));
  await expect(T(page, '#telTaklif')).toBeDisabled();
  await cz.focus(); await page.keyboard.press('ArrowRight');
  await expect(cz).toHaveAttribute('aria-valuenow', String(b.f + 1)); await expect(T(page, '#telTaklif')).toBeEnabled();
  await expect(T(page, '[data-farq=gfa]')).toHaveText(/^\+/, { timeout: 30_000 });
  await T(page, '[data-yop]').tap();
  expect(await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc))).toBe(oldin);
  expect(errs).toEqual([]);
});

test('telefon: chizma ekrandan yoʻqolib qolmaydi', async ({ page }) => {
  test.setTimeout(150_000); await och(page);
  const c = await page.context().newCDPSession(page), p = (t: string, x: number, y: number) => c.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y }] } as never);
  for (let k = 0; k < 4; k++) { await p('touchStart', 60, 300); for (let i = 1; i <= 8; i++) await p('touchMove', 60 + i * 38, 300 + i * 30); await p('touchEnd', 0, 0); await page.waitForTimeout(150); }
  await page.waitForTimeout(700);
  const ichida = await page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc, v = document.querySelector('.tel .tel-vq')!.getBoundingClientRect().top, q = m.scene.pick(195, (52 + v) / 2), r = d.site.rings[0], kx = 111320 * Math.cos(d.origin[1] * Math.PI / 180);
    const xs = r.map((a: number[]) => (a[0] - d.origin[0]) * kx), ys = r.map((a: number[]) => (a[1] - d.origin[1]) * 111320); return q[0] >= Math.min(...xs) - 2 && q[0] <= Math.max(...xs) + 2 && q[1] >= Math.min(...ys) - 2 && q[1] <= Math.max(...ys) + 2; });
  expect(ichida).toBe(true);
});

test('telefon: «Toʻliq koʻrinish» kompyuterdagi ekranni ochadi va qaytadi', async ({ page }) => {
  test.setTimeout(150_000); await och(page);
  await T(page, '#telMenyu').tap(); await T(page, '#telToliq').tap();
  await page.waitForFunction(() => (window as any).__mr?.last && !document.querySelector('.tel'), null, { timeout: 60_000 });
  await expect(page.locator('.panel.sp')).toBeVisible();
  await page.locator('#telQayt').tap();
  await expect(T(page, '.tel-past')).toBeVisible({ timeout: 60_000 });
});

test('telefon: savol rejadagi joyga bogʻlanadi, javob yoziladi', async ({ page }) => {
  test.setTimeout(240_000); const errs = xatolar(page), st = newStore(); await mock(page, st, 'ali@mail.uz'); await och(page);
  // loyiha hali bulutda emas — «Ulashish» oynasi shu yerdan ochiladi
  await T(page, '.tel-past [data-b=savol]').tap(); await T(page, '#telTosiq').tap();
  await page.locator('#shareDlg #shareToCloud').tap(); await page.locator('#shareEmail').fill('sami@mail.uz'); await page.locator('#shareAdd').tap();
  await expect(page.locator('#shareMembers li')).toHaveCount(1); await page.locator('#shareClose').tap();
  await expect(T(page, '#telYangi')).toBeVisible({ timeout: 20_000 });
  // rejada uzoq bosib turish — yangi savol
  await T(page, '.tel-past [data-b=reja]').tap(); await page.waitForTimeout(600);
  const b = await binoJoy(page), c = await page.context().newCDPSession(page);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] } as never); await page.waitForTimeout(700); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] } as never);
  await T(page, '#telSavolMatn').fill('Bu yerdan bogʻchaga oʻtiladimi?'); await T(page, '[data-kim="sami@mail.uz"]').tap(); await T(page, '#telYubor').tap();
  await expect(T(page, '.tel-oqim')).toContainText('Bu yerdan bogʻchaga oʻtiladimi?');
  expect(st.comments[0]).toMatchObject({ author: 'ali@mail.uz', assignee: 'sami@mail.uz', parent: null }); expect(Number.isFinite((st.comments[0].anchor as { x: number }).x)).toBe(true);
  await T(page, '#telJavob').fill('Ha, oʻtish joyi qoʻyiladi'); await T(page, '#telJavobYubor').tap();
  await expect.poll(() => st.comments.length).toBe(2); expect(st.comments[1].parent).toBe(st.comments[0].cid);
  await T(page, '#telHal').tap(); await expect.poll(() => !!st.comments[0].resolved).toBe(true);
  expect(errs).toEqual([]);
});

test('telefon: ikki versiya farqi birma-bir koʻriladi, surib maʼqullanadi, loyiha oʻzgarmaydi', async ({ page }) => {
  test.setTimeout(240_000); const errs = xatolar(page), st = newStore(); await mock(page, st, 'ali@mail.uz'); await och(page);
  await T(page, '.tel-past [data-b=savol]').tap(); await T(page, '#telTosiq').tap();
  await page.locator('#shareDlg #shareToCloud').tap(); await page.locator('#shareEmail').fill('sami@mail.uz'); await page.locator('#shareAdd').tap(); await page.locator('#shareClose').tap();
  // 1-versiya: birinchi ikki bino bir qavat past; 2-versiya — hozirgi loyiha
  const [row] = [...st.rows.values()], j = JSON.parse(gunzipSync(st.blobs.get(row.key)!).toString()), hozir = [j.project.buildings[0].floors, j.project.buildings[1].floors] as number[];
  j.project.buildings[0].floors -= 1; j.project.buildings[1].floors -= 1; st.blobs.set('eski', gzipSync(JSON.stringify(j))); row.version = 2;
  const yorliq: string[] = [], cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' };
  await page.route(/api\.test\/collab\/[^/]+\/versions/, r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); if (q.method() === 'POST') yorliq.push(`${q.url().split('/versions/')[1]} ${q.postDataJSON().label}`);
    return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(q.method() === 'POST' ? { version: 2, label: yorliq[0].split(' ')[1] } : { items: [2, 1].map(v => ({ version: v, bytes: 1, created: '2026-12-22T10:00:00Z', by: 'sami@mail.uz', keep: false, label: v === 2 && yorliq.length ? 'Maʼqullandi' : null })), approvals: [], role: 'owner' }) }); });
  await page.route(/api\.test\/projects\/[^/]+\?version=1/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ project: {}, version: 1, url: 'https://r2.test/get/eski' }) }));
  const oldin = await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc));
  await page.locator('#telMenyu').tap(); await T(page, '#telUlash').tap(); await page.locator('#shareClose').tap();
  await T(page, '.tel-past [data-b=reja]').tap(); await T(page, '#telKorik').tap();
  await expect(T(page, '.tel-seg button')).toHaveCount(2, { timeout: 20_000 });
  const qavatlar = () => page.evaluate(() => (window as any).__mr.scene.lastDoc.buildings.reduce((s: number, b: { floors: number }) => s + b.floors, 0) as number);
  await T(page, '.tel-seg button').nth(1).tap(); const yangi = await qavatlar(); await T(page, '.tel-seg button').nth(0).tap(); expect(await qavatlar()).toBe(yangi - (hozir[0] === hozir[1] ? 2 : 1));
  for (let i = 0; i < 3 && await T(page, '#telMaqul').count(); i++) await T(page, '#telMaqul').tap();
  const s = (await T(page, '#telTasdiq').boundingBox())!, c = await page.context().newCDPSession(page), p = (t: string, x: number) => c.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y: s.y + 28 }] } as never);
  await p('touchStart', s.x + 26); for (let i = 1; i <= 10; i++) await p('touchMove', s.x + 26 + i * (s.width - 56) / 10); await p('touchEnd', 0);
  await expect.poll(() => yorliq.length).toBe(1); expect(yorliq[0]).toBe('2/label Maʼqullandi');
  await expect(T(page, '.tel-chor')).toContainText('maʼqullangan'); expect(await qavatlar()).toBe(yangi);
  expect(await page.evaluate(() => JSON.stringify((window as any).__mr.store.doc))).toBe(oldin); expect(errs).toEqual([]);
});
