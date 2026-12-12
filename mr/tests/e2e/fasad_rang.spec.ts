import { test, expect } from './fx';

/** 07.12 (egasi): «shtukaturka boʻlsa rangi har xil boʻlishi mumkin» — rang materialdan alohida */
test('fasad rangi: boʻyaladigan materialda istalgan, tabiiyda — oʻz tonlari', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await page.click('[data-mat=suvoq]');
  await page.click('[data-row=col]');
  const sw = page.locator('#colStrip .swb');
  expect(await sw.count()).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#colPick')).toHaveCount(1);              // boʻyaladigan — «Boshqa rang»
  await page.click('#colStrip [data-col="#d9b98f"]');
  const cols = () => page.evaluate(() => (window as any).__mr.store.doc.buildings.map((b: any) => b.col ?? ''));
  expect(new Set(await cols())).toEqual(new Set(['#d9b98f']));
  await expect(page.locator('[data-row=col] .v')).toHaveText('#D9B98F');
  // kompozitga oʻtdi — rang qoldi; gʻishtga — tabiiy, oʻz rangiga qaytadi, «Boshqa rang» yoʻq
  await page.click('[data-row=mat]'); await page.click('[data-mat=kompozit]');
  expect(new Set(await cols())).toEqual(new Set(['#d9b98f']));
  await page.click('[data-mat=gisht]');
  expect(new Set(await cols())).toEqual(new Set(['']));
  await page.click('[data-row=col]');
  await expect(page.locator('#colPick')).toHaveCount(0);
  await page.click('#colStrip [data-col="#a85f45"]');
  expect(new Set(await cols())).toEqual(new Set(['#a85f45']));
  await page.click('#colStrip .swb >> nth=0');                         // «Material rangi»
  expect(new Set(await cols())).toEqual(new Set(['']));
});

/** 07.12: ShNQ 2.01.02-04, 6.191 — kompozit panel yadrosi va fasad yonuvchanligi */
test('kompozit panel yadrosi: PE — mos emas, A2 — sertifikat bilan (6.191)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await expect(page.locator('[data-row=acp]')).toHaveCount(0);           // kompozit tanlanmagan — qator yoʻq
  await page.click('[data-mat=kompozit]');
  await page.click('[data-row=acp]');
  await expect(page.locator('#acpSeg [data-acp=fr]')).toHaveAttribute('aria-pressed', 'true');   // sukut — FR
  await page.click('#acpSeg [data-acp=pe]');
  const acp = () => page.evaluate(() => [...new Set((window as any).__mr.store.doc.buildings.map((b: any) => b.acp ?? ''))]);
  expect(await acp()).toEqual(['pe']);
  await expect(page.locator('.chip[data-s=fail]').filter({ hasText: 'mos emas' }).first()).toBeVisible();
  await page.click('#acpSeg [data-acp=a2]');
  expect(await acp()).toEqual(['a2']);
  await expect(page.locator('.chip[data-s=review]').filter({ hasText: 'sertifikat bilan' }).first()).toBeVisible();
});

/** 07.12 (egasi: «parapet 1,2 kam, unga yana qoʻshish kerak»): baland parapet + ustidagi toʻsiq; ShNQ 2.03.10-24, 65, 68 */
test('parapet: 1,5 / 1,8 m va qoʻlda; ustida panjara yoki toʻr; talab va «Parapet 1,2 m» tuzatishi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await page.click('[data-row=par]');
  await expect(page.locator('#strip-par .chip[data-s=review]')).toBeVisible();      // parapetsiz 3+ qavat — anker tizimi bilan
  await page.click('[data-par="1.5"]');
  const P = () => page.evaluate(() => [...new Set((window as any).__mr.store.doc.buildings.map((b: any) => `${b.parapet ?? 0}|${b.rail?.t ?? ''}|${b.rail?.h ?? ''}`))]);
  expect(await P()).toEqual(['1.5||']);
  await page.fill('#parIn', '0.9'); await page.press('#parIn', 'Enter');
  expect(await P()).toEqual(['0.9||']);
  await page.click('#railSeg [data-rail=metall]');
  expect(await P()).toEqual(['0.9|metall|0.6']);
  await expect(page.locator('#strip-par .chip[data-s=pass]')).toBeVisible();
  await page.fill('#railH', '1.2'); await page.press('#railH', 'Enter');
  expect(await P()).toEqual(['0.9|metall|1.2']);
  await page.click('#railSeg [data-rail=yoq]');
  await page.click('[data-par="0"]');
  expect(await P()).toEqual(['0||']);
  // terrasa — foydalaniladigan tom: 1,2 m talab; tuzatish tugmasi
  await page.click('[data-row=cover]'); await page.click('[data-cover=terrasa]');
  await page.evaluate(() => (window as any).__mr.applyFix('parapet'));   // meʼyorlar roʻyxatidagi «Parapet 1,2 m» tugmasi bilan bir xil
  expect(await P()).toEqual(['1.2||']);
});

