// Motor de so (Web Audio). Quatre busos: lloro, sala, efectes i murmuri, amb compressor a la sortida.

const dB = x => 10 ** (x / 20);
const FOS = 0.02;               // fos curt a l'entrada i sortida de cada audio
const MURMURI = dB(-4.5);       // el fitxer es fort: aixi queda uns 7 dB sota la veu del lloro

export class So {
  /** `vel` > 1 accelera tot el so; nomes per a les proves. */
  constructor({ vel = 1 } = {}) {
    this.vel = vel;
    this.ctx = null;
    this.llista = new Set();
    this.cau = new Map();       // clau -> Promise<AudioBuffer|null>
    this.vius = new Set();      // fonts sonant, excepte el murmuri
    this.vol = { lloro: 1, sala: 0.8 };
    this.tensio = 0;
    this.volMurmuri = false;    // si n'hi ha d'haver on som ara
    this.mut = { murmuri: false, tot: false };
    this.registre = null;       // les proves hi posen un array
    this.falla = false;         // l'ultim audio no s'ha pogut baixar
    this.quanFalla = () => {};  // avisa la pantalla quan canvia
  }

  async carregaLlista() {
    const r = await fetch(new URL('../data/audios.json', import.meta.url));
    const m = await r.json();
    this.llista = new Set(m.audios); this.versions = m.versions;
  }

  /** S'ha de cridar dins d'un gest de l'usuari (iOS). */
  async engega() {
    if (!this.ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.sortida = c.createDynamicsCompressor();
      Object.assign(this.sortida.threshold, { value: -10 });
      this.sortida.knee.value = 8; this.sortida.ratio.value = 4;
      this.sortida.attack.value = 0.004; this.sortida.release.value = 0.2;
      this.mestre = c.createGain();
      this.sortida.connect(this.mestre); this.mestre.connect(c.destination);
      this.bus = {};
      for (const b of ['lloro', 'sala', 'fx', 'murmuri']) {
        this.bus[b] = c.createGain();
        this.bus[b].connect(this.sortida);
      }
      this.duck = c.createGain();
      this.duck.connect(this.bus.murmuri);
      this.posaVolums(this.vol);
      document.addEventListener('visibilitychange', () => this.repren());
      c.addEventListener?.('statechange', () => { if (c.state === 'interrupted') this.repren(); });
    }
    await this.repren();
    if (this.volMurmuri) this.murmuri(true);
  }

