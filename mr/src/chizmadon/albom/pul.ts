/**
 * Albom (TIA) sahifasi «Pul oqimi va navbatlar» — jonli loyiha hisobidan (17.12, albom kanvasi R12Pul dan; egasi 16:10:
 * «iqtisodiyot qismida ranglar juda koʻp» → bitta tus). Tepada har navbat oxiridagi holat aksonometriyasi (oʻsha yillar ustida),
 * ostida yillik pul oqimi: tushum tepaga (toʻq koʻk), xarajat pastga (och koʻk), ustunda navbat raqami, hudud ishlari shtrix;
 * jamgʻarma chizigʻi va eskrou bilan jamgʻarma (uzuq). Raqamlar chizma ustida tirsakli chiqarma bilan; pastda uchta klassik jadval.
 * Hisob — Lab `cashflow()` (core/cashflow.ts) ning oʻzi; bu yerda faqat yillik summalar navbatlarga qayta boʻlinadi va tekshiriladi.
 */
import type { Estimate } from '../../core/cost';
import type { Feas } from '../../core/feas';
import type { Flow } from '../../core/cashflow';
import type { StageSum } from '../../core/stagesheet';
import { stageAxo, type AxoIn } from './axo';
import { INK, MUT, PAPER, GRID, G4, TUSH, XARA, PW, PH, n2, num, tx, tw, para, ktable, notes, lead, niceStep, hit, lineBoxes, wrap, type Box } from './uslub';

type Tr = (s: string) => string;
const tf = (s: string, v: Record<string, string | number>) => s.replace(/\$\{(\w+)\}/g, (_m, k: string) => String(v[k]));
const SITE = new Set(['kochirish', 'kocha', 'obod', 'yer', 'tarmoq']);

export interface FlowParts { rv: Record<string, number>[]; cs: Record<string, number>[] }
/**
 * Yillik tushum va xarajatni navbatlarga boʻlish — `cashflow()` bilan aynan bir xil qoida: hudud ishlari (koʻchirish, koʻchalar, obodonlashtirish,
 * yer ishlari, tarmoqlar) 1-navbat qurilish yillarida, bino qurilishi navbat ulushi / qurilish yillari, tushum ulush / sotuv yillari (eskrou — topshirish yili),
 * sotuv xarajati va QQS tushumga mutanosib, yer toʻlovi 1-yilda, foiz — alohida. Yigʻindi yillik summalarga teng boʻlmasa — null (grafik boʻlinmagan ustun bilan).
 */
export function flowParts(e: Estimate, f: Feas, fl: Flow): FlowParts | null {
  const inv = e.lines.filter(l => l.payer === 'investor' && l.sum), raw = inv.reduce((t, l) => t + l.sum!.mid, 0), k = raw > 0 ? e.investor.mid / raw : 1;
  const site = inv.filter(l => SITE.has(l.sec)).reduce((t, l) => t + l.sum!.mid, 0) * k, bld = e.investor.mid - site;
  const N = fl.years.length, rv: Record<string, number>[] = Array.from({ length: N }, () => ({})), cs: Record<string, number>[] = Array.from({ length: N }, () => ({}));
  const add = (o: Record<string, number>, key: string | number, v: number) => { if (v) o[key] = (o[key] ?? 0) + v; };
  const st0 = fl.stages[0]; if (!st0) return null;
  for (let y = 0; y < fl.build; y++) if (cs[st0.start + y]) add(cs[st0.start + y], 'h', site / fl.build);
  if (f.land) add(cs[0], 'h', f.land);
  const sp = f.sales && f.T.mid > 0 ? f.sales.mid / f.T.mid : 0, vr = f.vat?.on && f.T.mid > 0 ? f.vat.sum.mid / f.T.mid : 0;
  for (const g of fl.stages) {
    for (let y = 0; y < fl.build; y++) if (cs[g.start + y]) add(cs[g.start + y], g.st, bld * g.share / fl.build);
    const R = f.T.mid * g.share;
    if (fl.escrow) { if (rv[g.start + fl.build - 1]) add(rv[g.start + fl.build - 1], g.st, R); }
    else for (let y = 0; y < fl.sell; y++) if (rv[g.start + y]) add(rv[g.start + y], g.st, R / fl.sell);
  }
  for (let i = 0; i < N; i++) {
    for (const [g, v] of Object.entries(rv[i])) add(cs[i], g, v * (sp + vr));
    add(cs[i], 'i', fl.years[i].interest);
    const sr = Object.values(rv[i]).reduce((t, v) => t + v, 0), sc = Object.values(cs[i]).reduce((t, v) => t + v, 0), y = fl.years[i];
    const tol = 1e-6 * Math.max(1, Math.abs(y.rev) + Math.abs(y.cost)) + 1;
    if (Math.abs(sr - y.rev) > tol || Math.abs(sc - (y.cost + y.interest)) > tol) return null;
  }
  return { rv, cs };
}

