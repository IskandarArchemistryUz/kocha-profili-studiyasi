/* Prompt kompilyatori (Render 1-bosqich, 13.11.2026). Brauzer tugmalar holatini yuboradi, matn faqat shu yerda yigʻiladi.
   Shablon tartibi (oʻzgartirmang — snapshot testi bor):
     1 kirish turi → 2 yorugʻlik → 3 kontekst → 4 material → (foydalanuvchi qoʻshimchasi) → 5 geometriyani saqlash bandi → 6 sifat
   Referenslar oʻz bandiga tushadi: yorugʻlik referensi — 2-bandga, kontekst — 3, material — 4, uslub — 6.
   Geometriya bandi foydalanuvchi matnidan KEYIN turadi: matn binolar soni yoki kadrni oʻzgartira olmaydi. */

export class PromptError extends Error { constructor(msg) { super(msg); this.code = 'bad_params'; } }

/** 1 — nima tasvirlangan (kirish turi) */
export const SUBJECT = Object.freeze({
  reja: 'an urban master plan / city block shown as a 3D massing model (buildings, streets, trees)',
  bino: 'a single building shown as an architectural 3D massing model with windows, balconies and roof',
  kocha: 'a street cross-section / streetscape (road lanes, sidewalks, trees, building frontages)',
  joy: 'an axonometric urban site analysis model (terrain, streets, buildings, greenery)',
  interyer: 'an interior space (3D model or photo of a room)',
  eskiz: 'an architectural hand sketch or line drawing',
  /* 18.11 (taqqoslov №2, sahna 6): kesim «devor + osmon» yoki fasadga aylanib, qavatlar pasaygan — alohida tur */
  kesim: 'a street section-perspective drawing: a vertical cut through the street showing road lanes, sidewalks, trees and the buildings on both sides',
});

/** Kesim uchun qoʻshimcha geometriya bandi (sodiqlikdan qatʼi nazar) */
const SECTION = 'SECTION: this is a cross-section, not a facade view. Keep the cut line and the exact cross-section geometry; keep the widths of lanes, sidewalks and planting strips as drawn; keep the eye-level horizon of the drawing. The ground below the cut line is a clean section fill (soil and pavement layers), not a black mass. Do not turn it into a facade elevation or a wall with sky. Ignore dimension lines, labels and interface chips; do not reproduce them.';

