import { describe, it, expect } from 'vitest';
import type { XY } from '../../src/core/geo';
import { FOG, FOG_R, fogAt, fogDist, fogField, fogLimit, fogRange, fogSample, insideRings, distToRings } from '../../src/scene/fog';
import { STYLES2, STYLE2, STYLE_DEFAULT, STYLE_V, migrateStyle, startStyle, luminance, LOOK_BASE, BASE_BG, tone, toneBld, zoneHex, meaningful, mixHex, hexN } from '../../src/scene/styles2';
import { STYLES } from '../../src/scene/styles';

/** 07.12 — sahna uslublari va niqobli tuman: asos (topshiriq claude/topshiriq-renderer-uslublar-07-12.md, R0) */

describe('niqobli tuman — fogAt', () => {
  it('egasi qoidasi: 40 m gacha 0, 150 m da 0,8, 350 m va undan uzoqda 1 (09.12: toʻliq fon); ichkarida 0', () => {
    expect(fogAt(-5)).toBe(0);
    expect(fogAt(0)).toBe(0);
    expect(fogAt(FOG.clear)).toBe(0);
    expect(fogAt(150)).toBeCloseTo(0.8, 6);
    expect(fogAt(350)).toBeCloseTo(1, 6);
    expect(fogAt(2000)).toBeCloseTo(1, 6);
    expect(fogAt(NaN)).toBe(0);
  });
  it('monoton o‘sadi va uslub kuchiga ko‘paytiriladi (0…1)', () => {
    let prev = 0;
    for (let d = 0; d <= 1200; d += 10) { const f = fogAt(d); expect(f).toBeGreaterThanOrEqual(prev - 1e-12); prev = f; }
    expect(fogAt(350, 0.85)).toBeCloseTo(0.85, 6);
    expect(fogAt(350, 2)).toBe(1);
  });
});

describe('niqobli tuman — maydon', () => {
  // 200 × 120 m uchastka, ichida 40 × 40 m teshik (juft-toq qoida)
  const site: XY[][] = [[[0, 0], [200, 0], [200, 120], [0, 120]], [[80, 40], [120, 40], [120, 80], [80, 80]]];
  it('ichkarida 0, teshikda — tashqi (lekin chegaraga yaqin → 0)', () => {
    expect(insideRings([10, 10], site)).toBe(true);
    expect(insideRings([100, 60], site)).toBe(false);
    expect(distToRings([100, 60], site)).toBeCloseTo(20, 6);
    expect(distToRings([-400, 60], site)).toBeCloseTo(400, 6);
  });
  it('maydon: uchastka ichida 0, 150 m da ≈ 0,8, uzoqda 1', () => {
    const F = fogField(site, 256)!;
    expect(F.n).toBe(256);
    expect(fogSample(F, [50, 60])).toBe(0);
    expect(fogSample(F, [-150, 60])).toBeCloseTo(0.8, 1);
    expect(fogSample(F, [-340, 60])).toBeGreaterThan(0.9);
    expect(fogSample(F, [-5000, 60])).toBeCloseTo(FOG.farF, 6);
  });
  it('bo‘sh uchastka — maydon yo‘q', () => {
    expect(fogField(null)).toBeNull();
    expect(fogField([[[0, 0], [1, 1]]])).toBeNull();
  });
});

describe('tuman masofasi — siljitkich (egasi 25.12)', () => {
  const site: XY[][] = [[[-100, -100], [100, -100], [100, 100], [-100, 100]]];
  it('uzoqlashtirilsa atrof ochiladi, yaqinlashtirilsa yopiladi; tanlangan masofada — toʻliq fon', () => {
    for (const soft of [false, true]) for (const R of [100, 350, 1000]) {
      expect(fogAt(R, 1, R, soft)).toBeCloseTo(1, 6); expect(fogAt(0, 1, R, soft)).toBe(0);
      for (let d = 10, p = 0; d <= R; d += 10) { const f = fogAt(d, 1, R, soft); expect(f).toBeGreaterThanOrEqual(p - 1e-12); p = f; }
    }
    for (const d of [60, 150, 300]) { expect(fogAt(d, 1, 700)).toBeLessThan(fogAt(d, 1, 350)); expect(fogAt(d, 1, 200)).toBeGreaterThan(fogAt(d, 1, 350)); }
  });
  it('sunʼiy yoʻldosh fonida keskin yoy yoʻq: 10 m da ulush 6 % dan koʻp oʻzgarmaydi', () => {
    for (let d = 0; d < 350; d += 10) expect(fogAt(d + 10, 1, 350, true) - fogAt(d, 1, 350, true)).toBeLessThan(0.06);
  });
  it('maydon masofani saqlaydi: ichkarida 0, chegaradan 50 va 900 m da — oʻsha masofa', () => {
    const F = fogField(site)!;
    expect(fogDist(F, [0, 0])).toBe(0); expect(Math.abs(fogDist(F, [150, 0]) - 50)).toBeLessThan(5); expect(Math.abs(fogDist(F, [1000, 0]) - 900)).toBeLessThan(15);
    expect(fogSample(F, [1000, 0], 1000)).toBeLessThan(1); expect(fogSample(F, [9000, 0], 1000)).toBeCloseTo(1, 2);
  });
  it('siljitkich yuklangan atrof chetidan oshmaydi, lekin sukutdan kam boʻlmaydi; notoʻgʻri qiymat — sukut', () => {
    expect(fogLimit(site, 0)).toBe(FOG_R.max); expect(fogLimit(site, 700)).toBe(600); expect(fogLimit(site, 5000)).toBe(FOG_R.max); expect(fogLimit(site, 300)).toBe(FOG_R.def);
    expect(fogLimit(site, 5000, [[-600, -900], [900, -900], [900, 900], [-600, 900]])).toBe(500);
    expect(fogRange(null)).toBe(FOG_R.def); expect(fogRange('')).toBe(FOG_R.def); expect(fogRange('abc')).toBe(FOG_R.def); expect(fogRange('5')).toBe(FOG_R.min); expect(fogRange('700')).toBe(700);
  });
});

