// La pagina /cartilles/: nomes el generador. La tria es la mateixa que recorda l'app.
import { muntaGenerador } from './generador.js';
import { llegeix, escriu, cartillesBones } from './desat.js';

const prefs = () => { const p = llegeix('prefs'); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; };
muntaGenerador({ tria: cartillesBones(prefs().cartilles), desa: t => escriu('prefs', { ...prefs(), cartilles: t }) }).pinta();
document.body.dataset.llest = '1';
