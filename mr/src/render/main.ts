/**
 * Render studiyasi — app/render.html. Kanvasdagi «Render studiyasi — maket» (R-1, R-2, R-3).
 *   Kirish: asos rasm (geometriya va kadr) + 4 tagacha referens (uslub · material · yorugʻlik · kontekst).
 *   Render: uslub, asosga sodiqlik, soʻrov, variantlar, sifat (Seedream 5 Lite · GPT Image 2 2K/4K · Nano Banana 3) → server navbati (fal.ai, markaziy kalit), tanga bilan.
 *   13.11 (Render 1-bosqich): kalit maydonlari va provayder tanlovi yoʻq; kadr 2048 px WebP qilib R2 ga yuklanadi, holat har 3 s soʻraladi,
 *   tarix serverdan (IndexedDB — faqat eskiz keshi).
 *   Natija: asl bilan solishtirish, PNG, Chizmadonga, asos yoki referens qilish.
 * Eski «Bino studiyasi» (bino.html: fasad, hajm, kvartiralar) va AI render oynasi — «Toʻliq asboblar»da qoladi (0-qoida).
 */
import { scoped, ctxProject, projectHref } from '../core/projctx';
import { xizmatlarNav } from '../ui/xizmatlar';
import { isLegacySvc, isSvcId } from '../storage/svcprojects';
import { setSvcThumb, shrink as shrinkThumb } from '../storage/svcthumb';
import { svcWatch } from '../storage/cloud';
// 3b-1: loyiha ichida — holat oʻzgarsa, loyiha bulutda boʻlsa bulutga yuboriladi
{ const p = ctxProject(); if (p) svcWatch(p); }
import { userMenu, openSettings } from '../ui/settings';   // 08.12: bitta Sozlamalar (til, tema, hisob)
import { isOwner } from '../core/wm';
import '../ui/ds2.css';
import './render.css';
import './sodda.css';
import { h, svgIcon, toast } from '../ui/dom';
import { kolba, sirkul } from '../ui/kolba';
import { RANG } from '../ui/parda';
import { Burchak, Kutish, type Ish } from './kutish';
import { Simlar, tinch, type Sim } from '../ui/sim';
import { qurilma, toliqTanla, toliqmi } from '../ui/telefon/qurilma';
import type { RenHost, RenEkran } from './umumiy';
import { Doska, type Model, type Qator, type Qoshma, type Tugun } from './doska';
import { mrBackBtn } from '../ui/mrback';
import { sahnaBtn } from '../ui/sahna';   // 16.12: sahna rejimi (P / Esc) — Koʻchasoz, Joyshunos kabi; Renderda sarlavha va yozish qatori yashirinadi
import { logoSvg } from '../ui/logo';
import { onTheme } from '../ui/theme';
import { tr, tf, getLang, setLang, onLang } from '../i18n';
import { cacheGet, cachePut } from '../storage/db';
import { STY, STY_GROUPS, VIEWS, SUBJECTS, PLUS_ENGINES, plusFor, FIDELITY, ROLES, PERSONAS, PERSONA_GROUPS, FASLLAR, personaSrc, faslFor, loadState, saveState, shrink, type RefRole, type Subject, type Fidelity, type Fasl } from './providers';
import { ENGINES, LAB, UP_MODES, UPS_BY, upOf, renderApi, toUpload, waitJob, type Engine, type UpMode, type UploadMode, type Job, type JobBody, type RenderCfg } from './api';
import { ApiError, check } from '../account/session';
import { apiBase } from '../account/config';
import { ensureLogin } from '../account/gate';
import { listSrc, listOut, addSrc, delSrc, addOut, delOut, takeInbox, type RenderSrc, type RenderOut, type From } from './inbox';
import { fixMarks, type ZoneMaps } from './zonacheck';
import type { ZoneRun } from './zona-ui';
import type { BgOpen } from './belgilab-ui';
import { initStats, track } from '../core/stats';
initStats('ren');

const ICON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  up: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
};
const ic = (d: string) => svgIcon(d);
const FROM: Record<From, [string, string]> = { mr: ['Master reja', 'var(--svc-mr)'], ks: ['Koʻchasoz', 'var(--svc-ks)'], joy: ['Joyshunos', 'var(--svc-joy)'], chz: ['Chizmadon', 'var(--svc-chz)'], bg: ['Bogʻshunos', 'var(--svc-bg)'], fayl: ['Fayldan', 'var(--faint)'], natija: ['Natijadan', 'var(--svc-ren)'] };
const MAX_REFS = 4;

/* ---------------- holat ---------------- */
const A = loadState();
interface Ref { id: string; img: string; name: string; role: RefRole }
let SRC: RenderSrc[] = [], OUT: RenderOut[] = [], REFS: Ref[] = [];
let baseId = (() => { try { return localStorage.getItem(scoped('render-base')) || ''; } catch { return ''; } })();
let view: 'asos' | 'natija' | 'cmp' = 'asos', busy = false, prog = '', err = '', needBuy = false, pickOpen = false, roleOpen = -1, allOuts = false, pplOpen = false, pplFasl: Fasl | '' = '';
/** Server sozlamasi (null — hali olinmagan yoki server javob bermadi) */
let CFG: RenderCfg | null = null;
const FULL = new Map<string, { url: string; t: number }>();   // ish → toʻliq rasm havolasi (1 soat amal qiladi)
const loadingFull = new Map<string, Promise<string | undefined>>();
const UP = new Map<string, { key: string; w: number; h: number }>();   // mahalliy rasm → R2 kaliti (sessiya davomida qayta yuklanmaydi)
const FOLLOW = new Set<string>();         // kuzatilayotgan ishlar
const HIDDEN_K = 'ren-hidden';
const hidden = (): string[] => { try { return JSON.parse(localStorage.getItem(HIDDEN_K) || '[]') as string[]; } catch { return []; } };
const DEF_COINS: Record<Engine, number> = { magi2: 5, hwan: 8, muse2: 4, vup: 1, vup4k: 3, film: 4, fast: 1, pro: 2, pro4k: 4, nbpro: 2, nb3: 2, qwen: 1, kontext: 1, seedream5: 1, gptimg: 2, up2: 1, up3: 1, up4: 1, um2: 2, um3: 3, um4: 3, ui2: 2, ui3: 3, ui4: 3, real3: 8, real4: 12, enhance: 2 };
const coinsOf = (e: Engine) => CFG?.engines?.[e]?.coins ?? DEF_COINS[e];
/** 12.12: Animatsiya serverda bor — hozircha faqat egasiga (lab); boshqalarga «tez orada». Konfig hali kelmagan boʻlsa — ochiq */
const vidOn = (): boolean => vidEngs().length > 0;
/** 12.12 (egasi): ikki video modeli — Magi 2 (aylanishda eng yaxshi) va Happy Wan (geometriyani eng aniq saqlaydi), 1080p; konfigda borlari */
/* 12.12 13:30 egasi: «falda boʻlsa ularniyam qoʻshaylik, test qilaylik» — FLUX 3.1 Video va Happy Wan (sinov uchun) */
/* 17.12 egasi: Muse Video 2 (Meta) — 720p, ovozli, eng arzon */
type VidEng = 'magi2' | 'hwan' | 'muse2';
const VID_D: Record<VidEng, string> = { magi2: 'aylanishda eng yaxshi', hwan: 'binolarni eng aniq saqlaydi', muse2: 'ovozli, eng arzon' };
const VID_M: Record<VidEng, { n: string; q: string }> = { magi2: { n: 'Magi 2', q: '1080p' }, hwan: { n: 'Happy Wan', q: '1080p' }, muse2: { n: 'Muse Video 2', q: '720p' } };
const vidEngs = (): VidEng[] => (['magi2', 'hwan', 'muse2'] as const).filter(e => !CFG || !!CFG.engines?.[e]);
const vidEng0 = (): VidEng => vidEngs()[0] ?? 'magi2';
let upBusy = '', upFrom = '', upT = 0;
/** Ketayotgan ish qaysi asosdan, nechta rasm va nechtasi tayyor (burchakdagi foiz uchun); KELDI — hali koʻrsatilmagan yangi natijalar */
let ISHN = { src: '', n: 1, bitdi: 0, t0: 0, t: 0 }; const KELDI = new Set<string>();
const ishBoshi = (src: string, n = 1): void => { const t0 = performance.now(); ISHN = { src, n, bitdi: 0, t0, t: t0 }; };
const UPM_K = 'ren-up-mode';
let upMode: UpMode = (() => { try { const v = localStorage.getItem(UPM_K); return v === 'm' || v === 'i' || v === 'r' ? v : 'a'; } catch { return 'a'; } })();
/** 16.12: «Realizm» (real3/real4) — server konfigida boʻlsagina (17.12 dan hammaga, 8 / 12 tanga) */
const realOn = (): boolean => !!CFG?.engines?.real3;
const upModes = () => UP_MODES.filter(m => m[0] !== 'r' || realOn());
const upModeNow = (): UpMode => (upMode === 'r' && !realOn() ? 'a' : upMode);
/** Natija nomidagi yorliq: «×2» (Aniq — avvalgidek) yoki «×2 · Muvozanat» */
const upLabel = (e: string): string => { const u = upOf(e); if (!u) return ''; return u[0] === 'a' ? u[1] : `${u[1]} · ${tr((UP_MODES.find(x => x[0] === u[0]) ?? UP_MODES[0])[1])}`; };
const engName = (e: string) => {
  if (upOf(e)) return `${tr('Kattalashtirish')} ${upLabel(e)}`;
  if (e === 'vup') return `${VID_M.muse2.n} · 1080p`;
  if (e === 'vup4k') return tr('Video · 4K');
  if (e === 'enhance') return tr('Tiniqlashtirish'); if (e === 'film') return 'Muse Video 2 · Film'; if (e in VID_M) return VID_M[e as VidEng].n; const l = LAB.find(x => x[0] === e); return l ? l[1] : tr((ENGINES.find(x => x[0] === e) ?? ENGINES[1])[1]); };
let viewer: { id: string; mode: 'natija' | 'cmp' | 'yon' } | null = null;
const base = () => SRC.find(s => s.id === baseId) ?? null;
const setBase = (id: string) => { baseId = id; allOuts = false; try { localStorage.setItem(scoped('render-base'), id); } catch { /* */ } const s = base(); if (s && s.subj) A.subj = s.subj; view = 'asos';
  if ((s?.from === 'bg' && s.hint) || (s?.from === 'ks' && s.mask)) { A.engine = 'nb3'; save(); }   // 16.12 (egasi): Bogʻshunos hovlisi va Koʻchasoz zona xaritasi — tavsif promptga, Nano Banana 3 oʻzi tanlanadi
  // 23.11: Loyihalarim kartasi — natija boʻlmasa asos rasm
  if (s?.img && !OUT.length) void shrinkThumb(s.img).then(u => setSvcThumb(ctxProject(), u)); };
const saveRefs = () => { void cachePut('render-refs', REFS).catch(() => {}); };
const save = () => saveState(A);

/* ---------------- qobiq ---------------- */
const root = document.getElementById('ren')!;
/** 23.12: telefon va planshetda oʻz ekrani (telefon.ts): holat va ishlar shu fayldan, faqat koʻrinish boshqa. «Toʻliq koʻrinish» — kompyuterdagi ekran */
const QR = qurilma(), QUR = QR !== 'kompyuter';
let EKRAN: RenEkran | null = null;
/** Xizmatning oʻz ekrani koʻrinmaydi: telefon va planshet ekrani uning oʻrnida; planshetdagi «Taxta» — kompyuterdagi taxtaning oʻzi */
const yopiq = (): boolean => QUR && !(QR === 'planshet' && MODE === 'taxta');
const header = h('header', { class: 'eko glass' });
const left = h('aside', { class: 'ren-lp panel', id: 'renLeft', 'aria-label': tr('Kiritish') });
const stage = h('main', { class: 'ren-stage', id: 'renStage' });
const right = h('aside', { class: 'ren-rp panel', id: 'renRight', 'aria-label': tr('Render') });
const over = h('div', { class: 'ren-over', id: 'renView', hidden: true });
const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, id: 'renFile' }) as HTMLInputElement;
let fileFor: 'base' | 'ref' = 'base';
const oldBody = h('div', { class: 'ren-body' }, left, stage, right);
/* 11.12 (egasi: «Arco kabi sodda», tanlov 1-2-5-6-8) — sodda koʻrinish, PROTOTIP. Pastda «SODDA KOʻRINISH» boʻlimi.
   Avvalgi uch ustun oʻzgarmagan: sarlavhadagi «Yangi | Avvalgi» (?ui=sodda|eski, localStorage «ren-ui») */
const MODE_K = 'ren-mode';
/** Egasi 11.12 23:03: «Avvalgi tugmasi kerak emas» — sodda koʻrinish yagona. Eski uch ustunli koʻrinish foydalanuvchiga chiqmaydi:
 *  faqat eski e2e sinovlari uchun (localStorage ren-ui-test=eski). PR da sinovlar yangi koʻrinishga koʻchiriladi va eski kod olib tashlanadi. */
const SODDA = (() => { try { return localStorage.getItem('ren-ui-test') !== 'eski'; } catch { return true; } })();
let MODE: 'sahna' | 'taxta' = (() => { try { return QUR ? 'sahna' : localStorage.getItem(MODE_K) === 'taxta' ? 'taxta' : 'sahna'; } catch { return 'sahna'; } })();
const rs = h('div', { class: 'rs-body', id: 'rsBody', hidden: true });
/* 22.12 (egasi: «tugmalar bir-biriga chiroyli bogʻlansin»): rasm va tugmalar orasidagi simlar — bitta qatlam, mazmun (rsUy) uning ustida almashadi */
const rsUy = h('div', { class: 'rs-uy' });
const rsMain = h('div', { class: 'rs-main', id: 'rsMain' });
const SIM = new Simlar(rsMain, 'rs-simlar');
rsMain.append(SIM.past, SIM.svg, rsUy, SIM.ust);
const rsNote = h('div', { class: 'rs-note', id: 'rsNote' });
const rsTa = h('textarea', { class: 'rs-ta', id: 'rsTa', rows: 1, maxlength: 400, 'aria-label': tr('Tavsif') }) as HTMLTextAreaElement;
const rsRow = h('div', { class: 'rs-row', id: 'rsRow' });
const rsPop = h('div', { class: 'rs-pop', id: 'rsPop', hidden: true });
const rsDock = h('div', { class: 'rs-dock', id: 'rsDock' }, rsNote, h('div', { class: 'rs-cmp' }, rsTa, rsRow), rsPop);
const DSIM = new Simlar(rsDock, 'rs-dsim');
rsDock.prepend(DSIM.past, DSIM.svg); rsDock.append(DSIM.ust);
rs.append(rsMain, rsDock);
root.append(header, oldBody, rs, over, fileIn);

