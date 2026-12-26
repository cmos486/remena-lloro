"""audio/manifest.json: la llista d'audios i una empremta per grup (comu i cada lloro).
Nomes biblioteca estandard: arrenca.sh el refa sempre, i aixi n'hi ha prou d'afegir fitxers a audio/.
"""
import os, re, json, hashlib
AUDIO = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'audio')


def escriu_manifest():
    L = sorted(os.path.relpath(os.path.join(d, x), AUDIO)[:-4].replace(os.sep, '/') for d, _, q in os.walk(AUDIO) for x in q if x.endswith('.mp3'))
    H = {}
    for k in L:
        g = re.match(r'(?:propi/)?lloros/([^/]+)/', k); h = H.setdefault(g[1] if g else 'comu', hashlib.sha1())
        h.update(k.encode())
        with open(f'{AUDIO}/{k}.mp3', 'rb') as f: h.update(f.read())
    with open(AUDIO + '/manifest.json', 'w') as f: json.dump({'versions': {g: h.hexdigest()[:12] for g, h in H.items()}, 'audios': L}, f, indent=0)
    return len(L)


if __name__ == '__main__': print(escriu_manifest(), 'audios')
