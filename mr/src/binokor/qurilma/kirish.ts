/** Binokor telefon va planshetda. Kompyuterdagi Binokor oʻz sahifasida qoladi; bino bitta joyda saqlanadi. */
import '../../ui/theme';
import { initStats } from '../../core/stats';
import { asosUslub } from '../../ui/telefon/asos';
import { qurilma } from '../../ui/telefon/qurilma';
initStats('bin');
const root = document.getElementById('bin')!, q = qurilma();
const id = new URLSearchParams(location.search).get('p') ?? '';
if (!/^s_[A-Za-z0-9]{4,40}$/.test(id)) location.replace('./binokor.html');   // loyiha tanlanmagan: loyihalar sahifasi
else if (q === 'kompyuter') location.replace(`./binokor.html${location.search}`);
else void asosUslub().then(() => q === 'telefon' ? import('./telefon').then(m => m.binTelefon(root)) : import('./planshet').then(m => m.binPlanshet(root)));
