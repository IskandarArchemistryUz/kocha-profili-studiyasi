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
  kocha: 'a streetscape with transport lanes, sidewalks, trees and building frontages',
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
  foto: { light: 'clear daylight with a single sun direction, soft-edged cast shadows and subtle reflected light under balconies', context: 'irregular tree crowns with gaps between leaf clusters, sparse figures on paths for scale, occasional vehicles only on existing roads', material: 'realistic facade and ground materials with natural texture: fine grain at true scale, recessed glazing, joints following the surface perspective', look: 'on-site architectural photography, daylight white balance, detailed shadows and restrained highlights' },
  oltin: { light: 'warm low sunlight from one side, long soft-edged shadows, cooler skylight in shaded areas', context: 'quiet street life where visible, foliage with translucent sunlit edges', material: 'grazing light reveals fine surface relief, glass reflects the visible sky and surroundings', look: 'golden-hour architectural photograph, neutral whites in shade, controlled highlights' },
  kech: { light: 'blue-hour skylight balanced against varied warm interior lights in selected windows and pools of light from existing lamps', context: 'quiet evening activity only along visible paths and roads', material: 'readable shadow detail, restrained reflections on glass and metal, natural matte paving', look: 'tripod architectural photograph at dusk, clean silhouettes and luminous windows with visible detail' },
  qish: { light: 'diffuse overcast winter light with soft blue-grey shadows', context: 'thin settled snow on exposed roofs and ground, clear paths, bare deciduous branches, winter clothing', material: 'fine snow texture on upward-facing surfaces, damp paving at thawed edges', look: 'winter architectural photograph with detail in white surfaces' },
  toshkent: { light: 'warm continental summer light with clear shadows and subtle dust haze in the distance', context: 'Tashkent, Uzbekistan: plane trees (chinar) and mulberry in planting strips, retain any visible ariq, pedestrians in shade', material: 'local brick, light mineral plaster and exposed concrete where consistent with the design', look: 'natural architectural photograph of contemporary Tashkent, sunlit surfaces with gentle tonal variation' },
  akvarel: { light: 'soft diffuse daylight', context: 'sparse hand-drawn trees and figures', material: 'soft washes of colour on white paper', look: 'loose architectural watercolor sketch with ink linework, hand-drawn feel' },
  maket: { light: 'soft studio lighting, shallow depth of field', context: 'no people, plain studio background', material: 'matte white card and light wood', look: 'photograph of a physical architectural scale model' },
  diagramma: { light: 'flat even lighting, minimal shading', context: 'no people, no cars', material: 'flat pastel colours with thin dark outlines', look: 'clean architectural diagram illustration' },
  /* 18.11 (PR-U, archiRender tahlili): grafik uslublar. Har birida «faqat tasvir tili oʻzgaradi» bandi — geometriya bandidan tashqari */
  /* 20.11 sinov: avvalgi matn deyarli fotorealistik chiqdi — kollaj belgilari kuchaytirildi */
  kollaj: { light: 'flat graphic light; sky replaced by a single flat pastel colour field with subtle paper grain', context: 'cut-out photographic people and trees pasted on top with crisp hard edges, at believable human scale, a few flat colour shapes and shadows as simple dark blobs', material: 'building facades kept but simplified into flat photo textures, visible paper texture, limited muted palette with one bright accent colour', look: 'architectural competition-board photo collage, clearly a hand-assembled collage and NOT a photorealistic render; change only the rendering style, not the architecture' },
  ruchka: { light: 'shade expressed only with ink hatching', context: 'a few hand-drawn figures and trees in outline', material: 'black ink lines on white paper, no colour', look: 'black ink pen drawing on white paper with varied line weight and cross-hatching; change only the rendering style, not the architecture' },
  chiziq: { light: 'no shading, no shadows', context: 'no people, no cars; trees as simple outline symbols', material: 'thin uniform black lines on a pure white background, no textures, no fills', look: 'clean technical line drawing for an architectural presentation, every edge drawn as a crisp thin line; change only the rendering style, not the architecture' },
  qogoz: { light: 'warm desk lamp light, soft shadows, shallow depth of field', context: 'no people; tiny model trees made of sponge or wire', material: 'cardboard and kraft paper with visible cut edges, layered contour base', look: 'photograph of a handmade cardboard and kraft paper architectural model on a work desk' },
  yashil: { light: 'clear daytime sunlight with soft shadows under trees', context: 'layer plane trees, mulberry, elm and low planting within existing green areas, preserve paved paths and roof edges, keep entrances visible', material: 'realistic facade and ground materials, unchanged', look: 'photorealistic architectural visualization with abundant greenery; keep all buildings exactly as they are' },
  /* 16.12 (AI for Architecture tahlili, NB3 sinovi 34 rasm): foto uslublar — yorugʻlik materialdan oldin, nomlangan palitra, haqiqiy material nomlari */
  bulut: { light: 'overcast sky, soft diffuse even light with no hard shadows, gentle ambient occlusion under trees and eaves', context: 'a few people walking calmly, street trees in full foliage, parked cars only where parking exists', material: 'true-to-life facade and paving materials with natural matte texture; restrained palette of cool greys, soft browns and muted greens, warm interior light in some windows', look: 'contemporary architectural photography on an overcast day, calm and honest, editorial realism, not oversaturated' },
  kino: { light: 'soft low-angle cinematic light, gentle atmospheric haze for depth, subtle volumetric light', context: 'very few people as small quiet silhouettes, uncluttered streets, minimal street furniture', material: 'clean simplified surfaces, desaturated palette of warm beige, soft grey and off-white with one muted accent colour', look: 'soft cinematic minimalism, film still, restrained contrast, quiet and spacious mood' },
  tanlov: { light: 'warm late-afternoon sunlight with soft global illumination, long gentle shadows, slight atmospheric haze', context: 'lively but natural public life: people walking, sitting, cycling and talking in small groups, layered planting with mixed grasses, shrubs and mature trees', material: 'high-quality realistic materials: light stone paving, timber, brick and concrete; muted greens, warm beige, soft grey, slightly desaturated tones', look: 'high-end architectural competition rendering in the manner of leading European visualisation studios, painterly atmosphere, human scale, emotional and inviting' },
  jurnal: { light: 'crisp clear daylight with defined but soft shadows, true colours', context: 'almost no people, one or two figures for scale, clean unobstructed view of the architecture', material: 'precise realistic materials with sharp texture detail; neutral palette, white balance true to daylight', look: 'editorial architectural magazine photograph, carefully resolved edges in the original perspective, clean and precise' },
  /* 16.12: kesim grafikasi — kesilgan devorlar oq poché, atrof yengil tusda (saytning section-perspective usuli) */
  poche: { light: 'flat even daylight, no cast shadows, light sky', context: 'a few thin line-drawn figures for scale, trees as simple outlined canopies', material: 'cut walls and slabs filled solid white (poché) with a thin dark outline; surfaces beyond the cut in light grey and pale tones with thin clean linework; one muted accent colour for greenery', look: 'clean architectural section-perspective drawing, precise linework, white paper background, no photographic textures; change only the drawing style, not the geometry' },
});

