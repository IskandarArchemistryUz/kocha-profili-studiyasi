/**
 * Bogʻshunos · oʻsimlik turlarining oʻzbekcha va inglizcha nomlari (22.12.2026, egasi: «albom va smeta»). Ruscha nomi — `assort.ts` da (1979-yil tavsiya roʻyxati).
 * Ekish varagʻida nom varaq tilida, yonida lotincha: pitomnikdan olish va joyida tekshirish uchun ikkalasi ham kerak.
 */
import { asl, hozirgiTil } from './albomtil';
import { SPECIES } from './species';
import { csym, symOf } from './symbols';
import type { Belgi } from './varaq';

export const TUR_NOM: Record<string, [uz: string, en: string]> = {
  'Platycladus orientalis': ['Sharq tuyasi (biota)', 'Oriental arborvitae'], 'Picea pungens': ['Tikanli qoraqaragʻay', 'Blue spruce'], 'Cupressus arizonica': ['Arizona sarvi', 'Arizona cypress'],
  'Taxodium distichum': ['Botqoq sarvi', 'Bald cypress'], 'Juniperus virginiana': ['Virginiya archasi', 'Eastern red cedar'], 'Juniperus seravschanica': ['Zarafshon archasi', 'Zeravshan juniper'],
  'Pinus nigra subsp. pallasiana': ['Qrim qaragʻayi', 'Crimean pine'], 'Pinus nigra': ['Qora qaragʻay', 'Austrian pine'], 'Thuja occidentalis': ['Gʻarb tuyasi', 'Northern white cedar'],
  'Prunus armeniaca': ['Oʻrik', 'Apricot'], 'Albizia julibrissin': ['Albitsiya (ipak akatsiya)', 'Silk tree'], 'Cercis canadensis': ['Kanada argʻuvoni', 'Eastern redbud'],
  'Betula pendula': ['Oq qayin', 'Silver birch'], 'Crataegus turkestanica': ['Turkiston doʻlanasi', 'Turkestan hawthorn'], 'Crataegus pontica': ['Pont doʻlanasi', 'Pontic hawthorn'],
  'Gymnocladus dioicus': ['Kanada bunduki', 'Kentucky coffeetree'], 'Ulmus minor': ['Qayragʻoch', 'Field elm'], 'Gleditsia triacanthos': ['Gledichiya (tikandaraxt)', 'Honey locust'],
  'Quercus castaneifolia': ['Kashtanbargli eman', 'Chestnut-leaved oak'], 'Quercus robur': ['Oddiy eman', 'English oak'], 'Ziziphus jujuba': ['Chilonjiyda', 'Jujube'],
  'Salix alba': ['Oq tol', 'White willow'], 'Salix babylonica': ['Majnuntol', 'Weeping willow'], 'Celtis occidentalis': ['Gʻarb toʻgʻdonasi', 'Common hackberry'],
  'Catalpa speciosa': ['Katalpa', 'Northern catalpa'], 'Aesculus hippocastanum': ['Ot kashtani', 'Horse chestnut'], 'Acer platanoides': ['Oʻtkir bargli zarang', 'Norway maple'],
  'Acer campestre': ['Dala zarangi', 'Field maple'], 'Acer semenovii': ['Semyonov zarangi', 'Semenov maple'], 'Acer tataricum': ['Tatar zarangi', 'Tatar maple'],
  'Tilia platyphyllos': ['Yirik bargli joʻka', 'Large-leaved linden'], 'Tilia tomentosa': ['Kumushrang joʻka', 'Silver linden'], 'Koelreuteria paniculata': ['Kelreyteriya', 'Golden rain tree'],
  'Juglans regia': ['Yongʻoq', 'Common walnut'], 'Platanus orientalis': ['Sharq chinori', 'Oriental plane'], 'Styphnolobium japonicum': ['Yapon soforasi', 'Pagoda tree'],
  'Populus alba': ['Oq terak', 'White poplar'], 'Liriodendron tulipifera': ['Lola daraxti', 'Tulip tree'], 'Pistacia atlantica': ['Atlantika pistasi', 'Atlas pistachio'],
  'Morus alba': ['Oq tut', 'White mulberry'], 'Malus niedzwetzkyana': ['Nedzvetskiy olmasi', 'Niedzwetzky apple'], 'Fraxinus excelsior': ['Oddiy shumtol', 'European ash'],
  'Berberis vulgaris': ['Zirk', 'Common barberry'], 'Punica granatum': ['Anor', 'Pomegranate'], 'Lonicera microphylla': ['Mayda bargli shilvi', 'Small-leaved honeysuckle'],
  'Cotoneaster racemiflorus': ['Shingilgulli irgʻay', 'Racemose cotoneaster'], 'Elaeagnus angustifolia': ['Jiyda', 'Russian olive'], 'Prunus bucharica': ['Buxoro bodomi', 'Bukhara almond'],
  'Hippophae rhamnoides': ['Chakanda', 'Sea buckthorn'], 'Rosa canina': ['Itburun', 'Dog rose'], 'Syringa vulgaris': ['Nastarin', 'Common lilac'], 'Cotinus coggygria': ['Skumpiya', 'Smoke bush'],
  'Spiraea media': ['Oʻrta tobulgʻi', 'Russian spirea'], 'Rhus coriaria': ['Totum', 'Sicilian sumac'], 'Tamarix ramosissima': ['Yulgʻun', 'Saltcedar'],
};
/** Tur nomi albom tilida (qayta tarjima qilinmaydi); foydalanuvchi qoʻshgan turda — oʻzi yozgan nom */
export const turNomi = (s: { lat: string; ru: string }): string => { const q = TUR_NOM[s.lat], t = hozirgiTil(); return asl((t === 'ru' ? '' : q?.[t === 'en' ? 1 : 0]) || (s.ru && s.ru !== s.lat ? s.ru : s.lat)); };

