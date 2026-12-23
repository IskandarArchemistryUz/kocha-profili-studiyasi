/* «Qatlamlarga ajratish» oynasi — qabul sinovlari uchun yordamchilar (22.12.2026).
   Boshqaruv faqat foydalanuvchi kabi: tugma, klaviatura, sichqoncha, barmoq. Tugmalar `data-t` nomi bilan topiladi (matn tarjima qilinadi,
   nom oʻzgarmaydi). Ichkaridan faqat `window.__qat.holat()` oʻqiladi: qaysi shakl ochiq va har qatlam ekranning qayerida (piksel).
   QATLAM_PROTO: shu sinovlarni egasi koʻrgan prototipda yurgizish. Kod yozilguncha sinovlarning oʻzi toʻgʻriligi shunday tekshirilgan. */
// @ts-ignore
import * as fs from 'node:fs';
import pc from 'polygon-clipping';
import { expect, type Locator, type Page } from './fx';

declare const process: { env: Record<string, string | undefined> };
export const PROTO = process.env.QATLAM_PROTO ?? '';
/** Prototipda tekshirib boʻlmaydigan shartlar sababi */
export const LABDA = 'faqat Labda: muharrir, menyu, til yoki boshqa loyiha kerak';

export type XY = [number, number];
export type Shakl = 'ustma' | 'yonma';
export interface Qatlam { id: string; nom: string; sonlar: string[]; /** varaq chegarasi, ekran pikseli */ varaq: XY[]; /** varaq va ustidagi binolarning ekrandagi soyasi (qavariq qobiq) */ chizma: XY[]; /** 0…1 */ koz: number }
export interface Holat { shakl: Shakl; yoyilgan: boolean; /** harakat tugamagan */ band: boolean; az: number; el: number; kattalik: number; qatlamlar: Qatlam[] }

export const t = (page: Page, nom: string): Locator => page.locator(`[data-t="${nom}"]`);
export const holat = (page: Page): Promise<Holat> => page.evaluate(() => (window as any).__qat.holat());
export const kut = (page: Page): Promise<unknown> => page.waitForFunction(() => { const h = (window as any).__qat?.holat(); return !!h && h.qatlamlar.length > 0 && !h.band; }, null, { timeout: 30_000 });

