/// <reference lib="webworker" />
/** Hisob yadrosi — asosiy oqimdan tashqarida. Keyingi bosqichlarda generator, insolyatsiya va shamol shu yerga qoʻshiladi. */
import { derive } from '../core/derive';
import { evaluateAll } from '../norms/rules';
import { aptCache } from '../core/apartments';
import type { Project } from '../core/doc';

// 10.12: shu hisobda yangi hisoblangan seksiya rejalari asosiy oqimga ham beriladi — panel (Fasad, Kvartiralar) oʻsha rejani qayta hisoblamaydi
aptCache.collect = true;
self.onmessage = (e: MessageEvent<{ id: number; doc: Project }>) => {
  const { id, doc } = e.data;
  try { const d = derive(doc), results = evaluateAll(d, doc), plans = aptCache.fresh; aptCache.fresh = []; (self as unknown as Worker).postMessage({ id, d, results, plans }); }
  catch (err) { (self as unknown as Worker).postMessage({ id, error: String(err) }); }
};
