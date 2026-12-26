# Decisiones

Formato: que, por que, como cambiarlo.

## Partida

- **Un solo filtro de frases.** `picant` y el "mode familiar" desaparecen; los sustituye la lista
  `delicades` de `data/dites.json` (texto, grupo, activa por defecto). El boton "Treure-les totes" es el
  modo familiar. Por que: dos mecanismos para lo mismo se acaban contradiciendo. Cambiar: editar esa lista.
- **Quitar una frase quita la variante entera** (cantada + respuesta), y se filtra por texto en todas
  partes: cantadas, respuestas, terminaciones y gritos sueltos. Cambiar: `permes` en `js/motor.js`.
- **Boton principal unico (espacio).** En manual es "Seguent"; en automatico, "Pausa / Continua".
  Cambiar: `seguent()` en `js/app.js`.
- **Automatico:** siguiente bola = lo que llegue mas tarde entre el intervalo y el final de la cantada + 1 s.
  Cambiar: `proxima` en `bola()`.
- **Desfes** devuelve la ultima bola y sera la proxima en salir; en automatico deja la partida en pausa.
- **Cantada cortada** por una picada mala o una recarga: al seguir se repite el numero, por si no se oyo.
- **El numero, una vez por bola**, tambien en las dos primeras: repetirlo cansaba. Si la cantada ya lo dice (`diuNumero` en
  `data/dites.json`) no se anade; si no, se remata con el. Un test lo cuenta en 200 partidas. Cambiarlo: final de `cantada()` en `js/motor.js`.
- **Bote a la baja:** si el % da fracciones de centimo se redondea hacia abajo. El resto del reparto se muestra.
- **"Petit" y "Pelat"** al cantar solo el numero en 1-9 y decenas: audios nuevos `petit-NN` y `pelat-NN`.
- **Los 90 numeros tienen dita.** Si un numero se queda sin
  variantes por el filtro, se canta solo el numero y nadie responde.
- **Modalidad Valles:** la primera picada comprueba 5 numeros; la segunda es la plena. El reparto, en "Modalidades".
- **"Torna a la comprovacio"** en la pantalla del premio, por si se pulsa "Es ben bona!" sin querer.

## Tecnica

- **`audio/manifest.json`** es `{versions, audios}`: una huella por grupo (comunes y cada lloro). Al cambiar un audio, los
  moviles vuelven a bajar solo ese grupo. `./arrenca.sh` lo rehace siempre (`tools/manifest.py`), asi que basta con
  copiar ficheros, tambien voces reales en `audio/propi/`.
- **Murmullo:** el bucle se recorta y se funde consigo mismo al cargar, y suena en dos capas desfasadas a
  distinta velocidad. Por que: algunos navegadores anaden silencio al decodificar mp3. Cambiar: `js/so.js`.
- **`?prova=N`** acelera reloj y audio N veces y expone `window.prova`. Solo existe en `dist-prova/`, donde `tests/entorn.js` sustituye a `js/entorn.js`; en `dist/` no hay rastro.
- **Letra Alfa Slab One** incluida en `fonts/` (licencia OFL), para no depender de internet.

## Voces

- **Matxa-TTS v2 en lugar de Piper** para el lloro y la sala. Es un solo fichero ONNX, sin dependencias
  raras. Cambiar: `recepta` de cada lloro en `data/lloros.json`; la sala, `LIDERS` en `tools/sala.py`.
- **Los identificadores de voz del README de Matxa estan al reves**: la 2 mide 107 Hz (hombre) y la 3
  171 Hz (mujer). En `tools/matxa.py` se usa lo medido.
- **Fuera el efecto "cantado"** en las voces nuevas (el avi Cisco y la Montse lo conservan). Con la misma voz (Pau) y 12 frases, la probabilidad que Whisper da al texto
  caia de 0,30 a 0,10 al aplicarlo. Tambien se probo subir el tono hacia un grito: siempre restaba. Queda voz
  a velocidad 0,8, con filtro de microfono, compresion y poco eco. Precio: es menos "cridaner".
  Cambiar: `to` (tono) y `eco` en `RECEPTA`.
- **El lloro nunca cambia de voz** entre audios, aunque otra puntue mejor en una frase: pareceria otra
  persona en cada bola.
