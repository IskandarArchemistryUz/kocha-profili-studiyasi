import { describe, it, expect } from 'vitest';
import { blankProject, migrate, type Project } from '../../src/core/doc';
import { derive, type Derived } from '../../src/core/derive';
import { frame } from '../../src/core/geo';
import { PRICE0, MAT0, PCT0, RATE0, SEC_ORDER, costQuantities, estimate, unitPrice, projectEstimate, moneyScale } from '../../src/core/cost';

/** Yiriklashtirilgan smeta yadrosi (02.12.2026): narx kitobi, hajmlar, hisob */
const D0 = (p: Partial<Derived> = {}): Derived => ({ resNet: 0, gfa: 0, footprint: 0, gfaByUse: {}, schoolCap: 0, mtmPlots: [], zoneArea: {}, streetArea: 0, greenArea: 0, yardGreen: 0, playGot: 0, yardTrees: 0, ...p } as Derived);
const qOf = (list: { k: string; q: number }[], k: string) => list.find(x => x.k === k)?.q ?? 0;
/** origin dan sharqqa L metrli oʻq */
const eastAxis = (doc: Project, L: number) => { const fr = frame(doc.origin); return [fr.toGeo([0, 0]), fr.toGeo([L, 0])]; };
const square = (doc: Project, a: number) => { const fr = frame(doc.origin); return [[0, 0], [a, 0], [a, a], [0, a]].map(p => fr.toGeo(p as [number, number])); };

describe('narx kitobi', () => {
  it('kalitlar takrorlanmaydi; boʻlimlar maʼlum; narxli bandda manba va sana bor', () => {
    expect(new Set(PRICE0.map(p => p.k)).size).toBe(PRICE0.length);
    for (const p of PRICE0) {
      expect(SEC_ORDER).toContain(p.sec);
      expect(p.src.length).toBeGreaterThan(5);
      if (p.lo != null || p.hi != null) { expect(p.lo).not.toBeNull(); expect(p.hi).not.toBeNull(); expect(p.lo!).toBeLessThanOrEqual(p.hi!); expect(p.at).toMatch(/^20\d\d/); }
      else expect(p.mid).toBeUndefined();
      if (p.mid != null) { expect(p.mid).toBeGreaterThanOrEqual(p.lo!); expect(p.mid).toBeLessThanOrEqual(p.hi!); }
    }
  });
  it('manbadagi raqamlardan qayta hisob: maktab, MTM, poliklinika, temirbeton uy', () => {
    const by = Object.fromEntries(PRICE0.map(p => [p.k, p]));
    expect(by.maktab.mid! / 1e6).toBeCloseTo(100.7e9 / 1855 / 1e6, 1);   // 54,3 mln soʻm / oʻrin
    expect(by.maktab.lo! / 1e6).toBeCloseTo(40.4e9 / 945 / 1e6, 1);
    expect(by.maktab.hi! / 1e6).toBeCloseTo(84.5e9 / 1505 / 1e6, 1);
    expect(by.mtm.lo! / 1e6).toBeCloseTo(3.7e9 / 120 / 1e6, 1);
    expect(by.poliklinika.lo! / 1e6).toBeCloseTo(24e9 / 350 / 1e6, 1);
    // 02.12: temirbeton uy — Archemistry Lab narx bazasi (quruvchi smetalari; manbalar koʻrsatilmaydi)
    expect(by.bino_monolit).toMatchObject({ lo: 8_000_000, hi: 9_200_000, ref: 'archemistry lab', t: 'M' }); expect(by.bino_gisht.lo).toBe(5_600_000);
    expect(by.yerosti_turargoh).toMatchObject({ lo: 3_790_000, hi: 4_910_000 }); expect(by.poydevor_svay.u).toBe('m² sotiladigan maydon');
  });
  it('topilmagan bandlar boʻsh: noturar bino, stilobat va koʻp qavatli turargoh, tramvay — raqam oʻylab topilmagan (daraxt — 10.12 dan eʼlon narxi, P)', () => {
    for (const k of ['bino_noturar', 'turargoh_kop', 'turargoh_stilobat', 'kocha_tramvay']) {
      const p = PRICE0.find(x => x.k === k)!; expect(p.lo).toBeNull(); expect(p.hi).toBeNull();
    }
  });
  it('material narxlari va ustamalar: manbali; QQS 12 % va kutilmagan 7 % sukutda qoʻshilmaydi; loyiha, nazorat, boshqaruv — namuna foiz (P), ekspertiza oʻchiq (06.12, B1)', () => {
    for (const m of MAT0) { expect(m.lo).toBeLessThanOrEqual(m.hi); expect(m.src.length).toBeGreaterThan(5); }
    const vat = PCT0.find(p => p.k === 'qqs')!; expect(vat.pct).toBe(12); expect(vat.on).toBe(false);
    expect(PCT0.find(p => p.k === 'kutilmagan')).toMatchObject({ pct: 7, on: false });
    for (const [k, v] of [['loyiha', 4.5], ['nazorat', 0.5], ['boshqaruv', 4]] as const) { const p = PCT0.find(x => x.k === k)!; expect(p).toMatchObject({ pct: v, on: true, sample: true }); expect(p.src).toMatch(/^Namuna \(P\)/); }
    expect(PCT0.find(p => p.k === 'ekspertiza')).toMatchObject({ pct: null, on: false });
  });
  it('06.12 (B1): namuna foizlar smetaga kiradi (sample = true, P); foydalanuvchi foiz kiritsa — namuna emas; kiritilgan foiz hisobga kiradi', () => {
    const e = estimate([{ k: 'bino_monolit', q: 1000 }]);
    const l = e.pct.find(p => p.k === 'loyiha')!; expect(l.sample).toBe(true); expect(l.sum!.mid).toBeCloseTo(e.base.mid * 0.045, 0);
    expect(e.pct.find(p => p.k === 'ekspertiza')!.sum).toBeNull(); expect(e.unpriced).toBe(0);   // oʻchiq ustama «yoʻq» sanalmaydi
    expect(e.total.mid).toBeCloseTo(e.base.mid * (1 + 0.045 + 0.005 + 0.04), 0);
    const u = estimate([{ k: 'bino_monolit', q: 1000 }], { pct: { loyiha: { pct: 8 } } });
    const l2 = u.pct.find(p => p.k === 'loyiha')!; expect(l2.sample).toBe(false); expect(l2.sum!.mid).toBeCloseTo(u.base.mid * 0.08, 0);
    expect(u.pct.find(p => p.k === 'boshqaruv')!.sample).toBe(true);
  });
});

