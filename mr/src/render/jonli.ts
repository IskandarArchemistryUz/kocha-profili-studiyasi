/**
 * Render planshetda: jonli kamera (23.12.2026). Loyihaning Master rejadagi 3D modeli shu yerda ochiladi, kamera barmoq bilan aylantiriladi,
 * linza va quyosh chizgʻich bilan; kadr Master rejadagi «Render» bilan bir xil yoʻldan olinadi (Scene3D.joriyKadr, rakursKadrlari).
 * Faqat kerak boʻlganda yuklanadi. Atrof — Master reja shu qurilmada yuklab olgan nusxadan, tarmoqqa chiqilmaydi.
 */
import type { Project } from '../core/doc';
import { areaFrame } from '../core/boundary';
import { deriveMemo } from '../core/derive';
import { sunPosition, localToUtcAt } from '../core/sun';
import { ctxProject } from '../core/projctx';
import { cacheKey, refresh, type ContextBundle } from '../context/load';
import { cacheGet, getProject } from '../storage/db';
import { Scene3D } from '../scene/scene';
import { rkItem } from '../ui/rakurswin';
import type { RenderSrc } from './inbox';

export type Manba = Omit<RenderSrc, 'id' | 't'>;
export interface Jonli { linza(mm: number): void; hozirgiLinza(): number; soat(v: number): void; surildi(fn: () => void): void; kadr(nom: string): Manba; rakurslar(): Manba[]; dispose(): void }

/** Shu sahifa ochilgan loyiha: binosi bor boʻlsa, jonli kamera ishlaydi */
export async function jonliLoyiha(): Promise<Project | null> { const p = ctxProject(); if (!p) return null; try { const d = await getProject(p); return d?.buildings.some(b => b.floors > 0) ? d : null; } catch { return null; } }

export async function jonli(host: HTMLElement, doc: Project): Promise<Jonli> {
  const s = new Scene3D(host), de = document.documentElement, mavzu = (): void => s.setDark(de.dataset.theme === 'dark'), mo = new MutationObserver(mavzu); mavzu(); mo.observe(de, { attributes: true, attributeFilter: ['data-theme'] });
  s.update(doc); s.setRoofBoxes(doc, deriveMemo(doc).roofBoxes ?? []); s.setView('persp'); s.frameDoc(doc); let tirik = true;
  const cs = doc.context; if (cs?.loaded) void cacheGet<ContextBundle>(cacheKey(cs.area ? areaFrame(cs.area).center : doc.origin, cs.radius)).then(b => { if (b && tirik) return s.setContext(refresh(b), doc); }).catch(() => undefined);
  const [lng, lat] = doc.origin, soat = (v: number): void => { const p = sunPosition(localToUtcAt(2026, 6, 21, v, lat, lng), lat, lng); s.setSun(p.alt, p.az); s.setLiveShadows(p.alt > 0); };
  return {
    linza: mm => s.setLens(mm), hozirgiLinza: () => s.lens, soat, surildi: fn => { s.onView = fn; },
    kadr: nom => ({ name: nom, from: 'mr', subj: 'reja', ...s.joriyKadr(16 / 9) }),
    rakurslar: () => s.rakursKadrlari(16 / 9).map(k => rkItem(k.cam, k.img)).map(x => ({ name: x.nom, from: 'mr' as const, subj: 'reja' as const, img: x.img, ...(x.hint ? { hint: x.hint } : {}), ...(x.sty ? { sty: x.sty } : {}), ...(x.facts && Object.keys(x.facts).length ? { facts: x.facts } : {}) })),
    dispose() { tirik = false; mo.disconnect(); s.onView = null; s.dispose(); },
  };
}