  async repren() {
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) {
      // resume() pot quedar penjat si no hi ha gest: no ho esperem per sempre
      await Promise.race([this.ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 800))]);
    }
  }

  posaVolums(v) {
    this.vol = { ...this.vol, ...v };
    if (!this.ctx) return;
    const t = this.ctx.currentTime, p = (b, x) => this.bus[b].gain.setTargetAtTime(x, t, 0.05);
    p('lloro', this.vol.lloro); p('sala', this.vol.sala);
    p('fx', this.vol.sala); p('murmuri', this.mut.murmuri ? 0 : this.vol.sala * MURMURI);
    this.mestre.gain.setTargetAtTime(this.mut.tot ? 0 : 1, t, 0.02);
  }

  /** Silenciar no atura res: la partida segueix al mateix ritme. */
  silencia(mut) { this.mut = mut; this.posaVolums({}); }

  te(k) { return this.llista.has(k) || this.llista.has('propi/' + k); }

  /** La versio del grup (comu o cada lloro) va a la ruta: un audio que canvia te una altra adreca. */
  ruta(k) {
    const v = this.versions[k.match(/^lloros\/([^/]+)\//)?.[1] ?? 'comu'];
    return `/audio/${v}/${this.llista.has('propi/' + k) ? 'propi/' : ''}${k}.mp3`;
  }

  /** Amb mala xarxa no s'espera per sempre: la partida segueix sense aquest audio. */
  async baixa(k) {
    const a = new AbortController(), id = setTimeout(() => a.abort(), this.falla ? 2500 : 8000);
    try {
      const r = await fetch(this.ruta(k), { signal: a.signal });
      if (!r.ok) throw Object.assign(new Error(r.status), { versio: r.status === 404 });      // la llista diu que hi es: s'ha publicat una versio nova
      return await r.arrayBuffer();
    } finally { clearTimeout(id); }
  }
  /** `falla`: false, 'xarxa' o 'versio'. */
  xarxa(falla) { if (falla !== this.falla && this.falla !== 'versio') {      // amb una versio nova publicada, l'avis es queda fins que es recarrega
    this.falla = falla; this.quanFalla(falla); } }

  carrega(k) {
    if (!this.cau.has(k)) {
      const p = this.baixa(k)
        .then(b => new Promise((ok, ko) => this.ctx.decodeAudioData(b, ok, ko)))
        .then(b => { this.xarxa(false); return b; })
        .catch(e => {
          this.xarxa(e.versio ? 'versio' : 'xarxa');
          console.error('audio', k, e);
          this.registre?.push({ k, error: String(e) });
          this.cau.delete(k);
          return null;
        });
      this.cau.set(k, p);
      if (this.cau.size > 80) this.cau.delete(this.cau.keys().next().value);
    }
    return this.cau.get(k);
  }

  /**
   * Toca un audio. Retorna {inici, durada, fi: Promise, atura()} o null si no s'ha pogut carregar.
   * bus: lloro | sala | fx. varia: +-3% de velocitat i volum i posicio estereo a l'atzar.
   */
  async toca(k, { bus = 'fx', guany = 1, retard = 0, varia = false, solt = false, encaraVal = () => true } = {}) {
    const b = await this.carrega(k);
    if (!b || !encaraVal()) return null;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    const r = this.vel * (varia ? 0.97 + Math.random() * 0.06 : 1);
    s.playbackRate.value = r;
    const d = b.duration / r;
    let t0 = c.currentTime + 0.005 + retard / this.vel;
    // currentTime pot anar uns milisegons endarrerit quan avisa onended: el lloro no comenca mai abans d'acabar la frase anterior
    if (bus === 'lloro') { t0 = Math.max(t0, this.fiLloro ?? 0); this.fiLloro = t0 + d; }
    const v = guany * (varia ? 0.88 + Math.random() * 0.24 : 1), f = Math.min(FOS, d / 4);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + f / 2);
    g.gain.setValueAtTime(v, t0 + d - f);
    g.gain.linearRampToValueAtTime(0, t0 + d);
    s.connect(g);
    if (varia && c.createStereoPanner) {
      const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7;
      g.connect(p); p.connect(this.bus[bus]);
    } else g.connect(this.bus[bus]);
    s.start(t0);
    const reg = { k, bus, t0, t1: t0 + d };
    this.registre?.push(reg);

    const viu = { bus, solt };
    const fi = new Promise(res => {
      const acaba = () => { clearTimeout(id); this.vius.delete(viu); if (bus === 'lloro') this.atenua(); res(); };
      // si el sistema suspen l'audio, onended no arriba mai: aquest temps es la xarxa
      const id = setTimeout(acaba, (t0 - c.currentTime + d + 0.5) * 1000);
      s.onended = acaba;
      viu.atura = () => {
        const t = c.currentTime;
        reg.t1 = Math.min(reg.t1, t + FOS); reg.tallat = true; if (bus === 'lloro') this.fiLloro = reg.t1;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, FOS / 4);
        try { s.stop(t + FOS); } catch { /* ja parada */ }
        acaba();
      };
    });
    this.vius.add(viu);
    if (bus === 'lloro') this.atenua();
    return { inici: t0, durada: d, fi, atura: viu.atura };
  }

  /** Talla de cop les veus (i el que toqui) amb un fos de 20 ms. */
  calla(busos = ['lloro', 'sala', 'fx']) {
    for (const v of [...this.vius]) if (busos.includes(v.bus)) v.atura();
  }

  /** Talla nomes els crits i sorolls solts de la sala, no el que respon al lloro. */
  callaSolts() { for (const v of [...this.vius]) if (v.solt) v.atura(); }

  // --- murmuri continu ---

  /** L'encen o l'apaga amb un fos. N'hi ha un de sol: si encara s'apagava, el mateix torna a pujar. */
  async murmuri(si) {
    this.volMurmuri = si;
    if (!this.ctx) return;                // l'encendra engega()
    if (this.fontMurmuri) return this.fosMurmuri(si);
    if (!si) return;
    const b = await this.carrega('fx/xivarri-bucle');
    if (!b || !this.volMurmuri || this.fontMurmuri) return;      // mentre es baixava s'ha sortit, o ja l'ha ences una altra crida
    const c = this.ctx, bucle = this.senseCostura(b);
    this.fontMurmuri = []; this.fos = c.createGain(); this.fos.gain.setValueAtTime(0, c.currentTime); this.fos.connect(this.duck);
    // Dues capes desfasades i a velocitats diferents: el bucle no es reconeix i ocupa l'estereo.
    for (const [r, pan, off, g0] of [[1, -0.45, 0, 0.74], [0.93, 0.45, bucle.duration * 0.43, 0.74]]) {
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = bucle; s.loop = true; s.playbackRate.value = r;
      g.gain.value = g0;
      s.connect(g);
      if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.fos); }
      else g.connect(this.fos);
      s.start(0, off);
      this.fontMurmuri.push(s);
    }
    this.fosMurmuri(true); this.atenua();
  }
  /** Fos de 0,5 s des del volum que tingui ara; en acabar de baixar, s'atura del tot. */
  fosMurmuri(si) {
    clearTimeout(this.idFos);
    this.fos.gain.setTargetAtTime(si ? 1 : 0, this.ctx.currentTime, 0.1);
    if (!si) this.idFos = setTimeout(() => {
      for (const s of this.fontMurmuri) s.stop();
      this.fos.disconnect(); this.fontMurmuri = this.fos = null;
    }, 600);
  }

  // L'mp3 pot portar silenci a les puntes segons el navegador: les retallem i fonem la cua amb el cap.
  senseCostura(b) {
    const c = this.ctx, sr = b.sampleRate, x = b.getChannelData(0);
    const tall = Math.round(0.06 * sr), f = Math.round(1.5 * sr);
    const n = x.length - 2 * tall - f;
    const o = c.createBuffer(1, n, sr), y = o.getChannelData(0);
    for (let i = 0; i < n; i++) {
      if (i < f) {
        const u = i / f * Math.PI / 2;
        y[i] = x[tall + i] * Math.sin(u) + x[tall + n + i] * Math.cos(u);
      } else y[i] = x[tall + i];
    }
    return o;
  }

  /** El murmuri baixa una mica quan canta el lloro i puja amb la tensio de la partida. */
  atenua() {
    if (!this.ctx) return;
    const canta = [...this.vius].some(v => v.bus === 'lloro');
    this.duck.gain.setTargetAtTime(dB(this.tensio * 2 + (this.esvalot ?? 0) - (canta ? 3 : 0)), this.ctx.currentTime, canta ? 0.06 : 0.25);
  }

  /** Puja el murmuri uns segons (picada, final). */
  revolt(db, segons) {
    this.esvalot = db; this.atenua();
    clearTimeout(this.idRevolt);
    this.idRevolt = setTimeout(() => { this.esvalot = 0; this.atenua(); }, segons * 1000 / this.vel);
  }
}