// Foto uslublarining xona ichidagi talqini. Grafik uslub o‘z chizish tilini saqlaydi.
const ROOM_LIGHT = {
  foto: 'daylight through existing openings, soft bounced light on the ceiling',
  oltin: 'low amber sunlight through the windows with cool reflected fill',
  kech: 'blue evening light outside, warm practical lights with gentle falloff inside',
  qish: 'cool diffuse winter daylight through the windows, snow visible only outdoors',
  toshkent: 'warm Tashkent daylight filtered through the existing openings',
  yashil: 'soft daylight filtered by indoor plants',
  bulut: 'diffuse overcast window light and soft shadows beneath furniture',
  kino: 'low side light and soft contrast, restrained warm neutrals',
  tanlov: 'late-afternoon light with softly illuminated midtones',
  jurnal: 'clean neutral daylight with detail in bright windows and deep shadows',
};
const ROOM_GEOMETRY = {
  qatiy: 'GEOMETRY (highest priority): keep EXACTLY the same camera angle, framing, vanishing points, walls, ceiling, openings, built-ins and furniture positions. Preserve the room dimensions.',
  muvozanat: 'GEOMETRY: preserve the room layout, camera, proportions and openings. Refine furnishings, finishes and fixtures.',
  erkin: 'GEOMETRY: keep the room proportions and general viewpoint. Reinterpret furnishings and finishes freely.',
};
function roomStyle(style, sty) {
  if (!sty) return null;
  const light = ROOM_LIGHT[style];
  if (style === 'kollaj') return { ...sty, light: 'flat graphic light and subtle paper grain', context: 'cut-out furniture on muted paper', material: 'flat photographic textures and one accent colour' };
  if (!light) return { ...sty, context: 'depict the existing room and furniture in the selected medium' };
  return {
    light, context: style === 'yashil' ? 'indoor greenery in available space, clear circulation paths' : 'retain the existing furnishings and the view through any openings',
    material: 'realistic interior finishes, fine wood grain, textile weave and glass reflections only where present',
    look: style === 'kino' ? 'quiet cinematic interior still, subtle tonal separation' : 'professional interior photograph, balanced indoor and outdoor exposure',
  };
}

