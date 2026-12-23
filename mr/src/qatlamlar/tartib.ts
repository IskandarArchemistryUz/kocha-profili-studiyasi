/** Qatlamlar qayerda turishi. Har holat — sonlar toʻplami; shakl almashganda ular orasida ravon yuriladi. */
export type Shakl = 'ustma' | 'yonma';
/** a — mazmun, v — varaq shaffofligi */
export interface Joy { dx: number; dy: number; dz: number; a: number; v: number }
export interface Kam { az: number; el: number }
export interface Tartib { N: Joy[]; kam: Kam; /** varaqlarni bogʻlovchi chiziqlar */ bog: number }
export interface Kirish {
  shakl: Shakl; yigiq: boolean; /** varaqlar oraligʻi: 1 — odatdagi */ oraliq: number;
  /** yonma-yon: varaqlar eng yirik chiqadigan burilish, gradus */ burilish: number; /** tik ekran: yozuv varaqlar orasida turadi */ tor: boolean;
  /** uchastkaning uzun va qisqa tomoni, m */ W: number; D: number; /** sahna eni ÷ boʻyi */ nis: number;
  /** har qatlam: mavjud holatmi (yigʻilganda koʻrinmaydi), eng baland binosi, m */ q: { mavjud: boolean; bal: number }[];
}
export const rad = (d: number): number => d * Math.PI / 180;

export function tartib(p: Kirish): Tartib {
  const { W, D, q, nis } = p, tik = nis < 1, yot = (a: number, b: number, c: number) => tik ? c : a + (b - a) * Math.max(0, Math.min(1, (nis - 1.7) / .8));   // a — oddiy, b — past va keng, c — tik ekran
  if (p.yigiq) return { N: q.map((x, i) => ({ dx: 0, dy: 0, dz: i * .06, a: x.mavjud && q.length > 1 ? 0 : 1, v: i ? 0 : 1 })), kam: { az: 210, el: yot(34, 28, 42) }, bog: 0 };
  if (p.shakl === 'ustma') {   // oraliq varaqning ekrandagi boʻyiga qarab: pastki qatlamning uchdan ikki qismi ochiq qoladi
    const kam = { az: 210, el: tik ? 30 : 26 }, s = Math.abs(Math.sin(rad(kam.az))), c = Math.abs(Math.cos(rad(kam.az))), tikka = Math.cos(rad(kam.el)), boy = (W * s + D * c) * Math.sin(rad(kam.el)), en = W * c + D * s;
    let qadam = .74 * boy * p.oraliq;
    if (p.tor) {   // tik telefon: yozuv varaqlar orasidagi uchburchakka sigʻadigan oraliqdan boshlanadi, odatdagisi ekran boʻyini toʻldiradi
      const eng = Math.max(.74 * boy, .38 * en), orta = Math.max(eng * 1.1, Math.min(eng * 1.6, (en / nis * .92 - boy - Math.max(...q.map(x => x.bal)) * tikka) / Math.max(1, q.length - 1))), o = (p.oraliq - 1) / .65;
      qadam = o < 0 ? orta + (orta - eng) * o : orta * (1 + .35 * o);
    }
    qadam /= tikka;
    return { N: q.map((_, i) => ({ dx: 0, dy: 0, dz: i * qadam, a: 1, v: 1 })), kam, bog: 1 };
  }
  // yonma-yon: bitta tekislikda, qisqa tomoni boʻylab surilgan; baland binoli varaq oldingisidan biroz uzoqroq turadi
  // oraliq uchastka kattaligiga nisbatan; tik ekranda varaqlar orasiga yozuv ham sigʻadi
  let y = 0; const boshliq = .12 * Math.sqrt(W * D) * p.oraliq + (p.tor ? .2 * W : 0), N = q.map((x, i): Joy => { if (i) y -= D + boshliq + (x.bal ? Math.min(D * .35, x.bal * (p.tor ? 1.2 : .54)) : 0); return { dx: 0, dy: y, dz: 0, a: 1, v: 1 }; });
  return { N, kam: { az: p.burilish, el: 33 }, bog: 1 };
}

const ar = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ikki holat orasi */
export const oraJoy = (a: Joy, b: Joy, t: number): Joy => ({ dx: ar(a.dx, b.dx, t), dy: ar(a.dy, b.dy, t), dz: ar(a.dz, b.dz, t), a: ar(a.a, b.a, t), v: ar(a.v, b.v, t) });
export const oraKam = (a: Kam, b: Kam, t: number): Kam => ({ az: ar(a.az, b.az, t), el: ar(a.el, b.el, t) });
export const ora = ar;
