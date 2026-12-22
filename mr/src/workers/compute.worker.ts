/// <reference lib="webworker" />
/** Hisob yadrosi — asosiy oqimdan tashqarida. Keyingi bosqichlarda generator, insolyatsiya va shamol shu yerga qoʻshiladi. */
import { derive } from '../core/derive';
import { evaluateAll } from '../norms/rules';
import { aptCache, missingSecs, peekSecPlans, planApartmentsAsync, seedSecPlans, type SecPlan } from '../core/apartments';
import { openPlanStore, planVer } from './plankesh';
import { PlanPool, poolSize, type PoolWorker } from './planpool';
import type { Project } from '../core/doc';
import { setUserProfiles } from '../core/profiles';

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

/* ---- 10.12: sovuq hisob parallel (planpool.ts) — keshda yoʻq seksiyalar koʻp boʻlsa, yordamchi oqimlarga boʻlinadi ---- */
/** shundan kam seksiya — oʻzi hisoblaydi: oddiy tahrir 1–3 seksiya; kichik loyihada (10–30 seksiya, ~1 s) oqimlarni ochish va isitish
 *  hisobning oʻzidan qimmat (bulutdagi sinovda natija 2 s kechikdi) */
const POOL_MIN = 40;
/** yordamchi oqimlardan kelgan rejalar: keshga va darhol asosiy oynaga (u ham keshiga yozadi — panel kutmasdan ochilsa, qolganinigina hisoblaydi) */
const onPlans = (list: [string, Plan][]): void => {
  seedSecPlans(list);
  const fresh = list.filter(x => !sent.has(x[0])); if (!fresh.length) return;
  for (const [k] of fresh) sent.add(k);
  (self as unknown as Worker).postMessage({ plans: fresh });
};
const pool = (() => {
  try {
    const n = typeof Worker === 'undefined' ? 0 : poolSize(self.navigator?.hardwareConcurrency);
    return n ? new PlanPool(() => new Worker(new URL('./plan.worker.ts', import.meta.url), { type: 'module' }) as unknown as PoolWorker, n, onPlans) : null;
  } catch { return null; }
})();
/** har oʻtishdan oldin: yoʻq seksiyalar hovuzda; hovuz yoʻq yoki yiqilgan boʻlsa — hech narsa (oʻtish oʻzi hisoblaydi) */
const warm = async (doc: Project, mix: number[]): Promise<void> => {
  if (!pool?.ok) return;
  const miss = missingSecs(doc, mix); if (miss.length < POOL_MIN) return;
  await pool.run({ origin: doc.origin, settings: doc.settings, buildings: doc.buildings, site: doc.site, nbrs: doc.nbrs }, mix, miss);
};

self.onmessage = async (e: MessageEvent<{ id?: number; doc?: Project; have?: string[] }>) => {
  const { id, doc, have } = e.data;
  if (have) for (const k of have) sent.add(k);
  if (id === undefined || !doc) return;
  // 21.12: worker — alohida xotira, foydalanuvchi koʻcha profillari bu yerga oʻzi kelmaydi; berilmasa har shunday koʻcha sukutdagi 15 m boʻlardi
  setUserProfiles(doc.profiles);
  try {
    // loyihaning birinchi hisobi: saqlangan rejalar keshga (asosiy oqim bir vaqtda bitta hisob soʻraydi — navbat buzilmaydi)
    if (store && doc.id !== pid) { pid = doc.id; try { seedSecPlans(await store.load(doc.id)); } catch { /* xotira yoʻq — oddiy hisob */ } }
    if (pool?.ok) await planApartmentsAsync(doc, mix => warm(doc, mix));
    setUserProfiles(doc.profiles);   // kutish paytida boshqa soʻrov almashtirgan boʻlishi mumkin
    const d = derive(doc), results = evaluateAll(d, doc);
    const used = [...aptCache.used]; aptCache.used.clear(); aptCache.fresh = [];
    if (sent.size > 6000) sent.clear();
    const plans = peekSecPlans(used.filter(k => !sent.has(k))); for (const [k] of plans) sent.add(k);
    (self as unknown as Worker).postMessage({ id, d, results, plans });
    if (store && used.length) queueSave(doc.id, used);
  } catch (err) { (self as unknown as Worker).postMessage({ id, error: String(err) }); }
};
