// node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as M from '../js/motor.js';

const J = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const dites = J('data/dites.json'), manifest = new Set(J('audio/manifest.json').audios);
const lloros = J('data/lloros.json');
const frases = dites.delicades.map(f => f.text);

test('barreja: 90 numeros sense repetir', () => {
  for (let i = 0; i < 50; i++) assert.deepEqual(M.barreja().sort((a, b) => a - b), Array.from({ length: 90 }, (_, k) => k + 1));
});

test('pot i repartiment', () => {
  assert.equal(M.potCentims(85, 100, 10), 7650);
  assert.equal(M.euros(7650), '76,50\u00a0\u20ac');
  assert.equal(M.potCentims(3, 50, 33.33), 100);       // 100,005 centims: cap avall
  assert.deepEqual(M.reparteix(7650, 4), { part: 1912, resta: 2, guanyadors: 4 });
  assert.deepEqual(M.reparteix(7650, 1), { part: 7650, resta: 0, guanyadors: 1 });
  assert.deepEqual(M.parteixPot(7650, 20), { quinto: 1530, plena: 6120 });
  assert.deepEqual(M.parteixPot(99, 33), { quinto: 32, plena: 67 });
  assert.equal(M.euros(123456789), '1.234.567,89\u00a0\u20ac');
});

test('en juguen N: audio de 2 a 200', () => {
  const s = M.totesLesClaus(dites, 'remei');
  assert.equal([...s].filter(k => k.includes('/juguen-')).length, 199);
  assert.equal(M.clauJuguen(85), 'juguen-085');
});

test('cap audio inexistent', () => {
  for (const { id: veu, noDiu } of lloros) for (const k of M.totesLesClaus(dites, veu, noDiu)) {
    assert.ok(manifest.has(k), 'no es al manifest: ' + k);
    assert.ok(existsSync(new URL(`../audio/${k}.mp3`, import.meta.url)), 'no hi ha fitxer: ' + k);
  }
});

test('cap lloro demana un audio esborrat (100 partides cada un) i no en sobra cap', () => {
  const usats = new Set();
  for (const { id, noDiu = [] } of lloros) {
    const te = k => manifest.has(`lloros/${id}/${k}`);
    for (const k of noDiu) assert.ok(!te(k), `${id} encara te ${k}`);
    for (const k of M.totesLesClaus(dites, id, noDiu)) usats.add(k);
    for (const tretes of [new Set(), new Set(frases)]) {
      const usades = {};
      for (let i = 0; i < 50; i++) {
        const ordre = M.barreja();
        ordre.forEach((n, p) => { for (const x of M.cantada(dites, n, { anteriors: ordre.slice(0, p), tretes, usades, te }).passos) {
          assert.ok(x.qui === 'lloro' ? te(x.k) : manifest.has(x.k), `${id}: ${x.k}`);
        } });
      }
    }
  }
  assert.deepEqual([...manifest].filter(k => !usats.has(k) && !k.startsWith('propi/')), []);
});

test('el 78 amb el Cisco i la frase picant treta: nomes el numero', () => {
  const te = k => manifest.has('lloros/cisco/' + k), tretes = new Set(['T\u00f3came el chocho!']);
  for (let i = 0; i < 300; i++) {
    const { passos } = M.cantada(dites, 78, { anteriors: [1, 12, 30], tretes, te });
    assert.deepEqual(passos.map(x => x.k), ['num-78']);
  }
});

// Textos que poden sonar en moltes partides senceres simulades.
function sona(tretes, partides = 60, fonts = null) {
  const t = new Set(), claus = new Set(), usades = {};
  for (let i = 0; i < partides; i++) {
    const ordre = M.barreja();
    ordre.forEach((n, p) => {
      const anteriors = ordre.slice(0, p);
      for (const x of M.cantada(dites, n, { anteriors, tretes, fonts, usades }).passos) { t.add(x.text); claus.add(x.k); }
      const c = M.critSolt(dites, ordre.slice(0, p + 1), { tretes, fonts });
      if (c) t.add(c.text);
    });
  }
  return { t, claus };
}

