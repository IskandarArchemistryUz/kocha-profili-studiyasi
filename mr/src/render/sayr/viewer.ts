import type { Geography } from './geography';
import { captions } from './captions';
import style from './presentation.css?raw';
import player from './presentation.js?raw';
import mark from './mark.svg?raw';
import regular from '@fontsource/golos-text/files/golos-text-latin-400-normal.woff2?inline';
import medium from '@fontsource/golos-text/files/golos-text-latin-500-normal.woff2?inline';
import semibold from '@fontsource/golos-text/files/golos-text-latin-600-normal.woff2?inline';

const words = {
  uz: { play:'Davom etish', pause:'Toʻxtatish', hold:'Shu yerda qolish', wait:'Keyingi rakursda qolish', resume:'Sayrni davom ettirish', next:'Keyingi rakurs', prev:'Oldingi rakurs', full:'Toʻliq ekran', fail:'Videoni ochib boʻlmadi', info:'Loyiha koʻrsatkichlari', map:'Bosh reja', hide:'Maʼlumotlarni yashirish', show:'Maʼlumotlarni koʻrsatish', close:'Yopish', building:'Bino', camera:'3D kamera yoʻnalishi', hint:'Tafsilotlarni koʻrish uchun binoni tanlang.', unit:'m', tour:'AI Sayr' },
  en: { play:'Play', pause:'Pause', hold:'Stay here', wait:'Stay at next view', resume:'Resume tour', next:'Next view', prev:'Previous view', full:'Full screen', fail:'Could not open video', info:'Project details', map:'Site plan', hide:'Hide details', show:'Show details', close:'Close', building:'Building', camera:'3D camera direction', hint:'Select a building for details.', unit:'m', tour:'AI Tour' },
  ru: { play:'Продолжить', pause:'Пауза', hold:'Остаться здесь', wait:'Остаться на следующем ракурсе', resume:'Продолжить тур', next:'Следующий ракурс', prev:'Предыдущий ракурс', full:'На весь экран', fail:'Не удалось открыть видео', info:'Показатели проекта', map:'Генплан', hide:'Скрыть данные', show:'Показать данные', close:'Закрыть', building:'Здание', camera:'Направление 3D-камеры', hint:'Выберите здание, чтобы узнать подробности.', unit:'м', tour:'ИИ-тур' },
};
export interface ViewData { geo?: Geography; ids: string[] }
const fonts = [regular, medium, semibold].map((url,i) =>
  `@font-face{font-family:Golos;font-weight:${400+100*i};src:url("${url}") format("woff2")}`).join('\n');

// User strings travel only as JSON and are written through textContent in the offline player.
export async function viewer(movie: Blob, title: string, labels: string[], hold: number, flight: number, lang: keyof typeof words, data?: ViewData) {
  const text = words[lang], ids = data?.ids ?? labels.map(()=>'');
  const geo = data?.geo;
  const route = ids.map((id,i) => {
    const shot=geo?.shots[id];
    if (!shot) return null;
    return { pose:[shot.x,shot.y,shot.h,shot.bearing,shot.fov], track:geo?.tracks[id+'>'+ids[(i+1)%ids.length]] };
  });
  const map = geo && { place:geo.place,bounds:geo.bounds,site:geo.site,holes:geo.holes,roads:geo.roads,green:geo.green,play:geo.play,trees:geo.trees,footprints:geo.b.map(b=>b.pts) };
  const meta = JSON.stringify({title, labels, hold, span:hold+flight, text, route, map, ...captions(ids,labels,geo,lang)}).replaceAll('<','\\u003c');
  const button = (id:string,icon:string,caption:string) =>
    `<button id="${id}" title="${caption}" aria-label="${caption}"><i data-icon="${icon}"></i></button>`;
  const parts: BlobPart[] = [`<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>${text.tour}</title><style>${fonts}${style}</style></head><body class="showing">
<div id="stage">
<video id="main" muted playsinline loop preload="auto"></video>
<video id="spare" muted playsinline loop preload="auto" hidden></video>
<div id="theatre">
 <div class="shade"></div>
 <div class="showTop">
  <button id="shBrand" aria-haspopup="dialog">${mark}<span><strong id="name"></strong><small id="address">Archemistry Lab · ${text.tour}</small></span></button>
  <button id="shMeta" title="${text.info}" aria-haspopup="dialog"></button>
  <div class="shTools">
   ${button('shClean','info',text.hide)}
   ${button('full','full',text.full)}
   ${button('shClose','close',text.close)}
  </div>
 </div>
 <div class="sceneInfo" id="sceneInfo" aria-live="polite" aria-atomic="true">
   <div id="shKicker"></div><h2 id="shTitle"></h2><div id="shFacts"></div>
 </div>
 <button id="shMap" title="${text.map}" aria-haspopup="dialog" hidden>
  <span id="sitePlan"><svg id="site" aria-hidden="true"></svg></span>
  <span class="north">N<svg viewBox="0 0 12 18" width="12" height="18"><path d="M6 0L0 18L6 14L12 18Z" fill="white"/></svg></span>
  <span class="shMapOpen"><i data-icon="expand"></i></span>
  <span class="mapLegend"><span><i data-icon="map"></i>${text.map}</span><span><i data-icon="height"></i><b id="shHeight"></b></span></span>
 </button>
 <div class="shTimeline">
  <div class="shNav">${button('prev','prev',text.prev)}${button('play','pause',text.pause)}${button('next','next',text.next)}</div>
  <div id="shPlaces"></div>
  <button id="keep" aria-pressed="false"><i data-icon="loop"></i><span>${text.hold}</span></button>
 </div>
</div>
<div id="error" role="alert"></div>
</div>
<dialog id="details" aria-labelledby="topic">
 <div class="popTop"><h2 id="topic"></h2>${button('close','close',text.close)}</div>
 <div class="popBody"><div id="bigMap"></div><div id="facts"></div></div>
</dialog>
<script type="application/json" id="meta">${meta}</script>
<script type="application/octet-stream" id="media">`];
  const limit=3*16384;
  for(let i=0;i<movie.size;i+=limit){
    const data = new Uint8Array(await movie.slice(i,i+limit).arrayBuffer());
    parts.push(btoa(String.fromCharCode(...data)));
  }
  parts.push(`</script><script>${player}</script></body></html>`);
  return new Blob(parts,{type:'text/html;charset=utf-8'});
}
