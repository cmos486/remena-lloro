import * as M from './motor.js';
import { So } from './so.js';
import { Escena } from './escena.js';
import { muntaFrases, muntaFonts, muntaDites, tretes, fontsActives, clausFrases } from './frases.js';
import { muntaTria, retrat } from './lloros.js';
import { muntaGenerador } from './generador.js';
import { llegeix, escriu, prefsBones, partidaBona, usadesBones } from './desat.js';
import { muntaHistoria } from './historia.js';
import { VEL, exposa } from './entorn.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

const ara = () => performance.now() * VEL;

const carrega = async f => (await fetch(new URL(`../data/${f}.json`, import.meta.url))).json();
const so = new So({ vel: VEL });
const [dites, lloros] = await Promise.all([carrega('dites'), carrega('lloros'), so.carregaLlista()]).catch(e => {
  $('#estatOffline').textContent = "No s'ha pogut carregar la partida. Mireu si teniu internet i torneu a carregar la pàgina.";
  throw e;
});
const escena = new Escena({ vel: VEL, so });

// --- el que es recorda ---

const variants = new Set(Object.values(dites.numeros).flatMap(x => x.variants.map(M.idVariant)));
const prefs = prefsBones(llegeix('prefs'), { lloros: lloros.map(l => l.id), frases: clausFrases(dites), fonts: new Set(dites.fonts.map(f => f.id)) });
const usades = usadesBones(llegeix('usades'), variants);
let P = partidaBona(llegeix('partida'));   // partida en curs
const desaPrefs = () => escriu('prefs', prefs);
const desa = () => escriu('partida', P);

const quiEs = id => lloros.find(l => l.id === id) ?? lloros[0];
let actiu = quiEs(prefs.lloro);  // qui canta ara; en partida nomes el canvia el director, entre frases

const filtre = () => ({ tretes: tretes(dites, prefs), fonts: fontsActives(dites, prefs) });
/** Dels crits o frases d'aquesta llista, un dels que es poden dir ara (o null). */
function alguna(taula, ...claus) {
  const f = filtre(), l = claus.filter(k => M.permes(dites[taula][k], f));
  return l.length ? l[Math.floor(Math.random() * l.length)] : null;
}

// --- el lloro: un sol bucle que decideix que toca fer ---

let viu = 0;                     // cada canvi de testimoni cancel.la el bucle anterior
let desperta = () => {};
let critCanvi = false;            // la sala el demana quan el lloro acaba la frase
let pendent = false, demanaRemena = false, cantant = false;
let proxima = 0, properCrit = 0, critActiu = 0, critViu = null;

function dorm(ms) {
  return new Promise(r => {
    const id = setTimeout(r, ms / VEL);
    desperta = () => { clearTimeout(id); r(); };
  });
}
// Espera que no es pot escurcar prement botons (pauses de dins d'una cantada).
const pausa = ms => new Promise(r => setTimeout(r, ms / VEL));

const autoMarxa = () => prefs.mode === 'auto' && !P.pausa;
/** Canvia de pantalla i hi porta el focus: sense aixo el teclat i el lector es queden enlloc. */
function vesA(pantalla, focus) {
  document.body.dataset.pantalla = pantalla; window.scrollTo(0, 0); apunta(pantalla);
  so.murmuri(pantalla === 'joc'); if (pantalla !== 'joc') so.callaSolts();      // la sala nomes se sent a la partida
  if (focus) enfoca(focus);
}
function enfoca(q) {
  const e = $(q); e.focus({ preventScroll: true });
  // ampliat al 400 % la partida es mes alta que la pantalla: es torna a dalt, on hi ha la bola i el titol
  if (e.closest('#joc') && document.documentElement.scrollHeight > innerHeight + 1) window.scrollTo(0, 0);
}
const veu = (k, l = actiu) => `lloros/${l.id}/${k}`;
const guanyDe = l => 10 ** ((l.guany ?? 0) / 20);     // tots els lloros sonen igual de forts
const lloroSona = () => [...so.vius].some(v => v.bus === 'lloro');

async function diu(k, text, val, bafarada = false, idioma) {
  while (escoltant && val()) await pausa(40);      // les mostres de veu no es barregen amb la partida
  if (!val() || !so.te(veu(k))) return;
  const s = await so.toca(veu(k), { bus: 'lloro', guany: guanyDe(actiu), encaraVal: val });
  if (!val()) return;
  if (text) bafarada ? escena.bafarada(text, 'lloro') : escena.diu(text, idioma);
  await (s ? s.fi : pausa(900 + 50 * (text?.length ?? 0)));      // sense xarxa es llegeix en lloc de sentir-se
}

async function respon(k, text, val, opc = {}) {
  if (!val()) return null;
  const s = await so.toca(k, { bus: 'sala', varia: true, encaraVal: val, ...opc });
  if (val() && text) escena.bafarada(text, 'sala');
  return s;
}

// Durada del sacseig (sense la cua d'eco del fitxer), com a gen_audio.py
const SACSEIG = { 'garrafa-curta': 0.55, garrafa: 0.9, 'garrafa-llarga': 3.2 };
async function sacseja(k, val, guany = 0.7) {
  const s = await so.toca('fx/' + k, { guany, encaraVal: val });
  if (s) escena.sacseja(SACSEIG[k], s.inici);
  return s;
}

