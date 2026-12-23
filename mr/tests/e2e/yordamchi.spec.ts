import { test, expect, type Page } from './fx';
import path from 'node:path';

/**
 * 23.12 (egasi): maslahatchi alohida narsa emas — bitta «Yordamchi», bitta maydon: vazifa yoziladi yoki aytiladi, savol berilsa javob beradi.
 * «Buyruq» oʻchiq (saytdagi sukut) holat oʻzgarmaydi — buni agent.spec.ts tekshiradi. Mikrofon — ovoz.spec.ts da.
 */
const API = 'https://api.test';
const FIXTURE = path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json');
const QAVAT = { turi: 'buyruq', amallar: [{ amal: 'qavat', qamrov: { hammasi: true }, tur: 'farq', n: 1 }] };

type Step = { run: string; messages: { role: string; content: unknown }[] };
async function mockServer(page: Page, o: { buyruq?: boolean; enabled?: boolean; mehmon?: boolean } = {}) {
  const hits = { run: [] as string[], step: [] as Step[] };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url());
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' } });
    if (u.pathname === '/me' && o.mehmon) return json(401, { error: 'auth' });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 20, trialsLeft: 1, owner: false });
    if (u.pathname === '/agent/config') {
      if (o.enabled === false) return json(200, { enabled: false, services: [], scenarios: {}, freePerWeek: 3, maxSteps: 10 });
      const q = (coins = 1, tier = 'short') => ({ svc: 'mr', tier, coins });
      return json(200, { enabled: true, services: ['mr'], freeLeft: 3, freePerWeek: 3, maxSteps: 10, scenarios: { 'mr.ask': q(), 'mr.why_fail': q(), 'mr.audit': q(3, 'long'), 'mr.brief': q(3, 'long'), ...(o.buyruq === false ? {} : { 'mr.buyruq': q() }) } });
    }
    if (u.pathname === '/agent/run') { hits.run.push(r.request().postDataJSON().scenario); return json(200, { run: String(hits.run.length), free: true, charged: 0, capped: false, balance: 20, freeLeft: 2, maxSteps: 10 }); }
    if (u.pathname === '/agent/step') {
      const b = r.request().postDataJSON() as Step; hits.step.push(b);
      const sc = hits.run[Number(b.run) - 1];
      const text = (t: string, status = 'done') => json(200, { content: [{ type: 'text', text: t }], stop: 'end_turn', status, stepsLeft: status === 'done' ? 0 : 1 });
      if (sc !== 'mr.buyruq') return text(sc === 'mr.why_fail' ? 'Eng katta chetlanish: maktab oʻrni yetmaydi.' : 'Maktab oʻrni yetarli emas.');
      if (/"[^"]*(yetarlimi|audit|brief)[^"]*"\s*$/.test(String(b.messages[0].content))) return text('{"turi":"maslahat"}');
      // birinchi javob buzuq: dastur bir marta qayta soʻraydi — oʻsha yurishda (ikki marta tanga yechilmasin)
      return text(hits.step.filter(x => x.run === b.run).length === 1 ? 'Albatta, hozir qilaman.' : JSON.stringify(QAVAT), 'open');
    }
    return json(404, {});
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return hits;
}
const och = async (page: Page) => { await page.goto('./'); await page.locator('#file').setInputFiles(FIXTURE); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 60_000 }); };
const yoz = async (page: Page, s: string) => { await page.locator('#bqMatn').fill(s); await page.keyboard.press('Enter'); };

test('bitta maydon: tayyor savollar yoʻq, buyruq ham, savol ham shu yerga yoziladi', async ({ page }) => {
  test.setTimeout(240_000); const hits = await mockServer(page); await och(page);
  await expect(page.locator('#agentBtn')).toHaveCount(0);
  await expect(page.locator('#buyruqTb')).toContainText('Yordamchi');
  await page.click('#buyruqTb');
  const p = page.locator('#buyruqPanel'), matn = page.locator('#bqMatn');
  await expect(p.locator('.t-title')).toHaveText('Yordamchi');
  await expect(matn).toHaveAttribute('placeholder', /^Vazifani yozing/);
  await expect(p.locator('.bq-tay').first()).toBeVisible({ timeout: 60_000 });
  await expect(p.locator('.ag-free')).toContainText('3 / 3');   // haftalik bepul soni qoladi
  await expect(p.locator('.ag-chip')).toHaveCount(0);

  await yoz(page, 'hamma binoga 1 qavat qoʻsh');
  await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  expect(hits.run).toEqual(['mr.buyruq']);   // qayta soʻrash yangi yurish ochmaydi
  expect(hits.step.filter(x => x.run === '1')).toHaveLength(2);
  expect(String(hits.step[0].messages[0].content)).toContain('"turi":"maslahat"');

  await yoz(page, 'Maktab oʻrinlari yetarlimi?');
  await expect(p.locator('.ag-ans')).toHaveCount(1);
  await expect(p.locator('.ag-ans')).toContainText('yetarli emas');
  expect(hits.run.slice(1)).toEqual(['mr.buyruq', 'mr.ask']);
  await expect(p.locator('.ag-q', { hasText: 'yetarlimi' })).toHaveCount(1);
  await expect(page.locator('#bqQabul')).toBeVisible();   // savol taklifni bekor qilmaydi

  // taklifga javobni ham yozsa (yoki aytsa) boʻladi: AI siz, tangasiz
  await yoz(page, 'qoʻlla');
  await expect(p.locator('.ag-note', { hasText: 'Qoʻllandi' })).toBeVisible();
  await expect(page.locator('#bqQabul')).toHaveCount(0);
  await yoz(page, 'bekor qil');
  await expect(p.locator('.ag-note button', { hasText: 'Bekor qilish' })).toHaveCount(0);   // Ctrl+Z bilan bir xil: qoʻllangani qaytdi
  await yoz(page, 'qoʻlla');
  await expect(p.locator('.ag-note').last()).toContainText('Hozir taklif yoʻq');
  expect(hits.run).toHaveLength(3);
});

