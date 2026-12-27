export type Kind = 'image' | 'loop' | 'flight';
export interface Task {kind: Kind; index: number; end: number}
export interface Quote {
  stops: number; images: number; loops: number; flights: number; seconds: number;
  imageUsd: number; videoUsd: number; totalUsd: number; coins: number; allowed: boolean;
  quote: string; availableUsd: number | null;
}
export const routeOrder = ['balkon','hovli','kirish','dron','detal','kocha','qush','ichkari','kech','tun'];
export const canOpen = (owner: boolean | undefined, project: string | null): boolean =>
  owner === true && !!project && /^[A-Za-z0-9_-]{4,64}$/.test(project);

export function plan(n: number): Task[] {
  if (!Number.isInteger(n) || n < 2 || n > 14) throw Error('stops');
  return (['image', 'loop', 'flight'] as const).flatMap(kind =>
    Array.from({length:n}, (_, index) => ({kind, index, end: kind === 'flight' ? (index + 1) % n : index})));
}
export function checkQuote(q: Quote, n: number, one?: Kind): Quote {
  const count = (k: Kind) => one ? Number(one === k) : n;
  if (!q || q.stops !== n || q.images !== count('image') || q.loops !== count('loop') || q.flights !== count('flight')
    || q.seconds !== 4 || q.coins !== 0 || typeof q.allowed !== 'boolean'
    || ![q.totalUsd, q.videoUsd, q.imageUsd].every(p => Number.isFinite(p) && p >= 0)
    || Math.abs(q.totalUsd - (q.images * q.imageUsd + (q.loops + q.flights) * q.videoUsd)) > .011
    || (q.allowed && (!q.quote || typeof q.quote !== 'string'))) throw Error('quote');
  return q;
}
export async function loadQuote(project: string, stops: number, kind: Kind | undefined, post: (body: object) => Promise<Quote>, index?:number): Promise<Quote> {
  plan(stops);
  if (kind && (!Number.isInteger(index) || index! < 0 || index! >= stops)) throw Error('index');
  return checkQuote(await post({project, stops, ...(kind ? {kind,index} : {})}), stops, kind);
}
export const confirmable = (q: Quote, consent: boolean): boolean => q.allowed && !!q.quote && consent === true;