async function director() {
  const testimoni = ++viu, val = () => testimoni === viu;
  pendent = false; cantant = false;
  properCrit = ara() + 9000;
  if (!P.obert) {
    cantant = true;
    await diu('frase-comenca', dites.lloro.comenca.text, val);
    if (prefs.diuJuguen) await juguen(val);
    const g = await sacseja('garrafa-llarga', val);
    await g?.fi;
    if (!val()) return;
    P.obert = true; desa();
    cantant = false;
  }
  if (P.tallada && P.pos) {      // una picada o una recarrega va tallar la cantada: es repeteix el numero
    cantant = true;
    const n = P.ordre[P.pos - 1];
    await diu('num-' + M.dosDigits(n), null, val);
    if (!val()) return;
    P.tallada = false; desa(); cantant = false;
    proxima = Math.max(proxima, ara() + 1000);
  }
  while (val()) {
    pintaControls();
    if (critCanvi) {
      critCanvi = false;
      const s = alguna('public', 'canvi') && await respon('public/canvi', dites.public.canvi.text, val);
      await s?.fi; continue;
    }
    // s'espera mentre se sent una mostra, hi ha un dialeg obert o es preparen cartilles
    if (escoltant || $('dialog[open]') || document.body.dataset.pantalla !== 'joc') { await dorm(200); continue; }
    if (prefs.lloro !== actiu.id) { await entra(val); continue; }
    if (demanaRemena) { demanaRemena = false; await remena(val); continue; }
    if (P.pos >= M.TOTAL) {
      if (!P.acabats) { P.acabats = true; desa(); await diu('frase-fi', dites.lloro.fi.text, val); }
      return;
    }
    const falta = proxima - ara();
    if (autoMarxa() ? falta <= 0 : pendent && falta <= 0) { pendent = false; await bola(val); continue; }
    await potserCrit(val, falta);
    await dorm(Math.max(20, falta > 0 ? Math.min(falta, 400) : 400));
  }
}

/** El lloro diu quants en juguen i la sala, com sempre, protesta. */
async function juguen(val) {
  const j = P.jugadors;
  if (!val() || j < 2) return;
  const text = `En juguen ${j}!`;
  if (j <= M.MAX_JUGUEN) await diu(M.clauJuguen(j), text, val, true);
  else { escena.bafarada(text, 'lloro'); await pausa(1500); }
  if (!val()) return;
  const k = alguna('public', 'mesgent', 'tornahi');
  if (!k) return;
  so.toca('fx/buuu', { bus: 'sala', guany: 0.35, encaraVal: val });
  const s = await respon('public/' + k, dites.public[k].text, val);
  await s?.fi;
}

async function bola(val) {
  const n = P.ordre[P.pos], anteriors = P.ordre.slice(0, P.pos);
  const c = M.cantada(dites, n, { anteriors, ...filtre(), usades, dirNumero: prefs.dirNumero, te: k => so.te(veu(k)) });
  escriu('usades', usades);
  cantant = true;
  pintaControls();
  await Promise.all([so.carrega('fx/fitxa'), ...c.passos.map(p => so.carrega(p.qui === 'lloro' ? veu(p.k) : p.k))]);
  if (!val()) return;
  if (!anteriors.length) await diu('frase-primera', dites.lloro.primera.text, val);
  if (!val()) return;
  proxima = ara() + prefs.interval * 1000;

  await sacseja(c.mateixaUnitat ? 'garrafa' : 'garrafa-curta', val, c.mateixaUnitat ? 0.6 : 0.4);
  await pausa(c.mateixaUnitat ? 700 : 300);
  if (!val()) return;
  await so.toca('fx/fitxa', { guany: 0.6, encaraVal: val });      // si s'ha de tornar a baixar, el lloro s'espera: la fitxa sempre va abans
  if (!val()) return;
  P.pos++; P.tallada = true; desa();
  pintaPartida({ aterrant: n });
  escena.surt(n);
  await pausa(450);

  for (const p of c.passos) {
    if (p.qui === 'lloro') await diu(p.k, p.text, val, false, p.idioma);
    else {
      await pausa(120);
      const s = await respon(p.k, p.text, val);
      await s?.fi;
    }
    if (!val()) return;
  }
  P.tallada = false; P.desDeRemenar++; desa();
  cantant = false;
  escena.colloca(n);
  // Mai menys d'un segon perque la gent busqui el numero; en manual mana qui prem.
  proxima = prefs.mode === 'auto' ? Math.max(proxima, ara() + 1000) : ara() + 300;
  so.tensio = P.pos / M.TOTAL; so.atenua();
  if (P.desDeRemenar >= P.remenarCada && P.pos < M.TOTAL) demanaRemena = true;
}

/** El nou lloro entra, saluda i segueix la mateixa partida. */
async function entra(val) {
  cantant = true; pintaControls();
  actiu = quiEs(prefs.lloro);
  escena.lloro(retrat(actiu), actiu.nom, true);
  await pausa(500);
  await diu('saluda', actiu.salutacio, val, true);
  if (!val()) return;
  cantant = false;
  proxima = Math.max(proxima, ara() + 1000);
}

async function remena(val) {
  cantant = true; pintaControls();
  const pregunta = prefs.so !== 'sense' && Math.random() < 0.5 && !!alguna('public', 'remena');
  if (pregunta) { const s = await respon('public/remena', dites.public.remena.text, val); await s?.fi; }
  if (!val()) return;
  await diu(pregunta ? 'frase-peticio' : 'frase-remeno', pregunta ? dites.lloro.peticio.text : dites.lloro.remeno.text, val, true);
  if (!val()) return;
  const g = await sacseja('garrafa-llarga', val, 0.8);
  await g?.fi;
  if (!val()) return;
  P.desDeRemenar = 0; P.remenarCada = 8 + Math.floor(Math.random() * 3); desa();
  cantant = false;
  proxima = Math.max(proxima, ara() + 600);
}

