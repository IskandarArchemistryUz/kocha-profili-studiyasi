import { describe, it, expect } from 'vitest';
import { rakurslar, rakurslarQosh, inCone, clear, treeBlock, RK_NOM, RK_QOSH, type RkBld, type RkStreet } from '../../src/scene/rakurslar';

/** 2 × 3 bino, bitta koʻcha (x oʻqi boʻylab 300 m, 20 m), binolar koʻchaning shimolida; 2-guruh — hovli */
function korpus(): { b: RkBld[]; s: RkStreet[] } {
  const sq = (x: number, y: number, w = 24, d = 14): [number, number][] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  const b: RkBld[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const r = sq(40 + i * 60, 20 + j * 50), c: [number, number] = [52 + i * 60, 27 + j * 50];
    b.push({ id: `b${i}${j}`, r, top: 18 + i * 6, c, grp: j ? 'g2' : 'g1', floors: 6 + i * 2 });
  }
  b.push({ id: 'b9', r: sq(100, 120), top: 24, c: [112, 127], grp: 'g2', floors: 8 });
  return { b, s: [{ id: 's1', a: [[0, 0], [300, 0]], w: 20 }] };
}

describe('rakurslar: 6 kanon kamera haqiqiy geometriyadan', () => {
  it('6 ta kamera, tartib va nomlar; boʻsh sahnada — hech narsa', () => {
    const { b, s } = korpus(), cams = rakurslar(b, s, 225);
    expect(cams.map(c => c.id)).toEqual(['kocha', 'hovli', 'balkon', 'detal', 'dron', 'qush']);
    for (const c of cams) { expect(c.nom).toBe(RK_NOM[c.id]); expect(c.hint.length).toBeGreaterThan(40); expect(c.hint.length).toBeLessThan(900); }
    expect(rakurslar([], s)).toEqual([]);
  });
  it('koʻcha: koʻz balandligi 1,6 m, 2 nuqtali, qatnov qismidan (oʻqdan 2 m, binolarga qarshi tomonda), kadrda binolar bor', () => {
    const { b, s } = korpus(), k = rakurslar(b, s)[0];
    expect(k.pos[1]).toBeCloseTo(1.6); expect(k.lens).toBe(28); expect(k.two).toBe(true);
    expect(k.pos[2]).toBeCloseTo(-2, 5);              // binolar y > 0 → kamera oʻqdan 2 m janubda (daraxt qatori ortida emas)
    expect(k.tgt[2]).toBeGreaterThan(k.pos[2]);       // binolar tomonga qaraydi
    expect(clear([k.pos[0], k.pos[2]], b)).toBe(true);
    expect(inCone(k, b, 140).length).toBeGreaterThanOrEqual(2);
    expect(k.facts.floorsMin).toBeGreaterThanOrEqual(6); expect(k.facts.buildings).toBeUndefined();
  });
  it('hovli va balkon — eng koʻp binoli guruh (g2) ichida; balkon hovliga qaragan fasadda, fasadga tik, old plan haqiqiy oʻlchamda', () => {
    const { b, s } = korpus(), [, h, bk] = rakurslar(b, s);
    const g2 = b.filter(x => x.grp === 'g2'), cx = g2.reduce((t, x) => t + x.c[0], 0) / g2.length, cy = g2.reduce((t, x) => t + x.c[1], 0) / g2.length;
    expect(Math.hypot(h.pos[0] - cx, h.pos[2] - cy)).toBeCloseTo(22, 0); expect(h.pos[1]).toBeCloseTo(1.6);
    expect(bk.pos[1]).toBeGreaterThanOrEqual(6); expect(bk.pos[1]).toBeLessThanOrEqual(16);
    // fasadga yopishgan: kamera g2 binosining devoridan 0,3 m tashqarida, bino ichida emas; qarash — fasadga tik va hovli markazi tomonga
    const f = bk.fg!; expect(f).toBeTruthy(); expect(f.d).toBeGreaterThanOrEqual(1); expect(f.d).toBeLessThanOrEqual(2);   // egasi: balkon chiqishi 1–2 m
    expect(Math.hypot(bk.pos[0] - f.at[0], bk.pos[2] - f.at[1])).toBeCloseTo(0.3, 5);
    expect(clear([bk.pos[0], bk.pos[2]], b, 0.2)).toBe(true); expect(clear([f.at[0] - f.n[0] * 0.5, f.at[1] - f.n[1] * 0.5], g2, 0)).toBe(false);
    const dx = bk.tgt[0] - bk.pos[0], dy = bk.tgt[2] - bk.pos[2], dl = Math.hypot(dx, dy);
    expect((dx * f.n[0] + dy * f.n[1]) / dl).toBeCloseTo(1, 5);
    const cl = Math.hypot(cx - bk.pos[0], cy - bk.pos[2]); expect(((cx - bk.pos[0]) * f.n[0] + (cy - bk.pos[2]) * f.n[1]) / cl).toBeGreaterThan(0.6);
    expect(bk.pos[1] - f.y).toBeCloseTo(1.6, 5); expect(bk.tgt[1]).toBeLessThan(bk.pos[1]);   // koʻz balkon polidan 1,6 m, sal pastga
  });
  it('detal — eng baland binoning ochiq uzun fasadi, devordan 12–26 m, 20 mm; dron quyosh tomondan 100 m, 35°; qush oʻq boʻylab 180 m', () => {
    const { b, s } = korpus(), [, , , d, dr, q] = rakurslar(b, s, 225);
    const tall = b.slice().sort((p, r) => r.top - p.top)[0];
    expect(d.lens).toBe(20); expect(d.pos[1]).toBeCloseTo(1.2); expect(d.facts.floorsMax).toBe(tall.floors); expect(d.tgt[1]).toBeLessThanOrEqual(tall.top * 0.55 + 1e-9);
    // 16.12: qiyalik ≤ 18° — kadr pastida yer koʻrinadi (46 m binoda 40° edi)
    expect(Math.atan2(d.tgt[1] - d.pos[1], Math.hypot(d.tgt[0] - d.pos[0], d.tgt[2] - d.pos[2])) * 180 / Math.PI).toBeLessThanOrEqual(18 + 1e-6);
    const hi = rakurslar(b.map(x => x === tall ? { ...x, top: 46.2, floors: 15 } : x), s, 225)[3];
    expect(Math.atan2(hi.tgt[1] - hi.pos[1], Math.hypot(hi.tgt[0] - hi.pos[0], hi.tgt[2] - hi.pos[2])) * 180 / Math.PI).toBeCloseTo(18, 3);
    const P: [number, number] = [d.pos[0], d.pos[2]];
    expect(clear(P, b, 4)).toBe(true);                // bino ichida emas, devorlardan ≥ 4 m
    const ys = tall.r.map(p => p[1]), xs = tall.r.map(p => p[0]);
    const dy = Math.max(Math.min(...ys) - P[1], P[1] - Math.max(...ys)), dx = Math.max(Math.min(...xs) - P[0], P[0] - Math.max(...xs));
    expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(12 - 1e-6); expect(Math.max(dx, dy)).toBeLessThanOrEqual(26 + 1e-6);
    expect(dy).toBeGreaterThan(dx);                   // uzun (24 m) fasad qarshisida, torets (14 m) emas
    expect(dr.pos[1]).toBe(100); const cx = b.reduce((t, x) => t + x.c[0], 0) / b.length;
    expect(dr.pos[0]).toBeLessThan(cx);                // 225° — janubi-gʻarbdan (x kamayadi)
    expect(Math.hypot(dr.pos[0] - dr.tgt[0], dr.pos[2] - dr.tgt[2])).toBeCloseTo(100 / Math.tan(35 * Math.PI / 180), 3);
    expect(dr.facts.buildings).toBe(7); expect(q.facts.buildings).toBe(7);
    expect(q.pos).toEqual([-160, 180, 0]); expect(q.tgt).toEqual([150, 0, 0]); expect(q.lens).toBe(50);
  });
  it('clear: bino ichi va devor yaqini — yoʻq; ochiq joy — ha', () => {
    const { b } = korpus();
    expect(clear([52, 27], b)).toBe(false); expect(clear([40, 18.5], b)).toBe(false); expect(clear([40, 10], b)).toBe(true);
  });
  it('koʻcha yoʻq — xayoliy oʻq qamrov chetidan tashqarida; yopiq perimetr blokda ham 6 ta kamera, hech biri bino ichida emas', () => {
    const { b } = korpus(), cams = rakurslar(b, [], 180);
    expect(cams).toHaveLength(6); expect(cams[5].pos[1]).toBe(180);
    expect(cams[0].pos[1]).toBeCloseTo(1.6); expect(clear([cams[0].pos[0], cams[0].pos[2]], b)).toBe(true);
    expect(cams[0].pos[2]).toBeLessThan(20);          // binolar y ≥ 20 — kamera janubiy chetdan tashqarida
    // yopiq halqa (4 devor) — koʻcha yoʻq
    const ring: RkBld[] = [
      { id: 'n', r: [[0, 86], [100, 86], [100, 100], [0, 100]], top: 21, c: [50, 93], grp: 'g', floors: 7 },
      { id: 's', r: [[0, 0], [100, 0], [100, 14], [0, 14]], top: 21, c: [50, 7], grp: 'g', floors: 7 },
      { id: 'w', r: [[0, 14], [14, 14], [14, 86], [0, 86]], top: 21, c: [7, 50], grp: 'g', floors: 7 },
      { id: 'e', r: [[86, 14], [100, 14], [100, 86], [86, 86]], top: 21, c: [93, 50], grp: 'g', floors: 7 },
    ];
    const rc = rakurslar(ring, []);
    expect(rc.map(c => c.id)).toEqual(['kocha', 'hovli', 'balkon', 'detal', 'dron', 'qush']);
    for (const c of rc) expect(ring.some(x => { const xs = x.r.map(p => p[0]), ys = x.r.map(p => p[1]); return c.pos[0] > Math.min(...xs) && c.pos[0] < Math.max(...xs) && c.pos[2] > Math.min(...ys) && c.pos[2] < Math.max(...ys) && c.pos[1] < x.top; })).toBe(false);
  });
  it('qoʻshimcha 6 kadr: tartib, nom, prompt ≤ 900; oqshom/tun — balkon/koʻcha kamerasi; xona va kirish — boshqa fasadlar; kesim chap tomoni hovli', () => {
    const { b, s } = korpus(), base = rakurslar(b, s), q = rakurslarQosh(b, s);
    expect(q.map(c => c.id)).toEqual(RK_QOSH);
    for (const c of q) { expect(c.nom).toBe(RK_NOM[c.id]); expect(c.hint.length).toBeGreaterThan(40); expect(c.hint.length).toBeLessThan(900); }
    const by = Object.fromEntries(q.map(c => [c.id, c])), bk = base[2], k = base[0];
    expect(by.kech.pos).toEqual(bk.pos); expect(by.kech.fg).toEqual(bk.fg); expect(by.kech.hint).not.toBe(bk.hint);
    expect(by.tun.pos).toEqual(k.pos); expect(by.tun.two).toBe(true);
    // xona: fasaddan 2,3 m (xona 2 m dan), gorizontal qarash, 20 mm, old plan 'xona' (chuqurligi 5,5 m), balkondan boshqa joyda, 1 → 3-qavat
    const x = by.ichkari, f = x.fg!; expect(f.kind).toBe('xona'); expect(x.lens).toBe(20); expect(x.tgt[1]).toBeCloseTo(x.pos[1]);
    expect(Math.hypot(x.pos[0] - f.at[0], x.pos[2] - f.at[1])).toBeCloseTo(2.3, 5); expect(f.z0).toBe(2); expect(x.pos[1] - f.y).toBeCloseTo(1.5);   // 16.12: fasad balkonlari xona ichiga kirmasin
    expect(Math.hypot(f.at[0] - bk.fg!.at[0], f.at[1] - bk.fg!.at[1])).toBeGreaterThan(6);
    expect(clear([x.pos[0], x.pos[2]], b, 0.2)).toBe(true);
    // kirish: odam boʻyi, fasad oldi ochiq, binolarga tiqilmagan
    expect(by.kirish.pos[1]).toBeCloseTo(1.6); expect(clear([by.kirish.pos[0], by.kirish.pos[2]], b, 2)).toBe(true);
    // kesim: hovli markazidan oʻtadi; kamera kesilgan (oʻng) tomonda, chap tomonga qaraydi
    const c = by.kesimp, cut = c.cut!, d = [cut.b[0] - cut.a[0], cut.b[1] - cut.a[1]], left = (p: number[]) => d[0] * (p[1] - cut.a[1]) - d[1] * (p[0] - cut.a[0]);
    expect(left([c.pos[0], c.pos[2]])).toBeLessThan(0); expect(left([c.pos[0] + (c.tgt[0] - c.pos[0]) * 2, c.pos[2] + (c.tgt[2] - c.pos[2]) * 2])).toBeGreaterThan(0);
    expect(by.akso.axo).toBe(true);
    expect(rakurslarQosh([], s)).toEqual([]);
  });
  it('hovli: old plandagi daraxt toji kadrni toʻsmasin (16.12, saytda sinov) — kamera boshqa nuqtaga oʻtadi, toʻsish kamayadi', () => {
    const { b, s } = korpus(), h0 = rakurslar(b, s)[1];
    const d: [number, number] = [h0.tgt[0] - h0.pos[0], h0.tgt[2] - h0.pos[2]], m = Math.hypot(d[0], d[1]);
    // toj kameradan 5 m oldinda, radius 3 m
    const T = [{ p: [h0.pos[0] + d[0] / m * 5, h0.pos[2] + d[1] / m * 5] as [number, number], r: 3 }];
    expect(treeBlock([h0.pos[0], h0.pos[2]], d, 24, T)).toBeGreaterThan(0.4);
    const h1 = rakurslar(b, s, 225, T)[1], d1: [number, number] = [h1.tgt[0] - h1.pos[0], h1.tgt[2] - h1.pos[2]];
    expect(Math.hypot(h1.pos[0] - h0.pos[0], h1.pos[2] - h0.pos[2])).toBeGreaterThan(3);
    expect(treeBlock([h1.pos[0], h1.pos[2]], d1, 24, T)).toBeLessThan(0.1);
    expect(clear([h1.pos[0], h1.pos[2]], b)).toBe(true); expect(h1.pos[1]).toBeCloseTo(1.6);
    expect(rakurslar(b, s, 225, [])[1].pos).toEqual(h0.pos);   // daraxtsiz — avvalgidek
  });
});
