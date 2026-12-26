"""Comparativa a cegues de veus de lloros: escriu review/veus.html i review/veus/ (no van al repo). No toca l'app.
Us: python tools/compara.py
Vuit frases per versio, amb el murmuri de la sala de fons 7 dB per sota, com a la partida. La clau (quina opcio es quina recepta)
es a review/veus/clau.json: la pagina no la porta. Whisper nomes serveix per repetir una presa que no s'enten.
"""
import json, os, random, secrets, shutil
import multiprocessing as mp
import numpy as np
import soundfile as sf
import cadena as C
import gen_audio as G
import sala
DIR = G.ROOT + '/review/veus'
FRASES = ['num-67', 'dita-parellassa-de-vuits', 'num-43', 'dita-les-ulleres-de-la-paula', 'frase-remeno', 'dita-les-torres-bessones', 'saluda', 'frase-bona']
NET = dict(micro=False)
VERSIONS = {      # canvis sobre la recepta de data/lloros.json; None: l'audio publicat
    'remei': {'actual': None, 'esc 1.05': dict(NET, esc=1.05), 'esc 1.12': dict(NET, esc=1.12), 'esc 1.05 cantarella': dict(NET, esc=1.05, cant=dict(to=215, amt=.25, k=1.2))},
    'biel': {'actual': None, 'esc 1.15': dict(NET, esc=1.15), 'esc 1.15 presencia': dict(NET, esc=1.15, presencia=.7)},
}
MINIM, SEM = .45, .6       # per sota d'aixo una presa no s'enten i es repeteix
NIVELL = .15               # totes igual de fortes: que no guanyi la que crida mes


def fes(a): return G.fes(*a)
def llegeix(k): x, sr = sf.read(f'{G.AUDIO}/{k}.mp3'); return C.a_sr(x, sr)


def murmuri(segons=110):
    x = llegeix('fx/xivarri-bucle')[1500:-1500]; f = int(1.5 * G.SR); u = np.linspace(0, np.pi / 2, f)
    volta = x[:-f].copy(); volta[:f] = x[:f] * np.sin(u) + x[-f:] * np.cos(u); return np.tile(volta, 1 + segons * G.SR // len(volta))


if __name__ == '__main__':
    os.environ['FILS'] = '1'; import check_audio as K, oient
    P = {x['id']: x for x in G.LLOROS}; F = G.feines(); o = oient.Oient(); pool = mp.get_context('spawn').Pool(5)
    T = [(p, v, f'lloros/{p}/{q}', c) for p in VERSIONS for v, c in VERSIONS[p].items() for q in FRASES]; X, N = {}, {}
    for ronda in range(4):
        Q = [t for t in T if t[:3] not in X or (t[3] and (N[t[:3]]['nota'] < MINIM or N[t[:3]]['sem'] < SEM))]
        if not Q: break
        fets = iter(pool.map(fes, [(k, F[k], dict(G.recepta(k, F[k]), **c)) for _, _, k, c in Q if c], chunksize=1))
        L = [next(fets) if t[3] else llegeix(t[2]) for t in Q]
        for t, x, n in zip(Q, L, o.puntua([(x, G.SR) for x in L], [F[t[2]]['esperat'] for t in Q], [K.idioma(F[t[2]]) for t in Q])):
            if t[:3] not in X or n['nota'] > N[t[:3]]['nota']: X[t[:3]], N[t[:3]] = x, n
        print('ronda', ronda + 1, len(Q), flush=True)
    shutil.rmtree(DIR, ignore_errors=True); os.makedirs(DIR); clau, D = {}, []; rng = random.SystemRandom()
    m = murmuri(); real, G.AUDIO = G.AUDIO, DIR; G.desa('fons', m / sala.rms(m) * NIVELL * 10 ** (-7 / 20))
    for p in VERSIONS:
        opcions = []
        for v, c in VERSIONS[p].items():
            codi = secrets.token_hex(3); fitxers = []
            print(f'{p:6} {v:20}', [N[p, v, f'lloros/{p}/{q}']['nota'] for q in FRASES], flush=True)
            for q in FRASES:
                k = f'lloros/{p}/{q}'; x = X[p, v, k]; f = secrets.token_hex(5)
                if c: G.desa(f, x)
                else: shutil.copyfile(f'{real}/{k}.mp3', f'{DIR}/{f}.mp3')          # la publicada, tal com es: sense recodificar
                fitxers.append(dict(f=f, text=F[k]['esperat'][-1], vol=round(min(1, NIVELL / sala.rms(x)), 3)))
            clau[codi] = dict(id=p, versio=v, recepta=dict(P[p]['recepta'], **(c or {}))); opcions.append(dict(codi=codi, fitxers=fitxers))
        rng.shuffle(opcions); D.append(dict(id=p, nom=P[p]['nom'], opcions=opcions))
    json.dump(clau, open(DIR + '/clau.json', 'w'), indent=1, ensure_ascii=False)
    t = open(G.ROOT + '/tools/veus.html').read().replace('/*VERSIO*/', secrets.token_hex(4))
    open(G.ROOT + '/review/veus.html', 'w').write(t.replace('/*DADES*/[]', json.dumps(D, ensure_ascii=False).replace('<', '\\u003c')))
    print(sum(len(q['fitxers']) for d in D for q in d['opcions']), 'audios')
