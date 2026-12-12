import { describe, it, expect } from 'vitest';
import { kadastrUrl, parseKadastr, fetchKadastr, kadastrLayer, kdModePatch, kdModeOf, kdTuri, kdRing, isKadastrLayer, KADASTR_SITE, KD_PAGE, KD_MAX_PAGES, KD_YAKKA, KD_KOP, KD_NOTURAR, KD_YER, KD_LINE } from '../../src/context/kadastr';
import type { BBox } from '../../src/context/osm';

/** Yer uchastkalari (open.ngis.uz, UZKAD), 09.12.2026. Namuna — 08.12 dagi haqiqiy javobdan (kadastr raqami va ID larsiz), koordinatalar qisqartirilgan */
const NOT = (desc: string, cat: string, ring: number[][], id: number) => ({ type: 'Feature', id, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
  properties: { id, property_kind: 'prop_kind_nonresidential', land_fund_category_description: cat, land_fund_type_description: desc, district_name: 'Yunusobod tumani' } });
const SANOAT = "Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga mo'ljallangan yerlar", AHOLI = "Aholi punktlarining (shaharlar, posyolkalar va qishloq aholi punktlarining) yerlari";
const YAKKA = { type: 'Feature', id: 7, geometry: { type: 'Polygon', coordinates: [[[69.23737157685345, 41.39481452136598], [69.23739219947745, 41.39454181166216], [69.2376300697714, 41.39455348618048], [69.23760713308725, 41.39482470788641], [69.23737157685345, 41.39481452136598]]] },
  properties: { id: 7, property_kind: 'prop_kind_private_house', land_fund_category_description: AHOLI, land_fund_type_description: "Shahar va poselkadagi Yakka tartibdagi uylar bilan band bo'lgan yerlar", district_name: 'Yunusobod tumani', mahalla_name: 'Sinov MFY' } };
const IJT = NOT('Ijtimoiy soha obyektlari yerlari', SANOAT, [[69.27857, 41.31271], [69.27836, 41.31277], [69.27783, 41.31285], [69.27697, 41.31209], [69.27809, 41.31176]], 1);
const YOL = NOT("Avtomobil yo'llari yerlari", SANOAT, [[69.2805, 41.30986], [69.2782, 41.31028], [69.2782, 41.31026], [69.2805, 41.30984]], 2);
const BB: BBox = [41.31, 69.277, 41.3135, 69.2815];

describe('manzil', () => {
  it('UZKAD qatlami, quti [gʻarb, janub, sharq, shimol], faqat kerakli maydonlar, sahifa', () => {
    const u = new URL(kadastrUrl('NOTURAR_UZKAD_DB16', BB, 4000));
    expect(u.origin + u.pathname).toBe('https://db.ngis.uz/db/rest/services/UZKAD/NOTURAR_UZKAD_DB16/MapServer/0/query');
    const q = u.searchParams;
    expect(q.get('geometry')).toBe('69.277000,41.310000,69.281500,41.313500');
    expect([q.get('inSR'), q.get('outSR'), q.get('f'), q.get('resultOffset'), q.get('resultRecordCount')]).toEqual(['4326', '4326', 'geojson', '4000', String(KD_PAGE)]);
    expect(q.get('outFields')).not.toMatch(/cadastral|sp_uid|sp_id|\*/);   // kadastr raqami va ichki ID lar soʻralmaydi
  });
});

describe('turar / noturar', () => {
  it('yakka uy, koʻp kvartirali (NOTURAR ichida boʻlsa ham), boʻsh yer, qolgani noturar', () => {
    expect(kdTuri('prop_kind_private_house', '')).toBe(KD_YAKKA);
    expect(kdTuri('prop_kind_nonresidential', "Koʻp kvartirali uylar bilan band boʻlgan yerlar")).toBe(KD_KOP);
    expect(kdTuri('prop_kind_nonresidential', "Ko'p qavatli turar joy binolari yerlari")).toBe(KD_KOP);
    expect(kdTuri('prop_kind_land', 'Shahar va poselkadagi umumiy foydalanish yerlari')).toBe(KD_YER);
    expect(kdTuri('prop_kind_nonresidential', "Avtomobil yo'llari yerlari")).toBe(KD_NOTURAR);
  });
});

describe('javobni oʻqish', () => {
  it('uchastka: turi, maqsad, toifa, tuman, mahalla, maydon (geometriyadan); halqa ochiq', () => {
    const r = parseKadastr({ type: 'FeatureCollection', features: [YAKKA] }, 'TURAR');
    expect(r.parcels).toHaveLength(1);
    const p = r.parcels[0];
    expect(p).toMatchObject({ turi: KD_YAKKA, maqsad: "Shahar va poselkadagi Yakka tartibdagi uylar bilan band bo'lgan yerlar", toifa: AHOLI, tuman: 'Yunusobod tumani', mahalla: 'Sinov MFY', src: 'TURAR' });
    expect(p.m2).toBeGreaterThan(590); expect(p.m2).toBeLessThan(602);   // portal namunasida ≈ 596,5 m²
    expect(p.polys[0][0]).toHaveLength(4);
  });
  it('takror (boshqa sahifada kelgan id) olinmaydi; buzuq geometriya tashlanadi; limit belgisi', () => {
    const seen = new Set<string>();
    parseKadastr({ features: [IJT] }, 'NOTURAR', seen);
    const r = parseKadastr({ features: [IJT, YOL, { id: 9, geometry: { type: 'Polygon', coordinates: [[[1, 2]]] }, properties: { id: 9 } }, { id: 10, geometry: null, properties: { id: 10 } }], exceededTransferLimit: true }, 'NOTURAR', seen);
    expect(r.parcels.map(p => p.maqsad)).toEqual(["Avtomobil yo'llari yerlari"]);
    expect(r.more).toBe(true);
    expect(parseKadastr('xato', 'TURAR').parcels).toEqual([]);
  });
});

