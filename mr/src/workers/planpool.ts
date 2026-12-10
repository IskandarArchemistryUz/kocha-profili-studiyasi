/**
 * 10.12 (egasi: «yana qanday yengillashtirsak boʻladi?»): sovuq hisob parallel. Loyiha birinchi marta ochilganda (yoki reja sozlamasi oʻzgarib,
 * hamma seksiya qayta rejalanganda) hisob workeri seksiyalarni bitta-bitta rejalardi: 183 binoda 2 oʻtish × 179 seksiya ≈ 11 s (egasi kompyuteri).
 * Seksiya rejasi faqat oʻz binosi, qoʻshnilari va sozlamalardan kelib chiqadi (binoma-bino kesh kaliti shu) — demak seksiyalarni alohida oqimlarda
 * hisoblash mumkin. Hovuz: bir nechta yordamchi oqim (plan.worker), umumiy navbat — boʻshagan oqim keyingi boʻlakni oladi (seksiyalar narxi har
 * xil, oldindan teng boʻlib boʻlmaydi). Natija kelishi bilan egasiga beriladi (`onPlans`) — u keshga yozadi va asosiy oynaga uzatadi.
 * Xato (oqim ochilmadi, fayl topilmadi, hisob yiqildi) — `run` false qaytaradi va hovuz oʻchadi: chaqiruvchi eski yoʻl bilan oʻzi hisoblaydi.
 */
import type { PlanDoc, SecPlan } from '../core/apartments';

export type PlanEntry = [string, SecPlan | null];
/** Worker ning kerakli qismi (sinovda soxta oqim beriladi) */
export interface PoolWorker {
  postMessage(m: unknown): void; terminate(): void;
  onmessage: ((e: { data: { id?: number; plans?: PlanEntry[]; error?: string } }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}
/** ishlatilmay turgan hovuz shuncha vaqtdan keyin yopiladi (har oqim — alohida xotira) */
const IDLE_MS = 20_000;

/** oqimlar soni: bitta yadro asosiy oynaga qoladi; 3 tadan kam boʻlsa hovuz foyda bermaydi (0) */
export function poolSize(cores: number | undefined, max = 6): number {
  const n = Math.min(max, Math.floor((cores || 0) - 1));
  return n >= 2 ? n : 0;
}

export class PlanPool {
  private ws: PoolWorker[] = [];
  private dead = false;
  private idle: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  constructor(private make: () => PoolWorker, private size: number, private onPlans: (list: PlanEntry[]) => void) {}
  get ok(): boolean { return !this.dead && this.size >= 2; }
  /** `idxs` seksiyalarni (missingSecs natijasi) `mix` bilan parallel rejalaydi. true — hammasi `onPlans` ga berildi */
  run(doc: PlanDoc, mix: number[], idxs: number[]): Promise<boolean> {
    if (!this.ok || !idxs.length) return Promise.resolve(false);
    if (this.idle) { clearTimeout(this.idle); this.idle = null; }
    return new Promise<boolean>(done => {
      let ws: PoolWorker[];
      try { while (this.ws.length < Math.min(this.size, idxs.length)) this.ws.push(this.make()); ws = this.ws.slice(0, Math.min(this.size, idxs.length)); }
      catch { this.kill(); done(false); return; }
      // boʻlak: oqimlar soniga nisbatan mayda (teng yuk), lekin xabar soni ham cheksiz emas
      const step = Math.max(1, Math.min(4, Math.floor(idxs.length / (ws.length * 8))));
      let at = 0, open = 0, ended = false;
      const end = (ok: boolean): void => {
        if (ended) return; ended = true;
        for (const w of ws) { w.onmessage = null; w.onerror = null; }
        if (ok) this.idle = setTimeout(() => this.close(), IDLE_MS); else this.kill();
        done(ok);
      };
      const feed = (w: PoolWorker): void => {
        if (at >= idxs.length) { if (!open) end(true); return; }
        const part = idxs.slice(at, at + step); at += part.length; open++;
        w.postMessage({ id: ++this.seq, idxs: part });
      };
      for (const w of ws) {
        w.onerror = () => end(false);
        w.onmessage = e => {
          if (ended) return;
          if (e.data.error || !e.data.plans) { end(false); return; }
          open--;
          try { this.onPlans(e.data.plans); } catch { end(false); return; }
          feed(w);
        };
        try { w.postMessage({ doc, mix }); } catch { end(false); return; }
      }
      for (const w of ws) { if (ended) break; feed(w); }
    });
  }
  private close(): void { for (const w of this.ws) { try { w.terminate(); } catch { /* yopilgan */ } } this.ws = []; this.idle = null; }
  /** xatodan keyin: hovuz qayta ishlatilmaydi */
  private kill(): void { this.dead = true; if (this.idle) clearTimeout(this.idle); this.close(); }
  dispose(): void { if (this.idle) clearTimeout(this.idle); this.close(); }
}
