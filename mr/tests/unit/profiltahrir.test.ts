import { describe, it, expect } from 'vitest';
// @ts-expect-error — @types/node yoʻq, vitest node muhitida ishlaydi
import fs from 'node:fs';
import { PROFILES, checkProfile, profileById } from '../../src/core/profiles';
import { profileToKs, ksToProfile } from '../../src/kochasoz/fromMr';
import { almashtir, chegara, chet, eni, jami, jufti, olib, qadam, qosh, simmetrik, sur, turSimmetrik, zonaXato, type Zona } from '../../src/core/profiltahrir';
import { ZONA } from '../../src/kochasoz/zonalar';

/** 22.12 (egasi): koʻchani bosib, profilni oʻsha joyda tahrirlash — sof amallar */
const Z = (id: string): Zona[] => profileToKs(profileById(id)).els as Zona[];
const T = (z: Zona[]): string => z.map(e => e[0]).join(' ');
const E = (z: Zona[]): number[] => z.map(e => e[1]);
const idx = (z: Zona[], t: string): number => z.findIndex(e => e[0] === t);

describe('koʻcha profilini joyida tahrirlash', () => {
  it('asosiy profillar simmetrik; juftlar koʻzguda', () => {
    for (const p of PROFILES) expect(simmetrik(Z(p.id)), p.id).toBe(true);
    const z = Z('turar-20'); expect(T(z)).toBe('piy yash park qat qat park yash piy');
    expect(jufti(z, 0, true)).toBe(7); expect(jufti(z, 0, false)).toBe(-1);
    expect(jufti(Z('tuman-40'), 5, true)).toBe(-1);   // oʻrtadagi ajratuvchi — jufti yoʻq
  });

  it('«+» va «−»: 0,25 m qadam, simmetriyada ikki tomon birga', () => {
    const z = Z('mahalla-15');
    expect(E(qadam(z, 0, 1, true))).toEqual([2.5, 2, 3.25, 3.25, 2, 2.5]);
    expect(jami(qadam(z, 0, 1, true))).toBe(15.5);
    expect(E(qadam(z, 0, 1, false))).toEqual([2.5, 2, 3.25, 3.25, 2, 2.25]);
    const p: Zona[] = [['park', 5.7, {}]];
    expect(E(qadam(p, 0, 1, false))).toEqual([5.75]); expect(E(qadam(p, 0, -1, false))).toEqual([5.5]);
    expect(E(z)).toEqual([2.25, 2, 3.25, 3.25, 2, 2.25]);   // kirish roʻyxati oʻzgarmaydi
  });

  it('ichki chegara: umumiy kenglik saqlanadi, biri kengaysa — qoʻshnisi torayadi', () => {
    const z = Z('mahalla-15');
    const a = chegara(z, 0, 0.5, true); expect(E(a)).toEqual([2.75, 1.5, 3.25, 3.25, 1.5, 2.75]); expect(jami(a)).toBe(15);
    const b = chegara(z, 4, -0.5, true); expect(E(b)).toEqual(E(chegara(z, 0, 0.5, true)));   // oʻng chegara — chapdagining koʻzgusi
    const c = chegara(z, 0, 0.5, false); expect(E(c)).toEqual([2.75, 1.5, 3.25, 3.25, 2, 2.25]);
    expect(chegara(z, 2, 0.5, true)).toBe(z);          // simmetriyada oʻrta chiziq qoʻzgʻalmaydi
    expect(E(chegara(z, 2, 0.5, false))).toEqual([2.25, 2, 3.75, 2.75, 2, 2.25]);
    expect(E(chegara(z, 0, 9, true))[1]).toBe(0.5);     // eng kichik eni
  });

  it('oʻrtadagi zona ikki tomondan oladi yoki beradi', () => {
    const z = Z('tuman-40'), m = 5; expect(z[m]).toEqual(['med', 4, { daraxt: true, fonar: true }]);
    const a = chegara(z, m - 1, 0.25, true); expect([a[m - 1][1], a[m][1], a[m + 1][1]]).toEqual([3.75, 3.5, 3.75]); expect(jami(a)).toBe(jami(z));
    const b = chegara(z, m, 0.25, true); expect([b[m - 1][1], b[m][1], b[m + 1][1]]).toEqual([3.25, 4.5, 3.25]); expect(jami(b)).toBe(jami(z));
  });

  it('tashqi chet: qizil chiziqlar orasi oʻzgaradi', () => {
    const z = Z('mahalla-15');
    expect(jami(chet(z, 1, 0.5, true))).toBe(16); expect(jami(chet(z, -1, 0.5, false))).toBe(15.5); expect(E(chet(z, -1, -9, false))[0]).toBe(1);
  });

  it('daraxt: tasma sigʻadigan boʻlsa — chiqadi, torayib ketsa — yoʻqoladi', () => {
    let z: Zona[] = [['yash', 1, {}]];
    z = eni(z, 0, 1.75, false); expect(z[0][2].daraxt).toBe(true);
    z = eni(z, 0, 1, false); expect(z[0][2].daraxt).toBe(false);
    // Koʻchasozda ataylab daraxtsiz qoldirilgan keng tasma — oʻzicha qoladi
    expect(eni([['yash', 3, { daraxt: false }]], 0, 3.25, false)[0][2].daraxt).toBe(false);
  });

  it('qoʻshish: har tur oʻz oʻrniga tushadi, ikki tomonga juft boʻlib', () => {
    const z = Z('turar-20'), q = (t: string, tan = 0, sim = true) => T(qosh(z, t, tan, sim).z);
    expect(q('velo')).toBe('piy yash velo park qat qat park velo yash piy');
    expect(q('bus')).toBe('piy yash park bus qat qat bus park yash piy');
    expect(q('qat')).toBe('piy yash park qat qat qat qat park yash piy');
    expect(q('tram')).toBe('piy yash park qat tram tram qat park yash piy');
    expect(q('med')).toBe('piy yash park qat med qat park yash piy');
    expect(q('ariq')).toBe('piy ariq yash park qat qat park yash ariq piy');
    // bir tomonga: tanlangan zona qaysi yarimda boʻlsa — oʻsha tomonga
    expect(q('velo', 0, false)).toBe('piy yash velo park qat qat park yash piy');
    expect(q('velo', 7, false)).toBe('piy yash park qat qat park velo yash piy');
    expect(q('qat', 7, false)).toBe('piy yash park qat qat qat park yash piy');
    expect(q('med', 7, false)).toBe('piy yash park qat med qat park yash piy');
  });
  it('qoʻshish: oʻz oʻrni band boʻlsa — tanlangan zona yoniga; yangi zonalar oʻrni aytiladi', () => {
    const z = Z('turar-20');
    const r = qosh(z, 'yash', 2, true);   // yashil tasma bor → tanlangan turargohning oʻrta tomoniga
    expect(T(r.z)).toBe('piy yash park yash qat qat yash park yash piy'); expect(r.yangi).toEqual([3, 6]); expect(r.i).toBe(3);
    // tanlangani ham shu turda — yonma-yon ikkita bir xil zona emas, oʻzi kengayadi
    const k = qosh(Z('piyoda-12'), 'yash', 1, true); expect(T(k.z)).toBe('piy yash piy'); expect(E(k.z)).toEqual([4, 4.5, 4]); expect(k.yangi).toEqual([]);
    expect(E(qosh(z, 'piy', 0, true).z)[0]).toBe(3);
    expect(turSimmetrik(qosh(z, 'piy', 3, true).z)).toBe(true);
    // yoʻl boʻlagi qoʻshnisining eni bilan qoʻshiladi
    expect(qosh(Z('mahalla-15'), 'qat', 0, true).z.filter(e => e[0] === 'qat').map(e => e[1])).toEqual([3.25, 3.25, 3.25, 3.25]);
    // transportsiz koʻchaga velo — oʻrtaga
    expect(T(qosh(Z('piyoda-12'), 'velo', 0, true).z)).toMatch(/velo/);
  });
  it('har turni har asosiy profilga qoʻshib, olib tashlansa — avvalgi profil qaytadi', () => {
    for (const p of PROFILES) for (const t of Object.keys(ZONA)) for (const sim of [true, false]) for (let tan = 0; tan < Z(p.id).length; tan++) {
      const z = Z(p.id), r = qosh(z, t, tan, sim);
      expect(r.z.length - z.length, `${p.id} + ${t}`).toBe(r.yangi.length);
      if (!r.yangi.length) { expect(r.z[r.i][0]).toBe(t); expect(r.z[r.i][1]).toBeGreaterThan(z[r.i][1]); continue; }
      if (!['qat', 'bus', 'tram'].includes(t)) for (let i = 1; i < r.z.length; i++) expect(r.z[i][0] === t && r.z[i - 1][0] === t, `${p.id} + ${t} (${tan}, ${sim}): yonma-yon`).toBe(false);
      for (const i of r.yangi) expect(r.z[i][0]).toBe(t);
      if (sim) expect(simmetrik(r.z), `${p.id} + ${t} (${tan})`).toBe(true);
      expect(r.z.filter((_, i) => !r.yangi.includes(i))).toEqual(z);
    }
  });

  it('olib tashlash va joyini almashtirish', () => {
    const z = Z('turar-20');
    expect(T(olib(z, 2, true))).toBe('piy yash qat qat yash piy'); expect(T(olib(z, 2, false))).toBe('piy yash qat qat park yash piy');
    expect(olib([['piy', 3, {}]], 0, true)).toHaveLength(1);   // oxirgi zona olinmaydi
    const s = sur(z, 1, 1, true); expect(T(s.z)).toBe('piy park yash qat qat yash park piy'); expect(s.i).toBe(2);
    expect(T(sur(z, 1, 1, false).z)).toBe('piy park yash qat qat park yash piy');
    expect(sur(z, 3, 1, true).z).toBe(z);                      // simmetriyada oʻrta chiziqdan oʻtmaydi
    expect(sur(z, 0, -1, false).z).toBe(z);
  });

  it('turini almashtirish: keng tasmadan kerakli eni olinadi, umumiy kenglik saqlanadi', () => {
    const z = Z('tuman-40'), i = idx(z, 'yash'), r = almashtir(z, i, 'park', true);
    expect(T(r.z)).toBe('piy yash park velo qat qat med qat qat velo park yash piy'); expect(jami(r.z)).toBe(jami(z)); expect(r.z[r.i][0]).toBe('park');
    const t = almashtir(Z('turar-20'), 2, 'yash', true); expect(T(t.z)).toBe('piy yash yash qat qat yash yash piy'); expect(jami(t.z)).toBe(20);
  });

  it('meʼyor: zona belgisi checkProfile bilan bir xil gapiradi', () => {
    const p = profileById('turar-20'), k = profileToKs(p);
    const chek = (z: Zona[]) => ({ xato: zonaXato(p.cat, z), n: checkProfile(ksToProfile({ els: z, sk: k.sk, uk: k.uk }, p, 'u', 'n')) });
    expect(chek(k.els).xato.some(Boolean)).toBe(false); expect(chek(k.els).n).toEqual([]);
    const tor = chek(eni(k.els, 0, 1.5, true)); expect(tor.xato.map((x, i) => (x ? i : -1)).filter(i => i >= 0)).toEqual([0, 7]); expect(tor.n.some(x => x.what === 'Piyoda yoʻlagi')).toBe(true);
    const keng = chek(eni(k.els, 3, 4.5, true)); expect(keng.xato[3]).toBe(true); expect(keng.n.some(x => x.what === 'Tasma kengligi')).toBe(true);
  });

  it('zona rangi va nomi Koʻchasoz jadvali bilan bir xil', () => {
    const b: string = fs.readFileSync('src/kochasoz/boards/b.ts', 'utf8');
    for (const [k, v] of Object.entries(ZONA)) {
      const m = new RegExp(`^\\s+${k}: \\{ n: '([^']+)', s: '([^']+)', c: '(#[0-9a-f]{6})'`, 'm').exec(b);
      expect(m, k).toBeTruthy(); expect(v.c, k).toBe(m![3]); expect(m![1]).toContain(v.n);
    }
  });
});