/** Uslublar — brauzerdagi STY roʻyxati bilan bir xil id; har biri bandlarga ajratilgan */
export const STYLE = Object.freeze({
  foto: { light: 'clear bright daylight, natural sun with soft-edged shadows and a light distant haze', context: 'a few people walking, naturally grown street trees, a few cars driving on the streets', material: 'realistic facade and ground materials with natural texture: asphalt with faint tyre marks, real paving joints, grass that is not one flat green', look: 'a real photograph taken on site with a professional camera, natural colours, not a CGI rendering or a scale model' },
  oltin: { light: 'golden hour: warm low sun, long soft shadows, glowing windows, light atmospheric haze', context: 'calm street life, trees in full foliage', material: 'realistic materials catching warm light', look: 'photorealistic architectural visualization' },
  kech: { light: 'dusk / blue hour: deep blue sky, warm interior lights in windows, street lamps on', context: 'evening street life, car light trails', material: 'realistic materials with reflections of artificial light', look: 'photorealistic architectural visualization' },
  qish: { light: 'overcast soft winter light', context: 'light snow on roofs and ground, bare deciduous trees, people in winter clothes', material: 'realistic wet and snowy surfaces', look: 'photorealistic architectural visualization' },
  toshkent: { light: 'warm continental summer light, light dust haze', context: 'Tashkent, Uzbekistan: plane trees (chinar) and mulberry along streets, open irrigation ditches (ariq), local people, Central Asian urban context', material: 'local brick, light plaster and concrete facades', look: 'photorealistic architectural visualization' },
  akvarel: { light: 'soft diffuse daylight', context: 'sparse hand-drawn trees and figures', material: 'soft washes of colour on white paper', look: 'loose architectural watercolor sketch with ink linework, hand-drawn feel' },
  maket: { light: 'soft studio lighting, shallow depth of field', context: 'no people, plain studio background', material: 'matte white card and light wood', look: 'photograph of a physical architectural scale model' },
  diagramma: { light: 'flat even lighting, minimal shading', context: 'no people, no cars', material: 'flat pastel colours with thin dark outlines', look: 'clean architectural diagram illustration' },
  /* 18.11 (PR-U, archiRender tahlili): grafik uslublar. Har birida «faqat tasvir tili oʻzgaradi» bandi — geometriya bandidan tashqari */
  /* 20.11 sinov: avvalgi matn deyarli fotorealistik chiqdi — kollaj belgilari kuchaytirildi */
  kollaj: { light: 'flat graphic light; sky replaced by a single flat pastel colour field with subtle paper grain', context: 'cut-out photographic people and trees pasted on top with crisp hard edges, slightly out of scale like a collage, a few flat colour shapes and shadows as simple dark blobs', material: 'building facades kept but simplified into flat photo textures, visible paper texture, limited muted palette with one bright accent colour', look: 'architectural competition-board photo collage, clearly a hand-assembled collage and NOT a photorealistic render; change only the rendering style, not the architecture' },
  ruchka: { light: 'shade expressed only with ink hatching', context: 'a few hand-drawn figures and trees in outline', material: 'black ink lines on white paper, no colour', look: 'black ink pen drawing on white paper with varied line weight and cross-hatching; change only the rendering style, not the architecture' },
  chiziq: { light: 'no shading, no shadows', context: 'no people, no cars; trees as simple outline symbols', material: 'thin uniform black lines on a pure white background, no textures, no fills', look: 'clean technical line drawing for an architectural presentation, every edge drawn as a crisp thin line; change only the rendering style, not the architecture' },
  qogoz: { light: 'warm desk lamp light, soft shadows, shallow depth of field', context: 'no people; tiny model trees made of sponge or wire', material: 'cardboard and kraft paper with visible cut edges, layered contour base', look: 'photograph of a handmade cardboard and kraft paper architectural model on a work desk' },
  yashil: { light: 'clear daytime sunlight with soft shadows under trees', context: 'add mature local vegetation everywhere it fits: plane trees (chinar), mulberry and elm along streets, lawns, shrubs and flower beds in courtyards, green roofs where flat; people resting in the shade', material: 'realistic facade and ground materials, unchanged', look: 'photorealistic architectural visualization with abundant greenery; keep all buildings exactly as they are' },
  /* 16.12 (AI for Architecture tahlili, NB3 sinovi 34 rasm): foto uslublar — yorugʻlik materialdan oldin, nomlangan palitra, haqiqiy material nomlari */
  bulut: { light: 'overcast sky, soft diffuse even light with no hard shadows, gentle ambient occlusion under trees and eaves', context: 'a few people walking calmly, street trees in full foliage, parked cars only where parking exists', material: 'true-to-life facade and paving materials with natural matte texture; restrained palette of cool greys, soft browns and muted greens, warm interior light in some windows', look: 'contemporary architectural photography on an overcast day, calm and honest, editorial realism, not oversaturated' },
  kino: { light: 'soft low-angle cinematic light, gentle atmospheric haze for depth, subtle volumetric light', context: 'very few people as small quiet silhouettes, uncluttered streets, minimal street furniture', material: 'clean simplified surfaces, desaturated palette of warm beige, soft grey and off-white with one muted accent colour', look: 'soft cinematic minimalism, film still, wide calm composition, quiet and spacious mood' },
  tanlov: { light: 'warm late-afternoon sunlight with soft global illumination, long gentle shadows, slight atmospheric haze', context: 'lively but natural public life: people walking, sitting, cycling and talking in small groups, layered planting with mixed grasses, shrubs and mature trees', material: 'high-quality realistic materials: light stone paving, timber, brick and concrete; muted greens, warm beige, soft grey, slightly desaturated tones', look: 'high-end architectural competition rendering in the manner of leading European visualisation studios, painterly atmosphere, human scale, emotional and inviting' },
  jurnal: { light: 'crisp clear daylight with defined but soft shadows, true colours', context: 'almost no people, one or two figures for scale, clean unobstructed view of the architecture', material: 'precise realistic materials with sharp texture detail; neutral palette, white balance true to daylight', look: 'editorial architectural magazine photograph, tilt-shift corrected verticals, balanced composition, clean and precise' },
  /* 16.12: kesim grafikasi — kesilgan devorlar oq poché, atrof yengil tusda (saytning section-perspective usuli) */
  poche: { light: 'flat even daylight, no cast shadows, light sky', context: 'a few thin line-drawn figures for scale, trees as simple outlined canopies', material: 'cut walls and slabs filled solid white (poché) with a thin dark outline; surfaces beyond the cut in light grey and pale tones with thin clean linework; one muted accent colour for greenery', look: 'clean architectural section-perspective drawing, precise linework, white paper background, no photographic textures; change only the drawing style, not the geometry' },
});

