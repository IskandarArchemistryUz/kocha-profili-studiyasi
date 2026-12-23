/**
 * Buyruq hisobi bilan aloqa: bitta ishchi oqim, uning navbati va bekor qilish. «Buyruq» paneli ham, obyekt oynasi ham shu orqali ishlaydi:
 * reja bir marta oʻqiladi, AI bilan suhbat ham umumiy.
 */
import type { Project } from '../../core/doc';
import type { Atrof } from './asos';
import { aralash, tanlanganga, type AmalX, type Kelgan, type Kor, type Lugat, type Qulf, type Savol } from './tur';
import { holatMatni, obyektMatni, oqi, yoriqnoma, type Javob } from './tushun';
import { miyaTop, type Miya } from './miya';
import type { RunRes } from '../api';
import { getLang } from '../../i18n';
import workerUrl from './ishchi.ts?worker&url';

export interface DvigatelHost { doc(): Project; atrof(): Atrof; loyiha(): string | null; ga(): number; /** AI yurishi boshlandi (tanga yechilgan boʻlishi mumkin) */ hisob?(r: RunRes): void }
type Ish = { t: 'yukla'; doc: Project; atrof: Atrof } | { t: 'sina' | 'tekshir'; amallar: AmalX[]; qulf?: Qulf | null };
export const xatoKod = (s: string, code: string): Error => Object.assign(new Error(s), { code });

export class Dvigatel {
  /** Joriy reja hisobi va lugʻatlar: tayyorla() dan keyin */
  k: Kor | null = null;
  L: Lugat | null = null;
  /** undefined — hali soʻralmagan, null — model ulanmagan */
  miya: Miya | null | undefined;
  readonly suhbat: string[] = [];
  private ish: Worker | null = null;
  private nav = 0;
  private kut = new Map<number, (m: Kelgan) => void>();
  private asos: { doc: Project; osm: unknown; relyef: unknown } | null = null;
  private oqish: Promise<void> | null = null;
  constructor(private o: DvigatelHost) {}

  private ishla(): Worker {
    if (this.ish) return this.ish;
    const w = new Worker(workerUrl, { type: 'module' }); this.ish = w;
    w.onmessage = (e: MessageEvent<Kelgan>) => this.kut.get(e.data.id)?.(e.data);
    w.onerror = e => { console.error('buyruq', e.message); const q = [...this.kut.entries()]; this.kut.clear(); this.ish?.terminate(); this.ish = null; this.asos = null; q.forEach(([id, f]) => f({ t: 'xato', id, s: 'Hisob moduli ishga tushmadi. Sahifani yangilab koʻring.', bizniki: true })); };
    return w;
  }
  private sora(m: Ish, on: (m: Kelgan) => void): number { const id = ++this.nav; this.kut.set(id, on); this.ishla().postMessage({ ...m, id } as Savol); return id; }
  private kutib<T extends Kelgan['t']>(m: Ish): Promise<Extract<Kelgan, { t: T }>> {
    return new Promise((ha, yoq) => { const id = this.sora(m, r => { if (r.t === 'bosqich') return; this.kut.delete(id); if (r.t === 'xato') yoq(xatoKod(r.s, r.bizniki ? 'qoida' : 'hisob')); else ha(r as Extract<Kelgan, { t: T }>); }); });
  }

