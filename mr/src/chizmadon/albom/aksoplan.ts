/**
 * Albom aksonometriyasi: Chizmadon materiallari va suratlar navbati (22.12; navbat gʻoyasi — 17.12, «Chizmadonga oʻtish juda ogʻir»).
 *  · sahifa darhol chiqadi: surat oʻrnida hajmlar konturi turadi, tayyor boʻlgach almashadi;
 *  · bir uslubdagi suratlar (muqova, oq maket, loyiha va atrof) ketma-ket olinadi — sahna har uslub uchun bir marta qayta quriladi;
 *  · ish ≈ 60 ms boʻlaklarda (scene/maket.ts): orada brauzer javob beradi;
 *  · sahna boshqa ish uchun kerak boʻlib qolsa (oyna oʻlchami, «Sahna rasmi») — surat toʻxtaydi va keyin qaytadan olinadi;
 *  · tayyor suratlar loyiha oʻzgarmaguncha saqlanadi: Chizmadon qayta ochilganda kutilmaydi;
 *  · eksport hammasi tayyor boʻlishini kutadi (flush).
 * Sahnaga faqat AksoSahna orqali murojaat qilinadi — sinovda soxta sahna bilan ishlaydi (tests/unit/akso_navbat.test.ts).
 */
import type { Project } from '../../core/doc';
import type { AxoPaint, LegendItem } from '../../core/axopaint';
import { floorClass, paintLegend } from '../../core/axopaint';
import { quyoshAz, type AxoKadr } from '../../core/axokadr';
import { frame } from '../../core/geo';
import { useDef } from '../../core/uses';
import type { ShotStyle } from '../../scene/scene';
import type { MaketOpts } from '../../scene/maket';
import type { SceneStyle2 } from '../../scene/styles2';
import type { PlanMap, PlanSrc } from '../materials';
import { aksoDoc, aksoPage, aksoSurat, atrofKadr, KATTA, muqovaKadr, umumiyKadr, yirikKadr, yirikPage, type AksoBelgi, type AksoDoc, type AksoKind } from './akso';
import { albomPage, katakda, num, pxmm } from './uslub';

/** sahna: surat olish uchun kerakli qismi (scene.ts Scene3D) */
export interface AksoSahna {
  H: (x: number, y: number) => number;
  /** atrof (mavjud shahar) yuklangan holati belgisi; '' — yuklanmagan */ readonly ctxSig: string;
  readonly longBusy: boolean;
  useColor(u: string): number;
  setShotStyle(q: ShotStyle): void; endShotStyle(id: SceneStyle2): void;
  drawingShotG(fn: () => Generator<void, void>, o: { labels?: boolean; land?: boolean }): Generator<void, void>;
  maketG(K: AxoKadr, o: MaketOpts): Generator<void, string>;
  startLong(g: Generator<void, void>): void; stepLong(): boolean; stopLong(): void;
}
export interface AksoHost {
  scene: () => AksoSahna; doc: () => Project;
  /** hujjat faqat albom saqlanishi bilan farq qilsa — bir xil model */ same: (a: Project, b: Project) => boolean;
  /** sahnaning ish uslubi (surat olingach qaytadi) */ look: () => SceneStyle2;
  /** Chizmadon «Uslub» boʻlimidagi grafika shabloni */ gs: () => string | undefined;
  /** uchastkadagi mavjud binolar soni: saqlanadigan va buziladigan */ demo: () => { kept: number; gone: number };
  /** shu materiallar tayyor — albom qayta chizilsin */ ready: (ids: string[]) => void;
  tr: (s: string) => string;
}
type Kind = AksoKind;
const NOM: [Kind, string, boolean][] = [['oq', 'Aksonometriya · oq maket', true], ['yirik', 'Aksonometriya · yirik koʻrinish', true], ['funksiya', 'Aksonometriya · funksiya', true], ['fasad', 'Aksonometriya · fasadlar', true],
  ['qavatlilik', 'Aksonometriya · qavatlilik', true], ['kontekst', 'Aksonometriya · loyiha va kontekst', true], ['demontaj', 'Aksonometriya · saqlanadi va buziladi', false], ['figura', 'Aksonometriya · figura-fon', false]];
export const aksoId = (k: Kind): string => `p:axo:${k}`;
export const AKSO_IDS = NOM.map(n => aksoId(n[0]));

