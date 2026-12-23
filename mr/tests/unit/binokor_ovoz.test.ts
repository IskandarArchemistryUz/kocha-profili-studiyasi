import { describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { createContext, runInContext } from 'node:vm';
// @ts-ignore
import { fileURLToPath } from 'node:url';

/** Binokor mikrofoni (public/binokor/ovoz.js) brauzerning oʻz nutq tanishi bilan: til interfeysniki, aytilgan buyruq shu zahoti bajariladi,
    ishlamasa sababi aytiladi va aytilgani yoʻqolmaydi. Nutq xizmati sinovda yoʻq, uning oʻrnida voqealarni qoʻlda yuboradigan taqlidi turadi. */
const oqi = (n: string) => readFileSync(fileURLToPath(new URL(`../../public/binokor/${n}.js`, import.meta.url)), 'utf8') as string;
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', ANDROID = CHROME.replace('Windows NT 10.0; Win64; x64', 'Linux; Android 16');
const navbat = () => new Promise(ok => setTimeout(ok, 0));

function och({ til = 'uz', ua = CHROME, bor = true, xotira = {} as Record<string, string>, matn = '' } = {}) {
  const M = new Map(Object.entries(xotira)), R: any[] = [], xabar: string[] = [], bajarildi: string[] = [], yuborildi: string[] = [], tinglovchi: Record<string, (e: any) => void> = {};
  class Nutq { constructor() { R.push(this); } start() {} stop() { (this as any).toxtadi = true; } }
  const at: Record<string, string> = {}, tugma: any = { hidden: true, setAttribute(k: string, v: unknown) { at[k] = String(v); }, getAttribute: (k: string) => at[k], addEventListener(_: string, f: () => void) { tugma.bos = f; } };
  const soz: any = { value: matn, placeholder: 'Buyruq', maxLength: 600, readOnly: false, blur() {} }, maslahat = { hidden: true };
  const c: any = createContext({ localStorage: { getItem: (k: string) => M.has(k) ? M.get(k) : null, setItem: (k: string, v: string) => { M.set(k, v); } }, navigator: { userAgent: ua }, document: { documentElement: { lang: til }, addEventListener(k: string, f: (e: any) => void) { tinglovchi[k] = f; } }, setTimeout, clearTimeout, console });
  c.window = c; if (bor) c.webkitSpeechRecognition = Nutq; runInContext(oqi('buyruq') + '\n;' + oqi('ovoz') + '\n;globalThis.OVZ = window.OVZ; globalThis.BYR = BYR;', c);
  c.OVZ.ula({ soz, tugma, maslahat, yoz: (t: string) => { soz.value = t; }, buyruq: (g: string) => { const b = c.BYR.oqi(g, { nQ: 7 }); if (b) bajarildi.push(JSON.stringify(b)); return !!b; }, yubor: () => { yuborildi.push(soz.value); }, xabar: (t: string) => { xabar.push(t); }, holat() {} });
  const ayt = (t: string, aniq = true, ishonch = 0.9) => R[R.length - 1].onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: ishonch }], { isFinal: aniq })] });
  return { M, R, at, soz, tugma, maslahat, xabar, bajarildi, yuborildi, ayt, bos: async () => { tugma.bos(); await navbat(); }, yoqildi: async () => { R[R.length - 1].onstart(); await navbat(); }, xato: async (k: string) => { R[R.length - 1].onerror({ error: k }); await navbat(); }, tugadi: async () => { R[R.length - 1].onend(); await navbat(); }, esc: async () => { tinglovchi.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} }); await navbat(); } };
}