test('tot el que es canta te audio i totes les frases actives arriben a sortir', () => {
  const fora = dites.delicades.filter(f => !f.activa).map(f => f.text);
  const { t, claus } = sona(new Set(fora), 500);
  const tots = M.totesLesClaus(dites, 'remei');
  for (const k of claus) assert.ok(tots.has(k) || tots.has('lloros/remei/' + k), k);
  assert.deepEqual(fora.sort(), ['De polvos a la nena!']);
  for (const f of fora) assert.ok(!t.has(f), f);
  for (const f of frases) if (!fora.includes(f)) assert.ok(t.has(f), 'no surt mai: ' + f);
});

test('cada frase treta, sola, no sona mai', () => {
  for (const f of frases) assert.ok(!sona(new Set([f]), 12).t.has(f), f);
});

test('totes tretes: cap no sona i un numero sense variants es canta sol', () => {
  const tretes = new Set(frases), { t } = sona(tretes, 200);
  for (const f of frases) assert.ok(!t.has(f), f);
  assert.equal(M.variantsPermeses(dites, 69, { tretes }).length, 0);
  const { passos } = M.cantada(dites, 69, { anteriors: [1, 12, 30], tretes });
  assert.deepEqual(passos.map(p => p.k), ['num-69']);
});

test('regles d\'ofici', () => {
  const o = { atzar: () => 0.9 };
  assert.equal(M.cantada(dites, 58, { anteriors: [1, 2, 38], ...o }).passos[0].k, 'llarg-58');
  assert.ok(M.cantada(dites, 58, { anteriors: [1, 28, 38], ...o }).passos.some(p => p.k === 'cor/mil-8'));
  assert.ok(M.cantada(dites, 41, { anteriors: [1, 45, 48], ...o }).passos.some(p => p.k === 'cor/40-mil'));
  assert.ok(M.cantada(dites, 47, { anteriors: [1, 45, 46], ...o }).passos.some(p => p.k === 'frase-cosi'));
  assert.ok(M.cantada(dites, 46, { anteriors: [1, 3, 45], atzar: () => 0.3 }).passos.some(p => p.k === 'frase-germagran'));
});

test('no repeteix variant fins haver-les fet servir totes', () => {
  const usades = {}, vist = [], q = 6;        // les cantades del 2 son totes diferents
  for (let i = 0; i < 200 && vist.length < q; i++) {
    const p = M.cantada(dites, 2, { anteriors: [10, 20, 30], tretes: new Set(), usades }).passos[0];
    if (p.dita) vist.push(p.k);
  }
  assert.equal(new Set(vist).size, q);
});

// Quantes vegades diu el lloro el nom del numero en una bola, mirant el text i no nomes les claus.
const net = t => ' ' + M.slug(t).replaceAll('-', ' ') + ' ';
const diuNom = (n, t) => net(t).includes(net(dites.numeros[n].nom));
const vegades = (n, passos) => passos.filter(p => p.qui === 'lloro' && !p.k.startsWith('frase-') &&
  (!p.dita || diuNom(n, p.text) || dites.numeros[n].variants.find(v => v.cantada === p.text).diuNumero)).length;

test('cap bola no diu el seu numero dues vegades, i sempre el diu una (200 partides)', () => {
  const usades = {};
  for (let i = 0; i < 200; i++) {
    const ordre = M.barreja();
    ordre.forEach((n, p) => {
      const { passos } = M.cantada(dites, n, { anteriors: ordre.slice(0, p), usades, tretes: new Set() });
      assert.equal(vegades(n, passos), 1, `bola ${p + 1}, ${n}: ` + passos.map(x => x.k));
    });
  }
});

test('tota cantada que conte el nom del numero ho te apuntat a diuNumero', () => {
  for (const [n, x] of Object.entries(dites.numeros)) for (const v of x.variants) {
    if (diuNom(n, v.cantada)) assert.ok(v.diuNumero, `${n}: ${v.cantada}`);
  }
});

// --- fonts ---

const ids = dites.fonts.map(f => f.id);
const ambFont = [
  ...Object.values(dites.numeros).flatMap(x => x.variants.map(v => ({ ...v, t: M.idVariant(v) }))),
  ...[...Object.values(dites.terminacions).flat(), ...Object.values(dites.public), ...Object.values(dites.lloro)].map(x => ({ ...x, t: x.text })),
];

