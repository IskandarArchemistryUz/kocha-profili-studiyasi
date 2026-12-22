import { describe, it, expect, beforeAll } from 'vitest';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import { etalon, hovli, halqaHalqa, nuqtaHalqa, yuza, type Hovli } from './bog_lib';
import { applyEdits, applyTreeEdits, type Edit } from '../../src/bogshunos/edits';
import { blockRing, bldNeed, ELEM, type Block } from '../../src/bogshunos/dastur';
import { plant } from '../../src/bogshunos/planting';
import { qc } from '../../src/bogshunos/nazorat';
import { mpolyGap, mpolyDist } from '../../src/bogshunos/masofa';
import { distLine } from '../../src/bogshunos/grid';
import { HOSTS, paveOf } from '../../src/bogshunos/pave';
import { ZONE_HARD } from '../../src/bogshunos/catalog';
import { landscape } from '../../src/core/landscape';
import { frame } from '../../src/core/geo';
import type { MPoly, XY } from '../../src/bogshunos/types';

/** 22.12.2026 (egasi: «Hovlidagi besh xato»): yongʻin yoʻlagi shakli, binogacha masofa, devor va eshik oldidagi ekish */
let D2: Hovli, D4: Hovli, M1: Hovli, M2: Hovli;   // Yangi Toshkent D-2 va D-4, Mirzo Ulugʻbek D-1 va D-2
beforeAll(async () => { const yt = etalon('etalon-yt'), mu = etalon('etalon-mu'); D2 = await hovli(yt, 'hovli:1'); D4 = await hovli(yt, 'hovli:3'); M1 = await hovli(mu, 'hovli:0'); M2 = await hovli(mu, 'hovli:1'); }, 120_000);
const V3 = ['A', 'B', 'C'] as const;
const cl = (mp: MPoly) => mp.map(pg => pg.map(r => [...r, r[0]])) as unknown as MultiPolygon;
const ustma = (a: MPoly, b: MPoly) => (a.length && b.length ? yuza(polygonClipping.intersection(cl(a), cl(b)).map(pg => pg.map(r => r.slice(0, -1))) as MPoly) : 0);
/** yongʻin yoʻlagidagi (chetidan ≥ 1 m ichkarida) nuqta */
const yolakda = (h: Hovli): XY => { const { C } = h, L = h.DO.C.V.prog.yongin; for (let k = 0; k < C.G.n; k++) { const p: XY = [C.G.cx(k % C.G.nx), C.G.cy((k / C.G.nx) | 0)]; if (L.some(pg => nuqtaHalqa(p, pg[0]) === 0 && pg.every(r => r.every((q, i) => { const s = r[(i + 1) % r.length]; return nuqtaHalqa(p, [q, s, q]) > 1; })))) return p; } throw new Error('yoʻlak yoʻq'); };
/** hech narsaga ulanmagan yoʻl uchlari: boshqa yoʻlga, yongʻin yoʻlagiga, darvoza yoki eshikka yetmagan */
const yakkaUch = (h: Hovli, v: 'A' | 'B' | 'C'): XY[] => { const V = h.DO[v].V; return V.paths.flatMap(p => [p.g[0], p.g[p.g.length - 1]].filter(e => !V.paths.some(o => o !== p && distLine(e, o.g) <= o.w / 2 + 0.3) && ![...V.gates.map(g => g.p), ...h.pods].some(g => Math.hypot(g[0] - e[0], g[1] - e[1]) < 1) && mpolyDist(e, V.prog.yongin ?? []) > p.w / 2 + 1)); };
/** qoplama chizigʻidagi oʻtkir uchlar: uchdan ikki tomonga 0,6 m yurilganda chiziqlar orasi 0,25 m dan kam. tikan — qoplama tashqariga, pona — maysa qoplama ichiga chiqqan.
 *  Yoyning mezbon (yongʻin yoʻlagi, maydoncha) chetiga urinib tugagan uchi hisoblanmaydi: u yerda qoplama mezbon yuzasiga ravon oʻtadi */
