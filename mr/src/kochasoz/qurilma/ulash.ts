/** Koʻcha kesimini PNG qilib ulashish: dvigatel chizmasining oʻzi, oq fonda (kompyuterdagi eksport bilan bitta rasm). */
import { toast } from '../../ui/dom';
import { tr } from '../../i18n';
import { safeName } from '../io';
import type { Chizma } from './chizma';
import type { Yadro } from './yadro';

const q = (s: unknown): string => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export function kesimSvg(V: Chizma, w: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 680" width="${w}" height="680"><rect width="${w}" height="680" fill="#fff"/>${V.draw.filter(p => p.ly !== 'UI').map(p => `<path d="${q(p.d)}" fill="${q(p.f)}" stroke="${q(p.s)}" stroke-width="${p.w}" opacity="${p.o}" stroke-linecap="round" stroke-linejoin="round"${p.da ? ` stroke-dasharray="${q(p.da)}"` : ''}${p.t ? ` transform="${q(p.t)}"` : ''}/>`).join('')}${V.txt.map(t => `<text x="${t.x}" y="${t.y}" text-anchor="${t.a ?? 'middle'}" font-size="${t.fs}" font-weight="${t.fw ?? 400}" fill="${q(t.c)}" font-family="Archivo,Arial,sans-serif">${q(t.t)}</text>`).join('')}</svg>`;
}
export async function kesimUlash(K: Yadro, v: number): Promise<void> {
  try {
    const w = 1100, u = URL.createObjectURL(new Blob([kesimSvg(K.hisob({ view: v }), w)], { type: 'image/svg+xml' })), im = new Image(); im.src = u; await im.decode();
    const cv = document.createElement('canvas'); cv.width = w * 3; cv.height = 680 * 3; cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
    const b = await new Promise<Blob | null>(r => cv.toBlob(r, 'image/png')); if (!b) throw new Error('png'); const f = new File([b], `${safeName(K.nomi())}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch { toast(tr('PNG yaratilmadi')); }
}
