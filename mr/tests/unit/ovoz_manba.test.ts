/**
 * 23.12: nutq manbalari (public/ovoz-manba.js) — Master reja va Binokor mikrofoni shu bittasidan foydalanadi.
 * Brauzer skripti (modul emas), shuning uchun vm ichida, soxta Claude nutqi va soxta SpeechRecognition bilan yuklanadi.
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as vm from 'node:vm';
// @ts-ignore
import * as fs from 'node:fs';

const KOD = (): string => fs.readFileSync('public/ovoz-manba.js', 'utf8');
const KUN = 86_400_000, IDS = (xs: any[]) => xs.map(x => x.id);
type Muhit = { claude?: boolean; brauzer?: boolean; vendor?: string; xotira?: Map<string, string>; vaqt?: () => number };

/** Sahifa ochildi: skript yuklanadi, Claude nutqi (boʻlsa) ulanadi */
async function och({ claude = false, brauzer = false, vendor = 'Google Inc.', xotira = new Map(), vaqt = Date.now }: Muhit = {}) {
  type H = (e: any) => void; const P: H[] = [], F: H[] = [], S: H[] = [], boshi: unknown[] = []; let rad: string | null = null;
  const C = {
    start: (o: unknown) => { boshi.push(o); return rad ? Promise.reject({ code: rad }) : Promise.resolve(); }, stop: async () => { S.forEach(f => f({ state: 'idle', reason: 'stopped' })); },
    onPartial: (f: H) => (P.push(f), () => {}), onFinal: (f: H) => (F.push(f), () => {}), onState: (f: H) => (S.push(f), () => {}),
  };
  const R: any[] = [];
  class Tanish { lang = ''; continuous = false; interimResults = false; onstart: any; onresult: any; onerror: any; onend: any; amal: string[] = []; constructor() { R.push(this); } start() { this.amal.push('start'); } stop() { this.amal.push('stop'); } abort() { this.amal.push('abort'); } }
  const window: any = { ...(claude ? { claude: { use: async (n: string) => n === 'dictation' ? C : null } } : {}), ...(brauzer ? { webkitSpeechRecognition: Tanish } : {}) };
  class Sana extends Date { static now(): number { return vaqt(); } }
  vm.runInContext(KOD(), vm.createContext({ window, navigator: { vendor }, Date: Sana, setTimeout, clearTimeout, localStorage: { getItem: (k: string) => xotira.get(k) ?? null, setItem: (k: string, v: string) => { xotira.set(k, v); } } }));
  await window.OVM.tayyor;
  const eshitildi: [string, string][] = [], o = { jonli: (t: string) => eshitildi.push(['jonli', t]), oxir: (t: string) => eshitildi.push(['oxir', t]), tugadi: (s: string) => eshitildi.push(['tugadi', s]) };
  return { OVM: window.OVM, C, R, boshi, o, eshitildi, radEt: (k: string | null) => { rad = k; }, ayt: (q: string, t: string) => { P.forEach(f => f({ text: q })); F.forEach(f => f({ text: t })); }, holat: (state: string, reason?: string) => S.forEach(f => f({ state, reason })) };
}
const kod = (p: Promise<unknown>): Promise<string> => p.then(() => 'boshlandi', e => e.code);
/** Brauzer natijasi: [matn, aniqmi, ishonch] */
const natija = (xs: [string, boolean, number?][], boshi = 0) => ({ resultIndex: boshi, results: xs.map(([transcript, isFinal, confidence = 0.9]) => Object.assign([{ transcript, confidence }], { isFinal })) });

