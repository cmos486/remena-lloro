// Targetes per triar qui fa de lloro. La mateixa llista surt a l'inici, als ajustos i al canvi de lloro.

export const retrat = l => new URL(`../retrats/${l.id}.svg`, import.meta.url).pathname;

/** Munta la tria a cada lloc i retorna pinta({ triat, escoltant }). */
export function muntaTria(llocs, { lloros, escull, escolta }) {
  for (const e of llocs) {
    e.classList.add('lloros');
    e.setAttribute('role', 'group');
    // a l'inici ja hi son des de l'HTML (tools/publica.mjs), perque la pagina no salti
    for (const l of lloros) {
      const feta = e.querySelector(`[data-id="${l.id}"]`), d = feta ?? document.createElement('div');
      if (!feta) { d.className = 'lloro'; d.dataset.id = l.id;
      d.innerHTML = '<button type="button" class="tria"><img alt="" width="120" height="120"><b></b><small></small></button>'
        + '<button type="button" class="boto escolta"></button>';
      d.querySelector('img').src = retrat(l);
      d.querySelector('b').textContent = l.nom;
      d.querySelector('small').textContent = l.caracter; e.append(d); }
      d.querySelector('.tria').addEventListener('click', () => escull(l.id, e));
      d.querySelector('.escolta').addEventListener('click', () => escolta(l.id));
    }
  }
  const escoltal = l => l.nom.startsWith('La ') ? 'Escolta-la' : "Escolta'l";
  return ({ triat, escoltant }) => {
    for (const d of document.querySelectorAll('.lloro[data-id]')) {
      const l = lloros.find(x => x.id === d.dataset.id), sona = l.id === escoltant, b = d.querySelector('.escolta');
      d.classList.toggle('triat', l.id === triat);
      d.querySelector('.tria').setAttribute('aria-pressed', l.id === triat);
      b.textContent = sona ? 'Para' : escoltal(l);
      b.setAttribute('aria-label', `${b.textContent}: ${l.nom}`);
    }
  };
}
