import { DOMINI } from './lloc.js';
import { dibuix, marc, garlanda, xapa, ESTILS } from './dibuixos.js';

// Generador de cartilles: 90 numeros, un cop cadascun, en 6 caixes de 3 files x 5 columnes.
// Com al cartro de debo: 10 columnes de 9 numeros que baixen per tres caixes; cinc a cada costat.
// Una caixa es una llista de 5 columnes i cada columna son 3 numeros de dalt a baix.

export const TIPUS = {
  primera: {
    nom: 'Primera veu',
    text: 'Cada columna té números que comencen igual: 21, 24, 28. Sentiu «vint-i…» i ja sabeu on heu de mirar.',
    nota: 'De les 30 columnes, 27 són pures. Les altres 3 són els pelats (10, 20, 30…), que van junts i per això barregen desenes.',
    exemple: [[22, 25, 27], [61, 68, 64], [10, 70, 40], [3, 7, 1], [84, 89, 82]], caps: ['20', '60', 'pelats', 'petits', '80'],
  },
  segona: {
    nom: 'Segona veu (culeres)',
    text: 'Cada columna té números que acaben igual: 7, 37, 87. Mireu on toca quan sentiu el final del número.',
    nota: 'Quadra exactament: 30 columnes de tres.',
    exemple: [[55, 35, 45], [7, 37, 87], [20, 90, 60], [12, 72, 2], [48, 8, 28]], caps: ['5', '7', '0', '2', '8'],
  },
  aleatoria: {
    nom: 'Aleatòria',
    text: 'Els números van on volen, sense cap ordre. La més difícil de seguir.',
    nota: '',
    exemple: [[71, 6, 38], [15, 90, 52], [44, 29, 83], [8, 67, 11], [33, 56, 20]], caps: null,
  },
};

const tots = Array.from({ length: 90 }, (_, i) => i + 1);

function barreja(a, atzar) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(atzar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// A quina columna del cartro va cada numero: 10 grups de 9. A la primera veu, el grup 9 son els pelats.
export const GRUP = {
  primera: n => n % 10 ? Math.floor(n / 10) : 9,
  segona: n => n % 10,
};
const CAP = { primera: g => g === 9 ? 'pelats' : g ? String(g * 10) : 'petits', segona: g => String(g) };

function fesUna(tipus, atzar) {
  const tria = GRUP[tipus], l = barreja([...tots], atzar);
  const columnes = Array.from({ length: 10 }, (_, g) => tria ? l.filter(n => tria(n) === g) : l.slice(g * 9, g * 9 + 9));
  barreja(columnes, atzar);
  // caixes: 0 i 1 a dalt, 2 i 3 al mig, 4 i 5 a baix
  return Array.from({ length: 6 }, (_, k) => columnes.slice(k % 2 * 5, k % 2 * 5 + 5).map(c => c.slice((k >> 1) * 3, (k >> 1) * 3 + 3)));
}

const asc = (a, b) => a - b;
/** Dues cartilles son iguals si tenen les mateixes caixes, encara que vagin en un altre ordre. */
export const signatura = c => c.map(x => x.flat().sort(asc).join()).sort().join('|');

export function fesCartilles(tipus, quantes, atzar = atzarCripto) {
  const vistes = new Set(), l = [];
  while (l.length < quantes) {
    const c = fesUna(tipus, atzar), s = signatura(c);
    if (!vistes.has(s)) { vistes.add(s); l.push(c); }
  }
  return l;
}
function atzarCripto() { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] / 2 ** 32; }


// --- dibuix: cada full A4 es un sol SVG en mil.limetres. Aixi res no es parteix entre pagines, les
// linies son tracos (no vores de taula, que en imprimir desapareixien) i els colors surten sense
// activar els grafics de fons.

export const WEB = DOMINI;
export const FULL = { w: 190, h: 270 };      // un A4 amb marges de 10 mm, comptant que WebKit amplia un 2 % en imprimir
const T = '#000', LLETRA = "'Helvetica Neue', Arial, 'Liberation Sans', sans-serif", CARTELL = "'Alfa Slab One', Rockwell, Georgia, serif";
const PT = 25.4 / 72;