export const FIDELITY = Object.freeze({
  qatiy: 'GEOMETRY (highest priority, overrides everything above): keep EXACTLY the same camera angle, framing, composition and perspective. Keep every building in the same position with the same footprint, height, number of floors, roof shape and window rhythm; keep the street layout and block shapes. Do not add or remove buildings.',
  muvozanat: 'GEOMETRY: keep the camera angle, composition, building positions, heights and overall massing. You may refine facade details, openings and materials, and add landscaping, people and street life.',
  erkin: 'GEOMETRY: use the base image as a loose composition guide only: keep the general layout and viewpoint; architectural details, materials and surroundings may be reinterpreted.',
});

const REF = Object.freeze({
  yorugik: (n) => `match the time of day, sun direction, sky and atmosphere of image ${n} (lighting reference)`,
  kontekst: (n) => `use the vegetation, people, street furniture and surroundings of image ${n} (context reference)`,
  material: (n) => `use the facade and ground materials, textures and colours of image ${n} (material reference)`,
  uslub: (n) => `match the rendering style, colour grading and mood of image ${n} (style reference)`,
  /* 20.11 (PR-P): personaj varagʻi — bitta odam 4 holatda, kulrang fonda */
  /* 16.12 (egasi: «zonalarga oʻz ID si»): Koʻchasoz ID-xaritasi — asos rasm bilan bir xil kadr, har zona tekis rangda (roʻyxat — PROJECT DESCRIPTION da) */
  zonalar: (n) => `image ${n} is the ZONE MAP of the base image: the same camera and framing, every street zone painted in one flat colour as listed in ZONES, white is the pedestrian crossing, black is everything else. Keep every zone exactly where the map puts it, with its own surface and width: grass, shrubs and tree pits only inside green zones, bike lanes stay continuous bike lanes, the crossing stays continuous from kerb to kerb. Never copy the flat colours of the map into the image (zone map)`,
  odamlar: (n) => `image ${n} is a character sheet of ONE person shown in four views: place this same person into the scene once, at correct human scale (doors are about 2.1 m, one floor about 3 m), standing or walking on a sidewalk, path, crossing or plaza (never in the middle of the carriageway), in the mid-ground so they do not fill the frame, with a natural pose; keep their face, hair, clothing and proportions exactly; do not copy the grey background or the four-view layout (people reference)`,
});
export const REF_ROLES = Object.freeze(Object.keys(REF));

const QUALITY = 'High resolution, sharp details, correct perspective, no distortion. Do not add any text, labels, watermarks or borders.';
const MAX_EXTRA = 400;

/** Sahna faktlari (Master reja): son bilan — geometriya bandiga qoʻshiladi. Faqat butun sonlar, chegaralangan. */
function factsLine(f) {
  if (!f || typeof f !== 'object') return '';
  const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
  const n = int(f.buildings, 1, 500), lo = int(f.floorsMin, 1, 120), hi = int(f.floorsMax, 1, 120);
  const fl = int(f.floorsLeft, 1, 120), fr = int(f.floorsRight, 1, 120);   // kesim: chap / oʻng tomondagi bino
  const parts = [];
  if (n) parts.push(`exactly ${n} building${n > 1 ? 's' : ''}`);
  if (lo && hi) parts.push(n ? (lo === hi ? `${lo} floors each` : `${lo} to ${hi} floors`) : (lo === hi ? `buildings of exactly ${lo} floors` : `buildings of ${lo} to ${hi} floors`));   // 16.12: bino soni berilmasa (rakurs kadri) — gap toʻliq boʻlsin
  if (fl) parts.push(`a ${fl}-floor building on the left`);
  if (fr) parts.push(`a ${fr}-floor building on the right`);
  return parts.length ? ` The scene contains ${parts.join(', ')}.` : '';
}

