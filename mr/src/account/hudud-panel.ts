/** Egasi paneli · Foydalanish xaritasi: qayerda loyiha koʻp, tanga nimaga sarflanadi, nima yuklab olinadi — oylik, 4 oylik, yillik.
 *  Dunyo → Oʻzbekiston viloyatlari → tumanlar. Maʼlumot faqat egasiga beriladi (/owner/hudud); hisob-kitob — hudud-hisob.ts,
 *  chegaralar — Labning oʻz fayllari (chizmadon/location.ts). Koʻrinish 25.12.2026 da prototipda tasdiqlangan. */
import './hudud-panel.css';
import { h, fmt } from '../ui/dom';
import { tr, tf, getLang } from '../i18n';
import { ownerHudud, type HududTur, type OwnerHudud } from './session';
import { nimaNomi } from './pay';
import { loadGeo, loadWorld, geo, world, rings, bboxOf, rName, dName, countryName, type Area, type Geom, type LL } from '../chizmadon/location';
import { birlashtir, davrKaliti, davrlar, nomalum, oylar, pogonalar, rang, soni, yigindi, type Davr, type Jami } from './hudud-hisob';
import { DAVLAT_UZ, qitaOf, type Qita } from './davlatlar';

const UZ = 'Uzbekistan', TOSHKENT = 'Uzbekistan|Tashkent', NOMALUM = '?';
type Qism = Qita | 'dunyo';
interface Holat { davr: Davr; kalit: string; daraja: 0 | 1 | 2; vil: string; qism: Qism; tur: HududTur; tanlov: string | null }
interface Joy { id: string; nom: string; toliq: string; g: Geom }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Qitʼa kadri: gʻarb, janub, sharq, shimol. Osiyoga Markaziy Osiyo ham kiradi */
const KADR: Record<Qism, number[]> = { dunyo: [-169, -54, 178, 76], mo: [44, 34, 89, 56], osiyo: [26, -11, 146, 56], yevropa: [-12, 35, 46, 70], afrika: [-20, -36, 55, 38], amerika: [-168, -56, -34, 74], okeaniya: [110, -48, 180, 12] };
const CHIZILMAYDI = new Set(['Antarctica', 'Siachen Glacier']);

const davlatNomi = (n: string): string => (getLang() === 'uz' && DAVLAT_UZ[n]) || countryName(n, getLang());
/** Chrome da oʻzbekcha (va baʼzi tillarda) oy nomi yoʻq, «M02» qaytaradi: oʻzbekchasi shu yerda, qolganiga inglizchasi */
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const QISQA = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const oyNomi = (oy: string, qisqa: boolean): string => {
  if (getLang() === 'uz') return (qisqa ? QISQA : OYLAR)[+oy.slice(5) - 1];
  const f = (l: string): string => new Intl.DateTimeFormat(l, { timeZone: 'UTC', month: qisqa ? 'short' : 'long' }).format(new Date(`${oy}-15T00:00:00Z`));
  const t = f(getLang()); return /^M?\d/.test(t) ? f('en') : t;
};
const chorakOy = (k: string, i: number): string => `${k.slice(0, 4)}-${String(+k.slice(5) * 4 + i).padStart(2, '0')}`;
const bosh = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
function davrNomi(d: Davr, k: string, qisqa = false): string {
  if (d === 'yil') return k;
  if (d === 'oy') return qisqa ? oyNomi(k, true) : `${bosh(oyNomi(k, false))} ${k.slice(0, 4)}`;
  return `${bosh(oyNomi(chorakOy(k, 1), qisqa))}–${oyNomi(chorakOy(k, 4), qisqa)} ${k.slice(0, 4)}`;
}

