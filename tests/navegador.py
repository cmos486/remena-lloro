"""Proves amb Playwright. Us: .venv/bin/python tests/navegador.py [escenari...]
Sense arguments els llanca tots, un per nucli alhora (cada un amb el seu servidor i navegador). Captures a test-results/.
Van sobre dist-prova/, que es dist/ amb el rellotge accelerable, servit amb les capcaleres de deploy/plesk-nginx.conf;
`web`, `neta` i `bruta` van sobre dist/ tal com es publica.
"""
import functools, json, os, re, subprocess, sys, threading, time, math
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools'))
import serveix
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', R + '/.cache/ms-playwright')
OUT = R + '/test-results'
DOMINI = re.search(r"DOMINI = '([^']+)'", open(R + '/js/lloc.js').read())[1]
MIDES = [(390, 844), (1366, 768), (1920, 1080)]


class Mut(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class App:
    def __init__(self, p, vel=20, mida=(1366, 768), carpeta='dist-prova', abans=None, **ctx):
        self.srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mut, directory=R)) if carpeta == '.' else serveix.servidor(0, f'{R}/{carpeta}')
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.vel, self.errors = vel, []
        self.b = p.chromium.launch()
        self.c = self.b.new_context(viewport={'width': mida[0], 'height': mida[1]}, **ctx)
        self.pg = self.c.new_page(); self.pg.set_default_timeout(15000); self.demanats = []
        if abans: abans(self)
        self.pg.on('request', lambda r: self.demanats.append(r.url))
        self.pg.on('pageerror', lambda e: self.errors.append(str(e)))
        self.pg.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.pg.on('response', lambda r: self.errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        self.url = f'http://localhost:{self.srv.server_port}/' + (f'?prova={vel}' if vel > 1 else '')
        if carpeta != '.': self.obre()

    def obre(self):
        self.pg.goto(self.url); self.pg.wait_for_selector('body[data-llest]')
        if self.vel > 1: self.js('prova.so.registre = []')

    def js(self, s): return self.pg.evaluate(s)
    def espera(self, s, t=60): self.pg.wait_for_function(s, timeout=t * 1000, polling=20)
    def reg(self): return self.js('prova.so.registre')
    def net(self): assert not self.errors, self.errors[:5]


def revisa(reg, vel, interval=None):
    """El lloro no es trepitja, no es talla res i entre boles es respecten els temps (en segons de partida)."""
    assert not [r for r in reg if 'error' in r], [r for r in reg if 'error' in r][:3]
    assert not [r for r in reg if r.get('tallat')]
    ll = [r for r in reg if r['bus'] == 'lloro']
    for a, b in zip(ll, ll[1:]): assert b['t0'] >= a['t1'] - .001, ('es trepitgen', a, b)
    fitxes = [i for i, r in enumerate(reg) if r['k'] == 'fx/fitxa']
    pas, busca = [], []
    for i, j in zip(fitxes, fitxes[1:]):
        pas.append((reg[j]['t0'] - reg[i]['t0']) * vel)
        veus = [r['t1'] for r in reg[i:j] if r['bus'] == 'lloro' or r['k'].startswith('cor/')]
        busca.append((reg[j]['t0'] - max(veus)) * vel)
    if interval:
        assert min(pas) > interval - .5, min(pas)
        assert min(busca) >= 1, min(busca)
    return pas, busca


def auto(p):
    a = App(p); a.pg.click('#btnComenca'); t = time.time()
    a.espera('prova.P.acabats && !prova.so.vius.size', 100)
    o = a.js('prova.P.ordre'); assert sorted(o) == list(range(1, 91)) and a.js('prova.P.pos') == 90
    a.espera("document.querySelectorAll('#tauler .surt').length === 90", 3)
    reg = a.reg(); pas, busca = revisa(reg, a.vel, 7); a.net()
    assert len(pas) == 89
    return (f'90 boles a {a.vel}x en {time.time()-t:.0f} s; entre boles {min(pas):.1f}-{max(pas):.1f} s (mitjana {sum(pas)/89:.1f}); '
            f'minim per buscar {min(busca):.1f} s; {sum(r["k"].startswith("public/") for r in reg)} crits')


def manual(p):
    a = App(p, 30); a.pg.click('[data-mode] label:has([value=manual])'); a.pg.click('#btnComenca')
    a.espera('prova.P.obert && !prova.cantant'); time.sleep(1.2)      # 36 s de partida sense premer res
    assert a.js('prova.P.pos') == 0
    a.pg.keyboard.press('Space'); a.espera('prova.P.pos === 1 && prova.cantant')
    for _ in range(5): a.pg.keyboard.press('Space')                   # cinc cops durant la cantada: nomes en val un
    a.espera('prova.P.pos === 2 && !prova.cantant'); time.sleep(.8)
    assert a.js('prova.P.pos') == 2
    a.pg.click('#escena'); a.espera('prova.P.pos === 3 && !prova.cantant')          # toc
    a.pg.click('#btnSeguent'); a.espera('prova.P.pos === 4 && !prova.cantant')      # boto
    for i in range(5, 91):
        a.pg.keyboard.press('Space'); a.espera(f'prova.P.pos === {i} && !prova.cantant')
    a.espera('prova.P.acabats && !prova.so.vius.size'); revisa(a.reg(), a.vel); a.net()
    assert len(set(a.js('prova.P.ordre'))) == 90
    k = [r['k'] for r in a.reg()]
    return f'90 boles a cops de tecla; {sum(x.startswith("public/") for x in k)} crits, {k.count("fx/petar-dits")} dits i {k.count("fx/pluja-guixes")} guixes mentre s\'espera'


def modes(p):
    a = App(p, 20); a.pg.click('#btnComenca'); a.espera('prova.P.pos === 2')
    a.pg.click('#joc [data-mode] label:has([value=manual])'); a.espera('!prova.cantant'); n = a.js('prova.P.pos'); time.sleep(1.5)
    assert a.js('prova.P.pos') == n, 'en manual no ha de sortir res'
    a.pg.click('#joc [data-mode] label:has([value=auto])'); a.espera(f'prova.P.pos === {n + 1}')
    a.pg.click('#btnSeguent'); a.espera('!prova.cantant'); n = a.js('prova.P.pos'); time.sleep(1); assert a.js('prova.P.pos') == n, 'pausa'
    a.pg.click('#btnDesfes'); assert a.js('prova.P.pos') == n - 1
    x = a.js('prova.P.ordre')[n - 1]
    assert a.js(f"!document.querySelector('#tauler [data-n=\"{x}\"]').classList.contains('surt')")
    a.pg.click('#btnSeguent'); a.espera(f'prova.P.pos >= {n}')
    a.pg.click('#btnRemena'); a.espera("prova.so.registre.filter(r => r.k === 'fx/garrafa-llarga').length >= 2"); a.net()
    return 'canvi de mode, pausa, desfer i remenar'


def picada(p):
    a = App(p, 10)
    a.pg.fill('#jugadors', '85'); a.pg.fill('#pct', '10'); assert '76,50' in a.pg.inner_text('#potInici')
    a.pg.click('#btnComenca'); a.espera("prova.P.pos === 3 && [...prova.so.vius].some(v => v.bus === 'lloro')")
    t = a.js("(() => { document.querySelector('#btnPicat').click(); return [prova.so.ctx.currentTime, [...prova.so.vius].filter(v => v.bus === 'lloro').length] })()")
    ll = [r for r in a.reg() if r['bus'] == 'lloro']
    assert t[1] == 0 and ll[-1]['tallat'] and ll[-1]['t1'] - t[0] < .05
    tall = (ll[-1]['t1'] - t[0]) * 1000
    o = a.js('prova.P.ordre'); casella = lambda n: a.pg.click(f'#tauler [data-n="{n}"]')
    k0 = [r['k'] for r in a.reg()]; i = k0.index('lloros/montse/juguen-085'); assert k0.index('lloros/montse/frase-comenca') < i < k0.index('fx/garrafa-llarga')
    assert any(k in k0[i:] for k in ('public/mesgent', 'public/tornahi')), 'la sala protesta'
    # dolenta: un numero que no ha sortit
    time.sleep(.2)
    casella(o[0]); casella(o[50]); assert a.pg.inner_text('#comptaCaixa') == '2/15'
    a.espera("prova.so.registre.some(r => r.k === 'lloros/montse/frase-nosurt')")
    assert a.pg.locator('#tauler .mal').count() == 1 and a.pg.locator('#tauler .be').count() == 1
    a.pg.click('#btnFalsa'); a.espera('prova.P.pos >= 4')
    ks = [r['k'] for r in a.reg()]
    for k in ('public/afaiteu', 'fx/buuu', 'lloros/montse/frase-falsa', 'fx/cop-taula', 'fx/eeeh', 'lloros/montse/frase-picat'): assert k in ks, k
    n3 = f'lloros/montse/num-{o[2]:02d}'; assert n3 in ks[ks.index('lloros/montse/frase-falsa'):], 'la cantada tallada es repeteix'
    # bona: quinze numeros sortits i quatre guanyadors
    a.espera('prova.P.pos >= 16'); a.pg.keyboard.press('h'); time.sleep(.2)
    for n in o[:15]: casella(n)
    assert a.pg.inner_text('#comptaCaixa') == '15/15' and 'tots' in a.pg.inner_text('#avisCaixa')
    a.pg.fill('#guanyadors', '4'); a.pg.click('#btnBona')
    assert '19,12' in a.pg.inner_text('#festaImport') and '0,02' in a.pg.inner_text('#festaDetall'), a.pg.inner_text('#festaDetall')
    a.espera("prova.so.registre.some(r => r.k.startsWith('public/pagui')) && prova.so.registre.some(r => r.k === 'fx/aplaudiments')")
    a.pg.click('#btnEnrere'); a.pg.fill('#guanyadors', '1'); a.pg.click('#btnBona'); assert '76,50' in a.pg.inner_text('#festaImport')
    time.sleep(.5); a.pg.click('#btnFestaNova'); assert a.js('document.body.dataset.pantalla') == 'inici'
    # un toc sense voler no perd l'import, ni recarregant ni canviant la modalitat
    assert '76,50' in a.pg.inner_text('#continuaText'); a.pg.click('#inici label:has([data-pref=modalitat][value=valles])'); a.obre(); assert '76,50' in a.pg.inner_text('#continuaText')
    a.pg.click('#btnContinua'); assert a.pg.is_visible('#festa') and '76,50' in a.pg.inner_text('#festaImport'); time.sleep(.2); a.pg.click('#btnFestaNova'); time.sleep(.2); a.pg.click('#btnComenca')
    assert a.js("prova.P.pos === 0 && prova.P.fase === 'joc'") and not a.pg.is_visible('#festa'); a.net()
    return f'lloro tallat en {max(0, tall):.0f} ms; dolenta i bona; 76,50 entre 4 = 19,12 i en sobren 0,02'


def valles(p):
    a = App(p, 20); a.pg.fill('#jugadors', '85'); a.pg.fill('#pct', '10')
    assert 'plena' in a.pg.inner_text('#inici [data-si-modalitat=terrassa]'); a.pg.click('#inici label:has([data-pref=modalitat][value=valles])')
    assert not a.pg.is_visible('#inici [data-si-modalitat=terrassa]'); t = a.pg.inner_text('#potParts'); assert '15,30' in t and '61,20' in t, t
    os.makedirs(OUT, exist_ok=True); a.pg.screenshot(path=OUT + '/valles.png', full_page=True)
    a.pg.click('#btnComenca'); a.espera('prova.P.pos === 6'); t = a.pg.inner_text('#potJoc'); assert '15,30' in t and '61,20' in t, t
    a.pg.set_viewport_size(dict(width=360, height=740)); a.js("prova.P.jugadors = 200; prova.P.aportacio = 2000"); a.pg.click('#joc [data-mode] label:has([value=manual])')
    a.pg.click('#btnAjustos'); a.pg.keyboard.press('Escape'); a.js("document.querySelector('#ajustos [data-pref=pctQuinto]').dispatchEvent(new Event('input', { bubbles: true }))")
    a.js("document.querySelector('.barra').scrollWidth <= innerWidth && document.querySelector('#joc').scrollLeft === 0"), 'Ajustos ha de caber al mobil'
    a.pg.screenshot(path=OUT + '/360-valles-joc.png'); a.js("prova.P.jugadors = 85; prova.P.aportacio = 100"); a.pg.set_viewport_size(dict(width=1366, height=768)); a.pg.click('#joc [data-mode] label:has([value=auto])')
    a.pg.keyboard.press('h'); assert a.pg.inner_text('#comptaCaixa') == '0/5'
    a.pg.fill('#guanyadors', '2'); a.pg.click('#btnBona'); assert '7,65' in a.pg.inner_text('#festaImport') and 'Quinto' in a.pg.inner_text('#festaTitol')
    time.sleep(1); a.pg.screenshot(path=OUT + '/quinto.png'); n = a.js('prova.P.pos'); a.obre(); a.pg.click('#btnContinua')
    assert '7,65' in a.pg.inner_text('#festaImport'), 'sobreviu a una recarrega'
    a.pg.click('#btnSeguim'); a.espera(f'prova.P.pos >= {n} + 2'); a.pg.keyboard.press('h')
    assert a.pg.inner_text('#comptaCaixa') == '0/15'; a.pg.click('#btnBona'); assert '61,20' in a.pg.inner_text('#festaImport'); a.net()
    return 'quinto 15,30 (2 guanyadors: 7,65) i despres plena 61,20'


def recarrega(p):
    a = App(p, 10); a.pg.click('#btnComenca'); a.espera('prova.P.pos === 5 && prova.cantant')
    o = a.js('prova.P.ordre'); a.obre()
    assert '5 boles' in a.pg.inner_text('#continuaText'); a.pg.click('#btnContinua')
    assert a.js('prova.P.ordre') == o and a.js("document.querySelectorAll('#tauler .surt').length") == 5
    a.espera('prova.P.pos >= 7'); assert a.reg()[0]['k'].startswith('lloros/montse/num-') or a.reg()[0]['k'].startswith('fx/')
    a.pg.keyboard.press('h'); time.sleep(.2); a.pg.click(f'#tauler [data-n="{o[0]}"]'); a.obre(); a.pg.click('#btnContinua')
    assert a.pg.inner_text('#comptaCaixa') == '1/15', 'la comprovacio tambe sobreviu'; a.net()
    return 'partida i comprovacio sobreviuen'


def frases(p):
    a = App(p, 30); a.pg.click('#detallFrases summary'); a.pg.click('#detallFrases .fila .boto >> nth=0'); a.obre()
    assert 'tretes' in a.pg.inner_text('#resumFrases') and a.pg.locator('#detallFrases [data-frase]:checked').count() == 0
    prohibits = a.js("""(() => { const t = new Set(prova.dites.delicades.map(f => f.text)), k = [], M = prova.M;
      for (const x of Object.values(prova.dites.numeros)) for (const v of x.variants) { if (t.has(v.cantada)) k.push('lloros/montse/' + M.clauDita(v)); if (t.has(v.resposta)) k.push(M.clauCor(v.respostaVeu ?? v.resposta)); }
      for (const l of Object.values(prova.dites.terminacions)) for (const v of l) if (t.has(v.text)) k.push(M.clauCor(v.veu ?? v.text));
      for (const [c, v] of Object.entries(prova.dites.public)) if (t.has(v.text)) k.push('public/' + c); return k })()""")
    a.pg.click('#btnComenca'); a.espera('prova.P.acabats', 100)
    s = {r['k'] for r in a.reg()} & set(prohibits); assert not s, s; a.net()
    return f'partida sencera amb tot tret: cap dels {len(set(prohibits))} audios no ha sonat'


def dites(p):
    """Origen de les frases i pantalla de totes les dites: la mateixa llista de tretes que "Frases de la partida"."""
    a = App(p, 5); a.pg.click('#detallFonts summary'); a.pg.click('#detallFonts .fila .boto >> nth=0')
    act = a.js("[...document.querySelectorAll('#detallFonts [data-font]:checked')].map(e => e.dataset.font)")
    assert set(act) == {f['id'] for f in a.js('prova.dites.fonts') if f['zona'] == 'Terrassa'}, act
    a.pg.click('#detallFonts .fila .boto >> nth=1')
    off = a.js("[...document.querySelectorAll('#detallFonts [data-font]:not(:checked)')].map(e => e.dataset.font)")
    assert set(off) == {'foll', 'babel', 'bettyboop'}, off
    a.pg.click('#btnDites'); vis = lambda q: a.pg.locator(q + ':visible').count()
    n = a.pg.locator('.dita').count(); assert n == 328, n
    a.pg.fill('#cercaDites', '22'); assert vis('#llistaDites section') == 1 and a.pg.inner_text('#llistaDites section:visible h2') == '22'
    a.pg.fill('#cercaDites', 'polvets'); assert vis('.dita') == 1
    f = a.pg.locator('.dita:visible'); assert 'Records de Terrassa' in f.inner_text() and f.locator('a').first.get_attribute('href').startswith('https://')
    f.locator('.sona').nth(1).click(); a.espera("prova.so.registre.some(r => r.k === 'cor/de-polvets-a-la-nena')")
    f.locator('.commuta').click(); assert a.js("prova.prefs.frases['Una dotzena!|De polvets a la nena!']") is False
    a.pg.fill('#cercaDites', 'xyzzy'); assert a.pg.is_visible('#capDita')
    os.makedirs(OUT, exist_ok=True); a.pg.fill('#cercaDites', '12'); a.pg.screenshot(path=OUT + '/dites.png')
    a.pg.set_viewport_size(dict(width=390, height=844)); a.pg.fill('#cercaDites', ''); a.pg.screenshot(path=OUT + '/390-dites.png')
    assert a.js('document.body.scrollWidth <= innerWidth'), 'desborda'
    a.pg.click('#btnTornaDites'); a.pg.click('#detallFrases summary')
    assert 'polvets' in a.pg.inner_text("#detallFrases ul:last-of-type"), 'la mateixa llista'
    a.pg.screenshot(path=OUT + '/390-frases.png', full_page=True)
    a.pg.click('#detallFrases .fila .boto >> nth=1'); assert a.js('Object.keys(prova.prefs.frases).length') == 0; a.net()
    return f'{n} frases a la llista; cercador, escoltar, treure i tornar a posar'


def lloros(p):
    """Triar qui fa de lloro i sentir-ne la mostra: tocar-ne un altre talla l'anterior."""
    a = App(p, 4); L = a.js('prova.lloros.map(l => l.id)'); esc = lambda i: f'#inici .lloro[data-id="{i}"] .escolta'
    assert a.pg.locator('#inici .lloro').count() == len(L) and a.js('prova.actiu') == 'montse'
    a.pg.click(esc('cisco')); a.espera("prova.so.registre.some(r => r.k === 'lloros/cisco/saluda')")
    assert a.pg.inner_text(esc('cisco')) == 'Para'
    a.pg.click(esc(L[-1])); a.espera(f"prova.so.registre.some(r => r.k === 'lloros/{L[-1]}/saluda')")
    a.espera('!prova.escoltant'); R = a.reg(); ks = [r['k'] for r in R]
    assert [r for r in R if r['k'] == 'lloros/cisco/saluda'][0].get('tallat'), 'el d\'abans calla'
    assert ks[-3:] == [f'lloros/{L[-1]}/{k}' for k in ('saluda', 'dita-parellassa-de-vuits', 'num-67')], ks
    assert not any('xivarri' in k for k in ks)
    a.pg.click('#inici .lloro[data-id="ramon"] .tria'); a.espera("prova.prefs.lloro === 'ramon'"); a.obre()
    assert a.js('prova.actiu') == 'ramon'; a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 3')
    ll = {r['k'].split('/')[1] for r in a.reg() if r['bus'] == 'lloro'}; assert ll == {'ramon'}, ll
    # des d'ajustos, a mitja partida
    a.pg.click('#btnAjustos'); a.pg.click('#ajustos .lloro[data-id="montse"] .tria'); a.espera("prova.prefs.lloro === 'montse'"); a.pg.keyboard.press('Escape')
    a.espera("prova.so.registre.some(r => r.k === 'lloros/montse/saluda')"); n = a.js('prova.P.pos'); a.espera(f'prova.P.pos >= {n} + 2')
    revisa(a.reg(), a.vel); a.net()
    return f'{len(L)} lloros; mostra, tria, memoria i canvi des d\'ajustos'


def canvi(p):
    """Canvi de lloro a mitja partida: ni talla la cantada ni es perd cap bola."""
    a = App(p, 12); a.pg.click('#btnComenca'); quins = ['montse']
    for i, com in enumerate(('ramon', 'atzar', 'mateix', 'ramon')):
        a.espera(f'prova.P.pos >= {3 + i * 4} && prova.cantant'); a.pg.keyboard.press('l') if i % 2 else a.pg.click('#btnCanvi')
        assert a.pg.is_visible('#canvi'); a.espera('!prova.cantant'); n = a.js('prova.P.pos'); time.sleep(1.2)
        assert a.js('prova.P.pos') == n, 'mentre es tria no surt cap bola'
        abans = a.js('prova.prefs.lloro')
        if com == 'atzar': a.pg.click('#btnAtzar'); a.espera(f"prova.prefs.lloro !== '{abans}'")
        elif com == 'mateix': a.pg.click('#btnMateix')
        else: a.pg.click(f'#canvi .lloro[data-id="{com}"] .tria')
        a.espera("!document.querySelector('#canvi').open"); ara = a.js('prova.prefs.lloro')
        assert (ara == abans) == (com == 'mateix')
        if ara != abans: quins.append(ara); a.espera(f"prova.so.registre.some(r => r.k === 'lloros/{ara}/saluda')")
    a.espera('prova.P.pos >= 20'); R = a.reg(); revisa(R, a.vel); ks = [r['k'] for r in R]
    assert ks.count('public/canvi') >= 4
    o, f = a.js('prova.P.ordre'), sum(k == 'fx/fitxa' for k in ks); assert f == a.js('prova.P.pos') and len(set(o)) == 90
    a.net(); return f'canvis: {" > ".join(quins)}; {f} boles, cap de perduda ni cap cantada tallada'


COMBIS = [(f, n, e) for f, n in (('sencera', 1), ('sencera', 2), ('retallar', 6), ('retallar', 12)) for e in ('quinto', 'nadal', 'festa', 'net')]


def gris(pg, escala):
    """una pagina de PDF en grisos, files per columnes"""
    m = pg.render(scale=escala, grayscale=True).to_numpy(); return m[..., 0] if m.ndim == 3 else m


def revisa_pdf(f, fulls, nx, caixes_full):
    """Rasteritza el PDF: tantes pagines com fulls, res tocant la vora i cada casella amb els quatre costats, a 1x i ampliat."""
    import numpy as np, pypdfium2 as pdfium
    d = pdfium.PdfDocument(f); assert len(d) == fulls, (f, len(d), fulls)
    for pg in (d[0], d[len(d) - 1]):
        w, h = pg.get_size(); assert abs(w - 595) < 2 and abs(h - 842) < 2, (f, w, h)
        for dpi in (110, 300):
            m = gris(pg, dpi / 72) < 150; k = dpi / 25.4
            ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() / k, xs.max() / k, ys.min() / k, ys.max() / k
            assert x0 > 4 and x1 < 206 and y0 > 4 and y1 < 293, (f, 'massa a prop de la vora', x0, x1, y0, y1)
        yield m, k, (x0, x1, y0, y1)


def linies(m, k, caixes):
    """caixes: [x, y, w, h] en mm de pagina. Retorna el pitjor percentatge de linia present."""
    import numpy as np
    r = max(2, round(.35 * k)); pitjor = 1
    for x, y, w, h in caixes:
        for i in range(6):
            c = round((x + w * i / 5) * k); pitjor = min(pitjor, m[round((y + .5) * k):round((y + h - .5) * k), c - r:c + r + 1].any(1).mean())
        for i in range(4):
            c = round((y + h * i / 3) * k); pitjor = min(pitjor, m[c - r:c + r + 1, round((x + .5) * k):round((x + w - .5) * k)].any(0).mean())
    return pitjor


TRIA_JS = """(() => { const c = (n, v) => document.querySelector(`[name=${n}][value="${v}"]`).click();
  document.querySelector('#btnCartilles').click(); c('tipus', '%s'); c('format', '%s'); c('perFull', '%s'); c('estil', '%s');
  const n = document.querySelector('#nCartilles'); n.value = %d; n.dispatchEvent(new Event('input', { bubbles: true })); window.print = () => {};
  document.querySelector('#btnImprimeix').click(); return true })()"""


def adorns(p):
    """Cap dibuix de cap estil no toca un rotul, una caixa ni el marc: es pinten per separat i es mesura la distancia en mm."""
    import base64, numpy as np
    a = App(p, 1, (1000, 1400), 'dist'); a.pg.goto(a.url + 'cartilles/'); a.pg.wait_for_selector('body[data-llest]'); a.js('document.fonts.ready'); K = 5; MARGE = .3
    a.js("""void (async () => { const k = await import(document.querySelector('script[type=module]').src.replace('pagina-cartilles', 'cartilles')); const totes = Object.fromEntries(Object.keys(k.TIPUS).map(t => [t, k.fesCartilles(t, 100)]));
      window.pinta = (tipus, format, perFull, estil, full) => { document.body.innerHTML = k.fulls(totes[tipus], { tipus, format, perFull, estil }).at(full); document.body.className = ''; const s = document.querySelector('svg');
      s.setAttribute('width', 950); s.setAttribute('height', 1350); return document.querySelectorAll('.adorn').length } })()""")
    a.espera("typeof window.pinta === 'function'"); a.js("(() => { const s = new CSSStyleSheet(); document.adoptedStyleSheets = [s]; window.regla = t => s.replaceSync('html, body { background: #fff !important; margin: 0; padding: 0 } svg { position: fixed; inset: 0; width: 950px !important; height: 1350px !important; max-width: none } ' + t); return true })()")
    ulls = a.b.new_page()

    def tinta(regla):
        a.pg.evaluate('t => regla(t)', regla); png = base64.b64encode(a.pg.screenshot(clip=dict(x=0, y=0, width=950, height=1350))).decode()
        # el mateix navegador descodifica la captura: un bit per punt, 1 on hi ha tinta
        b = ulls.evaluate('''async t => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))])), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0);
          const d = c.getImageData(0, 0, i.width, i.height).data, o = new Uint8Array(Math.ceil(d.length / 32)); for (let j = 0; j < d.length / 4; j++) if (.299 * d[4 * j] + .587 * d[4 * j + 1] + .114 * d[4 * j + 2] < 215) o[j >> 3] |= 128 >> (j & 7);
          let s = ''; for (let j = 0; j < o.length; j += 8192) s += String.fromCharCode(...o.subarray(j, j + 8192)); return btoa(s) }''', png)
        return np.unpackbits(np.frombuffer(base64.b64decode(b), np.uint8))[:950 * 1350].reshape(1350, 950).astype(bool)

    def engreixa(m, r):
        for eix in (0, 1): m = np.logical_or.reduce([np.roll(m, q, eix) for q in range(-r, r + 1)])      # hi ha marge blanc: la volta no toca res
        return m
    dolents, n = [], 0
    for estil in ('nadal', 'quinto', 'festa'):
        for f, q in (('sencera', 1), ('sencera', 2), ('retallar', 6), ('retallar', 12)):
            for tipus in ('primera', 'segona', 'aleatoria'):
                full = {'primera': 0, 'segona': -1, 'aleatoria': -1}[tipus]      # l'ultim: numeros de tres xifres
                assert a.pg.evaluate('x => pinta(...x)', [tipus, f, q, estil, full]) >= 7; n += 1
                dib = tinta('svg > :not(.adorn) { visibility: hidden }'); rot = tinta('.adorn { visibility: hidden }'); assert dib.any() and rot.any()
                xoc = engreixa(dib, round(MARGE * K)) & rot
                if xoc.any(): ys, xs = np.where(xoc); dolents.append((estil, f, q, tipus, 'px', int(xoc.sum()), 'mm', round(xs.min() / K), round(ys.min() / K)))
    assert not dolents, '\n'.join(map(str, dolents)); a.net()
    return f'{n} fulls de 3 estils: cap dibuix a menys de {MARGE} mm d\'un rotul, una caixa o el marc'


def numero(p):
    """PDF de 100 cartilles en cada estil i format: a dalt de cada una hi ha el seu numero, un sol cop, el mateix que a la vista previa, i cap mes xifra."""
    import pypdfium2 as pdfium
    os.makedirs(OUT + '/pdf', exist_ok=True); a = App(p, 5); K = 189.68 / 190 * 72 / 25.4; M = .4 * 72; mirades = 0; mides = {}
    for f, n, e in COMBIS:
        a.js(TRIA_JS % ('aleatoria', f, n, e, 100)); a.espera("document.querySelectorAll('#impressio .num').length === %d" % (100 if f == 'sencera' else 600), 10)
        bons = [str(i) for i in range(1, 101)] if f == 'sencera' else [f'{i}-{k}' for i in range(1, 101) for k in range(1, 7)]
        D = a.js("""[...document.querySelectorAll('#impressio svg')].map(s => {
          return { num: [...s.querySelectorAll('.num')].map(q => [q.textContent, +(q.getAttribute('font-size') ?? q.parentNode.getAttribute('font-size'))]), dins: [...s.querySelectorAll('.caixa')].map(c => [...c.querySelectorAll('text')].map(q => q.textContent).join(' ')), caixes: [...s.querySelectorAll('.caixa')].map(c => c.dataset.caixa.split(',').map(Number)) } })""")
        assert [q[0] for d in D for q in d['num']] == bons, (f, n, e); mides[f, n, e] = min(q[1] for d in D for q in d['num'])
        mostra = a.js("[...document.querySelectorAll('#mostraCartilla .num')].map(q => q.textContent)"); assert mostra == [q[0] for q in D[0]['num']], 'la vista previa diu el mateix'
        r = f'{OUT}/pdf/numero-{f}-{n}-{e}.pdf'; a.pg.pdf(path=r, format='A4', margin=dict(top='0.4in', bottom='0.4in', left='0.4in', right='0.4in'))
        pdf = pdfium.PdfDocument(r); assert len(pdf) == len(D); cols = {6: 2, 12: 3}.get(n, 1); files = {1: 1, 2: 2, 6: 3, 12: 4}[n]; cw, ch = (190 - 6 * (cols - 1)) / cols, (270 - 6 * (files - 1)) / files; tots = []
        for pg, d in zip(pdf, D):
            t, H = pg.get_textpage(), pg.get_height(); lletres = []                # cada lletra, amb el seu centre en mm del full
            for j in range(t.count_chars()):
                c = t.get_text_range(j, 1)
                if c.strip(): l, b, r2, d2 = t.get_charbox(j); lletres.append((c, ((l + r2) / 2 - M) / K, (H - M - (b + d2) / 2) / K))
            per = 6 if f == 'sencera' else 1
            for i, (num, _) in enumerate(d['num']):
                x, y = (i % cols) * (cw + 6), (i // cols) * (ch + 6); cx = d['caixes'][i * per:(i + 1) * per]
                zona = lambda y0, y1: ''.join(c for c, u, v in lletres if x <= u <= x + cw and y0 <= v <= y1)
                dalt, baix = zona(y, min(c[1] for c in cx) - .3), zona(max(c[1] + c[3] for c in cx) + .3, y + ch)
                assert re.findall(r'[\d-]*\d', dalt) == [num] and dalt.count('Cartilla') == 1 and 'Aleat' in dalt + ('Aleat' if (f, e) == ('retallar', 'net') else ''), (f, n, e, num, dalt)
                assert baix == DOMINI, (f, n, e, num, baix)
                xifres = lambda l: sorted(''.join(re.findall(r'\d', ' '.join(l))))           # el PDF enganxa caselles veines: es comparen les xifres
                assert xifres([zona(min(c[1] for c in cx), max(c[1] + c[3] for c in cx))]) == xifres(d['dins'][i * per:(i + 1) * per]), (f, n, e, num)
                tots.append(num)
        assert tots == bons and {'1', '20', '100'} <= {q.split('-')[0] for q in tots}; mirades += len(tots)
    for (f, n, e), m in mides.items(): assert m >= mides[f, n, 'net'], ('mes petit que a Blanc i negre', f, n, e, m)
    a.net(); return f'{len(COMBIS)} PDF de 100 cartilles: {mirades} numeros, cada un un sol cop, al seu lloc i igual que a la vista previa'


def impressio(p):
    """PDF de cada format i estil, amb Chromium i amb el WebKit del sistema, i revisio de cada pagina."""
    os.makedirs(OUT + '/pdf', exist_ok=True); a = App(p, 5); tipus = ('primera', 'segona', 'aleatoria'); casos, pitjor = [], 1
    for i, (f, n, e) in enumerate(COMBIS):
        q = 3 if f == 'sencera' else 2; fulls = -(-q // n) if f == 'sencera' else -(-q * 6 // n)
        js = TRIA_JS % (tipus[i % 3], f, n, e, q); nom = f'{f}-{n}-{e}'; casos.append((nom, js, fulls, f, n))
        a.js(js); a.espera(f"document.querySelectorAll('#impressio svg').length === {fulls}", 5)
        a.pg.pdf(path=f'{OUT}/pdf/chromium-{nom}.pdf', format='A4', margin=dict(top='0.4in', bottom='0.4in', left='0.4in', right='0.4in'))
    # la geometria de les caixes surt del mateix SVG
    geo = {}
    for nom, js, *_ in casos:
        a.js(js); time.sleep(.05); geo[nom] = a.js("[...document.querySelector('#impressio svg').querySelectorAll('.caixa')].map(g => g.dataset.caixa.split(',').map(Number))")
    a.net(); motors = ['chromium']
    if sys.platform == 'darwin':
        b = OUT + '/webkit_pdf'; subprocess.run(['swiftc', '-O', R + '/tests/webkit_pdf.swift', '-o', b], check=True, capture_output=True)
        subprocess.run([b, a.url, OUT + '/pdf'] + [x for nom, js, *_ in casos for x in ('webkit-' + nom, js)], check=True, timeout=120); motors.append('webkit')
    for motor in motors:
        for nom, _, fulls, f, n in casos:
            for i, (m, k, (x0, x1, y0, y1)) in enumerate(revisa_pdf(f'{OUT}/pdf/{motor}-{nom}.pdf', fulls, 0, 0)):
                if i: continue                                      # la primera pagina es plena: d'aqui surt l'escala
                esc = (x1 - x0) / 190; ox, oy = x0, y0
                assert .95 < esc < 1.03, (motor, nom, esc)
                l = linies(m, k, [(ox + x * esc, oy + y * esc, w * esc, h * esc) for x, y, w, h in geo[nom]]); pitjor = min(pitjor, l)
                assert l > .995, (motor, nom, 'falten linies', l)
    return f'{len(casos)} combinacions amb {" i ".join(motors)}; linies presents al {pitjor * 100:.1f} % com a minim'


def propi(p):
    """Una gravacio a audio/propi/<mateixa ruta>.mp3 te preferencia: lloro, crits i respostes. No escriu res a audio/."""
    import shutil, tempfile
    d = tempfile.mkdtemp(); K = ['public/pico', 'cor/cu', 'lloros/montse/num-05']; sys.path.insert(0, R + '/tools'); import manifest
    for k in K:
        for f in (f'{d}/{k}.mp3', f'{d}/propi/{k}.mp3'): os.makedirs(os.path.dirname(f), exist_ok=True); shutil.copy(R + '/audio/fx/fitxa.mp3', f)
    manifest.AUDIO = d; manifest.escriu_manifest(); L = json.load(open(d + '/manifest.json')); shutil.rmtree(d)      # el manifest de debo els troba
    assert all('propi/' + k in L['audios'] for k in K) and set(L['versions']) == {'comu', 'montse'}
    a = App(p, 5); real = json.load(open(R + '/audio/manifest.json')); real['audios'] += ['propi/' + k for k in K]; demanats = []
    ver = lambda k: real['versions'][k.split('/')[1] if k.startswith('lloros/') else 'comu']
    a.c.route('**/data/audios.json', lambda r: r.fulfill(json={**real, 'mides': {}}))
    a.c.route('**/audio/*/propi/**', lambda r: (demanats.append(r.request.url.split('/audio/')[1]), r.fulfill(path=R + '/audio/fx/fitxa.mp3')))
    a.c.route('**/audio/*/public/pico.mp3', lambda r: r.abort()); a.obre(); a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 1')
    for k in K: assert a.js(f"prova.so.carrega('{k}').then(b => !!b)"), k
    assert a.js("prova.so.ruta('public/remena')") == f"/audio/{ver('comu')}/public/remena.mp3" and set(demanats) >= {f'{ver(k)}/propi/{k}.mp3' for k in K}, demanats
    return 'lloro, public/ i cor/: sona la gravacio propia'


def revisio(p):
    """La pagina d'escoltar: hi ha nomes el pendent, es marca, es tria versio, es recorda i surt al resultat."""
    if not os.path.exists(R + '/review/index.html') or not os.path.exists(R + '/review/pendents.json'): return 'res per escoltar: review/ no va al repo'
    a = App(p, 5, carpeta='.'); base = a.url.split('?')[0] + 'review/'; os.makedirs(OUT, exist_ok=True)
    a.pg.goto(base); n = a.pg.locator('li').count(); D = a.js('D'); P = json.load(open(R + '/review/pendents.json')); assert sorted(d['k'] for d in D) == sorted(k for k, _ in P)
    so = [v for d in D for v in d['v']]; assert len(set(so)) == len(so) and all(os.path.exists(f'{R}/review/{v}') for v in so)
    b = lambda k, v: a.pg.click(f'li[data-k="{k}"] [data-v="{v}"]'); assert a.pg.locator('[aria-pressed=true]').count() == 0
    una, espera = [d['k'] for d in D][:2], []
    if D: a.pg.click('li:nth-child(1) .toca')
    for k, v, t in zip(una, ('no', 'refer'), ("NO S'ENTEN (1):\n{}", 'TORNAR A FER (1):\n{}')): b(k, v); espera.append(t.format(k))
    if D: a.pg.click('#resta'); espera.append(f'{n - 2} be, 0 sense marcar')
    a.pg.reload(); t = a.pg.input_value('#t'); assert all(x in t for x in espera), (t, espera)
    a.pg.evaluate('scrollTo(0, 0)'); a.pg.screenshot(path=OUT + '/revisio-sala.png')
    for w in (390, 1366): a.pg.set_viewport_size(dict(width=w, height=844)); a.pg.screenshot(path=f'{OUT}/{w}-revisio-sala.png'); assert a.js('document.body.scrollWidth <= innerWidth')
    a.net(); return f'{n} frases per escoltar amb {len(so)} audios, tots hi son'


def nodiu(p):
    """Cisco i Montse amb dites desactivades: el 78 sense la picant es canta sol i cap audio esborrat no es demana."""
    fet = []
    for l in ('cisco', 'montse'):
        a = App(p, 30); a.js(f"localStorage.clear()"); a.obre(); a.pg.click(f'[data-tria] .lloro[data-id="{l}"] .tria >> visible=true'); a.espera(f"prova.actiu === '{l}'")
        no = a.js(f"prova.lloros.find(x => x.id === '{l}').noDiu"); a.pg.click('#btnDites')
        assert sorted(a.js("[...document.querySelectorAll('#llistaDites .sona:disabled')].map(b => b.dataset.clau)")) == sorted(no); a.pg.click('#btnTornaDites')
        a.js("prova.prefs.frases['T\u00f3came el chocho!'] = false"); a.pg.click('#btnComenca')
        a.js("(() => { const o = prova.P.ordre, posa = (i, n) => { const j = o.indexOf(n); [o[i], o[j]] = [o[j], o[i]]; }; posa(0, 1); posa(1, 78); posa(2, 36); })()")
        a.espera('prova.P.acabats && !prova.so.vius.size', 100); assert a.js('prova.P.ordre')[:3] == [1, 78, 36]
        R = a.reg(); revisa(R, a.vel); f = [i for i, r in enumerate(R) if r['k'] == 'fx/fitxa']; assert len(f) == 90
        if l == 'cisco': assert [r['k'] for r in R[f[1]:f[2]] if r['bus'] == 'lloro' and '/frase-' not in r['k']] == ['lloros/cisco/num-78']
        assert not {r['k'].split('/')[-1] for r in R} & set(no); a.net(); fet.append(f'{l} {len(no)}')
    return 'partida sencera amb les dites desactivades (' + ', '.join(fet) + '); el 78 del Cisco, nomes el numero'


def defecte(p):
    """La Montse per defecte; qui havia triat un altre lloro el conserva."""
    a = App(p, 5); assert a.js('prova.actiu') == 'montse'
    for abans, ara in (({'lloro': 'remei', 'remei': True}, 'montse'), ({'lloro': 'neus'}, 'montse'), ({'lloro': 'ramon', 'remei': True}, 'ramon'), ({'lloro': 'neus', 'remei': True}, 'neus')):
        a.js(f"localStorage.setItem('remena.prefs', '{json.dumps(abans)}')"); a.obre(); assert a.js('prova.actiu') == ara, (abans, a.js('prova.actiu'))
    a.pg.click('#inici .lloro[data-id="remei"] .tria'); a.espera("prova.prefs.lloro === 'remei'"); a.obre(); assert a.js('prova.actiu') == 'remei', 'triar la Remei ara es recorda'
    a.net(); return 'Montse per defecte; Ramon i Neus triats es respecten; la Remei es pot tornar a triar'


def silenci(p):
    """Boto i tecla M: tot, sense xivarri i tot en silenci. Es mesura el nivell que surt de cada bus."""
    os.makedirs(OUT, exist_ok=True); a = App(p, 20); a.pg.click('#btnComenca'); a.espera('prova.so.fontMurmuri?.length === 2 && prova.P.pos >= 2')
    a.js("""(() => { const s = prova.so, c = s.ctx, f = b => { const n = c.createAnalyser(); n.fftSize = 2048; b.connect(n); return n }, x = new Float32Array(2048),
      N = { surt: f(s.mestre), murmuri: f(s.bus.murmuri), lloro: f(s.bus.lloro), sala: f(s.bus.sala) }; window.pic = {};
      window.zero = () => { for (const k in N) pic[k] = 0 }; zero();
      setInterval(() => { for (const k in N) { N[k].getFloatTimeDomainData(x); let e = 0; for (const v of x) e += v * v; pic[k] = Math.max(pic[k], Math.sqrt(e / 2048)) } }, 15) })()""")
    b = a.pg.locator('#controlsJoc .btnSo')
    def mira(estat, text, boles):
        assert a.js('prova.prefs.so') == estat and b.inner_text().startswith(text) and b.locator('svg').count() == 1 and b.is_visible(), (estat, b.inner_text())
        time.sleep(.5); a.js('zero()'); i, n = len(a.reg()), a.js('prova.P.pos'); a.espera(f'prova.P.pos >= {n + boles}'); return a.js('({...pic})'), [r['k'] for r in a.reg()[i:]]
    t, _ = mira('tot', 'So: tot', 3); assert t['surt'] > .01 and t['murmuri'] > .01 and t['lloro'] > .01, t
    b.click(); s, ks = mira('sense', 'Sense xivarri', 30)
    assert s['murmuri'] < 1e-4 and s['lloro'] > .01 and s['sala'] > .01 and s['surt'] > .01, s
    crits = [k for k in ks if k.startswith('public/') or k in ('fx/petar-dits', 'fx/pluja-guixes')]; assert not crits, crits
    assert any(k.startswith('cor/') for k in ks), 'les respostes es mantenen'
    a.pg.keyboard.press('m'); m, _ = mira('silenci', 'Tot en silenci', 4); assert m['surt'] < 1e-4 and m['lloro'] > .01, m      # canta igual, pero no surt res
    a.obre(); assert a.js('prova.prefs.so') == 'silenci', 'es recorda'; a.pg.click('#btnContinua'); a.espera('prova.so.ctx'); time.sleep(.5)
    assert a.js('prova.so.mestre.gain.value') < 1e-3 and b.inner_text().startswith('Tot en silenci')
    for w, h in MIDES:
        a.pg.set_viewport_size(dict(width=w, height=h))
        for e in ('silenci', 'tot', 'sense'):
            assert a.js('prova.prefs.so') == e; assert a.js("[...document.querySelectorAll('#controlsJoc button')].every(b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1 })"), (w, e)
            a.pg.screenshot(path=f'{OUT}/{w}-so-{e}.png'); a.pg.keyboard.press('m')
    a.pg.keyboard.press('h'); assert a.pg.is_visible('#controlsComprova .btnSo'); a.pg.click('#controlsComprova .btnSo'); assert a.js('prova.prefs.so') == 'tot'
    a.pg.keyboard.press('m'); a.pg.keyboard.press('m'); a.pg.click('#btnBona'); time.sleep(.9); a.pg.click('#btnFestaNova'); time.sleep(.3)
    assert a.js('prova.so.mestre.gain.value') > .99 and a.js('prova.so.bus.murmuri.gain.value') < 1e-3, "a l'inici les mostres se senten"
    a.net(); return f"sense xivarri: murmuri 0, cap crit en 30 boles i {sum(k.startswith('cor/') for k in ks)} respostes; en silenci no surt res i es recorda"


def accessos(p):
    """Juga i Imprimeix cartilles visibles sense desplacar, i cartilles des de la partida sense perdre-la."""
    os.makedirs(OUT, exist_ok=True)
    for w, h in ((390, 844), (1366, 768)):
        a = App(p, 20, (w, h)); dins = lambda q: a.js(f"(() => {{ const r = document.querySelector('{q}').getBoundingClientRect(); return scrollY === 0 && r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }})()")
        assert dins('#btnJuga') and dins('#btnCartilles') and a.pg.inner_text('#btnJuga') == 'Juga' and a.pg.inner_text('#btnCartilles') == 'Imprimeix cartilles'; a.pg.screenshot(path=f'{OUT}/{w}-portada.png')
        a.pg.click('#btnCartilles'); assert a.pg.is_visible('#cartilles'); a.pg.click('#btnTornaCartilles'); assert a.pg.is_visible('#inici') and dins('#btnCartilles')
        a.pg.click('#btnJuga'); assert a.js("document.activeElement.id") == 'jugadors'; a.pg.click('#btnComenca')
        a.espera('prova.P.pos >= 4 && prova.cantant'); o = a.js('prova.P.ordre'); a.pg.click('#btnAjustos'); time.sleep(.2); a.pg.screenshot(path=f'{OUT}/{w}-menu.png'); a.pg.click('#btnCartillesJoc')
        assert a.pg.is_visible('#cartilles') and a.pg.inner_text('#btnTornaCartilles') == 'Torna a la partida' and a.pg.locator('dialog[open]').count() == 0
        a.espera('!prova.cantant'); n = a.js('prova.P.pos'); time.sleep(1.5); assert a.js('prova.P.pos') == n, 'mentre es miren cartilles no surt cap bola'
        a.pg.click('#btnTornaCartilles'); assert a.pg.is_visible('#joc') and a.js('prova.P.ordre') == o; a.espera(f'prova.P.pos >= {n + 3}'); revisa(a.reg(), a.vel)
        a.pg.click('#btnAjustos'); a.pg.click('#btnCartillesJoc'); a.espera('!prova.cantant'); n = a.js('prova.P.pos'); a.obre(); assert f'{n} boles' in a.pg.inner_text('#continuaText'), 'ni recarregant es perd'
        a.pg.click('#btnJuga'); assert a.js("document.activeElement.id") == 'btnContinua'; a.pg.click('#btnContinua'); a.pg.keyboard.press('h'); time.sleep(.2); a.pg.click(f'#tauler [data-n="{o[0]}"]')
        a.pg.click('#btnAjustos'); a.pg.click('#btnCartillesJoc'); a.pg.click('#btnTornaCartilles'); assert a.pg.inner_text('#comptaCaixa') == '1/15', 'la comprovacio tambe'
        a.net(); a.b.close()
    return 'visibles a 390x844 i 1366x768; cartilles des de la partida sense perdre cap bola'


def cartilles(p):
    """Pantalla de cartilles: opcions, vista previa, memoria i credits."""
    os.makedirs(OUT, exist_ok=True); a = App(p, 5); a.js('void (window.print = () => { window.impres = (window.impres ?? 0) + 1; })'); a.pg.click('#btnCartilles')
    assert a.js("[...document.querySelectorAll('[name=estil]')].map(q => q.value + (q.checked ? '*' : '')).join()") == 'quinto*,nadal,festa,net'
    assert a.js("[...document.querySelectorAll('.opcio svg')].every(s => s.querySelector('.num'))"), 'les miniatures ensenyen la xapa'
    assert a.pg.locator('#mostraCartilla .caixa').count() == 12 and a.pg.locator('.opcio svg').count() == 6
    for w in (390, 1366):
        a.pg.set_viewport_size(dict(width=w, height=844)); a.pg.screenshot(path=f'{OUT}/{w}-cartilles.png', full_page=True); assert a.js('document.body.scrollWidth <= innerWidth'), 'desborda'
    a.pg.click('.opcio:has([value=retallar])'); a.pg.click('.opcio:has([value=nadal])'); a.pg.click('#perFullCartilla label:has([value="12"])'); a.pg.check('[name=tipus][value=segona]'); a.pg.fill('#nCartilles', '19')
    assert '10 fulls' in a.pg.inner_text('#fullsCartilles'); mostra = a.js("document.querySelector('#mostraCartilla').textContent")
    a.pg.click('#btnImprimeix'); a.espera('window.impres === 1'); t = a.js("document.querySelector('#impressio').textContent")
    assert '19-3' in t and t.count(DOMINI) == 114 and 'Idea' not in t and t.startswith(mostra), "s'imprimeix el que es veu"
    nums = a.js("[...document.querySelectorAll('#impressio .caixa')].map(c => [...c.querySelectorAll('text')].map(e => +e.textContent))")
    for i in range(0, len(nums), 6): assert sorted(sum(nums[i:i + 6], [])) == list(range(1, 91))
    a.pg.click('#nCartilles'); a.pg.fill('#nCartilles', '101'); assert "1 al 100" in a.pg.inner_text('#fullsCartilles')
    a.obre(); a.pg.click('#btnCartilles'); assert a.js("['tipus','format','perFull','estil'].map(n => document.querySelector(`[name=${n}]:checked`).value).join()") == 'segona,retallar,12,nadal'
    assert a.pg.input_value('#nCartilles') == '19'; a.pg.screenshot(path=OUT + '/cartilles-nadal.png', full_page=True)
    a.pg.click('#btnTornaCartilles'); assert 'cmos486' in a.pg.inner_text('.idea'); a.net()
    return 'opcions, vista previa igual que la impressio, 114 caixes numerades i tria recordada'


def murmuri(p):
    """A velocitat real: nivell de la sortida cada 50 ms durant 45 s, en automatic i esperant en manual."""
    a = App(p, 1.0001); a.vel = 1; a.pg.click('#btnComenca'); a.espera('prova.so.fontMurmuri?.length === 2'); time.sleep(1.5)
    a.js("""(() => { const s = prova.so, c = s.ctx, f = b => { const n = c.createAnalyser(); n.fftSize = 2048; b.connect(n); return n };
      const t = f(s.sortida), m = f(s.bus.murmuri), l = f(s.bus.lloro), x = new Float32Array(2048);
      const r = n => { n.getFloatTimeDomainData(x); let e = 0; for (const v of x) e += v * v; return Math.sqrt(e / 2048) };
      window.niv = []; setInterval(() => niv.push([r(t), r(m), r(l)]), 50) })()""")
    time.sleep(28); a.pg.click('#joc [data-mode] label:has([value=manual])'); time.sleep(17)
    d = lambda v: 20 * math.log10(max(v, 1e-9)); q = lambda l, f: sorted(l)[int(f * (len(l) - 1))]
    N = a.js('niv'); t = [d(x[0]) for x in N]; m = [d(x[1]) for x in N]; l = [d(x[2]) for x in N if x[2] > .02]
    assert min(t) > -45, min(t); assert q(m, .5) - q(m, .01) < 12; assert 5 < q(l, .5) - q(m, .5) < 9.5, q(l, .5) - q(m, .5); a.net()
    return (f'{len(N)} mostres: sortida minima {min(t):.0f} dB (mediana {q(t,.5):.0f}); murmuri {q(m,.01):.0f} a {q(m,.99):.0f} dB, minim {min(m):.0f}; '
            f'lloro {q(l,.5):.0f} dB, {q(l,.5)-q(m,.5):.1f} dB sobre el murmuri')


def offline(p):
    """Res de so fins que es demana; llavors es desa nomes el lloro triat i es juga amb el servidor aturat."""
    a = App(p, 1); a.pg.wait_for_selector('#btnDesa:visible'); t = a.pg.inner_text('#btnDesa'); mb = float(re.search(r'([\d,]+) MB', t)[1].replace(',', '.')); assert 5 < mb < 20, t
    assert not [u for u in a.demanats if '.mp3' in u] and not a.js("caches.keys().then(k => k.filter(x => x.startsWith('audios-')).length)")
    a.pg.click('#btnDesa'); a.pg.wait_for_function("document.querySelector('#estatOffline').textContent.includes('a punt per jugar')", timeout=60000); assert not a.pg.is_visible('#btnDesa')
    g = a.js("caches.keys().then(k => k.filter(x => x.startsWith('audios-')).map(x => x.split('-')[1]).sort())"); assert g == ['comu', 'montse'], g
    a.pg.click('#inici .lloro[data-id="neus"] .tria'); a.pg.wait_for_selector('#btnDesa:visible'); assert 'La Neus' in a.pg.inner_text('#estatOffline'); a.pg.click('#inici .lloro[data-id="montse"] .tria'); a.pg.wait_for_selector('#btnDesa', state='hidden')
    a.srv.shutdown(); a.srv.server_close(); a.errors.clear(); arrel = a.url
    for q in ('dites/', 'cartilles/', 'com-es-juga/', 'credits/'): a.pg.goto(arrel + q); assert a.pg.locator('h1').count() == 1
    a.url += '?prova=20'; a.vel = 20; a.obre()
    a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 12'); assert not [r for r in a.reg() if 'error' in r]
    assert a.js("document.fonts.check('20px \"Alfa Slab One\"')"); a.net()
    return f'es baixa nomes si es demana ({mb} MB avisats); servidor aturat i recarregada: segueix cantant i les pagines s\'obren'


def xarxa(p):
    """Si els audios no es poden baixar, la partida segueix: es veu el numero, la dita i un avis. Quan torna la xarxa, torna el so."""
    a = App(p, 10); a.c.route('**/*.mp3', lambda r: r.abort()); a.pg.click('#btnComenca'); a.espera("prova.P.pos >= 4 && document.querySelector('#text').textContent", 30)
    assert a.pg.is_visible('#numero') and a.pg.is_visible('#avisSo') and a.pg.inner_text('#text')
    os.makedirs(OUT, exist_ok=True); a.pg.screenshot(path=OUT + '/sense-so.png')
    a.pg.keyboard.press('h'); time.sleep(.2); a.pg.click('#btnFalsa'); n = a.js('prova.P.pos'); a.espera(f'prova.P.pos >= {n + 2}', 30)
    a.c.unroute('**/*.mp3'); a.espera("document.querySelector('#avisSo').hidden && prova.so.registre.some(r => r.bus === 'lloro' && r.t0)", 30)
    dolents = [x for x in a.errors if 'audio' not in x and 'ERR_FAILED' not in x]; assert not dolents, dolents
    return f'{n} boles sense cap audio, amb avis; el so torna sol'


def pantalles(p):
    """Mobil dret, de costat i ampliat: la bola es veu, el tauler es pot tocar i cap boto no surt de la pantalla."""
    a = App(p, 20); a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 4'); a.pg.click('#joc [data-mode] label:has([value=manual])'); a.espera('!prova.cantant'); minim = 99
    dins = "q => [...document.querySelectorAll(q)].filter(b => b.offsetParent && !b.getAnimations().length).every(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1 })"
    alt = lambda q: a.js(f"document.querySelector('{q}').getBoundingClientRect().height")
    for fase, lletra in (('joc', ''), ('joc', 'Verdana, DejaVu Sans'), ('comprova', ''), ('comprova', 'Verdana, DejaVu Sans')):      # tambe amb una lletra de sistema ampla
        a.js(f"document.documentElement.style.setProperty('--cos', '{lletra}')")
        if fase == 'comprova' and not lletra: a.pg.keyboard.press('h'); time.sleep(.2); a.espera("!document.querySelector('#joc').getAnimations().length")      # que acabi la tremolor
        for w, h in ((390, 844), (412, 732), (390, 664), (360, 640), (844, 390), (667, 375), (683, 384), (932, 430), (1024, 768), (1920, 1080)):
            a.pg.set_viewport_size(dict(width=w, height=h)); assert alt('#tauler button') >= 24, (fase, w, h, lletra, alt('#tauler button')); minim = min(minim, alt('#tauler button'))
            assert alt('#fitxa') >= (120 if fase == 'joc' else 50), (fase, w, h, alt('#fitxa')); assert a.pg.evaluate(dins, '#joc button'), (fase, w, h, lletra, a.js("[...document.querySelectorAll('#joc button')].filter(b => b.offsetParent && (b.getBoundingClientRect().right > innerWidth || b.getBoundingClientRect().bottom > innerHeight || b.scrollWidth > b.clientWidth + 1)).map(b => [b.id || b.className, b.scrollWidth, b.clientWidth])"))
        a.pg.set_viewport_size(dict(width=320, height=256)); assert a.js('document.documentElement.scrollWidth <= innerWidth') and alt('#fitxa') > 60; a.pg.locator('#btnPicat, #btnBona').locator('visible=true').scroll_into_view_if_needed()
    a.js('prova.P.jugadors = 9999; prova.P.aportacio = 200'); a.pg.click('#btnBona')
    for w, h in ((360, 640), (390, 844), (844, 390), (1366, 768)):
        a.pg.set_viewport_size(dict(width=w, height=h)); assert a.js("(() => { const r = document.querySelector('#festaImport').getBoundingClientRect(), b = document.querySelector('#btnFestaNova').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.bottom <= innerHeight && b.right <= innerWidth })()"), ('premi', w, h)
    a.net(); return f'10 mides i ampliat al 400 %, jugant, comprovant i amb un premi de cinc xifres; casella minima {minim:.1f} px'


def errades(p):
    """Clics que no es volien: doble a HAN PICAT!, picada sense voler, comencar amb una partida a mitges. I partida familiar, dreceres i focus."""
    a = App(p, 2, (1920, 1080)); a.pg.check('#familiar'); assert a.js('prova.dites.delicades.every(f => prova.prefs.frases[f.text] === false)'); a.obre(); assert a.pg.is_checked('#familiar')
    a.pg.uncheck('#familiar'); assert a.js('Object.keys(prova.prefs.frases).length') == 0
    a.pg.click('#btnComenca'); assert a.js('document.activeElement.id') == 'titolJoc'; a.espera('prova.P.pos >= 1'); b = a.pg.locator('#btnPicat').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    a.pg.mouse.dblclick(x, y); assert a.js('prova.P.fase') == 'comprova', 'doble clic'
    time.sleep(.7); b = a.pg.locator('#btnFalsa').bounding_box(); a.pg.mouse.dblclick(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); time.sleep(.2); assert a.js('prova.P.fase') == 'joc' and not a.pg.is_visible('#confirma'), "doble clic a Afaiteu-lo!"; a.espera("prova.so.registre.some(r => r.k.endsWith('frase-falsa'))"); a.pg.click('#btnPicat')
    time.sleep(.7); n = len(a.reg()); a.pg.click('#btnSenseVoler'); assert a.js('prova.P.fase') == 'joc'; a.espera('prova.P.pos >= 2')
    assert not {'public/afaiteu', 'fx/buuu', 'lloros/montse/frase-falsa'} & {r['k'] for r in a.reg()[n:]}
    a.pg.click('#btnAjustos'); a.espera('!prova.cantant'); n = a.js('prova.P.pos'); time.sleep(5); assert a.js('prova.P.pos') == n, 'amb Ajustos obert no surten boles'
    a.pg.click('#ajustos summary >> nth=0'); a.pg.click('#ajustos .commuta:has([data-pref=dreceres])'); a.pg.keyboard.press('Escape'); a.pg.keyboard.press('h'); assert a.js('prova.P.fase') == 'joc', 'dreceres tretes'
    o = a.js('prova.P.ordre'); a.obre(); a.pg.click('#btnComenca'); assert a.pg.is_visible('#confirma'); a.pg.click('#confirma [value=no]'); assert a.js('prova.P.ordre') == o
    a.pg.click('#btnContinua'); a.pg.click('#btnPicat'); time.sleep(.7); assert a.js('document.activeElement.id') == 'titolComprova'; a.pg.click('#btnBona'); assert a.js('document.activeElement.id') == 'festaTitol' and a.js("document.querySelector('main').inert")
    a.obre(); a.pg.click('#btnContinua'); assert a.pg.is_visible('#festa'); a.pg.keyboard.press('Escape'); assert a.js('prova.P.fase') == 'comprova'
    a.net(); return 'doble clic, picada sense voler, partida a mitges, familiar, dreceres, ajustos i focus'


PAGINES = ['', 'com-es-juga/', 'dites/', 'cartilles/', 'credits/']


def enrere(p):
    """"Enrere" del navegador: torna a la pantalla d'abans i de la partida nomes se'n surt si es confirma."""
    a = App(p, 5, (390, 844)); on = lambda: a.js('document.body.dataset.pantalla'); n = lambda: a.js('history.state?.n ?? 0'); dial = "!!document.querySelector('#confirma[open]')"
    def torna(): a.js('history.back()'); time.sleep(.25)
    base = a.js('history.length')
    for b, pant, tit in (('#btnDites', 'dites', '#btnTornaDites'), ('#btnCartilles', 'cartilles', '#btnTornaCartilles')):
        a.pg.click(b); assert (on(), n()) == (pant, 1); torna(); assert (on(), n()) == ('inici', 0) and a.js('document.activeElement.id') == b[1:]
        a.pg.click(b); a.pg.click(tit); time.sleep(.2); assert (on(), n()) == ('inici', 0), 'el boto Torna no deixa entrades'
        a.js('history.forward()'); time.sleep(.3); assert (on(), n()) == ('inici', 0), 'endavant no porta enlloc'
    a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 1'); o = a.js('prova.P.ordre')
    torna(); assert a.js(dial) and (on(), n()) == ('joc', 1) and 'Sortiu' in a.pg.inner_text('#confirma'); torna(); assert not a.js(dial) and (on(), n()) == ('joc', 1), 'enrere amb la pregunta oberta es queda'
    torna(); a.pg.click('#confirma [value=no]'); k = a.js('prova.P.pos'); a.espera(f'prova.P.pos > {k}')                # i la partida segueix
    a.pg.click('#btnAjustos'); torna(); assert a.pg.locator('dialog[open]').count() == 0 and (on(), n()) == ('joc', 1), 'tanca Ajustos'
    a.pg.click('#btnAjustos'); a.pg.click('#btnCartillesJoc'); assert (on(), n()) == ('cartilles', 2); torna(); assert (on(), n()) == ('joc', 1) and not a.js(dial)
    a.pg.keyboard.press('h'); torna(); assert a.js('prova.P.fase') == 'joc' and not a.js(dial), 'de la comprovacio, a la partida'
    a.pg.keyboard.press('h'); time.sleep(.2); a.pg.click('#btnBona'); torna(); assert a.js('prova.P.fase') == 'comprova', 'del premi, a la comprovacio'
    torna(); k0 = a.js('prova.P.pos'); torna(); a.pg.click('#confirma [value=si]'); time.sleep(.3); k = a.js('prova.P.pos')      # fins que no se surt, poden anar sortint boles
    assert k >= k0 and (on(), n()) == ('inici', 0) and f'{k} bol' in a.pg.inner_text('#continuaText')
    m = len(a.reg()); time.sleep(1.5); assert len(a.reg()) == m and a.js('prova.P.pos') == k, 'fora de la partida no surt res'
    a.pg.click('#btnContinua'); assert a.js('prova.P.ordre') == o; a.espera(f'prova.P.pos > {k}')
    a.pg.reload(); a.pg.wait_for_selector('body[data-llest]'); time.sleep(.3); assert (on(), n()) == ('inici', 0), 'recarregar amb la partida oberta'
    a.pg.click('#btnContinua'); assert n() == 1; a.pg.click('#btnNova'); a.pg.click('#confirma [value=si]'); a.pg.click('#btnComenca'); time.sleep(.3); assert (on(), n()) == ('joc', 1), 'sortir i entrar de pressa'
    assert a.js('history.length') <= base + 2; a.net()
    return "dites, cartilles, ajustos, comprovacio i premi tornen; de la partida es pregunta i queda desada"


def cercador(p):
    """Cercador de /dites/, sobre dist/: numero o text, sense accents ni majuscules; sense JavaScript, la pagina sencera i cap cercador."""
    a = App(p, 1, (390, 844), 'dist'); u = a.url + 'dites/'; a.pg.goto(u); a.pg.wait_for_selector('body[data-llest]'); v = lambda q: a.pg.locator(q + ':visible').count()
    res = lambda: a.pg.inner_text('#resultatDites'); cerca = lambda t: a.pg.fill('#cercaDites', t); tot = v('.numero'); assert tot > 90 and res() == ''
    cerca('22'); assert v('.numero') == 1 and v('#n-22') == 1 and v('.salts') == 0
    cerca('ANEGUET COIX'); assert v('.llista-dites > li') == 1 and v('.numero') == 1 and res() == '1 dita.', res()
    cerca('Anec'); un = v('.llista-dites > li'); cerca('\u00e0NEC'); assert un and v('.llista-dites > li') == un
    cerca('nena, ous'); assert v('.llista-dites > li') == 1, "paraules en qualsevol ordre"
    cerca('marrano'); assert v('.numero') == 0 and 'picant' in res() and v('.picants') == 1; a.pg.click('.picants summary'); assert v('.llista-dites > li') >= 1
    cerca('54'); assert v('#n-54') == 1 and v('main h2') == 2 and res() == '1 dita.'; cerca('zzz'); assert v('.numero') == 0 and 'cap' in res(); os.makedirs(OUT, exist_ok=True)
    cerca('8'); a.pg.screenshot(path=OUT + '/390-dites-cerca.png'); assert a.js('document.documentElement.scrollWidth <= innerWidth')
    a.pg.keyboard.press('Enter'); assert a.pg.url == u; cerca(''); a.pg.click('.picants summary'); assert v('.numero') == tot and v('.salts') == 1 and res() == ''; a.net()
    c = a.b.new_context(java_script_enabled=False); q = c.new_page(); q.goto(u); assert q.locator('.numero:visible').count() == tot and q.locator('#cercaDites:visible').count() == 0 and q.locator('.salts').is_visible()
    return f'{tot} blocs; numero, text sense accents, picants avisades i pagina sencera sense JavaScript'


def sortida(p):
    """El murmuri i els crits nomes sonen a la partida. Es mesura el que surt pels altaveus despres de sortir per cada cami."""
    def compta(a):      # bucles vius: cada murmuri en son dos
        a.pg.add_init_script("""(() => { const P = AudioBufferSourceNode.prototype, s = P.start, t = P.stop; window.bucles = new Set();
          P.start = function (...x) { if (this.loop) bucles.add(this); return s.apply(this, x) }; P.stop = function (...x) { bucles.delete(this); return t.apply(this, x) } })()""")
    a = App(p, 3, abans=compta); mal = []; pant = lambda: a.js('document.body.dataset.pantalla')
    def munta(): a.js("""(() => { const s = prova.so, f = b => { const n = s.ctx.createAnalyser(); n.fftSize = 2048; b.connect(n); return n }, x = new Float32Array(2048);
      const N = { surt: f(s.mestre), murmuri: f(s.bus.murmuri), lloro: f(s.bus.lloro) }; window.pic = {};
      setInterval(() => { for (const k in N) { N[k].getFloatTimeDomainData(x); let e = 0; for (const v of x) e += v * v; pic[k] = Math.max(pic[k] ?? 0, Math.sqrt(e / 2048)) } }, 20) })()""")
    def nivell(t=.5): a.js('void (window.pic = {})'); time.sleep(t); return a.js('({ ...pic, bucles: bucles.size })')
    def mut(que):       # fos de 0,5 s i, despres, res de res
        time.sleep(.75); n = nivell()
        if n['surt'] > 1e-4 or n['bucles']: mal.append((que, pant(), n))
    def sona(que):
        time.sleep(1); n = nivell()
        if n['murmuri'] < .01 or n['surt'] < .01 or n['bucles'] != 2: mal.append((que, pant(), n))
    def entra(b='#btnContinua'): a.pg.click(b)
    def surt(): a.js('history.back()'); a.pg.click('#confirma [value=si]')
    a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 1'); munta(); sona('primera partida')
    a.js('history.back()'); a.pg.click('#confirma [value=no]'); sona('cancelar deixa la partida com era')
    surt(); mut('enrere i surt'); a.pg.click('#btnDites'); mut('dites'); a.pg.click('#btnTornaDites')
    entra(); sona('continua'); a.pg.click('#btnNova'); a.pg.click('#confirma [value=si]'); mut('nova partida')
    a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 2'); a.pg.click('#btnAjustos'); a.pg.click('#btnCartillesJoc'); time.sleep(.75); n = nivell()
    if n['murmuri'] > 1e-4 or n['bucles']: mal.append(('cartilles des de la partida', n))
    a.espera('!prova.cantant && !prova.so.vius.size'); mut('cartilles, acabada la frase'); a.pg.click('#btnTornaCartilles'); sona('de cartilles a la partida')
    a.pg.click('#btnPicat'); sona('comprovacio'); a.pg.click('#btnBona'); sona('premi'); a.pg.click('#btnFestaNova'); mut('del premi, nova partida')
    entra(); sona('torna al premi'); a.js('history.back()'); sona('del premi a la comprovacio'); a.js('history.back()'); time.sleep(.3); surt(); mut('enrere des de la comprovacio')
    a.pg.click('#inici .escolta >> nth=1'); a.espera("[...prova.so.vius].some(v => v.bus === 'lloro')"); n = nivell(.4)
    if n['lloro'] < .005 or n['murmuri'] > 1e-4: mal.append(("mostra de veu sense murmuri", n))
    a.pg.click('#inici .escolta >> nth=1'); mut('mostra aturada')
    for _ in range(5): entra(); surt()
    mut('5 vegades i es queda a fora'); time.sleep(1.5); mut('i res no torna a comencar')
    for _ in range(5): surt() if pant() == 'joc' else None; entra()
    sona('5 vegades i es queda a dins'); un = nivell(1)['murmuri']; surt(); mut('i se surt')
    a.obre(); r = []; a.pg.route('**/fx/xivarri-bucle.mp3', lambda q: r.append(q)); entra(); munta(); a.espera('prova.so.cau.has("fx/xivarri-bucle")'); surt(); entra(); surt()      # se surt abans que s'hagi baixat
    [q.continue_() for q in r]; time.sleep(.5); mut('baixat quan ja no hi som'); entra(); sona('i en tornar hi es')
    for so, m in (('sense', 0), ('silenci', 0), ('tot', 1)):
        a.pg.keyboard.press('m'); assert a.js('prova.prefs.so') == so; surt(); time.sleep(.3); entra(); time.sleep(1); n = nivell()
        if (n['murmuri'] > .01) != bool(m) or so == 'silenci' and n['surt'] > 1e-4 or n['bucles'] != 2: mal.append(('boto de so', so, n))
        surt(); mut('surt amb ' + so); entra()
    assert not mal, '\n'.join(map(str, mal)); a.net()
    return f'mut a tot arreu fora de la partida (9 camins, i 5 entrades i sortides seguides); dins, un sol murmuri ({20 * math.log10(un):.0f} dB)'


def web(p):
    """dist/ tal com es publica: cap error de CSP, res de tercers, cap audio abans de comencar i nomes el lloro triat. ?prova no fa res."""
    a = App(p, 1, carpeta='dist'); a.pg.goto(a.url + '?prova=20'); a.pg.wait_for_selector('body[data-llest]'); assert a.js('window.prova === undefined')
    time.sleep(1); assert not [u for u in a.demanats if '.mp3' in u]
    a.pg.click('#btnComenca'); a.pg.wait_for_selector('#numero:visible', timeout=40000); time.sleep(6)
    q = [u for u in a.demanats if '.mp3' in u]; assert q and {m[1] for u in q if (m := re.search(r'/lloros/(\w+)/', u))} == {'montse'}, q
    for f in PAGINES:
        for w, h in ((360, 740), *MIDES):
            a.pg.set_viewport_size(dict(width=w, height=h)); a.pg.goto(a.url + f); a.pg.wait_for_load_state('networkidle'); assert a.js('document.documentElement.scrollWidth <= innerWidth'), (f, w, 'desborda')
            os.makedirs(OUT, exist_ok=True); a.pg.screenshot(path=f"{OUT}/web-{w}-{f.strip('/') or 'inici'}.png", full_page=f != 'dites/')
    assert a.pg.locator('h1').count() == 1; a.pg.goto(a.url + 'cartilles/'); a.pg.wait_for_selector('#mostraCartilla .caixa'); a.js('void (window.print = () => { window.impres = 1 })'); a.pg.click('#btnImprimeix'); a.pg.wait_for_function('() => window.impres === 1')
    assert a.pg.locator('#impressio svg').count() == 10
    import pypdfium2 as pdfium      # Ctrl+P: les cartilles que es veuen ara, o el text de la pagina
    a.pg.fill('#nCartilles', '40'); f = OUT + '/ctrl-p.pdf'; a.pg.pdf(path=f, format='A4'); assert len(pdfium.PdfDocument(f)) == 20
    for q in ('dites/', 'com-es-juga/'): a.pg.goto(a.url + q); a.pg.pdf(path=f, format='A4'); assert (gris(pdfium.PdfDocument(f)[0], 1) < 150).mean() > .03, q
    a.net(); assert all(u.startswith(a.url) for u in a.demanats), 'res de tercers'
    r = a.pg.goto(a.url + 'no-hi-es/'); assert r.status == 404 and 'no ha sortit' in a.pg.inner_text('h1')
    return f'{len(q)} audios un cop comencada, tots de la Montse o la sala; 5 pagines en 4 mides sense errors ni desbordar'


def neta(p):
    """Sense JavaScript les pagines diuen el mateix: text, dites i enllacos."""
    a = App(p, 1, carpeta='dist'); c = a.b.new_context(java_script_enabled=False); g = c.new_page()
    for f, t in zip(PAGINES, ('quinto de Nadal', 'Pico!', "Moca't!", 'Primera veu', 'Matxa')):
        g.goto(a.url + f); assert t in g.inner_text('main'), (f, t); assert g.locator('h1:visible').count() == 1 and len(g.inner_text('main')) > 700, f
    g.goto(a.url + 'dites/'); assert g.locator('.numero[id^=n-]').count() == 90
    return '5 pagines llegibles sense JavaScript, amb els 90 numeros'


def paquet(p):
    """El zip de la release: es descomprimeix, se serveix amb el servidor de Python en un altre port i un altre domini, i s'hi juga una partida sencera."""
    import glob, hashlib, tempfile, zipfile
    z = glob.glob(R + '/paquet/*.zip')          # a la release, el mateix zip que es publica; en local es refa sempre
    if not z or not os.environ.get('GITHUB_ACTIONS'): subprocess.run([sys.executable, R + '/tools/paquet.py', re.search(r'^## (v[\d.]+)', open(R + '/NOVETATS.md', encoding='utf-8').read(), re.M)[1]], check=True, stdout=subprocess.DEVNULL); z = glob.glob(R + '/paquet/*.zip')
    z, = z; suma, nom = open(z + '.sha256').read().split(); assert nom == os.path.basename(z) and hashlib.sha256(open(z, 'rb').read()).hexdigest() == suma
    with tempfile.TemporaryDirectory() as t:
        zipfile.ZipFile(z).extractall(t); arrel, = os.listdir(t); C = f'{t}/{arrel}'; assert nom == arrel + '.zip'
        assert sorted(os.listdir(C)) == ['LICENSE', 'LICENSES.md', 'LLEGIU-ME.txt', 'dist', 'nginx-exemple.conf']
        srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mut, directory=C + '/dist')); threading.Thread(target=srv.serve_forever, daemon=True).start()
        b = p.chromium.launch(args=['--host-resolver-rules=MAP quinto.exemple.test 127.0.0.1']); fets = []
        for host in ('localhost', 'quinto.exemple.test'):          # el segon, sense HTTPS: ni service worker ni desar-la, pero s'hi juga
            u = f'http://{host}:{srv.server_port}/'; g = b.new_context(viewport=dict(width=1366, height=768)).new_page(); g.set_default_timeout(15000); err, dem = [], []
            g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: err.append(m.text) if m.type == 'error' else None); g.on('request', lambda r: dem.append(r.url)); g.on('response', lambda r: err.append(f'{r.status} {r.url}') if r.status >= 400 else None)
            for f in PAGINES: g.goto(u + f); assert g.get_attribute('link[rel=canonical]', 'href') == f'https://{DOMINI}/{f}'
            g.goto(u + 'cartilles/'); g.wait_for_selector('#mostraCartilla .caixa')
            # robots i sitemap parlen de l'original i no tanquen la porta a ningu; el manifest es relatiu al domini on es
            baixa = lambda f: g.evaluate('f => fetch(f).then(r => r.ok ? r.text() : null)', f); ro = baixa('/robots.txt'); assert 'Allow: /' in ro and 'Disallow' not in ro and baixa('/sitemap.xml').count(f'<loc>https://{DOMINI}/') == len(PAGINES)
            m = json.loads(baixa('/app.webmanifest')); assert m['start_url'] == m['scope'] == '/' and all(baixa(i['src']) for i in m['icons'])
            g.goto(u); g.wait_for_selector('body[data-llest]'); assert g.evaluate('isSecureContext') == (host == 'localhost')
            if host == 'localhost': g.evaluate('navigator.serviceWorker.ready.then(() => 1)')
            g.click('#btnComenca'); boles = 15 if host == 'localhost' else 3; surten = '#tauler button.surt, #tauler button.ultima'
            g.wait_for_function(f"document.querySelectorAll('{surten}').length >= {boles}", timeout=240000); g.keyboard.press('h'); time.sleep(1)
            if boles == 15:
                for n in g.evaluate(f"[...document.querySelectorAll('{surten}')].map(b => b.dataset.n)")[:15]: g.click(f'#tauler [data-n="{n}"]')
                assert g.inner_text('#comptaCaixa') == '15/15' and 'tots' in g.inner_text('#avisCaixa')
            g.click('#btnBona'); g.wait_for_selector('#festa:visible'); assert '20,00' in g.inner_text('#festaImport'), g.inner_text('#festaImport')
            assert not err, err[:5]; assert all(x.startswith((u, 'blob:', 'data:')) for x in dem); fets.append(f'{host}: {boles} boles i premi'); g.context.close()
        srv.shutdown(); b.close()
    return f'{nom}, {os.path.getsize(z) / 1e6:.0f} MB; ' + '; '.join(fets)


