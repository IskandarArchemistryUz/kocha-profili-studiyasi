import { test, expect, tor, type Page } from './fx';

/**
 * Soddaroq «Koʻchalar» qadami (22.12, egasi: «redaktorini qanaqa qilib soddalashtirsak boʻladi? … baʼzilari 2–3 marta takrorlanar»).
 * Qoida: har ish bitta joyda, koʻchaning oʻzida. Koʻcha bosilsa — kesimi, uchi bosilsa — burilish joyi, chorraha bosilsa — aylanma,
 * mavjud koʻcha bosilsa — saqlash yoki oʻchirish. Yon panelda: «Koʻcha chizish», «Toʻr», kamchiliklar qatori va koʻchalar roʻyxati.
 */
type XY = [number, number];
const boshla = async (page: Page, oq: XY[][], yol: { id: number; cls: string; w: number; name?: string; pts: XY[] }[] = []): Promise<void> => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300'); await page.fill('#rh', '220'); await page.click('#rectSite');
  await page.evaluate(([oq, yol]) => {
    const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } });
    ed.ctxMgr.current = { osm: { roads: (yol as any[]).map(r => ({ ...r, pts: r.pts.map(g) })), buildings: [], rails: [], water: [], waterways: [], green: [], trees: [] } };
    for (const l of oq as number[][][]) ed.store.dispatch({ type: 'addStreet', axis: l.map(g), profile: 'mahalla-15' });
  }, [oq, yol] as const);
  await page.click('[data-step=kocha]');
};
const nuq = async (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => { const b = (await page.locator('#scene canvas').boundingBox())!, s = await page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, (window as any).__mr.scene.H(x, y)), [x, y]); return { x: b.x + s.x, y: b.y + s.y }; };
const bos = async (page: Page, x: number, y: number): Promise<void> => { const s = await nuq(page, x, y); await page.mouse.move(s.x, s.y); await page.mouse.click(s.x, s.y); };
/** Loyiha koʻchalari: nuqtalari (m), uchidagi belgi */
const doc = (page: Page): Promise<{ st: { n: number; ends?: Record<string, string>; osm?: number; oxir: number[] }[]; rounds: string[]; olib: number[] }> => page.evaluate(() => {
  const d = (window as any).__mr.store.doc, o = d.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180);
  return { st: d.streets.map((s: any) => ({ n: s.axis.length, ends: s.ends, osm: s.osm, oxir: [(s.axis[s.axis.length - 1][0] - o[0]) * mx, (s.axis[s.axis.length - 1][1] - o[1]) * 111132].map(Math.round) })), rounds: (d.rounds ?? []).map((r: any) => r.kind), olib: d.removedRoads ?? [] };
});
const karta = (page: Page) => page.locator('#tugunKarta');
const T: XY[][] = [[[-150, 0], [150, 0]], [[0, 0], [0, 70]]];

