// Pantalla de cartilles: la mateixa a l'app (#cartilles) i a la pagina /cartilles/. L'HTML fix es a web/parcials/generador.html.
import * as C from './cartilles.js';
import { ESTILS } from './dibuixos.js';

const $ = s => document.querySelector(s);

/** `tria`: la recordada, ja validada (`cartillesBones`). `desa(tria)`: per recordar-la. Retorna {pinta}. */
export function muntaGenerador({ tria, desa }) {
  let cartilles = null;
  const opcions = (mes = {}) => ({ tipus: tria.tipus, format: tria.format, perFull: tria.perFull[tria.format], estil: tria.estil, ...mes });
  // Tot el que va a innerHTML surt de les taules de cartilles.js i dibuixos.js: de la tria nomes se'n comparen valors.
  const radio = (nom, valor, dins, classe = '') => `<label class="${classe}"><input type="radio" name="${nom}" value="${valor}" ${String(opcions()[nom]) === String(valor) ? 'checked' : ''}>${dins}</label>`;

  /** Refa miniatures, vista previa i recompte. `noves`: cal tornar a sortejar. */
  function pinta(noves = false) {
    if (noves || !cartilles) cartilles = C.fesCartilles(tria.tipus, tria.n);
    const mini = mes => C.fulls(cartilles.slice(0, 2), opcions(mes), 1)[0].replace('role="img"', 'aria-hidden="true"');
    $('#formatCartilla').innerHTML = Object.entries(C.FORMATS).map(([k, f]) => radio('format', k, `${mini({ format: k, perFull: tria.perFull[k] })}<span><b>${f.nom}</b>${f.text}</span>`, 'opcio')).join('');
    $('#perFullCartilla').innerHTML = Object.entries(C.FORMATS[tria.format].perFull).map(([k, t]) => radio('perFull', k, `<span>${t}</span>`)).join('');
    // la cantonada de dalt a la dreta: el dibuix i la xapa del numero
    $('#estilCartilla').innerHTML = Object.entries(ESTILS).map(([k, e]) => radio('estil', k, `${mini({ estil: k, format: 'sencera', perFull: 2 }).replace(/viewBox="[^"]*"/, 'viewBox="120 -2 72 52"')}<span><b>${e.nom}</b>${e.text}</span>`, 'opcio')).join('');
    $('#mostraCartilla').innerHTML = C.fulls(cartilles, opcions(), 1)[0].replace(/aria-label="[^"]*"/, 'aria-label="Vista prèvia del primer full"');
    const f = C.quantsFulls(tria.n, opcions());
    $('#fullsCartilles').textContent = f === 1 ? 'Cal 1 full A4.' : `Calen ${f} fulls A4.`;
  }

  $('#nCartilles').value = tria.n;
  for (const e of document.querySelectorAll('#tipusCartilla input')) e.checked = e.value === tria.tipus;
  $('#formCartilles').addEventListener('input', e => {
    const { name, value, id } = e.target;
    if (id === 'nCartilles') {
      if (!e.target.validity.valid) { $('#fullsCartilles').textContent = "Poseu un número de l'1 al 100."; return; }
      tria.n = e.target.valueAsNumber;
    } else if (name === 'perFull') tria.perFull = { ...tria.perFull, [tria.format]: Number(value) };
    else tria[name] = value;
    desa(tria);
    pinta(id === 'nCartilles' || name === 'tipus');
    if (name && name !== 'tipus') $(`#formCartilles [name=${name}]:checked`).focus({ preventScroll: true });
  });
  $('#formCartilles').addEventListener('submit', async e => {
    e.preventDefault();
    await document.fonts.load("20px 'Alfa Slab One'").catch(() => {});
    prepara(); window.print();
  });
  // Tambe amb Ctrl+P: surt el que es veu ara. Fora d'aquesta pantalla no hi ha cartilles i s'imprimeix el text de la pagina.
  const prepara = () => { $('#impressio').innerHTML = cartilles && $('#formCartilles').offsetParent ? C.fulls(cartilles, opcions()).join('') : ''; };
  window.addEventListener('beforeprint', prepara);
  // En tancar la impressio es preparen cartilles noves; abans no, que Safari encara les pot estar llegint.
  window.addEventListener('afterprint', () => { if (cartilles) pinta(true); });
  return { pinta };
}
