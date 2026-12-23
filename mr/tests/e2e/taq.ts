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
import { daySteps } from '../../src/core/sun';

/* ---------- loyiha: etalon-yt (40 bino, 3 koʻcha) ---------- */
const FAYL = 'etalon-yt.archemistry.json', matn: string = fs.readFileSync(`tests/fixtures/etalon/${FAYL}`, 'utf8'), P = JSON.parse(matn).project;
export const NOM: string = P.name;
const binolar: { r: XY[]; tepa: number }[] = P.buildings.map((b: any) => ({ r: b.footprint.map(frame(P.origin).toLocal), tepa: bLevels(P.settings, b).top }));

const ichida = ([x, y]: XY, r: XY[]) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
/** Nuqta qaysi bino ichida (1 dan; 0 — ochiq havoda) */
export const qaysiBino = (x: number, y: number, h: number) => binolar.findIndex(b => h < b.tepa && ichida([x, y], b.r)) + 1;

/* ---------- derazalar: loyiha faylidan, taqdimot kodisiz ---------- */
/** Turar joy binosining devori: uchlari, tashqariga qaragan tomoni va qavatlar poli (oxirgisi — tom) */
export interface Devor { bino: string; a: XY; b: XY; n: XY; L: number; pol: number[] }
export const devorlar: Devor[] = P.buildings.filter((b: any) => b.use === 'turar').flatMap((b: any) => {
  const r: XY[] = b.footprint.map(frame(P.origin).toLocal), V = bLevels(P.settings, b), s = Math.sign(r.reduce((q, p, i) => { const k = r[(i + 1) % r.length]; return q + p[0] * k[1] - k[0] * p[1]; }, 0));
  return r.map((a, i): Devor => { const c = r[(i + 1) % r.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); return { bino: b.id, a, b: c, n: [(c[1] - a[1]) / L * s, -(c[0] - a[0]) / L * s], L, pol: Array.from({ length: b.floors + 1 }, (_, f) => V.at(f)) }; }).filter((v, i) => v.L > 8 && !b.gen?.blind?.includes(i));
});
/** Devordagi nuqta: u — uchlari orasida 0…1, q — qavat (1 dan), h — poldan balandlik; old — devordan tashqariga, m */
export const devorda = (v: Devor, q: number, u = 0.5, h = 1.5, old = 0): [number, number, number] => [v.a[0] + (v.b[0] - v.a[0]) * u + v.n[0] * old, v.a[1] + (v.b[1] - v.a[1]) * u + v.n[1] * old, v.pol[q - 1] + h];
/** Ikki nuqta orasida bino yoʻq */
const ochiq = (a: readonly number[], b: readonly number[]): boolean => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.4); for (let i = 0; i <= n; i++) { const t = i / n; if (qaysiBino(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)) return false; } return true; };
/** Oldi 10 metrgacha ochiq devor: roʻparasi berk derazadan manzara yoʻq */
export const oldiOchiq = (v: Devor, q: number): boolean => ochiq(devorda(v, q, 0.5, 1.6, 0.2), devorda(v, q, 0.5, 1.6, 10));
/** Hozirgi kadrda shu qavat devorining oʻrtasi koʻrinib, bosib boʻladigan joyi: ekrandagi nuqta */
export async function devorEkranda(page: Page, v: Devor, q: number): Promise<[number, number] | null> { const h = await holat(page), p = devorda(v, q), k = [h.x - p[0], h.y - p[1]], m = Math.hypot(...k); return (k[0] * v.n[0] + k[1] * v.n[1]) / m > 0.35 && ochiq([h.x, h.y, h.h], devorda(v, q, 0.5, 1.5, 0.15)) ? ekranda(page, p) : null; }
/** Hozirgi koʻrinishdan bosib boʻladigan derazalar, har binodan bittadan */
export async function derazalar(page: Page, soni: number, qavat: (v: Devor) => number = v => Math.ceil(v.pol.length / 2)): Promise<{ v: Devor; q: number; xy: [number, number] }[]> {
  const l: { v: Devor; q: number; xy: [number, number] }[] = [];
  for (const v of devorlar) { if (l.length === soni) break; const q = qavat(v); if (q < 2 || l.some(x => x.v.bino === v.bino) || !oldiOchiq(v, q)) continue; const xy = await devorEkranda(page, v, q); if (xy) l.push({ v, q, xy }); }
  return l;
}
/** p dan d tomonga nur bino chizigʻiga necha metrda yetadi */
const nurga = (p: XY, d: XY, r: XY[]): number => Math.min(...r.map((a, i) => { const b = r[(i + 1) % r.length], ex = b[0] - a[0], ey = b[1] - a[1], k = d[0] * ey - d[1] * ex, m = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / k, s = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / k; return m > 0.01 && s >= 0 && s <= 1 ? m : Infinity; }));
/** Derazaga quyosh necha daqiqa tushadi: Labning «Derazalar insolyatsiyasi» qoidasi (core/apartments windowSun), quyosh oʻrni va bino soyalari ham Labniki. at — derazaning devordagi oʻrni */
export async function labQuyosh(page: Page, v: Devor, q: number, at: XY, kun: [number, number]): Promise<number> {
  const xs = devorlar.flatMap(d => [d.a[0], d.b[0]]), ys = devorlar.flatMap(d => [d.a[1], d.b[1]]), prizma: { ring: XY[]; top: number }[] = await page.evaluate(k => (window as any).__mr.aroundPrisms(...k, 350), [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  const p: XY = [at[0] + v.n[0] * 0.3, at[1] + v.n[1] * 0.3], z = v.pol[q - 1] + 1.2, soat = daySteps(2026, ...kun, P.origin[1], P.origin[0], 10, 3).reduce((s, { alt, az, dt }) => {
    const a = az * Math.PI / 180, d: XY = [Math.sin(a), Math.cos(a)]; if (d[0] * v.n[0] + d[1] * v.n[1] <= 0) return s;
    return prizma.some(b => { const m = b.top > z ? nurga(p, d, b.ring) : Infinity; return m < 500 && m * Math.tan(alt * Math.PI / 180) < b.top - z; }) ? s : s + dt;
  }, 0); return Math.round(soat * 60);
}
/** Derazaning devordagi oʻrni: kamera uning roʻparasida turadi */
export const devorga = (v: Devor, h: Holat): XY => { const d = (h.x - v.a[0]) * v.n[0] + (h.y - v.a[1]) * v.n[1]; return [h.x - v.n[0] * d, h.y - v.n[1] * d]; };
/** «quyosh 9:10 dan 14:30 gacha» yozuvidagi jami vaqt, daqiqa */
export const quyoshYozuvi = async (page: Page): Promise<number> => [...(await t(page, 'quyosh').innerText()).matchAll(/(\d+):(\d\d) dan (\d+):(\d\d) gacha/g)].reduce((s, m) => s + (+m[3] - +m[1]) * 60 + +m[4] - +m[2], 0);

/* ---------- sahifa ---------- */
export interface Holat { joy: string | null; joylar: { id: string; nom: string }[]; band: boolean; x: number; y: number; h: number; /** qarash azimuti, gradus */ yaw: number; /** shu koʻrinishga render qoʻyilgan */ render: boolean; /** qaysi deraza oldida (boshqa koʻrinishda null) */ oyna: { bino: string; qavat: number } | null; /** deraza oldidagi vaqt, daqiqa */ soat: number; fasl: string }
export const t = (page: Page, nom: string): Locator => page.locator(`[data-t="${nom}"]`);
export const holat = (page: Page): Promise<Holat> => page.evaluate(() => (window as any).__taq.holat());
/** Harakat tugashini va oxirgi kadr chizilishini kutish (bosish ekrandagi kadr boʻyicha hisoblanadi). Sahifa soati sinov qoʻlida boʻlsa (tezSoat), uni oldinga suradi */
export async function kut(page: Page, ms = 60_000): Promise<void> {
  const tinch = () => { const h = (window as any).__taq?.holat(); return !!h && !h.band; };
  if (!tez.has(page)) { await page.waitForFunction(tinch, null, { timeout: ms }); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); return; }
  for (const t0 = Date.now(); !(await page.evaluate(tinch)); await page.clock.runFor(200)) if (Date.now() - t0 > ms) throw new Error('taqdimot tinchimadi');
  await page.clock.runFor(50);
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
/** Deraza roʻparasidagi eng yaqin binogacha (loyihaniki yoki qoʻshni), koʻz balandligida, 12° gacha yon tomonni ham hisobga olib, m */
export const roparasi = (v: Devor, q: number, at: XY, l: Qoshni[]): number => {
  const z = v.pol[q - 1] + 1.6, p: XY = [at[0] + v.n[0] * 0.05, at[1] + v.n[1] * 0.05], az = Math.atan2(v.n[1], v.n[0]), B = [...binolar.map(b => ({ r: b.r, h: b.tepa })), ...l].filter(b => b.h > z);
  return Math.min(...[-12, -6, 0, 6, 12].flatMap(g => { const a = az + g * Math.PI / 180; return B.map(b => nurga(p, [Math.cos(a), Math.sin(a)], b.r)); }));
};

/** «Taqdimot» menyusi › «Mijozga koʻrsatish»; telefon ekranida (23.12) — «Yana» varagʻida */
export async function menyudan(page: Page): Promise<void> {
  await page.locator('#presPop:visible, #telMenyu').first().click();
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
  /** Koʻrinib turgan qismi: roʻyxat ichida surilib ketgani hisobga olinmaydi */
  const joy = (e: Element) => { let { left, top, right, bottom } = e.getBoundingClientRect(); for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); left = Math.max(left, q.left); top = Math.max(top, q.top); right = Math.min(right, q.right); bottom = Math.min(bottom, q.bottom); } return { left, top, right, bottom }; };
  const nom = (e: Element) => (e as HTMLElement).dataset.t || e.getAttribute('aria-label') || e.textContent?.trim().slice(0, 24) || e.className;
  const ildiz = document.querySelector('[data-t="taqdimot"]')!, xato: string[] = [], tel = Math.min(innerWidth, innerHeight) < 500 && matchMedia('(pointer: coarse)').matches;
  const l = [...ildiz.querySelectorAll('button, input, [data-t="sarlavha"], [data-t="izoh"], [data-t="nom"], [data-t="qavatlar"] > span')].filter(e => { const j = joy(e); return kor(e) && j.right - j.left > 4 && j.bottom - j.top > 4 && !e.closest('[data-t="pinlar"], [data-t="yolak"]'); });
  for (const e of l) {
    const r = e.getBoundingClientRect(), j = joy(e);
    if (j.left < -1 || j.top < -1 || j.right > innerWidth + 1 || j.bottom > innerHeight + 1) xato.push(`${nom(e)}: ekrandan chiqdi`);
    if (/^(izoh|sarlavha)$/.test((e as HTMLElement).dataset.t ?? '') && e.scrollHeight > e.clientHeight + 2) xato.push(`${nom(e)}: matn kesilib qoldi («${e.textContent}»)`);
    if (tel && e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 40) xato.push(`${nom(e)}: ${Math.round(r.width)} × ${Math.round(r.height)} px, barmoq uchun kichik`);
  }
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (l[i].contains(l[j]) || l[j].contains(l[i])) continue;
    const a = joy(l[i]), b = joy(l[j]), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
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