export const FORMATS = {
  sencera: { nom: 'Cartilla sencera', text: '6 caixes amb els 90 números: cada bola us toca en alguna.', perFull: { 1: '1 (gran)', 2: '2' } },
  retallar: { nom: 'Caixes per retallar', text: 'Cada caixa va sola: es juga amb 15 números i la partida dura més.', perFull: { 6: '6 caixes', 12: '12 caixes' } },
};

export const nomCaps = (tipus, caixa) => GRUP[tipus] ? caixa.map(q => CAP[tipus](GRUP[tipus](q[0]))) : null;

const text = (t, x, y, mida, { fam = LLETRA, pes = 700, on = 'middle', mes = '' } = {}) =>
  `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family="${fam}" font-size="${mida.toFixed(2)}" font-weight="${pes}" text-anchor="${on}" fill="${T}" ${mes}>${t}</text>`;

/** Una caixa de 5 x 3: marc, linies interiors i numeros. Cada linia es dibuixa una sola vegada. */
function graella(columnes, x, y, w, h) {
  const cw = w / 5, ch = h / 3, m = Math.min(cw * .7, ch * .8), g = Math.max(.3, m * .035);
  let d = '';
  for (let i = 1; i < 5; i++) d += `M${(x + cw * i).toFixed(2)} ${y.toFixed(2)}v${h.toFixed(2)}`;
  for (let i = 1; i < 3; i++) d += `M${x.toFixed(2)} ${(y + ch * i).toFixed(2)}h${w.toFixed(2)}`;
  let s = `<g class="caixa" data-caixa="${[x, y, w, h].map(v => v.toFixed(3))}"><path d="${d}" fill="none" stroke="${T}" stroke-width="${g.toFixed(2)}"/>`
    + `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="${T}" stroke-width="${(g * 2.2).toFixed(2)}"/>`;
  columnes.forEach((c, i) => c.forEach((n, f) => { s += text(n, x + cw * (i + .5), y + ch * (f + .5) + m * .36, m); }));
  return s + '</g>';
}

const capcalera = (caps, x, y, w, h) => caps ? caps.map((c, i) => text(c, x + w / 5 * (i + .5), y + h * .78, Math.min(h * .92, w / 5 * .27), { pes: 600 })).join('') : '';

/** La xapa amb el numero de la cartilla. L'amplada del text es la de l'Helvetica Neue negreta: 0,56 per xifra i 0,33 el guio. */
function numero(estil, num, x, y, w, h, mida) {
  const { forma, cy } = xapa(estil, x, y, w, h);
  return forma + text(num, x, cy + mida * .36, mida, { mes: 'class="num"' });
}
const ETIQUETA = 'Cartilla';            // sempre al costat del numero: que no sembli una bola del joc

