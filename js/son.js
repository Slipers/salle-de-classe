// Sons synthétisés : frottement de la craie, choc sur le tableau, brosse, éponge, interrupteur, tic-tac, dehors.
export class Son {
  constructor() { this.actif = true; this.c = null; }
  demarrer() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { this.c = new A({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.c, sr = c.sampleRate, buf = (n, f) => { const b = c.createBuffer(1, n * sr, sr), d = b.getChannelData(0); f(d); return b; };
    this.sortie = c.createGain(); this.sortie.gain.value = this.actif ? .9 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; this.sortie.connect(comp).connect(c.destination);
    // réverbération courte de salle
    const rev = c.createConvolver(), ir = c.createBuffer(2, .7 * sr, sr); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr * 8.5); } rev.buffer = ir;
    this.env = c.createGain(); this.env.gain.value = .13; this.env.connect(rev).connect(this.sortie); this.bus = c.createGain(); this.bus.connect(this.sortie); this.bus.connect(this.env);
    this.blanc = buf(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.grenu = buf(2, d => { let v = 0, k = 0; for (let i = 0; i < d.length; i++) { if (--k < 0) { k = 20 + Math.random() * 160; v = Math.random() ** 2.4; } d[i] = (Math.random() * 2 - 1) * v; } });
    this.brun = buf(3, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * .03) * .996; d[i] = v * 3; } });
    const boucle = (b, ...f) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = 0; let n = s; for (const x of f) { const q = c.createBiquadFilter(); q.type = x[0]; q.frequency.value = x[1]; q.Q.value = x[2] || .7; if (x[3]) q.gain.value = x[3]; n.connect(q); n = q; } n.connect(g).connect(this.bus); s.start(); return { g, s, f0: n }; };
    this.craie = [boucle(this.grenu, ['bandpass', 3100, .9], ['peaking', 5200, 1.2, 6]), boucle(this.grenu, ['bandpass', 950, 1.1])];
    this.brosse = boucle(this.brun, ['bandpass', 520, .5], ['lowpass', 1500]); this.eponge = boucle(this.blanc, ['bandpass', 760, .8], ['lowpass', 1300]);
    this.dehors = boucle(this.brun, ['lowpass', 260]); this.dehors.g.gain.value = .05; this.prochain = c.currentTime + 2; this.tic = Math.floor(Date.now() / 1000);
  }
  couper(v) { this.actif = v; if (this.c) this.sortie.gain.setTargetAtTime(v ? .9 : 0, this.c.currentTime, .05); }
  /** vitesse en m/s, pression 0..1, outil : 0 craie, 1 brosse, 2 éponge, -1 rien */
  frotter(outil, v, p) {
    if (!this.c) return; const t = this.c.currentTime, k = Math.min(1, v / 1.6) ** .62, set = (o, x, tc = .018) => o.g.gain.setTargetAtTime(x, t, tc);
    set(this.craie[0], outil === 0 ? k * (.10 + p * .26) : 0); set(this.craie[1], outil === 0 ? k * (.10 + p * .30) : 0); set(this.brosse, outil === 1 ? k * .9 : 0, .04); set(this.eponge, outil === 2 ? k * .16 : 0, .05);
    if (outil === 0) { this.craie[0].s.playbackRate.setTargetAtTime(.85 + k * .35, t, .03); this.craie[1].s.playbackRate.setTargetAtTime(.8 + k * .4, t, .03); }
  }
  coup(f, d, g, q = 1.2, b = this.blanc) { if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), i = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; i.type = 'bandpass'; i.frequency.value = f; i.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(i).connect(a).connect(this.bus); s.start(t, Math.random()); s.stop(t + d + .02); }
  touche(p = .6) { this.coup(1900 + Math.random() * 500, .035, .28 + p * .35, 1.4); this.coup(240, .06, .35 * p + .1, 2); }
  poser() { this.coup(2600, .03, .28, 2); setTimeout(() => this.coup(2100, .03, .16, 2), 55); }
  feutre() { this.coup(320, .09, .5, 1); }
  clic() { this.coup(1500, .018, .5, 2); setTimeout(() => this.coup(900, .03, .4, 2), 28); }
  charniere() { this.coup(700, .22, .10, 6); this.coup(190, .18, .25, 2); }
  image(distHorloge, jour) {
    if (!this.c || !this.actif) return; const s = Math.floor(Date.now() / 1000), t = this.c.currentTime;
    if (s !== this.tic) { this.tic = s; this.coup(s % 2 ? 2500 : 2150, .014, .11 / (1 + distHorloge * distHorloge * .35), 5); }
    this.dehors.g.gain.setTargetAtTime(jour ? .06 : .025, t, 1);
    if (jour && t > this.prochain) { this.prochain = t + 3 + Math.random() * 9; const n = 2 + Math.random() * 4 | 0, f = 2600 + Math.random() * 1700; for (let i = 0; i < n; i++) { const o = this.c.createOscillator(), g = this.c.createGain(), d = t + i * (.11 + Math.random() * .05); o.frequency.setValueAtTime(f * (1 + Math.random() * .15), d); o.frequency.exponentialRampToValueAtTime(f * (.8 + Math.random() * .5), d + .08); g.gain.setValueAtTime(0, d); g.gain.linearRampToValueAtTime(.012, d + .02); g.gain.exponentialRampToValueAtTime(.0001, d + .1); o.connect(g).connect(this.env); o.connect(g); g.connect(this.sortie); o.start(d); o.stop(d + .12); } }
  }
}