// Entre boles la sala no calla: crits amb sentit, dits i guixes.
async function potserCrit(viva, falta) {
  const val = () => viva() && document.body.dataset.pantalla === 'joc';
  if (prefs.so === 'sense') return;
  const t = ara(), quiet = !autoMarxa();
  if (t < properCrit || t < critActiu) return;
  const tard = t > properCrit + 14000;          // en automatic, si mai no hi cap, es fa lloc
  if (!quiet && falta < 1700 && !tard) return;
  const frac = P.pos / M.TOTAL;
  const [min, max] = quiet ? [6, 15] : [15, 40 - 18 * frac];
  properCrit = t + 1000 * (min + Math.random() * (max - min));

  if (Math.random() < (quiet ? 0.45 : 0.2)) {   // soroll de taula, sense paraules
    const [k, g] = Math.random() < 0.5 ? ['fx/petar-dits', 0.7] : ['fx/pluja-guixes', 0.22];
    so.toca(k, { bus: 'sala', guany: g, varia: true, solt: true, encaraVal: val });
    return;
  }
  const c = M.critSolt(dites, P.ordre.slice(0, P.pos), filtre());
  if (!c) return;
  if (c.dits) so.toca('fx/petar-dits', { bus: 'sala', guany: 0.9, varia: true, solt: true, encaraVal: val });
  const s = await respon(c.k, c.text, val, { guany: 0.75 + 0.2 * frac, solt: true });
  if (!s) return;
  critViu = s; s.fi.then(() => { if (critViu === s) critViu = null; });
  critActiu = ara() + s.durada * VEL * 1000;
  if (!quiet) proxima = Math.max(proxima, critActiu + 250);
  if (c.clau === 'remena') { await s.fi; if (val()) demanaRemena = true; }
  else if (c.dits && Math.random() < 0.4) {
    await s.fi;
    const k = alguna('lloro', 'busco', 'tremola');
    if (k) await diu('frase-' + k, dites.lloro[k].text, val, true);
    if (!quiet && val()) proxima = Math.max(proxima, ara() + 1000);
  }
}

// --- triar lloro i sentir-ne una mostra ---

const MOSTRA = ['saluda', 'dita-parellassa-de-vuits', 'num-67'];
let escoltant = null, nMostra = 0, veuMostra = null;

function paraMostra() {
  nMostra++; veuMostra?.atura(); veuMostra = null; escoltant = null;
  pintaLloros(); desperta();
}

async function escolta(id) {
  if (escoltant === id) return paraMostra();
  paraMostra();
  const t = nMostra, val = () => t === nMostra, l = quiEs(id);
  escoltant = id; avisa(''); pintaLloros();
  await so.engega();
  while (val() && (cantant || lloroSona())) await pausa(40);      // abans, que acabi la cantada
  for (const k of MOSTRA) {
    if (!val()) return;
    const s = await so.toca(veu(k, l), { bus: 'lloro', guany: guanyDe(l), encaraVal: val });
    if (!val()) return;
    if (!s) { avisa(SENSE_XARXA); break; }
    veuMostra = s;
    await s.fi; await pausa(250);
  }
  if (val()) paraMostra();
}

const SENSE_XARXA = "Aquest lloro encara no està desat en aquest aparell. Cal internet per baixar-lo.";
const avisa = t => { for (const e of $$('.avisLloro')) e.textContent = t; };

/** Retorna si s'ha pogut triar: sense internet nomes valen els lloros ja desats. */
async function escullLloro(id) {
  avisa('');
  if (id === prefs.lloro) return true;
  // a l'inici, amb internet, no cal baixar res per saber que hi es
  const be = document.body.dataset.pantalla === 'inici' && navigator.onLine || await fetch(so.ruta(veu('saluda', quiEs(id)))).then(r => r.ok, () => false);
  if (!be) { avisa(SENSE_XARXA); return false; }
  prefs.lloro = id; desaPrefs(); pintaLloros();
  if (document.body.dataset.pantalla === 'inici') actiu = quiEs(id);
  miraOffline(); desperta();
  return true;
}

/** Canvi a mitja partida: no talla mai la cantada; el director s'espera que es tanqui el dialeg. */
function canvi() {
  if ($('#btnCanvi').disabled || $('dialog[open]')) return;
  critCanvi = true; avisa('');
  $('#btnMateix').textContent = `Que segueixi: ${actiu.nom}`;
  $('#canvi').showModal(); $('#canvi').scrollTop = 0;
  desperta();
}
async function aAtzar() {
  const altres = lloros.filter(l => l.id !== prefs.lloro).sort(() => Math.random() - 0.5);
  for (const l of altres) if (await escullLloro(l.id)) return $('#canvi').close();
}

// --- silenciar ---

const ICONA = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5v5h4l5 4v-13l-5 4z" fill="currentColor"/>${d}</svg>`;
const SONS = {
  tot: { text: 'So: tot', icona: ICONA('<path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/>') },
  sense: { text: 'Sense xivarri', icona: ICONA('<path d="M15.5 9a4.5 4.5 0 0 1 0 6"/>') },
  silenci: { text: 'Tot en silenci', icona: ICONA('<path d="M16 9l6 6M22 9l-6 6"/>') },
};
/** El silenci total nomes val dins la partida: a l'inici no hi ha boto i les mostres s'han de sentir. */
function pintaSo() {
  if (!SONS[prefs.so]) prefs.so = 'tot';
  so.silencia({ murmuri: prefs.so !== 'tot', tot: prefs.so === 'silenci' && document.body.dataset.pantalla === 'joc' });
  for (const b of $$('.btnSo')) { b.dataset.so = prefs.so; b.innerHTML = `${SONS[prefs.so].icona}<span>${SONS[prefs.so].text} <kbd>M</kbd></span>`; }
}
function canviaSo() {
  const l = Object.keys(SONS);
  prefs.so = l[(l.indexOf(prefs.so) + 1) % l.length]; desaPrefs(); pintaSo();
  if (prefs.so === 'sense') critViu?.atura();
}

