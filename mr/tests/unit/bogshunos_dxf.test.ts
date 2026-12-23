import { beforeAll, describe, expect, it } from 'vitest';
import { boglar, etalon, hovli, yuza, type Maydon } from './bog_lib';
import { dxfModel, type DxfModel } from '../../src/bogshunos/dxfmodel';
import { dxfYoz } from '../../src/bogshunos/dxf';
import { balans } from '../../src/bogshunos/balans';
import { nets } from '../../src/bogshunos/nets';
import { plant } from '../../src/bogshunos/planting';
import { ZONES, type ZoneKind } from '../../src/bogshunos/catalog';
import { mpArea } from '../../src/bogshunos/masofa';
import { frame } from '../../src/core/geo';

/**
 * Qabul sinovi: DXF chizma (22.12.2026, 3-bosqich «Albom va smeta»). Loyihachi rejani AutoCAD yoki ArchiCAD da davom ettiradi, shuning uchun faylda
 * rasm emas, haqiqiy oʻlchamdagi obyektlar boʻlishi kerak: metrda, qatlamlarga ajratilgan, albomdagi bilan bir xil geometriya.
 */
const model = (H: Maydon, hov: boolean, til: 'uz' | 'ru' | 'en' = 'uz', v: 'A' | 'B' | 'C' = 'B'): DxfModel => dxfModel({ site: H.site, data: H.data, C: H.C, A: H.A, cls: H.cls, D: H.DO, chosen: v, til }, hov);
const nom = (M: DxfModel) => M.qatlam.map(q => q.n);
const sh = (M: DxfModel, q: RegExp) => M.shakl.filter(s => q.test(M.qatlam[s.q].n));
const uz = (g: [number, number][]) => g.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - g[i - 1][0], p[1] - g[i - 1][1]) : 0), 0);

