import { describe, it, expect } from 'vitest';
import { estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { withStages, trustText, TRUST_GOOD } from '../../src/core/trust';
import { feasSheet, feasXlsxRows } from '../../src/core/feassheet';
import { marketSale } from '../../src/core/market';

/** 06.12 (B8): «Ishonch» qatori — qaysi tayanch manbali, qaysi namuna / kiritilmagan; daraja qoidasi ochiq */
const id = (s: string) => s;
const Q = { res: 10_000, com: 0, park: 0 };
const NOW = new Date('2026-12-06');   // narx sanasi tekshiruvi vaqtga bogʻliq — sinovda qatʼiy sana
describe('trust', () => {
  it('sukut: namuna ustamalar, yer yoʻq — «oʻrta»; har band matni va belgisi', () => {
    const E = estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 12_000), f = feasibility(E, Q);
    const T = f.trust, k = T.items.map(x => x.k);
    expect(k).toEqual(['smeta', 'date', 'soft', 'sale', 'land']);
    expect(T.items.find(x => x.k === 'soft')!.ok).toBe(false);
    expect(T.items.find(x => x.k === 'land')!.ok).toBe(false);
    expect(T.items.find(x => x.k === 'sale')).toMatchObject({ ok: true, t: 'Sotuv narxi — manbali (M)' });
    expect(T.src).toBeGreaterThanOrEqual(TRUST_GOOD); expect(T.level).toBe('oʻrta');
    expect(trustText(T.items[0], id)).toBe(`Smetaning ${Math.round(T.src * 100)} % i manbali narxda (M yoki oʻz narxingiz)`);
  });
  it('hammasi oʻz raqami bilan — «yuqori»; navbat taklifi bilan — yana «oʻrta»', () => {
    const own = { loyiha: { pct: 4 }, nazorat: { pct: 0.5 }, boshqaruv: { pct: 3 } };
    const E = estimate([{ k: 'bino_monolit', q: 10_000 }], { pct: own }, 12_000, undefined, undefined, NOW), f = feasibility(E, { ...Q, park: 40 }, { salesPct: 3, land: 5e9, parkSold: 30 });
    expect(f.trust.level).toBe('yuqori'); expect(f.trust.ok).toBe(f.trust.items.length);
    expect(withStages(f.trust, true)).toMatchObject({ level: 'oʻrta' }); expect(withStages(f.trust, false).level).toBe('yuqori');
  });
  it('sotuv narxi yoʻq — «past»; varaq va Excel ishonch qatorini yozadi', () => {
    const E = estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 12_000, undefined, marketSale('komfort', '1703201')), f = feasibility(E, Q);
    expect(f.trust.items.find(x => x.k === 'sale')).toMatchObject({ ok: false, t: 'Sotuv narxi yoʻq' }); expect(f.trust.level).toBe('past');
    // 11.12 (albom 9-A): varaqda ishonch qatori yoʻq (ilova va Excel da bor)
    const svg = feasSheet(f, id).body(0, 0, 420, 297); expect(svg).not.toContain('id="Moliya_ishonch"'); expect(svg).not.toContain('Ishonch:');
    const rows = feasXlsxRows(f, 12_000).rows; expect(rows.some(r => r[0] === 'Ishonch: past')).toBe(true); expect(rows.some(r => String(r[0]).startsWith('○ Sotuv narxi yoʻq'))).toBe(true);
  });
});
