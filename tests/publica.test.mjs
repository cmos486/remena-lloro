// dist/: nomes hi ha el que ha de sortir a la web, i les pagines estan completes.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { DOMINI, ARREL } from '../js/lloc.js';
import { ESTILS } from '../js/dibuixos.js';
import { prefsBones, partidaBona, usadesBones, cartillesBones, CARTILLES } from '../js/desat.js';

const R = new URL('../', import.meta.url).pathname, D = R + 'dist/';
let fitxers = [];
const pagines = ['', 'com-es-juga/', 'dites/', 'cartilles/', 'credits/'];
const html = p => readFileSync(D + p + 'index.html', 'utf8');
before(() => {
  if (!process.env.JA_PUBLICAT) execFileSync('node', [R + 'tools/publica.mjs']);
  fitxers = readdirSync(D, { recursive: true, withFileTypes: true }).filter(f => !f.isDirectory()).map(f => (f.parentPath + '/' + f.name).replace(/\/+/g, '/').slice(D.length));
});

const PERMESOS = [
  /^(com-es-juga\/|dites\/|cartilles\/|credits\/)?index\.html$/, /^404\.html$/, /^(sw\.js|robots\.txt|sitemap\.xml|app\.webmanifest)$/, /^(icona\.svg|icona-(180|512)\.png|social\.png)$/,
  /^v\/[0-9a-f]{12}\/(js\/[a-z-]+\.js|css\/estil\.css|data\/(dites|lloros|audios)\.json|fonts\/(alfa-slab-one\.woff2|OFL\.txt)|retrats\/[a-z]+\.svg)$/,
  /^audio\/[0-9a-f]{12}\/(propi\/)?(lloros\/[a-z]+|cor|public|fx)\/[a-z0-9-]+\.mp3$/,
];
test('a dist/ nomes hi ha fitxers de la llista', () => {
  assert.ok(fitxers.length > 3000);
  assert.deepEqual(fitxers.filter(f => !PERMESOS.some(r => r.test(f))), []);
  assert.equal(new Set(fitxers.filter(f => f.startsWith('v/')).map(f => f.split('/')[1])).size, 1);
});

test('res de dins no delata eines, rutes locals ni proves', () => {
  for (const f of fitxers.filter(x => !/\.(mp3|png|woff2)$/.test(x))) {
    const t = readFileSync(D + f, 'utf8');
    for (const r of [/\/Users\//, /localhost/i, /window\.prova/, /['"]prova['"]/, /xarnego/i, /"recepta"/, /\bstyle="/, /<script(?![^>]*(src=|ld\+json))/, /\son[a-z]+="/]) assert.doesNotMatch(t, r, `${f}: ${r}`);
  }
  assert.ok(!fitxers.some(f => /xarnego|demo/.test(f)));
});

test('el domini nomes esta escrit a js/lloc.js', () => {
  const on = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: R, encoding: 'utf8' }).split('\n').filter(f => /\.(js|mjs|py|html|css|json|sh|conf|yml|webmanifest)$/.test(f) && existsSync(R + f) && readFileSync(R + f, 'utf8').includes(DOMINI));
  assert.deepEqual(on, ['js/lloc.js']);
});

