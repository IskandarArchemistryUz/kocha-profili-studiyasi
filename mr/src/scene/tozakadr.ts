/**
 * 22.12 (egasi): «toza kadr» — Renderga ketadigan rasmda chizma belgilari yoʻq, har yuza turi oʻz aniq rangida.
 * Sabab: model cheklov shtrixini parkovka deb, deyarli oq trotuarni yoʻl deb oʻqirdi. Sahna oʻzgarmaydi: hammasi kadrdan keyin qaytadi.
 * Yashirish — `layers` orqali (visible ni yorliq va LOD kodi kadr ichida qayta yoqadi).
 */
import * as THREE from 'three';
import { TOZA } from '../core/pasport';

/** Kadrdagi osmon: oq fon emas — model ufqni aniq koʻrsin */
export const OSMON = 0xbcd6ec;

type U = Record<string, unknown>;
/** Chizma belgisi (qurilmaydigan narsa): cheklov, chegara, kesim, yozuv, strelka… ELU tayanch va simlari — haqiqiy obyekt, qoladi */
export function belgi(u: U, kirish = false): boolean {
  if (u.limit) return !(u.poles || u.sim);
  if (u.entries) return !(kirish && u.entries === 'podyezd');   // «Kirish detali» kadri tavsifi podyezd belgisiga tayanadi
  return !!(u.siteLine || u.parcelLine || u.redLine || u.prodSzz || u.joint || u.fireLane || u.fireOpen || u.glab || u.playEdge || u.selLine || u.ugPark || u.isoGhost || u.sec || u.cut);
}
/** Yer yuzasining turi (userData dan, rangdan emas — hamma sahna uslubida ishlaydi) */
export function yuzaTuri(u: U): string | null {
  if (typeof u.part === 'string') return u.part === 'chiziq' ? null : u.part in TOZA ? u.part : u.part === 'ajratuvchi' ? 'yashil' : null;
  if (u.fireCross) return 'yongin';
  if (u.block != null) return 'yashil';
  const o = u.yardOrder as number | undefined; if (o == null) return null;
  if (o === 1 || o === 3) return 'trotuar';
  if (o === 2 || o === 3.6) return 'yashil';
  if (o === 3.5) return 'yongin';
  if (o === 4) return ({ bolalar: 'bolalar', sport: 'sport', xojalik: 'xojalik', kattalar: 'dam', tajriba: 'dam' } as Record<string, string>)[u.yardKind as string] ?? null;
  return null;
}

/** Sahnani toza holatga oʻtkazadi; bor — uchragan yuza turlari, qaytar() — avvalgi holat */
export function tozala(scene: THREE.Object3D, kirish = false): { bor: Set<string>; qaytar: () => void } {
  const undo: (() => void)[] = [], bor = new Set<string>(), seen = new Set<THREE.Material>();
  const yur = (o: THREE.Object3D, yash: boolean): void => {
    if (!o.visible) return;
    const u = o.userData as U; yash ||= belgi(u, kirish) || (o as THREE.Sprite).isSprite === true || (o as THREE.Mesh).type === 'GridHelper' || o instanceof THREE.GridHelper;
    if (yash) { const m = o.layers.mask; o.layers.mask = 0; undo.push(() => { o.layers.mask = m; }); }
    else {
      const t = yuzaTuri(u), m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (t && m?.color) {
        bor.add(t);
        if (!seen.has(m)) { seen.add(m);
          const c = m.color.getHex(), op = m.opacity, tr = m.transparent; undo.push(() => { m.color.setHex(c); m.opacity = op; m.transparent = tr; });
          m.color.setHex(TOZA[t].c); m.opacity = 1; m.transparent = false; }   // shaffof emas — hamma yer yuzasi bitta navbatda, renderOrder boʻyicha (suv hovli ustida, koʻcha ostida)
      }
    }
    for (const ch of o.children) yur(ch, yash);
  };
  yur(scene, false);
  // uchastka tashqarisi: yer tekisligi (nomi «yer») va osmon — soyasiz, tumansiz tekis rang
  const S = scene as THREE.Scene;
  if (S.isScene) { const f = S.background; S.background = new THREE.Color(OSMON); undo.push(() => { S.background = f; }); }
  const yer = scene.getObjectByName('yer') as THREE.Mesh | undefined;
  if (yer?.visible) { const m = yer.material, t = new THREE.MeshBasicMaterial({ color: TOZA.tashqi.c }); yer.material = t; bor.add('tashqi'); undo.push(() => { yer.material = m; t.dispose(); }); }
  return { bor, qaytar: () => { while (undo.length) undo.pop()!(); } };
}
