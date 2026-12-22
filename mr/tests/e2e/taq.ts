/* Mijozga taqdimot — qabul sinovlari uchun yordamchilar (22.12.2026).
   Boshqaruv faqat foydalanuvchi kabi: tugma, klaviatura, sichqoncha, barmoq. Boshqaruvlar `data-t` nomi bilan topiladi (matn tarjima
   qilinadi, nom oʻzgarmaydi). Ichkaridan faqat `window.__taq` oʻqiladi:
     holat()          — kamera qayerda, qaysi koʻrinish yoki kvartira ochiq, harakat tugadimi
     ekranda(x, y, h) — loyihadagi nuqta ekranning qayerida (piksel)
     kir(uy)          — kvartiraga toʻgʻridan-toʻgʻri kirish; yetib borgach tugaydigan Promise (keyin mijozga havola ham shu yoʻldan ochadi)
   TAQ_PROTO + TAQ_MOSLA: shu sinovlarni egasi tasdiqlagan prototipda yurgizish (manzili va `__taq` moslagichi). Kod yozilguncha
   sinovlarning oʻzi toʻgʻriligi shunday tekshirilgan. */
// @ts-ignore
import * as fs from 'node:fs';
import { expect, type Locator, type Page } from './fx';
import { frame, type XY } from '../../src/core/geo';
import { bLevels } from '../../src/core/levels';

declare const process: { env: Record<string, string | undefined> };
export const PROTO = process.env.TAQ_PROTO ?? '';

/* ---------- loyiha: etalon-yt (40 bino, 3 koʻcha) ---------- */
const FAYL = 'etalon-yt.archemistry.json', matn: string = fs.readFileSync(`tests/fixtures/etalon/${FAYL}`, 'utf8'), P = JSON.parse(matn).project;
export interface Uy { bino: number; qavat: number; tartib: number }
export interface Namuna extends Uy { oyna: [number, number, number]; tomon: number; xona: number; maydon: number; xonalar: number; quyosh: number }
/** Labning oʻz hisobidan jadval (tests/unit/taqdimot_namuna.test.ts yozadi va tekshiradi) */
export const NAMUNA: { soni: Record<string, number>; ichkisiz: Namuna[]; kvartiralar: Namuna[] } = JSON.parse(fs.readFileSync('tests/fixtures/taqdimot/etalon-yt.json', 'utf8'));
export const NOM: string = P.name;
const binolar: { r: XY[]; tepa: number }[] = P.buildings.map((b: any) => ({ r: b.footprint.map(frame(P.origin).toLocal), tepa: bLevels(P.settings, b).top }));

const ichida = ([x, y]: XY, r: XY[]) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
/** Nuqta qaysi bino ichida (1 dan; 0 — ochiq havoda) */
export const qaysiBino = (x: number, y: number, h: number) => binolar.findIndex(b => h < b.tepa && ichida([x, y], b.r)) + 1;
/** Kameradan derazagacha boshqa bino toʻsmaydi va deraza kameraga qaragan */
export function koringan(k: Holat, n: Pick<Namuna, 'oyna' | 'tomon'>): boolean {
  const [x, y, h] = n.oyna, a = n.tomon * Math.PI / 180, dx = k.x - x, dy = k.y - y;
  if ((dx * Math.sin(a) + dy * Math.cos(a)) / Math.hypot(dx, dy, k.h - h) < 0.25) return false;
  for (let s = 0.002; s < 1; s += 0.002) { const z = h + (k.h - h) * s; if (qaysiBino(x + Math.sin(a) * 0.5 + dx * s, y + Math.cos(a) * 0.5 + dy * s, z)) return false; }
  return true;
}

/* ---------- sahifa ---------- */
export interface Holat { joy: string | null; joylar: { id: string; nom: string }[]; band: boolean; qayer: 'koʻrinish' | 'tashqari' | 'bino' | 'uy'; x: number; y: number; h: number; /** qarash azimuti, gradus */ yaw: number; uy: Uy | null; /** shu koʻrinishga render qoʻyilgan */ render: boolean }
export const t = (page: Page, nom: string): Locator => page.locator(`[data-t="${nom}"]`);
export const holat = (page: Page): Promise<Holat> => page.evaluate(() => (window as any).__taq.holat());
/** Harakat tugashini kutish. Sahifa soati sinov qoʻlida boʻlsa (tezSoat), uni oldinga suradi */
export async function kut(page: Page, ms = 60_000): Promise<void> {
  const tinch = () => { const h = (window as any).__taq?.holat(); return !!h && !h.band; };
  if (!tez.has(page)) { await page.waitForFunction(tinch, null, { timeout: ms }); return; }
  for (const t0 = Date.now(); !(await page.evaluate(tinch)); await page.clock.runFor(200)) if (Date.now() - t0 > ms) throw new Error('taqdimot tinchimadi');
}
const tez = new WeakSet<Page>();