const tourName = () => getLang() === 'uz' ? 'AI Sayr' : getLang() === 'ru' ? 'ИИ-тур' : 'AI Tour';
const modelLabel=()=>getLang()==='uz'?'3D model':getLang()==='ru'?'3D-модель':'3D model';
async function openModel() {
  try {
    const {openModelStudio}=await import('./model/studio');
    const project=ctxProject();
    openModelStudio(!!(project&&CFG?.owner),async(shots,tour)=>{
      if(project!==ctxProject())throw Error('project');
      const added=await (await import('./inbox')).addModelViews(shots);
      SRC=await listSrc();
      TOPLAM=null;selOut='';startOff=true;VID=null;CHAIN=null;
      setBase(added[0].id);setMode('sahna');renderAll();
      if(tour)await openTour(added.map(s=>s.id));
    });
  }catch{toast(tr('Render vaqtincha ishlamayapti'));}
}
async function openTour(preferred?: string[]): Promise<void> {
  const project = ctxProject();
  if (!project || !CFG?.owner || document.getElementById('ai-sayr')) return;
  try {
    const { openSayr } = await import('./sayr/dialog');
    await openSayr(project, SRC, preferred);
  } catch { toast(tr('Render vaqtincha ishlamayapti')); }
}
function renderHeader(): void {
  header.replaceChildren(
    mrBackBtn('render'),
    h('a', { class: 'brand', href: '../index.html', title: tr('Bosh sahifa'), 'aria-label': 'Archemistry Lab' }, logoSvg(20)),
    h('span', { class: 'vr' }),
    xizmatlarNav('ren'),
    h('span', { class: 'sp' }),
    ...(SODDA ? [h('div', { class: 'rs-modes', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'rsMode' }, ...([['sahna', 'Sahna'], ['taxta', 'Taxta']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': MODE === k, 'data-mode': k, onclick: () => setMode(k) }, tr(n))))] : []),
    h('button', {type:'button',class:'btn btn-sm',id:'ren-model',onclick:()=>void openModel()},ic('<path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10"/>'),modelLabel()),
    ...(CFG?.owner && ctxProject() ? [h('button', { type: 'button', class: 'btn btn-sm', id: 'ren-sayr', onclick: () => void openTour() }, ic(IC2.slides), tourName())] : []),
    ...(SODDA ? [sahnaBtn()] : []),
    // 08.12 (egasi: bitta Sozlamalar): til, tema va hisob — bitta tugma (ui/settings.ts)
    userMenu('ren', { onLang: l => setLang(l) }),
  );
}

/* ---------------- chap panel: asos rasm va referenslar ---------------- */
function srcRow(s: RenderSrc, onPick: () => void, onDel?: () => void): HTMLElement {
  const [fn, fc] = FROM[s.from] ?? FROM.fayl;
  return h('div', { class: 'ren-src', 'data-src': s.id },
    h('button', { type: 'button', class: 'pick', 'aria-pressed': s.id === baseId, onclick: onPick },
      h('img', { src: s.img, alt: '' }),
      h('span', { class: 'tx' }, h('b', {}, s.name), h('span', {}, h('i', { style: `background:${fc}` }), tr(fn), s.w ? h('code', {}, `${s.w}×${s.h}`) : null))),
    onDel ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost icon-btn', 'aria-label': tr('Oʻchirish'), title: tr('Oʻchirish'), onclick: onDel }, ic(ICON.x)) : null);
}
/* 20.11 (PR-P): personajlar tanlovi — tizim personajlari referens sifatida («Odamlar» roli), fasl bilan */
const curFasl = (): Fasl => pplFasl || faslFor(A.sty);
async function addPersonas(ids: string[]): Promise<void> {
  const f = curFasl();
  for (const id of ids) {
    if (REFS.length >= MAX_REFS) { toast(tf('Referens ${n} tadan koʻp emas', { n: MAX_REFS })); break; }
    const rid = `p-${id}-${f}`; if (REFS.some(r => r.id === rid)) continue;
    const im = await shrink(personaSrc(id, f), 1536).catch(() => null);
    if (!im) { toast(tr('rasm ochilmadi')); continue; }
    REFS.push({ id: rid, img: im.url, name: tr((PERSONAS.find(p => p[0] === id) ?? [id, id])[1]), role: 'odamlar' });
  }
  if (REFS.length >= MAX_REFS) pplOpen = false;   // joy qolmadi — tanlov yopiladi
  saveRefs(); renderAll();
}
function delPersona(id: string, f: Fasl): void {
  REFS = REFS.filter(r => r.id !== `p-${id}-${f}`);
  saveRefs(); renderAll();
}
function pplPicker(): HTMLElement {
  const f = curFasl(), free = MAX_REFS - REFS.length;
  return h('div', { class: 'ren-ppl', id: 'ppl', role: 'dialog', 'aria-label': tr('Odamlar') },
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Fasl'), id: 'pplFasl' }, ...FASLLAR.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': f === k, 'data-fasl': k, onclick: () => { pplFasl = k; renderLeft(); } }, tr(n)))),
    // 17.12 (egasi): tanlangan karta qayta bosilsa — personaj referenslardan olinadi
    h('div', { class: 'ren-pplg' }, ...PERSONAS.map(([id, n]) => { const on = REFS.some(r => r.id === `p-${id}-${f}`); return h('button', { type: 'button', class: 'pp', 'data-persona': id, title: tr(n), 'aria-pressed': on, disabled: !on && free < 1, onclick: () => (on ? delPersona(id, f) : void addPersonas([id])) },
      h('img', { src: personaSrc(id, f), alt: '', loading: 'lazy' }), h('span', {}, tr(n))); })),
    h('div', { class: 'row' }, ...PERSONA_GROUPS.map(([g, ids]) => h('button', { type: 'button', class: 'btn btn-sm', 'data-pgroup': g, disabled: free < ids.length, onclick: () => void addPersonas(ids) }, tr(g), ' · ', String(ids.length)))),
    h('p', { class: 't-small' }, tr('AI bilan yasalgan personajlar, real shaxslar emas. Bir loyihada shu odamlarni tanlasangiz, barcha renderlarda ular takrorlanadi.')));
}
function renderLeft(): void {
  if (SODDA) { paintSodda(); return; }
  const b = base();
  const pick = pickOpen ? h('div', { class: 'ren-pickl', role: 'listbox', 'aria-label': tr('Yuborilganlar') },
    ...(SRC.length ? SRC.map(s => srcRow(s, () => { setBase(s.id); pickOpen = false; renderAll(); }, () => void (async () => { await delSrc(s.id); SRC = await listSrc(); if (baseId === s.id) setBase(SRC[0]?.id ?? ''); renderAll(); })())) : [h('p', { class: 't-small' }, tr('Hali hech narsa yuborilmagan. Master reja, Joyshunos yoki Koʻchasozdan «Render studiyasiga» bosing yoki fayl yuklang.'))])) : null;
  left.replaceChildren(
    h('h1', { class: 'ttl' }, tr('Kiritish')),
    h('section', { class: 'ren-sec' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Asos rasm — geometriya va kadr'))),
      b ? h('div', { class: 'ren-base' }, h('img', { src: b.img, alt: b.name }), h('div', { class: 'cap' }, h('i', { style: `background:${(FROM[b.from] ?? FROM.fayl)[1]}` }), h('b', {}, b.name), b.w ? h('code', {}, `${b.w}×${b.h}`) : null), h('div', { class: 'fr t-small' }, tr((FROM[b.from] ?? FROM.fayl)[0])))
        : h('button', { type: 'button', class: 'ren-empty', onclick: () => { fileFor = 'base'; fileIn.click(); } }, ic(ICON.up), tr('Asos rasmni yuklang (PNG, JPG)')),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-sm', id: 'srcPick', 'aria-expanded': pickOpen, onclick: () => { pickOpen = !pickOpen; renderLeft(); } }, tf('Yuborilganlardan · ${n}', { n: SRC.length })),
        h('button', { type: 'button', class: 'btn btn-sm', id: 'srcFile', onclick: () => { fileFor = 'base'; fileIn.click(); } }, tr('Fayldan'))),
      pick),
    h('section', { class: 'ren-sec' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Referenslar — uslub, material, yorugʻlik')), h('code', {}, `${REFS.length} / ${MAX_REFS}`)),
      h('div', { class: 'ren-refs' },
        ...REFS.map((r, i) => h('div', { class: 'ref', 'data-ref': i },
          h('div', { class: 'im' }, h('img', { src: r.img, alt: r.name }), h('button', { type: 'button', class: 'del', 'aria-label': tr('Referensni olib tashlash'), onclick: () => { REFS.splice(i, 1); saveRefs(); renderAll(); } }, ic(ICON.x))),
          h('button', { type: 'button', class: 'role', 'aria-haspopup': 'listbox', 'aria-expanded': roleOpen === i, onclick: () => { roleOpen = roleOpen === i ? -1 : i; renderLeft(); } }, tr((ROLES.find(x => x[0] === r.role) ?? ROLES[0])[1]), ic(ICON.chev)),
          roleOpen === i ? h('div', { class: 'ren-menu', role: 'listbox' }, ...ROLES.map(([k, n]) => h('button', { type: 'button', role: 'option', 'aria-selected': r.role === k, onclick: () => { r.role = k; roleOpen = -1; saveRefs(); renderLeft(); } }, tr(n)))) : null)),
        ...(REFS.length < MAX_REFS ? [h('button', { type: 'button', class: 'add', id: 'refAdd', onclick: () => { fileFor = 'ref'; fileIn.click(); } }, '+ ', tr('Referens')),
          h('button', { type: 'button', class: 'add', id: 'pplAdd', 'aria-expanded': pplOpen, onclick: () => { pplOpen = !pplOpen; renderLeft(); } }, '+ ', tr('Odamlar'))] : [])),
      pplOpen ? pplPicker() : null,
      h('p', { class: 't-small' }, tr('Har referensga rol bering: Uslub · Material · Yorugʻlik · Kontekst · Odamlar. Referens — fayldan yoki natija oynasidan («Referens qilish»).'))),
    h('span', { class: 'sp' }),
    /* avvalgi «Bino studiyasi» hozircha faqat egasiga (js/sinov.js) */
    isOwner() ? h('details', { class: 'ren-old' }, h('summary', {}, tr('Toʻliq asboblar (avvalgi koʻrinish)')),
      h('a', { href: '../bino.html' }, tr('Bino studiyasi'), ' — ', tr('fasad, hajm, kvartiralar, AI render'))) : '',
  );
}
fileIn.onchange = async () => {
  const f = fileIn.files?.[0]; fileIn.value = ''; if (!f) return;
  const url = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(f); });
  const sz = await imgSize(url);
  if (fileFor === 'ref') { if (REFS.length >= MAX_REFS) return; REFS.push({ id: `f${Date.now()}`, img: (await shrink(url, 1024)).url, name: f.name, role: REFS.length ? 'material' : 'uslub' }); saveRefs(); renderAll(); return; }
  const s = await addSrc({ name: f.name.replace(/\.[a-z]+$/i, ''), from: 'fayl', subj: A.subj!, img: url, w: sz.w, h: sz.h }); SRC = await listSrc(); setBase(s.id); renderAll();
};
function imgSize(src: string): Promise<{ w: number; h: number }> { return new Promise(ok => { const im = new Image(); im.onload = () => ok({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => ok({ w: 0, h: 0 }); im.src = src; }); }

/* ---------------- markaz: asos / oxirgi natija / solishtirish ---------------- */
function lastOut(): RenderOut | null { return OUT.find(o => o.srcId === baseId) ?? null; }
/** Toʻliq rasm: server natijasi — havola (keshda yoʻq boʻlsa eskiz), eski mahalliy natija — oʻzi */
function cachedFull(job: string): string | undefined {
  const c = FULL.get(job);
  return c && Date.now() - c.t < 45 * 60e3 ? c.url : undefined;
}
const fullOf = (o: RenderOut): string => (o.job ? cachedFull(o.job) ?? o.src : o.src);
/** Eskiz faqat koʻrish uchun. Faol kadr soʻralganda bir vaqtda bitta yangi havola olinadi. */
function freshImage(o: RenderOut): Promise<string | undefined> {
  const job = o.job;
  if (!job || o.vid) return Promise.resolve(o.src);
  const cached = cachedFull(job);
  if (cached) return Promise.resolve(cached);
  const pending = loadingFull.get(job);
  if (pending) return pending;
  const p = renderApi.job(job).then(j => {
    if (j.prompt && !o.prompt) o.prompt = j.prompt;
    if (j.out) FULL.set(job, { url: j.out, t: Date.now() });
    return j.out;
  }).catch(() => undefined).finally(() => loadingFull.delete(job));
  loadingFull.set(job, p);
  return p;
}
function cmpBox(before: string, after: string): HTMLElement {
  const box = h('div', { class: 'ren-cmp' }, h('img', { src: after, alt: tr('Natija') }), h('div', { class: 'b' }, h('img', { src: before, alt: tr('Asos') })), h('i', { class: 'bar' }, h('span', {}, '‹ ›')));
  const b = box.querySelector<HTMLElement>('.b')!, bar = box.querySelector<HTMLElement>('i')!, im = box.querySelector<HTMLImageElement>(':scope > img')!;
  // 16.12 (egasi: «surish joyi noto'g'ri»): oyna o'lchami o'zgarsa asl rasm eski o'lchamda qolib, natija bilan siljib ketardi —
  // endi har o'zgarishda qayta moslanadi (ResizeObserver); nisbati biroz farq qilsa ham ramkaga cho'ziladi (object-fit: fill), kesilmaydi
  const fit = () => { const bi = b.querySelector<HTMLImageElement>('img')!; bi.style.width = `${im.clientWidth}px`; bi.style.height = `${im.clientHeight}px`; };
  im.onload = fit; requestAnimationFrame(fit);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(im);
  const set = (x: number) => { b.style.width = `${x * 100}%`; bar.style.left = `${x * 100}%`; };
  /* 16.12 (egasi: «qo'yib yuborsam ham uzilmayapti»): ajratgich endi faqat bosib turilganda suriladi — qo'yib yuborilsa
     joyida qoladi (20.11 dagi «kursorga ergashish» bekor). Brauzer <img> ni «sudrab olib ketish»ni boshlamasin */
  box.querySelectorAll('img').forEach(i => { i.draggable = false; });
  box.ondragstart = e => e.preventDefault();
  let drag = false;
  const at = (e: PointerEvent) => { const r = box.getBoundingClientRect(); set(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); };
  box.onpointerdown = e => { if (e.button !== 0) return; drag = true; box.setPointerCapture(e.pointerId); at(e); };
  box.onpointerup = box.onpointercancel = box.onlostpointercapture = () => { drag = false; };
  box.onpointermove = e => { if (drag && e.buttons & 1 || drag && e.pointerType !== 'mouse') at(e); else drag = false; };
  box.tabIndex = 0; box.setAttribute('role', 'slider'); box.setAttribute('aria-label', tr('Asl va natija ajratgichi'));
  box.onkeydown = e => { const cur = parseFloat(b.style.width || '50') / 100; if (e.key === 'ArrowLeft') set(Math.max(0, cur - 0.05)); if (e.key === 'ArrowRight') set(Math.min(1, cur + 0.05)); };
  set(0.5); return box;
}
function renderStage(): void {
  if (SODDA) { paintSodda(); return; }
  const b = base(), o = lastOut();
  if (!b) { stage.replaceChildren(h('div', { class: 'ren-hello' }, h('h2', {}, tr('Render studiyasi')), h('p', {}, tr('Asos rasm — Master reja, Joyshunos yoki Koʻchasozdagi kadr yoki oʻzingizning rasmingiz. Model fayli kerak emas: AI rasm bilan ishlaydi.')), h('button', { type: 'button', class: 'btn btn-primary', onclick: () => { fileFor = 'base'; fileIn.click(); } }, ic(ICON.up), tr('Rasm yuklash')))); return; }
  const v = o ? view : 'asos';
  const body = v === 'cmp' && o ? cmpBox(b.img, fullOf(o)) : h('img', { class: 'ren-img', src: v === 'natija' && o ? fullOf(o) : b.img, alt: b.name });
  stage.replaceChildren(
    h('div', { class: 'ren-frame' }, body),
    h('div', { class: 'ren-top' },
      h('span', { class: 'chip big' }, tr(v === 'natija' ? 'Oxirgi natija' : 'Asos rasm'), b.w ? h('code', {}, `${b.w}×${b.h}`) : null),
      h('span', { class: 'sp' }),
      h('div', { class: 'seg sm glass', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'stView' },
        ...([['asos', 'Asos'], ['natija', 'Oxirgi natija'], ['cmp', 'Solishtirish']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': v === k, disabled: k !== 'asos' && !o, onclick: () => { view = k; renderStage(); } }, tr(n))))),
    h('div', { class: 'ren-tools glass' },
      h('button', { type: 'button', class: 'btn btn-sm', disabled: true, title: tr('Tez orada') }, tr('Hudud belgilash'), h('em', { class: 'soon' }, tr('tez orada'))),
      h('button', { type: 'button', class: 'btn btn-sm', id: 'stUp', disabled: !canUp(o) || !!upBusy, title: tr('Oxirgi natijani 2 marta kattalashtirish'), onclick: () => { if (o) void upscale(o, 'up2'); } }, tr('Kattalashtirish ×2'))),
    ...(busy ? [h('div', { class: 'ren-busy', role: 'status' }, kolba(RANG.ren, 44), prog)] : []),
  );
}

/* ---------------- oʻng panel: render sozlamalari ---------------- */
function renderRight(): void {
  if (SODDA) { paintSodda(); return; }
  const outs = allOuts ? OUT : OUT.filter(o => o.srcId === baseId), b = base(), own = !!CFG?.owner, off = !!CFG && !CFG.enabled;
  const price = (coinsOf(A.engine) + (plusFor(A) ? coinsOf('ui2') : 0)) * (A.n ?? 1);
  right.replaceChildren(
    h('div', { class: 'hd' }, h('h2', { class: 'ttl' }, tr('Render'))),   // 16.12 (egasi): Render endi beta emas
    h('div', { class: 'glabel' }, h('span', {}, tr('Nima tasvirlangan'))),
    h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Nima tasvirlangan'), id: 'subj' }, ...SUBJECTS.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.subj === k, onclick: () => { A.subj = k as Subject; save(); renderRight(); } }, tr(n)))),
    h('div', { class: 'glabel' }, h('span', {}, tr('Uslub'))),
    h('div', { class: 'ren-sty', id: 'sty' }, ...STY_GROUPS.map(([g, ids]) => h('div', { class: 'ren-styg', 'data-styg': g },
      h('span', { class: 't-small' }, tr(g)),
      h('div', { class: 'tiles c2' }, ...ids.map(k => [k, (STY.find(x => x[0] === k) ?? [k, k])[1]] as const).map(([k, n]) => h('button', { type: 'button', class: 'tile', 'aria-pressed': A.sty === k, 'data-sty': k, onclick: () => { A.sty = A.sty === k && REFS.length ? '' : k; save(); renderRight(); } }, tr(n))))))),
    h('div', { class: 'glabel' }, h('span', {}, tr('Asosga sodiqlik'))),
    h('div', { class: 'seg', role: 'group', 'aria-label': tr('Asosga sodiqlik'), id: 'fid' }, ...FIDELITY.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.fid === k, onclick: () => { A.fid = k as Fidelity; save(); renderRight(); } }, tr(n)))),
    h('p', { class: 't-small' }, tr(A.fid === 'qatiy' ? 'Binolar soni, qavatlar, joylashuv va kamera oʻzgarmaydi.' : A.fid === 'muvozanat' ? 'Hajm va kamera saqlanadi; fasad detallari, materiallar va obodonlashtirish qoʻshiladi.' : 'Asos — umumiy kompozitsiya; detallar va muhitni model erkin toʻldiradi.')),
    h('label', { class: 'glabel', for: 'renExtra' }, h('span', {}, tr('Qoʻshimcha tavsif (ixtiyoriy)'))),
    (() => { const t = h('textarea', { class: 'input ren-ta', id: 'renExtra', rows: 2, maxlength: 400, placeholder: tr('masalan: fasadlar terrakota gʻisht, hovlida bolalar maydonchasi') }) as HTMLTextAreaElement; t.value = A.extra; t.oninput = () => { A.extra = t.value; save(); }; return t; })(),
    h('div', { class: 'glabel' }, h('span', {}, tr('Sifat'))),
    h('div', { class: 'seg ren-eng', role: 'group', 'aria-label': tr('Sifat'), id: 'eng' }, ...ENGINES.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.engine === k, 'data-eng': k, onclick: () => { A.engine = k; save(); renderRight(); } },
      tr(n), own ? null : h('code', {}, String(coinsOf(k)))))),
    ...(own && LAB.some(([k]) => CFG?.engines?.[k]) ? [
      h('div', { class: 'glabel' }, h('span', {}, tr('Sinov modellari (faqat egasi)'))),
      h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Sinov modellari (faqat egasi)'), id: 'engLab' }, ...LAB.filter(([k]) => CFG?.engines?.[k]).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.engine === k, 'data-eng': k, onclick: () => { A.engine = k; save(); renderRight(); } }, n)))] : []),
    h('p', { class: 't-small' }, LAB.some(([k]) => k === A.engine) ? engName(A.engine) : tr(A.engine === 'fast' ? 'Seedream 5 Lite — eskiz va variantlar uchun, taxminan 20 soniya.' : A.engine === 'pro' ? 'GPT Image 2 · 2K — geometriya va materiallar aniqroq, taxminan 40 soniya.' : A.engine === 'nb3' ? 'Nano Banana 3 — uslublar va grafika uchun eng kuchli, taxminan 30 soniya.' : 'GPT Image 2 · 4K — taqdimot va chop etish uchun, taxminan 1 daqiqa.')),
    ...(PLUS_ENGINES.includes(A.engine) && (!A.sty || STY_GROUPS[0][1].includes(A.sty)) ? [h('button', { type: 'button', class: 'ren-plus', id: 'renPlus', 'aria-pressed': !!A.plus, title: tr('Render tayyor boʻlgach «Ijodiy» ×2 kattalashtirish avtomatik bajariladi: teksturalar, soyalar va mayda detallar qoʻshiladi, geometriya saqlanadi.'), onclick: () => { A.plus = !A.plus; save(); renderRight(); } },
      h('b', {}, 'Foto+'), ' ', h('span', {}, tr('realizm · Ijodiy ×2')), own ? null : h('em', {}, `+${tf('${c} tanga', { c: coinsOf('ui2') })}`))] : []),
    h('div', { class: 'ren-row' }, h('span', { class: 'glabel' }, h('span', {}, tr('Variantlar'))),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Variantlar soni'), id: 'nVar' }, ...[1, 2, 4].map(n => h('button', { type: 'button', 'aria-pressed': A.n === n, onclick: () => { A.n = n; save(); renderRight(); } }, String(n))))),
    ...(off ? [h('p', { class: 'note warn', id: 'renOff', role: 'status' }, tr('Render vaqtincha ishlamayapti'))] : []),
    h('button', { type: 'button', class: 'btn btn-primary btn-lg btn-block', id: 'renGo', disabled: busy || !b || off, onclick: () => void go() }, busy ? sirkul(16) : ic(ICON.spark),
      busy ? prog : A.n! > 1 ? tf('Render qilish · ${n} variant', { n: A.n! }) : tr('Render qilish'),
      busy || own ? null : h('em', { class: 'ren-price' }, tf('${c} tanga', { c: price }))),
    ...(err ? [h('p', { class: 'note bad', id: 'renErr', role: 'alert' }, err)] : []),
    ...(needBuy ? [h('button', { type: 'button', class: 'btn btn-sm btn-block', id: 'renBuy', onclick: () => void import('../account/buy').then(m => m.buyDialog()) }, tr('Tanga sotib olish'))] : []),
    h('div', { class: 'glabel' }, h('span', {}, tr(allOuts ? 'Hamma natijalar' : 'Natijalar')),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'outAll', 'aria-pressed': allOuts, title: tr('Hamma natijalar'), onclick: () => { allOuts = !allOuts; renderRight(); } }, h('code', {}, `${OUT.filter(o => o.srcId === baseId).length} / ${OUT.length}`))),
    outs.length ? h('div', { class: 'ren-gal', id: 'renGal' }, ...outs.map(o => h('button', { type: 'button', 'aria-label': o.name, title: o.name, onclick: () => openViewer(o.id) }, h('img', { src: o.src, alt: '' }))))
      : h('p', { class: 't-small' }, tr('Natijalar shu yerda chiqadi. Bosing — kattalashtirish, asl bilan solishtirish, Chizmadonga.')),
  );
}

/* ---------------- render (server navbati) ---------------- */
const sleep = (ms: number) => new Promise(ok => setTimeout(ok, ms));
/** 18.11: R2 da CORS yoʻq — fayl baytlari server orqali (/render/jobs/:id/file); oʻxshamasa toʻgʻridan-toʻgʻri */
const fileUrl = (job: string, role: 'out' | 'thumb' = 'out', dl = false) => `${apiBase()}/render/jobs/${encodeURIComponent(job)}/file?role=${role}${dl ? '&dl=1' : ''}`;
async function jobBlob(job: string, role: 'out' | 'thumb', direct?: string): Promise<Blob> {
  try { const r = await fetch(fileUrl(job, role), { credentials: 'include' }); if (r.ok) return await r.blob(); } catch { /* pastda */ }
  if (!direct) throw new Error('fayl olinmadi');
  const r = await fetch(direct, { mode: 'cors' });
  if (!r.ok) throw new Error('fayl olinmadi');
  return r.blob();
}
/** Natijaning toʻliq rasmi Blob sifatida (saqlash, asos, referens, Chizmadon) */
const fullBlob = async (o: RenderOut): Promise<Blob> => (o.job ? jobBlob(o.job, 'out', o.vid ? await freshVid(o) : await freshImage(o)) : fetch(o.src).then(r => r.blob()));
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function loadCfg(): Promise<RenderCfg | null> { try { CFG = await renderApi.config(); } catch { CFG = null; } return CFG; }

const sourceMode = (s?: RenderSrc): UploadMode => s?.from === 'mr' ? 'mr' : 'photo';

/** Mahalliy rasmni R2 ga (bir marta) */
async function upKey(id: string, img: string, max: number, mode: UploadMode = 'photo'): Promise<{ key: string; w: number; h: number }> {
  const cacheKey = `${id}:${max}:${mode}:${CFG?.maxBytes}`;
  const c = UP.get(cacheKey); if (c) return c;
  const u = await toUpload(img, max, CFG?.maxBytes, mode);
  const r = { key: await renderApi.upload(u.blob), w: u.w, h: u.h };
  UP.set(cacheKey, r); return r;
}
/** Parallel chegarada — oldingi ish tugashini kutib qayta urinish (10 daqiqagacha) */
async function createWithRoom(b: JobBody): Promise<{ id: string; downgraded: boolean }> {
  // 16.12 (saytda sinov: toʻplam 1–2 rasmdan keyin «Juda koʻp soʻrov» bilan toʻxtardi): server har urinishni minutiga 12 ta chegarasiga sanaydi —
  // 3 s lik urinishlar uni tez toʻldirardi. Endi «parallel» — 8 s, «rate» — 20 s kutib qayta (jami ~10 daqiqa)
  for (let i = 0; ; i++) {
    try { return await renderApi.create(b); }
    catch (e) {
      const c = e instanceof ApiError ? e.code : '';
      if ((c !== 'parallel' && c !== 'rate') || i > 60) throw e;
      await sleep(c === 'rate' ? 20_000 : 8_000);
    }
  }
}
/** Tayyor ish → kesh: 512 px eskiz va asosning kichik nusxasi; toʻliq rasm havolasi — xotirada */
async function keep(j: Job, srcId: string, name: string, orig: string, more: Partial<RenderOut> = {}): Promise<RenderOut | null> {
  if (j.status !== 'done' || !j.thumb) return null;
  if (j.out && !more.vid) FULL.set(j.id, { url: j.out, t: Date.now() });   // video havolasi rasm oʻrnida ishlatilmasin
  let th = j.thumb;
  try { th = await dataUrl(await jobBlob(j.id, 'thumb', j.thumb)); } catch { /* havola qoladi (1 soat) */ }
  if (th.startsWith('data:')) void shrinkThumb(th).then(u => setSvcThumb(ctxProject(), u));   // 23.11: kartada oxirgi natija
  const sty = j.params.style ?? '';
  const it = await addOut({ job: j.id, status: j.status, srcId, src: th, orig, name, prompt: j.prompt ?? '', model: engName(j.engine), sty, fid: j.params.fid ?? 'qatiy', refs: j.params.refs ?? 0, t: j.created, ...more });
  if (it && (busy || upBusy || vupBusy)) KELDI.add(it.id); return it;
}
function errText(e: unknown): string {
  needBuy = false;
  if (!(e instanceof ApiError)) return tr('Xato yuz berdi — qayta urinib koʻring');
  if (e.status === 402 || e.code === 'insufficient') { needBuy = true; return tf('Tanga yetmaydi: kerak ${need}, hisobingizda ${balance}', { need: e.details?.need ?? '?', balance: e.details?.balance ?? 0 }); }
  if (e.status === 401) { void ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.'); return tr('Hisobga kiring.'); }
  const M: Record<string, string> = {
    render_off: 'Render vaqtincha ishlamayapti', render_budget: 'Bugungi render chegarasi tugadi — ertaga urinib koʻring',
    render_busy: 'Render xizmati javob bermadi — tanga qaytarildi, birozdan keyin urinib koʻring', busy: 'Render navbati band — bir daqiqadan keyin urinib koʻring',
    bad_from: 'Natija topilmadi — sahifani yangilang', upload: 'Rasm yuklanmadi — internetni tekshiring', upload_missing: 'Rasm yuklanmadi — internetni tekshiring', up_too_big: 'Natija juda katta boʻladi — kichikroq koeffitsiyent tanlang', too_big: 'Rasm juda katta', bad_type: 'Rasm juda katta',
    offline: 'Server bilan aloqa yoʻq. Internetni tekshiring yoki birozdan keyin urinib koʻring.', rate: 'Juda koʻp soʻrov — birozdan keyin urinib koʻring',
  };
  return tr(M[e.code] ?? 'Xato yuz berdi — qayta urinib koʻring');
}

async function go(): Promise<void> {
  if (SODDA && VID) return videoGo();
  const b = base(); if (!b || busy) return;
  const fromO = CHAIN, tail = DLBL ? ` · ${DLBL}` : ''; CHAIN = null; DLBL = '';   // 12.12 prototip: taxtada natija tugunidan tortilgan render — kirish shu natija
  track('ren/run');
  if (!CFG && !await loadCfg()) { err = errText(new ApiError('offline', '')); renderRight(); return; }
  if (!CFG!.enabled) { err = tr('Render vaqtincha ishlamayapti'); renderRight(); return; }
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  err = ''; needBuy = false; busy = true; if (SODDA) startOff = true;   // 22.12: render ketayotganda boshlash ekrani emas — rasm va uning atrofida aylanayotgan yorugʻlik
  const stys = BATCH?.length && andoza !== 'rakurs' ? [...BATCH] : [A.sty];   // 11.12 sodda: «Kun vaqti va fasl» andozasi — bir bosishda 4 uslub
  const views: (string | undefined)[] = andoza === 'rakurs' && BATCH?.length ? [...BATCH] : [undefined];   // 16.12: «Rakurslar toʻplami» — bir uslub, 3 kamera
  const bases: RenderSrc[] = andoza === 'toplam' && toplamSrc().length ? toplamSrc() : [b];   // 16.12: rakurslar toʻplami — har kadr oʻz asosi, prompti (hint) va faktlari bilan
  const per = A.n ?? 1, n = per * stys.length * views.length * bases.length; let ok = 0, bad = 0, first = '', why = '';
  const tick = () => { if (ISHN.bitdi !== ok + bad) ISHN = { ...ISHN, bitdi: ok + bad, t: performance.now() }; prog = n > 1 ? tf('Yaratilmoqda… ${i} / ${n}', { i: Math.min(n, ok + bad + 1), n }) : tr('Yaratilmoqda… (20–60 soniya)'); renderStage(); renderRight(); };
  ishBoshi(b.id, n); prog = tr('Rasm yuklanmoqda…'); renderStage(); renderRight();
  try {
    const upBase = async (x: RenderSrc) => upKey(fromO ? `v:${fromO.id}` : `b:${x.id}`, fromO ? await readable(fromO) : x.img, CFG!.maxSide || 2048, sourceMode(x));
    const inp0 = await upBase(bases[0]);   // avval asos, keyin referenslar (yuklash tartibi avvalgidek)
    const refs: { key: string; role: string }[] = [];
    for (const r of REFS) refs.push({ key: (await upKey(`r:${r.id}`, r.img, r.role === 'odamlar' ? 1536 : 1024)).key, role: r.role });   // personaj varagʻi: 4 holat — kattaroq
    const plus = plusFor(A);
    const waits: Promise<void>[] = [];
    // 16.12: bir vaqtda serverdagi chegaradan (CFG.parallel) koʻp ish yuborilmaydi — boʻsh joy ochilishini kutamiz, serverni urinishlar bilan bosmaymiz
    const lim = Math.max(1, CFG?.parallel ?? 1), live = new Set<Promise<void>>();
    for (const b of bases) {
    const inp = b === bases[0] ? inp0 : await upBase(b);
    // 16.12 (egasi: «zonalarga oʻz ID si»): Koʻchasoz zona ID-xaritasi — asos bilan bir xil kadr, avtomatik «zonalar» referensi (roʻyxatda koʻrinmaydi); toʻplamda — har kadrning oʻziniki
    const sameView = !fromO && !YAQIN_RUN && andoza !== 'rakurs' && A.subj === b.subj;
    const refsB = b.from === 'ks' && b.mask && sameView && refs.length < (CFG!.maxRefs || 4) ? [...refs, { key: (await upKey(`z:${b.id}`, b.mask, CFG!.maxSide || 2048, 'zones')).key, role: 'zonalar' }] : refs;
    const orig = (await shrink(b.img, 512)).url;
    const body0: JobBody = { engine: LAB.some(([k]) => k === A.engine) && !CFG?.owner ? 'pro' : A.engine, input: inp, refs: refsB, subj: A.subj ?? 'reja', style: A.sty, fid: A.fid ?? 'qatiy', extra: A.extra.trim() || undefined, source: b.from, tag: b.id, ...(b.facts && A.subj === b.subj && !YAQIN_RUN ? { facts: b.facts } : {}), ...(b.hint && sameView ? { hint: b.hint } : {}) };   // kadrga tegishli tavsif yangi rakursga koʻchmasin
    for (const sty0 of stys) for (const vw of views) {
    const sty = andoza === 'toplam' && b.sty && sty0 === 'foto' && STY.some(x => x[0] === b.sty) ? b.sty : sty0;   // 16.12: oqshom/tun kadri — oʻz yorugʻligi
    const styN = vw ? `${tr((VIEWS.find(x => x[0] === vw) ?? ['', vw])[1])} · ${tr((STY.find(x => x[0] === sty) ?? ['', 'Referens boʻyicha'])[1])}` : tr((STY.find(x => x[0] === sty) ?? ['', 'Referens boʻyicha'])[1]);
    const body: JobBody = YAQIN_RUN ? { ...body0, style: '', view: 'yaqin' } : { ...body0, style: sty, ...(vw ? { view: vw } : {}) };
    const hint = b.from === 'mr' && body.subj === 'reja' && !body.view ? body.hint : undefined;
    for (let i = 0; i < per; i++) {
      tick();
      while (live.size >= lim) await Promise.race(live);
      const j = await createWithRoom(body);
      if (j.downgraded) toast(tr('Bugungi chegara: Pro oʻrniga Tez ishlatildi'));
      FOLLOW.add(j.id);
      const pw: Promise<void> = waitJob(j.id).then(async r => {
        if (r.status === 'done' && await keep(r, b.id, `${b.name} · ${styN}${tail}`, orig, { par: fromO?.id, hint })) {
          ok++; first ||= `j${r.id}`; OUT = await listOut(); view = 'natija';
          if (plus) {   // Foto+: shu natijadan «Ijodiy» ×2 — alohida natija sifatida qoʻshiladi
            prog = tr('Foto+ — realizm qoʻshilmoqda… (1–2 daqiqa)'); renderStage(); renderRight();
            try {
              const u = await createWithRoom({ engine: 'ui2', from: r.id }); FOLLOW.add(u.id);
              const r2 = await waitJob(u.id).finally(() => FOLLOW.delete(u.id));
              if (r2.status === 'done' && await keep(r2, b.id, `${b.name} · ${styN} · Foto+`, orig, { hint })) { first = `j${r2.id}`; OUT = await listOut(); }
              else toast(tr('Foto+ bajarilmadi — tanga qaytarildi') + (r2.errDetail ? ` · ${r2.errDetail}` : ''));
            } catch (e) { toast(errText(e)); }
          }
        }
        else { bad++; if (r.errDetail) why = r.errDetail; }
      }, () => { bad++; }).finally(() => { FOLLOW.delete(j.id); live.delete(pw); tick(); });
      live.add(pw); waits.push(pw);
    }
    }
    }
    await Promise.all(waits);
    if (bad) err = ok ? tf('${n} ta render bajarilmadi — tanga qaytarildi', { n: bad }) : tr('Render bajarilmadi — tanga qaytarildi. Boshqa uslub yoki rasm bilan urinib koʻring.');
    if (bad && why) err += ` · ${why}`;   // faqat egasiga keladi (server errDetail)
  } catch (e) { err = errText(e); }
  busy = false; prog = ''; BATCH = null; andoza = null; TOPLAM = null; VID = null; renderStage(); renderRight();
  if (first && OUT.some(o => o.id === first)) { if (SODDA) { selOut = first; view = 'natija'; startOff = true; paintSodda(); } else openViewer(first); }
}

/** Tayyor natijani kattalashtirish / tiniqlashtirish — yangi natija sifatida shu asosga qoʻshiladi */
/** 16.12: serverda kattalashtirsa boʻladimi — server ishi (job) yoki brauzerda tayyorlangan rasm (Belgilab tahrir); video emas */
const canUp = (o: RenderOut | null | undefined): o is RenderOut => !!o && !o.vid && (!!o.job || !!o.src);
async function upscale(o: RenderOut, engine: Engine): Promise<void> {
  if (!canUp(o) || upBusy) return;
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  upBusy = engine; upFrom = o.id; upT = performance.now(); renderViewer(); renderStage();
  toast(tr(engine.startsWith('real') ? 'Realizm: rasm boʻlaklab qayta chizilmoqda… (2–4 daqiqa)' : engine === 'enhance' || engine.startsWith('um') || engine.startsWith('ui') ? 'Tiniqlashtirilmoqda… (1–2 daqiqa)' : 'Kattalashtirilmoqda…'));
  try {
    // server ishi boʻlmasa (Belgilab tahrir natijasi) — rasmning oʻzi yuklanadi, server uni kattalashtiradi
    const j = await createWithRoom(o.job ? { engine, from: o.job } : { engine, input: await upKey(`u:${o.id}`, await readable(o), 4096, sourceMode(SRC.find(x => x.id === o.srcId))), source: 'natija', tag: o.srcId });
    FOLLOW.add(j.id);
    const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
    const lbl = engine === 'enhance' ? tr('Tiniqlashtirilgan') : upLabel(engine);
    const it = r.status === 'done' ? await keep(r, o.srcId, `${o.name} · ${lbl}`, o.orig, { par: o.id, hint: o.hint }) : null;
    upBusy = '';
    if (it) { OUT = await listOut(); renderAll(); if (SODDA && !viewer) { selOut = it.id; view = 'natija'; paintSodda(); } else openViewer(it.id); }
    else { toast(tr('Render bajarilmadi — tanga qaytarildi. Boshqa uslub yoki rasm bilan urinib koʻring.') + (r.errDetail ? ` · ${r.errDetail}` : '')); renderViewer(); }
  } catch (e) { upBusy = ''; toast(errText(e)); renderViewer(); renderStage(); }
}

/** Server tarixi: kesh yoʻq natijalar (boshqa brauzer, tozalangan kesh) qoʻshiladi; tugamagan ishlar kuzatiladi */
async function syncHistory(): Promise<void> {
  if (!CFG?.enabled || !await check()) return;
  let items: Job[] = [];
  try { items = await renderApi.history(30); } catch { return; }
  const have = new Set(OUT.flatMap(o => [o.job, o.edit]).filter(Boolean)), hid = new Set(hidden());
  let added = 0;
  for (const j of items) {
    if (hid.has(j.id)) continue;
    const srcId = j.tag && SRC.some(s => s.id === j.tag) ? j.tag : '';
    // 22.11: boshqa loyihaning ishi bu loyihaga tortilmaydi (eski «loyihasiz» ishdan koʻchirilgan loyiha — hammasi)
    if (!srcId && !LEGACY) continue;
    const name = `${tr((FROM[j.source as From] ?? FROM.fayl)[0])} · ${tr((STY.find(x => x[0] === j.params.style) ?? ['', 'Referens boʻyicha'])[1])}`;
    if (j.status === 'done' && !have.has(j.id)) { if (await keep(j, srcId, name, '')) added++; }
    else if ((j.status === 'queued' || j.status === 'running') && !FOLLOW.has(j.id)) {
      FOLLOW.add(j.id);
      void waitJob(j.id).then(async r => { if (await keep(r, srcId, name, '')) { OUT = await listOut(); renderAll(); toast(tr('Render tayyor')); } }).catch(() => {}).finally(() => FOLLOW.delete(j.id));
    }
  }
  if (added) { OUT = await listOut(); renderAll(); }
}

/* ---------------- natija oynasi (R-2) ---------------- */
function openViewer(id: string): void {
  viewer = { id, mode: viewer?.mode ?? 'cmp' }; renderViewer();
  // toʻliq rasm havolasi (1 soat) — kerak boʻlsa serverdan yangisi
  const o = OUT.find(x => x.id === id);
  if (o?.job && !o.vid && !cachedFull(o.job)) void freshImage(o).then(url => { if (url && viewer?.id === id) renderViewer(); });
}
function closeViewer(): void { viewer = null; renderViewer(); }
function renderViewer(): void {
  const o = viewer ? OUT.find(x => x.id === viewer!.id) : null;
  over.hidden = !o; if (!o || !viewer) { over.replaceChildren(); return; }
  const src = SRC.find(s => s.id === o.srcId), sib = o.srcId ? OUT.filter(x => x.srcId === o.srcId) : [o], V = viewer;
  const full = fullOf(o), before = src?.img ?? (o.orig || full);
  const body = V.mode === 'cmp' ? cmpBox(before, full) : V.mode === 'yon' ? h('div', { class: 'ren-yon' }, h('figure', {}, h('img', { src: before, alt: tr('Asos') }), h('figcaption', {}, tr('Asos'))), h('figure', {}, h('img', { src: full, alt: tr('Natija') }), h('figcaption', {}, tr('Natija')))) : h('img', { class: 'ren-img', src: full, alt: o.name });
  const dt = new Date(o.t), when = `${dt.toLocaleDateString('ru-RU')} ${dt.toTimeString().slice(0, 5)}`;
  over.replaceChildren(
    h('header', { class: 'eko glass ren-vh' },
      h('button', { type: 'button', class: 'btn btn-ghost', id: 'vBack', onclick: closeViewer }, ic(ICON.back), tr('Render studiyasi')),
      h('span', { class: 'vr' }),
      h('div', { class: 'nm' }, h('b', {}, o.name), h('code', {}, `${o.model} · ${when}`)),
      h('span', { class: 'sp' }),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'vMode' }, ...([['natija', 'Natija'], ['cmp', 'Asl bilan solishtirish'], ['yon', 'Yonma-yon']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': V.mode === k, onclick: () => { V.mode = k; renderViewer(); } }, tr(n)))),
      h('button', { type: 'button', class: 'btn btn-sm', id: 'vPng', onclick: () => void savePng(o).catch(() => toast(tr('Rasm yuklanmadi — internetni tekshiring'))) }, tr('Yuklab olish')),   // 16.12 (saytda sinov): kattalashtirilgan natija JPG — «PNG» deb aldamasin, fayl kengaytmasi asl formatda
      h('button', { type: 'button', class: 'btn btn-sm', id: 'vAgain', onclick: () => { closeViewer(); if (src) setBase(src.id); renderAll(); void go(); } }, tr('Yana render')),
      h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'vChz', onclick: () => void toChizmadon(o) }, tr('Chizmadonga'), ic(ICON.arrow))),
    h('div', { class: 'ren-vb' },
      h('div', { class: 'ren-vstage' }, body),
      h('aside', { class: 'panel ren-va' },
        h('h3', {}, tr('Natija haqida')),
        h('dl', {},
          h('dt', {}, tr('Manba')), h('dd', {}, src ? `${src.name} (${tr((FROM[src.from] ?? FROM.fayl)[0])})` : '—'),
          h('dt', {}, tr('Uslub')), h('dd', {}, tr((STY.find(x => x[0] === o.sty) ?? ['', 'Referens boʻyicha'])[1])),
          h('dt', {}, tr('Sodiqlik')), h('dd', {}, tr((FIDELITY.find(x => x[0] === o.fid) ?? FIDELITY[0])[1])),
          h('dt', {}, tr('Referenslar')), h('dd', {}, String(o.refs)),
          h('dt', {}, tr('Model')), h('dd', {}, h('code', {}, o.model))),
        h('details', { class: 'ren-key' }, h('summary', {}, tr('Soʻrov matni (prompt)')), h('p', { class: 'mono t-small' }, o.prompt)),
        sib.length > 1 ? h('div', { class: 'glabel' }, h('span', {}, tr('Shu manbadan boshqa natijalar'))) : null,
        sib.length > 1 ? h('div', { class: 'ren-gal' }, ...sib.map(x => h('button', { type: 'button', 'aria-pressed': x.id === o.id, 'aria-label': x.name, onclick: () => openViewer(x.id) }, h('img', { src: x.src, alt: '' })))) : null,
        ...(canUp(o) ? [
          h('div', { class: 'glabel' }, h('span', {}, tr('Kattalashtirish'))),
          h('div', { class: 'seg sm ren-upm', role: 'group', 'aria-label': tr('Kattalashtirish usuli'), id: 'vUpM' }, ...upModes().map(([k, n, t]) => h('button', { type: 'button', 'data-upm': k, 'aria-pressed': upModeNow() === k, disabled: !!upBusy, title: tr(t), onclick: () => { upMode = k; try { localStorage.setItem(UPM_K, k); } catch { /* */ } renderViewer(); } }, tr(n)))),
          h('div', { class: 'ren-up' },
            h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Kattalashtirish'), id: 'vUp' }, ...UPS_BY[upModeNow()].map(([k, n]) => h('button', { type: 'button', 'data-up': k, disabled: !!upBusy, title: CFG?.owner ? `${tr('Kattalashtirish')} ${n}` : `${tr('Kattalashtirish')} ${n} · ${tf('${c} tanga', { c: coinsOf(k) })}`, onclick: () => void upscale(o, k) }, upBusy === k ? '…' : n))),
            h('button', { type: 'button', class: 'btn btn-sm', id: 'vEnh', disabled: !!upBusy, title: tr('Tiniqlashtirish — mayda detal qoʻshadi va 2 marta kattalashtiradi'), onclick: () => void upscale(o, 'enhance') }, upBusy === 'enhance' ? '…' : tr('Tiniqlashtirish'))),
        ] : []),
        h('span', { class: 'sp' }),
        h('button', { type: 'button', class: 'btn btn-block', id: 'vBase', onclick: () => void asBase(o) }, tr('Natijani asos rasm qilish')),
        h('button', { type: 'button', class: 'btn btn-block', id: 'vRef', disabled: !!o.vid || REFS.length >= MAX_REFS, onclick: () => void refFromOut(o) }, tr('Referens qilish')),
        h('button', { type: 'button', class: 'btn btn-block btn-danger', id: 'vDel', onclick: () => void ochir(o) }, tr('Oʻchirish')))),
  );
}
async function ochir(o: RenderOut): Promise<void> {
  if (o.job) { try { localStorage.setItem(HIDDEN_K, JSON.stringify([...hidden(), o.job].slice(-300))); } catch { /* */ } }
  await delOut(o.id); OUT = await listOut(); closeViewer(); renderAll();
}
async function asBase(o: RenderOut): Promise<boolean> {
  const img = await readable(o).catch(() => '');
  if (!img) { toast(tr('Rasm yuklanmadi — internetni tekshiring')); return false; }
  const sz = await imgSize(img);
  const s = await addSrc({ name: o.name, from: 'natija', subj: A.subj!, img, w: sz.w, h: sz.h });
  SRC = await listSrc(); setBase(s.id); closeViewer(); renderAll(); return true;
}
async function savePng(o: RenderOut): Promise<void> {
  let b: Blob;
  try { b = await fullBlob(o); }
  catch {   // baytlarni oʻqib boʻlmadi — server «attachment» havolasi orqali brauzer oʻzi yuklaydi
    if (!o.job) { toast(tr('Rasmni saqlab boʻlmadi')); return; }
    const a = document.createElement('a'); a.href = fileUrl(o.job, 'out', true); a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); return;
  }
  const u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = `render-${o.job ?? o.id}.${b.type.includes('jpeg') ? 'jpg' : b.type.includes('webp') ? 'webp' : 'png'}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
/** shrink uchun oʻqiladigan manba: R2 havolasi oʻrniga data URL */
async function readable(o: RenderOut): Promise<string> {
  if (o.vid) throw new ApiError('bad_from', tr('Natija topilmadi — sahifani yangilang'));
  if (!o.job) return o.src;
  try { return await dataUrl(await fullBlob(o)); }
  catch { throw new ApiError('upload', tr('Rasm yuklanmadi — internetni tekshiring')); }
}
/**
 * 11.12 23:12 egasi: «hovliga prompt bilan landshaft render qildik — qatlamlarini olib, vektorlab, CAD ga oʻtkazib Master rejaga,
 * Bogʻshunosga ham qaytarsak» → «Rejaga qaytarish» (landshaft-ui.ts, prototip): tepadan natija → qatlamlar → DXF / GeoJSON.
 * Asos Master rejadan kelgan boʻlsa (geo) — UTM 42N, aks holda mahalliy metr.
 */
async function openLs(o: RenderOut | null): Promise<void> {
  const b = (o ? SRC.find(s => s.id === o.srcId) : null) ?? base(); if (!o && !b) return;
  const img = o ? await readable(o).catch(() => fullOf(o)) : b!.img;
  const { openLandshaft } = await import('./landshaft-ui');
  openLandshaft({ img, name: o?.name ?? b!.name, geo: b?.geo ?? null });
  track('ren/rejaga');
}
/**
 * 16.12 prototip — «Belgilab tahrirlash» (belgilab-ui.ts): natijada joy belgilanadi, har belgiga izoh → Nano Banana 3 niqob bilan (engine 'nb3m');
 * natija brauzerda asl rasm ustiga faqat belgilangan joyda qoʻyiladi va yangi natija sifatida saqlanadi (ota natijaga ulanadi).
 * Egasi koʻrib chiqquncha dvigatel faqat egasiga (server lab) — boshqalarga «tez orada».
 */
const BG_ENG = 'nb3m' as Engine;
const bgOn = (): boolean => !!CFG?.engines?.[BG_ENG];
async function openBg(o: RenderOut): Promise<void> {
  if (!bgOn() || o.vid) return;
  const img = await readable(o).catch(() => '');
  if (!img) { toast(tr('Rasm yuklanmadi — internetni tekshiring')); return; }
  const { openBelgilab } = await import('./belgilab-ui');
  track('ren/belgilab');
  openBelgilab(bgOpts(o, img));
}
/** serverga yuborish va saqlash — oyna uchun ham, telefon va planshetdagi «Tuzatish» uchun ham bitta */
function bgOpts(o: RenderOut, img: string): BgOpen {
  return {
    img, name: o.name, price: CFG?.owner ? 'Nano Banana 3' : `Nano Banana 3 · ${tf('${c} tanga', { c: coinsOf(BG_ENG) ?? 2 })}`,
    submit: async (p, prog) => {
      if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) throw new Error(tr('Hisobga kiring.'));
      prog(tr('Rasm yuklanmoqda…'));
      const [ik, mk, gk] = await Promise.all([renderApi.upload(p.input), renderApi.upload(p.mask), renderApi.upload(p.guide)]);
      prog(tr('Tahrirlanmoqda… (20–60 soniya)'));
      const body = { engine: BG_ENG, input: { key: ik, w: p.w, h: p.h }, mask: { key: mk, w: p.w, h: p.h }, guide: { key: gk }, marks: p.marks, source: 'natija', tag: o.srcId || undefined };
      let j: { id: string };
      try { j = await createWithRoom(body); } catch (e) { throw new Error(errText(e)); }
      FOLLOW.add(j.id);
      const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
      if (r.status !== 'done') throw new Error(tr('Tahrirlash bajarilmadi — tanga qaytarildi') + (r.errDetail ? ` · ${r.errDetail}` : ''));
      BG_JOB = r.id;
      return jobBlob(r.id, 'out', r.out);
    },
    save: async (b, info) => {
      const it = await addOut({ srcId: o.srcId, src: await dataUrl(b), orig: o.orig, name: `${o.name} · ${tr('Belgilab tahrir')}`, prompt: info.marks.join('\n'), model: 'Nano Banana 3', sty: o.sty, fid: o.fid, refs: 0, par: o.id || undefined, edit: BG_JOB || undefined });
      OUT = await listOut(); selOut = it.id; view = 'natija'; startOff = true;
      if (SODDA) paintSodda(); else { renderAll(); openViewer(it.id); }
      toast(tr('Tahrirlangan natija saqlandi'));
    },
  };
}
let BG_JOB = '';
/* ---- 16.12 (egasi: «zonalarga oʻz ID si», «xarita + avtomat tekshirish») — ZONA TEKSHIRUVI ----
 * Koʻchasoz asos bilan zona xaritasi va pasportini yuboradi (RenderSrc.zmap). Har natija xarita boʻyicha zona-zona oʻqiladi
 * (zonacheck.ts): velo yoʻlak qizil va oʻsimliksizmi, yashil tasma yashilmi, oʻtish joyi har zonada davom etadimi, ikki tomon bir xilmi.
 * Natija ustida «Zona aniqligi N %»; yiqilgan joylar — qizil qatlam; «Tuzatish» — faqat oʻsha joylar Nano Banana 3 bilan niqobda
 * qayta chiziladi (Belgilab dvigateli), natija asl rasm ustiga qoʻyiladi va yangi natija sifatida qayta tekshiriladi. */
type ZState = { s: 'busy' } | { s: 'none' } | { s: 'ok'; z: ZoneRun; ov?: string };
const ZCHK = new Map<string, ZState>();
let zOpen = false, zOv = false, zFixing = '';
/* 16.12 17:23 (egasi): «hozircha olib tashlash aniqlikni saytdan» — «Zona aniqligi» yashirin; kod va zona xaritasi
   (modelga «zonalar» referensi) qoladi. Qayta yoqish (sinov uchun): localStorage «ren-zona» = 1 */
const ZONA_UI = (() => { try { return localStorage.getItem('ren-zona') === '1'; } catch { return false; } })();
const ZKIND: Record<string, string> = { velo: 'Velo yoʻlak', yash: 'Yashil tasma', med: 'Ajratuvchi tasma', piy: 'Trotuar', front: 'Fasad oldi', mebel: 'Jihozlar tasmasi', qat: 'Qatnov qismi', bus: 'Avtobus yoʻlagi', park: 'Parkovka', tram: 'Tramvay izi' };
const zmapOf = (o: RenderOut | null): ZoneMaps | null => {
  if (!o || o.vid) return null;
  const s = SRC.find(x => x.id === o.srcId);
  return s?.from === 'ks' && s.zmap ? s.zmap : null;
};
async function zCheck(o: RenderOut): Promise<void> {
  const zm = zmapOf(o); if (!zm || ZCHK.has(o.id)) return;
  ZCHK.set(o.id, { s: 'busy' });
  try {
    const { runZoneCheck } = await import('./zona-ui');
    const z = await runZoneCheck(await readable(o), zm);
    ZCHK.set(o.id, z ? { s: 'ok', z } : { s: 'none' });
    if (z) track('ren/zona');
  } catch { ZCHK.set(o.id, { s: 'none' }); }
  paintSodda();
}
async function zToggleOv(o: RenderOut): Promise<void> {
  const st = ZCHK.get(o.id); if (st?.s !== 'ok') return;
  zOv = !zOv;
  if (zOv && !st.ov) {
    const img = await readable(o).catch(() => '');
    if (!img) { zOv = false; toast(tr('Rasm yuklanmadi — internetni tekshiring')); return; }
    const { zoneOverlay } = await import('./zona-ui'); st.ov = await zoneOverlay(img, st.z);
  }
  if (zOv && view !== 'natija') view = 'natija';
  paintSodda();
}
async function zFix(o: RenderOut): Promise<void> {
  const st = ZCHK.get(o.id); if (st?.s !== 'ok' || !bgOn() || zFixing || busy) return;
  const marks = fixMarks(st.z.r); if (!marks.length) return;
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  zFixing = o.id; busy = true; ishBoshi(o.srcId); prog = tr('Niqob tayyorlanmoqda…'); paintSodda();
  track('ren/zona-tuzat');
  try {
    const ui = await import('./zona-ui'), img = await readable(o), p = await ui.zoneFixInput(img, st.z);
    prog = tr('Rasm yuklanmoqda…'); paintSodda();
    const [ik, mk] = await Promise.all([renderApi.upload(p.input), renderApi.upload(p.mask)]);
    prog = tr('Zonalar tuzatilmoqda… (20–60 soniya)'); paintSodda();
    const j = await createWithRoom({ engine: BG_ENG, input: { key: ik, w: p.w, h: p.h }, mask: { key: mk, w: p.w, h: p.h }, marks, source: 'natija', tag: o.srcId || undefined } as JobBody);
    FOLLOW.add(j.id);
    const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
    if (r.status !== 'done') throw new Error(tr('Tahrirlash bajarilmadi — tanga qaytarildi') + (r.errDetail ? ` · ${r.errDetail}` : ''));
    prog = tr('Asl rasm ustiga qoʻyilmoqda…'); paintSodda();
    const b = await ui.zoneCompose(img, await jobBlob(r.id, 'out', r.out), st.z, p.w);
    const it = await addOut({ srcId: o.srcId, src: await dataUrl(b), orig: o.orig, name: `${o.name} · ${tr('Zonalar tuzatildi')}`, prompt: marks.map((m, i) => `${i + 1}. ${m.text}`).join('\n'), model: 'Nano Banana 3', sty: o.sty, fid: o.fid, refs: 0, par: o.id, edit: r.id }); KELDI.add(it.id);
    OUT = await listOut(); selOut = it.id; view = 'natija'; zOv = false; zOpen = true; startOff = true;
  } catch (e) { toast(e instanceof Error && e.message ? e.message : errText(e)); }
  zFixing = ''; busy = false; prog = '';
  if (SODDA) paintSodda(); else renderAll();
}
/** natija ustidagi «Zona aniqligi» — bosilsa yiqilgan zonalar roʻyxati, xatolar qatlami va «Tuzatish» */
function zoneEl(o: RenderOut | null, v: string): HTMLElement | null {
  if (!ZONA_UI || !o || v === 'asos' || !zmapOf(o)) return null;
  const st = ZCHK.get(o.id);
  if (!st) void zCheck(o);
  if (!st || st.s === 'busy') return h('div', { class: 'rs-zona glass', id: 'rsZona', role: 'status' }, h('span', { class: 'zw' }, tr('Zona aniqligi tekshirilmoqda…')));
  if (st.s === 'none') return h('div', { class: 'rs-zona glass', id: 'rsZona' }, h('span', { class: 'zw' }, tr('Zona tekshiruvi: kadr xaritaga mos emas')));
  const r = st.z.r, pc = Math.round(r.score * 100), own = !!CFG?.owner;
  const pct = (x: number) => `${Math.round(x * 100)} %`, kind = (t: string) => tr(ZKIND[t] ?? t);
  const rows: HTMLElement[] = [];
  for (const i of r.items) {
    if (i.ok === false) rows.push(h('li', {}, h('b', {}, i.id), ` ${kind(i.t)} — ${tr('qoplama notoʻgʻri')}`, h('small', {}, tf('qizil ${r} · oʻsimlik ${v}', { r: pct(i.red), v: pct(i.veg) }))));
    if (i.okx === false) rows.push(h('li', {}, h('b', {}, i.id), ` ${kind(i.t)} — ${tr('oʻtish joyi uzilgan')}`));
  }
  for (const sy of r.sym) if (!sy.ok) rows.push(h('li', {}, h('b', {}, `${sy.a} / ${sy.b}`), ` ${tf('${t}: ikki tomon har xil', { t: kind(sy.t) })}`, h('small', {}, `${pct(sy.va)} · ${pct(sy.vb)}`)));
  const head = h('button', { type: 'button', class: `zh ${pc === 100 ? 'ok' : pc >= 90 ? 'mid' : 'bad'}`, 'aria-expanded': zOpen, title: tr('Har bir zona xarita boʻyicha tekshirildi'), onclick: () => { zOpen = !zOpen; paintSodda(); } },
    h('span', {}, tr('Zona aniqligi')), h('b', {}, `${pc} %`));
  if (!zOpen) return h('div', { class: 'rs-zona glass', id: 'rsZona' }, head);
  const fixable = rows.length > 0 && fixMarks(r).length > 0;
  return h('div', { class: 'rs-zona glass open', id: 'rsZona' }, head,
    h('p', { class: 'zn' }, tf('${n} ta tekshiruv', { n: r.n })),
    rows.length ? h('ul', {}, ...rows) : h('p', { class: 'zok' }, tr('Hamma zonalar joyida')),
    rows.length ? h('div', { class: 'za' },
      h('button', { type: 'button', class: 'btn btn-sm', 'data-z': 'ov', 'aria-pressed': zOv, onclick: () => void zToggleOv(o) }, tr('Xatolarni koʻrsatish')),
      fixable && bgOn() ? h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-z': 'fix', disabled: !!zFixing || busy, title: tr('Faqat xato zonalar qayta chiziladi, qolgan joy oʻzgarmaydi'), onclick: () => void zFix(o) },
        ic(IC2.wand), tr('Tuzatish'), h('em', {}, own ? 'Nano Banana 3' : `Nano Banana 3 · ${tf('${c} tanga', { c: coinsOf(BG_ENG) ?? 2 })}`)) : null) : null);
}
/** Chizmadon kiruvchi varagʻi (Koʻchasoz bilan bir xil kalit): A3 albom, rasm sigʻdirilgan, ostida nom */
async function toChizmadon(o: RenderOut): Promise<void> {
  const im = await readable(o).then(img => shrink(img, 2400)).catch(() => null);
  if (!im) { toast(tr('Rasm yuklanmadi — internetni tekshiring')); return; }
  const W = 420, H = 297, M = 12, cap = 10, aw = W - 2 * M, ah = H - 2 * M - cap, k = Math.min(aw / im.w, ah / im.h), w = im.w * k, hh = im.h * k, x = (W - w) / 2, y = M + (ah - hh) / 2;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<g id="01_Render" data-name="Render"><image x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${hh.toFixed(2)}" href="${im.url}" preserveAspectRatio="xMidYMid meet"/></g><g id="02_Yozuv" data-name="Yozuv"><text x="${M}" y="${H - M}" font-size="4" font-family="Archivo, sans-serif" fill="#1d1d1b">${esc(o.name)}</text><text x="${W - M}" y="${H - M}" font-size="2.6" text-anchor="end" font-family="IBM Plex Mono, monospace" fill="#6b6965">${esc(tr('AI render'))} · ${esc(o.model)}</text></g>`;
  const { sendSheet } = await import('../ui/chzsend');
  if (await sendSheet({ name: `${tr('Render')} · ${o.name}`, kind: 'sheet', svg, vb: [0, 0, W, H], w: W, h: H }) === false) toast(tr('Brauzer xotirasi toʻla — varaq uzatilmadi'));
}

/* ================= SODDA KOʻRINISH (11.12.2026, prototip — saytga chiqmagan) =================
 * Egasi: «Arco kabi sodda boʻlsin» → 10 variant maketi → tanlov 1-2-5-6-8:
 *   1 bitta yozish qatori · 2 andoza kartalari · 5 Taxta (natijalar daraxti) · 6 natija ustida asboblar · 8 «/» koʻnikmalar.
 * Hech bir funksiya olib tashlanmagan — faqat joyi oʻzgargan:
 *   Nima tasvirlangan, Asosga sodiqlik, Variantlar, Foto+ → «Nozik sozlash»; Uslub → «Uslub» tugmasi; Sifat → model tugmasi (narx bilan);
 *   Qoʻshimcha tavsif → yozish qatorining oʻzi; asos va referenslar → «Asos», «+», «@»; Kattalashtirish, Solishtirish → natija ustida;
 *   natija oynasi (R-2) → «Batafsil». */
const IC2 = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  board: '<path d="M4 4h7v7H4zM13 13h7v7h-7zM11 7.5h5.5V13"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>',
  wand: '<path d="M5 19L16 8M14 3v4M12 5h4M19 9v4M17 11h4"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  cmp: '<path d="M12 3v18M5 7h4v10H5zM15 7h4v10h-4z"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 14a6 6 0 0 1 4 6"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  slash: '<path d="M15 4L9 20"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  cam: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  slides: '<path d="M4 5h16v12H4zM9 21h6M12 17v4"/>',
  base: '<path d="M12 4v10M7 9l5 5 5-5M4 20h16"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>',
  play: '<path d="M8 5.5l10.5 6.5L8 18.5z"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
};
/** ochiq oyna: plus | asos | uslub | model | tune | ppl | slash | at | role:N */
let pop = '', slashQ = '', slashI = 0, selOut = '', selNode = '', startOff = false;
/** tanlangan andoza va bir bosishdagi uslublar roʻyxati (go() oʻqiydi) */
let andoza: string | null = null, BATCH: string[] | null = null;
/** 16.12 (egasi): Master rejadan «Avtomat rakurslar» — 6 kadr bir toʻplam (manba id lari); andoza = 'toplam' — go() har kadrni oʻz prompti bilan yuboradi */
let TOPLAM: string[] | null = null;
const toplamSrc = (): RenderSrc[] => (TOPLAM ?? []).map(id => SRC.find(s => s.id === id)).filter((s): s is RenderSrc => !!s);
/** 11.12 23:03 egasi: «animatsiyani topolmadim» — Animatsiya rejimi: rasmdan qisqa video (go() → videoGo()) */
let VID: { eng: VidEng; move: string; dur: 5 | 10; life: string[]; extra: string; from?: string } | null = null;
const currentExtra = () => VID?.extra ?? A.extra;
const MOVES: [string, string, string][] = [
  ['aylanma', 'Aylanma', 'Kamera binolar atrofida sekin aylanadi.'],
  ['yaqinlashish', 'Yaqinlashish', 'Kamera markazga sekin yaqinlashadi.'],
  ['dron', 'Dron uchishi', 'Kamera hudud ustidan oldinga uchib oʻtadi.'],
  ['piyoda', 'Piyoda yurish', 'Kamera koʻz balandligida koʻcha boʻylab yuradi.'],
  ['statik', 'Statik', 'Kamera turadi, faqat sahna jonlanadi.'],
];
const LIFE: [string, string][] = [['odamlar', 'Odamlar yuradi'], ['transport', 'Transport'], ['daraxt', 'Daraxtlar shamolda'], ['kech', 'Kundan kechga']];
const vidPrice = (): number => coinsOf(VID?.eng ?? vidEng0()) * ((VID?.dur ?? 5) / 5);
const styImg = (k: string): string => `./uslub/${k}.webp`;
/** Animatsiya rejimiga oʻtish: boshlangʻich kadr — tanlangan natija (rasm) yoki asos */
function enterVid(from?: string): void {
  const current = visibleResult();
  from ??= current?.vid ? current.par : current?.id;
  andoza = null; BATCH = null; startOff = true;
  VID ??= { eng: vidEng0(), move: 'aylanma', dur: 5, life: ['odamlar', 'transport'], extra: '' };
  if (MODE !== 'sahna') { MODE = 'sahna'; try { localStorage.setItem(MODE_K, MODE); } catch { /* */ } renderHeader(); }
  if (from && imgOuts().some(o => o.id === from)) { selOut = from; view = 'natija'; }
  else view = 'asos';
  pop = 'video'; paintSodda();
}
const imgOuts = (): RenderOut[] => outsOf().filter(o => !o.vid);
let rq = false;
/** bir tikdagi bir nechta chaqiruv (renderLeft + renderStage + renderRight) — bitta chizish */
function paintSodda(): void { if (rq) return; rq = true; queueMicrotask(() => { rq = false; if (SODDA) drawSodda(); }); }
const outsOf = (): RenderOut[] => OUT.filter(o => o.srcId === baseId);
const curOut = (): RenderOut | null => { const os = outsOf(); return os.find(o => o.id === selOut) ?? os[0] ?? null; };
/** Sahna va animatsiya bitta kadrni tanlaydi. Faqat yuborilgan ish oʻz kadrini alohida eslab qoladi. */
const visibleResult = (): RenderOut | null => view === 'asos' ? null : curOut();
const priceNow = (): number => (coinsOf(A.engine) + (plusFor(A) ? coinsOf('ui2') : 0)) * (A.n ?? 1) * (BATCH?.length || 1) * (andoza === 'toplam' ? toplamSrc().length || 1 : 1);
const styName = (k: string): string => tr((STY.find(x => x[0] === k) ?? ['', 'Referens boʻyicha'])[1]);
const engDesc = (k: Engine): string => tr(k === 'fast' ? 'eskiz va variantlar uchun, taxminan 20 soniya' : k === 'pro' ? 'geometriya va materiallar aniqroq, taxminan 40 soniya' : k === 'nb3' ? 'uslublar va grafika uchun eng kuchli, taxminan 30 soniya' : k === 'pro4k' ? 'taqdimot va chop etish uchun, taxminan 1 daqiqa' : 'sinov modeli');
const engLabel = (k: Engine): string => (LAB.some(([x]) => x === k) ? engName(k) : tr((ENGINES.find(x => x[0] === k) ?? ENGINES[1])[1]));

