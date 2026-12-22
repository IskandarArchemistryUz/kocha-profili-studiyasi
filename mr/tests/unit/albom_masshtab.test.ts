/**
 * Albomda yozilgan masshtab chizgʻich bilan oʻlchansa aynan chiqadi (22.12).
 * Oldin sahifalar 2,8 px/mm (A3 toʻliq eni 420 mm) deb hisoblagan, aslida «Albom sahifasi» katagi 391,5 × 225,4 mm: «M 1:500» varaqda 1:558 edi,
 * SWOT sahifasidagi reja ostida esa varaqning «M 1:10 000» i qolib ketgan (aslida ≈ 1:12 600).
 */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { frame } from '../../src/core/geo';
import { deriveMemo } from '../../src/core/derive';
import { evaluateAll } from '../../src/norms/rules';
import { tepRows } from '../../src/core/tep';
import { familyById } from '../../src/chizmadon/autolayout';
import { slotRectOf } from '../../src/chizmadon/sheet';
import { projectMaterials, type PlanMap, type PlanSrc } from '../../src/chizmadon/materials';
import { ACC, PH, PW, albomPage, katakda, mpx, pxmm } from '../../src/chizmadon/albom/uslub';
import { albomPlans } from '../../src/chizmadon/albom';
import { MUQOVA_ID } from '../../src/chizmadon/albom/tartib';
import { huqPage } from '../../src/chizmadon/albom/huquqiy';
import { YW, aksoDoc, umumiyKadr, yirikKadr } from '../../src/chizmadon/albom/akso';
import { setLang } from '../../src/i18n';

const DIR = new URL('../fixtures/etalon/', import.meta.url), tr = (s: string) => s;
const doc = (n: string) => importJSON(fs.readFileSync(new URL(`${n}.archemistry.json`, DIR), 'utf8'), () => 'etalon');
const la = familyById('la'), katak = (fmt: string) => { const p = la.pages.find(q => q.id === 'la-sahifa')!; return slotRectOf(la, p, fmt, p.slots[0]); };
/** sahifa katakka butunicha sigʻdirilganda 1 px necha mm (fitMap contain) */
const mm1 = (m: PlanMap, r: { w: number; h: number }) => Math.min(r.w / m.vb[2], r.h / m.vb[3]);
beforeAll(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; void setLang('uz'); });

