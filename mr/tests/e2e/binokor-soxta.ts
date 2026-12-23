/* Binokor telefon va planshet sinovlari uchun umumiy yordamchi: namuna bino, son oʻqish, 44 px tugma tekshiruvi. */
import { expect, type Page } from './fx';
export const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
export async function och(page: Page, ild: string): Promise<void> {
  await page.goto('binokor.html?p=s_sinov1234'); await expect(page).toHaveURL(/binokor-qurilma\.html\?p=s_sinov1234$/); await tayyor(page, ild); // kompyuter sahifasidan oʻzi oʻtadi
}
export async function tayyor(page: Page, ild: string): Promise<void> { await expect(page.locator(`${ild}:not(.kutda)`)).toBeVisible({ timeout: 60_000 }); await expect(page.locator('.kb-parda:not(.ket)')).toHaveCount(0, { timeout: 4000 }); await page.waitForTimeout(1500); }
export const yomon = (page: Page, ild: string) => page.evaluate(ild => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>(`${ild} button, ${ild} [role=slider]`)) { const r = e.getBoundingClientRect(), s = getComputedStyle(e, '::after'), q = s.content !== 'none' && s.position === 'absolute' ? -2 * Math.min(0, parseFloat(s.top) || 0) : 0; if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[hidden]')) continue;
  const yon = ((): boolean => { for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth + 1) return true; return false; })(); /* yonga suriladigan qator */ if (!yon && (r.left < -.5 || r.right > innerWidth + .5)) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (e.tagName === 'BUTTON' && !e.closest('.bkxr,.bklift') && (r.height + q < 43.5 || r.width + q < 43.5)) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; }, ild);
/** matndagi birinchi son: «1 814 m²» → 1814, «1:4,6» uchun `ayir` dan foydalaning */
export const son = (s: string): number => Number(/\d[\d ]*(,\d+)?/.exec(s.replace(/\u00a0|\u202f/g, ' '))?.[0].replace(/ /g, '').replace(',', '.') ?? NaN);
/** element markazidan surish */
export async function sur(page: Page, s: string, dx: number, dy: number): Promise<void> { const b = (await page.locator(s).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(700); }