describe('yuklash', () => {
  const resp = (fc: unknown, status = 200) => new Response(JSON.stringify(fc), { status, headers: { 'content-type': 'application/geo+json' } });
  it('ikkala qatlam, sahifalab; takror sahifa — toʻxtaydi', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => {
      urls.push(u); const q = new URL(u).searchParams, off = +q.get('resultOffset')!;
      if (u.includes('/TURAR_')) return resp({ features: [YAKKA] });
      return off === 0 ? resp({ features: [IJT], exceededTransferLimit: true }) : off === KD_PAGE ? resp({ features: [YOL], exceededTransferLimit: true }) : resp({ features: [YOL], exceededTransferLimit: true });
    }) as unknown as typeof fetch;
    const k = await fetchKadastr(BB, f);
    expect(k.parcels.map(p => p.src).sort()).toEqual(['NOTURAR', 'NOTURAR', 'TURAR']);
    expect(k.failed).toBe(0); expect(k.cut).toBe(false);
    expect(urls.filter(u => u.includes('/NOTURAR_'))).toHaveLength(3);   // 3-sahifada yangi obyekt yoʻq — toʻxtadi
  });
  it('sahifa chegarasi — «toʻliq emas»; bitta qatlam xato — qisman; ikkalasi xato — istisno', async () => {
    let i = 0;
    const many = (async (u: string) => (u.includes('/TURAR_') ? resp({ error: { code: 500 } }) : resp({ features: [NOT('Boshqa', SANOAT, [[0, 0], [0.001, 0], [0.001, 0.001]], ++i)], exceededTransferLimit: true }))) as unknown as typeof fetch;
    const k = await fetchKadastr(BB, many);
    expect(k.parcels).toHaveLength(KD_MAX_PAGES); expect(k.cut).toBe(true); expect(k.failed).toBe(1);
    await expect(fetchKadastr(BB, (async () => resp({}, 500)) as unknown as typeof fetch)).rejects.toThrow();
  });
});

describe('qatlam', () => {
  const k = { parcels: [...parseKadastr({ features: [YAKKA] }, 'TURAR').parcels, ...parseKadastr({ features: [IJT, YOL] }, 'NOTURAR').parcels], cut: false, failed: 0, at: '2026-12-09' };
  it('sukut — kontur: bitta kulrang, toʻldirishsiz; manba; pasport maydonlari', () => {
    const pl = kadastrLayer(k, 'Yer uchastkalari')!;
    expect(pl.meta).toMatchObject({ kind: 'yer', file: KADASTR_SITE, count: 3, colorBy: 'bir', color: KD_LINE, opacity: 0, catField: 'turi' });
    expect(isKadastrLayer(pl.meta)).toBe(true); expect(kdModeOf(pl.meta)).toBe('kontur');
    expect(pl.features[0].p).toEqual({ turi: KD_YAKKA, turar: 'turar', maqsad: "Shahar va poselkadagi Yakka tartibdagi uylar bilan band bo'lgan yerlar", toifa: AHOLI, maydon_m2: expect.any(Number), tuman: 'Yunusobod tumani', mahalla: 'Sinov MFY', qatlam: 'TURAR' });
    expect(Object.keys(pl.features[1].p)).not.toContain('mahalla');
    expect(kadastrLayer({ ...k, parcels: [] }, 'x')).toBeNull();
  });
  it('rang rejimlari: turar/noturar (doimiy ranglar), yer turi; oʻchirilgan toifa saqlanadi', () => {
    const pl = kadastrLayer(k, 'Y')!, fs = pl.features;
    const t = kdModePatch(pl.meta, fs, 'turi');
    expect(t).toMatchObject({ colorBy: 'toifa', catField: 'turi' }); expect(t.opacity).toBeGreaterThan(0);
    expect(t.cats!.map(c => [c.v, c.n])).toEqual([[KD_YAKKA, 1], [KD_NOTURAR, 2]]);
    const off = { catField: 'turi', cats: t.cats!.map(c => ({ ...c, on: c.v !== KD_NOTURAR })) };
    expect(kdModePatch(off, fs, 'kontur').cats!.find(c => c.v === KD_NOTURAR)!.on).toBe(false);
    const m = kdModePatch(off, fs, 'maqsad');
    expect(m.catField).toBe('maqsad'); expect(m.cats).toHaveLength(3); expect(m.cats!.every(c => c.on)).toBe(true);
    expect(kdModeOf({ colorBy: 'toifa', catField: 'maqsad' })).toBe('maqsad');
  });
  it('loyiha chegarasi: eng katta uchastkaning tashqi halqasi', () => {
    const fs = kadastrLayer(k, 'Y')!.features;
    expect(kdRing([fs[2], fs[1]])).toBe(fs[1].polys![0][0]);
    expect(kdRing([])).toBeNull();
  });
});
