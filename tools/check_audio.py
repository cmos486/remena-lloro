"""Com s'enten cada audio, de pitjor a millor, i millora dels que fallen.
Us: python tools/check_audio.py             mesura i escriu review/informe.md i review/index.html
    python tools/check_audio.py --millora   a mes, fins a 2 rondes: refa els que fallen i es queda la millor versio
    [--grup cor|lloros/neus|...]  nomes un grup   [--sense TEXT]  salta aquests audios   [--informe]  nomes refa review/   [--llindar X]  que es fallar (0.60 per defecte)
Whisper falla amb paraules soltes i argot: la nota compara versions d'un mateix audio, no jutja la dita.
Guarda el que ha mesurat a review/mesures.json (per contingut de fitxer): repetir-ho es rapid.
Cal: el mateix que gen_audio.py i mlx-whisper (Mac amb Apple Silicon).
"""
import sys, os, json, hashlib, time
import multiprocessing as mp
import soundfile as sf
import gen_audio as G
import oient
LLINDAR = .60            # nota (mitjana de semblanca i probabilitat) per donar-lo per bo
DUBTOS = .45             # els que l'informe compta com a molt dubtosos
RONDES = 2
DIR = G.ROOT + '/review'
MESURES = DIR + '/mesures.json'
# Cada ronda canvia el que mes ajuda: grafia, velocitat, menys eco. El lloro no canvia mai de veu (seria
# una altra persona a cada bola). La sala no passa per aqui: la fa tools/sala.py.

def variants(k, f, ronda):
    base = G.recepta(k, f); t = f['text']; punt = t.rstrip('!') + '.'
    if base['motor'] == 'es': return [dict(base, text=t, esc=e, eco=.03) for e in ((1.1, 1.35), (1.0, 1.25))[ronda]]
    p = punt.split(' ')
    comes = ' '.join(p[:-2]) + ', ' + ' '.join(p[-2:]) if len(p) > 3 and ',' not in punt else punt.lower()
    if ronda == 0: return [dict(base, text=punt), dict(base, text=comes, esc=base['esc'] * 1.1, eco=.03), dict(base, esc=base['esc'] * 1.12, eco=.03)]
    return [dict(base, text=punt.replace('-', ' '), esc=base['esc'] * 1.1, eco=.03), dict(base, text=punt, esc=base['esc'] * 1.2, eco=0),
            dict(base, text=punt, esc=base['esc'] * .92, eco=.03)]


def idioma(f): return 'es' if f['es'] else 'ca'
def _fes(a): return G.fes(*a)          # a nivell de modul: el fan servir els processos
def empremta(k): return hashlib.sha1(open(f'{G.AUDIO}/{k}.mp3', 'rb').read()).hexdigest()[:12]
def llegeix(p, d): return json.load(open(p)) if os.path.exists(p) else d


def mesura(o, F, M):
    falten = [k for k in F if M.get(k, {}).get('id') != empremta(k)]
    for i in range(0, len(falten), 32):
        q = falten[i:i + 32]
        for k, r in zip(q, o.puntua([sf.read(f'{G.AUDIO}/{k}.mp3') for k in q], [F[k]['esperat'] for k in q], [idioma(F[k]) for k in q])): M[k] = dict(r, id=empremta(k))
        json.dump(M, open(MESURES, 'w'), ensure_ascii=False, indent=0); print(f'  mesurats {i + len(q)}/{len(falten)}', flush=True)