// --- accions ---

function novaPartida() {
  P = {
    ordre: M.barreja(), pos: 0, fase: 'joc', pausa: false, obert: false, tallada: false, quintoFet: false,
    jugadors: prefs.jugadors, aportacio: prefs.aportacio, pct: prefs.pct,
    guanyadors: 1, marcats: [], desDeRemenar: 0, remenarCada: 8 + Math.floor(Math.random() * 3),
  };
  desa();
  proxima = 0;
  entraAlJoc();
}

async function entraAlJoc() {
  const t = ++viu;
  vesA('joc', P.fase === 'comprova' ? '#titolComprova' : '#titolJoc'); pintaSo();
  paraMostra(); actiu = quiEs(prefs.lloro);
  tancaFesta();
  escena.neteja(); escena.lloro(retrat(actiu), actiu.nom);
  if (P.pos) escena.mostra(P.ordre[P.pos - 1]);
  pintaPartida();
  await so.engega();
  if (t !== viu) return;      // mentre arrencava el so s'ha sortit
  so.tensio = P.pos / M.TOTAL; so.atenua();
  pantallaDesperta();
  if (P.fase === 'joc') director();
}

function seguent() {
  if (P.fase !== 'joc' || P.pos >= M.TOTAL) return;
  if (prefs.mode === 'auto') {
    P.pausa = !P.pausa; desa();
    if (!P.pausa) proxima = Math.min(proxima, ara() + 400);
  } else pendent = true;         // una sola pulsacio en reserva, per mes que es premi
  so.repren();
  desperta(); pintaControls();
}

function picat() {
  if (P.fase !== 'joc' || !P.pos) return;
  viu++; so.calla(); cantant = false; pendent = false;
  P.fase = 'comprova'; P.marcats = []; P.guanyadors = 1; desa(); canviA = ara();
  so.revolt(6, 6);
  so.toca('fx/cop-taula', { guany: 1.1 });
  so.toca('fx/eeeh', { bus: 'sala', guany: 0.8, retard: 0.12 });
  so.toca('fx/pluja-guixes', { guany: 0.8, retard: 0.3 });
  escena.picat();
  pintaPartida(); enfoca('#titolComprova');
  const t = viu, val = () => t === viu;
  cua = pausa(1500).then(() => diu('frase-picat', P.marcats.length ? null : dites.lloro.picat.text, val));
}

// En picar i en tornar al joc surten botons nous al mateix lloc: el segon toc d'un doble clic no n'ha de premer cap.
let canviA = -Infinity;
document.addEventListener('click', e => {
  if (e.detail && ara() - canviA < 800 && e.target.closest('#joc .controls, #cartro, #festa, #inici')) { e.stopPropagation(); e.preventDefault(); }
}, true);

/** S'ha premut HAN PICAT! sense voler: es torna on era, sense esbroncada. */
function senseVoler() {
  viu++; so.calla(); so.revolt(0, 1); escena.paraPluja();
  P.fase = 'joc'; P.marcats = []; P.guanyadors = 1; desa();
  tornaAlJoc();
  proxima = ara() + 800; director();
}
/** De la comprovacio al joc: torna a ensenyar l'ultima bola. */
function tornaAlJoc() { canviA = ara(); escena.diu(''); escena.mostra(P.ordre[P.pos - 1]); pintaPartida(); enfoca('#titolJoc'); }

// Lectura dels numeros de la caixa: es fa cua perque no es trepitgin.
let cua = Promise.resolve();
const esQuinto = () => prefs.modalitat === 'valles' && !P.quintoFet;
const calen = () => esQuinto() ? 5 : 15;

function toca(n) {
  if (P.fase !== 'comprova') return;
  const i = P.marcats.indexOf(n);
  if (i >= 0) { P.marcats.splice(i, 1); escena.mostra(P.marcats.at(-1) ?? P.ordre[P.pos - 1]); escena.diu(''); }
  else if (P.marcats.length < calen()) {
    P.marcats.push(n);
    const be = P.ordre.indexOf(n) < P.pos;
    escena.mostra(n); escena.diu(`${n}: ${be ? 'ha sortit' : 'no ha sortit'}`);
    const t = viu, val = () => t === viu;
    cua = cua.then(async () => {
      await diu('num-' + M.dosDigits(n), null, val);
      if (!be) await diu('frase-nosurt', null, val);
    });
  }
  desa(); pintaPartida();
}

async function bona() {
  const t = ++viu, val = () => t === viu;
  canviA = ara();
  so.calla();
  if (esQuinto()) {
    P.quintoPagat = premi(); P.quintoFet = true; P.fase = 'quinto'; desa(); pintaPartida();
    escena.festa(); so.revolt(4, 7);
    await diu('frase-quintobo', null, val);
    await sonaPagui(val);
    return;
  }
  P.fase = 'fi'; desa(); pintaPartida();
  escena.festa();
  so.revolt(5, 9);
  await diu('frase-bona', null, val);
  await sonaPagui(val);
}

async function sonaPagui(val) {
  await pausa(100);
  const pagui = alguna('public', 'pagui', 'pagui2');
  const s = pagui && await respon('public/' + pagui, null, val);
  if (val()) so.toca('fx/aplaudiments', { bus: 'sala', guany: 0.9, retard: 0.5 });
  await s?.fi;
}

/** Quinto pagat: la mateixa partida segueix fins a la plena. */
async function seguim() {
  const t = ++viu, val = () => t === viu;
  so.calla();
  P.fase = 'joc'; P.marcats = []; P.guanyadors = 1; desa(); tornaAlJoc();
  await diu('frase-quinto', dites.lloro.quinto.text, val, true);
  if (val()) { proxima = ara() + 2000; director(); }
}