/** surat uslubi: mayda — butun katta hudud (deraza va balkon bu masshtabda shovqin), aks holda derazalar bilan */
interface Korinish { st: ShotStyle; o: Partial<MaketOpts> }
const QIRRA: [number, number] = [0x6f6c66, 0.5];
function korinish(kind: Kind, mayda: boolean, gs: string | null): Korinish {
  const K = (st: ShotStyle['st'], paint: AxoPaint | null, detail: boolean, win: ShotStyle['win'], o: Partial<MaketOpts>): Korinish => ({ st: { st, paint, detail, win, gs }, o });
  switch (kind) {
    case 'fasad': return K('albom', null, true, { c: '#46525c', op: 0.5 }, { tree: 0xb5d8a1, soft: 0.18, lift: 0.6 });
    case 'qavatlilik': return K('albom', 'qavatlilik', false, null, { tree: 0xd0e0ce, edge: QIRRA, soft: 0.55 });
    case 'funksiya': return K('funksiya', null, false, null, { tree: 0xd0e0ce, edge: QIRRA, soft: 0.45 });
    case 'demontaj': return K('arctic', 'demontaj', false, null, { tree: 0xe0e0d8, soft: 0.6, gone: true });
    case 'figura': return K('minimal', 'maket', false, null, {});
    default: return K('albom', 'maket', !mayda, mayda ? null : { c: '#5f7686', op: 0.5 }, { tree: mayda ? 0xbdd8aa : 0xb5d8a1, edge: QIRRA, soft: mayda ? 0.3 : 0.18, ctx: kind === 'kontekst' });
  }
}

interface Holat { doc: Project; h: string; D: AksoDoc | null; K: AxoKadr; katta: boolean; /** yirik boʻlaklar: katak zichligi va boʻlak raqami boʻyicha */ yir: Map<string, ReturnType<typeof yirikKadr>>; muq: Map<string, AxoKadr>; oddiy?: AxoKadr }
interface Ish { key: string; ids: Set<string>; K: AxoKadr; ko: Korinish; W: number; H: number }
/** suratlar oʻlchami, px: sahifa (A3 da ≈ 180 dpi), yirik boʻlak, muqova, boshqa maketlar */
const PX = { sahifa: 2800, yirik: 2300, muqova: 2800, oddiy: 1600 };
/** boshqa maketlardagi surat nisbati */
const ODDIY = 1.6;

export class AksoNavbat {
  private open = false;
  private hol: Holat | null = null;
  private cache = new Map<string, string>();
  private jobs = new Map<string, Ish>();
  private done = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private fired = 0;
  /** surat boshlangan, lekin tugamagan (longBusy oʻchgan boʻlsa — sahna toʻxtatgan) */
  private yarim = false;
  constructor(private h: AksoHost) {}

  /* ---------- materiallar ---------- */
  /** Chizmadon ochildi: materiallar roʻyxati (suratlar koʻringanda navbatga qoʻyiladi) */
  plans(): PlanSrc[] {
    this.open = true;
    return NOM.map(([kind, nm, on]) => ({ id: aksoId(kind), name: this.h.tr(nm), on, role: 'axon' as const, get: (fit?: Parameters<PlanSrc['get']>[0]) => this.get(kind, fit) }));
  }
  close(): void { this.open = false; clearTimeout(this.timer); this.timer = undefined; this.jobs.clear(); this.done.clear(); this.h.scene().stopLong(); }
  /** atrof (mavjud shahar) sahnaga qoʻyildi: «loyiha va atrof» sahifasi endi chiqadi */
  atrof(): void { if (this.open) this.h.ready(AKSO_IDS); }

