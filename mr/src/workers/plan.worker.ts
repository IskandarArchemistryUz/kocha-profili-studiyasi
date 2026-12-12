/// <reference lib="webworker" />
/** Seksiya rejalari — yordamchi oqim (planpool.ts): hisob workeri bergan seksiyalarni rejalab, [kalit, reja] qaytaradi. Oʻzida kesh saqlamaydi */
import { planSecs, type PlanDoc } from '../core/apartments';

let job: { doc: PlanDoc; mix: number[] } | null = null;
self.onmessage = (e: MessageEvent<{ doc?: PlanDoc; mix?: number[]; id?: number; idxs?: number[] }>) => {
  const m = e.data;
  if (m.doc && m.mix) job = { doc: m.doc, mix: m.mix };
  if (m.id === undefined || !m.idxs) return;
  try {
    if (!job) throw new Error('hujjat berilmagan');
    (self as unknown as Worker).postMessage({ id: m.id, plans: planSecs(job.doc, job.mix, m.idxs) });
  } catch (err) { (self as unknown as Worker).postMessage({ id: m.id, error: String(err) }); }
};
