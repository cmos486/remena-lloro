# Auditoria abans de publicar

26 de desembre de 2026. Cinc revisions independents sobre `dist/`, servida amb nginx i les directives de `deploy/plesk-nginx.conf`: usabilitat, disseny, accessibilitat, seguretat i privacitat, i SEO, català i llicències. Cada troballa s'ha contrastat amb el codi o amb una prova abans de tocar res, i després hi ha hagut una segona passada sobre el que s'havia arreglat.

## Greus

| Què passava | Prova | Solució |
|---|---|---|
| Amb el mòbil de costat, o ampliant al 200 %, no es veia el número | A 844x390 l'escena feia 0 px | Escena i tauler de costat; ara la fitxa fa 185 px |
| En un mòbil dret amb les barres del navegador, el número quedava minúscul | A 390x664, 46 px | Controls compactes i un mínim per a l'escena: 165 px |
| Un doble clic a «HAN PICAT!» donava la partida per bona | A 1920x1080, dos clics en 0,3 s | Els botons nous no fan cas dels tocs durant 0,8 s |
| «Comença la partida» esborrava una partida a mitges sense avisar | Recarregar i prémer | Demana confirmació |
| Sense internet, l'avís tapava el número | Tallant la xarxa a 390x844 | Franja pròpia, fora de l'escena |
| Ctrl+P treia un full en blanc | PDF de les cinc pàgines | S'imprimeix el text, o les cartilles que es veuen |
| El premi es deia modal, però el teclat anava als botons tapats | Tabulador després de «És ben bona!» | La resta queda inert, amb focus i Escape |
| El focus es perdia en canviar de pantalla | `activeElement` era `body` | Va al títol de cada pantalla |
| Les dreceres d'una lletra no es podien treure (WCAG 2.1.4) | «H» amb el focus a Ajustos | Interruptor a «Volum i altres» |
| Un número marcat només es distingia pel color | Contrast 1,04:1 entre verd i vermell | Vora blanca, i ✓ en pantalla gran |
| El focus gairebé no es veia sobre crema | 1,51:1 | Contorn fosc, 12,8:1 |

## Mitjanes

| Què passava | Solució |
|---|---|
| Durant una pujada les pàgines noves podien arribar abans que els seus fitxers | Tres passades de `rsync` a `DEPLOY.md`: unes 2.400 comprovacions durant la simulació, cap de trencada |
| Una partida oberta es quedava sense veu si s'esborrava la versió vella | L'avís demana recarregar; la partida no es perd |
| Una picada per error només es desfeia amb «Afaiteu-lo!» | «Ha estat sense voler» |
| Un doble toc a «Afaiteu-lo!» premia «Desfés» o «Nova» | La mateixa espera de 0,8 s |
| Recarregar amb el premi a la pantalla el feia perdre | «Torna al premi» |
| Costava trobar com treure les dites picants | «Partida familiar», a dalt de tot |
| «Comença la partida» era dues pantalles avall | Al costat del pot |
| Amb Ajustos obert continuaven sortint boles | El lloro s'espera |
| A la tele, la lletra secundària no es llegia a 3 m | Tauler, últimes boles, pot i comptador més grans |
| Un premi de quatre o cinc xifres sortia de la pantalla | La lletra s'hi adapta |
| Amb l'ordinador molt carregat, el soroll de la fitxa podia sonar després de la dita | El lloro s'espera que la fitxa estigui baixada |
| La portada saltava en carregar (CLS fins a 0,62) | Lloros i modalitat ja són a l'HTML: CLS 0 |
| Botons desbordats entre 900 i 1024 px | Tecles amagades per sota de 1200 px |
| Imprimir després de canviar opcions treia les cartilles d'abans | Es preparen just abans d'imprimir |
| El lector de pantalla podia no dir el número | Regió pròpia que sempre el diu |
| «Altra» buida no deia res | Camp obligatori |
| Contrast de vores, dites apagades, tecles i import | Colors més foscos |
| La portada prometia dites de Terrassa per als 90 números, i 40 no en tenen | «de Terrassa i d'altres llocs» |
| Barreja de «tu» i «vosaltres», i concordances | Corregit |
| «Ningú no treu les guixes» no ho sosté la font | Reescrit |
| La lletra era una versió retallada amb el nom reservat | Se serveix sencera |
| Faltaven alVoCat, Hi-Fi TTS i detalls d'atribució | Afegits a Crèdits i a `LICENSES.md` |

## Oberta

- **Barreja de veus de la sala.** 87 respostes sumen veus de Piper (corpus CC BY-SA) i de Matxa (no comercial). Si l'àudio heretés la llicència del corpus, les dues condicions no serien compatibles. No està clar que l'hereti. Es diu a Crèdits i a `LICENSES.md`.

## Lleus arreglades després

| Què passava | Solució |
|---|---|
| «Enrere» del navegador sortia de la web | Torna a la pantalla d'abans; de la partida se'n surt si es confirma, i queda desada |
| `/dites/` era molt llarga i no tenia cercador | Cercador per número o text, sense accents ni majúscules |
| «Nova partida» a la pantalla del premi el feia perdre | El premi es guarda fins que en comença una altra: «Torna al premi» |
| Canviar la modalitat a l'inici canviava l'import d'un premi ja donat | El premi final ja no depèn dels ajustos |
| La serpentina de l'estil Festa fregava un rètol, i altres dibuixos, el marc o una caixa | Dibuixos més petits; una prova mesura la distància en els tres estils |

## Lleus que s'han deixat

- L'app no té un `h1` a cada pantalla.
- `/index.html` també respon, amb la canònica ben posada.
- Sense so, la primera bola triga uns segons més.

## Sense provar

Aparells reals, Safari i Firefox (tret de la impressió, provada també amb WebKit), lectors de pantalla reals, impressora física i un Plesk de debò.
