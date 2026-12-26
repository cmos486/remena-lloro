// El que es recorda a localStorage. Tot el que se'n llegeix es valida camp a camp: si algu (o una versio vella)
// hi ha deixat una altra cosa, val el valor per defecte. Sense DOM, per poder-ho provar sol.

const CLAU = 'remena.';
export const llegeix = k => { try { return JSON.parse(localStorage.getItem(CLAU + k)); } catch { return null; } };
export const escriu = (k, v) => { try { localStorage.setItem(CLAU + k, JSON.stringify(v)); } catch { /* mode privat */ } };

const objecte = x => x !== null && typeof x === 'object' && !Array.isArray(x) ? x : {};
const te = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const num = (v, min, max, d) => typeof v === 'number' && v >= min && v <= max ? v : d;
const enter = (v, min, max, d) => Number.isInteger(v) && v >= min && v <= max ? v : d;
const una = (v, l, d) => l.includes(v) ? v : d;
const bool = (v, d) => typeof v === 'boolean' ? v : d;
const interruptors = (x, claus) => Object.fromEntries(Object.entries(objecte(x)).filter(([k, v]) => claus.has(k) && typeof v === 'boolean'));

export const MAX_JUGADORS = 9999, MAX_APORTACIO = 99900;
export const CARTILLES = { tipus: ['primera', 'segona', 'aleatoria'], sencera: [1, 2], retallar: [6, 12], estil: ['quinto', 'nadal', 'festa', 'net'] };

export function cartillesBones(x) {
  x = objecte(x); const p = objecte(x.perFull);
  return {
    tipus: una(x.tipus, CARTILLES.tipus, 'primera'), format: una(x.format, ['sencera', 'retallar'], 'sencera'), // Blanc i negre era el de per defecte i es desava encara que ningu no l'hagues triat: qui el te passa un sol cop a Quinto (marca `quinto`).
    estil: x.quinto === true || x.estil !== 'net' ? una(x.estil, CARTILLES.estil, 'quinto') : 'quinto', quinto: true,
    perFull: { sencera: una(p.sencera, CARTILLES.sencera, 2), retallar: una(p.retallar, CARTILLES.retallar, 6) }, n: enter(x.n, 1, 100, 20),
  };
}

/** `lloros`: identificadors. `frases` i `fonts`: conjunts de claus que existeixen. */
export function prefsBones(x, { lloros, frases, fonts }) {
  x = objecte(x);
  const p = {
    mode: una(x.mode, ['auto', 'manual'], 'auto'), interval: enter(x.interval, 4, 15, 7), lloro: una(x.lloro, lloros, 'montse'), so: una(x.so, ['tot', 'sense', 'silenci'], 'tot'),
    dirNumero: bool(x.dirNumero, true), diuJuguen: bool(x.diuJuguen, true), dreceres: bool(x.dreceres, true), modalitat: una(x.modalitat, ['terrassa', 'valles'], 'terrassa'), pctQuinto: num(x.pctQuinto, 0, 50, 20),
    volLloro: num(x.volLloro, 0, 1.4, 1), volSala: num(x.volSala, 0, 1.4, 0.8), jugadors: enter(x.jugadors, 1, MAX_JUGADORS, 20), aportacio: enter(x.aportacio, 0, MAX_APORTACIO, 100),
    pct: num(x.pct, 0, 100, 0), frases: interruptors(x.frases, frases), fonts: interruptors(x.fonts, fonts), cartilles: cartillesBones(x.cartilles), montse: true,
  };
  // La Montse es la de sempre per defecte. Abans ho van ser la Neus i despres la Remei (marca `remei`): qui tenia la de llavors no
  // l'havia triada, i es canvia un sol cop. Qualsevol altre lloro es una tria i es respecta.
  if (!x.montse && p.lloro === (x.remei ? 'remei' : 'neus')) p.lloro = 'montse';
  return p;
}

const numeros = (x, max = 90) => Array.isArray(x) && x.length <= max && new Set(x).size === x.length && x.every(n => Number.isInteger(n) && n >= 1 && n <= 90);

/** La partida a mitges, o null si no es bona del tot: val mes no oferir-la que cantar malament. */
export function partidaBona(x) {
  x = objecte(x);
  if (!numeros(x.ordre) || x.ordre.length !== 90 || enter(x.pos, 0, 90, -1) < 0 || !['joc', 'comprova', 'quinto', 'fi'].includes(x.fase)) return null;
  const jugadors = enter(x.jugadors, 1, MAX_JUGADORS, 20), aportacio = enter(x.aportacio, 0, MAX_APORTACIO, 100), pct = num(x.pct, 0, 100, 0);
  return {
    ordre: [...x.ordre], pos: x.pos, fase: x.fase, pausa: bool(x.pausa, false), obert: bool(x.obert, false), tallada: bool(x.tallada, false), acabats: bool(x.acabats, false),
    quintoFet: bool(x.quintoFet, false), quintoPagat: enter(x.quintoPagat, 0, Math.floor(jugadors * aportacio * (100 - pct) / 100), 0),
    jugadors, aportacio, pct,
    guanyadors: enter(x.guanyadors, 1, 99, 1), marcats: numeros(x.marcats, 15) ? [...x.marcats] : [], desDeRemenar: enter(x.desDeRemenar, 0, 90, 0), remenarCada: enter(x.remenarCada, 1, 90, 9),
  };
}

/** Variants ja cantades de cada numero: {n: [id...]}. `ids`: conjunt de totes les que hi ha. */
export function usadesBones(x, ids) {
  const o = {}; x = objecte(x);
  for (let n = 1; n <= 90; n++) if (te(x, n) && Array.isArray(x[n])) o[n] = x[n].filter(i => ids.has(i)).slice(0, 40);
  return o;
}
