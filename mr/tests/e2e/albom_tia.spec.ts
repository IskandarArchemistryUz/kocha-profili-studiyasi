import { test, expect } from './fx';
import * as fs from 'node:fs';
import * as zlib from 'node:zlib';

/**
 * 17.12 (albom, prototip): Chizmadon «TIA» darajasida yangi uslubdagi iqtisodiy sahifalar — «Pul oqimi va navbatlar»,
 * «Sezgirlik va SWOT», «Koʻrsatkichlar», «Ijtimoiy taʼminot», «Kvartira tarkibi» (oʻzbekcha UI da uzTerms bilan «Xonadon tarkibi»), «Hovli landshafti» (reja va kesim A–A bir oʻqda), «Koʻchalar va transport» (Koʻchasoz uslubidagi kesim), «Quyosh va soya», «Joylashuv va kontekst» (oʻzbekcha UI da uzTerms bilan «Joylashuv va atrof»; Toshkent asos xaritasi, yoʻldagi eng qisqa masofalar; xizmatlar yuklanmagani uchun uchastkadan asosiy yoʻlgacha toʻgʻri ulanadi) — jonli loyiha hisobidan (etalon: Yangi Toshkent). Sahifalar roʻyxatda bor, chiziladi, raqamlar Lab hisobi bilan bir xil.
 * GX_SHOTS=papka — sahifalar suratlari.
 */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json', shots = process.env.GX_SHOTS;
test.use({ deviceScaleFactor: shots ? 2.5 : 1 });

