/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): koʻrinishga qoʻyilgan tayyor renderlar.
 * Rasm shu brauzerda, loyihaning oʻziga bogʻlab saqlanadi (storage/db): server kerak emas, loyiha qayta ochilganda ham turadi.
 */
import { scoped } from '../core/projctx';
import { cacheDel, cacheGet, cachePut } from '../storage/db';
import { KADR, type JoyId } from './joylar';

/** Rasmdan olinadigan boʻlak va saqlanadigan oʻlcham, piksel */
export interface Bolak { sx: number; sy: number; sw: number; sh: number; eni: number; boyi: number; /** nisbati 16:9 emas edi, chetlari kesildi */ kesildi: boolean }

/**
 * Rasmni 16:9 kadrga keltirish. AI modellari kadrni toʻliq saqlab, tomonlarini 8 yoki 16 pikselga yaxlitlaydi (1376 × 768) —
 * nisbat 2 % gacha farq qilsa, choʻziladi: chetidan kesilsa, render modeldan siljib qolardi. Farq katta boʻlsa — oʻrtasi olinadi.
 */
export function kadrga(w: number, h: number, eng: number): Bolak {
  const a = w / h, kesildi = Math.abs(a / KADR - 1) > 0.02, sw = kesildi && a > KADR ? Math.round(h * KADR) : w, sh = kesildi && a < KADR ? Math.round(w / KADR) : h, eni = Math.min(sw, eng);
  return { sx: Math.round((w - sw) / 2), sy: Math.round((h - sh) / 2), sw, sh, eni, boyi: Math.round(eni / KADR), kesildi };
}

/** Bitta loyihaning renderlari: har koʻrinishda kunduzgi va oqshomgi rasm */
export class Renderlar {
  private bor_ = new Set<string>();
  constructor(private loyiha: string) {}
  static kalit(j: JoyId, kech: boolean): string { return `${j}:${+kech}`; }
  private joy(kalit: string): string { return scoped(`taq:render:${kalit}`, this.loyiha); }

  /** Qaysi koʻrinishlarda render borligini oʻqish */
  async och(joylar: JoyId[]): Promise<void> {
    await Promise.all(joylar.flatMap(j => [false, true].map(async kech => { const k = Renderlar.kalit(j, kech); if (await cacheGet(this.joy(k)).catch(() => null)) this.bor_.add(k); })));
  }
  bor(j: JoyId, kech: boolean): boolean { return this.bor_.has(Renderlar.kalit(j, kech)); }
  oqi(j: JoyId, kech: boolean): Promise<Blob | null> { return cacheGet<Blob>(this.joy(Renderlar.kalit(j, kech))); }

  /** Faylni 16:9 ga keltirib saqlash. Rasm ochilmasa yoki joy yetmasa — xato */
  async qoy(j: JoyId, kech: boolean, fayl: Blob, eng = 2560): Promise<{ kesildi: boolean }> {
    const r = await createImageBitmap(fayl), b = kadrga(r.width, r.height, eng), c = document.createElement('canvas'); c.width = b.eni; c.height = b.boyi;
    const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(r, b.sx, b.sy, b.sw, b.sh, 0, 0, b.eni, b.boyi); r.close();
    const rasm = await new Promise<Blob>((ok, xato) => c.toBlob(q => (q ? ok(q) : xato(new Error('JPEG'))), 'image/jpeg', 0.92)), k = Renderlar.kalit(j, kech);
    await cachePut(this.joy(k), rasm); this.bor_.add(k); return { kesildi: b.kesildi };
  }
  async ol(j: JoyId, kech: boolean): Promise<void> { const k = Renderlar.kalit(j, kech); this.bor_.delete(k); await cacheDel(this.joy(k)); }
}