describe('hajmlar', () => {
  it('turar joy: sotiladigan maydon, band konstruksiya tizimidan', () => {
    const doc = blankProject(), d = D0({ resNet: 8000, gfa: 12_000, gfaByUse: { turar: 1000, savdo: 500, maktab: 3000 } });
    doc.settings.netToGross = 0.8;
    let q = costQuantities(doc, d);
    expect(qOf(q, 'bino_monolit')).toBeCloseTo(8000 + 1000 * 0.8, 6);   // sukut — monolit
    expect(qOf(q, 'bino_noturar')).toBe(500);                            // maktab oʻz birligida, turar binodagi noturar — bino bandida
    doc.settings.construct = 'gisht'; q = costQuantities(doc, d);
    expect(qOf(q, 'bino_gisht')).toBeCloseTo(8800, 6); expect(qOf(q, 'bino_monolit')).toBe(0);
    expect(qOf(q, 'tarmoq')).toBeCloseTo(12_000 * 0.8, 6);   // sotiladigan maydonga
  });
  it('ijtimoiy obyektlar: maktab oʻrni, alohida MTM oʻrni, poliklinika qatnovi', () => {
    const doc = blankProject(), q = costQuantities(doc, D0({ schoolCap: 990, mtmPlots: [{ cap: 120 }, { cap: 0 }] as Derived['mtmPlots'], gfaByUse: { poliklinika: 3010 } }));
    expect(qOf(q, 'maktab')).toBe(990); expect(qOf(q, 'mtm')).toBe(120); expect(qOf(q, 'poliklinika')).toBe(200);
  });
  it('yer osti: halqa × sathlar; koʻp qavatli izi ochiq turargohdan ayiriladi; yuk hovlisi sanalmaydi', () => {
    const doc = blankProject(), r = square(doc, 50) as Project['garages'][number]['ring'];
    doc.garages = [
      { id: 'g1', grp: 'a', kind: 'yer_osti', ring: r, levels: 2, spaces: 140 },
      { id: 'g2', grp: 'b', kind: 'kop_qavatli', ring: r, levels: 5, spaces: 400 },
      { id: 'g3', grp: 'c', kind: 'yer_usti', ring: r, levels: 1, spaces: 100 },
      { id: 'g4', grp: 'd', kind: 'yer_usti', ring: r, levels: 1, spaces: 10, truck: true },
    ];
    const q = costQuantities(doc, D0({ zoneArea: { avtoturargoh: 4000 } }));
    expect(qOf(q, 'yerosti_turargoh')).toBeCloseTo(5000, 0);
    expect(qOf(q, 'turargoh_kop')).toBeCloseTo(12_500, 0);
    expect(qOf(q, 'turargoh_ochiq')).toBeCloseTo(2500 + (4000 - 2500), 0);
  });
  it('svay: faqat yoqilganda, sotiladigan maydon boʻyicha (yalpi × netto ulushi)', () => {
    const doc = blankProject(), d = D0({ footprint: 3200, gfa: 20_000 }); doc.settings.netToGross = 0.8;
    expect(qOf(costQuantities(doc, d), 'poydevor_svay')).toBe(0);
    expect(qOf(costQuantities(doc, d, { piles: true }), 'poydevor_svay')).toBeCloseTo(16_000, 6);
  });
  it('koʻcha: oʻq × profil tasmalari, qizil chiziqlar orasidagi maydonga keltiriladi', () => {
    const doc = blankProject();
    doc.streets = [{ id: 's1', axis: eastAxis(doc, 100), profile: 'mahalla-15' }] as Project['streets'];   // trotuar 4,5 · yashil 4 · qatnov 6,5 = 15 m
    let q = costQuantities(doc, D0());
    expect(qOf(q, 'kocha_asfalt')).toBeCloseTo(650, 0); expect(qOf(q, 'kocha_trotuar')).toBeCloseTo(450, 0); expect(qOf(q, 'maysa')).toBeCloseTo(400, 0);
    q = costQuantities(doc, D0({ streetArea: 1200 }));   // uchastka ichida 1 200 m² (1 500 dan) — ulushlar saqlanadi
    expect(qOf(q, 'kocha_asfalt')).toBeCloseTo(520, 0);
    expect(qOf(q, 'kocha_asfalt') + qOf(q, 'kocha_trotuar') + qOf(q, 'maysa')).toBeCloseTo(1200, 0);
  });
  it('obodonlashtirish va yer ishlari: yashil hudud, maydoncha, daraxt; qazish va toʻkish — vertikal rejadan', () => {
    const doc = blankProject(), d = D0({ greenArea: 2000, yardGreen: 500, playGot: 300, yardTrees: 42 });
    let q = costQuantities(doc, d);
    expect(qOf(q, 'maysa')).toBe(2500); expect(qOf(q, 'maydoncha')).toBe(300); expect(qOf(q, 'daraxt')).toBe(42); expect(qOf(q, 'yer_qazish')).toBe(0);
    q = costQuantities(doc, d, { cut: 1800, fill: 1500 });
    expect(qOf(q, 'yer_qazish')).toBe(1800); expect(qOf(q, 'yer_tokish')).toBe(1500);
  });
});