- **La sala** (`tools/sala.py`): un grito suelto lo dice una sola persona; una respuesta, una voz clara y dos detras, que empiezan
  y acaban con ella. Cada una va a -17,5 dB, para que juntas no pasen de -14. La multitud la pone el murmullo.
  `pagui`, `pagui2`, `afaiteu` y `canvi` los grita toda la sala, con esa misma receta.
- **Manda lo que el usuario ha escuchado** (`review/resultat-sala.txt`), no la nota de Whisper, que solo descarta lo que no se
  entiende. De la primera tanda le sonaban bien 36 de 46 con la voz cantada de la Montse (cant/O), 32 de 73 con la base
  de la Remei y 3 de 21 con la del Cisco.
- **Lidera siempre cant/O**, con ocho variaciones suaves de tono y formantes (`GENT`, de 0,9 a 1,1), y las dos voces de detras van
  cambiando. En castellano, sharvard-d o sharvard-h, nunca davefx. Las 75 que ya le sonaban bien conservan su toma y su voz.
- **Final cortado**: el recorte se paraba en -34 dB y se comia unos 90 ms; ahora llega a -50 dB. Ademas el final se apaga con eco de sala y
  quedan 150 ms de silencio (`cua` en `tools/sala.py`). A las 75 buenas se les ha puesto esa cola sobre la misma toma.
- **Quitadas tras la segunda escucha** (`review/resultat-sala-2.txt`), sin regenerar: "Que es tapi!", "TV3!", "Trempa, trempa!", "Six-seven!",
  "Remena, remena, nena!" y "Vuitanta mil!"; antes, "Mil u!" y "Mil quatre!". Las "mil" quitadas estan en `mil.tretes` de `dites.json`; en
  las demas, la cantada se queda sin respuesta. "Six-seven!" era la unica frase sin fuente, asi que ese interruptor tambien se va.
- **La g suave se pierde** ("begui" suena a "vegi"): es el modelo de Piper, no la transcripcion. Se fuerzan los fonemas con g dura (campo
  `fonemes` en `tools/tria.json`). En la voz de la Remei se dice una palabra detras y se corta en la pausa (`darrere`).
- **"Que ruli el haixix!" eliminada** por decision del usuario.
- **Una palabra sola** se genera dentro de una frase ("I la sala diu, pico!") y se recorta por la pausa; si no, repetida dos veces.
- **Grafias para el TTS** en `GRAFIES` ("No't moguis!"). En pantalla sale siempre el texto original.
- **La sala no lleva filtro de microfono ni compresor**: es publico, no lleva micro.
- **Se han rehecho todas las respuestas**, no solo las de nota menor de 0,6: las otras seguian con cinco voces detras y lideres
  descartados, y se habria notado la mezcla. Las anteriores estan en git.
- **Fuera el insulto etnico documentado al 5**: en una web publica no lo queremos. «Er cinco!» se queda, con su otra respuesta o sin ninguna.
- **Medida con Whisper large-v3-turbo**, con el murmullo mezclado a 7 dB por debajo. La nota es la media
  de dos cosas: parecido de la transcripcion y probabilidad del texto esperado. Solo sirve para comparar.
- **El murmullo y los efectos no se han tocado**: ya gustaban.
- **Volumen del murmullo: +5 dB** respecto a la primera version. Las voces de Matxa suenan mas fuertes que las antiguas y habia
  quedado 12-13 dB por debajo del lloro, no los 7 previstos. Un test lo vigila. Cambiar: `MURMURI` en `js/so.js`.
- **`tools/tria.json`** guarda la receta ganadora de cada audio. Matxa no admite semilla: al regenerar sale
  una toma parecida, no identica.

## Frases (revision)

- **Cada respuesta va con su cantada**, segun lo leido en las fuentes. Lo dudoso esta en `review/frases.md`.
- **Voz espanola** para las frases en castellano o andaluz: campos `idioma` y `respostaIdioma`. Piper `davefx`
  (CC0) y `sharvard` (CC BY 3.0). «Vicentet» se queda en catalan. Precio: el lloro cambia de timbre en esas
  frases. Cambiar: quitar `idioma` en `dites.json` y regenerar.

## Origen de las frases

- **`fonts` sustituye a `origen`.** Cada frase lleva todas las paginas donde se ha leido. Suena si alguna esta activa
  y no se ha quitado. Peso triple si alguna es de Terrassa. Cambiar: `fonts` en `data/dites.json`.