const otkirUch = (mp: MPoly, prog: Record<string, MPoly>): { tikan: XY[]; pona: XY[] } => { const tikan: XY[] = [], pona: XY[] = [];
  for (const pg of mp) for (const r of pg) { const n = r.length, yur = (i: number, s: 1 | -1): XY => { let q = 0.6, k = i; for (let g = 0; g < n; g++) { const a = r[k], b = r[(k + s + n) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= q) return [a[0] + (b[0] - a[0]) * q / l, a[1] + (b[1] - a[1]) * q / l]; q -= l; k = (k + s + n) % n; } return r[i]; };
    r.forEach((b, i) => { const a = yur(i, -1), c = yur(i, 1); if (Math.hypot(a[0] - c[0], a[1] - c[1]) >= 0.25 || HOSTS.some(z => mpolyDist(b, prog[z] ?? []) < 0.02)) return; const L = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0 ? tikan : pona; if (!L.some(q => Math.hypot(q[0] - b[0], q[1] - b[1]) < 0.6)) L.push(b); }); }
  return { tikan, pona }; };

describe('1 · yongʻin yoʻlagi Master rejadagi shaklida qoladi', () => {
  const tahrir: [string, (h: Hovli) => Edit][] = [
    ['skameyka qoʻyish', () => ({ t: 'furn', id: 'skameyka', p: [0, 0], a: 0 })],
    ['daraxt qoʻyish', () => ({ t: 'tree', p: [0, 0] })],
    ['elementni 1 m surish', h => { const b = h.DO.C.V.blocks![0]; return { t: 'blk', id: b.id, p: [b.p[0] + 1, b.p[1]] }; }],
    ['yoʻlni oʻchirish', () => ({ t: 'path-del', i: 0 })],
    ['gulzor zonasini chizish', h => { const p = yolakda(h); return { t: 'zone', kind: 'gulzor', ring: [[p[0] - 8, p[1] - 8], [p[0] + 8, p[1] - 8], [p[0] + 8, p[1] + 8], [p[0] - 8, p[1] + 8]] }; }],
  ];
  it.each(tahrir)('%s yoʻlak chizigʻini oʻzgartirmaydi', (_n, f) => {
    const asl = D4.DO.C.V.prog.yongin;
    expect(asl.length).toBeGreaterThan(0);
    expect(applyEdits(D4.C, D4.DO.C, [f(D4)]).V.prog.yongin).toEqual(asl);
  });
  it('yoʻlak ustidan chizilgan zona yoʻlakda uziladi, yoʻlakni kesmaydi', () => {
    const p = yolakda(D4), R = applyEdits(D4.C, D4.DO.C, [{ t: 'zone', kind: 'gulzor', ring: [[p[0] - 8, p[1] - 8], [p[0] + 8, p[1] - 8], [p[0] + 8, p[1] + 8], [p[0] - 8, p[1] + 8]] }]);
    expect(yuza(R.V.prog.gulzor)).toBeGreaterThan(20);
    expect(ustma(R.V.prog.gulzor, R.V.prog.yongin)).toBeLessThan(0.5);
  });
  it('tegilmagan maydonchalar shakli ham oʻzgarmaydi', () => {
    const R = applyEdits(D4.C, D4.DO.C, [{ t: 'furn', id: 'skameyka', p: [0, 0], a: 0 }]);
    expect(R.V.prog).toEqual(D4.DO.C.V.prog);
  });
  it('yoʻl oʻchirilgach ham yongʻin yoʻlagi qattiq yuza boʻlib qoladi, koʻkalamzor ulushi sakramaydi', () => {
    const R = applyEdits(D4.C, D4.DO.C, [{ t: 'path-del', i: D4.DO.C.V.paths.length - 1 }]), L = D4.DO.C.masks.yongin;
    let yoq = 0; for (let k = 0; k < L.length; k++) if (L[k] && !R.masks.hard[k]) yoq++;
    expect(yoq).toBe(0);
    expect(R.V.m.greenPct).toBeGreaterThanOrEqual(D4.DO.C.V.m.greenPct);   // yoʻl kamaydi — koʻkalamzor kamaymaydi
  });
  it('boshi berk uchdagi aylanish maydonchasi ham Master rejadan oʻtadi', async () => {
    const doc = etalon('sintetik-4bino'), h = await hovli(doc, 'hovli:0'), M = frame(doc.origin), F = frame(h.site.origin);
    const T = landscape(doc)[0].fire!.turns!.map(pg => pg.map(r => r.map(p => F.toLocal(M.toGeo(p as XY)) as XY))) as MPoly, ichida = ustma(T, [[h.C.boundary]]);
    expect(ichida).toBeGreaterThan(50);
    expect(ustma(T, h.DO.C.V.prog.yongin)).toBeGreaterThan(ichida - 1);
  }, 30_000);
  const qator = (h: Hovli, E: Edit[]) => qc(h.C, h.A, applyEdits(h.C, h.DO.C, E), { hovli: true, pop: h.pop, pods: h.pods }).find(r => /^Yongʻin-qutqaruv/.test(r.k))!;
  it('avtomat joylangan element yoʻlakka chiqmaydi: chetidan ≥ 1 m', () => {
    const xato = [D4, M1, M2].flatMap(h => V3.flatMap(v => (h.DO[v].V.blocks ?? []).filter(b => mpolyGap(blockRing(b), h.DO[v].V.prog.yongin) < 1 - 0.02).map(b => `${h.site.name} ${v} ${ELEM[b.el].n}: ${mpolyGap(blockRing(b), h.DO[v].V.prog.yongin).toFixed(1)} m, ustma-ust ${ustma([[blockRing(b)]], h.DO[v].V.prog.yongin).toFixed(0)} m²`)));
    expect(xato).toEqual([]);
  });
  it('tekshiruv yoʻlakning haqiqiy enini koʻrsatadi', () => { const r = qator(D4, []); expect(r.s).toBe('ok'); expect(r.v).toMatch(/eni 4,2 m/); });
  it('yoʻlak ustiga qoʻyilgan skameyka — xato', () => { const r = qator(D4, [{ t: 'furn', id: 'skameyka', p: yolakda(D4), a: 0 }]); expect(r.s).toBe('xato'); expect(r.v).toMatch(/toʻsiq/); });
  it('yoʻlak ustiga qoʻyilgan daraxt — xato', () => { expect(qator(D4, [{ t: 'tree', p: yolakda(D4) }]).s).toBe('xato'); });
  it('yoʻlak ustiga surilgan element — xato', () => { const b = D4.DO.C.V.blocks![0]; expect(qator(D4, [{ t: 'blk', id: b.id, p: yolakda(D4) }]).s).toBe('xato'); });
});

