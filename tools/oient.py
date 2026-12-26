"""Mesura com s'enten un audio amb Whisper (catala). Serveix per COMPARAR versions, no com a veritat.

Dues mesures per audio, sempre amb el murmuri de la sala barrejat a 7 dB per sota (com sonara de debo):
  sem   semblanca (0-1) entre el que transcriu Whisper i el text
  prob  probabilitat mitjana (0-1) que Whisper dona al text esperat en sentir l'audio; amb paraules
        soltes i argot es mes fiable que la transcripcio lliure
"""
import os, re, glob, difflib, json, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('HF_HOME', ROOT + '/.cache/hf')
import numpy as np
from math import gcd
from scipy.signal import resample_poly
MODEL = 'mlx-community/whisper-large-v3-turbo'
SR = 16000
SOROLL_DB = -7
FINESTRA = 1500       # trames de 10 ms
_num = {n: x['nom'] for n, x in json.load(open(ROOT + '/data/dites.json'))['numeros'].items()}


def norma(t):
    t = re.sub(r'\d+', lambda m: ' ' + _num.get(m[0], m[0]) + ' ', t.lower().replace('6-7', 'six seven'))
    t = unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode()
    return ' '.join(re.sub('[^a-z0-9]+', ' ', t).split())


def semblanca(a, b):
    a, b = norma(a).replace(' ', ''), norma(b).replace(' ', '')
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() if a and b else 0.


def actiu(x):
    """nivell RMS dels trams amb senyal (sense silencis)"""
    m = len(x) // 320
    e = np.sqrt((x[:m * 320].reshape(m, 320) ** 2).mean(1)) if m else np.array([abs(x).max()])
    return float(np.sqrt((e[e > .1 * e.max()] ** 2).mean()))


class Oient:
    def __init__(self):
        import mlx.core as mx, soundfile as sf
        from mlx_whisper.load_models import load_model
        from mlx_whisper.tokenizer import get_tokenizer
        d = glob.glob(os.environ['HF_HOME'] + '/hub/models--' + MODEL.replace('/', '--') + '/snapshots/*/')
        cami = d[0] if d and os.path.exists(d[0] + 'weights.safetensors') else MODEL     # sense xarxa si ja hi es
        self.mx, self.m = mx, load_model(cami, dtype=mx.float16)
        # Finestra de 15 s en lloc de 30: el doble de rapid i ordena igual (cap audio passa de 6 s).
        self.m.encoder._positional_embedding = self.m.encoder._positional_embedding[:FINESTRA // 2]
        self.m.dims.n_audio_ctx = FINESTRA // 2
        self.tks = {i: get_tokenizer(True, num_languages=self.m.num_languages, language=i, task='transcribe') for i in ('ca', 'es')}
        s, r = sf.read(ROOT + '/audio/fx/xivarri-bucle.mp3')
        self.sala = resample_poly(s, SR // gcd(SR, r), r // gcd(SR, r))
        self.sala /= actiu(self.sala)

    def prepara(self, x, sr):
        x = resample_poly(np.asarray(x, float), SR // gcd(SR, sr), sr // gcd(SR, sr))
        x = np.concatenate([np.zeros(SR // 3), x / actiu(x), np.zeros(SR // 3)])
        x = x + np.resize(self.sala, len(x)) * 10 ** (SOROLL_DB / 20)     # sempre el mateix tros: comparable
        return (x / abs(x).max() * .8).astype(np.float32)

    def puntua(self, audios, textos, idiomes=None):
        """audios: [(x, sr)]; textos: [[text acceptable, ...]]; idiomes: ['ca'|'es']. Retorna [{sent, sem, prob, nota}]."""
        out = [None] * len(audios); idiomes = idiomes or ['ca'] * len(audios)
        for idioma in sorted(set(idiomes)):
            ix = [i for i, q in enumerate(idiomes) if q == idioma]
            for i, r in zip(ix, self._puntua([audios[i] for i in ix], [textos[i] for i in ix], idioma)): out[i] = r
        return out

    def _puntua(self, audios, textos, idioma, lot=8):
        from mlx_whisper import audio as A, decoding as D
        mx, tk, out = self.mx, self.tks[idioma], []
        for i in range(0, len(audios), lot):
            mel = mx.stack([A.pad_or_trim(A.log_mel_spectrogram(self.prepara(*a), self.m.dims.n_mels, padding=A.N_SAMPLES), FINESTRA, axis=-2)
                            for a in audios[i:i + lot]]).astype(mx.float16)
            f = self.m.embed_audio(mel); mx.eval(f)
            res = D.decode(self.m, f, D.DecodingOptions(language=idioma, without_timestamps=True, sample_len=40))
            pre = list(tk.sot_sequence_including_notimestamps)
            for j, r in enumerate(res):
                opc = textos[i + j]; millor = 0.
                for t in {q for t in opc for q in (t, t.strip('!.') + '.')}:
                    ids = tk.encode(' ' + t)
                    lg = self.m.logits(mx.array([pre + ids]), f[j:j + 1])[0].astype(mx.float32)
                    lp = lg - mx.logsumexp(lg, axis=-1, keepdims=True)
                    k = mx.arange(len(ids)) + len(pre) - 1
                    millor = max(millor, float(mx.exp(lp[k, mx.array(ids)].mean())))
                sem = max(semblanca(r.text, t) for t in opc)
                out.append({'sent': r.text.strip(), 'sem': round(sem, 3), 'prob': round(millor, 3), 'nota': round((sem + millor) / 2, 3)})
        return out