describe('Binokor mikrofoni', () => {
  it('nutq tanimaydigan brauzerda tugma chiqmaydi', () => { expect(och({ bor: false }).tugma.hidden).toBe(true); expect(och().tugma.hidden).toBe(false); });
  it('interfeys tilida tinglaydi', async () => { for (const [til, kod] of [['uz', 'uz-UZ'], ['ru', 'ru-RU'], ['en', 'en-US'], ['fr', 'en-US']]) { const o = och({ til }); await o.bos(); expect(o.R[0].lang, til).toBe(kod); } });
  it('oʻzbekchani bilmaydigan Safari da oʻzbekcha sahifada tugma chiqmaydi, ruschada chiqadi', () => { expect(och({ ua: IPHONE }).tugma.hidden).toBe(true); expect(och({ ua: IPHONE, til: 'ru' }).tugma.hidden).toBe(false); });
  it('aytilgan buyruq shu zahoti bajariladi va tinglash davom etadi', async () => {
    const o = och(); await o.bos(); expect(o.soz.placeholder).toBe('Mikrofon yoqilyapti…'); await o.yoqildi(); expect(o.soz.placeholder).toBe('Tinglayapman…'); expect(o.at['aria-pressed']).toBe('true');
    o.ayt('bir qavat', false); expect(o.soz.value).toBe('bir qavat'); o.ayt('bir qavat qoʻsh'); expect(o.bajarildi).toEqual(['{"id":"qavat","v":1}']); expect(o.soz.value).toBe(''); expect(o.at['aria-pressed']).toBe('true'); expect(o.R).toHaveLength(1);
  });
  it('tushunilmagan gap maydonda qoladi, yana bosilsa yuboriladi', async () => {
    const o = och(); await o.bos(); await o.yoqildi(); o.ayt('uchinchi qavatga'); o.ayt(' yashil balkon'); expect(o.soz.value).toBe('uchinchi qavatga yashil balkon'); const t = o.bos(); await t; expect(o.R[0].toxtadi).toBe(true); await o.tugadi(); expect(o.yuborildi).toEqual(['uchinchi qavatga yashil balkon']); expect(o.at['aria-pressed']).toBe('false');
  });
  it('oxirgi soʻzlar aniq deb belgilanmasa ham yoʻqolmaydi', async () => { const o = och(); await o.bos(); await o.yoqildi(); o.ayt('yashil tom', false); await o.bos(); await o.tugadi(); expect(o.yuborildi).toEqual(['yashil tom']); });
  it('Android da takroriy oraliq natija buyruqni ikki marta bajartirmaydi', async () => { const o = och({ ua: ANDROID }); await o.bos(); await o.yoqildi(); o.ayt('qavat qoʻsh', true, 0); expect(o.bajarildi).toEqual([]); expect(o.soz.value).toBe('qavat qoʻsh'); o.ayt('qavat qoʻsh', true, 0.8); expect(o.bajarildi).toHaveLength(1); });
  it('Esc bekor qiladi va avval yozilgani qaytadi', async () => { const o = och({ matn: 'balkon' }); await o.bos(); await o.yoqildi(); o.ayt('boshqa gap'); await o.esc(); expect(o.soz.value).toBe('balkon'); expect(o.yuborildi).toEqual([]); expect(o.R[0].toxtadi).toBe(true); });
  it('ruxsat berilmasa, mikrofon boʻlmasa yoki xizmatga ulanilmasa, sababi aytiladi', async () => {
    for (const [kod, re] of [['not-allowed', /ruxsat berilmadi/], ['audio-capture', /Mikrofon topilmadi/], ['network', /ulanib boʻlmadi/]] as const) { const o = och(); await o.bos(); await o.xato(kod); expect(o.xabar.join(), kod).toMatch(re); expect(o.tugma.hidden, kod).toBe(false); expect(o.at['aria-pressed'], kod).toBe('false'); }
  });
  it('tinglash oʻrtasida uzilsa, sababi aytiladi, aytilgani maydonda qoladi', async () => { const o = och(); await o.bos(); await o.yoqildi(); o.ayt('uchinchi qavatga'); await o.xato('network'); await o.tugadi(); expect(o.xabar.join()).toMatch(/uzildi/); expect(o.soz.value).toBe('uchinchi qavatga'); expect(o.soz.readOnly).toBe(false); });
  it('jim turilsa, eshitilmagani aytiladi', async () => { const o = och(); await o.bos(); await o.yoqildi(); await o.xato('no-speech'); await o.tugadi(); expect(o.xabar.join()).toMatch(/eshitilmadi/); });
  it('brauzer nutqni umuman bermasa, tugma yoʻqoladi va bir hafta qayta chiqmaydi', async () => { const o = och(); await o.bos(); await o.xato('service-not-allowed'); expect(o.tugma.hidden).toBe(true); expect(o.xabar.join()).toMatch(/ovoz ishlamaydi/); expect(och({ xotira: Object.fromEntries(o.M) }).tugma.hidden).toBe(true); const eski = JSON.stringify({ id: '', vaqt: Date.now() - 8 * 864e5 }); expect(och({ xotira: { 'binokor-ovoz': eski } }).tugma.hidden).toBe(false); });
});
