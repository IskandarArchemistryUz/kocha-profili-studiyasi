/* Yangi Binokor sinovlarining umumiy yordamchilari (binokor.spec.ts, lugat_binokor.spec.ts) */
import { expect as kutish, type Page } from './fx';

/* CI da 3D sahnani protsessor chizadi va boshqa xizmatlarning ogʻir sinovlari bilan yonma-yon yuradi: sahifa bir necha baravar sekin
   ochiladi va javob beradi. Shuning uchun kutish vaqtlari keng; tekshiriladigan narsa oʻzgarmaydi */
export const VAQT = 180_000;
export const expect = kutish.configure({ timeout: 30_000 });

export interface Bino { S: { v: number }; n: number; nom: string; tab: string }
declare const BINOKOR: { holat(): unknown; ekran(): { tab: string; bolim: string; sel: unknown }; buyruq(b: unknown): void; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const BP: { nQ(S: unknown): number; apply(S: unknown, op: unknown): unknown };
declare const VR: { loyihasi(S: unknown): string };

export const bino = (page: Page): Promise<Bino> => page.evaluate(() => { const S = BINOKOR.holat() as Bino['S']; return { S, n: BP.nQ(S), nom: VR.loyihasi(S), tab: BINOKOR.ekran().tab }; });
export const begona = (page: Page) => page.addInitScript(() => localStorage.setItem('kps_owner', '0'));
export const xatolar = (page: Page) => { const L: string[] = []; page.on('pageerror', e => L.push(String(e.message))); return L; };
export async function yangi(page: Page): Promise<string> {
  await page.goto('./binokor.html'); await page.click('#bkpNamuna'); await page.waitForURL(/binokor\.html\?p=s_[a-z0-9]+&bosh=namuna$/);   // tayyor bino bilan; boʻsh loyiha binokor_bosh.spec.ts da
  await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#uch')).toBeVisible();
  return new URL(page.url()).searchParams.get('p')!;
}
export const yoz = async (page: Page, t: string) => { await page.locator('#soz').fill(t); await page.locator('#soz').press('Enter'); };
/** 15 qavatli, 5-qavatdan ichkariga chekingan bino: qismli fasad sinovlari uchun */
export const baland = (page: Page) => page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'qavat', n: 15 }, { a: 'chekin', f: 'K', q: 5, d: 1900, ust: 'terrassa' }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['sinov'] }); });