describe('albom masshtabi varaqdagi oʻlchamga teng', () => {
  it('M 1:N da 1 km varaqda 1000/N m: A3 (sukut), A2, A1 va 16:9 da', () => {
    for (const fmt of la.formats) {
      const r = katak(fmt), k = katakda(r, () => mm1(albomPage(''), r) * mpx(5000));
      expect(k * 1000, fmt).toBeCloseTo(200, 6);
    }
    const r = katak('A3L'); expect(pxmm(), 'sukut — A3 «Albom sahifasi» katagi').toBeCloseTo(1 / mm1(albomPage(''), r), 3);
  });

  it('boshqa varaqda sahifa shu katak uchun qayta chiziladi, A3 da — bir marta', () => {
    const ask: (number | undefined)[] = [], P: PlanSrc = { id: 'p:page:a:sinov', name: 'Sinov', on: true, role: 'page', get: fit => { ask.push(fit?.w); return katakda(fit, () => albomPage(`<text>${pxmm().toFixed(3)}</text>`)); } };
    const M = projectMaterials({ plans: [P] }, {}, true)[0], ctx = { u: 1, P: {} } as never, chiz = (fmt: string) => M.render!({ ...katak(fmt) }, ctx, false);
    expect(chiz('A3L')).toContain('>3.123<'); expect(chiz('A3L')).toContain('>3.123<'); expect(ask).toEqual([undefined]);
    expect(chiz('A2L')).toContain('>2.208<'); expect(chiz('A2L')).toContain('>2.208<'); expect(ask).toHaveLength(2); expect(ask[1]).toBeCloseTo(553.68, 2);
  });

  it('muqovaning pastki qismi (draw) har oʻlchamdagi katakka oʻzi chiziladi — boʻsh qolmaydi', () => {
    const P: PlanSrc = { id: MUQOVA_ID, name: 'Muqova', on: true, role: 'text', get: () => albomPage(''), draw: r => `<text>nom ${r.w}</text>` };
    const M = projectMaterials({ plans: [P] }, {}, true)[0];
    for (const w of [391.488, 420, 594]) expect(M.render!({ x: 0, y: 190, w, h: 107 }, { u: 1, P: {} } as never, false)).toContain(`nom ${w}<`);
  });

  it('«Huquqiy rejim»: chizilgan uchastka oʻlchami yozilgan masshtabga aniq, xaritada uchastka yirik', () => {
    for (const n of ['etalon-mu', 'etalon-olmaota', 'sintetik-4bino']) {
      const D = doc(n); if (!D.site) continue;
      for (const fmt of ['A3L', 'A2L']) {
        const r = katak(fmt), m = katakda(r, () => { const s = huqPage({ doc: D, gp: null }, tr); return s && albomPage(s); }); if (!m) continue;
        const N = Number(/M 1:([\d\u00a0]+)/.exec(m.svg)![1].replace(/\D/g, '')), d = new RegExp(`<path d="([^"]+)" fill="none" stroke="${ACC}" stroke-width="3.2"`).exec(m.svg)![1];
        const px = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(q => [Number(q[1]), Number(q[2])]), fr = frame(D.origin), S = D.site.rings.flat().map(p => fr.toLocal(p));
        const sp = (a: number[]) => Math.max(...a) - Math.min(...a);
        for (const i of [0, 1]) { const real = sp(S.map(p => p[i])), chiz = sp(px.map(p => p[i])) * mm1(m, r) * N / 1000; expect(Math.abs(chiz / real - 1), `${n} ${fmt}: ${chiz.toFixed(1)} va ${real.toFixed(1)} m`).toBeLessThan(0.004); }
      }
    }
  });

  it('«Yirik koʻrinish»: surat eni yozilgan masshtabga teng', () => {
    const D = aksoDoc(doc('etalon-yt'), () => 0)!, K = umumiyKadr(D), r = katak('A3L');
    const Y = yirikKadr(D, { ...K, w: Math.max(K.w, 700) }); if (!Y) return;
    expect(YW * mm1(albomPage(''), r) * Y.N / 1000 / Y.K.w).toBeCloseTo(1, 3);
  });

  it('raqamli masshtab yozilgan har sahifa umumiy oʻlchov birligidan foydalanadi', () => {
    const P = new URL('../../src/chizmadon/albom/', import.meta.url);
    for (const f of (fs.readdirSync(P) as string[]).filter(q => q.endsWith('.ts'))) {
      const s = fs.readFileSync(new URL(f, P), 'utf8') as string;
      expect(/\b2800\s*[/)*]|\*\s*2800\b/.test(s), `${f}: eski 2,8 px/mm`).toBe(false);
      if (/M 1:\$\{|1 : \$\{/.test(s)) expect(/\bmpx\(|\bpxmm\(|\bo\.mm\b/.test(s), `${f}: masshtab mpx / pxmm / o.mm dan`).toBe(true);
    }
  });

  it('sahifa mazmuni katakdan chiqmaydi (PW × PH)', () => {
    const D = doc('sintetik-4bino'), dv = deriveMemo(D), tep = tepRows(dv, D), rules = evaluateAll(dv, D);
    for (const p of albomPlans(() => null, tr, { lab: () => ({ doc: D, tep, rules }), site: () => D })) {
      if (p.role !== 'page') continue; const m = p.get(); if (!m) continue;
      const v = [...m.svg.replace(/<defs>[\s\S]*?<\/defs>/g, '').matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)"/g)].map(q => [Number(q[1]), Number(q[2])]);
      for (const [x, y] of v) { expect(x, p.id).toBeLessThanOrEqual(PW + 24); expect(y, p.id).toBeLessThanOrEqual(PH + 18); }
    }
  });
});
