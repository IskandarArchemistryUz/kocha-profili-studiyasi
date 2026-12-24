/** Joyshunos telefon va planshetda: kompyuterdagi ogʻir xarita (MapLibre) yuklanmaydi. */
import '../../ui/theme';
import { ctxProject } from '../../core/projctx';
import { initStats } from '../../core/stats';
import { svcWatch } from '../../storage/cloud';
import { asosUslub } from '../../ui/telefon/asos';
import { qurilma } from '../../ui/telefon/qurilma';
{ const p = ctxProject(); if (p) svcWatch(p); }
initStats('joy');
const root = document.getElementById('joy')!;
void asosUslub().then(() => qurilma() === 'telefon' ? import('./telefon').then(m => m.joyTelefon(root)) : import('./planshet').then(m => m.joyPlanshet(root)));