/** Foydalanuvchi matni: boshqaruv belgilari olib tashlanadi, qisqartiriladi */
/* 21.11 (realizm sinovi): Koʻchasoz eksportida ranglar doim bir xil — model yoʻl va trotuarni farqlashi uchun.
   Usiz mashinalar trotuarga, odamlar yoʻlga qoʻyilardi (20.11 sinovi); kalit bilan Pro, Pro 4K, Pro+Ijodiy da toʻgʻri */
const STREET_KEY = 'STREET KEY: dark grey asphalt is the carriageway, for cars only, with lane markings; light grey or beige paving is sidewalks, plazas and pedestrian boulevards, for people only, never cars on it; green strips are lawns and tree pits; red strips are bike lanes (red asphalt, no plants on them); white zebra stripes are pedestrian crossings. Cars drive or park only on the asphalt along the kerb.';
/** Bir nechta «Odamlar» referensi — bitta guruh (oila, juftlik): birga yuradi */
const PEOPLE_GROUP = (a, b) => ` PEOPLE GROUP: the people from images ${a}–${b} belong together (a family or a couple); place them close to each other, walking or standing together as one group.`;

/* 16.12 (AI for Architecture): rakurslar — kamera oʻzgaradi, loyiha geometriyasi qoladi. Oʻz geometriya bandi bor (sodiqlik oʻrniga) */
export const VIEW = Object.freeze({
  dron: 'cinematic drone shot: camera 80 to 120 metres above the ground, angled 35 degrees downward, slightly off-axis, 24 to 35 mm lens, revealing the building massing and the surrounding urban context; soft haze in the distance',
  detal: 'close-up architectural view at eye level, 50 mm lens, focusing on one facade: its panel system, structural rhythm, balconies, window frames, materials and textures at real-life scale; the street and other buildings softly out of focus',
  /* 17.12 jonli sinov: «Yaqin kadr: odamlar» (Film uchun) — odamlar oldinda, loyiha orqada xira; yorugʻlik va fasl asl rasmdan */
  yaqin: 'eye-level close-up with people for a film: 50 to 85 mm lens, camera about 3 metres from 2 to 4 people who fill the lower half of the frame at life size (heads near the upper third), sharp and natural; the buildings of this project stay recognisable behind them but softly out of focus (shallow depth of field, f/2); keep the light, time of day and season of the base image',
  ichkari: 'interior view from a living room on a middle floor of the main building, looking out through a large floor-to-ceiling window at the street and the neighbouring buildings of this project; modern interior with light wooden furniture in the foreground, 24 mm lens, balanced exposure between inside and outside',
});
const GEO_VIEW = 'GEOMETRY (highest priority): this is the SAME project seen from a new camera position. Keep every building exactly: footprint, height, number of floors, roof shape, window rhythm, facade materials and colours; keep the street layout, trees and paving. Do not add or remove buildings. Only the camera changes.';

/** Xizmat tavsifi (Bogʻshunos hovlisi va b.): SCENE/ZONES/ELEMENTS/MATERIALS/RULES qatorlari. MATERIALS material bandiga, qolgani geometriya bandi oldiga */
const MAX_HINT = 1500;   // 16.12: Koʻchasoz zona pasporti (15 zona) 900 ga sigʻmasdi; mr kochasoz/zonamap.ts MAX_ZONES_TEXT bilan bir xil
function splitHint(h) {
  if (h == null) return { scene: '', material: '' };
  if (typeof h !== 'string') throw new PromptError('tavsif notoʻgʻri');
  const t = h.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_HINT);
  if (!t) return { scene: '', material: '' };
  const m = /(?:^|\s)MATERIALS:\s*([^]*?)(?=\s(?:SCENE|ZONES|ELEMENTS|RULES):|$)/.exec(t);
  const material = m ? m[1].trim().replace(/[.;]$/, '') : '';
  const scene = (m ? t.replace(m[0], ' ') : t).replace(/\s+/g, ' ').trim().replace(/[.;]$/, '');
  return { scene, material };
}

export function cleanExtra(s) {
  if (s == null) return '';
  if (typeof s !== 'string') throw new PromptError('soʻrov matni notoʻgʻri');
  return s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_EXTRA);
}

/**
 * @param {{subj:string, style?:string, fid?:string, refs?:string[], extra?:string, facts?:object, view?:string, hint?:string}} p
 * @returns {string}
 */