test('tota frase te almenys una font valida, sense repetits', () => {
  for (const x of [...ambFont, { ...dites.mil, t: 'mil' }]) {
    assert.ok(x.fonts.length && x.fonts.every(f => ids.includes(f)), x.t);
    assert.equal(new Set(x.fonts).size, x.fonts.length, x.t);
    if (x.fonts.includes('sense-font')) assert.equal(x.fonts.length, 1, x.t);
  }
  for (const v of Object.values(dites.numeros).flatMap(x => x.variants)) assert.ok(!v.fonts.includes('app'), v.cantada);
  for (const f of dites.fonts) if (!['app', 'sense-font'].includes(f.id)) assert.match(f.url, /^https:/);
  for (const x of Object.values(dites.numeros)) { const l = x.variants.map(M.idVariant); assert.equal(new Set(l).size, l.length, String(l)); }
});

// Amb una sola font activa, tot el que sona surt d'ella: es reconstrueix cada parella des dels passos.
test('amb cada font sola activada no sona cap frase d\'una altra', () => {
  for (const id of ids.filter(f => f !== 'app')) {
    const fonts = new Set([id]), te = x => x.fonts.includes(id) || x.fonts.includes('app'), usades = {};
    for (let i = 0; i < 40; i++) {
      const ordre = M.barreja();
      ordre.forEach((n, p) => {
        const { passos } = M.cantada(dites, n, { anteriors: ordre.slice(0, p), fonts, usades }), x = dites.numeros[n];
        const dita = passos.find(q => q.dita), sala = passos.filter(q => q.qui === 'sala');
        const possibles = dita ? x.variants.filter(v => v.cantada === dita.text && te(v)) : [];
        if (dita) assert.ok(possibles.length, `${id}: ${n} ${dita.text}`);
        for (const q of sala) {
          const mil = /^cor\/(mil-|\d0-mil)/.test(q.k), term = (dites.terminacions[n % 10] ?? []).some(t => t.text === q.text && te(t));
          assert.ok(mil ? te(dites.mil) : term || possibles.some(v => v.resposta === q.text), `${id}: ${n} ${dita?.text} -> ${q.text}`);
        }
        for (const q of passos.filter(y => y.k.startsWith('frase-'))) assert.ok(te(dites.lloro[q.k.slice(6)]), id + q.k);
        const c = M.critSolt(dites, ordre.slice(0, p + 1), { fonts });
        if (c) assert.ok(te(dites.public[c.clau]), `${id}: ${c.text}`);
      });
    }
  }
});

test('sense cap font, nomes numeros', () => {
  M.barreja().forEach((n, p, o) => {
    const { passos } = M.cantada(dites, n, { anteriors: o.slice(0, p), fonts: new Set() });
    assert.equal(passos.length, 1); assert.match(passos[0].k, /^(num|petit|pelat|llarg)-/);
  });
});

test('treure una parella no treu les altres que comparteixen cantada', () => {
  const t = new Set(["Una dotzena!|De pals a l'esquena!"]), l = M.variantsPermeses(dites, 12, { tretes: t }).map(M.idVariant);
  assert.ok(!l.some(x => t.has(x)) && l.includes('Una dotzena!|De polvets a la nena!'));
});

// --- personatges ---

test('cada lloro te retrat, salutacio, caracter i volum; i la Montse va primer', () => {
  assert.equal(lloros[0].id, 'montse'); assert.equal(new Set(lloros.map(l => l.id)).size, lloros.length);
  for (const l of lloros) {
    assert.match(l.id, /^[a-z]+$/); for (const k of ['nom', 'caracter', 'salutacio']) assert.ok(l[k]?.length > 3, l.id + k);
    assert.ok(Math.abs(l.guany) <= 6, l.id); assert.ok(existsSync(new URL(`../audio/lloros/${l.id}/retrat.svg`, import.meta.url)));
  }
});

test('un lloro amb audios de menys canta el numero i prou', () => {
  const te = k => k.startsWith('num-');
  M.barreja().forEach((n, p, o) => {
    const { passos } = M.cantada(dites, n, { anteriors: o.slice(0, p), te });
    for (const x of passos) if (x.qui === 'lloro' && !x.k.startsWith('frase-')) assert.ok(te(x.k), x.k);
  });
});
