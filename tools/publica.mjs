// Genera dist/: l'unic que es puja al servidor. Us: node tools/publica.mjs [--prova]
// Nomes hi entra el que surt en aquest fitxer; res no es copia "per si de cas". tests/publica.test.mjs ho vigila.
// --prova escriu dist-prova/, identic tret de js/entorn.js, que les proves canvien per tests/entorn.js.
import { createHash } from 'node:crypto';
import { constants, copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARREL, NOM } from '../js/lloc.js';
import { TIPUS, exemple } from '../js/cartilles.js';

const R = join(dirname(fileURLToPath(import.meta.url)), '..'), PROVA = process.argv.includes('--prova');
const D = join(R, PROVA ? 'dist-prova' : 'dist');
const llegeix = f => readFileSync(join(R, f), 'utf8'), json = f => JSON.parse(llegeix(f));
const dites = json('data/dites.json'), lloros = json('data/lloros.json'), manifest = json('audio/manifest.json');
const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const majuscula = t => t[0].toUpperCase() + t.slice(1);

// --- fitxers amb empremta: /v/<empremta>/ i /audio/<versio del grup>/ no canvien mai de contingut ---

const JS = ['app', 'cartilles', 'cerca', 'desat', 'dibuixos', 'entorn', 'escena', 'frases', 'generador', 'historia', 'lloc', 'lloros', 'motor', 'pagina-cartilles', 'pagina-dites', 'so'];
const fixos = new Map();        // ruta dins de /v/<empremta>/ -> contingut
for (const f of JS) fixos.set(`js/${f}.js`, llegeix(PROVA && f === 'entorn' ? 'tests/entorn.js' : `js/${f}.js`));
fixos.set('css/estil.css', llegeix('css/estil.css'));
for (const f of ['alfa-slab-one.woff2', 'OFL.txt']) fixos.set('fonts/' + f, readFileSync(join(R, 'fonts', f)));
for (const l of lloros) fixos.set(`retrats/${l.id}.svg`, llegeix(`audio/lloros/${l.id}/retrat.svg`));

const grup = k => k.match(/^(?:propi\/)?lloros\/([^/]+)\//)?.[1] ?? 'comu', mides = {};
for (const k of manifest.audios) mides[grup(k)] = (mides[grup(k)] ?? 0) + statSync(join(R, 'audio', k + '.mp3')).size;
const { nota, ...ditesWeb } = dites;
fixos.set('data/dites.json', JSON.stringify(ditesWeb));
fixos.set('data/lloros.json', JSON.stringify(lloros.map(({ id, nom, caracter, salutacio, guany, noDiu }) => ({ id, nom, caracter, salutacio, guany, noDiu }))));
fixos.set('data/audios.json', JSON.stringify({ versions: manifest.versions, mides, audios: manifest.audios }));

const h = createHash('sha256');
for (const [k, v] of fixos) h.update(k).update(v);
const EMPREMTA = h.digest('hex').slice(0, 12), V = `/v/${EMPREMTA}`;

// --- pagines ---

const parcial = f => llegeix(`web/parcials/${f}.html`);
const omple = (t, dades) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in dades)) throw new Error('falta {{' + k + '}}'); return dades[k]; });

