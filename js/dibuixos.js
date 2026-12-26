// Dibuixos i marcs de les cartilles impreses. Tot es SVG propi. Cada motiu cap, centrat i amb el trac inclos, dins de 20x20.
// Poca tinta: contorn fosc i farcits clars o petits. Han d'entendre's tambe en gris: mana el contorn.

const T = '#1d1a16';                                           // tinta
const V = '#1f7a45', VC = '#8fcf9f', R = '#c8281c', G = '#f2b632', B = '#2f77b8', F = '#8a5526', FC = '#e2b982';
const l = (g = .9) => `stroke="${T}" stroke-width="${g}" stroke-linejoin="round" stroke-linecap="round"`;

const fulla = a => `<g transform="rotate(${a})"><path d="M0 .5Q-3.4 .6-3.8-1.6-2.2-2.2-2.1-3.6-3.8-3.8-4.2-5.8-2.4-6-2-7.4-1.4-9.4 0-11 1.4-9.4 2-7.4 2.4-6 4.2-5.8 3.8-3.8 2.1-3.6 2.2-2.2 3.8-1.6 3.4 .6 0 .5z" fill="${VC}" ${l()}/><path d="M0-.5v-8M0-3.4l1.5-1M0-3.4l-1.5-1" fill="none" ${l(.6)}/></g>`;
const DIBUIX = {
  grevol: `<g transform="translate(0 2.5) scale(.8)">${fulla(-68)}${fulla(68)}${fulla(0)}<g fill="${R}" ${l(.8)}><circle cx="-2.3" cy="1.6" r="2.4"/><circle cx="2.3" cy="1.6" r="2.4"/><circle cx="0" cy="-1.8" r="2.4"/></g></g>`,
  estrella: `<path d="M0-9l2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L0 3.6l-5.4 3 1.2-6.1-4.5-4.2 6.1-.7z" fill="${G}" ${l()}/>`,
  bola: `<g ${l()}><path d="M0-9.5q-2 0-1.5 2h3q.5-2-1.5-2" fill="none"/><path d="M-1.8-7.5h3.6v2h-3.6z" fill="${G}"/><circle cy="1.5" r="7" fill="#fff"/><path d="M-6.6-.7h13.2a7 7 0 0 1 0 4.4h-13.2a7 7 0 0 1 0-4.4z" fill="${R}"/></g>`,
  tio: `<g ${l()}><path d="M-5 5.5l-1.5 4M4 5.5l1.5 4" fill="none" stroke-width="1.6"/><rect x="-10" y="-3.5" width="19" height="10" rx="4.5" fill="${FC}"/><ellipse cx="-6" cy="1.5" rx="4" ry="5" fill="#fff6e4"/><path d="M0 0h5M1.5 3.5h5" fill="none" stroke-width=".7"/><path d="M-10.3-2.6q.3-6 4.6-6.7 5 .1 6 3-1.7-.2-2.6 1l.8 2.7z" fill="${R}"/><path d="M-10.5-2.5l9 .2" fill="none" stroke="${T}" stroke-width="2"/><circle cx="-7.6" cy="1" r=".75" fill="${T}" stroke="none"/><circle cx="-4.4" cy="1" r=".75" fill="${T}" stroke="none"/><path d="M-7.7 3.4q1.7 1.7 3.4 0" fill="none" stroke-width=".8"/></g>`,
  garrafa: `<g ${l()}><path d="M-2-9.5h4v5q0 1 2 1.8h-8q2-.8 2-1.8z" fill="${VC}"/><path d="M-6.5-.5q-4-1-3 2.5 1 2 3 1.5M6.5-.5q4-1 3 2.5-1 2-3 1.5" fill="none" stroke="${F}" stroke-width="1.4"/><path d="M-4-2.7h8Q8 0 7.5 4.5 7 9.5 0 9.5T-7.5 4.5Q-8 0-4-2.7z" fill="${FC}"/><path d="M-7 .8q7 2 14 0M-7.5 4q7.5 2 15 0M-6.3 7.2q6.3 1.7 12.6 0" fill="none" stroke-width=".7"/><path d="M-3.5-2.5q-2 6-.5 11.8M0-2.5v12M3.5-2.5q2 6 .5 11.8" fill="none" stroke-width=".5"/></g>`,
  guixes: `<g fill="#fbe3a4" ${l(.8)}><path d="M-6.5-1.5q3.5-2.5 5.5.5 1.3 3.5-2 5-3.8.8-4.8-2-.2-2.3 1.3-3.5z"/><path d="M2-7q3.5-1.5 5 1.5.7 3.5-2.5 4.5-3.7.2-4-2.5-.2-2.3 1.5-3.5z"/><path d="M3 3q3.5-1.5 5 1.3.7 3.3-2.5 4.2-3.5.2-3.9-2.3Q1.5 4 3 3z"/></g><path d="M-5 1.2h1.6M3.3-4h1.6M4.3 5.8h1.6" fill="none" ${l(.7)}/>`,
  fitxa: `<g ${l()}><circle r="8" fill="#fbecc9"/><circle r="6.3" fill="none" stroke="${R}" stroke-width=".8"/><path d="M0-3.9L3.9 0 0 3.9-3.9 0z" fill="${G}"/></g>`,
  lloro: `<g ${l()}><path d="M1 4.5l4.5 5.2-5.5-1.5z" fill="${B}"/><path d="M-3-8.5q5.5-2 7 3 .8 3-.2 6.5-1.3 5-5.3 5.5-5-.5-4.8-7 0-6 3.3-8z" fill="${VC}"/><path d="M3.7-3q1.8 5.5-2.7 9-2.5-4.5.5-8.5z" fill="${V}"/><path d="M-4.8-6.8q-4 .3-3.7 4.6 1.7-1.6 3.6-1.3z" fill="${G}"/><circle cx="-1.9" cy="-5.4" r="1.7" fill="#fff"/><circle cx="-2.1" cy="-5.4" r=".7" fill="${T}" stroke="none"/><path d="M-2.5 6.7v1.8M.2 6.7v1.8" fill="none"/><path d="M-9 4.7l3.3-3.5" fill="none" stroke-width="1.7"/><circle cx="-5.3" cy=".6" r="1.9" fill="#fff"/></g>`,
  serpentina: `<g transform="scale(.82) translate(-.3 -.3)"><path d="M-1-9c7 1 7 4 1 5s-6 4 0 5 6 4 0 5-5 2-4 3.5" fill="none" stroke="${T}" stroke-width="3.6" stroke-linecap="round"/><path d="M-1-9c7 1 7 4 1 5s-6 4 0 5 6 4 0 5-5 2-4 3.5" fill="none" stroke="${R}" stroke-width="2" stroke-linecap="round"/><g ${l(.6)}><circle cx="-6.5" cy="-5" r="1.6" fill="${G}"/><circle cx="7" cy="3" r="1.5" fill="#fff"/><path d="M5.5-8l3.4 1-2.6 2.4z" fill="${B}"/><path d="M-8.5 2l2.4-1 1 2.4-2.4 1z" fill="${VC}"/><path d="M5 7.5l2.5-.5.3 2.300-2.300.3z" fill="${G}"/></g></g>`,
  barret: `<g ${l()}><path d="M0-7L6.5 7.5q-6.5 2.5-13 0z" fill="${G}"/><path d="M-1.7-3l4.6 2.4M-3.6 1.3l8.6 4.3" fill="none" stroke="${R}" stroke-width="1.7"/><circle cy="-7.5" r="2.2" fill="${R}"/></g>`,
  globus: `<g ${l()}><path d="M-3.5 3q-2 2 0 4t0 3M3.7 1.5q2 2 0 4.5t0 3" fill="none" stroke-width=".7"/><ellipse cx="3.8" cy="-3.8" rx="4.3" ry="5.2" fill="#cfe3f5"/><ellipse cx="-3.5" cy="-2.5" rx="4.5" ry="5.5" fill="#f8c3bb"/><path d="M-5.7-4.7q.6-1.5 1.9-1.7" fill="none" stroke-width=".7"/></g>`,
};
export const dibuix = (nom, x, y, mida, gir = 0) => `<g class="adorn" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${gir}) scale(${(mida / 20).toFixed(3)})">${DIBUIX[nom]}</g>`;

