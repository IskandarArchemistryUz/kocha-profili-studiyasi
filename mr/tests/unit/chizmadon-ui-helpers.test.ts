import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { fmtShort, fmtFull, pageListLabels } from '../../src/chizmadon/ui';
import { LAYOUTS } from '../../src/chizmadon/layouts';

describe('Chizmadon UI — format qisqa yorliqlari (fmtShort / fmtFull)', () => {
  it('barcha standart formatlarda eng muhim oʻlcham qismini qaytaradi, toʻliq nom fmtFull da qoladi', () => {
    expect(fmtShort('A3L')).toBe('A3');
    expect(fmtShort('A2L')).toBe('A2');
    expect(fmtShort('A1L')).toBe('A1');
    expect(fmtShort('A0L')).toBe('A0');
    expect(fmtShort('A4L')).toBe('A4');
    expect(fmtShort('A4P')).toBe('A4');
    expect(fmtShort('A3P')).toBe('A3');
    expect(fmtShort('A1P')).toBe('A1');
    expect(fmtShort('A0P')).toBe('A0');
    expect(fmtShort('S169')).toBe('16:9');
    expect(fmtShort('S43')).toBe('4:3');

    expect(fmtFull('S169')).toBe('Taqdimot 16:9');
    expect(fmtFull('S43')).toBe('Planshet 4:3');
    expect(fmtFull('A3L')).toBe('A3 landshaft');
    expect(fmtFull('A4P')).toBe('A4 portret');
  });

  it('har bir maket oilasining formatlari qisqa (≤ 4 belgi) va boʻsh emas', () => {
    for (const fam of LAYOUTS.families) {
      for (const fk of fam.formats) {
        const s = fmtShort(fk);
        expect(s.length, `${fam.id}:${fk}`).toBeGreaterThan(0);
        expect(s.length, `${fam.id}:${fk} => ${s}`).toBeLessThanOrEqual(4);
        expect(fmtFull(fk).length).toBeGreaterThan(0);
      }
    }
  });

  it('nomaʼlum format kalitida xavfsiz qaytadi', () => {
    expect(fmtShort('CUSTOM')).toBe('CUSTOM');
    expect(fmtFull('CUSTOM')).toBe('CUSTOM');
  });
});

describe('Chizmadon UI — chap roʻyxat prefikslari (pageListLabels)', () => {
  it('kk, ru, uk, fr da ketma-ket bir xil prefiksli sahifalarda farqli qismni oldinga chiqaradi', () => {
    const cases: [string, string[], string, string[]][] = [
      ['kk', [
        'Жаңа жоба · Тошкент ауданы',
        'Жел',
        'Қызмет көрсету радиусы · Балабақша',
        'Қызмет көрсету радиусы · Мектеп',
        'Қызмет көрсету радиусы · Емхана',
        'Қызмет көрсету радиусы · Қоғамдық көлік аялдамасы',
        'Пәтер құрамы · D-1',
        'Пәтер құрамы · D-2',
      ], 'Қызмет көрсету радиусы', ['Балабақша', 'Мектеп', 'Емхана', 'Қоғамдық көлік аялдамасы']],
      ['ru', [
        'Ветер',
        'Радиус обслуживания · ДОУ (детский сад)',
        'Радиус обслуживания · Школа',
        'Радиус обслуживания · Поликлиника',
        'Радиус обслуживания · Остановка общественного транспорта',
      ], 'Радиус обслуживания', ['ДОУ (детский сад)', 'Школа', 'Поликлиника', 'Остановка общественного транспорта']],
      ['uk', [
        'Вітер',
        'Радіус обслуговування · Дитячий садок',
        'Радіус обслуговування · Школа',
        'Радіус обслуговування · Поліклініка',
        'Радіус обслуговування · Зупинка громадського транспорту',
      ], 'Радіус обслуговування', ['Дитячий садок', 'Школа', 'Поліклініка', 'Зупинка громадського транспорту']],
      ['fr', [
        'Vent',
        'Rayon de desserte · École maternelle',
        'Rayon de desserte · École',
        'Rayon de desserte · Polyclinique',
        'Rayon de desserte · Arrêt de transport public',
      ], 'Rayon de desserte', ['École maternelle', 'École', 'Polyclinique', 'Arrêt de transport public']],
    ];

    for (const [lang, input, pref, mains] of cases) {
      const copy = [...input];
      const out = pageListLabels(input);
      expect(input, `${lang}: kirish oʻzgarmasin`).toEqual(copy);
      const start = input.findIndex(s => s.startsWith(pref));
      for (let k = 0; k < mains.length; k++) {
        expect(out[start + k], `${lang}[${k}]`).toEqual({
          full: input[start + k],
          prefix: pref,
          main: mains[k],
        });
      }
    }
  });

  it('yolgʻiz nuqtali sahifa (muqova) va oddiy sahifalarni ajratmaydi', () => {
    const out = pageListLabels([
      'Жаңа жоба · Тошкент ауданы',
      'Аумақ және климат',
      'Қызмет көрсету радиусы · Емхана',
      'SWOT талдауы',
    ]);
    for (const lb of out) {
      expect(lb.prefix).toBeUndefined();
      expect(lb.main).toBe(lb.full);
    }
  });

  it('bir harfli prefiks (A · …) ni ajratmaydi, ikki nuqtali ketma-ket prefiksni ajratadi', () => {
    const out = pageListLabels([
      'A · Render boshda',
      'A · Boshqa',
      'Loyiha: rasm + matn',
      'Loyiha: reja',
    ]);
    expect(out[0].prefix).toBeUndefined();
    expect(out[1].prefix).toBeUndefined();
    expect(out[2]).toEqual({ full: 'Loyiha: rasm + matn', prefix: 'Loyiha', main: 'rasm + matn' });
    expect(out[3]).toEqual({ full: 'Loyiha: reja', prefix: 'Loyiha', main: 'reja' });
  });
});

describe('Chizmadon sodda.css — interfeys qoidalari', () => {
  const css: string = fs.readFileSync(new URL('../../src/chizmadon/sodda.css', import.meta.url), 'utf8');

  it('format seg tugmalari sigʻmasa qatorga oʻtadi va kesilmaydi', () => {
    expect(css).toMatch(/\.ch-fmtseg\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.ch-fmtseg\{[^}]*height:\s*auto/);
    expect(css).toMatch(/\.ch-fmtseg button\{[^}]*overflow:\s*visible/);
  });

  it('pastki panel .ch-tools 50% ga siqilmaydi va .ch-yana svg flex:none', () => {
    expect(css).toMatch(/\.ch-tools\{[^}]*width:\s*max-content/);
    expect(css).toMatch(/\.ch-yana\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/\.ch-yana svg\{[^}]*flex:\s*none/);
  });

  it('chap roʻyxat prefiksli qatorlarda .nm-main va .nm-pre qoidalari bor', () => {
    expect(css).toMatch(/\.ch-sgo \.nm\.has-pre\{[^}]*flex-direction:\s*column/);
    expect(css).toMatch(/\.ch-sgo \.nm-pre\{[^}]*font-size:\s*11px/);
  });
});
