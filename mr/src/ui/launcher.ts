/**
 * Desktop boshlash ekrani — Gemini «C · Ishdan boshlash» maketi (egasi tanlagan, 19.12.2026; 22.12 «oldin bunday kelishmagan edik» → maketga keltirildi).
 * Chapda: Loyihalarim, Namuna loyiha va desktop xizmatlari; oʻrtada: «Bugun nima qilasiz?» (4 vazifa kartasi, «Yana»), qidiruv, «Fayldan ochish» va «Oxirgi loyihalar».
 * 23.12 (egasi: «desktop versiyani ham bir xil uslubga olib kelish kerak»): saytning umumiy koʻrinishida — tekis fon, yirik sarlavha, kartada jonli chizma
 * (js/xizmat.js, bosh sahifadagi bilan bitta), izohsiz; xizmatlar 7 ta: Binokor qoʻshildi, Dizayn-kod va Yershunos yoʻq.
 * 23.12 (egasi: «unaqa scroll shart emas. Kirding, ishlading»): hammasi bitta ekranga sigʻadi — oʻlchamlar oyna balandligidan (vh), suriladigani faqat toʻliq roʻyxat.
 * Faqat ilovada (ui/desktop.ts: qobiq yoki saytdan oʻrnatilgan oyna). Saytdagi «Loyihalarim» sahifasi oʻzgarmaydi.
 * main.ts dagi home() odatdagi sahifani chizadi, bu funksiya esa uning tayyor qismlarini (kartalar, hisob, fayl tugmasi, «Yangi loyiha» amallari) shu tartibga koʻchiradi —
 * shuning uchun loyiha kartalari, oʻchirish, bulut va yangi loyiha mantigʻi ikki joyda takrorlanmaydi.
 * Qabul testi: mr/tests/e2e/ishga_tushirish.spec.ts.
 */
import { h } from './dom';
import { tr, tf } from '../i18n';
import { logoSvg } from './logo';
import { ishlarEl, jonliChizma } from './ishlar';
import { isDesktop, openSvc } from './desktop';

const SIDE: [k: string, name: string, own: boolean][] = [
  ['mr', 'Master reja', false], ['ks', 'Koʻchasoz', true], ['joy', 'Joyshunos', true], ['bg', 'Bogʻshunos', true],
  ['bin', 'Binokor', true], ['chz', 'Chizmadon', false], ['ren', 'Render', true],
];
const RECENT = 4;
let showAll = false;
let q = '';

