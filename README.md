# Remena, lloro!

El lloro del quinto de Terrassa, al navegador: canta els 90 números amb dites, la sala li respon i vosaltres hi poseu les cartilles i les guixes.

**[remena-lloro.cmos486.es](https://remena-lloro.cmos486.es)**

![Una partida: surt el 40, el lloro canta «Pelat quaranta!» i la sala respon](docs/partida.png)

| Inici | Les dites, amb la font | Cartilles per imprimir |
|---|---|---|
| ![Pantalla d'inici al mòbil](docs/inici.png) | ![Les dites del 22 i del 23](docs/dites.png) | ![Vista prèvia d'un full amb dues cartilles](docs/cartilles.png) |

## Què fa

- Treu les boles sol o quan ho demaneu, amb sis lloros de veu sintètica, respostes de la sala i xivarri de fons.
- «HAN PICAT!» el fa callar de cop. Repassa la caixa número per número i diu què s'emporta qui guanya. El pot és simulat: **no hi ha diners reals**.
- Es poden treure les dites picants, triar de quines fonts surten i jugar a la manera de Terrassa (només plena) o del Vallès (quinto i plena).
- Fa cartilles en A4 de primera veu, de segona veu o a l'atzar.
- Funciona sense internet si deseu els àudios. Sense comptes, galetes, analítica ni tercers.

## Posa-la al teu servidor

1. De l'**[última release](https://github.com/cmos486/remena-lloro/releases/latest)**, baixeu `remena-lloro-web-vX.Y.Z.zip` (a la v1.0.0 es diu `remena-lloro-v1.0.0.zip`) i descomprimiu-lo. **Els «Source code» són el repositori sencer: no us calen.**
2. Copieu el contingut de `dist/` a l'arrel d'un domini o subdomini. No va dins d'una subcarpeta. No cal PHP ni base de dades.
3. Activeu HTTPS: cal per desar-la i jugar sense internet.

Al zip hi ha un `LLEGIU-ME.txt`, en català i en castellà, i un exemple de configuració per a nginx. **Els àudios no es poden fer servir amb finalitats comercials.**

**Amb el vostre domini.** El zip funciona tal com és a qualsevol domini, però el `canonical`, el `sitemap.xml` i el peu de les cartilles diuen `remena-lloro.cmos486.es`. És expressament: els cercadors entenen que la vostra és una còpia i envien la gent a l'original. Si voleu que hi surti el vostre, canvieu `DOMINI` a `js/lloc.js`, que és l'únic lloc on és escrit, i torneu a generar `dist/` (cal Node 22 o més):

```sh
git clone https://github.com/cmos486/remena-lloro && cd remena-lloro
# a js/lloc.js:  export const DOMINI = 'quinto.exemple.cat';
node tools/publica.mjs      # deixa la web a dist/
```

## Arrencar-lo en local

Calen Node 22 o més i Python 3. No hi ha dependències ni compilació.

```sh
./arrenca.sh          # genera dist/ i l'obre a http://localhost:8099
node --test tests/*.test.mjs
```

Les proves de navegador necessiten Playwright (`pip install -r tests/requirements.txt && playwright install chromium`):

```sh
python tests/navegador.py
```

## Com està fet

HTML, CSS i JavaScript sense cap framework. `tools/publica.mjs` genera `dist/`, que és l'únic que es publica. [DEPLOY.md](DEPLOY.md) explica com es puja i com es fa una release, [NOVETATS.md](NOVETATS.md) què canvia a cada versió, [DECISIONS.md](DECISIONS.md) per què és com és i [AUDITORIA.md](AUDITORIA.md) què s'ha revisat.

**Hi falta una dita o n'hi ha una de malament?** Obriu una incidència amb la pàgina o el lloc on la canten. Si voleu posar-hi veus de debò, qualsevol gravació a `audio/propi/<mateixa ruta>.mp3` passa davant de la sintètica.

## Llicències

El codi és [MIT](LICENSE). **Els àudios no**: els fets amb Matxa-TTS només es poden fer servir sense ànim de lucre. Tot el detall és a [LICENSES.md](LICENSES.md).

Projecte personal i no comercial, sense vinculació amb cap entitat que organitzi el quinto.

---

## En castellano

*Remena, lloro!* hace de «lloro», el cantador del Quinto de Terrassa, un juego navideño parecido al bingo. Canta por los altavoces los 90 números con sus dichos en catalán y la sala responde, mientras la gente juega con cartillas de papel, que también se pueden imprimir desde la web. Funciona en el navegador, sin cuentas, sin cookies y, si se quiere, sin internet. Para ponerla en tu servidor, baja `remena-lloro-web-vX.Y.Z.zip` de la [última release](https://github.com/cmos486/remena-lloro/releases/latest) (en la v1.0.0, `remena-lloro-v1.0.0.zip`): trae las instrucciones en castellano. Los «Source code» son el repositorio entero: no hacen falta. No es un sitio de apuestas: no hay dinero real. El código es MIT; los audios tienen sus propias licencias, y los hechos con Matxa-TTS no permiten uso comercial.
