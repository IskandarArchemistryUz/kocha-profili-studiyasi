import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Ushla, USHLASH, type UshlaUy } from '../../src/agent/buyruq/ushla';
import type { Ushlangan } from '../../src/agent/buyruq/nima';

/** Bosib turish va oddiy sudrash chegarasi: tanlangan binoni 1 m dan kalta surish «ushlash» boʻlib qolmasin (seksiya_yopishish sinovi topgan) */
const ev = (x: number, pointerType = 'mouse') => ({ pointerId: 1, isPrimary: true, button: 0, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, pointerType, clientX: x, clientY: 0 }) as unknown as PointerEvent;

function yasa(sudraladi: boolean) {
  const ushladi = vi.fn();
  const uy: UshlaUy = { mumkin: () => true, top: () => ({} as Ushlangan), kut: () => {}, ushladi, sudraladi: () => sudraladi };
  return { u: new Ushla(uy), ushladi };
}

describe('ushlash chegarasi', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('tahrir sudrashi tayyor boʻlsa sichqonchaning 1,5 px surilishi sudrashga oʻtadi', () => {
    const { u, ushladi } = yasa(true);
    u.bos(ev(100));
    expect(u.yur(ev(101.5))).toBe(false);
    vi.advanceTimersByTime(USHLASH * 2);
    expect(ushladi).not.toHaveBeenCalled();
  });

  it('1 px titrash ushlashni buzmaydi va sudrashga oʻtmaydi', () => {
    const { u, ushladi } = yasa(true);
    u.bos(ev(100));
    expect(u.yur(ev(101))).toBe(true);
    vi.advanceTimersByTime(USHLASH);
    expect(ushladi).toHaveBeenCalledTimes(1);
  });

  it('sudrash tayyor boʻlmasa chegara 5 px', () => {
    const { u, ushladi } = yasa(false);
    u.bos(ev(100));
    expect(u.yur(ev(104))).toBe(true);
    vi.advanceTimersByTime(USHLASH);
    expect(ushladi).toHaveBeenCalledTimes(1);
  });

  it('barmoqda chegara 10 px, sudrash tayyor boʻlsa ham', () => {
    const { u, ushladi } = yasa(true);
    u.bos(ev(100, 'touch'));
    expect(u.yur(ev(108, 'touch'))).toBe(true);
    vi.advanceTimersByTime(USHLASH);
    expect(ushladi).toHaveBeenCalledTimes(1);
  });
});