export interface PulIn { e: Estimate; f: Feas; fl: Flow; fe: Flow | null; sums: StageSum[]; axo: AxoIn | null; socStage?: number | null }

/** «Pul oqimi va navbatlar» — sahifa mazmuni (PW × PH), sarlavha va poyi Chizmadon shablonidan */
export function pulPage(P: PulIn, tr: Tr, id = 'pq'): string {
  const { f, fl } = P, cur = f.cur, U = (v: number) => (cur ? v / cur / 1e6 : v / 1e9), unit = tr(cur ? 'mln $' : 'mlrd soʻm');
  const fe = P.fe && !fl.escrow ? P.fe : null;
  // grafik yillari: oxirgi boʻsh yillar kesiladi
  let NY = fl.years.length; while (NY > 1 && !fl.years[NY - 1].rev && !fl.years[NY - 1].cost && !(fe?.years[NY - 1]?.rev || fe?.years[NY - 1]?.cost)) NY--;
  const parts = flowParts(P.e, f, fl), o: string[] = [];
  const LX = 44, CW = PW, yw = (CW - LX) / NY, X = (i: number) => LX + i * yw;
  const stages = fl.stages, sums = new Map(P.sums.map(s => [s.st, s])), nSt = stages.length;
  const aligned = nSt > 1 && fl.step >= 1 && stages.every((g, i) => g.start === i * fl.step);
  const colW = (i: number) => (nSt === 1 ? Math.min(NY, Math.max(fl.build, 2)) : aligned ? Math.min(fl.step, NY - stages[i].start) : NY / nSt) * yw;
  const colX = (i: number) => (nSt === 1 || aligned ? X(stages[i].start) : X(0) + i * (NY / nSt) * yw);

  /* --- matn: lead va izoh --- */
  const y0 = (g: { start: number }) => g.start + 1;
  const ld = nSt > 1
    ? tf(tr('Mavze ${n} navbatda quriladi, har biri ${b} yilda.'), { n: nSt, b: fl.build }) + ' ' + (fl.escrow ? tr('Eskrou tartibida navbat puli uy topshirilgach keladi, shuning uchun har navbat quruvchining oʻz mablagʻi bilan quriladi.')
      : tf(tr('Navbat sotuvi qurilish bilan birga ochiladi va ${s} yil davom etadi'), { s: fl.sell }) + (fl.step > 0 && fl.step < fl.sell ? tr(', shuning uchun keyingi navbat oldingisining sotuvidan qisman moliyalanadi.') : '.'))
    : tf(tr('Mavze bitta navbatda ${b} yilda quriladi; sotuv qurilish bilan birga ochiladi va ${s} yil davom etadi.'), { b: fl.build, s: fl.sell });
  const LP = para(0, 0, 600, ld, { fs: 12, lh: 18 }); o.push(LP.svg);
  // tartib: lead balandligiga qarab (2 qator — 52, 3 qator — 64); grafik va jadvallar sahifaga sigʻadi
  const AY = Math.max(52, LP.h + 12), AXT = AY + 20, AXH = 140 - (AY - 52), LBY = AXT + AXH + 12, CY = LBY + 44, CH = 222, TY = CY + CH + 20;
  const cap = tr('Aksonometriya: navbat oxiridagi holat. Toʻq: shu navbat binolari, och: oldin qurilgani, shtrix: keyingi navbatlar izi.') + (P.socStage ? ' ' + tf(tr('Bogʻcha ${n}-navbatda.'), { n: P.socStage }) : '');
  o.push(para(PW - 330, 2, 330, cap, { fs: 9.5, lh: 13, c: MUT, a: 'end' }).svg);

  /* --- navbatlar aksonometriyasi --- */
  const lines: string[] = [];
  if (P.axo && P.axo.blds.length) {
    stages.forEach((g, i) => {
      const cx = colX(i), cw = colW(i), s = sums.get(g.st), hd = nSt > 1 ? tf(tr('${n}-navbat'), { n: g.st }) : tr('Mavze');
      const sub = tf(tr('qurilish ${a}–${b}-yil, sotuv ${c}–${d}-yil'), { a: y0(g), b: y0(g) + fl.build - 1, c: y0(g) + (fl.escrow ? fl.build - 1 : 0), d: y0(g) + (fl.escrow ? fl.build - 1 : fl.sell - 1) });
      // sarlavha katakka sigʻmasa — qisqa (faqat qurilish yillari), u ham sigʻmasa — faqat navbat
      const sub2 = tf(tr('${a}–${b}-yil'), { a: y0(g), b: y0(g) + fl.build - 1 }), room = cw - 22 - tw(hd, 11, 600);
      const sb = tw(sub, 10) <= room ? sub : tw(sub2, 10) <= room ? sub2 : '';
      o.push(tx(cx + 8, AY + 11, hd, { fs: 11, w: 600 }) + (sb ? tx(cx + 14 + tw(hd, 11, 600), AY + 11, sb, { fs: 10, c: MUT }) : ''));
      const A = stageAxo(P.axo!, g.st, cw - 16, AXH, `${id}a${i}`);
      o.push(`<g transform="translate(${n2(cx + 8)} ${n2(AXT + (AXH - A.h) / 2)})">${A.svg}</g>`);
      if (s) {
        const l1 = tf(tr('${b} bino, ${x} xonadon'), { b: s.n, x: num(s.apts) }), l2 = tf(tr('${g} ming m² qavatlar maydoni'), { g: num(s.gfa / 1000, 1) });
        // 22.12: izoh modelning ostida turadi — chiqarma chiziq kerak emas (chiziq yozuv ustidan oʻtib qolardi)
        lines.push(tx(cx + 8, LBY, l1, { fs: 10, w: 500 }) + tx(cx + 8, LBY + 13, l2, { fs: 9, c: MUT }));
      }
    });
    // navbatlardan keyingi yillar: toʻliq holat
    const last = stages[nSt - 1], endX = colX(nSt - 1) + colW(nSt - 1);
    if (CW - endX >= Math.max(yw * 0.9, 150) && nSt > 0) {
      const tot = P.sums.reduce((t, s) => ({ n: t.n + s.n, a: t.a + s.apts, g: t.g + s.gfa }), { n: 0, a: 0, g: 0 });
      o.push(tx(endX + 8, AY + 11, tf(tr('${n}-yil'), { n: NY }), { fs: 11, w: 600 }) + tx(endX + 14 + tw(tf(tr('${n}-yil'), { n: NY }), 11, 600), AY + 11, tr('oxirgi sotuv'), { fs: 10, c: MUT }));
      o.push(para(endX + 8, AXT + 4, CW - endX - 8, tf(tr('Mavze toʻliq: ${b} bino, ${x} xonadon, ${g} ming m² qavatlar maydoni.'), { b: tot.n, x: num(tot.a), g: num(tot.g / 1000, 1) }), { fs: 10, lh: 14 }).svg);
      void last;
    }
    if (aligned) for (let i = 0; i <= nSt; i++) { const xx = i < nSt ? colX(i) : colX(nSt - 1) + colW(nSt - 1); if (xx < CW - 1) lines.unshift(`<line x1="${n2(xx)}" y1="${AY - 6}" x2="${n2(xx)}" y2="${n2(CY + CH - 18)}" stroke="#e3e3de" stroke-width=".6"/>`); }
  }

  /* --- grafik --- */
  const ys = fl.years.slice(0, NY), ye = fe ? fe.years.slice(0, NY) : [];
  const rvT = ys.map(y => U(y.rev)), csT = ys.map(y => U(y.cost + y.interest)), cum = ys.map(y => U(y.cum)), cue = ye.map(y => U(y.cum));
  const top = CY + 8, B = CY + CH - 18, Hp = B - top, lMax = Math.max(0, ...cum, ...cue), lMin = Math.min(0, ...cum, ...cue);
  const dHi = Math.max(lMax, ...rvT), dLo = Math.min(lMin, ...csT.map(v => -v));
  // oʻq chegaralari: ustun va chiziqlar sigʻadi, jamgʻarma nuqtalari ostida ≥ 44 px va ustida ≥ 42 px chiqarma yozuvi uchun joy (piksel shartidan, takror)
  let hi = dHi, lo = dLo, k = Hp / Math.max(1e-9, dHi - dLo) * 0.8;
  for (let it = 0; it < 30; it++) { hi = Math.max(dHi + 6 / k, lMax + 42 / k); lo = Math.min(dLo - 6 / k, lMin - 44 / k); k = Hp / (hi - lo); }
  const step = niceStep(hi - lo, 5), Y = (v: number) => top + (hi - v) * k;
  const g: string[] = [];
  g.push(`<defs><pattern id="${id}H" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#fff"/><path d="M0 0V4" stroke="${G4}" stroke-width=".8"/></pattern></defs>`);
  // toʻr chiziqlari noldan ikki tomonga (oʻq chegarasi yarim qadamda boʻlishi mumkin)
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
    if (Math.abs(v) > 1e-9) g.push(`<line x1="${n2(LX)}" y1="${n2(Y(v))}" x2="${n2(CW)}" y2="${n2(Y(v))}" stroke="${GRID}" stroke-width=".5"/>`);
    g.push(tx(LX - 6, Y(v) + 3, num(v, step < 1 ? 1 : 0), { fs: 8, c: MUT, a: 'end' }));
  }
  for (let i = 0; i < NY; i++) g.push(tx(X(i) + yw / 2, CY + CH - 4, tf(tr('${n}-yil'), { n: i + 1 }), { fs: 9, c: MUT, a: 'middle' }));
  const pts: [number, number][] = [[X(0), Y(0)], ...cum.map((v, i) => [X(i + 1), Y(v)] as [number, number])];
  const pe: [number, number][] = fe ? [[X(0), Y(0)], ...cue.map((v, i) => [X(i + 1), Y(v)] as [number, number])] : [];
  const lineB = [...lineBoxes(pts, 3), ...lineBoxes(pe, 2.5)], barB: Box[] = [];
  const bw = Math.min(44, yw * 0.42), nm: Record<string, string> = { h: tr(f.land ? 'hudud ishlari va yer' : 'hudud ishlari'), i: tr('foiz') };
  for (let i = 0; i < NY; i++) {
    const cx = X(i) + yw / 2;
    const sides: [Record<string, number>, number][] = parts ? [[parts.rv[i], 1], [parts.cs[i], -1]] : [[{ t: fl.years[i].rev }, 1], [{ t: fl.years[i].cost + fl.years[i].interest }, -1]];
    for (const [pp, sg] of sides) {
      let v0 = 0;
      const keys = [...stages.map(s => String(s.st)), 'h', 'i', 't'];
      for (const key of keys) {
        const v = U(pp[key] ?? 0); if (v <= 0) continue;
        const [ya, yb] = [Y(sg * v0), Y(sg * (v0 + v))].sort((a, b) => a - b);
        const fill = key === 'h' ? `url(#${id}H)` : key === 'i' ? G4 : sg > 0 ? TUSH : XARA;
        const what = key === 'h' || key === 'i' ? nm[key] : key === 't' ? '' : tf(tr('${n}-navbat'), { n: key });
        g.push(`<rect x="${n2(cx - bw / 2)}" y="${n2(ya)}" width="${n2(bw)}" height="${n2(Math.max(0.3, yb - ya))}" fill="${fill}" stroke="${PAPER}" stroke-width="1"><title>${tf(tr('${n}-yil'), { n: i + 1 })}${what ? ', ' + what : ''}: ${sg > 0 ? tr('tushum') : tr('xarajat')} ${num(v, 1)} ${unit}</title></rect>`);
        barB.push({ x0: cx - bw / 2, y0: ya, x1: cx + bw / 2, y1: yb });
        const my = (ya + yb) / 2;
        if (nSt > 1 && key !== 'h' && key !== 'i' && key !== 't' && yb - ya >= 13 && !lineB.some(b => hit(b, { x0: cx - 4, y0: my - 5, x1: cx + 4, y1: my + 5 }, 3)))
          g.push(tx(cx, my + 3, key, { fs: 8, w: 600, c: sg > 0 ? '#ffffff' : TUSH, a: 'middle' }));
        v0 += v;
      }
    }
  }
  g.push(`<line x1="${n2(LX)}" y1="${n2(Y(0))}" x2="${n2(CW)}" y2="${n2(Y(0))}" stroke="${INK}" stroke-width=".8"/>`);
  const dd = (p: [number, number][]) => 'M' + p.map(q => `${n2(q[0])} ${n2(q[1])}`).join(' L');
  if (fe) g.push(`<path d="${dd(pe)}" fill="none" stroke="${PAPER}" stroke-width="2.6" stroke-linejoin="round"/><path d="${dd(pe)}" fill="none" stroke="${G4}" stroke-width=".9" stroke-dasharray="4 2.5" stroke-linejoin="round"/>`);
  g.push(`<path d="${dd(pts)}" fill="none" stroke="${PAPER}" stroke-width="3.8" stroke-linejoin="round"/><path d="${dd(pts)}" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>`);
  for (const [a, b] of pts.slice(1)) g.push(`<circle cx="${n2(a)}" cy="${n2(b)}" r="2.6" fill="${INK}" stroke="${PAPER}" stroke-width="1.3"/>`);

  /* --- chiqarmalar: eng boʻsh joyga (ustun, chiziq va boshqa yozuvlar bilan toʻqnashmasin) --- */
  const placed: Box[] = [];
  const joy = (ax: number, ay: number, l1: string, l2: string, pref: 'up' | 'down') => {
    const w = Math.max(tw(l1, 10, 500), tw(l2, 9)) + 4, hh = l2 ? 26 : 14;
    const dys = pref === 'down' ? [34, 50, 22, 66, 82, 100, -26, -34, -50, -66] : [-26, -34, -42, -50, -58, -66, -74, -82, 22, 34, 50, 66];
    let best: { s: number; tx0: number; ty0: number; a: 'start' | 'end'; bx: Box } | null = null;
    for (const dy of dys) for (const a of (['start', 'end'] as const)) for (const dx of [10, 30, 60]) {
      const tx0 = a === 'start' ? ax + dx : ax - dx, ty0 = ay + dy, bx: Box = { x0: a === 'start' ? tx0 - 2 : tx0 - w, y0: ty0 - 11, x1: a === 'start' ? tx0 + w : tx0 + 2, y1: ty0 - 11 + hh + 2 };
      let s = 0;
      if (bx.x0 < LX + 2 || bx.x1 > CW || bx.y0 < CY - 2 || bx.y1 > B) s += 1000;
      s += barB.filter(b => hit(b, bx, 2)).length * 50 + lineB.filter(b => hit(b, bx, 1)).length * 4 + placed.filter(b => hit(b, bx, 4)).length * 100 + Math.abs(dy) / 40 + dx / 50;
      if (!best || s < best.s) best = { s, tx0, ty0, a, bx };
    }
    return { ...best!, l1, l2 };
  };
  const annot = (ax: number, ay: number, l1: string, l2: string, pref: 'up' | 'down') => {
    let b = joy(ax, ay, l1, l2, pref);
    // bir qatorli uzun yozuv ustunga tushsa — ikki qatorga boʻlib, torroq joyga qoʻyiladi
    if (b.s >= 50 && !l2) { const q = wrap(l1, tw(l1, 10, 500) * 0.6, 10, 500); if (q.length === 2) { const c = joy(ax, ay, q[0], q[1], pref); if (c.s < b.s) b = c; } }
    placed.push(b.bx);
    return lead(ax, ay + (b.ty0 > ay ? 3 : -3), b.tx0, b.ty0, b.l1, b.l2, b.a);
  };
  const ann: string[] = [];
  if (fl.peak > 0 && fl.peakYear > 0) { const [a, b] = pts[Math.min(fl.peakYear, NY)]; ann.push(annot(a, b, tf(tr('−${v} ${u}: eng katta ehtiyoj'), { v: num(U(fl.peak), 1), u: unit.split(' ')[0] }), tf(tr('${n}-yil oxiri, hozirgi tartib'), { n: fl.peakYear }), 'down')); }
  if (fe && fe.peak > 0 && fe.peakYear > 0 && fe.peakYear <= NY) { const [a, b] = pe[fe.peakYear]; ann.push(annot(a, b, tf(tr('−${v} ${u} eskrou bilan¹'), { v: num(U(fe.peak), 1), u: unit.split(' ')[0] }), tf(tr('${n}-yil oxiri: navbat puli uy topshirilgach keladi'), { n: fe.peakYear }), 'down')); }
  if (fl.payback != null && fl.payback > 0 && fl.payback < NY && fl.peak > 0) { const [a, b] = pts[fl.payback]; ann.push(annot(a, b, tf(tr('${n}-yil oxirida jamgʻarma musbat'), { n: fl.payback }), '', 'up')); }
  { const [a, b] = pts[pts.length - 1], v = U(fl.profit); ann.push(annot(a, b, (v >= 0 ? '+' : '') + num(v, 1) + ' ' + unit.split(' ')[0], tr(f.land ? 'foyda, yer toʻlovidan keyin' : 'foyda, yer toʻlovisiz'), v >= 0 ? 'up' : 'down')); }
  g.push(...ann);

  /* --- grafik sarlavhasi va shartli belgilar --- */
  const ht = tf(tr('Yillik pul oqimi, ${u}'), { u: unit });
  let lx = tw(ht, 11, 600) + 10, lg = tx(0, CY - 8, ht, { fs: 11, w: 600 }) + tx(lx, CY - 8, tr('Lab hisobi.'), { fs: 10, c: MUT });
  lx += tw(tr('Lab hisobi.'), 10) + 18;
  const item = (sw: string, label: string) => { lg += `<g transform="translate(${n2(lx)} ${n2(CY - 17)})">${sw}</g>` + tx(lx + 15, CY - 8, label, { fs: 10 }); lx += 15 + tw(label, 10) + 14; };
  item(`<rect width="10" height="10" fill="${TUSH}"/>`, tr('tushum'));
  item(`<rect width="10" height="10" fill="${XARA}"/>`, tr('xarajat'));
  item(`<rect width="10" height="10" fill="url(#${id}H)" stroke="${G4}" stroke-width=".4"/>`, nm.h);
  item(`<line x1="0" y1="5" x2="12" y2="5" stroke="${INK}" stroke-width="1.7"/>`, tr('jamgʻarma'));
  if (fe) item(`<line x1="0" y1="5" x2="12" y2="5" stroke="${G4}" stroke-width=".9" stroke-dasharray="4 2.5"/>`, tr('eskrou bilan'));
  if (nSt > 1) lg += tx(CW, CY - 8, tr('Ustundagi raqam: navbat.'), { fs: 10, c: MUT, a: 'end' });

  /* --- jadvallar --- */
  const tw3 = 300, gap = (PW - 3 * tw3) / 2, bn = (v: number) => num(U(v), 1);
  const rA: (string | number | undefined)[][] = [[tr('Tushum'), unit, bn(f.T.mid)], [tr('Xarajat, sotuv bilan'), unit, bn(f.X.mid)]];
  if (f.vat?.on && f.vat.sum.mid > 0) rA.push([tr('QQS'), unit, bn(f.vat.sum.mid)]);
  if (f.F && f.land) rA.push([tr('Yer toʻlovi'), unit, bn(f.land)], [tr('Foyda, yer toʻlovidan keyin'), unit, bn(f.F.mid)]);
  else rA.push([tr('Foyda, yer toʻlovisiz'), unit, bn(f.F0.mid)]);
  if (f.mRev != null) rA.push([tr('Tushumdan rentabellik'), '%', num(f.mRev * 100, 1)]);
  const nts: string[] = [];
  const rB: (string | number | undefined)[][] = [[tf(tr('Eng katta ehtiyoj, ${n}-yil'), { n: fl.peakYear }), unit, bn(fl.peak)]];
  if (fe) { nts.push(tr('Ulushli qurilish qonuni loyihasi: xaridor puli uy topshirilguncha bankda turadi, quruvchi navbatni oʻz mablagʻi bilan quradi.')); rB.push([tf(tr('Eskrou bilan, ${n}-yil'), { n: fe.peakYear }), unit, bn(fe.peak), nts.length]); }
  rB.push([tr('Xarajat qoplanadi'), tr('yil oxiri'), fl.payback != null ? String(fl.payback) : tr('qoplanmaydi')]);
  if (fe) rB.push([tr('Eskrou bilan qoplanadi'), tr('yil oxiri'), fe.payback != null ? String(fe.payback) : tr('qoplanmaydi')]);
  if (fl.debt > 0) rB.push([tf(tr('Foiz, qarz ${d} %'), { d: num(fl.debt) }), unit, fl.rate != null ? bn(fl.interest) : tr('stavka yoʻq')]);
  else { nts.push(tr('Hisob qarzsiz. Qarz olinsa, foiz ehtiyojni oshiradi.')); rB.push([tr('Qarz va foiz'), unit, '0', nts.length]); }
  const rC: (string | number | undefined)[][] = [[tr('Navbat qurilishi'), tr('yil'), fl.build]];
  if (nSt > 1) rC.push([tr('Navbatlar oraligʻi'), tr('yil'), fl.step]);
  rC.push([tr('Navbat sotuvi'), tr('yil'), fl.escrow ? tr('eskrou') : fl.sell], [tr('Sotuv xarajati'), tr('% tushum'), f.sales ? num(f.salesPct, f.salesPct % 1 ? 1 : 0) : '0']);
  if (!f.land) { nts.push(tr('Foyda yer toʻlovidan oldin; yer narxi maʼlum boʻlgach ayiriladi.')); rC.push([tr('Yer toʻlovi'), '', tr('kiritilmagan'), nts.length]); }
  const TA = ktable(0, TY, tw3, tr('Moliyaviy natija'), rA), TB = ktable(tw3 + gap, TY, tw3, tr('Mablagʻ ehtiyoji'), rB), TC = ktable(2 * (tw3 + gap), TY, tw3, tr('Taxminlar'), rC);
  const th = Math.max(TA.h, TB.h, TC.h), N = notes(0, TY + th + 8, PW, nts);

  return `<g font-family="Archivo, Arial, sans-serif">${lines.join('')}${o.join('')}${lg}${g.join('')}${TA.svg}${TB.svg}${TC.svg}${N.svg}</g>`;
}
export const PUL_H = PH;
