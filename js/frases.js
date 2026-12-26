// Quines frases sonen: les que tenen alguna font activa i no estan tretes. Tot surt de prefs.frases i
// prefs.fonts; ho editen "Frases de la partida", "Origen de les frases" i la pantalla "Tria les dites".

import { idVariant } from './motor.js';

const GRUPS = { picants: 'Picants', insults: 'Insults', drogues: 'Drogues i alcohol' };
const id = x => x.cantada ? idVariant(x) : x.text;

/** Conjunt de tretes: textos sencers (delicades) o una parella concreta ("cantada|resposta"). */
export function tretes(dites, prefs) {
  const s = new Set(dites.delicades.filter(f => !(prefs.frases[f.text] ?? f.activa)).map(f => f.text));
  for (const [k, v] of Object.entries(prefs.frases)) if (!v) s.add(k);
  return s;
}
export const fontActiva = (f, prefs) => prefs.fonts[f.id] ?? f.activa ?? true;
export const fontsActives = (dites, prefs) => new Set(dites.fonts.filter(f => fontActiva(f, prefs)).map(f => f.id));

/** Totes les entrades amb font: variants, terminacions, crits i frases del lloro que no son d'ofici. */
function entrades(dites) {
  return [
    ...Object.values(dites.numeros).flatMap(x => x.variants), ...Object.values(dites.terminacions).flat(),
    ...Object.values(dites.public), ...Object.values(dites.lloro).filter(x => !x.fonts.includes('app')),
  ];
}

export const canvia = desa => { desa(); document.dispatchEvent(new Event('frases')); };
/** Tot el que pot ser clau de prefs.frases: serveix per validar el que hi ha desat. */
export const clausFrases = dites => new Set([...dites.delicades.map(f => f.text), ...entrades(dites).flatMap(x => [id(x), x.cantada, x.resposta, x.text]).filter(Boolean)]);
const el = (nom, props = {}, ...fills) => { const e = Object.assign(document.createElement(nom), props); e.append(...fills); return e; };

export function commuta(text, petit, canvi) {
  const i = el('input', { type: 'checkbox' }), sp = el('span', {}, el('b', { textContent: text }));
  if (petit) sp.append(el('small', {}, petit));
  i.addEventListener('change', () => canvi(i.checked));
  return [el('label', { className: 'commuta' }, i, sp), i];
}

export function enllacos(dites, ids) {
  const s = el('span', { className: 'fonts' });
  for (const f of dites.fonts.filter(q => ids.includes(q.id))) {
    s.append(f.url ? el('a', { href: f.url, target: '_blank', rel: 'noopener', textContent: f.nom }) : el('i', { textContent: f.nom }), ' ');
  }
  return s;
}

const acces = (llocs, l) => llocs.forEach(e => {
  const d = el('div', { className: 'fila' });
  for (const [t, f] of l) { const b = el('button', { type: 'button', className: 'boto', textContent: t }); b.addEventListener('click', f); d.append(b); }
  e.append(d);
});

// On surt cada frase, perque se sapiga que s'esta traient.
function on(dites, text) {
  const l = [];
  for (const [n, x] of Object.entries(dites.numeros)) for (const v of x.variants) {
    if (v.cantada === text) l.push(`${n}: la canta el lloro`);
    else if (v.resposta === text) l.push(`${n}: resposta a «${v.cantada}»`);
  }
  for (const [u, t] of Object.entries(dites.terminacions)) if (t.some(x => x.text === text)) l.push(`acabats en ${u}: resposta de la sala`);
  if (Object.values(dites.public).some(x => x.text === text)) l.push('crit solt de la sala');
  return [...new Set(l)].slice(0, 3).join(' · ');
}