  private holat(): Holat {
    const doc = this.h.doc(), S = this.h.scene(), fr = frame(doc.origin);
    // relyef (atrof bilan yuklanadi) oʻzgarsa — kadr ham, suratlar ham yangilanadi
    const h = (doc.site?.rings.flat() ?? []).map(p => { const q = fr.toLocal(p); return S.H(q[0], q[1]).toFixed(1); }).join(' ');
    if (this.hol && this.hol.h === h && this.h.same(this.hol.doc, doc)) return this.hol;
    this.cache.clear(); this.jobs.clear();
    const D = aksoDoc(doc, S.H), K = D ? umumiyKadr(D) : { az: 180, tilt: 35, c: [0, 0, 0] as [number, number, number], w: 1, h: 1 };
    return (this.hol = { doc, h, D, K, katta: K.w > KATTA, yir: new Map(), muq: new Map() });
  }
  private get(kind: Kind, fit?: Parameters<PlanSrc['get']>[0]): PlanMap | null { return katakda(fit?.akso === 'sahifa' ? fit : undefined, () => this.chiz(kind, fit)); }
  private chiz(kind: Kind, fit?: Parameters<PlanSrc['get']>[0]): PlanMap | null {
    const h = this.holat(), D = h.D, tr = this.h.tr, S = this.h.scene(); if (!D) return null;
    if (kind === 'yirik' && !h.katta) return null;
    const dm = kind === 'demontaj' ? this.h.demo() : null;
    // atrof hali yuklanmagan (yoki uchastkada mavjud bino yoʻq) — hozircha sahifa yoʻq; yuklangach oʻzi chiqadi
    const empty = kind === 'kontekst' ? !S.ctxSig : dm ? !(dm.kept + dm.gone) : false;
    if (fit?.akso === 'bor') return { svg: '', vb: [0, 0, 1, 1], w: 1, h: 1, empty, kut: empty && !S.ctxSig };
    if (empty && fit?.akso === 'sahifa') return null;
    const yir = (second: boolean) => { const k = `${second ? 2 : 1}|${pxmm().toFixed(3)}`; let v = h.yir.get(k); if (v === undefined) h.yir.set(k, v = yirikKadr(D, h.K, second)); return v; };
    const id = aksoId(kind), y = kind === 'yirik' ? yir(false) : kind === 'fasad' && h.katta ? yir(true) : null;
    if (fit?.akso === 'muqova') {
      const ratio = Math.round(fit.w / fit.h * 100) / 100, K = h.muq.get(`${ratio}`) ?? muqovaKadr(D, ratio); h.muq.set(`${ratio}`, K);
      const W = fit.w * 3, H = fit.h * 3, url = this.ask(id, K, korinish(h.katta ? 'oq' : kind, h.katta, this.h.gs() ?? null), PX.muqova);
      return { svg: `<g font-family="Archivo, Arial, sans-serif">${aksoSurat(D, K, url, W, H, tr)}</g>`, vb: [0, 0, W, H], w: W, h: H, frame: false };
    }
    if (fit?.akso === 'sahifa') {
      if (y) return albomPage(yirikPage(D, y.K, y.N, this.ask(id, y.K, korinish(kind === 'yirik' ? 'oq' : kind, false, this.h.gs() ?? null), PX.yirik), tr));
      const K = kind === 'kontekst' ? atrofKadr(h.K) : h.K;
      return albomPage(aksoPage(D, kind, K, this.ask(id, K, korinish(kind, h.katta, this.h.gs() ?? null), PX.sahifa), this.belgi(kind, D, dm), tr));
    }
    // boshqa maketlar: yozuvsiz surat va shartli belgilar roʻyxati
    let K: AxoKadr;
    if (y) K = { ...y.K, h: y.K.w / ODDIY };
    else { h.oddiy ??= umumiyKadr(D, ODDIY); K = kind === 'kontekst' ? atrofKadr(h.oddiy) : h.oddiy; }
    const W = 320, H = W / ODDIY, url = this.ask(id, K, korinish(kind === 'yirik' ? 'oq' : kind, h.katta && !y, this.h.gs() ?? null), PX.oddiy), hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    return { svg: `<g font-family="Archivo, Arial, sans-serif">${aksoSurat(D, K, url, W, H, tr)}</g>`, vb: [0, 0, W, H], w: W, h: H, contain: true,
      legend: (this.belgi(kind, D, dm)?.rows ?? []).map(([q]) => ({ type: q.hatch ? 'hatch' : 'fill', fill: hex(q.color), label: q.label })) };
  }
  /** belgilar: rang — sahnadagi, son — loyihadagi binolar soni */
  private belgi(kind: Kind, D: AksoDoc, dm: { kept: number; gone: number } | null): AksoBelgi | null {
    const tr = this.h.tr, L = (rows: [LegendItem, string][]): [LegendItem, string][] => rows.map(([q, n]) => [{ ...q, label: tr(q.label) }, n]);
    if (kind === 'qavatlilik') {
      const n = new Map<number, number>(); for (const b of D.blds) { const c = floorClass(b.fl); n.set(c, (n.get(c) ?? 0) + 1); }
      const used = [...n.keys()].sort((a, b) => a - b), it = paintLegend('qavatlilik', D.blds.map(b => ({ floors: b.fl })), 0, 0);
      return { title: tr('Qavatlar soni'), rows: it.map((q, i) => [q, num(n.get(used[i]) ?? 0)]) };
    }
    if (kind === 'funksiya') {
      const n = new Map<string, number>(); for (const b of D.blds) n.set(b.use, (n.get(b.use) ?? 0) + 1);
      return { title: tr('Funksiya'), rows: L([...n].sort((a, b) => b[1] - a[1]).map(([u, k]) => [{ color: this.h.scene().useColor(u), label: useDef(u).name }, num(k)])) };
    }
    if (kind === 'demontaj' && dm) return { title: tr('Binolar'), rows: L(paintLegend('demontaj', D.blds.map(b => ({ floors: b.fl })), dm.kept, dm.gone).map(q => [q, num(q.label === 'Yangi' ? D.blds.length : q.label === 'Saqlanadi' ? dm.kept : dm.gone)])) };
    return null;
  }

