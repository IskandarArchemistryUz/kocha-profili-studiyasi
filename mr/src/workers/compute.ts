/**
 * Hisob yadrosi mijozi: hujjatni workerga yuboradi va faqat eng soʻnggi natijani qaytaradi
 * (tez-tez oʻzgarishda eski natija yangisining ustiga yozilmaydi).
 */
import type { Project } from '../core/doc';
import type { Derived } from '../core/derive';
import { derive } from '../core/derive';
import { evaluateAll, type Result } from '../norms/rules';
import { seedSecPlans, type SecPlan } from '../core/apartments';
import { openPlanStore, planVer, type PlanStore } from './plankesh';
import workerUrl from './compute.worker.ts?worker&url';

export interface Computed { d: Derived; results: Result[] }

export class Compute {
  private w: Worker | null = null;
  private seq = 0;
  private wait = new Map<number, (c: Computed) => void>();
  /** 12.11: worker band boʻlsa — faqat eng oxirgi hujjat navbatda turadi (oraliq tahrirlar hisoblanmaydi).
   *  Avval har tahrir workerga yuborilardi va ketma-ket hisoblanardi: 26 ta tez tahrirda KPI va qoidalar ~40 s kechikardi. */
  private busy = false;
  private pending: { id: number; doc: Project } | null = null;
  /** 10.12: brauzer xotirasidagi rejalar (plankesh.ts) asosiy oqimga ham loyiha ochilishida oʻqiladi — worker natijasini kutmasdan:
   *  aks holda ochilgan zahoti «Fasad va tom» / «Kvartiralar» paneli rejani oʻzi hisoblab, oynani qotiradi. Oʻqilgan kalitlar workerga
   *  aytiladi (`have`) — u oʻsha rejalarni natija bilan qayta yubormaydi */
  private store: PlanStore<SecPlan | null> | null = null;
  /** kuzatuv (sinovlar): brauzer xotirasidan oʻqilgan rejalar soni */
  readonly stats = { stored: 0 };
  private pid: string | null = null;
  private preload(pid: string): void {
    const s = this.store; if (!s) return;
    void s.load(pid).then(list => { if (!list.length) return; seedSecPlans(list); this.stats.stored += list.length; this.w?.postMessage({ have: list.map(x => x[0]) }); }).catch(() => {});
  }
  private send(id: number, doc: Project): void {
    this.busy = true;
    if (doc.id !== this.pid) { this.pid = doc.id; this.preload(doc.id); }
    this.w!.postMessage({ id, doc });
  }
  private next(): void { this.busy = false; const p = this.pending; this.pending = null; if (p && this.wait.has(p.id)) this.send(p.id, p.doc); }
  constructor() {
    try {
      this.w = new Worker(workerUrl, { type: 'module' });
      { const ver = planVer(new URL(workerUrl, location.href).pathname); if (ver && typeof indexedDB !== 'undefined') { try { this.store = openPlanStore(ver); } catch { /* xotirasiz */ } } }
      this.w.onmessage = (e: MessageEvent<{ id?: number; d?: Derived; results?: Result[]; plans?: [string, SecPlan | null][]; error?: string }>) => {
        // 10.12: workerda hisoblangan seksiya rejalari — asosiy oqim keshiga (natija eskirgan boʻlsa ham: kalit mazmun boʻyicha, keyin kerak boʻladi)
        if (e.data.plans?.length) seedSecPlans(e.data.plans);
        // parallel hisob oraliq rejalari (id siz) — faqat keshga; navbat va natija kutuvchilar oʻzgarmaydi
        if (e.data.id === undefined) return;
        const f = this.wait.get(e.data.id); this.wait.delete(e.data.id);
        if (f && e.data.d) f({ d: e.data.d, results: e.data.results! });
        else if (e.data.error) console.error('Hisob xatosi:', e.data.error);
        this.next();
      };
      this.w.onerror = e => { console.error('Worker ishlamadi, asosiy oqimda hisoblanadi', e); this.w = null; this.busy = false; const p = this.pending; this.pending = null; const f = p && this.wait.get(p.id); if (p && f) { this.wait.delete(p.id); const d = derive(p.doc); f({ d, results: evaluateAll(d, p.doc) }); } };
    } catch { this.w = null; }
  }

  /** Natija faqat eng oxirgi soʻrov uchun keladi; oldingilari tashlab yuboriladi */
  run(doc: Project): Promise<Computed> {
    const id = ++this.seq;
    if (!this.w) { const d = derive(doc); return Promise.resolve({ d, results: evaluateAll(d, doc) }); }
    return new Promise(ok => {
      this.wait.forEach((_, k) => { if (k < id) this.wait.delete(k); });
      this.wait.set(id, ok);
      if (this.busy) this.pending = { id, doc }; else this.send(id, doc);
    });
  }
}
