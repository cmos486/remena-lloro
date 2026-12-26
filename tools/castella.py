"""Veus espanyoles de Piper (es_ES) per a les frases en castella o andalus.
davefx: CC0. sharvard: Universitat d'Edimburg, CC BY 3.0 (parlants 0 = home, 1 = dona).
"""
import os, urllib.request
import numpy as np
try: import certifi; os.environ.setdefault('SSL_CERT_FILE', certifi.where())
except ImportError: pass
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/'
VEUS = {'davefx': ('davefx', None), 'sharvard-h': ('sharvard', 0), 'sharvard-d': ('sharvard', 1)}
_cau = {}


def carrega(m):
    if m not in _cau:
        from piper import PiperVoice
        d = ROOT + '/models/es'; f = f'{d}/es_ES-{m}-medium.onnx'
        if not os.path.exists(f + '.json'):
            os.makedirs(d, exist_ok=True); print('baixant', m, flush=True)
            for x in ('', '.json'): urllib.request.urlretrieve(f'{URL}{m}/medium/es_ES-{m}-medium.onnx{x}', f + x)
        _cau[m] = PiperVoice.load(f)
    return _cau[m]


def parla(text, veu, escala=1.0):
    from piper import SynthesisConfig
    m, parlant = VEUS[veu]
    c = list(carrega(m).synthesize(text, SynthesisConfig(speaker_id=parlant, length_scale=escala, noise_scale=.5, noise_w_scale=.4)))
    return np.concatenate([q.audio_float_array for q in c]).astype(np.float64), c[0].sample_rate