test('cada pagina: titol i descripcio unics, un h1, catala, canonical i dades estructurades certes', () => {
  const titols = new Set(), descr = new Set();
  for (const p of pagines) {
    const t = html(p), u = `${ARREL}/${p}`, un = r => { const m = [...t.matchAll(r)]; assert.equal(m.length, 1, `${p} ${r}`); return m[0][1]; };
    assert.match(t, /<html lang="ca">/); un(/<(h1)[ >]/g);
    const ti = un(/<title>(.*?)<\/title>/g), de = un(/<meta name="description" content="(.*?)">/g);
    titols.add(ti); descr.add(de); assert.ok(ti.length <= 62, `${ti.length} ${ti}`); assert.ok(de.length >= 100 && de.length <= 165, `${de.length} ${de}`);
    assert.equal(un(/<link rel="canonical" href="(.*?)">/g), u); assert.equal(un(/<meta property="og:url" content="(.*?)">/g), u);
    const ld = JSON.parse(un(/<script type="application\/ld\+json">(.*?)<\/script>/gs))['@graph'];
    assert.deepEqual(ld.map(x => x['@type']), [p ? 'BreadcrumbList' : 'WebApplication']);
    if (p) for (const m of ld[0].itemListElement) assert.match(t.slice(t.indexOf('class="molles"')), new RegExp(`>${m.name}<`));
    for (const q of pagines) assert.ok(t.includes(`href="/${q}"`), `${p} no enllaca /${q}`);
    for (const id of [...t.matchAll(/href="#([^"]+)"/g)]) assert.ok(t.includes(`id="${id[1]}"`), `${p}#${id[1]}`);
    const ids = [...t.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, p + ' ids repetits');
    for (const f of t.matchAll(/(?:href|src)="(\/[^"#]*)/g)) assert.ok(existsSync(D + f[1].slice(1) + (f[1].endsWith('/') ? 'index.html' : '')), `${p}: ${f[1]}`);
  }
  assert.equal(titols.size, 5); assert.equal(descr.size, 5);
  assert.match(readFileSync(D + '404.html', 'utf8'), /noindex/);
});

test('les pagines i els audios de review/ no van al repo ni a dist/', () => {
  const r = execFileSync('git', ['ls-files', 'review'], { cwd: R, encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.deepEqual(r.filter(f => !/\.(md|txt)$/.test(f)), []);
  assert.ok(!fitxers.some(f => /^(review|veus|sala)(\/|\.)/.test(f)));
});

test('la sala: cada audio es d\'un sol motor, i nomes son sense recepta els dos efectes', () => {
  const T = JSON.parse(readFileSync(R + 'tools/tria.json')), m = JSON.parse(readFileSync(R + 'audio/manifest.json')).audios.filter(k => /^(cor|public)\//.test(k));
  const familia = { cant: 'piper', piper: 'piper', es: 'piper', matxa: 'matxa' };
  for (const k of m) {
    if (['cor/iu', 'cor/fiufiu'].includes(k)) continue;
    const r = T[k], f = new Set([r.motor, ...(r.fons ?? []).map(v => v[0])].map(x => familia[x] ?? x));
    if (r.gent && r.motor === 'cant') f.add('matxa');      // les receptes antigues duien dues veus de Matxa al darrere
    assert.equal(f.size, 1, `${k}: ${[...f]}`); assert.ok(f.has('piper') || f.has('matxa'), k);
  }
});

test('sitemap, robots i imatge social', () => {
  const s = readFileSync(D + 'sitemap.xml', 'utf8'); assert.deepEqual([...s.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), pagines.map(p => `${ARREL}/${p}`));
  assert.ok(readFileSync(D + 'robots.txt', 'utf8').includes(`Sitemap: ${ARREL}/sitemap.xml`));
  const mida = f => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  assert.deepEqual(mida(D + 'social.png'), [1200, 630]); assert.deepEqual(mida(R + 'docs/social-1280x640.png'), [1280, 640]);
});

test('/dites/: els 90 numeros, totes les variants amb font, i les picants nomes dins del desplegable', () => {
  const t = html('dites/'), d = JSON.parse(readFileSync(R + 'data/dites.json')), fora = t.slice(0, t.indexOf('<details')) + t.slice(t.indexOf('</details>')), dins = t.slice(t.indexOf('<details'), t.indexOf('</details>'));
  for (let n = 1; n <= 90; n++) assert.ok(fora.includes(`id="n-${n}"`), String(n));
  assert.equal([...t.matchAll(/class="parella"/g)].length, Object.values(d.numeros).flatMap(x => x.variants).length + Object.values(d.terminacions).flat().length);
  assert.equal([...t.matchAll(/<p class="fonts"><a /g)].length, [...t.matchAll(/class="parella"/g)].length);
  for (const f of d.delicades.filter(x => x.grup !== 'drogues')) assert.ok(!new RegExp(`<(b|span[^>]*)>(<span lang="es">)?${f.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<`).test(fora), f.text);
  assert.ok(dins.includes('Marrano!'));
});

test('service worker: tot el que desa existeix, i cap audio', () => {
  const s = readFileSync(D + 'sw.js', 'utf8'), l = JSON.parse(s.match(/const FITXERS = (\[.*?\]);/)[1]);
  for (const f of l) assert.ok(existsSync(D + f.slice(1) + (f.endsWith('/') ? 'index.html' : '')), f);
  assert.ok(!l.some(f => f.endsWith('.mp3')));
  const m = JSON.parse(readFileSync(D + l.find(f => f.endsWith('audios.json')).slice(1))), total = Object.values(m.mides).reduce((a, b) => a + b);
  assert.equal(total, fitxers.filter(f => f.endsWith('.mp3')).reduce((a, f) => a + statSync(D + f).size, 0));
});

test('nginx de Plesk: capcaleres repetides a cada location, sense server, location / ni HSTS', () => {
  const c = readFileSync(R + 'deploy/plesk-nginx.conf', 'utf8').replace(/^\s*#.*$/gm, '');
  assert.doesNotMatch(c, /\bserver\s*\{|location\s+\/\s*\{|Strict-Transport|unsafe-|return 30\d/);
  const nom = ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy'], blocs = [...c.matchAll(/location [^{]+\{([\s\S]*?)\n\}/g)].map(m => m[1]), fora = c.replace(/location [^{]+\{[\s\S]*?\n\}/g, '');
  assert.equal(blocs.length, 3);
  const cap = (t, n) => { const m = [...t.matchAll(new RegExp(`add_header ${n} (".*?") always;`, 'g'))]; assert.equal(m.length, 1, n); return m[0][1]; };
  for (const n of nom) for (const b of blocs) assert.equal(cap(b, n), cap(fora, n));
  for (const x of [...blocs, fora]) assert.match(x, /add_header Cache-Control/);
  assert.match(fora, /error_page 404 \/404\.html;/); assert.match(c, /frame-ancestors 'none'/);
});

test('estil de les cartilles: Quinto per defecte, i es respecta el que ja s\'havia triat', () => {
  assert.deepEqual(Object.keys(ESTILS), ['quinto', 'nadal', 'festa', 'net']); assert.deepEqual(CARTILLES.estil, Object.keys(ESTILS));
  assert.equal(cartillesBones(null).estil, 'quinto');
  for (const e of ['nadal', 'festa', 'quinto']) assert.equal(cartillesBones({ estil: e }).estil, e);
  assert.equal(cartillesBones({ estil: 'net' }).estil, 'quinto');                                    // el d'abans per defecte: canvia un sol cop
  assert.equal(cartillesBones({ ...cartillesBones({ estil: 'net' }), estil: 'net' }).estil, 'net');      // i si despres es tria, es queda
});

test('localStorage: tot el que es llegeix es valida', () => {
  const o = { lloros: ['montse', 'neus', 'remei'], frases: new Set(['Brut!']), fonts: new Set(['torre']) }, bo = prefsBones(null, o);
  assert.equal(bo.lloro, 'montse'); assert.deepEqual(prefsBones(bo, o), bo);
  for (const x of ['x', 3, [], { interval: '7', volSala: 1e9, jugadors: 1.5, aportacio: -1, pct: NaN, lloro: '__proto__', mode: null, frases: { a: false, 'Brut!': 'no' }, cartilles: { n: 1e6 } }]) assert.deepEqual(prefsBones(x, o), bo);
  assert.deepEqual(prefsBones({ frases: { 'Brut!': false }, montse: true, lloro: 'neus' }, o).frases, { 'Brut!': false });
  const ordre = Array.from({ length: 90 }, (_, i) => i + 1), P = { ordre, pos: 5, fase: 'joc' };
  assert.equal(partidaBona(P).jugadors, 20); assert.deepEqual(partidaBona(partidaBona(P)), partidaBona(P));
  for (const x of [null, [], { ...P, pos: 91 }, { ...P, ordre: ordre.slice(1) }, { ...P, ordre: ordre.with(0, 2) }, { ...P, ordre: ordre.with(0, '1') }, { ...P, fase: 'x' }]) assert.equal(partidaBona(x), null);
  assert.equal(partidaBona({ ...P, jugadors: 1000, aportacio: 1000, pct: 50, quintoPagat: 1000000 }).quintoPagat, 0);      // mai mes que el pot
  assert.deepEqual(usadesBones({ 1: ['a', 'b', 3], 99: ['a'], __proto__: 1 }, new Set(['a'])), { 1: ['a'] });
});
