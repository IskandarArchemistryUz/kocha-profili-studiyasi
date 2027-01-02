/**
 * Bogʻshunos — loyiha tekshiruvi (23.11.2026): tanlangan variant (qoʻlda tahrirlar bilan) qoidalarga solishtiriladi.
 * Har qator: nima tekshirildi, natija, holat (ok / ogoh — eʼtibor bering / xato — tuzatish kerak) va manba tegi.
 * Normalar (asl matndan, N): ShNQ 2.07.01-23, 491-band — koʻkalamzor ≥ 70 %; 481/490 — minimal maydon; 501 — bir vaqtdagi tashrif;
 * 480 — mavjud daraxtlar saqlanadi; ShNQ 2.07.02-24 — MGN yoʻllari nishabi ≤ 5 %. 4-jadval masofalari (bolalar 10 m, sport 10–40 m,
 * it maydoni 40 m) turar joy hududi uchun — bogʻ chegarasiga nisbatan oʻxshashlik boʻyicha qoʻllanadi (P). Qolganlari — loyiha qoidasi (T).
 */
import { parkNorm, type ParkNorm } from './parknorm';
import type { XY, Tag, MPoly, Variant } from './types';
import type { Ctx, Analysis } from './analyze';
import type { DesignOut } from './design';
import { distLine, distance, fillPoly, ptInRing } from './grid';
import { bandWidth, mpolyDist, overlap } from './masofa';
import { furnById } from './library';
import { ELEM, blockRing, rectRing, bearing, fitout, bldNeed, bldGap, uaGap, H4, H4_OF, type H4K } from './dastur';
import { UA_FIRE, UA_PLANT } from '../core/uanum';
import { garageInventory } from './garaj';
import { boglam, yolGuruhlari } from './tarmoq';

export interface QcRow { k: string; v: string; s: 'ok' | 'ogoh' | 'xato'; t: Tag; n?: string }

