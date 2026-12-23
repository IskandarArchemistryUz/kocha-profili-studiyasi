/**
 * Oʻrgatuvchi harakatni oʻynatadi: bir marta boshidan oxirigacha yuradi va tugallangan chizmada toʻxtaydi, aylanib turmaydi.
 * Oʻlcham, tungi rejim yoki shrift oʻzgarsa, turgan kadr qayta chiziladi. Tizimda harakat kamaytirilgan boʻlsa, darhol tugallangan chizma koʻrinadi —
 * harakat faqat «Qayta koʻrish» bosilganda yuradi.
 */
import './jonli.css';
import { Chizgi } from './chizgi';
import { KADR } from './kadrlar';
import { soz } from './soz';
import { isDark, onTheme } from '../theme';

export interface Jonli {
  /** Toʻxtatadi va chizmani olib tashlaydi */
  yop(): void;
  /** Boshidan qayta oʻynatadi */
  qayta(): void;
  /** Faqat bitta bosqichni koʻrsatadi (tanishtiruvdagi qator bosilganda) */
  bosqich(id: string): void;
}
interface Sozlama {
  /** Boshlanishdan oldingi kutish, soniya: karta joyiga kelib olsin */
  kut?: number;
  /** Chizma tugab toʻxtaganda — true, yurayotganda — false */
  tugadi?: (b: boolean) => void;
  /** Bosqich almashganda; tugaganda — null */
  bosqich?: (id: string | null) => void;
}
export const harakatKam = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** nom — «id» yoki «id:variant» (./kadrlar); host — oʻlchami bor, position berilgan element */
export function jonli(host: HTMLElement, nom: string, o: Sozlama = {}): Jonli | null {
  const [id, p] = nom.split(':'), K = KADR[id]; if (!K) return null;
  const cv = document.createElement('canvas'); cv.className = 'jonli'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
  const c = new Chizgi(cv); let t = 0, gacha = K.d, oldin = 0, raf = 0, kutish = 0, tirik = true, joriy: string | null = null;

  const chiz = (): void => { const W = host.clientWidth, H = host.clientHeight; if (!tirik || !W || !H) return; c.olcham(W, H, Math.min(2.5, window.devicePixelRatio || 1)); c.boshla(isDark()); K.chiz(c, t, soz, p); };
  const xabar = (b: string | null): void => { if (b !== joriy) { joriy = b; o.bosqich?.(b); } };
  const tugadi = (): void => { raf = 0; o.tugadi?.(true); if (gacha >= K.d) xabar(null); };
  const kadr = (ts: number): void => {
    t = Math.min(gacha, t + Math.min(.05, Math.max(0, ts - oldin) / 1000)); oldin = ts; chiz(); xabar(K.b?.find(b => t >= b.a && t < b.b)?.id ?? null);
    if (t < gacha) raf = requestAnimationFrame(kadr); else tugadi();
  };
  const yur = (a: number, b: number, majbur = false): void => {
    cancelAnimationFrame(raf); clearTimeout(kutish); o.tugadi?.(false); gacha = b;
    if (harakatKam() && !majbur) { t = b; chiz(); xabar(b < K.d ? K.b?.find(x => t >= x.a && t < x.b)?.id ?? null : null); tugadi(); return; }
    t = a; chiz(); raf = requestAnimationFrame(ts => { oldin = ts; kadr(ts); });
  };

  const turgan = (): void => { if (!raf) chiz(); };
  const ro = new ResizeObserver(turgan); ro.observe(host); const mavzu = onTheme(turgan);
  if (document.fonts) void Promise.all(['600 12px Archivo', '500 12px "IBM Plex Mono"', '600 12px "Golos Text"'].map(f => document.fonts.load(f, 'aЯ'))).then(turgan, () => { /* shrift kelmasa — tizim shrifti */ });
  if (o.kut && !harakatKam()) { chiz(); kutish = window.setTimeout(() => yur(0, K.d), o.kut * 1000); } else yur(0, K.d);

  return {
    yop() { tirik = false; cancelAnimationFrame(raf); clearTimeout(kutish); ro.disconnect(); mavzu(); cv.remove(); },
    qayta() { yur(0, K.d, true); },
    bosqich(b) { const s = K.b?.find(x => x.id === b); if (s) yur(s.a, s.b < K.d ? s.b - .001 : K.d, true); },
  };
}
