"""Comparativa a cegues de veus: escriu els audios a review/veus/ i la pagina review/veus.html. No toca l'app.
Us: python tools/compara.py
  1. Neus, Ramon i Biel: cinc receptes de veu (A-E), sis frases cada una.
  2. Els sis personatges: frases en castella amb la veu espanyola d'ara o amb la seva propia veu i grafia adaptada.
Whisper nomes serveix per descartar el que no s'entengui (i per repetir una frase que ha sortit malament).
"""
import hashlib, json, os, random, shutil, sys
import multiprocessing as mp
import numpy as np
import soundfile as sf
import cadena as C
import gen_audio as G
import sala
DIR = G.ROOT + '/review/veus'
FRASES = [('num-43', 'Quaranta-tres!', 0), ('dita-les-torres-bessones', 'Les torres bessones!', 1), ('dita-les-ulleres-de-la-paula', 'Les ulleres de la Paula!', 2),
          ('dita-parella-de-dosos', 'Parella de dosos!', 0), ('frase-bona', 'És ben bona!', 1), ('saluda', None, 0)]
RESPOSTA = {'dita-parella-de-dosos': 'cor/cuac-cuac'}      # la mateixa per a tothom
# veu d'ara, nota de recitat (Hz, una mica per sobre del seu to) i una altra veu base que no fa cap lloro
VEUS = {'neus': ('elia', 185, 'f13', 210), 'ramon': ('grau', 125, 'm15', 155), 'biel': ('greu', 100, 'cm', 98)}
CASTELLA = [('dita-er-cinco', 'Er cinco!', 'Er sinco!'), ('dita-la-ninya-bonita', 'La niña bonita!', 'La ninya bonita!'), ('dita-el-gato-negro', 'El gato negro!', 'El gato negro!')]
MINIM = .45                # nota mitjana per sota de la qual una versio no s'enten


def versions(p):
    veu, to, altra, to2 = VEUS[p]; net = dict(motor='matxa', veu=veu, esc=1.05, to=1.0, eco=.06, micro=False)
    return {'A': None, 'B': net, 'C': dict(net, cant=dict(to=to, amt=.25, k=1.2)), 'D': dict(net, cant=dict(to=to, amt=.4, k=1.4)),
            'E': dict(net, veu=altra, cant=dict(to=to2, amt=.25, k=1.2))}


def fes(a):
    r, text, pat = a
    return G.lloro(text, r, pat=pat, estira=('last', 1.5))


def amb_resposta(x, k):
    y, sr = sf.read(f'{G.AUDIO}/{k}.mp3'); y = C.a_sr(y, sr)
    return np.concatenate([x, np.zeros(int(.12 * G.SR)), y / sala.rms(y) * .12])


if __name__ == '__main__':
    os.environ['FILS'] = '1'; import oient
    P = {x['id']: x for x in json.load(open(G.ROOT + '/data/lloros.json'))}; llegeix = lambda k: (lambda x, sr: C.a_sr(x, sr))(*sf.read(f'{G.AUDIO}/{k}.mp3'))
    T = []      # (personatge, versio, clau, text, recepta, pat, idioma)
    for p in VEUS:
        for v, r in versions(p).items():
            for k, t, pat in FRASES: T.append((p, v, k, t or P[p]['salutacio'], r, pat, 'ca'))
    for p, x in P.items():
        if 'recepta' not in x: continue
        for k, t, grafia in CASTELLA: T += [(p, 'espanyola', k, t, None, 0, 'es'), (p, 'propia', k, t, dict(x['recepta'], text=grafia), 0, 'es')]
    o = oient.Oient(); pool = mp.get_context('spawn').Pool(4); X, N = {}, {}
    for ronda in range(3):                                   # fins a dos intents mes per a les frases que no s'entenen
        Q = [i for i in range(len(T)) if i not in N or (T[i][4] and N[i]['nota'] < MINIM)]
        fets = dict(zip([i for i in Q if T[i][4]], pool.map(fes, [(T[i][4], T[i][4].get('text', T[i][3]), T[i][5]) for i in Q if T[i][4]], chunksize=2)))
        L = [(i, fets[i] if i in fets else llegeix(f'lloros/{T[i][0]}/{T[i][2]}')) for i in Q]
        for (i, x), n in zip(L, o.puntua([(x, G.SR) for _, x in L], [[T[i][3]] for i, _ in L], [T[i][6] for i, _ in L])):
            if i not in N or n['nota'] > N[i]['nota']: X[i], N[i] = x, n
        print('ronda', ronda + 1, len(Q), flush=True)
    shutil.rmtree(DIR, ignore_errors=True); os.makedirs(DIR); rng = random.Random(2612); D = []
    for part, qui in (('veu', list(VEUS)), ('castella', [p for p in P if 'recepta' in P[p]])):
        for p in qui:
            I = {}
            for i, t in enumerate(T):
                if t[0] == p and (t[6] == 'es') == (part == 'castella'): I.setdefault(t[1], []).append(i)
            opcions = []
            for v, ix in I.items():
                nota = float(np.mean([N[i]['nota'] for i in ix])); print(f'{p:7} {v:10} {nota:.2f}', [N[i]['nota'] for i in ix])
                if nota < MINIM and v not in ('A', 'espanyola'): print('   descartada: no s\'enten'); continue
                fitxers = []
                for i in ix:
                    f = hashlib.sha1(f'{p}{v}{T[i][2]}{len(X[i])}'.encode()).hexdigest()[:10]; x = X[i] / sala.rms(X[i]) * .15          # totes igual de fortes: que no guanyi la que crida mes
                    if T[i][2] in RESPOSTA: x = amb_resposta(x, RESPOSTA[T[i][2]])
                    G.AUDIO, a = G.ROOT + '/review', G.AUDIO; G.desa('veus/' + f, x); G.AUDIO = a; fitxers.append(dict(f=f, text=T[i][3]))
                r = T[ix[0]][4] or (P[p]['recepta'] if part == 'veu' else P[p]['castella']); opcions.append(dict(v=v, recepta={k: q for k, q in r.items() if k != 'text'}, fitxers=fitxers))
            rng.shuffle(opcions); D.append(dict(part=part, id=p, nom=P[p]['nom'], opcions=opcions))
    n = sum(len(q['fitxers']) for d in D for q in d['opcions']); versio = hashlib.sha1(json.dumps(D).encode()).hexdigest()[:8]
    t = open(G.ROOT + '/tools/veus.html').read().replace('/*VERSIO*/', versio)
    open(G.ROOT + '/review/veus.html', 'w').write(t.replace('/*DADES*/[]', json.dumps(D, ensure_ascii=False).replace('<', '\\u003c')))
    print(n, 'audios')
