/**
 * Erkin jumlani amalga aylantiruvchi model bilan aloqa. Ikki yoʻl:
 *  1) Lab serveri — «Maslahatchi» bilan bir xil yurish va qadam (/agent/run, /agent/step), `mr.buyruq` ssenariysi yoqilgan boʻlsa;
 *  2) Claude sahifasi ichida ochilgan boʻlsa — sahifaning oʻz Claude ulanishi (prototip shunday ishlaydi).
 * Ikkalasi ham boʻlmasa — null: tayyor buyruqlar modelsiz ishlayveradi.
 */
import { agentApi, agentConfig, type RunRes } from '../api';
import { getLang } from '../../i18n';
/** yurish — bitta gap: qayta soʻrash oʻsha yurishda boʻlsin (tanga bir marta yechiladi) */
export interface Miya { tanga: number; json(savol: string, signal: AbortSignal, yurish?: { run?: string }): Promise<unknown> }
export const SSENARIY = 'mr.buyruq';
/** Kirish oynasidagi sabab */
export const KIRISH = 'Yordamchidan foydalanish uchun kiring. Hisob bepul, haftasiga 3 ta vazifa yoki savol ham bepul.';
/** Javob matnidan bitta JSON obyekt */
export function jsonOl(s: string): unknown { const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) throw Object.assign(new Error('javobda JSON yoʻq'), { code: 'shakl' }); try { return JSON.parse(s.slice(a, b + 1)); } catch { throw Object.assign(new Error('javob JSON emas'), { code: 'shakl' }); } }
export async function miyaTop(loyiha: () => string | null, ga: () => number, hisob?: (r: RunRes) => void): Promise<Miya | null> {
  const c = await agentConfig().catch(() => null), sc = c?.enabled ? c.scenarios[SSENARIY] : undefined;
  if (sc) return { tanga: c!.owner ? 0 : sc.coins, async json(savol, signal, yurish = {}) {
    if (!yurish.run) {
      if (!await (await import('../../account/gate')).ensureLogin(undefined, KIRISH)) throw Object.assign(new Error('kirilmagan'), { code: 'kirish' });
      const run = await agentApi.run(SSENARIY, loyiha(), ga()); yurish.run = run.run; hisob?.(run);
    }
    const r = await agentApi.step(yurish.run, [{ role: 'user', content: savol }], getLang(), signal);
    return jsonOl(r.content.map(b => b.type === 'text' ? b.text : '').join(''));
  } };
  const cl = (window as unknown as { claude?: { use?: (n: string) => Promise<{ json(x: string, o: object): Promise<unknown> } | null> } }).claude;
  const s = await cl?.use?.('sample').catch(() => null);
  return s ? { tanga: 0, json: (savol, signal) => s.json(savol, { cache: false, modelTier: 'default', signal }) } : null;
}