describe('smeta', () => {
  it('oraliq: past / oʻrta / yuqori; oʻrta manbada yoʻq boʻlsa — hisoblangan deb belgilanadi', () => {
    const e = estimate([{ k: 'maktab', q: 1000 }, { k: 'bino_karkas', q: 10_000 }], {}, 14_000);
    const m = e.lines.find(l => l.k === 'maktab')!, b = e.lines.find(l => l.k === 'bino_karkas')!;
    expect(m.sum).toEqual({ lo: 42.8e9, mid: 54.3e9, hi: 56.1e9 }); expect(m.midCalc).toBe(false);
    expect(b.sum).toEqual({ lo: 80e9, mid: 86e9, hi: 92e9 }); expect(b.midCalc).toBe(true);
    expect(e.base.mid).toBe(54.3e9 + 86e9);
    const K = 1 + 0.045 + 0.005 + 0.04;   // 06.12 (B1): namuna ustamalar; QQS va kutilmagan sukutda qoʻshilmaydi
    expect(e.total.mid).toBeCloseTo(e.base.mid * K, 0); expect(e.total.lo).toBeCloseTo(e.base.lo * K, 0);
    expect(e.perM2!.mid).toBeCloseTo((54.3e9 + 86e9) * K / 14_000, 3);
    expect(e.usd.mid).toBeCloseTo((54.3e9 + 86e9) * K / RATE0.v, 3); expect(e.rate).toBe(RATE0.v); expect(e.rateAt).toBe(RATE0.at);
  });
  it('narxi yoʻq band «—»: summaga kirmaydi, smeta «toʻliq emas»', () => {
    const e = estimate([{ k: 'maktab', q: 100 }, { k: 'kocha_tramvay', q: 50 }, { k: 'turargoh_kop', q: 3000 }]);
    expect(e.lines.find(l => l.k === 'kocha_tramvay')!.sum).toBeNull();
    expect(e.base.mid).toBe(54.3e8); expect(e.complete).toBe(false);
    expect(e.unpriced).toBe(2);   // 2 band; ustamalar — namuna foizlar bilan (06.12, B1), ekspertiza va kutilmagan oʻchiq
    expect(e.secs.find(s => s.id === 'kocha')!.un).toBe(2);   // tramvay va koʻp qavatli turargoh — ikkalasi «kocha» boʻlimida
  });
  it('quruvchi narxi kiritilsa — manba oʻrnini oladi; hammasi toʻlsa smeta toʻliq', () => {
    const set = { prices: { yerosti_turargoh: { mid: 9_000_000, src: 'quruvchi', at: '2026-12' }, bino_karkas: { lo: 6_000_000, hi: 7_000_000 } }, pct: { loyiha: { pct: 3 }, ekspertiza: { on: false }, nazorat: { on: false }, boshqaruv: { on: false }, kutilmagan: { pct: 5, on: true } } };
    const e = estimate([{ k: 'yerosti_turargoh', q: 1000 }, { k: 'bino_karkas', q: 1000 }], set);
    const y = e.lines.find(l => l.k === 'yerosti_turargoh')!, b = e.lines.find(l => l.k === 'bino_karkas')!;
    expect(y.user).toBe(true); expect(y.sum).toEqual({ lo: 9e9, mid: 9e9, hi: 9e9 }); expect(y.src).toBe('quruvchi');
    expect(b.sum).toEqual({ lo: 6e9, mid: 6.5e9, hi: 7e9 });
    expect(e.complete).toBe(true); expect(e.unpriced).toBe(0);
    expect(e.total.mid).toBeCloseTo(15.5e9 * 1.08, 0);
  });
  it('hudud koeffitsiyenti, kurs va QQS: QQS asos va boshqa ustamalar yigʻindisidan', () => {
    const e = estimate([{ k: 'maktab', q: 100 }], { region: 0.8, rate: 12_500, rateAt: '2027-01-10', pct: { loyiha: { pct: 10 }, ekspertiza: { on: false }, nazorat: { on: false }, boshqaruv: { on: false }, kutilmagan: { on: false }, qqs: { on: true } } });
    expect(e.base.mid).toBeCloseTo(54.3e8 * 0.8, 0);
    expect(e.total.mid).toBeCloseTo(54.3e8 * 0.8 * 1.1 * 1.12, 0);
    expect(e.usd.mid).toBeCloseTo(e.total.mid / 12_500, 3); expect(e.rateAt).toBe('2027-01-10'); expect(e.region).toBe(0.8);
  });
  it('unitPrice: bitta chegara — uchalasi shu qiymat; notoʻgʻri qiymat eʼtiborga olinmaydi', () => {
    const it0 = PRICE0.find(p => p.k === 'bino_noturar')!;
    expect(unitPrice(it0).p).toBeNull();
    expect(unitPrice(it0, { lo: 250_000 }).p).toEqual({ lo: 250_000, mid: 250_000, hi: 250_000 });
    expect(unitPrice(it0, { lo: Number.NaN, hi: -5 }).p).toBeNull();
    expect(unitPrice(PRICE0.find(p => p.k === 'mtm')!).midCalc).toBe(false);   // bitta misol — oraliq yoʻq
  });
  it('projectEstimate: boʻsh loyihada band yoʻq, toʻliq emas; svay sozlamadan', () => {
    const doc = blankProject();
    const e0 = projectEstimate(doc, D0());
    expect(e0.lines).toHaveLength(0); expect(e0.complete).toBe(false); expect(e0.perM2).toBeNull();
    const e1 = projectEstimate(doc, D0({ resNet: 1000, gfa: 1300, footprint: 400 }), { piles: true });
    expect(e1.lines.map(l => l.k)).toEqual(['bino_monolit', 'poydevor_svay', 'tarmoq_ulanish', 'tarmoq']);
  });
});

