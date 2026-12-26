# Publicar-ho a Plesk

Es puja només `dist/`. No hi ha res per executar al servidor.

## 1. Generar i provar

```sh
./arrenca.sh                      # genera dist/ i el serveix a http://localhost:8099
node --test tests/*.test.mjs      # comprova que a dist/ no s'hi cola res
```

## 2. Configurar el domini a Plesk (un sol cop)

1. **Certificat SSL/TLS**: Let's Encrypt. Activeu-hi la redirecció de HTTP a HTTPS i HSTS. No són a les directives expressament: se n'encarrega Plesk. Comenceu HSTS amb un termini curt i allargueu-lo quan tot vagi bé.
2. **Configuració d'Apache i nginx**: desactiveu el **mode proxy**. Així nginx serveix els fitxers directament i manen les nostres capçaleres; amb el mode proxy actiu, les pàgines passarien per Apache.
3. A la mateixa pantalla, enganxeu tot `deploy/plesk-nginx.conf` a **Directives addicionals de nginx**. No porta `server` ni `location /`. Plesk valida la configuració en desar: si es queixa d'una directiva `gzip`, `charset` o `server_tokens` duplicada, traieu només aquella línia.
4. **Configuració d'allotjament**: desmarqueu «Documents d'error personalitzats» («Documentos de error personalizados» en castellà). Si està marcat, Plesk hi posa les seves pàgines d'error i no surt la nostra 404.
5. No activeu la caducitat de fitxers estàtics (`expires`) de Plesk: sortirien dues `Cache-Control` que es contradirien. I desactiveu les estadístiques web (AWStats o Webalizer): la pàgina diu que no té analítica.
6. No toqueu els «Fitxers d'índex»: `index.html` hi ha de ser.

## 3. Pujar

Ompliu usuari i servidor. Són tres passades, en aquest ordre: si es puja tot de cop, les pàgines noves poden arribar abans que els seus fitxers i la web es veu trencada una estona.

```sh
D=USUARI@SERVIDOR:httpdocs
rsync -avz --exclude='.DS_Store' dist/v dist/audio $D/                 # 1. el nou, al costat del vell
rsync -avz --exclude='.DS_Store' dist/ $D/                             # 2. les pàgines
rsync -avzn --delete --exclude='.well-known' --exclude='.DS_Store' dist/ $D/   # 3. treu el vell: només ensenya què faria
```

La tercera, repetiu-la sense la `n` quan hàgiu mirat la llista. Si pot ser, l'endemà: qui tingui una partida oberta amb la versió vella seguirà sentint-la.

`--delete` esborra de `httpdocs/` tot el que no és a `dist/`, tret de `.well-known`, que és on Let's Encrypt renova el certificat. Si a `httpdocs/` hi ha res més que voleu guardar, copieu-ho abans.

## 4. Comprovar

```sh
W=https://remena-lloro.cmos486.es
curl -sI $W/ | grep -iE '^HTTP|content-security|nosniff|referrer|permissions|cache-control|strict'
curl -sI $W/dites/ | head -1                       # 200
curl -sI $W/no-hi-es | head -1                     # 404
curl -s $W/no-hi-es | grep -c 'Remena, lloro!'     # 1 o més: és la nostra pàgina, no la de Plesk
curl -sI $W/app.webmanifest | grep -i content-type # application/manifest+json
A=$(cd dist && ls audio/*/fx/fitxa.mp3); curl -sI $W/$A | grep -iE 'content-type|cache-control'   # audio/mpeg, immutable
curl -sI $W/audio/ | head -1                       # 403: sense llistat
curl -sI http://remena-lloro.cmos486.es/ | grep -i location   # cap a https
```

**Sense internet:** obriu la web al mòbil, premeu «Desa la veu per jugar sense internet» i espereu «a punt per jugar sense internet». Poseu el mode avió, recarregueu i comenceu una partida: ha de cantar igual.

## Actualitzar

Torneu a fer els passos 1 i 3. HSTS surt a les pàgines, però no a `/v/`, `/audio/` i `/app.webmanifest`, que tenen capçaleres pròpies; n'hi ha prou, perquè val per a tot el domini. El codi i els àudios porten empremta a la ruta, així que no cal buidar cap memòria cau. Si algú té oberta una versió que ja heu esborrat, la pàgina li demana que la torni a carregar. La partida no es perd.

## Fer una release

1. Afegiu a `NOVETATS.md` un apartat `## vX.Y.Z`: són les notes.
2. Amb `main` en verd, pugeu el tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.

`.github/workflows/release.yml` passa les proves, genera `dist/`, fa `remena-lloro-web-vX.Y.Z.zip` amb el seu SHA256, el descomprimeix, hi juga una partida i, si tot va bé, el publica. Si res falla, no hi ha release. Per provar-ho abans en local:

```sh
node tools/publica.mjs && python3 tools/paquet.py vX.Y.Z     # escriu a paquet/
python tests/navegador.py paquet
```