/** Toshkent daraxtlar reyestridagi nomlarning ruschasi va inglizchasi (`species.ts` kalitlari). Reyestr yozuvi oʻzbekcha varaqda oʻzgarmaydi */
const REYESTR: Record<string, [ru: string, en: string]> = {
  'Eldor qaragʹay': ['Сосна эльдарская', 'Eldar pine'], 'Virgin archasi': ['Можжевельник виргинский', 'Eastern red cedar'], 'Oʹrik': ['Абрикос', 'Apricot'],
  'Madaniy olma': ['Яблоня домашняя', 'Domestic apple'], 'Yapon soforasi': ['Софора японская', 'Pagoda tree'], 'Oq tut': ['Шелковица белая', 'White mulberry'], Olcha: ['Вишня', 'Sour cherry'],
  'Oddiy shumtol': ['Ясень обыкновенный', 'European ash'], Gilos: ['Черешня', 'Sweet cherry'], 'Sharq biotasi': ['Биота восточная', 'Oriental arborvitae'],
  'Yuksak aylant': ['Айлант высочайший', 'Tree of heaven'], 'Pensilvaniya shumtoli': ['Ясень пенсильванский', 'Green ash'], 'Sharq chinori': ['Платан восточный (чинар)', 'Oriental plane'],
  'Tolali pavlovniya': ['Павловния войлочная', 'Empress tree'], 'Grek yongʹogʹi': ['Орех грецкий', 'Common walnut'], 'Oq terak': ['Тополь белый', 'White poplar'], 'Oddiy behi': ['Айва', 'Quince'],
  'Shumtol bargli zarang': ['Клён ясенелистный', 'Box elder'], 'Oddiy soxta kashtan': ['Каштан конский', 'Horse chestnut'], 'Arizon sarvi': ['Кипарис аризонский', 'Arizona cypress'],
  'Oddiy qaragʹay': ['Сосна обыкновенная', 'Scots pine'], 'Qrim qaragʹay': ['Сосна крымская', 'Crimean pine'], 'Oddiy olxoʹri': ['Слива домашняя', 'Plum'],
  'Gʹarb tuyasi': ['Туя западная', 'Northern white cedar'], 'Manzarali tut': ['Шелковица декоративная', 'Ornamental mulberry'], 'Oddiy eman': ['Дуб черешчатый', 'English oak'],
  'Amerika shumtoli': ['Ясень американский', 'White ash'], 'Oddiy qayragʹoch': ['Вяз малый', 'Field elm'], 'Qora terak': ['Тополь чёрный', 'Black poplar'],
  'Goʹzal katalpa': ['Катальпа прекрасная', 'Northern catalpa'], 'Bignoniya katalpasi': ['Катальпа бигнониевидная', 'Southern catalpa'], Shaftoli: ['Персик', 'Peach'],
  'Dala zarangi': ['Клён полевой', 'Field maple'], 'Oddiy gledichiya': ['Гледичия трёхколючковая', 'Honey locust'], 'Oq akatsiya': ['Робиния лжеакация', 'Black locust'],
  'Kavkaz xurmosi': ['Хурма кавказская', 'Date plum'], 'Qora tut (Shotut)': ['Шелковица чёрная (шатут)', 'Black mulberry'], 'Gʹarb chinori': ['Платан западный', 'American sycamore'],
  'Kashtan bargli eman': ['Дуб каштанолистный', 'Chestnut-leaved oak'], 'Ipak akatsiyasi': ['Альбиция ленкоранская', 'Silk tree'], 'Lola daraxti': ['Тюльпанное дерево', 'Tulip tree'],
  'Oq qayin': ['Берёза повислая', 'Silver birch'], 'Kanada bagryannigi': ['Церцис канадский', 'Eastern redbud'], 'Virgin xurmosi': ['Хурма виргинская', 'American persimmon'],
  'Glibtostrobussimon metasekvoya': ['Метасеквойя', 'Dawn redwood'], 'Turkiston zarangi': ['Клён туркестанский', 'Turkestan maple'], 'Sovun daraxti': ['Кёльрейтерия', 'Golden rain tree'],
  'Mayda bargli jiyda': ['Лох узколистный', 'Russian olive'], 'Semyonov zarangi': ['Клён Семёнова', 'Semenov maple'], 'Maydabargli qayragʹoch': ['Вяз приземистый', 'Siberian elm'],
  'Olovrangli maklyura': ['Маклюра оранжевая', 'Osage orange'], 'Oddiy chilonjiyda': ['Унаби', 'Jujube'], 'Majnun tol': ['Ива вавилонская', 'Weeping willow'],
  'Yapon qogʹoz daraxti': ['Бумажное дерево', 'Paper mulberry'], 'Yirik gulli magnoliya': ['Магнолия крупноцветковая', 'Southern magnolia'],
  'Pissarda olxoʹrisi': ['Алыча Писсарда', 'Purple-leaf plum'], 'Oqqaragʹay': ['Ель', 'Spruce'], 'Rezavor mevali olma': ['Яблоня ягодная', 'Siberian crab apple'],
  'Sada qayragʹoch': ['Вяз густой', 'Umbrella elm'], 'Kanada bagryannigi (Forest Pansy)': ['Церцис канадский (Forest Pansy)', 'Eastern redbud (Forest Pansy)'],
  'Kavkaz oqqaragʹayi': ['Ель восточная', 'Caucasian spruce'], 'Oq zarangi': ['Клён белый', 'White maple'], 'Toshkent xilokatalpasi': ['Хиталпа ташкентская', 'Chitalpa'],
  'Otkir bargli zarang': ['Клён остролистный', 'Norway maple'], 'Torbargli shumtol': ['Ясень узколистный', 'Narrow-leaved ash'], 'Momiq totim': ['Сумах пушистый', 'Staghorn sumac'],
  'Tikoni koʹk qoraqaragʹay': ['Ель голубая', 'Blue spruce'], 'Amerika joʹkasi': ['Липа американская', 'American linden'], 'Kumush zarang': ['Клён серебристый', 'Silver maple'],
  'Oq tol': ['Ива белая', 'White willow'], 'Qoya archasi': ['Можжевельник скальный', 'Rocky Mountain juniper'], 'Yilimli robiniya': ['Робиния клейкая', 'Clammy locust'],
};
export const reyestrNomi = (k: string): string => { const t = hozirgiTil(); return t === 'uz' ? k : asl(REYESTR[k]?.[t === 'ru' ? 0 : 1] ?? SPECIES[k]?.[0] ?? k); };

/** Reja belgilari: toj turi va yozuvi (bogʻ va hovli albomi uchun bitta roʻyxat) */
const TOJ: [ReturnType<typeof symOf>, string][] = [['yirik', 'Yirik daraxt, 20 m dan baland'], ['orta', 'Oʻrta daraxt, 15–20 m'], ['gul', 'Gullaydigan daraxt'], ['kichik', 'Kichik daraxt, 15 m gacha'], ['igna', 'Igna bargli'], ['kolonna', 'Ustunsimon toj']];
/** gulRang — rejadagi gullaydigan daraxtning oʻz rangi: belgi rejada yoʻq rangda chiqmaydi */
export const tojBelgi = (bor: Set<string>, buta: boolean, gulRang = '#f29bb8'): Belgi[] => [...TOJ.filter(b => bor.has(b[0])).map(b => ({ svg: (x: number, y: number) => csym(b[0], x, y, 1.6, b[0] === 'gul' ? { fc: gulRang } : {}), l: b[1] })), ...(buta ? [{ svg: (x: number, y: number) => csym('butaGuruh', x, y, 1.6), l: 'Buta guruhi' }] : [])];
