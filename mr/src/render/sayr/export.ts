import { getLang } from '../../i18n';
import { remux, SCALE } from './mp4';
import { viewer, type ViewData } from './viewer';

export type Part = { label: string; hold: Blob; flight: Blob };
const HOLD = 4;
function flightSeconds(speed: number) {
  return Math.round(3 * SCALE / speed) / SCALE;
}

export async function assemble(parts: Part[], speed: number): Promise<Blob> {
  try {
    if (!parts.length || !Number.isFinite(speed) || speed <= 0) throw new Error();
    return await remux(parts.flatMap(p => [
      {blob: p.hold, duration: HOLD},
      {blob: p.flight, duration: flightSeconds(speed)},
    ]));
  } catch {
    const lang = getLang();
    throw new Error(lang === 'uz' ? 'Videolarni birlashtirib boʻlmadi. Bir xil oʻlchamdagi H.264 MP4 videolarini tanlang.'
      : lang === 'ru' ? 'Не удалось объединить видео. Выберите файлы H.264 MP4 одинакового размера.'
      : 'Could not join the clips. Select H.264 MP4 videos with matching dimensions.');
  }
}

export async function standalone(parts: Part[], speed: number, title: string, data?:ViewData): Promise<Blob> {
  const movie = await assemble(parts, speed);
  return presentMovie(movie,speed,title,parts.map(p=>p.label),data);
}

export function presentMovie(movie:Blob,speed:number,title:string,labels:string[],data?:ViewData){
  const lang = getLang();
  return viewer(movie, title, labels, HOLD, flightSeconds(speed), lang === 'uz' || lang === 'ru' ? lang : 'en',data);
}