/** PDF ichidan: yozuv hoshiyalarining eni («2 Tr» oldidagi oxirgi «w», varaq mm ida) va <use> qoliplari — nechtasining shakli oʻz chegarasidan (BBox) tashqarida, yaʼni koʻrinmaydi */
function pdfTahlil(f: Buffer): { hoshiya: number[]; qolip: number; kesilgan: number } {
  const s = f.toString('latin1'), hoshiya: number[] = []; let qolip = 0, kesilgan = 0;
  for (const m of s.matchAll(/(?<!end)stream\r?\n/g)) {
    const a = m.index + m[0].length, dict = s.slice(s.lastIndexOf(' obj', a), a); let t = '';
    try { t = zlib.inflateSync(f.subarray(a, s.indexOf('endstream', a)), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1'); } catch { continue; }
    let w = 0; for (const q of t.matchAll(/([\d.]+) w\b|\b2 Tr\b/g)) if (q[1]) w = Number(q[1]); else hoshiya.push(w);
    const bb = /\/Subtype\s*\/Form/.test(dict) ? /\/BBox\s*\[\s*([-\d.\s]+)\]/.exec(dict)?.[1].trim().split(/\s+/).map(Number) : undefined; if (!bb) continue;
    const c = /1\.? 0\.? 0\.? 1\.? (-?[\d.]+) (-?[\d.]+) cm/.exec(t), p = /(-?[\d.]+) (-?[\d.]+) m\b/.exec(t), x = Number(p?.[1]) + Number(c?.[1] ?? 0), y = Number(p?.[2]) + Number(c?.[2] ?? 0);
    qolip++; if (!(x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3])) kesilgan++;
  }
  return { hoshiya, qolip, kesilgan };
}

test('Albom TIA: Qisqa xulosa, Meʼyorlar roʻyxati, Huquqiy rejim, Joylashuv, Pul oqimi, Sezgirlik, Koʻrsatkichlar, Ijtimoiy taʼminot, Kvartira tarkibi, Hovli, Koʻchalar, Quyosh sahifalari jonli loyihadan', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); });
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'etalon-yt.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
  await page.click('#chOpen');
  // etalon loyihada albom saqlangan — boshlash oynasi oʻrniga «Albom tarkibi» orqali TIA darajasi
  if (await page.locator('.ch-start .ch-stbox').isVisible().catch(() => false)) {
    await page.click('#chStLvl [data-lvl=tia]'); await page.click('#chStGo');
  } else {
    await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
    await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true', { timeout: 60_000 });
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('.ch-page svg').first()).toBeVisible({ timeout: 60_000 });
  const names = await page.locator('#chSPages .ch-srow .nm').allTextContents();
  console.log('ALBOM TIA', names.length, JSON.stringify(names));
  for (const [t, keys] of [['Qisqa xulosa', ['Mavze iqtisodiy jihatdan', 'Loyiha', 'Iqtisodiyot', 'Yetishmaydi', 'Keyingi qadamlar', 'Hokimlik bilan bosh reja zonasini', 'Yer kadastri va uchastkaga huquqni tekshirish.', 'Batafsil: Meʼyorlar roʻyxati', 'Batafsil: Koʻrsatkichlar', 'Janubdan koʻrinish', 'Gʻarbdan koʻrinish', 'Bogʻcha', '9 qavat']], ['Meʼyorlar roʻyxati', ['Talab', 'Meʼyor', 'Loyihada', 'Holat', 'Manba', 'Bosh reja va zichlik', 'Uchastka shahar bosh rejasi zonasiga mosligi', '100 % mos emas', 'bajarilmagan', 'koʻrib chiqiladi', 'Qayerda, kalit reja', 'Nima qilinadi', 'Bosh rejaga oʻzgartirish kiritish', 'Turar qavatlarni kamaytirish', 'Lab talqini, davlat ekspertizasi emas.']], ['Huquqiy rejim', ['Bosh rejadan koʻchirma, M 1:', 'Huquqiy holat', 'Bosh reja zonasi', 'qishloq xoʻjaligi zonasi, uchastkaning 100 %', 'konservatsiya; M, muhofaza qilish', '28.10.2025, shahar atrofi hududi', 'Chegara nuqtalari', '41,292126°', '69,439150°', 'Cheklovlar', 'ELU, kuchlanishi berilmagan', 'Sugʻorish kanali, ariq × 6', 'ichida', 'Turar joy qurish uchun bosh', 'dshk.shaffofqurilish.uz']], ['Joylashuv va atrof', ['Masofa, km', 'Shahar markazi, Amir Temur xiyoboni', 'Metro, «Rohat» bekati', 'Aeroport, 2-terminal', '13,7', '21,4', '11,3', '22,1', 'Shahar ichidagi oʻrni', 'Amir Temur xiyoboni', 'yoʻlda 21,4 km', 'Atrof, M 1:']], ['Pul oqimi va navbatlar', ['1-navbat', '73,4', '203,0', '157,1', 'Mablagʻ ehtiyoji']], ['Sezgirlik va SWOT', ['Foyda tushumga nisbatan', '19,75', 'Kuchli tomonlar']], ['Koʻrsatkichlar', ['Hudud balansi', '8,00', '1\u00a0273', '2\u00a0673', 'Turar joy va aholi', 'Meʼyorga mos emas']], ['Ijtimoiy taʼminot', ['Talab va sigʻim', '442', '188', '2\u00a0673', 'Bogʻcha uchastkasi, aksonometriya', 'Maktab uchastkasi']], ['Xonadon tarkibi', ['Tarkib', '1\u00a0273', '565', '-bino, tipik qavat', 'Quyosh va yoʻnalish', 'Ikkala talab bajarilgan', 'Shaxmatka', 'Vaziyat sxemasi']], ['Hovli landshafti', ['Rejadagi hovli', 'Butun mavze', '4\u00a0163', '37,0', '4\u00a0522', '152', 'Hovli rejasi, M 1:500', 'Kesim A–A, M 1:500', 'Qish, 22 dekabr, 25°', 'Yoz, 22 iyun, 72°', 'Qishda 49 m']], ['Koʻchalar va transport', ['Koʻcha tarmogʻi', 'Avtoturargoh talabi', '2\u00a0006', '820', 'Qizil chiziqlar orasi 20 m', 'Kalit reja', 'Kesim 1–1. Turar joy koʻchasi, 20 m']], ['Quyosh va soya', ['Quyosh yoʻli', 'Tushda balandlik', 'Soya izlari: 10:00, 12:30 va 15:00', 'ochiq joylarning 11 % i soyada', 'Uchala paytda soyada', 'Gʻarbga qaragan uzun fasad']]] as const) {
    const row = page.locator('#chSPages .ch-srow', { has: page.locator('.nm', { hasText: new RegExp(`^${t}$`) }) }).first();
    await expect(row).toBeVisible();
    await row.click();
    const pg = page.locator('.ch-page svg').first();
    await expect(pg).toContainText(new RegExp(t, 'i'));
    const txt = (await pg.textContent()) ?? '';
    for (const k of keys) expect(txt, `${t}: ${k}`).toContain(k);
    if (shots) { await page.waitForTimeout(600); await page.locator('.ch-stage').screenshot({ path: `${shots}/albom-${t.split(' ')[0].toLowerCase()}.png` }); }
  }
  // 22.12: PDF ekrandagidek — daraxt va odam siluetlari kesilib yoʻqolmaydi, yozuv hoshiyasi 3 barobar yoʻgʻonlashib qoʻshni raqamni yopmaydi
  const dl = page.waitForEvent('download', { timeout: 120_000 });
  await page.locator('#chDl').first().click(); await page.click('#chExPdf');
  const P = pdfTahlil(fs.readFileSync(await (await dl).path()));
  expect(P.qolip, 'siluet qoliplari bor').toBeGreaterThan(3);
  expect(P.kesilgan, 'qolipidan tashqarida qolgan siluet').toBe(0);
  expect(P.hoshiya.length, 'hoshiyali yozuvlar bor').toBeGreaterThan(20);
  expect(Math.max(...P.hoshiya), 'eng yoʻgʻon hoshiya, mm').toBeLessThan(1.5);
  // matn eni PDF dagidek (kerningsiz) oʻlchanadi: izoh raqami oxirgi harfga tegmaydi, oʻngga tekislangan yozuv chetdan chiqmaydi
  const en = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d')!; c.font = '100px DejaVuSansTor'; const s = 'Yashil Yoʻl Tartib', a = c.measureText(s).width; c.fontKerning = 'none'; return { bor: document.fonts.check('100px DejaVuSansTor'), a, b: c.measureText(s).width }; });
  expect(en.bor).toBe(true); expect(en.a, 'brauzer oʻlchagan en').toBeCloseTo(en.b, 1);
});