  /* ---------- navbat ---------- */
  /** tayyor surat; navbatda boʻlsa — null; olinmagan boʻlsa — '' (kontur qoladi) */
  private ask(id: string, K: AxoKadr, ko: Korinish, W: number): string | null {
    const S = this.h.scene(), key = JSON.stringify([ko, W, [K.az, K.tilt, K.w, K.h, ...K.c].map(v => Math.round(v * 100) / 100), ko.o.ctx || ko.o.gone ? S.ctxSig : '']);
    const c = this.cache.get(key); if (c !== undefined) return c;
    const j = this.jobs.get(key); if (j) j.ids.add(id); else this.jobs.set(key, { key, ids: new Set([id]), K, ko, W, H: Math.round(W * K.h / K.w) });
    this.arm(120); return null;
  }
  private arm(ms: number): void { if (this.timer === undefined && this.open) this.timer = setTimeout(() => { this.timer = undefined; this.step(); }, ms); }
  /** navbatning bitta qadami; false — ish qolmadi */
  private step(): boolean {
    const S = this.h.scene(), now = Date.now();
    if (!S.longBusy) {
      if (!this.jobs.size) { this.fire(); return false; }
      // sahna boshqa ishga berilgan edi (oyna oʻlchami oʻzgarmoqda…) — biroz kutib, qaytadan
      if (this.yarim) { this.yarim = false; this.arm(400); return true; }
      S.startLong(S.drawingShotG(() => this.suratlar(), { labels: false, land: false }));
      this.fired ||= now;
    }
    const fin = S.stepLong(); this.yarim = !fin;
    if (fin && !this.jobs.size) { this.fire(); return false; }
    // uzoq navbatda tayyorlari 5 s da bir marta koʻrsatiladi (albomni qayta yigʻish ≈ 0,6 s — har suratda emas)
    if (this.done.size && now - this.fired > 5000) this.fire();
    this.arm(0); return true;
  }
  private fire(): void { this.fired = this.jobs.size ? Date.now() : 0; if (!this.done.size) return; const ids = [...this.done]; this.done.clear(); this.h.ready(ids); }
  private *suratlar(): Generator<void, void> {
    const S = this.h.scene(); let st = '';
    try {
      while (this.jobs.size) {
        const A = [...this.jobs.values()], sk = (q: Ish) => JSON.stringify(q.ko.st), q = A.find(x => sk(x) === st) ?? A[0];
        if (sk(q) !== st) { st = sk(q); S.setShotStyle(q.ko.st); yield; }
        // __maketMs — faqat sinov uchun (videokartasiz mashinada surat bitta oʻtishda olinadi); ilovada berilmaydi
        const site = this.hol?.D?.site ?? [], blds = this.hol?.D?.blds ?? [], sinov = (globalThis as { __maketMs?: number }).__maketMs;
        let url = '';
        try { url = yield* S.maketG(q.K, { W: q.W, H: q.H, site, ...q.ko.o, sunAz: quyoshAz(q.K, blds, this.hol?.D?.south), ...(sinov ? { ms: sinov, full: true } : {}) }); } catch (e) { console.warn('albom aksonometriyasi', [...q.ids], e); }
        // shu orada loyiha oʻzgargan boʻlsa, navbat tozalangan — eski surat saqlanmaydi (kaliti bir xil yangi ish qoʻyilgan boʻlsa ham: u qaytadan olinadi)
        if (this.jobs.get(q.key) === q) { this.jobs.delete(q.key); this.cache.set(q.key, url); q.ids.forEach(x => this.done.add(x)); }
        yield;
      }
    } finally { S.endShotStyle(this.h.look()); }
  }
  /** eksportdan oldin: qolgan suratlar tayyor boʻlguncha kutish (true — nimadir tayyorlandi) */
  async flush(): Promise<boolean> {
    const S = this.h.scene(); if (!this.jobs.size && !S.longBusy) return false;
    for (;;) { clearTimeout(this.timer); this.timer = undefined; if (!S.longBusy) this.yarim = false; if (!this.step()) break; clearTimeout(this.timer); this.timer = undefined; await new Promise(r => setTimeout(r)); if (!this.open) break; }
    return true;
  }
}