describe('1a · Master reja maydonchalari ham asl chizigʻida qoladi', () => {
  const asl = (h: Hovli): [string, MPoly][] => [...h.C.playgrounds.map(p => ['bolalar', p] as [string, MPoly]), ...h.C.pitches.map(p => ['sport_mavjud', p] as [string, MPoly]), ...(h.C.mrZones ?? []).map(z => [z.k, z.mp] as [string, MPoly])];
  /** Master rejadagi maydonchaning chizilmagan qismi, m² */
  const yoqolgan = (h: Hovli, prog: Record<string, MPoly>) => asl(h).flatMap(([k, mp]) => { const d = yuza(mp) - ustma(mp, prog[k] ?? []); return d > 0.5 ? [`${h.site.name} ${k}: ${yuza(mp).toFixed(0)} m² dan ${d.toFixed(0)} m² yoʻq`] : []; });
  it('bolalar, sport va xoʻjalik maydonchasi 3 m li toʻrdan qayta chizilmaydi', () => {
    expect([D2, D4, M1, M2].flatMap(h => asl(h)).length).toBeGreaterThan(5);
    expect([D2, D4, M1, M2].flatMap(h => V3.flatMap(v => yoqolgan(h, h.DO[v].V.prog)))).toEqual([]);
  });
  it('Master rejada yongʻin yoʻlagiga tegmagan maydoncha hovlida ham unga chiqmaydi', () => {
    const [, sport] = asl(D4).find(([k]) => k === 'sport_mavjud')!, L = D4.DO.C.V.prog.yongin;
    expect(ustma(sport, L)).toBeLessThan(0.5);
    for (const v of V3) expect(ustma(D4.DO[v].V.prog.sport_mavjud, L), v).toBeLessThan(0.5);
  });
  it('shu turdagi yangi element qoʻshilganda ham asl shakli saqlanadi', () => {
    const b = D4.DO.C.V.blocks![0], R = applyEdits(D4.C, D4.DO.C, [{ t: 'blk-add', el: 'bolalar_k', p: b.p, a: 0 }]);
    expect(R.V.prog.bolalar.length).toBe(D4.DO.C.V.prog.bolalar.length + 1);
    expect(yoqolgan(D4, R.V.prog)).toEqual([]);
  });
  it('maydonchaga borgan yoʻl uning asl chetigacha yetadi, ichiga kirmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const uch = h.DO[v].V.paths.flatMap(p => [p.g[0], p.g[p.g.length - 1]].map(e => ({ p, e })));
      return asl(h).flatMap(([k, mp]) => {
        const chet = (e: XY) => Math.min(...mp[0][0].map((a, i, r) => { const c = r[(i + 1) % r.length]; return nuqtaHalqa(e, [a, c, a]); })), ich = (e: XY) => mpolyDist(e, mp) === 0;
        const yaqin = uch.filter(u => !ich(u.e) && chet(u.e) < 2.2), out: string[] = [];
        for (const e of yakkaUch(h, v)) if (!ich(e) && chet(e) > 0.3 && chet(e) < 2.2 && !(h.DO[v].V.blocks ?? []).some(b => nuqtaHalqa(e, blockRing(b)) <= 0.3)) out.push(`yetmagan ${chet(e).toFixed(1)} m`);
        if (yaqin.length && !yaqin.some(u => chet(u.e) <= 0.3)) out.push('birorta yoʻl yetib bormagan');
        for (const u of uch) if (ich(u.e) && chet(u.e) > 0.3) out.push(`ichkarida ${chet(u.e).toFixed(1)} m`);
        return out.map(x => `${h.site.name} ${v} ${k}: ${x}`); }); }));
    expect(xato).toEqual([]);
  });
  it('avtomat joylangan element Master reja maydonchasiga chiqmaydi: chetidan ≥ 0,5 m', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => (h.DO[v].V.blocks ?? []).flatMap(b => asl(h).filter(([, mp]) => mpolyGap(blockRing(b), mp) < 0.5 - 0.02).map(([k, mp]) => `${h.site.name} ${v} ${ELEM[b.el].n} → ${k}: ${mpolyGap(blockRing(b), mp).toFixed(1)} m, ustma-ust ${ustma([[blockRing(b)]], mp).toFixed(1)} m²`))));
    expect(xato).toEqual([]);
  });
  it('oʻtloq va boshqa zonalar joylangan element ustiga chiqmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => (h.DO[v].V.blocks ?? []).flatMap(b => Object.entries(h.DO[v].V.prog).filter(([k]) => k !== ELEM[b.el].zone).flatMap(([k, mp]) => { const o = ustma(mp, [[blockRing(b)]]); return o > 0.5 ? [`${h.site.name} ${v} ${k} → ${ELEM[b.el].n}: ${o.toFixed(1)} m²`] : []; }))));
    expect(xato).toEqual([]);
  });
  it('oʻtloq va boshqa zonalar Master reja maydonchasi ustiga chiqmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => Object.entries(h.DO[v].V.prog).filter(([k]) => k !== 'yongin').flatMap(([k, mp]) => asl(h).flatMap(([z, a]) => { const o = k === z ? 0 : ustma(mp, a); return o > 0.5 ? [`${h.site.name} ${v} ${k} → ${z}: ${o.toFixed(0)} m²`] : []; }))));
    expect(xato).toEqual([]);
  });
});