def bruta(p):
    """localStorage amb porqueria o amb HTML: s'obre igual, no s'executa res i valen els valors bons."""
    a = App(p, 1, carpeta='dist'); x = '<img src=x onerror=alert(1)>'
    casos = [{'prefs': x, 'partida': x, 'usades': x}, {'prefs': json.dumps({'lloro': x, 'interval': x, 'jugadors': -5, 'frases': {x: False}, 'fonts': [x], 'cartilles': {'tipus': x, 'n': 1e9, 'perFull': x}, 'so': x}), 'partida': json.dumps({'ordre': [x] * 90, 'pos': 3, 'fase': 'joc'}), 'usades': json.dumps({'1': [x]})},
             {'prefs': 'null', 'partida': json.dumps({'ordre': list(range(1, 91)), 'pos': 5, 'fase': 'comprova', 'marcats': [x], 'jugadors': x, 'pct': x}), 'usades': '[]'}]
    for c in casos:
        for f in ('', 'cartilles/'):
            a.pg.evaluate("c => { localStorage.clear(); for (const k in c) localStorage.setItem('remena.' + k, c[k]) }", c); a.pg.goto(a.url + f); a.pg.wait_for_selector('body[data-llest]')
            assert a.pg.locator('img[src=x]').count() == 0 and 'onerror' not in a.pg.inner_text('body'), (c, f)
    a.pg.goto(a.url); a.pg.click('#btnContinua'); assert a.pg.is_visible('#joc') and '20,00' in a.pg.inner_text('#potJoc'); a.net()
    return f'{len(casos)} estats dolents: res no s\'executa ni peta'