/** 07.12 (egasi: «solar panel qanday hisoblanadi, kilovati»; asos — boʻsh qism): ShNQ 2.04.15-23, 93-band; SanQvaN 0102-25, 116-band */
test('quyosh: 116-band (boʻsh qismning 50 % i) — «Quyosh panellari 50 %» tuzatishi, kWp va MWh/yil', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await expect(page.locator('#pv116 .chip[data-s=fail]')).toBeVisible();
  await expect(page.locator('#pvRow')).toHaveCount(0);
  await page.evaluate(() => (window as any).__mr.applyFix('pv-50'));
  await expect(page.locator('#pv116 .chip[data-s=pass]')).toBeVisible();
  await expect(page.locator('#pvRow')).toContainText('kWp');
  await expect(page.locator('#pvRow')).toContainText('93-band');
  await expect(page.locator('#roofBudget svg rect')).toHaveCount(5);              // H2: tom byudjeti — texnik, quyosh, yashil, terrasa, foydalanilmagan
  // sahnada quyosh tasmasi (tomzona.ts)
  expect(await page.evaluate(() => { let n = 0; (window as any).__mr.scene.world.traverse((o: any) => { if (o.userData?.roofZone === 'pv') n++; }); return n; })).toBeGreaterThan(0);
  const d = await page.evaluate(() => { const D = (window as any).__mr.store.doc; return D.buildings.map((b: any) => b.roofUse?.pv ?? 0); });
  expect(Math.min(...d)).toBeGreaterThanOrEqual(0.5);
});

/** 08.12 (egasi: «tavsiya boʻyicha» — A varianti; 12:50 — narx materiallar boʻlimida emas, iqtisodiy boʻlimda): material tanlansa — smetada «Fasad — material farqi» bandi */
test('fasad narxi: material tanlansa smetada alohida band; tanlanmasa — yoʻq; materiallar boʻlimida narx yoʻq', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=iqtisod]');
  await page.click('#costMode [data-mode=batafsil]');
  await expect(page.locator('[data-ks~="fasad_farq"]')).toHaveCount(0);       // material tanlanmagan — smetada asos (bino narxi ichida)
  await page.click('[data-step=fasad]');
  await page.click('[data-mat=gisht]');
  await expect(page.locator('#fasCost')).toHaveCount(0);   // 12:50 (egasi): materiallar boʻlimida narx koʻrsatilmaydi — u iqtisodiy boʻlimda
  await page.click('[data-step=iqtisod]');
  // 10.12: band «Binolar» boʻlimida — boʻlim va bandni ochib, narx maydoni
  await expect(page.locator('#costSec-bino[data-ks~="fasad_farq"]')).toHaveCount(1);
  if ((await page.locator('[data-secb=bino]').getAttribute('aria-expanded')) !== 'true') await page.click('[data-secb=bino]');
  if (!(await page.locator('#costP-fasad_farq').count())) await page.click('[data-item=fasad_farq]');
  await expect(page.locator('#costP-fasad_farq')).toHaveCount(1);
});

/** 08.12 (egasi: «bir binoda ikki material»): pastki qavatlar (podium) — oʻz materiali va qavatlar soni */
test('pastki qavatlar: oʻz materiali, qavatlar soni, «tana bilan bir xil»', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await page.click('[data-row=base]');
  await expect(page.locator('#baseFl')).toHaveCount(0);                      // asos yoʻq — qavatlar tanlovi yoʻq
  await page.click('[data-base=tosh]');
  const base = () => page.evaluate(() => [...new Set((window as any).__mr.store.doc.buildings.map((b: any) => JSON.stringify(b.base ?? null)))]);
  expect(await base()).toEqual([JSON.stringify({ mat: 'tosh' })]);
  await expect(page.locator('[data-row=base] .v')).toContainText('Tosh');
  await page.click('#baseFl [data-bf="2"]');
  expect(await base()).toEqual([JSON.stringify({ mat: 'tosh', f: 2 })]);
  await expect(page.locator('#facPreview svg rect[data-base-fl="2"]')).toHaveCount(1);   // koʻrinishda pastki qavatlar — oʻz materiali, tanlangan soni bilan
  await page.click('#baseFl [data-bf="3"]');
  await expect(page.locator('#facPreview svg rect[data-base-fl="3"]')).toHaveCount(1);
  await page.click('#baseFl [data-bf="1"]');
  await expect(page.locator('#facPreview svg rect[data-base-fl="1"]')).toHaveCount(1);
  await page.click('[data-base=yoq]');
  expect(await base()).toEqual(['null']);
});