const PAGINES = [
  { ruta: '/', fitxer: 'index', molla: 'Inici', titol: 'Remena, lloro! El lloro del quinto de Terrassa',
    descr: 'Un lloro que canta el quinto de Nadal pels altaveus: els 90 números, amb dites de Terrassa i d\'altres llocs, i les respostes de la sala. Gratuït i sense compte.' },
  { ruta: '/com-es-juga/', fitxer: 'com-es-juga', molla: 'Com es juga', titol: 'Com es juga al quinto de Nadal: regles i paraules',
    descr: "Les regles del quinto tal com es juga a Terrassa: cartilles, guixes, plena, «Pico!» i «Afaiteu-lo!». I com fer servir un lloro automàtic per jugar-hi a casa." },
  { ruta: '/dites/', fitxer: 'dites', molla: 'Dites', titol: "Dites del quinto: els 90 números i les respostes",
    descr: "Què canta el lloro i què respon la sala, de l'1 al 90: les dites del quinto de Terrassa i d'altres llocs, amb la font on les hem llegides." },
  { ruta: '/cartilles/', fitxer: 'cartilles', molla: 'Cartilles', titol: 'Cartilles del quinto per imprimir, en A4 o PDF',
    descr: "Generador gratuït de cartilles del quinto: de primera veu, de segona veu o a l'atzar, senceres o en caixes per retallar, i amb quatre estils." },
  { ruta: '/credits/', fitxer: 'credits', molla: 'Crèdits', titol: 'Crèdits, llicències i privacitat · Remena, lloro!',
    descr: 'Qui ha fet Remena, lloro!, d\'on surten les veus sintètiques, la lletra i les dites, i amb quina llicència es poden fer servir.' },
];
const P404 = { ruta: '/404.html', fitxer: '404', titol: 'Pàgina no trobada · Remena, lloro!', descr: 'Aquesta pàgina no existeix.' };

const TIPUS_HTML = Object.entries(TIPUS).map(([k, t]) => `<label class="tipus"><input type="radio" name="tipus" value="${k}"${k === 'primera' ? ' checked' : ''}><span><b>${t.nom}</b>${t.text}${t.nota ? `<small>${t.nota}</small>` : ''}</span>${exemple(k)}</label>`).join('');
const generador = omple(parcial('generador'), { tipus: TIPUS_HTML });

// Dites: cada variant una sola vegada; les picants i els insults, al desplegable.
const PICANT = new Set(dites.delicades.filter(f => f.grup !== 'drogues').map(f => f.text));
const esPicant = x => [x.cantada, x.resposta, x.text].some(t => PICANT.has(t));
const fontsDe = ids => ids.map(i => dites.fonts.find(f => f.id === i)).filter(f => f.url);
const enllac = f => `<a href="${e(f.url)}" title="${e(f.nom)}">${e(f.curt)}</a>`;
const llengua = (t, es) => es ? `<span lang="es">${e(t)}</span>` : e(t);
const dita = x => `<li><p class="parella">${x.cantada ? `<b>${llengua(x.cantada, x.idioma === 'es')}</b>` : ''}${x.resposta ? ` <span class="resposta">${llengua(x.resposta, x.respostaIdioma === 'es')}</span>` : ''}${x.text ? `<span class="resposta">${llengua(x.text, x.idioma === 'es')}</span>` : ''}</p><p class="fonts">${fontsDe(x.fonts).map(enllac).join(' ')}</p></li>`;
const llista = l => `<ul class="llista-dites">${l.map(dita).join('')}</ul>`;
const TRAMS = [[1, 9, 'Els petits, de l\'1 al 9'], [10, 19, 'Del 10 al 19'], ...[2, 3, 4, 5, 6, 7, 8].map(d => [d * 10, d * 10 + 9, `Del ${d * 10} al ${d * 10 + 9}`]), [90, 90, 'El 90']];
const numeros = TRAMS.map(([a, b, t]) => `<div data-grup>\n<h2 id="de-${a}">${t}</h2>\n` + Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => {
  const x = dites.numeros[n], netes = x.variants.filter(v => !esPicant(v)), mes = x.variants.length - netes.length;
  return `<section class="numero" id="n-${n}"><h3><span class="xifra">${n}</span> ${majuscula(x.nom)}</h3>${netes.length ? llista(netes) : ''}`
    + (!x.variants.length ? '<p>No n\'hem trobat cap: es canta el número i prou.</p>' : '')
    + (mes ? `<p class="mes-picants"><a href="#p-${n}">${netes.length ? (mes === 1 ? 'Una més, de picant' : `${mes} més, de picants`) : 'Totes són de les picants'}<span class="ocult">: el ${n}</span></a></p>` : '') + '</section>';
}).join('\n') + '\n</div>').join('\n');
const picants = Object.entries(dites.numeros).filter(([, x]) => x.variants.some(esPicant)).map(([n, x]) => `<section class="numero" id="p-${n}"><h3><span class="xifra">${n}</span> ${majuscula(x.nom)}</h3>${llista(x.variants.filter(esPicant))}</section>`).join('\n')
  + Object.entries(dites.terminacions).filter(([, l]) => l.some(esPicant)).map(([u, l]) => `<section class="numero"><h3>Acabats en ${u}</h3>${llista(l.filter(esPicant))}</section>`).join('\n');