// `dalt`: dos dibuixos a l'esquerra del titol i un a la dreta; a la punta dreta hi va la xapa amb el numero de la cartilla.
// L'ordre es el de la pantalla i el primer es el de per defecte. Cap dibuix no porta cap numero: es confondria amb el de la cartilla.
export const ESTILS = {
  quinto: { nom: 'Quinto', text: 'Garrafa de vímet, guixes, fitxes i el lloro.', marc: F, dalt: ['garrafa', 'guixes', 'lloro'], baix: ['guixes', 'fitxa', 'guixes', 'lloro'] },
  nadal: { nom: 'Nadal', text: 'Grèvol, estrelles, boles i el tió.', marc: V, dalt: ['grevol', 'bola', 'estrella'], baix: ['tio', 'estrella', 'bola', 'tio'] },
  festa: { nom: 'Festa', text: 'Garlandes i confeti, per a tot l\'any.', marc: B, dalt: ['barret', 'serpentina', 'globus'], baix: ['serpentina', 'globus', 'barret', 'globus'] },
  net: { nom: 'Blanc i negre', text: 'Net i amb la mínima tinta.', marc: T, dalt: [], baix: [] },
};

/** La xapa del numero, centrada a (x, y) i de w x h amb el trac inclos: rodona si w = h, i si no, allargada. Retorna {forma, cy}: `cy` es el mig del forat blanc. */
export function xapa(estil, x, y, w, h) {
  const g = Math.max(.35, h * .045), f = v => v.toFixed(2), forma = (dw, dh, cy, mes) => `<rect x="${f(-dw / 2)}" y="${f(cy - dh / 2)}" width="${f(dw)}" height="${f(dh)}" rx="${f(dh / 2)}" ${mes}/>`;
  let s, cy = 0;
  if (estil === 'nadal') {                      // bola: anella, tap i dues franges vermelles
    const tap = h * (w > h ? .09 : .13), bh = h - tap - g, bw = w - g, r = bh / 2, t = r * (w > h ? .8 : .64), k = bw / 2 - r + Math.sqrt(r * r - t * t); cy = h / 2 - g / 2 - r;
    s = `<rect x="${f(-h * .13)}" y="${f(-h / 2 + g / 2)}" width="${f(h * .26)}" height="${f(tap + g)}" fill="${G}" ${l(f(g))}/>` + forma(bw, bh, cy, `fill="${R}" ${l(f(g))}`)
      + `<path d="M${f(-k)} ${f(cy - t)}H${f(k)}A${f(r)} ${f(r)} 0 0 1 ${f(k)} ${f(cy + t)}H${f(-k)}A${f(r)} ${f(r)} 0 0 1 ${f(-k)} ${f(cy - t)}z" fill="#fff" ${l(f(g * .8))}/>`;
  } else if (estil === 'festa') {               // xapa amb bombetes de colors al voltant
    const b = h * .085, H = h - 2 * b - g, W = w - 2 * b - g, r = H / 2, recte = W - H, tot = 2 * recte + 2 * Math.PI * r, n = Math.round(tot / (b * 2.3) / 4) * 4;
    s = '';
    for (let i = 0; i < n; i++) {
      let d = i / n * tot, p;
      if (d < recte) p = [d - recte / 2, -r];
      else if ((d -= recte) < Math.PI * r) p = [recte / 2 + r * Math.sin(d / r), -r * Math.cos(d / r)];
      else if ((d -= Math.PI * r) < recte) p = [recte / 2 - d, r];
      else { d -= recte; p = [-recte / 2 - r * Math.sin(d / r), r * Math.cos(d / r)]; }
      s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(b)}" fill="${[R, G, B, VC][i % 4]}" ${l(f(g * .6))}/>`;
    }
    s += forma(W, H, 0, `fill="#fff" ${l(f(g))}`);
  } else s = forma(w - g, h - g, 0, `fill="#fbecc9" ${l(f(g))}`) + forma(w - h * .16, h * .84, 0, `fill="none" stroke="${R}" stroke-width="${f(g * .8)}"`);     // fitxa
  return { forma: `<g class="adorn" transform="translate(${f(x)} ${f(y)})">${s}</g>`, cy: y + cy };
}