export function muntaFrases({ dites, prefs, desa }) {
  const llocs = [...document.querySelectorAll('[data-frases]')], pintors = [], guarda = () => canvia(desa);
  acces(llocs, [
    ['Treure-les totes', () => { for (const f of dites.delicades) prefs.frases[f.text] = false; guarda(); }],
    ['Torna-ho a deixar com al principi', () => { prefs.frases = {}; guarda(); }],
  ]);
  for (const e of llocs) {
    e.className = 'frases';
    for (const [g, titol] of Object.entries(GRUPS)) {
      const ul = el('ul');
      for (const f of dites.delicades.filter(x => x.grup === g)) {
        const [lab, i] = commuta(f.text, on(dites, f.text), v => { prefs.frases[f.text] = v; guarda(); });
        i.dataset.frase = f.text;
        ul.append(el('li', {}, lab));
        pintors.push(() => { i.checked = prefs.frases[f.text] ?? f.activa; });
      }
      e.append(el('h3', { textContent: titol }), ul);
    }
    // les que s'han tret una a una des de "Tria les dites"
    const h = el('h3', { textContent: 'Altres que heu tret' }), ul = el('ul'), delicada = new Set(dites.delicades.map(f => f.text));
    e.append(h, ul);
    pintors.push(() => {
      const l = Object.keys(prefs.frases).filter(k => !prefs.frases[k] && !delicada.has(k));
      h.hidden = ul.hidden = !l.length;
      ul.replaceChildren(...l.map(k => {
        const [lab] = commuta(k.replace(/\|$/, '').replace('|', ' → '), '', () => { delete prefs.frases[k]; guarda(); });
        return el('li', {}, lab);
      }));
    });
  }
  // l'interruptor de l'inici fa el mateix que "Treure-les totes"
  const fam = document.querySelector('#familiar');
  let abans = {};                  // el que s'havia triat a ma torna en apagar-lo
  fam.addEventListener('change', () => {
    if (fam.checked) abans = { ...prefs.frases };
    for (const { text } of dites.delicades) if (fam.checked) prefs.frases[text] = false; else if (text in abans) prefs.frases[text] = abans[text]; else delete prefs.frases[text];
    guarda();
  });
  const pinta = () => {
    pintors.forEach(f => f());
    fam.checked = dites.delicades.every(f => !(prefs.frases[f.text] ?? f.activa));
    const t = tretes(dites, prefs).size;
    document.querySelector('#resumFrases').textContent = t ? `(${t} ${t === 1 ? 'treta' : 'tretes'})` : '(totes)';
  };
  document.addEventListener('frases', pinta);
  pinta();
}

export function muntaFonts({ dites, prefs, desa }) {
  const llocs = [...document.querySelectorAll('[data-fonts]')], pintors = [], guarda = () => canvia(desa);
  const fonts = dites.fonts.filter(f => f.id !== 'app'), tot = entrades(dites);
  acces(llocs, [
    ['Només Terrassa', () => { for (const f of fonts) prefs.fonts[f.id] = f.zona === 'Terrassa'; guarda(); }],
    ['Torna-ho a deixar com al principi', () => { prefs.fonts = {}; guarda(); }],
  ]);
  for (const e of llocs) {
    e.classList.add('frases');
    for (const zona of new Set(fonts.map(f => f.zona))) {
      const ul = el('ul');
      for (const f of fonts.filter(x => x.zona === zona)) {
        const n = tot.filter(x => x.fonts.includes(f.id)).length;
        const [lab, i] = commuta(f.nom, `${n} ${n === 1 ? 'frase' : 'frases'}${f.any ? ' · ' + f.any : ''}${f.comentari ? ' · comentari' : ''}`, v => { prefs.fonts[f.id] = v; guarda(); });
        i.dataset.font = f.id;
        const li = el('li', { className: 'font' }, lab);
        if (f.url) li.append(el('a', { href: f.url, target: '_blank', rel: 'noopener', textContent: 'Pàgina', ariaLabel: 'Pàgina de ' + f.nom }));
        ul.append(li);
        pintors.push(() => { i.checked = fontActiva(f, prefs); });
      }
      e.append(el('h3', { textContent: zona }), ul);
    }
    e.append(el('p', { className: 'nota', textContent: "Una frase sona si té alguna font activa i no l'heu treta. Si un número es queda sense cap, es canta el número i prou." }));
  }
  const pinta = () => {
    pintors.forEach(f => f());
    document.querySelector('#resumFonts').textContent = `(${fonts.filter(f => fontActiva(f, prefs)).length} de ${fonts.length} fonts)`;
  };
  document.addEventListener('frases', pinta);
  pinta();
}