- **`app`** es la frase de oficio inventada para que la app funcione: siempre activa y sin interruptor.
- **Desactivadas de serie:** sin fuente, Diari Foll, Babel y Bloc amb swing. Viquipedia, festes.org y Jan Grau, activas.
- **«Tria les dites» quita una pareja concreta** (cantada y respuesta), no las dos por separado. Se guarda en la misma
  lista que «Frases de la partida», donde aparece como «Altres que heu tret».
- **Los millares** (mil u, vint mil) y «el germa gran» tambien siguen el filtro.
- **«En juguen N»:** el lloro lo dice al empezar (2 a 200, frase entera) y la sala protesta. Lo de anunciarlo y la
  protesta esta en Records de Terrassa; las dos frases de protesta son de la app. Mas de 200: solo en pantalla.
  Cambiar: interruptor en Ajustos.

## Personajes

- **Seis lloros en `data/lloros.json`**, cada uno en `audio/lloros/<id>/` con su `retrat.svg`. Para anadir otro: carpeta,
  entrada; `./arrenca.sh` rehace la lista. Si faltan audios y la ficha tiene `recepta`, los crea `python tools/gen_audio.py`.
- **Son inventados.** Dibujos propios en SVG; ni nombre ni cara de un lloro real.
- **L'avi Cisco y la Montse son los audios originales**, sacados del primer commit sin regenerar. Solo se han creado con
  aquella receta (`motor: original`) los que faltaban.
- **Voces cerradas: los seis lloros y la sala no se "mejoran" ni se regeneran.** Decision del usuario: los ha escuchado y elegido.
  Los lloros llevan `"fixat": true` en `data/lloros.json` y la sala esta en `FIXATS` (`gen_audio.py`): ni `check_audio.py --millora` ni
  `gen_audio.py --tot` rehacen sus audios; solo se crearia uno que faltara. Cambiar: quitar la marca.
  La Remei se queda con los del commit del punto 3; lo rehecho despues se descarto.
- **La Montse es la voz por defecto** y sale la primera. Antes lo fueron la Neus y la Remei. No se guardaba si el lloro era elegido o el de por defecto, asi que
  quien tenga la Remei pasa una sola vez a la Montse; si la vuelve a elegir, se queda. Cualquier otro lloro guardado se respeta. Cambiar: `lloro` en `prefs` (`js/app.js`).
- **Murmullo solo en la partida.** Hay uno solo (`murmuri(si)` en `js/so.js`): si se vuelve a entrar mientras se apaga, sube el mismo; si se sale mientras se baja,
  no llega a sonar. Al ir a cartillas a media frase, el lloro la acaba; los gritos sueltos se cortan.
- **Silenciar** (`prefs.so`): "sense xivarri" quita el murmullo, los gritos al azar y el ruido de mesa entre bolas, y la sala no pide "Remena!".
  Quedan las respuestas, la protesta del principio, el grito de "Canvi de lloro!" y todo lo de la picada, porque contestan a algo. "Tot en silenci" baja la
  salida a cero pero la partida sigue al mismo ritmo; solo vale dentro de la partida, porque en el inicio no hay boton y las muestras se tienen que oir.
- **"Juga" lleva a la configuracion** (o a la partida a medias), no empieza sola: hay que decir cuantos juegan antes de cantar "En juguen N!".
- **Cartillas durante la partida**: el lloro acaba la frase y espera; al volver sigue solo. Esta en Ajustos, que es el menu de la partida.
- **Voces elegidas a ciegas por el usuario** (`tools/compara.py`, ya borrada de `review/`): Neus se queda como estaba; Ramon, sin ralentizar y sin filtro de
  microfono ni compresor. En una segunda comparativa, con el murmullo de fondo: la Remei se queda como estaba, y Biel, igual pero algo mas lento (`esc` 1,15) para que vocalice. Cambiar: `recepta` en `data/lloros.json` y regenerar los audios de ese lloro.
- **Silencio antes de la voz**: Matxa a veces suelta un chasquido de 20 ms y calla hasta un segundo antes de hablar, y el lloro entra tarde. En Biel se ha quitado al generar
  (`inici` en `tools/cadena.py`), y por eso sus `llarg-NN` ahora si arrastran la decena; los finales no se tocan. En la Neus, la Remei y Ramon se ha cortado el mp3 ya hecho, por tramas y sin
  recodificar (`tools/talla_inici.py`): lo que queda es identico, muestra a muestra. Quedan unos 30 ms antes de la primera consonante.
