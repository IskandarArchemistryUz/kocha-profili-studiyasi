import { test, expect, type Page } from './fx';
import path from 'node:path';

/**
 * 23.12 (egasi): «master rejada ham Binokordagi audio vazifa berish» — «Yordamchi» va obyekt oynasida mikrofon (agent/buyruq/ovoz.ts).
 * Bosilsa tinglaydi, aytilgani maydonga yoziladi. Yana bosilsa, Enter yoki gap oxirida «yubor» deyilsa, joʻnaydi; Esc bekor qiladi.
 * Nutqni Claude sahifasida Claude, saytda brauzer taniydi (public/ovoz-manba.js; manbalarning oʻzi — ovoz_manba.test.ts).
 */
const FIXTURE = path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json');
const och = async (page: Page) => { await page.goto('./'); await page.locator('#file').setInputFiles(FIXTURE); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 60_000 }); };

/** Sahifaning Claude ulanishi oʻrnida: model (sample) va nutq (dictation); __ovoz bilan «gapiriladi» */
const claude = (page: Page) => page.addInitScript(() => {
  // Claude sahifasida brauzerning oʻz tanishi yopiq. Haqiqiysi mashinaga qarab har xil: bu yerda darhol rad etadi, GitHub da na boshlanadi, na xato beradi
  class Yopiq { onerror: any; onend: any; start() { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 20); } stop() {} abort() {} }
  (window as any).SpeechRecognition = Yopiq; (window as any).webkitSpeechRecognition = Yopiq;
  type H = (e: any) => void; const P: H[] = [], F: H[] = [], S: H[] = [];
  const o = (window as any).__ovoz = { til: [] as (string | undefined)[], ochiq: false, rad: {} as Record<string, string>,
    ayt: (qisman: string, aniq?: string) => { P.forEach(f => f({ text: qisman })); if (aniq != null) { F.forEach(f => f({ text: aniq })); P.forEach(f => f({ text: '' })); } },
    uzil: (reason: string) => { o.ochiq = false; S.forEach(f => f({ state: 'idle', reason })); } };
  const d = { start: async (q?: { language?: string }) => { o.til.push(q?.language); const code = o.rad[q?.language ?? '']; if (code) throw { code }; o.ochiq = true; }, stop: async () => { if (o.ochiq) o.uzil('stopped'); },
    onPartial: (f: H) => (P.push(f), () => {}), onFinal: (f: H) => (F.push(f), () => {}), onState: (f: H) => (S.push(f), () => {}) };
  (window as any).claude = { use: async (n: string) => n === 'dictation' ? d : n === 'sample' ? { json: async () => ({ turi: 'imkonsiz', sabab: 'Sinov javobi.' }) } : null };
});
const ovoz = (page: Page, amal: 'ayt' | 'uzil', ...a: string[]) => page.evaluate(([m, x]) => (window as any).__ovoz[m as string](...(x as string[])), [amal, a] as const);
/** Sahnadagi eng katta koʻrinib turgan binoni bosib turish */
async function binoniUsh(page: Page): Promise<void> {
  await page.keyboard.press('Control+k');   // yon panel yopiladi
  const p = await page.evaluate(() => {
    const e = (window as any).__mr, cv = e.scene.renderer.domElement as HTMLElement, r = cv.getBoundingClientRect(), O: Record<string, [number, number][]> = {};
    for (let y = r.top + 90; y < r.bottom - 90; y += 14) for (let x = r.left + 20; x < r.right - 20; x += 14) { if (document.elementFromPoint(x, y) !== cv) continue; const u = e.obyektTop(x, y); if (u?.tur === 'bino') (O[u.ids[0]] ??= []).push([x, y]); }
    const q = Object.values(O).sort((a, b) => b.length - a.length)[0], c = [0, 1].map(k => q.reduce((t, v) => t + v[k], 0) / q.length); return q.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0];
  });
  await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
  await expect(page.locator('.oq-k')).toBeVisible({ timeout: 20_000 });
}

