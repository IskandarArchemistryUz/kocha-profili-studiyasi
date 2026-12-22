import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { blankProject, type Project } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import { profileById, profileWidth } from '../../src/core/profiles';
import { cutSheet } from '../../src/core/streetcutsvg';
import type { KsStreet, KsZone } from '../../src/kochasoz/kssection';
import { kskArt, kskPlan, kskOpts, KSK_SCALES, type KskIn, type KskSide } from '../../src/chizmadon/albom/kskesim';
import { pxmm } from '../../src/chizmadon/albom/uslub';

/**
 * 22.12, egasining doimiy qoidasi: «Koʻcha kesimlarida umuman AI qilgan kesimlar koʻrinmasin. Koʻchasoz grafikasidagi kesimlar boʻlsin doim».
 * Kesimni faqat Koʻchasoz dvigateli chizadi (kochasoz/kssection.ts); u tayyor boʻlmasa — kutish yozuvi, oʻrniga boshqa sxema chizilmaydi.
 */
const tr = (s: string) => s, SRC = new URL('../../src/', import.meta.url), oqi = (f: string) => fs.readFileSync(new URL(f, SRC), 'utf8') as string;
const tomon = (dist: number, floors: number, depth = 16): KskSide => ({ dist, depth, floors, H: floors * 3.3, lv: Array.from({ length: floors + 1 }, (_, i) => i * 3.3), shop: false });
const KOD: Record<string, [string, string]> = { trotuar: ['piy', 'P'], yashil: ['yash', 'B2'], velo: ['velo', 'V'], parkovka: ['park', 'PK'], qatnov: ['qat', 'H'], ajratuvchi: ['med', 'AJ'], avtobus: ['bus', 'A'], tramvay: ['tram', 'T'] };
/** Koʻchasoz natijasining oʻrnini bosadigan namuna: qatlam belgisi va profil zonalari */
function namuna(K: KskIn): KsStreet {
  const [a, b] = kskOpts(K).front!, z = (k: string, w: number, code: string): KsZone => ({ k, w, code, c: '#dddddd' });
  const zones = [...(a > 0.05 ? [z('front', a, 'B3')] : []), ...K.profile.parts.map(p => z(KOD[p.k][0], p.w, KOD[p.k][1])), ...(b > 0.05 ? [z('front', b, 'B3')] : [])];
  return { g: '<path data-koʻchasoz="1" d="M0 0h10"/>', x0: 150, px: 20, G: 400, rl: profileWidth(K.profile), fill: {}, zona: [], zones, names: Object.fromEntries(zones.map(q => [q.code, `nomi ${q.code}`])) };
}
function loyiha(profil: string): Project {
  const d = blankProject(), fr = frame(d.origin), g = (x: number, y: number) => fr.toGeo([x, y]), box = (x0: number, y0: number, x1: number, y1: number) => [g(x0, y0), g(x1, y0), g(x1, y1), g(x0, y1)];
  return { ...d, streets: [{ id: 's1', axis: [g(0, 0), g(200, 0)], profile: profil }] as Project['streets'], cuts: [{ id: 'c1', street: 's1', t: 100, label: 'A' }],
    buildings: [{ id: 'n', footprint: box(80, 40, 120, 56), floors: 9, nonRes: 0, use: 'turar' }, { id: 's', footprint: box(80, -56, 120, -40), floors: 5, nonRes: 0, use: 'turar' }] as Project['buildings'] };
}