for (const [w, h, dark] of [[1440, 860, false], [1024, 498, true]] as const) test(`har ish bitta joyda: panel qisqa, takror yoʻq · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); if (dark) await page.addInitScript(() => { try { localStorage.setItem('mr-theme', 'dark'); } catch { /* */ } });
  await boshla(page, T);
  // yuqorida ikki tugma; profil, kesim va aylanma boshqaruvlari koʻcha tanlanmaguncha yoʻq
  await expect(page.locator('.panel .kq-t button')).toHaveText(['Koʻcha chizish', 'Toʻr']);
  for (const q of ['#secBig', '#stKs', '#vtxOps', '#roundPlace', '[data-ek]', '[data-rk]', '.panel [data-ktab=prof]', '#gridAng']) await expect(page.locator(q)).toHaveCount(0);
  // koʻcha bosilsa — kesimi sahnada, panelda takrori yoʻq
  await page.locator('[data-sid] .k').first().click(); await expect(page.locator('#klKarta')).toBeVisible();
  await expect(page.locator('#secBig')).toHaveCount(0); await expect(page.locator('#stKs')).toHaveCount(1); await expect(page.locator('#roadCut')).toHaveCount(1);
  // «Toʻr» yoqilsa tanlov olinadi va blok ochiladi; yana bosilsa — yopiladi
  await tor(page); await expect(page.locator('#klKarta')).toHaveCount(0); await expect(page.locator('#gridAng')).toHaveCount(1); await tor(page, false); await expect(page.locator('#gridAng')).toHaveCount(0);
  // panel eniga sigʻadi
  expect(await page.locator('.panel .body').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test('koʻcha uchi: burilish joyi kartasi, ustiga borilsa sahnada koʻrinadi, bosilsa qoʻyiladi, Ctrl+Z — qaytadi', async ({ page }) => {
  await boshla(page, T);
  await expect(page.locator('.ktg-h')).toHaveCount(1);                          // burilish joyi yoʻq uch doim belgilangan
  await bos(page, 0, 70); await expect(karta(page)).toHaveAttribute('data-t', 'uch'); await expect(karta(page)).toContainText('berk koʻcha · 70 m');
  await expect(page.locator('[data-ek]')).toHaveCount(3); await expect(page.locator('[data-ek=""]')).toHaveAttribute('aria-pressed', 'true');
  await page.hover('[data-ek=aylana]'); await expect.poll(() => page.locator('.ktg-k').getAttribute('d')).toMatch(/^M/); expect((await doc(page)).st[1].ends).toBeUndefined();   // hali hujjatda yoʻq
  await page.click('[data-ek=aylana]'); expect((await doc(page)).st[1].ends).toEqual({ b: 'aylana' });
  await expect(karta(page)).toBeHidden(); await expect(page.locator('.ktg-h')).toHaveCount(0);
  await page.keyboard.press('Control+z'); expect((await doc(page)).st[1].ends).toBeUndefined(); await expect(page.locator('.ktg-h')).toHaveCount(1);
  // karta ochiq turganda Delete belgini olib tashlaydi, Esc kartani yopadi
  await bos(page, 0, 70); await page.click('[data-ek=maydon]'); expect((await doc(page)).st[1].ends).toEqual({ b: 'maydon' }); await expect(karta(page)).toBeHidden();
  await bos(page, 0, 70); await expect(karta(page)).toBeVisible(); await page.keyboard.press('Delete'); expect((await doc(page)).st[1].ends).toBeUndefined();
  await page.keyboard.press('Escape'); await expect(karta(page)).toBeHidden();
});

test('chorraha: oddiy, mini, kichik, katta — oʻsha joyda; aylanma faqat bosilgan chorrahada', async ({ page }) => {
  await boshla(page, [...T, [[80, 0], [80, -110]]]);
  await bos(page, 80, 0); await expect(karta(page)).toHaveAttribute('data-t', 'jn'); await expect(page.locator('[data-rk]')).toHaveCount(4); await expect(page.locator('[data-rk=""]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-rk=kichik]'); expect((await doc(page)).rounds).toEqual(['kichik']); await expect(karta(page)).toBeHidden();
  await bos(page, 80, 0); await expect(page.locator('[data-rk=kichik]')).toHaveAttribute('aria-pressed', 'true'); await page.click('[data-rk=katta]'); expect((await doc(page)).rounds).toEqual(['katta']);
  await expect(karta(page)).toBeHidden(); await bos(page, 80, 0); await page.click('[data-rk=""]'); expect((await doc(page)).rounds).toEqual([]);
});

test('«Hammasini tuzatish»: uch yaqin yoʻlga ulanadi, qolgan berk uchga aylana — tarixda bitta qadam', async ({ page }) => {
  // birinchi berk uch uchastka tashqarisidagi yoʻldan 35 m narida, ikkinchisining yaqinida yoʻl yoʻq
  await boshla(page, [[[-150, 0], [150, 0]], [[-60, 0], [-60, 90]], [[60, 0], [60, -60]]], [{ id: 41, cls: 'residential', w: 6, pts: [[-400, 125], [400, 125]] }, { id: 42, cls: 'tertiary', w: 9, pts: [[-150, -400], [-150, 400]] }, { id: 43, cls: 'tertiary', w: 9, pts: [[150, -400], [150, 400]] }]);
  await expect(page.locator('#uchOch')).toContainText('ta kamchilik'); await expect(page.locator('#deadEnds')).toHaveCount(0);   // yopiq holda bitta qator
  const a = await doc(page); await page.click('#kochaTuzat');
  const b = await doc(page); expect(b.st[1].oxir[1]).toBeCloseTo(125, 0); expect(b.st[1].ends).toBeUndefined(); expect(b.st[2].ends).toEqual({ b: 'aylana' });
  await expect(page.locator('#uchKq')).toHaveCount(0); await expect(page.locator('.toast').last()).toContainText('ulandi');
  await page.keyboard.press('Control+z'); expect(await doc(page)).toEqual(a);
});

test('kamchilik nomi bosilsa sahna oʻsha uchga boradi va kartasi ochiladi', async ({ page }) => {
  await boshla(page, T); await page.click('#uchOch'); await page.click('#tekBerk .k');
  await expect(karta(page)).toHaveAttribute('data-t', 'uch'); await expect(page.locator('#uchOch')).toHaveAttribute('aria-expanded', 'true');
});

test('mavjud koʻcha: bosilgan joyda «Saqlash» va «Oʻchirish»; saqlansa — loyiha koʻchasi, kesimi ochiladi', async ({ page }) => {
  await boshla(page, [], [{ id: 51, cls: 'residential', w: 6, name: 'Navoiy koʻchasi', pts: [[-400, 30], [400, 30]] }, { id: 52, cls: 'service', w: 4, pts: [[-400, -60], [400, -60]] }]);
  await tor(page, false); await bos(page, -60, 30); await expect(karta(page)).toHaveAttribute('data-t', 'osm'); await expect(karta(page)).toContainText('Navoiy koʻchasi');
  await page.click('#adoptOsm'); await expect.poll(async () => (await doc(page)).st.map(s => s.osm)).toEqual([51]); await expect(page.locator('#klKarta')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#klKarta')).toHaveCount(0); await bos(page, 60, -60); await expect(karta(page)).toHaveAttribute('data-t', 'osm'); await page.click('#rmOsmRoad');
  await expect.poll(async () => (await doc(page)).olib).toEqual([52]); await expect(karta(page)).toBeHidden();
});

test('kesim chizigʻi A–A: koʻcha kartasidagi tugmadan qoʻyiladi, belgisi bosilsa olinadi', async ({ page }) => {
  await boshla(page, T); await bos(page, 60, 0); await expect(page.locator('#klKarta')).toBeVisible();
  await page.click('#cutAdd'); await bos(page, 100, 0);
  await expect(page.locator('#cutCard [data-cut]')).toHaveCount(1); await expect(page.locator('#cutCard')).toContainText('A–A');
  await page.click('#cutCard [data-cut]'); await expect(page.locator('#cutCard [data-cut]')).toHaveCount(0);
});

test('klaviatura: strelka bilan tugundan tugunga, Enter — karta, Esc — ortga', async ({ page }) => {
  await boshla(page, T); const yur = page.locator('#tugunYur'); await expect(page.locator('.ktg-h')).toHaveCount(1);
  await page.keyboard.press('Tab'); await yur.focus(); const nom = await yur.getAttribute('aria-label');
  await page.keyboard.press(nom === 'Chorraha' ? 'ArrowUp' : 'ArrowDown'); await expect(yur).not.toHaveAttribute('aria-label', nom!);
  await page.keyboard.press('Enter'); await expect(karta(page)).toBeVisible(); await expect(page.locator('#tugunKarta [aria-pressed=true]')).toBeFocused();
  await page.keyboard.press('Escape'); await expect(karta(page)).toBeHidden(); await expect(yur).toBeFocused();
});

test('toʻr: burilish kompasning oʻzida — sudralsa sahnada koʻrinadi, qoʻyib yuborilsa hisob yangilanadi', async ({ page }) => {
  await boshla(page, []);
  const kompas = page.locator('#gridAng');
  await expect(kompas).toBeVisible();
  // Xarita yuklanganda panel qayta chizilishi mumkin. hover() yangi kompasni topib, barqaror boʻlishini kutadi.
  await kompas.hover();
  const b = (await kompas.boundingBox())!, cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = b.width * .42;
  await page.mouse.move(cx, cy - r); await page.mouse.down(); await page.mouse.move(cx + r * .26, cy - r * .97, { steps: 3 });
  await page.evaluate(() => (window as any).__mr.renderPanel());   // xarita yuklanib boʻldi va panel qayta chizildi — sudrash uzilmaydi
  await page.mouse.move(cx + r * .5, cy - r * .87, { steps: 3 });
  await expect(page.locator('#gridAngV')).toHaveText('−30°'); await expect.poll(() => page.locator('.ktg-r.bosh').first().evaluate(e => [...e.parentElement!.querySelectorAll('.ktg-r')].some(p => (p.getAttribute('d') ?? '').length > 5))).toBe(true);
  await page.mouse.up(); await expect(page.locator('#gridAngV')).toHaveText('−30°'); await page.click('#gridApply');
  await expect.poll(async () => (await doc(page)).st.length).toBeGreaterThan(1);
});
