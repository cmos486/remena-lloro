"""Genera els audios del lloro, la sala i els efectes a audio/, i audio/manifest.json.
Us: python tools/gen_audio.py [--tot] [--nomes PREFIX] [--manifest]
  sense opcions nomes crea els que falten;  --tot els refa tots (menys els fixats: els sis lloros i la sala);  --manifest nomes refa la llista
Cal: pip install onnxruntime piper-tts pyworld scipy soundfile numpy  i ffmpeg. Els models es baixen sols.

La recepta de cada audio (motor, veu, velocitat, to, grafia) es la de RECEPTA, llevat que
tools/tria.json en digui una altra: check_audio.py hi escriu la versio que s'enten millor.
"""
import os, sys, re, json, subprocess, tempfile, unicodedata, zlib
import numpy as np
import cadena as C
import sala
from manifest import escriu_manifest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = ROOT + '/audio'
TRIA = ROOT + '/tools/tria.json'
SR = C.SR
# esc: durada (1.25 = velocitat 0.8). to: to i formants amunt sense vocoder. eco: quantitat de sala.
LLOROS = [x for x in json.load(open(ROOT + '/data/lloros.json')) if 'recepta' in x]     # sense recepta: veu gravada
FIXATS = {'lloros/' + x['id'] for x in LLOROS if x.get('fixat')} | {'cor'}     # lloros i sala (cor/ i public/): l'usuari els vol tal com son, no es refan mai
RECEPTA = {
    **{'lloros/' + x['id']: x['recepta'] for x in LLOROS},
}
# frases en castella que un lloro diu amb la seva propia veu (`castella.propia` a lloros.json)
GRAFIA_ES = {'dita-er-cinco': 'Er sinco!', 'dita-la-ninya-bonita': 'La ninya bonita!'}
TTS_ES = {'Noshebuena!': '¡Nochebuena!'}     # grafia per al TTS espanyol
ALLARGA = {"Catorze!", "Disset!", "Divuit!", "Nadal!"}     # Caaatorze, Diiisset, Naaadal
IR_LLORO = C.ir(.5, 1)
slug = lambda t: re.sub('[^a-z0-9]+', '-', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip('-')


def parla(motor, veu, text, esc):
    if motor == 'matxa':
        import matxa
        return C.retalla(C.a_sr(matxa.parla(text, veu, esc), matxa.SR))
    if motor == 'es':
        import castella
        x, sr = castella.parla(text, veu, esc)
        return C.retalla(C.a_sr(x, sr))
    import efectes
    return C.retalla(efectes.say(veu, text, 1 / esc))


def allarga(x, k):
    """estira nomes la vocal del primer tram sonor, sense tocar el to"""
    import pyworld as pw
    f0, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=500); f0 = pw.stonemask(x, f0, t, SR)
    sp = pw.cheaptrick(x, f0, t, SR); ap = pw.d4c(x, f0, t, SR)
    v = np.where(f0 > 0)[0]; a = v[0]; e = np.sqrt(sp.sum(1))
    b = next((i for i in range(a, len(f0)) if f0[i] == 0 or i - a > 34), len(f0))
    c = a + int(np.argmax(e[a:b])); h = 5
    w = np.ones(len(f0)); w[max(0, c - h):c + h + 1] = 1 + k * .2 / (.005 * (2 * h + 1))
    ix = np.interp(np.arange(0, w.sum()), np.cumsum(w) - w[0], np.arange(len(f0))).round().astype(int)
    return pw.synthesize(f0[ix].copy(), sp[ix].copy(order='C'), ap[ix].copy(order='C'), SR)


def lloro(text, r, llarg=False, pat=0, estira=('last', 1.35)):
    if r['motor'] == 'original':
        import efectes
        return efectes.lloro_original(r['veu'], text, pat, *(('first', 2.6) if llarg else estira), **{q: r[q] for q in ('fonemes', 'lent') if q in r})
    x = parla(r['motor'], r['veu'], text, r['esc']); x = x[int(max(0, C.inici(x) - .04) * SR):]
    if r.get('cant'):               # cantarella: {to: nota de recitat en Hz, amt: quant s'hi acosta, k: quant allarga l'ultima vocal}
        import efectes
        q = r['cant']; x = C.retalla(efectes.sing(x, q['to'], pat, q['amt'], *(('first', 2.4) if llarg else ('last', q['k']))))
    elif llarg: x = allarga(x, r.get('k', 1.6))
    x = C.puja(x, r['to'])
    if r.get('micro', True): x = C.micro(x)
    if r.get('presencia'): x = x + r['presencia'] * C.sosfilt(C.butter(1, [2000, 4000], 'band', fs=SR, output='sos'), x)      # consonants mes clares, sense comprimir
    return C.nivell(C.eco(x, IR_LLORO, r['eco']))


def nom_num(n, N):
    """nom catala d'un numero fins a 200, en masculi"""
    if n == 200: return 'dos-cents'
    if n > 99: return ('cent ' + (nom_num(n - 100, N) if n > 100 else '')).strip()
    return N[str(n)]['nom'] if n <= 90 else 'noranta-' + N[str(n - 90)]['nom']


