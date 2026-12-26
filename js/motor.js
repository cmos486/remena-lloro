// Logica pura de la partida: sense DOM ni audio, per poder-la provar sola.

export const TOTAL = 90;

// Mateixa regla que slug() a tools/gen_audio.py: d'aqui surt el nom de cada audio.
export function slug(t) {
  return t.toLowerCase().normalize('NFD').replace(/[^\x00-\x7f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export const dosDigits = n => String(n).padStart(2, '0');
export const clauDita = v => 'dita-' + slug(v.veu ?? v.cantada);
export function clauCor(veu) {
  return veu[0] === '@' ? 'cor/' + veu.slice(1) : 'cor/' + slug(veu);
}

export function atzarCripto() {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0] / 2 ** 32;
}

export function barreja(atzar = atzarCripto) {
  const a = Array.from({ length: TOTAL }, (_, i) => i + 1);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(atzar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- diners: tot en centims enters ---

export function potCentims(jugadors, aportacioCentims, pctEntitat) {
  const net = 10000 - Math.round(pctEntitat * 100);
  return Math.floor(jugadors * aportacioCentims * net / 10000);
}

export function reparteix(centims, guanyadors) {
  const n = Math.max(1, Math.floor(guanyadors) || 1);
  const part = Math.floor(centims / n);
  return { part, resta: centims - part * n, guanyadors: n };
}

/** Valles: el pot es parteix entre quinto i plena sense perdre cap centim. */
export function parteixPot(pot, pctQuinto) {
  const quinto = Math.floor(pot * pctQuinto / 100);
  return { quinto, plena: pot - quinto };
}

export function euros(centims) {
  const e = String(Math.floor(centims / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${e},${dosDigits(centims % 100)}\u00a0\u20ac`;
}

// --- que es canta ---

export function idVariant(v) { return v.cantada + '|' + (v.resposta ?? ''); }

/** Una frase sona si no esta treta (el text o la parella) i te alguna font activa. `fonts` null: totes. */
export function permes(x, { tretes = new Set(), fonts = null } = {}) {
  if ([x.cantada, x.resposta, x.text, x.cantada && idVariant(x)].some(t => tretes.has(t))) return false;
  return !fonts || x.fonts.some(f => f === 'app' || fonts.has(f));
}

export function variantsPermeses(dites, n, filtre) {
  return dites.numeros[n].variants.filter(v => permes(v, filtre));
}

function triaPesada(llista, pes, atzar) {
  let r = atzar() * llista.reduce((s, x) => s + pes(x), 0);
  for (const x of llista) { r -= pes(x); if (r < 0) return x; }
  return llista[llista.length - 1];
}

const deTerrassa = (dites, x) => x.fonts.some(id => dites.fonts.find(f => f.id === id).zona === 'Terrassa');

// Variant no repetida fins haver-les fet servir totes. `usades` es {n: [id...]} i es modifica.
function triaVariant(dites, permeses, n, usades, atzar) {
  let fetes = usades[n] ?? [];
  let lliures = permeses.filter(v => !fetes.includes(idVariant(v)));
  if (!lliures.length) { fetes = []; lliures = permeses; }
  const v = triaPesada(lliures, x => deTerrassa(dites, x) ? 3 : 1, atzar);
  usades[n] = [...fetes, idVariant(v)];
  return v;
}

function terminacio(dites, n, filtre, atzar) {
  if (n === 11 || (n % 10 === 0 && n < 40)) return null;
  const l = (dites.terminacions[n % 10] ?? []).filter(t => permes(t, filtre));
  return l.length ? l[Math.floor(atzar() * l.length)] : null;
}

/**
 * Construeix la cantada d'una bola: llista de passos {qui: 'lloro'|'sala', k, text}.
 * `anteriors`: boles ja sortides, en ordre, sense la nova.
 * `te(k)`: diu si el lloro te gravat aquest audio; si no, canta el numero i prou.
 */
export function cantada(dites, n, { anteriors = [], tretes = new Set(), fonts = null, usades = {}, dirNumero = true, te = () => true, atzar = atzarCripto }) {
  const filtre = { tretes, fonts };
  const nom = x => { const s = dites.numeros[x].nom; return s[0].toUpperCase() + s.slice(1); };
  const u = n % 10, d = Math.floor(n / 10);
  const a1 = anteriors.at(-1), a2 = anteriors.at(-2);
  const mateixaUnitat = a1 !== undefined && a1 % 10 === u;
  const passos = [];
  const lloro = (k, text, extra) => passos.push({ qui: 'lloro', k, text, ...extra });
  const sala = (k, text) => passos.push({ qui: 'sala', k, text });

  let diuNumero = true, resposta = null;
  const permeses = variantsPermeses(dites, n, filtre).filter(v => te(clauDita(v)));

  if (mateixaUnitat && n > 20 && u && te('llarg-' + dosDigits(n))) {
    lloro('llarg-' + dosDigits(n), nom(n) + '!');
  } else if (!permeses.length || atzar() < 0.25) {
    if (n < 10 && te('petit-' + dosDigits(n))) lloro('petit-' + dosDigits(n), nom(n) + ', petit!');
    else if (u === 0 && te('pelat-' + dosDigits(n))) lloro('pelat-' + dosDigits(n), 'Pelat, ' + dites.numeros[n].nom + '!');
    else lloro('num-' + dosDigits(n), nom(n) + '!');
    // 54, 56 i 63 no tenen dita propia, pero la sala si que respon a la terminacio.
    if (!dites.numeros[n].variants.length && atzar() < 0.5) resposta = terminacio(dites, n, filtre, atzar);
  } else {
    const v = triaVariant(dites, permeses, n, usades, atzar);
    lloro(clauDita(v), v.cantada, { dita: true, idioma: v.idioma });
    diuNumero = v.diuNumero;
    if (v.resposta) resposta = { text: v.resposta, veu: v.respostaVeu };
    else if (atzar() < 0.5) resposta = terminacio(dites, n, filtre, atzar);
  }

  const mil = permes({ fonts: dites.mil.fonts }, filtre), hiEs = k => !(dites.mil.tretes ?? []).includes(k);     // les que no s'entenien
  if (mil && u && mateixaUnitat && a2 !== undefined && a2 % 10 === u && hiEs('cor/mil-' + u)) {
    sala('cor/mil-' + u, `Mil ${dites.numeros[u].nom}!`);
  } else if (mil && d >= 2 && d <= 8 && [a1, a2].every(x => x !== undefined && Math.floor(x / 10) === d) && hiEs(`cor/${d}0-mil`)) {
    sala(`cor/${d}0-mil`, `${nom(d * 10)} mil!`);
  } else if (resposta) {
    sala(clauCor(resposta.veu ?? resposta.text), resposta.text);
  }

  // Cada bola diu el seu numero un sol cop: aqui nomes si la cantada no l'ha dit.
  if (!diuNumero && dirNumero) lloro('num-' + dosDigits(n), nom(n) + '!');

  if (a1 !== undefined && Math.abs(n - a1) === 1) {
    const tercer = a2 !== undefined && a1 - a2 === n - a1;
    const k = tercer ? 'cosi' : n > a1 ? 'germagran' : 'germapetit';
    if (permes(dites.lloro[k], filtre) && (tercer || atzar() < 0.5)) lloro('frase-' + k, dites.lloro[k].text);
  }
  return { passos, mateixaUnitat };
}

// --- crits solts de la sala, amb sentit segons el que ha sortit ---

export function critSolt(dites, sortits, filtre, atzar = atzarCripto) {
  const c = [];
  const posa = (k, pes, extra) => { if (permes(dites.public[k], filtre)) c.push({ k, pes, ...extra }); };
  const ult = sortits.slice(-3);
  if (ult.length === 3 && (new Set(ult.map(x => x % 10)).size === 1 || new Set(ult.map(x => Math.floor(x / 10))).size === 1)) posa('remena', 6);
  if (ult.slice(-2).filter(x => x % 10 === 0).length === 2) posa('pela', 6);
  if (ult.slice(-2).filter(x => x < 10).length === 2) posa('dormir', 6);
  if (ult.slice(-2).filter(x => x > 10 && x % 11 === 0).length === 2) posa('llit', 6);
  if (sortits.length > 12 && !sortits.slice(-12).some(x => x < 10)) { posa('petits', 3); posa('unapetita', 3); }
  if (sortits.length >= 40) {
    const p = 1 + (sortits.length - 40) / 12;
    for (const k of ['tirame', 'digame', 'busca']) posa(k, p, { dits: true });
  }
  for (const k of ['canvi', 'adormo', 'canya', 'mogui', 'maneja']) posa(k, 0.7);
  if (!c.length) return null;
  const x = triaPesada(c, y => y.pes, atzar);
  return { k: 'public/' + x.k, text: dites.public[x.k].text, dits: !!x.dits, clau: x.k };
}

/** "En juguen 85!": hi ha audio de 2 a 200; amb mes gent nomes surt en pantalla. */
export const MAX_JUGUEN = 200;
export const clauJuguen = j => 'juguen-' + String(j).padStart(3, '0');

/** Tots els audios que pot demanar l'app amb un lloro; ho fa servir la prova automatica. `noDiu`: dites que no canta. */
export function totesLesClaus(dites, id, noDiu = []) {
  const s = new Set(), v = k => s.add(`lloros/${id}/${k}`);
  v('saluda');
  for (const [n, x] of Object.entries(dites.numeros)) {
    const nn = dosDigits(n);
    v('num-' + nn);
    if (n > 20 && n % 10) v('llarg-' + nn);
    if (n < 10) v('petit-' + nn);
    if (n % 10 === 0) v('pelat-' + nn);
    for (const y of x.variants) {
      v(clauDita(y));
      if (y.resposta) s.add(clauCor(y.respostaVeu ?? y.resposta));
    }
  }
  for (const k of noDiu) s.delete(`lloros/${id}/${k}`);
  for (const l of Object.values(dites.terminacions)) for (const t of l) s.add(clauCor(t.veu ?? t.text));
  for (let u = 1; u < 10; u++) s.add('cor/mil-' + u);
  for (let d = 2; d < 9; d++) s.add(`cor/${d}0-mil`);
  for (const k of dites.mil.tretes ?? []) s.delete(k);
  for (const k of Object.keys(dites.lloro)) v('frase-' + k);
  for (let j = 2; j <= MAX_JUGUEN; j++) v(clauJuguen(j));
  for (const k of Object.keys(dites.public)) s.add('public/' + k);
  for (const k of ['garrafa', 'garrafa-curta', 'garrafa-llarga', 'fitxa', 'cop-taula', 'pluja-guixes',
    'aplaudiments', 'petar-dits', 'buuu', 'eeeh', 'oooh', 'xivarri-bucle']) s.add('fx/' + k);
  return s;
}
