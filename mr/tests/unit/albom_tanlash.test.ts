import { describe, it, expect } from 'vitest';
import { catalogItems, groupOf, mergeAlbum, offReason, presetOf, presetSel, selOf, sheetSig, HAS_ALL, type AlbumHas } from '../../src/core/albumpick';
import type { SheetDoc } from '../../src/core/doc';

/** 10.12: «Albom tarkibi» oynasi mantigʻi (core/albumpick) — imzo, guruh, maʼlumoti yoʻq varaq, tayyor toʻplamlar, albom bilan birlashtirish */
let n = 0;
const sd = (o: Record<string, unknown>): SheetDoc => ({ id: `s${n++}`, opts: { mode: 'reja', scale: 0, title: '', stamp: {}, ...o } });
const reja = (kind: string, more: Record<string, unknown> = {}) => sd({ kind, ...more });
const CANDS = (): SheetDoc[] => [
  reja('bosh'), reja('bosh', { stamp: { sheet: 'Funksional reja' } }), reja('zona'), reja('parsel'), reja('figura'), reja('landshaft'), reja('qavat'), reja('vaziyat', { scale: 10000 }),
  reja('ijtimoiy'), reja('cheklov'), reja('yashil'), reja('insol'), reja('transport'), reja('parkovka'), reja('parkstrat'), reja('yongin'), reja('daraxt'),
  reja('relyef'), reja('vertikal'), reja('kartogramma'), reja('navbat'), reja('shamol'), reja('issiq'), reja('hand'), reja('twi'),
  ...['mtm', 'maktab', 'poliklinika', 'bekat'].map(svc => reja('xizmat', { svc })),
  sd({ mode: 'qavat', plan: { look: 'rang', floor: 1, grp: 0 } }), sd({ mode: 'qavat', plan: { look: 'rang', floor: 1, grp: 1 } }), sd({ mode: 'shaxmatka', shx: { scope: 'loyiha' } }),
  sd({ mode: 'kesim', cut: 'c1' }),
  sd({ mode: 'smeta' }), sd({ mode: 'moliya' }), sd({ mode: 'sezgirlik' }), sd({ mode: 'swot' }),
];
const NONE: AlbumHas = { wind: false, heat: false, relief: false, insol: false };

describe('albom tarkibi — imzo va guruh', () => {
  it('imzo: masshtab, format, svc (xizmatdan boshqa varaqda) hisobga olinmaydi', () => {
    expect(sheetSig({ mode: 'reja', kind: 'bosh', svc: 'maktab', scale: 2000, paper: 'A1' })).toBe(sheetSig({ kind: 'bosh' }));
    expect(sheetSig({ kind: 'xizmat', svc: 'mtm' })).not.toBe(sheetSig({ kind: 'xizmat', svc: 'maktab' }));
    expect(sheetSig({ kind: 'bosh', stamp: { sheet: 'Funksional reja' } })).not.toBe(sheetSig({ kind: 'bosh' }));
    expect(sheetSig({ mode: 'qavat', plan: { floor: 2, grp: 1 } })).toBe('qavat|2:1');
    expect(sheetSig({ mode: 'smeta', kind: 'zona' })).toBe('smeta');
  });
  it('guruhlar', () => {
    expect(groupOf({ kind: 'vaziyat' })).toBe('asosiy');
    expect(groupOf({ kind: 'yongin' })).toBe('tahlil');
    expect(groupOf({ kind: 'xizmat' })).toBe('xizmat');
    expect(groupOf({ kind: 'hand' })).toBe('tabiiy');
    expect(groupOf({ kind: 'kartogramma' })).toBe('muhandis');
    expect(groupOf({ mode: 'shaxmatka' })).toBe('bino');
    expect(groupOf({ mode: 'fazalar' })).toBe('navbat');
    expect(groupOf({ mode: 'tia' })).toBe('iqtisod');
    expect(groupOf({ mode: 'siluet' })).toBe('kesim');
  });
  it('maʼlumoti yoʻq varaq — sababi; maʼlumot bor — null', () => {
    expect(offReason({ kind: 'shamol' }, NONE)).toMatch(/iqlim/);
    expect(offReason({ kind: 'insol' }, NONE)).toMatch(/Insolyatsiya hisoblanmagan/);
    expect(offReason({ kind: 'twi' }, NONE)).toMatch(/Relyef yuklanmagan/);
    expect(offReason({ kind: 'issiq' }, NONE)).toMatch(/Yuza qizishi/);
    expect(offReason({ kind: 'bosh' }, NONE)).toBeNull();
    for (const k of ['shamol', 'insol', 'twi', 'issiq', 'vertikal']) expect(offReason({ kind: k }, HAS_ALL)).toBeNull();
  });
  it('11.12: shahar bosh rejasi koʻchirmasi va kadastr xaritasi — 1-qadam qatlami boʻlmasa «maʼlumot yoʻq», guruh — tahlil', () => {
    expect(offReason({ kind: 'genplan' }, { ...NONE, genplan: false })).toMatch(/bosh rejasi qatlami/);
    expect(offReason({ kind: 'kadastr' }, { ...NONE, kadastr: false })).toMatch(/kadastr/);
    expect(offReason({ kind: 'genplan' }, { ...NONE, genplan: true })).toBeNull();
    expect(offReason({ kind: 'kadastr' }, NONE)).toBeNull();   // nomaʼlum — eski chaqiruvchi: belgilanmaydi
    expect(groupOf({ kind: 'genplan' })).toBe('tahlil'); expect(groupOf({ kind: 'kadastr' })).toBe('tahlil');
  });
});