def millora(o, F, M, llindar):
    T = G.llegeix_tria(); os.environ['FILS'] = '1'; pool = mp.get_context('spawn').Pool(5)
    for ronda in range(RONDES):
        mals = [k for k in F if M[k]['nota'] < llindar and F[k]['grup'] not in G.FIXATS | {'cor'}]
        print(f'ronda {ronda + 1}: {len(mals)} per sota de {llindar}', flush=True); canvis = 0
        for i in range(0, len(mals), 40):
            C = [(k, F[k], r) for k in mals[i:i + 40] for r in variants(k, F[k], ronda)]
            C = [(k, r, x) for (k, _, r), x in zip(C, pool.map(_fes, C, chunksize=1))]
            N = o.puntua([(x, G.SR) for _, _, x in C], [F[k]['esperat'] for k, _, _ in C], [idioma(F[k]) for k, _, _ in C])
            for k in mals[i:i + 40]:
                r, x, n = max(((r, x, n) for (q, r, x), n in zip(C, N) if q == k), key=lambda c: c[2]['nota'])
                if n['nota'] > M[k]['nota'] + .02:      # menys que aixo es soroll de la mesura
                    G.desa(k, x); T[k] = r; M[k] = dict(n, id=empremta(k)); canvis += 1
            json.dump(T, open(G.TRIA, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
            json.dump(M, open(MESURES, 'w'), ensure_ascii=False, indent=0); print(f'  {min(i + 40, len(mals))}/{len(mals)}, {canvis} millorats', flush=True)
    G.escriu_manifest()


def informe(F, M):
    L = sorted(F, key=lambda k: M[k]['nota']); n = len(L); mit = lambda q: sum(M[k][q] for k in L) / n
    cap = (f"{n} audios. Semblanca mitjana {mit('sem'):.2f}, probabilitat {mit('prob'):.2f}, nota {mit('nota'):.2f}. "
           f"Per sota de {DUBTOS}: {sum(M[k]['nota'] < DUBTOS for k in L)}.")
    with open(DIR + '/informe.md', 'w') as f:
        f.write(f'# Informe d\'audios, de pitjor a millor\n\n{cap}\n\n| nota | sem | prob | audio | text | Whisper sent |\n|---|---|---|---|---|---|\n')
        for k in L: m = M[k]; f.write(f"| {m['nota']:.2f} | {m['sem']:.2f} | {m['prob']:.2f} | {k} | {F[k]['esperat'][-1]} | {m['sent'].replace('|', ' ')} |\n")
    # review/pendents.json: [[clau, [ruta de cada versio, des de review/]], ...], els que falta escoltar
    P = [x for x in llegeix(DIR + '/pendents.json', []) if x[0] in F]; T = {'p': 'Crits solts', 'c': 'Respostes', **{x['id']: x['nom'] for x in G.LLOROS}}
    D = [dict(k=k, text=F[k]['esperat'][-1], seccio='Trieu-ne la millor' if len(v) > 1 else T.get(k[0]) or T[k.split('/')[1]], v=v) for k, v in P]
    D.sort(key=lambda d: (len(d['v']) < 2, d['seccio'], d['text']))
    versio = hashlib.sha1(''.join(hashlib.sha1(open(f'{DIR}/{v}', 'rb').read()).hexdigest() for d in D for v in d['v']).encode()).hexdigest()[:8]      # audios nous: marques noves
    t = open(G.ROOT + '/tools/review.html').read().replace('/*VERSIO*/', versio)
    open(DIR + '/index.html', 'w').write(t.replace('/*DADES*/[]', json.dumps(D, ensure_ascii=False).replace('<', '\\u003c')))
    print(cap)


if __name__ == '__main__':
    os.makedirs(DIR, exist_ok=True); t = time.time()
    F, M = G.feines(), llegeix(MESURES, {})
    g = sys.argv[sys.argv.index('--grup') + 1] if '--grup' in sys.argv else None
    s = sys.argv[sys.argv.index('--sense') + 1] if '--sense' in sys.argv else None
    S = {k: f for k, f in F.items() if g in (None, f['grup']) and not (s and s in k)}
    if '--informe' in sys.argv: informe({k: f for k, f in F.items() if k in M}, M); sys.exit()
    o = oient.Oient(); mesura(o, S, M)
    if '--millora' in sys.argv: millora(o, S, M, float(sys.argv[sys.argv.index('--llindar') + 1]) if '--llindar' in sys.argv else LLINDAR)
    informe({k: f for k, f in F.items() if k in M}, M); print(f'{time.time() - t:.0f} s')
