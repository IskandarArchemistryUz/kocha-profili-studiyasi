import { test, expect } from './fx';
import { QOSHNILAR, atrofQoy, derazalar, devorda, devorga, devorlar, ekranda, farq, holat, joyga, joylashuvXato, kut, kuzat, labQuyosh, loyihaOch, menyudan, oldiOchiq, qaysiBino, qoshnida, quyoshYozuvi, renderQoy, roparasi, t, taqOch, tezSoat, type Devor, type Holat } from './taq';

/* Mijozga taqdimot · 2-bosqich: istalgan derazadan manzara va quyosh. Xona va mebel chizilmaydi (egasi qarori, 22.12.2026): ular Binokorda.
   Sinov nomi — qabul sharti (CLAUDE.md §8). Quyosh vaqti Labning oʻz insolyatsiya hisobi bilan solishtiriladi. */
const orqaga = (page: Parameters<typeof t>[0]) => page.getByRole('button', { name: 'Orqaga', exact: true });
/** Qarash yoʻnalishi va devor normali orasidagi burchak, gradus */
const burchak = (h: Holat, n: [number, number]) => Math.abs((h.yaw - Math.atan2(n[0], n[1]) * 180 / Math.PI + 900) % 360 - 180);

test.describe('Mijozga taqdimot · derazadan manzara', () => {
  test.beforeEach(() => { test.setTimeout(150_000); });

  test('Istalgan deraza bosilsa, aynan oʻsha deraza oldiga uchiladi: koʻz poldan 1,6 m, xona chizilmaydi; «Orqaga» avvalgi koʻrinishga qaytaradi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const l = await derazalar(page, 4); expect(l.length, 'birinchi koʻrinishdan bosib boʻladigan derazalar').toBe(4);
    const kesdi: string[] = [], yur = async (nom: string) => { const y = await kuzat(page, 9000, 50); for (const h of y.iz) if (qaysiBino(h.x, h.y, h.h)) kesdi.push(nom); return y.vaqt; };
    for (const { v, q, xy } of l) {
      const p = devorda(v, q), nom = `${v.bino}, ${q}-qavat`; await page.mouse.click(...xy); expect(await yur(`${nom} ga`), nom).toBeLessThan(6000); const h = await holat(page);
      expect(h.oyna, nom).toEqual({ bino: v.bino, qavat: q }); expect(Math.hypot(h.x - p[0], h.y - p[1]), nom).toBeLessThan(3.2); expect(h.h, nom).toBeCloseTo(v.pol[q - 1] + 1.6, 1); expect(burchak(h, v.n), nom).toBeLessThan(1);
      await expect(t(page, 'sarlavha')).toHaveText(`${q}-qavatdan manzara`); await expect(t(page, 'izoh')).not.toBeEmpty();
      await orqaga(page).click(); await yur(`${nom} dan qaytish`); const o = await holat(page); expect(o.oyna).toBeNull(); expect(o.joy).toBe('qush'); await expect(t(page, 'kunlik')).toBeHidden(); await expect(t(page, 'qavatlar')).toBeHidden();
    }
    expect([...new Set(kesdi)], 'kamera bino ichidan oʻtdi').toEqual([]);
  });

  test('Taqdimotdagi «Deraza» koʻrinishi ham xonasiz: kamera bino tashqarisida, uy oldida turadi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'ichkari'); const h = await holat(page);
    expect(h.oyna).toMatchObject({ qavat: 3 }); expect(qaysiBino(h.x, h.y, h.h)).toBe(0); expect(devorlar.some(v => v.bino === h.oyna!.bino && burchak(h, v.n) < 1 && Math.abs((h.x - v.a[0]) * v.n[0] + (h.y - v.a[1]) * v.n[1]) < 2.4)).toBe(true);
    await expect(t(page, 'sarlavha')).toHaveText('3-qavatdan manzara'); await expect(t(page, 'kunlik')).toBeVisible(); await expect(t(page, 'qavatlar')).toBeVisible();
  });

  test('Atrofi yuklangan loyihada: kamera qoʻshni binolar ichidan ham oʻtmaydi, roʻparadagi masofa ularga ham oʻlchanadi', async ({ page }) => {
    await tezSoat(page); await loyihaOch(page); await atrofQoy(page); await menyudan(page); const kesdi: string[] = [], yur = async (nom: string) => { for (const h of (await kuzat(page, 9000, 50)).iz) if (qaysiBino(h.x, h.y, h.h) || qoshnida(h.x, h.y, h.h)) kesdi.push(nom); };
    for (const j of (await holat(page)).joylar.slice(1)) { await t(page, 'keyingi').click(); await yur(j.id); }
    // oxirgi koʻrinishdan (butun loyiha yuqoridan) qoʻshni binoga qaragan derazalarga
    const h = await holat(page), l: { v: Devor; q: number; xy: [number, number] }[] = [];
    for (const v of devorlar) {
      const q = Math.ceil(v.pol.length / 2), p = devorda(v, q), at: [number, number] = [p[0], p[1]]; if (l.length === 4 || l.some(x => x.v.bino === v.bino) || !oldiOchiq(v, q) || roparasi(v, q, at, QOSHNILAR) > 60 || roparasi(v, q, at, []) < 60) continue;
      const d = [h.x - p[0], h.y - p[1], h.h - p[2]], uz = Math.hypot(...d); let kor = (d[0] * v.n[0] + d[1] * v.n[1]) / uz > 0.3; for (let s = 1; s < 300 && kor; s++) { const [x, y, z] = p.map((k, i) => k + d[i] / uz * s); kor = !qaysiBino(x, y, z) && !qoshnida(x, y, z); }
      const xy = kor ? await ekranda(page, p) : null; if (xy) l.push({ v, q, xy });
    }
    expect(l.length, 'qoʻshni binoga qaragan, bosib boʻladigan derazalar').toBeGreaterThan(2);
    for (const { v, q, xy } of l) {
      const nom = `${v.bino}, ${q}-qavat`; await page.mouse.click(...xy); await yur(`${nom} ga`); const d = await holat(page); expect(d.oyna).toEqual({ bino: v.bino, qavat: q });
      const m = +(await t(page, 'izoh').innerText()).match(/binogacha\s([\d,]+)\smetr/)![1].replace(',', '.'); expect(Math.abs(m - roparasi(v, q, devorga(v, d), QOSHNILAR)), `${nom}: ${m} m`).toBeLessThan(1); await orqaga(page).click(); await yur(`${nom} dan qaytish`);
    }
    expect([...new Set(kesdi)], 'kamera bino ichidan oʻtdi').toEqual([]);
  });

  test('Tom, yer va hovlini bosish hech narsani oʻzgartirmaydi; suratni surish ham deraza ochmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const a = await holat(page), [d] = await derazalar(page, 1);
    const tomlar = devorlar.map(v => { const w = devorlar.filter(x => x.bino === v.bino), m = w.reduce((s, x) => [s[0] + (x.a[0] + x.b[0]) / 2 / w.length, s[1] + (x.a[1] + x.b[1]) / 2 / w.length], [0, 0]); return [m[0], m[1], v.pol.at(-1)! + 0.05] as [number, number, number]; }).filter(p => qaysiBino(p[0], p[1], p[2] - 1));
    const yer = devorlar.map(v => { const p = devorda(v, 1, 0.5, 0, 7); return [p[0], p[1], 0.05] as [number, number, number]; }).filter(p => !qaysiBino(...p)); let bosildi = 0;
    for (const p of [...tomlar.slice(0, 40), ...yer.slice(0, 40)]) { const xy = await ekranda(page, p); if (!xy) continue; const dl = Math.hypot(a.x - p[0], a.y - p[1], a.h - p[2]); let kor = true; for (let s = 1; s < dl - 1; s += 0.5) if (qaysiBino(p[0] + (a.x - p[0]) * s / dl, p[1] + (a.y - p[1]) * s / dl, p[2] + (a.h - p[2]) * s / dl)) { kor = false; break; } if (!kor) continue; await page.mouse.click(...xy); bosildi++; await page.clock.runFor(100); expect((await holat(page)).oyna, `${p.map(Math.round)}`).toBeNull(); if (bosildi === 12) break; }
    expect(bosildi).toBeGreaterThan(5);
    await page.mouse.move(...d.xy); await page.mouse.down(); await page.mouse.move(d.xy[0] - 60, d.xy[1], { steps: 6 }); await page.mouse.up(); await page.clock.runFor(1500); const b = await holat(page); expect([b.oyna, b.joy, b.band]).toEqual([null, a.joy, false]);
  });

  test('Quyosh tushadigan vaqt Labdagi insolyatsiya hisobi bilan bir xil: qish, bahor va yozda, turli tomonga qaragan derazalarda', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'dron'); const l = await derazalar(page, 5, v => (v.pol.length > 6 ? 3 : 2)); expect(l.length).toBeGreaterThanOrEqual(4); let quyoshli = 0;
    for (const { v, q, xy } of l) {
      await page.mouse.click(...xy); await kut(page); const h = await holat(page); expect(h.oyna).toEqual({ bino: v.bino, qavat: q });
      for (const [i, nom, kun] of [[0, 'Qish', [12, 22]], [1, 'Bahor', [3, 22]], [2, 'Yoz', [6, 22]]] as [number, string, [number, number]][]) {
        await t(page, 'fasl').getByRole('button').nth(i).click(); const lab = await labQuyosh(page, v, q, devorga(v, h), kun), ekran = await quyoshYozuvi(page); quyoshli += +(lab > 0);
        expect(Math.abs(ekran - lab), `${v.bino}, ${q}-qavat, ${nom}: «${await t(page, 'quyosh').innerText()}», Labda ${lab} daqiqa`).toBeLessThanOrEqual(10);
      }
      await orqaga(page).click(); await kut(page);
    }
    expect(quyoshli, 'solishtirilgan quyoshli holatlar').toBeGreaterThan(5);
  });

  test('Qavat almashtirilsa, kamera oʻsha qavat derazasiga koʻtariladi, tanlangan fasl va soat saqlanadi, quyosh vaqti qayta hisoblanadi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const l = await derazalar(page, 12, () => 2); let topildi = false;
    for (const { v, xy } of l) {
      const ust = v.pol.length - 1; if (ust < 6) continue; await page.mouse.click(...xy); await kut(page); const a = await holat(page), at = devorga(v, a), past = await labQuyosh(page, v, 2, at, [12, 22]), baland = await labQuyosh(page, v, ust, at, [12, 22]);
      if (Math.abs(baland - past) < 60) { await orqaga(page).click(); await kut(page); continue; } topildi = true;   // pastda soya, tepada quyosh: farq aniq koʻrinadigan uy
      await t(page, 'fasl').getByRole('button').first().click(); await t(page, 'soat').fill('630'); expect(Math.abs(await quyoshYozuvi(page) - past)).toBeLessThanOrEqual(10);
      await t(page, 'qavatlar').getByRole('button', { name: `${ust}-qavat`, exact: true }).click(); const y = await kuzat(page, 6000, 50), b = await holat(page); expect(y.vaqt).toBeLessThan(3500); expect(y.iz.filter(h => qaysiBino(h.x, h.y, h.h))).toEqual([]);
      expect(b.oyna).toEqual({ bino: v.bino, qavat: ust }); expect(b.h - a.h).toBeCloseTo(v.pol[ust - 1] - v.pol[1], 1); expect([b.fasl, b.soat]).toEqual(['qish', 630]); expect(Math.abs(await quyoshYozuvi(page) - baland)).toBeLessThanOrEqual(10); await expect(t(page, 'sarlavha')).toHaveText(`${ust}-qavatdan manzara`); break;
    }
    expect(topildi).toBe(true);
  });

  test('Soat surilsa yoki fasl almashsa, yorugʻlik va soyalar oʻzgaradi', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 498 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await taqOch(page); await joyga(page, 'ichkari');
    const surat = async () => { await page.waitForTimeout(900); return page.screenshot({ clip: { x: 390, y: 80, width: 340, height: 390 } }); };
    await t(page, 'fasl').getByRole('button').nth(1).click(); await t(page, 'soat').fill('600'); const ertalab = await surat(); await t(page, 'soat').fill('960'); const kechki = await surat(); expect(await farq(page, ertalab, kechki), 'soat 10:00 va 16:00').toBeGreaterThan(0.02);
    await t(page, 'soat').fill('600'); expect(await farq(page, ertalab, await surat()), 'oʻsha soat — oʻsha manzara').toBeLessThan(0.002); await t(page, 'fasl').getByRole('button').nth(0).click(); expect(await farq(page, ertalab, await surat()), 'bahor va qish, 10:00').toBeGreaterThan(0.02);
  });

  test('▶ kunni tongdan botguncha koʻrsatadi, yana bosilsa toʻxtaydi; oʻzi yurganda ham deraza oldida kun oʻtadi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const [d] = await derazalar(page, 1); await page.mouse.click(...d.xy); await kut(page); const boshi = (await holat(page)).soat;
    const kun = async (ms: number) => { const l: number[] = []; for (let i = 0; i < ms / 200; i++) { await page.clock.runFor(200); l.push((await holat(page)).soat); } return l; }, osadi = (l: number[]) => l.every((s, i) => !i || s >= l[i - 1] - 0.01);
    await page.getByRole('button', { name: 'Quyoshni kun boʻyi koʻrsatish' }).click(); await page.clock.runFor(1000); const l = await kun(12_000);
    const bot = l.indexOf(Math.max(...l)); expect(l[0], 'tongdan').toBeLessThan(7.5 * 60); expect(osadi(l.slice(0, bot + 1))).toBe(true); expect(l[bot], '22-mart, quyosh 18:50 da botadi').toBeGreaterThan(18.6 * 60); expect(l.at(-1), 'soʻng avvalgi soatga qaytadi').toBe(boshi); await expect(page.getByRole('button', { name: 'Quyoshni kun boʻyi koʻrsatish' })).toBeVisible();
    await page.getByRole('button', { name: 'Quyoshni kun boʻyi koʻrsatish' }).click(); await page.clock.runFor(3000); await page.getByRole('button', { name: 'Toʻxtatish' }).click(); const s = (await holat(page)).soat; await page.clock.runFor(1000); expect((await holat(page)).soat).toBe(s);
    await orqaga(page).click(); await kut(page); await joyga(page, 'ichkari'); const a = (await holat(page)).soat; await page.getByRole('button', { name: 'Oʻzi yursin' }).click(); const y = await kun(6000); expect(Math.max(...y) - Math.min(...y, a), 'oʻzi yurganda').toBeGreaterThan(240);
    for (let i = 0; i < 40 && (await holat(page)).joy === 'ichkari'; i++) await page.clock.runFor(500); expect((await holat(page)).joy, 'soʻng keyingi koʻrinishga oʻtadi').toBe('kesimp');
  });

  test('Tayyor render ustida ham deraza bosiladi; qaytganda render joyida, deraza koʻrinishidagi soat surilsa, render ochilib model koʻrinadi', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 498 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await taqOch(page); await joyga(page, 'dron'); await renderQoy(page); const [d] = await derazalar(page, 1); expect(d).toBeTruthy();
    await page.mouse.click(...d.xy); await expect.poll(async () => (await holat(page)).oyna, { timeout: 30_000 }).toEqual({ bino: d.v.bino, qavat: d.q }); await kut(page); expect((await holat(page)).render).toBe(false); await expect(t(page, 'pardaQol')).toBeHidden();
    await orqaga(page).click(); await expect.poll(async () => (await holat(page)).render, { timeout: 30_000 }).toBe(true);
    await joyga(page, 'ichkari'); await renderQoy(page); await expect(t(page, 'pardaQol')).toHaveAttribute('aria-valuenow', '100'); await t(page, 'soat').fill('1020'); await expect(t(page, 'pardaQol')).toHaveAttribute('aria-valuenow', '0', { timeout: 30_000 });
  });

  test('Klaviatura: ↑ va ↓ qavatni almashtiradi, Esc avvalgi koʻrinishga qaytaradi, taqdimot yopilmaydi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); const { v, q, xy } = (await derazalar(page, 6)).find(x => x.v.pol.length > 5)!; await page.mouse.click(...xy); await kut(page);
    const qavat = async () => (await holat(page)).oyna?.qavat; await page.keyboard.press('ArrowUp'); await kut(page); expect(await qavat()).toBe(q + 1); await page.keyboard.press('ArrowDown'); await kut(page); await page.keyboard.press('ArrowDown'); await kut(page); expect(await qavat()).toBe(q - 1);
    for (let i = 0; i < 12; i++) { await page.keyboard.press('ArrowUp'); await kut(page); } expect(await qavat(), 'eng yuqori qavatda toʻxtaydi').toBe(v.pol.length - 1);
    await page.keyboard.press('Escape'); await kut(page); const h = await holat(page); expect([h.oyna, h.joy]).toEqual([null, 'qush']); await expect(t(page, 'taqdimot')).toBeVisible();
  });

  test('Deraza oldida atrofga qaraladi, lekin kamera orqasidagi devorga burilib ketmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await joyga(page, 'ichkari'); const a = await holat(page), q = (await t(page, 'tuval').boundingBox())!;
    for (const yon of [1, -1]) { for (let k = 0; k < 6; k++) { const [x0, x1] = yon > 0 ? [0.62, 0.35] : [0.35, 0.62]; await page.mouse.move(q.x + q.width * x0, q.y + 200); await page.mouse.down(); await page.mouse.move(q.x + q.width * x1, q.y + 200, { steps: 6 }); await page.mouse.up(); await page.clock.runFor(900); } const h = await holat(page), d = Math.abs(((h.yaw - a.yaw + 540) % 360) - 180); expect(d, `${yon > 0 ? 'oʻngga' : 'chapga'}`).toBeGreaterThan(30); expect(d).toBeLessThan(70); expect(Math.hypot(h.x - a.x, h.y - a.y)).toBeLessThan(0.05); }
  });

  test('Derazani bosish mumkinligi yerdagi birinchi koʻrinishda bir marta aytiladi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); const x = t(page, 'taqdimot').getByRole('status'); await expect(x).toBeHidden(); await joyga(page, 'kocha'); await expect(x).toHaveText(/Istalgan derazani bosing/); await page.clock.runFor(6000); await expect(x).toBeHidden(); await joyga(page, 'hovli'); await expect(x).toBeHidden();
  });

  for (const [w, h, tel] of [[1440, 900, 0], [1024, 498, 0], [390, 844, 1], [844, 390, 1]] as const) test.describe(`${w} × ${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: !!tel, isMobile: !!tel });
    test('Deraza oldida hamma tugma ekranda, ustma-ust emas, telefonda barmoqqa yetarli (40 px), tanlangan qavat koʻrinib turadi', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page);
      const tekshir = async (nom: string) => { await page.clock.runFor(800); expect(await joylashuvXato(page), nom).toEqual([]); const R = (await t(page, 'qavatlar').boundingBox())!, b = (await t(page, 'qavatlar').locator('[aria-pressed="true"]').boundingBox())!; expect(b.y >= R.y - 1 && b.y + b.height <= R.y + R.height + 1, `${nom}: tanlangan qavat`).toBe(true); };
      await joyga(page, 'ichkari'); await tekshir('taqdimotdagi deraza'); await joyga(page, 'dron'); const d = (await derazalar(page, 14)).sort((a, b) => b.v.pol.length - a.v.pol.length)[0]; expect(d.v.pol.length).toBeGreaterThan(6);
      if (tel) await page.touchscreen.tap(...d.xy); else await page.mouse.click(...d.xy); await kut(page); expect((await holat(page)).oyna).toEqual({ bino: d.v.bino, qavat: d.q }); await tekshir('bosilgan deraza');
      await t(page, 'qavatlar').getByRole('button').first().click(); await kut(page); expect((await holat(page)).oyna!.qavat).toBe(d.v.pol.length - 1); await tekshir('eng yuqori qavat');
    });
  });

  test.describe('telefon', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    test('Telefon burilsa ham tanlangan qavat koʻrinib turadi va hamma narsa ekranga sigʻadi', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'ichkari'); const Q = t(page, 'qavatlar');
      const bur = async (w: number, h: number) => {
        await page.setViewportSize({ width: w, height: h }); await expect.poll(async () => { await page.clock.runFor(300); return joylashuvXato(page); }, { message: `${w} × ${h}`, timeout: 20_000 }).toEqual([]);
        await expect.poll(() => Q.locator('> div').evaluate(e => {
          const R = e.getBoundingClientRect(), b = e.querySelector('[aria-pressed="true"]')!.getBoundingClientRect(), xira = getComputedStyle(e).maskImage !== 'none', sigmadi = e.scrollHeight > e.clientHeight + 2;
          return [b.top >= R.top - 1 && b.bottom <= R.bottom + 1 ? '' : 'tanlangan qavat koʻrinmaydi', xira === sigmadi ? '' : 'roʻyxat cheti faqat sigʻmaganda xira boʻladi'].filter(Boolean);
        }), { message: `${w} × ${h}`, timeout: 20_000 }).toEqual([]);
      };
      await Q.getByRole('button').last().click(); await kut(page); await bur(390, 844); await Q.getByRole('button').first().click(); await kut(page); await bur(844, 390); await Q.getByRole('button').nth(5).click(); await kut(page); await bur(667, 375);
    });
    test('Eng uzun tarjimada (fransuzcha) ham deraza oldidagi matn kesilmaydi', async ({ page }) => {
      await page.addInitScript(() => { localStorage.setItem('mr-lang', 'fr'); localStorage.setItem('kps_lang', 'fr'); }); await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'ichkari'); expect(await joylashuvXato(page)).toEqual([]);
    });
  });

  test('Interfeys tanlangan tilda: inglizchada deraza oldida ham oʻzbekcha soʻz qolmaydi. Animatsiya oʻchirilgan boʻlsa, kun koʻrsatkichi yoʻq', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('kps_lang', 'en'); }); await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'dron'); const [d] = await derazalar(page, 1); await page.mouse.click(...d.xy); await kut(page);
    for (let i = 0; i < 3; i++) {
      await t(page, 'fasl').getByRole('button').nth(i).click(); const matn = await t(page, 'taqdimot').evaluate(e => { const q = e.cloneNode(true) as HTMLElement; q.querySelector('[data-t="nom"]')?.remove(); return [q.textContent, ...[...q.querySelectorAll('[aria-label], [aria-valuetext]')].flatMap(x => [x.getAttribute('aria-label'), x.getAttribute('aria-valuetext')])].join(' '); });
      expect(matn.match(/\S*ʻ\S*|\b(deraza\w*|manzara|quyosh\w*|qavat\w*|soat|fasl|qish|bahor|yoz|gacha|orqaga|tushadi|tushmaydi)\b|\d+-(mart|iyun|dekabr)/gi) ?? []).toEqual([]);
    }
    await expect(page.locator('.tq-avto')).toBeHidden();
  });
});