function setMode(m: 'sahna' | 'taxta'): void {
  if (m === MODE) { pop = ''; paintSodda(); return; }
  const o = view === 'asos' ? null : curOut(), id = o?.id ?? baseId, src = o?.src ?? base()?.img ?? '';
  const q0 = MODE === 'taxta' ? DOSKA?.rasmRect(id) ?? null : rsUy.querySelector('.rs-frame,.rs-asos')?.getBoundingClientRect() ?? null;
  MODE = m; try { localStorage.setItem(MODE_K, m); } catch { /* */ }
  if (m === 'taxta') selNode = o ? o.id : ''; else startOff = true;
  pop = ''; renderHeader(); paintSodda();
  if (src) queueMicrotask(() => uchir(src, q0, () => (m === 'taxta' ? DOSKA?.rasmEl(id) ?? null : rsUy.querySelector<HTMLElement>('.rs-frame'))));
}
/** Rasm bir koʻrinishdan ikkinchisiga uchib oʻtadi (Sahna ↔ Taxta) */
function uchir(src: string, a: DOMRect | null, el: () => HTMLElement | null): void {
  if (!a?.width || tinch()) return;
  requestAnimationFrame(() => {
    const e = el(), b = e?.getBoundingClientRect(); if (!e || !b?.width) return;
    const g = h('img', { class: 'rs-uchar', src, alt: '', style: `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px` });
    root.append(g); e.style.visibility = 'hidden';
    g.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,.8,.15,1)' })
      .onfinish = () => { e.style.visibility = ''; g.remove(); };
  });
}
/** Oyna qayerdan ochilgan: pastki qatordagi chip yoki Taxtadagi kartaning chipi */
let popKarta = false;
function openPop(name: string, karta = false): void { pop = name; popKarta = karta; if (name === 'slash') slashI = 0; paintSodda(); }
function closePop(): void { pop = ''; popKarta = false; if (rsTa.value.startsWith('/')) rsTa.value = currentExtra(); paintSodda(); }

