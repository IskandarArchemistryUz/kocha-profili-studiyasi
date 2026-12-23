/**
 * Bino uchlarini rejaga moslash (22.12.2026, egasi roʻyxat ustiga chizgan belgi, L7: «ortiqcha uch keyingi seksiyaga oʻtsin»).
 *
 * Seksiya rejasi baʼzan bino uchini tashlab ketadi (RulePlan.chainDrop): burchakdan chiqqan qism 6 m dan uzun (QMQ 2.01.03-19, 3.1.1) yoki chokdan
 * keyingi qoldiq seksiyaga (≥ 275 m²) yetmaydi. Reja bir binoni koʻradi, shuning uchun uchni oʻzi tuzata olmaydi. Bu yerda — hujjat darajasida:
 *   1) uchga tegib turgan, eni bir xil qoʻshni seksiya boʻlsa — chok suriladi, boʻlak qoʻshniga oʻtadi (qoʻshnida ham ortsa — keyingisiga);
 *   2) qoʻshni boʻlmasa — bino massivi reja tugagan joygacha qisqaradi (faqat alohida seksiyaga yetmaydigan, < 275 m² boʻlak).
 * Har siljishdan keyin ikkala reja qayta hisoblanadi; guruhda (bir-biriga uzatgan binolar) yangi nuqson chiqsa yoki reja yaxshilanmasa — hammasi qaytariladi.
 */
import { frame, area, signedArea, type XY } from './geo';
import type { Project } from './doc';
import { planApartments, type SecPlan } from './apartments';
import { sectionChecks } from './floorplan';
import { wingChain } from './chainplan';
import { diff } from './sectionplan';

export interface EndMove { /** uchi ortiqcha boʻlgan bino */ bid: string; /** boʻlakni olgan qoʻshni (yoʻq — massiv qisqargan) */ to?: string; /** siljish, m */ d: number; /** boʻlak maydoni, m² */ area: number }
export interface EndFit { buildings: Project['buildings']; moves: EndMove[]; /** boʻsh uchi qolgan binolar */ left: string[] }

/** qoʻshni burchak nuqtasi shu bino burchagi bilan bir joyda deb olinadigan masofa, m */
const TOUCH = 0.35;
/** bundan kichik boʻlak uchun chok surilmaydi, m² */
const MIN_S = 4;
/** burchak seksiyaning kalta tomoni, m (egasi, J5 / K4 varaqlari; QMQ 2.01.03-19, 3.1.1: chiqib turgan qism ≤ 6 m) */
const ARM = 6;
/** alohida seksiyaga yetadigan eng kichik maydon, m² (chainplan SECMIN bilan bir xil) */
const SECMIN = 275;
const near = (p: XY, q: XY, t = TOUCH) => Math.hypot(p[0] - q[0], p[1] - q[1]) < t;
/** p nuqta a→b kesmada (t — a dan masofa); tol — kesmadan yon tomonga siljishi, m */
const onSeg = (p: XY, a: XY, b: XY, tol = 0.05): number | null => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, v = Math.abs((p[0] - a[0]) * -dy + (p[1] - a[1]) * dx) / L;
  return v < tol && t > -tol && t < L + tol ? t : null;
};
/** a→b yoʻnalishida a dan t masofadagi nuqta */
const along = (a: XY, b: XY, t: number): XY => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]; };
interface Cut { bid: string; /** uch qirra: r[i] → r[i + 1] */ i: number; /** r[i] va r[i + 1] ning yangi joyi */ c1: XY; c2: XY; d: number; S: number }

/** reja tashlab ketgan uchlar: reja konturining (extRing) kesish chizigʻi shu uchning ikki yon qirrasida, uchdan 0,3 m dan uzoqda.
 *  Zanjir qanotlar eni 15 sm gacha farq qilishiga yoʻl qoʻyadi (chainplan wingChain), shuning uchun reja chizigʻi devordan shuncha siljishi mumkin;
 *  chok nuqtasi esa devorning oʻzida olinadi */
