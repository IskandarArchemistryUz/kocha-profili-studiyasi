/**
 * 23.12: nutq manbalari (public/ovoz-manba.js) — Master reja va Binokor mikrofoni shu bittasidan foydalanadi.
 * Brauzer skripti (modul emas), shuning uchun vm ichida, soxta Claude nutqi va soxta SpeechRecognition bilan yuklanadi.
 */
import { describe, expect, it, vi } from 'vitest';
// @ts-ignore
import * as vm from 'node:vm';
// @ts-ignore
import * as fs from 'node:fs';

const KOD = (): string => fs.readFileSync('public/ovoz-manba.js', 'utf8');
const KUN = 86_400_000, IDS = (xs: any[]) => xs.map(x => x.id);
type Muhit = { claude?: boolean; brauzer?: boolean; vendor?: string; xotira?: Map<string, string>; vaqt?: () => number; ruxsat?: () => string };

/** Sahifa ochildi: skript yuklanadi, Claude nutqi (boʻlsa) ulanadi */
async function och({ claude = false, brauzer = false, vendor = 'Google Inc.', xotira = new Map(), vaqt = Date.now, ruxsat }: Muhit = {}) {
  type H = (e: any) => void; const P: H[] = [], F: H[] = [], S: H[] = [], boshi: unknown[] = []; let rad: string | null = null;
  const C = {
    start: (o: unknown) => { boshi.push(o); return rad ? Promise.reject({ code: rad }) : Promise.resolve(); }, stop: async () => { S.forEach(f => f({ state: 'idle', reason: 'stopped' })); },
    onPartial: (f: H) => (P.push(f), () => {}), onFinal: (f: H) => (F.push(f), () => {}), onState: (f: H) => (S.push(f), () => {}),
  };
  const R: any[] = [];
  class Tanish { lang = ''; continuous = false; interimResults = false; onstart: any; onresult: any; onerror: any; onend: any; amal: string[] = []; constructor() { R.push(this); } start() { this.amal.push('start'); } stop() { this.amal.push('stop'); } abort() { this.amal.push('abort'); } }
  const window: any = { ...(claude ? { claude: { use: async (n: string) => n === 'dictation' ? C : null } } : {}), ...(brauzer ? { webkitSpeechRecognition: Tanish } : {}) };
  class Sana extends Date { static now(): number { return vaqt(); } }
  vm.runInContext(KOD(), vm.createContext({ window, document: { currentScript: { dataset: {} } }, navigator: { vendor, ...(ruxsat ? { permissions: { query: async () => ({ state: ruxsat() }) } } : {}) }, Date: Sana, setTimeout, clearTimeout, localStorage: { getItem: (k: string) => xotira.get(k) ?? null, setItem: (k: string, v: string) => { xotira.set(k, v); } } }));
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
  it('na boshlanib, na xato berib osilib qolsa, 6 soniyada keyingi usulga oʻtiladi; ruxsat oynasi ochiq turganda kutadi', async () => {
    vi.useFakeTimers();
    try {
      let holat = 'prompt'; const { OVM, R, o } = await och({ brauzer: true, ruxsat: () => holat }), b = OVM.usullar('uz')[0]; let natijasi = ''; void kod(b.boshla(o)).then(k => { natijasi = k; });
      await vi.advanceTimersByTimeAsync(60_000); expect(natijasi).toBe('');   // odam ruxsat oynasini oʻqiyapti
      holat = 'granted'; await vi.advanceTimersByTimeAsync(7000); expect(natijasi).toBe('unavailable'); expect(R[0].amal).toEqual(['start', 'abort']);
      R[0].onend(); expect(OVM.usullar('uz')).toEqual([]);   // shu sahifada qayta taklif qilinmaydi
    } finally { vi.useRealTimers(); }
  });
  it('kech boʻlsa ham boshlangan tinglash uzilmaydi; ruxsat holati nomaʼlum boʻlsa ham', async () => {
    vi.useFakeTimers();
    try {
      for (const ruxsat of [() => 'granted', undefined]) {
        const { OVM, R, o, eshitildi } = await och({ brauzer: true, ruxsat }), p = kod(OVM.usullar('uz')[0].boshla(o)); await vi.advanceTimersByTimeAsync(2000); R[0].onstart(); expect(await p).toBe('boshlandi');
        await vi.advanceTimersByTimeAsync(60_000); expect(R[0].amal).toEqual(['start']); expect(eshitildi).toEqual([]);
      }
    } finally { vi.useRealTimers(); }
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

/* ---------- Lab serveri ---------- */
type Javob = { status?: number; body?: unknown } | 'uzildi' | 'osildi';
/** Saytdagi sahifa: soxta mikrofon, yozgich, dekoder va server. `chrome` — haqiqiy Google Chrome */
async function sayt({ user = true, leftSec = 600 as number | null, enabled = true, chrome = false, brauzer = false, desktop = false, vendor = 'Google Inc.', tovush = 0.3, sek = 2, javob = {} as Record<string, Javob>, ruxsat = null as string | null, ua = 'Mozilla/5.0 Chrome/143', model = false, serversiz = false } = {}) {
  const S: { url: string; o: any }[] = [], T: any[] = [], izlar: { stop: number } = { stop: 0 }, yozgich: any[] = [], soatlar: { f: () => void; ms: number }[] = [], R: any[] = [];
  const J: Record<string, Javob> = { '/speech/config': { body: { enabled, maxSec: 60, langs: ['uz', 'ru', 'en'], user, leftSec } }, '/speech/url': { body: { key: 'in/u1/nutq-x.wav', url: 'https://r2.test/put', headers: { 'content-type': 'audio/wav' } } }, 'https://r2.test/put': {}, '/speech': { body: { text: 'binolar 9 qavatdan oshmasin', sec: sek, leftSec: 500 } }, ...javob };
  const fetch = async (url: string, o: any = {}) => { S.push({ url: url.replace('https://api.archemistry.uz', ''), o }); const j = J[url.replace('https://api.archemistry.uz', '')]; if (j === 'osildi') return new Promise<never>(() => {}); if (j === 'uzildi' || !j) throw new Error('tarmoq'); const st = j.status ?? 200; return { ok: st < 400, status: st, json: async () => j.body ?? {} }; };
  let uzil = () => {}; const iz = { stop: () => { izlar.stop++; }, addEventListener: (_: string, f: () => void) => { uzil = f; } };
  class MediaRecorder { state = 'inactive'; mimeType = 'audio/webm'; ondataavailable: any; onstop: any; onerror: any; constructor(public oqim: any) { yozgich.push(this); } start() { this.state = 'recording'; } stop() { if (this.state === 'inactive') throw new Error('InvalidStateError'); this.state = 'inactive'; queueMicrotask(() => { this.ondataavailable?.({ data: 'ovoz' }); this.onstop?.(); }); } }
  class OfflineAudioContext { constructor(public ch: number, public n: number, public rate: number) {} async decodeAudioData() { const n = sek * this.rate; return { length: n, numberOfChannels: 2, getChannelData: () => Float32Array.from({ length: n }, (_, i) => (i % 2 ? tovush : -tovush)) }; } }
  class Blob { size: number; type: string; constructor(public qism: any[], o: any = {}) { this.type = o.type; this.size = qism.reduce((t, q) => t + (q.byteLength ?? 1), 0); } async arrayBuffer() { return new ArrayBuffer(8); } }
  class Tanish { lang = ''; onstart: any; constructor() { R.push(this); } start() {} stop() {} abort() {} }
  const getUserMedia = async () => { if (ruxsat) throw Object.assign(new Error(ruxsat), { name: ruxsat }); return { getTracks: () => [iz], getAudioTracks: () => [iz] }; };
  const window: any = { MediaRecorder, OfflineAudioContext, ...(brauzer ? { webkitSpeechRecognition: Tanish } : {}), ...(desktop ? { __ARCHEMISTRY_DESKTOP__: { version: '1' } } : {}) };
  if (model) window.NTQ = { bor: true, tingla: (o: any) => { const t = { o, amal: [] as string[], toxta() { t.amal.push('toxta'); }, tashla() { t.amal.push('tashla'); o.tugadi('bekor'); } }; T.push(t); return t; } };   // sahifa ichidagi model (nutq/nutq.js)
  const navigator = { userAgent: ua, vendor, mediaDevices: { getUserMedia }, userAgentData: chrome ? { brands: [{ brand: 'Google Chrome', version: '143' }] } : undefined };
  vm.runInContext(KOD(), vm.createContext({ window, navigator, NTQ: window.NTQ, document: { currentScript: { dataset: serversiz ? { server: 'yoq' } : {} } }, location: { hostname: 'archemistry.uz' }, Date, fetch, Blob, MediaRecorder, OfflineAudioContext, setTimeout: (f: () => void, ms: number) => { soatlar.push({ f, ms }); return soatlar.length; }, clearTimeout: (n: number) => { if (soatlar[n - 1]) soatlar[n - 1].f = () => {}; }, localStorage: { getItem: () => null, setItem: () => {} } }));
  await window.OVM.tayyor;
  const eshitildi: string[][] = [], o = { jonli: (t: string) => eshitildi.push(['jonli', t]), oxir: (t: string) => eshitildi.push(['oxir', t]), tugadi: (s: string) => eshitildi.push(['tugadi', s]), tugayapti: () => eshitildi.push(['tugayapti']) };
  return { OVM: window.OVM, S, T, J, R, uzil: () => uzil(), izlar, yozgich, soatlar, eshitildi, o };
}

describe('ovoz manbalari: Lab serveri (desktop ilova, iPhone, Firefox)', () => {
  it('Google Chrome da avval brauzer, qolgan joyda avval server; desktop ilovada faqat server', async () => {
    const ids = async (m: Parameters<typeof sayt>[0]) => IDS((await sayt(m)).OVM.usullar('uz'));
    expect(await ids({ chrome: true, brauzer: true })).toEqual(['b-uz-UZ', 's-uz']);
    expect(await ids({ brauzer: true })).toEqual(['s-uz', 'b-uz-UZ']);                      // Edge: oʻzbekchani goh taniydi, goh yoʻq
    expect(await ids({ brauzer: true, user: false })).toEqual(['b-uz-UZ', 's-uz']);         // hisobsiz: kirishni soʻrashdan oldin brauzer sinaladi
    expect(await ids({ brauzer: true, user: false, desktop: true })).toEqual(['s-uz']);     // WebView2: tanish bordek koʻrinadi, lekin ishlamaydi
    expect(await ids({ brauzer: true, vendor: 'Apple Computer, Inc.', user: false })).toEqual(['s-uz']);
    expect(await ids({})).toEqual(['s-uz']);
    expect(await ids({ enabled: false })).toEqual([]); expect(await ids({ javob: { '/speech/config': 'uzildi' } })).toEqual([]);
    expect(IDS((await sayt()).OVM.usullar('kk'))).toEqual([]);                               // server bilmaydigan til
  });
  it('yozadi, toʻxtatilganda 16 kHz mono WAV yuboradi, matn bir boʻlak boʻlib keladi, mikrofon oʻchadi', async () => {
    const { OVM, S, izlar, eshitildi, o } = await sayt(), u = OVM.usullar('uz')[0];
    expect(u.jonli).toBe(false); await u.boshla(o); expect(S.map(x => x.url)).toEqual(['/speech/config']);
    await u.toxta();
    expect(S.slice(1).map(x => x.url)).toEqual(['/speech/url', 'https://r2.test/put', '/speech']);
    expect(JSON.parse(S[1].o.body)).toEqual({ bytes: 44 + 2 * 32000 }); expect(JSON.parse(S[3].o.body)).toEqual({ key: 'in/u1/nutq-x.wav', lang: 'uz' });
    expect([S[1].o.credentials, S[2].o.credentials]).toEqual(['include', undefined]);   // cookie begona omborga bormaydi
    const w = S[2].o.body, d = new DataView(w.qism[0]), T = (i: number, n: number) => String.fromCharCode(...new Uint8Array(w.qism[0], i, n));
    expect([w.type, T(0, 4), T(8, 8), d.getUint16(20, true), d.getUint16(22, true), d.getUint32(24, true), d.getUint16(34, true), T(36, 4), d.getUint32(40, true)]).toEqual(['audio/wav', 'RIFF', 'WAVEfmt ', 1, 1, 16000, 16, 'data', 64000]);
    expect(Math.abs(d.getInt16(44, true) / 32768 + 0.3)).toBeLessThan(0.001);
    expect(eshitildi).toEqual([['oxir', 'binolar 9 qavatdan oshmasin']]); expect(izlar.stop).toBe(1);
  });
  it('jimlik serverga yuborilmaydi; bekor qilinsa hech narsa yuborilmaydi va mikrofon oʻchadi', async () => {
    const a = await sayt({ tovush: 0.0005 }), u = a.OVM.usullar('uz')[0]; await u.boshla(a.o); await u.toxta(); expect([a.S.length, a.eshitildi, a.izlar.stop]).toEqual([1, [], 1]);
    const b = await sayt(), v = b.OVM.usullar('uz')[0]; await v.boshla(b.o); await v.bekor(); expect([b.S.length, b.eshitildi, b.izlar.stop]).toEqual([1, [], 1]);
    const c = await sayt(), w = c.OVM.usullar('uz')[0], p = kod(w.boshla(c.o)); await w.bekor(); expect(await p).toBe('stopped'); expect(c.izlar.stop).toBe(1);   // ruxsat kutilayotganda bekor qilindi
  });
  it('sabablar: kirilmagan, vaqt tugagan, ruxsat, mikrofon yoʻq, internet, server', async () => {
    const boshla = async (m: Parameters<typeof sayt>[0]) => { const x = await sayt(m); return kod(x.OVM.usullar('uz')[0].boshla(x.o)); };
    expect(await boshla({ user: false })).toBe('login'); expect(await boshla({ leftSec: 0 })).toBe('limit'); expect(await boshla({ leftSec: null })).toBe('boshlandi');
    expect(await boshla({ ruxsat: 'NotAllowedError' })).toBe('not_granted'); expect(await boshla({ ruxsat: 'NotFoundError' })).toBe('mikrofon');
    const toxta = async (javob: Record<string, Javob>) => { const x = await sayt({ javob }), u = x.OVM.usullar('uz')[0]; await u.boshla(x.o); return [await kod(u.toxta()), x.OVM.usullar('uz').length]; };
    expect(await toxta({ '/speech/url': { status: 401, body: { error: 'auth' } } })).toEqual(['login', 1]);
    expect(await toxta({ '/speech': { status: 429, body: { error: 'speech_limit' } } })).toEqual(['limit', 1]);
    expect(await toxta({ '/speech': { status: 429, body: { error: 'rate' } } })).toEqual(['rate_limited', 1]);
    expect(await toxta({ 'https://r2.test/put': 'uzildi' })).toEqual(['aloqa', 1]); expect(await toxta({ '/speech': { status: 502, body: { error: 'speech_fail' } } })).toEqual(['upstream_error', 1]);
    expect(await toxta({ '/speech': { status: 503, body: { error: 'speech_off' } } })).toEqual(['unavailable', 0]);   // xizmat oʻchgan: qayta taklif qilinmaydi
  });
  it('vaqt chegarasida oʻzi toʻxtaydi, aytilgani yoʻqolmaydi', async () => {
    const x = await sayt({ leftSec: 20 }), u = x.OVM.usullar('uz')[0]; await u.boshla(x.o); const q = x.soatlar.at(-1)!; expect(q.ms).toBe(20_000);   // bugun 20 soniya qolgan
    q.f(); for (let i = 0; i < 40; i++) await Promise.resolve();
    expect(x.eshitildi).toEqual([['tugayapti'], ['oxir', 'binolar 9 qavatdan oshmasin'], ['tugadi', 'stopped']]); expect(x.izlar.stop).toBe(1);
  });
  it('mikrofon oʻzi uzilsa (telefon jiringladi), aytilgani tanilib, sababi bilan tugaydi', async () => {
    const x = await sayt(), u = x.OVM.usullar('uz')[0]; await u.boshla(x.o); x.yozgich[0].stop(); x.uzil();   // brauzer avval yozgichni toʻxtatadi, keyin «ended»
    for (let i = 0; i < 40; i++) await Promise.resolve(); expect(x.eshitildi).toEqual([['tugayapti'], ['oxir', 'binolar 9 qavatdan oshmasin'], ['tugadi', 'mikrofon']]);
  });
  it('server javob bermay osilib qolsa, 45 soniyadan keyin «aloqa» deyiladi: tugma abadiy kutib qolmaydi', async () => {
    const x = await sayt({ javob: { '/speech': 'osildi' } }), u = x.OVM.usullar('uz')[0]; await u.boshla(x.o); const p = kod(u.toxta()); for (let i = 0; i < 40; i++) await Promise.resolve();
    const q = x.soatlar.at(-1)!; expect(q.ms).toBe(45_000); q.f(); expect(await p).toBe('aloqa'); expect(x.eshitildi).toEqual([]);
  });
  it('kirgandan keyin holat yangilanadi', async () => {
    const x = await sayt({ user: false }); x.J['/speech/config'] = { body: { enabled: true, maxSec: 60, langs: ['uz'], user: true, leftSec: 600 } }; await x.OVM.yangila();
    expect(await kod(x.OVM.usullar('uz')[0].boshla(x.o))).toBe('boshlandi');
  });
});

/* ---------- Binokor: sahifa ichidagi oʻzbekcha model ---------- */
describe('ovoz manbalari: jonli tanlov (Binokor)', () => {
  const J = { jonli: true }, APPLE = 'Apple Computer, Inc.', ochiq = (m: Parameters<typeof sayt>[0] = {}) => sayt({ model: true, serversiz: true, ...m });
  it('oʻzbekcha hamma brauzerda bor: Chrome va Edge da brauzerniki, keyin model; iPhone, Firefox va desktop ilovada modelning oʻzi', async () => {
    const ids = async (til: string, m: Parameters<typeof sayt>[0]) => IDS((await ochiq(m)).OVM.usullar(til, J));
    expect(await ids('uz', { chrome: true, brauzer: true })).toEqual(['b-uz-UZ', 'm-uz']); expect(await ids('uz', { brauzer: true })).toEqual(['b-uz-UZ', 'm-uz']);
    expect(await ids('uz', { brauzer: true, vendor: APPLE })).toEqual(['m-uz']); expect(await ids('uz', {})).toEqual(['m-uz']);
    expect(await ids('uz', { brauzer: true, desktop: true })).toEqual(['m-uz']); expect(await ids('uz', { brauzer: true, ua: 'Claude/1.30 Chrome/142 Electron/39' })).toEqual(['m-uz']);
    expect(await ids('ru', { brauzer: true, vendor: APPLE })).toEqual(['b-ru-RU']); expect(await ids('ru', {})).toEqual([]); expect(await ids('uz', { model: false })).toEqual([]);   // model faqat oʻzbekcha
  });
  it('data-server="yoq" boʻlgan sahifa serverga umuman murojaat qilmaydi', async () => { expect((await ochiq({ brauzer: true })).S).toEqual([]); expect((await sayt({ brauzer: true })).S.map(x => x.url)).toEqual(['/speech/config']); });
  it('tanlov berilmasa roʻyxat avvalgidek: Master reja mikrofoniga model aralashmaydi', async () => { const m = { model: true, brauzer: true, chrome: true }; expect(IDS((await sayt(m)).OVM.usullar('uz'))).toEqual(['b-uz-UZ', 's-uz']); });
  it('model yuklanayotganda ham eshitadi; toʻxtatilganda oxirgi soʻzlar kutiladi, bekor qilinsa hech narsa kelmaydi', async () => {
    const x = await ochiq(), yuk: number[][] = [], o = { ...x.o, yuklash: (...a: number[]) => { yuk.push(a); } }, [u] = x.OVM.usullar('uz', J), p = kod(u.boshla(o)), q = x.T[0]; expect(x.T).toHaveLength(1);   // mikrofon bosishning oʻzida ochiladi
    q.o.tayyor(); expect(await p).toBe('boshlandi'); q.o.yuklash(1, 2); q.o.yuklash(); q.o.matn('uch'); q.o.gap('uchinchi qavat'); expect(yuk).toEqual([[1, 2], []]); expect(x.eshitildi).toEqual([['jonli', 'uch'], ['oxir', 'uchinchi qavat']]);
    let tamom = false; const t = u.toxta().then(() => { tamom = true; }); for (let i = 0; i < 9; i++) await Promise.resolve(); expect(tamom).toBe(false); q.o.tugadi('stopped'); await t; expect(x.eshitildi).toHaveLength(2);
    const [w] = x.OVM.usullar('uz', J), r = kod(w.boshla(o)); x.T[1].o.tayyor(); await r; await w.bekor(); expect(x.T[1].amal).toEqual(['tashla']); expect(x.eshitildi).toHaveLength(2);
  });
  it('sabablar: ruxsat, mikrofon yoʻq yoki band; model ochilmasa, shu sahifada qayta taklif qilinmaydi', async () => {
    for (const s of ['not_granted', 'mikrofon', 'band', 'unavailable']) { const x = await ochiq(), p = kod(x.OVM.usullar('uz', J)[0].boshla(x.o)); x.T[0].o.tugadi(s); expect(await p).toBe(s); expect(IDS(x.OVM.usullar('uz', J)), s).toEqual(s === 'unavailable' ? [] : ['m-uz']); }
  });
});
