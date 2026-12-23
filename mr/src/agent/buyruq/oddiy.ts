/**
 * Qisqa jumla → amal, AI siz. Obyekt ushlangani uchun gap nima haqida ekani maʼlum: «2 qavat qoʻsh», «3 m shimolga sur», «velo yoʻlak qoʻsh».
 * Bitta soʻz tanilmasa ham null qaytadi: taxmin qilinmaydi, jumla AI ga beriladi (u boʻlmasa, foydalanuvchiga aytiladi).
 * Ikki xil oʻqilsa — ehtimoli kattasi bajariladi, ikkinchisi «yoki» tugmasi boʻladi; muhim narsa aytilmagan boʻlsa — tayyor javobli savol qaytadi.
 * Oʻzbekcha lotin va kirill, ruscha asosiy soʻzlar ham tushuniladi.
 */
import type { AmalX, Variant } from './tur';
export type ObTur = 'bino' | 'daha' | 'kocha' | 'atrof' | 'yol';
/** hozir — obyektning hozirgi oʻlchamlari: «15 metrga toraytir» 15 m gami yoki 15 m ga kammi, shundan bilinadi */
export interface Hozir { qavat?: number; uzunlik?: number; en?: number; /** qavat balandligi, m */ qavatH?: number; /** koʻcha yoʻnalishi */ yon?: string; /** koʻcha qismlarining eni */ qism?: Record<string, number> }
export interface Nima { tur: ObTur; /** bosilgan devor maʼlum */ devor?: boolean; /** bosilgan qavat (1 dan) */ qavat?: number; hozir?: Hozir }
export interface Tushundi { amallar: AmalX[]; yoki?: Variant[] }
export interface Soradi { savol: string; variant: Variant[] }

