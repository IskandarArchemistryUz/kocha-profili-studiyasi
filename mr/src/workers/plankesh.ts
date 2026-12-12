/**
 * Kvartira rejalari — brauzer xotirasida (IndexedDB) saqlanadigan kesh (10.12.2026).
 *
 * Katta loyihada reja birinchi marta 20–30 s hisoblanadi. Hisob workeri natijalarni shu yerga yozadi; loyiha qayta ochilganda (sahifa yangilansa,
 * brauzer yopilib ochilsa) oʻsha rejalar oʻqiladi va hisob takrorlanmaydi.
 *
 *  - `plans`: [loyiha id, kalit] → bitta bino rejasi (kalit — core/apartments SEC_CACHE dagi mazmun imzosi). Loyihaning hamma yozuvi bitta
 *    oraliq soʻrovi bilan oʻqiladi; har yozishdan keyin loyihada faqat oxirgi hisobda ishlatilgan rejalar qoladi;
 *  - `proj`:  loyiha id → { versiya, vaqt, yozuvlar soni }.
 *
 * Versiya — hisob kodi imzosi: kod oʻzgarsa eski yozuvlar oʻqilmaydi (eskirgan reja hech qachon qaytmaydi) va keyingi yozishda oʻchiriladi.
 * Hamma xato chaqiruvchida jim yutiladi: xotira yoʻq yoki toʻla boʻlsa — kesh shunchaki ishlamaydi.
 */
const DB = 'mr-reja-kesh';
/** saqlanadigan loyihalar soni va jami yozuvlar chegarasi (183 binoli loyiha ≈ 360 yozuv) */
const MAX_PROJ = 8, MAX_KEYS = 3000;

/** Versiya — worker faylining yigʻma imzosi (…/compute.worker-XXXXXXXX.js): hisob kodi oʻzgarsa imzo ham oʻzgaradi. Imzo yoʻq (dev rejimi) —
 *  boʻsh satr: xotira ishlatilmaydi. Worker (self.location) va asosiy oqim (worker manzili) bir xil faylga qaraydi */
export function planVer(path: string): string { return /-([\w-]{8,})\.js$/.exec(path)?.[1] ?? ''; }

interface Manifest { ver: string; t: number; n: number }
export interface PlanStore<T> {
  /** loyihaning oxirgi hisobida ishlatilgan rejalar (yoʻq yoki versiya boshqa — boʻsh) */
  load(pid: string): Promise<[string, T][]>;
  /** loyihaning joriy kalitlari: yoʻqlari `peek` dan olinib yoziladi, ortiqchalari oʻchiriladi */
  save(pid: string, used: string[], peek: (keys: string[]) => [string, T][]): Promise<void>;
  /** eng eski loyihalar va boshqa versiya yozuvlarini oʻchirish */
  gc(): Promise<void>;
}

const req = <R>(r: IDBRequest<R>): Promise<R> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (tx: IDBTransaction): Promise<void> => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });

export function openPlanStore<T>(ver: string, idb: IDBFactory = indexedDB, KR: typeof IDBKeyRange = IDBKeyRange): PlanStore<T> {
  // baza darhol ochiladi (ilova yuklanayotganda) — loyiha ochilganda oʻqish bitta soʻrov boʻlib qoladi
  const dbp: Promise<IDBDatabase> = (() => {
    const r = idb.open(DB, 2);
    r.onupgradeneeded = () => { const d = r.result; for (const n of Array.from(d.objectStoreNames)) d.deleteObjectStore(n); d.createObjectStore('plans'); d.createObjectStore('proj'); };
    return req(r);
  })();
  dbp.catch(() => {});
  /** loyihaning hamma yozuvi: [pid] ≤ kalit ≤ [pid, []] (massiv har qanday satrdan katta) */
  const range = (pid: string): IDBKeyRange => KR.bound([pid], [pid, []]);
  return {
    async load(pid) {
      const tx = (await dbp).transaction(['plans', 'proj'], 'readonly'), plans = tx.objectStore('plans'), R = range(pid);
      const [m, keys, vals] = await Promise.all([req<Manifest | undefined>(tx.objectStore('proj').get(pid)), req(plans.getAllKeys(R)), req<{ v: T }[]>(plans.getAll(R))]);
      if (!m || m.ver !== ver) return [];
      return keys.map((k, i) => [(k as [string, string])[1], vals[i].v]);
    },
    async save(pid, used, peek) {
      const tx = (await dbp).transaction(['plans', 'proj'], 'readwrite'), plans = tx.objectStore('plans'), proj = tx.objectStore('proj'), R = range(pid);
      const [m, keys] = await Promise.all([req<Manifest | undefined>(proj.get(pid)), req(plans.getAllKeys(R))]);
      const have = new Set<string>(), want = new Set(used);
      if (m && m.ver !== ver) plans.delete(R);   // boshqa versiya yozuvlari — hammasi
      else for (const k of keys) { const s = (k as [string, string])[1]; if (want.has(s)) have.add(s); else plans.delete(k); }
      for (const [k, v] of peek(used.filter(k => !have.has(k)))) plans.put({ v }, [pid, k]);
      proj.put({ ver, t: Date.now(), n: used.length } satisfies Manifest, pid);
      await done(tx);
    },
    async gc() {
      const tx = (await dbp).transaction(['plans', 'proj'], 'readwrite'), plans = tx.objectStore('plans'), proj = tx.objectStore('proj');
      const [ids, ms] = await Promise.all([req(proj.getAllKeys()), req<Manifest[]>(proj.getAll())]);
      let n = 0, total = 0;
      for (const { m, id } of ms.map((m, i) => ({ m, id: ids[i] as string })).sort((a, b) => b.m.t - a.m.t)) {
        if (m.ver === ver && (n === 0 || (n < MAX_PROJ && total + m.n <= MAX_KEYS))) { n++; total += m.n; }
        else { proj.delete(id); plans.delete(range(id)); }
      }
      await done(tx);
    },
  };
}
