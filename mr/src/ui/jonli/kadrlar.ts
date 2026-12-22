/** Hamma harakatlar bitta roʻyxatda: tanishtiruv oynalari va tugma izohlari */
import { OYNA } from './oynalar';
import { TUGMA } from './tugmalar';
import type { Kadr } from './kadr';
export type { Kadr, Bosqich } from './kadr';
export const KADR: Record<string, Kadr> = { ...OYNA, ...TUGMA };
