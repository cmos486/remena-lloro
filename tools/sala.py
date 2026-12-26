"""Les veus de la sala: audio/public (un crit) i audio/cor (respostes). El que falta ho crea gen_audio.py.

Mana el que l'usuari ha escoltat (review/resultat-sala.txt), no la nota: Whisper nomes descarta el que no s'enten.
  - un crit el diu UNA persona; una resposta, una veu clara i dues al darrere, a -14 dB com a molt, que comencen i acaben amb ella.
  - lidera sempre la veu cantada de la Montse, amb to i formants una mica diferents, i les dues del darrere van canviant.
  - s'agafa la PRIMERA versio que s'enten, no la de mes nota.
"""
import numpy as np
import cadena as C
SR = C.SR
TOTHOM = {'public/pagui', 'public/pagui2', 'public/afaiteu', 'public/canvi'}      # els unics crits de tota la sala
# Lidera la veu cantada de la Montse (cant/O), la que a l'usuari li sona natural. (to, formants): vuit persones que son la mateixa.
GENT = [(1.0, 1.0), (.92, .95), (1.08, 1.05), (.95, 1.06), (1.05, .94), (.9, .92), (1.1, 1.08), (1.0, .96)]
ES = ['sharvard-d', 'sharvard-h']
# Cada audio, d'un sol motor: les llicencies de Piper (CC BY-SA) i de Matxa (no comercial) no es poden complir alhora. Qui lidera es Piper;
# al darrere, un home i una dona de Piper amb el to canviat perque no siguin sempre els mateixos. 'P': quan lidera l'home.
_pau, _ona = (lambda to: ['piper', 'pau-x_low', to]), (lambda to: ['piper', 'ona-x_low', to])
FONS = {'ca': [[_pau(a), _ona(b)] for a, b in ((1.0, 1.0), (.93, 1.06), (1.07, .94), (.96, .92), (1.04, 1.1), (.9, 1.0), (1.1, 1.04))],
        'P': [[_ona(a), ['piper', 'ona-medium', b]] for a, b in ((1.0, .92), (.93, 1.06), (1.07, .95), (.95, 1.0), (1.05, .9), (.9, 1.04), (1.1, .97))],
        'es': [['es', 'davefx', .94], ['es', 'sharvard-d', 1.05], ['es', 'sharvard-h', 1.04]]}
FONS_DB = -17.5            # cadascuna de les dues; juntes, uns -14.5 dB
BO, SEM = .60, .75         # per sota d'aixo no s'enten: es prova la versio seguent
# Grafies que el TTS diu millor. A la pantalla surt sempre el text original.
GRAFIES = {
    'public/mogui': ["No't moguis!", "No et mogis!"], 'public/tirame': ['Tira-me-la!', 'Tíramela!'], 'public/digame': ['Diga-me-la!', 'Dígamela!'],
    'public/busca': ['Busca-me-la!', 'Búscamela!'], 'public/adormo': ["Que m'adormo!", 'Que madormu!'], 'public/llit': ['Parelles, al llit!', 'Les parelles al llit!'],
    'public/pela': ['Pela, pela!', 'Pela! Pela!'], 'public/canya': ['Fot-li canya!', 'Fótli canya!'], 'public/pagui2': ['Que li paguin!', 'Que li páguin!'],
    'public/petits': ['I els petits?', 'I els petits, què?'], 'public/tornahi': ['Torna-hi a comptar!', 'Tórnai a comptar!'],
    'cor/cua-cua': ['Cuà, cuà!', 'Quà, quà!'], 'cor/cuac-cuac': ['Cuac, cuac!', 'Quac, quac!'], 'cor/ie-ie': ['Ié, ié!', 'Iè, iè!'], 'cor/cu': ['Cu!', 'Cuu!'], 'cor/co': ['Có!', 'Cò!'],
    'cor/omple-l': ["Omple'l!", "Ómplal!"], 'cor/alca-t-tu': ["Alça't, tu!", 'Àlsat, tu!'], 'cor/alci-s-voste': ["Alci's, vostè!", "Àlsis, vusté!"], 'cor/moca-t': ["Moca't!", 'Mócat!'],
    'cor/d-un-jutjat': ["D'un jutjat!", "D'un jutgat!"], 'cor/ets-un-pes': ['Ets un pes!', 'Ets un pès!'], 'cor/que-es-tapi': ['Que es tapi!', 'Que as tapi!'], 'cor/que-diuuus': ['Què díuuus?', 'Què dius?'],
    'cor/que-disse': ['Què disse?', 'Què dísse?'], 'cor/ves-per-on': ['Ves per on!', 'Vés per on!'], 'cor/ves-que-vinc': ['Ves que vinc!', 'Vés que vinc!'],
    'cor/toca-m-un-ou': ["Toca'm un ou!", 'Tócam un ou!'], 'cor/has-fet-tard': ['Has fet tard!', 'As fet tard!'], 'cor/la-revetlla': ['La revetlla!', 'La revétlla!'], 'cor/20-mil': ['Vint mil!', 'Vin mil!'],
    'public/canvi': ['Canvi de lloro!', 'Cambi de lloru!'], 'public/afaiteu': ['Afaiteu-lo!', 'Afaitéulu!'], 'cor/cirerer': ['Cirerer!', 'Cireré!'], 'cor/mentider': ['Mentider!', 'Mentidé!'],
    'cor/mil-1': ['Mil u!', 'Mil ú!'], 'cor/mil-8': ['Mil vuit!', 'Mil vúit!'], 'cor/mil-9': ['Mil nou!', 'Mil nòu!'], 'cor/sics-seven': ['Sics seven!', 'Sics, seven!'],
    'cor/tarugo': ['¡Tarugo!'], 'cor/marrano': ['¡Marrano!'], 'cor/el-naranjito': ['¡El Naranjito!'],
}
CASTELLA_CANTAT = {     # el castella dit per una veu catalana
    'cor/tarugo': ['Tarugo!'], 'cor/marrano': ['Marrano!'], 'cor/el-naranjito': ['El Narankhito!'], 'cor/notxe-buena': ['Notxe buena!'], 'cor/la-ninya-bonita': ['La ninya bonita!'],
    'cor/tocame-el-txotxo': ['Tócame el txotxo!'], 'cor/todo-el-mundo-al-suelo': ['Todo el mundo al suelo!'], 'cor/de-polvos-a-la-nena': ['De polvos a la nena!'], 'cor/tu-me-las-ves': ['Tu me las ves!'],
}
PORTADORA = {'ca': 'I la sala diu, ', 'es': 'Y la sala dice, '}      # una paraula sola surt malament: es diu dins d'una frase i es retalla