export function compilePrompt(p) {
  const subj = SUBJECT[p?.subj];
  if (!subj) throw new PromptError('nima tasvirlangani notoʻgʻri');
  const sty = p.style ? STYLE[p.style] : null;
  if (p.style && !sty) throw new PromptError('uslub notoʻgʻri');
  const fid = FIDELITY[p.fid ?? 'qatiy'];
  if (!fid) throw new PromptError('sodiqlik notoʻgʻri');
  const roles = p.refs ?? [];
  if (!Array.isArray(roles) || roles.length > 4 || roles.some((r) => !REF[r])) throw new PromptError('referens rollari notoʻgʻri');
  const by = (role) => roles.map((r, i) => (r === role ? REF[r](i + 2) : null)).filter(Boolean);
  const slot = (label, base, role) => {
    const xs = [base, ...by(role)].filter(Boolean);
    return xs.length ? ` ${label}: ${xs.join('; ')}.` : '';
  };
  const extra = cleanExtra(p.extra);
  const view = p.view ? VIEW[p.view] : null;
  if (p.view && !view) throw new PromptError('rakurs notoʻgʻri');
  const hint = splitHint(p.hint);
  return [
    `${roles.length ? 'Image 1 is the BASE image. ' : ''}INPUT: the base image is ${subj}. ${view ? 'Make a new view of the same project.' : 'Turn it into a finished image.'}`,
    view ? ` VIEW: ${view}.` : '',
    slot('LIGHTING', sty?.light, 'yorugik'),
    slot('CONTEXT', sty?.context, 'kontekst'),
    slot('ZONES', null, 'zonalar'),
    slot('PEOPLE', null, 'odamlar'),
    (() => { const ix = roles.map((r, i) => (r === 'odamlar' ? i + 2 : 0)).filter(Boolean); return ix.length > 1 ? PEOPLE_GROUP(ix[0], ix[ix.length - 1]) : ''; })(),
    slot('MATERIALS', [sty?.material, hint.material].filter(Boolean).join('; ') || null, 'material'),
    extra ? ` ADDITIONAL: ${extra}.` : '',
    hint.scene ? ` PROJECT DESCRIPTION: ${hint.scene}.` : '',
    ` ${view ? GEO_VIEW : fid}${p.subj === 'kesim' ? ` ${SECTION}` : ''}${p.subj === 'kocha' ? ` ${STREET_KEY}` : ''}${factsLine(p.facts)}`,
    ` QUALITY: ${[sty?.look ?? 'high-quality architectural visualization', ...by('uslub')].join('; ')}. ${QUALITY}`,
  ].join('');
}

/* ---------- 12.12.2026: Animatsiya — rasmdan qisqa video (Magi 2, Happy Wan) ----------
   Kirish — odatda tayyor render (foto-real), shuning uchun nima tasvirlangani qisqa aytiladi; asosiy band — geometriya qotib turishi */
const VID_SUBJ = Object.freeze({
  reja: 'an urban master plan / city block', bino: 'a building', kocha: 'a streetscape', joy: 'an urban site',
  interyer: 'an interior space', eskiz: 'an architectural drawing', kesim: 'a street section-perspective',
});
/** Kamera harakati — brauzerdagi MOVES bilan bir xil id */
export const MOTION = Object.freeze({
  aylanma: 'CAMERA: slow, smooth orbit around the centre of the scene at a constant height and distance, about 20 to 30 degrees over the whole clip.',
  yaqinlashish: 'CAMERA: slow, steady dolly-in toward the centre of the scene, no rotation.',
  dron: 'CAMERA: drone flight gliding slowly forward over the site at a constant altitude with a slight downward tilt.',
  piyoda: 'CAMERA: eye-level walk (about 1.6 m above the ground) slowly forward along the street or path, gentle natural steadicam movement.',
  statik: 'CAMERA: locked-off static camera, no camera movement at all; only the scene comes alive.',
});
/** Sahna hayoti — brauzerdagi LIFE bilan bir xil id */
export const LIFE = Object.freeze({
  odamlar: 'pedestrians walk naturally on sidewalks, paths and plazas, never on the carriageway',
  transport: 'cars and buses drive along the streets in their lanes',
  daraxt: 'tree leaves and grass sway gently in a light wind',
  kech: 'daylight gradually turns into dusk: the sky deepens, window lights and street lamps switch on',
});
const VID_KEEP = 'GEOMETRY (highest priority): the first frame is exactly the input image. Every building stays rigid, with the same position, footprint, height, number of floors, roof and facades; streets, trees and the layout stay the same. No morphing, no warping, no buildings appearing or disappearing.';
const VID_QUALITY = 'QUALITY: smooth, stable, cinematic architectural film with realistic motion blur and no flicker. No text, captions, logos or watermarks.';

