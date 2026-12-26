# Remena, lloro! (Quinto de Terrassa: el lloro)

App web que hace de "lloro" (cantador) del Quinto de Terrassa. Suena por altavoces mientras la
gente juega con cartillas fisicas de verdad. Web publica en remena-lloro.cmos486.es, personal y no comercial.

Prioridad absoluta: que SUENE a un Quinto de verdad. Voz, ritmo, respuestas de la sala y ruido
de fondo pesan mas que la interfaz. No es un bingo con voz de GPS.

Fuera de alcance: cartillas digitales para jugar en pantalla (si se imprimen), jugadores conectados, cuentas, servidor, salas.

## Que hay ya en el repo

| Ruta | Que es |
|---|---|
| `data/dites.json` | Los 90 numeros con sus variantes, respuestas de la sala, respuestas por terminacion y frases. Unica fuente de datos. |
| `tools/gen_audio.py` | Genera todos los audios. Sin `--tot` solo crea los que falten. Usa `matxa.py` (TTS), `cadena.py` (microfono, eco, nivel) y `efectes.py` (murmullo y efectos). |
| `tools/sala.py` | Las voces de la sala: gritos (`public/`) y respuestas (`cor/`). |
| `tools/compara.py` | Comparativa a ciegas de voces de los lloros: escribe `review/veus.html` y `review/veus/`. |
| `tools/check_audio.py` | Mide con Whisper como se entiende cada audio; `--millora` regenera los que fallan. Escribe `review/`. |
| `review/` | Para escuchar en local. **Solo las notas (`.md`, `.txt`) van al repo**; paginas y audios, ni al repo ni a `dist/`. `frases.md`: lo dudoso de las frases y su fuente. `index.html`: escuchar y marcar lo pendiente de la sala (`pendents.json`). `resultat-sala*.txt`: lo ya escuchado. |
| `tests/` | `node --test tests/*.test.mjs` y `.venv/bin/python tests/navegador.py`. |
| `web/` | Las paginas: `index.html` (la app), `com-es-juga`, `dites`, `cartilles`, `credits`, `404`, y lo comun en `parcials/`. |
| `tools/publica.mjs` | Genera `dist/`, **lo unico que se publica**, con lista de permitidos. `--prova` hace `dist-prova/`, con el reloj acelerable. |
| `deploy/plesk-nginx.conf`, `DEPLOY.md` | Directivas de nginx para Plesk y como se sube. `tools/serveix.py` aplica las mismas cabeceras en local. |
| `tools/paquet.py`, `NOVETATS.md`, `deploy/LLEGIU-ME.txt` | El zip de la release (`paquet/`) y sus notas. Lo publica `.github/workflows/release.yml` al subir un tag `vX.Y.Z`; ver `DEPLOY.md`. |
| `tools/talla_inici.py` | Quita el silencio de antes de la voz de un mp3 por tramas, sin recodificar. |
| `tools/imatges.py` | Imagen social y capturas del README. |
| `audio/` | Audios ya generados y `manifest.json`: `{versions, audios}`, lo rehace `arrenca.sh`. |
| `css/`, `js/`, `sw.js` | La app. `motor.js` logica pura, `so.js` Web Audio, `escena.js` animacion, `frases.js` filtro, `desat.js` valida localStorage, `generador.js` cartillas en pantalla, `lloc.js` el dominio (solo ahi), `historia.js` el boton Atras, `cerca.js` el buscador de dites (app y `/dites/`), `app.js` el resto. |
| `data/lloros.json` | Los personajes: nombre, caracter, saludo, volumen y receta de voz. |
| `DECISIONS.md` | Que se ha decidido, por que y como cambiarlo. |

Arrancar: `./arrenca.sh` (genera `dist/`) y abrir http://localhost:8099

Audios (la ruta sale de `slug(veu ?? cantada)` y `slug(respostaVeu ?? resposta)`; ver `slug` en el generador):