/* ---------- ochish ---------- */
export async function loyihaOch(page: Page, nom = 'etalon-yt', ozgartir?: (p: any) => void): Promise<void> {
  const j = JSON.parse(fs.readFileSync(`tests/fixtures/etalon/${nom}.archemistry.json`, 'utf8')); ozgartir?.(j.project);
  await page.goto('./'); await page.setInputFiles('#file', { name: `${nom}.archemistry.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j)) });
  await expect(page).toHaveURL(/#\/p\/p_/, { timeout: 30_000 }); await page.waitForFunction(() => !!(window as any).__mr?.store);
}
/** «Taqdimot» menyusi › «Qatlamlarga ajratish» */
export async function menyudan(page: Page): Promise<void> {
  if (!PROTO) await page.locator('#presPop:visible, #telMenyu').first().click();   // telefon ekranida (23.12) — «Yana» varagʻida
  await t(page, 'qatlamlar').click({ timeout: 5000 }); await kut(page);
}
export async function och(page: Page, nom?: string): Promise<void> {
  if (PROTO) { await page.goto(PROTO); await kut(page); return; }
  await loyihaOch(page, nom); await menyudan(page);
}
export async function shaklga(page: Page, s: Shakl): Promise<void> { await t(page, s).click(); await kut(page); expect((await holat(page)).shakl).toBe(s); }
/** Oraliq surgichi: 0 — eng yaqin, 1 — eng uzoq */
export async function oraliq(page: Page, v: number): Promise<void> { await t(page, 'oraliq').evaluate((e, v) => { const i = e as HTMLInputElement; i.value = String(+i.min + (+i.max - +i.min) * v); i.dispatchEvent(new Event('input', { bubbles: true })); }, v); await kut(page); }

/* ---------- shakllar ---------- */
export const quti = (p: XY[]): [number, number, number, number] => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
const halqa = (r: XY[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export const yuza = (m: XY[][][]): number => m.reduce((s, p) => s + halqa(p[0]) - p.slice(1).reduce((a, h) => a + halqa(h), 0), 0);
/** Ikki shaklning ustma-ust tushgan yuzasi, px² */
export const ustmaUst = (a: XY[], b: XY[]): number => yuza(pc.intersection([a], [b]) as XY[][][]);
/** Varaqning ustidagi varaqlar yopmagan ulushi, 0…1 */
export const ochiqUlush = (v: XY[], ustida: XY[][]): number => ustida.length ? yuza(pc.difference([v], ...ustida.map(u => [u])) as XY[][][]) / halqa(v) : 1;

/* ---------- joylashuv ---------- */
/** Chizma va yozuvlardagi xatolar: ekrandan chiqqan, bir-birini bosgan, sahna boʻsh qolgan. Boʻsh roʻyxat — hammasi joyida */
export async function joylashuvXato(page: Page): Promise<string[]> {
  const q = (await holat(page)).qatlamlar.filter(x => x.koz > 0.5), xato: string[] = [], s = (await t(page, 'sahna').boundingBox())!, S = [s.x, s.y, s.x + s.width, s.y + s.height];
  const yz = await t(page, 'yozuv').evaluateAll(l => l.filter(e => getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.5).map(e => { const r = e.getBoundingClientRect(); return { nom: e.querySelector('b')!.textContent!, r: [r.left, r.top, r.right, r.bottom] as [number, number, number, number] }; }));
  const chiqdi = (nom: string, r: number[]) => { if (r[0] < S[0] - 1 || r[1] < S[1] - 1 || r[2] > S[2] + 1 || r[3] > S[3] + 1) xato.push(`${nom}: sahnadan chiqdi (${r.map(Math.round)})`); };
  if (yz.length !== q.length) xato.push(`${q.length} ta qatlam, ${yz.length} ta yozuv`);
  for (const x of q) chiqdi(`${x.nom} chizmasi`, quti(x.chizma)); for (const y of yz) chiqdi(`«${y.nom}» yozuvi`, y.r);
  yz.forEach((a, i) => {
    for (const b of yz.slice(i + 1)) if (Math.min(a.r[2], b.r[2]) - Math.max(a.r[0], b.r[0]) > 1 && Math.min(a.r[3], b.r[3]) - Math.max(a.r[1], b.r[1]) > 1) xato.push(`«${a.nom}» va «${b.nom}» yozuvlari ustma-ust`);
    const [x0, y0, x1, y1] = a.r, yer: XY[] = [[x0, y0 + 2], [x1, y0 + 2], [x1, y1 - 2], [x0, y1 - 2]]; for (const x of q) { const u = ustmaUst(yer, x.chizma); if (u > 12) xato.push(`«${a.nom}» yozuvi ${x.nom} chizmasini ${Math.round(u)} px² bosdi`); }
  });
  const h = quti([...q.flatMap(x => x.chizma), ...yz.flatMap((y): XY[] => [[y.r[0], y.r[1]], [y.r[2], y.r[3]]])]), en = (h[2] - h[0]) / s.width, boy = (h[3] - h[1]) / s.height;
  if (Math.max(en, boy) < 0.85) xato.push(`sahna boʻsh: chizma eniga ${Math.round(en * 100)} %, boʻyiga ${Math.round(boy * 100)} % egallagan`);
  return xato;
}
/** Tugmalar: ekrandan chiqqan, ustma-ust; barmoq bilan bosiladigan ekranda 40 px dan kichik */
export const tugmaXato = (page: Page): Promise<string[]> => page.evaluate(() => {
  const l = [...document.querySelectorAll<HTMLElement>('[data-t="oyna"] button')].filter(e => e.offsetWidth > 0), xato: string[] = [], tel = matchMedia('(pointer: coarse)').matches, nom = (e: HTMLElement) => e.dataset.t!;
  const q = l.map(e => e.getBoundingClientRect());
  l.forEach((e, i) => {
    const r = q[i]; if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) xato.push(`${nom(e)}: ekrandan chiqdi`);
    if (tel && Math.min(r.width, r.height) < 40) xato.push(`${nom(e)}: ${Math.round(r.width)} × ${Math.round(r.height)} px, barmoq uchun kichik`);
    q.slice(i + 1).forEach((b, j) => { if (Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1) xato.push(`${nom(e)} va ${nom(l[i + 1 + j])} ustma-ust`); });
  });
  return xato;
});

/* ---------- rasm ---------- */
export interface Rasm { en: number; boy: number; /** toʻrt burchak rangi */ burchak: string[]; /** har yozuv joyidagi toʻq piksellar ulushi */ yozuv: number[] }
/** «Rasmni saqlash» natijasi: oʻlchami, foni va yozuvlar ekrandagi joyida turgani */
export async function rasmOl(page: Page): Promise<Rasm & { nom: string }> {
  const [d] = await Promise.all([page.waitForEvent('download'), t(page, 'saqla').click()]), b64 = fs.readFileSync(await d.path()).toString('base64');
  return { nom: d.suggestedFilename(), ...await page.evaluate(async b64 => {
    const r = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])), x = new OffscreenCanvas(r.width, r.height).getContext('2d', { willReadFrequently: true })!; x.drawImage(r, 0, 0);
    const s = document.querySelector('[data-t="sahna"]')!.getBoundingClientRect(), k = r.width / s.width, rang = (a: number, b: number) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3).join();
    const yozuv = [...document.querySelectorAll('[data-t="yozuv"] b')].map(e => { const q = e.getBoundingClientRect(), d = x.getImageData((q.left - s.left) * k, (q.top - s.top) * k, q.width * k, q.height * k).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 240) n++; return n / (d.length / 4); });
    return { en: r.width, boy: r.height, burchak: [rang(4, 4), rang(r.width - 5, 4), rang(4, r.height - 5), rang(r.width - 5, r.height - 5)], yozuv };
  }, b64) };
}
