/**
 * Binokordan qaytgan bino «Nozik» uslubida: toʻliq koʻrinishi tayyor boʻlsa, tomdagi daraxt, soyabon va oʻrindiqlarning oʻzi chiziladi,
 * yengil shaklda ularning oʻrnida turgan qutilarning chizigʻi qolmaydi.
 */
import * as THREE from 'three';
// @ts-ignore
import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { binoShakl } from '../../src/agent/buyruq/kontur';
import { bkRomi, type BkRom, type BkYengil } from '../../src/core/bkshakl';
import type { Building, Project } from '../../src/core/doc';
import { area, frame } from '../../src/core/geo';
import { importJSON } from '../../src/storage/db';
import { bkBino } from '../../src/scene/bkbino';
import type { ToliqQism } from '../../src/scene/bktoliq';
import type { FinePal } from '../../src/scene/nozik';

const daraxt = [900, 500, 1030, 630, 600, 980];
const bino = (e: number[][]): BkYengil => ({ v: 1, q: [[2, 300, 0, 0, 0, 0, 1]], k: [[0, 0, 2000, 0, 2000, 1200, 0, 1200]], t: [[]], b: [[]], p: [], c: ['#ffffff'], r: { p: 120, o: 0, c: 0, e }, s: { um: 480, xon: 1, savdo: 0 } });
const rom: BkRom = { O: [0, 0], u: [1, 0], d: [0, 1], L: 20, B: 12, c: [0, 1, 2, 3], dir: 1 }, rang = new Proxy({}, { get: () => '#141414' }) as FinePal;
const uchburchak: ToliqQism[] = [{ t: 'd', c: 0xffffff, g: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)) }];
/** siyoh chiziqlari soni */
const chiziqlar = (e: number[][], toliq: ToliqQism[] | null) => bkBino(rom, bino(e), { bid: 'b', base: 0, sel: false, dim: false, fine: rang, selC: '#2a6fb0', bitta: null, chiziq: () => new THREE.LineBasicMaterial(), toliq })
  .filter(o => o.userData.fineInk).reduce((n, o) => n + (o as THREE.Mesh).geometry.getAttribute('position').count / 4, 0);

describe('Binokordan qaytgan binoning tomi', () => {
  it('yengil shaklda tomdagi narsa quti boʻlib, chizigʻi bilan koʻrinadi', () => { expect(chiziqlar([daraxt], null) - chiziqlar([], null)).toBe(8); });
  it('toʻliq koʻrinishda quti chizigʻi qolmaydi, binoning oʻz qirralari esa turadi', () => { expect(chiziqlar([daraxt], uchburchak)).toBe(chiziqlar([], uchburchak)); expect(chiziqlar([], uchburchak)).toBeGreaterThan(8); });
});

describe('Binokordan qaytgan bino ushlanganda chiziladigan ramka', () => {
  const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon'), fr = frame(doc0.origin), b0 = doc0.buildings[1], r = b0.footprint.map(fr.toLocal), R = [1, -1].map(dir => bkRomi(r, { i: 0, dir: dir as 1 | -1 }, null)).find(Boolean)!, L = Math.round(R.L * 1000), B = Math.round(R.B * 1000);
  // pastki 4 qavat toʻliq oyoq izida, undan yuqorisi chapdan 8 m ichkarida, oxirgi 3 qavat undan 0,8 m chiqqan
  const k = (x0: number, d: number) => [x0 - d, -20 - d, L / 10 - 20 + d, -20 - d, L / 10 - 20 + d, B / 10 - 20 + d, x0 - d, B / 10 - 20 + d].map(Math.round), y: BkYengil = { v: 1, q: [[1, 450, 0, 0, 0, 0, 0], [3, 320, 0, 0, 0, 0, 1], [5, 300, 1, 0, 0, 0, 1], [3, 300, 2, 0, 0, 0, 1]], k: [k(-20, 0), k(780, 0), k(780, 80)], t: [[]], b: [[]], p: [], c: ['#ffffff'], r: { p: 120, o: 0, c: 0, e: [] }, s: { um: 480, xon: 1, savdo: 0 } };
  const b = { ...b0, floors: 12, tiers: undefined, slant: undefined, gh: undefined, bk: { id: 's_mrsinov', y, i: R.c[0], dir: R.dir, L, B, x: -200, y0: -200, iz: 'a1.b2', t: 1 } } as unknown as Building, S = (x: Building) => binoShakl({ ...doc0, buildings: doc0.buildings.map(q => (q.id === x.id ? x : q)) }, [x.id], () => 5).hajm;
  it('har qism oʻz konturida: pastkisi terrasagacha, yuqorilari undan boshlanadi', () => {
    const H = S(b); expect(H.map(h => [h.z0, h.z1].map(v => +(v - 5).toFixed(2)))).toEqual([[0, 14.1], [14.1, 29.1], [29.1, 38.1]]);
    const A = area(r); expect(area(H[0].ring)).toBeCloseTo(A, 0); expect(area(H[1].ring)).toBeCloseTo((R.L - 8) * R.B, 0); expect(area(H[2].ring)).toBeCloseTo((R.L - 8 + 1.6) * (R.B + 1.6), 0); expect(H.map(h => h.tom)).toEqual([false, false, true]);
  });
  it('shakli boʻlmagan yoki oʻlchami oʻzgargan binoda ramka avvalgidek oyoq izidan', () => {
    const H = S({ ...b, bk: undefined }); expect(H.length).toBe(1); expect(area(H[0].ring)).toBeCloseTo(area(r), 1); expect(S({ ...b, bk: { ...b.bk!, L: L + 500 } }).length).toBe(1);
  });
});