describe('yangi uslublar jadvali', () => {
  it('egasi qarori: 6 asosiy + Shtrix + Studiya + Oq maket; 22.12 dan boshida Nozik; Sinka yo‘q', () => {
    expect(STYLES2.map(s => s.id)).toEqual(['nozik', 'yengil', 'zona', 'funksiya', 'aksent', 'fasad', 'maket', 'karton', 'shtrix', 'studiya', 'oqmaket']);
    expect(STYLES2.some(s => /sinka/i.test(s.id + s.name))).toBe(false);
    expect(STYLE2.studiya.dark).toBe(true);
  });
  it('har rang — #rrggbb; tuman kuchi 0…1; silet: loyiha ≥ atrof', () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const s of STYLES2) {
      for (const c of [s.bg, s.tree, s.sel, ...Object.values(s.ctx), ...Object.values(s.proj)]) expect(c, `${s.id} ${c}`).toMatch(hex);
      expect(s.fog).toBeGreaterThan(0); expect(s.fog).toBeLessThanOrEqual(1);
      expect(s.silet.proj).toBeGreaterThanOrEqual(s.silet.ctx);
    }
  });
  it('loyiha doim atrofdan ajralib turadi: loyiha chizig‘i fondan atrof chizig‘idan ko‘ra uzoqroq (Shtrix va Maket ham)', () => {
    for (const s of STYLES2) {
      const bg = luminance(s.bg), dp = Math.abs(luminance(s.proj.line) - bg), dc = Math.abs(luminance(s.ctx.line) - bg);
      if (s.id === 'maket') continue;   // Maket — hammasi oq, ajralish soya va silet bilan (silet loyihada qalinroq)
      expect(dp, s.id).toBeGreaterThan(dc);
    }
    expect(STYLE2.maket.silet.proj).toBeGreaterThan(STYLE2.maket.silet.ctx);
  });
  it('Studiya: atrof fondan och, loyiha atrofdan och (to‘q fonda loyiha ochroq)', () => {
    const s = STYLE2.studiya;
    expect(luminance(s.ctx.top)).toBeGreaterThan(luminance(s.bg));
    expect(luminance(s.proj.top)).toBeGreaterThan(luminance(s.ctx.top));
  });
  it('Aksent: tanlov och ko‘k — to‘q indigo emas (egasi: «to‘qarib ketgan»)', () => {
    expect(luminance(STYLE2.aksent.accent!.top)).toBeGreaterThan(0.6);
  });
});

describe('ko‘chirish — eski sahna uslubi', () => {
  it('Qog‘oz va Chizma → Yengil, Gips → Maket, Funksional va Shahar ranglari → Zona, noma’lum → Yengil', () => {
    expect(migrateStyle('albom')).toBe('yengil');
    expect(migrateStyle('minimal')).toBe('yengil');
    expect(migrateStyle('arctic')).toBe('maket');
    expect(migrateStyle('funksiya')).toBe('funksiya');   // 08.12: Funksiya qaytdi
    expect(migrateStyle('rangli')).toBe('zona');
    expect(migrateStyle('karton')).toBe('karton');
    expect(migrateStyle(null)).toBe('yengil');
    expect(migrateStyle('sinka')).toBe('yengil');
  });
  it('22.12 (egasi: «Asosiy koʻrinish boʻlsin»): yangi foydalanuvchi va eski sukut — Nozik; ongli tanlov qoladi', () => {
    expect(STYLE_DEFAULT).toBe('nozik');
    expect(startStyle(null, null)).toBe('nozik'); expect(startStyle('yengil', null)).toBe('nozik'); expect(startStyle('albom', null)).toBe('nozik');
    expect(startStyle('karton', null)).toBe('karton'); expect(startStyle('zona', null)).toBe('zona'); expect(startStyle('rangli', null)).toBe('zona');
    expect(startStyle('yengil', STYLE_V)).toBe('yengil');   // Nozikdan keyin Yengil tanlangan boʻlsa — qayta oʻzgartirilmaydi
    expect(startStyle('nozik', STYLE_V)).toBe('nozik');
  });
  it('eski jadval o‘zgarmagan — varaq uslublari shunga tayanadi', () => {
    expect(STYLES.map(s => s.id)).toEqual(['albom', 'rangli', 'arctic', 'funksiya', 'minimal']);
  });
});

