"""Respostes de la sala que barregen Piper i Matxa: les refa amb un sol motor i les deixa a review/ al costat de la publicada.
Us: python tools/un_motor.py [--nomes clau,clau]   (--nomes: refa nomes aquestes i deixa la resta com esta)  Escriu review/sala/, review/sala.json (receptes noves) i review/index.html. No toca audio/ ni tria.json.
Mateix lider i mateixa recepta; nomes canvien les dues veus del darrere, que passen a ser del motor de qui lidera. Del lider no en queda
cap presa sense mesclar i el TTS no en repeteix mai cap: se'n fan unes quantes i es queda la que mes s'assembla a la publicada.
Whisper nomes en descarta les que no s'entenen.
"""
import json, os, shutil, sys, warnings
import multiprocessing as mp
import numpy as np
import soundfile as sf
import cadena as C
import gen_audio as G
import sala
DIR = G.ROOT + '/review/sala'
PRESES = 14; QUANTES = 8
FAMILIA = {'cant': 'piper', 'piper': 'piper', 'es': 'piper', 'matxa': 'matxa'}
MINIM = .45                 # per sota, no s'enten (llevat que la publicada tampoc no hi arribi)


def barrejada(r):
    """les receptes antigues (`gent`) duien dues veus de Matxa al darrere, tambe quan liderava Piper"""
    f = {FAMILIA[m] for m, *_ in r.get('fons', [])} | ({'matxa'} if r.get('gent') and r['motor'] != 'es' else set())
    return bool(f - {FAMILIA[r['motor']]})


def fons_nou(r, i):
    return sala.FONS['P' if r['veu'] == 'P' else 'ca'][i % len(sala.FONS['ca'])]


def mel(x, n=32):
    m = 480; w = np.hanning(960); q = np.lib.stride_tricks.sliding_window_view(np.r_[x, np.zeros(960)], 960)[::m] * w; s = abs(np.fft.rfft(q)) ** 2
    hz = np.fft.rfftfreq(960, 1 / C.SR); b = 700 * (10 ** (np.linspace(2595 * np.log10(1 + 120 / 700), 2595 * np.log10(1 + 7000 / 700), n + 2) / 2595) - 1)
    B = np.array([np.clip(np.minimum((hz - b[j]) / (b[j + 1] - b[j]), (b[j + 2] - hz) / (b[j + 2] - b[j + 1])), 0, None) for j in range(n)])
    y = 10 * np.log10(s @ B.T + 1e-7); return np.maximum(y, y.max() - 45) - y.max()


def distancia(x, y):
    """dB de diferencia mitjana entre dos audios alineats (DTW), i el que canvia la durada"""
    a, b = mel(x), mel(y); d = np.sqrt(((a[:, None] - b[None]) ** 2).mean(2)); D = np.full((len(a) + 1, len(b) + 1), np.inf); D[0, 0] = 0
    for i in range(len(a)):
        for j in range(len(b)): D[i + 1, j + 1] = d[i, j] + min(D[i, j], D[i, j + 1] + 1, D[i + 1, j] + 1)
    return D[-1, -1] / max(len(a), len(b)) + 10 * abs(np.log(len(a) / len(b)))


def feina(a):
    k, r, llarg = a; y, sr = sf.read(f'{G.AUDIO}/{k}.mp3'); y = C.a_sr(y, sr); L = [sala.lider(r, llarg) for _ in range(PRESES)]
    L = sorted(((distancia(sala.acaba(x), y), x) for x in L), key=lambda q: q[0])
    return [(d, sala.munta(k, r, llarg, x), x) for d, x in L[:QUANTES]], y          # nomes les mes semblants


if __name__ == '__main__':
    warnings.filterwarnings('ignore'); os.environ['FILS'] = '1'; import check_audio as K, oient, pickle
    F = {k: f for k, f in G.feines().items() if f['grup'] == 'cor'}; T = G.llegeix_tria(); Q = [k for k in F if barrejada(T[k])]
    R = {k: dict({q: v for q, v in T[k].items() if q != 'gent'}, fons=fons_nou(T[k], i)) for i, k in enumerate(Q)}
    print(len(Q), 'barrejades de', len(F), flush=True); vell = None
    if '--nomes' in sys.argv: tot, Q = Q, sys.argv[sys.argv.index('--nomes') + 1].split(','); vell = pickle.load(open(G.ROOT + '/.cache/un-motor.pkl', 'rb'))
    X = mp.get_context('spawn').Pool(6).map(feina, [(k, R[k], F[k]['llarg']) for k in Q], chunksize=2); o = oient.Oient()
    L = [(k, j, x) for k, (v, y) in zip(Q, X) for j, x in enumerate([y] + [m for _, m, _ in v])]
    N = {(k, j): n for (k, j, _), n in zip(L, o.puntua([(x, C.SR) for *_, x in L], [F[k]['esperat'] for k, *_ in L], [K.idioma(F[k]) for k, *_ in L]))}
    presa = vell or {}
    if not vell: shutil.rmtree(DIR, ignore_errors=True); os.makedirs(DIR)
    real, G.AUDIO = G.AUDIO, DIR
    for k, (v, _) in zip(Q, X):
        pub = N[k, 0]['nota']; bo = lambda j: N[k, j]['nota'] >= min(MINIM, pub) - .02      # .02: soroll de la mesura
        j = next((j for j in range(1, len(v) + 1) if bo(j)), None); fluixa = j is None; j = j or 1; d, x, presa[k] = v[j - 1]
        n = k.replace('/', '-'); G.desa(n, x)
        print(f"{k:42} dist {d:4.1f}  presa {j}  nota {pub:.2f} -> {N[k, j]['nota']:.2f}  {R[k]['fons']}{'  NO S ENTEN: ' + N[k, j]['sent'] if fluixa else ''}")
    G.AUDIO = real; Q = tot if vell else Q; S = {k: R[k] for k in Q}; P = [[k, [f'../audio/{k}.mp3', f"sala/{k.replace('/', '-')}.mp3"]] for k in Q]; pickle.dump(presa, open(G.ROOT + '/.cache/un-motor.pkl', 'wb'))          # el lider sol, abans de mesclar
    json.dump(S, open(G.ROOT + '/review/sala.json', 'w'), indent=0, ensure_ascii=False, sort_keys=True); json.dump(P, open(K.DIR + '/pendents.json', 'w'), ensure_ascii=False)
    K.pagina(F)