export function endCuts(r: XY[], p: SecPlan): Cut[] {
  const ext = p.layout.plan?.extRing; if (!ext || !((p.layout.plan!.chainDrop ?? 0) > 0.3)) return [];
  const out: Cut[] = [], n = r.length;
  /** ext ning a→b yon qirrasidagi, uch nuqtasiga (a) eng yaqin burchagi */
  const last = (a: XY, b: XY): { t: number; q: XY } | null => { let best: number | null = null; for (const q of ext) { const t = onSeg(q, a, b, 0.2); if (t != null && (best == null || t < best)) best = t; } return best == null ? null : { t: best, q: along(a, b, best) }; };
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n], pa = r[(i - 1 + n) % n], nb = r[(i + 2) % n], x = last(a, pa), y = last(b, nb);
    if (!x || !y || x.t < 0.3 || y.t < 0.3 || near(x.q, pa, 0.2) || near(y.q, nb, 0.2)) continue;
    const S = area([a, b, y.q, x.q]); if (S >= MIN_S) out.push({ bid: p.bid, i, c1: x.q, c2: y.q, d: (x.t + y.t) / 2, S });
  }
  return out;
}

/** burchakdan chiqqan kalta tomoni 6 m dan uzun, lekin alohida seksiyaga yetmaydigan burchak seksiyasi (8 m li qanot, ikki uchi berk): reja 6 m da tugay
 *  olmaydi — uchlari 6 m da kesiladi, ortigʻi qoʻshniga (egasi, 7-belgi: «L = burchak seksiya + ikki toʻgʻri, chok ichki burchakdan 6 m») */
export function armCuts(r: XY[], p: SecPlan): Cut[] {
  const ch = wingChain(r); if (!ch?.nodes.length) return [];
  const n = r.length, out: Cut[] = [];
  for (const last of [false, true]) {
    const A = ch.arms[last ? ch.arms.length - 1 : 0], nd = ch.nodes[last ? ch.nodes.length - 1 : 0], d = A.L - nd.c - ARM; if (d < 0.04 || d * ch.D >= SECMIN) continue;
    const u: XY = last ? A.u : [-A.u[0], -A.u[1]], E: XY = last ? [A.o[0] + A.u[0] * A.L, A.o[1] + A.u[1] * A.L] : A.o;
    // uch qirra: oʻrtasi oʻq uchida, oʻqqa tik (qiya uch bu yerda qaralmaydi)
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!near([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], E, 0.2) || Math.abs(L - ch.D) > 0.3 || Math.abs((b[0] - a[0]) * u[0] + (b[1] - a[1]) * u[1]) > 0.05 * L) continue;
      out.push({ bid: p.bid, i, c1: [a[0] - u[0] * d, a[1] - u[1] * d], c2: [b[0] - u[0] * d, b[1] - u[1] * d], d, S: d * ch.D }); break;
    }
  }
  return out;
}

/** reja sifati: bad — oʻtmagan tekshiruvlar soni; v (kichik — yaxshi) — boʻsh joy, kvartiralar maydoni, seksiya soni (sectionplan decompOnce bahosi bilan bir ogʻirlikda) */
function scoreOf(p: SecPlan | undefined, r: XY[], fh: number): { bad: number; v: number } {
  if (!p) return { bad: 1, v: area(r) * 1.5 };
  const pl = p.layout.plan, net = (pl?.apts ?? []).reduce((t, a) => t + a.area, 0), bad = sectionChecks(p, fh).filter(c => c.ok === false).length;
  const over = pl?.extRing ? Math.max(0, area(r) - area(pl.extRing) - (pl.balc ?? []).reduce((t, q) => t + area(q), 0)) : 0;
  return { bad, v: over * 1.5 - net * 0.5 + (pl?.sections.length ?? 1) * 60 };
}

/** tuzatiladigan uchlar: reja tashlab ketganlari; ular boʻlmasa va reja tekshiruvdan oʻtmasa — 6 m dan uzun kalta tomon */
const cutsOf = (r: XY[], p: SecPlan, fh: number): Cut[] => { const cuts = endCuts(r, p); return cuts.length || !scoreOf(p, r, fh).bad ? cuts : armCuts(r, p); };
/** uchi surilishi mumkin boʻlgan bino: rejasi qoʻlda tahrirlanmagan, pogʻonasiz va qiyaliksiz */
const isFree = (b: Project['buildings'][number]): boolean => !b.planEdit && !b.tiers?.length && !b.slant;
/** uchlar CCW tartibda (konturning oʻz yoʻnalishi — flip) */
const ccwOf = (b: Project['buildings'][number], toLocal: (p: Project['buildings'][number]['footprint'][number]) => XY): { r: XY[]; flip: boolean } => { const r = b.footprint.map(toLocal), flip = signedArea(r) < 0; return { r: flip ? r.reverse() : r, flip }; };

