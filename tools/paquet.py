"""El zip de la release: dist/ i el que cal per posar-la en un altre servidor. Nomes biblioteca estandard.
Us: python3 tools/paquet.py v1.2.3        amb dist/ ja generada (node tools/publica.mjs). Escriu a paquet/ el zip, el seu .sha256 i notes.md
"""
import hashlib, os, re, shutil, sys, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = R + '/paquet'
NGINX = """# Exemple per a nginx: tot aixo va dins del "server { }" del vostre domini, que ha de tenir, a mes del certificat:
#     root /ruta/a/dist;
#     index index.html;
# Si feu servir Plesk, enganxeu-ho a les "Directives addicionals de nginx", com diu mes avall.
#
"""
# la primera linea de les notes: GitHub hi afegeix sempre els "Source code" i la gent els confon amb la web
PRIMER = '**Per posar-la al vostre servidor, baixeu {zip}. Els «Source code» són el repositori sencer: no us calen.**\n\n'
AVIS = """
## Llicències

El codi és MIT. **Els àudios no: no es poden fer servir amb finalitats comercials.** Els fets amb Matxa-TTS ho prohibeixen expressament i la resta tenen condicions pròpies. Tot el detall és a `LICENSES.md`, dins del zip.

## Com es posa

Baixeu `{zip}`, descomprimiu-lo i copieu el contingut de `dist/` a l'arrel d'un domini o subdomini. `LLEGIU-ME.txt` ho explica en català i en castellà. Per comprovar la baixada: `shasum -a 256 -c {zip}.sha256`.
"""


def notes(v, nom):
    t = open(R + '/NOVETATS.md', encoding='utf-8').read(); m = re.search(rf'^## {re.escape(v)}\n(.*?)(?=^## |\Z)', t, re.S | re.M)
    if not m or not m[1].strip(): sys.exit(f'NOVETATS.md no te cap apartat "## {v}"')
    return PRIMER.format(zip=nom) + m[1].strip() + '\n' + AVIS.format(zip=nom)


def fes(v):
    if not re.fullmatch(r'v\d+\.\d+\.\d+', v): sys.exit(f'versio no valida: {v} (ha de ser vX.Y.Z)')
    if not os.path.exists(R + '/dist/index.html'): sys.exit('falta dist/: node tools/publica.mjs')
    arrel = f'remena-lloro-web-{v}'; nom = arrel + '.zip'; text = notes(v, nom); shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
    F = {f'dist/{os.path.relpath(os.path.join(d, f), R + "/dist").replace(os.sep, "/")}': os.path.join(d, f) for d, _, q in os.walk(R + '/dist') for f in q if f != '.DS_Store'}
    F |= {'LICENSE': R + '/LICENSE', 'LICENSES.md': R + '/LICENSES.md', 'LLEGIU-ME.txt': R + '/deploy/LLEGIU-ME.txt'}
    C = {k: open(p, 'rb').read() for k, p in F.items()}; C['nginx-exemple.conf'] = (NGINX + open(R + '/deploy/plesk-nginx.conf', encoding='utf-8').read()).encode()
    C['LLEGIU-ME.txt'] = b'\xef\xbb\xbf' + C['LLEGIU-ME.txt'].replace(b'\n', b'\r\n')       # que el Bloc de notes de Windows hi vegi els accents
    with zipfile.ZipFile(f'{D}/{nom}', 'w') as z:
        for k in sorted(C):
            i = zipfile.ZipInfo(f'{arrel}/{k}', (2026, 1, 1, 0, 0, 0)); i.external_attr = 0o100644 << 16; i.create_system = 3      # dates fixes: el mateix contingut fa el mateix zip
            z.writestr(i, C[k], zipfile.ZIP_STORED if k.endswith(('.mp3', '.png', '.woff2')) else zipfile.ZIP_DEFLATED)
    h = hashlib.sha256(open(f'{D}/{nom}', 'rb').read()).hexdigest(); open(f'{D}/{nom}.sha256', 'w').write(f'{h}  {nom}\n'); open(D + '/notes.md', 'w', encoding='utf-8').write(text)
    print(f'{nom}: {len(C)} fitxers, {os.path.getsize(f"{D}/{nom}") / 1e6:.1f} MB, {h}')


if __name__ == '__main__': fes(sys.argv[1] if len(sys.argv) > 1 else '')