- `lloros/<id>/`: un lloro por carpeta (remei, neus, ramon, cisco, montse, biel) con su `retrat.svg`. Ficha en
  `data/lloros.json`. **Voces cerradas: no regenerar ni "mejorar" ningun lloro
  ni la sala** (`fixat` en la ficha; la sala, en `FIXATS` de `gen_audio.py`) sin que el usuario lo pida. `noDiu` en la ficha: ditas que ese lloro no canta y no tienen audio.
  - `saluda`: la presentacion. `juguen-NNN`: "En juguen N!".
  - `num-NN`: el numero. `llarg-NN`: el numero arrastrando la decena. `petit-NN` (1-9) y `pelat-NN` (decenas).
  - `dita-<slug>`: la cantada. `frase-<clave>`: las frases de `lloro` del JSON.
- Frases en castellano o andaluz (`idioma`, `respostaIdioma`): voz espanola, `tools/castella.py`; la Remei, con la suya.
- **Cada audio de la sala, de un solo motor** (Piper o Matxa): sus licencias no se pueden cumplir a la vez. Un test lo vigila.
- `cor/`: la sala respondiendo. `cor/<slug>`, `cor/mil-U`, `cor/D0-mil`. `@iu` = `cor/iu`, `@fiufiu` = `cor/fiufiu`.
- `public/<clave>`: gritos sueltos (claves de `public` del JSON).
- `fx/`: garrafa, garrafa-curta, garrafa-llarga, fitxa, cop-taula, pluja-guixes, aplaudiments,
  petar-dits, buuu, eeeh, oooh, xivarri-bucle (bucle sin corte de 24 s).

## Fase 0: calibrar con los videos (antes de programar la mezcla)

Los videos se han visto y se ha medido su audio, pero NADIE ha transcrito lo que se dice.
Si existe `referencia/` con audios o videos, transcribelos con Whisper (idioma `ca`) y usa lo que
salga para: ampliar o corregir `dites.json`, y ajustar tiempos y volumenes. Si no existe, pidela
una vez y sigue con los valores de abajo. Los mas utiles, por orden:

1. tiktok.com/@comer_terrassa/video/7592179056095841558 : partida real en El Social, seg. 16-97.
2. tiktok.com/@sfericbasquet/video/7452904907109141792 : 26 s seguidos en el Sferic.
3. youtube.com/watch?v=01Tlgu7c4XE : documental. Lloro con micro 50-130 s; El Social 319-395 s.
4. youtube.com/watch?v=jEZlsqT6yW0 : un lloro explica su trabajo.
5. youtube.com/watch?v=KIJ4ww1IFUY (La Gresca, El Social) y erOyecfGrQ4 (Sferic, lloro en 70 s).

`referencia/` es solo para analizar: en `.gitignore`, y sus audios no se incluyen en la app.

## Lo medido en los videos (valores de partida)

- **Ritmo real: una bola cada 3,5-4 s** (la app va mas lenta a proposito, ver Pantalla) de principio a principio, en dos tomas distintas de El Social.
  Es una estimacion por energia del audio, no por transcripcion. Es rapido: mientras se canta un
  numero ya se esta sacando el siguiente.
- **Nunca hay silencio.** En la toma continua del Sferic el nivel habitual queda a solo 5-8 dB de
  los picos. El murmullo suena siempre, tambien debajo del lloro.
- El murmullo es sobre todo de medios (300-2000 Hz), con rachas de repiqueteo agudo.
- El lloro grita, no lee: tono tipico de 170 a 290 Hz. (En la app manda que se entienda: subir el tono
  de la voz sintetica la emborrona, ver `DECISIONS.md`.)
- El lloro va con microfono y con la garrafa de mimbre en la mano o bajo el brazo; con la otra
  mano saca la ficha y la coloca en su carton grande de 90 numeros. Sala grande con mesas
  corridas, cientos de personas, guixes (legumbres) sobre cartillas de papel.

