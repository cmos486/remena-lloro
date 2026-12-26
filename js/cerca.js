// Cercador de dites, el mateix a l'app i a /dites/: sense accents, majuscules ni signes.
export const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u00b7]/g, '').replace(/\u2019/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
/** Una xifra busca aquell numero i prou; un text, que hi siguin totes les paraules. */
export function busca(q) {
  const b = net(q), num = /^\d+$/.test(b) ? String(+b) : null, mots = b.split(' ');
  return { buida: !b, num, titol: (n, nom) => num ? String(n) === num : !b || mots.every(m => net(nom).includes(m)), text: t => !num && mots.every(m => net(t).includes(m)) };
}