export async function loyihaOch(page: Page): Promise<void> {
  await page.goto('./');
  await page.setInputFiles('#file', { name: FAYL, mimeType: 'application/json', buffer: fs.readFileSync(`tests/fixtures/etalon/${FAYL}`) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store);
}
/** «Taqdimot» menyusi › «Mijozga koʻrsatish» */
export async function menyudan(page: Page): Promise<void> {
  await page.locator('#presPop').click();
  await t(page, 'mijozga').click({ timeout: 5000 });
  await kut(page);
}
export async function taqOch(page: Page): Promise<void> {
  if (PROTO) { await page.addInitScript({ path: process.env.TAQ_MOSLA }); await page.goto(PROTO); return void await kut(page); }
  await loyihaOch(page); await menyudan(page);
}
/** Kvartiraga toʻgʻridan-toʻgʻri kirish */
export async function kir(page: Page, { bino, qavat, tartib }: Uy): Promise<void> {
  await page.evaluate(u => { const w = window as any; w.__kirdi = false; void w.__taq.kir(u).then(() => { w.__kirdi = true; }); }, { bino, qavat, tartib });
  while (!(await page.evaluate(() => (window as any).__kirdi))) if (tez.has(page)) await page.clock.runFor(200); else await page.waitForTimeout(100);
  await kut(page);
}
/** Vaqt slayderini soatga qoʻyish (odam surgandek) */
export const soatga = (page: Page, soat: number) => t(page, 'soat').evaluate((e, v) => { (e as HTMLInputElement).value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); }, soat);
/** Loyihadagi nuqtaning ekrandagi joyi; ekrandan tashqarida yoki ustida boshqa narsa boʻlsa — null */
export const ekranda = (page: Page, n: readonly [number, number, number]): Promise<[number, number] | null> => page.evaluate(n => {
  const p = (window as any).__taq.ekranda(...n), q = document.querySelector('[data-t="tuval"]')!, r = q.getBoundingClientRect(); if (!p) return null;
  const x = p[0] + r.left, y = p[1] + r.top; return x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4 && document.elementFromPoint(x, y) === q ? [x, y] : null;
}, n);
/** Roʻyxatdan koʻrinishga oʻtish */
export async function joyga(page: Page, id: string): Promise<void> {
  const n = (await holat(page)).joylar.findIndex(j => j.id === id); expect(n, `«${id}» koʻrinishi bor`).toBeGreaterThanOrEqual(0);
  await t(page, 'yolak').locator('button').nth(n).click(); await kut(page);
}

/* ---------- vaqt ---------- */
/** Sahifa soati sinov qoʻlida va WebGL chizmaydi: uchish va yurish kompyuter tezligiga bogʻliq boʻlmay, qadam-baqadam tekshiriladi */
export async function tezSoat(page: Page): Promise<void> {
  await page.addInitScript(() => { const g = WebGL2RenderingContext.prototype as any; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) g[n] = () => {}; });
  await page.clock.install(); tez.add(page);
}
/** Harakat tugaguncha sahifa soatini `qadam` ms dan suradi. vaqt — sahifa vaqti (ms), iz — har qadamdagi holat */
export async function kuzat(page: Page, chek: number, qadam = 100): Promise<{ vaqt: number; iz: Holat[] }> {
  const soat = () => page.evaluate(() => performance.now()), t0 = await soat(), iz: Holat[] = [];
  for (;;) {
    await page.clock.runFor(qadam); const h = await holat(page), vaqt = await soat() - t0; iz.push(h);
    if (!h.band || vaqt > chek) return { vaqt, iz };
  }
}