/* ---- andozalar (2) ---- */
/** 11.12: karta rasmlari — haqiqiy Nano Banana 3 natijalari (bitta loyiha, 13 uslub sinovi), video — sinov kadri */
interface Card { id: string; t: string; tag: string; d: () => string; img?: () => string | string[]; f?: string; soon?: boolean; play?: boolean }
const CARDS: Card[] = [
  { id: 'foto', t: 'Foto-real koʻrinish', tag: 'Rasm', d: () => tf('bitta kadr · ${c} tanga', { c: coinsOf(A.engine) }), img: () => styImg('foto') },
  { id: 'kun', t: 'Kun vaqti va fasl', tag: 'Rasm × 4', d: () => tf('kunduz, oltin soat, kechki chiroqlar, qish · ${c} tanga', { c: coinsOf(A.engine) * 4 }), img: () => ['foto', 'oltin', 'kech', 'qish'].map(styImg) },
  { id: 'rakurs', t: 'Rakurslar toʻplami', tag: 'Rasm × 3', d: () => tf('dron, fasad detali, ichkaridan tashqariga · ${c} tanga', { c: coinsOf(A.engine) * 3 }), img: () => './uslub/rakurs.webp' },
  { id: 'grafik', t: 'Grafik varaq', tag: 'Grafika', d: () => tr('akvarel, ruchka, kollaj va yana 4 uslub'), img: () => styImg('akvarel') },
  // 16.12 (egasi): «Odamlar bilan» kartasi olib tashlandi — bitta rasmga kerak emas; personajlar «+», «@», «/odamlar» da va «Rakurslar toʻplami» andozasida (hamma kadrda bir xil odamlar)
  { id: 'video', t: 'Animatsiya', tag: 'Video', d: () => tf('aylanma, yaqinlashish, dron · 5 soniya · ${c} tanga', { c: coinsOf(vidEng0()) }), img: () => './uslub/video.webp', play: true },
  // 16.12 (prototip): loyihadan kod bilan chiziladi — AI yoʻq, tanga yoʻq; Master reja loyihasi ochiq boʻlmasa — oʻchiq
  { id: 'taxta', t: 'Bosh reja taxtasi', tag: 'Loyihadan', d: () => (ctxProject() ? tr('bino raqamlari, qavatlar, maydonlar va TIK loyihadan · bepul') : tr('Master reja loyihasidan ochiladi')), img: () => './uslub/taxta.webp' },
];
function useCard(id: string): void {
  if (id === 'taxta') { pop = ''; openTaxtaDlg(); return; }
  andoza = null; BATCH = null; TOPLAM = null; pop = '';
  if (id === 'video') { enterVid(); if (!base()) { fileFor = 'base'; fileIn.click(); } return; }
  VID = null;
  if (id === 'foto') A.sty = 'foto';
  else if (id === 'kun') { andoza = 'kun'; BATCH = ['foto', 'oltin', 'kech', 'qish']; A.sty = 'foto'; }
  else if (id === 'rakurs') { andoza = 'rakurs'; BATCH = VIEWS.map(v => v[0]); if (!A.sty || !STY_GROUPS[0][1].includes(A.sty)) A.sty = 'foto'; }   // 16.12: uslub qoladi (foto guruhidan), kamera 3 ta
  else if (id === 'grafik') { A.sty = 'akvarel'; pop = 'uslub'; }
  save(); startOff = true;
  if (MODE !== 'sahna') { MODE = 'sahna'; try { localStorage.setItem(MODE_K, MODE); } catch { /* */ } renderHeader(); }
  if (!base()) { fileFor = 'base'; fileIn.click(); }
  paintSodda(); rsTa.focus();
}

/* ---- koʻnikmalar «/» (8) ---- */
interface Skill { c: string; t: string; i: string; p?: () => string; on?: () => boolean; run?: () => void }
const SKILLS: Skill[] = [
  { c: 'uslub', t: 'Uslubni tanlash: foto va grafika', i: ICON.spark, p: () => tf('${n} ta', { n: STY.length }), run: () => openPop('uslub') },
  { c: 'kun-vaqti', t: 'Kun vaqti va fasl: kunduz, oltin soat, kechki chiroqlar, qish', i: ICON.sun, p: () => tf('${c} tanga', { c: coinsOf(A.engine) * 4 * (A.n ?? 1) }), run: () => useCard('kun') },
  { c: 'odamlar', t: 'Odamlar: 13 personaj, 3 fasl', i: IC2.people, on: () => REFS.length < MAX_REFS, run: () => openPop('ppl') },
  { c: 'referens', t: 'Referens rasm fayldan: uslub, material, yorugʻlik', i: IC2.image, on: () => REFS.length < MAX_REFS, run: () => { fileFor = 'ref'; fileIn.click(); } },
  { c: 'asos', t: 'Asos rasmni almashtirish', i: IC2.file, run: () => openPop('asos') },
  { c: 'kattalashtirish', t: 'Natijani 2 marta kattalashtirish', i: ICON.up, p: () => tf('${c} tanga', { c: coinsOf('up2') }), on: () => canUp(curOut()) && !upBusy, run: () => { const o = curOut(); if (o) void upscale(o, 'up2'); } },
  { c: 'solishtirish', t: 'Natijani asos bilan solishtirish', i: IC2.cmp, on: () => !!curOut(), run: () => { view = 'cmp'; startOff = true; if (MODE !== 'sahna') setMode('sahna'); } },
  { c: 'chizmadon', t: 'Natijani Chizmadonga yuborish', i: ICON.arrow, on: () => !!curOut(), run: () => { const o = curOut(); if (o) void toChizmadon(o); } },
  { c: 'taxta', t: 'Natijalar taxtasi: har natija oʻz asosiga ulangan', i: IC2.board, run: () => setMode('taxta') },
  { c: 'bosh-reja', t: 'Bosh reja taxtasi: bino raqamlari, qavatlar, maydonlar va TIK loyihadan', i: IC2.layers, p: () => tr('bepul'), on: () => !!ctxProject(), run: () => openTaxtaDlg() },
  { c: 'sozlash', t: 'Nozik sozlash: nima tasvirlangan, sodiqlik, variantlar, Foto+', i: IC2.tune, run: () => openPop('tune') },
  { c: 'belgilab', t: 'Belgilab tahrirlash: faqat chizilgan joy oʻzgaradi', i: IC2.wand, p: () => (CFG?.owner ? '' : tf('${c} tanga', { c: coinsOf(BG_ENG) ?? 2 })), on: () => !!curOut() && !curOut()!.vid, run: () => { const o = curOut(); if (o) void openBg(o); } },
  { c: 'rakurslar', t: 'Rakurslar toʻplami: dron, fasad detali, ichkaridan tashqariga', i: IC2.cam, p: () => tf('${c} tanga', { c: coinsOf(A.engine) * 3 * (A.n ?? 1) }), run: () => useCard('rakurs') },
  { c: 'video', t: 'Animatsiya: natija yoki asosdan qisqa video (aylanma, yaqinlashish, dron)', i: IC2.film, p: () => tf('${c} tanga', { c: coinsOf(vidEng0()) }), on: () => !!base(), run: () => enterVid() },
  { c: 'rejaga', t: 'Rejaga qaytarish: tepadan landshaftni qatlam va daraxtlarga, DXF va GeoJSON ga', i: IC2.layers, on: () => !!CFG?.owner && (!!curOut() || !!base()), run: () => void openLs(curOut()) },
  { c: 'taqdimot', t: 'Master reja taqdimoti', i: IC2.slides, on: () => false },
];
const SOON = new Set(['taqdimot']);
const slashList = (): Skill[] => { const q = slashQ.toLowerCase(); return SKILLS.filter(s => !q || s.c.startsWith(q) || tr(s.t).toLowerCase().includes(q)); };
const soonSkill = (c: string): boolean => SOON.has(c) || (c === 'video' && !vidOn()) || (c === 'belgilab' && !bgOn());
const skillOn = (s: Skill): boolean => !soonSkill(s.c) && (s.on ? s.on() : true);
function runSkill(s: Skill): void {
  if (!skillOn(s)) return;
  rsTa.value = currentExtra(); fitTa(); pop = '';
  s.run?.(); if (pop === 'slash') pop = ''; paintSodda();
}

/* ---- yozish qatori (1) ---- */
const fitTa = (): void => { rsTa.style.height = 'auto'; rsTa.style.height = `${rsTa.value ? Math.min(110, Math.max(22, rsTa.scrollHeight)) : 22}px`; };   // 16.12: boʻsh maydon — bir qator (uzun izoh ikki qatorga choʻzmasin)
rsTa.value = A.extra;
rsTa.oninput = () => {
  const v = rsTa.value, m = /^\/([\w-]*)$/.exec(v);
  if (m) { slashQ = m[1]; if (pop !== 'slash') slashI = 0; pop = 'slash'; drawPop(); return; }
  if (/(^|\s)@$/.test(v)) { rsTa.value = v.slice(0, -1); pop = 'at'; paintSodda(); return; }
  if (pop === 'slash') { pop = ''; drawPop(); }
  if (VID) VID.extra = v;
  else { A.extra = v; save(); }
  fitTa();
};
rsTa.onkeydown = e => {
  if (pop === 'slash') {
    const L = slashList();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (L.length) slashI = (slashI + (e.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length; drawPop(); return; }
    if (e.key === 'Enter') { e.preventDefault(); const s = L[slashI]; if (s) runSkill(s); return; }
  }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void go(); }
};
document.addEventListener('pointerdown', e => {
  if (!SODDA || !pop || rsDock.contains(e.target as Node)) return;
  // Sahna shu yerda qayta chizilsa, bosilgan kadr tugmasi click kelguncha yoʻqoladi.
  if (e.target instanceof Element && e.target.closest('#rsStage')) {
    popAncor()?.setAttribute('aria-expanded', 'false');
    if (pop === 'slash') rsTa.value = currentExtra();
    pop = ''; popKarta = false; drawPop();
  } else closePop();
}, true);

