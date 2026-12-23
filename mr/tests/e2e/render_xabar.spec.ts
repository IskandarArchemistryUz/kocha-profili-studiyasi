import { test, expect } from './fx';
import { mock, seed } from './render_qurilma_fx';

/* 23.12: Render sahifasidagi qisqa xabar («Rasm yuklanmadi…») ekran ostida qolib koʻrinmasdi. Har qurilmada koʻrinishi shart. */
for (const [nom, w, h, t] of [['kompyuter', 1280, 720, false], ['planshet', 1180, 820, true], ['telefon', 390, 844, true]] as const) test.describe(nom, () => {
  test.use({ viewport: { width: w, height: h }, hasTouch: t, isMobile: t });
  test(`Render: qisqa xabar koʻrinadi (${nom})`, async ({ page }) => {
    await mock(page, false); await seed(page); await page.locator(t ? '.rt-oyna' : '#rsBody').waitFor(); await page.waitForTimeout(500);
    await page.evaluate(() => { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = 'Rasm yuklanmadi, internetni tekshiring'; document.body.append(d); });   // ui/dom.ts toast() yaratadigan elementning oʻzi
    const x = page.locator('.toast'); await expect(x).toBeInViewport({ ratio: 1 }); await page.waitForTimeout(400);
    expect(await x.evaluate(e => { const r = e.getBoundingClientRect(), z = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === z || e.contains(z); })).toBe(true);
  });
});