test('Albom TIA: yangi sahifalar inglizcha va ruscha', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [lang, names] of [['en', ['Summary', 'Norms register', 'Legal regime', 'Location and context', 'Cash flow and phasing', 'Sensitivity and SWOT', 'Indicators', 'Social provision', 'Apartment mix', 'Courtyard landscape', 'Streets and transport', 'Sun and shade']], ['ru', ['Краткие выводы', 'Перечень норм', 'Правовой режим', 'Местоположение и контекст', 'Денежный поток и очерёдность', 'Чувствительность и SWOT', 'Показатели', 'Социальное обеспечение', 'Квартирография', 'Благоустройство двора', 'Улицы и транспорт', 'Солнце и тень']]] as const) {
    await page.addInitScript(l => { sessionStorage.setItem('chz-sodda-test', '1'); localStorage.setItem('chz-ui', 'sodda'); localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); localStorage.setItem('i18n-miss', '1'); }, lang);
    await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto('./');
    await page.setInputFiles('#file', { name: 'etalon-yt.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
    await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
    await page.click('#chOpen');
    if (await page.locator('.ch-start .ch-stbox').isVisible().catch(() => false)) { await page.click('#chStLvl [data-lvl=tia]'); await page.click('#chStGo'); }
    else {
      await page.click('#chTarkib'); await expect(page.locator('#chTarkibDlg #chMats .ch-mat').first()).toBeVisible();
      await page.click('#chTkLvl [data-lvl=tia]'); await expect(page.locator('#chTkLvl [data-lvl=tia]')).toHaveAttribute('aria-checked', 'true', { timeout: 60_000 });
      await page.keyboard.press('Escape');
    }
    await expect(page.locator('.ch-page svg').first()).toBeVisible({ timeout: 60_000 });
    const uz: string[] = [];
    for (const t of names) {
      const row = page.locator('#chSPages .ch-srow', { has: page.locator('.nm', { hasText: new RegExp(`^${t}$`) }) }).first();
      await expect(row).toBeVisible(); await row.click();
      const pg = page.locator('.ch-page svg').first();
      await expect(pg).toContainText(new RegExp(t, 'i'));
      const txt = (await pg.textContent()) ?? '';
      // sahifa matnida oʻzbekcha soʻz qolmasin (SWOT bandlari — Lab qoidalari matni, ular alohida lugʻatda)
      for (const w of ['Yetishmaydi', 'qadamlar', 'Batafsil', 'siluet', 'koʻrinish', 'Tushum', 'Hokimlik', 'oʻzini', 'lekin', 'navbat', 'xonadon', 'Foyda', 'xarajat', 'tushum', 'eskrou', 'jamgʻarma', 'Taxminlar', 'zaxira', 'balansi', 'aholi', 'meʼyor', 'qavat', 'bogʻcha', 'uchastka', 'oʻrin', 'xonali', 'kvartira', 'gʻarb', 'tipik', 'Shaxmatka', 'hisoblanmagan', 'qadamida', 'koʻcha', 'Chorrahalar', 'Kalit', 'Trotuar', 'Chekinish', 'Qatnov', 'Piyoda', 'Toʻxtash', 'Fasad', 'Kesim', 'chiziq', 'soyada', 'Soya', 'Quyosh', 'Tushda', 'paytda', 'kenglik', 'Yerda', 'shimol', 'janub', 'hovli', 'Hovli', 'Maysa', 'maydoncha', 'Daraxt', 'yoʻlak', 'Yongʻin', 'Podyezd', 'qarab', 'Qishda', 'Yozda', 'shartli', 'Bolalar', 'Kattalar', 'Xoʻjalik', 'mavze', 'yoʻlda', 'toʻgʻri', 'Masofa', 'Atrof', 'Shahar', 'markaz', 'xiyoboni', 'bekati', 'Aeroport', 'Toshkent', 'Magistral', 'Daryo', 'qisqa', 'Huquqiy', 'Chegara', 'Cheklov', 'zonasi', 'nuqta', 'konservatsiya', 'Sugʻorish', 'kuchlanish', 'qatlam', 'koʻchirma', 'taklif', 'ichida', 'muhofaza', 'bajarilgan', 'bajarilmagan', 'chiqiladi', 'Talab', 'Nima', 'Qayerda', 'talqini', 'Loyihada']) if (txt.includes(w)) uz.push(`${t}: ${w}`);
      if (shots) { await page.waitForTimeout(500); await page.locator('.ch-stage').screenshot({ path: `${shots}/albom-${lang}-${names.indexOf(t)}.png` }); }
    }
    const miss = await page.evaluate(() => [...((window as unknown as { __i18nMiss?: Set<string> }).__i18nMiss ?? [])]);
    console.log(lang, 'MISS', JSON.stringify(miss.slice(0, 40)));
    expect(uz, lang).toEqual([]);
  }
});