/** Pantalla "Tria les dites". `sona(clau, qui)` toca un audio: clau del lloro o de la sala. */
export function muntaDites({ dites, prefs, desa, sona, claus }) {
  const cos = document.querySelector('#llistaDites'), cerca = document.querySelector('#cercaDites'), files = [], guarda = () => canvia(desa);
  const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const delicada = new Set(dites.delicades.map(f => f.text));

  function fila(x, parts, sec) {
    const li = el('li', { className: 'dita' }), k = id(x), textos = [x.cantada, x.resposta, x.text].filter(Boolean);
    const veus = el('div', { className: 'veus' });
    for (const [text, qui, clau] of parts) {
      const es = (text === x.resposta ? x.respostaIdioma : x.idioma) === 'es';
      const b = el('button', { type: 'button', className: 'sona ' + qui }, el('span', { textContent: text, lang: es ? 'es' : 'ca' }));
      b.setAttribute('aria-label', `Escolta «${text}» (${qui === 'lloro' ? 'lloro' : 'sala'})`);
      b.dataset.clau = clau;
      b.addEventListener('click', () => sona(clau, qui));
      veus.append(b);
    }
    const [lab, i] = commuta('', '', v => {
      if (v) { delete prefs.frases[k]; for (const t of textos) if (delicada.has(t)) prefs.frases[t] = true; } else prefs.frases[k] = false;
      guarda();
    });
    i.setAttribute('aria-label', 'Fer servir «' + textos.join(' → ') + '»');
    li.append(veus, lab, enllacos(dites, x.fonts));
    files.push({ li, i, x, k, textos, sec, text: net(textos.join(' ')) });
    return li;
  }
  function seccio(titol, clau, fills) {
    const s = el('section', {}, el('h2', { textContent: titol })), sec = { s, clau: net(clau) };
    s.append(el('ul', {}, ...fills(sec)));
    cos.append(s);
  }

  for (const [n, x] of Object.entries(dites.numeros)) seccio(n, `${n} ${x.nom}`, sec => x.variants.map(v =>
    fila(v, [[v.cantada, 'lloro', claus.dita(v)], ...(v.resposta ? [[v.resposta, 'sala', claus.cor(v.respostaVeu ?? v.resposta)]] : [])], sec)));
  for (const [u, l] of Object.entries(dites.terminacions)) seccio('Acabats en ' + u, 'acabats en ' + u, sec => l.map(t => fila(t, [[t.text, 'sala', claus.cor(t.veu ?? t.text)]], sec)));
  seccio('Crits de la sala', 'crits', sec => Object.entries(dites.public).map(([k, t]) => fila(t, [[t.text, 'sala', 'public/' + k]], sec)));
  const seves = Object.entries(dites.lloro).filter(([, t]) => !t.fonts.includes('app'));
  seccio('Frases del lloro', 'lloro', sec => seves.map(([k, t]) => fila(t, [[t.text, 'lloro', 'frase-' + k]], sec)));

  const pinta = () => {
    const t = tretes(dites, prefs), actives = fontsActives(dites, prefs);
    for (const f of files) {
      f.i.checked = !t.has(f.k) && !f.textos.some(q => t.has(q));
      f.li.classList.toggle('muda', !f.i.checked || !f.x.fonts.some(q => actives.has(q)));
    }
  };
  const filtra = () => {
    const q = net(cerca.value.trim()), num = /^\d+$/.test(q), vistes = new Set();
    for (const f of files) {
      const be = !q || (num ? f.sec.clau.split(' ')[0] === q : f.sec.clau.includes(q) || f.text.includes(q));
      f.li.hidden = !be; if (be) vistes.add(f.sec);
    }
    for (const sec of new Set(files.map(f => f.sec))) sec.s.hidden = !vistes.has(sec);
    document.querySelector('#capDita').hidden = vistes.size > 0;
  };
  cerca.addEventListener('input', filtra);
  document.addEventListener('frases', pinta);
  pinta();
}
