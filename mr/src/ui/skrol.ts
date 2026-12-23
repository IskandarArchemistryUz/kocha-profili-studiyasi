/**
 * Panel qayta chizilganda joyida qolsin (23.12, egasi: «qavat qoʻshsam yoki tomda nimadir oʻzgartirsam, panel tepaga chiqib ketadi,
 * har safar qaytib tushishga toʻgʻri keladi»). Panel har oʻzgarishda butunlay qayta quriladi; scrollTop ning oʻzini saqlash yetmasdi:
 *  — oʻzgartirilgan boshqaruvning tepasidagi matn uzayib-qisqarsa, u ekranda siljib ketardi → oʻsha boshqaruv ekrandagi joyida ushlanadi;
 *  — hisob ketayotganda panel qisqa chiziladi (natijalar hali yoʻq), brauzer scrollTop ni kesadi va natija kelgach ham tepada qolardi →
 *    foydalanuvchi oʻzi aylantirmaguncha moʻljal eslab turiladi.
 */
interface Moljal { key: string; top: number; nom: string | null; n: number; off: number }

const BOSH = 'button, input, select, textarea, summary, [role=switch], [role=radio]';
/** boshqaruvning qayta chizishda oʻzgarmaydigan belgisi; qiymati oʻzgaradigan yozuv ishlatilmaydi */
const nomi = (e: Element): string => { const d = (e as HTMLElement).dataset; return [e.tagName, e.id, e.getAttribute('aria-label') ?? '', e.getAttribute('name') ?? '', ...Object.keys(d).sort().map(k => `${k}=${d[k]}`), e.id || e.hasAttribute('aria-label') || Object.keys(d).length ? '' : (e.textContent ?? '').trim().slice(0, 40)].join('|'); };

export class PanelSkrol {
  private m: Moljal | null = null;
  /** oxirgi marta biz qoʻygan joy: shundan farq qilsa — foydalanuvchi oʻzi aylantirgan */
  private qoydik = -1;
  private oxirgi: { nom: string; n: number } | null = null;

  constructor(readonly panel: HTMLElement) {
    const esla = (ev: Event): void => {
      const e = (ev.target as Element | null)?.closest?.(BOSH), b = e?.closest('.body'); if (!e || !b || !panel.contains(b)) return;
      const nom = nomi(e); this.oxirgi = { nom, n: [...b.querySelectorAll(BOSH)].filter(x => nomi(x) === nom).indexOf(e) };
      if (this.m) this.m = { ...this.m, key: '' };   // yangi boshqaruv — moʻljal qayta oʻlchanadi
    };
    for (const t of ['pointerdown', 'keydown']) panel.addEventListener(t, esla, { capture: true, passive: true });
  }
  private top(nom: string | null, n: number): HTMLElement | undefined { return nom == null ? undefined : [...this.panel.querySelectorAll<HTMLElement>(`.body :is(${BOSH})`)].filter(x => nomi(x) === nom)[n]; }
  /** boshqaruv oʻrtasining joyi: bosilgan tugma bir lahza kichrayadi (harakat.js), usti 1–2 px pastga tushadi, oʻrtasi esa joyida */
  private joy(b: Element, e: Element): number { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - b.getBoundingClientRect().top; }

  /** Qayta chizishdan oldin. `eski` — paneldagi hozirgi mazmunning kaliti, `key` — chiziladigani: boshqa boʻlsa, tepadan boshlanadi */
  oldin(eski: string, key: string): void {
    const b = this.panel.querySelector('.body');
    if (!b || eski !== key) { this.m = null; this.oxirgi = eski === key ? this.oxirgi : null; return; }
    if (this.m?.key === key && Math.abs(b.scrollTop - this.qoydik) < 2) return;   // foydalanuvchi tegmagan — avvalgi moʻljal kuchda
    const o = this.oxirgi, e = o && this.top(o.nom, o.n), off = e?.offsetParent ? this.joy(b, e) : NaN;
    this.m = { key, top: b.scrollTop, nom: off > -1 && off < b.clientHeight ? o!.nom : null, n: o?.n ?? 0, off };
  }
  /** Yangi mazmun joylangach. Izohlar yangi DOM da avval koʻrinib, keyin yashiriladi (public/sodda.js, MutationObserver),
      shuning uchun joy shundan keyin, mikrotaskda yana bir marta qoʻyiladi — aks holda har bosishda izohlar balandligicha siljirdi */
  keyin(): void {
    this.qoy(); const b = this.panel.querySelector('.body'), m = this.m; if (!b || !m) return;
    queueMicrotask(() => {
      if (this.m !== m || this.panel.querySelector('.body') !== b) return;
      const oxiri = b.scrollTop + b.clientHeight >= b.scrollHeight - 1;   // izohlar yashirilib, mazmun qisqarsa brauzer oʻzi kesadi
      if (Math.abs(b.scrollTop - this.qoydik) >= 1 && !oxiri) return;   // chaqirgan kod panelni oʻzi aylantirdi (masalan, profil roʻyxati)
      this.qoy();
    });
  }
  private qoy(): void {
    const b = this.panel.querySelector('.body'), m = this.m; if (!b || !m) return;
    b.scrollTop = m.top;
    // tepada turgan panel tepada qoladi: siljitish faqat aylantirilgan panelda
    if (m.top > 0) { const e = this.top(m.nom, m.n); if (e?.offsetParent) { const d = this.joy(b, e) - m.off; if (Math.abs(d) >= 1) b.scrollTop += d; } }
    this.qoydik = b.scrollTop;
  }
}

/** id si yoʻq <details> uchun kalit: boʻlim nomi (raqam va qiymatisiz) va tartibi — qayta chizilganda ochiqligi saqlanadi */
export function detKalit(root: Element): Map<HTMLDetailsElement, string> {
  const out = new Map<HTMLDetailsElement, string>(), son = new Map<string, number>();
  root.querySelectorAll('details').forEach(d => {
    if (d.id) { out.set(d, d.id); return; }
    const s = d.querySelector(':scope > summary'), w = s && document.createTreeWalker(s, NodeFilter.SHOW_TEXT), nom = `${d.closest('[id]')?.id ?? ''}/${(w?.nextNode()?.textContent ?? '').replace(/[\d·.,%\s]+/g, ' ').trim()}`, n = son.get(nom) ?? 0;
    son.set(nom, n + 1); out.set(d, `${nom}#${n}`);
  });
  return out;
}