describe('1b · piyoda yoʻlaklari tutashmasi', () => {
  it('elementga olib boruvchi yoʻl uning chetigacha yetadi', () => {
    const pad = (h: Hovli, e: XY) => Math.min(9, ...[...h.C.playgrounds, ...h.C.pitches, ...(h.C.mrZones ?? []).map(z => z.mp)].map(mp => mpolyDist(e, mp)));   // Master reja maydonchasi chetida tugagan yoʻl — oʻsha maydonchaniki
    const uzoq = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => yakkaUch(h, v).filter(e => pad(h, e) > 0.3).flatMap(e => (h.DO[v].V.blocks ?? []).flatMap(b => { const d = nuqtaHalqa(e, blockRing(b)); return d > 0.3 && d < 3.5 ? [`${h.site.name} ${v} ${ELEM[b.el].n}: ${d.toFixed(1)} m`] : []; }))));
    expect(uzoq).toEqual([]);
  });
  it('avtomat joylangan element yoʻl ustiga chiqmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V; return (V.blocks ?? []).flatMap(b => { const r = blockRing(b);
      // oʻz yoʻli element chetida tugaydi; qolgan hech bir yoʻl ichidan oʻtmaydi
      const m = Math.max(0, ...V.paths.flatMap(p => p.g.slice(1).map((q, i) => { let n = 0; for (let t = 0.05; t < 1; t += 0.1) { const c: XY = [p.g[i][0] + (q[0] - p.g[i][0]) * t, p.g[i][1] + (q[1] - p.g[i][1]) * t]; if (nuqtaHalqa(c, r) < p.w / 2 - 0.3 && Math.min(Math.hypot(c[0] - p.g[0][0], c[1] - p.g[0][1]), Math.hypot(c[0] - p.g[p.g.length - 1][0], c[1] - p.g[p.g.length - 1][1])) > p.w) n += Math.hypot(q[0] - p.g[i][0], q[1] - p.g[i][1]) / 10; } return n; })));
      return m > 0.5 ? [`${h.site.name} ${v} ${ELEM[b.el].n}: yoʻl ustida ${m.toFixed(1)} m`] : []; }); }));
    expect(xato).toEqual([]);
  });
  it('yoy yoʻl chetiga urinma: qoplama tikan boʻlib chiqmaydi, maysa pona boʻlib kirmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const { tikan, pona } = otkirUch(h.DO[v].V.pave ?? [], h.DO[v].V.prog); return tikan.length + pona.length ? [`${h.site.name} ${v}: ${tikan.length} tikan, ${pona.length} pona, ${[...tikan, ...pona].map(q => q.map(x => x.toFixed(1)).join('/')).join(' ')}`] : []; }));
    expect(xato).toEqual([]);
  });
  it('yoʻl tarmogʻi oʻrtada uzilmaydi: uchlari 4,5 m dan yaqin ikki yoʻl orasi ham qoplama', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V, usti = [...(V.pave ?? []), ...HOSTS.flatMap(k => V.prog[k] ?? [])], uch = V.paths.flatMap((p, i) => [p.g[0], p.g[p.g.length - 1]].filter(e => !V.gates.some(g => Math.hypot(g.p[0] - e[0], g.p[1] - e[1]) < 0.5)).map(e => ({ i, e }))), out: string[] = [];   // eshikdagi uch — manzil, uziq emas
      for (let a = 0; a < uch.length; a++) for (let b = a + 1; b < uch.length; b++) { const x = uch[a].e, y = uch[b].e, l = Math.hypot(y[0] - x[0], y[1] - x[1]); if (uch[a].i === uch[b].i || l < 0.3 || l > 4.5) continue;
        for (let t = 0.1; t < l; t += 0.1) if (mpolyDist([x[0] + (y[0] - x[0]) * t / l, x[1] + (y[1] - x[1]) * t / l], usti) > 0.05) { out.push(`${h.site.name} ${v}: ${x.map(c => c.toFixed(1)).join('/')} va ${y.map(c => c.toFixed(1)).join('/')} orasi`); break; } }
      return out; }));
    expect(xato).toEqual([]);
  });
  it('kirish eshigi yaqinida tugagan yoʻl unga yetib boradi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V; return yakkaUch(h, v).flatMap(e => { const d = Math.min(...V.gates.map(g => Math.hypot(g.p[0] - e[0], g.p[1] - e[1]))); return d > 1 && d < 4 && mpolyDist(e, HOSTS.flatMap(k => V.prog[k] ?? [])) > 0.35 ? [`${h.site.name} ${v}: ${e.map(c => c.toFixed(1)).join('/')} eshikkacha ${d.toFixed(1)} m`] : []; }); }));
    expect(xato).toEqual([]);
  });
  it('yoʻl yonidagi har bir eshikdan yoʻlgacha qoplama bor', () => {
    // 16.12 egasi: «oxirigacha borib ulanmayapti». Yoʻl eshikka 2 m qolganda toʻxtasa yoki yonidan oʻtib ketsa, aravachali odam va bola aravachasi maysadan oʻtadi
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V, H = HOSTS.flatMap(k => V.prog[k] ?? []); return V.gates.flatMap(g => { const d = Math.min(...V.paths.map(p => distLine(g.p, p.g) - p.w / 2), mpolyDist(g.p, H)); return d > 0.6 && d <= 4 ? [`${h.site.name} ${v}: ${g.p.map(c => c.toFixed(1)).join('/')} eshikdan yoʻlgacha ${d.toFixed(1)} m`] : []; }); }));
    expect(xato).toEqual([]);
  });
  it('uch yoʻl tutashgan tugunda qoplama cheti tekis: uchlar bir nuqtaga keltiriladi', () => {
    const yol = (g: XY[]) => ({ g, tier: 'asosiy' as const, w: 2.5 }), P = paveOf([yol([[-10, 0], [-0.4, 0.1]]), yol([[0.4, -0.2], [10, 0]]), yol([[0.1, 0.3], [0, -10]])], {})!;
    const tepa = P.flat().flat().filter(q => q[1] > 0 && Math.abs(q[0]) < 3).map(q => q[1]);
    expect(Math.max(...tepa) - Math.min(...tepa)).toBeLessThan(0.12);
  });
  it('gulzorga alohida yoʻl tortilmaydi', () => {
    const xato = [D2, D4, M1, M2].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V; return (V.blocks ?? []).filter(b => b.el === 'gulzor' && V.paths.some(p => [p.g[0], p.g[p.g.length - 1]].some(e => nuqtaHalqa(e, blockRing(b)) <= 0.3))).map(() => `${h.site.name} ${v}`); }));
    expect(xato).toEqual([]);
  });
  it('silliq tutashma har hovli va variantda chiziladi', () => {
    expect([D2, D4, M1, M2].flatMap(h => V3.filter(v => !h.DO[v].V.pave?.length).map(v => `${h.site.name} ${v}`))).toEqual([]);
  });
});