- **El castellano de la Remei**: "Er cinco!", "La nina bonita!" y "El gato negro!" con su propia voz (`castella.propia`); las otras cinco, con la
  espanola (sharvard-d), porque con la suya sonaban a robot. Los demas usan siempre la voz espanola: lo ha elegido el usuario.
- **Audios a 96 kb/s**, no a 48: emborronaba las consonantes (medido en la sala, la nota sube de 0,37 a 0,45). Siempre desde el sonido original,
  nunca de mp3 a mp3. **Cisco, Montse y Remei siguen a 48**: no hay original y al regenerar sale otra toma.
- **Ocho cantadas de Cisco y Montse con la g mal dicha**: el usuario autoriza cambiar solo esas. Misma receta con `fonemes` (g dura forzada) y, en la
  segunda version, `lent` 1,12. Elegidas cuatro (`review/resultat-sala-4.txt`). El saludo de la Neus es ahora "Soc la Neus. Guixes a punt!".
- **Ditas desactivadas para un solo lloro** (`noDiu` en `data/lloros.json`): Cisco no canta "La gran enganyifa!" ni "La guerra civil!"; la Montse, ni
  "La guerra civil!" ni "La nostra guerra!". Ninguna version sonaba bien. Usan otra variante o cantan solo el numero, y en "Tria les dites" el
  boton sale apagado. Los demas lloros las cantan. Cambiar: quitar la entrada y poner el audio, o grabarlo en `audio/propi/`.
- **El lloro no se pisa ni 1 ms**: `so.js` guarda cuando acaba su ultima frase (`fiLloro`) y la siguiente no empieza antes. El reloj de Web Audio puede ir algo atrasado al avisar del final.
- **`.lloro[data-id]` son las tarjetas** de elegir lloro. Los botones de "Tria les dites" y los bocadillos tambien llevan la clase `lloro`: sin el `data-id`,
  pasar por esa pantalla dejaba muda la partida siguiente.
- **Mismo volumen**: `guany` (en dB) se ha medido con ebur128 sobre los 90 numeros de cada uno. Se aplica al reproducir.
- **Si a un lloro le falta un audio**, usa otra frase o canta solo el numero.
- **Sin internet**: los audios comunes y los del lloro elegido se guardan solo si se pulsa el boton, que dice cuanto pesan (8 a 18 MB). Por que: gastar
  datos moviles sin avisar no esta bien. Cambiar: `pintaOffline` en `js/app.js` y `sw.js`.

## Canvi de lloro

- **Mientras se elige no sale ninguna bola.** El lloro acaba la frase, la sala grita y el director espera a que se cierre
  el dialogo. Cambiar: `canvi()` y `director()` en `js/app.js`.
- Tambien se puede cambiar desde Ajustos; entra al cerrar el dialogo.

## Cartillas

- **Diez columnas que bajan por tres cajas**, como el carton descrito en Records de Terrassa (3a parte) y en el Inventari del
  Patrimoni Immaterial. Los numeros van desordenados dentro de la columna, como en el ejemplo del Inventari.
- **Primera veu:** los pelats (10, 20... 90) van juntos en una columna. Asi salen las 27 columnas puras y 3 mezcladas.
- **Son distintas** si cambia alguna caja, no si solo cambia el orden. Cada impresion genera cartillas nuevas.
- **Cada hoja es un solo SVG en milimetros.** Por que: con tablas HTML desaparecian lineas al imprimir; asi cada linea se traza una
  vez (0,3 mm o mas), nada se parte entre paginas y los colores salen sin activar los graficos de fondo.
- **La hoja mide 190 x 270 mm**, no todo el A4: cabe con margenes de 10 mm, y WebKit amplia un 2 % al imprimir.
- **Con 12 caixas por A4 van 3 x 4**, para que las casillas sean casi cuadradas. Entre caixas hay 6 mm: 3 a cada lado del corte.
- **"Quantes" cuenta siempre cartillas de 6 caixas**, tambien para recortar; la 19-3 es la tercera caixa de la cartilla 19.
- **La vista previa es la primera hoja real.** Tras imprimir se sortean otras.
- **Estilos**: dibujos propios, solo en marco, cabecera y pie. Mucho contorno y poco relleno, para gris y para gastar poca tinta.
- **Numero de la cartilla**: arriba a la derecha, en una chapa propia de cada estilo (`xapa` en `js/dibuixos.js`), con "Cartilla" al lado o debajo. Ningun otro dibujo lleva numero.
- **Quinto por defecto** (antes, Blanc i negre). El estilo se guardaba aunque nadie lo hubiera elegido, asi que no se distingue: quien tenga Blanc i negre guardado pasa
  una sola vez a Quinto; si lo vuelve a elegir, se queda. Nadal y Festa se respetan. Igual que se hizo con la Montse.