def tts(motor, veu, text, esc):
    if motor == 'matxa':
        import matxa
        x = C.a_sr(matxa.parla(text, veu, esc), matxa.SR)
    elif motor == 'es':
        import castella
        x, sr = castella.parla(text, veu, esc); x = C.a_sr(x, sr)
    else:
        import efectes
        x = efectes.say(efectes.VO[veu][0] if motor == 'cant' else veu, text, 1 / esc)
    return C.retalla(x)


def despres_de_la_pausa(x):
    """el que ve despres del silenci mes llarg; None si no hi ha cap pausa clara"""
    m = SR // 100; n = len(x) // m; e = np.sqrt((x[:n * m].reshape(n, m) ** 2).mean(1)); calla = e < .05 * e.max()
    millor, i = (0, 0), 0
    while i < n:
        j = i
        while j < n and calla[j]: j += 1
        if j - i > millor[0] and 20 < i and j < n - 12: millor = (j - i, j)
        i = j + 1
    return C.retalla(x[max(0, millor[1] - 2) * m:]) if millor[0] >= 6 else None


def abans_de_la_pausa(x):
    y = despres_de_la_pausa(x[::-1]); return y if y is None else C.retalla(y[::-1])


def diu(motor, veu, r, esc):
    """la frase dita per una veu, abans de qualsevol efecte"""
    p, t = r.get('portadora'), r['text']
    if motor in ('cant', 'piper') and r.get('fonemes'): return tts(motor, veu, f"[[ {r['fonemes']} ]]", esc)
    if r.get('darrere'):                  # una paraula de mes al final, que es retalla per la pausa
        x = abans_de_la_pausa(tts(motor, veu, t.rstrip('!.') + r['darrere'], esc))
        if x is not None: return x
    if not p: return tts(motor, veu, t, esc)
    x = despres_de_la_pausa(tts(motor, veu, p + t[0].lower() + t[1:], esc))
    return x if x is not None else tts(motor, veu, t, esc)


def lider(r, llarg=False):
    x = diu(r['motor'], r['veu'], r, r['esc'])
    if r['motor'] == 'cant':
        import efectes
        return C.retalla(efectes.sing(x, efectes.VO[r['veu']][1] * r['to'], r.get('pat', 0), r.get('amt', .4), *(('first', 2.4) if llarg else ('last', r.get('k', 1.25))), 1.0, r.get('fs', 1.0)))
    if llarg:
        from gen_audio import allarga
        x = allarga(x, 1.6)
    return C.puja(x, r['to'])


def rms(x):
    m = SR // 50; n = len(x) // m; e = np.sqrt((x[:n * m].reshape(n, m) ** 2).mean(1)); return np.sqrt((e[e > .1 * e.max()] ** 2).mean())


