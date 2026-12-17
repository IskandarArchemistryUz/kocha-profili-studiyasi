/**
 * «Albom tarkibi» oynasi (10.12, egasi prototipdan «A · Ixcham oyna» ni tanladi): tayyor toʻplamlar (Taqdimot, Asosiy albom, Toʻliq,
 * Oʻzim tanlayman), chapda guruhlar, oʻngda tanlangan guruh varaqlari; maʼlumoti yoʻq varaqlar belgilanmagan va sababi koʻrinadi.
 * Oyna darhol ochiladi — hech bir varaq chizilmaydi; «Varaqlarni yaratish» / «Qoʻllash» dan keyin faqat ochilgan varaq chiziladi.
 * Mantiq — core/albumpick.ts.
 */
import type { SheetDoc } from '../core/doc';
import { ALBUM_GROUPS, ALBUM_PRESETS, fillPlan, mergeAlbum, presetOf, presetSel, selOf, sheetSig, type AlbumGroup, type AlbumItem, type AlbumPreset, type FillHow, type FillKind, type FillNeed, type FillRes } from '../core/albumpick';
import { h, svgIcon, IC } from './dom';
import { check } from './controls';
import { tr, tf } from '../i18n';
import './albumpick.css';

export interface AlbumPickOpts {
  /** loyiha nomi (sarlavha ostida) */
  title: string;
  items: AlbumItem[];
  /** varaq nomi (Varaqlar roʻyxatidagidek) */
  name: (it: AlbumItem) => string;
  /** joriy albom; null — birinchi ochilish (albom hali yoʻq) */
  cur: SheetDoc[] | null;
  onDone: (r: { sheets: SheetDoc[]; added: number; removed: number }) => void;
  onCancel?: () => void;
  /** 11.12 (albom tekshiruvi 5): «Yuklab toʻldirish» — muharrirda yuklash yoki hisob; keyin katalog qayta olinadi (refresh) */
  fill?: (k: FillKind) => Promise<FillRes>;
  refresh?: () => AlbumItem[];
}

const FILL_ST: Record<FillRes, string> = { ok: 'Tayyor', none: 'Topilmadi', skip: 'Oʻtkazib yuborildi', err: 'Bajarilmadi' };
const FILL_HOW: [FillHow, string][] = [['load', 'Internetdan yuklanadi'], ['calc', 'Kompyuterda hisoblanadi'], ['manual', 'Avtomatik boʻlmaydi — oʻzingiz belgilaysiz']];