describe('DXF: hovli', () => {
  let H: Awaited<ReturnType<typeof hovli>>, M: DxfModel;
  beforeAll(async () => { H = await hovli(etalon('etalon-yt'), 'hovli:1'); M = model(H, true); }, 60000);
  it('qatlamlar: chegara, uylar, yoʻlaklar, maydonchalar, ekish, tarmoqlar va jihozlar alohida', () => {
    const n = nom(M); for (const k of [/^Loyiha chegarasi$/, /^Uylar$/, /^Yoʻlaklar$/, /^Yoʻlak oʻqlari$/, /^Maydonchalar - /, /^Daraxtlar$/, /^Daraxtlar - yozuv$/, /^Butalar$/, /^Tarmoqlar - /, /^Yoritkichlar$/, /^Kirishlar$/]) expect(n.some(x => k.test(x)), String(k)).toBe(true);
    expect(new Set(n).size).toBe(n.length); for (const q of M.qatlam) expect(M.shakl.some(s => M.qatlam[s.q] === q), `boʻsh qatlam: ${q.n}`).toBe(true);   // boʻsh qatlam chizmani ifloslantiradi
  });
  it('maysa yopiq yuza boʻlib chiqadi va smetadagi hajmga teng: loyihachi uni qayta chizmaydi', () => { const B = balans(H.C, H.DO.B, true); expect(B.maysa).toBeGreaterThan(100); expect(mpArea(sh(M, /^Maysa$/).flatMap(s => (s.t === 'mp' ? [s.rings] : []))) / B.maysa).toBeCloseTo(1, 2); });
  it('geometriya metrda va albomdagi bilan bir xil: hudud, yoʻlak va maydoncha yuzasi', () => {
    const B = balans(H.C, H.DO.B, true), ch = sh(M, /^Loyiha chegarasi$/).find(s => s.t === 'pl')!; if (ch.t !== 'pl') throw 0; expect(ch.yopiq).toBe(true); expect(yuza([[ch.pts]])).toBeCloseTo(B.site, 0);
    const pave = sh(M, /^Yoʻlaklar$/).flatMap(s => (s.t === 'mp' ? [s.rings] : [])); expect(mpArea(pave) / mpArea(H.DO.B.V.pave!)).toBeCloseTo(1, 3);
    for (const [k, mp] of Object.entries(H.DO.B.V.prog)) if (mp.length && k !== 'yongin' && k !== 'tadbir' && ZONES[k as ZoneKind]) { const q = M.shakl.filter(s => s.t === 'mp' && M.qatlam[s.q].n === `${ZONES[k as ZoneKind].hab ? 'Ekish' : 'Maydonchalar'} - ${ZONES[k as ZoneKind].n}`).flatMap(s => (s.t === 'mp' ? [s.rings] : [])); expect(mpArea(q), k).toBeCloseTo(mpArea(mp), 0); }
  });
  it('har daraxt doira boʻlib chiqadi (toji yetuk oʻlchamda), yozuvida lotincha nom', () => {
    const PL = plant(H.C, H.A, H.DO.B, H.cls), d = sh(M, /^Daraxtlar$/).filter(s => s.t === 'ay'); expect(d.length).toBe(PL.trees.length * 2);   // toj va tana
    const y = sh(M, /^Daraxtlar - yozuv$/).map(s => (s.t === 'yoz' ? s.s : '')); expect(y.length).toBe(PL.trees.length); for (const t of PL.trees) expect(y).toContain(t.sp.lat);
  });
  it('tarmoq trassasi uzunligi hisobdagi bilan bir xil, har yoritkich bor', () => {
    const N = nets(H.C, H.A, H.DO.B, plant(H.C, H.A, H.DO.B, H.cls), H.data, H.site.kind, true), L = sh(M, /^Tarmoqlar - /).reduce((s, x) => s + (x.t === 'pl' ? uz(x.pts as [number, number][]) : 0), 0);
    expect(L / N.routes.reduce((s, r) => s + r.lines.reduce((a, l) => a + uz(l as [number, number][]), 0), 0)).toBeCloseTo(1, 3); expect(sh(M, /^Yoritkichlar$/).filter(s => s.t === 'ay').length).toBe(N.lamps.length);
  });
  it('uylar balandligi bilan (3D koʻrinishda hajm), qavati yozilgan', () => { const u = sh(M, /^Uylar$/); expect(u.some(s => s.t === 'pl' && (s.bal ?? 0) >= 9)).toBe(true); expect(u.some(s => s.t === 'yoz' && /\d+ qavat/.test(s.s))).toBe(true); });
  it('ruscha va inglizcha: qatlam nomi va yozuvlarda oʻzbekcha harf qolmaydi, geometriya oʻzgarmaydi', () => {
    for (const t of ['ru', 'en'] as const) { const R = model(H, true, t); expect(R.shakl.length).toBe(M.shakl.length); const q = [...nom(R), ...R.shakl.flatMap(s => (s.t === 'yoz' ? [s.s] : []))].filter(x => !x.includes(H.site.name)); expect(q.filter(x => /[ʻʼ]/.test(x.replace('Bogʻshunos', '')))).toEqual([]); expect(nom(R).join('|')).toMatch(t === 'ru' ? /Дорожки/ : /Paths/); if (t === 'en') expect(q.join('|')).not.toMatch(/[а-яё]/i); }
  });
  it('Master reja koordinatasida: burchaklar Master reja DXF fayli bilan ustma-ust tushadi (1 sm gacha)', () => {
    const asos: [number, number] = [H.site.origin[0] + 0.004, H.site.origin[1] - 0.003], K = dxfModel({ site: H.site, data: H.data, C: H.C, A: H.A, cls: H.cls, D: H.DO, chosen: 'B' }, true, asos), c = sh(K, /^Loyiha chegarasi$/)[0]; if (c.t !== 'pl') throw 0;
    const F0 = frame(H.site.origin), F1 = frame(asos); c.pts.forEach((p, i) => { const q = F1.toLocal(F0.toGeo(H.site.boundary[i])); expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(0.01); }); expect(Math.hypot(c.pts[0][0] - H.site.boundary[0][0], c.pts[0][1] - H.site.boundary[0][1])).toBeGreaterThan(300);
    expect(sh(K, /^Yozuvlar$/).some(s => s.t === 'yoz' && s.s.includes(asos[1].toFixed(6)))).toBe(true);
  });
  it('AutoCAD ochadigan fayl: metr, takrorlanmas tutqichlar, qatlam nomida taqiqlangan belgi yoʻq, hamma obyekt faylda', async () => {
    const s = await dxfYoz(M), L = s.split('\r\n'), P: [string, string][] = []; for (let i = 0; i + 1 < L.length; i += 2) P.push([L[i].trim(), L[i + 1]]);
    expect(P[P.length - 1]).toEqual(['0', 'EOF']); const iu = P.findIndex(p => p[0] === '9' && p[1] === '$INSUNITS'); expect(P[iu + 1][1].trim()).toBe('6');
    const h = P.filter(p => p[0] === '5' || p[0] === '105').slice(1).map(p => p[1]); expect(new Set(h).size).toBe(h.length);
    const ly = P.filter((p, i) => p[0] === '2' && P.slice(Math.max(0, i - 5), i).some(q => q[1] === 'AcDbLayerTableRecord')).map(p => p[1]); expect(ly.length).toBeGreaterThan(8); for (const n of ly) expect(n).not.toMatch(/[<>/\\":;?*|=`,]/);
    const ent = (t: string) => P.filter(p => p[0] === '0' && p[1] === t).length; expect(ent('CIRCLE')).toBe(M.shakl.filter(x => x.t === 'ay').length); expect(ent('TEXT')).toBe(M.shakl.filter(x => x.t === 'yoz').length); expect(ent('HATCH')).toBeGreaterThan(3); expect(ent('LWPOLYLINE')).toBeGreaterThan(20);
    const st = P.findIndex(p => p[1] === 'AcDbTextStyleTableRecord'); expect(P.slice(st, st + 12).find(p => p[0] === '3')![1]).toBe('arial.ttf');   // txt.shx da «ʻ» yoʻq
    expect(s).toContain('WGS84'); expect(s).not.toMatch(/NaN|undefined|Infinity/);
  }, 30000);
});

describe('DXF: oʻqiladigan chizma', () => {
  it('sarlavha hamma narsadan pastda, bir nuqtadagi ulanish yozuvlari ustma-ust emas, qatlam nomida maʼno saqlanadi', async () => {
    const H = await hovli(etalon('etalon-yt'), 'hovli:1'), M = model(H, true), y = sh(M, /^Yozuvlar$/).flatMap(s => (s.t === 'yoz' && s.chap ? [s.p[1]] : []));
    const boshqa = M.shakl.filter(s => !(s.t === 'yoz' && s.chap)).flatMap(s => (s.t === 'pl' ? s.pts : s.t === 'mp' ? s.rings.flat() : s.t === 'ay' ? [s.c] : [s.p])).map(p => p[1]); expect(Math.max(...y)).toBeLessThan(Math.min(...boshqa) - 1);
    const n = sh(M, /^Tarmoqlar - yozuv$/).flatMap(s => (s.t === 'yoz' ? [s.p] : [])); for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) expect(Math.abs(n[i][1] - n[j][1]) > 0.6 || Math.abs(n[i][0] - n[j][0]) > 8, `${n[i]} ~ ${n[j]}`).toBe(true);
    const s = await dxfYoz(M); expect(s).toContain('0.4 kV'); expect(s).not.toContain(' 04 kV');
  }, 60000);
});

describe('DXF: bogʻ', () => {
  it.each(boglar().slice(0, 2))('$name: yoʻl turlari alohida qatlamda, suv va mavjud daraxtlar bor', ({ yukla }) => {
    const H = yukla(), M = model(H, false), n = nom(M); expect(n.filter(x => /^Yoʻlaklar - /.test(x)).length).toBeGreaterThan(1); expect(n).toContain('Loyiha chegarasi'); if (H.C.lakes.length) expect(n).toContain('Suv');
    for (const s of M.shakl) { const p = s.t === 'pl' ? s.pts : s.t === 'mp' ? s.rings.flat() : s.t === 'ay' ? [s.c] : [s.p]; for (const q of p) if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) throw new Error(`son emas: ${M.qatlam[s.q].n}`); }
  }, 60000);
});
