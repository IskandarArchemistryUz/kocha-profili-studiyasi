/**
 * «Buyruq» panelida obyekt tanlab aytilgan gap: qaysi amal tanlanganga tegishli, qaysi biri butun rejaga.
 * Egasi (23.12.2026): B-21 tanlangan, «belgilangan binoni fasadini qizil gishtli qil» — panel oʻzi bajarishi kerak.
 */
import { describe, expect, it } from 'vitest';
import { tezOqish } from '../../src/agent/buyruq/tanlov';
import { aralash, tanlanganga } from '../../src/agent/buyruq/tur';
import type { Nima } from '../../src/agent/buyruq/oddiy';

const bino: Nima = { tur: 'bino' };
const amal = (s: string): string | null => tezOqish(s, bino)?.map(a => a.amal).join() ?? null;

describe('buyruq: panelda tanlangan obyekt', () => {
  it('tanlanganga aytilgan aniq qisqa gap AI siz oʻqiladi', () => {
    for (const s of ['belgilangan binoni fasadini qizil gishtli qil', 'shu binoning fasadi gʻisht boʻlsin', 'tanlanganlarning hammasini gʻisht qil'])
      expect([s, amal(s)]).toEqual([s, 'korinish']);
  });
  it('butun rejaga aytilgan gap tanlanganga yopishib qolmaydi', () => {
    for (const s of ['hamma binolarni gʻisht qil', 'barcha uylar gʻishtli boʻlsin', 'binolar fasadi qizil boʻlsin', 'loyihadagi binolarni gʻisht qil'])
      expect([s, amal(s)]).toEqual([s, null]);
  });
  it('noaniq yoki tushunilmagan gap AI ga beriladi', () => {
    for (const s of ['tanlangan binoni fasadini qizili gishtli qil', '2 qavat qoʻsh', 'shu binoni chiroyli qil', 'B-5 fasadini qizil qil', 'qoʻshni bino fasadini gʻisht qil'])
      expect([s, amal(s)]).toEqual([s, null]);
  });
  it('qamrovi aytilmagan reja amali tanlanganga tegishli, qamrovlisi — yoʻq', () => {
    expect(tanlanganga({ amal: 'korinish', material: 'gisht' })).toBe(true);
    expect(tanlanganga({ amal: 'qavat', tur: 'farq', n: 1 })).toBe(true);
    expect(tanlanganga({ amal: 'qavat', qamrov: { hammasi: true }, tur: 'kopi', n: 7 })).toBe(false);
    expect(tanlanganga({ amal: 'kocha_profili', kocha: ['K-1'], profil: 'turar-20' })).toBe(false);
  });
  it('tanlanganga va boshqalarga amal bitta javobda aralashmaydi', () => {
    const k = { amal: 'korinish', material: 'gisht' }, q = (qamrov: object) => ({ amal: 'qavat', qamrov, tur: 'farq', n: 1 });
    expect(aralash([k, q({ hammasi: true })], ['B-2'])).toBe(true);
    expect(aralash([k, q({ bino: ['B-2'] })], ['B-2'])).toBe(false);
    expect(aralash([k, q({ bino: ['B-2'] })], ['B-2', 'B-3'])).toBe(true);   // qulf B-3 ga ham qoʻshib yuborardi
    expect(aralash([q({ hammasi: true })], ['B-2'])).toBe(false);
  });
});