function chipBtn(name: string, kids: (Node | string | null)[], cls = '', title = ''): HTMLElement {
  return h('button', { type: 'button', class: `rs-chip ${cls}`.trim(), 'data-pop': name, 'aria-haspopup': 'true', 'aria-expanded': pop === name && !popKarta, title: title || null, 'aria-label': title || null, onclick: () => (pop === name && !popKarta ? closePop() : openPop(name)) }, ...kids);
}
function rowEl(): (Node | null)[] {
  const b = base(), own = !!CFG?.owner, off = !!CFG && !CFG.enabled;
  const tuned = A.fid !== 'qatiy' || (A.n ?? 1) !== 1 || plusFor(A);
  return [
    chipBtn('plus', [ic(IC2.plus)], 'q', tr('Qoʻshish')),
    chipBtn('asos', b ? [h('img', { src: b.img, alt: '' }), h('span', {}, tr('Asos')), h('b', {}, b.name), ic(ICON.chev)] : [ic(IC2.image), h('b', {}, tr('Asos tanlang'))], b ? '' : 'need', b ? `${tr('Asos')}: ${b.name}` : ''),   // 16.12: past ekranda faqat rasm — nomi title da
    ...REFS.map((r, i) => h('span', { class: 'rs-chip ref', 'data-ref': i },
      h('img', { src: r.img, alt: r.name }),
      h('button', { type: 'button', class: 'rl', 'data-pop': `role:${i}`, 'aria-haspopup': 'listbox', 'aria-expanded': pop === `role:${i}`, onclick: () => (pop === `role:${i}` ? closePop() : openPop(`role:${i}`)) }, tr((ROLES.find(x => x[0] === r.role) ?? ROLES[0])[1])),
      h('button', { type: 'button', class: 'x', 'aria-label': tr('Referensni olib tashlash'), onclick: () => { REFS.splice(i, 1); saveRefs(); paintSodda(); } }, ic(ICON.x)))),
    ...(VID ? [
      h('span', { class: 'rs-chip tpl', id: 'rsVid' },
        h('button', { type: 'button', class: 'rl', 'data-pop': 'video', 'aria-haspopup': 'true', 'aria-expanded': pop === 'video', onclick: () => (pop === 'video' ? closePop() : openPop('video')) },
          ic(IC2.film), h('span', {}, tr('Animatsiya')), h('b', {}, `${tr((MOVES.find(x => x[0] === VID!.move) ?? MOVES[0])[1])} · ${tf('${d} s', { d: VID.dur })}`), ic(ICON.chev)),
        h('button', { type: 'button', class: 'x', 'aria-label': tr('Animatsiyani bekor qilish'), onclick: () => { VID = null; pop = ''; paintSodda(); } }, ic(ICON.x))),
      // 12.12 (egasi: «faqat Magi turibdimi?»): model chipi bosiladi — Magi 2 / Happy Wan roʻyxati
      chipBtn('vmodel', [h('b', {}, VID_M[VID.eng].n), h('span', { class: 'n' }, own ? VID_M[VID.eng].q : tf('${c} tanga', { c: vidPrice() })), vidEngs().length > 1 ? ic(ICON.chev) : null]),
    ] : [
      andoza ? h('span', { class: 'rs-chip tpl', id: 'rsTpl' }, ic(andoza === 'rakurs' || andoza === 'toplam' ? IC2.cam : ICON.sun), h('span', {}, tr('Andoza')), h('b', {}, andoza === 'toplam' ? `${tr('Rakurslar toʻplami')} · ${tf('${n} kadr', { n: toplamSrc().length })} · ${styName(A.sty)}` : andoza === 'rakurs' ? `${tr('Rakurslar toʻplami')} · ${styName(A.sty)}` : tr('Kun vaqti va fasl')), h('button', { type: 'button', class: 'x', 'aria-label': tr('Andozani olib tashlash'), onclick: () => { andoza = null; BATCH = null; TOPLAM = null; paintSodda(); } }, ic(ICON.x)))
        : chipBtn('uslub', [A.sty ? h('img', { src: styImg(A.sty), alt: '' }) : null, h('span', {}, tr('Uslub')), h('b', {}, A.sty ? styName(A.sty) : tr('Referens boʻyicha')), ic(ICON.chev)]),
      // 16.12 (egasi): toʻplamda (albom kadrlari) — hamma kadrda bir xil personajlar
      andoza === 'toplam' ? chipBtn('ppl', [ic(IC2.people), h('span', {}, tr('Odamlar')), h('b', {}, String(REFS.filter(r => r.role === 'odamlar').length))], '', tr('Hamma kadrlarda bir xil odamlar')) : null,
      chipBtn('model', [h('b', {}, engLabel(A.engine)), own ? null : h('span', { class: 'n' }, tf('${c} tanga', { c: coinsOf(A.engine) })), ic(ICON.chev)]),
      chipBtn('tune', [ic(IC2.tune), tuned ? h('i', { class: 'dot' }) : null], 'q', tr('Nozik sozlash')),
    ]),
    h('span', { class: 'sp' }),
    h('button', { type: 'button', class: `btn btn-primary rs-go${busy ? ' ish' : ''}`, id: 'rsGo', title: busy && prog ? prog : tr('Ctrl + Enter'), disabled: busy || !b || off || !!(VID && visibleResult()?.vid), onclick: () => void go() },
      busy ? sirkul(16, true) : ic(VID ? IC2.film : ICON.spark),
      busy ? prog.replace(/ \([^)]*\)$/, '') : VID ? tf('Video yaratish · ${d} s', { d: VID.dur }) : andoza === 'toplam' ? tf('Render · ${n} ta rasm', { n: toplamSrc().length * (A.n ?? 1) }) : BATCH ? tf('Render · ${n} ta rasm', { n: BATCH.length * (A.n ?? 1) }) : (A.n ?? 1) > 1 ? tf('Render qilish · ${n} variant', { n: A.n ?? 1 }) : tr('Render qilish'),
      busy || own ? null : h('em', { class: 'ren-price' }, tf('${c} tanga', { c: VID ? vidPrice() : priceNow() }))),
  ];
}

/* ---- oynalar ---- */
function mi(icon: string, label: string, fn: (() => void) | null, right: string | null = null, extra: Record<string, unknown> = {}): HTMLElement {
  return h('button', { type: 'button', class: 'rs-mi', disabled: !fn, onclick: fn ?? undefined, ...extra }, ic(icon), h('span', { class: 'tx' }, tr(label)), right != null ? h('em', {}, right) : null);
}
async function refFromOut(o: RenderOut): Promise<void> {
  if (REFS.length >= MAX_REFS || REFS.some(r => r.id === o.id)) return;
  const im = await readable(o).then(img => shrink(img, 1024)).catch(() => null);
  if (!im) { toast(tr('Rasm yuklanmadi — internetni tekshiring')); return; }
  REFS.push({ id: o.id, img: im.url, name: o.name, role: 'uslub' }); saveRefs(); toast(tr('Referensga qoʻshildi')); renderAll();
}
function styTile(k: string, fn: () => void): HTMLElement {
  return h('button', { type: 'button', class: 'rs-sty', 'aria-pressed': A.sty === k && !andoza && !VID, 'data-sty': k, title: styName(k), onclick: fn },
    h('img', { src: styImg(k), alt: '', loading: 'lazy', draggable: 'false' }), h('span', {}, styName(k)));
}
function popKids(): (Node | null)[] {
  const b = base(), own = !!CFG?.owner, kind = pop.split(':')[0];
  const full = REFS.length >= MAX_REFS;
  if (kind === 'plus') return [
    h('h3', {}, tr('Qoʻshish')),
    mi(IC2.file, 'Asos rasm — fayldan', () => { closePop(); fileFor = 'base'; fileIn.click(); }, null, { id: 'srcFile' }),
    mi(IC2.image, 'Referens rasm — fayldan', full ? null : () => { closePop(); fileFor = 'ref'; fileIn.click(); }, `${REFS.length} / ${MAX_REFS}`, { id: 'refAdd' }),
    mi(IC2.people, 'Odamlar', full ? null : () => openPop('ppl'), null, { id: 'pplAdd' }),
    mi(IC2.at, 'Referenslar va natijalardan', () => openPop('at'), '@'),
    mi(IC2.slash, 'Koʻnikmalar', () => { rsTa.value = '/'; slashQ = ''; rsTa.focus(); openPop('slash'); }, '/'),
    isOwner() ? h('a', { class: 'rs-mi', href: '../bino.html' }, ic(ICON.ext), h('span', { class: 'tx' }, tr('Bino studiyasi'), ' — ', tr('fasad, hajm, kvartiralar, AI render'))) : null,
  ];
  if (kind === 'asos') return [
    h('h3', {}, tr('Asos rasm — geometriya va kadr')),
    ...(SRC.length ? SRC.map(s => srcRow(s, () => { setBase(s.id); startOff = false; selOut = ''; if (lastOut()) view = 'natija'; closePop(); renderAll(); }, () => void (async () => { await delSrc(s.id); SRC = await listSrc(); if (baseId === s.id) setBase(SRC[0]?.id ?? ''); renderAll(); })()))
      : [h('p', { class: 't-small' }, tr('Hali hech narsa yuborilmagan. Master reja, Joyshunos yoki Koʻchasozdan «Render studiyasiga» bosing yoki fayl yuklang.'))]),
    mi(IC2.file, 'Fayldan yuklash', () => { closePop(); fileFor = 'base'; fileIn.click(); }),
  ];
  if (kind === 'uslub') return [
    h('div', { class: 'rs-ph' }, h('b', {}, tr('Uslub')), h('span', {}, tr('namunalar — Nano Banana 3, bitta loyiha'))),
    ...STY_GROUPS.map(([g, ids]) => h('div', { class: 'rs-styg' }, h('span', { class: 'glabel' }, tr(g)),
      h('div', { class: 'rs-stys' }, ...ids.map(k => styTile(k, () => { A.sty = k; andoza = null; BATCH = null; save(); closePop(); }))))),
    REFS.length ? h('button', { type: 'button', class: 'tile wide', 'aria-pressed': !A.sty, 'data-sty': '', onclick: () => { A.sty = ''; save(); closePop(); } }, tr('Referens boʻyicha')) : null,
  ];
  if (kind === 'model') return [
    h('h3', {}, tr('Model')),
    ...ENGINES.map(([k, n]) => h('button', { type: 'button', class: 'rs-mi eng', 'aria-pressed': A.engine === k, 'data-eng': k, onclick: () => { A.engine = k; save(); closePop(); } },
      h('span', { class: 'tx' }, h('b', {}, tr(n)), h('span', {}, engDesc(k))), own ? null : h('em', {}, tf('${c} tanga', { c: coinsOf(k) })))),
    ...(own && LAB.some(([k]) => CFG?.engines?.[k]) ? [h('h3', {}, tr('Sinov modellari (faqat egasi)')), ...LAB.filter(([k]) => CFG?.engines?.[k]).map(([k, n]) => h('button', { type: 'button', class: 'rs-mi eng', 'aria-pressed': A.engine === k, 'data-eng': k, onclick: () => { A.engine = k; save(); closePop(); } }, h('span', { class: 'tx' }, h('b', {}, n))))] : []),
  ];
  if (kind === 'tune') {
    const fromSvc = b && b.from !== 'fayl' && b.from !== 'natija' ? tr((FROM[b.from] ?? FROM.fayl)[0]) : '';
    return [
      h('div', { class: 'rs-ph' }, h('b', {}, tr('Nozik sozlash')), h('span', {}, tr('odatda tegilmaydi'))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Nima tasvirlangan')), fromSvc && b?.subj === A.subj ? h('span', { class: 'ok' }, tf('${s} dan keldi, oʻzi aniqlandi', { s: fromSvc })) : null),
      h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Nima tasvirlangan'), id: 'rsSubj' }, ...SUBJECTS.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.subj === k, onclick: () => { A.subj = k; save(); paintSodda(); } }, tr(n)))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Asosga sodiqlik'))),
      h('div', { class: 'seg', role: 'group', 'aria-label': tr('Asosga sodiqlik'), id: 'rsFid' }, ...FIDELITY.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': A.fid === k, onclick: () => { A.fid = k; save(); paintSodda(); } }, tr(n)))),
      h('p', { class: 't-small' }, tr(A.fid === 'qatiy' ? 'Binolar soni, qavatlar, joylashuv va kamera oʻzgarmaydi.' : A.fid === 'muvozanat' ? 'Hajm va kamera saqlanadi; fasad detallari, materiallar va obodonlashtirish qoʻshiladi.' : 'Asos — umumiy kompozitsiya; detallar va muhitni model erkin toʻldiradi.')),
      h('div', { class: 'glabel' }, h('span', {}, tr('Variantlar'))),
      h('div', { class: 'seg', role: 'group', 'aria-label': tr('Variantlar soni'), id: 'rsN' }, ...[1, 2, 4].map(n => h('button', { type: 'button', 'aria-pressed': A.n === n, onclick: () => { A.n = n; save(); paintSodda(); } }, String(n)))),
      ...(PLUS_ENGINES.includes(A.engine) && (!A.sty || STY_GROUPS[0][1].includes(A.sty)) ? [h('button', { type: 'button', class: 'ren-plus', id: 'rsPlus', 'aria-pressed': !!A.plus, onclick: () => { A.plus = !A.plus; save(); paintSodda(); } },
        h('b', {}, 'Foto+'), ' ', h('span', {}, tr('realizm · Ijodiy ×2')), own ? null : h('em', {}, `+${tf('${c} tanga', { c: coinsOf('ui2') })}`))]
        : [h('p', { class: 't-small' }, tr('Foto+ faqat Seedream 5 Lite va GPT Image 2 · 2K da, foto uslublarida.'))]),
    ];
  }
  if (kind === 'vmodel' && VID) return [
    h('h3', {}, tr('Model')),
    ...vidEngs().map(e => h('button', { type: 'button', class: 'rs-mi eng', 'aria-pressed': VID!.eng === e, 'data-eng': e, onclick: () => { VID!.eng = e; closePop(); } },
      h('span', { class: 'tx' }, h('b', {}, VID_M[e].n), h('span', {}, `${VID_M[e].q} · ${tr(VID_D[e])}`)), own ? null : h('em', {}, tf('${c} tanga', { c: coinsOf(e) * (VID!.dur / 5) })))),
  ];
  // 12.12: asos yoʻq boʻlsa ham oyna ochiladi (avval boʻsh qolardi) — boshlangʻich kadr oʻrnida «Rasm yuklash»
  if (kind === 'video' && VID) {
    const v = VID, mv = MOVES.find(x => x[0] === v.move) ?? MOVES[0];
    const selected = visibleResult()?.id ?? '', frames = imgOuts();
    const shown = frames.slice(0, 7), active = frames.find(x => x.id === selected);
    if (active && !shown.includes(active)) shown[shown.length - 1] = active;
    const fr = (id: string, img: string, name: string) => h('button', { type: 'button', class: 'rs-fr', 'aria-pressed': selected === id, 'data-from': id || 'asos', title: name, onclick: () => { if (id) { selOut = id; view = 'natija'; } else view = 'asos'; paintSodda(); } }, h('img', { src: img, alt: '' }), h('span', {}, name));
    return [
      h('div', { class: 'rs-ph' }, h('b', {}, tr('Animatsiya')), h('span', {}, tr('rasmdan qisqa video'))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Boshlangʻich kadr'))),
      b ? h('div', { class: 'rs-frs', id: 'rsFrom' }, fr('', b.img, tr('Asos rasm')), ...shown.map(o => fr(o.id, o.src, o.name.split(' · ').slice(1).join(' · ') || o.name)))
        : h('p', { class: 't-small', id: 'rsFrom' }, tr('Asos rasm yoʻq.'), ' ', h('button', { type: 'button', class: 'lnk', onclick: () => { fileFor = 'base'; fileIn.click(); } }, tr('Rasm yuklash'))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Kamera harakati'))),
      h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Kamera harakati'), id: 'rsMove' }, ...MOVES.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': v.move === k, 'data-move': k, onclick: () => { v.move = k; paintSodda(); } }, tr(n)))),
      h('p', { class: 't-small' }, tr(mv[2])),
      h('div', { class: 'glabel' }, h('span', {}, tr('Davomiylik'))),
      h('div', { class: 'seg', role: 'group', 'aria-label': tr('Davomiylik'), id: 'rsDur' }, ...([5, 10] as const).map(d => h('button', { type: 'button', 'aria-pressed': v.dur === d, onclick: () => { v.dur = d; paintSodda(); } }, tf('${d} soniya', { d })))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Sahna hayoti'))),
      h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Sahna hayoti'), id: 'rsLife' }, ...LIFE.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': v.life.includes(k), 'data-life': k, onclick: () => { v.life = v.life.includes(k) ? v.life.filter(x => x !== k) : [...v.life, k]; paintSodda(); } }, tr(n)))),
      ...(vidEngs().length > 1 ? [
        h('div', { class: 'glabel' }, h('span', {}, tr('Model'))),
        h('div', { class: 'ren-chips', role: 'group', 'aria-label': tr('Model'), id: 'rsVEng' }, ...vidEngs().map(e => h('button', { type: 'button', 'aria-pressed': v.eng === e, 'data-eng': e, onclick: () => { v.eng = e; paintSodda(); } }, `${VID_M[e].n} · ${VID_M[e].q}`))),
      ] : []),
      h('div', { class: 'rs-vsum' }, h('span', {}, `${VID_M[v.eng].n} · ${VID_M[v.eng].q} · ${tf('${d} soniya', { d: v.dur })}`), own ? null : h('b', {}, tf('${c} tanga', { c: vidPrice() }))),
      h('p', { class: 't-small' }, tr('Binolar va kamera boshlangʻich kadrdan olinadi. Harakat davomida mayda detallar oʻzgarishi mumkin.')),
    ];
  }
  if (kind === 'ppl') return [h('h3', {}, tf('Odamlar · referens ${n} / ${m}', { n: REFS.length, m: MAX_REFS })), pplPicker()];
  if (kind === 'role') {
    const i = Number(pop.split(':')[1]), r = REFS[i];
    if (!r) return [];
    return [h('h3', {}, tr('Referens roli')), ...ROLES.map(([k, n]) => h('button', { type: 'button', class: 'rs-mi', role: 'option', 'aria-selected': r.role === k, onclick: () => { r.role = k; saveRefs(); closePop(); } }, h('span', { class: 'tx' }, tr(n))))];
  }
  if (kind === 'slash') {
    const L = slashList(); if (slashI >= L.length) slashI = 0;
    return [h('h3', {}, tr('Koʻnikmalar')),
      ...(L.length ? L.map((s, i) => h('button', { type: 'button', class: `rs-mi sk${i === slashI ? ' h' : ''}`, 'data-skill': s.c, disabled: !skillOn(s), onclick: () => runSkill(s), onpointerenter: () => { if (slashI !== i) { slashI = i; rsPop.querySelectorAll('.sk').forEach((x, j) => x.classList.toggle('h', j === i)); } } },
        ic(s.i), h('code', {}, `/${s.c}`), h('span', { class: 'tx' }, tr(s.t)), h('em', {}, soonSkill(s.c) ? tr('tez orada') : s.p?.() ?? '')))
        : [h('p', { class: 't-small' }, tr('Bunday koʻnikma yoʻq'))])];
  }
  if (kind === 'at') return [
    h('h3', {}, tf('Referenslar · ${n} / ${m}', { n: REFS.length, m: MAX_REFS })),
    ...REFS.map((r, i) => h('div', { class: 'rs-refrow' }, h('img', { src: r.img, alt: '' }), h('span', { class: 'tx' }, r.name), h('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPop(`role:${i}`) }, tr((ROLES.find(x => x[0] === r.role) ?? ROLES[0])[1]), ic(ICON.chev)))),
    mi(IC2.file, 'Fayldan', full ? null : () => { closePop(); fileFor = 'ref'; fileIn.click(); }),
    mi(IC2.people, 'Odamlar', full ? null : () => openPop('ppl')),
    ...(OUT.length ? [h('h3', {}, tr('Natijadan referens')), h('div', { class: 'ren-gal' }, ...OUT.slice(0, 9).map(o => h('button', { type: 'button', 'aria-label': o.name, title: o.name, disabled: full, onclick: () => void refFromOut(o) }, h('img', { src: o.src, alt: '' }))))] : []),
  ];
  return [];
}
let popOldin = '';
function drawPop(): void {
  const yangi = pop !== popOldin; popOldin = pop;
  rsPop.hidden = !pop;
  if (!pop) { rsPop.replaceChildren(); dockYig(); return; }
  rsPop.className = `rs-pop p-${pop.split(':')[0]}${yangi ? ' och' : ''}`;
  rsPop.replaceChildren(...popKids().filter((x): x is Node => !!x));
  placePop();
}
/** Oyna qaysi tugmadan chiqqan */
const popAncor = (): HTMLElement | null => (popKarta ? document.querySelector<HTMLElement>(`#rsDraft [data-pa="${pop}"]`) : null)
  ?? (pop === 'slash' || pop === 'at' ? null : rsRow.querySelector<HTMLElement>(`[data-pop="${pop}"]`));
/** Oyna oʻz tugmasining ustida ochiladi va unga kalta sim bilan ulanadi; joy yetmasa — tugma ostida (faqat Taxtadagi karta) */
function placePop(): void {
  if (!pop || rsPop.hidden) return;
  const d = rsDock.getBoundingClientRect(), a = popAncor()?.getBoundingClientRect() ?? null, t = a ?? new DOMRect(d.left + 28, d.top, 0, 0), top0 = Math.max(8, header.getBoundingClientRect().bottom + 8), G = 18;
  const chet = a && popKarta ? a.top : d.top;   // pastki qatordagi tugmalar — butun qator ustida
  rsPop.style.maxHeight = '560px';
  const tepa = chet - G - top0, ost = popKarta && a ? innerHeight - a.bottom - G - 8 : 0, past = rsPop.offsetHeight > tepa && ost > tepa;   // sigʻmasa — keng tomonga
  rsPop.style.maxHeight = `${Math.max(160, Math.min(560, past ? ost : tepa))}px`;
  const w = rsPop.offsetWidth, x = t.left + Math.min(t.width / 2, 22), left = Math.max(12, Math.min(t.left - 14, innerWidth - w - 12));
  const y = past ? a!.bottom + G : 0;
  Object.assign(rsPop.style, { left: `${left}px`, top: past ? `${y}px` : 'auto', bottom: past ? 'auto' : `${innerHeight - chet + G}px` }); rsPop.style.setProperty('--ox', `${Math.max(14, Math.min(w - 14, x - left))}px`); rsPop.style.setProperty('--oy', past ? '0%' : '100%');
  dockYig(a ? { id: 'pop', a: [x - d.left, (past ? a.bottom : a.top) - d.top], b: [Math.max(left + 14, Math.min(left + w - 14, x)) - d.left, (past ? y : chet - G) - d.top], cls: 'yon', tik: true } : null);
}
/* ---- pastki qator simlari: chiplar «Render» tugmasigacha bitta zanjir; ustiga borilsa yorugʻlik zanjirdan oʻtadi, render ketayotganda toʻxtovsiz ---- */
let dockIds: string[] = [], dockNur: (() => void) | null = null, dockPop: Sim | null = null;
function dockYig(sim: Sim | null = null): void {
  dockPop = sim; const r0 = rsDock.getBoundingClientRect(), L: Sim[] = []; if (!r0.width) return;
  const q = [...rsRow.querySelectorAll<HTMLElement>('.rs-chip,.rs-go')].map(e => e.getBoundingClientRect()).filter(x => x.width);
  for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], y = a.top + a.height / 2; if (Math.abs(y - b.top - b.height / 2) > 4 || b.left <= a.right) continue; L.push({ id: `c${i}`, a: [a.right - r0.left, y - r0.top], b: [b.left - r0.left, y - r0.top] }); }
  dockIds = L.map(x => x.id); DSIM.set(L, true); if (dockPop) L.push(dockPop); DSIM.set(L);
  if (busy && !dockNur && dockIds.length) dockNur = DSIM.nur(dockIds, { davom: true }); else if (!busy && dockNur) { dockNur(); dockNur = null; }
}
rsRow.addEventListener('pointerover', e => { const g = (e.target as HTMLElement).closest('#rsGo'); if (g && !g.contains(e.relatedTarget as Node) && !busy && dockIds.length) DSIM.nur(dockIds); });

