/**
 * Desktop boshlash ekrani — Gemini «C · Ishdan boshlash» maketi (egasi tanlagan, 19.12.2026; 22.12 «oldin bunday kelishmagan edik» → maketga keltirildi).
 * Chapda: Loyihalarim, Namuna loyiha va 6 desktop xizmati; oʻrtada: «Bugun nima qilasiz?» (4 vazifa kartasi, «Yana»), qidiruv, «Fayldan ochish» va «Oxirgi loyihalar».
 * Faqat desktopda (ui/desktop.ts). Saytdagi «Loyihalarim» sahifasi oʻzgarmaydi.
 * main.ts dagi home() odatdagi sahifani chizadi, bu funksiya esa uning tayyor qismlarini (kartalar, hisob, fayl tugmasi, «Yangi loyiha» amallari) shu tartibga koʻchiradi —
 * shuning uchun loyiha kartalari, oʻchirish, bulut va yangi loyiha mantigʻi ikki joyda takrorlanmaydi.
 * Qabul testi: mr/tests/e2e/ishga_tushirish.spec.ts.
 */
import { h } from './dom';
import { tr, tf } from '../i18n';
import { logoSvg } from './logo';
import { ishlarEl } from './ishlar';

const SIDE: [k: string, name: string, c: string, own: boolean][] = [
  ['mr', 'Master reja', 'var(--ink)', false], ['ks', 'Koʻchasoz', '#4c5bd4', true], ['joy', 'Joyshunos', '#c0643a', true],
  ['bg', 'Bogʻshunos', '#4f8a3a', true], ['chz', 'Chizmadon', '#8b4a9c', false], ['ren', 'Render', '#c08a1e', true],
];
const RECENT = 4;
let showAll = false;
let q = '';