test('audit xulosasi va brief bilan solishtirish tugmasiz, soʻrab olinadi: narxi tasdiqlanmaguncha tanga yechilmaydi', async ({ page }) => {
  test.setTimeout(240_000); const hits = await mockServer(page); await och(page); await page.click('#buyruqTb');
  const p = page.locator('#buyruqPanel'); await expect(p.locator('.bq-tay').first()).toBeVisible({ timeout: 60_000 });
  await yoz(page, 'Loyihaning audit xulosasini ber');
  await expect(p.locator('#agConfirm')).toContainText('3');
  await p.locator('#agNo').click();
  expect(hits.run).toEqual(['mr.buyruq']);
  await yoz(page, 'Mening briefim: 1200 xonadon. Shu bilan solishtir');
  await p.locator('#agYes').click();
  await expect(p.locator('.ag-ans')).toHaveCount(1);
  expect(hits.run).toEqual(['mr.buyruq', 'mr.buyruq', 'mr.brief']);
});

test('hisobga kirmagan odam vazifa yozsa, avval kirish oynasi chiqadi; matni yoʻqolmaydi', async ({ page }) => {
  test.setTimeout(180_000); const hits = await mockServer(page, { mehmon: true });
  await och(page); await page.click('#buyruqTb');
  await expect(page.locator('#buyruqPanel .bq-tay').first()).toBeVisible({ timeout: 60_000 });
  await yoz(page, 'hamma binoga 1 qavat qoʻsh');
  await expect(page.locator('#kirish .kd-lead')).toContainText('Yordamchidan foydalanish uchun kiring');
  await page.keyboard.press('Escape');
  await expect(page.locator('#kirish')).toHaveCount(0);
  await expect(page.locator('#bqMatn')).toHaveValue('hamma binoga 1 qavat qoʻsh');
  await expect(page.locator('#buyruqPanel .ag-q, #buyruqPanel .warn')).toHaveCount(0);   // yuborilmagan gap suhbatda qolmaydi, xato ham emas
  await expect(page.locator('#buyruqPanel .bq-tay').first()).toBeVisible();
  expect(hits.run).toEqual([]);
});

test('«Nega?» meʼyor qatoridan Yordamchi ochiladi va savol shu yerda javoblanadi', async ({ page }) => {
  test.setTimeout(180_000); const hits = await mockServer(page); await och(page);
  await page.click('#kMore');
  const row = page.locator('.drawer .rrow', { has: page.locator('[data-s=fail]') }).first();
  await row.locator('button.li').click();
  await row.locator('.ag-why').click();
  await expect(page.locator('#buyruqPanel')).toBeVisible();
  await expect(page.locator('#buyruqPanel .ag-q')).toContainText('bajarilmagan');
  await expect(page.locator('#buyruqPanel .ag-ans')).toContainText('maktab oʻrni yetmaydi');
  expect(hits.run).toEqual(['mr.why_fail']);
});

test('server buyruqni hali bilmasa, erkin jumla toʻgʻri maslahatchiga boradi', async ({ page }) => {
  test.setTimeout(180_000); const hits = await mockServer(page, { buyruq: false });
  // saytdagidek: izohlar yashirin (fx.ts testlarda ularni ochib qoʻyadi)
  await page.addInitScript(() => { if (sessionStorage.getItem('sodda-test')) return; sessionStorage.setItem('sodda-test', '1'); localStorage.removeItem('lab-izoh'); });
  await och(page);
  await page.click('#buyruqTb');
  await expect(page.locator('#buyruqPanel .bq-yoq')).toContainText('faqat savol');
  await expect(page.locator('#buyruqPanel .bq-yoq')).toBeVisible();   // holat eslatmasi izoh deb yashirilmasin
  await yoz(page, 'TEP qanaqa?');
  await expect(page.locator('#buyruqPanel .ag-ans')).toContainText('yetarli emas');
  expect(hits.run).toEqual(['mr.ask']);
});

