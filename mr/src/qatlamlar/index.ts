/**
 * «Qatlamlarga ajratish» (22.12, egasi A «Ustma-ust» va B «Yonma-yon» ni tanladi): Master reja «Taqdimot» menyusidan ochiladi.
 * Tugma bosilganda yuklanadi. Loyiha faqat oʻqiladi, sahnaga tegilmaydi.
 */
import type { Project } from '../core/doc';
import { download } from '../ui/dom';
import { isDark, onTheme } from '../ui/theme';
import { qatlamModel, type ModelOpts } from './model';
import { qatlamOyna } from './oyna';
import type { Shakl } from './tartib';

const KALIT = 'mr-qatlam-shakl';
const oxirgi = (): Shakl | null => { try { const v = localStorage.getItem(KALIT); return v === 'ustma' || v === 'yonma' ? v : null; } catch { return null; } };

/** fayl — saqlanadigan rasm nomi */
export function qatlamlarOch(doc: Project, o: ModelOpts & { fayl: string }): void {
  const model = qatlamModel(doc, o); if (!model) return;
  const oyna = qatlamOyna({
    model, shakl: oxirgi(), tungi: isDark, onSaqla: rasm => download(o.fayl, rasm, 'image/png'), onYop: () => ajral(),
    onShakl: s => { try { localStorage.setItem(KALIT, s); } catch { /* xotira yopiq — keyingi safar ekranga qarab ochiladi */ } },
  }), ajral = onTheme(oyna.mavzu);
  document.body.append(oyna.el);
}
