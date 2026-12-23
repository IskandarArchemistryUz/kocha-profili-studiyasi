/**
 * Eskiz kartalari va solishtirish jadvali (2-bosqich, 10.12.2026; egasi tanlagan «Kartalar + jadval», kanvasdagi Kartalar prototipi).
 * Sahna pastida har eskizning kartasi: kichik reja, GFA / xonadon / UMN, meʼyorlar; 2–3 tasini belgilab — jadval.
 * Boshqa eskizlar alohida workerda, ochiq eskiz bilan bir xil yoʻl bilan hisoblanadi (core/eskizcmp.ts); natija eskiz maʼlumoti
 * va umumiy sozlamalar oʻzgarmaguncha keshda turadi.
 */
import { h, fmt, svgIcon } from './dom';
import { kutYoz } from './kolba';
import { tr, tf } from '../i18n';
import type { Project } from '../core/doc';
import type { Computed } from '../workers/compute';
import { Compute } from '../workers/compute';
import { thumbData, thumbSvg } from '../core/projthumb';
import { eskizRows, eskizDoc, SHARED_SETTINGS, type EskizRow } from '../core/eskiz';
import { cmpKpi, cmpRows, type CmpKpi } from '../core/eskizcmp';

export interface CardsHost {
  doc(): Project;
  /** kartalar va jadval qoʻyiladigan joy (sahna) */
  stage: HTMLElement;
  switchTo(id: string, name: string): void;
  /** «+ Yangi» — eskizlar menyusini ochadi */
  openMenu(): void;
  /** hisobdan oldin (masalan, tuman joydan) */
  prep(doc: Project): Project;
}

const KEY = 'mr-esk-cards';
const CHECK = '<path d="M5 12l4 4 10-10"/>';
const X = '<path d="M6 6l12 12M18 6L6 18"/>';

export class EskizCards {
  private on = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
  private picked: string[] = [];
  private diff = false;
  private strip: HTMLElement | null = null;
  private sheet: HTMLElement | null = null;
  private cmp: Compute | null = null;
  private cache = new WeakMap<object, { key: string; k: CmpKpi }>();
  private act: { id: string; doc: Project; k: CmpKpi } | null = null;
  private busy = false;
  private renderQ = 0;

  constructor(private host: CardsHost) {}

