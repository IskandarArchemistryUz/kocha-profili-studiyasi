/**
 * «Bugun nima qilasiz?» — Loyihalarim tepasidagi vazifa kartalari (19.12.2026, egasi tanlagan Gemini «C · Ishdan boshlash» maketi).
 * Qabul testi: mr/tests/e2e/ishga_tushirish.spec.ts. Odam xizmat nomini yodlamaydi: vazifani tanlaydi — kerakli xizmat kerakli rejimda ochiladi.
 * Hech narsa olib tashlanmagan: «Yangi loyiha» menyusi, namuna va fayl — joyida.
 * Desktopda (ui/desktop.ts) xizmatlar oʻz oynasida ochiladi, ishga tushirish oynasi joyida qoladi.
 */
import { h } from './dom';
import { tr } from '../i18n';
import { newMrProject, blankProject, type Project } from '../core/doc';
import { putProject } from '../storage/db';
import { createSvc, listSvc, type SvcKind } from '../storage/svcprojects';
import { setRejim, REJIM_STEPS } from './rejim';
import { isDesktop, openSvc, type DeskSvc } from './desktop';

const C = { mr: 'var(--ink)', ks: '#4c5bd4', joy: '#c0643a', bg: '#4f8a3a', chz: '#8b4a9c', ren: '#c08a1e' } as const;
const NAME = { mr: 'Master reja', ks: 'Koʻchasoz', joy: 'Joyshunos', bg: 'Bogʻshunos', chz: 'Chizmadon', ren: 'Render' } as const;
const PAGE: Partial<Record<SvcKind, string>> = { ks: './kochasoz.html', joy: './joyshunos.html', bg: './bogshunos.html', ren: './render.html' };

async function newMr(rejim: 'feas' | 'tez'): Promise<void> {
  const p = newMrProject(tr(rejim === 'feas' ? 'Tezkor TIA' : 'Dastlabki master reja'));
  await putProject(p); setRejim(p.id, rejim); location.hash = `#/p/${p.id}`;
}
function newSvc(k: SvcKind, extra = ''): void {
  const p = createSvc(k, `${tr('Yangi loyiha')} ${listSvc(k).length + 1}`);
  openSvc(k as DeskSvc, `${PAGE[k]}?p=${encodeURIComponent(p.id)}${extra}`);
}
async function newChz(): Promise<void> {
  const p: Project = { ...blankProject(tr('Taqdimot albomi')), svc: 'chz' }; await putProject(p); location.hash = `#/p/${p.id}/chizmadon`;
}

