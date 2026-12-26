// Tot el que es mou: garrafa, fitxa, bafarades, tremolor i pluja de guixes.
// Nomes s'animen transform i opacity (i un canvas) perque vagi fi al mobil i a la tele.

const $ = s => document.querySelector(s);
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const AMBIGUS = new Set([6, 9, 66, 68, 86, 89]);   // girats semblen un altre numero: van subratllats
const HZ_SACSEIG = 2.6;                            // el mateix ritme que shake() a tools/gen_audio.py

// Vimet trenat: files alternades de llistons corbats.
function vimet() {
  let s = '';
  for (let f = 0; f < 15; f++) {
    const y = 92 + f * 10.6;
    for (let c = -1; c < 11; c++) {
      const x = c * 20 + (f % 2) * 10, caient = Math.abs(x + 10 - 100) / 100;
      const llum = Math.round(62 - caient * 26 - f * 0.9 + ((c * 7 + f * 3) % 5));
      s += `<path d="M${x} ${y + 5}q10 -7.5 20 0q-10 7.5 -20 0" fill="hsl(33 52% ${llum}%)" stroke="hsl(27 50% 22%)" stroke-width="1.1"/>`;
    }
  }
  return s;
}

let comptaSvg = 0;
export function dibuixaGarrafa() {
  const id = 'g' + comptaSvg++;
  return `<svg viewBox="0 0 200 260" aria-hidden="true">
  <defs>
    <clipPath id="${id}c"><path d="M74 84C40 96 12 128 12 172c0 48 34 78 88 78s88-30 88-78c0-44-28-76-62-88z"/></clipPath>
    <linearGradient id="${id}v" x1="0" x2="1"><stop offset="0" stop-color="#1d5a3c"/><stop offset=".3" stop-color="#7fc79a"/><stop offset=".55" stop-color="#2f7d55"/><stop offset="1" stop-color="#123c28"/></linearGradient>
    <radialGradient id="${id}o" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff3cf" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1b0c02" stop-opacity=".62"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="251" rx="78" ry="7" fill="#0005"/>
  <path d="M82 30h36l4 40c2 10 10 14 14 22H64c4-8 12-12 14-22z" fill="url(#${id}v)"/>
  <path d="M89 34l-3 40" stroke="#dcf5e2" stroke-width="4" stroke-linecap="round" opacity=".55"/>
  <g clip-path="url(#${id}c)"><path d="M0 80h200v180H0z" fill="#5b3414"/>${vimet()}
    <path d="M0 150h200M0 153h200" stroke="#7a2415" stroke-width="5" opacity=".75"/>
    <path d="M0 80h200v180H0z" fill="url(#${id}o)"/></g>
  <path d="M72 90q28-12 56 0" fill="none" stroke="#c98d45" stroke-width="9" stroke-linecap="round"/>
  <path d="M72 90q28-12 56 0" fill="none" stroke="#5b3414" stroke-width="9" stroke-dasharray="2 7"/>
  <g fill="none" stroke-linecap="round"><path d="M30 128C2 116 6 84 44 96M170 128c28-12 24-44-14-32" stroke="#5b3414" stroke-width="11"/><path d="M30 128C2 116 6 84 44 96M170 128c28-12 24-44-14-32" stroke="#cf9750" stroke-width="7"/><path d="M30 128C2 116 6 84 44 96M170 128c28-12 24-44-14-32" stroke="#7a4a1d" stroke-width="7" stroke-dasharray="1.5 6"/></g>
  <ellipse cx="100" cy="30" rx="21" ry="6.5" fill="#a9dcb9"/><ellipse cx="100" cy="30" rx="15" ry="4" fill="#0b2418"/>
</svg>`;
}

export class Escena {
  constructor({ vel, so }) {
    this.vel = vel; this.so = so; this.casella = () => null;
    for (const e of document.querySelectorAll('[data-garrafa]')) e.innerHTML = dibuixaGarrafa();
    this.canvas = $('#pluja'); this.gotes = [];
  }

  ms(x) { return x / this.vel; }
  anima(e, k, o) { return e.animate(k, { ...o, duration: this.ms(o.duration), delay: this.ms(o.delay ?? 0) }); }