test('prototip (server yoʻq): savolga sahifaning Claude ulanishi Lab hisobidan javob beradi', async ({ page }) => {
  test.setTimeout(180_000); await mockServer(page, { enabled: false });
  await page.addInitScript(() => {
    (window as unknown as { claude: unknown }).claude = { use: async (n: string) => n !== 'sample' ? null : { json: async (x: string) =>
      x.includes('FOYDALANUVCHI JUMLASI') ? { turi: 'maslahat' }
        : x.includes('NATIJA run_norm_check') ? { javob: 'Tekshiruv boʻyicha javob.' }
          : { buyruq: 'run_norm_check', kirish: { status: 'FAIL' } } } };
  });
  await och(page); await page.click('#buyruqTb');
  await yoz(page, 'Nima mos emas?');
  // panel ochilishi bilan yozilgan savol birinchi hisobni kutadi (loyiha ishchi oqimda oʻqiladi: bu yerda ~4 s, sekin mashinada 5 s dan koʻp)
  await expect(page.locator('#buyruqPanel .ag-ans')).toContainText('Tekshiruv boʻyicha javob.', { timeout: 60_000 });
  await expect(page.locator('#buyruqPanel .ag-done summary')).toContainText('1');
});

test('past ekranda (1024×498) pastki qism bitta qator: joy jurnal va taklifniki', async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize({ width: 1024, height: 498 }); await mockServer(page); await och(page);
  const tb = (await page.locator('#buyruqTb').boundingBox())!, ms = (await page.locator('#scaleChip').boundingBox())!;
  expect(tb.x + tb.width, 'tugma oʻngdagi masshtab yozuvini yopmaydi').toBeLessThan(ms.x);
  await page.click('#buyruqTb');
  const past = page.locator('#buyruqPanel .ag-foot');
  await expect(page.locator('#buyruqPanel .bq-tay').first()).toBeVisible({ timeout: 60_000 });
  expect((await past.boundingBox())!.height).toBeLessThan(66);
  await yoz(page, 'hamma binoga 1 qavat qoʻsh');
  await expect(page.locator('#bqQabul')).toBeVisible({ timeout: 90_000 });
  expect((await past.boundingBox())!.height).toBeLessThan(66);
});

test('ruscha interfeysda panel, sahnadagi yozuvlar va taklif oʻzbekcha soʻzsiz; til almashsa taklif ham almashadi', async ({ page }) => {
  test.setTimeout(240_000); await mockServer(page); await page.addInitScript(() => localStorage.setItem('mr-lang', 'ru')); await och(page);
  await page.click('#buyruqTb');
  const p = page.locator('#buyruqPanel'); await expect(p.locator('.t-title')).toHaveText('Помощник'); await expect(p.locator('.bq-tay').first()).toBeVisible({ timeout: 60_000 });
  // loyiha nomi va D-1 kabi belgilar til emas; qolgan lotin soʻz — tarjimasiz qolgan yozuv
  const lotin = async (sel: string) => (await page.locator(sel).allInnerTexts()).flatMap(t => t.replace(/\b[A-Z]-\d+\b/g, ' ').match(/[A-Za-zʻʼ]{2,}/g) ?? []);
  expect(await lotin('#buyruqPanel')).toEqual([]);
  const yorliq = page.evaluate(() => { const o = (window as any).__mr.buyruq.o, k = o.korsat; return new Promise<string[]>(ok => { o.korsat = (d: unknown, w: any, y: boolean) => { if (w) ok(w.need.labels.map((l: any) => l.text)); return k.call(o, d, w, y); }; }); });
  await yoz(page, 'не выше 6 этажей');
  await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  expect((await yorliq).filter(t => /[a-zʻʼ]{2,}/i.test(t))).toEqual([]);
  await page.locator('#buyruqPanel details').evaluateAll(ds => ds.forEach(d => { (d as HTMLDetailsElement).open = true; }));
  expect(await lotin('#buyruqPanel')).toEqual([]);
  expect(await lotin('#bqPill')).toEqual([]);
  // panel ochiq turganda til almashsa, natija kartasi ham yangi tilda qayta chiziladi
  await page.evaluate(() => (window as any).__mr.setLang('en'));
  await expect(page.locator('.bq-kart .bq-t')).toContainText('Proposed');
  await page.locator('.bq-kart details').evaluateAll(ds => ds.forEach(d => { (d as HTMLDetailsElement).open = true; }));
  expect((await page.locator('.bq-kart').innerText()).match(/[а-яё]{2,}/gi) ?? []).toEqual([]);
});
