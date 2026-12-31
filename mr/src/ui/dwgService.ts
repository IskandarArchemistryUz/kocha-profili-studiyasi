import { API_BASE } from '../account/config';

export const localDwg = typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const allowed = ['https://archemistry.uz', 'https://www.archemistry.uz'];
export const dwgUrl = localDwg ? location.origin + '/dwg/convert' :
  typeof location !== 'undefined' && allowed.includes(location.origin) ? API_BASE + '/dwg/convert' : null;

// Faylsiz tekshiruv. API, oʻquvchi yoki proksi tayyor boʻlmasa, DXF va CSV ishlashda davom etadi.
export async function dwgReady(): Promise<boolean> {
  if (!dwgUrl) return false;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(dwgUrl, { signal: ctrl.signal, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'strict-origin' });
    return res.ok && res.headers.get('content-type')?.split(';')[0] === 'application/json' && (await res.json())?.enabled === true;
  } catch { return false; }
  finally { clearTimeout(timer); }
}