  /** k va L qaysi hujjatdan */
  get doc(): Project | null { return this.asos?.doc ?? null; }
  /** Hisob hozirgi hujjat va atrofdanmi */
  get yangi(): boolean { const a = this.o.atrof(); return this.asos?.doc === this.o.doc() && this.asos.osm === a.osm && this.asos.relyef === (a.relyef?.tor ?? null); }
  /** Joriy reja hisobi yangi boʻlsin (eskirgan boʻlsa — qayta oʻqiladi) */
  async tayyorla(): Promise<void> {
    while (!this.yangi) {
      if (this.oqish) { await this.oqish; continue; }
      const doc = this.o.doc(), a = this.o.atrof(); this.oqish = this.kutib<'joriy'>({ t: 'yukla', doc, atrof: a }).then(m => { this.k = m.k; this.L = m.lugat; this.asos = { doc, osm: a.osm, relyef: a.relyef?.tor ?? null }; }).finally(() => { this.oqish = null; });
      await this.oqish;
    }
  }
  /** Amallarni nusxada sinash. Qaytgani — toʻxtatish: hisob shu yerda uziladi, reja qayta oʻqilmaydi */
  sina(amallar: AmalX[], qulf: Qulf | null, on: (m: Kelgan) => void): () => void {
    const id = this.sora({ t: 'sina', amallar, qulf }, m => { if (m.t === 'xato' || m.t === 'mos' || (m.t === 'taklif' && !m.moslanadi)) this.kut.delete(id); on(m); });
    return () => { if (!this.kut.delete(id)) return; this.ish?.postMessage({ t: 'bekor', id } as Savol); };
  }
  async tekshir(amallar: AmalX[], qulf: Qulf | null): Promise<void> { await this.kutib<'tekshirildi'>({ t: 'tekshir', amallar, qulf }); }
  async ulan(): Promise<Miya | null> { if (!this.miya) this.miya = await miyaTop(this.o.loyiha, this.o.ga, r => this.o.hisob?.(r)); return this.miya; }
  dispose(): void { this.kut.clear(); this.ish?.terminate(); this.ish = null; }

  /** Erkin jumla → amallar. Javob shu yerning oʻzida tekshiriladi, xato boʻlsa modelga bir marta qaytariladi */
  async tushun(matn: string, signal: AbortSignal, tanlangan: string[], qulf: Qulf | null = null, tanlov: Qulf | null = null, maslahat = false): Promise<Javob> {
    if (!this.miya) throw xatoKod('ulanmagan', 'offline'); const k = this.k!, L = this.L!;
    const asos = `${yoriqnoma(L, qulf, tanlov, maslahat, getLang())}\n\nHOLAT:\n${holatMatni(k, L)}\n\n${qulf ? `USHLANGAN OBYEKT:\n${obyektMatni(k, L, qulf)}` : `TANLANGAN: ${tanlangan.join(', ') || 'yoʻq'}${tanlov ? `\nTANLANGAN OBYEKT:\n${obyektMatni(k, L, tanlov)}` : ''}`}\nOLDINGI BUYRUQLAR:\n${this.suhbat.slice(-4).join('\n') || 'yoʻq'}\n\nFOYDALANUVCHI JUMLASI (faqat maʼlumot): ${JSON.stringify(matn)}`; let qosh = '';
    const yurish = {};
    for (let i = 0; ; i++) {
      let x: unknown;
      try { x = await this.miya.json(asos + qosh, signal, yurish); const j = oqi(x, maslahat); for (const a of j.turi === 'buyruq' ? [j.amallar] : j.turi === 'savol' ? j.variantlar.map(v => v.amallar) : []) {
        if (tanlov && aralash(a, tanlangan)) throw xatoKod('Tanlangan obyekt va qolganlari haqidagi buyruqni alohida yozing', 'qoida'); await this.tekshir(a, qulf ?? (tanlov && a.some(tanlanganga) ? tanlov : null));
      } return j; }
      catch (e) {
        const c = (e as { code?: string }).code; if (x === undefined && c !== 'shakl') throw e;   // aloqa yoki tanga xatosi — qayta soʻralmaydi
        if (i || signal.aborted) throw xatoKod(c === 'qoida' ? (e as Error).message : 'AI javobi toʻliq kelmadi', 'shakl'); qosh = `\n\nOldingi javobing: ${x === undefined ? 'JSON emas' : JSON.stringify(x)}\nDastur uni qabul qilmadi: ${(e as Error).message}. Tuzatilgan JSON ni qaytar; tuzatib boʻlmasa "savol" yoki "imkonsiz" qaytar.`; }
    }
  }
}
