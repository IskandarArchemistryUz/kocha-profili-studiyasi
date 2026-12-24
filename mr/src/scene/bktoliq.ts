/**
 * Binokorda tahrirlangan binoning toʻliq koʻrinishi (24.12.2026): fasad boʻrtmasi, rom va hoshiyalar, balkon toʻsigʻi, har joyning oʻz qoplama rangi, tomning haqiqiy shakli.
 * Toʻliq loyiha (`bk.<bino loyihasi>@<loyiha>`, ui/binokorga.ts) alohida oqimda Binokorning oʻz modullari bilan uchburchaklarga aylantiriladi (public/binokor/ishchi.js, toliq.js).
 * Tayyor boʻlguncha, loyiha bu qurilmada boʻlmasa, boshqa nusxasi tursa yoki juda ogʻir boʻlsa — yengil shakl (core/bkshakl.ts) chiziladi.
 */
import * as THREE from 'three';

/** t — turi: d — devor va tom, m — metall, s — oyna, o — shaffof, t — teshikli panel, y — koʻkat. Nuqtalar Binokor oʻqlarida, [x, balandlik, y] m */
export interface ToliqQism { t: 'd' | 'm' | 's' | 'o' | 't' | 'y'; c: number; g: THREE.BufferGeometry }
export interface Toliq { L: ToliqQism[]; /** uchburchaklar soni */ n: number }
interface Javob { k: string; iz: string; G: { t: ToliqQism['t']; c: string; P: Float32Array; N: Float32Array; K?: Uint8Array }[] | null }

/** bitta binoda koʻpi bilan shuncha uchburchak; undan ogʻiri yengil shaklda qoladi */
const CHEK = 150_000;
const ISHCHI = './binokor/ishchi.js?v=0811771f';   // belgini scripts/binokor-belgi.mjs qoʻyadi
/** kalit — toʻliq loyihaning xeshi (`Bk.iz`): bekor qilinsa yoki bir xil bino koʻchirilsa, tayyori topiladi */
const tayyor = new Map<string, Toliq>(), kutgan = new Map<string, Map<string, () => void>>(), sinalgan = new Map<string, string>(), NECHTA = 24;
let oqim: Worker | null = null, yoq = false;

function ishchi(): Worker | null {
  if (oqim || yoq) return oqim; if (typeof Worker === 'undefined') { yoq = true; return null; }
  try {
    oqim = new Worker(ISHCHI); oqim.onmessage = (e: MessageEvent<Javob>) => qabul(e.data);
    oqim.onerror = e => { e.preventDefault?.(); console.warn('Binoning toʻliq koʻrinishi hisoblanmadi:', e.message || 'oqim ochilmadi'); oqim?.terminate(); oqim = null; yoq = true; kutgan.clear(); };
  } catch { yoq = true; }
  return oqim;
}
function qabul({ k, iz, G }: Javob): void {
  const K = kutgan.get(k); kutgan.delete(k); if (!G || iz !== k) return; let n = 0;
  const L = G.map(({ t, c, P, N, K }): ToliqQism => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (K) { const r = new Uint8Array(K.length * 3); K.forEach((v, i) => { r[3 * i] = r[3 * i + 1] = r[3 * i + 2] = v; }); g.setAttribute('color', new THREE.BufferAttribute(r, 3, true)); } g.userData.cache = true; n += P.length / 9; return { t, c: new THREE.Color(c).getHex(), g }; });
  tayyor.set(k, { L, n }); while (tayyor.size > NECHTA) { const [e, x] = tayyor.entries().next().value!; x.L.forEach(q => q.g.dispose()); tayyor.delete(e); sinalgan.delete(e); }
  K?.forEach(f => f());
}
/** Tayyor boʻlsa — koʻrinishi; boʻlmasa null: hisob boshlanadi va tugagach `keyin` chaqiriladi (har soʻragan `kim` uchun bir marta) */
export function toliqOl(p: string, sid: string, iz: string, kim: string, keyin: () => void): Toliq | null {
  const bor = tayyor.get(iz); if (bor) return bor; const K = kutgan.get(iz); if (K) { K.set(kim, keyin); return null; }
  let m: string | null = null; try { m = localStorage.getItem(`bk.${sid}@${p}`); } catch { /* xotira yopiq */ } if (!m || sinalgan.get(iz) === m) return null;
  const w = ishchi(); if (!w) return null; sinalgan.set(iz, m); kutgan.set(iz, new Map([[kim, keyin]])); w.postMessage({ k: iz, m, chek: CHEK }); return null;
}
/** tayyor koʻrinishning uchburchaklari soni; tayyor boʻlmasa 0 */
export const toliqSoni = (iz: string): number => tayyor.get(iz)?.n ?? 0;
/** hisob ketyaptimi (tekshiruv va rasm olish uchun) */
export const toliqKutyapti = (): boolean => kutgan.size > 0;