/**
 * @param {{subj:string, motion?:string, life?:string[], extra?:string}} p
 * @returns {string}
 */
export function videoPrompt(p) {
  if (!SUBJECT[p?.subj]) throw new PromptError('nima tasvirlangani notoʻgʻri');
  const mv = MOTION[p.motion ?? 'aylanma'];
  if (!mv) throw new PromptError('kamera harakati notoʻgʻri');
  const life = p.life ?? [];
  if (!Array.isArray(life) || life.length > Object.keys(LIFE).length || life.some((x) => !LIFE[x])) throw new PromptError('sahna hayoti notoʻgʻri');
  const extra = cleanExtra(p.extra);
  return [
    `INPUT: a still image of ${VID_SUBJ[p.subj]}. Animate it into a short video.`,
    ` ${mv}`,
    life.length ? ` SCENE LIFE: ${[...new Set(life)].map((x) => LIFE[x]).join('; ')}.` : ' SCENE LIFE: the scene stays calm, only subtle natural movement.',
    extra ? ` ADDITIONAL: ${extra}.` : '',
    ` ${VID_KEEP}`,
    ` ${VID_QUALITY}`,
  ].join('');
}

/* ---------- 17.12.2026 prototip: «Film» — taxtada yigʻilgan kadrlardan bitta yaxlit video (Muse Video 2 referens rejimi) ----------
   Egasi (17.12): referens filmlar kabi — makro/yaqin kadr bilan ochilish, har kadrda old plan, sekin kamera, kadrlar orasida yumshoq oʻtish;
   qushlar oʻrniga yaqin kadrlarda odamlar. Kadr turi: 'kadr' — arxitektura rakursi, 'yaqin' — odamlar bilan yaqin kadr (bino orqada xira) */
export const FILM_KIND = Object.freeze({
  kadr: 'architectural shot: start on exactly this composition, then a slow, steady camera move (glide, push-in or gentle orbit)',
  yaqin: 'close-up with people: shallow depth of field, the people in this image move naturally (walk, talk, children play), the building stays softly blurred behind them, slight handheld drift',
});
/**
 * @param {{shots:string[], dur:number, extra?:string}} p — shots: har kadr turi (@Image1… tartibida)
 * @returns {string}
 */
export function filmPrompt(p) {
  const shots = p?.shots ?? [];
  if (!Array.isArray(shots) || shots.length < 2 || shots.some((k) => !FILM_KIND[k])) throw new PromptError('film kadrlari notoʻgʻri');
  const n = shots.length, sec = p.dur / n, extra = cleanExtra(p.extra);
  const list = shots.map((k, i) => `Shot ${i + 1} (${(i * sec).toFixed(1)}–${((i + 1) * sec).toFixed(1)} s): @Image${i + 1}, ${FILM_KIND[k]}.`).join(' ');
  return [
    `A ${p.dur}-second cinematic architectural film of one residential project, edited from ${n} shots in exactly this order, about ${sec.toFixed(1)} seconds each.`,
    ` Each shot opens on the exact composition, light and season of its reference image; consecutive shots are joined by soft dissolves or motivated match cuts, never by morphing one image into another.`,
    ` ${list}`,
    ` STYLE: calm premium real-estate film, slow single-direction camera moves, foreground elements (branches, grass, railings) passing the lens, natural light, lived-in scenes.`,
    extra ? ` ADDITIONAL: ${extra}.` : '',
    ' GEOMETRY (highest priority): every building keeps exactly the position, footprint, height, number of floors, roof, window grid and facade materials of its reference image. No new buildings, no buildings disappearing, no warping.',
    ' LIFE: people walk on sidewalks and paths, never on the carriageway; cars drive in their lanes.',
    ' AUDIO: soft ambient city sound and calm music, no speech, no voice-over.',
    ' No text, captions, logos or watermarks.',
  ].join('');
}