/** opt.hovli (16.12, egasi: «hovli uchun 86-band 30 %»): Master reja hovlisi — ShNQ 2.07.01-23, 86-band (koʻkalamzor ≥ 30 %), bogʻ minimal maydoni tekshirilmaydi */
export function qc(C: Ctx, A: Analysis, DO: DesignOut, opt: { norm?: ParkNorm; hovli?: boolean; pop?: number; pods?: XY[] } = {}): QcRow[] {
  const N = opt.norm ?? parkNorm({ kind: 'turarjoy', rekonstruksiya: false, ua: C.ua }, !!opt.hovli), ua = N.ua;
  const G = C.G, V = DO.V, R: QcRow[] = [], B = V.blocks ?? [];
  const add = (k: string, v: string, s: QcRow['s'], t: Tag, n?: string) => R.push({ k, v, s, t, n });
  const nm = (els: string[]) => [...new Set(els.map(e => ELEM[e as keyof typeof ELEM]?.n ?? e))].join(', ');
  // 1. normalar
  if (opt.hovli) {
    add('Koʻkalamzor ulushi (hovli)', `${V.m.greenPct.toFixed(1)} %`, V.m.greenPct >= N.green ? 'ok' : 'xato', 'N', `${N.greenSrc}: turar joy hududida koʻkalamzor ≥ ${N.green} %`);
    // 16.12 (egasi: «mantiqni kuchaytirish»): 4-jadval toifalari alohida — Master reja maydonchalari + variant elementlari
    if ((opt.pop ?? 0) > 0) { const got = h4Areas(V.prog), NM: Record<H4K, string> = { bolalar: 'Bolalar oʻyin maydonchalari', kattalar: 'Kattalar dam olish maydonchalari', sport: 'Sport maydonchalari', xojalik: 'Xoʻjalik maydonchalari' };
      // hovli kichik (talab maydonning 60 % idan koʻp — joylab boʻlmaydi): yetishmovchilik Master reja miqyosida hal qilinadi — xato emas, ogohlantirish
      const tot = (opt.pop ?? 0) * N.playSum, siteM2 = A.areaHa * 1e4, tight = tot > 0.6 * siteM2;
      if (tight) add('Hovli sigʻimi', `talab ${Math.round(tot)} m² — hovlining ${Math.round(100 * tot / siteM2)} %`, 'ogoh', 'T', ua ? `Bu hovliga maydonchalar (${N.playSrc}) toʻliq sigʻmaydi: yetishmagani Master rejada loyiha miqyosida hisoblanadi` : 'Bu hovliga 4-jadval maydonchalari toʻliq sigʻmaydi: yetishmagani Master rejada loyiha miqyosida (89–90-band), qoʻshni hovli, stilobat tomi yoki mahalla maydonchasida hisoblanadi');
      for (const k of ['bolalar', 'kattalar', 'sport', 'xojalik'] as H4K[]) { const u = N.play[k], g = got[k]; if (u == null) { add(NM[k], `${Math.round(g)} m²`, 'ok', 'T', N.none); continue; } const need = u * opt.pop!; if (ua) { add(NM[k], `${Math.round(g)} / ${Math.round(need)} m²`, g >= need * 0.99 ? 'ok' : g >= need * 0.5 || tight ? 'ogoh' : 'xato', 'N', `${N.playSrc}: ${String(u).replace('.', ',')} m²/kishi`); continue; }
        add(NM[k], `${Math.round(g)} / ${Math.round(need)} m²`, g >= need * 0.99 ? 'ok' : g >= need * 0.5 || tight ? 'ogoh' : 'xato', 'N', `ShNQ 2.07.01-23, 89-band, 4-jadval: ${String(H4[k]).replace('.', ',')} m²/kishi${k === 'kattalar' ? '; sokin bogʻ va piknik joyi ham hisoblanadi (T)' : k === 'xojalik' ? '; Master rejada qoʻyiladi (chiqindi konteynerlari)' : ''}. 90-band: sharoitga qarab ikki baravargacha qisqartirish mumkin`); } }
    if (opt.pods?.length) { const dH = distance(C.G, DO.masks.hard); const off = opt.pods.filter(p => { const k = C.G.idx(p[0], p[1]); if (k >= 0 && dH[k] <= 4) return false;
        // podyezd uchastka chetida (burchakda) boʻlsa, qattiq niqob uchastka bilan kesilgan — yoʻl chizigʻining oʻziga masofa ham hisoblanadi
        for (const q of V.paths) for (let i = 1; i < q.g.length; i++) { const a = q.g[i - 1], b = q.g[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); if (Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) - q.w / 2 <= 4) return false; }
        return true; }).length;
      add('Podyezdlar yoʻlakka ulangan', `${opt.pods.length - off} / ${opt.pods.length}`, off ? 'xato' : 'ok', 'T', 'har podyezd hovli yoʻlaklari tarmogʻiga ulanadi (4 m gacha)'); }
    // 22.12 (egasi: «Hovlidagi besh xato»): yoʻlak borligi emas, haqiqiy eni va ustida toʻsiq yoʻqligi tekshiriladi
    const fire = V.prog.yongin ?? [], fh = C.fireH ?? 0, n1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ','), bino = fh ? ` (bino ${n1(fh)} m)` : '';
    const FT = ua ? 'ДБН Б.2.2-12:2019, п. 15.3.1: har bir binoga yongʻin mashinasi yoʻli, eni ≥ 3,5 m; п. 15.3.7: yoʻl bilan bino orasida qator daraxt ekilmaydi' : 'ShNQ 2.07.01-23, 667-band: bino ≤ 13 m — 3,5 m; 13–46 m — 4,2 m; > 46 m — 6,0 m; 676-band: bino oldida qator daraxt ekilmaydi';
    if (fire.length) { const w = bandWidth(fire), need = ua ? UA_FIRE.w : laneNeed(fh), bar = laneBars(V);
      add('Yongʻin-qutqaruv oʻtish yoʻli', bar.length ? `ustida toʻsiq bor: ${bar.join(', ')}` : w < need - 0.05 ? `eni ${n1(w)} m, kerak ≥ ${n1(need)} m${bino}` : `Master rejadagi shaklda, eni ${n1(w)} m, toʻsiq yoʻq${bino}`, bar.length || w < need - 0.05 ? 'xato' : 'ok', 'N', FT); }
    else if (ua) add('Yongʻin-qutqaruv oʻtish yoʻli', 'Master rejada belgilanmagan — tekshirilsin', 'ogoh', 'N', FT);
    else add('Yongʻin-qutqaruv oʻtish yoʻli', fh ? `talab qilinadi (bino ${n1(fh)} m ≥ 28 m), Master reja hovliga joylay olmagan` : 'talab qilinmaydi: binolar 28 m dan past (666-band)', fh ? 'xato' : 'ok', 'N', FT);
  }
  else { add('Koʻkalamzor ulushi', `${V.m.greenPct.toFixed(1)} %`, V.m.greenPct >= N.green ? 'ok' : 'xato', 'N', `${N.greenSrc}: ≥ ${N.green} %`);
    add('Bogʻ maydoni', `${A.areaHa.toFixed(2)} ga`, A.minOk ? 'ok' : 'ogoh', A.minHa == null ? 'T' : 'N', A.minHa == null ? N.none : `${N.minSrc}: ≥ ${A.minHa} ga`);
    // 22.12 (egasi: «bogʻ yoʻllari»): yoʻllar va koʻpriklar bitta tarmoq — qoʻlda oʻchirilgan yoki chizilgan yoʻl uni uzib qoʻysa, shu yerda koʻrinadi
    const yollar = [...(V.paths ?? []), ...(V.bridges ?? [])];
    const uzilgan = (V.gates ?? []).flatMap(({ p }, i) => {
      const gap = yollar.reduce((m, q) => Math.min(m, distLine(p, q.g) - q.w / 2), Infinity);
      return gap > 0.001 ? [`№${i + 1} (${Number.isFinite(gap) ? gap.toFixed(2) + ' m' : '—'})`] : [];
    });
    if (uzilgan.length) add('darvoza', `${V.gates.length - uzilgan.length} / ${V.gates.length} · ${uzilgan.join(', ')}`, 'xato', 'T', 'har darvozadan bogʻning istalgan joyiga yoʻldan chiqmay boriladi');
    const nB = boglam(yollar); if (nB) add('Yoʻllar tarmogʻi', nB === 1 ? 'bitta tarmoq' : `${nB} boʻlakka uzilgan`, nB === 1 ? 'ok' : 'xato', 'T', 'har darvozadan bogʻning istalgan joyiga yoʻldan chiqmay boriladi'); }
  if (opt.hovli) { /* bogʻ tashrifi (501-band) hovliga tegishli emas: hovli aholisi yuqorida, 4-jadval boʻyicha */ }
  else if (ua) add('Bir vaqtdagi tashrifchilar zichligi', N.q == null ? '—' : `≤ ${N.q} kishi/ga`, 'ok', N.q == null ? 'T' : 'N', N.q == null ? N.none : N.qSrc);
  else if (A.visitors.N1 > 0) add('Bir vaqtdagi tashrifchilar zichligi', `${Math.round(A.visitors.perHa)} kishi/ga`, A.visitors.perHa <= (A.visitors.q ?? 0) ? 'ok' : 'ogoh', 'N', `${N.qSrc}: ≤ ${A.visitors.q} kishi/ga`);
  else add('Xizmat radiusidagi aholi', 'maʼlumot yoʻq', 'ogoh', 'T', 'aholi soni olinmadi — tashrifchilar, hojatxona va sport ehtiyoji hisoblanmadi; 3-qadamda qayta yuklang');
  if (C.garageTrees?.length) {
    const { counts, rows } = garageInventory(C);
    const ildizda = rows.filter(({ tree, action }) => (action === 'protect' || action === 'review') && V.paths.some(q => distLine(tree.p, q.g) <= q.w / 2 + Math.min(15, Math.max(2, 12 * tree.d / 100))));
    if (ildizda.length) add('Yoʻlak daraxt ildizi hududiga tushgan', String(ildizda.length), 'xato', 'T', 'Yoʻlakni daraxtdan uzoqlashtiring');
    const parking = 'Yer osti avtoturargohi';
    if (counts.kesiladi) add('Mavjud — kesiladi', String(counts.kesiladi), 'ogoh', 'T', parking);
    if (counts.kochiriladi) add('Mavjud — koʻchiriladi', String(counts.kochiriladi), 'ogoh', 'T', parking);
    if (counts.protect) add('Saqlanishi shart obyektlar', String(counts.protect), 'xato', 'T', parking);
    if (counts.review) add('tekshirilsin', String(counts.review), 'ogoh', 'T', parking);
  }
  if (ua) add('Yirik daraxtlar (≥ 40 sm) bilan ziddiyat', `${V.m.conflictBig} ta`, V.m.conflictBig === 0 ? 'ok' : 'xato', 'N', `${N.tree}: mavjud daraxtlar saqlanadi`);
  else add('Kesish taqiqlangan daraxtlar bilan ziddiyat', `${V.m.conflictBig} ta`, V.m.conflictBig === 0 ? 'ok' : 'xato', 'N', 'PF-46, 2-band; VMQ-464, 5 va 31-bandlar: qimmatbaho turlarni kesishga moratoriy');
  add(ua ? 'Koʻchiriladigan daraxtlar (< 40 sm)' : 'Koʻchiriladigan yoki kesiladigan daraxtlar', `${Math.max(0, V.m.conflict - V.m.conflictBig)} ta`, V.m.conflict - V.m.conflictBig <= 10 ? 'ok' : 'ogoh', 'T', 'iloji boricha kam; har biri uchun koʻchirish joyi');
  add('Nishabi 5 % dan katta yoʻllar (zina va rampasiz)', `${Math.round(V.m.mgnOver)} m`, V.m.mgnOver === 0 ? 'ok' : 'ogoh', 'N', `${N.mgn}: MGN yoʻllari ≤ 5 %` + (C.rough ? '. Relyef umumiy modeldan (aniqligi past) — geodezik syomka bilan tekshirilsin' : ''));
  if (V.m.zina > 0) {
    // Zinani olib tashlaganda ikkala uchi bir xil yurish mumkin boʻlgan tarmoqqa tegishi shart.
    const zinalar = (V.paths ?? []).filter(p => p.tier === 'zina');
    const muqobil = [...(V.paths ?? []).filter(p => p.tier !== 'zina' && (p.tier === 'rampa' || Math.abs(p.grade ?? 0) <= 5)), ...(V.bridges ?? [])];
    const guruh = yolGuruhlari(muqobil);
    const ulanadi = (p: XY) => new Set(muqobil.flatMap((q, i) => distLine(p, q.g) <= q.w / 2 + 0.001 ? [guruh[i]] : []));
    const ok = zinalar.length > 0 && zinalar.every(({ g }) => {
      if (g.length < 2) return false;
      const oxir = ulanadi(g[g.length - 1]);
      return [...ulanadi(g[0])].some(k => oxir.has(k));
    });
    add('Zinalar', `${Math.round(V.m.zina)} m`, ok ? 'ok' : 'ogoh', 'T', 'har zina yonida muqobil rampa yoki aylanma yoʻl boʻlsin');
  }
  // 2. dastur
  const miss = V.miss ?? [];
  add('Dastur bajarilishi', miss.length ? `joylanmadi: ${nm(miss.map(m => m.el))}` : `${B.length} element joylandi`, miss.length ? 'ogoh' : 'ok', 'T', miss[0]?.why);
  // Taklif dasturga avtomatik kiritilmaydi. Joylanmagan yoki bor trenajyorni qayta taklif qilmaymiz.
  const sport = miss.find(m => ELEM[m.el as keyof typeof ELEM]?.grp === 'sport' && m.el !== 'workout' && ELEM[m.el as keyof typeof ELEM].noise === 2);
  if (sport && !miss.some(m => m.el === 'workout') && !B.some(b => b.el === 'workout'))
    add('Taklif', ELEM.workout.n, 'ogoh', 'T', sport.why);

  // analyze.ts da 8 % dan tik joylar cheklangan deb baholanadi. Bu loyiha tavsiyasi.
  for (const b of B) if (b.el === 'sokin_bog') {
    const k = G.idx(...b.p);
    if (k >= 0 && C.S[k] > 8) add('Sokin bogʻ', 'Terrasa', 'ogoh', 'T', `${C.S[k].toFixed(1)} %`);
  }

  if (V.daraxt?.length) {
    // planting.ts dagi eng kichik devor oraligʻi. Tur va toj diametri Variant ichida yoʻq.
    const walls: MPoly = [...C.blds.flat(), ...C.uylar.map(u => [u.r])];
    const gap = V.daraxt.reduce((min, p) => Math.min(min, mpolyDist(p, walls)), Infinity);
    const need = ua ? UA_PLANT.tree[0] : 5;
    if (Number.isFinite(gap)) add('Daraxtlar', `${gap.toFixed(2)} m`, gap < need ? 'xato' : 'ok', 'N', 'Binolar');
  }
  const wc = B.filter(b => b.el === 'wc').length;
  const wcNeed = A.areaHa < 1 ? 0 : Math.max(1, Math.min(6, Math.ceil(A.areaHa / 3), A.toilets));
  if (wcNeed || wc) add('Hojatxonalar', `${wc} / ${wcNeed}`, wc >= wcNeed ? 'ok' : 'ogoh', 'T', '1 ta / 500 bir vaqtdagi tashrifchi; 1 ga dan katta bogʻda kamida 1 ta, har 3 ga ga bittadan oshmaydi');
  // 3. geometriya: element — yoʻl, suv, chegara, bir-biri, saqlanadigan obyektlar
  const dHard = distance(G, DO.masks.hard);
  const at = (p: XY) => G.idx(p[0], p[1]);
  const noPath = B.filter(b => { const k = at(b.p); return k < 0 || dHard[k] > ELEM[b.el].d / 2 + ELEM[b.el].w / 2 + 6; });
  add('Yoʻlga ulanmagan elementlar', noPath.length ? nm(noPath.map(b => b.el)) : 'yoʻq', noPath.length ? 'xato' : 'ok', 'T', 'har element yoʻl tarmogʻiga ulanadi');
  const bad: string[] = [], over: string[] = [];
  const masks = B.map(b => { const m = G.u8(); fillPoly(G, m, [blockRing(b)]); return m; });
  B.forEach((b, i) => { let w = 0, o = 0, n = 0; for (let k = 0; k < G.n; k++) if (masks[i][k]) { n++; if (!C.site[k] || C.water[k] || C.bld[k]) w++; for (let j = i + 1; j < B.length; j++) if (masks[j][k]) o++; }
    const tol = Math.max(1, Math.round(n * 0.05));   // rastr chegarasidagi 1–2 katak — xato emas
    if (w > tol) bad.push(b.el); if (o > tol) over.push(b.el); });
  add('Chegaradan chiqqan, suv yoki bino ustidagi elementlar', bad.length ? nm(bad) : 'yoʻq', bad.length ? 'xato' : 'ok', 'T');
  add('Bir-birining ustiga tushgan elementlar', over.length ? nm(over) : 'yoʻq', over.length ? 'xato' : 'ok', 'T');
  const fx = V.fixed ?? [], hit = fx.filter(f => B.some((b, i) => { void b; const k = at(f.p); return k >= 0 && masks[i][k] === 1; }) || B.some(b => Math.hypot(b.p[0] - f.p[0], b.p[1] - f.p[1]) < Math.min(f.r, 8)));
  if (fx.length) add('Saqlanadigan obyektlar (haykal, favvora)', hit.length ? `band qilingan: ${hit.map(f => f.name).join(', ')}` : `${fx.length} ta — tegilmagan`, hit.length ? 'xato' : 'ok', 'T', 'joyi oʻzgarmaydi, atrofi boʻsh qoladi');
  // 4. qulaylik va xavfsizlik
  const loud = B.filter(b => ELEM[b.el].noise === 2), quiet = B.filter(b => ELEM[b.el].noise === 0 && ELEM[b.el].grp === 'sokin');
  const pitches = opt.hovli ? (C.pitches ?? []).flat() : [];
  const clash = quiet.filter(q => mpolyDist(q.p, pitches) < 35 || loud.some(l => Math.hypot(l.p[0] - q.p[0], l.p[1] - q.p[1]) < 35));
  if ((loud.length || pitches.length) && quiet.length) add('Shovqinli va sokin elementlar orasi', clash.length ? `${clash.length} ta sokin element 35 m dan yaqin` : '≥ 35 m', clash.length ? 'ogoh' : 'ok', 'T');
  const ns = B.filter(b => ELEM[b.el].ns), off = ns.filter(b => { const x = bearing(b.a) > 90 ? bearing(b.a) - 180 : bearing(b.a); return x < -75 || x > 20; });
  if (ns.length) add('Sport maydonlari oʻqi', off.length ? `${nm(off.map(b => b.el))} — shimol–janubdan ogʻgan` : 'shimol–janub oraligʻida', off.length ? 'ogoh' : 'ok', 'A', 'xalqaro qoʻllanmalar: 285°–20°');
  // 22.12: masofa element chetidan uy devorigacha aniq oʻlchanadi; hovlida bu meʼyor (N, xato), bogʻda — oʻxshashlik boʻyicha (P, ogohlantirish)
  const edge = B.map(b => ({ b, need: bldNeed(b.el, ua), d: bldNeed(b.el, ua) ? bldGap(C, blockRing(b)) : Infinity })).filter(x => x.d < x.need - 0.05);
  const buzildi = edge.some(x => x.d < (ua ? uaGap(x.b.el) : x.need) - 0.05);   // Ukraina: jadvalda masofasi yoʻq element (andoza) — faqat ogohlantirish
  if (B.some(b => bldNeed(b.el, ua) > 0)) add('Atrofdagi binolargacha masofa', edge.length ? edge.map(x => `${ELEM[x.b.el].n}: ${(Math.round(x.d * 10) / 10).toString().replace('.', ',')} m (kerak ${x.need} m)`).join(', ') : 'yetarli', edge.length ? (opt.hovli && buzildi ? 'xato' : 'ogoh') : 'ok', opt.hovli ? 'N' : 'P', ua ? 'ДБН Б.2.2-12:2019, табл. 6.4: sport 10–40 m (shovqinli maydon — 25 m), it maydoni 40 m; bolalar va kattalar maydonchasiga jadvalda masofa yoʻq — andoza 10 m' : 'ShNQ 2.07.01-23, 89-band, 4-jadval: bolalar 10 m, kattalar dam olishi 6 m, sport 10–40 m (shovqinli maydon — 25 m), it maydoni 40 m' + (opt.hovli ? '' : ' (turar joy hududi, oʻxshashlik boʻyicha)'));
  const S = B.flatMap(b => fitout(b).safe); let sOver = 0, sPath = 0;
  for (let i = 0; i < S.length; i++) { const k = at(S[i].p); if (k >= 0 && dHard[k] < S[i].r - 0.5) sPath++; for (let j = i + 1; j < S.length; j++) if (Math.hypot(S[i].p[0] - S[j].p[0], S[i].p[1] - S[j].p[1]) < S[i].r + S[j].r - 0.05) sOver++; }
  if (S.length) add('Oʻyin jihozlari xavfsizlik zonalari', sOver || sPath ? `${sOver} kesishish, ${sPath} ta yoʻlga chiqqan` : `${S.length} zona — toza`, sOver || sPath ? 'xato' : 'ok', 'A', 'EN 1176: zonalar kesishmaydi, ichidan yoʻl oʻtmaydi');
  return R;
}
/** 667-band: yongʻin yoʻlagi eni bino balandligi (m) boʻyicha */
export const laneNeed = (h: number): number => (h > 46 ? 6 : h > 13 ? 4.2 : 3.5);
/** Yongʻin yoʻlagi ustidagi toʻsiqlar nomi: dastur elementlari, jihozlar (yer sathidagilar — balandligi 0 — toʻsiq emas) va qoʻlda qoʻyilgan daraxtlar */
export function laneBars(V: Variant): string[] {
  const L = V.prog.yongin ?? [], B = V.blocks ?? [], out = new Set<string>(); if (!L.length) return [];
  for (const b of B) if (overlap([[blockRing(b)]], L) > 0.5) out.add(ELEM[b.el].n);
  for (const f of V.furn ?? []) { const F = furnById(f.id); if (!F || F.h < 0.05 || mpolyDist(f.p, L) > Math.hypot(F.w, F.d) / 2 || B.some(b => ptInRing(f.p, blockRing(b, 1)))) continue; if (overlap([[rectRing(f, F.w, F.d)]], L) > 0.02) out.add(F.n); }
  if ((V.daraxt ?? []).some(p => mpolyDist(p, L) < 0.5)) out.add('Daraxt');
  return [...out];
}
/** Variant zonalaridan 4-jadval toifalari maydoni, m² (H4_OF boʻyicha) */
export function h4Areas(prog: Record<string, MPoly>): Record<H4K, number> {
  const o: Record<H4K, number> = { bolalar: 0, kattalar: 0, sport: 0, xojalik: 0 };
  for (const [k, mp] of Object.entries(prog)) { const t = H4_OF[k]; if (!t) continue; for (const pg of mp) { let a = 0; for (let i = 0; i < pg[0].length; i++) { const p = pg[0][i], q = pg[0][(i + 1) % pg[0].length]; a += p[0] * q[1] - q[0] * p[1]; } o[t] += Math.abs(a / 2); for (const h of pg.slice(1)) { let b = 0; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length]; b += p[0] * q[1] - q[0] * p[1]; } o[t] -= Math.abs(b / 2); } } }
  return o;
}