async function falsa() {
  const t = ++viu, val = () => t === viu;
  so.calla();
  P.fase = 'joc'; P.marcats = []; desa(); tornaAlJoc();
  so.revolt(4, 5);
  const s = alguna('public', 'afaiteu') && await respon('public/afaiteu', dites.public.afaiteu.text, val);
  if (!val()) return;
  so.toca('fx/buuu', { bus: 'sala', guany: 0.7, retard: 0.5 });
  so.toca('fx/pluja-guixes', { guany: 0.8, retard: 0.3 });
  escena.pluja('guixes', 0.7);
  await s?.fi;
  await pausa(1500);
  await diu('frase-falsa', dites.lloro.falsa.text, val);
  if (val()) { proxima = ara() + 2000; director(); }
}

function desfes() {
  if (P.fase !== 'joc' || !P.pos) return;
  viu++; so.calla();
  P.pos--; P.tallada = false; P.acabats = false; P.desDeRemenar = Math.max(0, P.desDeRemenar - 1);
  if (prefs.mode === 'auto') P.pausa = true;    // s'ha premut per algun motiu: esperem que ho reprenguin
  demanaRemena = false; desa();
  escena.neteja();
  if (P.pos) escena.mostra(P.ordre[P.pos - 1]);
  pintaPartida();
  proxima = 0;
  director();
}

/** A l'inici. `desada`: la partida o el premi s'hi queden, per si s'hi vol tornar. */
function aInici(desada = false) {
  viu++; cantant = critCanvi = demanaRemena = false; so.calla(); so.tensio = 0; so.atenua();
  if (!desada) P = null;
  desa();
  escena.neteja(); tancaFesta();
  vesA('inici', '#titolInici'); pintaSo();
  pintaInici();
}

async function demanaNova() {
  if (await potPerdre()) aInici();
  else desperta();
}
/** Cert si no hi ha cap partida a mitges o si es confirma que es pot perdre. El director s'espera amb el dialeg obert. */
async function potPerdre() {
  if (!P || P.fase === 'fi' || !P.pos) return true;
  return confirma('Nova partida?', 'Es perdran les boles que ja han sortit a la partida que teniu a mitges.', 'Nova partida');
}
async function confirma(titol, text, si) {
  const d = $('#confirma');
  $('#titolConfirma').textContent = titol; $('#textConfirma').textContent = text; $('#siConfirma').textContent = si;
  d.returnValue = 'no'; d.showModal();
  await new Promise(r => d.addEventListener('close', r, { once: true }));
  return d.returnValue === 'si';
}

/** "Enrere" del navegador: cada pantalla torna a la d'abans, i de la partida nomes se'n surt si es confirma. */
const apunta = muntaHistoria(() => {
  const d = $('dialog[open]'), on = document.body.dataset.pantalla;
  if (d) d.close();
  else if (on === 'dites') tornaDites();
  else if (on === 'cartilles') tornaCartilles();
  else if (on !== 'joc') return;
  else if (P.fase === 'fi') enrere();
  else if (P.fase === 'quinto') seguim();
  else if (P.fase === 'comprova') senseVoler();
  else surt();
});
async function surt() {
  if (await confirma('Sortiu de la partida?', "Queda desada: la podreu continuar des de l'inici.", 'Surt')) aInici(true);
  else desperta();
}

/** El premi tapa la partida: mentre hi es, el de sota no es pot tocar ni llegir. */
function obreFesta() { if ($('#festa').hidden) { $('#festa').hidden = false; $('main').inert = true; enfoca('#festaTitol'); } }
function tancaFesta() { $('#festa').hidden = true; $('main').inert = false; }
function enrere() {
  viu++; so.calla(); escena.paraPluja(); P.fase = 'comprova'; desa(); pintaPartida(); enfoca('#titolComprova');
}

let bloqueig = null;
async function pantallaDesperta() {
  try { bloqueig = await navigator.wakeLock?.request('screen'); } catch { /* sense permis */ }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && P && document.body.dataset.pantalla === 'joc' && (!bloqueig || bloqueig.released)) pantallaDesperta();
});

// --- pintar ---

const pot = x => M.potCentims(x.jugadors, x.aportacio, x.pct);
/** Quinto i plena de la partida. Un cop pagat el quinto, el seu import ja no canvia. */
function parts() {
  if (P.quintoFet) return { quinto: P.quintoPagat ?? 0, plena: pot(P) - (P.quintoPagat ?? 0) };
  return M.parteixPot(pot(P), prefs.modalitat === 'valles' ? prefs.pctQuinto : 0);
}
// el premi final ja no depen dels ajustos: des de l'inici es poden canviar i tornar-hi
const premi = () => P.fase === 'fi' ? pot(P) - (P.quintoFet ? P.quintoPagat ?? 0 : 0) : P.fase === 'quinto' ? P.quintoPagat : esQuinto() ? parts().quinto : parts().plena;

$('#tauler').append(...Array.from({ length: 90 }, (_, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = i + 1; b.dataset.n = i + 1;
  b.addEventListener('click', () => toca(i + 1));
  return b;
}));
const caselles = $$('#tauler button');
escena.casella = n => caselles[n - 1];