test('«Yordamchi»: bosib gapiriladi, yana bosilsa joʻnaydi; «yubor», Enter ham shunday; Esc bekor qiladi', async ({ page }) => {
  test.setTimeout(180_000); await claude(page); await och(page); await page.click('#buyruqTb');
  const mik = page.locator('#bqOvoz'), matn = page.locator('#bqMatn'), savol = page.locator('#buyruqPanel .ag-q');
  await expect(matn).toHaveAttribute('placeholder', /^Vazifani yozing yoki ayting/, { timeout: 60_000 });
  await mik.click();
  await expect(mik).toHaveAttribute('aria-pressed', 'true');
  await expect(matn).toHaveAttribute('placeholder', 'Tinglayapman…');
  await expect(matn).not.toBeEditable();
  expect(await page.evaluate(() => (window as any).__ovoz.til)).toEqual(['uz']);
  await ovoz(page, 'ayt', 'binolar 9'); await expect(matn).toHaveValue('binolar 9');   // aytilayotgani jonli koʻrinadi
  await ovoz(page, 'ayt', '', 'binolar 9 qavatdan oshmasin'); await expect(savol).toHaveCount(0);
  await mik.click();
  await expect(savol).toHaveText(['binolar 9 qavatdan oshmasin']);
  await expect(mik).toHaveAttribute('aria-pressed', 'false'); await expect(matn).toHaveValue(''); await expect(matn).toBeEditable();
  await expect(mik).toBeEnabled({ timeout: 60_000 });   // birinchi topshiriq loyiha hisobini kutadi, mikrofon shundan keyin boʻshaydi
  // gap oxirida «yubor»: tugmaga tegmasdan joʻnaydi, soʻzning oʻzi topshiriqqa kirmaydi
  await mik.click(); await ovoz(page, 'ayt', '', 'shimolga 2 qavat qoʻsh, yubor.');
  await expect(savol.nth(1)).toHaveText('shimolga 2 qavat qoʻsh'); await expect(mik).toBeEnabled();
  // yozilganining davomini aytish; Esc: aytilgani tashlanadi, yozilgani qoladi
  await matn.fill('Hamma binoga'); await mik.click(); await ovoz(page, 'ayt', 'yana nimadir');
  await expect(matn).toHaveValue('Hamma binoga yana nimadir');
  await page.keyboard.press('Escape');
  await expect(matn).toHaveValue('Hamma binoga'); await expect(mik).toHaveAttribute('aria-pressed', 'false'); await expect(page.locator('#buyruqPanel')).toBeVisible();
  await mik.click(); await ovoz(page, 'ayt', '', '1 qavat qoʻsh'); await matn.press('Enter');
  await expect(savol.nth(2)).toHaveText('Hamma binoga 1 qavat qoʻsh');
});

test('oʻzi uzilsa, aytilgani maydonda qoladi va joʻnamaydi; eshitilmasa yoki ruxsat boʻlmasa, sababi aytiladi', async ({ page }) => {
  test.setTimeout(180_000); await claude(page); await och(page); await page.click('#buyruqTb');
  const mik = page.locator('#bqOvoz'), matn = page.locator('#bqMatn'), izoh = page.locator('#buyruqPanel .ovz-iz'), rad = (r: Record<string, string>) => page.evaluate(x => { (window as any).__ovoz.rad = x; }, r);
  await expect(mik).toBeVisible({ timeout: 60_000 });
  await mik.click(); await ovoz(page, 'ayt', '', 'binolar 9 qavatdan'); await ovoz(page, 'uzil', 'upstream_error');
  await expect(matn).toHaveValue('binolar 9 qavatdan'); await expect(matn).toBeEditable();
  await expect(izoh).toContainText('aytilgani maydonda');
  await matn.fill(''); await mik.click(); await expect(matn).toHaveAttribute('placeholder', 'Tinglayapman…'); await mik.click();
  await expect(izoh).toContainText('Ovoz eshitilmadi');
  await rad({ uz: 'not_granted' }); await mik.click();
  await expect(izoh).toContainText('Mikrofonga ruxsat berilmadi'); await expect(mik).toBeVisible();
  await rad({ uz: 'unavailable' }); await mik.click();   // oʻzbekchani bilmasa, ruscha tinglaydi va shuni aytadi
  await expect(matn).toHaveAttribute('placeholder', 'Ruscha tinglayapman…'); await page.keyboard.press('Escape');
  await rad({ ru: 'unavailable', '': 'unavailable' }); await mik.click();
  await expect(izoh).toContainText('ovoz ishlamaydi'); await expect(mik).toBeHidden();
  await expect(matn).toHaveAttribute('placeholder', /^Vazifani yozing, masalan/);
  await expect(page.locator('#buyruqPanel .ag-q')).toHaveCount(0);
});

