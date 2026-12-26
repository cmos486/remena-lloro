// Nomes per a les proves (dist-prova/): ?prova=N accelera rellotge i so N vegades i deixa l'estat a window.prova.
export const VEL = Math.max(1, Number(new URLSearchParams(location.search).get('prova')) || 1);
export const exposa = x => { if (VEL > 1) window.prova = x; };
