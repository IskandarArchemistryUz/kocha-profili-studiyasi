/* Egilgan tashqi devor: binoning toʻrt tomoni ham yoy boʻlib chiqishi yoki botishi mumkin, burchaklari oʻqlarda qoladi.
   Manbada: S.fas[f].egi = { h — tomon oʻrtasining toʻgʻri chiziqdan uzoqligi (mm, + tashqariga, − ichkariga), t?: 'oval' }.
   Doira — toʻrt yoyi bitta aylanada yotgan bino, oval — toʻrt boʻlagi bitta ellipsda yotgani. Alohida belgi saqlanmaydi.
   Ichki devorlar, xonalar va jihoz haqiqiy oʻrnida turadi: faqat fasad chizigʻi egiladi, oraliqlar yoy boʻylab teng boʻlinadi va har biri tekis boʻladi. */
'use strict';
const TSD = (() => {
  const egi = (S, f) => (S.fas[f] && S.fas[f].egi) || null, bor = S => !!S && Object.keys(S.fas).some(f => S.fas[f].egi), NQ = 64;
  // chiziq: t — tomon boshidan, qaytadi: toʻgʻri chiziqdan tashqariga necha mm
  function chiziq(e, L) { const h = Math.abs(e.h), s = Math.sign(e.h), y = L / 2; if (e.t === 'oval') return t => { const x = Math.min(1, Math.abs((t - y) / y)); return s * h * (Math.sqrt(1 - x * x / 2) - Math.SQRT1_2) / (1 - Math.SQRT1_2); };
    const R = (y * y + h * h) / (2 * h); return t => { const x = Math.min(y, Math.abs(t - y)); return s * (Math.sqrt(Math.max(0, R * R - x * x)) - (R - h)); }; }
  // a..b oraligʻining yoy boʻylab uzunligi va uni m ta teng boʻlakka boʻladigan nuqtalar
  function uz(v, a, b) { let s = 0, x = a, y = v(a); for (let i = 1; i <= NQ; i++) { const p = a + (b - a) * i / NQ, q = v(p); s += Math.hypot(p - x, q - y); x = p; y = q; } return s; }
  function bol(v, a, b, m) { const J = uz(v, a, b), R = [a]; let s = 0, x = a, y = v(a); for (let i = 1; i <= NQ * 4; i++) { const p = a + (b - a) * i / NQ / 4, q = v(p), d = Math.hypot(p - x, q - y); while (R.length < m && s + d >= J * R.length / m) R.push(x + (p - x) * (J * R.length / m - s) / d); s += d; x = p; y = q; } R.push(b); return R; }
  return { egi, bor, chiziq, uz, bol };
})();
