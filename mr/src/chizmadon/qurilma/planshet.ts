/**
 * Chizmadon planshetda (23.12.2026): albom ustida ish. Barmoq varaqlaydi va suradi, qalam darhol chizadi: belgi izoh boʻladi. Tanlangan
 * reja kadr ichida suriladi va kattalashadi, boshqa mavzudagi reja ustiga qiya parda bilan yopiladi. «Devor»da butun albom koʻrinadi.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, toggleTheme } from '../../ui/theme';
import { ib, chizgich, yur } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { odamB, qisqa, vaqt } from '../../ui/telefon/odam';
import { IK, NS, suratlar, bolaklar, bolakRasm, belgilarChiz, belgiSvg, belgiYol, chek, type ChzEkran, type ChzHost, type Kadr, type Katak, type Nuqta } from './umumiy';
import { kitob, type Joy } from './kitob';
import { lenta } from './lenta';
import { izohlar, izohForma, izohOqim, type VIzoh } from './izoh';
import { imzoMaydon, imzoSvg } from './imzo';
import { oyna } from '../../ui/telefon/oyna';
import { tekshiruvchi, tekshirPan } from './tekshiruv';
import { devor } from './devor';
import type { Quti } from './bolak';

const YON = 312, UST = 52, LENTA = 112, RANG = ['#c8321f', '#2a6fb0', '#2b7449'], QALAM = '<path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>', SUR = '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>';
type Hol = { t: 'varaq' } | { t: 'blok'; j: number } | { t: 'izoh'; q: VIzoh } | { t: 'yoz' } | { t: 'tekshir' };
export function chzPlanshet(H: ChzHost): ChzEkran {
  const el = h('div', { class: 'tel chpl' }), W = (): number => el.clientWidth || innerWidth, B = (): number => el.clientHeight || innerHeight, tik = (): boolean => B() > W(), chap = ((): boolean => { try { return localStorage.getItem('lab-chapqol') === '1'; } catch { return false; } })();
  let hol: Hol = { t: 'varaq' }, dev = false, qalam = false, rangi = RANG[0], oqiladi = false; const nomlar = new Map<string, string[]>(), belgilangan = new Set<number>();
  let shuV = '';   // koʻz oldidagi varaq: rasm keyin kelib varaq qayta chizilsa, tanlov va yozilayotgan izoh yoʻqolmaydi
  let tayyor = false;   // kitob yasalayotganda kamera bir marta qoʻyiladi, qolgan qismlar hali yoʻq
  let qp1: { el: HTMLElement; g: HTMLElement } | null = null;
  let sol: { i: number; q: { el: HTMLElement; g: HTMLElement }; c: Quti; x: number; t: HTMLElement; l: HTMLElement } | null = null;
  let chizq: { l: Nuqta[]; p: SVGPathElement } | null = null, yz: { s: SVGSVGElement; S: Nuqta[][] } | null = null, yozU: Nq | null = null, qt = 0; const qp = { x: 0, y: 0 };
  const son = h('span', { class: 'chson', role: 'status' }), tn = h('div', { class: 'yon-t' }), yon = h('aside', { class: 'yon', 'aria-label': tr('Varaq') }, tn), vin = document.createElementNS(NS, 'svg'); vin.setAttribute('class', 'vin'); const vl = document.createElementNS(NS, 'path'), vd = document.createElementNS(NS, 'circle'); vd.setAttribute('r', '3.5'); vin.append(vl, vd);
  const seg = h('div', { class: 'tel-seg chsg', role: 'group', 'aria-label': tr('Koʻrinish') }, ...([['varaq', 'Varaq'], ['devor', 'Devor']] as const).map(([k, t]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === 'varaq'), onclick: () => devorQoy(k === 'devor') }, tr(t))));
  const bk = ib(IK.orqaga, tr('Bekor qilish'), () => { H.orqaga(); }, { id: 'chzBekor' }), ql = ib(QALAM, tr('Qalam'), () => { qalam = !qalam; ql.setAttribute('aria-pressed', String(qalam)); if (qalam) { devorQoy(false); if (oqiladi) chiq(); tanla(-1); } }, { id: 'chzQalam', 'aria-pressed': 'false' });
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'chzOrqa' }), h('div', { class: 'tel-nom' }, h('b', {}, H.nom()), h('small', {}, H.joy())), seg, h('div', { class: 'chong' }, bk, ql, h('button', { type: 'button', class: 'tel-tg q', id: 'chzYubor', onclick: () => yuborish() }, svgIcon(IK.ulash), tr('Yuborish')), ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'chzMenyu' })));
  H.root.append(el); el.classList.toggle('chapqol', chap);
  const nisbat = (): number => { const v = H.varaq(H.joriy()); return v ? v.w / v.h : 1.414; };
  const joy = (): Joy => { const n = nisbat(); if (!tik()) { const w = W() - YON - 40, b = B() - UST - 16 - LENTA - 16, k = Math.min(w / n, b); return [(chap ? YON : 0) + 20 + (w - k * n) / 2, UST + 16 + (b - k) / 2, k * n, k]; } const k = Math.min((W() - 40) / n, B() * 0.5); return [(W() - k * n) / 2, UST + 16, k * n, k]; };
  const oqJoy = (): Joy => { const j = joy(); return tik() ? [12, UST + 8, W() - 24, j[3] + 16] : [(chap ? YON : 0) + 12, UST + 12, W() - YON - 24, B() - UST - LENTA - 24]; };
  const S = suratlar(H, i => { K.suratKeldi(i); L.chiz(); D.surat(i); T.keldi(i); if (i === K.joriy() && hol.t === 'varaq') panel(); });
  const Bl = (): Katak[] => bolaklar(H, S, K.joriy(), K.chizma(), nomlar), V = () => H.varaq(K.joriy()), bNom = (b: Katak, i: number): string => b.nom || tf('${n}-boʻlak', { n: i + 1 });
  const J = izohlar(H, () => { K.yangila(); L.chiz(); if (hol.t === 'varaq') panel(); else if (hol.t === 'izoh') { const c = hol.q.c.cid, q = J.hammasi().find(x => x.c.cid === c); if (q) hol = { t: 'izoh', q }; } }), O = oyna(el);
  const T = tekshiruvchi(H, S, () => { L.chiz(); if (hol.t === 'tekshir') panel(); });
  const sud = { on: false, dx: 0, dy: 0, bor: false };
  const K = kitob(el, H, S, {
    joy, oqJoy, bolaklar: () => Bl().map(b => b.r), ozgardi: i => { const k = H.varaq(i)?.kalit ?? '', yangi = k !== shuV; shuV = k; H.bor(i); if (yangi) { solYop(); qoplaYop(); if (hol.t !== 'tekshir') hol = { t: 'varaq' }; } son.replaceChildren(h('b', {}, String(i + 1)), ` / ${H.soni()}`); if (hol.t === 'tekshir') TP.rang(); else if (yangi || hol.t !== 'yoz') panel(); }, surildi: () => { L.chiz(); vinChiz(); }, kam: () => { if (tayyor) { pardaQoy(); vinChiz(); } },
    bezak: nishonla, chizildi: i => { if (i === K.joriy() && hol.t === 'varaq') panel(); },
    teg: i => { if (hol.t === 'yoz' || qalam) return; if (oqiladi && i < 0) { chiq(); return; } tanla(hol.t === 'blok' && hol.j === i ? -1 : i); }, ikki: i => { if (qalam) return; if (oqiladi) chiq(); else if (i >= 0) { tanla(i); oqi(i); } }, uzun: u => { if (!qalam) yozOch(u, null); },
    yon: d => { const i = (hol.t === 'blok' ? hol.j : 0) + d; if (i < 0 || i >= Bl().length) { oqi(chek(i, 0, Bl().length - 1)); return; } tanla(i); oqi(i); }, kirdi: () => { oqiladi = true; }, chiqdi: () => { oqiladi = false; if (hol.t === 'blok') panel(); },
    bos: q => { sud.on = false; if (qalam) { qBos(q); return; } if (hol.t !== 'blok' || oqiladi) return; const b = Bl()[hol.j], c = b && katak(b), u = K.ichida(q.x, q.y); sud.on = !sol && !!c && !!H.kadr(b.id) && u[0] > c[0] && u[0] < c[2] && u[1] > c[1] && u[1] < c[3]; sud.dx = sud.dy = 0; sud.bor = false; },
    sur: (dx, dy) => { if (chizq) { qp.x += dx; qp.y += dy; qSur(qp); return true; } if (sol) { sol.x += dx; pardaQoy(); return true; } if (!sud.on || hol.t !== 'blok') return false; sud.bor = true; sud.dx += dx / K.C().k; sud.dy += dy / K.C().k; kadrKor(sud.dx, sud.dy, 1); return true; },
    qoy: s => { if (chizq) { qQoy(); return true; } if (sol) return true; if (!sud.on) return false; sud.on = false; if (!s || !sud.bor || hol.t !== 'blok') { K.yangila(); return false; } const b = Bl()[hol.j], c = katak(b), v = H.kadr(b.id)!; kadrQoy(b.id, { z: v.z, cx: v.cx - sud.dx / ((c[2] - c[0]) * 1000 * v.z), cy: v.cy - sud.dy / ((c[3] - c[1]) * K.boy() * v.z) }); return true; },
    qalam: { bos: q => qBos(q), sur: q => qSur(q), qoy: () => qQoy() },
  });
  const L = lenta(H, S, { p: K.p, qoy: K.qoy, bor: K.bor, izohli: k => J.ochiq().some(q => H.varaq(q.i).kalit === k), xato: i => belgilangan.has(i), eni: 104, yoyil: 2.3, sezgir: 34 });
  const D = devor(H, S, { eni: W, boyi: () => B() - UST, och: (i, e) => devdanOch(i, e) });
  const TP = tekshirPan({ H, T, joriy: K.joriy, bor: i => K.bor(i), kul: v => K.el.classList.toggle('kul', v), belgi: x => { belgilangan.clear(); x.forEach(i => belgilangan.add(i)); L.chiz(); } });
  el.append(yon, L.el, vin, D.el, ust); tayyor = true;

  function joyla(): void { const j = joy(); el.classList.toggle('tik', tik()); yon.style.top = tik() ? `${j[1] + j[3] + 16}px` : ''; K.olcha(); L.chiz(); vinChiz(); D.chiz(); }
  const katak = (b: Katak): Quti => H.kataklar(K.joriy()).find(z => z.id === b.id)?.r ?? b.r;
  const tg = (t: string, fn: () => void, id: string, asos = false, ik = ''): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${asos ? ' q' : ''}`, id, onclick: fn }, ik ? svgIcon(ik) : null, t);
  const sarl = (t: Node | string, yop: (() => void) | null, chapi: Node | null = null): HTMLElement => h('div', { class: 'tel-sr' }, chapi, h('h2', {}, t), yop ? ib(IK.yop, tr('Yopish'), yop, { id: 'chzYop' }) : son);
  const devorda = (): void => { bk.toggleAttribute('disabled', !H.taxrir()); };

  /* ---------- vinoska: panel sarlavhasidan chizmadagi joyga ---------- */
  function vinChiz(): void {
    let p: [number, number] | null = null; const b = hol.t === 'blok' ? Bl()[hol.j]?.r : null;
    if (b) p = tik() ? K.nuqta(Math.min(b[2], b[0] + 0.1), b[3]) : K.nuqta(chap ? b[0] : b[2], b[1] + Math.min(0.03, (b[3] - b[1]) / 2)); else if (hol.t === 'izoh') p = K.nuqta(hol.q.j.u, hol.q.j.v); else if (hol.t === 'yoz' && yozU) p = K.nuqta(yozU.x, yozU.y);
    const o = p && !dev && !(hol.t === 'izoh' && hol.q.i !== K.joriy()); vin.style.display = o ? '' : 'none'; if (!o || !p) return;
    const q: [number, number] = tik() ? [36, yon.offsetTop] : [chap ? YON : W() - YON, yon.offsetTop + 34]; vl.setAttribute('d', tik() ? `M${p[0]} ${p[1]}L${p[0]} ${(p[1] + q[1]) / 2}L${q[0]} ${(p[1] + q[1]) / 2}L${q[0]} ${q[1]}` : `M${p[0]} ${p[1]}L${(p[0] + q[0]) / 2} ${p[1]}L${(p[0] + q[0]) / 2} ${q[1]}L${q[0]} ${q[1]}`); vd.setAttribute('cx', String(p[0])); vd.setAttribute('cy', String(p[1]));
  }

  /* ---------- yon panel ---------- */
  function tanla(i: number): void { solYop(); qoplaYop(); hol = i < 0 ? { t: 'varaq' } : { t: 'blok', j: i }; if (i < 0 && oqiladi) chiq(); panel(); }
  function chiq(): void { oqiladi = false; K.chiq(420); }
  function oqi(j: number): void { solYop(); K.blokka(j, 520); oqiladi = true; panel(); }
  function panel(): void {
    const i = K.joriy(), v = V(); devorda(); if (!v) return; if (hol.t !== 'yoz') yozU = null;
    const shu = `${hol.t}:${v.kalit}`, y = tn.dataset.h === shu ? tn.scrollTop : 0; tn.dataset.h = shu; K.kursat(hol.t === 'blok' && !oqiladi ? Bl()[hol.j]?.r ?? null : null);
    if (hol.t === 'blok') blokP(hol.j); else if (hol.t === 'izoh') { const q = hol.q; tn.replaceChildren(sarl(tr('Izoh'), () => tanla(-1)), ...izohOqim(J, q, yop => { if (yop) tanla(-1); else panel(); })); } else if (hol.t === 'tekshir') TP.chiz(tn, sarl(tr('Tekshiruv'), () => { belgilangan.clear(); TP.kulrang(false); L.chiz(); tanla(-1); })); else if (hol.t === 'varaq') {
      const k = H.korilgan(v.kalit), iz = J.varaqda(i).filter(q => !q.c.resolved), yolgiz = H.belgilar().filter(b => b.k === v.kalit && b.c < 0);
      tn.replaceChildren(sarl(v.nom, null), ...iz.map(q => h('button', { type: 'button', class: 'tel-qt', 'data-izoh': q.c.cid, onclick: () => izohKor(q) }, odamB(q.c.author, ' y'), h('span', { class: 'm' }, h('b', {}, q.c.body), h('small', {}, `${qisqa(q.c.author)}, ${vaqt(q.c.created)}`)))),
        ...yolgiz.map(b => h('div', { class: 'tel-qt', 'data-belgi': b.c }, h('i', { class: 'chh s', style: `color:${b.r}` }, svgIcon(QALAM)), h('span', { class: 'm' }, h('b', {}, tr('Qalam belgisi'))), ib(IK.ochir, tr('Belgini oʻchirish'), () => { H.belgi(null, b.c); K.yangila(); panel(); }))),
        h('div', { class: 'chbl' }, ...Bl().map((b, j) => h('button', { type: 'button', class: 'tel-qt', 'data-blok': j, onclick: () => tanla(j) }, bolakRasm(S, i, b.r, 72, 50), h('span', { class: 'm' }, h('b', {}, bNom(b, j)))))),
        h('div', { class: 'tel-amal' }, tg(tr(k ? 'Koʻrildi' : 'Maʼqul'), maqul, 'chzMaqul', !k, IK.ok)));
    }
    tn.scrollTop = y; vinChiz();
  }
  function maqul(): void {
    const v = V(), i = K.joriy(), b = !H.korilgan(v.kalit), n = H.soni(); H.korildi(v.kalit, b); tebran(12); L.chiz(); panel(); if (!b) return;
    for (let q = 1; q < n; q++) { const j = (i + q) % n; if (!H.korilgan(H.varaq(j).kalit)) { window.setTimeout(() => K.bor(j), 240); return; } } toast(tr('Hamma varaq koʻrildi'));
  }
  function blokP(j: number): void {
    const i = K.joriy(), b = Bl()[j]; if (!b) { hol = { t: 'varaq' }; panel(); return; }
    const am = (ik: string, t: string, id: string, fn: () => void, bosiq?: boolean): HTMLElement => h('button', { type: 'button', class: 'cht1', id, ...(bosiq == null ? {} : { 'aria-pressed': String(bosiq) }), onclick: fn }, svgIcon(ik), t), kd = b.id ? H.kadr(b.id) : null, ol = b.id && !kd && b.tur !== 'page' ? H.olcham(b.id) : null, mv = kd ? mavzular(i, katak(b)) : [];
    const sz = (o: { min: number; max: number; v: number; nom: string; id: string; ozgar(x: number, t: boolean): void }): HTMLElement => chizgich({ ...o, birlik: '%', kat: 15, har: 5, yoz: x => String(x * 10) });
    tn.replaceChildren(...[sarl(bNom(b, j), () => tanla(-1)), h('div', { class: 'chtu' }, am(IK.katta, tr('Oʻqish'), 'chzOqi', () => { if (oqiladi) { chiq(); panel(); } else oqi(j); }, oqiladi), am(IK.savol, tr('Izoh'), 'chzIzohB', () => yozOch({ x: (b.r[0] + b.r[2]) / 2, y: (b.r[1] + b.r[3]) / 2 }, null)), b.id && b.tur !== 'page' ? am(IK.ochir, tr('Olib tashlash'), 'chzOl', () => { hol = { t: 'varaq' }; H.olibTashla(i, b.id); }) : null),
      ...(mv.length ? [h('div', { class: 'tel-guruh' }, tr('Solishtirish')), h('div', { class: 'chme' }, ...mv.map(q => h('button', { type: 'button', 'data-mavzu': q, 'aria-pressed': String(sol?.i === q), onclick: () => { const bir = sol?.i === q; solYop(); if (!bir) solOch(q, katak(b)); panel(); } }, bolakRasm(S, q, S.ol(q)?.bol[0] && H.kataklar(q).length === 1 ? kattasi(S.ol(q)!.bol) : H.kataklar(q)[0].r, 84, 60), h('b', {}, H.varaq(q).nom))))] : []),
      ...(!sol && kd && !oqiladi ? [h('div', { class: 'tel-guruh' }, tr('Kattalashtirish')), sz({ min: 10, max: 40, v: chek(Math.round(kd.z * 10), 10, 40), nom: tr('Kattalashtirish'), id: 'kadr', ozgar: (x, t) => { const v = H.kadr(b.id)!; if (t) { if (Math.abs(v.z * 10 - x) > 0.4) kadrQoy(b.id, { ...v, z: x / 10 }); else qoplaYop(); } else kadrKor(0, 0, x / 10 / v.z); } }), kd.z !== 1 || kd.cx || kd.cy ? h('div', { class: 'tel-amal' }, tg(tr('Asliga qaytarish'), () => kadrQoy(b.id, { z: 1, cx: 0, cy: 0 }), 'chzAsl')) : null] : []),
      ...(ol != null && !oqiladi ? [h('div', { class: 'tel-guruh' }, tr('Matn va chiziq oʻlchami')), sz({ min: 7, max: 15, v: chek(Math.round(ol * 10), 7, 15), nom: tr('Matn va chiziq oʻlchami'), id: 'olcham', ozgar: (x, t) => { if (t && Math.abs((H.olcham(b.id) ?? 1) * 10 - x) > 0.4) H.olchamQoy(b.id, x / 10); } })] : [])].filter((x): x is HTMLElement => !!x));
  }
  const kattasi = (L2: Quti[]): Quti => L2.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));

  /* ---------- reja kadr ichida: surilganda va kattalashtirilganda darhol koʻrinadi, qoʻyilganda varaq qayta chiziladi ---------- */
  function qatlam(svg: string, c: Quti, sinf: string): { el: HTMLElement; g: HTMLElement } {
    const g = h('div', { class: 'ksg' }); g.innerHTML = svg; const s = g.firstElementChild; s?.removeAttribute('width'); s?.removeAttribute('height'); const e = h('div', { class: `ksl ${sinf}` }, g), b = K.boy(); e.style.clipPath = `inset(${c[1] * b}px ${(1 - c[2]) * 1000}px ${(1 - c[3]) * b}px ${c[0] * 1000}px)`; K.varaq()?.append(e); return { el: e, g };
  }
  function kadrKor(dx: number, dy: number, k: number): void { if (hol.t !== 'blok') return; const c = katak(Bl()[hol.j]); K.kursat(c); qp1 ??= qatlam(H.svg(K.joriy(), 'qk'), c, 'kadr'); qp1.g.style.transformOrigin = `${(c[0] + c[2]) * 50}% ${(c[1] + c[3]) * 50}%`; qp1.g.style.transform = `translate(${dx}px,${dy}px) scale(${k})`; }
  function qoplaYop(): void { qp1?.el.remove(); qp1 = null; }
  function kadrQoy(id: string, v: Kadr): void { H.kadrQoy(id, v); qoplaYop(); panel(); }

  /* ---------- solishtirish: ikkinchi mavzu qiya parda ostida ---------- */
  function mavzular(i: number, c: Quti): number[] { const o: number[] = []; for (let q = 0; q < H.soni(); q++) { if (q === i) continue; const z = H.kataklar(q), v = H.varaq(q); if (z.length !== 1 || z[0].tur !== 'plan' || Math.abs(v.w / v.h - nisbat()) > 0.01 || z[0].r.some((a, k) => Math.abs(a - c[k]) > 0.012)) continue; const kd = H.kadr(z[0].id); if (kd && kd.z === 1 && !kd.cx && !kd.cy) o.push(q); } return o; }
  function solOch(i: number, c: Quti): void {
    solYop(); if (oqiladi) chiq(); const t = h('span', { class: 'kst' }, svgIcon(SUR)), l = h('i', { class: 'ksc' }), q = qatlam(H.svg(i, 'qs'), c, 'sol'); K.varaq()?.append(l, t); sol = { i, q, c, x: 0, t, l }; K.kursat(null); const w = (c[2] - c[0]) * 1000 * K.C().k, a = w * 1.08, z = w * 0.52;
    yur(700, p => { if (!sol || sol.q !== q) return; sol.x = a + (z - a) * p; pardaQoy(); });
  }
  function pardaQoy(): void {
    if (!sol) return; const k = K.C().k, b = K.boy(), [x0, y0, x1, y1] = sol.c, w = (x1 - x0) * 1000, hh = (y1 - y0) * b, q = hh * 0.36; sol.x = chek(sol.x, -q * k * 0.5, (w + q * 0.5) * k); const x = sol.x / k, a = x0 * 1000 + x + q / 2, z = x0 * 1000 + x - q / 2, L0 = x0 * 1000, R0 = x1 * 1000, T0 = y0 * b, B0 = y1 * b, f = (X: number, Y: number): string => `${chek(X, L0, R0).toFixed(1)}px ${Y.toFixed(1)}px`, yx = (X: number): number => T0 + (a - X) / (a - z) * hh, P: string[] = [];
    // qiya chiziqning kadr ichidagi qismi
    if (a <= R0) P.push(f(a, T0), f(R0, T0)); else P.push(f(R0, Math.min(B0, yx(R0)))); P.push(f(R0, B0)); if (z >= L0) P.push(f(z, B0)); else P.push(f(L0, B0), f(L0, Math.max(T0, yx(L0)))); sol.q.el.style.clipPath = `polygon(${P.join(',')})`;
    const A: Nuqta = a <= R0 ? [a, T0] : [R0, yx(R0)], Z: Nuqta = z >= L0 ? [z, B0] : [L0, yx(L0)], uz = Math.hypot(A[0] - Z[0], A[1] - Z[1]); sol.l.style.cssText = `left:${Z[0]}px;top:${Z[1]}px;width:${uz}px;transform:rotate(${Math.atan2(A[1] - Z[1], A[0] - Z[0])}rad)`; sol.t.style.cssText = `left:${chek((a + z) / 2, L0, R0)}px;top:${(T0 + B0) / 2}px`;
  }
  function solYop(): void { if (!sol) return; sol.q.el.remove(); sol.l.remove(); sol.t.remove(); sol = null; }

  /* ---------- qalam: chizildi, qoʻl koʻtarildi, 0,9 soniyadan keyin izoh oynasi ---------- */
  function qBos(q: Nq): void {
    if (dev) return; clearTimeout(qt); if (oqiladi && hol.t === 'blok') hol = { t: 'varaq' }; solYop(); qoplaYop(); [qp.x, qp.y] = [q.x, q.y]; if (yz && !yz.s.isConnected) yz = null; if (!yz) { yz = { s: belgiSvg(K.boy()), S: [] }; yz.s.classList.add('yangi'); yz.s.style.color = rangi; K.varaq()?.append(yz.s); }
    const p = document.createElementNS(NS, 'path'), l: Nuqta[] = [K.ichida(q.x, q.y)]; yz.s.append(p); yz.S.push(l); chizq = { l, p }; K.kursat(null);
  }
  function qSur(q: Nq): void { if (!chizq) return; const u = K.ichida(q.x, q.y); chizq.l.push([chek(u[0], 0, 1), chek(u[1], 0, 1)]); chizq.p.setAttribute('d', belgiYol(chizq.l, K.boy())); }
  function qQoy(): void { const c = chizq; chizq = null; if (!c || !yz) return; if (c.l.length < 3) { c.p.remove(); yz.S.pop(); } if (!yz.S.length) { yz.s.remove(); yz = null; return; } const y0 = yz; qt = window.setTimeout(() => { if (yz !== y0 || !yz) return; let m: Nuqta = yz.S[0][0]; for (const l of yz.S) for (const p of l) if (p[0] > m[0]) m = p; yozOch({ x: m[0], y: m[1] }, yz); }, 900); }
  function yozOch(u: Nq, b: typeof yz): void {
    const i = K.joriy(), k = V().kalit, yop = (): void => { clearTimeout(qt); b?.s.remove(); yz = null; tanla(-1); }, saqla = (c: number): void => { if (b) H.belgi({ k, c, r: rangi, s: b.S.map(siyrak) }); b?.s.remove(); yz = null; tanla(-1); K.yangila(); L.chiz(); };
    hol = { t: 'yoz' }; yozU = u; solYop(); K.kursat(null); tn.dataset.h = 'yoz'; const rn = b ? h('div', { class: 'chrn', role: 'group', 'aria-label': tr('Qalam rangi') }, ...RANG.map((r, n) => h('button', { type: 'button', style: `--c:${r}`, 'aria-label': tr(['Qizil', 'Koʻk', 'Yashil'][n]), 'aria-pressed': String(r === rangi), onclick: () => { rangi = r; b.s.style.color = r; rn!.querySelectorAll('button').forEach((q, m) => q.setAttribute('aria-pressed', String(RANG[m] === r))); } }))) : null;
    tn.replaceChildren(sarl(tr(b ? 'Belgilandi' : 'Izoh'), yop), ...(J.sabab() ? [rn, b ? h('div', { class: 'tel-amal' }, tg(tr('Belgini qoldirish'), () => saqla(-(Date.now() % 1e9) - 1), 'chzBelgi', true)) : null, J.tosiq()].filter((x): x is HTMLElement => !!x) : izohForma(J, i, u, saqla, b ? tr('Belgilangan joyni tuzating') : '', rn))); tn.scrollTop = 0; vinChiz();
  }
  /** varaq eni mingdan ikkisidan yaqin nuqtalar tashlanadi: belgi loyiha bilan birga yengil saqlansin */
  const siyrak = (l: Nuqta[]): Nuqta[] => { const o = [l[0]]; for (const p of l) { const q = o[o.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.002) o.push(p); } if (o.length < 2) o.push(l[l.length - 1]); return o.map(p => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]); };

  function nishonla(e: HTMLElement, i: number): void {
    belgilarChiz(e, H, i, c => J.hammasi().some(q => q.c.cid === c && !!q.c.resolved)); e.querySelectorAll('.kpn').forEach(x => x.remove());
    for (const q of J.varaqda(i)) if (!q.c.resolved) e.append(h('button', { type: 'button', class: 'kpn', 'data-yon': '', 'data-cid': q.c.cid, style: `left:${q.j.u * 100}%;top:${q.j.v * 100}%`, 'aria-label': `${tr('Izoh')}: ${q.c.body.slice(0, 60)}`, onpointerdown: (x: Event) => x.stopPropagation(), onclick: () => izohKor(q) }, (qisqa(q.c.author)[0] ?? '').toUpperCase()));
  }
  function izohKor(q: VIzoh): void { solYop(); hol = { t: 'izoh', q }; panel(); }

  /* ---------- devor ---------- */
  function devorQoy(b: boolean): void { if (b === dev) return; dev = b; seg.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', String((q.dataset.k === 'devor') === b))); if (b) { if (qalam) ql.click(); if (oqiladi) { oqiladi = false; K.chiq(0); } tanla(-1); } D.ol(b); vinChiz(); }
  function devdanOch(i: number, e: HTMLElement): void { const a = e.getBoundingClientRect(), o = el.getBoundingClientRect(), s = S.ol(i)?.cv; K.qoy(i); joyla(); const j = joy(); if (s) { const c = h('canvas', { class: 'dvz', width: s.width, height: s.height }) as HTMLCanvasElement; c.getContext('2d')!.drawImage(s, 0, 0); el.append(c); const x0 = a.left - o.left, y0 = a.top - o.top; yur(420, t => { c.style.cssText = `left:${x0 + (j[0] - x0) * t}px;top:${y0 + (j[1] - y0) * t}px;width:${a.width + (j[2] - a.width) * t}px`; }, () => window.setTimeout(() => c.remove(), 120)); } devorQoy(false); }

  /* ---------- yuborish ---------- */
  function yuborish(): void {
    const chiz = (): void => {
      const im = H.imzolangan(), pd = tg('PDF', () => { pd.disabled = true; void H.pdf().finally(() => { pd.disabled = false; }); }, 'chzPdf', true, IK.ulash); let t = 0;
      const m = im ? null : imzoMaydon(s => { clearTimeout(t); if (!s.length) return; t = window.setTimeout(() => { H.imzola(s.map(l => l.slice())); tebran(16); O.yop(); devorQoy(false); K.bor(0, 900, () => { const k = K.butun().k * 2.4, j = joy(); K.uch({ k, x: j[0] + j[2] / 2 - 0.92 * 1000 * k, y: j[1] + j[3] / 2 - 0.93 * K.boy() * k }, 520, () => window.setTimeout(() => { if (!oqiladi) K.uch(K.butun(), 620); }, 1500)); }); }, 1500); });
      O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Albomni yuborish')), ib(IK.yop, tr('Yopish'), () => O.yop())), h('div', { class: 'tel-guruh' }, tr('Qogʻoz')), h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Qogʻoz') }, ...H.formatlar().map(f => h('button', { type: 'button', 'data-format': f.id, 'aria-pressed': String(f.id === H.format()), onclick: () => { if (f.id === H.format()) return; H.formatQoy(f.id); chiz(); } }, f.nom))),
        h('div', { class: 'tel-guruh' }, tr(im ? 'Imzolangan' : 'Imzo')), im ? h('div', { class: 'tel-qt' }, h('span', { class: 'chim m' }, imzoSvg(im)), ib(IK.ochir, tr('Imzoni olib tashlash'), () => { H.imzola(null); chiz(); })) : m!.el, h('div', { class: 'tel-amal' }, pd)]);
    }; chiz();
  }
  function menyu(): void {
    const q = (ik: string, t: string, s: string, fn: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t), s ? h('small', {}, s) : null));
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, H.nom())), q(IK.meyor, tr('Tekshiruv'), '', () => { devorQoy(false); solYop(); hol = { t: 'tekshir' }; panel(); }, 'chzTekshir'), H.jamoa() ? q(IK.odamlar, tr('Ulashish'), '', () => void H.jamoa()!.ulash().then(() => J.yukla()), 'chzJamoa') : null, q(isDark() ? IK.quyosh : IK.oy, tr(isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'), '', () => { toggleTheme(); }, 'chzMavzu'), q(IK.ekran, tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), H.toliq, 'chzToliq')]);
  }

  const ro = new ResizeObserver(() => { joyla(); if (hol.t !== 'yoz') panel(); }); ro.observe(el);
  joyla(); K.qoy(H.joriy()); panel();
  return {
    yangila: () => { S.yangila(); T.yangila(); if (K.joriy() !== H.joriy()) K.qoy(H.joriy()); if (!sud.on) K.yangila(); if (!oqiladi) K.olcha(); L.chiz(); D.chiz(); if (hol.t !== 'yoz') panel(); },
    dispose: () => { clearTimeout(qt); ro.disconnect(); S.dispose(); T.dispose(); J.dispose(); K.dispose(); L.dispose(); O.yop(); el.remove(); },
  };
}
