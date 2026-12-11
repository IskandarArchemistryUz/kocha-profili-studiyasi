import { describe, it, expect, vi, afterEach } from 'vitest';

/** 11.12 (Qizgʻaldoq sinovi): oyna boshqa oyna ostida — visibilityState 'visible', lekin rAF ≈ 1 marta/s. uiTurn kadrni 50 ms dan ortiq kutmaydi. */
describe('uiTurn', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('rAF kelmasa ham ≈ 50 ms da davom etadi', async () => {
    vi.stubGlobal('document', { visibilityState: 'visible', documentElement: {} });
    vi.stubGlobal('requestAnimationFrame', () => 0);   // kadr umuman kelmaydi
    const { uiTurn } = await import('../../src/ui/dom');
    const t = performance.now(); await uiTurn(); const dt = performance.now() - t;
    expect(dt).toBeGreaterThanOrEqual(40); expect(dt).toBeLessThan(400);
  });
  it('rAF tez kelsa — kutmaydi; paint = false va yashirin tab — darhol (xabar)', async () => {
    vi.stubGlobal('document', { visibilityState: 'visible', documentElement: {} });
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { setTimeout(f, 1); return 1; });
    const { uiTurn } = await import('../../src/ui/dom');
    let t = performance.now(); await uiTurn(); expect(performance.now() - t).toBeLessThan(40);
    t = performance.now(); await uiTurn(false); expect(performance.now() - t).toBeLessThan(20);
    vi.stubGlobal('document', { visibilityState: 'hidden', documentElement: {} });
    t = performance.now(); await uiTurn(); expect(performance.now() - t).toBeLessThan(20);
  });
});