## Reglas (Terrassa)

- Numeros 1-90. Cartilla con 6 cajas de 15 (3 filas de 5).
- **Solo se juega a plena**: gana quien llena una caja de 15. En Terrassa no se canta linea ni quinto.
- Quien llena grita "Pico!" y golpea la mesa. Se para, un cobrador lleva la cartilla al lloro y
  este repasa los 15 numeros en voz alta.
  - Buena: lloro "Es ben bona!" -> sala "Que se li pagui!". Fin de partida.
  - Mala: "Afaiteu-lo!", abucheo, otra lluvia de guixes, y la partida sigue. Nadie retira guixes.
- Con 14 de 15 se pide "Tira-me-la!" chasqueando los dedos.
- Modalidad opcional "Valles": primero quinto (una fila de 5) y se sigue, sin reiniciar, hasta la plena.
  El reparto 20 % / 80 % es una eleccion nuestra y se puede cambiar.

## Como canta el lloro

Secuencia de una bola:

1. `fx/garrafa-curta` y `fx/fitxa`, muy bajitos, solapados con el final de la bola anterior.
2. Lloro: la cantada elegida.
3. Sala: la respuesta, que entra 0,1-0,2 s despues de acabar el lloro, casi pisandolo.
4. Si la cantada no dice la cifra (`diuNumero: false`) y la opcion "Dir sempre el numero" esta
   activa, el lloro remata con `num-NN`.
5. En automatico el intervalo es el minimo entre bolas. Nunca se corta una frase: se espera a que acabe
   todo (tambien la sala) y se deja al menos 1 s para buscar el numero.

Eleccion de la frase (aleatoria):

- Cada numero tiene varias variantes; se elige una al azar en cada partida.
- No repetir la misma variante de un numero hasta haber usado las demas (recordarlo entre partidas).
- Peso triple a las que tienen alguna fuente de zona Terrassa. Fuera las variantes con alguna frase quitada (ver Frases).
- 1 de cada 4 veces, aprox., cantar solo el numero: un lloro no hace broma siempre.
- Los que el filtro deja sin variante: 1-9 "petit",
  decenas "pelat", el resto solo el numero.
- Si la variante no lleva respuesta, 50% de probabilidad de usar una de `terminacions[n % 10]`.
  La de terminacion 1 no se aplica al 11 y la de 0 solo a partir del 40.

Reglas de oficio:

- Al empezar: `frase-comenca`, `juguen-NNN` ("En juguen N!", de 2 a 200) con protesta de la sala, garrafa larga, `frase-primera`. Cada bola dice su numero **una sola vez**, tambien las
  dos primeras; solo se repite tras una picada mala o una recarga, si la cantada quedo cortada.
- Dos bolas seguidas con la misma unidad (38 -> 58): sacudir la garrafa y usar `llarg-NN` en la
  segunda. Hacerlo si no comparten unidad es un error garrafal.
- Tres seguidas con la misma unidad: sala `mil-U`. Tres seguidas de la misma decena: `D0-mil`.
- Dos consecutivos (45, 46): a veces "El germa gran!" / "El germa petit!"; un tercero, "I un cosi!".
- Remenar cada 8-10 bolas o cuando la sala lo pide: `public/remena` -> `frase-remeno` o
  `frase-peticio` -> `fx/garrafa-llarga`. Es la pausa para respirar.

## La sala

- El murmullo y los gritos sueltos solo suenan en la partida (juego, comprobacion y premio); en inicio, cartillas y dites, silencio. Lo decide `vesA`, con fundido de 0,5 s.
- En la partida, `fx/xivarri-bucle` siempre sonando, unos 7 dB por debajo del lloro. Baja un poco (2-3 dB) cuando
  canta y se dispara al picar.