  get open(): boolean { return this.on; }
  toggle(v = !this.on): void {
    this.on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* */ }
    if (!v) this.closeSheet();
    this.render();
  }

  /** Ochiq eskizning yangi hisobi (editor.recompute) */
  live(doc: Project, c: Computed): void {
    try { this.act = { id: doc.eskizActive ?? '', doc, k: cmpKpi(doc, c.d, c.results) }; } catch { this.act = null; }
    if (this.on) this.render();
  }

  /** Hujjat oʻzgardi (eskiz qoʻshildi, oʻchdi, almashdi) */
  changed(): void { if (this.on) this.render(); }

  private shared(doc: Project): string {
    return JSON.stringify([doc.site, doc.origin, SHARED_SETTINGS.map(k => doc.settings[k])]);
  }

  /** Eskiz koʻrsatkichlari: ochiq — oxirgi hisobdan, boshqasi — keshdan (yoʻq boʻlsa — navbatga) */
  private kpiOf(r: EskizRow): CmpKpi | null {
    const doc = this.host.doc();
    if (r.active) return this.act && this.act.id === (doc.eskizActive ?? '') ? this.act.k : null;
    const e = doc.eskizlar?.find(x => x.id === r.id); if (!e?.data) return null;
    const c = this.cache.get(e.data);
    return c && c.key === this.shared(doc) ? c.k : null;
  }

  private async fill(): Promise<void> {
    if (this.busy) return; this.busy = true;
    try {
      for (;;) {
        const doc = this.host.doc(), key = this.shared(doc);
        const e = doc.eskizlar?.find(x => x.id !== doc.eskizActive && x.data && this.cache.get(x.data)?.key !== key);
        if (!e || !this.on) break;
        const full = this.host.prep(eskizDoc(doc, e.id));
        this.cmp ??= new Compute();
        const c = await this.cmp.run(full);
        let k: CmpKpi;
        try { k = cmpKpi(full, c.d, c.results); } catch { k = { gfa: c.d.gfa, umn: c.d.umn, pop: c.d.population, apt: c.d.apartments, bld: full.buildings.length, maxFl: 0, green: 0, park: null, fail: 0, cost: null, usd: false, margin: null }; }
        this.cache.set(e.data!, { key, k });
        this.render();
      }
    } finally { this.busy = false; }
  }

  private thumb(r: EskizRow): HTMLElement {
    const doc = this.host.doc(), e = doc.eskizlar?.find(x => x.id === r.id);
    const src = r.active || !e?.data ? doc : { site: doc.site, buildings: (e.data.buildings ?? []) as Project['buildings'], streets: (e.data.streets ?? []) as Project['streets'] };
    const t = (() => { try { return thumbData(src); } catch { return null; } })();
    const el = h('span', { class: 'esk-th', 'aria-hidden': 'true' });
    if (t) el.innerHTML = thumbSvg(t);   // faqat sonlardan quriladi (core/projthumb)
    return el;
  }

  private ensurePicked(rows: EskizRow[]): void {
    const ids = rows.map(r => r.id);
    this.picked = this.picked.filter(id => ids.includes(id));
    if (!this.picked.length && rows.length > 1) {
      const a = rows.find(r => r.active)!, b = rows.find(r => r.base && !r.active) ?? rows.find(r => !r.active)!;
      this.picked = [a.id, b.id];
    }
  }

  render(): void {
    const q = ++this.renderQ;
    queueMicrotask(() => { if (q === this.renderQ) this.paint(); });
  }

  private paint(): void {
    if (!this.on) { this.strip?.remove(); this.strip = null; return; }
    const doc = this.host.doc(), rows = eskizRows(doc).map(r => r.id ? r : { ...r, id: doc.eskizActive ?? '' });
    this.ensurePicked(rows);
    const many = rows.length > 1;
    const cards = rows.map(r => {
      const k = this.kpiOf(r), on = this.picked.includes(r.id);
      const v = (x: number | null | undefined, d = 0) => k && x != null && Number.isFinite(x) ? fmt(x, d) : '…';
      const empty = r.buildings === 0;
      return h('div', { class: 'eskc', 'data-on': r.active ? '' : undefined, 'data-id': r.id },
        h('div', { class: 'eskc-hd' },
          h('b', {}, `${r.letter} · ${r.name}`),
          ...(r.base && many ? [h('span', { class: 'eskc-star', title: tr('Asosiy eskiz') }, '★')] : []),
          ...(many ? [h('button', { class: 'eskc-tick', 'aria-pressed': on, 'aria-label': tf('${n} — solishtirishga', { n: r.name }), title: tr('Solishtirishga belgilash (2–3 ta)'),
            onclick: () => { const p = this.picked.filter(x => x !== r.id); if (!on) { p.push(r.id); if (p.length > 3) p.shift(); } this.picked = p; this.render(); } }, on ? svgIcon(CHECK) : '')] : [])),
        h('button', { class: 'eskc-th', 'aria-label': r.active ? tr('Shu eskizda ishlayapsiz') : tf('${n} eskizini ochish', { n: r.name }), disabled: r.active,
          onclick: () => { if (!r.active) this.host.switchTo(r.id, r.name); } },
          this.thumb(r), ...(r.active ? [h('em', {}, tr('ochiq'))] : [])),
        empty ? h('div', { class: 'eskc-empty' }, tr('Boʻsh: binolar yoʻq')) :
          h('div', { class: 'eskc-k' },
            h('div', {}, h('span', { title: tr('GFA') }, tr('Maydon, m²')), h('b', {}, v(k?.gfa))),
            h('div', {}, h('span', {}, tr('Xonadon')), h('b', {}, v(k?.apt))),
            h('div', {}, h('span', {}, tr('UMN')), h('b', {}, v(k?.umn, 2)))),
        ...(!empty && k ? [h('div', { class: 'eskc-n', 'data-s': k.fail > 0 ? 'fail' : 'pass' }, k.fail > 0 ? tf('${n} ta meʼyor mos emas', { n: k.fail }) : tr('Meʼyorlar mos'))] : []));
    });
    const canCmp = this.picked.length >= 2;
    const label = this.picked.map(id => rows.find(r => r.id === id)?.letter ?? '').join(' ↔ ');
    const el = h('div', { class: 'eskc-wrap', role: 'region', 'aria-label': tr('Eskiz kartalari') },
      ...(canCmp ? [h('button', { class: 'eskc-cmp', id: 'eskCmp', onclick: () => this.openSheet() }, tf('${l} solishtirish', { l: label }))] : []),
      h('div', { class: 'eskc-strip' }, ...cards,
        h('button', { class: 'eskc-add', onclick: () => this.host.openMenu() }, tr('+ Yangi'), h('span', {}, tr('nusxa yoki toza'))),
        h('button', { class: 'ib sm eskc-x', 'aria-label': tr('Kartalarni yopish'), title: tr('Kartalarni yopish'), onclick: () => this.toggle(false) }, svgIcon(X))));
    if (this.strip) this.strip.replaceWith(el); else this.host.stage.append(el);
    this.strip = el;
    if (this.sheet) this.paintSheet();
    void this.fill();
  }

  private esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); this.closeSheet(); } };
  private openSheet(): void {
    if (!this.sheet) { this.sheet = h('div', { class: 'eskc-sheet-bg' }); this.host.stage.append(this.sheet); document.addEventListener('keydown', this.esc, true); }
    this.paintSheet();
  }
  private closeSheet(): void {
    if (!this.sheet) return;
    this.sheet.remove(); this.sheet = null; document.removeEventListener('keydown', this.esc, true);
  }

  private paintSheet(): void {
    const bg = this.sheet; if (!bg) return;
    const doc = this.host.doc(), all = eskizRows(doc).map(r => r.id ? r : { ...r, id: doc.eskizActive ?? '' });
    const sel = this.picked.map(id => all.find(r => r.id === id)).filter((r): r is EskizRow => !!r);
    if (sel.length < 2) { this.closeSheet(); return; }
    const ks = sel.map(r => this.kpiOf(r));
    const ready = ks.every(k => !!k);
    const usd = ks.some(k => k?.usd);
    const rows = ready ? cmpRows(ks as CmpKpi[], this.diff) : [];
    const sheet = h('div', { class: 'eskc-sheet', role: 'dialog', 'aria-label': tr('Eskizlarni solishtirish'), style: `--n:${sel.length}` },
      h('div', { class: 'eskc-sh-hd' },
        h('b', {}, tf('Solishtirish · ${l}', { l: sel.map(r => r.letter).join(' ↔ ') })),
        h('button', { class: 'btn sm', 'aria-pressed': this.diff, id: 'eskDiff', onclick: () => { this.diff = !this.diff; this.paintSheet(); } }, tr('Faqat farqlar')),
        h('button', { class: 'ib sm', 'aria-label': tr('Yopish'), onclick: () => this.closeSheet() }, svgIcon(X))),
      h('div', { class: 'eskc-grid' },
        h('div', {}),
        ...sel.map(r => h('div', { class: 'eskc-col' }, this.thumb(r), h('b', {}, `${r.letter} · ${r.name}`))),
        ...(!ready ? [h('div', { class: 'eskc-wait' }, kutYoz(tr('Hisoblanmoqda…')))] : rows.flatMap(row => [
          h('div', { class: 'eskc-lbl' }, tr(row.def.key === 'cost' && usd ? 'Smeta' : row.def.label), h('small', {}, row.def.key === 'cost' && usd ? tr('mln $') : tr(row.def.unit))),
          ...row.cells.map(c => h('div', { class: 'eskc-cell', 'data-best': c.best ? '' : undefined },
            h('b', {}, c.v == null ? '—' : fmt(c.v, row.def.dec)),
            ...(c.d != null ? [h('small', {}, c.d === 0 ? '0 %' : `${c.d > 0 ? '+' : '−'}${Math.abs(c.d)} %`)] : [])))]))),
      h('p', { class: 'eskc-note' }, tr('Farq — birinchi belgilangan eskizga nisbatan. Yashil — qatordagi eng yaxshisi. Smeta yer ishlari va buzish kompensatsiyasisiz; meʼyorlar — tez tekshiruv (insolyatsiya va kvartira rejasisiz).')));
    bg.replaceChildren(sheet);
    bg.onclick = e => { if (e.target === bg) this.closeSheet(); };
  }

  destroy(): void { this.closeSheet(); this.strip?.remove(); this.strip = null; }
}