  // --- garrafa ---

  /** `inici`: instant del rellotge d'audio en que comenca a sonar; s'hi suma la latencia de sortida. */
  sacseja(segons, inici) {
    if (quiet.matches) return;
    const c = this.so.ctx, retard = Math.max(0, inici - c.currentTime + (c.outputLatency || 0)) * 1000;
    const n = Math.ceil(segons * 24), k = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * segons, f = Math.sin(Math.PI * t * HZ_SACSEIG) * Math.min(1, (segons - t) / 0.15);
      k.push({ transform: `translate(${f * 5}%, ${-Math.abs(f) * 9}%) rotate(${f * 17}deg)` });
    }
    k[0] = k[n] = { transform: 'none' };
    this.animGarrafa?.cancel();
    this.animGarrafa = $('#garrafa').animate(k, { duration: this.ms(segons * 1000), delay: retard, easing: 'linear' });
  }

  // --- fitxa ---

  mostra(n) {
    $('#fitxa').hidden = false; $('#numero').textContent = n;
    $('#numero').classList.toggle('ambigu', AMBIGUS.has(n));
  }

  surt(n) {
    $('#anunci').textContent = n;          // el lector de pantalla sempre diu el numero, encara que la dita no el digui
    this.diu(''); this.treuBafarades(); this.mostra(n);
    const f = $('#fitxa');
    f.getAnimations().forEach(a => a.cancel());
    if (quiet.matches) { this.anima(f, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); return; }
    const a = f.getBoundingClientRect(), g = $('#garrafa').getBoundingClientRect();
    const dx = g.left + g.width / 2 - (a.left + a.width / 2), dy = g.top + g.height * 0.1 - (a.top + a.height / 2);
    const alt = Math.min(dy, 0) - a.height * 0.38;
    this.anima(f, [
      { transform: `translate(${dx}px, ${dy}px) scale(.07) rotate(-200deg)`, easing: 'cubic-bezier(.2,.6,.4,1)' },
      { transform: `translate(${dx * 0.62}px, ${alt}px) scale(.3) rotate(-90deg)`, offset: 0.42, easing: 'cubic-bezier(.4,0,.6,1)' },
      { transform: 'translate(0, 0) scale(1.1) rotate(5deg)', offset: 0.8, easing: 'ease-out' },
      { transform: 'none' },
    ], { duration: 620 });
  }

  /** Una copia de la fitxa vola fins a la seva casella; la gran es queda perque es pugui llegir. */
  colloca(n) {
    const b = this.casella(n); if (!b) return;
    const marca = () => {
      document.querySelector('#tauler .ultima')?.classList.remove('ultima');
      b.classList.add('surt', 'ultima');
    };
    if (quiet.matches) return marca();
    const f = $('#fitxa'), a = f.getBoundingClientRect(), z = b.getBoundingClientRect();
    if (!a.width || !z.width) return marca();
    const c = f.cloneNode(true);
    c.removeAttribute('id'); c.querySelector('span').removeAttribute('id'); c.dataset.vol = n;
    Object.assign(c.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', '--d': a.width + 'px', width: a.width + 'px', height: a.height + 'px', fontSize: a.width * 0.53 + 'px', zIndex: 5, boxShadow: 'none' });
    document.body.append(c);
    const dx = z.left + z.width / 2 - (a.left + a.width / 2), dy = z.top + z.height / 2 - (a.top + a.height / 2);
    const e = Math.min(z.width, z.height) / a.width;
    this.anima(c, [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - a.height * 0.2}px) scale(${(1 + e) / 2.4})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${e})`, opacity: 1 },
    ], { duration: 520, easing: 'cubic-bezier(.5,0,.4,1)' }).finished.then(() => {
      if (!c.isConnected) return;          // una picada o un desfer l'ha tret pel cami
      marca();
      this.anima(b, [{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    }).catch(() => {}).finally(() => c.remove());
  }

  ultimes(l) {
    $('#ultimes').replaceChildren(...l.map(n => Object.assign(document.createElement('li'), { textContent: n })));
  }

  // --- veus ---

  diu(t, idioma = 'ca') {
    const e = $('#text'); e.lang = idioma; e.textContent = t;
    if (t && !quiet.matches) this.anima(e, [{ transform: 'translateY(.35em) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
  }

  bafarada(t, qui) {
    const e = document.createElement('div');
    this.costat = this.costat === 'esq' ? 'dre' : 'esq';
    const lloro = qui === 'lloro', c = lloro ? 'esq' : this.costat;
    e.className = `bafarada ${qui} ${c}`;
    e.textContent = t;
    const caixa = $('#bafarades');
    while (caixa.children.length > 2) caixa.firstChild.remove();
    caixa.append(e);
    e.style.top = lloro ? '35%' : (c === 'esq' ? 36 : 20) + Math.random() * 10 + '%';
    const d = c === 'esq' ? -1 : 1, dura = 1500 + t.length * 45;
    const k = quiet.matches ? [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }] : [
      { transform: `translateX(${d * 110}%) rotate(${d * 8}deg)`, opacity: 0, easing: 'cubic-bezier(.2,1.3,.4,1)' },
      { transform: `rotate(${d * -2}deg)`, opacity: 1, offset: 0.14 },
      { transform: `rotate(${d * -2}deg)`, opacity: 1, offset: 0.88 },
      { transform: `translateX(${d * 30}%)`, opacity: 0 }];
    this.anima(e, k, { duration: dura }).finished.catch(() => {}).finally(() => e.remove());
  }

  treuBafarades() { $('#bafarades').replaceChildren(); }

  neteja() {
    $('#fitxa').hidden = true; this.diu(''); this.treuBafarades(); this.paraPluja();
    document.querySelectorAll('[data-vol]').forEach(e => e.remove());
  }

  // --- el lloro ---

  /** `entra`: el nou lloro surt gran al mig i se'n va al seu lloc. */
  lloro(src, nom, entra = false) {
    const e = $('#quiCanta');
    e.querySelector('img').src = src; e.querySelector('span').textContent = nom;
    e.hidden = false;
    if (!entra) return;
    this.treuBafarades(); this.diu('');
    if (quiet.matches) { this.anima(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); return; }
    const a = e.getBoundingClientRect(), z = $('#escena').getBoundingClientRect();
    const dx = z.left + z.width / 2 - (a.left + a.width / 2), dy = z.top + z.height * 0.46 - (a.top + a.height / 2);
    const g = z.height * 0.7 / a.height;
    this.anima(e, [
      { transform: `translate(${dx}px, ${dy + z.height}px) scale(${g}) rotate(-14deg)`, easing: 'cubic-bezier(.2,1.2,.4,1)' },
      { transform: `translate(${dx}px, ${dy}px) scale(${g})`, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(${g})`, offset: 0.72, easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: 'none' },
    ], { duration: 1500 });
  }

  // --- picada i premi ---

  picat() {
    document.querySelectorAll('[data-vol]').forEach(e => e.remove());
    this.treuBafarades(); this.diu('');
    if (quiet.matches) return;
    const k = [{ transform: 'none' }];
    for (let i = 0; i < 9; i++) { const a = 13 * (1 - i / 9); k.push({ transform: `translate(${(i % 2 ? 1 : -1) * a}px, ${(i % 3 - 1) * a * 0.8}px)` }); }
    k.push({ transform: 'none' });
    this.anima($('#joc'), k, { duration: 480 });
    this.pluja('guixes', 1, 300);
  }

  festa() {
    if (quiet.matches) return;
    this.anima($('#festaTitol'), [{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    this.anima($('#festaImport'), [{ transform: 'scale(.2) rotate(-9deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'ease-out' });
    this.pluja('papers', 1.3, 250);
  }

  // Guixes (cigrons, mongetes i blat de moro) o papers de cartilla, amb gravetat i rebot.
  pluja(mena, quantitat = 1, retard = 0) {
    if (quiet.matches) return;
    const c = this.canvas, r = Math.min(devicePixelRatio || 1, 1.5);
    c.style.display = 'block';
    c.width = innerWidth * r; c.height = innerHeight * r;
    const w = c.width, h = c.height, mida = Math.max(9 * r, Math.min(w, h) * 0.017);
    const n = Math.round(Math.min(150, 60 + innerWidth / 14) * quantitat), g = 2.4 * h;
    for (let i = 0; i < n; i++) {
      const paper = mena === 'papers';
      this.gotes.push({
        mena: paper ? 'paper' : ['cigro', 'mongeta', 'blat'][i % 3], color: ['#f4b92f', '#fff6de', '#5bbf8b', '#ff8d6b'][i % 4],
        x: Math.random() * w, y: -mida * 2 - Math.random() * h * 0.5, vx: (Math.random() - 0.5) * w * 0.35, vy: h * (0.2 + Math.random() * 0.5),
        a: Math.random() * 7, va: (Math.random() - 0.5) * 16, m: mida * (0.8 + Math.random() * 0.6) * (paper ? 1.5 : 1),
        g: paper ? g * 0.22 : g, frec: paper ? 0.985 : 1, rebot: paper ? 0 : 0.3 + Math.random() * 0.25,
        neix: this.ms(retard + Math.random() * (paper ? 2600 : 1300)), viu: this.ms(paper ? 5200 : 3300),
      });
    }
    if (!this.pintant) { this.pintant = true; this.t0 = performance.now(); requestAnimationFrame(t => this.pintaPluja(t)); }
  }

  paraPluja() { this.gotes = []; this.canvas.style.display = 'none'; }

  pintaPluja(t) {
    const real = Math.min(50, Math.max(0, t - this.t0)), dt = real / 1000 * this.vel; this.t0 = t;
    const c = this.canvas, x = c.getContext('2d'), h = c.height;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, h);
    this.gotes = this.gotes.filter(p => (p.viu -= real) > 0);
    for (const p of this.gotes) {
      if ((p.neix -= real) > 0) continue;
      p.vy = (p.vy + p.g * dt) * p.frec; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y > h - p.m && p.vy > 0 && p.rebot) { p.y = h - p.m; p.vy *= -p.rebot; p.vx *= 0.7; p.va *= 0.5; if (-p.vy < h * 0.06) p.vy = 0; }
      x.globalAlpha = Math.min(1, p.viu / this.ms(500));
      x.setTransform(Math.cos(p.a), Math.sin(p.a), -Math.sin(p.a), Math.cos(p.a), p.x, p.y);
      dibuixaGra(x, p);
    }
    x.globalAlpha = 1;
    if (this.gotes.length) requestAnimationFrame(q => this.pintaPluja(q));
    else { this.pintant = false; c.style.display = 'none'; }
  }
}

function dibuixaGra(x, p) {
  const m = p.m;
  x.beginPath();
  if (p.mena === 'paper') {
    x.scale(1, Math.cos(p.a * 1.7)); x.fillStyle = p.color; x.fillRect(-m, -m * 0.6, m * 2, m * 1.2); return;
  }
  if (p.mena === 'cigro') {
    x.fillStyle = '#e2b768'; x.arc(0, 0, m * 0.8, 0, 7); x.fill();
    x.beginPath(); x.fillStyle = '#b98438'; x.arc(m * 0.45, m * 0.3, m * 0.2, 0, 7); x.fill();
  } else if (p.mena === 'mongeta') {
    x.strokeStyle = '#f5efe2'; x.lineWidth = m * 0.95; x.lineCap = 'round'; x.arc(0, m * 0.7, m * 0.75, 3.7, 5.7); x.stroke();
  } else {
    x.fillStyle = '#f4b92f'; x.moveTo(0, m); x.quadraticCurveTo(m * 1.2, -m * 0.2, m * 0.6, -m * 0.8);
    x.lineTo(-m * 0.6, -m * 0.8); x.quadraticCurveTo(-m * 1.2, -m * 0.2, 0, m); x.fill();
    x.beginPath(); x.fillStyle = '#fff1c4'; x.arc(0, m * 0.45, m * 0.26, 0, 7); x.fill();
  }
  x.beginPath(); x.fillStyle = '#ffffff70'; x.arc(-m * 0.25, -m * 0.3, m * 0.2, 0, 7); x.fill();
}
