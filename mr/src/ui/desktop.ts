/**
 * Desktop ilova (Tauri qobigʻi, 19.12.2026 egasi): qobiq har sahifaga `window.__ARCHEMISTRY_DESKTOP__ = { version }` qoʻyadi.
 * Desktopda har xizmat oʻz oynasida ochiladi: `window.open(url, 'lab-<xizmat>')` — qobiq nom boʻyicha oynani qayta ishlatadi.
 * Saytda hammasi avvalgidek: shu varaqda.
 */
export type DeskSvc = 'mr' | 'ks' | 'joy' | 'bg' | 'bin' | 'chz' | 'ren';

export function isDesktop(): boolean {
  return typeof window !== 'undefined' && !!(window as unknown as { __ARCHEMISTRY_DESKTOP__?: unknown }).__ARCHEMISTRY_DESKTOP__;
}

/** Saytdan oʻrnatilgan oyna (manifest.webmanifest) ham ilova: tanishtiruvsiz, boshlash ekranidan ochiladi. Xizmatlar esa shu oynada ochiladi — alohida oynani faqat qobiq biladi */
export function ilovada(): boolean {
  return isDesktop() || typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches && !window.matchMedia('(pointer:coarse)').matches;
}

/** Xizmat sahifasini ochish: desktopda — `lab-<xizmat>` oynasida (joriy oyna joyida qoladi), saytda — shu varaqda */
export function openSvc(svc: DeskSvc, href: string): void {
  if (isDesktop() && !href.startsWith('#')) { window.open(new URL(href, location.href).href, `lab-${svc}`); return; }
  location.href = href;
}