describe('ovoz manbalari: qaysi usul', () => {
  it('oʻzbekchada avval Claude, keyin brauzer, ular bilmasa ruscha; boshqa tillarda oʻsha til', async () => {
    const { OVM } = await och({ claude: true, brauzer: true });
    expect(IDS(OVM.usullar('uz'))).toEqual(['c-uz', 'b-uz-UZ', 'c-ru', 'c-']);
    expect(IDS(OVM.usullar('ru'))).toEqual(['c-ru', 'b-ru-RU', 'c-']);
    expect(IDS(OVM.usullar('kk'))).toEqual(['c-kk', 'b-kk-KZ', 'c-']);
  });
  it('saytda (Claude yoʻq) brauzerning oʻzi; u ham boʻlmasa roʻyxat boʻsh', async () => {
    expect(IDS((await och({ brauzer: true })).OVM.usullar('uz'))).toEqual(['b-uz-UZ']);
    expect((await och()).OVM.usullar('uz')).toEqual([]);
  });
  it('Safari oʻzbekchani boshqa tilda yozib beradi: u yerda brauzer usuli taklif qilinmaydi', async () => {
    const { OVM } = await och({ brauzer: true, vendor: 'Apple Computer, Inc.' });
    expect(OVM.usullar('uz')).toEqual([]); expect(IDS(OVM.usullar('ru'))).toEqual(['b-ru-RU']);
  });
  it('ishlagan usul shu til uchun bir hafta birinchi turadi', async () => {
    const xotira = new Map<string, string>(); let kun = 100; const m = { claude: true, brauzer: true, xotira, vaqt: () => kun * KUN };
    const a = await och(m), b = a.OVM.usullar('uz')[1]; const p = b.boshla(a.o); a.R[0].onstart(); await p;
    kun = 106; const y = (await och(m)).OVM; expect(IDS(y.usullar('uz'))).toEqual(['b-uz-UZ', 'c-uz', 'c-ru', 'c-']); expect(IDS(y.usullar('ru'))[0]).toBe('c-ru');
    kun = 108; expect(IDS((await och(m)).OVM.usullar('uz'))[0]).toBe('c-uz');
  });
});

describe('ovoz manbalari: Claude nutqi', () => {
  it('bosishning oʻzida soʻraladi; jonli va aniq matn tinglovchiga keladi', async () => {
    const { OVM, boshi, o, ayt, eshitildi } = await och({ claude: true }), u = OVM.usullar('uz')[0];
    const p = u.boshla(o); expect(boshi).toEqual([{ language: 'uz' }]);   // hech narsa kutilmasdan
    ayt('erta', 'erta'); expect(eshitildi).toEqual([]);                   // oldingi tinglashning qoldigʻi
    await p; ayt('binolar 9', 'binolar 9 qavatdan oshmasin');
    expect(eshitildi).toEqual([['jonli', 'binolar 9'], ['oxir', 'binolar 9 qavatdan oshmasin']]);
    expect(u.jonli).toBe(true);
  });
  it('oʻzimiz toʻxtatsak «tugadi» aytilmaydi, platforma toʻxtatsa sababi bilan aytiladi', async () => {
    const { OVM, o, holat, eshitildi } = await och({ claude: true });
    const a = OVM.usullar('uz')[0]; await a.boshla(o); await a.toxta(); expect(eshitildi).toEqual([]);
    const b = OVM.usullar('uz')[0]; await b.boshla(o); holat('idle', 'hidden'); expect(eshitildi).toEqual([['tugadi', 'hidden']]);
  });
  it('tilni bilmasa keyingi usulga oʻtiladi va shu usul qayta taklif qilinmaydi; ruxsat berilmasa roʻyxatda qoladi', async () => {
    const { OVM, o, radEt } = await och({ claude: true });
    radEt('not_granted'); expect(await kod(OVM.usullar('uz')[0].boshla(o))).toBe('not_granted'); expect(IDS(OVM.usullar('uz'))).toEqual(['c-uz', 'c-ru', 'c-']);
    radEt('unavailable'); expect(await kod(OVM.usullar('uz')[0].boshla(o))).toBe('unavailable'); expect(IDS(OVM.usullar('uz'))).toEqual(['c-ru', 'c-']);
    radEt('invalid_argument'); expect(await kod(OVM.usullar('uz')[0].boshla(o))).toBe('unavailable'); expect(IDS(OVM.usullar('uz'))).toEqual(['c-']);
  });
});

