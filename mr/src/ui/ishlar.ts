/**
 * «Bugun nima qilasiz?» — Loyihalarim tepasidagi vazifa kartalari (19.12.2026, egasi tanlagan Gemini «C · Ishdan boshlash» maketi).
 * Qabul testi: mr/tests/e2e/ishga_tushirish.spec.ts. Odam xizmat nomini yodlamaydi: vazifani tanlaydi — kerakli xizmat kerakli rejimda ochiladi.
 * Hech narsa olib tashlanmagan: «Yangi loyiha» menyusi, namuna va fayl — joyida.
 * 23.12: kartada izoh oʻrniga xizmatning jonli chizmasi (bosh sahifadagi js/xizmat.js), sayt bilan bir xil koʻrinish.
 * Desktopda (ui/desktop.ts) xizmatlar oʻz oynasida ochiladi, ishga tushirish oynasi joyida qoladi.
 */
import { h } from './dom';
import { tr } from '../i18n';
import { newMrProject, blankProject, type Project } from '../core/doc';
import { putProject } from '../storage/db';
import { createSvc, listSvc, type SvcKind } from '../storage/svcprojects';
import { setRejim, REJIM_STEPS } from './rejim';
import { isDesktop, openSvc, type DeskSvc } from './desktop';

const C = { mr: 'var(--ink)', ks: '#4c5bd4', joy: '#c0643a', bg: '#4f8a3a', chz: '#8b4a9c', ren: '#c08a1e', bin: '#c2416b' } as const;
const NAME = { mr: 'Master reja', ks: 'Koʻchasoz', joy: 'Joyshunos', bg: 'Bogʻshunos', chz: 'Chizmadon', ren: 'Render', bin: 'Binokor' } as const;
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

type Ish = { k: 'feas' | 'tez' | 'kesim' | 'joy'; svc: keyof typeof C; t: string; tag: string; /** js/xizmat.js dagi chizma */ m: string; go: () => void };
const ISHLAR = (): Ish[] => [
  { k: 'feas', svc: 'mr', t: 'Tezkor TIA', tag: `${REJIM_STEPS.feas.length} ${tr('qadam')}`, m: 'chz',
    go: () => void newMr('feas') },
  { k: 'tez', svc: 'mr', t: 'Dastlabki master reja', tag: `${REJIM_STEPS.tez.length} ${tr('qadam')}`, m: 'mr',
    go: () => void newMr('tez') },
  { k: 'kesim', svc: 'ks', t: 'Koʻcha kesimi', tag: tr('Tayyor'), m: 'ks',
    go: () => newSvc('ks', '&rejim=kesim') },
  { k: 'joy', svc: 'joy', t: 'Joy pasporti', tag: tr('Tahlil'), m: 'joy',
    go: () => newSvc('joy') },
];

const CSS = `
#ishlar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;margin-top:10px}
@media (max-width:900px){#ishlar{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ish{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;min-width:0}
.ish .ish-ch{position:relative;height:clamp(116px,20vh,190px);border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px var(--sd-l,var(--line));transition:box-shadow .2s}
.ish:hover .ish-ch{box-shadow:0 0 0 1.5px var(--ink)}
.ish:focus-visible .ish-ch{box-shadow:0 0 0 2px var(--ink)}
.ish:active .ish-ch{background:var(--fill)}
.ish .ish-ch :is(.xk,.xf){position:absolute;inset:0;display:block}
.ish .ish-ch canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ish b{margin-top:12px;font-size:17px;line-height:1.3;font-weight:600;letter-spacing:-.015em;color:var(--ink)}
.ish .ish-t{line-height:20px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px;font-size:13px;color:var(--muted)}
.ish .ish-t .svcbadge{line-height:20px;font-size:13px;color:var(--muted)}
#ishlarYana{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:22px}
#ishlarYana button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 14px 0 12px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--sd-l,var(--line));font-size:14px;font-weight:500;color:var(--ink);transition:box-shadow .2s,background .15s}
#ishlarYana button:hover{box-shadow:inset 0 0 0 1.5px var(--ink)}
#ishlarYana button:active{background:var(--fill)}
#ishlarYana button i{transition:transform .25s var(--spring,ease)}
#ishlarYana button:hover i{transform:scale(1.18)}
#ishlarYana button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
`;
let cssOn = false;
function css(): void { if (cssOn) return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

/** Kartalardagi jonli chizmalar: bosh sahifa bilan bitta dvigatel (js/xizmat.js); ochilganda 5 soniya, keyin faqat kursorga javob beradi */
export function jonliChizma(el: HTMLElement): void {
  const X = () => (window as unknown as { XIZMAT?: (e: Element) => void }).XIZMAT;
  if (X()) { el.querySelectorAll('.ish .xk').forEach(k => X()!(k)); return; }
  if (document.getElementById('sdXizmat')) return;
  const s = document.createElement('script'); s.id = 'sdXizmat'; s.src = '../js/xizmat.js?v=3'; document.head.append(s);
}

/** «Bugun nima qilasiz?» boʻlimi: 4 vazifa kartasi va qolgan xizmatlar (Bogʻshunos, Binokor, Chizmadon, Render) */
export function ishlarEl(): HTMLElement {
  css();
  const yana: [keyof typeof C, () => void][] = [['bg', () => newSvc('bg')], ['bin', () => openSvc('bin', './binokor.html')], ['chz', () => void newChz()], ['ren', () => newSvc('ren')]];
  return h('section', { class: 'ishlar-wrap st', 'aria-labelledby': 'ishlarT' },
    h('h2', { class: 't-title', id: 'ishlarT', style: 'margin-top:24px' }, tr('Bugun nima qilasiz?')),
    h('div', { id: 'ishlar' }, ...ISHLAR().map((x, i) => h('button', { type: 'button', class: 'ish', 'data-ish': x.k, style: `--svc:${C[x.svc]};--i:${i + 1}`, onclick: x.go },
      h('span', { class: 'ish-ch', 'aria-hidden': 'true' }, h('span', { class: 'xk', 'data-tinch': '', 'data-m': x.m, style: `--c:${C[x.svc]}` }, h('span', { class: 'xf' }, h('canvas', {})))),
      h('b', {}, tr(x.t)),
      h('span', { class: 'ish-t' }, h('span', { class: 'svcbadge', 'data-svc': x.svc, style: `--svc:${C[x.svc]}` }, h('i', { class: 'bl' }), tr(NAME[x.svc])), h('span', {}, x.tag))))),
    h('div', { id: 'ishlarYana', style: '--i:5' },
      ...yana.map(([k, go]) => h('button', { type: 'button', 'data-svc': k, style: `--svc:${C[k]}`, onclick: go }, h('i', { class: 'bl' }), tr(NAME[k])))));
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
