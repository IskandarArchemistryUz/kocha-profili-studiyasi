import type { Geography } from './geography';

type Pair = [string, string];
type Language = 'uz' | 'ru' | 'en';
type Caption = {title:string; place:string; section:string; ids:number[]; facts:Pair[]};

// Keep the snapshot independent of the active editor and the export runtime.
export function captions(ids:string[], labels:string[], geo:Geography | undefined, lang:Language) {
  const t = (uz:string, en:string, ru:string) => lang === 'uz' ? uz : lang === 'ru' ? ru : en;
  const locale = lang === 'en' ? 'en-US' : 'ru-RU';
  const num = (n:number, decimals=0) => Number.isFinite(n)
    ? n.toLocaleString(locale, {maximumFractionDigits:decimals}) : '—';
  const area = (n:number) => num(n) + t(' m²', ' m²', ' м²');
  const floors = (lo:number, hi:number) => lo === hi ? num(lo) : num(lo) + '–' + num(hi);
  const count = (n:number, uz:string, en:string, plural:string, ru:[string,string,string]) => {
    const form = n % 100 >= 11 && n % 100 <= 14 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2;
    return num(n) + ' ' + t(uz, n === 1 ? en : plural, ru[form]);
  };
  const storeys = (n:number) => count(n, 'qavat', 'floor', 'floors', ['этаж','этажа','этажей']);
  const title = new Map([
    ['balkon', t('Balkondan manzara', 'View from the balcony', 'Вид с балкона')],
    ['hovli', t('Ichki hovli', 'Courtyard', 'Внутренний двор')],
    ['kirish', t('Uyga kirish', 'Building entrance', 'Вход в дом')],
    ['dron', t('Tomlar va hovlilar', 'Rooftops and courtyards', 'Крыши и дворы')],
    ['detal', t('Fasadlar', 'Facades', 'Фасады')],
    ['kocha', t('Ko‘cha', 'Street', 'Улица')],
    ['qush', t('Umumiy ko‘rinish', 'Overview', 'Общий вид')],
    ['ichkari', t('Xona', 'Interior', 'Интерьер')],
    ['kech', t('Oqshom', 'Evening', 'Вечер')],
    ['tun', t('Tun', 'Night', 'Ночь')],
  ]);
  const material = new Map([
    ['suvoq', t('Suvoq', 'Plaster', 'Штукатурка')],
    ['gisht', t('G‘isht', 'Brick', 'Кирпич')],
    ['keramogranit', t('Keramogranit', 'Porcelain tiles', 'Керамогранит')],
    ['tosh', t('Tosh', 'Stone', 'Камень')],
    ['kompozit', t('Kompozit', 'Composite', 'Композит')],
    ['fibrotsement', t('Tolali sement', 'Fibre cement', 'Фиброцемент')],
    ['metall', t('Metall', 'Metal', 'Металл')],
    ['shisha', t('Shisha', 'Glass', 'Стекло')],
    ['beton', t('Beton', 'Concrete', 'Бетон')],
    ['yogoch', t('Yog‘och', 'Wood', 'Дерево')],
    ['terrakota', t('Terrakota', 'Terracotta', 'Терракота')],
    ['koshin', t('Koshin', 'Glazed tiles', 'Изразцы')],
  ]);
  const roof = new Map([
    ['tekis', t('Tekis', 'Flat', 'Плоская')],
    ['ikki', t('Ikki nishabli', 'Gable', 'Двускатная')],
    ['tort', t('To‘rt nishabli', 'Hip', 'Вальмовая')],
    ['bir', t('Bir nishabli', 'Single-pitch', 'Односкатная')],
    ['mansard', t('Mansardali', 'Mansard', 'Мансардная')],
  ]);
  const levelLabel = t('Qavatlar', 'Floors', 'Этажи');
  const footprint = t('Qurilish izi', 'Building footprint', 'Площадь застройки');
  const g = geo?.totals;
  const stats:Pair[] = g ? [
    [t('Hudud', 'Site area', 'Площадь участка'), num(g.siteHa, 2) + t(' ga',' ha',' га')],
    [t('Kvartallar', 'Blocks', 'Кварталы'), num(g.blocks)],
    [t('Binolar', 'Buildings', 'Здания'), num(g.buildings)],
    [t('Xonadonlar', 'Apartments', 'Квартиры'), num(g.apartments)],
  ] : [];
  const more:Pair[] = g ? [
    [levelLabel, g.buildings ? floors(g.minFloors, g.maxFloors) : '—'],
    [t('Hisobiy aholi', 'Estimated residents', 'Расчётное население'), num(g.population)],
    [footprint, area(g.footprint)],
    [t('Jami qavatlar maydoni', 'Gross floor area', 'Общая площадь этажей'), area(g.gfa)],
    [t('Hovli ko‘kalamzori', 'Courtyard greenery', 'Озеленение дворов'), area(g.green)],
    [t('Daraxtlar', 'Trees', 'Деревья'), num(g.trees)],
    [t('Yashil tomlar', 'Green roof area', 'Площадь зелёных крыш'), area(g.roofGreen)],
    [t('Tekis tomlar', 'Flat roofs', 'Плоские крыши'), num(g.flat)],
    [t('Avtoturargoh o‘rinlari', 'Parking spaces', 'Машино-места'), num(g.parking)],
  ] : [];
  const buildings = (geo?.b ?? []).map((b):Pair[] => {
    const rows:Pair[] = [[levelLabel,num(b.floors)], [footprint,area(b.area)]];
    const facade = material.get(b.mat), cover = roof.get(b.roof);
    if (facade) rows.push([t('Fasad', 'Facade', 'Фасад'), facade]);
    if (cover) rows.push([t('Tom', 'Roof', 'Крыша'), cover]);
    return rows;
  });
  const shots = ids.map((id, i):Caption => {
    const view = title.get(id);
    const out:Caption = {title:view ?? labels[i] ?? id, place:'', section:'', ids:[], facts:[]};
    if (!view || !geo || !g || !Object.hasOwn(geo.shots,id)) return out;
    const shot = geo.shots[id];
    out.ids = [...new Set(shot.ids.filter(j => Number.isInteger(j) && j >= 0 && j < geo.b.length))];
    const selected = out.ids.map(j => geo.b[j]);
    if (shot.block != null && shot.block >= 0) {
      const n = shot.block + 1;
      out.place = t(n+'-kvartal', 'Block '+n, 'Квартал '+n);
    }
    if (out.ids.length) {
      const numbers = out.ids.map(j => String(j+1).padStart(2,'0')).join(', ');
      out.section = out.ids.length === 1
        ? t(numbers+'-bino', 'Building '+numbers, 'Здание '+numbers)
        : t('Binolar '+numbers, 'Buildings '+numbers, 'Здания '+numbers);
    }
    const facts = out.facts;
    if (id === 'hovli') {
      const local = shot.local;
      if (local) facts.push(
        ['grass', area(local.green) + t(' ko‘kalamzor', ' of greenery', ' озеленения')],
        ['play', area(local.play) + t(' o‘yin maydoni', ' of play space', ' игровых площадок')],
        ['trees', count(local.trees, 'ta daraxt', 'tree', 'trees', ['дерево','дерева','деревьев'])],
      );
    } else if (id === 'dron' || id === 'qush') {
      out.place = t('Butun hudud', 'Entire site', 'Весь участок');
      out.section = count(g.blocks, 'ta kvartal', 'block', 'blocks', ['квартал','квартала','кварталов']);
      if (g.buildings) facts.push(['levels', g.minFloors === g.maxFloors ? storeys(g.minFloors) :
        floors(g.minFloors,g.maxFloors) + t(' qavat', ' floors', ' эт.')]);
      facts.push(['grass', area(g.roofGreen) + t(' yashil tom', ' of green roofs', ' зелёных крыш')],
        ['roof', count(g.flat,'ta tekis tom','flat roof','flat roofs',['плоская крыша','плоские крыши','плоских крыш'])]);
    } else if (selected.length) {
      const first = selected[0];
      if (shot.floor != null && shot.floor > 0)
        facts.push(['levels', t(shot.floor+'-qavat', 'Floor '+shot.floor, shot.floor+'-й этаж')]);
      const heights = selected.map(b => b.floors);
      const lo = Math.min(...heights), hi = Math.max(...heights);
      facts.push(['house', lo === hi ? storeys(lo) : floors(lo,hi) + t(' qavat',' floors',' эт.')]);
      const facade = material.get(first.mat);
      if (facade && selected.every(b => b.mat === first.mat)) facts.push(['paving',facade]);
      if (selected.length === 1 && facts.length < 3)
        facts.push(['grid', area(first.area) + t(' qurilish izi',' footprint',' застройки')]);
    }
    return out;
  });
  return {stats, more, shots, buildings};
}