def acompanya(x, r):
    """dues veus fosques al darrere, exactament igual de llargues que qui lidera"""
    fosc = C.butter(2, [180, 3200], 'band', fs=SR, output='sos'); z = x.copy()
    for motor, veu, to in r['fons']:
        y = C.puja(diu(motor, veu, r, r['esc']), to); q = len(x) / len(y)
        if abs(q - 1) > .04: y = C.puja(diu(motor, veu, r, float(np.clip(r['esc'] * q, .6, 2.4))), to)
        y = np.interp(np.linspace(0, len(y) - 1, len(x)), np.arange(len(y)), y)           # el que falta: uns pocs % de velocitat
        y = C.sosfilt(fosc, y); z += y / rms(y) * rms(x) * 10 ** (FONS_DB / 20)
    return z


def cua(x):
    """el final s'apaga amb la sala en lloc de tallar-se de cop, i queda un silenci perque cap reproductor no se'l mengi"""
    n = min(len(x), int(.3 * SR)); w = C.fftconvolve(x[-n:] * np.linspace(0, 1, n) ** .5, C.ir(.4, 4, 0)) * .22
    y = np.concatenate([x, np.zeros(len(w) - n + int(.1 * SR))]); y[len(x) - n:len(x) - n + len(w)] += w; q = int(.2 * SR); y[-q:] *= np.linspace(1, 0, q)
    return np.concatenate([y[:np.where(abs(y) > .003)[0][-1] + 1], np.zeros(int(.15 * SR))])


def acaba(x):
    """gent dins una sala: ni microfon ni compressor, una mica de presencia i de sala"""
    x = C.sosfilt(C.butter(2, 130, 'high', fs=SR, output='sos'), x)
    x = x + .35 * C.sosfilt(C.butter(1, [2000, 4500], 'band', fs=SR, output='sos'), x)
    return cua(C.nivell(C.eco(x, C.ir(.7, 2, .015), .05)))


def munta(k, r, llarg=False, x=None):
    x = lider(r, llarg) if x is None else x
    return acaba(acompanya(x, r) if r.get('fons') else x)


def candidats(k, f, n, cantada=False):
    """receptes per ordre de preferencia. n: numero d'ordre, per repartir persones i acompanyants. cantada: el castella, amb cant/O i grafia catalana"""
    es = f['es'] and not cantada; T = CASTELLA_CANTAT.get(k, [f['text'].strip('¡')]) if f['es'] and cantada else GRAFIES.get(k, [f['text']])
    T = T + [T[0].rstrip('!') + '.'] if T[0][-1] == '!' and T[0][0] != '¡' else T
    sola = ' ' not in f['text'].strip('¡!') and '-' not in f['text']; P = PORTADORA['es' if es else 'ca']; out = []
    parelles = [[a, b] for i, a in enumerate(FONS['es']) for b in FONS['es'][i + 1:]] if es else FONS['ca']
    for j, esc in enumerate((1.15, 1.08, 1.25)):
        for i, t in enumerate(T):
            to, fs = GENT[(n + (j > 1)) % len(GENT)]
            b = dict(motor='es', veu=ES[(n + j) % 2], to=1.0) if es else dict(motor='cant', veu='O', to=to, fs=fs, pat=(n + i) % 2)
            if not k.startswith('public/') or k in TOTHOM: b['fons'] = [v for v in parelles[(n * 5) % len(parelles)] if v[1] != b['veu']]
            if sola and i == 1: t = T[0].rstrip('!') + ', ' + T[0].strip('¡')[0].lower() + T[0].strip('¡')[1:]
            out.append(dict(b, text=t, esc=esc, **({'portadora': P} if sola and i != 1 else {})))
    return out


def _munta(a): return munta(*a)


def genera(Q, F, o, pool):
    """Q: {id: (clau, [receptes])} -> {id: (recepta, audio, mesura)}. La primera que s'enten; si cap no hi arriba, la millor."""
    import check_audio as K
    L = [(i, k, r) for i, (k, R) in Q.items() for r in R]; print(len(L), 'versions', flush=True); out = {}
    X = pool.map(_munta, [(k, r, F[k]['llarg']) for _, k, r in L], chunksize=2)
    N = o.puntua([(x, SR) for x in X], [F[k]['esperat'] for _, k, _ in L], [K.idioma(F[k]) for _, k, _ in L])
    for (i, _, r), x, n in zip(L, X, N):
        bo = lambda n: n['nota'] >= BO and n['sem'] >= SEM
        if i not in out or (not bo(out[i][2]) and (bo(n) or n['nota'] > out[i][2]['nota'])): out[i] = (r, x, n)
    return out