const CSS = `
body:has(#launcher){background-image:none}
#launcher{display:grid;grid-template-columns:232px minmax(0,1fr);min-height:100vh}
#launcher .dl-side{position:sticky;top:0;height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;padding:18px 12px;border-right:1px solid var(--line);background:var(--surface,#fff)}
#launcher .dl-logo{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;padding:4px 10px 16px;color:var(--ink)}
#launcher .dl-nav{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;padding:9px 12px;border-radius:10px;font-size:14px;color:var(--ink);text-decoration:none}
#launcher .dl-nav[aria-current]{background:var(--bg);border:1px solid var(--line);font-weight:600}
#launcher .dl-nav:hover{background:var(--fill)}
#launcher .dl-lbl{font:500 11px/1 var(--mono,ui-monospace,monospace);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);padding:20px 12px 8px}
#launcher .dl-svc i{width:7px;height:7px;border-radius:50%;background:var(--svc);margin-right:12px;flex:none}
#launcher .dl-svc span{margin-left:auto;font-size:11px;color:var(--ink-3)}
#launcher .dl-sp{flex:1}
#launcher .dl-acct{border-top:1px solid var(--line);padding-top:12px;display:flex}
#launcher .dl-main{padding:28px 32px 48px;background-color:var(--bg);background-image:radial-gradient(color-mix(in srgb,var(--ink) 13%,transparent) 1px,transparent 1.4px);background-size:22px 22px;min-width:0}
#launcher .dl-head{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}
#launcher .dl-head>div{flex:1 1 420px}
#launcher .dl-head h1{margin:0;font-size:30px;letter-spacing:-.02em}
#launcher .dl-head p{margin:6px 0 0;color:var(--ink-2);font-size:14px}
#launcher #projQ{width:220px}
#launcher .ishlar-wrap>h2{display:none}
#launcher #ishlar{margin-top:22px}
#launcher .dl-sec{display:flex;align-items:baseline;justify-content:space-between;margin:30px 0 10px}
#launcher .dl-sec h2{margin:0;font-size:16px}
#launcher #dlAll{all:unset;cursor:pointer;font:500 12px/1 var(--mono,ui-monospace,monospace);color:var(--ink-2)}
#launcher #dlAll:hover{color:var(--ink)}
#launcher #cards{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:1100px){#launcher #cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
#launcher .dl-rest{margin-top:8px}
`;
let cssOn = false;
function css(): void { if (cssOn) return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

/** Kartalarni qidiruv va «Hammasi» boʻyicha koʻrsatish: odatda faqat oxirgi 4 tasi */
function filterCards(grid: HTMLElement, btn: HTMLButtonElement): void {
  const all = [...grid.children] as HTMLElement[];
  const s = q.trim().toLowerCase();
  const hit = all.filter(c => !s || (c.querySelector('b')?.textContent ?? '').toLowerCase().includes(s));
  const vis = s || showAll ? hit : hit.slice(0, RECENT);
  for (const c of all) c.hidden = !vis.includes(c);
  btn.hidden = !!s || all.length <= RECENT;
  btn.textContent = showAll ? tr('Faqat oxirgilari') : tf('Hammasi · ${n}', { n: all.length });
}

/** home() chizgan sahifani desktop boshlash ekraniga aylantiradi */
export function desktopLauncher(root: HTMLElement): void {
  css();
  const old = root.querySelector('main.home') as HTMLElement | null; if (!old) return;
  const pick = <T extends Element>(sel: string) => old.querySelector(sel) as T | null;
  const acct = pick<HTMLElement>('.home-bar .sp ~ *');
  const openFile = pick<HTMLElement>('#openFile'), file = pick<HTMLElement>('#file');
  const grid = pick<HTMLElement>('#cards');
  // ulashilgan va bulutdagi loyihalar — «Hammasi» ostida, oʻz sarlavhasi bilan
  const rest = [...old.querySelectorAll('#sharedTitle, #sharedCards, #cloudCards')].map(e => (e.id === 'cloudCards' ? [e.previousElementSibling, e] : [e])).flat().filter(Boolean) as HTMLElement[];
  const allBtn = h('button', { type: 'button', id: 'dlAll' }) as HTMLButtonElement;
  const search = h('input', { type: 'search', class: 'input', id: 'projQ', placeholder: tr('Loyiha nomi'), 'aria-label': tr('Loyiha qidirish'), value: q }) as HTMLInputElement;
  const restBox = h('div', { class: 'dl-rest' }, ...rest);
  const sync = () => { if (grid) filterCards(grid, allBtn); restBox.hidden = !showAll || !!q.trim(); };
  search.oninput = () => { q = search.value; sync(); };
  allBtn.onclick = () => { showAll = !showAll; sync(); };
  // «Yangi loyiha» menyusining amallari (main.ts newIn): menyu koʻrinmaydi, chap paneldagi xizmat tugmalari shularni bosadi
  const acts = new Map([...old.querySelectorAll<HTMLButtonElement>('#newMenu [id^=newP-]')].map(b => [b.id.slice(5), b]));
  const newBtn = (k: string) => acts.get(k) ?? null;

  const side = h('aside', { class: 'dl-side', 'aria-label': tr('Xizmatlar') },
    h('div', { class: 'dl-logo' }, logoSvg(18), 'Archemistry Lab'),
    h('button', { type: 'button', class: 'dl-nav', 'aria-current': 'page', onclick: () => { showAll = true; q = ''; search.value = ''; sync(); } }, tr('Loyihalarim')),
    h('a', { class: 'dl-nav', id: 'sampleP', href: '#/namuna' }, tr('Namuna loyiha')),
    h('div', { class: 'dl-lbl' }, tf('Desktop xizmatlari (${n})', { n: SIDE.length })),
    ...SIDE.map(([k, name, c, own]) => h('button', { type: 'button', class: 'dl-nav dl-svc', id: `newP-${k}`, 'data-svc': k, style: `--svc:${c}`,
      title: own ? tr('Yangi loyiha — alohida oynada') : tr('Yangi loyiha'), onclick: () => newBtn(k)?.click() },
      h('i'), tr(name), own ? h('span', { 'aria-hidden': 'true' }, '↗') : '')),
    h('div', { class: 'dl-sp' }),
    acct ? h('div', { class: 'dl-acct' }, acct) : '');

  const main = h('main', { class: 'dl-main home2' },   // home2: loyiha kartalarining sahifadagi uslubi
    h('header', { class: 'dl-head' },
      h('div', {}, h('h1', {}, tr('Bugun nima qilasiz?')),
        h('p', {}, tr('Xizmat nomini yodlash shart emas: vazifani tanlang — kerakli xizmat toʻgʻri rejimda darhol ochiladi.'))),
      search, openFile ?? '', file ?? ''),
    ishlarEl(),
    h('div', { class: 'dl-sec' }, h('h2', {}, tr('Oxirgi loyihalar')), allBtn),
    grid ?? h('div', { class: 'empty', id: 'cards' }, h('span', {}, tr('Hali loyiha yoʻq. Yuqoridagi vazifalardan birini tanlang.'))),
    restBox);

  root.replaceChildren(h('div', { id: 'launcher' }, side, main));
  sync();
}