def captures(p):
    os.makedirs(OUT, exist_ok=True)
    for w, h in MIDES:
        a = App(p, 3, (w, h)); f = lambda n: a.pg.screenshot(path=f'{OUT}/{w}-{n}.png')
        f('inici'); a.pg.click('#btnComenca'); a.espera("prova.P.pos >= 5 && document.querySelector('.bafarada') && document.querySelector('#text').textContent"); time.sleep(.15); f('joc')
        for q in ('#joc', 'body'): assert a.js(f"document.querySelector('{q}').scrollWidth <= innerWidth"), 'desborda'
        assert a.js("[...document.querySelectorAll('#controlsJoc button')].every(b => b.getBoundingClientRect().bottom <= innerHeight && b.scrollWidth <= b.clientWidth + 1)")
        a.pg.click('#btnAjustos'); time.sleep(.2); f('ajustos'); a.pg.keyboard.press('Escape')
        a.pg.keyboard.press('h'); time.sleep(.4)
        for n in a.js('prova.P.ordre')[:4] + a.js('prova.P.ordre')[60:62]: a.pg.click(f'#tauler [data-n="{n}"]')
        time.sleep(1.6); f('comprova'); a.pg.click('#btnBona'); time.sleep(.7); f('premi'); a.net(); a.b.close()
    a = App(p, 3, reduced_motion='reduce'); a.pg.click('#btnComenca'); a.espera('prova.P.pos >= 2')
    assert a.js("document.querySelector('#garrafa').getAnimations().length") == 0
    a.pg.keyboard.press('h'); assert a.js("getComputedStyle(document.querySelector('#pluja')).display") == 'none'; a.net()
    return f'{len(MIDES)} mides sense desbordar; moviment reduit respectat'


