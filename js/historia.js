// "Enrere" del navegador o gest del mobil: cada pantalla de l'app es una entrada de l'historial.
// `pila` son les pantalles obertes i `on`, l'entrada on es de debo el navegador. Quan no quadren, es mou l'historial.
// Per quedar-se on era es torna endavant, no s'hi afegeix cap entrada: el navegador se saltaria les afegides sense cap toc.

/** `enrere()` es crida quan qui juga vol tornar: o canvia de pantalla (amb la funcio que es retorna) o no fa res i es queda on era. */
export function muntaHistoria(enrere) {
  const pila = ['inici'], vol = () => pila.length - 1, num = s => Number.isInteger(s?.n) && s.n > 0 ? s.n : 0;
  let on = num(history.state), anant = 0;
  const mou = () => { anant = setTimeout(() => { anant = 0; }, 1500); history.go(vol() - on); };
  function quadra() {
    if (anant) return;                    // ja es mou: es torna a mirar en arribar
    while (on < vol()) history.pushState({ n: ++on }, '');
    if (on > vol()) mou();
  }
  addEventListener('popstate', e => {
    const meu = anant; clearTimeout(anant); anant = 0; on = num(e.state);
    if (meu || on >= vol()) return quadra();      // endavant no porta enlloc
    enrere();
    if (on < vol() && !anant) mou();
  });
  quadra();                               // despres de recarregar s'es a l'inici, encara que l'entrada fos d'una altra pantalla
  return pantalla => {
    const i = pila.indexOf(pantalla);
    if (i < 0) pila.push(pantalla); else pila.length = i + 1;
    quadra();
  };
}