describe('loyihadan (derive bilan)', () => {
  it('uchastka, 9 qavatli uy, koʻcha, yer osti garaj: hajmlar derive dan, jami — bandlar yigʻindisi', () => {
    const doc = blankProject('t'), fr = frame(doc.origin), R = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => fr.toGeo(p as [number, number]));
    doc.site = { rings: [R(-150, -100, 150, 100)] } as Project['site'];
    doc.buildings = [{ id: 'b1', footprint: R(-100, 20, -40, 35), floors: 9, nonRes: 1, use: 'turar' }] as Project['buildings'];
    doc.streets = [{ id: 's1', axis: [fr.toGeo([-150, -40]), fr.toGeo([150, -40])], profile: 'mahalla-15' }] as Project['streets'];
    doc.garages = [{ id: 'g1', grp: 'a', kind: 'yer_osti', ring: R(-100, 20, -40, 60), levels: 1, spaces: 60 }] as Project['garages'];
    const D = derive(doc), e = projectEstimate(doc, D, { piles: true });
    const q = (k: string) => e.lines.find(l => l.k === k)?.q ?? 0;
    expect(D.resNet).toBeGreaterThan(0);
    expect(q('bino_monolit')).toBeCloseTo(D.resNet + (D.gfaByUse.turar ?? 0) * doc.settings.netToGross, 3);
    expect(q('yerosti_turargoh')).toBeCloseTo(60 * 40, 0); expect(q('poydevor_svay')).toBeCloseTo(D.gfa * doc.settings.netToGross, 3);
    expect(D.streetArea).toBeGreaterThan(0);
    expect(q('kocha_asfalt') + q('kocha_trotuar')).toBeLessThanOrEqual(D.streetArea + 1e-6);
    expect(e.base.mid).toBeCloseTo(e.lines.reduce((t, l) => t + (l.sum?.mid ?? 0), 0), 0);
    expect(e.perM2!.lo).toBeCloseTo(e.total.lo / D.gfa, 3);
    expect(e.complete).toBe(false);   // loyiha, ekspertiza, nazorat foizlari — topilmagan
    for (const k of ['yerosti_turargoh', 'poydevor_svay', 'tarmoq']) expect(e.lines.find(l => l.k === k)!.sum, k).not.toBeNull();   // 02.12: Lab bazasi
  });
});