type Ish = { k: 'feas' | 'tez' | 'kesim' | 'joy'; svc: keyof typeof C; t: string; d: string; tag: string; ic: string; go: () => void };
const ISHLAR = (): Ish[] => [
  { k: 'feas', svc: 'mr', t: 'Tezkor TIA', d: 'Uchastka, hajm, xarajat, sotuv va foyda — tez texnik-iqtisodiy asoslash.', tag: `${REJIM_STEPS.feas.length} ${tr('qadam')}`,
    ic: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 2.5A9 9 0 0 1 21.5 9H15z"/>', go: () => void newMr('feas') },
  { k: 'tez', svc: 'mr', t: 'Dastlabki master reja', d: 'Koʻchalar, dahalar, yashillik, hajmlar, quyosh va ShNQ tekshiruvi.', tag: `${REJIM_STEPS.tez.length} ${tr('qadam')}`,
    ic: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', go: () => void newMr('tez') },
  { k: 'kesim', svc: 'ks', t: 'Koʻcha kesimi', d: 'Boʻlaklar, daraxtlar, velo va trotuar — ShNQ 2.07.01-23 nazorati bilan.', tag: tr('Tayyor'),
    ic: '<path d="M3 18h18M3 15h4v3M21 15h-4v3M12 18v-2M12 13v-2"/>', go: () => newSvc('ks', '&rejim=kesim') },
  { k: 'joy', svc: 'joy', t: 'Joy pasporti', d: 'Aholi, xizmat radiuslari, relyef va issiqlik tahlili.', tag: tr('Tahlil'),
    ic: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', go: () => newSvc('joy') },
];

const CSS = `
#ishlar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:10px}
@media (max-width:900px){#ishlar{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ish{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:14px;background:var(--surface,#fff);border:1px solid var(--line);transition:border-color .15s,transform .15s}
.ish:hover{border-color:var(--svc);transform:translateY(-1px)}
.ish:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.ish .ish-h{display:flex;align-items:center;justify-content:space-between}
.ish .ish-ic{width:32px;height:32px;border-radius:9px;border:1px solid var(--line);display:grid;place-items:center;color:var(--svc)}
.ish .ish-ic svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.ish .ish-tag{font:500 11px/1 var(--mono,ui-monospace,monospace);padding:4px 8px;border-radius:999px;background:var(--fill);color:var(--ink-2)}
.ish b{font-size:16px;font-weight:600;color:var(--ink)}
.ish .ish-d{font-size:13px;line-height:1.4;color:var(--ink-2);flex:1}
.ish .svcbadge{border-top:1px solid var(--line);padding-top:8px;font-size:12px}
#ishlarYana{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
#ishlarYana>span{font-size:12px;color:var(--ink-3)}
#ishlarYana button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--ink)}
#ishlarYana button i{width:7px;height:7px;border-radius:50%;background:var(--svc)}
#ishlarYana button:hover{border-color:var(--svc)}
#ishlarYana button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
`;
let cssOn = false;
function css(): void { if (cssOn) return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

/** «Bugun nima qilasiz?» boʻlimi: 4 vazifa kartasi va «Yana» qatori (Bogʻshunos, Chizmadon, Render) */
export function ishlarEl(): HTMLElement {
  css();
  const yana: [keyof typeof C, () => void][] = [['bg', () => newSvc('bg')], ['chz', () => void newChz()], ['ren', () => newSvc('ren')]];
  return h('section', { class: 'ishlar-wrap', 'aria-labelledby': 'ishlarT' },
    h('h2', { class: 't-title', id: 'ishlarT', style: 'margin-top:24px' }, tr('Bugun nima qilasiz?')),
    h('div', { id: 'ishlar' }, ...ISHLAR().map(x => {
      const b = h('button', { type: 'button', class: 'ish', 'data-ish': x.k, style: `--svc:${C[x.svc]}`, onclick: x.go },
        h('span', { class: 'ish-h' }, h('span', { class: 'ish-ic', 'aria-hidden': 'true' }), h('span', { class: 'ish-tag' }, x.tag)),
        h('b', {}, tr(x.t)), h('span', { class: 'ish-d' }, tr(x.d)),
        h('span', { class: 'svcbadge', style: `--svc:${C[x.svc]}` }, h('i'), tr(NAME[x.svc])));
      b.querySelector('.ish-ic')!.innerHTML = `<svg viewBox="0 0 24 24">${x.ic}</svg>`;
      return b;
    })),
    h('div', { id: 'ishlarYana' }, h('span', {}, `${tr('Yana')}:`),
      ...yana.map(([k, go]) => h('button', { type: 'button', 'data-svc': k, style: `--svc:${C[k]}`, onclick: go }, h('i'), tr(NAME[k])))));
}

/** Desktopda loyihalar roʻyxatidagi boshqa xizmat kartalari ham oʻz oynasida ochiladi (Master reja va Chizmadon — shu oynada) */
export function desktopCardLinks(): void {
  if (!isDesktop()) return;
  document.addEventListener('click', ev => {
    const e = ev as MouseEvent; if (e.defaultPrevented || e.button !== 0) return;
    const a = (e.target as Element)?.closest?.('a.card[data-svc]') as HTMLAnchorElement | null; if (!a || (e.target as Element).closest('button,input,label')) return;
    const k = a.dataset.svc as DeskSvc; if (k === 'chz' || !PAGE[k as SvcKind]) return;
    e.preventDefault(); openSvc(k, a.getAttribute('href')!);
  });
}