describe('Koʻcha kesimi — faqat Koʻchasoz grafikasi (22.12)', () => {
  it('dvigatel tayyor emas: albom sahifasi va varaqda kutish yozuvi, sxema yoʻq', () => {
    const K: KskIn = { profile: profileById('turar-20'), left: tomon(8, 5), right: tomon(6, 9) }, A = kskArt(K, { w: 800, h: 420, mm: pxmm(), tr, uid: 'x' });
    expect(A.ready).toBe(false); expect(A.svg).toContain('data-ks-wait'); expect(A.svg).toContain('Koʻcha kesimi Koʻchasozda chizilmoqda…');
    expect(A.svg, 'oʻrniga chizilgan kesim yoʻq').not.toMatch(/<path|<use|data-cut-ks|data-cut-bld|QCh/);
    const D = loyiha('turar-20'), P = kskPlan(D, 'c1', tr)!; expect(P.svg).toContain('data-ks-wait'); expect(P.svg).not.toMatch(/data-cut-ks|<use/);
    const V = cutSheet(D, 'c1', tr, 380, 250).body(0, 0, 380, 250);
    expect(V).toContain('data-ks-wait'); expect(V).not.toContain('data-cut-ks');
    for (const r of V.match(/<rect data-cut-part[^>]*>/g) ?? []) expect(r, 'qism toʻrtburchaklari koʻrinmas (faqat tanlash uchun)').toContain('fill="none" stroke="none"');
  });
  for (const [id, l, r] of [['turar-20', tomon(8, 5), tomon(6, 9)], ['magistral-45', tomon(10.7, 7), tomon(14.9, 7)], ['mahalla-15', tomon(3, 4), null], ['magistral-45', tomon(30, 25), tomon(5, 12)]] as [string, KskSide, KskSide | null][])
    it(`${id}, ${l.floors} va ${r?.floors ?? 'binosiz'} qavat: Koʻchasoz qatlami oʻz oʻrnida va standart masshtabda, oʻlchamlar zanjiri toʻliq`, () => {
      const K: KskIn = { profile: profileById(id), left: l, right: r }, ks = namuna(K), mm = pxmm(), A = kskArt(K, { w: 950, h: 520, mm, tr, uid: 'x', ks }), W = profileWidth(K.profile);
      expect(A.ready).toBe(true); expect(KSK_SCALES).toContain(A.N); expect(A.svg).not.toMatch(/NaN|undefined|Infinity|data-ks-wait/);
      const s = 1000 * mm / A.N, m = /<g data-cut-ks="1" transform="translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)">(.*?)<\/g>/.exec(A.svg)!;
      expect(m[4], 'qatlam Koʻchasozniki, oʻzgarmagan').toBe(ks.g); expect(Number(m[3]) * ks.px, '1 m').toBeCloseTo(s, 2);
      // qizil chiziqlar orasi = profil eni; Koʻchasoz chizmasi chap binodan boshlanadi
      const qz = [...A.svg.matchAll(/<path d="M([\d.]+) [\d.]+V[\d.]+" fill="none" stroke="#c0392b"/g)].map(q => Number(q[1])); expect(qz.length).toBe(2);
      expect((qz[1] - qz[0]) / s).toBeCloseTo(W, 1); expect(Number(m[1]) + ks.x0 * Number(m[3])).toBeCloseTo(qz[0] - ks.zones.filter(z => z.k === 'front' && ks.zones[0] === z).reduce((t, z) => t + z.w, 0) * s, 0);
      expect(A.svg).toContain(`Qizil chiziqlar orasi`); expect((A.svg.match(/data-cut-bld=/g) ?? []).length).toBe(r ? 2 : 1);
      for (const q of new Set(ks.zones.map(z => z.code))) expect(A.svg, `zona kodi ${q}`).toContain(`>${q}</text>`);
    });
  it('manba kodida koʻcha kesimini chizadigan boshqa joy yoʻq', () => {
    const albom = (fs.readdirSync(new URL('chizmadon/albom/', SRC)) as string[]).filter(f => f.endsWith('.ts'));
    expect(albom.filter(f => /cutGeom\(/.test(oqi(`chizmadon/albom/${f}`))).sort(), 'kesim geometriyasini faqat shular oladi').toEqual(['kocha.ts', 'kskesim.ts']);
    expect(oqi('chizmadon/albom/kocha.ts')).toMatch(/kskArt\(/); expect(oqi('chizmadon/albom/kocha.ts')).not.toMatch(/uaSil\(|uaDefs\(|CUT_COL/);
    expect(oqi('chizmadon/albom/kskesim.ts')).toMatch(/ksStreetCached/); expect(oqi('core/streetcutsvg.ts')).toMatch(/ksStreetCached/);
  });
});