/* ---- rasmga sim bilan ulanadigan tugma: doirada belgi, yonida nomi. Sahna, boshlash ekrani va Taxtada bitta koʻrinish ---- */
function tl(k: string, icon: string, label: string, fn: (() => void) | null, o: { attr?: string; title?: string; narx?: string | null; soon?: boolean } = {}): HTMLElement {
  return h('button', { type: 'button', class: 'rs-tl', [o.attr ?? 'data-tool']: k, 'data-sim': k, disabled: !fn, title: o.title ? `${tr(label)} · ${o.title}` : tr(label), 'aria-label': tr(label), onclick: fn ?? undefined },
    h('i', {}, ic(icon)), h('b', {}, tr(label)), o.soon ? h('em', { class: 'soon' }, tr('tez orada')) : o.narx ? h('em', {}, o.narx) : null);
}
/** Sahna va boshlash ekrani simlari: rasmning oʻng chetidan tugmalarga, chap chetidan — tanlangan kichik rasmga */
let sahnaNur: (() => void) | null = null;
/** Ish qachon boshlangan: sahna burchagi ham, Taxtadagi kutish oʻrni ham shu vaqtdan hisoblaydi */
const ishVaqti = (key: string): Pick<Ish, 't0' | 't' | 'n' | 'bitdi'> => key.startsWith('up:') ? { t0: upT, t: upT } : key.startsWith('vup:') ? { t0: vupT, t: vupT } : { t0: ISHN.t0, t: ISHN.t, n: ISHN.n, bitdi: ISHN.bitdi };
/** Hozir nima tayyorlanyapti — burchakdagi kolba va foiz uchun */
const ishHozir = (): Ish | null => busy ? { key: 'ish', sek: RUN_S[zFixing ? BG_ENG : FILM?.run ? 'film' : VID ? VID.eng : A.engine] ?? 40, ...ishVaqti('ish'), izoh: prog || tr('Yaratilmoqda…') }
  : upBusy ? { key: `up:${upFrom}`, sek: RUN_S[upBusy] ?? 90, ...ishVaqti('up:'), izoh: tr('Kattalashtirilmoqda…') } : vupBusy ? { key: `vup:${vupBusy}`, sek: RUN_S.vup, ...ishVaqti('vup:'), izoh: tr('Kattalashtirilmoqda…') } : null;
/** Natijalar qatoridagi boʻsh oʻrin ham shu foizga toʻlib boradi */
const KUTISH = new Kutish(p => { rsUy.querySelector<HTMLElement>('.rs-rail .kut')?.style.setProperty('--u', p.toFixed(3)); });
function simYig(darhol = false): void {
  const L: Sim[] = [], r0 = rsMain.getBoundingClientRect(), f = MODE === 'sahna' ? rsUy.querySelector<HTMLElement>('.rs-frame,.rs-asos') : null;
  const q = (e: Element) => { const x = e.getBoundingClientRect(); return { l: x.left - r0.left, r: x.right - r0.left, y: x.top + x.height / 2 - r0.top, h: x.height }; };
  if (f && r0.width > 760) {
    const a = q(f), rail = rsUy.querySelector('#rsRail'), on = rail?.querySelector('[aria-pressed=true]');
    if (on && rail) { const z = q(on), R = q(rail); if (Math.abs(z.y - R.y) < R.h / 2) L.push({ id: 'k', a: [z.r, z.y], b: [a.l, a.y], sil: true }); }
    rsUy.querySelectorAll<HTMLElement>('[data-sim]').forEach((e, i) => { const z = q(e.querySelector('.im') ?? e); if (z.h) L.push({ id: `s:${e.dataset.sim}`, a: [a.r, a.y], b: [z.l, z.y], cls: (e as HTMLButtonElement).disabled ? 'och' : '', kech: 60 + i * 34 }); });
  }
  SIM.set(L, darhol);
  const kerak = !!f?.matches('.rs-frame') && (busy || !!upBusy || !!vupBusy);
  if (kerak && !sahnaNur) sahnaNur = SIM.nur(['k'], { davom: true, ramka: () => { const e = rsUy.querySelector('.rs-frame')?.getBoundingClientRect(), z = rsMain.getBoundingClientRect(); return e?.width ? { x: e.left - z.left, y: e.top - z.top, w: e.width, h: e.height, r: 12, kes: KUTISH.olcham() } : null; } });
  else if (!kerak && sahnaNur) { sahnaNur(); sahnaNur = null; }
}
{ let ustida = '';
  const yon = (id: string) => { if (id === ustida) return; ustida = id; SIM.yorit(id ? [`s:${id}`] : []); if (id) SIM.nur([`s:${id}`]); };
  rsUy.addEventListener('pointerover', e => { if (MODE === 'sahna') yon((e.target as HTMLElement).closest<HTMLElement>('[data-sim]:not(:disabled)')?.dataset.sim ?? ''); });
  rsUy.addEventListener('pointerleave', () => yon('')); }

/* ---- boshlash ekrani (2) ---- */
function startEl(b: RenderSrc | null): HTMLElement {
  return h('div', { class: 'rs-start', id: 'rsStart' },
    h('div', { class: 'rs-st-a' },
      h('h1', {}, tr('Bugun nimani koʻrsatamiz?')),
      b ? h('button', { type: 'button', class: 'rs-asos', id: 'rsSeeBase', title: tr('Kadrni koʻrish'), style: `--n:${(b.w && b.h ? b.w / b.h : 16 / 9).toFixed(4)}`, onclick: () => { startOff = true; view = 'asos'; paintSodda(); } }, h('img', { src: b.img, alt: b.name }))
        : h('button', { type: 'button', class: 'rs-asos bosh', id: 'rsUpload', style: '--n:1.7778', onclick: () => { fileFor = 'base'; fileIn.click(); } }, ic(ICON.up), h('b', {}, tr('Rasm yuklash'))),
      b ? h('p', {}, h('b', {}, b.name), ' ', h('span', {}, tr((FROM[b.from] ?? FROM.fayl)[0]))) : h('p', {}, tr('Asos rasm yoʻq. Master reja, Joyshunos yoki Koʻchasozdan «Render studiyasiga» yuboring yoki fayl yuklang.'))),
    h('div', { class: 'rs-cards', id: 'rsCards' }, ...CARDS.map(c => {
      const src = c.img?.() ?? b?.img ?? null, soon = cardSoon(c);
      return h('button', { type: 'button', class: 'rs-card', 'data-card': c.id, 'data-sim': c.id, disabled: soon, title: `${tr(c.t)} · ${c.d()}`, onclick: soon ? undefined : () => useCard(c.id) },
        h('span', { class: `im${Array.isArray(src) ? ' quad' : ''}` }, ...(Array.isArray(src) ? src.map(u => h('img', { src: u, alt: '' })) : [src ? h('img', { src, alt: '', style: c.f ? `filter:${c.f}` : null }) : ic(IC2.image)]),
          c.play ? h('span', { class: 'pl' }, ic(IC2.play)) : null),
        h('span', { class: 'tx' }, h('b', {}, tr(c.t)), h('span', {}, c.d())), soon ? h('em', { class: 'soon' }, tr('tez orada')) : null);
    })),
    h('div', { class: 'rs-stystrip', id: 'rsStyles', role: 'group', 'aria-label': tr('Uslublar') },
      h('b', { title: tf('${n} ta · bittasini bosing, keyin «Render qilish»', { n: STY.length }) }, tr('Uslublar')),
      h('div', { class: 'row' }, ...STY.map(([k]) => styTile(k, () => { A.sty = k; andoza = null; BATCH = null; VID = null; save(); startOff = true; paintSodda(); rsTa.focus(); })))));
}
const cardSoon = (c: Card): boolean => !!c.soon || (c.id === 'video' && !vidOn()) || (c.id === 'taxta' && !ctxProject());

/* ---- sahna: natija ustida asboblar (6) va tarix tasmasi ---- */
/** video elementi qayta chizishda yangilanmaydi (aks holda har bosishda boshidan boshlanadi) */
let VEL: { id: string; el: HTMLVideoElement } | null = null;
/** 12.12: video havolasi (R2, imzoli) 1 soatda eskiradi — koʻrsatishdan oldin serverdan yangisi olinadi (45 daqiqa keshlanadi) */
const VLINK = new Map<string, { url: string; t: number }>();
async function freshVid(o: RenderOut): Promise<string> {
  const c = o.job ? VLINK.get(o.job) : undefined;
  if (c && Date.now() - c.t < 45 * 60e3) return c.url;
  if (!o.job) return o.vid ?? '';
  try { const j = await renderApi.job(o.job); if (j.out) { VLINK.set(o.job, { url: j.out, t: Date.now() }); return j.out; } } catch { /* eski havola qoladi */ }
  return o.vid ?? '';
}
function vidEl(o: RenderOut): HTMLVideoElement {
  if (VEL?.id === o.id) return VEL.el;
  const c = o.job ? VLINK.get(o.job) : undefined;
  const el = h('video', { class: 'ren-img rs-video', id: 'rsVideo', src: c && Date.now() - c.t < 45 * 60e3 ? c.url : null, poster: o.src, controls: true, loop: true, playsinline: true, preload: 'auto' }) as HTMLVideoElement;
  el.muted = true; el.autoplay = true;
  if (!el.getAttribute('src')) void freshVid(o).then(u => { if (u && VEL?.el === el) { el.src = u; void el.play().catch(() => { /* avtoijro taqiqlangan */ }); } });
  VEL = { id: o.id, el }; return el;
}
/** 17.12: 720p videoni (Muse Video 2) 1080p ga — Topaz Proteus, serverda (vup); 17.12 18:04 egasi: hammaga */
/* 17.12 egasi: «4k ham» — 4K (vup4k) har qanday server videosidan (720p ×3, 1080p ×2); kattalashtirilgandan emas */
const vupOn = (o: RenderOut, e: 'vup' | 'vup4k' = 'vup'): boolean => !!CFG?.engines?.[e] && !!o.vid && !!o.job
  && (e === 'vup' ? o.model === VID_M.muse2.n : Object.values(VID_M).some(m => m.n === o.model));
let vupBusy = '', vupT = 0;
async function vidUp(o: RenderOut, e: 'vup' | 'vup4k' = 'vup'): Promise<void> {
  if (!vupOn(o, e) || vupBusy) return;
  const lbl = e === 'vup4k' ? '4K' : '1080p';
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  vupBusy = o.id; vupT = performance.now(); (SODDA ? paintSodda() : renderStage()); toast(tf('Video ${p} ga kattalashtirilmoqda… (1–5 daqiqa)', { p: lbl }));
  try {
    const j = await createWithRoom({ engine: e, from: o.job });
    FOLLOW.add(j.id);
    const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
    if (r.status === 'done' && r.out) VLINK.set(r.id, { url: r.out, t: Date.now() });
    const it = r.status === 'done' && r.out ? await keep(r, o.srcId, `${o.name} · ${lbl}`, o.orig, { vid: r.out, par: o.id, sty: 'video' }) : null;
    vupBusy = '';
    if (it) { OUT = await listOut(); selOut = it.id; view = 'natija'; renderAll(); if (SODDA) paintSodda(); }
    else { toast(tr('Video kattalashtirilmadi — tanga qaytarildi') + (r.errDetail ? ` · ${r.errDetail}` : '')); (SODDA ? paintSodda() : renderStage()); }
  } catch (e) { vupBusy = ''; toast(errText(e)); (SODDA ? paintSodda() : renderStage()); }
}
/** Animatsiya: boshlangʻich kadr → server (Magi 2 / Happy Wan) → video natija; ota natija (par) taxtada ulanadi */
async function videoGo(o = visibleResult()): Promise<void> {
  const b = base(), v = VID; if (!b || busy || !v || o?.vid || (o && o.srcId !== b.id)) return;
  v.from = o?.id;
  const { move, dur, eng, life, extra } = v, subj = A.subj ?? 'reja';
  // Bitta asosdan turli rakurslar olinadi. Tavsifsiz natijaga asosning eski rakursini bermaymiz.
  const hint = b.from === 'mr' && b.subj === 'reja' && subj === 'reja' ? (o ?? b).hint : undefined;
  track('ren/video');
  if (!CFG && !await loadCfg()) { err = errText(new ApiError('offline', '')); paintSodda(); return; }
  if (!CFG!.enabled) { err = tr('Render vaqtincha ishlamayapti'); paintSodda(); return; }
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  err = ''; needBuy = false; busy = true; pop = ''; ishBoshi(b.id);
  prog = tr('Kadr yuklanmoqda…'); paintSodda();
  const mv = tr((MOVES.find(x => x[0] === move) ?? MOVES[0])[1]);
  try {
    const inp = await upKey(`v:${o?.id ?? b.id}`, o ? await readable(o) : b.img, CFG!.maxSide || 2048, sourceMode(b));
    const orig = (await shrink(b.img, 512)).url;
    prog = tr('Video yaratilmoqda… (1–2 daqiqa)'); paintSodda();
    const j = await createWithRoom({ engine: eng, input: inp, motion: move, dur, life, extra: extra.trim() || undefined, subj, hint, source: b.from, tag: b.id });
    FOLLOW.add(j.id);
    const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
    if (r.status === 'done' && r.out) VLINK.set(r.id, { url: r.out, t: Date.now() });
    const it = r.status === 'done' && r.out ? await keep(r, b.id, `${b.name} · ${tr('Animatsiya')} · ${mv} · ${tf('${d} s', { d: dur })}`, orig, { vid: r.out, par: o?.id, sty: 'video' }) : null;
    if (it) { OUT = await listOut(); selOut = it.id; view = 'natija'; VID = null; }
    else err = tr('Video yaratilmadi — tanga qaytarildi') + (r.errDetail ? ` · ${r.errDetail}` : '');
  } catch (e) { err = errText(e); }
  busy = false; prog = ''; startOff = true; paintSodda();
}
/* 16.12 (egasi): sahnada ham yaqinlashtirish — gʻildirak kursor atrofida, − / % / + tugmalari, ikki marta bosish yoki % — butun rasm.
   Yaqinlashtirilganda ushlab surish (solishtirishda — ajratgichdan uzoqroqdan ushlansa). Holat qayta chizishda saqlanadi, boshqa rasmda — boshidan */