/** aterrant: numero que encara vola cap a la casella (escena.colloca la pinta en arribar). */
function pintaPartida({ aterrant } = {}) {
  document.body.dataset.fase = P.fase;
  const sortits = new Set(P.ordre.slice(0, P.pos)), ult = P.ordre[P.pos - 1], comprova = P.fase === 'comprova';
  caselles.forEach((b, i) => {
    const n = i + 1, s = sortits.has(n), m = comprova && P.marcats.includes(n);
    b.classList.toggle('surt', s && n !== aterrant);
    b.classList.toggle('ultima', n === ult && n !== aterrant && !comprova);
    b.classList.toggle('be', m && s); b.classList.toggle('mal', m && !s);
    b.disabled = !comprova;
    b.setAttribute('aria-label', n + (s ? ', ha sortit' : ', no ha sortit'));
    if (comprova) b.setAttribute('aria-pressed', m); else b.removeAttribute('aria-pressed');
  });
  const q = parts(), doble = prefs.modalitat === 'valles' && !P.quintoFet;
  $('#potNom').textContent = doble ? 'Simulat' : P.quintoFet ? 'Plena, simulat' : 'Pot simulat';
  $('#potJoc').replaceChildren(...doble ? [`Quinto ${M.euros(q.quinto)}`, ' ', `Plena ${M.euros(q.plena)}`].map(t => t === ' ' ? t : Object.assign(document.createElement('span'), { textContent: t })) : [M.euros(q.plena)]);
  $('#comptador').textContent = `${P.pos}/90`;
  escena.ultimes(P.ordre.slice(0, Math.max(0, P.pos - 1)).slice(-4).reverse());

  $('#comptaCaixa').textContent = `${P.marcats.length}/${calen()}`;
  const dolents = P.marcats.filter(n => !sortits.has(n));
  $('#avisCaixa').textContent = dolents.length ? `${dolents.length === 1 ? 'No ha sortit' : 'No han sortit'}: ${dolents.join(', ')}`
    : P.marcats.length === calen() ? 'Han sortit tots!' : '';
  $('#btnBona').textContent = esQuinto() ? 'Quinto bo!' : 'És ben bona!';
  if (document.activeElement !== $('#guanyadors')) $('#guanyadors').value = P.guanyadors;
  const r = M.reparteix(premi(), P.guanyadors);
  $('#premiPrevi').textContent = M.euros(r.part) + (r.guanyadors > 1 ? ' cadascú' : '');

  $('#festaTitol').textContent = P.fase === 'quinto' ? 'Quinto bo!' : 'És ben bona!';
  $('#btnSeguim').hidden = P.fase !== 'quinto'; $('.festa-botons').hidden = P.fase === 'quinto';
  $('#festaImport').textContent = M.euros(r.part);
  $('#festaImport').dataset.mida = M.euros(r.part).length > 11 ? 'xl' : M.euros(r.part).length > 8 ? 'l' : 'm';
  $('#festaDetall').textContent = r.guanyadors === 1 ? "S'ho emporta qui ha picat (simulat)."
    : `Per a cadascun dels ${r.guanyadors} guanyadors (simulat).` + (r.resta ? ` En sobren ${M.euros(r.resta)} que no es poden repartir.` : '');
  if (['fi', 'quinto'].includes(P.fase)) obreFesta(); else tancaFesta();
  pintaControls();
}

function pintaControls() {
  if (!P) return;
  const auto = prefs.mode === 'auto', fi = P.pos >= M.TOTAL;
  $('#txtSeguent').textContent = fi ? 'No queden números' : auto ? (P.pausa ? 'Continua' : 'Pausa') : pendent ? 'Ara ve…' : 'Següent';
  $('#btnSeguent').disabled = fi;
  $('#btnSeguent').classList.toggle('principal', !auto || P.pausa);
  $('#btnRemena').disabled = fi || !P.obert || demanaRemena;
  $('#btnDesfes').disabled = !P.pos;
  $('#btnCanvi').disabled = fi;
  $('#btnCanvi img').src = retrat(actiu);
  $('#btnPicat').disabled = !P.pos;
}

function pintaInici() {
  $('#continua').hidden = !P;
  $('#btnContinua').textContent = P?.fase === 'fi' ? 'Torna al premi' : 'Continua la partida';
  if (P?.fase === 'fi') $('#continuaText').textContent = `L'última partida es va acabar amb ${P.pos} ${P.pos === 1 ? 'bola' : 'boles'} i un premi simulat de ${M.euros(M.reparteix(premi(), P.guanyadors).part)}${P.guanyadors > 1 ? ' cadascú' : ''}.`;
  else if (P) $('#continuaText').textContent = `Hi ha una partida a mitges: ${P.pos} ${P.pos === 1 ? 'bola' : 'boles'} i un pot simulat de ${M.euros(pot(P))}.`;
  $('#jugadors').value = prefs.jugadors; $('#pct').value = prefs.pct;
  const fixa = [50, 100, 200].includes(prefs.aportacio);
  $(`[name=aportacio][value="${fixa ? prefs.aportacio : 'altra'}"]`).checked = true;
  mostraAltra(!fixa);
  $('#aportacioAltra').value = prefs.aportacio / 100;
  pintaPot();
}

const mostraAltra = si => { $('#aportacioAltra').hidden = !si; $('#aportacioAltra').required = si; };

function llegeixDiners() {
  const j = $('#jugadors').valueAsNumber, pct = $('#pct').valueAsNumber;
  const t = $('[name=aportacio]:checked').value;
  const a = t === 'altra' ? Math.round($('#aportacioAltra').valueAsNumber * 100) : Number(t);
  return j >= 1 && Number.isInteger(j) && pct >= 0 && pct <= 100 && a >= 0 ? { jugadors: j, pct, aportacio: a } : null;
}
function pintaPot() {
  const d = llegeixDiners();
  $('#potInici').textContent = d ? M.euros(pot(d)) : '\u2014';
  const v = d && prefs.modalitat === 'valles' ? M.parteixPot(pot(d), prefs.pctQuinto) : null;
  $('#potParts').textContent = v ? `Quinto ${M.euros(v.quinto)} · Plena ${M.euros(v.plena)}` : '';
  const enJoc = document.body.dataset.pantalla === 'joc' && P, w = enJoc ? parts() : v;
  for (const e of $$('[data-repartiment]')) e.textContent = !w ? '' : `Quinto ${M.euros(w.quinto)} · Plena ${M.euros(w.plena)}` + (enJoc && P.quintoFet ? ' (el quinto ja és pagat)' : '');
}