export interface EndIssue { bid: string; /** rejaga kirmagan maydon, m² */ area: number }
/** 8-qadam ogohlantirishi (23.12): uchi rejaga kirmagan binolar (fitEnds tuzatadi) va umurtqaga yopishgan oʻrta qanotlar (dropWing olib tashlaydi) */
export function endIssues(doc: Project): { ends: EndIssue[]; wings: EndIssue[] } {
  const fr = frame(doc.origin), fh = doc.settings.floorHeight ?? 3, ends: EndIssue[] = [], wings: EndIssue[] = [];
  for (const p of planApartments(doc)) {
    const b = doc.buildings.find(x => x.id === p.bid); if (!b || !isFree(b)) continue;      // qoʻlda tahrirlangan yoki pogʻonali binoda tugma yordam bera olmaydi
    const off = p.layout.plan?.wingOff; if (off) wings.push({ bid: b.id, area: off });
    const S = cutsOf(ccwOf(b, fr.toLocal).r, p, fh).reduce((t, c) => t + c.S, 0); if (S > 0) ends.push({ bid: b.id, area: Math.round(S) });
  }
  return { ends, wings };
}
/** rejaga kirmagan oʻrta qanotsiz kontur (egasi, L2.3 va L7.40: E dan uch seksiyali U qoladi); bunday qanot boʻlmasa — null */
export function dropWing(doc: Project, bid: string): Project['buildings'][number]['footprint'] | null {
  const b = doc.buildings.find(x => x.id === bid), pl = b && isFree(b) ? planApartments(doc).find(x => x.bid === bid)?.layout.plan : null; if (!b || !pl?.wingOff || !pl.unbuilt?.length) return null;
  const fr = frame(doc.origin), { r, flip } = ccwOf(b, fr.toLocal), rest = diff([r], pl.unbuilt, 'none'); if (rest.length !== 1) return null;
  // qanot asosining ikki nuqtasi endi umurtqa fasadi ustida yotadi — ortiqcha, olib tashlanadi
  const q0 = rest[0], n = q0.length, q = q0.filter((p, i) => { const a = q0[(i - 1 + n) % n], c = q0[(i + 1) % n], ux = p[0] - a[0], uy = p[1] - a[1], wx = c[0] - p[0], wy = c[1] - p[1]; return Math.abs(ux * wy - uy * wx) > 1e-3 * Math.hypot(ux, uy) * Math.hypot(wx, wy); });
  return (signedArea(q) < 0 !== flip ? q.reverse() : q).map(fr.toGeo);
}