export const FIDELITY = Object.freeze({
  qatiy: 'GEOMETRY (highest priority, overrides everything above): keep EXACTLY the same camera angle, framing, composition and perspective. Keep every building in the same position with the same footprint, height, number of floors, roof shape and window rhythm; keep the street layout and block shapes. Do not add or remove buildings.',
  muvozanat: 'GEOMETRY: keep the camera angle, composition, building positions, heights and overall massing. You may refine facade details, openings and materials, and add landscaping, people and street life.',
  erkin: 'GEOMETRY: use the base image as a loose composition guide only: keep the general layout and viewpoint; architectural details, materials and surroundings may be reinterpreted.',
});

const REF = Object.freeze({
  yorugik: (n) => `match the time of day, sun direction, sky and atmosphere of image ${n} (lighting reference)`,
  kontekst: (n) => `borrow only the setting and activity appropriate to the base scene from image ${n} (context reference)`,
  material: (n) => `use only the materials, textures and colours of image ${n} (material reference)`,
  uslub: (n) => `match the rendering style, colour grading and mood of image ${n} (style reference)`,
  /* 20.11 (PR-P): personaj varagʻi — bitta odam 4 holatda, kulrang fonda */
  /* 16.12 (egasi: «zonalarga oʻz ID si»): Koʻchasoz ID-xaritasi — asos rasm bilan bir xil kadr, har zona tekis rangda (roʻyxat — PROJECT DESCRIPTION da) */
  zonalar: (n, { view }) => view ? `image ${n} is a zone map from the original viewpoint. Preserve spatial relationships in the new perspective, without copying map colours or framing` : `image ${n} is the ZONE MAP of the base image: the same camera and framing, every street zone painted in one flat colour as listed in ZONES, white is the pedestrian crossing, black is everything else. Keep every zone exactly where the map puts it, with its own surface and width: grass, shrubs and tree pits only inside green zones, bike lanes stay continuous bike lanes, the crossing stays continuous from kerb to kerb. Never copy the flat colours of the map into the image (zone map)`,
  odamlar: (n, { room, close }) => {
    const place = room ? 'on the room floor at the correct scale relative to furniture' : 'on a sidewalk, path, crossing or plaza at human scale relative to doors and floors';
    return `image ${n} is a character sheet of ONE person shown in four views: place this same person once ${place}, ${close ? 'in the foreground' : 'in the mid-ground'} with a natural pose. Preserve face, hair, clothing and proportions; do not copy the grey background or the four-view layout (people reference)`;
  },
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
function peopleGroup(indices) {
  if (indices.length < 2) return '';
  const [first] = indices, last = indices.at(-1);
  const ids = last - first + 1 === indices.length ? first + '–' + last : indices.join(', ');
  return ` PEOPLE GROUP: the people from images ${ids} belong together (a family or a couple); place them close to each other as one group.`;
}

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

// Master reja bir xil mavzu id bilan turli proyeksiyalarni yuboradi.
// Faqat tanish kadr sarlavhalarini o‘qiymiz, erkin matndan obyektlar yasamaymiz.
function masterShot(scene) {
  if (/^View from inside a living room/i.test(scene)) return 'window';
  if (/^(?:Evening )?view from inside an apartment through the open balcony/i.test(scene)) return 'balcony';
  if (/^Axonometric parallel projection/.test(scene)) return 'parallel';
  if (/^Architectural section perspective/.test(scene)) return 'cut';
  if (/^Building entrance detail/.test(scene)) return 'entrance';
  if (/^Street view at night/.test(scene)) return 'night';
  if (/^Street view at eye level/.test(scene)) return 'street';
  if (/^(?:Oblique drone|High bird)/.test(scene)) return 'aerial';
  if (/^(?:Inner residential courtyard|Low-angle facade detail)/.test(scene)) return 'ground';
  return '';
}

function shotDescription(scene, shot) {
  if (!shot) return scene;
  if (shot === 'window' || shot === 'balcony') {
    // Bu rakurslar "no new ... roads" bilan tugaydi. Keyingi uchastka pasporti mashina qo‘shishni so‘raydi.
    return scene.replace(/(no new (?:roads, cars or buildings|buildings, roads or cars))\..*$/, '$1');
  }
  if (shot === 'entrance') {
    scene = scene.replace('slim canopy, house number,', 'slim canopy, blank number plate,')
      .replace('solar panels, canopies,', 'solar panels, other canopies,');
  }
  return scene
    .replace('Open water exactly where blue is shown', 'Keep water only on visible blue ground surfaces, excluding the sky, glazing and sports pitches')
    .replace('bridges, balconies, solar panels,', 'bridges, additional balconies, additional solar panels,')
    .replace('tidy flat roofs', 'the existing roof forms');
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
  const extra = cleanExtra(p.extra);
  const view = p.view ? VIEW[p.view] : null;
  if (p.view && !view) throw new PromptError('rakurs notoʻgʻri');
  const hint = splitHint(p.hint);
  // Master rejadan kelgan 12 kadrning barchasi «reja». Rakurs tavsifi haqiqiy proyeksiyani belgilaydi.
  const shot = p.subj === 'reja' ? masterShot(hint.scene) : '';
  const scene = view && (shot || hint.scene.startsWith('ZONES from left to right')) ? '' : shotDescription(hint.scene, shot);
  const windowView = !view && shot === 'window', balcony = !view && shot === 'balcony';
  const parallel = !view && shot === 'parallel', cut = !view && shot === 'cut';
  const night = !view && shot === 'night';
  const room = p.view === 'ichkari' || (!view && (p.subj === 'interyer' || windowView)), close = p.view === 'yaqin';
  const preset = room ? roomStyle(p.style, sty) : sty;
  const by = (role) => roles.flatMap((r, i) => r === role ? [REF[r](i + 2, { room, close, view })] : []);
  // Har bir namuna faqat o‘z bandini boshqaradi. Masalan, tun namunasiga kunduz nurini qo‘shmaymiz.
  const slot = (label, base, role) => {
    const refs = by(role);
    const value = refs.length ? refs.join('; ') : base;
    return value ? ` ${label}: ${value}.` : '';
  };
  const people = roles.flatMap((r, i) => r === 'odamlar' ? [i + 2] : []);
  const photo = !!ROOM_LIGHT[p.style] && !roles.includes('uslub');
  const detail = photo ? ' Keep material scale consistent, with contact shadows at junctions, natural optical detail and no sharpening halos.' : '';
  const geometry = view ? GEO_VIEW : room ? ROOM_GEOMETRY[p.fid ?? 'qatiy'] : fid;
  const look = by('uslub').join('; ') || (night && p.style === 'kech' ? 'night architectural photograph with natural colour separation' : preset?.look) || 'high-quality architectural visualization';
  const materials = [preset?.material, hint.material].filter(Boolean).join('; ');
  const frame = windowView ? 'a furnished room looking out onto the project' : balcony ? 'a balcony viewed from the apartment' : parallel ? 'an axonometric model in parallel projection' : cut ? 'a building section in one-point perspective' : subj;
  const lighting = night && p.style === 'kech' ? 'night under a deep blue sky, lit shopfronts, restrained glow and readable shadows' : preset?.light;
  const limits = parallel ? ' Keep parallel edges parallel, with no horizon or vanishing points.' : cut ? ' Keep the exact cut line, slab count and dark section fill.'
    : !view && shot && !room && (p.fid ?? 'qatiy') === 'qatiy' ? ' Match left and right and the horizon. Preserve the exact roof silhouette without new rooftop structures. Follow existing paving and lawn boundaries. Keep open land unbuilt.' : '';
  const design = !view && shot && (p.fid ?? 'qatiy') === 'qatiy' && !roles.includes('material')
    ? ' Retain visible facade finishes, balconies, roof slopes, planting and solar panels exactly where shown.' : '';
  const scope = !view && p.facts?.buildings && /^(?:Oblique drone|High bird|Axonometric)/.test(scene) ? ' The count covers the entire project. Show only the portion visible in the input crop.' : '';
  const focus = balcony ? 'preserve the seated figure, furniture and railing positions, and the view beyond' : parallel || cut ? 'resolve only the objects and surfaces shown' : null;
  const context = people.length ? 'use the specified people at the scale of this scene' : focus || preset?.context;
  const camera = close && people.length ? view.replace('2 to 4 people who fill', 'the referenced subjects who fill') : view;
  return [
    `${roles.length ? 'Image 1 is the BASE image. ' : ''}INPUT: the base image is ${frame}. ${view ? 'Make a new view of the same project.' : 'Turn it into a finished image.'}`,
    camera ? ` VIEW: ${camera}.` : '',
    slot('LIGHTING', lighting, 'yorugik'),
    slot('CONTEXT', context, 'kontekst'),
    slot('ZONES', null, 'zonalar'),
    slot('PEOPLE', null, 'odamlar'),
    peopleGroup(people),
    slot('MATERIALS', materials, 'material'),
    extra ? ` ADDITIONAL: ${extra}.` : '',
    scene ? ` PROJECT DESCRIPTION: ${scene}.` : '',
    ` ${geometry}${!view && p.subj === 'kesim' ? ` ${SECTION}` : ''}${p.subj === 'kocha' && !view ? ` ${STREET_KEY}` : ''}${room && !windowView ? '' : factsLine(p.facts)}${limits}${design}${scope}`,
    ` QUALITY: ${look}.${detail} ${QUALITY}`,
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
  aylanma: 'slow orbit around the central subject at a constant radius and height',
  yaqinlashish: 'steady straight dolly-in towards the existing focal point, no rotation',
  dron: 'stabilized drone flight forward at the starting altitude and pitch, following the visible site',
  piyoda: 'gentle forward tracking along the visible path at walking pace, stable horizon, no head bob',
  statik: 'locked-off static camera, identical framing throughout',
});
export const LIFE = Object.freeze({
  odamlar: 'pedestrians walk on existing paths with natural steps, grounded feet and consistent identities',
  transport: 'only moving vehicles already on visible exterior roads follow their own lanes, parked vehicles remain parked',
  daraxt: 'leaves and grass sway gently in one breeze, trunks remain rooted',
  kech: 'gradually transition from daylight to dusk as practical lights come on one by one',
});
const ROOM_LIFE = {
  odamlar: 'visible occupants move naturally without crossing furniture',
  transport: 'only existing traffic visible through windows moves outside',
  daraxt: 'visible leaves sway gently outdoors beyond the glass',
};
function cameraMove(motion, subj, dur) {
  const flat = subj === 'kesim' || subj === 'eskiz';
  if (motion === 'statik') return MOTION.statik;
  if (flat) return motion === 'aylanma'
    ? 'subtle lateral slide across the drawing, keeping its plane parallel to the frame'
    : 'slow straight approach to the centre of the drawing, preserving its projection';
  if (motion === 'aylanma') return MOTION.aylanma + `, about ${dur} degrees total, keep the focal point centred`;
  if (subj === 'interyer' && motion === 'dron') return 'smooth forward float through the room along clear space at the starting height';
  return MOTION[motion];
}

/** @param {{subj:string, motion?:string, life?:string[], extra?:string, engine?:string, dur?:number, hint?:string}} p */
export function videoPrompt(p) {
  if (!Object.hasOwn(VID_SUBJ, p?.subj)) throw new PromptError('nima tasvirlangani notoʻgʻri');
  const motion = p.motion ?? 'aylanma', dur = p.dur ?? 5;
  if (!Object.hasOwn(MOTION, motion)) throw new PromptError('kamera harakati notoʻgʻri');
  if (![5, 10].includes(dur)) throw new PromptError('davomiylik notoʻgʻri');
  const life = p.life ?? [];
  if (!Array.isArray(life) || life.length > Object.keys(LIFE).length || life.some(x => !Object.hasOwn(LIFE, x))) throw new PromptError('sahna hayoti notoʻgʻri');
  const extra = cleanExtra(p.extra);
  const shot = p.subj === 'reja' ? masterShot(splitHint(p.hint).scene) : '';
  const room = shot === 'window' || shot === 'balcony';
  const kind = room ? 'interyer' : shot === 'cut' ? 'kesim' : shot === 'parallel' ? 'eskiz' : p.subj;
  const subject = { balcony: 'a balcony seen from the apartment', window: 'a room looking outside', cut: 'an architectural cutaway', parallel: 'an axonometric view', street: 'a streetscape', night: 'a streetscape at night' }[shot] ?? VID_SUBJ[kind];
  const movement = [...new Set(life)].map(x => (kind === 'interyer' && ROOM_LIFE[x]) || LIFE[x]);
  const keep = shot === 'parallel' ? 'Preserve parallel projection, all footprints and building heights.' : shot === 'balcony' ? 'Keep the doorway, railing, seated figure, furniture and distant facades consistent.' : {
    interyer: 'Keep the room dimensions, walls, furniture, windows and their reflections spatially consistent.',
    kesim: 'Preserve the cut line, slab count, street widths and section fill.',
    eskiz: 'Keep the original linework and drawing medium throughout.',
  }[kind] ?? 'Keep all buildings rigid, retain the floor count, rooflines, balconies, window grids, trees, road markings and kerbs.';
  return [
    `One continuous ${dur}-second architectural shot of ${subject}. The first frame is exactly the input image.`,
    `CAMERA: ${cameraMove(motion, kind, dur)}. Fixed focal length and stable focus.`,
    motion !== 'statik' ? 'Ease in briefly, keep a slow even pace, settle gently at the end.' : '',
    movement.length ? `SCENE LIFE: animate only where visible: ${movement.join('; ')}.` : 'SCENE LIFE: the scene stays calm, no new activity.',
    life.includes('kech') ? 'One smooth light transition without exposure jumps.' : 'Keep the original time of day, exposure and white balance constant.',
    extra ? `ADDITIONAL: ${extra}.` : '',
    `GEOMETRY: ${keep} No morphing, bending, texture crawl, flicker or cuts. No titles or logos.`,
    p.engine === 'muse2' ? 'AUDIO: quiet location ambience only, no speech or music.' : '',
  ].filter(Boolean).join(' ');
}

/* Film — Muse 2 referenslari ro‘yxatda berilgan tartibda. */
export const FILM_KIND = Object.freeze({ kadr: 'architectural shot', yaqin: 'close-up with people' });
/** @param {{shots:string[], dur:number, extra?:string}} p */
export function filmPrompt(p) {
  const shots = p?.shots ?? [];
  if (!Array.isArray(shots) || shots.length < 2 || shots.some(k => !Object.hasOwn(FILM_KIND, k))) throw new PromptError('film kadrlari notoʻgʻri');
  const n = shots.length, sec = p.dur / n, extra = cleanExtra(p.extra);
  const list = shots.map((k, i) => `Shot ${i + 1} (${(i * sec).toFixed(1)}–${((i + 1) * sec).toFixed(1)} s): @Image${i + 1}, ${FILM_KIND[k]}.`).join(' ');
  return [
    `A ${p.dur}-second architectural film, ${n} shots in this exact order. Open each shot on its own reference composition, lighting and season.`,
    list,
    sec < 2 ? 'For these brief shots, hold each camera steady and use only small natural movements.' : 'One slow stabilized push per shot, constant focal length and slight parallax from existing foreground objects.',
    shots.includes('yaqin') ? 'In close-ups keep faces, hands and clothes consistent, small gestures and soft background focus.' : '',
    'Join shots on a matching edge or direction of motion with clean cuts, never by morphing or blending buildings.',
    extra ? `ADDITIONAL: ${extra}.` : '',
    'GEOMETRY: keep each building rigid, preserve floor count, window grid, materials, paths and landscape. Animate existing activity only. No flicker, added text or logos.',
    'AUDIO: soft location ambience and calm music, no speech or voice-over.',
  ].filter(Boolean).join(' ');
}
