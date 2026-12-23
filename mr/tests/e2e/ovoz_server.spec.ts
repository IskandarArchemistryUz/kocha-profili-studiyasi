import { test, expect, type Page } from './fx';
import path from 'node:path';

/**
 * 23.12 (egasi): «Yordamchi» desktop ilovada va iPhone da ham gapni tushunsin. U yerda brauzer oʻzbekchani tanimaydi: ovoz yozib olinadi, matnga Lab serveri aylantiradi.
 * Bu yerda haqiqiy yozib olish sinaladi (Chromium ning soxta mikrofoni — takrorlanuvchi «bip»), server javoblari esa sinovniki; serverning oʻzi — server/test/speech.test.js.
 */
const exe = process.env.PW_CHROMIUM;
test.use({ launchOptions: { executablePath: exe || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

const API = 'https://api.test', OMBOR = 'https://ombor.test/yozuv', FIXTURE = path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json');
interface St { kirgan: boolean; leftSec: number; matn: string; xato: [number, string] | null; put: Buffer | null; sorov: { yol: string; tana: any }[]; kutish: Promise<void> | null }

async function server(page: Page, o: Partial<St> & { maxSec?: number } = {}): Promise<St> {
  const st: St = { kirgan: true, leftSec: 600, matn: '1 qavat qoʻsh', xato: null, put: null, sorov: [], kutish: null, ...o };
  const cors = { 'access-control-allow-origin': 'http://127.0.0.1:4173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,PUT' };
  await page.route(`${API}/**`, async r => {
    const yol = new URL(r.request().url()).pathname, tana = r.request().postDataJSON?.() ?? null, json = (status: number, b: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (yol === '/me') return st.kirgan ? json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 30, trialsLeft: 1 }) : json(401, { error: 'unauthorized', message: 'Kiring' });
    if (yol === '/auth/config') return json(200, { email: true, phone: false, google: null });
    if (yol === '/auth/code') return json(200, { sent: true, kind: 'email' });
    if (yol === '/auth/verify') { st.kirgan = true; return json(200, { ok: true }); }
    if (yol === '/speech/config') return json(200, { enabled: true, maxSec: o.maxSec ?? 60, langs: ['uz', 'ru', 'en'], user: st.kirgan, leftSec: st.kirgan ? st.leftSec : null });
    if (yol.startsWith('/speech')) {
      st.sorov.push({ yol, tana });
      if (yol === '/speech/url') return json(200, { key: 'in/u1/nutq-a.wav', url: OMBOR, method: 'PUT', headers: { 'content-type': 'audio/wav' }, expiresIn: 300 });
      await st.kutish; return st.xato ? json(st.xato[0], { error: st.xato[1], message: 'x' }) : json(200, { text: st.matn, sec: 2, leftSec: st.leftSec - 2 });
    }
    return json(404, {});
  });
  await page.route(OMBOR, r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); st.put = r.request().postDataBuffer(); return r.fulfill({ status: 200, headers: cors, body: '' }); });
  await page.addInitScript(a => {
    localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('lab-buyruq', '1'); localStorage.setItem('mr-agent-intro', '1');
    delete (window as any).SpeechRecognition; delete (window as any).webkitSpeechRecognition;   // Firefox, WebView2 va iPhone dagidek: brauzerning oʻz tanishi yoʻq
  }, API);
  return st;
}
/** Loyiha ochiladi, sahnadagi eng katta koʻrinib turgan bino bosib turiladi: obyekt oynasi */
async function oyna(page: Page): Promise<void> {
  await page.goto('./'); await page.locator('#file').setInputFiles(FIXTURE); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 60_000 });
  await page.keyboard.press('Control+k');
  const p = await page.evaluate(() => {
    const e = (window as any).__mr, cv = e.scene.renderer.domElement as HTMLElement, r = cv.getBoundingClientRect(), O: Record<string, [number, number][]> = {};
    for (let y = r.top + 90; y < r.bottom - 90; y += 14) for (let x = r.left + 20; x < r.right - 20; x += 14) { if (document.elementFromPoint(x, y) !== cv) continue; const u = e.obyektTop(x, y); if (u?.tur === 'bino') (O[u.ids[0]] ??= []).push([x, y]); }
    const q = Object.values(O).sort((a, b) => b.length - a.length)[0], c = [0, 1].map(k => q.reduce((t, v) => t + v[k], 0) / q.length); return q.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0];
  });
  await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
  await expect(page.locator('.oq-k')).toBeVisible({ timeout: 20_000 }); await expect(page.locator('#oqOvoz')).toBeVisible({ timeout: 20_000 });
}