/** opts.ids — faqat shu binolar uchidan boshlanadi (qoʻshnilari ham oʻzgarishi mumkin); opts.shorten — qoʻshnisi yoʻq uch qisqartiriladi (sukut true) */
export function fitEnds(doc: Project, opts: { ids?: string[]; shorten?: boolean } = {}): EndFit {
  const fr = frame(doc.origin), fh = doc.settings.floorHeight ?? 3, ids = opts.ids ? new Set(opts.ids) : null;
  const R = new Map<string, XY[]>(), flip = new Set<string>();
  for (const b of doc.buildings) { const c = ccwOf(b, fr.toLocal); if (c.flip) flip.add(b.id); R.set(b.id, c.r); }
  const docOf = (M: Map<string, XY[]>, moved: Set<string>): Project => ({ ...doc, buildings: doc.buildings.map(b => { if (!moved.has(b.id)) return b; const q = M.get(b.id)!; return { ...b, footprint: (flip.has(b.id) ? [...q].reverse() : q).map(fr.toGeo) as never }; }) });
  const free = (id: string) => isFree(doc.buildings.find(x => x.id === id)!);
  const plansOf = (d: Project) => { const m = new Map<string, SecPlan>(); for (const p of planApartments(d)) m.set(p.bid, p); return m; };
  const P0 = plansOf(doc);
  // siljish zanjirlari: parent — guruh (birlashma), done — shu chok allaqachon surilgan (ikki tomonga ketma-ket surilmaydi)
  const parent = new Map<string, string>(), root = (x: string): string => { const p = parent.get(x) ?? x; return p === x ? x : root(p); };
  const cur = new Map(R), moved = new Set<string>(), moves: EndMove[] = [], done = new Set<string>(), stuck = new Set<string>();
  let P = P0;
  for (let it = 0; it < 8; it++) {
    const used = new Set<string>(); let any = false;
    for (const [bid, p] of P) {
      if (used.has(bid) || !free(bid) || (ids && !ids.has(bid) && !moved.has(bid))) continue;
      const r = cur.get(bid)!;
      for (const c of cutsOf(r, p, fh)) {
        const a = r[c.i], b = r[(c.i + 1) % r.length];
        let nb: { id: string; j: number } | null = null, touch = false;
        for (const o of doc.buildings) {
          if (o.id === bid) continue; const q = cur.get(o.id)!, m = q.length;
          for (let j = 0; j < m; j++) if (near(q[j], b) && near(q[(j + 1) % m], a)) {
            touch = true; const u: XY = [c.c2[0] - b[0], c.c2[1] - b[1]], w: XY = [q[j][0] - q[(j - 1 + m) % m][0], q[j][1] - q[(j - 1 + m) % m][1]], L = Math.hypot(...u) * Math.hypot(...w) || 1;
            // qoʻshni shu yoʻnalishda davom etadi (toʻgʻri uch) va turar joy
            if ((u[0] * w[0] + u[1] * w[1]) / L > 0.999 && P.has(o.id) && free(o.id)) nb = { id: o.id, j };
          }
          if (!touch && P.has(o.id) && q.some((_, j) => onSeg([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q[j], q[(j + 1) % m]) != null)) touch = true;
        }
        const jk = nb ? [bid, nb.id].sort().join('|') : `${bid}|${c.i}`; if (done.has(jk)) { stuck.add(bid); continue; }
        if (nb ? used.has(nb.id) : touch || opts.shorten === false || c.S >= SECMIN) { if (!nb) stuck.add(bid); continue; }      // seksiyaga yetadigan boʻlak kesib tashlanmaydi
        done.add(jk);
        const r2 = [...r]; r2[c.i] = c.c1; r2[(c.i + 1) % r.length] = c.c2; cur.set(bid, r2); moved.add(bid); used.add(bid); any = true;
        if (nb) { const q2 = [...cur.get(nb.id)!]; q2[nb.j] = c.c2; q2[(nb.j + 1) % q2.length] = c.c1; cur.set(nb.id, q2); moved.add(nb.id); used.add(nb.id); parent.set(root(bid), root(nb.id)); }
        moves.push({ bid, ...(nb ? { to: nb.id } : {}), d: Math.round(c.d * 100) / 100, area: Math.round(c.S * 10) / 10 });
        break;
      }
    }
    if (!any) break;
    P = plansOf(docOf(cur, moved));
  }
  // guruh boʻyicha baho: yaxshilanmagani asl holiga qaytadi
  const G = new Map<string, string[]>(); for (const id of moved) { const g = root(id); G.set(g, [...(G.get(g) ?? []), id]); }
  const back = new Set<string>();
  for (const list of G.values()) {
    const sum = (Q: Map<string, SecPlan>, M: Map<string, XY[]>) => list.map(id => scoreOf(Q.get(id), M.get(id)!, fh)).reduce((t, s) => ({ bad: t.bad + s.bad, v: t.v + s.v }), { bad: 0, v: 0 });
    const s0 = sum(P0, R), s1 = sum(P, cur);
    // yangi nuqson evaziga boʻsh joy toʻldirilmaydi: avval nuqsonlar soni, teng boʻlsa — qolgan baho
    if (s1.bad > s0.bad || (s1.bad === s0.bad && s1.v >= s0.v - 1)) list.forEach(id => back.add(id));
  }
  for (const id of back) { cur.set(id, R.get(id)!); moved.delete(id); }
  const left = [...P].filter(([id, p]) => !back.has(id) && (p.layout.plan?.chainDrop ?? 0) > 0.3).map(([id]) => id);
  return { buildings: docOf(cur, moved).buildings, moves: moves.filter(m => !back.has(m.bid)), left: [...new Set([...left, ...back])] };
}