/* ---------- render ---------- */
/** Koʻrinish kadrini yuklab olib, tayyor rasm sifatida oʻsha koʻrinishga qoʻyish. Asl renderda ham kadr shu, faqat orada model chizadi */
export async function renderQoy(page: Page): Promise<void> {
  await t(page, 'render').click(); const [y] = await Promise.all([page.waitForEvent('download'), t(page, 'kadrOl').click()]);
  await page.setInputFiles('[data-t="renderFayl"]', { name: 'render.png', mimeType: 'image/png', buffer: fs.readFileSync(await y.path()) });
  await expect.poll(async () => (await holat(page)).render).toBe(true);
}
/** Ikki kadr (PNG) chetlari orasidagi siljish, piksel: chetlar qaysi siljishda eng yaxshi ustma-ust tushadi. mos — oʻxshashlik (0…1).
    Kadrning oʻrtasi olinadi: u yerda tugma yoʻq */
export const siljish = (page: Page, a: { toString(k: 'base64'): string }, b: { toString(k: 'base64'): string }): Promise<{ dx: number; dy: number; mos: number }> => page.evaluate(async kadrlar => {
  const [A, B] = await Promise.all(kadrlar.map(async s => {
    const r = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))])), w = r.width, h = r.height, x = new OffscreenCanvas(w, h).getContext('2d')!; x.drawImage(r, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, k = new Float32Array(w * h), g = new Float32Array(w * h); for (let i = 0; i < k.length; i++) k[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    for (let y = 1; y < h - 1; y++) for (let i = y * w + 1; i < (y + 1) * w - 1; i++) g[i] = Math.min(60, Math.abs(k[i + 1] - k[i - 1]) + Math.abs(k[i + w] - k[i - w]));
    return { g, w, h };
  })), { w, h } = A, x0 = Math.round(w * 0.2), x1 = Math.round(w * 0.75), y0 = Math.round(h * 0.1), y1 = Math.round(h * 0.6), n = (x1 - x0) * (y1 - y0), N = 12;
  let eng = { dx: 0, dy: 0, mos: -1 };
  for (let dy = -N; dy <= N; dy++) for (let dx = -N; dx <= N; dx++) {
    let p = 0, q = 0, pp = 0, qq = 0, pq = 0;
    for (let y = y0; y < y1; y++) for (let i = y * w + x0, j = (y + dy) * w + x0 + dx, son = x1 - x0; son--; i++, j++) { const u = A.g[i], v = B.g[j]; p += u; q += v; pp += u * u; qq += v * v; pq += u * v; }
    const mos = (pq - p * q / n) / Math.sqrt((pp - p * p / n) * (qq - q * q / n)); if (mos > eng.mos) eng = { dx, dy, mos };
  }
  return eng;
}, [a.toString('base64'), b.toString('base64')]);

/* ---------- joylashuv ---------- */
/** Ekrandan chiqqan yoki ustma-ust tushgan boshqaruvlar; telefonda barmoq uchun 40 px dan kichik tugmalar */
export const joylashuvXato = (page: Page): Promise<string[]> => page.evaluate(() => {
  const kor = (e: Element) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return (e as HTMLElement).offsetParent !== null && c.visibility !== 'hidden' && +c.opacity > 0.05 && r.width > 4 && r.height > 4; };
  const nom = (e: Element) => (e as HTMLElement).dataset.t || e.getAttribute('aria-label') || e.textContent?.trim().slice(0, 24) || e.className;
  const ildiz = document.querySelector('[data-t="taqdimot"]')!, xato: string[] = [], tel = Math.min(innerWidth, innerHeight) < 500 && matchMedia('(pointer: coarse)').matches;
  const l = [...ildiz.querySelectorAll('button, input, [data-t="sarlavha"], [data-t="izoh"], [data-t="nom"]')].filter(e => kor(e) && !e.closest('[data-t="pinlar"], [data-t="yolak"]'));
  for (const e of l) {
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) xato.push(`${nom(e)}: ekrandan chiqdi`);
    if (tel && e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 40) xato.push(`${nom(e)}: ${Math.round(r.width)} × ${Math.round(r.height)} px, barmoq uchun kichik`);
  }
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (l[i].contains(l[j]) || l[j].contains(l[i])) continue;
    const a = l[i].getBoundingClientRect(), b = l[j].getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 3 && h > 3) xato.push(`${nom(l[i])} va ${nom(l[j])} ustma-ust: ${Math.round(w)} × ${Math.round(h)} px`);
  }
  return [...new Set(xato)];
});
