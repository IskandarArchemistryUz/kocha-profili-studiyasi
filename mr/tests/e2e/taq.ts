/* Mijozga taqdimot — qabul sinovlari uchun yordamchilar (22.12.2026).
   Boshqaruv faqat foydalanuvchi kabi: tugma, klaviatura, sichqoncha, barmoq. Boshqaruvlar `data-t` nomi bilan topiladi (matn tarjima
   qilinadi, nom oʻzgarmaydi). Ichkaridan faqat `window.__taq` oʻqiladi:
     holat()          — kamera qayerda, qaysi koʻrinish ochiq, harakat tugadimi
     ekranda(x, y, h) — loyihadagi nuqta ekranning qayerida (piksel) */
// @ts-ignore
import * as fs from 'node:fs';
import { expect, type Locator, type Page } from './fx';
import { frame, type XY } from '../../src/core/geo';
import { bLevels } from '../../src/core/levels';

/* ---------- loyiha: etalon-yt (40 bino, 3 koʻcha) ---------- */
const FAYL = 'etalon-yt.archemistry.json', matn: string = fs.readFileSync(`tests/fixtures/etalon/${FAYL}`, 'utf8'), P = JSON.parse(matn).project;
export const NOM: string = P.name;
const binolar: { r: XY[]; tepa: number }[] = P.buildings.map((b: any) => ({ r: b.footprint.map(frame(P.origin).toLocal), tepa: bLevels(P.settings, b).top }));

const ichida = ([x, y]: XY, r: XY[]) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
/** Nuqta qaysi bino ichida (1 dan; 0 — ochiq havoda) */
export const qaysiBino = (x: number, y: number, h: number) => binolar.findIndex(b => h < b.tepa && ichida([x, y], b.r)) + 1;

/* ---------- sahifa ---------- */
export interface Holat { joy: string | null; joylar: { id: string; nom: string }[]; band: boolean; x: number; y: number; h: number; /** qarash azimuti, gradus */ yaw: number; /** shu koʻrinishga render qoʻyilgan */ render: boolean }
export const t = (page: Page, nom: string): Locator => page.locator(`[data-t="${nom}"]`);
export const holat = (page: Page): Promise<Holat> => page.evaluate(() => (window as any).__taq.holat());
/** Harakat tugashini kutish. Sahifa soati sinov qoʻlida boʻlsa (tezSoat), uni oldinga suradi */
export async function kut(page: Page, ms = 60_000): Promise<void> {
  const tinch = () => { const h = (window as any).__taq?.holat(); return !!h && !h.band; };
  if (!tez.has(page)) { await page.waitForFunction(tinch, null, { timeout: ms }); return; }
  for (const t0 = Date.now(); !(await page.evaluate(tinch)); await page.clock.runFor(200)) if (Date.now() - t0 > ms) throw new Error('taqdimot tinchimadi');
}
const tez = new WeakSet<Page>();

export async function loyihaOch(page: Page, nom?: string): Promise<void> {
  const fayl = nom ? JSON.stringify({ ...JSON.parse(matn), project: { ...P, name: nom } }) : matn;
  await page.goto('./');
  await page.setInputFiles('#file', { name: FAYL, mimeType: 'application/json', buffer: Buffer.from(fayl) });
  await expect(page).toHaveURL(/#\/p\/p_/, { timeout: 30_000 }); await page.waitForFunction(() => !!(window as any).__mr?.store);
}
/** Loyiha atrofidagi mavjud bino: rejasi (mahalliy metr) va balandligi */
export interface Qoshni { r: XY[]; h: number }
/** Uchastkaning toʻrt tomonida, chegaradan 20 m narida binolar qatori: janub va gʻarbda past, shimol va sharqda 20 qavatgacha */
export const QOSHNILAR: Qoshni[] = ((b: (x: number, y: number, en: number, boy: number, h: number) => Qoshni) => [
  ...[-160, -76, 8, 92].flatMap((x, i) => [b(x, -159, 66, 14, 24), b(x, 145, 66, 14, [27, 60, 40, 33][i])]), ...[-125, -40, 45].flatMap((y, i) => [b(-194, y, 14, 66, 24), b(180, y, 14, 66, [60, 40, 33][i])]),
])((x, y, en, boy, h) => ({ r: [[x, y], [x + en, y], [x + en, y + boy], [x, y + boy]], h }));
/** Nuqta qoʻshni bino ichida */
export const qoshnida = (x: number, y: number, h: number): boolean => QOSHNILAR.some(b => h < b.h && ichida([x, y], b.r));
/** Atrofni xaritadan yuklangandek qoʻyish: internet va server kerak emas */
export async function atrofQoy(page: Page): Promise<void> {
  const G = frame(P.origin).toGeo, buildings = QOSHNILAR.map((b, i) => ({ id: 9000 + i, rings: [b.r.map(G)], h: b.h, hSrc: 'levels', kind: 'apartments' }));
  await page.evaluate(([buildings, center]) => {
    const ed = (window as any).__mr, osm = { buildings, roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } }); ed.ctxMgr.current = { v: 1, center, radius: 500, fetched: 'sinov', osm, terrain: null, imagery: null, missing: [] }; ed.showContext(ed.ctxMgr.current);
  }, [buildings, P.origin] as const);
  await page.waitForFunction(n => (window as any).__mr.scene.ctx?.blds?.length === n, QOSHNILAR.length, { timeout: 30_000 });
}

/** «Taqdimot» menyusi › «Mijozga koʻrsatish» */
export async function menyudan(page: Page): Promise<void> {
  await page.locator('#presPop').click();
  await t(page, 'mijozga').click({ timeout: 5000 });
  await kut(page);
}
export async function taqOch(page: Page): Promise<void> {
  await loyihaOch(page); await menyudan(page);
}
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

/** Hamma binoning burchaklari ekranda qayerda (piksel, 3D oyna ichida) */
export const binolarEkranda = (page: Page): Promise<([number, number] | null)[]> => page.evaluate(l => l.map(([x, y, h]) => (window as any).__taq.ekranda(x, y, h)), binolar.flatMap(b => b.r.flatMap(([x, y]) => [[x, y, 0], [x, y, b.tepa]])));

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
  await expect.poll(async () => (await holat(page)).render, { timeout: 45_000 }).toBe(true);   // rasm ochiladi, kadr chuqurligi hisoblanadi: CI da video karta yoʻq, 5 soniya yetmaydi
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

/** Ikki kadr (PNG) orasida rangi boshqa piksellar ulushi, 0…1 */
export const farq = (page: Page, a: { toString(k: 'base64'): string }, b: { toString(k: 'base64'): string }): Promise<number> => page.evaluate(async kadrlar => {
  const [A, B] = await Promise.all(kadrlar.map(async s => { const r = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))])), x = new OffscreenCanvas(r.width, r.height).getContext('2d')!; x.drawImage(r, 0, 0); return x.getImageData(0, 0, r.width, r.height).data; }));
  let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
  return n / (A.length / 4);
}, [a.toString('base64'), b.toString('base64')]);
