/// <reference lib="webworker" />
/** Yillik oʻrtacha shamol maydoni (zich oqim) — asosiy oqimdan tashqarida: sekin videokartada ham kadrlar orasida navbat kutmaydi */
import { annualGrid, type RoseIn } from './windann';
import type { XY } from './windflow';

self.onmessage = (e: MessageEvent<{ id: number; blds: XY[][]; w: RoseIn; R: number; n: number; hts?: number[] }>) => {
  const d = e.data, out = annualGrid(d.blds, d.w, d.R, d.n, d.hts);
  (self as unknown as Worker).postMessage({ id: d.id, out }, [out.buffer]);
};
