/**
 * Varaqni oʻqiladigan boʻlaklarga ajratish. Rejali varaqlarda boʻlaklar — maket kataklari; butun varaqli sahifalarda (xulosa, huquqiy rejim…) katak
 * bitta, shuning uchun varaq suratidagi boʻsh yoʻlaklar boʻyicha kesiladi (XY-cut): avval eng keng yoʻlak, keyin har boʻlakning ichi.
 */
export type Quti = [number, number, number, number];
/** belgi: siyoh bor-yoʻqligi, W × H; soha — qaysi qismi (piksel) */
export function kes(siyoh: Uint8Array, W: number, H: number, soha: Quti = [0, 0, W, H], eng = 9, yolak = 0.017, qosh = true): Quti[] {
  const yol = Math.max(3, Math.round(W * yolak)), mayda = Math.round(W * 0.012);
  const siq = ([x0, y0, x1, y1]: Quti): Quti | null => {
    let a = x1, b = y1, c = -1, d = -1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (siyoh[y * W + x]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    return c < 0 ? null : [a, b, c + 1, d + 1];
  };
  /** oʻq boʻyicha boʻsh yoʻlaklar: [boshi, eni] */
  const yollar = ([x0, y0, x1, y1]: Quti, tik: boolean): [number, number][] => {
    const n = tik ? x1 - x0 : y1 - y0, out: [number, number][] = []; let bosh = -1;
    for (let i = 0; i < n; i++) {
      let bor = false;
      if (tik) { for (let y = y0; y < y1 && !bor; y++) bor = !!siyoh[y * W + x0 + i]; } else { const q = (y0 + i) * W; for (let x = x0; x < x1 && !bor; x++) bor = !!siyoh[q + x]; }
      if (!bor && bosh < 0) bosh = i; if (bor && bosh >= 0) { out.push([bosh, i - bosh]); bosh = -1; }
    }
    return out.filter(q => q[1] >= yol && q[0] > 0);
  };
  const b0 = siq(soha); if (!b0) return [];
  let L: Quti[] = [b0]; const tugagan = new Set<string>();
  // har safar eng keng yoʻlakli boʻlak kesiladi — boʻlaklar soni chegaraga yetguncha
  for (let k = 0; k < 40 && L.length < eng; k++) {
    let m: { i: number; tik: boolean; q: [number, number] } | null = null;
    L.forEach((r, i) => { if (tugagan.has(r.join())) return; let bor = false; for (const tik of [false, true]) for (const q of yollar(r, tik)) { bor = true; if (!m || q[1] > m.q[1]) m = { i, tik, q }; } if (!bor) tugagan.add(r.join()); });
    if (!m) break; const { i, tik, q } = m as { i: number; tik: boolean; q: [number, number] }, r = L[i];
    const A = siq(tik ? [r[0], r[1], r[0] + q[0], r[3]] : [r[0], r[1], r[2], r[1] + q[0]]), B = siq(tik ? [r[0] + q[0] + q[1], r[1], r[2], r[3]] : [r[0], r[1] + q[0] + q[1], r[2], r[3]]);
    // ingichka chiziqcha alohida boʻlak emas
    L.splice(i, 1, ...[A, B].filter((z): z is Quti => !!z && z[2] - z[0] > mayda && z[3] - z[1] > mayda));
  }
  // juda kichik boʻlak (bitta yozuv) eng yaqin qoʻshnisiga qoʻshiladi; qosh = false — tashlanadi (rejadagi kompas, masshtab)
  if (!qosh) L = L.filter(r => (r[2] - r[0]) * (r[3] - r[1]) >= W * H * 0.008);
  for (;;) {
    const i = L.length < 2 ? -1 : L.findIndex(r => (r[2] - r[0]) * (r[3] - r[1]) < W * H * 0.008); if (i < 0) break;
    const r = L[i], uz = (z: Quti): number => Math.max(0, z[0] - r[2], r[0] - z[2]) + Math.max(0, z[1] - r[3], r[1] - z[3]);
    let e = -1; L.forEach((z, j) => { if (j !== i && (e < 0 || uz(z) < uz(L[e]))) e = j; }); const z = L[e];
    L[e] = [Math.min(z[0], r[0]), Math.min(z[1], r[1]), Math.max(z[2], r[2]), Math.max(z[3], r[3])]; L.splice(i, 1);
  }
  // oʻqish tartibi: qator, keyin chapdan oʻngga
  return L.sort((a, b) => (Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.4 * Math.min(a[3] - a[1], b[3] - b[1]) ? a[0] - b[0] : a[1] - b[1]));
}
/** kadr ramkasi (katakning 70 % idan uzun ingichka chiziq) siyoh hisoblanmaydi: ramka ichidagi reja, legenda va masshtab ajralib chiqsin */
export function ramkasiz(siyoh: Uint8Array, W: number, soha: Quti): Uint8Array {
  const o = siyoh.slice(), [x0, y0, x1, y1] = soha, uzun = (n: number, bor: (i: number) => boolean): number => { let m = 0, k = 0; for (let i = 0; i < n; i++) { k = bor(i) ? k + 1 : 0; if (k > m) m = k; } return m; };
  for (let y = y0; y < y1; y++) if (uzun(x1 - x0, i => !!siyoh[y * W + x0 + i]) > (x1 - x0) * 0.7) for (let x = x0; x < x1; x++) if (!(siyoh[(y - 2) * W + x] && siyoh[(y + 2) * W + x])) o[y * W + x] = 0;
  for (let x = x0; x < x1; x++) if (uzun(y1 - y0, i => !!siyoh[(y0 + i) * W + x]) > (y1 - y0) * 0.7) for (let y = y0; y < y1; y++) if (!(siyoh[y * W + x - 2] && siyoh[y * W + x + 2])) o[y * W + x] = 0;
  return o;
}
/** varaq suratidan siyoh (oq emas) piksellar */
export function siyohi(px: Uint8ClampedArray): Uint8Array { const o = new Uint8Array(px.length / 4); for (let i = 0; i < o.length; i++) o[i] = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < 236 ? 1 : 0; return o; }
/** toʻyingan piksellar ulushi — «Asos tahlildan jimroq» bandi (ui.ts rasterShare bilan bir xil qoida) */
export function toyingan(px: Uint8ClampedArray): number {
  let ink = 0, sat = 0;
  for (let i = 0; i < px.length; i += 4) { const mx = Math.max(px[i], px[i + 1], px[i + 2]), mn = Math.min(px[i], px[i + 1], px[i + 2]); if (mx > 244 && mn > 236) continue; ink++; if ((mx - mn) / Math.max(1, mx) > 0.3 && mx > 60) sat++; }
  return ink ? sat / ink : 0;
}
