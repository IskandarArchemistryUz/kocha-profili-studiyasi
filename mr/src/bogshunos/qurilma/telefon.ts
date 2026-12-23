/**
 * Bogʻshunos telefonda (23.12.2026): hovlida turib koʻrish. Fasl va oʻsish — bitta tasma, daraxt turlari, oʻrnida ekish (ruletka masofalari bilan), tekshiruv — joyiga uchib.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { parda } from '../../ui/parda';
import { kutYoz, sokin } from '../../ui/kolba';
import { chizgich, ib, varaq, yur, type Varaq } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { bogla, chek, eng, kunRaqam, muqobil, osish, tojUlush, ulush, type Burchak, type Dar, type Tur } from './model';
import { fmt, kichik, qomat, type Tegildi } from './chizma';
import { sana, yilTasma, type Tasma } from './tasma';
import { qatorlar } from './model';
import { xarita, type Xarita } from './xarita';
import { yadro, yaqinJoy, type BgHost, type Kam } from './yadro';
import { izohForma, izohNishon, izohOqim, izohlar, type HIzoh } from './izoh';
import { IK, SUZGICH, ahvol, chegara, hovliTanlov, joyQator, kamKorsat, kamQator, olchovUsti, rejaUlash, tugma, turQator, turlar, vinoska, xossa } from './umumiy';

type Bolim = 'fasl' | 'tur' | 'ekish' | 'tek';
const PAST = 64, UST = 52, EL = 57;
export function bgTelefon(H: BgHost): { yangila(): void; dispose(): void } {
  const K = yadro(H), el = h('div', { class: 'tel bgtl' }), sah = h('div', { class: 'bgsah' }), pan = h('div', { class: 'bgp' }), kut = h('div', { class: 'bgkut' }); let bol: Bolim = 'fasl', X: Xarita | null = null, tm: Tasma | null = null, rejim: 'oy' | 'yil' = 'oy', hajm = true, nish: Dar | null = null, N: (() => void)[] = [], boshlandi = false, karta_: (() => void) | null = null, suz = 'ham';
  let OY = 3.45, YIL = 10; const O = oyna(el), J = izohlar(H, () => pinlar());
  const nm = h('b'), nk = h('small'), orqa = ib(IK.orqaga, tr('Qaytarish'), () => { yopq(); K.qayt(); }, { id: 'bgOrqaga' }), hb = ib(IK.reja, tr('Reja yoki hajm'), () => { hajm = !hajm; hbQur(); bosh(560); }, { id: 'bgHajm' });
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'bgOrqa' }), h('button', { type: 'button', class: 'tel-nom', id: 'bgNom', onclick: () => { const L = hovliTanlov(K, () => O.yop()); if (L.length) O.och(L); } }, nm, nk), orqa, hb, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'bgMenyu' }));
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['fasl', 'Fasl', IK.gul], ['tur', 'Daraxtlar', IK.daraxt], ['ekish', 'Ekish', IK.kurak], ['tek', 'Tekshiruv', IK.meyor]] as [Bolim, string, string][]).map(([k, t, ik]) => h('button', { type: 'button', 'data-b': k, 'aria-current': 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(ik), h('span', { class: 'tel-son', hidden: true })), h('span', {}, tr(t)))));
  el.append(sah, pan, ust, past, kut); H.root.append(el);
  const vin = vinoska(el), vr = varaq(el, PAST, (b, q) => { if (q && b <= 47 && !vr.el.hidden) { vr.el.hidden = true; if (bol === 'tur' || bol === 'tek') tanla('fasl'); } }), us = varaq(el, 0, (b, q) => { vin.chiz(); if (q && b <= 47 && karta_) yopq(); }); vr.el.hidden = us.el.hidden = true; us.el.classList.add('usta');
  const B = (): number => el.clientHeight, M = () => K.M()!, sur = (): number => (vr.el.hidden ? pan.offsetHeight || 150 : Math.round((B() - PAST) * .46)) + PAST;
  const hbQur = (): void => { hb.replaceChildren(svgIcon(hajm ? IK.reja : IK.hajm)); };
  const butun = (e: number, p = sur()) => { const [a, b, c, d] = M().bb; return X!.sig([a, b, c, d, e > 80 ? 0 : 9], [UST + 10, 8, p + 10, 8], e, 0); }, bosh = (ms = 620): void => { if (X && K.M()) X.uch(butun(hajm ? EL : 90), ms); };

  /* ---------- karta (ustki varaq) ---------- */
  function balandlik(q: HTMLElement[]): number { const d = h('div', { class: 'tel-tn bgolch' }, ...q); el.append(d); const b = d.scrollHeight; d.remove(); return Math.min(b + 24, Math.round(B() * .72)); }
  function och(q: HTMLElement[], yopildi: () => void, nom = 'karta'): number { const e = karta_; karta_ = null; e?.(); karta_ = yopildi; const b = balandlik(q); us.el.hidden = false; us.el.dataset.k = nom; el.classList.add('kartada'); us.qoy(q, [44, b], 1); return b; }
  function yopq(): void { const f = karta_; if (!f) return; karta_ = null; us.el.hidden = true; el.classList.remove('kartada'); vin.uz(); f(); }
  const toza = (): void => { if (!X) return; Object.assign(X.S, { tanl: -1, xira: 0, tur: null, tarm: 0, tarmK: null, chiroq: 0, zona: null }); X.chiz(); };
  function tanla(b: Bolim): void {
    if (!X || !K.M()) return; yopq(); const es = bol; bol = b; past.querySelectorAll('button').forEach(q => q.setAttribute('aria-current', String((q as HTMLElement).dataset.b === b))); toza(); pan.hidden = b === 'tur' || b === 'tek'; vr.el.hidden = !pan.hidden; el.classList.toggle('ekishda', b === 'ekish'); X.S.usti = null;
    if (b === 'ekish') { X.S.ekish = 1; if (!nish || K.ekilganmi(nish) || !M().dar.includes(nish)) nish = keyingi(); ekishP(); nishonga(700); } else if (es === 'ekish') { X.S.ekish = 0; X.S.nish = -1; }
    if (b === 'fasl') { faslP(); bosh(560); } else if (b === 'tur') { turP(); bosh(560); } else if (b === 'tek') { tekP(); bosh(560); }
  }
  function teg(q: Tegildi): void { if (!q) { yopq(); return; } if (q.t === 'dar') { tebran(5); if (bol === 'ekish' && !K.ekilganmi(q.d)) { nish = q.d; nishonga(420); ekishP(); } else karta(q.d); } else if (karta_) yopq(); }

  /* ---------- fasl va oʻsish ---------- */
  const b1 = h('b'), s1 = h('small'), joyi = h('div', { class: 'bgj' }), seg = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Tasma') }, ...([['oy', 'Fasl'], ['yil', 'Oʻsish']] as const).map(([k, t]) => h('button', { type: 'button', 'data-r': k, 'aria-pressed': String(k === rejim), onclick: () => { rejim = k; seg.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.r === k))); faslP(); } }, tr(t)))), bgs = h('div', { class: 'bgs' }, h('span', {}, b1, s1), seg);
  let toj: [unknown, number, number] = [null, -1, 0]; const tojda = (y: number): number => { if (toj[0] !== K.M() || toj[1] !== y) toj = [K.M(), y, tojUlush(M(), y) * 100]; return toj[2]; };
  const oyQoy = (v: number): void => { OY = v; X!.S.oy = v; X!.S.kun = kunRaqam(v); X!.chiz(); matn(); };
  function matn(): void { if (rejim === 'oy') { b1.textContent = sana(OY); s1.textContent = ahvol(M(), OY); } else { b1.textContent = YIL ? tf('${n}-yil', { n: YIL }) : tr('Ekilgan kuni'); s1.textContent = tf('Toj qoplami ${n} %', { n: fmt(tojda(YIL), YIL < 8 ? 1 : 0) }); } }
  function faslP(): void {
    pan.replaceChildren(bgs, joyi); if (rejim === 'oy') { tm ??= yilTasma({ M, qator: () => qatorlar(M()), v: OY, id: 'bgYil', nom: tr('Fasl'), bal: 44, ozgar: oyQoy }); tm.qoy(OY); joyi.replaceChildren(tm.el); }
    else joyi.replaceChildren(chizgich({ min: 0, max: 20, v: YIL, kat: 15, har: 5, id: 'yil', nom: tr('Ekilganidan keyingi yil'), birlik: '', ozgar: v => { YIL = v; X!.S.yil = v; X!.chiz(); matn(); } })); matn();
  }

  /* ---------- daraxt ---------- */
  let ozi: Tasma | null = null; const oziYil = (t: number, ozgar: (v: number) => void): HTMLElement => h('div', { class: 'bgtq' }, (ozi = yilTasma({ M, qator: () => [{ t, a: 1 }], v: OY, bal: 16, id: 'bgTurYil', nom: tr('Shu daraxtning yili'), ozgar: v => { oyQoy(v); tm?.qoy(v); ozgar(v); } })).el);
  const ekishdan = (): void => { if (bol === 'ekish') nishonga(420); else bosh(520); };
  function karta(t: Dar): void {
    const T = M().tur[t.t], S = X!.S, q = qomat(M, t, 132, 168), ek = bol === 'ekish'; toza(); S.tanl = t.i; S.xira = .55; S.usti = null; q.chiz(OY, YIL);
    const b = och([h('div', { class: 'bgk1' }, q.el, h('div', {}, h('h2', {}, T.n), h('p', { class: 'bgl' }, T.l), xossa(T))), oziYil(t.t, v => q.chiz(v, YIL)), h('div', { class: 'tel-amal' }, tugma(tr('Izoh'), () => izohYoz([t.x, t.y], T.n), { ik: IK.savol, id: 'bgIz' }), ek ? tugma(tr('Hali ekilmagan'), () => { K.ek(t, false); nish = t; yopq(); ekishP(); }, { id: 'bgEkmas' }) : T.g !== 'buta' ? tugma(tr('Almashtirish'), () => almashtir(t), { ik: IK.almash, id: 'bgAlmash' }) : null)], () => { toza(); if (bol === 'ekish') { S.usti = usti; } ekishdan(); }, 'daraxt');
    X!.uch({ cx: t.x, cy: t.y, k: chek(60 / t.cr, 6.4, 9), dx: 0, dy: (UST - b) / 2 + 30 }, 560); vin.bogla(() => { const g = osish(T, S.yil) * T.bal * .55; return [X!.s.X(t.x, t.y), X!.s.Y(t.x, t.y, g)]; }, () => [96, B() - us.bal()]);
  }
  function almashtir(t: Dar): void {
    const es = { t: t.t, cr: t.cr }, L = muqobil(M(), t), u = ulush(M()); let yangi: Tur | null = null, tugadi = false;
    const bir = (q: Tur): HTMLElement => { const b = h('button', { type: 'button', 'aria-pressed': 'false', 'data-tur': q.l, onclick: () => { yangi = q; R.forEach(x => x.setAttribute('aria-pressed', String(x === b))); qoy.disabled = false; t.t = q.i; t.cr = q.cr; tebran(6); yur(460, v => { t.g = v; X!.chiz(); }, () => { delete t.g; X!.chiz(); }); } }, kichik(M(), q.i, 72), h('b', {}, q.n), h('small', {}, u.sanoq[q.i] ? tf('hovlida ${n} ta', { n: u.sanoq[q.i] }) : tr('yangi tur'))); return b; };
    const qayt = (): void => { t.t = es.t; t.cr = es.cr; delete t.g; }, qoy = tugma(tr('Qoʻyish'), () => { if (!yangi) return; tugadi = true; qayt(); K.almashtir(t, yangi.i); tm?.boya(); toast(tf('${n} qoʻyildi', { n: yangi.n })); yopq(); }, { q: true, id: 'bgQoy' }), R = L.map(bir); qoy.disabled = true;
    och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Oʻrniga qaysi biri?'))), h('div', { class: 'chtp bgmq' }, ...R), h('div', { class: 'tel-amal' }, tugma(tr('Bekor qilish'), () => karta(t)), qoy)], () => { if (!tugadi) qayt(); toza(); ekishdan(); }, 'almash'); X!.S.tanl = t.i; X!.S.xira = .55; X!.chiz();
  }

  /* ---------- turlar ---------- */
  function turP(i = 1): void {
    const R = turlar(M()), ro = h('div', { class: 'bgr' }), ch = h('div', { class: 'chtp' }, ...SUZGICH.map(([k, t, f]) => h('button', { type: 'button', class: 'chcp', 'data-s': k, 'aria-pressed': String(k === suz), onclick: () => { suz = k; ch.querySelectorAll<HTMLElement>('.chcp').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === suz))); chiz(); } }, tr(t), h('small', {}, String(R.filter(r => f(r.T)).length)))));
    const chiz = (): void => { const f = SUZGICH.find(s => s[0] === suz)![2]; ro.replaceChildren(...R.filter(r => f(r.T)).map(r => turQator(M(), r, () => turOch(r)))); X!.S.tur = suz === 'ham' ? null : t => f(M().tur[t.t]); X!.chiz(); };
    vr.qoy([ch, ro], [44, .46, .88], i); chiz();
  }
  function turOch(r: { T: Tur; n: number }): void {
    const T = r.T, a = OY; och([h('div', { class: 'bgk1' }, kichik(M(), T.i, 92), h('div', {}, h('h2', {}, T.n), h('p', { class: 'bgl' }, T.l), xossa(T))), oziYil(T.i, () => undefined), h('p', { class: 'tel-nt' }, T.g === 'buta' ? tf('${n} ta guruh, boʻyi ${b} m gacha', { n: r.n, b: fmt(T.bal) }) : tf('${n} ta, boʻyi ${b} m gacha, toji ${c} m', { n: r.n, b: fmt(T.bal), c: fmt(T.cr) }))], () => { toza(); if (bol === 'tur') turP(); }, 'tur');
    toza(); X!.S.tur = t => t.t === T.i; X!.chiz(); if (T.f.length || T.a) { const o = eng(T); yur(900, v => { oyQoy(a + (o - a) * v); ozi?.qoy(OY); }, () => tm?.qoy(OY)); }
  }

  /* ---------- ekish ---------- */
  let EB: { t: Dar; B: Burchak[] } | null = null; const usti = olchovUsti(() => EB), ekp = h('div', { class: 'bge' });
  function keyingi(siz: Dar | null = null): Dar | null { const a = nish ?? { x: M().bb[0], y: M().bb[1] }; return M().dar.filter(t => t !== siz && !K.ekilganmi(t)).sort((p, r) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(r.x - a.x, r.y - a.y))[0] ?? null; }
  function nishonga(ms: number): void { const S = X!.S; if (!nish) { EB = null; S.nish = -1; S.usti = null; bosh(ms); return; } S.nish = nish.i; EB = { t: nish, B: bogla(M(), nish) }; S.usti = usti; X!.uch(X!.sig(chegara([...EB.B, nish], 4), [UST + 28, 40, PAST + (pan.offsetHeight || 190) + 26, 40], 90, 0), ms); }
  function ekishP(): void {
    const D = M().dar, n = K.nEkilgan(), t = nish, T = t && M().tur[t.t]; pan.replaceChildren(ekp); const U = D.length > 90 ? null : D;
    ekp.replaceChildren(h('div', { class: 'bgeq', role: 'progressbar', 'aria-valuemax': D.length, 'aria-valuenow': n, 'aria-label': tr('Ekilgan daraxtlar') }, ...(U ? U.map(q => h('i', { class: K.ekilganmi(q) ? 'bor' : q === t ? 'shu' : '' })) : [h('i', { class: 'bor', style: `flex:${n}` }), h('i', { style: `flex:${D.length - n}` })])),
      ...(t && T ? [h('div', { class: 'bgk2' }, kichik(M(), T.i, 58), h('div', {}, h('h2', {}, T.n), h('p', { class: 'tel-nt' }, tf('${a} ta ekildi, ${b} ta qoldi', { a: n, b: D.length - n }))), ib(IK.ong, tr('Keyingi chuqur'), () => { const k = keyingi(t); if (k) { nish = k; nishonga(520); ekishP(); } }, { id: 'bgKeyingi' })), h('div', { class: 'tel-amal' }, tugma(tr('Izoh'), () => izohYoz([t.x, t.y], T.n), { ik: IK.savol }), tugma(tr('Ekildi'), ekildi, { ik: IK.ok, q: true, id: 'bgEkildi' }))]
        : [h('div', { class: 'bgk2' }, h('div', {}, h('h2', {}, tr('Hammasi ekildi')), h('p', { class: 'tel-nt' }, tf('${n} daraxt va buta guruhi', { n: D.length }))))]));
  }
  function ekildi(): void { const t = nish; if (!t || K.ekilganmi(t)) return; tebran(18); const S = X!.S; S.osg[t.i] = .02; EB = null; S.nish = -1; K.ek(t, true); yur(620, v => { S.osg[t.i] = Math.max(.02, v); X?.chiz(); }, () => { delete S.osg[t.i]; if (bol !== 'ekish' || !K.M()) return; nish = keyingi(); nishonga(640); ekishP(); }); }

  /* ---------- tekshiruv ---------- */
  function sonlar(): void { const s = past.querySelector<HTMLElement>('[data-b=tek] .tel-son')!, n = K.kamchi().filter(k => !k.og).length; s.hidden = !n; s.textContent = String(n); }
  function tekP(i = 1): void { const L = K.kamchi(), Y = K.joyida(); vr.qoy([h('div', { class: 'tel-sr' }, h('h2', {}, L.length ? tf('${n} ta kamchilik', { n: L.length }) : tr('Kamchilik yoʻq'))), h('div', { class: 'bgr' }, ...L.map(k => kamQator(k, () => kamOch(k)))), Y.length ? h('div', { class: 'tel-guruh' }, tr('Joyida')) : null, h('div', { class: 'bgr' }, ...Y.map(joyQator))], [44, .46, .88], i); }
  function kamOch(k: Kam): void {
    const D = k.d ?? [], jamoa = !J.sabab() && J.odam().length > 0, m = D.length ? D[0] : null, bb = M().bb;
    const b = och(([h('div', { class: 'tel-sr' }, h('h2', {}, k.n), k.o.length <= 14 ? h('span', { class: 'tel-nt' }, k.o) : null), k.o.length > 14 ? h('p', { class: 'bgm' }, k.o) : null, k.m ? h('p', { class: 'bgm' }, k.m) : null, k.b ? h('p', { class: 'tel-nt' }, k.b) : null, h('div', { class: 'tel-amal' }, tugma(tr(jamoa ? 'Topshirish' : 'Izoh'), () => izohYoz(m ? [m.x, m.y] : [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], k.n), { ik: IK.savol }), k.tur !== undefined && m ? tugma(tr('Almashtirish'), () => almashtir(m), { q: true, id: 'bgAlmash' }) : k.net ? tugma(tr('Surib berish'), () => surish(k), { q: true, id: 'bgSur' }) : null)] as (HTMLElement | null)[]).filter((x): x is HTMLElement => !!x), () => { toza(); if (bol === 'tek') tekP(); bosh(520); }, 'kamchilik');
    toza(); kamKorsat(X!, k); X!.uch(X!.sig(D.length ? chegara(D) : bb, [UST + 14, 14, b + 14, 14], 90, 0), 640);
  }
  function surish(k: Kam): void {
    const Q = (k.d ?? []).map(t => ({ t, a: [t.x, t.y] as const, b: yaqinJoy(M(), t) })), ok = Q.filter(j => j.b); if (!ok.length) { toast(tr('5 m ichida mos joy topilmadi')); return; } yopq();
    yur(700, v => { for (const j of ok) { j.t.x = j.a[0] + (j.b![0] - j.a[0]) * v; j.t.y = j.a[1] + (j.b![1] - j.a[1]) * v; } X!.chiz(); }, () => { for (const j of ok) { j.t.x = j.a[0]; j.t.y = j.a[1]; } K.sur(ok.map(j => ({ t: j.t, x: j.b![0], y: j.b![1] }))); toast(Q.length > ok.length ? tf('${n} daraxt surildi, ${m} tasiga joy yoʻq', { n: ok.length, m: Q.length - ok.length }) : tf('${n} daraxt surildi', { n: ok.length })); });
  }

  /* ---------- izohlar ---------- */
  function pinlar(): void { if (!X) return; N.forEach(f => f()); N = J.ochiq().map(q => X!.nishon({ x: q.x, y: q.y, el: izohNishon(q, () => izohOch(q)) })); }
  function izohOch(q: HIzoh): void { const yangi = (yop: boolean): void => { if (yop) { yopq(); return; } const y = J.hammasi().find(z => z.c.cid === q.c.cid); if (y) izohOch(y); }, b = och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Izoh'))), ...izohOqim(J, q, yangi)], () => ekishdan(), 'izoh'); X!.uch({ cx: q.x, cy: q.y, k: Math.max(X!.S.k, 7), dx: 0, dy: (UST - b) / 2 + 20 }, 460); }
  function izohYoz(g: [number, number], nom = ''): void { const b = och(izohForma(J, g, nom ? tf('${n} haqida', { n: nom }) : tr('Shu joy haqida'), () => yopq()), () => ekishdan(), 'yozish'); X!.uch({ cx: g[0], cy: g[1], dx: 0, dy: (UST - b) / 2 + 20 }, 420); }
  function menyu(): void {
    const q = (t: string, ik: string, id: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t))), I = J.hammasi();
    O.och([K.M() ? q(tr('Rejani rasm qilib ulashish'), IK.ulash, 'bgRasm', () => void rejaUlash(el, H.site()?.name ?? '')) : null, K.M() ? q(I.length ? tf('Izohlar: ${n}', { n: I.filter(z => !z.c.resolved).length }) : tr('Izohlar'), IK.savol, 'bgIzohlar', () => izohRoy()) : null, q(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'bgMavzu', () => toggleTheme()), q(tr('Toʻliq koʻrinish'), IK.ekran, 'bgToliq', () => H.toliqKor())]);
  }
  function izohRoy(): void { const I = J.hammasi(); O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Izohlar'))), ...(J.sabab() ? [J.tosiq()] : I.length ? I.map(q => h('button', { type: 'button', class: `tel-qt${q.c.resolved ? ' hal' : ''}`, onclick: () => { O.yop(); izohOch(q); } }, h('span', { class: 'm' }, h('b', {}, q.c.body)), q.c.resolved ? svgIcon(IK.ok) : null)) : [h('p', { class: 'tel-nt' }, tr('Hali izoh yoʻq. Rejani bosib turing.'))])]); }

  /* ---------- holat ---------- */
  function kutQur(): void {
    const s = K.holat(); kut.hidden = s === 'tayyor'; el.classList.toggle('kutda', !kut.hidden); if (kut.hidden) return;
    if (s === 'kut') { const m = H.band() || tr('Yuklanmoqda…'), e = kut.querySelector('.kb-yoz span'); if (e) e.textContent = m; else kut.replaceChildren(kutYoz(m)); return; }
    if (s === 'xato') { kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, H.xato()), tugma(tr('Qayta urinish'), () => H.qayta(), { q: true, id: 'bgQaytaYukla' }))); return; }
    const L = H.hovlilar(); kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr(L.length ? 'Hovlini tanlang' : 'Hovli tanlanmagan. Loyihani ochib, Bogʻshunosga oʻting.')), ...(L.length ? hovliTanlov(K, () => undefined) : [tugma(tr('Loyihalarim'), () => H.chiqish(), { q: true, id: 'bgLoyiha' })])));
  }
  /** yil tasmasi parda ochilgach yuradi, aks holda harakat koʻrinmay qoladi */
  function kirish(n: number): void { if (parda() && n < 60) { window.setTimeout(() => kirish(n + 1), 80); return; } window.setTimeout(() => { if (bol === 'fasl' && rejim === 'oy') tm?.bor(3.45, 1900); }, 250); }
  function boshla(): void {
    if (boshlandi) return; boshlandi = true; X = xarita(sah, { model: () => K.M(), ekilgan: t => K.ekilganmi(t), boshla: x => { X = x; faslP(); Object.assign(x.S, butun(EL)); Object.assign(x.S, { oy: sokin() ? OY : .4, yil: YIL, kun: kunRaqam(OY) }); pinlar(); if (!sokin()) { tm?.qoy(.4); kirish(0); } }, teg, uzun: g => { tebran(12); izohYoz(g); }, ikki: () => bosh(420), chizildi: () => vin.chiz() });
  }
  let oxirgi: unknown = null; function yangila(): void {
    const m = K.M(); nm.textContent = H.site()?.name ?? tr('Bogʻshunos'); nk.textContent = m ? tf('${a} ga, ${n} daraxt', { a: fmt(H.V()?.[H.tanlangan()]?.m.area ? H.V()![H.tanlangan()].m.area / 1e4 : maydon(m.site) / 1e4, 2), n: m.dar.filter(t => m.tur[t.t].g !== 'buta').length }) : ''; orqa.hidden = !K.qaytsa(); hb.hidden = !m; kutQur(); if (!m) return; if (!boshlandi) boshla(); sonlar(); if (m === oxirgi || !X) return;
    const yangiHovli = oxirgi && (oxirgi as typeof m).site.join() !== m.site.join(); oxirgi = m; if (nish) { const e = nish; nish = m.dar.find(t => Math.hypot(t.x - e.x, t.y - e.y) < .3) ?? null; } tm?.boya(); if (karta_ && us.el.dataset.k !== 'yozish') yopq(); if (yangiHovli) { nish = null; tanla('fasl'); } else if (bol === 'fasl') matn(); else if (bol === 'tur') turP(); else if (bol === 'tek') tekP(); else { nish ??= keyingi(); ekishP(); nishonga(1); } pinlar(); X.chiz();
  }
  const uz = K.tingla(yangila), uzT = onTheme(() => window.setTimeout(() => { tm?.boya(); if (bol === 'tur') turP(); }, 0)), ro = new ResizeObserver(() => { if (!X || !K.M() || karta_) return; if (bol === 'ekish') nishonga(1); else bosh(1); }); ro.observe(el);
  past.querySelector('button')!.setAttribute('aria-current', 'true'); hbQur(); yangila();
  return { yangila: () => K.yangila(), dispose: () => { uz(); uzT?.(); ro.disconnect(); X?.dispose(); J.dispose(); K.dispose(); vr.dispose(); us.dispose(); el.remove(); } };
}
const maydon = (r: number[]): number => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(s) / 2; };
export type { Varaq };