describe('2 · elementlardan uylargacha masofa (89-band, 4-jadval)', () => {
  const oraliq = (h: Hovli, b: Block) => Math.min(...h.uylar.map(u => halqaHalqa(blockRing(b), u)));
  it('avtomat joylangan har element uydan meʼyor masofasida', () => {
    const yaqin = [D2, D4, M1].flatMap(h => V3.flatMap(v => (h.DO[v].V.blocks ?? []).filter(b => oraliq(h, b) < bldNeed(b.el) - 0.05).map(b => `${h.site.name} ${v} ${ELEM[b.el].n}: ${oraliq(h, b).toFixed(1)} m, kerak ${bldNeed(b.el)} m`)));
    expect(yaqin).toEqual([]);
  });
  it('kattalar dam olish maydonchasi uydan ≥ 6 m', () => { expect(bldNeed('kattalar_m')).toBe(6); expect(bldNeed('sokin_bog')).toBe(6); });
  it('sigʻmagan elementning sababi — uygacha masofa', () => {
    const m = V3.flatMap(v => M1.DO[v].V.miss ?? []).filter(x => x.el === 'streetbol');
    expect(m.length).toBeGreaterThan(0);
    for (const x of m) expect(x.why).toBe('uylargacha 25 m qoladigan joy yoʻq (89-band, 4-jadval)');
  });
  it('uyga yaqin qoʻyilgan streetbol tekshiruvda xato boʻlib, masofasi bilan chiqadi', () => {
    const u = D2.uylar[0], c = u.reduce((a, p) => [a[0] + p[0] / u.length, a[1] + p[1] / u.length] as XY, [0, 0] as XY), l = Math.hypot(c[0], c[1]);
    let t = 0; const at = (): XY => [c[0] - c[0] / l * t, c[1] - c[1] / l * t]; while (Math.min(...D2.uylar.map(q => halqaHalqa(blockRing({ id: 'x', el: 'streetbol', p: at(), a: 0, rule: '' }), q))) < 3 && t < 80) t += 0.5;
    const r = qc(D2.C, D2.A, applyEdits(D2.C, D2.DO.C, [{ t: 'blk-add', el: 'streetbol', p: at(), a: 0 }]), { hovli: true, pop: D2.pop, pods: D2.pods }).find(x => x.k === 'Atrofdagi binolargacha masofa')!;
    expect(r.s).toBe('xato'); expect(r.v).toMatch(/Streetbol.*\d(,\d)? m \(kerak 25 m\)/);
  });
});

