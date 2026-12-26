"""Del TTS a l'altaveu: to, micro i sala. Pensat perque s'entengui abans que perque soni cantat."""
import numpy as np
from math import gcd
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
SR = 24000


def a_sr(x, sr):
    g = gcd(SR, sr)
    return resample_poly(x, SR // g, sr // g)


def retalla(x):
    """treu el silenci; el final es busca molt mes avall (-50 dB) que el principi, o es menja l'ultima vocal"""
    i, f = np.where(abs(x) > .02 * abs(x).max())[0][0], np.where(abs(x) > .003 * abs(x).max())[0][-1]
    x = x[max(0, i - 400):f + 1400].copy()
    x[-600:] *= np.linspace(1, 0, 600)
    return x / abs(x).max() * .8


def inici(x, sr=SR):
    """segon on comenca la veu: de vegades Matxa deixa anar un buf i calla fins a un segon abans de parlar, i el lloro entraria tard"""
    n = int(.02 * sr); r = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); v = np.where(r > r.max() * .03)[0]; i = v[0]
    for a, b in zip(v, v[1:]):
        if a - i > 4: break                 # ja n'ha sonat mes de 0,1 s: es la veu
        if b - a > 14: i = b                # un buf curt i gairebe 0,3 s de silenci: encara no era la veu
    return i * n / sr


def puja(x, k):
    """to i formants k vegades amunt (com una cinta mes rapida): cap artefacte de vocoder"""
    return x if k == 1 else resample_poly(x, 200, round(200 * k))


def micro(x):
    """microfon de sala: fora greus, presencia a 2-4 kHz (consonants) i compressio"""
    x = sosfilt(butter(2, [150, 8000], 'band', fs=SR, output='sos'), x)
    x = x + .55 * sosfilt(butter(1, [2000, 4500], 'band', fs=SR, output='sos'), x)
    m = int(.01 * SR)                                   # compressor suau 2.5:1 per envolupant
    e = np.sqrt(np.convolve(x ** 2, np.ones(m) / m, 'same')) + 1e-6
    ll = .25 * e.max()
    g = np.where(e > ll, (e / ll) ** (1 / 2.5 - 1), 1)
    return x * np.convolve(g, np.ones(m) / m, 'same')


def ir(T, llavor, pre=.012):
    r = np.random.default_rng(llavor); n = int(T * SR)
    h = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    h = sosfilt(butter(2, 3200, 'low', fs=SR, output='sos'), h)
    return np.concatenate([np.zeros(int(pre * SR)), h / np.sqrt((h ** 2).sum())])


def eco(x, h, mescla):
    if not mescla: return x
    y = fftconvolve(x, h) * mescla
    y[:len(x)] += x
    return y


def nivell(x, rms=.2, sostre=.92):
    """mateix nivell percebut a tots els audios (RMS dels trams actius) i sense retallar"""
    m = int(.02 * SR); n = len(x) // m
    e = np.sqrt((x[:n * m].reshape(n, m) ** 2).mean(1))
    x = x / np.sqrt((e[e > .1 * e.max()] ** 2).mean()) * rms
    x = np.where(abs(x) > .6, np.sign(x) * (.6 + (sostre - .6) * np.tanh((abs(x) - .6) / (sostre - .6))), x)
    f = np.where(abs(x) > .004)[0][-1] + 1
    x = x[:f].copy(); q = min(f, 1200); x[-q:] *= np.linspace(1, 0, q)
    return x
