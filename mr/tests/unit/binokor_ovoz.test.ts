import { describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { createContext, runInContext } from 'node:vm';
// @ts-ignore
import { fileURLToPath } from 'node:url';

/** Binokor mikrofoni (public/binokor/ovoz.js): til interfeysniki, aytilgan buyruq shu zahoti bajariladi, xato eshitilgani eng yaqin buyruqqa keltiriladi (yaqin.js),
    ishlamasa sababi aytiladi va aytilgani yoʻqolmaydi. Nutqni kim tanishini ovoz-manba.js hal qiladi: brauzerning oʻzi yoki sahifa ichidagi oʻzbekcha model (nutq/nutq.js).
    Sinovda ikkalasining oʻrnida voqealarni qoʻlda yuboradigan taqlidi turadi; qolgan fayllar saytdagining oʻzi. */
const oqi = (n: string) => readFileSync(fileURLToPath(new URL(`../../public/${n}.js`, import.meta.url)), 'utf8') as string;
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', ANDROID = CHROME.replace('Windows NT 10.0; Win64; x64', 'Linux; Android 16');
const navbat = () => new Promise(ok => setTimeout(ok, 0));

/** bor — brauzerning oʻz tanishi, model — sahifa ichidagi oʻzbekcha model */
function och({ til = 'uz', ua = CHROME, bor = true, model = false, xotira = {} as Record<string, string>, matn = '' } = {}) {
  const M = new Map(Object.entries(xotira)), R: any[] = [], T: any[] = [], xabar: string[] = [], bajarildi: string[] = [], yuborildi: string[] = [], tinglovchi: Record<string, (e: any) => void> = {};
  class Nutq { constructor() { R.push(this); } start() {} stop() { (this as any).toxtadi = true; } abort() { (this as any).toxtadi = true; } }
  const NTQ = { bor: true, tingla: (o: any) => { const t = { o, amal: [] as string[], toxta() { t.amal.push('toxta'); }, tashla() { t.amal.push('tashla'); o.tugadi('bekor'); } }; T.push(t); return t; } };
  const at: Record<string, string> = {}, tugma: any = { hidden: true, setAttribute(k: string, v: unknown) { at[k] = String(v); }, getAttribute: (k: string) => at[k], addEventListener(_: string, f: () => void) { tugma.bos = f; } };
  const soz: any = { value: matn, placeholder: 'Buyruq', maxLength: 600, readOnly: false, blur() {} }, maslahat = { hidden: true };
  const c: any = createContext({ localStorage: { getItem: (k: string) => M.has(k) ? M.get(k) : null, setItem: (k: string, v: string) => { M.set(k, v); } }, navigator: { userAgent: ua, vendor: ua === IPHONE ? 'Apple Computer, Inc.' : 'Google Inc.' }, document: { documentElement: { lang: til }, currentScript: { dataset: { server: 'yoq' } }, addEventListener(k: string, f: (e: any) => void) { tinglovchi[k] = f; } },
    BP: { nQ: () => 7 }, BINOKOR: { holat: () => ({}), ekran: () => ({}) }, KTB: { qidir: (t: string) => /balkon|tom/.test(t) ? [1] : [] }, setTimeout, clearTimeout, setInterval, clearInterval, console });
  c.window = c; if (bor) c.webkitSpeechRecognition = Nutq; if (model) c.NTQ = NTQ; runInContext(['binokor/buyruq', 'binokor/yaqin', 'ovoz-manba', 'binokor/ovoz'].map(oqi).join('\n;\n') + '\n;globalThis.GB = { top: (g, z) => /^derazalarni kattalashtir/i.test(g) ? { id: "gap", op: [], matn: "" } : /^derazalarni/i.test(g) ? { id: "chala", L: [], sabab: 1 } : BYR.oqi(g, { nQ: 7 }) };\n;globalThis.OVZ = window.OVZ; globalThis.BYR = BYR;', c);
  c.OVZ.ula({ soz, tugma, maslahat, yoz: (t: string) => { soz.value = t; }, buyruq: (g: string) => { const b = c.GB.top(g, {}); if (b) bajarildi.push(JSON.stringify(b)); return !!b; }, yubor: () => { yuborildi.push(soz.value); }, xabar: (t: string) => { xabar.push(t); }, holat() {} });
  const ayt = (t: string, aniq = true, ishonch = 0.9) => R[R.length - 1].onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: ishonch }], { isFinal: aniq })] });
  return { M, R, T, at, soz, tugma, maslahat, xabar, bajarildi, yuborildi, ayt, bos: async () => { tugma.bos(); await navbat(); }, yoqildi: async () => { R[R.length - 1].onstart(); await navbat(); }, xato: async (k: string) => { R[R.length - 1].onerror({ error: k }); await navbat(); }, tugadi: async () => { R[R.length - 1].onend(); await navbat(); }, esc: async () => { tinglovchi.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} }); await navbat(); } };
}

