import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 19.12.2026 — Ukraina toʻplami: meʼyorlar reyestri ochiladi («tekshirilmagan» daraja bilan), Oʻzbekiston hujjati koʻrinmaydi */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url);
test('UA loyihasi: reyestr ochiladi, ShNQ yoʻq', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')); (raw.project ?? raw).settings.normSet = 'UA';   // faylda «intl» saqlangan — saqlangan tanlov hurmat qilinadi
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  await page.click('#kMore');
  await expect(page.locator('.drawer .rrow').first()).toBeVisible();
  await expect(page.locator('.drawer [data-lvl="tekshirilmagan"]').first()).toBeVisible();
  await expect(page.locator('.drawer [data-rule="ua-density-66"] .rval .nw')).toHaveText('tavsiya');   // sonsiz talabda birlik yoʻq («tavsiya kishi/ga» boshqa tilda oʻzbekcha qolardi)
  const text = await page.locator('.drawer').innerText();
  await expect(page.locator('#regSetChips')).toContainText('Ukraina · DBN');
  expect(text).toContain('ДБН Б.2.2-12:2019');
  expect(text).not.toMatch(/ShNQ|SanQvaN|QMQ/);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_reyestr.png` });
  expect(errs).toEqual([]);
});

/** 19.12.2026 (egasi): toʻplami qoʻlda tanlanmagan eski Ukraina loyihasi oʻzi DBN ga oʻtib ketmaydi — taklif va bitta tugma */
test('eski UA loyihasi: avvalgidek ochiladi, «DBN ga oʻtish» bir bosishda', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')), S = (raw.project ?? raw).settings; delete S.normSet; delete S.normV;
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua-eski.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  await page.click('[data-step=uchastka]');
  if (!(await page.locator('#normBox').isVisible())) await page.click('#secNorms');
  await expect(page.locator('#normBadge')).toHaveAttribute('data-set', 'intl');
  await expect(page.locator('#uaOffer')).toBeVisible();
  if (process.env.GX_SHOTS) { await page.locator('#uaOffer').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_taklif.png` }); }
  await page.click('#uaOfferGo');
  await expect(page.locator('#normBadge')).toHaveAttribute('data-set', 'UA');
  await expect(page.locator('#uaOffer')).toHaveCount(0);
});

/** 22.12.2026 (egasi, DBN 2-toʻplam): olovbardoshlik darajasi tugmasi yongʻin masofasi tekshiruvini oʻzgartiradi — 15.2-jadval */
test('UA loyihasi: olovbardoshlik darajasi tanlansa, yongʻin masofasi shu daraja boʻyicha tekshiriladi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')); (raw.project ?? raw).settings.normSet = 'UA';
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  await page.click('#kMore'); await page.locator('.drawer #regSet > summary').click();
  const rule = page.locator('.drawer [data-rule="ua-fire-152"]');
  await expect(rule.locator('.chip')).toHaveAttribute('data-s', 'pass'); await expect(rule).toContainText('≥ 6 m');
  await expect(page.locator('#fireLowSeg button')).toHaveText(['I, II', 'III', 'IIIа–V']);
  await page.click('#fireLowSeg [data-fc="2"]');   // IIIа–V: qatorlar orasi 10 m, talab 15 m
  await expect(rule.locator('.chip')).toHaveAttribute('data-s', 'fail'); await expect(rule).toContainText('≥ 15 m');
  await rule.locator('.li').click(); await expect(rule.locator('.rnote')).toContainText('Eng tor joy: 10 m, talab 15 m.');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_yongin152.png` });
  await page.click('#fireLowSeg [data-fc="1"]');   // III: 8 m — 10 m yetadi
  await expect(rule.locator('.chip')).toHaveAttribute('data-s', 'pass'); await expect(rule).toContainText('≥ 8 m');
});
