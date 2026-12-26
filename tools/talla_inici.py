"""Treu el silenci (i l'espetec de Matxa, si hi es) d'abans de la veu d'un mp3 ja fet, per trames: no recodifica res.
Us: python tools/talla_inici.py carpeta...        (els mp3 son mono, MPEG-2 capa III, amb capcalera Info de LAME, com els que fa gen_audio.py)
Una trama fa servir bits de les anteriors (el "bit reservoir"): tallar pel mig i prou fa malbe el comenc. Aqui es posen davant una o dues trames
mudes que porten aquells mateixos bits, i la capcalera Info diu on comenca el so, a la mostra. El que queda es identic, mostra a mostra.
"""
import glob, os, struct, sys
import numpy as np
MARGE = .03                 # segons abans de la primera consonant
KBPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
N, LATERAL, DESC = 576, 9, 529      # mostres per trama, bytes d'informacio lateral en mono, retard propi del descodificador


def crc16(b, c=0):
    for x in b:
        c ^= x
        for _ in range(8): c = c >> 1 ^ 0xA001 if c & 1 else c >> 1
    return c


def trames(b):
    """(cua ID3 del davant, capcalera Info, [trames])"""
    i = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) if b[:3] == b'ID3' else 0; ini, T = i, []
    while i + 4 <= len(b):
        h = b[i:i + 4]; assert h[0] == 255 and h[1] == 0xF3 and h[2] >> 2 & 3 == 1 and h[3] >> 6 == 3, 'nomes mono, MPEG-2 capa III a 24 kHz, sense CRC'
        n = 72000 * KBPS[h[2] >> 4] // 24000 + (h[2] >> 1 & 1); T.append(b[i:i + n]); i += n
    assert i == len(b) and T[0][4 + LATERAL:][:4] == b'Info'
    return b[:ini], bytearray(T[0]), T[1:]


def talla(b, s):
    """el mateix mp3 sense les primeres `s` mostres"""
    id3, info, T = trames(b); j = 4 + LATERAL; q = j + 120                 # q: etiqueta LAME
    assert struct.unpack('>I', info[j + 4:j + 8])[0] == 15; d = info[q + 21:q + 24]; retard, farcit = d[0] << 4 | d[1] >> 4, (d[1] & 15) << 8 | d[2]
    abs_ = s + retard + DESC; f = abs_ // N - 2                              # dues trames abans: encavalcament i filtre
    if f < 1: return b
    cal = T[f][4]; dades = b''.join(t[4 + LATERAL:] for t in T[:f]); h = T[f][:4]; h = h[:2] + bytes([h[2] & 0xFD]) + h[3:]     # main_data_begin
    buit = 72000 * KBPS[h[2] >> 4] // 24000 - 4 - LATERAL; k = max(1, -(-cal // buit)); r = (dades[-cal:] if cal else b'').rjust(k * buit, b'\0')
    muts = [h + bytes([min(255, i * buit)]) + bytes(LATERAL - 1) + r[i * buit:(i + 1) * buit] for i in range(k)]; nou = muts + T[f:]; retard = abs_ - (f - k) * N - DESC; assert 0 <= retard < 4096
    cos = b''.join(nou); info[j + 8:j + 16] = struct.pack('>II', len(nou), len(info) + len(cos))
    info[j + 16:j + 116] = bytes(int(256 * i / 100) for i in range(100))      # bitrate constant: index lineal
    info[q + 21:q + 24] = bytes([retard >> 4, (retard & 15) << 4 | farcit >> 8, farcit & 255])
    info[q + 28:q + 32] = struct.pack('>I', len(info) + len(cos)); info[q + 32:q + 34] = struct.pack('>H', crc16(cos)); info[q + 34:q + 36] = struct.pack('>H', crc16(info[:q + 34]))
    return id3 + bytes(info) + cos


def veu(x, sr):
    """segon on comenca la primera consonant: la primera pujada despres que s'hagi apagat l'espetec. 0 si la veu ja comenca de seguida"""
    from scipy.signal import butter, sosfiltfilt
    n = int(.005 * sr); y = sosfiltfilt(butter(2, 60, 'high', fs=sr, output='sos'), x); r = np.sqrt((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1)); d = 20 * np.log10(r / r.max() + 1e-6)
    baix = next((i for i in range(1, len(d)) if d[i] < -62 and d[i:i + 6].max() < -56), None)                 # ja s'ha apagat
    if baix is None or baix * .005 > .2 or d[:baix].max() > -15: return 0                                      # el que hi ha abans no es un espetec: es veu
    terra, i = d[baix], baix
    while i < len(d):
        terra = min(terra, d[i])
        if d[i] > max(terra + 8, -74) and d[i:i + 4].min() > terra + 6:
            f = next((j for j in range(i, len(d)) if d[j:j + 10].max() < -62), len(d))
            if f == i or f - i > 24 or d[i:f].max() > -30: return i * .005
            i = f                           # un espetec que arriba una mica mes tard: menys de 120 ms, molt fluix, i torna el silenci
        i += 1
    return 0


if __name__ == '__main__':
    import soundfile as sf
    for c in sys.argv[1:]:
        L = sorted(glob.glob(c + '/*.mp3')); fets, tret = 0, []
        for p in L:
            x, sr = sf.read(p); t = veu(x, sr) - MARGE
            if t < .03: continue
            b = open(p, 'rb').read(); n = talla(b, int(t * sr))
            if n != b: open(p, 'wb').write(n); fets += 1; tret.append(t)
        print(f'{c}: {fets} de {len(L)} tallats' + (f', {np.median(tret):.2f} s de mediana, {max(tret):.2f} com a molt' if tret else ''))