describe('Binokor mikrofoni', () => {
  it('nutq tanimaydigan brauzerda tugma chiqmaydi', () => { expect(och({ bor: false }).tugma.hidden).toBe(true); expect(och().tugma.hidden).toBe(false); });
  it('interfeys tilida tinglaydi', async () => { for (const [til, kod] of [['uz', 'uz-UZ'], ['ru', 'ru-RU'], ['en', 'en-US']]) { const o = och({ til }); await o.bos(); expect(o.R[0].lang, til).toBe(kod); } });
  it('oʻzbekchani Safari oʻzi bilmaydi: sahifadagi model boʻlsa tugma chiqadi, boʻlmasa chiqmaydi; ruschada brauzerniki yetadi, model faqat oʻzbekcha', () => {
    expect(och({ ua: IPHONE }).tugma.hidden).toBe(true); expect(och({ ua: IPHONE, model: true }).tugma.hidden).toBe(false); expect(och({ ua: IPHONE, til: 'ru' }).tugma.hidden).toBe(false); expect(och({ bor: false, model: true, til: 'ru' }).tugma.hidden).toBe(true);
  });
  it('aytilgan buyruq shu zahoti bajariladi va tinglash davom etadi', async () => {
    const o = och(); await o.bos(); expect(o.soz.placeholder).toBe('Mikrofon yoqilyapti…'); await o.yoqildi(); expect(o.soz.placeholder).toBe('Tinglayapman…'); expect(o.at['aria-pressed']).toBe('true');
    o.ayt('bir qavat', false); expect(o.soz.value).toBe('bir qavat'); o.ayt('bir qavat qoʻsh'); expect(o.bajarildi).toEqual(['{"id":"qavat","v":1}']); expect(o.soz.value).toBe(''); expect(o.at['aria-pressed']).toBe('true'); expect(o.R).toHaveLength(1);
  });
  it('oddiy gap ham buyruq kabi shu zahoti bajariladi, chala tushunilgani esa satrda qoladi', async () => { // gapning oʻzini gap.js tushunadi (bk_gap.test.ts), bu yerda uning oʻrnida taqlidi
    const o = och(); await o.bos(); await o.yoqildi(); o.ayt('derazalarni kattalashtir'); expect(o.bajarildi).toEqual(['{"id":"gap","op":[],"matn":""}']); expect(o.soz.value).toBe(''); o.ayt('derazalarni gullar bilan'); expect(o.bajarildi).toHaveLength(1); expect(o.soz.value).toBe('derazalarni gullar bilan');
  });
  it('tushunilmagan gap maydonda qoladi, yana bosilsa yuboriladi', async () => {
    const o = och(); await o.bos(); await o.yoqildi(); o.ayt('uchinchi qavatga'); o.ayt(' yashil balkon'); expect(o.soz.value).toBe('uchinchi qavatga yashil balkon'); const t = o.bos(); await t; expect(o.R[0].toxtadi).toBe(true); await o.tugadi(); expect(o.yuborildi).toEqual(['uchinchi qavatga yashil balkon']); expect(o.at['aria-pressed']).toBe('false');
  });
  it('oxirgi soʻzlar aniq deb belgilanmasa ham yoʻqolmaydi', async () => { const o = och(); await o.bos(); await o.yoqildi(); o.ayt('yashil tom', false); await o.bos(); await o.tugadi(); expect(o.yuborildi).toEqual(['yashil tom']); });
  it('Android da takroriy oraliq natija buyruqni ikki marta bajartirmaydi', async () => { const o = och({ ua: ANDROID }); await o.bos(); await o.yoqildi(); o.ayt('qavat qoʻsh', true, 0); expect(o.bajarildi).toEqual([]); expect(o.soz.value).toBe('qavat qoʻsh'); o.ayt('qavat qoʻsh', true, 0.8); expect(o.bajarildi).toHaveLength(1); });
  it('Esc bekor qiladi va avval yozilgani qaytadi', async () => { const o = och({ matn: 'balkon' }); await o.bos(); await o.yoqildi(); o.ayt('boshqa gap'); await o.esc(); expect(o.soz.value).toBe('balkon'); expect(o.yuborildi).toEqual([]); expect(o.R[0].toxtadi).toBe(true); });
  it('ruxsat berilmasa, mikrofon boʻlmasa yoki xizmatga ulanilmasa, sababi aytiladi', async () => {
    for (const [kod, re] of [['not-allowed', /ruxsat berilmadi/], ['audio-capture', /Mikrofon topilmadi/], ['network', /ovoz ishlamaydi/]] as const) { const o = och(); await o.bos(); await o.xato(kod); expect(o.xabar.join(), kod).toMatch(re); expect(o.at['aria-pressed'], kod).toBe('false'); }
  });
  it('tinglash oʻrtasida uzilsa, sababi aytiladi, aytilgani maydonda qoladi', async () => { const o = och(); await o.bos(); await o.yoqildi(); o.ayt('uchinchi qavatga'); await o.xato('network'); await o.tugadi(); expect(o.xabar.join()).toMatch(/uzildi/); expect(o.soz.value).toBe('uchinchi qavatga'); expect(o.soz.readOnly).toBe(false); });
  it('jim turilsa, eshitilmagani aytiladi', async () => { const o = och(); await o.bos(); await o.yoqildi(); await o.xato('no-speech'); await o.tugadi(); expect(o.xabar.join()).toMatch(/eshitilmadi/); });
  it('brauzer nutqni umuman bermasa, sababi aytilib tugma yoʻqoladi; sahifa qayta ochilsa yana sinab koʻriladi', async () => { const o = och(); await o.bos(); await o.xato('service-not-allowed'); expect(o.tugma.hidden).toBe(true); expect(o.xabar.join()).toMatch(/ovoz ishlamaydi/); expect(och({ xotira: Object.fromEntries(o.M) }).tugma.hidden).toBe(false); });
  it('brauzer tanishi ishlamasa, sahifadagi oʻzbekcha model oʻrnini bosadi: foydalanuvchi qayta bosmaydi', async () => {
    const o = och({ model: true }); await o.bos(); expect(o.T).toHaveLength(0); await o.xato('network'); expect(o.xabar).toEqual([]); expect(o.T).toHaveLength(1); o.T[0].o.tayyor(); await navbat(); expect(o.soz.placeholder).toBe('Tinglayapman…'); o.T[0].o.gap('qavat qoʻsh'); expect(o.bajarildi).toEqual(['{"id":"qavat","v":1}']); expect(o.at['aria-pressed']).toBe('true');
  });
  it('model birinchi marta yuklanayotganda qancha qolgani koʻrinadi, aytilgani yoʻqolmaydi', async () => {
    const o = och({ ua: IPHONE, model: true }); await o.bos(); const q = o.T[0].o; q.tayyor(); await navbat(); q.yuklash(12e6, 26e6); expect(o.soz.placeholder).toBe('Gapiring, 12 / 26 MB yuklandi'); q.yuklash(); expect(o.soz.placeholder).toBe('Tinglayapman…'); q.gap('orqaga'); expect(o.bajarildi).toHaveLength(1);
  });
  it('bir-ikki harfi xato eshitilgan buyruq ham bajariladi va qaysi biri bajarilgani koʻrinadi; oddiy gap esa buyruqqa aylanmaydi', async () => {
    const o = och(); await o.bos(); await o.yoqildi(); o.ayt('uchunchi qavatni belgla'); expect(o.bajarildi).toHaveLength(1); expect(o.bajarildi[0]).toContain('"q":3'); expect(o.soz.placeholder).toBe('✓ Uchinchi qavatni belgila'); expect(o.soz.value).toBe('');
    o.ayt('bugun havo juda issiq ekan'); expect(o.bajarildi).toHaveLength(1); expect(o.soz.value).toBe('bugun havo juda issiq ekan');
  });
  it('model bilan tinglashda ham Esc hech narsa bajarmaydi va mikrofonni oʻchiradi', async () => { const o = och({ ua: IPHONE, model: true, matn: 'balkon' }); await o.bos(); o.T[0].o.tayyor(); await navbat(); o.T[0].o.matn('uch'); await o.esc(); expect(o.T[0].amal).toEqual(['tashla']); expect(o.soz.value).toBe('balkon'); expect(o.bajarildi).toEqual([]); expect(o.yuborildi).toEqual([]); });
});
