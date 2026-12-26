// La pagina /dites/: nomes el cercador. Sense JavaScript la pagina es la mateixa, sencera.
import { busca } from './cerca.js';

const $ = s => document.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const camp = $('#cercaDites'), res = $('#resultatDites');
const seccions = $$('.numero').map(s => ({ s, n: s.querySelector('.xifra')?.textContent, nom: s.querySelector('h3').textContent, picant: !!s.closest('details'),
  dites: $$('.llista-dites > li', s).map(li => ({ li, text: li.querySelector('.parella').textContent })), mes: s.querySelector('.mes-picants') }));

function filtra() {
  const q = busca(camp.value); let netes = 0, picants = 0, alguna = false;
  for (const x of seccions) {
    const tot = q.titol(x.n, x.nom); let n = 0;
    for (const d of x.dites) { d.li.hidden = !tot && !q.text(d.text); if (!d.li.hidden) n++; }
    x.s.hidden = !tot && !n; alguna ||= !x.s.hidden;
    if (x.mes) x.mes.hidden = !tot;
    if (x.picant) picants += n; else netes += n;
  }
  for (const g of $$('[data-grup]')) g.hidden = !$$('.numero', g).some(s => !s.hidden);
  $('.salts').hidden = !q.buida;
  res.replaceChildren();
  if (q.buida) return;
  if (!alguna) res.textContent = "No n'hi ha cap. Proveu una altra paraula o un número de l'1 al 90.";
  else {
    if (netes) res.append(netes === 1 ? '1 dita' : `${netes} dites`);
    if (picants) {
      const a = document.createElement('a'); a.href = '#picants'; a.textContent = picants === 1 ? '1 de picant' : `${picants} de picants`;
      res.append(netes ? ' i ' : '', a, ', al desplegable del final');
    }
    res.append('.');
  }
}
camp.addEventListener('input', filtra);
camp.disabled = false; filtra();
document.body.dataset.llest = '1';