- **WebKit se prueba con el del sistema** (`tests/webkit_pdf.swift`), porque Playwright solo hace PDF con Chromium.
- Cambiar: `js/cartilles.js` (reglas y medidas) y `js/dibuixos.js` (estilos).

## Atras, premio y buscador

- **Atras nunca anade entradas para quedarse**: vuelve adelante con `history.go`. Chrome se salta las entradas anadidas sin un toque, y se saldria de la web.
- **Al salir de la partida se guarda**, no se borra: por eso la pregunta es distinta de la de "Nova partida". Adelante no hace nada.
- **Premio sin pregunta**: "Nova partida" lleva al inicio y el premio sigue ahi hasta que empieza otra. Deshacer molesta menos que confirmar. Los toques dobles se ignoran 0,8 s.
- **Buscador**: una cifra busca solo ese numero; un texto, todas sus palabras en cualquier orden. En `/dites/` las picantes no se abren solas: se dice cuantas hay.

## Modalidades

- **Valles: 20 % para el quinto y el resto para la plena.** Es una eleccion nuestra: no se ha encontrado documentado. La
  pantalla lo dice. Se cambia con un deslizador (0-50 %).
- **El centimo que no se puede partir va a la plena.** Al pagar el quinto su importe queda fijado aunque se cambie el ajuste.

## Web publica

- **`dist/` con lista de permitidos**, no de excluidos: lo que no esta escrito en `tools/publica.mjs` no sale. Un test falla si se cuela algo.
- **Huella en la ruta** (`/v/<huella>/`, `/audio/<version del grupo>/`) y no en cada nombre: los modulos se importan entre si sin reescribir nada.
  Precio: al cambiar una linea se vuelve a bajar todo el codigo (unos 60 kB comprimidos). Los audios, solo los del grupo que cambia.
- **Paginas estaticas escritas a mano** en `web/` y rellenadas con los datos: se leen sin JavaScript.
- **Picantes e insultos** de `/dites/`, en un desplegable al final con contexto. Los de bebida no: son «La cerveseta!» y poco mas.
- **`/cartilles/` y la pantalla de cartillas de la app son el mismo codigo** (`js/generador.js`), y recuerdan lo mismo.
- **localStorage se valida campo a campo** (`js/desat.js`). Una partida que no cuadra se descarta entera: mejor no ofrecerla que cantar mal.
- **Cabeceras repetidas en cada `location`** de `deploy/plesk-nginx.conf`: un `add_header` dentro anula los de fuera. Un test compara las copias.
- **La demo** (`demo-lloro.mp3`) y `RESUMEN.md` no van al repo publico: una sobra y el otro son notas de trabajo.
- **Auditoria**: que se reviso y que se arreglo, en `AUDITORIA.md`.
- **Sin red la partida no se para**: sale un aviso en una franja y los numeros siguen saliendo.
- **La fuente se sirve entera** (35 kB): recortada seria una version modificada, y la OFL no deja llamarla igual.
- **Se sube en tres pasadas** (`DEPLOY.md`): primero lo que lleva huella, luego las paginas, y lo viejo se borra al final.
- **Cada audio de la sala, de un solo motor**: Piper (corpus CC BY-SA) y Matxa (no comercial) no se mezclan. Habia 87 con lider de Piper y Matxa detras; rehechas con el mismo
  lider y receta, y dos voces de Piper detras (`FONS` en `tools/sala.py`). El usuario las ha escuchado y aprobado (`review/resultat-veus.txt`). Un test lo vigila.
- **La release lleva el dominio original** en `canonical`, sitemap y pie de las cartillas, a proposito: quien la ponga en otro dominio es una copia. Para cambiarlo, `DOMINI` en `js/lloc.js` y regenerar.
- **Sin Pillow en las pruebas**: las capturas las descodifica el propio navegador y los PDF van directos a numpy.