const terminacions = Object.entries(dites.terminacions).filter(([, l]) => l.some(x => !esPicant(x))).map(([u, l]) => `<section class="numero"><h3>Acabats en ${u}</h3>${llista(l.filter(x => !esPicant(x)))}</section>`).join('\n');
const zones = [...new Set(dites.fonts.filter(f => f.url).map(f => f.zona))];
// La tria de lloro i la modalitat surten ja a l'HTML perque la portada no salti en carregar. js/lloros.js hi posa els lligams.
const tria = lloros.map(l => `<div class="lloro${l.id === 'montse' ? ' triat' : ''}" data-id="${l.id}"><button type="button" class="tria"><img alt="" width="120" height="120" src="${V}/retrats/${l.id}.svg"><b>${e(l.nom)}</b><small>${e(l.caracter)}</small></button><button type="button" class="boto escolta">Escolta</button></div>`).join('');
const modalitat = llegeix('web/index.html').match(/<template id="tplModalitat">([\s\S]*?)<\/template>/)[1].trim().replace('data-si-modalitat="valles"', '$& hidden').replace('value="terrassa"', '$& checked');
const DADES = {
  index: { generador, tria, modalitat }, 'com-es-juga': {}, 404: {},
  dites: { numeros, terminacions, picants, salts: TRAMS.map(([a, b]) => `<a href="#de-${a}">${a === b ? a : `${a}-${b}`}</a>`).join(' ') },
  cartilles: { generador,
    tipusText: `<div class="tipus-text">${Object.entries(TIPUS).map(([k, t]) => `<section><h3>${t.nom}</h3>${exemple(k)}<p>${t.text}</p>${t.nota ? `<p>${t.nota}</p>` : ''}</section>`).join('')}</div>` },
  credits: { ofl: V + '/fonts/OFL.txt', fonts: zones.map(z => `<h3>${z}</h3>\n<ul>${dites.fonts.filter(f => f.url && f.zona === z).map(f => `<li><a href="${e(f.url)}">${e(f.nom)}</a>${f.any && !f.nom.includes(f.any) ? `, ${f.any}` : ''}</li>`).join('')}</ul>`).join('\n') },
};

const jsonld = p => {
  const l = [];
  if (p.ruta === '/') l.push({ '@type': 'WebApplication', name: NOM, url: ARREL + '/', description: p.descr, inLanguage: 'ca', applicationCategory: 'GameApplication', operatingSystem: 'Qualsevol amb navegador', browserRequirements: 'Cal JavaScript', isAccessibleForFree: true });
  else l.push({ '@type': 'BreadcrumbList', itemListElement: [PAGINES[0], p].map((q, i) => ({ '@type': 'ListItem', position: i + 1, name: q.molla, item: ARREL + q.ruta })) });
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': l }).replace(/</g, '\\u003c')}</script>`;
};
const PRE = { index: JS.filter(f => !f.startsWith('pagina-')), cartilles: ['pagina-cartilles', 'generador', 'cartilles', 'dibuixos', 'lloc', 'desat'], dites: ['pagina-dites', 'cerca'] };
const ENTRADA = { index: 'app', cartilles: 'pagina-cartilles', dites: 'pagina-dites' };