export function openAlbumPick(a: AlbumPickOpts): void {
  document.getElementById('albumPick')?.remove();
  let items = a.items;
  const groups = ALBUM_GROUPS.filter(g => items.some(i => i.group === g.id));
  // 11.12: «Yuklab toʻldirish» oynasi holati — ochiq, belgilangan qatorlar, har qator holati, ish ketmoqda, toʻlgan varaqlar soni
  let fOpen = false, fBusy = false, fDone: number | null = null;
  const fSel = new Set<FillNeed>(), fSt = new Map<FillNeed, FillRes | 'run'>();
  // 17.12 (egasi): yangi albom boʻsh boshlanadi — varaqlarni foydalanuvchi oʻzi tanlaydi (andoza tugmalari bir bosishda toʻldiradi)
  let sel: Set<string> = a.cur ? selOf(a.cur, items) : new Set(items.filter(i => i.lock).map(i => i.sig));
  let pre: AlbumPreset | null = presetOf(sel, items);
  let act: AlbumGroup = groups[0]?.id ?? 'asosiy';
  const of = (g: AlbumGroup) => items.filter(i => i.group === g);
  const gName = (g: AlbumGroup) => tr(ALBUM_GROUPS.find(x => x.id === g)!.name);

  const box = h('div', { class: 'ap-box' });
  const wrap = h('div', { class: 'ap', id: 'albumPick', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'apTitle', onclick: (e: Event) => { if (e.target === wrap) cancel(); } }, box);
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  const cancel = () => { close(); a.onCancel?.(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (fOpen) { if (!fBusy) { fOpen = false; draw(); } } else cancel(); } };
  const toggle = (sig: string, on: boolean) => { if (on) sel.add(sig); else sel.delete(sig); pre = presetOf(sel, items); draw(); };
  /** guruhni belgilash: maʼlumoti borlari (hammasi maʼlumotsiz boʻlsa — hammasi); olish — kesim varaqlaridan tashqari hammasi */
  const setGroup = (g: AlbumGroup, on: boolean) => {
    const its = of(g).filter(i => !i.lock), ok = its.filter(i => !i.off);
    for (const i of its) sel.delete(i.sig);
    if (on) for (const i of ok.length ? ok : its) sel.add(i.sig);
    pre = presetOf(sel, items); draw();
  };

  function draw(): void {
    const fk = (document.activeElement as HTMLElement | null)?.closest?.('[data-fk]')?.getAttribute('data-fk');
    const res = mergeAlbum(a.cur ?? [], items, sel), num = new Map<string, number>();
    res.sheets.forEach((s, i) => { const k = sheetSig(s.opts); if (!num.has(k)) num.set(k, i + 1); });
    const G = of(act), gFree = G.filter(i => !i.lock), allOn = gFree.length > 0 && gFree.every(i => sel.has(i.sig));
    const offs = [...new Set(G.filter(i => i.off).map(i => i.off!))];
    box.replaceChildren(
      h('header', { class: 'ap-head' },
        h('div', {}, h('h2', { id: 'apTitle' }, tr('Albom tarkibi')),
          h('p', { class: 'ap-sub' }, `${a.title} · ${tr('Faqat belgilangan varaqlar yaratiladi — keyin «Albom tarkibi» tugmasi bilan qoʻshish yoki olib tashlash mumkin')}`)),
        h('button', { class: 'ib sm', id: 'apClose', type: 'button', 'data-fk': 'x', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: cancel }, svgIcon(IC.x))),
      fillStrip(),
      h('div', { class: 'ap-pre' }, h('span', { class: 'lb' }, tr('Tayyor toʻplam')),
        h('div', { class: 'ap-seg', id: 'apPre', role: 'radiogroup', 'aria-label': tr('Tayyor toʻplam') },
          ...ALBUM_PRESETS.map(p => h('button', { type: 'button', role: 'radio', 'data-pre': p.id, 'data-fk': `p:${p.id}`, 'aria-checked': pre === p.id,
            onclick: () => { sel = presetSel(p.id, items); pre = p.id; draw(); } }, tr(p.name), h('span', { class: 'n mono' }, String(presetSel(p.id, items).size)))),
          h('button', { type: 'button', role: 'radio', 'data-pre': 'ozim', 'data-fk': 'p:ozim', 'aria-checked': pre === null, onclick: () => { pre = null; draw(); } }, tr('Oʻzim tanlayman')))),
      h('div', { class: 'ap-cols' },
        h('nav', { class: 'ap-groups', 'aria-label': tr('Albom tarkibi') }, ...groups.map(g => {
          // belgi: maʼlumoti bor varaqlarning hammasi tanlangan — ✓, bir qismi — «–», hech biri — boʻsh
          const its = of(g.id), on = its.filter(i => sel.has(i.sig)).length, dead = its.every(i => i.off);
          const av = dead ? its : its.filter(i => !i.off), full = on > 0 && av.every(i => sel.has(i.sig));
          const ck = check(h('span', { class: 'vh' }, tr(g.name)), { checked: full, 'data-gck': g.id, 'data-fk': `g:${g.id}`, disabled: its.every(i => i.lock), onchange: v => setGroup(g.id, v) });
          ck.classList.add('ap-gck'); if (on > 0 && !full) ck.querySelector('.check')?.classList.add('part');
          return h('div', { class: 'ap-g', 'data-g': g.id, 'aria-current': g.id === act ? 'true' : null, 'data-dead': dead ? '1' : null },
            ck,
            h('button', { type: 'button', class: 'ap-gb', 'data-fk': `gb:${g.id}`, onclick: () => { act = g.id; draw(); } },
              h('span', { class: 'ap-gn' }, tr(g.name)), dead ? h('span', { class: 'chip warn ap-nd' }, tr('maʼlumot yoʻq')) : '',
              h('span', { class: 'ap-gc mono' }, `${on} / ${its.length}`)));
        })),
        h('section', { class: 'ap-items', 'aria-label': gName(act) },
          h('div', { class: 'ap-ih' }, h('b', {}, gName(act)), h('span', { class: 'ap-gc mono' }, `${G.filter(i => sel.has(i.sig)).length} / ${G.length}`), h('span', { class: 'spacer' }),
            gFree.length ? h('button', { type: 'button', class: 'btn btn-sm', id: 'apAll', 'data-fk': 'all', onclick: () => setGroup(act, !allOn) }, tr(allOn ? 'Hammasini olib tashlash' : 'Hammasini belgilash')) : ''),
          ...offs.map(t => h('p', { class: 'ap-why' }, tr(t))),
          G.some(i => i.lock) ? h('p', { class: 'ap-why' }, tr('Kesim chizigʻi bor — varagʻi albomda qoladi')) : '',
          h('div', { class: 'ap-grid' }, ...G.map(it => {
            const n = num.get(it.sig);
            const l = check(h('span', { class: 'ap-in' }, h('span', { class: 'mono ap-no' }, n ? `MR-${String(n).padStart(2, '0')}` : '—'), h('span', { class: 'ap-nm' }, a.name(it)),
              it.off ? h('span', { class: 'chip warn ap-nd' }, tr('maʼlumot yoʻq')) : ''), { checked: sel.has(it.sig), disabled: it.lock, 'data-sig': it.sig, 'data-fk': `i:${it.sig}`, onchange: v => toggle(it.sig, v) });
            l.classList.add('ap-it'); l.setAttribute('data-item', it.sig); l.title = it.off ? `${a.name(it)} — ${tr(it.off)}` : a.name(it);
            return l;
          })))),
      h('footer', { class: 'ap-foot' },
        h('b', { class: 'ap-cnt', id: 'apN' }, tf('${n} varaq tanlandi', { n: res.sheets.length })),
        a.cur ? h('span', { class: 't-small', id: 'apDiff' }, tf('+${a} qoʻshiladi · −${d} olib tashlanadi', { a: res.added, d: res.removed })) : '',
        h('span', { class: 'spacer' }),
        h('button', { type: 'button', class: 'btn', id: 'apCancel', 'data-fk': 'c', onclick: cancel }, tr('Bekor qilish')),
        h('button', { type: 'button', class: 'btn btn-primary', id: 'apGo', 'data-fk': 'go', disabled: !res.sheets.length || (!!a.cur && !res.added && !res.removed),
          onclick: () => { close(); a.onDone(res); } }, tr(a.cur ? 'Qoʻllash' : 'Varaqlarni yaratish'))));
    if (fOpen) box.append(fillPanel());
    if (fk) (box.querySelector(`[data-fk="${CSS.escape(fk)}"]`) as HTMLElement | null)?.focus();
  }

  /* ---------- 11.12 (albom tekshiruvi 5, egasi «ok» maketga): maʼlumoti yoʻq varaqlar — tasma va «Yuklab toʻldirish» oynasi ---------- */
  function fillStrip(): HTMLElement | '' {
    const plan = fillPlan(items), n = plan.reduce((t, r) => t + r.items.length, 0);
    if (!n && fDone == null) return '';
    if (!n) return h('div', { class: 'ap-fill ok', id: 'apFill' }, h('span', { class: 'chip ok' }, tr('Hamma varaqda maʼlumot bor')));
    return h('div', { class: 'ap-fill', id: 'apFill' },
      h('span', { class: 'chip warn', id: 'apFillN' }, tf('${n} varaqda maʼlumot yoʻq', { n })),
      h('span', { class: 't-small ap-fill-l' }, plan.map(r => tr(r.name)).join(' · ')),
      a.fill && plan.some(r => r.how !== 'manual')
        ? h('button', { type: 'button', class: 'btn btn-primary', id: 'apFillGo', 'data-fk': 'fill', onclick: () => {
          fOpen = true; fDone = null; fSt.clear(); fSel.clear(); for (const r of plan) if (r.how !== 'manual') fSel.add(r.k); draw(); } }, tr('Yuklab toʻldirish…'))
        : '');
  }
  function fillPanel(): HTMLElement {
    const plan = fillPlan(items), names = (its: AlbumItem[]) => its.map(it => a.name(it)).join(', ');
    // ish ketayotganda yoki tugagach — qatorlar roʻyxati oʻzgarmaydi (toʻlgan qator ham holati bilan koʻrinib turadi)
    const rows = fRows ?? plan.map(r => ({ k: r.k, how: r.how, name: r.name, note: r.note, items: r.items }));
    const st = (k: FillNeed) => { const s = fSt.get(k); return s === 'run' ? h('span', { class: 'apf-st run' }, tr('Bajarilmoqda…')) : s ? h('span', { class: `apf-st ${s}` }, tr(FILL_ST[s])) : ''; };
    const row = (r: typeof rows[number]) => h('div', { class: 'apf-row', 'data-need': r.k },
      r.how === 'manual' ? h('span', { class: 'apf-dash', 'aria-hidden': 'true' }, '—')
        : check('', { checked: fSel.has(r.k), disabled: fBusy || fDone != null, 'data-fill': r.k, 'aria-label': tr(r.name), onchange: v => { if (v) fSel.add(r.k); else fSel.delete(r.k); draw(); } }),
      h('div', { class: 'apf-nm' }, h('b', {}, tr(r.name)), h('span', { class: 't-small' }, `${tf('${n} varaq', { n: r.items.length })}: ${names(r.items)}`)),
      h('div', { class: 'apf-note t-small' }, st(r.k) || tr(r.note)));
    return h('div', { class: 'apf', id: 'apFillBox', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'apfTitle' },
      h('div', { class: 'apf-box' },
        h('h3', { id: 'apfTitle' }, tr('Yetishmayotgan maʼlumotni toʻldirish')),
        h('p', { class: 't-small apf-lead' }, tr('Soʻramasdan hech narsa yuklanmaydi. Belgilanganlari yuklanadi yoki hisoblanadi, varaqlar oʻzi toʻladi.')),
        ...FILL_HOW.map(([how, title]) => { const rr = rows.filter(r => r.how === how); return rr.length ? h('section', { class: 'apf-sec', 'data-how': how }, h('div', { class: 'apf-h' }, tr(title)), ...rr.map(row)) : ''; }),
        h('footer', { class: 'apf-foot' },
          h('span', { class: 't-small', id: 'apfMsg' }, fDone != null ? tf('${n} ta varaq toʻldi', { n: fDone }) : tr('Toʻldirib boʻlmagan varaqlar PDF albomga kirmaydi.')),
          h('span', { class: 'spacer' }),
          fDone != null
            ? h('button', { type: 'button', class: 'btn btn-primary', id: 'apfClose', 'data-fk': 'fclose', onclick: () => { fOpen = false; fRows = null; draw(); } }, tr('Yopish'))
            : [h('button', { type: 'button', class: 'btn', id: 'apfCancel', 'data-fk': 'fcancel', disabled: fBusy, onclick: () => { fOpen = false; draw(); } }, tr('Bekor qilish')),
              h('button', { type: 'button', class: 'btn btn-primary', id: 'apfGo', 'data-fk': 'fgo', disabled: fBusy || !fSel.size, onclick: () => { void runFill(); } }, tr(fBusy ? 'Bajarilmoqda…' : 'Yuklab toʻldirish'))])));
  }
  let fRows: ReturnType<typeof fillPlan> | null = null;
  async function runFill(): Promise<void> {
    if (!a.fill || fBusy) return;
    fRows = fillPlan(items); fBusy = true;
    const before = new Set(items.filter(i => i.off).map(i => i.sig));
    for (const r of fRows) {
      if (r.how === 'manual' || !fSel.has(r.k)) continue;
      fSt.set(r.k, 'run'); draw();
      let res: FillRes = 'err'; try { res = await a.fill(r.k as FillKind); } catch { res = 'err'; }
      fSt.set(r.k, res);
      if (!wrap.isConnected) return;
      draw();
    }
    if (a.refresh) {
      items = a.refresh();
      // tayyor toʻplam tanlangan boʻlsa — toʻlgan varaqlar ham kiradi; «Oʻzim tanlayman» — tanlov oʻzgarmaydi
      if (pre) sel = presetSel(pre, items); else pre = presetOf(sel, items);
    }
    fDone = [...before].filter(k => !items.find(i => i.sig === k)?.off).length;
    fBusy = false; draw();
  }
  draw();
  document.body.append(wrap);
  addEventListener('keydown', onKey, true);
  (box.querySelector('#apGo') as HTMLElement | null)?.focus();
}
