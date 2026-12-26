"""Serveix dist/ en local com ho fara nginx: les capcaleres es llegeixen de deploy/plesk-nginx.conf.
Us: python3 tools/serveix.py [port] [carpeta]
"""
import functools, os, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONF = open(R + '/deploy/plesk-nginx.conf').read()


def capcaleres(t): return re.findall(r'add_header (\S+) "([^"]*)"( always)?;', t)


BLOCS = {c: capcaleres(b) for c, b in re.findall(r'location (?:\^~|=) (\S+) \{(.*?)\n\}', CONF, re.S)}
FORA = capcaleres(re.sub(r'location .*?\n\}', '', CONF, flags=re.S))


class Lloc(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json', '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8',
                      '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.xml': 'text/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json'}

    def log_message(self, *a): pass
    def list_directory(self, path): self.send_error(403)

    def send_error(self, code, *a, **k):
        f = self.directory + '/404.html'
        if code not in (403, 404) or not os.path.exists(f): return super().send_error(code, *a, **k)
        c = open(f, 'rb').read(); self.send_response(code); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(c))); self.end_headers()
        if self.command != 'HEAD': self.wfile.write(c)

    def send_response(self, code, *a): self.codi = code; super().send_response(code, *a)

    def end_headers(self):
        p = self.path.split('?')[0]
        for n, v, sempre in next((b for c, b in BLOCS.items() if p.startswith(c)), FORA) if self.codi != 404 else FORA:
            if sempre or self.codi < 400: self.send_header(n, v)
        super().end_headers()


def servidor(port=0, carpeta=R + '/dist'): return ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Lloc, directory=carpeta))


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8099
    print(f'http://localhost:{port}'); servidor(port, os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else R + '/dist').serve_forever()