describe('albom tarkibi — tayyor toʻplamlar', () => {
  const items = catalogItems(CANDS(), NONE);
  it('katalog: takror imzo yoʻq, kesim qulflangan', () => {
    expect(new Set(items.map(i => i.sig)).size).toBe(items.length);
    expect(items.filter(i => i.lock).map(i => i.sig)).toEqual(['kesim|c1']);
    expect(items.filter(i => i.off).length).toBe(8);   // shamol, issiq, hand, twi, relyef, vertikal, kartogramma, insol
  });
  it('taqdimot: asosiy rejalar, transport, moliyaviy natija (insolyatsiya — hisoblanmagan, kirmaydi), kesim', () => {
    const s = presetSel('taqdimot', items);
    expect([...s].sort()).toEqual(['kesim|c1', 'moliya', 'reja|bosh|Funksional reja|', 'reja|bosh||', 'reja|landshaft||', 'reja|qavat||', 'reja|transport||', 'reja|vaziyat||'].sort());
    const withInsol = catalogItems(CANDS(), { ...NONE, insol: true });
    expect(presetSel('taqdimot', withInsol).has('reja|insol||')).toBe(true);
  });
  it('TIA rejimida taqdimot — «Moliyaviy-iqtisodiy model»', () => {
    const tia = catalogItems([...CANDS().filter(d => !['smeta', 'moliya', 'sezgirlik', 'swot'].includes(d.opts.mode as string)), sd({ mode: 'tia' }), sd({ mode: 'swot' })], HAS_ALL);
    expect(presetSel('taqdimot', tia).has('tia')).toBe(true);
  });
  it('asosiy albom: binolar rejalarisiz va maʼlumoti yoʻqlarsiz; toʻliq — hammasi maʼlumoti borlari', () => {
    const a = presetSel('asosiy', items), t = presetSel('toliq', items);
    expect([...a].some(k => k.startsWith('qavat|') || k.startsWith('shaxmatka|'))).toBe(false);
    expect(a.has('reja|xizmat||mtm')).toBe(true);
    expect(a.has('reja|shamol||')).toBe(false);
    expect(t.has('qavat|1:0') && t.has('shaxmatka|loyiha:0:0')).toBe(true);
    expect(t.size).toBe(items.length - 8);
    expect(presetOf(a, items)).toBe('asosiy');
    expect(presetOf(new Set([...a, 'reja|shamol||']), items)).toBeNull();
  });
});

describe('albom tarkibi — albom bilan birlashtirish', () => {
  const items = catalogItems(CANDS(), HAS_ALL);
  it('yangi albom — katalog tartibida, faqat tanlanganlar', () => {
    const sel = new Set(['reja|vaziyat||', 'reja|bosh||', 'moliya']);
    const r = mergeAlbum([], items, sel);
    expect(r.sheets.map(s => sheetSig(s.opts))).toEqual(['reja|bosh||', 'reja|vaziyat||', 'moliya']);
    expect(r.added).toBe(3); expect(r.removed).toBe(0);
  });
  it('mavjud albom: oʻzi qoʻshilgan varaq va tartib saqlanadi; olib tashlash va oʻz oʻrniga qoʻshish', () => {
    const own = sd({ mode: 'akso', axo: { look: 'oq' } });
    const cur = [items[7].doc, own, items[0].doc, items[4].doc];   // vaziyat, akso (oʻziniki), bosh, figura — foydalanuvchi tartibi
    const sel = selOf(cur, items);
    expect(sel.has('reja|vaziyat||') && sel.has('reja|bosh||') && sel.has('reja|figura||') && sel.has('kesim|c1')).toBe(true);
    sel.delete('reja|figura||'); sel.add('reja|zona||');
    const r = mergeAlbum(cur, items, sel), sigs = r.sheets.map(s => sheetSig(s.opts));
    expect(sigs.includes('akso')).toBe(true);
    expect(sigs.includes('reja|figura||')).toBe(false);
    expect(sigs.indexOf('reja|zona||')).toBe(sigs.indexOf('reja|bosh||') + 1);   // zona — bosh rejadan keyin
    expect(sigs.includes('kesim|c1')).toBe(true);   // qulflangan — qoʻshiladi
    expect(r.removed).toBe(1); expect(r.added).toBe(2);
    expect(r.sheets[0].id).toBe(cur[0].id);   // mavjud varaqlar oʻsha obyekt (sozlamalari bilan)
  });
});