function pintaPrefs() {
  for (const e of $$('[data-pref]')) {
    const v = prefs[e.dataset.pref];
    if (e.type === 'checkbox') e.checked = v; else if (e.type === 'radio') e.checked = e.value === v; else e.value = v;
  }
  for (const e of $$('[data-mode] input')) e.checked = e.value === prefs.mode;
  for (const e of $$('[data-valor=pctQuinto]')) e.textContent = prefs.pctQuinto + ' %';
  for (const e of $$('[data-si-modalitat]')) e.hidden = e.dataset.siModalitat !== prefs.modalitat;
  for (const e of $$('[data-valor=interval]')) e.textContent = prefs.interval + ' segons';
  for (const e of $$('[data-nomes-auto]')) e.hidden = prefs.mode !== 'auto';
  document.body.dataset.dreceres = prefs.dreceres ? 'si' : 'no';
  so.posaVolums({ lloro: prefs.volLloro, sala: prefs.volSala });
}

function canviPref(k, v) {
  prefs[k] = v; desaPrefs(); pintaPrefs(); pintaPot();
  if (!P) return;
  if (k === 'mode') { P.pausa = false; pendent = false; desa(); if (v === 'auto') proxima = Math.max(proxima, ara() + 1000); }
  if (['modalitat', 'pctQuinto'].includes(k) && document.body.dataset.pantalla === 'joc') pintaPartida();
  desperta(); pintaControls();
}

// --- lligams ---

$$('[data-ajustos]').forEach(e => e.append($('#tplAjustos').content.cloneNode(true)));
$$('[data-modalitat]').forEach((e, i) => {
  if (!e.children.length) e.append($('#tplModalitat').content.cloneNode(true));
  for (const r of e.querySelectorAll('[type=radio]')) r.name = r.dataset.pref + i;
});
document.addEventListener('input', e => {
  const x = e.target, k = x.dataset?.pref;
  if (k) canviPref(k, x.type === 'checkbox' ? x.checked : x.type === 'range' ? Number(x.value) : x.value);
  else if (x.closest('[data-mode]')) canviPref('mode', x.value);
  else if (x.closest('#formInici')) {
    if (x.name === 'aportacio') { mostraAltra(x.value === 'altra'); if (x.value === 'altra') $('#aportacioAltra').focus(); }
    pintaPot();
  }
});
muntaFrases({ dites, prefs, desa: desaPrefs });
muntaFonts({ dites, prefs, desa: desaPrefs });
const pintaTria = muntaTria($$('[data-tria]'), { lloros, escull: async (id, lloc) => { if (await escullLloro(id) && lloc.closest('#canvi')) $('#canvi').close(); }, escolta });
function pintaLloros() { pintaTria({ triat: prefs.lloro, escoltant }); }
pintaLloros();
for (const d of $$('dialog')) d.addEventListener('close', () => { if (escoltant) paraMostra(); desperta(); });

// La llista es llarga: es munta el primer cop que s'obre.
let ditesMuntades = false, veuDita = null, nDita = 0;
async function sonaDita(k, qui) {
  const t = ++nDita;
  veuDita?.atura();
  await so.engega();
  const s = await so.toca(qui === 'lloro' ? veu(k) : k, { bus: qui, guany: qui === 'lloro' ? guanyDe(actiu) : 1, encaraVal: () => t === nDita });
  if (s) veuDita = s;
}
$('#btnDites').addEventListener('click', () => {
  if (!ditesMuntades) muntaDites({ dites, prefs, desa: desaPrefs, sona: sonaDita, claus: { dita: M.clauDita, cor: M.clauCor } });
  ditesMuntades = true;
  // el lloro triat pot no cantar-ne alguna (`noDiu` a lloros.json)
  for (const b of $$('#llistaDites .sona.lloro')) { b.disabled = !so.te(veu(b.dataset.clau)); b.title = b.disabled ? `${actiu.nom} no la canta` : ''; }
  vesA('dites', '#titolDites');
});
function tornaDites() { nDita++; veuDita?.atura(); vesA('inici'); $('#btnDites').focus(); }
$('#btnTornaDites').addEventListener('click', tornaDites);

// --- cartilles per imprimir ---

const generador = muntaGenerador({ tria: prefs.cartilles, desa: desaPrefs });
// Des de la partida, el lloro acaba la frase i s'espera; en tornar segueix on era.
let cartillesDesDe = 'inici';
function obreCartilles() {
  cartillesDesDe = document.body.dataset.pantalla;
  vesA('cartilles', '#titolCartilles');
  $('#btnTornaCartilles').textContent = cartillesDesDe === 'joc' ? 'Torna a la partida' : 'Torna';
  generador.pinta();
}
$('#btnCartilles').addEventListener('click', obreCartilles);
$('#btnCartillesJoc').addEventListener('click', () => { $('#ajustos').close(); obreCartilles(); });
function tornaCartilles() {
  vesA(cartillesDesDe); $('#impressio').replaceChildren();
  if (cartillesDesDe !== 'joc') return $('#btnCartilles').focus();
  $('#btnAjustos').focus();
  proxima = Math.max(proxima, ara() + 1500); desperta();
}
$('#btnTornaCartilles').addEventListener('click', tornaCartilles);
$('#btnJuga').addEventListener('click', () => {
  const d = $('#continua').hidden ? $('#formInici') : $('#continua');      // si n'hi ha una a mitges, primer aquesta
  d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  d.querySelector('input, button').focus({ preventScroll: true });
});