describe('3 · devor va eshik oldidagi ekish (485-band, 35-jadval; SanQvaN 0102-25, 103-band)', () => {
  const ekish = (h: Hovli, v: 'A' | 'B' | 'C') => plant(h.C, h.A, h.DO[v], h.cls);
  const uygacha = (h: Hovli, p: XY) => Math.min(...h.uylar.map(u => nuqtaHalqa(p, u)));
  it('yangi daraxt uydan ≥ 5 m, baland daraxt ≥ 10 m', () => {
    const yaqin = [D2, D4, M1].flatMap(h => V3.flatMap(v => ekish(h, v).trees.filter(t => uygacha(h, t.p) < (/^Д[12]/.test(t.sp.size) ? 10 : 5) - 0.05).map(t => `${h.site.name} ${v} ${t.sp.lat} (${t.sp.size}): ${uygacha(h, t.p).toFixed(1)} m`)));
    expect(yaqin).toEqual([]);
  });
  it('buta guruhi eshik oldiga ekilmaydi va devorga tegmaydi', () => {
    const xato = [D2, D4, M1].flatMap(h => V3.flatMap(v => ekish(h, v).shrubs.flatMap(s => { const e = Math.min(...h.DO[v].V.gates.map(g => Math.hypot(g.p[0] - s.p[0], g.p[1] - s.p[1]))), d = uygacha(h, s.p); return e < 4 || d < 3 - 0.05 ? [`${h.site.name} ${v}: eshikdan ${e.toFixed(1)} m, devordan ${d.toFixed(1)} m`] : []; })));
    expect(xato).toEqual([]);
  });
  it('daraxt tanasi yoʻlak ustida emas (chetidan ≥ 1 m) maydoncha va gulzordan ≥ 1 m', () => {
    const xato = [D2, D4, M1].flatMap(h => V3.flatMap(v => { const V = h.DO[v].V; return ekish(h, v).trees.flatMap(t => {
      const y = Math.min(...V.paths.map(p => distLine(t.p, p.g) - p.w / 2)), z = [...ZONE_HARD, 'bolalar', 'sport_mavjud', 'tajriba', 'gulzor'].find(k => k !== 'yongin' && mpolyDist(t.p, V.prog[k] ?? []) < 1);
      return y < 1 - 0.02 || z ? [`${h.site.name} ${v} ${t.sp.lat}: yoʻlak chetidan ${y.toFixed(1)} m${z ? `, ${z} chetida` : ''}`] : []; }); }));
    expect(xato).toEqual([]);
  });
  it('yongʻin yoʻlagi bilan uy orasida daraxt yoʻq (676-band, Master reja bilan bir xil qoida)', () => {
    // yoʻlak uydan 8–10 m da (675-band). Daraxt oraliqda: yoʻlakning eng yaqin nuqtasidan daraxt orqali oʻtgan nur 10 m ichida uyga uriladi
    const oraliqda = (h: Hovli, p: XY, L: MPoly) => {
      let q: XY = p, m = Infinity; for (const pg of L) for (const r of pg) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (let t = 0; t <= 1; t += 0.02) { const c: XY = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < m) { m = d; q = c; } } });
      return m <= 10 && [...Array(100)].some((_, i) => uygacha(h, [p[0] + (p[0] - q[0]) / m * (i + 1) * 0.1, p[1] + (p[1] - q[1]) / m * (i + 1) * 0.1]) === 0);
    };
    const xato = [D4, M1].flatMap(h => V3.flatMap(v => ekish(h, v).trees.filter(t => oraliqda(h, t.p, h.DO[v].V.prog.yongin)).map(t => `${h.site.name} ${v} ${t.sp.lat}: uydan ${uygacha(h, t.p).toFixed(1)} m, yoʻlakdan ${mpolyDist(t.p, h.DO[v].V.prog.yongin).toFixed(1)} m`)));
    expect(xato).toEqual([]);
  });
  it('chizilgan qator, tirik devor va guruh ham devorga, yoʻlakka va yongʻin yoʻlagiga chiqmaydi', () => {
    // hovli boʻylab uydan uygacha chizilgan qator, tirik devor va guruh: sigʻmagan joylar tashlab ketiladi, sigʻgani qoladi
    const h = D4, b = h.C.boundary, xs = b.map(p => p[0]), ys = b.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), ym = (y0 + y1) / 2;
    const E: Edit[] = [{ t: 'row', g: [[x0, ym], [x1, ym]], s: 3 }, { t: 'row', g: [[x0 + 1, y0], [x0 + 1, y1]], s: 3 }, { t: 'hedge', g: [[x0, ym + 6], [x1, ym + 6]] }, { t: 'mass', ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] }];
    const DO = applyEdits(h.C, h.DO.C, E), P0 = plant(h.C, h.A, DO, h.cls), P = applyTreeEdits(h.C, P0, E, DO), L = DO.V.prog.yongin;
    const t = P.trees.slice(P0.trees.length), s = P.shrubs.slice(P0.shrubs.length), yol = (p: XY) => Math.min(...DO.V.paths.map(q => distLine(p, q.g) - q.w / 2));
    expect(t.length).toBeGreaterThan(5); expect(s.length).toBeGreaterThan(5);
    // 35-jadval: daraxt — devordan 5 m, qatnov yoʻli chetidan 2 m, yoʻlak chetidan 0,7 m; buta — 1,5 · 1,0 · 0,5 m
    expect(t.filter(q => uygacha(h, q.p) < 5 || mpolyDist(q.p, L) < 2 || yol(q.p) < 0.7).map(q => `${q.sp.lat}: uydan ${uygacha(h, q.p).toFixed(1)}, yongʻin yoʻlagidan ${mpolyDist(q.p, L).toFixed(1)}, yoʻlakdan ${yol(q.p).toFixed(1)} m`)).toEqual([]);
    expect(s.filter(q => uygacha(h, q.p) < 1.5 || mpolyDist(q.p, L) < 1 || yol(q.p) < 0.5).map(q => `${q.sp.lat}: uydan ${uygacha(h, q.p).toFixed(1)}, yongʻin yoʻlagidan ${mpolyDist(q.p, L).toFixed(1)}, yoʻlakdan ${yol(q.p).toFixed(1)} m`)).toEqual([]);
  });
  it('hovli daraxtsiz qolmaydi', () => { for (const h of [D2, D4, M1]) for (const v of V3) expect(ekish(h, v).trees.length, `${h.site.name} ${v}`).toBeGreaterThanOrEqual(10); });
});