const nomTipus = tipus => TIPUS[tipus].nom.replace(/ \(.*/, '');

/** Cartilla sencera dins de w x h. */
function dibuixaSencera(caixes, num, tipus, estil, x, y, w, h) {
  const gran = h > 200, net = estil === 'net', m = net ? 1.2 : gran ? 4 : 3, E = ESTILS[estil];
  const alt = net ? (gran ? 13 : 8.5) : gran ? 27 : 14, peu = net ? (gran ? 7 : 5.5) : gran ? 15 : 9.5, cap = GRUP[tipus] ? (gran ? 5.5 : 3.8) : gran ? 1.5 : 1;
  const px = x + m + (gran ? 3 : 2.5), pw = w - 2 * (m + (gran ? 3 : 2.5)), sep = gran ? 5 : 4, sv = gran ? 4 : 2.2;
  let s = marc(estil, x, y, w, h, m);
  const yt = y + m, tit = gran ? 9 : 6, dib = Math.min(alt - 1.5, gran ? 24 : 13);
  if (net) {
    s += text('Remena, lloro!', px, yt + alt * .72, tit, { fam: CARTELL, pes: 400, on: 'start' }) + text(nomTipus(tipus), x + w / 2 + 12, yt + alt * .7, tit * .55, { pes: 500 })
      + text(`${ETIQUETA} <tspan class="num">${num}</tspan>`, px + pw, yt + alt * .7, tit * .65, { on: 'end' });
  } else {
    const [a, b, c] = E.dalt, dy = yt + alt / 2 + .3, fora = dib / 2 + 1.5, llarg = String(num).length > 2;
    const D = gran ? 19.5 : 12.4, nx = x + w - m - 1.8 - D / 2, ny = gran ? yt + 1.2 + D / 2 : dy, et = gran ? 4.2 : 3.4;      // gran: l'etiqueta va a sota; si no, al costat
    s += dibuix(a, x + m + fora, dy, dib) + dibuix(b, x + m + fora + dib * .98, dy + dib * .06, dib * .78)
      + dibuix(c, gran ? nx - D / 2 - 2 - dib * .39 : nx - D / 2 - 14.6 - dib * .39, dy + dib * .06, dib * .78)
      + numero(estil, num, nx, ny, D, D, D * (llarg ? .4 : .5) * (estil === 'quinto' ? 1 : .92))
      + (gran ? text(ETIQUETA, nx, ny + D / 2 + et * .98, et) : text(ETIQUETA, nx - D / 2 - 1.2, dy + et * .36, et, { on: 'end' }));
    if (estil === 'festa' && gran) s += garlanda(x + w * .27, x + w * .73, yt + 1.6, 5.5);
    const o = estil === 'festa' && gran ? 3 : 0;
    s += text('Remena, lloro!', x + w / 2, yt + alt * .5 + o, tit * (gran ? 1.05 : 1), { fam: CARTELL, pes: 400 })
      + text(nomTipus(tipus), x + w / 2, yt + alt * .82 + o * .7, tit * .56);
  }
  const y0 = yt + alt, yb = y + h - m - peu, cw = (pw - sep) / 2, ch = (yb - y0 - cap - 2 * sv) / 3;
  caixes.forEach((c, i) => {
    const cx = px + (i % 2) * (cw + sep), cy = y0 + cap + (i >> 1) * (ch + sv);
    if (i < 2) s += capcalera(nomCaps(tipus, c), cx, y0, cw, cap);
    s += graella(c, cx, cy, cw, ch);
  });
  const yp = y + h - m - peu / 2;
  s += text(WEB, x + w / 2, yp + (gran ? 1.5 : 1.2), (gran ? 11 : 9) * PT, { pes: 600, mes: 'class="web"' });
  if (!net) {
    const [a, b, c, d] = E.baix, q = peu - 2, v = x + m + q / 2 + 2;
    s += dibuix(a, v, yp, q) + dibuix(b, v + q * 1.15, yp, q * .8) + dibuix(c, 2 * x + w - v - q * 1.15, yp, q * .8) + dibuix(d, 2 * x + w - v, yp, q);
  }
  return s;
}

/** Una caixa independent: tot el que la identifica va dins del seu marc. */
function dibuixaCaixa(c, id, tipus, estil, x, y, w, h) {
  const net = estil === 'net', E = ESTILS[estil], gran = w > 75, m = net ? .9 : gran ? 2.6 : 2.1;
  const alt = net ? (gran ? 9 : 7) : gran ? 14 : 10.5, peu = gran ? 7 : 5.5, cap = GRUP[tipus] ? (gran ? 4 : 3.2) : 1, px = x + m + 1.6, pw = w - 2 * (m + 1.6);
  let s = marc(estil, x, y, w, h, m);
  const yt = y + m, dib = alt - 2, tit = gran ? 5.6 : 3.9;
  if (net) s += text('Remena, lloro!', px, yt + alt * .7, tit, { fam: CARTELL, pes: 400, on: 'start' })
    + text(`<tspan font-size="${(tit * .52).toFixed(2)}">${ETIQUETA}</tspan> <tspan class="num">${id}</tspan>`, px + pw, yt + alt * .7, tit * .95, { on: 'end' });
  else {
    const mida = tit * .96, H = gran ? 9.2 : 6.7, W = mida * 2.6 + H * (gran ? .62 : .72), nx = x + w - m - 1 - W / 2, et = gran ? 2.9 : 2.2, tx = (x + m + 1 + dib + nx - W / 2) / 2;     // hi cap 100-6
    s += dibuix(E.dalt[0], x + m + dib / 2 + 1, yt + alt / 2, dib) + numero(estil, id, nx, yt + .8 + H / 2, W, H, mida) + text(ETIQUETA, nx, yt + .8 + H + et * .95, et)
      + text('Remena, lloro!', tx, yt + alt * .5, tit * .92, { fam: CARTELL, pes: 400 }) + text(nomTipus(tipus), tx, yt + alt * .84, tit * .62);
  }
  const y0 = yt + alt, yb = y + h - m - peu;
  s += capcalera(nomCaps(tipus, c), px, y0, pw, cap) + graella(c, px, y0 + cap, pw, yb - y0 - cap);
  const yp = y + h - m - peu / 2;
  s += text(WEB, x + w / 2, yp + 1.05, (gran ? 9 : 8.2) * PT, { pes: 600, mes: 'class="web"' });
  if (!net) s += dibuix(E.baix[0], x + m + peu * .5 + .6, yp, peu - 2) + dibuix(E.baix[3], x + w - m - peu * .5 - .6, yp, peu - 2);
  return s;
}

const tisores = (x, y, gir) => `<g transform="translate(${x} ${y}) rotate(${gir})" fill="none" stroke="#555" stroke-width=".3"><circle cx="-1.6" cy="-.9" r=".7"/><circle cx="-1.6" cy=".9" r=".7"/><path d="M-1-.6L2 .9M-1 .6L2-.9"/></g>`;

const obre = `<svg class="a4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FULL.w} ${FULL.h}" role="img"`;

/** Tots els fulls: una llista de textos SVG. */
export function fulls(cartilles, { tipus, format, perFull, estil }, nomes = Infinity) {
  const out = [], { w, h } = FULL;
  if (format === 'sencera') {
    const ah = perFull === 1 ? h : (h - 6) / 2;
    for (let i = 0; i < cartilles.length && out.length < nomes; i += perFull) {
      out.push(`${obre} aria-label="Full ${out.length + 1}">` + cartilles.slice(i, i + perFull).map((c, k) => dibuixaSencera(c, i + k + 1, tipus, estil, 0, k * (ah + 6), w, ah)).join('') + '</svg>');
    }
    return out;
  }
  const cols = perFull === 6 ? 2 : 3, files = perFull / cols, g = 6;         // 3 mm de marge a cada banda del tall
  const cw = (w - g * (cols - 1)) / cols, ch = (h - g * (files - 1)) / files;
  const totes = cartilles.flatMap((c, i) => c.map((x, k) => [x, `${i + 1}-${k + 1}`]));
  let guies = '';
  for (let i = 1; i < cols; i++) guies += `<path d="M${i * (cw + g) - 3} 0V${h}"/>`;
  for (let i = 1; i < files; i++) guies += `<path d="M0 ${i * (ch + g) - 3}H${w}"/>`;
  guies = `<g fill="none" stroke="#555" stroke-width=".25" stroke-dasharray="2 1.6">${guies}</g>` + tisores(cw + 3, 2.2, 90) + tisores(2.2, ch + 3, 0);
  for (let i = 0; i < totes.length && out.length < nomes; i += perFull) {
    out.push(`${obre} aria-label="Full ${out.length + 1}">` + guies + totes.slice(i, i + perFull).map(([c, id], k) => dibuixaCaixa(c, id, tipus, estil, (k % cols) * (cw + g), Math.floor(k / cols) * (ch + g), cw, ch)).join('') + '</svg>');
  }
  return out;
}
export const quantsFulls = (n, { format, perFull }) => Math.ceil(format === 'sencera' ? n / perFull : n * 6 / perFull);

/** Exemple petit d'un tipus, per a la tria. */
export const exemple = tipus => { const t = TIPUS[tipus]; return `<svg class="exemple" viewBox="-1 -5 62 42" aria-hidden="true">${capcalera(t.caps, 0, -4.6, 60, 4.2)}${graella(t.exemple, 0, 0, 60, 36)}</svg>`; };