$('#formInici').addEventListener('submit', async e => {
  e.preventDefault();
  const d = llegeixDiners();
  if (!d || !await potPerdre()) return;
  Object.assign(prefs, d); desaPrefs();
  novaPartida();
});
$('#btnContinua').addEventListener('click', entraAlJoc);
$('#btnSeguent').addEventListener('click', seguent);
$('#escena').addEventListener('click', () => { if (prefs.mode === 'manual') seguent(); });
$('#btnRemena').addEventListener('click', () => { demanaRemena = true; desperta(); pintaControls(); });
$('#btnDesfes').addEventListener('click', desfes);
$('#btnNova').addEventListener('click', demanaNova);
// el premi no es perd fins que comenca una altra partida: "Torna al premi"
$('#btnFestaNova').addEventListener('click', () => { canviA = ara(); aInici(true); });
for (const b of $$('.btnSo')) b.addEventListener('click', canviaSo);
$('#btnPicat').addEventListener('click', picat);
$('#btnBona').addEventListener('click', bona);
$('#btnSeguim').addEventListener('click', seguim);
$('#btnCanvi').addEventListener('click', canvi);
$('#btnAtzar').addEventListener('click', aAtzar);
$('#btnFalsa').addEventListener('click', falsa);
$('#btnEnrere').addEventListener('click', enrere);
$('#btnSenseVoler').addEventListener('click', senseVoler);
$('#btnAjustos').addEventListener('click', () => $('#ajustos').showModal());
$('#guanyadors').addEventListener('input', e => {
  P.guanyadors = Math.min(99, Math.max(1, Math.floor(e.target.valueAsNumber) || 1)); desa(); pintaPartida();
});
$('#guanyadors').addEventListener('blur', () => pintaPartida());

// Despres d'un clic amb ratoli o dit, l'espai ha de tornar a ser "Seguent" i no repetir el boto.
document.addEventListener('pointerup', e => { const b = e.target.closest?.('#joc button, #joc [data-mode] label'); if (b) setTimeout(() => { if (document.activeElement?.matches('#joc button, #joc [type=radio]')) document.activeElement.blur(); }); });
document.addEventListener('keydown', e => {
  if (document.body.dataset.pantalla !== 'joc' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (e.target.matches?.('input[type=number]')) return;
  if (e.key === 'Escape' && P.fase === 'fi') return enrere();
  if (e.key === 'Escape' && P.fase === 'quinto') return seguim();
  const k = e.key.toLowerCase();
  if (k === ' ') {
    if (e.target.matches?.('button, input')) return;      // teclat: que l'espai activi el boto enfocat
    e.preventDefault(); seguent();
  } else if (!prefs.dreceres) return;
  else if (k === 'h') picat();
  else if (k === 'm') canviaSo();
  else if (P.fase !== 'joc') return;
  else if (k === 'r' && !$('#btnRemena').disabled) $('#btnRemena').click();
  else if (k === 'l') canvi();
  else if (k === 'z') desfes();
  else if (k === 'p' && prefs.mode === 'auto') seguent();
});

pintaPrefs(); pintaInici(); pintaSo();

// --- sense internet ---

// La closca (pagines i dibuixos) es desa sola; els audios, nomes si es demana, i dient abans quant pesen.
let sw = null, desant = false;
const MB = b => (b / 1e6).toLocaleString('ca', { maximumFractionDigits: 1 }) + ' MB';
const miraOffline = () => sw?.postMessage({ mira: prefs.lloro });
function pintaOffline({ lloro, fets, total, falten, bytes, error }) {
  const b = $('#btnDesa'), t = $('#estatOffline'), nom = quiEs(lloro).nom;
  if (error) { desant = false; t.textContent = "No s'ha pogut baixar tot. Torneu-ho a provar: segueix on era."; return; }
  if (total) { desant = true; b.hidden = true; const p = `Desant ${nom} i la sala: ${Math.round(fets / total * 20) * 5} %`; if (t.textContent !== p) t.textContent = p; return; }
  desant = false; if (lloro !== prefs.lloro) return miraOffline();
  b.hidden = !falten; b.textContent = `Desa la veu per jugar sense internet (${MB(bytes)})`;
  if (!falten) t.textContent = `${nom}: a punt per jugar sense internet.`;
  else if (!t.textContent.startsWith("No s'ha")) t.textContent = `${nom} canta amb internet. També en podeu desar la veu en aquest aparell.`;
}
$('#btnDesa').addEventListener('click', () => { if (!desant) { $('#estatOffline').textContent = ''; sw?.postMessage({ desa: prefs.lloro }); } });

if ('serviceWorker' in navigator && window.isSecureContext && VEL === 1) {
  navigator.serviceWorker.register('/sw.js').then(async () => {
    const r = await navigator.serviceWorker.ready;
    navigator.serviceWorker.addEventListener('message', e => pintaOffline(e.data));
    sw = r.active; miraOffline();
    navigator.serviceWorker.addEventListener('controllerchange', () => { sw = navigator.serviceWorker.controller ?? sw; miraOffline(); });
  }).catch(e => console.warn('service worker', e));
}
const AVISOS = { xarxa: $('#avisSo').textContent, versio: "Hi ha una versió nova d'aquesta pàgina. Torneu-la a carregar: la partida no es perd." };
so.quanFalla = f => { $('#avisSo').hidden = !f; if (f) $('#avisSo').textContent = AVISOS[f]; };

exposa({ so, M, dites, lloros, prefs, get actiu() { return actiu.id; }, get escoltant() { return escoltant; }, get P() { return P; }, get cantant() { return cantant; }, ara });
document.body.dataset.llest = '1';
