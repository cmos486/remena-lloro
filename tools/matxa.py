"""Matxa-TTS v2 (Projecte Aina / BSC) amb onnxruntime, sense mes dependencies.
Us no comercial: https://huggingface.co/BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes (LICENSE.md)
"""
import os, re, urllib.request
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FITXER = 'matxa_v2_multiaccent_graphemes_20_steps_wavenext.onnx'
URL = 'https://huggingface.co/BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes/resolve/main/'
SR = 22050
# El README del model dona Elia=2, Grau=3, Emma=4, Pere=5, pero el to mesurat (107, 171, 110, 207 Hz) diu
# que va al reves, com a la versio 1.
VEUS = {'grau': 2, 'elia': 3, 'pere': 4, 'emma': 5, 'greu': 9, 'cf': 11, 'cm': 12,
        'f13': 13, 'm15': 15}   # les dues ultimes, sense nom al model: dona de 200 Hz i home de 145 Hz
# Taula de simbols del model (matcha/text/symbols.py, branca v2-graphemes): l'ordre es l'identificador.
_S = ['_'] + list(';:,.!?¡¿—…"«»“”()- ') + list('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz') + list(
    "ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ"
) + list('àáèéìíòóùú·üïöñ’#´')
ID = {s: i for i, s in enumerate(_S)}
_sessio = None


def sessio():
    global _sessio
    if _sessio is None:
        import onnxruntime as ort
        d = ROOT + '/models/matxa-v2'
        p = f'{d}/{FITXER}'
        if not os.path.exists(p):
            os.makedirs(d, exist_ok=True)
            print('baixant Matxa v2')
            for f in ('LICENSE.md', FITXER):
                urllib.request.urlretrieve(URL + f, f'{d}/{f}')
        o = ort.SessionOptions()
        o.intra_op_num_threads = int(os.environ.get('FILS', 4))
        o.add_session_config_entry('session.intra_op.allow_spinning', '0')
        o.log_severity_level = 3
        _sessio = ort.InferenceSession(p, o, providers=['CPUExecutionProvider'])
    return _sessio


def parla(text, veu, escala=1.0, temperatura=0.3):
    """escala > 1 = mes lent. Retorna float64 a 22050 Hz."""
    t = re.sub(r'\s+', ' ', text.lower()).strip()
    ids = [ID[c] for c in t if c in ID]
    x = np.zeros(2 * len(ids) + 1, np.int64)     # un buit entre simbols, com a l'entrenament
    x[1::2] = ids
    _, y = sessio().run(None, {
        'x': x[None], 'x_lengths': np.array([len(x)], np.int64),
        'scales': np.array([temperatura, escala], np.float32), 'spks': np.array([VEUS[veu]], np.int64)})
    return y.reshape(-1).astype(np.float64)