/* ---------- matnni bir xil koʻrinishga keltirish ---------- */
const KIR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ў: 'o', ф: 'f', х: 'h', ҳ: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
/** Apostroflar tushadi, kirill lotinga oʻtadi, x va h bitta: «Кўчага», «koʻchaga», «ko'chaga» → kochaga */
export const tozala = (s: string): string => s.toLowerCase().replace(/[ʻʼ’‘´`'ʹʾ]/g, '').replace(/[а-яёғқўҳ]/g, c => KIR[c] ?? '').replace(/x/g, 'h').replace(/−|–|—/g, '-').replace(/×/g, ' ');
/** Bir necha soʻzdan iborat iboralar bitta soʻzga keltiriladi */
const IBORA: [RegExp, string][] = [
  [/qizil chiziqdan/g, 'kochadan'], [/qizil chiziqqa/g, 'kochaga'], [/\bk ulise\b/g, 'kochaga'], [/\bot ulis[a-z]*/g, 'kochadan'], [/\b(vo dvor|k dvoru)\b/g, 'hovliga'], [/bolalar bogcha/g, 'bogcha'], [/yoq qil[a-z]*/g, 'ochir'], [/kerak emas/g, 'kerakmas'], [/turar( ?joy)? emas/g, 'noturar'],
  [/bosh qoldir[a-z]*/g, 'tozala'], [/(baland|yuqori|kop|ortiq) bolmasin/g, 'oshmasin'], [/mashina(lar)? yurmasin|mashinasiz|transportsiz/g, 'piyoda'], [/saqlab qol[a-z]*/g, 'saqla'],
  [/\b(1|bir|birinchi)-?\s*(va|,|-)\s*(2|ikki|ikkinchi)-?\s*(?=qavat)/g, 'pastki 2 '], [/\b(1|bir|birinchi)-?\s*(va|,|-)\s*(3|uch|uchinchi)-?\s*(?=qavat)/g, 'pastki 3 '],
];

const SON: Record<string, number> = { bir: 1, bitta: 1, ikki: 2, ikkita: 2, uch: 3, tort: 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, toqqiz: 9, on: 10, yigirma: 20, ottiz: 30, qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, toqson: 90, yuz: 100, odin: 1, odnu: 1, odna: 1, dva: 2, dve: 2, tri: 3, chetire: 4, pyat: 5, shest: 6, sem: 7, vosem: 8, devyat: 9, desyat: 10, dvenadsat: 12, pyatnadsat: 15, dvadsat: 20, tridsat: 30 };
const SON_RE = new RegExp(`^(${Object.keys(SON).sort((a, b) => b.length - a.length).join('|')})(inchi|nchi|ta|tasi|tadan|ga|taga|tani)?$`);
type Bir = 'm' | 'qavat' | 'gradus' | 'foiz' | 'ta' | '';
/** kel — sonning kelishigi: ga, gacha, dan; na — ruscha «на 2» (ayirma) */
interface Son { v: number; bir: Bir; tartib: boolean; kel: string; ishora: number }

/** Soʻz → belgi. Birinchi mos kelgani olinadi; «-» bilan boshlangani — maʼnosiz bogʻlovchi soʻz */
const LUGAT: [RegExp, string][] = [
  // yoʻnalish
  [/^(shimoli?|shimoliy)-?sharq(iy|qa|iga)?$|^severo-?vostok/, 'yon:shimoli_sharq'], [/^(shimoli?|shimoliy)-?garb(iy|ga|iga)?$|^severo-?zapad/, 'yon:shimoli_garb'], [/^(janubi?|janubiy)-?sharq(iy|qa|iga)?$|^yugo-?vostok/, 'yon:janubi_sharq'], [/^(janubi?|janubiy)-?garb(iy|ga|iga)?$|^yugo-?zapad/, 'yon:janubi_garb'],
  [/^shimol|^sever/, 'yon:shimol'], [/^janub|^yug$|^yujn/, 'yon:janub'], [/^sharq|^vostok|^vostoch/, 'yon:sharq'], [/^garb|^zapad/, 'yon:garb'],
  [/^ong(ga|dan|roqqa|roq|tomonga)?$|^(v)?pravo$|^napravo/, 'yon:ong'], [/^chap(ga|dan|roqqa|roq)?$|^(v)?levo$|^nalevo/, 'yon:chap'], [/^oldinga$|^oldga$|^vpered/, 'yon:oldinga'], [/^orqaga$|^orqasiga$|^nazad/, 'yon:orqaga'], [/^vverh/, 'yon:yuqori'], [/^vniz/, 'yon:past'],
  [/^(kocha|kochasi|yol)ga$/, 'KOCHAGA'], [/^(kocha|yol)dan$/, 'KOCHADAN'], [/^hovliga$/, 'HOVLIGA'], [/^hovlidan$/, 'HOVLIDAN'], [/^qoshni(si|lari|lar)?ga$/, 'QOSHNIGA'], [/^qoshni(si|lari|lar)?dan$/, 'QOSHNIDAN'], [/^qoshni(si|lari|lar)?$/, 'QOSHNI'],
  [/^ichkari(ga|da|roq|roqqa)?$/, 'ICHKARI'], [/^tashqari(ga|roq|roqqa)?$/, 'TASHQARI'], [/^yoni?ga$|^yonboshiga$|^ryadom$/, 'YONIGA'],
  [/^boricha$|^maksimal|^maks$|^max$|^ohirigacha$|^maksimum/, 'MAX'], [/^iloji$|^mumkin$|^qancha$/, '-MAX'], [/^ozgina$|^biroz$|^sal$|^nemnogo$|^chut$/, 'OZ'],
  // koʻcha qismlari
  [/^velo(yolak|yolagi|yolakni|sipedchilar|siped|dorojk\w*)?$/, 'q:velo'], [/^darah(t|tlar|tzor)(ni|lar|larni|ini)?$|^kokalamzor|^derev/, 'q:yash'], [/^trotuar(ni|lar|larni|ini|i)?$/, 'q:piy'], [/^avtobus/, 'q:bus'], [/^tramvay/, 'q:tram'], [/^ariq(ni|cha)?$/, 'q:ariq'], [/^ajratuvchi/, 'q:med'], [/^polosa|^harakat$|^mashina$|^transport$/, 'q:qat'],
  [/^piyoda(lar|si)?$|^peshehod/, 'PIYODA'], [/^yolak(ni|lar|larni|cha)?$|^yolagi(ni)?$|^dorojk|^yoli(ni)?$/, 'YOLAK'], [/^qator(i|ini|ni)?$|^bolagi$/, 'QATOR'], [/^ikkala$|^ikkita(la)?si$|^obe(ih)?$/, 'IKKALA'],
  // funksiya
  [/^savdo(li)?$|^dokon(lar|li)?$|^magazin|^torgov|^kommersiya|^bozor(ga)?$/, 'v:savdo'], [/^ofis(lar|li|ga)?$/, 'v:ofis'], [/^mehmonhona(ga|si)?$|^otel|^gostinis/, 'v:mehmonxona'], [/^maktab(ga|ni|i)?$|^shkol/, 'v:maktab'], [/^bogcha(ga|si)?$|^mtm$|^sadik$|^detsad/, 'v:mtm'], [/^(poli)?klinika(ga|si)?$|^shifohona/, 'v:poliklinika'], [/^park(ga|i)?$|^bog(ga|i)?$|^skver/, 'v:yashil'], [/^sport(ga)?$/, 'v:sport'], [/^aralash(ga)?$/, 'v:aralash'], [/^ombor(ga|hona)?$|^sklad/, 'v:logistika'], [/^parkovka(ni|lar|larni|ga|si)?$|^avtoturargoh(ni|i|ga)?$|^turargoh(ni|i)?$/, 'PARK'],
  [/^noturar$|^nejil/, 'NOTURAR'], [/^turar(joy|ga)?$|^jiloy|^jil|^yashash$/, 'TURAR'], [/^yordamchi$/, 'YORDAMCHI'],
  // koʻrinish
  [/^gisht(li|dan|ga)?$|^kirpich/, 'mat:gisht'], [/^suvoq(li|dan)?$|^shtukaturka/, 'mat:suvoq'], [/^keramogranit/, 'mat:keramogranit'], [/^tosh(li|dan)?$|^travertin(dan)?$|^marmar(dan)?$|^kamen/, 'mat:tosh'], [/^kompozit(dan)?$|^alyukobond/, 'mat:kompozit'], [/^fibrotsement|^fibrosement/, 'mat:fibrotsement'], [/^metall(dan)?$/, 'mat:metall'], [/^shisha(dan|li)?$|^vitraj|^steklo/, 'SHISHA'], [/^beton(dan)?$/, 'mat:beton'], [/^yogoch(dan|li)?$|^derevyan/, 'mat:yogoch'], [/^terrakota/, 'mat:terrakota'], [/^koshin(li|dan)?$/, 'mat:koshin'],
  [/^oq$|^oqish$|^beliy|^belim/, 'r:#f4f2ec'], [/^qora$|^chern/, 'r:#2b2d30'], [/^kul$|^kulrang$|^seriy|^serim/, 'r:#9a9c9e'], [/^qizil$|^krasn/, 'r:#a8432f'], [/^jigar$|^jigarrang$|^korichn/, 'r:#7a4b35'], [/^sariq$|^jelt/, 'r:#d8b04a'], [/^kok$|^sin(iy|im)$/, 'r:#3f6f9f'], [/^bej$/, 'r:#e3d5bb'], [/^pushti$/, 'r:#d9a79a'], [/^yashil(roq)?$|^zelen/, 'YASHIL'],
  [/^rang(li|ga|da|i|ini|ni)?$|^svet$/, 'RANG'], [/^deraza(lar|lari|larni|larini|ni|si)?$|^oyna(lar|lari|larni|si)?$|^okna$/, 'DERAZA'], [/^balkon(lar|lari|larni|larini|i|ini|li|ni)?$/, 'BALKON'], [/^balkonsiz$/, 'BALKONSIZ'], [/^panorama(li|viy)?$/, 'PANORAMA'], [/^lenta(li)?$/, 'd:lenta'], [/^ravoq(li)?$|^arka(li)?$/, 'd:ravoq'], [/^fransuz(cha)?$/, 'FRANSUZ'], [/^klassik$/, 'd:klassik'], [/^lodjiya(li)?$/, 'b:lodjiya'], [/^terrasa(li|ni|lar)?$/, 'TERRASA'],
  [/^tom(i|ini|ning|ga|da|dagi|iga|idagi|lar|lari)?$|^krish|^krov/, 'TOM'], [/^tekis$/, 'TEKIS'], [/^nishab(li)?$|^skat/, 'NISHAB'], [/^mansarda(li)?$/, 'MANSARD'], [/^quyosh$|^solnechn/, 'QUYOSH'], [/^panel(i|lar|lari|larini|ni|li)?$/, 'PANEL'],
  [/^devor(i|ni|ini|lar|larni)?$|^sten|^uchi(ni)?$/, 'DEVOR'], [/^fasad(i|ni|ini)?$/, 'FASAD'],
  // oʻlcham
  [/^en(i|ini|iga)?$|^kenglig(i|ini)$|^shirin/, 'ENI'], [/^uzunlig(i|ini|iga)$|^dlin/, 'UZUNLIGI'], [/^balandlig(i|ini|iga)$|^visot/, 'BALANDLIGI'], [/^oralig(i|ini)$|^oraliq$|^orasi(ni|da)?$|^masofa(si|ni|sini)?$/, 'ORASI'], [/^oraliqsiz$|^tutash$/, 'TUTASH'], [/^umumiy$/, 'UMUMIY'],
  [/^navbat(ga|i|da)?$|^ochered/, 'NAVBAT'], [/^variant(ini|ni)?$/, 'VARIANT'], [/^boshqa(cha)?$|^qayta$|^drugoy/, 'BOSHQA'], [/^parallel/, 'PARALLEL'], [/^soat$|^strelka(si|siga)?$/, 'SOAT'], [/^qarshi$|^teskari(ga|siga)?$|^protiv/, 'QARSHI'], [/^boyicha$|^yonalishida$/, 'BOYICHA'],
  [/^minoralar(ni)?$|^bashni$/, 't:minora'], [/^minora(li|ni)?$|^bashnya/, 'MINORA'], [/^perimetr(al)?$/, 't:perimetr'], [/^qatorlar$/, 't:qatorlar'],
  // feʼllar
  [/^qosh(ing|ib|ilsin|sin|gin|inglar|ish)?$|^dobav|^plyus$/, 'QOSH'], [/^yana$|^yeshe$|^eshe$|^yesho$|^esho$/, 'YANA'], [/^koproq$|^oshir(ing|ib|ilsin)?$|^uvelich/, 'OSHIR'], [/^kotar(ing|ib|ilsin)?$|^podnimi|^nadstro/, 'KOTAR'], [/^baland(roq|lat|latib|lating)?$|^vishe$/, 'BALAND'], [/^past(roq|roqqa|lat|ga)?$|^nije$/, 'PASTROQ'], [/^pasaytir(ing|ib|ilsin)?$|^tushir(ing|ib|ilsin)?$|^kamaytir(ing|ib|ilsin)?$|^sniz|^umenshi/, 'TUSHIR'], [/^kam(roq)?$/, 'KAM'],
  [/^ol(ib|ing|in|sin|gin)?$/, 'OL'], [/^tashla(ng|sin|nsin|b)?$/, 'TASHLA'], [/^(ochir|yoqot)(ing|ib|ilsin|gin|sin)?$|^kerakmas$|^korinmasin$|^uberi|^udali|^snesi/, 'OCHIR'], [/^yoq$/, 'YOQ'], [/^buz(ing|ib|ilsin|gin|sin|iladi|ilgan)?$/, 'BUZ'], [/^tozala(ng|b|nsin)?$/, 'TOZALA'], [/^saqla(ng|b|nsin|nib|sin)?$|^qoldir(ing|ilsin)?$|^qolsin$|^ostav/, 'SAQLA'], [/^qaytar(ing|ib|ilsin)?$|^verni/, 'QAYTAR'], [/^yetkaz(ing|ib|ilsin)?$|^yetsin$/, 'YETKAZ'],
  [/^sur(ing|ib|ilsin|gin|sin|ish)?$|^siljit(ing|ilsin)?$|^kochir(ing|ib|ilsin)?$|^(po|s|pere|oto|pri)dvin|^smesti/, 'SUR'], [/^yaqin(roq|lashtir|lashtiring|lashtirib|lashsin)?$/, 'YAQIN'], [/^uzoq(roq|lashtir|lashtiring|lashtirib|lashsin)?$/, 'UZOQ'], [/^bur(ing|ib|ilsin|gin|sin)?$|^aylantir(ing|ib|ilsin)?$|^buril(sin|tir)$|^poverni|^razverni/, 'BUR'], [/^qarat(ing|ib|ilsin)?$|^qarasin$/, 'QARAT'],
  [/^uzaytir(ing|ib|ilsin)?$|^uzunroq$|^chozib?$/, 'UZAY'], [/^qisqartir(ing|ib|ilsin)?$|^qisqaroq$|^kaltaroq$/, 'QISQA'], [/^kengaytir(ing|ib|ilsin)?$|^kengroq$|^rasshir/, 'KENG'], [/^toraytir(ing|ib|ilsin)?$|^torroq$|^suz/, 'TOR'], [/^kengaymasin$|^ozgarmasin$/, 'QOTGAN'],
  [/^chekintir(ing|ib|ilsin)?$|^chekinsin$|^pogona(li|si|sini|ni|lar)?$/, 'POGONA'], [/^yuqorisi(ni)?$|^yuqori(dagi|gi|da)?$|^tepasi(ni)?$|^ustki$|^ohirgi$/, 'YUQORISI'], [/^yuqoriga$/, 'yon:yuqori'], [/^pastki$|^nijn|^past(i|ida|idagi)$/, 'PASTKI'],
  [/^nusha(si|sini|la|lang|ni)?$|^kopiya|^skopir/, 'NUSXA'], [/^hudd?i$|^shunday(ini|i)?$|^shunga$|^ohshash(ini)?$/, 'XUDDI'], [/^bol(ing|ib|insin|gin|aklarga|akka|akla)?$|^ajrat(ing|ib|ilsin)?$|^razdeli/, 'BOL'], [/^ortasidan$|^popolam$/, 'ORTA'], [/^joyla(ng|b|shtir|shtiring|sh)?$|^qayta-?joyla(sh|shtir)?$/, 'JOYLA'], [/^qur(ing|ilsin|ib)?$|^qoy(ing|ib|ilsin|gin|sin)?$|^postav|^postroy/, 'QOY'], [/^yangi$|^nov/, 'YANGI'], [/^loyihaga$/, 'LOYIHAGA'], [/^ek(ing|ib|ilsin)?$|^posadi/, 'EK'], [/^otkaz(ing|ib|ilsin)?$/, 'OTKAZ'],
  [/^oshmasin$|^balandmas$/, 'OSHMASIN'], [/^kamida$/, 'KAMIDA'], [/^kopi$/, 'KOPI'],
  // tomon va hudud soʻzlari
  [/^tomon(i|ga|iga|dan|idan|da|ida|dagi|idagi|ini|ni)?$|^storon/, 'TOMON'], [/^kocha(ni|si|sini|sida|niki|lar)?$|^ulis/, 'KOCHA'], [/^hovli(ni|si)?$/, 'HOVLI'], [/^yer(ga|da)?$|^joy(ga|iga)?$|^mesto/, '-YER'],
  // maʼnosiz
  [/^(tanlangan(ni|ning|lar|lari|larni|larini|larning)?|tanlagan|belgilangan(ni|ning|lar|lari|larni|larini|larning)?|belgilagan|ushbu|vibrann[a-z]*|videlenn[a-z]*|binoning|binosining|uyning|shu|bu|uni|buni|shuni|oshani|osha|mana|ana|iltimos|menga|men|endi|keyin|ham|faqat|esa|bilan|uchun|va|kerak|qil|qiling|qilib|qilgin|qilinsin|qilaylik|qilsin|ber|bering|boladi|bolsin|bolishi|bolib|bolsa|bosin|ozgartir|ozgartiring|almashtir|binoni|bino|binosi|binoga|binosini|binolar|binolarni|uy|uyi|uyni|uyga|obyekt|obyektni|narsani|dahani|daha|dahaga|kvartal|kvartalni|yol|yolni|qismi|qismini|qismga|berib|chiq|chiqar|kelsin|tursin|tekin|joyida|hammasi|hammasini|hammasining|butun|butunlay|eng|boshlab|boylab|markazi|maydoni|maydonchasi|lekin|ammo|korsat|kor|sdelay|pust|budet|ot|k|v|i|po|zdanie|zdaniya|dom|et[oau]|sdelat|nado|pojaluysta|chtobi)$/, '-'],
];

interface Bag { son: Son[]; b: Map<string, number> }
function boxla(bolak: string): Bag | null {
  const s = bolak.replace(/(\d),(\d)/g, '$1.$2').replace(/%/g, ' foiz ').replace(/°/g, ' gradus ').replace(/(\d)([a-z])/g, '$1 $2').replace(/(\d)-([a-z])/g, '$1- $2');
  const xs = s.split(/[\s()«»"“”:!?]+/).filter(Boolean), son: Son[] = [], b = new Map<string, number>(), qosh = (k: string) => b.set(k, (b.get(k) ?? 0) + 1); let osti = false, yaqinda: Son | null = null, rus = '';
  const yangi = (o: Son) => { if (rus && !o.kel) o.kel = rus; rus = ''; yaqinda = o; son.push(o); osti = true; };
  for (let x of xs) {
    if (x === '-') continue; let ishora = 0; if (/^[+-](?=\d)/.test(x)) { ishora = x[0] === '-' ? -1 : 1; x = x.slice(1); }
    if (/^\d+(\.\d+)?-?$/.test(x)) { yangi({ v: parseFloat(x), bir: '', tartib: /-$/.test(x), kel: '', ishora }); continue; }
    const y = yaqinda as Son | null;
    if (/^-?ta(ga|ni|sini)?$|^dona$|^shtuk/.test(x) && y && !y.bir) { y.bir = 'ta'; if (/ga$/.test(x)) y.kel = 'ga'; continue; }
    const w = x.replace(/^-/, ''), sm = w.match(SON_RE); if (w === 'do') { rus = 'gacha'; continue; } if (w === 'na') { rus = 'na'; continue; }
    if (sm) {
      const v = SON[sm[1]], q = sm[2] ?? '';
      if (osti && y && !y.bir && !y.tartib && v < 10 && y.v % 10 === 0) { y.v += v; if (/nchi/.test(q)) y.tartib = true; continue; }
      yangi({ v, bir: /^(ta|tasi|tadan|taga|tani)$/.test(q) || /ta$/.test(sm[1]) ? 'ta' : '', tartib: /nchi/.test(q), kel: /ga$/.test(q) ? 'ga' : '', ishora }); continue;
    }
    if (/^yarim$/.test(w) && y) { y.v += 0.5; continue; }
    if (/^ga(cha)?$/.test(w) && y) { y.kel = w; continue; }
    if (/^(inchi|nchi|chi)$/.test(w) && y) { y.tartib = true; continue; }
    const kel = (w.match(/(dan|gacha|ga)$/) ?? [''])[0];
    if (/^qavat|^etaj/.test(w)) { if (y && (!y.bir || y.bir === 'ta')) { y.bir = 'qavat'; y.kel ||= kel; } else qosh('QAVAT'); yaqinda = null; osti = false; continue; }
    if (/^m$|^metr(ga|gacha|li|lik|ni|i|ov|a|dan|cha|lar)?$/.test(w)) { if (!y) return null; if (!y.bir) y.bir = 'm'; y.kel ||= kel; osti = false; continue; }
    if (/^grad(us)?/.test(w)) { if (!y) return null; y.bir = 'gradus'; osti = false; continue; }
    if (/^foiz/.test(w)) { if (!y) return null; y.bir = 'foiz'; osti = false; continue; }
    osti = false; const l = LUGAT.find(([re]) => re.test(w)); if (!l) return null; if (l[1][0] !== '-') qosh(l[1]);
  }
  return { son, b };
}

/* ---------- belgilar → amal ---------- */
interface Yoki { nom: string; a: AmalX }
/** Muhim narsa aytilmagan: jumla tushunarli, lekin tomon yoki miqdor yoʻq */
class Savol extends Error { constructor(readonly savol: string, readonly v: Yoki[]) { super(savol); } }
class Oqish {
  yoki: Yoki[] = [];
  constructor(readonly s: Son[], private readonly b: Map<string, number>) {}
  bor(...k: string[]): boolean { return k.some(x => this.b.has(x)); }
  /** belgini ishlatib oʻchirish */
  ol(...k: string[]): boolean { let r = false; for (const x of k) if (this.b.delete(x)) r = true; return r; }
  bosh(p: string): string | undefined { for (const k of this.b.keys()) if (k.startsWith(p)) { this.b.delete(k); return k.slice(p.length); } return undefined; }
  borBosh(p: string): boolean { return [...this.b.keys()].some(k => k.startsWith(p)); }
  sonOl(f: (x: Son) => boolean): Son | undefined { const i = this.s.findIndex(f); return i < 0 ? undefined : this.s.splice(i, 1)[0]; }
  metr(): Son | undefined { return this.sonOl(x => !x.tartib && x.bir === 'm') ?? this.sonOl(x => !x.tartib && x.bir === ''); }
  get tugadi(): boolean { return !this.s.length && !this.b.size; }
}
const TOM8 = ['shimol', 'janub', 'sharq', 'garb', 'shimoli_sharq', 'shimoli_garb', 'janubi_sharq', 'janubi_garb'], TOM_NOM: Record<string, string> = { shimol: 'Shimol', janub: 'Janub', sharq: 'Sharq', garb: 'Gʻarb' };
const ga = (t: string): string => `${TOM_NOM[t]}${/q$/.test(t) ? 'qa' : 'ga'}`, son = (x: number): string => String(Math.round(x * 100) / 100).replace('.', ','), oraliqda = (v: number, a: number, b: number) => v >= a && v <= b;
/** Koʻchaning ikki yoni */
const yonlari = (q: Nima): string[] => (q.hozir?.yon?.startsWith('shimol') ? ['sharq', 'garb'] : ['shimol', 'janub']);
const olibmi = (o: Oqish): boolean => { if (o.ol('OCHIR', 'YOQ')) { o.ol('OL', 'TASHLA', 'QOY'); return true; } if (o.bor('TASHLA') || (o.bor('OL') && o.bor('QOY'))) { o.ol('TASHLA', 'OL', 'QOY'); return true; } return false; };
const olibBor = (o: Oqish): boolean => o.bor('OCHIR', 'TASHLA', 'YOQ') || (o.bor('OL') && o.bor('QOY'));
/** Butun obyektni olib tashlash: yolgʻiz «yoʻq» soʻzi yetarli emas */
const ochirmi = (o: Oqish): boolean => (o.bor('OCHIR', 'TASHLA') || (o.bor('OL') && o.bor('QOY'))) && olibmi(o);
/** «15 metrga toraytir»: 15 m gami yoki 15 m ga kammi — hozirgi oʻlchamga qarab. boshqa — ikkinchi oʻqilishi ham mumkin */
function oqilish(n: Son, belgi: 1 | -1, hozir: number | undefined, kam: number): { tur: 'aniq' | 'farq'; boshqa: boolean } {
  if (n.kel === 'gacha') return { tur: 'aniq', boshqa: false }; if (n.kel !== 'ga' || n.ishora) return { tur: 'farq', boshqa: false };
  if (hozir == null) return { tur: 'aniq', boshqa: false }; const gaBol = belgi > 0 ? n.v > hozir + 0.01 : n.v < hozir - 0.01 && n.v >= kam, gachaKam = hozir + belgi * n.v >= kam; if (belgi > 0) return { tur: gaBol ? 'aniq' : 'farq', boshqa: false };
  if (!gaBol && !gachaKam) return { tur: 'aniq', boshqa: false }; if (gaBol !== gachaKam) return { tur: gaBol ? 'aniq' : 'farq', boshqa: false }; return { tur: n.v >= hozir - n.v ? 'aniq' : 'farq', boshqa: Math.abs(hozir - 2 * n.v) > 0.01 };
}
function yon(o: Oqish, bino: boolean): string | undefined {
  const y = o.bosh('yon:'); if (y) { o.ol('TOMON'); return y; }
  if (o.ol('KOCHAGA')) return 'kochaga'; if (o.ol('KOCHADAN')) { o.ol('ICHKARI', 'UZOQ'); return 'kochadan'; } if (o.ol('HOVLIGA')) return 'hovliga'; if (o.ol('HOVLIDAN')) return 'hovlidan'; if (o.ol('QOSHNIGA')) return 'qoshniga'; if (o.ol('QOSHNIDAN')) { o.ol('UZOQ'); return 'qoshnidan'; }
  if (bino && o.bor('KOCHA') && o.bor('TOMON')) { o.ol('KOCHA', 'TOMON'); return 'kochaga'; } if (bino && o.bor('HOVLI') && o.bor('TOMON')) { o.ol('HOVLI', 'TOMON'); return 'hovliga'; }
  if (bino && o.ol('ICHKARI')) return 'kochadan'; return undefined;
}

function korinish(o: Oqish): AmalX | null {
  const a: AmalX = { amal: 'korinish' }; const mat = o.bosh('mat:'); if (mat) a.material = mat;
  if (o.bor('TOM')) { if (o.ol('TEKIS')) a.tom = 'tekis'; else if (o.ol('MANSARD')) a.tom = 'mansard'; else if (o.ol('NISHAB')) { const n = o.sonOl(x => [1, 2, 4].includes(x.v))?.v ?? 2; a.tom = n === 1 ? 'bir' : n === 4 ? 'tort' : 'ikki'; } if (a.tom) o.ol('TOM'); }
  if (o.bor('DERAZA')) { const d = o.bosh('d:') ?? (o.ol('PANORAMA') ? 'panorama' : o.ol('FRANSUZ') ? 'fransuz' : undefined); if (d) { a.deraza = d; o.ol('DERAZA'); } } else if (o.ol('PANORAMA')) a.deraza = 'panorama';
  if (o.ol('BALKONSIZ')) a.balkon = 'yoq'; else if (o.bor('BALKON') || o.bor('b:lodjiya')) { const b = o.bosh('b:') ?? (o.ol('SHISHA') ? 'shisha' : o.ol('FRANSUZ') ? 'fransuz' : olibmi(o) ? 'yoq' : o.ol('QOSH') ? 'ochiq' : undefined); if (b) { a.balkon = b; o.ol('BALKON'); } }
  if (!a.material && o.ol('SHISHA')) a.material = 'shisha';
  const r = o.bosh('r:'); if (r) a.rang = r; else if (o.bor('YASHIL') && o.bor('RANG', 'FASAD')) { o.ol('YASHIL'); a.rang = '#8aa58f'; } if (a.rang || a.material) o.ol('RANG', 'FASAD', 'DEVOR');
  return Object.keys(a).length > 1 ? a : null;
}
const BINO_VAZIFA = new Set(['turar', 'aralash', 'maktab', 'mtm', 'poliklinika', 'savdo', 'ofis', 'mehmonxona', 'logistika']);
function vazifa(o: Oqish, bino: boolean): string | undefined {
  const v = o.bosh('v:'); if (v) return v; if (o.ol('TURAR')) return 'turar'; if (!bino && o.ol('PARK')) return 'avtoturargoh'; if (!bino && o.ol('YASHIL')) return 'yashil'; return undefined;
}
/** Tom ustidagi yashil qatlam yoki quyosh panellari ulushi */
function tomQatlam(o: Oqish): AmalX | null {
  if (!((o.bor('TOM') && o.bor('YASHIL', 'QUYOSH', 'q:yash', 'v:yashil')) || (o.bor('QUYOSH') && o.bor('PANEL')))) return null;
  const f = o.sonOl(x => x.bir === 'foiz' || x.bir === ''), qu = o.ol('QUYOSH'), ya = o.ol('YASHIL', 'q:yash', 'v:yashil'); o.ol('TOM', 'PANEL'); if (qu && ya) return null; const yoq = olibmi(o); o.ol('QOSH', 'QOY', 'EK');
  return { amal: 'tom', [qu ? 'quyosh' : 'yashil']: yoq ? 0 : f?.v ?? 60 };
}
/** Qavat soni: bino va daha uchun bitta. dahada «9 qavatgacha», «9 qavatdan oshmasin» — chegara */
function qavat(o: Oqish, q: Nima, daha: boolean): AmalX | null {
  const s = o.s.filter(x => !x.tartib && x.bir === 'qavat'); let n: Son | undefined;
  if (s.length === 2 && s[0].kel === 'dan' && /ga/.test(s[1].kel)) { o.s.splice(o.s.indexOf(s[0]), 1); n = o.sonOl(x => x === s[1]); n!.kel = 'gacha'; } else n = o.sonOl(x => !x.tartib && x.bir === 'qavat') ?? (o.bor('QAVAT') ? o.sonOl(x => !x.tartib && (x.bir === '' || x.bir === 'ta')) : undefined);
  if (!n && !(o.bor('BALAND', 'PASTROQ', 'KOTAR', 'TUSHIR', 'QAVAT') && !o.s.some(x => !x.tartib) && !o.bor('SUR', 'BALANDLIGI', 'DEVOR', 'ENI', 'UZUNLIGI'))) return null;
  if (n && (!Number.isInteger(n.v) || n.v > 60)) return null; const v = n?.v ?? 1; o.ol('QAVAT', 'MINORA');
  const kop = o.bor('QOSH', 'KOTAR', 'BALAND', 'OSHIR') || (o.bor('YANA') && !olibBor(o) && !o.bor('TUSHIR', 'PASTROQ', 'KAM')) || n?.ishora === 1, kam = olibBor(o) || o.bor('TUSHIR', 'PASTROQ', 'KAM') || (o.bor('OL') && !o.bor('QOSH')) || n?.ishora === -1;
  if (o.ol('OSHMASIN')) { o.ol('KOPI', 'YUQORISI'); return { amal: 'qavat', tur: 'kopi', n: v }; } if (o.ol('KAMIDA')) return { amal: 'qavat', tur: 'kami', n: v }; if (o.ol('KOPI')) return { amal: 'qavat', tur: 'kopi', n: v };
  if (n && o.ol('YETKAZ')) return { amal: 'qavat', tur: 'aniq', n: v }; if (!kop && !kam) { if (!n) return null; return { amal: 'qavat', tur: daha && n.kel === 'gacha' ? 'kopi' : 'aniq', n: v }; } if (kop && kam) return null;
  olibmi(o); o.ol('QOSH', 'KOTAR', 'BALAND', 'OSHIR', 'YANA', 'TUSHIR', 'PASTROQ', 'KAM', 'OL', 'YUQORISI'); const b: 1 | -1 = kop ? 1 : -1, r = n ? oqilish(n, b, q.hozir?.qavat, 1) : { tur: 'farq' as const, boshqa: false };
  if (r.boshqa) o.yoki.push(r.tur === 'aniq' ? { nom: `${v} qavat kam`, a: { amal: 'qavat', tur: 'farq', n: -v } } : { nom: `${v} qavat qolsin`, a: { amal: 'qavat', tur: 'aniq', n: v } });
  if (!n) for (const k of [2, 3]) o.yoki.push({ nom: `${b > 0 ? '+' : '−'}${k} qavat`, a: { amal: 'qavat', tur: 'farq', n: b * k } });
  return r.tur === 'aniq' ? { amal: 'qavat', tur: 'aniq', n: v } : { amal: 'qavat', tur: 'farq', n: b * v };
}
/** Eni yoki uzunligi: aniq son, «ga» va «gacha», sonsiz «kengroq» */
function olcham(o: Oqish, yasa: (tur: 'aniq' | 'farq', m: number) => AmalX, hozir: number | undefined, odat: number, eng: number, yana: number[]): AmalX | null {
  const m = o.metr(), kam = o.bor('QISQA', 'TOR', 'TUSHIR', 'KAM') || (m?.ishora ?? 0) < 0, kop = o.bor('UZAY', 'KENG', 'OSHIR', 'QOSH', 'YANA') || (m?.ishora ?? 0) > 0, yet = o.bor('YETKAZ');
  o.ol('UZUNLIGI', 'UZAY', 'QISQA', 'ENI', 'KENG', 'TOR', 'TUSHIR', 'KAM', 'OSHIR', 'QOSH', 'YANA', 'YETKAZ'); if (!m) { if (kam === kop) return null; const b = kam ? -1 : 1; for (const k of yana) o.yoki.push({ nom: `${b > 0 ? '+' : '−'}${son(k)} m`, a: yasa('farq', b * k) }); return yasa('farq', b * odat); }
  if (yet || (!kam && !kop)) return yasa('aniq', m.v); if (kam && kop) return null; const b: 1 | -1 = kam ? -1 : 1, r = oqilish(m, b, hozir, eng);
  if (hozir == null && m.kel === 'ga') r.tur = 'farq'; if (r.boshqa) o.yoki.push(r.tur === 'aniq' ? { nom: `${son(m.v)} m ga kam`, a: yasa('farq', -m.v) } : { nom: `${son(m.v)} m qolsin`, a: yasa('aniq', m.v) }); return r.tur === 'aniq' ? yasa('aniq', m.v) : yasa('farq', b * m.v);
}

function binoAmal(o: Oqish, q: Nima): AmalX | null {
  const tartib = o.sonOl(x => x.tartib && x.bir === 'qavat');
  // pastki qavatlar: vazifasi yoki balandligi
  if (o.bor('PASTKI') || (tartib && tartib.kel !== 'dan' && !o.bor('POGONA', 'ICHKARI', 'YUQORISI', 'TASHQARI', 'KOCHADAN', 'SUR') && !olibBor(o))) {
    const bor = o.ol('PASTKI'), n = tartib?.v ?? (bor ? o.sonOl(x => x.bir === 'qavat')?.v : undefined) ?? 1; o.ol('QAVAT'); if (o.ol('BALANDLIGI')) { const m = o.metr(); return n === 1 && m ? { amal: 'birinchi_balandlik', m: m.v } : null; }
    const v = o.ol('YORDAMCHI') ? 'yordamchi' : vazifa(o, true); if (!v || !['savdo', 'aralash', 'yordamchi', 'turar'].includes(v) || (tartib && n > 1)) return null; return { amal: 'birinchi_qavat', vazifa: v === 'aralash' ? 'savdo' : v, ...(n > 1 ? { qavat: n } : {}) };
  }
  if (tartib && olibBor(o)) { olibmi(o); o.yoki.push({ nom: `${tartib.v} qavat olib tashla`, a: { amal: 'qavat', tur: 'farq', n: -tartib.v } }); return { amal: 'qavat', tur: 'farq', n: -1 }; }
  // pogʻona: «5-qavatdan 3 m ichkariga», «yuqori 2 qavat 3 m ichkarida», «pogʻonasini olib tashla»
  const ust = o.bor('YUQORISI') && !olibBor(o) && !o.bor('OL') && q.hozir?.qavat ? o.s.find(x => x.bir === 'qavat') : undefined;
  if (o.bor('POGONA') || (tartib && o.bor('ICHKARI', 'KOCHADAN', 'YUQORISI', 'SUR')) || (o.bor('YUQORISI') && o.bor('ICHKARI', 'KOCHADAN') && (ust || q.qavat))) {
    o.ol('POGONA', 'TERRASA'); if (olibmi(o)) return { amal: 'pogona', olib: true }; if (ust) o.sonOl(x => x === ust);
    const m = o.sonOl(x => x.bir === 'm') ?? o.sonOl(x => x.bir === ''), tomon = o.bosh('yon:') ?? (o.ol('KOCHADAN', 'KOCHA') ? 'kocha' : o.ol('HOVLIDAN', 'HOVLI') ? 'hovli' : undefined); o.ol('ICHKARI', 'YUQORISI', 'SUR', 'QOSH', 'TOMON', 'OL', 'QAVAT');
    if (tomon && !TOM8.includes(tomon) && !['kocha', 'hovli'].includes(tomon)) return null; const from = tartib?.v ?? (ust ? q.hozir!.qavat! - ust.v + 1 : q.qavat); return { amal: 'pogona', ...(from != null && from > 1 ? { qavatdan: from } : {}), m: m?.v ?? 3, ...(tomon ? { devor: tomon } : {}) };
  }
  if (tartib) return null;
  if (o.bor('NAVBAT')) { const n = o.sonOl(x => oraliqda(x.v, 1, 5)); if (!n) return null; o.ol('NAVBAT', 'OTKAZ', 'QOY'); return { amal: 'navbat', n: n.v }; }
  if (o.bor('NUSXA', 'XUDDI')) { o.ol('NUSXA', 'XUDDI', 'OL', 'QOY', 'QOSH', 'YONIGA', 'YANGI', 'YANA'); const n = o.sonOl(x => oraliqda(x.v, 1, 6)), y = yon(o, true); return { amal: 'nusxa', soni: n?.v ?? 1, ...(y ? { yon: y } : {}) }; }
  if (o.ol('BOL')) { const m = o.sonOl(x => x.bir === 'm'), n = o.sonOl(x => oraliqda(x.v, 2, 4)); o.ol('ORTA', 'ORASI', 'QAVAT'); return { amal: 'bol', soni: n?.v ?? 2, ...(o.ol('TUTASH') ? { oraliq: 0 } : m ? { oraliq: m.v } : {}) }; }
  // balandligi metrda — qavatga oʻtkaziladi
  if (o.bor('BALANDLIGI') && q.hozir?.qavatH) { const m = o.sonOl(x => x.bir === 'm' || x.bir === ''); if (!m || m.v < q.hozir.qavatH) return null; o.ol('BALANDLIGI', 'YETKAZ'); const n = Math.floor(m.v / q.hozir.qavatH + 0.05); return { amal: 'qavat', tur: o.ol('OSHMASIN') ? 'kopi' : 'aniq', n }; }
  { const n = qavat(o, q, false); if (n) return n; }
  // burish
  if (o.bor('PARALLEL') || o.bor('QARAT')) { if (!o.ol('KOCHAGA', 'KOCHA')) return null; o.ol('PARALLEL', 'QARAT', 'BUR'); return { amal: 'bur', kocha: true }; }
  { const g = o.sonOl(x => x.bir === 'gradus') ?? (o.bor('BUR') ? o.sonOl(x => x.bir === '') : undefined);
    if (g) { let s = g.ishora || 1; if (o.ol('QARSHI')) s = -1; o.ol('SOAT', 'BOYICHA'); const y = o.bosh('yon:'); if (y === 'chap') s = -1; else if (y && y !== 'ong') return null; o.ol('BUR', 'TOMON'); return oraliqda(g.v, 0.5, 180) ? { amal: 'bur', gradus: s * g.v } : null; }
    if (o.ol('BUR') && o.tugadi) throw new Savol('Necha gradusga?', [...[15, -15, 90].map(x => ({ nom: `${Math.abs(x)}° ${x > 0 ? 'oʻngga' : 'chapga'}`, a: { amal: 'bur', gradus: x } })), { nom: 'Koʻchaga parallel', a: { amal: 'bur', kocha: true } }]); }
  if (o.bor('ORASI')) { const m = o.metr(); if (!m) return null; o.ol('ORASI', 'QOSHNI', 'QOSHNIDAN', 'UZOQ'); return { amal: 'sur', yon: 'qoshnidan', oraliq: m.v }; }
  // devor: «janubiy devorni 2 m tashqariga», «sharqiy tomonini 3 m qisqartir», «sharqqa 6 m uzaytir»
  if ((o.bor('DEVOR') && !o.borBosh('mat:') && !o.borBosh('r:')) || (o.bor('QISQA', 'UZAY') && o.borBosh('yon:'))) {
    const m = o.metr(); if (!m) return korinish(o); o.ol('DEVOR'); const y = o.bosh('yon:'), d = y && TOM8.includes(y) ? y : o.ol('KOCHA', 'KOCHADAN') ? 'kocha' : o.ol('HOVLI', 'HOVLIDAN') ? 'hovli' : undefined, ich = o.bor('ICHKARI', 'QISQA') || y === 'orqaga'; if (y && !d && !['oldinga', 'orqaga'].includes(y)) return null;
    o.ol('ICHKARI', 'QISQA', 'UZAY', 'TASHQARI', 'SUR', 'TOMON', 'KOCHAGA', 'HOVLIGA', 'QOSH'); const v = ich ? -m.v : m.v * (m.ishora || 1); if (!d && !q.devor) throw new Savol('Qaysi devorni?', [['kocha', 'Koʻcha tomondagi'], ['hovli', 'Hovli tomondagi'], ...Object.entries({ shimol: 'Shimoliy', janub: 'Janubiy', sharq: 'Sharqiy', garb: 'Gʻarbiy' })].map(([id, nom]) => ({ nom, a: { amal: 'devor', devor: id, m: v } })));
    return { amal: 'devor', devor: d ?? 'shu', m: v };
  }
  { const nima = o.bor('UZUNLIGI', 'UZAY', 'QISQA') ? 'uzunlik' as const : o.bor('ENI', 'KENG', 'TOR') ? 'en' as const : null; if (nima) return olcham(o, (tur, m) => ({ amal: 'olcham', nima, tur, m }), q.hozir?.[nima], nima === 'en' ? 2 : 4, 6, nima === 'en' ? [1, 3] : [2, 8]); }
  // surish
  if (o.bor('SUR', 'YAQIN', 'UZOQ', 'MAX', 'KOCHAGA', 'KOCHADAN', 'HOVLIGA', 'HOVLIDAN', 'QOSHNIGA', 'QOSHNIDAN', 'ICHKARI') || o.borBosh('yon:')) {
    const max = o.ol('MAX'), oz = o.ol('OZ'), sur = o.bor('SUR', 'YAQIN', 'UZOQ'), yaqin = o.bor('YAQIN'), y0 = yon(o, true), y = yaqin && y0 === 'kochadan' ? 'kochaga' : y0; o.ol('SUR', 'YAQIN', 'UZOQ', 'TOMON', 'ICHKARI', 'YANA'); const m = max ? undefined : o.metr(); if (!sur && !m && !max) return null; const M = max ? 'max' : m?.v ?? (oz ? 1 : 3);
    if (!y) { if (yaqin || !o.tugadi) return null; throw new Savol('Qaysi tomonga?', [{ nom: 'Koʻchadan ichkariga', a: { amal: 'sur', yon: 'kochadan', m: M } }, ...['shimol', 'janub', 'sharq', 'garb'].map(t => ({ nom: ga(t), a: { amal: 'sur', yon: t, m: M } }))]); }
    if (!m && !max) for (const k of oz ? [3, 5] : [1, 5]) o.yoki.push({ nom: `${k} m`, a: { amal: 'sur', yon: y, m: k } }); if (!m && !max) o.yoki.push({ nom: 'Iloji boricha', a: { amal: 'sur', yon: y, m: 'max' } }); return { amal: 'sur', yon: y, m: M };
  }
  { const t = tomQatlam(o); if (t) return t; } { const k = korinish(o); if (k) { o.ol('QOY', 'QOSH'); return k; } } { const v = vazifa(o, true); if (v) return BINO_VAZIFA.has(v) ? { amal: 'bino_funksiya', vazifa: v } : null; }
  { const bz = o.ol('BUZ'); if (ochirmi(o) || bz) { o.ol('TASHLA', 'OL'); return { amal: 'ochir' }; } } return null;
}
function dahaAmal(o: Oqish, q: Nima): AmalX | null {
  if (o.bor('BOSHQA', 'VARIANT', 'JOYLA')) { o.ol('BOSHQA', 'VARIANT', 'JOYLA', 'QOY', 'YANGI', 'YANA'); o.sonOl(x => x.v === 1); return { amal: 'joylash', boshqaVariant: true }; }
  const t = o.bosh('t:'); if (t) { const n = o.sonOl(x => x.bir === 'qavat'); o.ol('QOY'); return { amal: 'joylash', tipologiya: t, ...(n ? { maxQavat: n.v } : {}) }; }
  if (o.bor('YANGI', 'QOY')) { const n = o.sonOl(x => x.bir === 'qavat'), m = o.ol('MINORA'), v = vazifa(o, false); o.sonOl(x => x.v === 1 && x.bir !== 'm'); o.ol('YANGI', 'QOY', 'QOSH', 'QAVAT', 'YANA'); if (v && !BINO_VAZIFA.has(v)) return n ? null : { amal: 'funksiya', vazifa: v }; return { amal: 'yangi_bino', ...(n ? { qavat: n.v } : m ? { qavat: 16 } : {}), ...(m ? { uzunlik: 24, en: 24 } : {}), ...(v ? { vazifa: v } : {}) }; }
  if (!o.s.length && !o.bor('QAVAT', 'TOM', 'BALKON', 'QUYOSH')) { const bz = o.ol('BUZ', 'TOZALA'); if (ochirmi(o) || bz) { o.ol('TASHLA', 'OL'); return { amal: 'ochir' }; } }
  const tartib = o.sonOl(x => x.tartib && x.bir === 'qavat'), past = o.ol('PASTKI'); if (tartib || past) { const n = tartib?.v ?? o.sonOl(x => x.bir === 'qavat')?.v ?? 1, v = o.ol('YORDAMCHI') ? 'yordamchi' : vazifa(o, false); return v && ['savdo', 'yordamchi', 'turar'].includes(v) && (!tartib || n === 1) ? { amal: 'birinchi_qavat', vazifa: v, ...(n > 1 ? { qavat: n } : {}) } : null; }
  { const n = qavat(o, q, true); if (n) return n; } { const s = tomQatlam(o); if (s) return s; } { const k = korinish(o); if (k) return k; }
  if (o.bor('NAVBAT')) { const n = o.sonOl(x => oraliqda(x.v, 1, 5)); if (!n) return null; o.ol('NAVBAT', 'OTKAZ'); return { amal: 'navbat', n: n.v }; } const v = vazifa(o, false); return v ? { amal: 'funksiya', vazifa: v } : null;
}
function kochaAmal(o: Oqish, q: Nima): AmalX | null {
  // piyoda koʻchasi — butun koʻcha; piyoda yoʻlagi — uning qismi
  if (o.bor('PIYODA') && !o.bor('YOLAK') && !o.s.length && !o.bor('QOSH', 'KENG', 'TOR')) { o.ol('PIYODA', 'KOCHA'); return { amal: 'kocha_profili', profil: 'piyoda-12' }; }
  let p = o.bosh('q:'); if (!p && o.ol('PIYODA')) p = 'piy'; if (!p && o.ol('PARK')) p = 'park'; if (!p && o.ol('YASHIL')) p = 'yash'; if (!p && o.bor('YOLAK')) return null;
  if (p) {
    const qism = p; o.ol('YOLAK', 'QATOR'); let tomon: string | undefined; const ikki = o.ol('IKKALA') || (o.bor('TOMON') && !!o.sonOl(x => x.v === 2 && x.bir !== 'm')), bir = !ikki && o.bor('TOMON') && !!o.sonOl(x => x.v === 1 && x.bir !== 'm'), y = o.bosh('yon:'); if (y && !TOM8.includes(y)) return null;
    if (o.bor('TOMON') || y) { o.ol('TOMON'); if (y) tomon = y; else if (!ikki && !bir) return null; } const qotgan = o.ol('QOTGAN'); if (qotgan) o.ol('KOCHA', 'ENI', 'UMUMIY');
    const yasa = (x: Record<string, unknown>): AmalX => { const a: AmalX = { amal: 'kocha_qism', qism, ...x, ...(tomon ? { tomon } : {}), ...(qotgan ? { jami: 'shu' } : {}) }; if (bir && !tomon) throw new Savol('Qaysi tomoniga?', yonlari(q).map(t => ({ nom: `${TOM_NOM[t]} tomoniga`, a: { ...a, tomon: t } }))); return a; };
    if (olibmi(o)) { o.ol('KOCHA'); return yasa({ ish: 'olib' }); }
    // «4 polosali» — boʻlaklar soni
    if (qism === 'qat') { const n = o.sonOl(x => (x.bir === '' || x.bir === 'ta') && Number.isInteger(x.v) && oraliqda(x.v, 1, 8)); if (n && !o.bor('QOSH', 'KENG', 'TOR')) { o.ol('KOCHA'); return yasa({ ish: 'soni', soni: n.v }); } if (n) return null; }
    if (o.bor('KENG', 'TOR', 'OSHIR', 'TUSHIR')) return olcham(o, (tur, m) => yasa({ ish: tur === 'aniq' ? 'eni' : 'farq', m }), q.hozir?.qism?.[qism], qism === 'qat' ? 0.25 : 1, 1, qism === 'qat' ? [0.5] : [0.5, 2]);
    const m = o.metr(), qosh = o.bor('QOSH', 'EK', 'QOY', 'OTKAZ', 'YANA'); if (!m && !qosh && o.bor('ENI')) return null; o.ol('QOSH', 'EK', 'QOY', 'OTKAZ', 'YANA', 'ENI', 'KOCHA');
    // «velo yoʻlak 2 m»: bor boʻlsa eni oʻzgaradi, yoʻq boʻlsa qoʻshiladi
    return yasa({ ish: qosh || !m || (q.hozir?.qism && !(qism in q.hozir.qism)) ? 'qosh' : 'eni', ...(m ? { m: m.v } : {}) });
  }
  if (o.bor('SUR') || o.borBosh('yon:')) { const y = o.bosh('yon:'), max = o.ol('MAX'), oz = o.ol('OZ'), m = max ? undefined : o.metr(); o.ol('SUR', 'TOMON', 'KOCHA'); const M = max ? 'max' : m?.v ?? (oz ? 1 : 3); if (!y) { if (!o.tugadi) return null; throw new Savol('Qaysi tomonga?', yonlari(q).map(t => ({ nom: ga(t), a: { amal: 'kocha_sur', yon: t, m: M } }))); } return { amal: 'kocha_sur', yon: y, m: M }; }
  if (o.s.length || o.bor('TOR', 'TUSHIR', 'QISQA', 'KENG', 'OSHIR')) { o.ol('KOCHA'); return olcham(o, (tur, m) => ({ amal: 'kocha_en', tur, m }), q.hozir?.en, 2, 5, [1, 5]); }
  { const bz = o.ol('BUZ'); if (ochirmi(o) || bz) { o.ol('TASHLA', 'OL', 'KOCHA'); return { amal: 'kocha_ochir' }; } } return null;
}
function atrofAmal(o: Oqish): AmalX | null {
  const a = (ish: string): AmalX => ({ amal: 'atrof_bino', ish }); if (o.ol('SAQLA')) return a('saqla'); if (o.ol('QAYTAR')) return a('qaytar'); if (o.ol('BUZ')) { o.ol('TASHLA', 'OL'); return a('buz'); } if (o.ol('NOTURAR')) return a('noturar'); if (o.ol('TURAR')) return a('turar'); const v = o.bosh('v:'); if (v) return a(v === 'turar' ? 'turar' : 'noturar'); return ochirmi(o) ? a('olib') : null;
}
function yolAmal(o: Oqish): AmalX | null {
  const a = (ish: string): AmalX => ({ amal: 'atrof_yol', ish }); if (o.ol('LOYIHAGA')) { o.ol('OL', 'QOSH', 'KOCHA'); return a('loyihaga'); } if (o.ol('QAYTAR')) return a('qaytar'); o.ol('KOCHA'); return o.ol('BUZ') || ochirmi(o) ? (o.ol('TASHLA', 'OL'), a('olib')) : null;
}

const amali = (b: Bag, q: Nima): { a: AmalX; yoki: Yoki[] } | null => { const o = new Oqish(b.son.map(x => ({ ...x })), new Map(b.b)), a = q.tur === 'bino' ? binoAmal(o, q) : q.tur === 'daha' ? dahaAmal(o, q) : q.tur === 'kocha' ? kochaAmal(o, q) : q.tur === 'atrof' ? atrofAmal(o) : yolAmal(o); return a && o.tugadi ? { a, yoki: o.yoki } : null; };
/** Bogʻlovchisiz yozilgan ikki buyruq («2 qavat qoʻsh 3 m shimolga sur») birinchi feʼldan keyin ajraladi */
const FEL = /^(qosh|qil|sur|bur|tashla|ochir|bolsin|qoy|kotar|tushir|pasaytir|oshir|kengaytir|toraytir|uzaytir|qisqartir)(ing|ib|gin|ilsin)?$/;
function bolakAmal(s: string, q: Nima): { a: AmalX; yoki: Yoki[] }[] | null {
  const g = boxla(s); if (!g || (!g.son.length && !g.b.size)) return null; const r = amali(g, q); if (r) return [r]; const xs = s.split(/\s+/);
  for (let i = 0; i < xs.length - 1; i++) if (FEL.test(xs[i])) { const x = boxla(xs.slice(0, i + 1).join(' ')), y = boxla(xs.slice(i + 1).join(' ')), p = x && (x.son.length || x.b.size) ? amali(x, q) : null, n = y && (y.son.length || y.b.size) ? amali(y, q) : null; if (p && n) return [p, n]; } return null;
}

/** Jumlani amallarga ajratish; toʻliq tushunilmasa — null */
export function oddiy(matn: string, q: Nima): Tushundi | Soradi | null {
  const r = oqi(matn, q); if (r || q.tur !== 'yol') return r;
  // mavjud yoʻlga koʻcha buyrugʻi: avval loyihaga olinadi, keyin kesimi oʻzgaradi
  const k = oqi(matn, { tur: 'kocha' }), ol: AmalX = { amal: 'atrof_yol', ish: 'loyihaga' }; if (!k) return null; const v = (x: Variant): Variant => ({ ...x, amallar: [ol, ...x.amallar] });
  return 'amallar' in k ? { amallar: [ol, ...k.amallar], ...(k.yoki ? { yoki: k.yoki.map(v) } : {}) } : { savol: k.savol, variant: k.variant.map(v) };
}
function oqi(matn: string, q: Nima): Tushundi | Soradi | null {
  let s = tozala(matn).trim(); if (!s || s.length > 200) return null; for (const [re, x] of IBORA) s = s.replace(re, x);
  const bol = s.replace(/(\d)[.,](\d)/g, '$1·$2').split(/[,;.\n]+|\s(?:va|hamda|keyin|song|songra|lekin|ammo|i|potom|zatem)\s/).map(x => x.replace(/·/g, '.').trim()).filter(Boolean); if (!bol.length || bol.length > 6) return null;
  const out: { a: AmalX; yoki: Yoki[] }[] = [];
  for (let i = 0; i < bol.length; i++) {
    try { const r = bolakAmal(bol[i], q); if (!r) return null; out.push(...r); }
    catch (e) { if (!(e instanceof Savol)) throw e; const qolgan: AmalX[] = []; for (const b of bol.slice(i + 1)) { try { const r = bolakAmal(b, q); if (!r) return null; qolgan.push(...r.map(x => x.a)); } catch { return null; } } return { savol: e.savol, variant: e.v.map(v => ({ nom: v.nom, amallar: [...out.map(x => x.a), v.a, ...qolgan] })) }; }
  }
  const amallar = out.map(x => x.a), yoki = out.flatMap((x, i) => x.yoki.map(y => ({ nom: y.nom, amallar: amallar.map((a, j) => (j === i ? y.a : a)) }))); return { amallar, ...(yoki.length ? { yoki } : {}) };
}
/** Jumla boshqa turdagi obyektga tegishlimi: bino ushlanganida «velo yoʻlak qoʻsh» deyilsa — koʻcha */
export function boshqasi(matn: string, q: Nima): ObTur | null {
  const s = tozala(matn); if (/^[\d\s.,]*(m|metr)?$/.test(s) || (q.tur === 'daha' && /\bdaha|\bkvartal/.test(s)) || (q.tur === 'bino' && /\bbino/.test(s)) || (q.tur === 'kocha' && /\bkocha/.test(s))) return null;
  for (const tur of (['bino', 'daha', 'kocha'] as const).filter(t => t !== q.tur)) { const r = oddiy(matn, { tur }); if (r && 'amallar' in r && r.amallar.every(a => a.amal !== 'ochir' && a.amal !== 'kocha_ochir')) return tur; } return null;
}
