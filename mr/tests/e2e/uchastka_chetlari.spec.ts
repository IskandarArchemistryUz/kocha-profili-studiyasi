import { test, expect } from './fx';

/**
 * 22.12 (PR 1098 qoldigʻi): «Uchastka chetlari» — loyihada tanlanmagan boʻlsa hech bir tugma yonmaydi (koʻcha faqat taxmin qilinadi,
 * 666-band tekshiruvi «qoʻlda tasdiqlang» deydi); «Koʻcha» bosilsa — loyihada saqlanadi. Avval «Koʻcha» sukut boʻyicha yonib turardi
 * va uni bosish qiymatni saqlamasdi: tasdiqlash uchun avval «Qoʻshni hudud», keyin «Koʻcha» bosish kerak edi.
 */
test('uchastka chetlari · «Koʻcha» loyihada saqlanadi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.locator('#genMore > summary').click();
  if (!(await page.locator('#gSetAuto').isChecked())) await page.click('#gSetAuto');   // «Uchastka chetlari» — avto chekinishda
  const se = () => page.evaluate(() => (window as unknown as { __mr: { store: { doc: { siteEdges?: string } } } }).__mr.store.doc.siteEdges ?? null);
  const kocha = page.locator('[data-se=kocha]'), qoshni = page.locator('[data-se=qoshni]');
  expect(await se()).toBeNull();
  await expect(kocha).toHaveAttribute('aria-pressed', 'false');
  await expect(qoshni).toHaveAttribute('aria-pressed', 'false');
  await kocha.click();
  await expect.poll(se).toBe('kocha');
  await expect(kocha).toHaveAttribute('aria-pressed', 'true');
  await expect(qoshni).toHaveAttribute('aria-pressed', 'false');
  await qoshni.click();
  await expect.poll(se).toBe('qoshni');
  await expect(qoshni).toHaveAttribute('aria-pressed', 'true');
  await kocha.click();
  await expect.poll(se).toBe('kocha');
});