describe('yangi tekshiruv yozuvlari ruschada ham toʻliq chiqadi', () => {
  it('yoʻlak, toʻsiq va binogacha masofa qatorlarida oʻzbekcha soʻz qolmaydi', async () => {
    (globalThis as { document?: unknown }).document ??= { documentElement: {} };
    const I = await import('../../src/i18n'); await I.setLang('ru');
    const rows = (E: Edit[]) => qc(D4.C, D4.A, applyEdits(D4.C, D4.DO.C, E), { hovli: true, pop: D4.pop, pods: D4.pods }).filter(r => /^(Yongʻin-qutqaruv|Atrofdagi binolar)/.test(r.k));
    const y = yolakda(D4), R = [...rows([]), ...rows([{ t: 'furn', id: 'skameyka', p: y, a: 0 }, { t: 'blk-add', el: 'streetbol', p: y, a: 0 }])];
    expect(R.map(r => r.s)).toContain('xato'); expect(R.length).toBe(4);
    for (const x of [...R.flatMap(r => [r.k, r.v, r.n!]), ...V3.flatMap(v => (M1.DO[v].V.miss ?? []).map(m => m.why))]) expect(I.tr(x)).not.toMatch(/[A-Za-zʻʼ]{3}/);
    await I.setLang('uz');
  });
});