function cap(p) {
  const u = ARREL + p.ruta, m = PRE[p.fitxer] ?? [];
  return `<!DOCTYPE html>
<html lang="ca">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(p.titol)}</title>
<meta name="description" content="${e(p.descr)}">
${p === P404 ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${u}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NOM}">
<meta property="og:locale" content="ca_ES">
<meta property="og:title" content="${e(p.titol)}">
<meta property="og:description" content="${e(p.descr)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${ARREL}/social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Remena, lloro! El lloro del quinto de Terrassa, amb la garrafa de vímet i sis lloros dibuixats">
<meta name="twitter:card" content="summary_large_image">
${jsonld(p)}`}
<meta name="theme-color" content="#0b2c23">
<link rel="manifest" href="/app.webmanifest">
<link rel="icon" href="/icona.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icona-180.png">
<link rel="preload" href="${V}/fonts/alfa-slab-one.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${V}/css/estil.css">
${ENTRADA[p.fitxer] ? `<script type="module" src="${V}/js/${ENTRADA[p.fitxer]}.js"></script>\n` : ''}${m.map(f => `<link rel="modulepreload" href="${V}/js/${f}.js">\n`).join('')}${p.fitxer === 'index' ? ['dites', 'lloros', 'audios'].map(f => `<link rel="preload" href="${V}/data/${f}.json" as="fetch" crossorigin>\n`).join('') : ''}</head>
`;
}
const peu = p => parcial('peu').replace(`<a href="${p.ruta}">`, `<a href="${p.ruta}" aria-current="page">`);
function pagina(p) {
  const cos = omple(llegeix(`web/${p.fitxer}.html`), { ...DADES[p.fitxer], peu: peu(p) });
  if (p.fitxer === 'index') return cap(p) + cos.trim() + '\n</html>\n';
  return cap(p) + `<body class="web">
<a class="salta" href="#contingut">Salta al contingut</a>
<header class="capcalera"><a class="marca" href="/">${NOM}</a>${p === P404 ? '' : `<nav class="molles" aria-label="On sou"><ol><li><a href="/">Inici</a></li><li aria-current="page">${p.molla}</li></ol></nav>`}</header>
<main id="contingut" class="pagina text">
${cos.trim()}
</main>
${peu(p).trim()}
${p.fitxer === 'cartilles' ? '<div id="impressio" aria-hidden="true"></div>\n' : ''}</body>
</html>
`;
}

// --- escriu ---

rmSync(D, { recursive: true, force: true });
const escriu = (f, c) => { const p = join(D, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c); };
for (const [k, v] of fixos) escriu(V.slice(1) + '/' + k, v);
for (const p of PAGINES) escriu(p.ruta.slice(1) + 'index.html', pagina(p));
escriu('404.html', pagina(P404));
escriu('app.webmanifest', llegeix('web/app.webmanifest'));
for (const f of ['icona.svg', 'icona-180.png', 'icona-512.png', 'social.png']) escriu(f, readFileSync(join(R, 'web/icones', f)));
escriu('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${ARREL}/sitemap.xml\n`);
escriu('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGINES.map(p => `  <url><loc>${ARREL}${p.ruta}</loc></url>`).join('\n')}\n</urlset>\n`);
const closca = [...PAGINES.map(p => p.ruta), '/404.html', '/app.webmanifest', '/icona.svg', '/icona-180.png', '/icona-512.png', ...[...fixos.keys()].filter(k => !k.endsWith('.txt')).map(k => `${V}/${k}`)];
// l'empremta de la closca tambe compta les pagines: si nomes canvia un text, el service worker se n'adona
const hc = createHash('sha256').update(EMPREMTA); for (const p of [...PAGINES, P404]) hc.update(pagina(p));
const marca = 'const { EMPREMTA, FITXERS, LLISTA, VERSIONS } = {};', sw = llegeix('sw.js');
if (!sw.includes(marca)) throw new Error('sw.js: falta la marca');
escriu('sw.js', sw.replace(/const \{ EMPREMTA.*\n/, () => `const EMPREMTA = '${hc.digest('hex').slice(0, 12)}', LLISTA = '${V}/data/audios.json';\nconst VERSIONS = ${JSON.stringify(manifest.versions)};\nconst FITXERS = ${JSON.stringify(closca)};\n`));
for (const k of manifest.audios) {
  const p = join(D, 'audio', manifest.versions[grup(k)], k + '.mp3'); mkdirSync(dirname(p), { recursive: true });
  copyFileSync(join(R, 'audio', k + '.mp3'), p, constants.COPYFILE_FICLONE);
}
console.log(`${D}: ${PAGINES.length} pagines, ${manifest.audios.length} audios, empremta ${EMPREMTA}`);
