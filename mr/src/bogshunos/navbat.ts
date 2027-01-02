/**
 * Hisob oqimi (worker) bilan navbatli suhbat: bir vaqtda bitta soʻrov, har soʻrovga albatta bitta javob.
 *
 * 02.01.2027, nega: oqim yiqilsa (xotira tugashi, yuklanmagan fayl, kutilmagan xato) javob kelmasdi, navbat shu joyda toʻxtab, sahifa
 * «Hisoblanmoqda…» holatida qotib qolardi. Endi shu soʻrov xato javobi oladi, keyingi soʻrovdan oldin yangi oqim ochilib, holati tiklanadi.
 */
export type Ishchi<I, O> = { postMessage(m: I): void; terminate(): void; onmessage: ((e: MessageEvent<O>) => void) | null; onerror: ((e: ErrorEvent) => void) | null; onmessageerror: ((e: MessageEvent) => void) | null };

export function navbat<I, O>(yarat: () => Ishchi<I, O>, o: {
  /** oraliq xabar (jarayon yozuvi) — javob emas */ oraliq: (m: O) => boolean;
  /** oqim yiqilganda soʻrovga beriladigan javob */ xato: () => O;
  /** yangi oqimda m dan oldin qayta yuboriladigan soʻrovlar */ tiklash: (m: I) => I[];
}): (m: I) => Promise<O> {
  let W: Ishchi<I, O> | null = null, kutuvchi: ((m: O | null) => void) | null = null, yangi = true;
  const javob = (m: O | null) => { const f = kutuvchi; kutuvchi = null; f?.(m); };
  const och = (): Ishchi<I, O> => { const w = yarat(), yiqildi = () => { if (W !== w) return; W = null; yangi = false; w.terminate(); javob(null); };
    w.onmessage = e => { if (W === w && !o.oraliq(e.data)) javob(e.data); }; w.onerror = yiqildi; w.onmessageerror = yiqildi; return w; };
  /** null — oqim yiqildi */
  const yubor = (m: I) => new Promise<O | null>(res => { kutuvchi = res; try { (W ??= och()).postMessage(m); } catch { javob(null); } });
  let zanjir: Promise<unknown> = Promise.resolve();
  return m => { const r = zanjir.then(async () => {
    if (!W && !yangi) for (const q of o.tiklash(m)) if (await yubor(q) === null) break;   // tiklash ham yiqilsa, soʻrovning oʻzi baribir bir marta sinab koʻriladi
    return await yubor(m) ?? o.xato();
  }); zanjir = r.catch(() => undefined); return r; };
}

/** Maydonga kiritilgan son: chegaradan chiqsa eng yaqin chegaraga, son boʻlmasa avvalgi qiymatga qaytadi */
export function chegara(v: string | number, min: number, max: number, avval: number): number {
  const x = typeof v === 'number' ? v : v.trim() ? +v.trim().replace(',', '.') : NaN; return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : avval;
}