describe('ovoz manbalari: brauzer', () => {
  const brauzerda = async (m: Muhit = {}) => { const x = await och({ brauzer: true, ...m }), u = x.OVM.usullar('uz').find((q: any) => q.id === 'b-uz-UZ'); return { ...x, u }; };
  it('uzluksiz tinglaydi: taxmin almashadi, aniq boʻlak bir marta keladi', async () => {
    const { u, R, o, eshitildi } = await brauzerda(); const p = u.boshla(o), r = R[0];
    expect([r.lang, r.continuous, r.interimResults, r.amal]).toEqual(['uz-UZ', true, true, ['start']]); r.onstart(); await p;
    r.onresult(natija([['1 qavat', false]])); r.onresult(natija([['1 qavat qoʻsh', true], [' keyin', false]])); r.onresult(natija([['1 qavat qoʻsh', true], [' keyin sur', true]], 1));
    expect(eshitildi).toEqual([['jonli', '1 qavat'], ['oxir', '1 qavat qoʻsh'], ['jonli', ' keyin'], ['oxir', ' keyin sur'], ['jonli', '']]);
    let tugadimi = false; const t = u.toxta().then(() => { tugadimi = true; }); await Promise.resolve(); expect([r.amal.at(-1), tugadimi]).toEqual(['stop', false]);
    r.onresult(natija([['1 qavat qoʻsh', true], [' keyin sur', true], [' shimolga', true]], 2)); r.onend(); await t;
    expect(eshitildi.slice(-2)).toEqual([['oxir', ' shimolga'], ['jonli', '']]);
  });
  it('Android Chrome taxminni ham «aniq» deb beradi (ishonchi 0): takror yozilmaydi', async () => {
    const { u, R, o, eshitildi } = await brauzerda(); const p = u.boshla(o), r = R[0]; r.onstart(); await p;
    r.onresult(natija([['1', true, 0]])); r.onresult(natija([['1', true, 0], ['1 qavat', true, 0]], 1)); r.onresult(natija([['1', true, 0], ['1 qavat', true, 0], ['1 qavat qoʻsh', true, 0.8]], 2));
    expect(eshitildi.filter(x => x[0] === 'oxir')).toEqual([['oxir', '1 qavat qoʻsh']]);
  });
  it('boshlanmasdan xato bersa, sababi aytiladi', async () => {
    const xato = async (error: string, m: Muhit = {}) => { const { u, R, o } = await brauzerda(m); const p = kod(u.boshla(o)); R[0].onerror({ error }); R[0].onend(); return p; };
    expect(await xato('audio-capture')).toBe('mikrofon');
    expect(await xato('not-allowed')).toBe('not_granted');                     // saytda: odam yoki brauzer rad etdi
    expect(await xato('not-allowed', { claude: true })).toBe('unavailable');   // Claude sahifasida: bu yoʻl yopiq, boshqasi sinaladi
    expect(await xato('language-not-supported')).toBe('unavailable');
  });
  it('boshlangach xizmat yoʻqligi bilinsa (Edge, Brave), usul roʻyxatdan chiqadi; jimlikda chiqmaydi', async () => {
    const a = await brauzerda(); let p = a.u.boshla(a.o); a.R[0].onstart(); await p; a.R[0].onerror({ error: 'network' }); a.R[0].onend();
    expect(a.eshitildi).toEqual([['tugadi', 'unavailable']]); expect(a.OVM.usullar('uz')).toEqual([]);
    const b = await brauzerda(); p = b.u.boshla(b.o); b.R[0].onstart(); await p; b.R[0].onerror({ error: 'no-speech' }); b.R[0].onend();
    expect(b.eshitildi).toEqual([['tugadi', 'jim']]); expect(IDS(b.OVM.usullar('uz'))).toEqual(['b-uz-UZ']);
  });
  it('yoqilayotganda bekor qilinsa, mikrofon ochiq qolmaydi; tugab boʻlganini toʻxtatish osilib qolmaydi', async () => {
    const { u, R, o, eshitildi } = await brauzerda(); const p = kod(u.boshla(o)), t = u.toxta(); expect(R[0].amal).toEqual(['start', 'abort']); R[0].onerror({ error: 'aborted' }); R[0].onend(); await t;
    expect(await p).toBe('stopped'); expect(eshitildi).toEqual([]); await u.toxta();
  });
  it('ruxsat uchun Claude sahifasi qayta ochilsa, bir marta aytiladi', async () => {
    const xotira = new Map<string, string>(); let s = 0; const m = { claude: true, xotira, vaqt: () => 1e12 + s * 1000 };
    const a = await brauzerda(m); void a.u.boshla(a.o); s = 20;   // javob kelmadi: sahifa yopilib, qayta ochildi
    const b = await och({ ...m, brauzer: true }); expect([b.OVM.ruxsatOlindi(), b.OVM.ruxsatOlindi()]).toEqual([true, false]);
    const c = await brauzerda(m); void c.u.boshla(c.o); s = 400; expect((await och(m)).OVM.ruxsatOlindi()).toBe(false);
  });
});

it('boʻlaklar oraliq bilan ulanadi, tinish belgisidan oldin oraliq qoʻyilmaydi', async () => {
  const { qosh } = (await och()).OVM;
  expect([qosh('', ' salom'), qosh('salom', ''), qosh('1 qavat', 'qoʻsh'), qosh('1 qavat', ' qoʻsh'), qosh('1 qavat ', 'qoʻsh'), qosh('1 qavat', ', keyin')]).toEqual(['salom', 'salom', '1 qavat qoʻsh', '1 qavat qoʻsh', '1 qavat qoʻsh', '1 qavat, keyin']);
});
