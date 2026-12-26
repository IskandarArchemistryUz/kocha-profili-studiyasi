import type { Planting } from './planting';
import { decide } from '../core/treelaw';
import type { BgData, MPoly, Ring } from './types';
import type { Ctx } from './analyze';

export type GarageAction = 'kesiladi' | 'kochiriladi' | 'protect' | 'review';

/** Bitta inventar yozuvi bitta qaror. Tasdiqlanmagan qaror smetaga kirmaydi. */
export function garageInventory(C: Ctx) {
  const counts: Record<GarageAction, number> = { kesiladi: 0, kochiriladi: 0, protect: 0, review: 0 };
  const rows = (C.garageTrees ?? []).map(tree => {
    const law = C.ua ? null : decide({ name: tree.sp, dbh: tree.d, crown: tree.c, conflict: 'dog' });
    const action: GarageAction = !law || law.tag === 'REVIEW' ? 'review'
      : law.decision === 'kesiladi' || law.decision === 'kochiriladi' ? law.decision : 'protect';
    counts[action]++;
    return { tree, action, law };
  });
  return { counts, rows };
}

/** Inventar ikki guruhdan iborat. Ekish qarorlarining indekslari faqat C.trees ga tegishli. */
export function inventoryBalance(C: Ctx, planting: Pick<Planting, 'counts'> | null) {
  const { rows, counts } = garageInventory(C);
  const regular = planting?.counts;
  return {
    rows,
    counts: {
      saqlanadi: regular?.saqlanadi ?? 0,
      yol_suriladi: regular?.yol_suriladi ?? 0,
      kochiriladi: (regular?.kochiriladi ?? 0) + counts.kochiriladi,
      kesiladi: (regular?.kesiladi ?? 0) + counts.kesiladi,
      protect: counts.protect,
      review: counts.review,
    },
  };
}

/** Albom va DXF bir xil konturlarni chizadi. Bir xil nusxa ikki marta chizilmaydi. */
export function garageRings(data: BgData): Ring[] {
  const rings = new Map<string, Ring>();
  for (const f of data.osm) {
    if (f.k !== 'mr' || f.v !== 'yer_osti' || f.kind !== 'pg') continue;
    for (const pg of f.g as MPoly) for (const ring of pg) rings.set(JSON.stringify(ring), ring);
  }
  return [...rings.values()];
}
