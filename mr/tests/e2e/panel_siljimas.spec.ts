import { test, expect } from './fx';

/** Egasi, 23.12 (video): «Hajmlar» panelida tugma bosilsa, panel qayta chizilib tugmalar sichqoncha ostidan ~60 px siljib ketardi va miltillardi.
 *  Sababi — yashirin izohlar (public/sodda.js): yangi DOM da avval koʻrinib, keyin yashirilardi. Sinov izohlar yashirin holatda (foydalanuvchidagi sukut) yuradi */
for (const [w, h] of [[1024, 498], [1440, 900]] as const) {
  test(`panel: bosilgan tugma joyida qoladi, ochiq boʻlim qayta «ochilmaydi» (${w}×${h})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => { sessionStorage.setItem('sodda-test', '1'); localStorage.setItem('lab-izoh', '0'); });
    await page.setViewportSize({ width: w, height: h });
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.evaluate(() => {
      const m = (window as any).__mr, o = m.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
      m.store.dispatch({ type: 'setSite', rings: [[[-80, -60], [80, -60], [80, 60], [-80, 60]].map(G)] });
    });
    await page.click('[data-step=hajm]');
    await page.locator('#genMore > summary').click(); await expect(page.locator('#gInsol')).toBeVisible();
    await page.waitForTimeout(700);
    // izohlar haqiqatan yashirin (aks holda sinov xatoni ushlamaydi)
    expect(await page.locator('.panel .body .sd-iz').count()).toBeGreaterThan(0);
    // «+» — id siz tugma (qiymat qatori), qolganlari — kalitlar va avtoturargoh turi: tanlov ustiga yangi qatorlar qoʻshiladi
    const bos = [...['#gExact', '#gInsol', '#gSetAuto', '#allOwn', '#gInsol'].map(q => [q, q]), ['#gDepth', '.stepper:has(#gDepth) button:last-of-type'], ['[data-park=yer_osti]', '[data-park=yer_osti]'], ['[data-park=yoq]', '[data-park=yoq]']];
    for (const [q, tugma] of bos) {
      const r = await page.evaluate(async ([q, tugma]) => {
        const el = (s: string) => document.querySelector(`.panel .body ${s}`) as HTMLElement, y = () => el(q).getBoundingClientRect().top;
        el(q).scrollIntoView({ block: 'center' }); await new Promise(f => setTimeout(f, 700));
        const eski = document.querySelector('.panel .body'), y0 = y(); el(tugma).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el(tugma).focus(); el(tugma).click(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
        const anim = document.getAnimations().filter(a => { const t = (a.effect as KeyframeEffect).target; return !!t && !!t.closest('#genMore') && (a.effect as KeyframeEffect).getKeyframes().some(k => k.opacity === '0'); }).length;
        await new Promise(f => setTimeout(f, 700));
        const b = document.querySelector('.panel .body')!;
        // «Yoʻq» tanlansa qatorlar kamayadi: panel oxirigacha aylantirilgan boʻlsa, ushlab turishga joy qolmaydi
        return { siljish: q === '[data-park=yoq]' && b.scrollTop + b.clientHeight >= b.scrollHeight - 2 ? 0 : Math.abs(y() - y0), anim, yangi: eski !== document.querySelector('.panel .body') };
      }, [q, tugma]);
      expect(r.yangi, `${q}: panel qayta chizildi`).toBe(true);
      expect(r.siljish, `${q}: tugma joyidan siljidi`).toBeLessThanOrEqual(2);
      expect(r.anim, `${q}: boʻlim qayta paydo boʻlmaydi (miltillash)`).toBe(0);
    }
  });
}