/* ---------- xarita geometriyasi ---------- */
const yuza = (r: LL[]): number => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
/** Yozuv oʻrni: chegaradan eng uzoq ichki nuqta va shu yerdagi kenglik */
function yozuvJoyi(r: LL[]): [number, number, number] {
  const ys = r.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = [0, 0, -1, 0];
  for (let j = 1; j < 24; j++) {
    const y = y0 + (y1 - y0) * j / 24, c: number[] = [];
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if ((a[1] > y) !== (b[1] > y)) c.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); });
    c.sort((a, b) => a - b);
    for (let i = 0; i + 1 < c.length; i += 2) { const w = c[i + 1] - c[i], q = Math.min(w, Math.min(y - y0, y1 - y) * 5); if (q > best[2]) best = [(c[i] + c[i + 1]) / 2, y, q, w]; }
  }
  return [best[0], best[1], best[3]];
}
/** Ekranda 0,7 px dan yaqin nuqtalar tashlanadi: dunyo fayli 100 mingdan ortiq nuqta */
function siyrak(r: LL[]): LL[] {
  const o: LL[] = [r[0]];
  for (const p of r) { const q = o[o.length - 1]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= 0.7) o.push(p); }
  return o;
}

export async function hududPanel(root: HTMLElement): Promise<void> {
  const [x] = await Promise.all([ownerHudud(), loadGeo(), loadWorld()]);
  chiz(root, x);
}

const holat: Holat = { davr: 'oy', kalit: '', daraja: 0, vil: TOSHKENT, qism: 'dunyo', tur: 'loyiha', tanlov: null };   // «Yangilash» da saqlanadi

