/** «Taxminiy qulash» belgisi — haqiqiy qulashni brauzer oʻzi yopgan tabdan ajratish.
 *
 *  Eski usul: sahifa ochilganda sessionStorage ga belgi, `pagehide` da olinadi; keyingi ochilishda belgi tursa — qulash.
 *  Yolgʻon signallar: (1) mobil brauzer / Telegram WebView fondagi tabni `pagehide` siz oʻldiradi,
 *  (2) Chrome xotira tejash uchun tabni tushiradi (`document.wasDiscarded`), (3) «Tabni nusxalash» sessionStorage ni
 *  nusxalaydi — tirik tab «qulagan» boʻlib chiqadi, (4) bfcache dan qaytganda belgi qayta qoʻyilmasdi.
 *
 *  Yangi belgi: { id, v: koʻrinish, h: heap MB, t: ochilgan vaqt, b: oxirgi signal }.
 *  Natija: err/crash — tab koʻrinib turganda oʻchgan; err/bg-kill — fonda yoki brauzer tushirgan (qulash emas). */

export type Mark = { id: string; v: 'visible' | 'hidden'; h: number; t: number; b: number };

export function parseMark(s: string | null): Mark | null {
  if (!s) return null;
  if (s === '1') return { id: '', v: 'visible', h: 0, t: 0, b: 0 };   // eski format
  try {
    const m = JSON.parse(s) as Partial<Mark>;
    return { id: String(m.id ?? ''), v: m.v === 'hidden' ? 'hidden' : 'visible', h: Number(m.h) || 0, t: Number(m.t) || 0, b: Number(m.b) || 0 };
  } catch { return null; }
}

export function classify(prev: Mark | null, discarded: boolean): 'err/crash' | 'err/bg-kill' | null {
  if (!prev) return null;
  if (discarded || prev.v === 'hidden') return 'err/bg-kill';
  return 'err/crash';
}

const dev = (w: number) => (w < 768 ? 'telefon' : w < 1280 ? 'planshet' : 'desktop');
const upB = (ms: number) => { const m = ms / 60000; return m < 1 ? '< 1 daq' : m < 10 ? '1–10 daq' : m < 60 ? '10–60 daq' : '> 1 soat'; };
const heapB = (mb: number) => (mb > 0 ? `${Math.max(250, Math.ceil(mb / 250) * 250)} MB gacha` : 'xotira ?');

/** Panel matni — guruhlash uchun qoʻpol oraliqlar (aniq son har qatorni alohida qilib yuboradi) */
export function bucket(prev: Mark, w: number, devMem?: number): string {
  const parts = [heapB(prev.h)];
  if (devMem) parts.push(`qurilma ${devMem} GB`);
  parts.push(dev(w));
  if (prev.t && prev.b >= prev.t) parts.push(upB(prev.b - prev.t));
  return parts.join(' · ');
}

const heapMB = (): number => {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1048576) : 0;
};

/** Belgini qoʻyadi va yangilab turadi; oldingi seans belgisi qolgan boʻlsa — `report(nom, matn)`.
 *  Nusxa tab: oldingi belgi egasi hali tirik boʻlsa (BroadcastChannel orqali javob beradi) — hech narsa yozilmaydi. */
export function watchCrash(svc: string, report: (n: string, m: string) => void): void {
  const k = 'ax-live-' + svc;
  const prev = parseMark(sessionStorage.getItem(k));
  const discarded = !!(document as unknown as { wasDiscarded?: boolean }).wasDiscarded;
  const me: Mark = { id: Math.random().toString(36).slice(2, 10), v: document.visibilityState === 'hidden' ? 'hidden' : 'visible', h: heapMB(), t: Date.now(), b: Date.now() };
  let live = true;
  const save = () => { if (!live) return; me.v = document.visibilityState === 'hidden' ? 'hidden' : 'visible'; me.h = heapMB() || me.h; me.b = Date.now(); try { sessionStorage.setItem(k, JSON.stringify(me)); } catch { /* */ } };
  save();
  setInterval(save, 15000);
  document.addEventListener('visibilitychange', save);
  addEventListener('pagehide', () => { live = false; try { sessionStorage.removeItem(k); } catch { /* */ } });
  addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) { live = true; save(); } });   // bfcache dan qaytdi

  let bc: BroadcastChannel | null = null;
  try { bc = new BroadcastChannel('ax-live'); } catch { /* eski brauzer */ }
  if (bc) bc.onmessage = (e) => { const d = e.data as { ping?: string; pong?: string }; if (d?.ping && d.ping === me.id) bc!.postMessage({ pong: me.id }); };

  const name = classify(prev, discarded);
  if (!name || !prev) return;
  const fire = () => report(name, bucket(prev, innerWidth, (navigator as unknown as { deviceMemory?: number }).deviceMemory));
  if (!bc || !prev.id) { fire(); return; }
  let alive = false;
  const on = (e: MessageEvent) => { if ((e.data as { pong?: string })?.pong === prev.id) alive = true; };
  bc.addEventListener('message', on);
  bc.postMessage({ ping: prev.id });
  setTimeout(() => { bc!.removeEventListener('message', on); if (!alive) fire(); }, 500);
}
