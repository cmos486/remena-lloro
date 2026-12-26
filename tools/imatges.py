"""Imatge social (web/icones/social.png i docs/social-1280x640.png) i captures del README. Us: .venv/bin/python tools/imatges.py
Tot surt dels dibuixos de l'app: la garrafa, els retrats i la lletra.
"""
import base64, json, os, subprocess, sys, threading, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', R + '/.cache/ms-playwright')
sys.path.insert(0, R + '/tools')
import serveix
from playwright.sync_api import sync_playwright

CARTA = """<!DOCTYPE html><meta charset="utf-8"><style>
@font-face { font-family: A; src: url(data:font/woff2;base64,%(lletra)s); }
* { box-sizing: border-box; margin: 0; } body { width: %(w)dpx; height: %(h)dpx; overflow: hidden; background: radial-gradient(ellipse 80%% 90%% at 26%% 45%%, #2a7a64, #12463a 60%%, #0b2c23); color: #f7ecd2; font-family: A; position: relative; }
.g { position: absolute; left: 62px; top: 56px; width: 330px; } .f { position: absolute; left: 300px; top: 44px; width: 150px; height: 150px; border-radius: 50%%; display: grid; place-items: center; font-size: 80px; color: #8e1f10; transform: rotate(9deg);
 background: radial-gradient(circle at 36%% 28%%, #fff6de, #f0d7a4 52%%, #cf9d5a); box-shadow: 0 10px 26px #0008, inset 0 0 0 4px #b98140, inset 0 0 0 8px #fff3d6, inset 0 0 0 10px #c4301c; }
h1 { position: absolute; left: 490px; top: 92px; font-weight: 400; font-size: 116px; line-height: 1; color: #f4b92f; } p { position: absolute; left: 494px; top: 344px; font-size: 38px; line-height: 1.2; }
.r { position: absolute; left: 494px; bottom: 44px; display: flex; gap: 12px; } .r img { width: 98px; height: 98px; border-radius: 50%%; box-shadow: 0 4px 12px #0007; }
</style><div class="g">%(garrafa)s</div><div class="f">22</div><h1>Remena,<br>lloro!</h1><p>El lloro del quinto<br>de Terrassa</p><div class="r">%(retrats)s</div>"""


def main():
    for q in ([], ['--prova']): subprocess.run(['node', R + '/tools/publica.mjs', *q], check=True, stdout=subprocess.DEVNULL)
    b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
    os.makedirs(R + '/docs', exist_ok=True); srv = serveix.servidor(0, R + '/dist-prova'); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://localhost:{srv.server_port}/'
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport=dict(width=1366, height=768)); g.goto(url + '?prova=3'); g.wait_for_selector('body[data-llest]')
        d = dict(garrafa=g.inner_html('.portada-garrafa'), lletra=b64(R + '/fonts/alfa-slab-one.woff2'),
                 retrats=''.join(f'<img src="data:image/svg+xml;base64,{b64(R + "/audio/lloros/" + l["id"] + "/retrat.svg")}">' for l in json.load(open(R + '/data/lloros.json'))))
        for w, h, f in ((1200, 630, 'web/icones/social.png'), (1280, 640, 'docs/social-1280x640.png')):
            q = b.new_page(viewport=dict(width=w, height=h)); q.set_content(CARTA % dict(d, w=w, h=h)); q.evaluate('document.fonts.ready'); q.screenshot(path=f'{R}/{f}'); q.close()
        g.click('#btnComenca'); g.wait_for_function("prova.P.pos >= 9 && document.querySelector('.bafarada.sala') && document.querySelector('#text').textContent", timeout=60000); time.sleep(.2); g.screenshot(path=R + '/docs/partida.png')
        for f, ruta, q in (('inici', '', '#btnJuga'), ('dites', 'dites/#n-22', '#n-22'), ('cartilles', 'cartilles/', '#mostraCartilla .caixa')):
            m = b.new_context(viewport=dict(width=390, height=780), device_scale_factor=2).new_page(); m.goto(url + ruta); m.wait_for_selector(q)
            if f == 'cartilles': m.locator('#mostraCartilla').scroll_into_view_if_needed()
            time.sleep(.5); m.screenshot(path=f'{R}/docs/{f}.png')


if __name__ == '__main__': main()
