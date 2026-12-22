import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { aksoDoc, aksoPage, atrofKadr, umumiyKadr, yirikKadr, yirikPage, YW, YX, type AksoBelgi, type AksoDoc, type AksoKind } from '../../src/chizmadon/albom/akso';
import { axoXY, insideR, type AxoKadr } from '../../src/core/axokadr';
import { mpx, num, PH, PW, tw } from '../../src/chizmadon/albom/uslub';
import { kattaDoc } from './kattadoc';

/**
 * 22.12 (egasi: «aksonometriyada aniq chiroyli koʻrinmayapti model… modelni yaxshiroq koʻrsatish kerak»). Aksonometriya sahifasi: model sahifani
 * toʻldiradi, yozuvlar uning ustiga tushmaydi, maʼlumot va belgilar boʻsh burchakda; surat tayyor boʻlguncha — kontur va aniq belgi.
 */
type XY = [number, number];
interface Rect { x: number; y: number; w: number; h: number }
interface Matn { s: string; x0: number; x1: number; y0: number; y1: number; halo: boolean }
const DIR = new URL('../fixtures/etalon/', import.meta.url), tr = (s: string) => s;
const files = (fs.readdirSync(DIR) as string[]).filter(f => f.endsWith('.archemistry.json'));
const at = (t: string, k: string) => new RegExp(` ${k}="([^"]*)"`).exec(t)?.[1];
/** surilgan guruh (chizgʻich) ichidagi yozuvlar sahifa koordinatasiga */
const tekis = (svg: string) => svg.replace(/<g transform="translate\(([\d.-]+) ([\d.-]+)\)">((?:(?!<\/?g)[\s\S])*)<\/g>/g, (_, dx, dy, ich: string) => ich.replace(/<text x="([\d.-]+)" y="([\d.-]+)"/g, (_m, x, y) => `<text x="${Number(x) + Number(dx)}" y="${Number(y) + Number(dy)}"`));
/** SVG yozuvlari chegarasi (eni — tw taxmini, lotinda ≈ 10 % keng) */
const matnlar = (svg: string): Matn[] => [...tekis(svg).matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map(([, t, s]) => {
  const x = Number(at(t, 'x')), y = Number(at(t, 'y')), fs0 = Number(at(t, 'font-size')), w = tw(s, fs0) * 0.88, a = at(t, 'text-anchor');
  const x0 = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x; return { s, x0, x1: x0 + w, y0: y - fs0 * 0.72, y1: y + 1, halo: / stroke="#fff/.test(t) };
});
const surat = (svg: string): Rect => { const t = /<image([^>]*)>/.exec(svg)![1]; return { x: Number(at(t, 'x')), y: Number(at(t, 'y')), w: Number(at(t, 'width')), h: Number(at(t, 'height')) }; };
/** binolarning ekrandagi yuzalari (devor va tomlar) */
const yuzalar = (D: AksoDoc, K: AxoKadr, R: Rect): XY[][] => D.blds.flatMap(b => {
  const P = (p: XY, z: number): XY => { const q = axoXY(K, [p[0], p[1], z]); return [R.x + q[0] * R.w, R.y + q[1] * R.h]; };
  return [b.r.map(p => P(p, b.z1)), ...b.r.map((p, i) => { const q = b.r[(i + 1) % b.r.length]; return [P(p, b.z0), P(q, b.z0), P(q, b.z1), P(p, b.z1)]; })];
});
const tegadi = (m: Matn, F: XY[][]): boolean => {
  const N = 6, pts: XY[] = []; for (let i = 0; i <= N; i++) for (const y of [m.y0, (m.y0 + m.y1) / 2, m.y1]) pts.push([m.x0 + (m.x1 - m.x0) * i / N, y]);
  return F.some(f => pts.some(p => insideR(p, [f])) || f.some(p => p[0] > m.x0 && p[0] < m.x1 && p[1] > m.y0 && p[1] < m.y1));
};
const BELGI: AksoBelgi = { title: 'Qavatlar soni', rows: [3, 5, 9, 12, 16].map(n => [{ color: 0xccd2d8, label: `${n} qavatgacha` }, '12']) as AksoBelgi['rows'] };

describe('Aksonometriya sahifasi (22.12)', () => {
  const ochish = (f: string) => importJSON(fs.readFileSync(new URL(f, DIR), 'utf8'), () => 'etalon');
  for (const [nom, doc] of [...files.map(f => [f.replace('.archemistry.json', ''), ochish(f)] as const), ['katta mavze (etalon-mu × 9)', kattaDoc(ochish('etalon-mu.archemistry.json'))] as const]) {
    const D = aksoDoc(doc)!, K = umumiyKadr(D);
    it(`${nom}: yozuv, maʼlumot va belgilar bino ustiga tushmaydi, sahifadan chiqmaydi`, () => {
      for (const [kind, leg] of [['oq', null], ['fasad', null], ['qavatlilik', BELGI], ['funksiya', BELGI]] as [AksoKind, AksoBelgi | null][]) {
        const svg = aksoPage(D, kind, K, 'data:,', leg, tr), R = surat(svg), F = yuzalar(D, K, R), M = matnlar(svg);
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        expect(R.w / PW, `${kind}: surat sahifaning kamida 80 % i`).toBeGreaterThan(0.8);
        expect(M.length).toBeGreaterThan(4);
        expect(M.filter(m => tegadi(m, F)).map(m => `${kind}: ${m.s}`), 'bino ustidagi yozuvlar').toEqual([]);
        expect(M.filter(m => m.x0 < -2 || m.x1 > PW + 24 || m.y0 < -6 || m.y1 > PH + 18).map(m => `${kind}: ${m.s}`), 'sahifadan chiqqan yozuvlar').toEqual([]);
        if (leg) for (const [q] of leg.rows) expect(svg).toContain(`>${q.label}<`);
      }
    });
    it(`${nom}: surat tayyor boʻlmasa — uchastka va binolar konturi; kutilyapti (belgi bilan) va olinmadi (belgisiz) ajraladi`, () => {
      const kut = aksoPage(D, 'oq', K, null, null, tr), yoq = aksoPage(D, 'oq', K, '', null, tr), bor = aksoPage(D, 'oq', K, 'data:,', null, tr);
      expect(kut).toContain('data-akso-wait'); expect(kut).toContain('Surat tayyorlanmoqda'); expect(kut).not.toContain('<image');
      expect(yoq).not.toContain('data-akso-wait'); expect(yoq).not.toContain('Surat tayyorlanmoqda'); expect(yoq).not.toContain('<image');
      expect(bor).toContain('<image'); expect(bor).not.toContain('data-akso-wait');
      for (const s of [kut, yoq]) expect((s.match(/fill="#fff" stroke="[^"]+" stroke-width="\.5"\/>/g) ?? []).length, 'har bino konturi').toBeGreaterThanOrEqual(D.blds.length);
    });
    const Y = yirikKadr(D, K);
    if (Y) it(`${nom}: yirik koʻrinish — 1 : ${Y.N}, surat eni masshtabga aynan mos, roʻyxatdagi har raqam suratda bor`, () => {
      const svg = yirikPage(D, Y.K, Y.N, 'data:,', tr), R = surat(svg), M = matnlar(svg);
      expect(R).toEqual({ x: YX, y: 0, w: YW, h: PH });
      expect(R.w / Y.K.w, 'px / m').toBeCloseTo(mpx(Y.N), 6);
      expect(svg).toContain(`1 : ${num(Y.N)}`);
      const raqam = M.filter(m => /^[1-9]$/.test(m.s)), chap = raqam.filter(m => m.x1 < YX), ong = raqam.filter(m => m.x0 >= YX);
      expect(chap.length).toBeGreaterThan(1); expect(ong.map(m => m.s).sort()).toEqual(chap.map(m => m.s).sort());
      expect(M.every(m => m.x0 >= YX || m.x1 <= YX - 4), 'roʻyxat suratga kirmaydi').toBe(true);
    });
  }
  it('«loyiha va atrof»: kadr kengroq (atrofi ham koʻrinadi), manba yozilgan', () => {
    const D = aksoDoc(ochish(files[0]))!, K = umumiyKadr(D), A = atrofKadr(K);
    expect(A.w / K.w).toBeCloseTo(1.14, 6); expect(A.h / K.h).toBeCloseTo(1.14, 6);
    expect(aksoPage(D, 'kontekst', A, 'data:,', null, tr)).toContain('Atrof: OpenStreetMap, Overture Maps');
    expect(aksoPage(D, 'oq', K, 'data:,', null, tr)).not.toContain('OpenStreetMap');
  });
});
