/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): taqdimotdagi hamma harakat bitta soat ustida.
 * Harakat boʻlmasa kadr soʻralmaydi — kompyuter va telefon bekorga qizimaydi.
 */
interface Yurish { guruh: string; T: number; t0: number | null; fn(u: number): void; ok(oxirigacha: boolean): void }

export class Harakat {
  private yurishlar = new Set<Yurish>();
  private kadrId = 0;
  constructor(private chiz: () => void, private raf: (f: (t: number) => void) => number = f => requestAnimationFrame(f), private bekor: (id: number) => void = id => cancelAnimationFrame(id)) {}

  /** T soniya davomida fn(0…1) chaqiriladi. Oxirigacha borsa — true, toʻxtatilsa — false */
  yur(guruh: string, T: number, fn: (u: number) => void): Promise<boolean> {
    if (T <= 0) { fn(1); this.sora(); return Promise.resolve(true); }
    return new Promise(ok => { this.yurishlar.add({ guruh, T: T * 1000, t0: null, fn, ok }); this.sora(); });
  }
  toxta(...guruhlar: string[]): void { for (const y of [...this.yurishlar]) if (guruhlar.includes(y.guruh)) { this.yurishlar.delete(y); y.ok(false); } }
  bormi(guruh: string): boolean { return [...this.yurishlar].some(y => y.guruh === guruh); }
  /** Bitta kadr soʻrash */
  sora(): void { if (!this.kadrId) this.kadrId = this.raf(this.kadr); }
  yop(): void { if (this.kadrId) this.bekor(this.kadrId); this.kadrId = 0; this.toxta(...[...this.yurishlar].map(y => y.guruh)); }

  private kadr = (t: number): void => {
    this.kadrId = 0;
    for (const y of [...this.yurishlar]) { y.t0 ??= t; const u = Math.min(1, Math.max(0, (t - y.t0) / y.T)); y.fn(u); if (u >= 1) { this.yurishlar.delete(y); y.ok(true); } }
    this.chiz(); if (this.yurishlar.size) this.sora();
  };
}