test('gap yozib olinadi, server matnga aylantiradi va vazifa joʻnaydi; Esc da hech narsa yuborilmaydi', async ({ page }) => {
  test.setTimeout(240_000); const st = await server(page); await oyna(page);
  const mik = page.locator('#oqOvoz'), matn = page.locator('#oqMatn');
  await mik.click(); await expect(mik).toHaveAttribute('data-hol', 'tinglayapti');
  await expect(matn).toHaveAttribute('placeholder', 'Gapiring, tugagach yana bosing…');   // matn jonli chiqmaydi, shuning uchun nima qilish aytiladi
  await page.waitForTimeout(700); await page.keyboard.press('Escape');
  await expect(mik).toHaveAttribute('aria-pressed', 'false'); await page.waitForTimeout(500); expect(st.sorov).toEqual([]);
  let och = (): void => undefined; st.kutish = new Promise(ok => { och = ok; });
  await mik.click(); await expect(mik).toHaveAttribute('data-hol', 'tinglayapti'); await page.waitForTimeout(2000); await mik.click();
  await expect(matn).toHaveAttribute('placeholder', 'Yozuvga aylantirilyapti…');
  await expect.poll(() => st.sorov.length).toBe(2); await page.waitForTimeout(4600);   // server jonli tanishdan sekinroq: 4 soniyada taslim boʻlinmaydi
  await expect(mik).toHaveAttribute('data-hol', 'tugayapti'); och();
  await expect(page.locator('#oqQabul')).toBeVisible({ timeout: 90_000 });
  // yuborilgani: 16 kHz, mono, 16 bit WAV; davomiyligi gapirilganicha, ichida ovoz bor
  const b = st.put!; expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12)).toBe('RIFFWAVE');
  expect([b.readUInt16LE(20), b.readUInt16LE(22), b.readUInt32LE(24), b.readUInt16LE(34)]).toEqual([1, 1, 16000, 16]);
  const sek = (b.length - 44) / 32000; expect(sek).toBeGreaterThan(1.2); expect(sek).toBeLessThan(6);
  let bal = 0; for (let i = 44; i + 1 < b.length; i += 2) bal = Math.max(bal, Math.abs(b.readInt16LE(i))); expect(bal).toBeGreaterThan(1000);
  expect(st.sorov.map(s => s.tana)).toEqual([{ bytes: b.length }, { key: 'in/u1/nutq-a.wav', lang: 'uz' }]);
});

test('kirmagan odamga kirish oynasi chiqadi, kirgach mikrofon ishlaydi; chegara va uzilish oddiy tilda aytiladi', async ({ page }) => {
  test.setTimeout(240_000); const st = await server(page, { kirgan: false, matn: '1 qavat qoʻsh, yubor.' }); await oyna(page);
  const mik = page.locator('#oqOvoz'), matn = page.locator('#oqMatn'), izoh = page.locator('.oq .ovz-iz');
  await mik.click(); await expect(page.locator('#kirish .kd-lead')).toContainText('Ovoz');
  await page.fill('#kdEmail', 'ali@mail.uz'); await page.click('#kdGo'); await page.fill('#kdCode', '123456'); await page.click('#kdGo');
  await expect(page.locator('#kirish')).toHaveCount(0); await expect(izoh).toContainText('Mikrofonni yana bir marta bosing');
  const ayt = async () => { await mik.click(); await expect(mik).toHaveAttribute('data-hol', 'tinglayapti'); await page.waitForTimeout(900); await mik.click(); };
  st.xato = [429, 'speech_limit']; await ayt(); await expect(izoh).toContainText('Bugungi ovoz vaqti tugadi');
  st.xato = [502, 'speech_fail']; await ayt(); await expect(izoh).toContainText('Ovoz tanilmadi');
  await page.route(OMBOR, r => r.abort()); st.xato = null; await ayt(); await expect(izoh).toContainText('Internet uzildi'); await page.unroute(OMBOR);
  await expect(matn).toHaveValue(''); await expect(matn).toBeEditable();
  await page.route(OMBOR, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '' }));
  await ayt(); await expect(page.locator('#oqQabul')).toBeVisible({ timeout: 90_000 });   // gap oxiridagi «yubor» topshiriqqa kirmaydi
  await expect(page.locator('.oq')).not.toContainText('yubor.');
});

test('vaqt chegarasida yozish oʻzi toʻxtaydi: matn maydonda qoladi, odam oʻzi yuboradi', async ({ page }) => {
  test.setTimeout(240_000); await server(page, { maxSec: 2 }); await oyna(page);
  const mik = page.locator('#oqOvoz'), matn = page.locator('#oqMatn');
  await mik.click(); await expect(mik).toHaveAttribute('data-hol', 'tinglayapti');
  await expect(matn).toHaveValue('1 qavat qoʻsh', { timeout: 15_000 }); await expect(matn).toBeEditable();
  await expect(page.locator('.oq .ovz-iz')).toContainText('aytilgani maydonda'); await expect(page.locator('#oqQabul')).toBeHidden();
});
