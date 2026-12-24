import { describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { createContext, runInContext } from 'node:vm';
// @ts-ignore
import { fileURLToPath } from 'node:url';

/** Binokor loyihalari (public/binokor/loyiha.js): roʻyxat toʻliq muharrir bilan bitta (`svcp:bk`), holat alohida kalitda.
    Eng muhimi: hech kimning loyihasi yoʻqolmaydi va biri ikkinchisiga aralashmaydi. */
const MANBA = readFileSync(fileURLToPath(new URL('../../public/binokor/loyiha.js', import.meta.url)), 'utf8') as string;
const A = 's_aaaa1111', B = 's_bbbb2222', ESKI = 's_eski9999';
type Yozuv = { id: string; name: string; created: string; updated: string; v?: number };

function och(search = '', bor: Record<string, unknown> = {}, sigim = Infinity) {
  const M = new Map<string, string>(Object.entries(bor).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const localStorage = {
    getItem: (k: string) => M.has(k) ? M.get(k)! : null, removeItem: (k: string) => { M.delete(k); }, key: (i: number) => [...M.keys()][i] ?? null, get length() { return M.size; },
    setItem: (k: string, v: string) => { const jami = [...M].reduce((s, [x, y]) => s + (x === k ? 0 : x.length + y.length), k.length + v.length); if (jami > sigim) throw new Error('QuotaExceededError'); M.set(k, String(v)); },
  };
  const c = createContext({ localStorage, location: { search }, URLSearchParams }); runInContext(MANBA + '\n;globalThis.LY = LY;', c);
  const reg = () => JSON.parse(M.get('svcp:bk') ?? '[]') as Yozuv[];
  return { LY: (c as any).LY, M, reg };
}
const yozuv = (id: string, name: string, soat: number, v?: number): Yozuv => ({ id, name, created: '2026-11-01T00:00:00.000Z', updated: `2026-12-23T${String(soat).padStart(2, '0')}:00:00.000Z`, ...(v ? { v } : {}) });

describe('Binokor loyihalari', () => {
  it('yangi loyiha roʻyxatga boshqa xizmatlardagi shaklda tushadi va yangi sahifaniki deb belgilanadi', () => {
    const { LY, reg } = och(), p = LY.yarat('Olmazor 12-uy');
    expect(p.id).toMatch(/^s_[A-Za-z0-9]{4,40}$/); expect(reg()).toEqual([p]); expect(p).toMatchObject({ name: 'Olmazor 12-uy', v: 3 }); expect(new Date(p.created).toISOString()).toBe(p.created); expect(p.updated).toBe(p.created);
  });
  it('holat faqat oʻz loyihasiga yoziladi va oʻshandan oʻqiladi', () => {
    const bir = och(`?p=${A}`, { 'svcp:bk': [yozuv(A, 'Bir', 1, 3), yozuv(B, 'Ikki', 2, 3)], [`binokor-3@${B}`]: { S: { n: 5 }, f: 'H', fasad: null } });
    expect(bir.LY.och()).toEqual({ d: null, nom: 'Bir' }); expect(bir.LY.saqla({ S: { n: 9 }, f: 'K', fasad: 'relyef' }, 'Bir')).toBe(true);
    expect(JSON.parse(bir.M.get(`binokor-3@${A}`)!)).toEqual({ S: { n: 9 }, f: 'K', fasad: 'relyef' }); expect(JSON.parse(bir.M.get(`binokor-3@${B}`)!).S.n).toBe(5);
    expect(och(`?p=${A}`, Object.fromEntries(bir.M)).LY.och()).toEqual({ d: { S: { n: 9 }, f: 'K', fasad: 'relyef' }, nom: 'Bir' });
  });
  it('saqlanganda oʻzgargan vaqti yangilanadi, oxirgi ishlangani roʻyxatda birinchi turadi', () => {
    const { LY, reg } = och(`?p=${A}`, { 'svcp:bk': [yozuv(A, 'Bir', 1, 3), yozuv(B, 'Ikki', 2, 3)] }); expect(LY.royxat().map((p: Yozuv) => p.id)).toEqual([B, A]);
    LY.saqla({ S: {} }, 'Bir'); expect(reg().find(p => p.id === A)!.updated > '2026-12-23T02').toBe(true); expect(LY.royxat().map((p: Yozuv) => p.id)).toEqual([A, B]);
  });
  it('toʻliq muharrirdagi loyihalar yoʻqolmaydi: egasiga koʻrinadi, boshqalarga koʻrinmaydi, lekin joyida qoladi', () => {
    const bor = { 'svcp:bk': [yozuv(ESKI, 'Eski uy', 3), yozuv(A, 'Bir', 1, 3)], [`binokor-v2@${ESKI}`]: '{"cmds":[]}' };
    const m = och('', bor); expect(m.LY.royxat().map((p: Yozuv) => p.id)).toEqual([A]); m.LY.yarat('Yana'); m.LY.nomla(A, 'Bir boʻldi'); m.LY.ochir(A);
    expect(m.reg().map(p => p.name)).toEqual(['Yana', 'Eski uy']); expect(m.M.get(`binokor-v2@${ESKI}`)).toBe('{"cmds":[]}');
    const e = och('', { ...bor, kps_owner: '1' }).LY.royxat(); expect(e.map((p: Yozuv) => p.id)).toEqual([ESKI, A]); expect(e.map((p: { toliq?: boolean }) => !!p.toliq)).toEqual([true, false]);
  });
  it('toʻliq muharrir loyihasining manzili oʻsha muharrirga boradi, yangisiniki shu sahifaga', () => {
    const { LY } = och('', { 'svcp:bk': [yozuv(ESKI, 'Eski uy', 3), yozuv(A, 'Bir', 1, 3)], kps_owner: '1' }); expect(LY.royxat().map(LY.manzil)).toEqual([`./binokor-toliq.html?p=${ESKI}`, `./binokor.html?p=${A}`]);
    expect(och(`?p=${ESKI}`, { 'svcp:bk': [yozuv(ESKI, 'Eski uy', 3)], kps_owner: '1' }).LY.boshqada).toBe(`./binokor-toliq.html?p=${ESKI}`);
    const boshqa = och(`?p=${ESKI}`, { 'svcp:bk': [yozuv(ESKI, 'Eski uy', 3)] }).LY; expect(boshqa.id).toBeNull(); expect(boshqa.boshqada).toBeNull();
  });
  it('nom bitta: chizmada oʻzgargani roʻyxatga oʻtadi, roʻyxatda oʻzgargani ochilganda qaytadi', () => {
    const { LY, reg, M } = och(`?p=${A}`, { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)] }); LY.saqla({ S: {} }, 'Yunusobod, 4-kvartal'); expect(reg()[0].name).toBe('Yunusobod, 4-kvartal');
    const r = och('', Object.fromEntries(M)); r.LY.nomla(A, '  Yangi nom  '); expect(och(`?p=${A}`, Object.fromEntries(r.M)).LY.och().nom).toBe('Yangi nom'); r.LY.nomla(A, '   '); expect(r.reg()[0].name).toBe('Yangi nom');
  });
  it('oʻchirilganda shu loyihaning hamma yozuvi ketadi, qoʻshnisiniki qoladi', () => {
    const { LY, M } = och('', { 'svcp:bk': [yozuv(A, 'Bir', 1, 3), yozuv(B, 'Ikki', 2, 3)], [`binokor-3@${A}`]: '{}', [`binokor-blok-3@${A}`]: '{}', [`svcthumb@${A}`]: 'data:', [`binokor-3@${B}`]: '{}', 'mr-lang': 'uz' });
    LY.ochir(A); expect([...M.keys()].sort()).toEqual([`binokor-3@${B}`, 'mr-lang', 'svcp:bk']);
  });
  it('manzildagi begona, lekin toʻgʻri kod roʻyxatga qoʻshiladi, notoʻgʻrisi hech narsa ochmaydi', () => {
    const y = och(`?p=${A}`); expect(y.LY.id).toBe(A); expect(y.LY.och()).toEqual({ d: null, nom: 'Yangi loyiha 1' }); expect(y.reg()).toMatchObject([{ id: A, v: 3 }]);
    for (const q of ['', '?p=', '?p=p_master123', '?p=s_a', '?p=s_"><script>', '?p=../x']) { const z = och(q); expect(z.LY.id, q).toBeNull(); expect(z.reg(), q).toEqual([]); }
  });
  it('yangi loyiha boʻsh boshlanadi, manzilda «namuna» boʻlsa tayyor bino bilan; saqlangani bor loyiha qayta boshlanmaydi', () => {
    const R = { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)] }, qara = (q: string, bor: Record<string, unknown> = {}) => { const { namuna, toza } = och(q, { ...R, ...bor }).LY; return { namuna, toza }; };
    expect(qara(`?p=${A}`)).toEqual({ namuna: false, toza: true }); expect(qara(`?p=${B}`)).toEqual({ namuna: false, toza: true }); expect(qara(`?p=${A}&bosh=namuna`)).toEqual({ namuna: true, toza: true });
    expect(qara(`?p=${A}`, { [`binokor-3@${A}`]: { S: { n: 5 } } }).toza).toBe(false); expect(qara(`?p=${A}`, { [`binokor-3@${A}`]: '{buzuq' }).toza).toBe(false); expect(qara('').toza).toBe(false);   // buzuq holat ochilishning oʻzida almashtirilmaydi
  });
  it('avval ochilib, oʻzgartirilmagan loyiha (rasmi bor, holati yoʻq) kartasidagi namunaviy bino bilan ochiladi, boʻsh emas', () => {
    const R = { 'svcp:bk': [yozuv(A, 'Bir', 1, 3), yozuv(B, 'Ikki', 2, 3)], [`svcthumb@${A}`]: 'data:image/jpeg;base64,x' }; expect(och(`?p=${A}`, R).LY.namuna).toBe(true); expect(och(`?p=${B}`, R).LY.namuna).toBe(false);
  });
  it('manzilda «minora» boʻlsa, loyiha uch qismli minora bilan boshlanadi', () => {
    const R = { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)] }, qara = (q: string) => { const { namuna, minora } = och(q, R).LY; return { namuna, minora }; };
    expect(qara(`?p=${A}&bosh=minora`)).toEqual({ namuna: false, minora: true }); expect(qara(`?p=${A}&bosh=namuna`)).toEqual({ namuna: true, minora: false }); expect(qara(`?p=${A}`)).toEqual({ namuna: false, minora: false });
  });
  it('taklif qilinadigan nom roʻyxatdagisini takrorlamaydi', () => {
    const { LY } = och('', { 'svcp:bk': [yozuv(A, 'Yangi loyiha 2', 1, 3), yozuv(B, 'Uy', 2, 3)] }); expect(LY.yangiNom()).toBe('Yangi loyiha 3');
  });
  it('xotira toʻlsa, saqlanmagani aytiladi, avvalgi holat va roʻyxat butun qoladi', () => {
    const { LY, M, reg } = och(`?p=${A}`, { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)], [`binokor-3@${A}`]: { S: { n: 1 } } }, 400); expect(LY.saqla({ S: { n: 'x'.repeat(900) } }, 'Bir')).toBe(false);
    expect(JSON.parse(M.get(`binokor-3@${A}`)!)).toEqual({ S: { n: 1 } }); expect(reg()).toHaveLength(1);
  });
  it('buzilgan yozuv sahifani toʻxtatmaydi', () => {
    expect(och('', { 'svcp:bk': '{buzuq' }).LY.royxat()).toEqual([]); expect(och(`?p=${A}`, { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)], [`binokor-3@${A}`]: '{buzuq' }).LY.och()).toEqual({ d: null, nom: 'Bir' });
  });
  it('ochilmagan holat ustiga yozilmaydi: chetga nusxasi olinadi va keyingi buzuq nusxa uni almashtirmaydi', () => {
    const bor = { 'svcp:bk': [yozuv(A, 'Bir', 1, 3)] }, k = `binokor-3-buzuq@${A}`, buzuq = och(`?p=${A}`, { ...bor, [`binokor-3@${A}`]: '{buzuq' }); buzuq.LY.och(); buzuq.LY.saqla({ S: { n: 1 } }, 'Bir'); expect(buzuq.M.get(k)).toBe('{buzuq');
    const kelajak = och(`?p=${A}`, { ...bor, [`binokor-3@${A}`]: { S: { v: 9 } } }); expect(kelajak.LY.och().d).toEqual({ S: { v: 9 } }); expect(kelajak.M.has(k)).toBe(false); kelajak.LY.chetga(); kelajak.LY.saqla({ S: { n: 1 } }, 'Bir'); expect(JSON.parse(kelajak.M.get(k)!)).toEqual({ S: { v: 9 } });
    kelajak.LY.chetga(); expect(JSON.parse(kelajak.M.get(k)!)).toEqual({ S: { v: 9 } }); const toza = och(`?p=${A}`, bor); toza.LY.chetga(); expect(toza.M.has(k)).toBe(false);
  });
});