describe('sozlama (settings.cost) va interfeys yordamchilari', () => {
  it('migrate: toʻgʻri qiymatlar saqlanadi, notoʻgʻrilari tashlanadi', () => {
    const p = blankProject() as any;
    p.settings.cost = { rate: 12500, rateAt: '2027-01-10', region: 0.85, piles: true, junk: 1,
      prices: { tarmoq: { mid: 250000, at: '2026-12-02', src: 'quruvchi' }, 'BAD KEY': { mid: 1 }, yer_qazish: { mid: -5 }, daraxt: { lo: 100, hi: 'x' } },
      pct: { loyiha: { pct: 3 }, ekspertiza: { pct: 250 }, qqs: { on: true }, nazorat: { pct: null } } };
    expect(migrate(JSON.parse(JSON.stringify(p))).settings.cost).toEqual({ rate: 12500, rateAt: '2027-01-10', region: 0.85, piles: true,
      prices: { tarmoq: { mid: 250000, at: '2026-12-02', src: 'quruvchi' }, daraxt: { lo: 100 } }, pct: { loyiha: { pct: 3 }, qqs: { on: true }, nazorat: { pct: null } } });
  });
  it('migrate: boʻsh, buzuq yoki sukutdagi sozlama saqlanmaydi', () => {
    for (const c of [{}, 'x', { rate: -1, region: 1, piles: false, prices: {}, pct: { a: {} } }, { rateAt: '2027-01-10' }]) { const p = blankProject() as any; p.settings.cost = c; expect(migrate(JSON.parse(JSON.stringify(p))).settings.cost).toBeUndefined(); }
  });
  it('saqlangan sozlama smetaga taʼsir qiladi: svay, narx, foiz', () => {
    const doc = blankProject(); doc.settings.cost = { piles: true, prices: { poydevor_svay: { mid: 1_000_000 } }, pct: { loyiha: { pct: 4 } } };
    const e = projectEstimate(doc, D0({ resNet: 1000, gfa: 1300, footprint: 400 }), doc.settings.cost);
    const sv = e.lines.find(l => l.k === 'poydevor_svay')!;
    expect(sv.sum!.mid).toBeCloseTo(1_000_000 * 1300 * doc.settings.netToGross, 0);
    expect(e.pct.find(p => p.k === 'loyiha')!.sum!.lo).toBeCloseTo(e.base.lo * 0.04, 0);
  });
  it('narxli bandda qisqa manba belgisi bor (interfeysda tarjimasiz koʻrsatiladi); pul oʻlchovi', () => {
    for (const p of PRICE0) if (p.lo != null) { expect(p.ref, p.k).toMatch(/^[a-z0-9.\- ·]+$/); }
    expect(estimate([{ k: 'maktab', q: 1 }]).lines[0].ref).toBe('anhor.uz');
    expect(estimate([{ k: 'maktab', q: 1 }], { prices: { maktab: { mid: 5e7 } } }).lines[0].ref).toBe('');
    expect(moneyScale(92e9)).toEqual({ div: 1e9, unit: 'mlrd' }); expect(moneyScale(54.3e6).unit).toBe('mln'); expect(moneyScale(130_000).unit).toBe('ming'); expect(moneyScale(950).unit).toBe('');
  });
});