/** 07.12 (R1): yangi uslubni sahnaga qo‘llash — sof funksiyalar */
describe('uslubni qo‘llash — asos va tonlash', () => {
  it('har uslubning eski asosi bor va u varaq uslublaridan biri (yangi id varaqqa tushmaydi)', () => {
    for (const s of STYLES2) expect(STYLES.map(x => x.id)).toContain(LOOK_BASE[s.id]);
    expect(LOOK_BASE.fasad).toBe('albom'); expect(LOOK_BASE.shtrix).toBe('minimal'); expect(LOOK_BASE.maket).toBe('arctic');
  });
  it('ma’noli ranglar (uchastka qizili, tanlov ko‘ki) hech bir uslubda o‘zgarmaydi', () => {
    for (const c of [0xc0392b, 0x2a6fb0, 0xd9534f]) { expect(meaningful(c)).toBe(true); for (const s of STYLES2) { expect(tone(s, c)).toBe(c); expect(toneBld(s, c)).toBe(c); } }
    for (const c of [0xffffff, 0xf4f3f0, 0x8d877d, 0x3c3c3c]) expect(meaningful(c)).toBe(false);
  });
  it('Yengil — oq maket ranglari o‘zgarmaydi; Karton va Maket — qog‘oz rangiga ko‘paytiriladi', () => {
    for (const c of [0xffffff, 0xf4f3f0, 0xeceee8, 0x8d877d]) expect(tone(STYLE2.yengil, c)).toBe(c);
    expect(tone(STYLE2.karton, BASE_BG)).toBe(hexN(STYLE2.karton.bg));
    expect(tone(STYLE2.maket, BASE_BG)).toBe(hexN(STYLE2.maket.bg));
    expect(luminance('#' + tone(STYLE2.karton, 0xf4f3f0).toString(16).padStart(6, '0'))).toBeLessThan(luminance('#f4f3f0'));
  });
  it('Karton: loyiha hududi qogʻozi fondan sal oqroq — atrofdan ajraladi (egasi 07.12)', () => {
    const K = STYLE2.karton;
    expect(tone(K, BASE_BG, K.site)).toBe(hexN(K.site!));
    expect(luminance(K.site!)).toBeGreaterThan(luminance(K.bg));
    expect(luminance(K.site!)).toBeGreaterThan(luminance(K.ctx.top));   // atrof binolaridan ham och
    expect(luminance('#' + tone(K, 0xf4f3f0, K.site).toString(16).padStart(6, '0'))).toBeGreaterThan(luminance('#' + tone(K, 0xf4f3f0).toString(16).padStart(6, '0')));
  });
  it('Studiya — yorqinlik teskari: oq → fondan bir pog‘ona och, to‘qroq → ochroq, kulrang — fon tusida', () => {
    const S = STYLE2.studiya, L = (c: number) => luminance('#' + c.toString(16).padStart(6, '0')), bg = luminance(S.bg);
    const w = tone(S, 0xffffff), g = tone(S, 0x8d877d);
    expect(L(w)).toBeGreaterThan(bg); expect(L(w)).toBeLessThan(bg + 0.03);
    expect(L(g)).toBeGreaterThan(L(w));
    const [r, , b] = [(w >> 16) & 255, (w >> 8) & 255, w & 255]; expect(b).toBeGreaterThanOrEqual(r);   // sovuq (fon kabi), iliq emas
  });
  it('loyiha binosi qismlari — loyiha toniga ko‘paytiriladi (Studiyada ham och: «ko‘zga yaqin, ko‘zni olmaydigan»)', () => {
    expect(toneBld(STYLE2.yengil, 0xffffff)).toBe(0xffffff);
    expect(toneBld(STYLE2.studiya, 0xffffff)).toBe(hexN(STYLE2.studiya.proj.top));
    expect(luminance('#' + toneBld(STYLE2.studiya, 0xf3f1ec).toString(16).padStart(6, '0'))).toBeGreaterThan(0.5);
  });
  it('Zona: daha rangi funksiya bo‘yicha; boshqa uslubda — o‘zgarmaydi', () => {
    const Z = STYLE2.zona, f = 0x8fa6d6;
    expect(zoneHex(Z, 'turar', f)).toBe(hexN(Z.zone!.turar)); expect(zoneHex(Z, 'yakka', f)).toBe(hexN(Z.zone!.turar));
    expect(zoneHex(Z, 'mtm', f)).toBe(hexN(Z.zone!.maktab)); expect(zoneHex(Z, 'himoya', f)).toBe(hexN(Z.zone!.yashil));
    expect(zoneHex(Z, 'ofis', f)).toBe(mixHex(f, hexN(Z.bg), 0.45));
    expect(zoneHex(STYLE2.yengil, 'turar', f)).toBe(f);
  });
});