const SZ = { key: '', z: 1, x: 0, y: 0 };
function stageZoom(frame: HTMLElement, body: HTMLElement, key: string): HTMLElement {
  if (SZ.key !== key) Object.assign(SZ, { key, z: 1, x: 0, y: 0 });
  const pct = h('button', { type: 'button', id: 'rsZFit', title: tr('Butun rasm') }), out = h('button', { type: 'button', id: 'rsZOut', 'aria-label': tr('Uzoqlashtirish') }, '−'), inn = h('button', { type: 'button', id: 'rsZIn', 'aria-label': tr('Yaqinlashtirish') }, '+');
  const bar = h('div', { class: 'seg sm glass rs-szoom', id: 'rsZoom', role: 'group', 'aria-label': tr('Yaqinlashtirish') }, out, pct, inn);
  const apply = () => {
    const fw = frame.clientWidth, fh = frame.clientHeight;
    if (SZ.z <= 1) { SZ.z = 1; SZ.x = 0; SZ.y = 0; }
    else { const mx = fw * (SZ.z - 1) / 2 + fw * 0.3, my = fh * (SZ.z - 1) / 2 + fh * 0.3; SZ.x = Math.max(-mx, Math.min(mx, SZ.x)); SZ.y = Math.max(-my, Math.min(my, SZ.y)); }
    body.style.transformOrigin = '50% 50%';
    body.style.transform = SZ.z === 1 ? '' : `translate(${SZ.x}px, ${SZ.y}px) scale(${SZ.z})`;
    frame.classList.toggle('zoomed', SZ.z > 1);
    pct.textContent = `${Math.round(SZ.z * 100)} %`; (out as HTMLButtonElement).disabled = SZ.z <= 1; (inn as HTMLButtonElement).disabled = SZ.z >= 8;
  };
  /** cx, cy — freym markaziga nisbatan nuqta, u joyida qoladi */
  const zoomAt = (nz: number, cx = 0, cy = 0) => {
    nz = Math.max(1, Math.min(8, nz)); const f = nz / SZ.z;
    SZ.x = cx - (cx - SZ.x) * f; SZ.y = cy - (cy - SZ.y) * f; SZ.z = nz; apply();
  };
  out.onclick = () => zoomAt(SZ.z / 1.25); inn.onclick = () => zoomAt(SZ.z * 1.25); pct.onclick = () => zoomAt(1);
  frame.addEventListener('wheel', e => {
    e.preventDefault();
    const r = frame.getBoundingClientRect(), d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(SZ.z * Math.exp(-Math.max(-300, Math.min(300, d)) * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
  }, { passive: false });
  frame.addEventListener('dblclick', () => zoomAt(1));
  let pan: { x: number; y: number; sx: number; sy: number } | null = null;
  frame.addEventListener('pointerdown', e => {
    if (SZ.z <= 1 && e.button !== 1) return;
    const cb = frame.querySelector<HTMLElement>('.ren-cmp .bar');
    if (e.button === 0 && cb) { const br = cb.getBoundingClientRect(); if (Math.abs(e.clientX - (br.left + br.width / 2)) < 28) return; }   // ajratgichni ushladi
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault(); e.stopPropagation();
    pan = { x: e.clientX, y: e.clientY, sx: SZ.x, sy: SZ.y }; frame.setPointerCapture(e.pointerId); frame.classList.add('panning');
  }, true);
  frame.addEventListener('pointermove', e => { if (!pan) return; e.stopPropagation(); SZ.x = pan.sx + e.clientX - pan.x; SZ.y = pan.sy + e.clientY - pan.y; apply(); }, true);
  const end = () => { if (pan) { pan = null; frame.classList.remove('panning'); } };
  frame.addEventListener('pointerup', end, true); frame.addEventListener('pointercancel', end, true);
  requestAnimationFrame(apply);
  return bar;
}
/* ---------------- 16.12 (PROTOTIP): «Bosh reja taxtasi» ---------------- */
/** Oyna dangasa yuklanadi. «AI bilan boʻyitish uchun asos qilish» — yozuvsiz qatlam asos rasm boʻladi, sozlama manba bilan saqlanadi */
function openTaxtaDlg(): void {
  void import('./taxta-ui').then(m => m.openTaxta(root, { onBase: async (img, w, hh, name, set) => {
    const s = await addSrc({ name, from: 'mr', subj: 'reja', img, w, h: hh, taxta: set }); SRC = await listSrc(); setBase(s.id);
    A.sty = 'akvarel'; A.fid = 'qatiy'; save(); startOff = true;   // taxta uchun mos sukut: akvarel, geometriya qatʼiy (foydalanuvchi oʻzgartira oladi)
    renderAll();
    toast(tr('Yozuvsiz taxta asos rasm boʻldi. Render qilgach, natijada «Yozuvni qoʻyish» ni bosing.'));
  } })).catch(() => toast(tr('Oyna yuklanmadi — sahifani yangilang')));
}
/** AI natijasi ustiga loyihadagi haqiqiy yozuv va raqamlar → yangi natija (tanga yoʻq), ota natijaga ulanadi */
let txBusy = false;
async function taxtaText(o: RenderOut, set: NonNullable<RenderSrc['taxta']>): Promise<void> {
  if (txBusy) return; txBusy = true; paintSodda();
  try {
    const m = await import('./taxta-ui'), r = await m.textOver(await dataUrl(await fullBlob(o)), set);
    if (!r) { toast(tr('Master reja loyihasi topilmadi — yozuv qoʻyilmadi')); return; }
    const it = await addOut({ srcId: o.srcId, src: r.url, orig: o.orig, name: `${o.name} · ${tr('yozuv bilan')}`, prompt: '', model: tr('Loyihadan'), sty: o.sty, fid: o.fid, refs: 0, par: o.id });
    OUT = await listOut(); selOut = it.id; view = 'natija'; startOff = true;
    if (SODDA) paintSodda(); else { renderAll(); openViewer(it.id); }
  } catch { toast(tr('Yozuv qatlami qoʻyilmadi')); } finally { txBusy = false; paintSodda(); }
}

/** Rasmning haqiqiy nisbati (eni / boʻyi) — ramka rasm chetiga yopishadi, sim ham shu chetdan chiqadi */
const NISBAT = new Map<string, number>();
const CARD_IC: Record<string, string> = { foto: ICON.spark, kun: ICON.sun, rakurs: IC2.cam, grafik: IC2.wand, video: IC2.film, taxta: IC2.layers };
/* 22.12 (egasi: «zamonaviy, minimalistik, tugmalar bogʻlanishi bilan»): rasm ustida hech narsa turmaydi — chapda natijalar, oʻngda asboblar, hammasi rasmga sim bilan ulangan */
function stageEl(b: RenderSrc, outs: RenderOut[]): HTMLElement {
  const o = curOut(), v0 = o ? view : 'asos', own = !!CFG?.owner;
  const v = o?.vid && v0 === 'cmp' ? 'natija' : v0;   // videoda solishtirish yoʻq
  const zs = o ? ZCHK.get(o.id) : undefined, zov = zOv && v === 'natija' && zs?.s === 'ok' && zs.ov ? zs.ov : '';   // 16.12: zona xatolari qatlami
  const body = v === 'cmp' && o ? cmpBox(b.img, fullOf(o)) : o?.vid && v === 'natija' ? vidEl(o) : h('img', { class: 'ren-img', src: zov || (v === 'natija' && o ? fullOf(o) : b.img), alt: b.name });
  if (v !== 'asos' && !zov && o?.job && !o.vid && !cachedFull(o.job)) {
    const img = body instanceof HTMLImageElement ? body : body.querySelector('img');
    void freshImage(o).then(url => { if (url && img?.isConnected) img.src = url; });
  }
  const nid = v === 'asos' || !o ? b.id : o.id, frame = h('div', { class: 'rs-frame' }, body);
  const zoomBar = !o?.vid || v === 'asos' ? stageZoom(frame, body, `${b.id}|${o?.id ?? ''}|${v}`) : null;
  const ish = ishHozir(), boshqa = !!ish && ISHN.src !== b.id && !(upBusy || vupBusy), eskiEl = rsUy.querySelector<HTMLImageElement>('.rs-frame>img.ren-img:not(.rs-eski),.rs-frame .ren-cmp>img');
  const keldi = !!o && v === 'natija' && KELDI.delete(o.id); if (boshqa) KUTISH.yoq(); else KUTISH.qoy(frame, body, nid, ish, keldi ? eskiEl?.src || b.img : '');
  const kadr = h('div', { class: 'rs-kadr', style: `--n:${(NISBAT.get(nid) ?? (b.w && b.h ? b.w / b.h : 16 / 9)).toFixed(4)}` }, frame, zoomBar);
  const olch = (w: number, hh: number) => { const n = w / hh; if (!(n > 0) || Math.abs(n - (NISBAT.get(nid) ?? 0)) < .004) return; NISBAT.set(nid, n); kadr.style.setProperty('--n', n.toFixed(4)); if (kadr.isConnected) simYig(true); };
  if (body instanceof HTMLVideoElement) { if (body.videoWidth) olch(body.videoWidth, body.videoHeight); else body.addEventListener('loadedmetadata', () => olch(body.videoWidth, body.videoHeight), { once: true }); }
  else { const im = body instanceof HTMLImageElement ? body : body.querySelector('img'); im?.addEventListener('load', () => olch(im.naturalWidth, im.naturalHeight)); }
  const narx = (c: number): string | null => (own ? null : tf('${c} tanga', { c }));
  const tk = (k: string, icon: string, label: string, fn: () => void, title = '') => h('button', { type: 'button', class: 'rs-tk', 'data-tool': k, title: title ? `${tr(label)} · ${title}` : tr(label), 'aria-label': tr(label), onclick: fn }, ic(icon), h('span', {}, tr(label)));
  const tools = !o || v === 'asos'
    ? h('div', { class: 'rs-tools', id: 'rsAndoza', role: 'toolbar', 'aria-label': tr('Andoza') }, ...CARDS.map(c => { const soon = cardSoon(c); return tl(c.id, CARD_IC[c.id] ?? ICON.spark, c.t, soon ? null : () => useCard(c.id), { attr: 'data-andoza', title: c.d(), soon }); }))
    : h('div', { class: 'rs-tools', id: 'rsTools', role: 'toolbar', 'aria-label': tr('Natija bilan') },
      ...(o.vid ? [
        tl('video', IC2.film, 'Yana animatsiya', () => enterVid(o.par ?? ''), { narx: narx(coinsOf(vidEng0())) }),
        ...(vupOn(o) ? [tl('vup', ICON.up, '1080p ga kattalashtirish', vupBusy ? null : () => void vidUp(o), { title: narx(coinsOf('vup')) ?? '', narx: narx(coinsOf('vup')) })] : []),
        ...(vupOn(o, 'vup4k') ? [tl('vup4k', ICON.up, '4K ga kattalashtirish', vupBusy ? null : () => void vidUp(o, 'vup4k'), { title: narx(coinsOf('vup4k')) ?? '', narx: narx(coinsOf('vup4k')) })] : []),
        own && ctxProject() ? tl('ai-sayr', IC2.slides, tourName(), () => void openTour(), {})
          : tl('taqdimot', IC2.slides, 'Taqdimotga', null, { soon: true }),
        h('div', { class: 'rs-tks' },
          h('a', { class: 'rs-tk', 'data-tool': 'mp4', href: o.job ? fileUrl(o.job, 'out', true) : o.vid, download: `${o.name.replace(/[^\p{L}\p{N} ._-]+/gu, '')}.mp4`, target: '_blank', rel: 'noopener', title: tr('Yuklab olish') }, ic(IC2.dl), h('span', {}, tr('Yuklab olish'))),
          tk('more', IC2.more, 'Batafsil', () => openViewer(o.id), tr('soʻrov matni, oʻchirish'))),
      ] : [
        // 16.12: dvigatel (nb3m) hammaga, 2 tanga; konfigda boʻlmasa (server eski) — «tez orada»
        bgOn() ? tl('belgilab', IC2.wand, 'Belgilab tahrirlash', () => void openBg(o), { title: tr('Joyni belgilab, faqat oʻsha joyni oʻzgartirish'), narx: narx(coinsOf(BG_ENG) ?? 2) }) : tl('belgilab', IC2.wand, 'Belgilab tahrirlash', null, { soon: true }),
        // 16.12: manba — bosh reja taxtasi: AI natijasi ustiga haqiqiy yozuv va raqamlar (bepul)
        ...(() => { const s0 = SRC.find(x => x.id === o.srcId)?.taxta; return s0 && o.model !== tr('Loyihadan') ? [tl('yozuv', IC2.layers, 'Yozuvni qoʻyish', txBusy ? null : () => void taxtaText(o, s0), { title: tr('Natija ustiga loyihadagi haqiqiy yozuv, raqamlar va jadval qoʻyiladi · bepul') })] : []; })(),
        tl('kun', ICON.sun, 'Kun vaqti va fasl', () => useCard('kun'), { title: tf('4 ta rasm · ${c} tanga', { c: coinsOf(A.engine) * 4 }), narx: narx(coinsOf(A.engine) * 4) }),
        tl('rakurs', IC2.cam, 'Rakurslar toʻplami', () => useCard('rakurs'), { title: tf('3 ta rasm · ${c} tanga', { c: coinsOf(A.engine) * 3 }), narx: narx(coinsOf(A.engine) * 3) }),   // 16.12
        tl('video', IC2.film, 'Animatsiya', vidOn() ? () => enterVid(o.id) : null, { title: !vidOn() ? tr('Tez orada') : own ? '' : tf('5 soniyalik video · ${c} tanga', { c: coinsOf(vidEng0()) }), narx: vidOn() ? narx(coinsOf(vidEng0())) : null }),
        tl('up', ICON.up, 'Kattalashtirish ×2', canUp(o) && !upBusy ? () => void upscale(o, 'up2') : null, { title: narx(coinsOf('up2')) ?? '', narx: narx(coinsOf('up2')) }),
        // 16.12 prototip: Realizm ×3 — odam, daraxt, mashina haqiqiy (boʻlaklab Nano Banana 3); konfigda boʻlsagina
        ...(realOn() ? [tl('realizm', ICON.spark, 'Realizm ×3', canUp(o) && !upBusy ? () => void upscale(o, 'real3') : null, { title: tr('odam, daraxt, mashina haqiqiy · 2–4 daqiqa'), narx: narx(coinsOf('real3')) })] : []),
        h('div', { class: 'rs-tks' },
          tk('asos', IC2.base, 'Asos qilish', () => { startOff = true; void asBase(o); }),
          tk('chz', ICON.arrow, 'Chizmadonga', () => void toChizmadon(o)),
          // 12.12: «Rejaga qaytarish» — egasi koʻrigigacha faqat egasiga
          CFG?.owner ? tk('rejaga', IC2.layers, 'Rejaga qaytarish', () => void openLs(o), tr('Tepadan landshaft: qatlamlar va daraxtlar → DXF, GeoJSON')) : null,
          tk('more', IC2.more, 'Batafsil', () => openViewer(o.id), tr('PNG, kattalashtirish usullari, soʻrov matni, oʻchirish'))),
      ]));
  return h('div', { class: 'rs-stage', id: 'rsStage' },
    outs.length || busy ? h('div', { class: 'rs-rail', id: 'rsRail', 'aria-label': tr('Natijalar'), onscroll: () => simYig(true) },
      h('button', { type: 'button', class: 'bs', 'aria-pressed': v === 'asos', title: tr('Asos rasm'), onclick: () => { view = 'asos'; paintSodda(); } }, h('img', { src: b.img, alt: tr('Asos') })),
      ish && !boshqa ? h('span', { class: 'kut', title: ish.izoh }) : null,
      ...outs.map(x => h('button', { type: 'button', class: x.vid ? 'v' : null, 'aria-pressed': v !== 'asos' && x.id === o?.id, 'aria-label': x.name, title: x.name, 'data-out': x.id, onclick: () => { selOut = x.id; if (view === 'asos') view = 'natija'; paintSodda(); }, ondblclick: () => openViewer(x.id) }, h('img', { src: x.src, alt: '' }), x.vid ? h('i', {}, ic(IC2.play)) : null))) : null,
    h('div', { class: 'rs-sahna' }, kadr),
    h('aside', { class: 'rs-yon' },
      h('span', { class: 'rs-tag' }, ...(o && v !== 'asos' ? [h('b', { title: o.name }, o.name.startsWith(`${b.name} · `) ? o.name.slice(b.name.length + 3) : o.name), h('code', {}, o.model)] : [h('b', { title: b.name }, b.name), h('code', {}, tr((FROM[b.from] ?? FROM.fayl)[0]), b.w ? ` ${b.w}×${b.h}` : '')])),
      outs.length ? h('div', { class: 'seg sm rs-view', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'rsView' },
        ...([['asos', 'Asos'], ['natija', o?.vid ? 'Video' : 'Natija'], ['cmp', 'Solishtirish']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': v === k, disabled: k !== 'asos' && !o || k === 'cmp' && !!o?.vid, onclick: () => { view = k; paintSodda(); } }, tr(n)))) : null,
      tools, zoneEl(o, v)));
}

/* ---- Taxta (5): natijalar daraxti ---- */
/* 12.12 prototip (egasi: «nuqtani choʻzib ulab render, animatsiya qilib boʻlmas ekan»): har tugunning oʻng chetida ulagich.
   Tortib boʻsh joyga qoʻyilsa (yoki bosilsa) — yangi amal tuguni: avval amal roʻyxati, keyin tavsif, model, narx va «Ishga tushirish».
   Natija tayyor boʻlgach oddiy tugun boʻlib, oʻz otasiga sim bilan ulanadi (RenderOut.par). */
type DKind = 'render' | 'kun' | 'video' | 'yaqin';
/** 17.12 prototip (egasi: «close-up holatlarda qushlar oʻrniga odamlar»): «Yaqin kadr» — shu rasmdan odamlar bilan yaqin kadr (Render, tayyor tavsif bilan) */
const YAQIN_P = 'Yaqin kadr (close-up), koʻz balandligida, 50–85 mm obyektiv: oldingi planda 2–3 kishi tabiiy harakatda (yuryapti, gaplashyapti, bolalar oʻynayapti), aniq va jonli; xuddi shu binolar orqada yumshoq xira (sayoz fokus), yorugʻlik va fasl oʻsha-oʻsha';
/** 17.12 jonli sinov: «Yaqin kadr» oddiy render boʻlib ketib, asl kamerani saqlardi (hint «24 mm», pastki paneldagi uslub, sodiqlik). Endi server VIEW.yaqin — yangi kamera, oʻsha loyiha; yorugʻlik asl rasmdan, rakurs tavsifi qoʻshilmaydi */
let YAQIN_RUN = false;
/** ref — sim boshqa rasm ustiga tashlangan: oʻsha rasm shu render uchun uslub namunasi */
let DRAFT: { from: string; k: DKind | ''; p: string; mv: string; ref?: string; run?: boolean } | null = null;
let CHAIN: RenderOut | null = null, DLBL = '';
const DW = 320, FW = 236;
const RUN_S: Record<string, number> = { fast: 20, pro: 40, nb3: 30, nbpro: 40, pro4k: 65, magi2: 95, hwan: 110, muse2: 80, film: 270, up2: 25, vup: 170, vup4k: 260 };
const rasmOf = (id: string): string => OUT.find(o => o.id === id)?.src ?? SRC.find(x => x.id === id)?.img ?? '';
/** Tugun yonidagi amallar: har biri rasmning ulagichiga alohida sim bilan ulangan */
function amalEl(D: NonNullable<typeof DRAFT>, fo: RenderOut | null): HTMLElement {
  const own = !!CFG?.owner, cost = (c: number) => (own ? null : tf('${c} tanga', { c })), box = (kids: (Node | null)[]) => h('div', { class: 'rs-amal', id: 'rsDraft', role: 'group', 'aria-label': tr('Yangi amal') }, ...kids.filter((x): x is Node => !!x));
  const a = (k: string, icon: string, t: string, d: string, narx: string | null, fn: (() => void) | null, soon = false) => tl(k, icon, t, fn, { attr: 'data-act', title: d, narx, soon });
  const tanla = (k: DKind) => () => { D.k = k; if (k === 'yaqin' && !D.p) D.p = tr(YAQIN_P); koz = [D.from, `y:${D.from}`]; paintSodda(); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('#rsDraft textarea')?.focus({ preventScroll: true })); };
  const yop = (fn: () => void) => () => { DRAFT = null; fn(); paintSodda(); };
  if (fo?.vid) {
    const q = [
      vupOn(fo) ? a('vup', ICON.up, '1080p ga kattalashtirish', '', cost(coinsOf('vup')), vupBusy ? null : yop(() => void vidUp(fo))) : null,
      vupOn(fo, 'vup4k') ? a('vup4k', ICON.up, '4K ga kattalashtirish', '', cost(coinsOf('vup4k')), vupBusy ? null : yop(() => void vidUp(fo, 'vup4k'))) : null,
      fo.par && vidOn() && OUT.some(o => o.id === fo.par) ? a('yana', IC2.film, 'Yana animatsiya', '', cost(coinsOf(vidEng0())), () => { selNode = fo.par!; DRAFT = { from: fo.par!, k: 'video', p: '', mv: 'aylanma' }; koz = [fo.par!, `y:${fo.par!}`]; paintSodda(); }) : null];
    return box(q.some(Boolean) ? q : [h('p', { class: 'dn' }, tr('Videodan keyingi amallar (taqdimot, montaj) tez orada'))]);
  }
  return box([
    a('render', ICON.spark, 'Render', tr(fo ? 'shu natijadan: boshqa uslub yoki tavsif' : 'asos rasmdan, uslub va tavsif bilan'), cost(coinsOf(A.engine)), tanla('render')),
    filmOn() ? a('yaqin', IC2.people, 'Yaqin kadr: odamlar', tr('odamlar oldinda, bino orqada xira — film uchun'), cost(coinsOf(A.engine)), tanla('yaqin')) : null,
    a('kun', ICON.sun, 'Kun vaqti va fasl', tr('kunduz, oltin soat, kechki chiroqlar, qish'), cost(coinsOf(A.engine) * 4), tanla('kun')),
    a('video', IC2.film, 'Animatsiya', vidOn() ? tr('5 soniyalik video: aylanma, yaqinlashish, dron') : tr('tez orada'), vidOn() ? cost(coinsOf(vidEng0())) : null, vidOn() ? tanla('video') : null, !vidOn()),
    fo ? a('up', ICON.up, 'Kattalashtirish ×2', tr('aniqlik ikki barobar'), cost(coinsOf('up2')), canUp(fo) && !upBusy ? yop(() => void upscale(fo, 'up2')) : null) : null,
    fo && own ? a('rejaga', IC2.layers, 'Rejaga qaytarish', tr('qatlamlar va daraxtlar → DXF, GeoJSON'), null, yop(() => void openLs(fo))) : null]);
}
/** Tanlangan amalning kartasi: tavsif, model, uslub va «Ishga tushirish» */
function yozuvEl(D: NonNullable<typeof DRAFT>): HTMLElement {
  const own = !!CFG?.owner, isV = D.k === 'video', price = isV ? coinsOf(vidEng0()) : coinsOf(A.engine) * (D.k === 'kun' ? 4 : 1), rf = D.ref ? rasmOf(D.ref) : '';
  const ta = h('textarea', { rows: 3, placeholder: tr(isV ? 'Harakatni tasvirlang (ixtiyoriy)' : 'Nimani oʻzgartiramiz?'),
    oninput: (e: Event) => { D.p = (e.target as HTMLTextAreaElement).value; },
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void runDraft(); } } }) as HTMLTextAreaElement;
  ta.value = D.p;
  const kids = [
    h('div', { class: 'dh' }, ic(isV ? IC2.film : D.k === 'kun' ? ICON.sun : D.k === 'yaqin' ? IC2.people : ICON.spark), h('b', {}, tr(isV ? 'Animatsiya' : D.k === 'kun' ? 'Kun vaqti va fasl' : D.k === 'yaqin' ? 'Yaqin kadr: odamlar' : 'Render')),
      h('button', { type: 'button', class: 'x', 'aria-label': tr('Yopish'), onclick: () => { DRAFT = null; paintSodda(); } }, ic(ICON.x))),
    ta,
    isV ? h('div', { class: 'dmv ren-chips', role: 'group', 'aria-label': tr('Kamera harakati') },
      ...MOVES.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': D.mv === k, onclick: () => { D.mv = k; paintSodda(); } }, tr(n)))) : null,
    h('div', { class: 'df' },
      isV ? h('span', { class: 'rs-chip st' }, h('b', {}, VID_M[vidEng0()].n), h('span', { class: 'n' }, tf('${d} s', { d: 5 })))
        : h('button', { type: 'button', class: 'rs-chip', 'data-pa': 'model', title: tr('Modelni tanlash'), onclick: () => openPop('model', true) }, h('b', {}, engLabel(A.engine)), ic(ICON.chev)),
      D.k === 'render' && !D.ref ? h('button', { type: 'button', class: 'rs-chip', 'data-pa': 'uslub', title: tr('Uslub'), onclick: () => openPop('uslub', true) }, A.sty ? h('img', { src: styImg(A.sty), alt: '' }) : null, h('b', {}, A.sty ? styName(A.sty) : tr('Referens boʻyicha')), ic(ICON.chev)) : null,
      rf ? h('span', { class: 'rs-chip st' }, h('img', { src: rf, alt: '' }), h('b', {}, tr('Uslub'))) : null,
      h('button', { type: 'button', class: 'btn btn-primary btn-sm', id: 'rsDraftGo', disabled: busy || (!!CFG && !CFG.enabled), onclick: () => void runDraft() },
        ic(isV ? IC2.film : ICON.spark), tr('Ishga tushirish'), own ? null : h('em', { class: 'ren-price' }, tf('${c} tanga', { c: price })))),
  ];
  return h('div', { class: 'rs-draft', id: 'rsDraft' }, ...kids.filter((x): x is HTMLDivElement => !!x));
}
/** Kutilayotgan natija oʻrni: asos rasmning xira nusxasi, burchagida kolba va taxminiy foiz; yorugʻlik sim orqali kelib, ramkani aylanadi */
const KUT = new Map<string, { el: HTMLElement; b: Burchak }>();
function kutishEl(key: string, img: string, matn: string, eng: string): HTMLElement {
  let k = KUT.get(key); const ish: Ish = { key, sek: RUN_S[eng] ?? 40, ...ishVaqti(key), izoh: matn };
  if (!k) { const b = new Burchak(ish, { kichik: true }); k = { b, el: h('div', { class: 'rs-kut' }, h('img', { src: img, alt: '' }), b.el, h('span', { class: 'cp', 'aria-hidden': 'true' })) }; KUT.set(key, k); } else k.b.yangila(ish);
  const t = k.el.querySelector('.cp')!; if (t.textContent !== matn) t.textContent = matn;
  return k.el;
}
const OLCH = h('div', { class: 'rs-olch', 'aria-hidden': 'true' }); root.append(OLCH);
const olchov = (el: HTMLElement, w: number): number => { OLCH.style.width = `${w}px`; OLCH.replaceChildren(el); const hh = OLCH.offsetHeight; OLCH.replaceChildren(); return hh; };
async function runDraft(): Promise<void> {
  const D = DRAFT; if (!D || !D.k || busy) return;
  const fo = OUT.find(o => o.id === D.from) ?? null, sid = fo ? fo.srcId : D.from;
  if (SRC.some(s => s.id === sid)) setBase(sid);
  else if (!fo || !await asBase(fo)) return;
  const extra0 = A.extra, sty0 = A.sty, refs0 = REFS;
  D.run = true;
  try {
    const input = fo?.srcId === baseId ? fo : null;
    if (D.k === 'video') {
      VID = { eng: vidEng0(), move: D.mv, dur: 5, life: ['odamlar', 'transport'], extra: D.p };
      await videoGo(input); return;
    }
    VID = null;
    if (D.ref) {
      const ref = OUT.find(o => o.id === D.ref);
      const im = await (ref ? readable(ref) : Promise.resolve(rasmOf(D.ref))).then(img => shrink(img, 1024)).catch(() => null);
      if (!im) { toast(tr('Rasm yuklanmadi — internetni tekshiring')); return; }
      if (DRAFT !== D || busy) return;
      REFS = [{ id: D.ref, img: im.url, name: '', role: 'uslub' as RefRole }, ...REFS].slice(0, MAX_REFS); A.sty = '';
    }
    A.extra = D.p.trim(); save(); DLBL = D.k === 'yaqin' ? tr('Yaqin kadr') : A.extra.length > 30 ? `${A.extra.slice(0, 29)}…` : A.extra;
    andoza = null; BATCH = D.k === 'kun' ? ['foto', 'oltin', 'kech', 'qish'] : null; if (D.k === 'kun') andoza = 'kun'; CHAIN = input; YAQIN_RUN = D.k === 'yaqin'; await go();
  } finally { CHAIN = null; VID = null; YAQIN_RUN = false; if (DRAFT === D) DRAFT = null; if (D.ref) { REFS = refs0; A.sty = sty0; save(); } if (D.k === 'yaqin') { A.extra = extra0; save(); } paintSodda(); }
}
/* ---- 17.12 prototip: «Film» (egasi: «taxtada rasmlarni, rakurslarni tayyorlab, keyin 30 s yaxlit animatsiya — oʻzimizning Render servisida») ----
   Taxtada «Film yigʻish» → tugunlar (asos rasmlar va natijalar) bosilgan tartibda tasmaga tushadi; har kadr — «Kadr» yoki «Yaqin kadr» (odamlar).
   Server: dvigatel 'film' — Muse Video 2 referens rejimi, kadrlar @Image1… tartibida, 5 / 10 / 15 / 20 / 30 s, 720p, ovozli. Hozircha faqat egasiga (lab). */
let FILM: { ids: string[]; kind: Record<string, 'kadr' | 'yaqin'>; dur: FilmDur; p: string; run?: boolean } | null = null;
const FILM_MAX = 12;
const FILM_DURS = [5, 10, 15, 20, 30] as const; type FilmDur = typeof FILM_DURS[number];
// har kadrga kamida ≈1,25 s (serverdagi filmMaxShots bilan bir xil): 5 s → 4 kadr, 10 s → 8, 15 s+ → 12
const filmMax = (d: number): number => Math.min(FILM_MAX, Math.floor(d / 1.25));
const filmOn = (): boolean => !!CFG?.engines?.film;
const filmItem = (id: string): { img: string; name: string; o: RenderOut | null } | null => {
  const o = OUT.find(x => x.id === id); if (o) return o.vid ? null : { img: o.src, name: o.name, o };
  const s0 = SRC.find(x => x.id === id); return s0 ? { img: s0.img, name: s0.name, o: null } : null;
};
let filmYangi = '';
function filmToggle(id: string): void {
  const F = FILM; if (!F || F.run || !filmItem(id)) return;
  const i = F.ids.indexOf(id);
  if (i >= 0) F.ids.splice(i, 1);
  else if (F.ids.length < filmMax(F.dur)) {
    F.ids.push(id); F.kind[id] ??= /yaqin kadr|close/i.test(filmItem(id)!.name) ? 'yaqin' : 'kadr';
    const joy = DOSKA?.rasmRect(id) ?? null; filmYangi = id; queueMicrotask(() => queueMicrotask(() => { filmYangi = ''; uchir(filmItem(id)?.img ?? '', joy, () => document.querySelector<HTMLElement>(`#rsFilm .fc[data-film="${id}"] img`)); }));   // rasm taxtadan tasmadagi oʻrniga uchib tushadi
  }
  else toast(tf('Filmda ${n} tadan koʻp kadr boʻlmaydi', { n: filmMax(F.dur) }));
  paintSodda();
}
function filmEl(): HTMLElement | null {
  const F = FILM; if (!F) return null;
  const own = !!CFG?.owner, coins = coinsOf('film') * (F.dur / 5), sec = F.ids.length ? F.dur / F.ids.length : 0;
  const mv = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= F.ids.length) return; [F.ids[i], F.ids[j]] = [F.ids[j], F.ids[i]]; paintSodda(); };
  const ta = h('textarea', { rows: 1, placeholder: tr('Kayfiyat (ixtiyoriy)'), oninput: (e: Event) => { F.p = (e.target as HTMLTextAreaElement).value; } }) as HTMLTextAreaElement;
  ta.value = F.p;
  return h('div', { class: 'rs-film', id: 'rsFilm' },
    h('div', { class: 'ft', id: 'rsFilmStrip' },
      h('div', { class: 'fh' }, h('b', {}, tr('Film')), h('span', { class: 'fs' }, F.ids.length ? tf('${n} kadr · har biri ≈ ${s} s', { n: F.ids.length, s: sec.toFixed(1).replace('.', ',') }) : tr('Taxtadagi rasmlarni film tartibida bosing'))),
      ...F.ids.map((id, i) => {
        const it = filmItem(id); if (!it) return null;
        const k = F.kind[id] ?? 'kadr';
        return h('div', { class: `fc${k === 'yaqin' ? ' y' : ''}${id === filmYangi ? ' yangi' : ''}`, 'data-film': id },
          h('img', { src: it.img, alt: '', title: it.name }), h('em', {}, String(i + 1)),
          h('button', { type: 'button', class: 'fk', disabled: !!F.run, title: tr('Kadr turi: oddiy kadr yoki odamlar bilan yaqin kadr'), onclick: () => { F.kind[id] = k === 'yaqin' ? 'kadr' : 'yaqin'; paintSodda(); } }, tr(k === 'yaqin' ? 'Yaqin kadr' : 'Kadr')),
          F.run ? null : h('span', { class: 'fm' },
            h('button', { type: 'button', 'aria-label': tr('Avvalroqqa'), disabled: !i, onclick: () => mv(i, -1) }, '‹'),
            h('button', { type: 'button', 'aria-label': tr('Olib tashlash'), onclick: () => filmToggle(id) }, '×'),
            h('button', { type: 'button', 'aria-label': tr('Keyinroqqa'), disabled: i === F.ids.length - 1, onclick: () => mv(i, 1) }, '›')));
      }).filter((x): x is HTMLDivElement => !!x),
      h('span', { class: 'sp' }), F.run ? null : h('button', { type: 'button', class: 'x', 'aria-label': tr('Yopish'), onclick: () => { FILM = null; paintSodda(); } }, ic(ICON.x))),
    h('div', { class: 'ff' }, ta,
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Davomiylik') }, ...FILM_DURS.map(d => h('button', { type: 'button', 'aria-pressed': F.dur === d, disabled: !!F.run || F.ids.length > filmMax(d), title: F.ids.length > filmMax(d) ? tf('Filmda ${n} tadan koʻp kadr boʻlmaydi', { n: filmMax(d) }) : undefined, onclick: () => { F.dur = d; paintSodda(); } }, tf('${d} s', { d })))),
      h('span', { class: 'rs-chip st' }, h('b', {}, 'Muse Video 2'), h('span', { class: 'n' }, '720p')),
      h('button', { type: 'button', class: 'btn btn-primary', id: 'rsFilmGo', disabled: busy || F.ids.length < 2 || (!!CFG && !CFG.enabled), title: F.ids.length < 2 ? tr('Kamida 2 kadr: rakurslar va «Yaqin kadr: odamlar» natijalari. Tugunni bosing — tasmaga qoʻshiladi, yana bosing — olinadi.') : null, onclick: () => void filmGo() },
        F.run ? sirkul(16, true) : ic(IC2.film), F.run ? prog || tr('Film yaratilmoqda…') : tr('Film yaratish'), own || F.run ? null : h('em', { class: 'ren-price' }, tf('${c} tanga', { c: coins })))));
}
async function filmGo(): Promise<void> {
  const F = FILM; if (!F || F.run || busy || F.ids.length < 2) return;
  track('ren/film');
  if (!CFG && !await loadCfg()) { err = errText(new ApiError('offline', '')); paintSodda(); return; }
  if (!await ensureLogin(undefined, 'Render qilish uchun kiring. Hisob bepul.')) return;
  F.run = true; busy = true; err = ''; ishBoshi(''); prog = tr('Kadrlar yuklanmoqda…'); paintSodda();
  try {
    const shots: NonNullable<JobBody['shots']> = [];
    for (const [i, id] of F.ids.entries()) {
      const it = filmItem(id)!; prog = tf('Kadrlar yuklanmoqda… ${i} / ${n}', { i: i + 1, n: F.ids.length }); paintSodda();
      const base = SRC.find(x => x.id === (it.o?.srcId ?? id));
      const u = await upKey(it.o ? `v:${id}` : `b:${id}`, it.o ? await readable(it.o) : it.img, CFG!.maxSide || 2048, sourceMode(base));
      shots.push({ ...u, kind: F.kind[id] ?? 'kadr' });
    }
    const first = filmItem(F.ids[0])!, srcId = first.o ? first.o.srcId : F.ids[0], b0 = SRC.find(x => x.id === srcId);
    prog = tr('Film yaratilmoqda… (3–6 daqiqa)'); paintSodda();
    const j = await createWithRoom({ engine: 'film', shots, dur: F.dur, extra: F.p.trim() || undefined, subj: A.subj ?? 'reja', source: 'natija', tag: srcId });
    FOLLOW.add(j.id);
    const r = await waitJob(j.id).finally(() => FOLLOW.delete(j.id));
    if (r.status === 'done' && r.out) VLINK.set(r.id, { url: r.out, t: Date.now() });
    const orig = b0 ? (await shrink(b0.img, 512)).url : first.img;
    const it = r.status === 'done' && r.out ? await keep(r, srcId, `${tr('Film')} · ${tf('${n} kadr', { n: shots.length })} · ${tf('${d} s', { d: F.dur })}`, orig, { vid: r.out, par: first.o?.id, sty: 'video' }) : null;
    if (it) { OUT = await listOut(); if (srcId !== baseId && SRC.some(q => q.id === srcId)) setBase(srcId); selNode = it.id; selOut = it.id; FILM = null; }
    else err = tr('Film yaratilmadi — tanga qaytarildi') + (r.errDetail ? ` · ${r.errDetail}` : '');
  } catch (e) { err = errText(e); }
  if (FILM) FILM.run = false;
  busy = false; prog = ''; koz = selNode ? [selNode] : null; paintSodda();
  if (err) toast(err);
}
/* 22.12: Taxta bir marta yaratiladi (doska.ts) — tugunlar qayta chizilmaydi, yangi joyiga suriladi; bu yerda faqat maʼlumot va amallar */
let DOSKA: Doska | null = null, koz: string[] | null = null;
const OCHILGAN = new Set<string>();   // natijasi yoʻq asos: amallar bir marta oʻzi ochiladi
const sahnaga = (id: string): void => {
  const o = OUT.find(x => x.id === id) ?? null, sid = o ? o.srcId : id;
  if (sid !== baseId && SRC.some(q => q.id === sid)) setBase(sid);
  if (o) { selOut = o.id; view = 'natija'; } else view = 'asos';
  startOff = true; setMode('sahna');
};
const doska = (): Doska => DOSKA ??= new Doska({
  bos: id => {
    if (FILM) { filmToggle(id); return; }
    const o = OUT.find(x => x.id === id) ?? null, ochiq = DRAFT?.from === id, was = selNode;
    if (o) { selOut = o.id; if (o.srcId && o.srcId !== baseId && SRC.some(q => q.id === o.srcId)) setBase(o.srcId); } else if (id !== baseId) { setBase(id); selOut = ''; }
    selNode = id;
    if (!DRAFT?.run && !(ochiq && DRAFT!.k)) DRAFT = busy || (ochiq && was === id) ? null : { from: id, k: '', p: '', mv: 'aylanma' };
    koz = DRAFT ? [id, `y:${id}`] : [id]; paintSodda();
  },
  ikki: id => { if (!FILM) sahnaga(id); },
  port: (id, ustida) => {
    const o = OUT.find(x => x.id === id); if (busy) return;
    if (o) selOut = o.id;
    selNode = id; DRAFT = ustida && !o?.vid ? { from: id, k: 'render', p: '', mv: 'aylanma', ref: ustida } : { from: id, k: '', p: '', mv: 'aylanma' };
    koz = [id, `y:${id}`]; paintSodda();
  },
  boshJoy: () => { if (DRAFT && !DRAFT.run && !DRAFT.k) DRAFT = null; else if (!DRAFT) selNode = ''; else return; paintSodda(); },
  tortsaBoladi: () => !busy && !FILM,
});
function tugunBar(): HTMLElement | null {
  const o = OUT.find(x => x.id === selNode) ?? null; if (FILM || (!o && !SRC.some(x => x.id === selNode))) return null;
  const id = selNode, b = (label: string, fn: () => void) => h('button', { type: 'button', onclick: fn }, tr(label));
  return h('div', { class: 'rs-nbar', id: 'rsNodeBar', role: 'toolbar', 'aria-label': tr('Natija bilan') },
    b(o?.vid ? 'Koʻrish' : 'Sahnada', () => sahnaga(id)), o && !o.vid ? b('Asos qilish', () => { startOff = true; void asBase(o); }) : null, o ? b('Batafsil', () => openViewer(o.id)) : null);
}
function taxtaModel(): Model {
  const F = FILM, D = DRAFT, q: Qator[] = [], Y: Qoshma[] = [], bor = new Set<string>();
  const raqam = (id: string) => { const i = F ? F.ids.indexOf(id) : -1; return i < 0 ? undefined : i + 1; };
  /** Daraxt tartibida: ota, soʻng uning hosilalari; aka-ukalarda yangisi tepada — ota bilan bir chiziqda */
  const dar = (os: RenderOut[], ildiz: string): Tugun[] => {
    const ids = new Set(os.map(o => o.id)), kids = new Map<string, RenderOut[]>(), res: Tugun[] = [];
    for (const o of [...os].sort((a, c) => c.t.localeCompare(a.t))) { const p = o.par && ids.has(o.par) ? o.par : ildiz; if (!kids.has(p)) kids.set(p, []); kids.get(p)!.push(o); }
    const yur = (ota: string): void => { for (const o of kids.get(ota) ?? []) { if (bor.has(o.id)) continue; bor.add(o.id); res.push({ id: o.id, tur: o.vid ? 'vid' : 'res', ota, img: o.src, nom: o.name.split(' · ').slice(1).join(' · ') || o.name, izoh: o.model, title: o.name, raqam: raqam(o.id) }); yur(o.id); } };
    yur(ildiz); return res;
  };
  for (const x of SRC) {
    const os = OUT.filter(o => o.srcId === x.id); if (!os.length && x.id !== baseId && !F) continue;   // 17.12: Film yigʻishda — hamma asos rasmlar (rakurslar) ham
    bor.add(x.id); q.push({ id: x.id, tugun: [{ id: x.id, tur: 'base', ota: '', img: x.img, nom: x.name, izoh: tr((FROM[x.from] ?? FROM.fayl)[0]), title: x.name, nisbat: x.w && x.h ? x.h / x.w : undefined, raqam: raqam(x.id), faol: x.id === baseId && !selNode }, ...dar(os, x.id)] });
  }
  const yetim = OUT.filter(o => !SRC.some(x => x.id === o.srcId)); if (yetim.length) q.push({ id: '~', yorliq: tr('Boshqa natijalar'), tugun: dar(yetim, '') });
  const kut = (key: string, ota: string, matn: string, eng: string, yana?: string[]): void => { if (bor.has(ota)) Y.push({ key, ota, tur: 'kutish', el: kutishEl(key, rasmOf(ota), matn, eng), w: 220, h: 124, yana }); };
  const matn = prog || tr('Yaratilmoqda…');
  if (F?.run) kut('film', F.ids[0], matn, 'film', F.ids.slice(1));
  else if (D && bor.has(D.from)) {
    if (D.run) kut(`y:${D.from}`, D.from, matn, D.k === 'video' ? vidEng0() : A.engine, D.ref ? [D.ref] : undefined);
    else { const w = D.k ? DW : FW, el = D.k ? yozuvEl(D) : amalEl(D, OUT.find(o => o.id === D.from) ?? null); Y.push({ key: `y:${D.from}`, ota: D.from, tur: D.k ? 'yozuv' : 'amal', el, w, h: olchov(el, w), yana: D.ref ? [D.ref] : undefined }); }
  } else if (busy) kut('ish', VID?.from || baseId, matn, VID ? VID.eng : A.engine);
  if (upBusy && upFrom) kut(`up:${upFrom}`, upFrom, tr('Kattalashtirilmoqda…'), upBusy);
  if (vupBusy) kut(`vup:${vupBusy}`, vupBusy, tr('Kattalashtirilmoqda…'), 'vup');
  for (const [k, x] of KUT) if (!Y.some(y => y.key === k)) { x.b.tozala(); KUT.delete(k); }
  const zb = (icon: string, label: string, fn: () => void) => h('button', { type: 'button', 'aria-label': tr(label), title: tr(label), onclick: fn }, ic(icon));
  const film = filmEl();
  return { qator: q, qoshma: Y, tanlov: F ? '' : selNode, bar: tugunBar(), faolQator: baseId, film: F ? F.ids : null, pastki: film ? 150 : 0,
    bosh: q.length ? null : h('div', { class: 'ren-hello' }, h('h2', {}, tr('Taxta boʻsh')), h('p', {}, tr('Asos rasm tanlang va render qiling: har natija shu yerda oʻz asosiga ulanib turadi.'))),
    ustki: [
      h('div', { class: 'rs-zoom' }, zb(IC2.minus, 'Kichraytirish', () => DOSKA?.masshtab(1 / 1.2)), h('span', { class: 'n' }), zb(IC2.plus, 'Kattalashtirish', () => DOSKA?.masshtab(1.2)), zb(IC2.fit, 'Sigʻdirish', () => DOSKA?.sigdirish())),
      ...(filmOn() && q.length && !F ? [h('button', { type: 'button', class: 'btn btn-sm rs-filmbtn', id: 'rsFilmBtn', title: tr('Taxtadagi rasmlardan 30 soniyalik yaxlit film'),
        onclick: () => { FILM = { ids: [], kind: {}, dur: 30, p: '' }; DRAFT = null; selNode = ''; paintSodda(); } }, ic(IC2.film), tr('Film yigʻish'))] : []),
      ...(film ? [film] : [])] };
}

function drawSodda(): void {
  if (QUR) { rs.hidden = yopiq(); EKRAN?.yangila(); if (yopiq()) return; }
  const b = base(), outs = outsOf(), off = !!CFG && !CFG.enabled, taxta = MODE === 'taxta';
  const start = !taxta && (!b || (!startOff && !outs.length && !(busy && ISHN.src === b.id))), xona = taxta ? 'taxta' : start || !b ? 'start' : 'sahna', yangi = rs.dataset.xona !== xona;
  rs.dataset.xona = xona; rs.classList.toggle('start', start);
  rsTa.placeholder = tr(!b ? 'Avval asos rasm tanlang: «+» yoki «Asos» tugmasi' : VID ? 'Harakatni tasvirlang (ixtiyoriy)' : 'Tavsif yozing yoki «/» bosing');
  if (pop !== 'slash' && rsTa.value !== currentExtra()) rsTa.value = currentExtra();
  rsNote.replaceChildren(...[
    off ? h('p', { class: 'note warn', id: 'renOff', role: 'status' }, tr('Render vaqtincha ishlamayapti')) : null,
    err ? h('p', { class: 'note bad', id: 'renErr', role: 'alert' }, err) : null,
    needBuy ? h('button', { type: 'button', class: 'btn btn-sm', id: 'renBuy', onclick: () => void import('../account/buy').then(m => m.buyDialog()) }, tr('Tanga sotib olish')) : null,
  ].filter((x): x is HTMLParagraphElement | HTMLButtonElement => !!x));
  rsRow.replaceChildren(...rowEl().filter((x): x is Node => !!x)); fitTa();
  if (taxta) {
    if (b && !outs.length && !DRAFT && !FILM && !busy && !OCHILGAN.has(b.id)) { OCHILGAN.add(b.id); DRAFT = { from: b.id, k: '', p: '', mv: 'aylanma' }; }
    KUTISH.yoq(); KELDI.clear();
    const D = doska(); if (rsUy.firstChild !== D.el) rsUy.replaceChildren(D.el);
    D.sync(taxtaModel(), DRAFT?.from || selNode || baseId);
    if (koz) { D.korsat(koz); koz = null; }
  } else {
    const tor = ['#rsRail', '#rsStyles .row'].map(k => [k, rsUy.querySelector(k)] as const).map(([k, e]) => [k, e?.scrollTop ?? 0, e?.scrollLeft ?? 0] as const);   // qayta chizishda aylantirilgan joy saqlansin
    if (start || !b) { KUTISH.yoq(); KELDI.clear(); }
    const el = start || !b ? startEl(b) : stageEl(b, outs); if (yangi) el.classList.add('kir');
    rsUy.replaceChildren(el);
    for (const [k, y, x] of tor) { const e = rsUy.querySelector(k); if (e) { e.scrollTop = y; e.scrollLeft = x; } }
  }
  simYig(); drawPop();
}
new ResizeObserver(() => { if (!SODDA || yopiq()) return; simYig(true); if (pop) placePop(); else dockYig(); }).observe(rsMain);
addEventListener('resize', () => { if (SODDA && pop) placePop(); });
void document.fonts?.ready.then(() => { if (SODDA && !yopiq()) { simYig(true); dockYig(dockPop); } });

/* ---------------- ishga tushirish ---------------- */
function renderAll(): void { header.hidden = QUR; if (QUR) header.style.display = 'none'; oldBody.hidden = SODDA || QUR; rs.hidden = !SODDA || yopiq(); document.body.classList.toggle('ren-sodda', SODDA); renderHeader(); renderLeft(); renderStage(); renderRight(); renderViewer(); document.title = `${tr('Render studiyasi')} · Archemistry Lab`; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (viewer) closeViewer(); else if (SODDA && DRAFT && !DRAFT.run && !pop) { DRAFT = null; paintSodda(); } else if (SODDA && FILM && !FILM.run && !pop) { FILM = null; paintSodda(); } else if (SODDA && pop) closePop(); else if (pickOpen || roleOpen >= 0 || pplOpen) { pickOpen = false; roleOpen = -1; pplOpen = false; renderAll(); } } });
onLang(() => { renderAll(); if (EKRAN) void ekranOch(); document.documentElement.lang = getLang(); });
onTheme(() => renderHeader());
/** «Eski ish» loyihasi (svcprojects legacy) — teg yoʻq eski server ishlari shu yerda koʻrinadi */
const LEGACY = isLegacySvc('ren', ctxProject());
async function boot(): Promise<void> {
  try { [SRC, OUT, REFS] = await Promise.all([listSrc(), listOut(), cacheGet<Ref[]>('render-refs').then(r => r ?? [])]); } catch (e) { toast(`${tr('Saqlash ishlamayapti')}: ${(e as Error).message}`); }
  const m = /^#\/s\/([\w-]+)/.exec(location.hash), tm = /^#\/t\/([\w,-]+)/.exec(location.hash);
  if (m && await takeInbox(m[1]).catch(() => false)) SRC = await listSrc();
  // 16.12: Master rejadan «Avtomat rakurslar» toʻplami — hamma kadr shu loyihaga olinadi, «Rakurslar toʻplami» andozasi, foto uslub
  if (tm) {
    const ids = tm[1].split(','); let took = false;
    for (const id of ids) if (await takeInbox(id).catch(() => false)) took = true;
    if (took) SRC = await listSrc();
    TOPLAM = ids.filter(id => SRC.some(s => s.id === id));
    if (TOPLAM.length) { andoza = 'toplam'; BATCH = null; VID = null; A.sty = 'foto';   // 16.12 (saytda sinov): oldingi sessiya uslubi (masalan «Bulutli kun») qolmasin — oqshom/tun kadrlari oʻz yorugʻligini faqat «Foto» da oladi
      A.engine = 'nb3'; save();   // kadr tavsifi (balkon old plani) — Nano Banana 3 da sinalgan
      setBase(TOPLAM[0]); startOff = true; history.replaceState(null, '', location.pathname + location.search); }
    else TOPLAM = null;
  }
  // 22.11: manzildagi ?p= (loyiha) saqlanadi — avval tushib qolardi va yangilashda boshqa loyiha ochilardi
  if (m && SRC.some(s => s.id === m[1])) { setBase(m[1]); history.replaceState(null, '', location.pathname + location.search); }
  else if (!base() && SRC[0]) setBase(SRC[0].id);
  if (SODDA && lastOut()) view = 'natija';
  renderAll();
  if (await loadCfg()) { renderHeader(); renderRight(); void syncHistory(); }
}
/* ---------------- telefon va planshet ekrani (23.12) ---------------- */
const HOST: RenHost = {
  root, A, src: () => SRC, outs: () => OUT, base, cfg: () => CFG, refs: () => REFS, xato: () => ({ matn: CFG && !CFG.enabled ? tr('Render vaqtincha ishlamayapti') : err, tanga: needBuy }), band: () => busy, ish: ishHozir,
  tanlangan: () => selOut, tanla: id => { selOut = id; }, kadr: id => { setBase(id); renderAll(); }, saqla: () => { save(); paintSodda(); },
  narx: priceNow, tangasi: coinsOf, plus: () => PLUS_ENGINES.includes(A.engine), modellar: () => (LAB.some(([k]) => k === A.engine) ? [...ENGINES, ...LAB.filter(([k]) => k === A.engine)] : ENGINES).map(([k]) => ({ id: k, nom: engLabel(k), izoh: engDesc(k) })), uslubRasm: styImg, uslubNom: styName,
  yarat: () => void go(), rasmOl: f => { fileFor = f; fileIn.click(); }, odam: ids => addPersonas(ids), refOl: id => { REFS = REFS.filter(x => x.id !== id); saveRefs(); renderAll(); }, refRol: (id, rol) => { const x = REFS.find(q => q.id === id); if (x) { x.role = rol; saveRefs(); renderAll(); } }, refBor: o => refFromOut(o),
  toliq: async o => await freshImage(o) ?? o.src,
  fayl: fullBlob, saqlaFayl: o => void savePng(o).catch(() => toast(tr('Rasm yuklanmadi — internetni tekshiring'))), video: vidEl,
  kattalashtir: o => void upscale(o, 'up2'), mumkin: canUp, albom: o => void toChizmadon(o), asos: o => void asBase(o), ochir, kadrOchir: async id => { await delSrc(id); SRC = await listSrc(); if (id === baseId) setBase(SRC[0]?.id ?? ''); renderAll(); },
  tuzatBor: bgOn, tuzatNarx: () => coinsOf(BG_ENG) ?? 2, oqi: readable, bg: bgOpts,
  manba: async l => { let n = ''; for (const x of [...l].reverse()) n = (await addSrc(x)).id; SRC = await listSrc(); if (n) { selOut = ''; setBase(n); renderAll(); } },
  taxtami: () => MODE === 'taxta',
  taxta: (och, id) => {
    if (!och) { setMode('sahna'); return; } const o = OUT.find(x => x.id === id); view = o ? 'natija' : 'asos'; if (o) selOut = o.id; setMode('taxta');
    if (id && !busy) { selNode = id; DRAFT = { from: id, k: '', p: '', mv: 'aylanma' }; koz = [id, `y:${id}`]; paintSodda(); }
  },
  tangaOl: () => void import('../account/buy').then(m => m.buyDialog()), sozlama: () => openSettings('hisob', { onLang: l => setLang(l) }),
  chiqish: () => { const p = ctxProject(); location.href = p && !isSvcId(p) ? projectHref(p) : './'; }, toliqKor: () => { toliqTanla(true); location.reload(); },
};
const boot0 = boot();
const ekranOch = async (): Promise<void> => { const och = QR === 'telefon' ? (await import('./telefon')).telefon : (await import('./planshet')).planshet; EKRAN?.dispose(); EKRAN = och(HOST); EKRAN.yangila(); };
if (QUR) void boot0.then(ekranOch);
else if (toliqmi() && matchMedia('(pointer:coarse)').matches) root.append(h('button', { type: 'button', class: 'btn', id: 'rtQayt', style: 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;min-height:44px', onclick: () => { toliqTanla(false); location.reload(); } }, tr(Math.min(innerWidth, innerHeight) < 600 ? 'Telefon koʻrinishi' : 'Planshet koʻrinishi')));
renderAll();

/* 16.12 (egasi, ThinkPad ~1024×500): sarlavhada joriy xizmat koʻrinib tursin */
function fitTools(): void {
  const nav = header.querySelector<HTMLElement>('.svc'), on = nav?.querySelector<HTMLElement>('a.on');
  if (nav && on && nav.scrollWidth > nav.clientWidth && nav.dataset.fit !== '1') { nav.dataset.fit = '1'; nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; }
}
let fitRaf = 0;
const fitSoon = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitTools); };
new MutationObserver(fitSoon).observe(document.getElementById('ren') ?? document.body, { childList: true, subtree: true });
addEventListener('resize', fitSoon);
addEventListener('hashchange', () => { if (location.hash.startsWith('#/s/') || location.hash.startsWith('#/t/')) void boot(); });
(window as unknown as { renderStudio: unknown }).renderStudio = { get state() { return { baseId, refs: REFS.length, out: OUT.length, src: SRC.length, A, cfg: CFG, andoza, toplam: TOPLAM }; } };
