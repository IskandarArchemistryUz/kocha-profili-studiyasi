/**
 * Binokordan qaytgan bino «Nozik» uslubida: toʻliq koʻrinishi tayyor boʻlsa, tomdagi daraxt, soyabon va oʻrindiqlarning oʻzi chiziladi,
 * yengil shaklda ularning oʻrnida turgan qutilarning chizigʻi qolmaydi.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BkRom, BkYengil } from '../../src/core/bkshakl';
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