function chiz(root: HTMLElement, x: OwnerHudud): void {
  const S = holat, OY = oylar(x);
  if (!davrlar(S.davr, OY).includes(S.kalit)) S.kalit = davrKaliti(S.davr, x.oy);
  const TUR: Record<HududTur, string> = { loyiha: tr('Loyihalar'), tanga: tr('Sarflangan tanga'), fayl: tr('Yuklab olishlar') };
  const QISM: Record<Qism, string> = { dunyo: tr('Butun dunyo'), mo: tr('Markaziy Osiyo'), osiyo: tr('Osiyo'), yevropa: tr('Yevropa'), afrika: tr('Afrika'), amerika: tr('Amerika'), okeaniya: tr('Okeaniya') };
  const el = (cls: string, id: string, aria?: string) => h('div', { class: cls, id, ...(aria ? { role: 'group', 'aria-label': aria } : {}) });
  const per = el('seg', 'hxDavr', tr('Davr uzunligi')), sc = el('seg', 'hxDaraja', tr('Xarita darajasi')), qt = el('seg', 'hxQita', tr('Qitʼa')), kpi = el('hx-kpi', 'hxKpi', tr('Koʻrsatkich'));
  const pname = h('b', { id: 'hxNom', 'aria-live': 'polite' });
  const prev = h('button', { type: 'button', id: 'hxOldin', 'aria-label': tr('Oldingi davr'), onclick: () => sur(-1) }, '‹') as HTMLButtonElement;
  const next = h('button', { type: 'button', id: 'hxKeyin', 'aria-label': tr('Keyingi davr'), onclick: () => sur(1) }, '›') as HTMLButtonElement;
  const topilma = h('h3', { id: 'hxTopilma' }), yoq = h('small'), leg = h('div', { class: 'hx-leg' });
  const kir = h('button', { type: 'button', class: 'hx-chip', id: 'hxKir', onclick: ichiga });
  const map = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  map.id = 'hxMap'; map.setAttribute('role', 'group'); map.setAttribute('aria-label', tr('Hududlar xaritasi'));
  const lt = h('h3'), list = el('hx-list', 'hxList'), tt = h('h3'), clr = h('button', { type: 'button', class: 'hx-chip', onclick: () => { S.tanlov = null; draw(); } }, tr('Tanlovni bekor qilish'));
  const cols = el('hx-cols', 'hxCols'), sarf = el('hx-list', 'hxSarf'), fayl = el('hx-list', 'hxFayl'), w1 = h('small'), w2 = h('small'), jt = h('h3'), tab = h('table', { class: 'hx-t', id: 'hxJadval' });
  const tip = h('div', { class: 'hx-tip', role: 'status' });
  root.replaceChildren(h('h2', {}, tr('Foydalanish xaritasi')),
    h('div', { class: 'hx-bar' }, per, h('div', { class: 'hx-step' }, prev, pname, next), sc), h('div', { class: 'hx-bar' }, qt), kpi,
    h('div', { class: 'hx-main' },
      h('div', { class: 'hx-card hx-map' }, h('div', { class: 'hx-hd' }, h('div', {}, topilma, yoq), kir), map as unknown as HTMLElement, leg),
      h('div', { class: 'hx-card hx-rt' }, lt, list)),
    h('div', { class: 'hx-card hx-tr' }, h('div', { class: 'hx-hd' }, tt, clr), cols),
    h('div', { class: 'hx-two' }, h('div', { class: 'hx-card' }, h('h3', {}, tr('Tanga nimaga sarflandi')), w1, sarf), h('div', { class: 'hx-card' }, h('h3', {}, tr('Nimalar yuklab olindi')), w2, fayl)),
    h('div', { class: 'hx-card hx-tr' }, jt, h('div', { class: 'hx-scroll' }, tab)),
    h('p', { class: 'hx-foot m' }, tr('Hudud hisobga bogʻlanmaydi, faqat oy va joy nomi yoziladi. Hudud yigʻila boshlashidan oldingi sarf va fayllar «Joyi nomaʼlum» qatorida. Sizning ishingiz sanalmaydi.'), ' © OpenStreetMap (ODbL)'), tip);
  root.hidden = false;

  /* ---------- hududlar ---------- */
  const joyla = (id: string, nom: string, g: Geom, toliq = nom): Joy => ({ id, nom, toliq, g });
  function joylar(): Joy[] {
    if (S.daraja === 0) {
      const W = (world() ?? []).filter(c => !CHIZILMAYDI.has(c.n));
      return W.filter(c => { const q = qitaOf(c.n); return S.qism === 'dunyo' || q === S.qism || (S.qism === 'osiyo' && q === 'mo'); }).map(c => joyla(c.n, davlatNomi(c.n), c.g));
    }
    if (S.daraja === 1) return (geo()?.r ?? []).map((r: Area) => joyla(`${UZ}|${r.n}`, rName(r.n).replace(' viloyati', '').replace(' Respublikasi', ''), r.g, rName(r.n)));
    const v = S.vil.split('|')[1];
    return (geo()?.d ?? []).filter(d => d.r === v).map(d => joyla(`${S.vil}|${d.n}`, dName(d.n).replace(' tumani', ''), d.g, dName(d.n)));
  }
  const kiriladi = (id: string | null): boolean => id === UZ || (S.daraja === 1 && !!id && id !== NOMALUM);
  function ichiga(): void {
    if (S.tanlov === UZ) S.daraja = 1; else { S.vil = S.tanlov!; S.daraja = 2; }
    S.tanlov = null; draw(); (sc.children[S.daraja] as HTMLElement).focus();
  }
  function sur(k: number): void { const D = davrlar(S.davr, OY); S.kalit = D[D.indexOf(S.kalit) + k] ?? S.kalit; draw(); }
  const yig = (ids: string[], d = S.davr, k = S.kalit): Jami => birlashtir(yigindi(x, ids.filter(i => i !== NOMALUM), d, k), ...(ids.includes(NOMALUM) ? [nomalum(x, d, k)] : []));
  const olish = (d: Davr): string | null => { const D = davrlar(d, OY); return D[D.indexOf(S.kalit) - 1] ?? null; };

  function seg(box: HTMLElement, items: [string, string][], on: string, go: (k: string) => void): void {
    box.replaceChildren(...items.map(([k, t], i) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === on), onclick: () => { go(k); draw(); (box.children[i] as HTMLElement).focus(); } }, t)));
  }
  const qator = (t: string, v: number, mx: number): string => `<div class="hx-row"><span>${esc(t)}</span><b>${fmt(v)}</b><u style="width:${v / mx * 100}%"></u></div>`;
  const eng = (m: Map<string, number>): [string, number][] => [...m].sort((a, b) => b[1] - a[1]);
  const roy = (m: Map<string, number>): string => { const a = eng(m).slice(0, 8); return a.map(([k, v]) => qator(nimaNomi(k), v, a[0][1])).join('') || `<p class="m" style="padding:8px">${tr('Bu davrda maʼlumot yoʻq')}</p>`; };
  const foiz = (a: number, b: number): string => { const d = Math.round((a / b - 1) * 100); return d ? `<span class="${d < 0 ? 'dn' : 'up'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)} %</span>` : ''; };

  let joriy: { J: Joy[]; V: Map<string, number>; pog: number[] } = { J: [], V: new Map(), pog: [] };
  function draw(): void {
    const J = joylar(), nom = new Map(J.map(j => [j.id, j])), V = new Map(J.map(j => [j.id, soni(yig([j.id]), S.tur)]));
    // Joyi nomaʼlum — faqat butun dunyo koʻrinishida; loyihada boʻlmaydi (hududi aniqlanmagan loyiha yozilmaydi)
    const non = S.daraja === 0 && S.qism === 'dunyo' ? [NOMALUM] : [];
    const hamma = S.daraja === 0 ? (S.qism === 'dunyo' ? [...new Set(x.hudud.map(r => r.h.split('|')[0])), ...non] : J.map(j => j.id)) : [S.daraja === 1 ? UZ : S.vil];
    const who = S.tanlov ? [S.tanlov] : hamma;
    const nomi = (id: string): string => (id === NOMALUM ? tr('Joyi nomaʼlum') : nom.get(id)?.toliq ?? id);
    const wn = S.tanlov ? nomi(S.tanlov) : [QISM[S.qism], davlatNomi(UZ), rName(S.vil.split('|')[1])][S.daraja];
    const D = davrlar(S.davr, OY), i = D.indexOf(S.kalit), oldK = olish(S.davr), tugamagan = S.kalit === davrKaliti(S.davr, x.oy);
    seg(per, [['oy', tr('Oylik')], ['chorak', tr('4 oylik')], ['yil', tr('Yillik')]], S.davr, k => {
      const oxirgi = OY.filter(o => davrKaliti(S.davr, o) === S.kalit).pop()!; S.davr = k as Davr; S.kalit = davrKaliti(S.davr, oxirgi); });
    seg(sc, [['0', tr('Dunyo')], ['1', davlatNomi(UZ)], ['2', rName(S.vil.split('|')[1])]], String(S.daraja), k => { S.daraja = +k as 0 | 1 | 2; S.tanlov = null; });
    seg(qt, (Object.keys(QISM) as Qism[]).map(k => [k, QISM[k]]), S.qism, k => { S.qism = k as Qism; S.tanlov = null; });
    qt.parentElement!.hidden = S.daraja > 0;
    pname.textContent = davrNomi(S.davr, S.kalit); prev.disabled = i <= 0; next.disabled = i >= D.length - 1;

    const now = yig(who), old = oldK ? yig(who, S.davr, oldK) : null;
    seg(kpi, (Object.keys(TUR) as HududTur[]).map(k => [k, '']), S.tur, k => { S.tur = k as HududTur; });
    (Object.keys(TUR) as HududTur[]).forEach((k, n) => {
      const v = soni(now, k), o = old && soni(old, k), b = kpi.children[n];
      b.className = 'hx-card';
      // davr hali tugamagan boʻlsa foiz chalgʻitadi (yarim oy toʻliq oy bilan solishtiriladi) — faqat oldingi son koʻrinadi
      b.innerHTML = `<span>${esc(TUR[k])}</span><b>${fmt(v)}</b><small>${o === null ? tr('oldingi davr yoʻq') : esc(tf('oldingi davrda ${n}', { n: fmt(o) })) + (o && !tugamagan ? ' ' + foiz(v, o) : '')}</small>`;
    });

    const T = [...V].sort((a, b) => b[1] - a[1]), bor = T.filter(t => t[1] > 0), mx = Math.max(1, T[0]?.[1] ?? 0), jami = T.reduce((a, t) => a + t[1], 0);
    const pog = pogonalar(mx, S.daraja === 2);
    topilma.textContent = bor.length ? tf({ loyiha: 'Eng koʻp loyiha: ${h} (${p} %)', tanga: 'Eng koʻp tanga sarfi: ${h} (${p} %)', fayl: 'Eng koʻp yuklab olish: ${h} (${p} %)' }[S.tur], { h: nomi(bor[0][0]), p: Math.round(bor[0][1] / jami * 100) }) : tr('Bu davrda maʼlumot yoʻq');
    yoq.textContent = J.length ? tf(S.daraja ? '${a} ta hududda ish bor, ${b} tasida hali yoʻq (kulrang)' : '${a} ta davlatda ish bor, ${b} tasida hali yoʻq (kulrang)', { a: bor.length, b: J.length - bor.length }) : tr('Xarita yuklanmadi, sahifani yangilang');
    kir.hidden = !kiriladi(S.tanlov); kir.textContent = (S.tanlov === UZ ? tr('Viloyatlarga kirish') : tr('Tumanlarga kirish')) + ' →';
    leg.innerHTML = '<span><i style="background:var(--c0);box-shadow:inset 0 0 0 1px var(--hairline)"></i>0</span>' + [1, 2, 3, 4, 5].filter(n => n === 1 || pog[n - 2] < mx).map(n => {
      const a = n > 1 ? pog[n - 2] + 1 : 1; return `<span><i style="background:var(--c${n})"></i>${a >= pog[n - 1] ? fmt(a) : `${fmt(a)}–${fmt(pog[n - 1])}`}</span>`; }).join('');

    lt.textContent = `${[tr('Davlatlar'), tr('Viloyatlar'), tr('Tumanlar')][S.daraja]}: ${TUR[S.tur].toLowerCase()}`;
    // dunyoda faqat ish bor davlatlar; viloyat va tumanda ish yoʻqlari ham (egasi: «qayerlarda yoʻq»)
    const R: [string, number][] = [...(S.daraja ? T : bor), ...non.map((n): [string, number] => [n, soni(yig([n]), S.tur)]).filter(t => t[1] > 0)];
    list.replaceChildren(...R.map(([id, v]) => {
      const o = oldK && !tugamagan ? soni(yig([id], S.davr, oldK), S.tur) : 0;
      const b = h('button', { type: 'button', class: `hx-row${S.tanlov === id ? ' on' : ''}${id === NOMALUM ? ' x' : ''}`, 'data-n': id, 'aria-pressed': String(S.tanlov === id), onclick: () => { tanla(id); (list.querySelector(`[data-n="${CSS.escape(id)}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); } });
      b.innerHTML = `<span>${esc(nomi(id))}${o >= 10 ? `<span class="hx-d">${foiz(v, o)}</span>` : ''}</span><b>${fmt(v)}</b><u${v ? '' : ' class="nol"'} style="width:${Math.min(100, v / mx * 100)}%"></u>`;
      return b;
    }));
    if (!R.length) list.replaceChildren(h('p', { class: 'm', style: 'padding:8px' }, tr('Bu davrda maʼlumot yoʻq')));
    joriy = { J, V, pog }; xaritaChiz();

    /* oʻsish: oylikda tanlangan oygacha 12 oy, 4 oylikda 6 davr, yillikda shu yilning oylari */
    const td: Davr = S.davr === 'chorak' ? 'chorak' : 'oy', TK = S.davr === 'yil' ? OY.filter(o => o.startsWith(S.kalit)) : S.davr === 'oy' ? D.slice(Math.max(0, i - 11), Math.max(i + 1, 12)) : D.slice(Math.max(0, i - 5), Math.max(i + 1, 6));
    const TV = TK.map(k => soni(yig(who, td, k), S.tur)), tm = Math.max(1, ...TV);
    tt.textContent = `${TUR[S.tur]}: ${wn}`; clr.hidden = !S.tanlov;
    cols.replaceChildren(...TK.map((k, n) => h('button', { type: 'button', 'data-k': k, class: S.davr === 'yil' || k === S.kalit ? 'on' : '', 'aria-label': `${davrNomi(td, k)}: ${fmt(TV[n])}`, onclick: () => { S.davr = td; S.kalit = k; draw(); (cols.querySelector(`[data-k="${k}"]`) as HTMLElement | null)?.focus(); } },
      fmt(TV[n]), h('i', { style: `height:${TV[n] / tm * 100}px` }), davrNomi(td, k, true))));
    w1.textContent = w2.textContent = `${wn}, ${davrNomi(S.davr, S.kalit)}`;
    sarf.innerHTML = roy(now.tanga); fayl.innerHTML = roy(now.fayl);

    jt.textContent = `${tr('Jadval')}: ${davrNomi(S.davr, S.kalit)}`;
    const JR = [...J.map(j => j.id), ...non].map(id => [id, yig([id])] as const).filter(([, j]) => j.loyiha || j.tanga.size || j.fayl.size)
      .sort((a, b) => Number(a[0] === NOMALUM) - Number(b[0] === NOMALUM) || soni(b[1], S.tur) - soni(a[1], S.tur));
    tab.innerHTML = `<thead><tr>${[tr('Hudud'), TUR.loyiha, TUR.tanga, TUR.fayl, tr('Eng koʻp olingan fayl')].map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>`
      + (JR.map(([id, j]) => `<tr><td>${esc(nomi(id))}</td><td>${id === NOMALUM ? '—' : fmt(j.loyiha)}</td><td>${fmt(soni(j, 'tanga'))}</td><td>${fmt(soni(j, 'fayl'))}</td><td>${j.fayl.size ? esc(nimaNomi(eng(j.fayl)[0][0])) : '—'}</td></tr>`).join('') || `<tr><td colspan="5">${tr('Bu davrda maʼlumot yoʻq')}</td></tr>`) + '</tbody>';
  }

  function xaritaChiz(): void {
    const { J, V, pog } = joriy; if (!J.length) { map.replaceChildren(); return; }
    const W = Math.max(320, map.clientWidth || 700);
    let bb = KADR[S.qism];
    if (S.daraja) { const B = J.map(j => bboxOf(j.g)); bb = [Math.min(...B.map(b => b[0])), Math.min(...B.map(b => b[1])), Math.max(...B.map(b => b[2])), Math.max(...B.map(b => b[3]))]; }
    // balandligi kengligidan juda oshib ketmasin (Buxoro kabi tik viloyatlar): kadr eniga kengaytiriladi
    const kx = Math.cos((bb[1] + bb[3]) / 2 * Math.PI / 180), nisbat = (bb[3] - bb[1]) / ((bb[2] - bb[0]) * kx);
    if (nisbat > 1) { const q = (bb[2] - bb[0]) * (nisbat - 1) / 2; bb = [bb[0] - q, bb[1], bb[2] + q, bb[3]]; }
    const sc1 = (W - 20) / ((bb[2] - bb[0]) * kx), H = (bb[3] - bb[1]) * sc1 + 16;
    const X = (p: LL): LL => [10 + (p[0] - bb[0]) * kx * sc1, 8 + (bb[3] - p[1]) * sc1];
    const ch: [Joy, string, LL[]][] = J.map(j => {
      let d = '', katta: LL[] = [], ky = -1;
      for (const poly of rings(j.g)) for (const [n, r] of poly.entries()) {
        const q = siyrak(r.map(X)); if (q.length < 3) continue;
        d += 'M' + q.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z';
        if (!n) { const a = yuza(q); if (a > ky) { ky = a; katta = q; } }
      }
      return [j, d, katta];
    });
    let s = ch.map(([j, d]) => { const v = V.get(j.id)!;
      return `<path class="hx-a${v ? ' bor' : ''}" data-n="${esc(j.id)}" ${v ? 'tabindex="0" role="button"' : 'role="img"'} aria-label="${esc(j.toliq)}: ${fmt(v)}" d="${d}" style="fill:var(--c${rang(v, pog)})${S.daraja ? '' : ';stroke-width:.6'}"/>`; }).join('');
    s += ch.filter(([j]) => j.id === S.tanlov).map(([, d]) => `<path class="hx-a on" style="fill:none;pointer-events:none${S.daraja ? '' : ';stroke-width:1.5'}" d="${d}"/>`).join('');
    s += ch.map(([j, , r]) => {
      const v = V.get(j.id)!, b = rang(v, pog), id = esc(j.id);
      if (!r.length) { if (!v) return ''; const c = X(rings(j.g)[0][0][0]); return `<circle class="hx-a bor" data-n="${id}" cx="${c[0]}" cy="${c[1]}" r="4" style="fill:var(--c${b});stroke:var(--ink);stroke-width:.8"/>`; }
      // Toshkent viloyatining soni shahar doirasi ostida qolmasin
      const [jx, jy, w] = yozuvJoyi(r), sil = j.id === `${UZ}|Tashkent Region` ? 13 : 0, cx = jx + sil, cy = jy + sil * .3, t = `fill:var(--t${b > 3 ? 4 : 1});stroke:var(--c${b})`;
      if (!S.daraja && (!v || cx < 0 || cx > W || cy < 0 || cy > H)) return '';
      if (j.id === TOSHKENT) return `<circle class="hx-a${v ? ' bor' : ''}" data-n="${id}" cx="${cx}" cy="${cy}" r="13" style="fill:var(--c${b});stroke:var(--${S.tanlov === j.id ? 'sel' : 'surface'});stroke-width:2"/><text class="hx-lb" x="${cx}" y="${cy + 4}" style="${t}"><tspan class="v" style="font-size:11px">${fmt(v)}</tspan></text>`;
      const sigdi = j.nom.length * 6.4 < w * 1.05 && j.id !== `${UZ}|Tashkent Region`;
      if (!sigdi && w < 24) return v ? `<circle class="hx-a bor" data-n="${id}" cx="${cx}" cy="${cy}" r="4" style="fill:var(--c${b});stroke:var(--ink);stroke-width:.8"/>` : '';
      return (sigdi ? `<text class="hx-lb nm" x="${cx}" y="${v ? cy - 4 : cy + 4}" style="${t}">${esc(j.nom)}</text>` : '') + (!v ? '' : `<text class="hx-lb" x="${cx}" y="${cy + (sigdi ? 11 : 5)}" style="${t}"><tspan class="v">${fmt(v)}</tspan></text>`);
    }).join('');
    map.setAttribute('viewBox', `0 0 ${W} ${H.toFixed(0)}`); map.innerHTML = s;
  }

  /* ---------- tanlash va izoh ---------- */
  function tanla(id: string): void { S.tanlov = S.tanlov === id ? null : id; draw(); }
  const nishon = (e: Event): string | null => (e.target as Element).closest('[data-n]')?.getAttribute('data-n') ?? null;
  // viloyat va tuman ish yoʻq boʻlsa ham tanlanadi (roʻyxatda bor), davlat — faqat ish bori
  const tanlanadi = (id: string | null): id is string => !!id && (S.daraja > 0 || !!joriy.V.get(id));
  map.addEventListener('click', e => { const id = nishon(e); if (tanlanadi(id)) tanla(id); });
  map.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const id = nishon(e); if (!tanlanadi(id)) return;
    e.preventDefault(); tanla(id); (map.querySelector(`path[data-n="${CSS.escape(id)}"]`) as SVGElement | null)?.focus();
  });
  map.addEventListener('pointermove', e => {
    const id = nishon(e), j = id && joriy.J.find(a => a.id === id);
    if (!j || e.pointerType === 'touch') { tip.style.opacity = '0'; return; }
    const o = yig([j.id]);
    tip.innerHTML = `<b>${esc(j.toliq)}</b><br>` + (o.loyiha || o.tanga.size || o.fayl.size ? (Object.keys(TUR) as HududTur[]).map(k => `${esc(TUR[k])}: ${fmt(soni(o, k))}`).join('<br>') : tr('Hali loyiha yoʻq'));
    tip.style.opacity = '1'; tip.style.left = `${Math.min(e.clientX + 14, innerWidth - 220)}px`; tip.style.top = `${e.clientY + 110 > innerHeight ? e.clientY - 100 : e.clientY + 14}px`;
  });
  map.addEventListener('pointerleave', () => { tip.style.opacity = '0'; });

  draw();
  let w = map.clientWidth;
  new ResizeObserver(() => { const c = map.clientWidth; if (c && c !== w) { w = c; xaritaChiz(); } }).observe(map);
}
