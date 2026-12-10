/// <reference lib="webworker" />
/** Hisob yadrosi — asosiy oqimdan tashqarida. Keyingi bosqichlarda generator, insolyatsiya va shamol shu yerga qoʻshiladi. */
import { derive } from '../core/derive';
import { evaluateAll } from '../norms/rules';
import { aptCache, peekSecPlans, seedSecPlans, type SecPlan } from '../core/apartments';
import { openPlanStore, planVer } from './plankesh';
import type { Project } from '../core/doc';

type Plan = SecPlan | null;
// 10.12: shu hisobda ishlatilgan seksiya rejalari asosiy oqimga ham beriladi — panel (Fasad, Kvartiralar) oʻsha rejani qayta hisoblamaydi
aptCache.collect = true;
/** asosiy oqimda bor kalitlar: oldin yuborilgan yoki u brauzer xotirasidan oʻzi oʻqigan (`have`) — qayta yuborilmaydi */
const sent = new Set<string>();

/* ---- 10.12: rejalar brauzer xotirasida (plankesh.ts) — loyiha qayta ochilganda hisob takrorlanmaydi ---- */
const ver = (() => { try { return planVer(self.location.pathname); } catch { return ''; } })();
// xotira yopiq boʻlsa (maxfiy rejim, cheklangan muhit) `open` xato tashlashi mumkin — worker yiqilmasin, kesh shunchaki ishlamaydi
const store = (() => { try { return ver && typeof indexedDB !== 'undefined' ? openPlanStore<Plan>(ver) : null; } catch { return null; } })();
let pid: string | null = null;
let pend: { pid: string; used: string[] } | null = null, saveT = 0, gcDone = false;
const flush = (): void => {
  const p = pend; pend = null; clearTimeout(saveT); if (!p || !store) return;
  void store.save(p.pid, p.used, peekSecPlans).then(() => { if (!gcDone) { gcDone = true; setTimeout(() => void store.gc().catch(() => {}), 15_000); } }).catch(() => {});
};
/** yozish — oxirgi hisobdan 2 s keyin (ketma-ket tahrirlarda bitta yozuv) */
const queueSave = (id: string, used: string[]): void => {
  if (pend && pend.pid !== id) flush();
  pend = { pid: id, used }; clearTimeout(saveT); saveT = setTimeout(flush, 2000) as unknown as number;
};

self.onmessage = async (e: MessageEvent<{ id?: number; doc?: Project; have?: string[] }>) => {
  const { id, doc, have } = e.data;
  if (have) for (const k of have) sent.add(k);
  if (id === undefined || !doc) return;
  try {
    // loyihaning birinchi hisobi: saqlangan rejalar keshga (asosiy oqim bir vaqtda bitta hisob soʻraydi — navbat buzilmaydi)
    if (store && doc.id !== pid) { pid = doc.id; try { seedSecPlans(await store.load(doc.id)); } catch { /* xotira yoʻq — oddiy hisob */ } }
    const d = derive(doc), results = evaluateAll(d, doc);
    const used = [...aptCache.used]; aptCache.used.clear(); aptCache.fresh = [];
    if (sent.size > 6000) sent.clear();
    const plans = peekSecPlans(used.filter(k => !sent.has(k))); for (const [k] of plans) sent.add(k);
    (self as unknown as Worker).postMessage({ id, d, results, plans });
    if (store && used.length) queueSave(doc.id, used);
  } catch (err) { (self as unknown as Worker).postMessage({ id, error: String(err) }); }
};
