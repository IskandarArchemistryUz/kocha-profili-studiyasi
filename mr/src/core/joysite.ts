/**
 * 05.12 (sinov 11): Joyshunosda chizilgan uchastka Master rejaga oʻtmasdi (Joyshunosda «Master rejadan» bor, teskarisi yoʻq).
 * Joyshunos (loyiha ichida, ?p=) «Master rejaga» bosadi → navbat (localStorage, loyiha boʻyicha); Master reja shu loyihani
 * ochganda navbatni oladi va uchastka sifatida qoʻllaydi (tarix bilan — bekor qilish mumkin).
 */
export type LL = [number, number];
const key = (pid: string) => `joy-site@${pid}`;

export function queueSite(pid: string, ring: LL[], store: Pick<Storage, 'setItem'> = localStorage): boolean {
  if (ring.length < 3) return false;
  try { store.setItem(key(pid), JSON.stringify({ ring: ring.map(p => [p[0], p[1]]), at: Date.now() })); return true; } catch { return false; }
}
/** Master reja: navbatni olib, tozalaydi */
export function takeSite(pid: string, store: Pick<Storage, 'getItem' | 'removeItem'> = localStorage): LL[] | null {
  try {
    const o = JSON.parse(store.getItem(key(pid)) || 'null') as { ring?: unknown } | null; store.removeItem(key(pid));
    const r = Array.isArray(o?.ring) ? (o!.ring as unknown[]).filter((p): p is LL => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])) : [];
    return r.length >= 3 ? r.map(p => [p[0], p[1]] as LL) : null;
  } catch { return null; }
}