test('obyekt oynasi: vazifa ham, taklifga javob ham gapirib beriladi; oyna yopilsa, mikrofon oʻchadi', async ({ page }) => {
  test.setTimeout(240_000); await claude(page); await och(page); await binoniUsh(page);
  const mik = page.locator('#oqOvoz'), matn = page.locator('#oqMatn');
  await mik.click(); await expect(matn).toHaveAttribute('placeholder', 'Tinglayapman…');
  await ovoz(page, 'ayt', '1 qavat', '1 qavat qoʻsh'); await expect(matn).toHaveValue('1 qavat qoʻsh'); await mik.click();
  await expect(page.locator('#oqQabul')).toBeEnabled({ timeout: 90_000 });
  await mik.click(); await ovoz(page, 'ayt', '', 'qoʻlla'); await mik.click();
  await expect(page.locator('.oq-d')).toContainText('Qoʻllandi', { timeout: 60_000 });
  await mik.click(); await expect(mik).toHaveAttribute('aria-pressed', 'true'); await page.locator('#oqYop').click();
  expect(await page.evaluate(() => (window as any).__ovoz.ochiq)).toBe(false);
});

test('saytda (Claude yoʻq) brauzerning oʻz nutq tanishi ishlaydi; maydon yoʻq joyda mikrofon ham yoʻq', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    class R { lang = ''; onstart: any; onresult: any; onerror: any; onend: any; start() { (window as any).__r = this; setTimeout(() => this.onstart?.(), 0); } stop() { setTimeout(() => this.onend?.(), 0); } abort() { this.stop(); } }
    (window as any).SpeechRecognition = R; (window as any).webkitSpeechRecognition = R;
  });
  await och(page); await page.click('#buyruqTb');
  await expect(page.locator('#buyruqPanel .bq-yoq')).toBeVisible({ timeout: 60_000 });   // server ham, model ham yoʻq
  await expect(page.locator('#bqOvoz')).toBeHidden();
  await binoniUsh(page);   // obyekt oynasida oddiy buyruqlar AI siz ham ishlaydi, demak gapirsa ham boʻladi
  await page.locator('#oqOvoz').click();
  await expect(page.locator('#oqOvoz')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).__r.lang)).toBe('uz-UZ');
  await page.evaluate(() => (window as any).__r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: '1 qavat qoʻsh', confidence: 0.9 }], { isFinal: true })] }));
  await page.locator('#oqOvoz').click();
  await expect(page.locator('#oqQabul')).toBeVisible({ timeout: 90_000 });
});

test('mikrofon past ekranda (1024×498) bitta qatorga sigʻadi, telefonda barmoqqa yetarli', async ({ page }) => {
  test.setTimeout(180_000); await claude(page); await page.setViewportSize({ width: 1024, height: 498 }); await och(page); await page.click('#buyruqTb');
  const mik = page.locator('#bqOvoz'), past = page.locator('#buyruqPanel .ag-foot'); await expect(mik).toBeVisible({ timeout: 60_000 });
  expect((await past.boundingBox())!.height).toBeLessThan(66);
  await page.setViewportSize({ width: 390, height: 844 });
  const b = (await mik.boundingBox())!, y = (await page.locator('#bqYubor').boundingBox())!;
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(38); expect(b.x + b.width).toBeLessThanOrEqual(y.x);
});