- Gritos sueltos al azar cada 15-40 s, sin pisar al lloro y con sentido:
  - `remena` tras 3 numeros parecidos; `pela` tras 2 decenas; `petits` si hace mucho que no sale un 1-9;
  - `dormir` tras 2 petits seguidos; `llit` tras 2 parelles;
  - `tirame`, `digame`, `busca` (con `petar-dits`) solo a partir de unas 40 bolas, cada vez mas a menudo.
    El lloro puede contestar `frase-busco` o `frase-tremola`;
  - `canvi`, `adormo`, `canya`, `mogui`: de vez en cuando.
- La tension crece con la partida: mas gritos y algo mas de volumen.
- Repartir en estereo y variar el volumen y la velocidad (+-3%) para que un mismo audio no suene clonado.

## Pantalla (en catalan)

Pensada para movil, portatil o tele. Numero actual enorme, la cantada debajo, las ultimas 5 bolas y el
tablero 1-90 con los que han salido. Cumplir contraste y botones grandes.

Antes de empezar:

- **Jugadors** y **aportacio per jugador** (0,50 / 1 / 2 EUR u otra), y % que se queda la entidad (0 por defecto).
- Mostrar el bote: `jugadors * aportacio * (1 - % / 100)`, a centimos exactos. Es una simulacion, no
  mueve dinero; que se lea como "Pot simulat".

Controles (con teclado):

- Dos modos, elegibles al empezar y cambiables a mitad de partida:
  - **Automatic**: saca bolas solo, intervalo de 4 a 15 s (7 por defecto). Espacio o P: pausa.
  - **Manual**: no sale nada hasta "Seguent" (boton, espacio o toque). Pulsar durante una cantada guarda
    una sola pulsacion.
- Remena (R), Desfes ultima bola (Z), Nova partida.
- **So** (M), siempre visible: tot / sense xivarri (sin murmullo ni gritos sueltos; siguen el lloro, las respuestas y los efectos) / tot en silenci. Se recuerda.
- **Canvi de lloro!** (L): la sala lo grita, se elige otro (o "A l'atzar"), entra, saluda y sigue la misma partida. No corta
  la cantada ni pierde bolas.
- **HAN PICAT!** (H), siempre visible y el boton mas grande: corta al lloro al instante, para el
  automatico y suena `cop-taula` + `eeeh` + `pluja-guixes`. Luego `frase-picat`.

**Imprimeix cartilles** (arriba en el inicio, junto a "Juga", y en Ajustos durante la partida, que espera sin perderse): Primera veu, Segona veu (culeres) o Aleatoria; de 1 a 100. Formatos:
cartilla sencera (1 o 2 por A4) o caixes per retallar (6 o 12). Estilos: Quinto (por defecto), Nadal, Festa y Blanc i negre; el numero de la cartilla, en la chapa de arriba a la derecha. `js/cartilles.js`
genera y maqueta (cada hoja es un SVG en mm) y `js/dibuixos.js` tiene los dibujos.

**Atras** del navegador (`js/historia.js`): vuelve a la pantalla anterior (premio -> comprobacion -> partida); de la partida se sale solo tras confirmar, y queda guardada.
Con un dialogo abierto, lo cierra. En el inicio, sale de la web.

Comprobacion:

- **Ha estat sense voler**: vuelve a la partida sin abucheo. Al picar y al volver, los botones nuevos ignoran 0,8 s de toques (doble clic).
- Se abre el tablero. Se tocan los 15 numeros de la caja ganadora: el lloro lee cada uno; si no ha
  salido, se marca en rojo y suena `frase-nosurt`. Contador 0/15.
- **Es ben bona!**: `frase-bona` -> `public/pagui` -> aplausos, y aparece en grande el **importe que
  se lleva quien ha picado**. Termina la partida. "Nova partida" va al inicio y el premio se guarda ("Torna al premi") hasta empezar otra.
- **Afaiteu-lo!**: `public/afaiteu` + `buuu` + `pluja-guixes` + `frase-falsa`, y continua donde estaba.
- Campo **Guanyadors** (1 por defecto): reparte el premio a partes iguales; los centimos que sobran se
  muestran como resto.
