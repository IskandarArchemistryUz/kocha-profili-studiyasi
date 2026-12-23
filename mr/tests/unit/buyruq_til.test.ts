/** 23.12: «Yordamchi» tarjimoni foydalanuvchiga koʻrinadigan matnni interfeys tilida yozadi (server ham, prototip ham) */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { boshQulf } from '../../src/agent/buyruq/holat';

const step = vi.fn(async (..._a: unknown[]) => ({ content: [{ type: 'text', text: '{"turi":"maslahat"}' }] }));
vi.mock('../../src/agent/api', () => ({ agentConfig: async () => ({ enabled: true, owner: true, scenarios: { 'mr.buyruq': { coins: 1 } } }), agentApi: { run: async () => ({ run: '1', charged: 0, balance: 0 }), step } }));
vi.mock('../../src/account/gate', () => ({ ensureLogin: async () => true }));   // hisobga kirgan odam
const L = { VAZIFALAR: [], TIPOLOGIYALAR: [], PROFILLAR: [], TEKSHIRILMAYDI: [] };
let I: typeof import('../../src/i18n'), T: typeof import('../../src/agent/buyruq/tushun'), M: typeof import('../../src/agent/buyruq/miya');
beforeAll(async () => {
  (globalThis as any).document = { documentElement: {} };
  I = await import('../../src/i18n'); T = await import('../../src/agent/buyruq/tushun'); M = await import('../../src/agent/buyruq/miya');
});

describe('tarjimon tili', () => {
  it('yoʻriqnoma javob tilini aytadi', () => {
    for (const s of [T.yoriqnoma(L, null, null, true, 'ru'), T.yoriqnoma(L, { ...boshQulf(), nuqta: [0, 0], bino: ['B-1'] }, null, false, 'ru')]) expect(s).toContain('(savol, variant nomi, javob, sabab) ruscha');
    expect(T.yoriqnoma(L)).toContain('(savol, variant nomi, javob, sabab) oʻzbekcha');
  });
  it('serverga interfeys tili yuboriladi', async () => {
    await I.setLang('ru');
    const m = await M.miyaTop(() => null, () => 1);
    await m!.json('x', new AbortController().signal);
    expect(step.mock.calls[0][2]).toBe('ru');
    await I.setLang('uz');
  });
});