def feines():
    """clau -> {grup, text (el que llegeix el TTS), esperat (el que s'hauria d'entendre), llarg, es}"""
    J = json.load(open(ROOT + '/data/dites.json')); N = J['numeros']; vs = [v for n in N.values() for v in n['variants']]
    F = {}
    def posa(k, grup, text, *esperat, **mes): F[k] = dict({'llarg': False, 'es': False}, grup=grup, text=text, esperat=list(dict.fromkeys([text, *esperat])), **mes)
    cantades = sorted({x.get('veu', x['cantada']) for x in vs})
    for p in LLOROS:
        v = 'lloros/' + p['id']
        posa(v + '/saluda', v, p['salutacio'])
        for n, x in N.items():
            u = int(n); nom = x['nom']; t = nom.capitalize() + '!'
            posa(f'{v}/num-{u:02d}', v, t, pat=2 if u % 3 == 2 else 0)
            if u < 10: posa(f'{v}/petit-{u:02d}', v, nom.capitalize() + ', petit!')
            if u % 10 == 0: posa(f'{v}/pelat-{u:02d}', v, 'Pelat, ' + nom + '!')
            if u > 20 and u % 10: posa(f'{v}/llarg-{u:02d}', v, t, llarg=True)
        for x in vs:
            c = x.get('veu', x['cantada']); es = x.get('idioma') == 'es'
            posa(f'{v}/dita-{slug(c)}', v, x['cantada'] if es else c, x['cantada'], llarg=c in ALLARGA, es=es, pat=cantades.index(c) % 3, estira=('last', 1.5))
        for k, t in J['lloro'].items(): posa(f'{v}/frase-{k}', v, t['text'], estira=('last', 1.2, .3))
        for n in range(2, 201): posa(f'{v}/juguen-{n:03d}', v, f'En juguen {nom_num(n, N)}!', estira=('last', 1.2, .3))
    R = {(x.get('respostaVeu', x['resposta']), x['resposta'], x.get('respostaIdioma')) for x in vs if x['resposta']}
    R |= {(y.get('veu', y['text']), y['text'], y.get('idioma')) for z in J['terminacions'].values() for y in z}
    for t, vist, idioma in sorted(R, key=str):
        if t[0] != '@': posa('cor/' + slug(t), 'cor', TTS_ES.get(vist, vist) if idioma == 'es' else t, vist, llarg=t in ALLARGA, es=idioma == 'es')
    for k, t in J['public'].items(): posa('public/' + k, 'cor', t['text'])
    for u in range(1, 10): posa(f'cor/mil-{u}', 'cor', f"Mil {N[str(u)]['nom']}!")
    for d in range(2, 9): posa(f'cor/{d}0-mil', 'cor', N[str(d * 10)]['nom'].capitalize() + ' mil!')
    for k in J['mil'].get('tretes', []): F.pop(k)
    for p in LLOROS:
        for d in p.get('noDiu', []): F.pop(f"lloros/{p['id']}/{d}")     # dites que aquest lloro no canta
    return F


def recepta(k, f):
    if f['grup'] == 'cor': return sala.candidats(k, f, sum(k.encode()))[0]
    r = dict(RECEPTA[f['grup']], text=f['text'])
    if f['es']:
        p = next(x for x in LLOROS if f['grup'] == 'lloros/' + x['id'])
        if k.split('/')[-1] in p['castella'].get('propia', []): return dict(r, text=GRAFIA_ES.get(k.split('/')[-1], f['text']))
        r.update(motor='es', veu=p['castella']['veu'], to=p['castella'].get('to', 1.0), esc=1.2, eco=.05)
    return r


def fes(k, f, r):
    if f['grup'] == 'cor': return sala.munta(k, r, f['llarg'])
    return lloro(r['text'], r, f['llarg'], f.get('pat', 0), f.get('estira', ('last', 1.35)))


def desa(k, x):
    """sempre des del so original, a 96 kb/s: a 48 es perden consonants. No recodifiqueu mai un mp3."""
    import soundfile as sf
    p = f'{AUDIO}/{k}.mp3'; os.makedirs(os.path.dirname(p), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, x, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-ac', '1', '-b:a', '96k', p], check=True)


def llegeix_tria(): return json.load(open(TRIA)) if os.path.exists(TRIA) else {}


if __name__ == '__main__':
    a = sys.argv; fets = 0
    if '--manifest' not in a:
        tot, pre = '--tot' in a, a[a.index('--nomes') + 1] if '--nomes' in a else ''
        cal = lambda k: k.startswith(pre) and (tot or not os.path.exists(f'{AUDIO}/{k}.mp3'))
        T = llegeix_tria()
        for k, f in feines().items():
            if f['grup'] in FIXATS and os.path.exists(f'{AUDIO}/{k}.mp3'): continue
            if cal(k): desa(k, fes(k, f, T.get(k) or recepta(k, f))); fets += 1; print(k, flush=True)
        import efectes
        for k, f in efectes.feines().items():
            if cal(k): efectes.llavor(k); desa(k, f()); fets += 1
    print(fets, 'nous,', escriu_manifest(), 'en total')