- Los dos botones estan siempre activos: decide la persona, tambien sin tocar numeros.

**Frases de la partida** (inicio y ajustes): cada frase delicada con su interruptor, agrupadas en picants,
insults y drogues, y "Treure-les totes". Es lo mismo que el interruptor **Partida familiar** del inicio. Lista en `delicades` de `dites.json`. Al quitar
una, el numero usa sus otras variantes; si no quedan, se canta solo el numero. Se recuerda.

**Origen de les frases** (inicio y ajustes): un interruptor por fuente, por zonas, y "Nomes Terrassa". Una frase suena si
tiene alguna fuente activa Y no se ha quitado. `app` (frases de oficio) no tiene interruptor.
Cada frase lleva `fonts: [ids]` en `dites.json`; asignar una fuente solo si se ha leido en esa pagina.

**Tria les dites** (desde el inicio): los 90 numeros con cantada, respuesta, fuentes, boton para oirla e interruptor.
Es la misma lista de quitadas que "Frases de la partida". En la partida no se muestra la fuente.

**Qui fa de lloro** (inicio y ajustes): tarjetas con retrato y "Escolta'l". Son personajes inventados. Por defecto, La Montse.

Ajustes: dir sempre el numero, dreceres de teclat, modalitat (Terrassa / Valles), volum lloro, volum sala. Todo se recuerda, y la partida en curso sobrevive a
una recarga.

## Tecnica

- **Commits sin linea `Co-Authored-By`**, ninguno. Push normal a `main`, nunca forzado.
- Estatico: HTML, CSS y JS sin framework ni build. Que funcione servido por cualquier nginx y sin internet.
- Web Audio API: un bus para el lloro, otro para la sala y otro para efectos, con compresor suave en la
  salida. El audio arranca tras un gesto del usuario (iOS).
- Cargar cada audio cuando haga falta y precargar los de la bola siguiente.
- Barajar con `crypto.getRandomValues` (Fisher-Yates) al empezar. Wake Lock si esta disponible.
- Offline con service worker (necesita HTTPS o localhost). Guarda solo la pagina; los audios, cuando se pide con el boton, que dice cuanto pesan.
  Sin audio hasta empezar. Si un audio no baja, la partida sigue mostrando el numero.
- CSP estricta: ni `style=` ni scripts en linea. Nada de `innerHTML` con datos de localStorage, y todo lo que se lee de ahi pasa por `js/desat.js`.
- Lo que lleva huella en la ruta (`/v/...`, `/audio/<version>/...`) no cambia nunca; el resto se revalida.
- Codigo y comentarios en ASCII; los textos en catalan con su ortografia correcta.
- **Voces reales**: si existe `audio/propi/<misma ruta>.mp3`, tiene preferencia sobre el generado.
  Es la via para sustituir la voz sintetica por un lloro y una sala de verdad, audio a audio.

Creditos: `web/credits.html`; licencias, en `LICENSES.md`. Los audios no son MIT ni de uso comercial.

## Hecho cuando

1. Una partida entera en automatico suena continua: ni silencios ni voces del lloro pisandose.
2. Los 90 numeros salen una vez y ninguna variante apunta a un audio inexistente (test automatico
   sobre `dites.json` y `manifest.json`).
3. HAN PICAT! corta el sonido al momento; las dos salidas (buena y mala) funcionan.
4. 85 jugadores a 1 EUR con 10% para la entidad da 76,50 EUR.
5. Una frase quitada no suena nunca.
6. Probado en movil y en pantalla grande.

## Sin confirmar: no lo inventes

- Que pasa si pican dos personas con la misma bola: no se ha encontrado documentado. Decidido: se reparte
  a partes iguales (campo Guanyadors).
- Las dites sin ninguna fuente de zona Terrassa no consta que se usen alli.
- Insultos por origen o etnia: fuera, aunque esten documentados. No volver a anadirlos.