const recta = (x, y, w, h, r, g, c, mes = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${c}" stroke-width="${g}" ${mes}/>`;

/** Marc de gruix `m` (mm) a la vora de dins del rectangle. No envaeix mai l'interior. */
export function marc(estil, x, y, w, h, m) {
  const r = m * 1.5;
  if (estil === 'net') return recta(x + .4, y + .4, w - .8, h - .8, r, .8, T);
  const c = ESTILS[estil].marc;
  let s = recta(x + .3, y + .3, w - .6, h - .6, r, .6, T) + recta(x + m, y + m, w - 2 * m, h - 2 * m, r * .5, .35, T);
  const mig = (d, g, col, mes = '') => recta(x + m / 2 + .15 + d, y + m / 2 + .15 + d, w - m - .3 - 2 * d, h - m - .3 - 2 * d, r * .7, g, col, mes);
  const g = m * .38;
  if (estil === 'nadal') s += mig(0, g, R, `stroke-dasharray="${g * 2.5} ${g * 2.5}"`) + mig(0, g, c, `stroke-dasharray="${g * .8} ${g * 4.2}" stroke-dashoffset="${-g * 3.3}"`);
  if (estil === 'quinto') s += mig(0, g, FC) + mig(0, g, F, `stroke-dasharray="${g * .7} ${g * 1.4}"`);
  if (estil === 'festa') [R, G, B, V].forEach((q, i) => { s += mig(0, g, q, `stroke-dasharray="0 ${g * 7.2}" stroke-dashoffset="${-g * 1.8 * i}" stroke-linecap="round"`); });
  return s;
}

/** Garlanda de banderoles entre dos punts, per a la capcalera de Festa. */
export function garlanda(x1, x2, y, h) {
  const n = Math.max(3, Math.round((x2 - x1) / (h * 1.15))), p = (x2 - x1) / n, C = [R, '#fff', G, B, '#fff', V];
  const cau = t => y + 4 * h * .35 * t * (1 - t);
  let s = `<g class="adorn"><path d="M${x1} ${y}Q${(x1 + x2) / 2} ${y + h * .7} ${x2} ${y}" fill="none" stroke="${T}" stroke-width=".3"/>`;
  for (let i = 0; i < n; i++) {
    const a = x1 + p * (i + .12), b = x1 + p * (i + .88), ya = cau((i + .12) / n), yb = cau((i + .88) / n);
    s += `<path d="M${a.toFixed(2)} ${ya.toFixed(2)}L${b.toFixed(2)} ${yb.toFixed(2)} ${((a + b) / 2).toFixed(2)} ${((ya + yb) / 2 + h * .62).toFixed(2)}z" fill="${C[i % C.length]}" stroke="${T}" stroke-width=".25" stroke-linejoin="round"/>`;
  }
  return s + '</g>';
}