const CSS = `
body:has(#launcher){background-image:none}
#launcher{--dl-l:var(--sd-l,var(--line));display:grid;grid-template-columns:minmax(216px,max-content) minmax(0,1fr);height:100vh;overflow:hidden;background:var(--bg)}
#launcher .dl-side{height:100vh;overflow-y:auto;scrollbar-width:none;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;padding:14px 12px;border-right:1px solid var(--dl-l)}
#launcher .dl-logo{display:flex;align-items:center;gap:10px;font-weight:600;font-size:14px;letter-spacing:-.01em;padding:4px 10px 18px;color:var(--ink)}
#launcher .dl-nav{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;border-radius:10px;font-size:14px;white-space:nowrap;color:var(--ink);transition:background .15s}
#launcher .dl-nav[aria-current]{font-weight:600}
#launcher .dl-nav:hover{background:var(--fill)}
#launcher .dl-nav:active{background:var(--fill-2,var(--fill))}
#launcher .dl-nav:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}
#launcher .dl-svcs{display:flex;flex-direction:column;gap:2px;margin-top:14px;padding-top:14px;border-top:1px solid var(--dl-l)}
#launcher .dl-svc i{transition:transform .25s var(--spring,ease)}
#launcher .dl-svc:hover i{transform:scale(1.18)}
#launcher .dl-svc span{margin-left:auto;font-size:12px;color:var(--muted);opacity:0;transform:translate(-4px,4px);transition:.2s}
#launcher .dl-svc:is(:hover,:focus-visible) span{opacity:1;transform:none}
#launcher .dl-sp{flex:1}
#launcher .dl-acct{display:flex}
#launcher .dl-main{box-sizing:border-box;padding:14px 40px clamp(8px,2.4vh,40px);min-width:0;max-width:1680px;height:100vh;overflow-y:auto}
#launcher .dl-bar{display:flex;justify-content:flex-end;align-items:center;gap:8px;min-height:40px}
#launcher .dl-bar .btn{height:40px;min-height:0;padding:0 14px;border-radius:12px;font-size:14px}
#launcher #projQ{width:220px;height:40px;border-radius:12px;box-sizing:border-box}
#launcher .dl-main h1{margin:clamp(4px,3.4vh,60px) 0 0;font-size:clamp(30px,min(4.6vw,8.5vh),72px);line-height:1;font-weight:700;letter-spacing:-.045em;text-wrap:balance}
#launcher .ishlar-wrap>h2{display:none}
#launcher #ishlar{margin-top:clamp(14px,3.4vh,36px)}
#launcher .ish .ish-ch{height:clamp(84px,20vh,230px)}
#launcher .ish b{margin-top:clamp(6px,1.4vh,12px)}#launcher .ish .ish-t{margin-top:clamp(0px,.6vh,5px)}
@media (max-height:719px){#launcher #ishlarYana{display:none}}
#launcher .dl-sec{display:flex;align-items:center;gap:16px;margin:clamp(12px,3.4vh,52px) 0 clamp(8px,1.6vh,14px)}
#launcher .dl-sec h2{margin:0;font-size:16px;font-weight:600;letter-spacing:-.01em}
#launcher .dl-sec h2{margin-right:auto}
#launcher #cloudBar{margin:-6px 0!important;gap:12px!important}#launcher #cloudBar .btn{height:32px;min-height:0;border-radius:10px}#launcher #cloudMove:disabled{display:none}
#launcher #dlAll{all:unset;cursor:pointer;font-size:13px;color:var(--muted)}
#launcher #dlAll:is(:hover,:focus-visible){color:var(--ink);text-decoration:underline;text-underline-offset:3px}
#launcher .dl-bosh{margin:0;font-size:14px;color:var(--muted)}
#launcher .cards{grid-template-columns:repeat(4,minmax(0,1fr));gap:24px 20px;margin-top:0}
@media (max-width:900px){#launcher .cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
#launcher .card>:is(b,.t-small){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
#launcher .card,#launcher .card:hover{gap:3px;padding:0;overflow:visible;border:0;border-radius:0;background:transparent;box-shadow:none;transform:none}
#launcher .card>*:not(.thumb,.card-more){margin-left:0;margin-right:0;padding:0}
#launcher :is(.card b,.card .svcbadge,.card .t-small,.dl-svc){line-height:1.35}
#launcher .card .thumb{height:clamp(52px,13.5vh,170px);margin:0 0 clamp(5px,1.2vh,10px);border:0;border-radius:12px;overflow:hidden;background-color:transparent;background-image:none;box-shadow:0 0 0 1px var(--dl-l);transition:box-shadow .2s}
#launcher .card:hover .thumb{box-shadow:0 0 0 1.5px var(--ink)}
#launcher .card .card-more{right:6px;top:6px;border-radius:8px;box-shadow:none;opacity:0;transition:opacity .15s}
#launcher .card:is(:hover,:focus-within,.more-on) .card-more{opacity:1}
#launcher .dl-rest{margin-top:24px}
#launcher.enter :is(h1,.ish,#ishlarYana,.dl-sec){animation:dl-kir .6s cubic-bezier(.16,1,.3,1) both;animation-delay:calc(var(--i,0) * 60ms)}
@keyframes dl-kir{from{opacity:0;transform:translateY(16px)}}
@media (prefers-reduced-motion:reduce){#launcher.enter *{animation:none!important}}
`;
let cssOn = false, kirdi = false;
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
  const bulut = pick<HTMLElement>('#cloudBar');   // bulutdagi hajm va «Tanlanganlarni bulutga koʻchirish» — kartadagi belgi shu tugma bilan ishlaydi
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
    h('div', { class: 'dl-logo' }, logoSvg(20), 'Archemistry Lab'),
    h('button', { type: 'button', class: 'dl-nav', 'aria-current': 'page', onclick: () => { showAll = true; q = ''; search.value = ''; sync(); } }, tr('Loyihalarim')),
    h('a', { class: 'dl-nav', id: 'sampleP', href: '#/namuna' }, tr('Namuna loyiha')),
    h('div', { class: 'dl-svcs' }, ...SIDE.map(([k, name, own]) => h('button', { type: 'button', class: 'dl-nav dl-svc', id: `newP-${k}`, 'data-svc': k,
      title: own && isDesktop() ? tr('Yangi loyiha — alohida oynada') : tr('Yangi loyiha'), onclick: () => (k === 'bin' ? openSvc('bin', './binokor.html') : newBtn(k)?.click()) },
      h('i', { class: 'bl' }), tr(name), own && isDesktop() ? h('span', { 'aria-hidden': 'true' }, '↗') : ''))),
    h('div', { class: 'dl-sp' }),
    acct ? h('div', { class: 'dl-acct' }, acct) : '');

  const main = h('main', { class: 'dl-main home2' },   // home2: loyiha kartalarining sahifadagi uslubi
    h('header', { class: 'dl-bar' }, search, openFile ?? '', file ?? ''),
    h('h1', {}, tr('Bugun nima qilasiz?')),
    ishlarEl(),
    h('div', { class: 'dl-sec', style: '--i:5' }, h('h2', {}, tr('Oxirgi loyihalar')), bulut ?? '', allBtn),
    grid ?? h('p', { class: 'dl-bosh', id: 'cards' }, tr('Hali loyiha yoʻq. Yuqoridagi vazifalardan birini tanlang.')),
    restBox);

  root.replaceChildren(h('div', { id: 'launcher', class: kirdi ? null : 'enter' }, side, main));
  kirdi = true; sync(); jonliChizma(main);
}