TOTS = [nodiu, defecte, silenci, accessos, pantalles, errades, enrere, cercador, sortida, auto, manual, modes, picada, valles, recarrega, frases, dites, lloros, canvi, propi, revisio, cartilles, adorns, numero, impressio, murmuri, offline, xarxa, web, paquet, neta, bruta, captures]
if __name__ == '__main__':
    if not os.environ.get('JA_PUBLICAT'):
        subprocess.run([sys.executable, R + '/tools/manifest.py'], check=True, stdout=subprocess.DEVNULL)
        for q in ([], ['--prova']): subprocess.run(['node', R + '/tools/publica.mjs', *q], check=True, stdout=subprocess.DEVNULL)
        os.environ['JA_PUBLICAT'] = '1'
    if len(sys.argv) == 2:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p: print(next(f for f in TOTS if f.__name__ == sys.argv[1])(p))
    else:
        noms = sys.argv[1:] or [f.__name__ for f in TOTS]
        # com a molt un per nucli: el so va a temps real i, amb la CPU plena, es talla. Primer els llargs.
        from concurrent.futures import ThreadPoolExecutor
        LLARGS = ['paquet', 'numero', 'murmuri', 'sortida', 'auto', 'manual', 'nodiu', 'frases', 'silenci', 'impressio']
        noms.sort(key=lambda n: LLARGS.index(n) if n in LLARGS else 99)
        fil = ThreadPoolExecutor(os.cpu_count() or 4)
        P = {n: fil.submit(subprocess.run, [sys.executable, __file__, n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for n in noms}
        mal = 0
        for n, q in P.items():
            q = q.result(); s = q.stdout.strip().splitlines(); mal += q.returncode != 0
            print(('BE ' if not q.returncode else 'MAL'), n.ljust(10), s[-1] if not q.returncode else '\n    '.join(s[-6:]), flush=True)
        sys.exit(mal)
