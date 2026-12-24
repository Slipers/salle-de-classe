// Moteur de craie : chaque trait est une suite de "dépôts" dessinés par le GPU dans la texture du tableau.
// Les traits sont aussi gardés sous forme vectorielle (annuler, mémoire, reprise).
import * as THREE from 'three';

export const CW = 2.4, WW = 1.16, BH = 1.5;                 // mètres : panneau central, volets, hauteur
export const FACES = {
  gi: { s: 'A', x: 0, w: WW }, centre: { s: 'A', x: WW, w: CW }, di: { s: 'A', x: WW + CW, w: WW },
  go: { s: 'B', x: 0, w: WW }, do: { s: 'B', x: WW, w: WW }
};
const NOMS = Object.keys(FACES), LARG = { A: 2 * WW + CW, B: 2 * WW };
export const CRAIE = 0, BROSSE = 1, EPONGE = 2, NET = 3;
const MAX = 4096, CHAMPS = 12;
const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const VS = /* glsl */`
  in vec4 aPos; in vec4 aCar; in vec4 aCol;
  uniform vec2 uDim; uniform vec2 uClip[5];
  out vec2 vQ; out vec2 vP; out vec4 vCar; out vec3 vCol; flat out vec2 vClip;
  void main() {
    vQ = position.xy; vCar = aCar; vCol = aCol.rgb; vClip = uClip[int(aCol.a + .5)];
    vec2 h = vQ * vec2(aPos.z * aCar.z, aPos.z); float c = cos(aPos.w), s = sin(aPos.w);
    vP = aPos.xy + vec2(h.x * c - h.y * s, h.x * s + h.y * c);
    gl_Position = vec4(vP / uDim * 2. - 1., 0., 1.);
  }`;
const FS = /* glsl */`
  precision highp float; uniform sampler2D uGrain; uniform int uSorte;
  in vec2 vQ; in vec2 vP; in vec4 vCar; in vec3 vCol; flat in vec2 vClip; out vec4 o;
  void main() {
    if (vP.x < vClip.x || vP.x > vClip.y) discard;
    float p = vCar.x, seed = vCar.y, flux = vCar.w;
    if (uSorte == 0) {
      vec3 g = texture(uGrain, vP / .30).rgb; float g2 = texture(uGrain, vP / .143 + seed).g;
      float st = texture(uGrain, vec2(seed * 7. + vQ.x * .012, vQ.y * .034 + seed)).r;
      float bord = 1. - smoothstep(.55, 1., length(vQ) + (g2 - .5) * .42);
      float seuil = mix(.79, .25, p);
      float m = smoothstep(seuil - .11, seuil + .15, g.r * .62 + g2 * .16 + st * .22);
      float a = bord * m * flux; if (a < .004) discard;
      o = vec4(vCol * a, a);
    } else {
      vec2 q = abs(vQ); float e = smoothstep(1., .90, q.x) * smoothstep(1., .80, q.y);
      if (uSorte == 1) {                                      // brosse : laisse un voile et des stries
        float st = texture(uGrain, vec2(vP.x * .35 + seed, vP.y * 1.3)).b, g = texture(uGrain, vP / .21).r;
        float a = e * flux * mix(.35, 1., st) * mix(.75, 1., g);
        o = vec4(vec3(.93, .97, .92) * a * .075 * smoothstep(.15, .9, g * .5 + st * .6), a);
      } else o = vec4(0., 0., 0., min(1., e * flux * 1.6));   // éponge : tout part
    }
  }`;
const PLEIN = /* glsl */`out vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

export class Tableau {
  constructor(rendu, grain, pxm) {
    this.r = rendu; this.pxm = pxm; this.surf = {}; this.histo = []; this.refaits = []; this.n = 0; this.version = 0;
    this.u = { uGrain: { value: grain }, uDim: { value: new THREE.Vector2() }, uSorte: { value: 0 }, uClip: { value: NOMS.map(n => new THREE.Vector2(FACES[n].x, FACES[n].x + FACES[n].w)) } };
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * CHAMPS), CHAMPS); this.buf.setUsage(THREE.DynamicDrawUsage);
    ['aPos', 'aCar', 'aCol'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const mat = (alphaSrc) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;' + VS, fragmentShader: FS, uniforms: this.u, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: alphaSrc, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mCraie = mat(THREE.OneFactor); this.mEfface = mat(THREE.ZeroFactor);
    this.mesh = new THREE.Mesh(g, this.mCraie); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.cam = new THREE.Camera();
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.uCopie = { t: { value: null } };
    this.copie = new THREE.Mesh(tri, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;' + PLEIN, fragmentShader: 'precision highp float; uniform sampler2D t; in vec2 vU; out vec4 o; void main(){ o = texture(t, vU); }', uniforms: this.uCopie, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
    this.seche = new THREE.Mesh(tri, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;' + PLEIN, fragmentShader: 'precision highp float; out vec4 o; void main(){ o = vec4(1./255.); }', depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.copie.frustumCulled = this.seche.frustumCulled = false; this.scCopie = new THREE.Scene(); this.scCopie.add(this.copie); this.scSeche = new THREE.Scene(); this.scSeche.add(this.seche);
    this.vides = {}; this.attente = []; this.mips = new Mips(rendu); this.surface('A'); this.surface('B');
  }
  cible(w, h, mips) {
    const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, anisotropy: mips ? Math.min(8, this.r.capabilities.getMaxAnisotropy()) : 1 });
    this.vider(t); if (mips) t.texture.generateMipmaps = false; return t;   // niveaux alloués une fois, puis mis à jour par zone
  }
  vider(t) { const c = this.r.getClearColor(new THREE.Color()), a = this.r.getClearAlpha(), o = this.r.getRenderTarget(); this.r.setClearColor(0, 0); this.r.setRenderTarget(t); this.r.clear(true, false, false); this.r.setRenderTarget(o); this.r.setClearColor(c, a); }
  surface(n) {
    let s = this.surf[n]; if (s) return s;
    const W = LARG[n], w = Math.round(W * this.pxm / 16) * 16, h = Math.round(BH * this.pxm / 16) * 16;
    s = this.surf[n] = { n, W, w, h, rt: this.cible(w, h, true), base: null, baseN: 0, ops: [], eau: this.cible(Math.round(W * 180), Math.round(BH * 180), false), humide: 0 };
    return s;
  }
  rendre(sc, t) { const a = this.r.autoClear, o = this.r.getRenderTarget(); this.r.autoClear = false; this.r.setRenderTarget(t); this.r.render(sc, this.cam); this.r.setRenderTarget(o); this.r.autoClear = a; }

  // --- un trait en direct
  debut(op) { op.g ??= ++this.n; op.n ??= (Math.random() * 1e9) | 0; op.p ??= []; const t = new Trait(op, this.attente); t.op = op; return t; }
  valider(op, garderRefaits) {
    const s = this.surface(FACES[op.f].s); s.ops.push(op); this.histo.push(op); this.n = Math.max(this.n, op.g); if (!garderRefaits) this.refaits.length = 0; this.version++;
    if (s.ops.length - s.baseN > 48) this.avancerBase(s, s.ops.length - 24);
  }
  avancerBase(s, n) {
    s.base ??= this.cible(s.w, s.h, false);
    const tmp = []; for (let i = s.baseN; i < n; i++) this.rejouer(s.ops[i], tmp); this.dessiner(s, tmp, s.base); s.baseN = n;
  }
  rejouer(op, sortie) {
    if (op.k === NET) { sortie.push({ net: true, f: op.f }); return; }
    const t = new Trait(op, sortie), p = op.p; for (let i = 0; i < p.length; i += 3) t.point(p[i], p[i + 1], p[i + 2]); t.fin();
  }
  reconstruire(s) {
    if (s.ops.length < s.baseN) { s.baseN = 0; if (s.base) this.vider(s.base); }
    if (!s.baseN) { if (s.ops.length > 48) { this.avancerBase(s, s.ops.length - 24); } }
    if (s.baseN) { this.uCopie.t.value = s.base.texture; this.rendre(this.scCopie, s.rt); } else this.vider(s.rt);
    const tmp = []; for (let i = s.baseN; i < s.ops.length; i++) this.rejouer(s.ops[i], tmp); this.dessiner(s, tmp, s.rt); this.mips.maj(s, 0, 0, s.w, s.h);
  }
  annuler() {
    const d = this.histo.at(-1); if (!d) return false; const lot = [], touche = new Set();
    while (this.histo.length && this.histo.at(-1).g === d.g) { const op = this.histo.pop(); const s = this.surf[FACES[op.f].s]; s.ops.pop(); touche.add(s); lot.unshift(op); }
    this.refaits.push(lot); touche.forEach(s => this.reconstruire(s)); this.version++; return true;
  }
  refaire() {
    const lot = this.refaits.pop(); if (!lot) return false; const touche = new Set();
    for (const op of lot) { const s = this.surface(FACES[op.f].s); s.ops.push(op); this.histo.push(op); touche.add(s); }
    touche.forEach(s => this.reconstruire(s)); this.version++; return true;
  }
  charger(ops) { for (const op of ops) { const s = this.surface(FACES[op.f].s); s.ops.push(op); this.histo.push(op); this.n = Math.max(this.n, op.g); } for (const s of Object.values(this.surf)) this.reconstruire(s); }
  toutRefaire() { for (const s of Object.values(this.surf)) { s.baseN = 0; if (s.base) this.vider(s.base); this.reconstruire(s); } }
  /** traits encore visibles : tout ce qui précède un nettoyage complet de la même face est oublié */
  export() { const net = {}; const o = []; for (let i = this.histo.length - 1; i >= 0; i--) { const op = this.histo[i]; if (net[op.f]) continue; if (op.k === NET) net[op.f] = 1; else o.push(op); } return o.reverse(); }

  // --- envoi au GPU
  dessiner(s, liste, cible, eau) {
    const d = this.buf.array; let i = 0, sorte = -1; const zone = [1e9, 1e9, -1e9, -1e9];
    const vide = () => {
      if (!i) return; this.u.uSorte.value = sorte; this.u.uDim.value.set(s.W, BH); this.mesh.material = sorte === CRAIE ? this.mCraie : this.mEfface;
      this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, i * CHAMPS); this.buf.needsUpdate = true; this.geo.instanceCount = i; this.rendre(this.sc, cible); i = 0;
    };
    for (const e of liste) {
      if (e.net) { vide(); sorte = -1; const f = FACES[e.f]; if (f.s !== s.n) continue; d.set([f.x + f.w / 2, BH / 2, BH, 0, 1, 0, 2, 9, 0, 0, 0, NOMS.indexOf(e.f)], 0); i = 1; sorte = EPONGE; vide(); zone[0] = 0; zone[1] = 0; zone[2] = s.W; zone[3] = BH; continue; }
      if (e.s !== s.n) continue;
      if (e.k !== sorte || i >= MAX) { vide(); sorte = e.k; }
      d.set(e.v, i * CHAMPS); i++; const r = e.v[2] * Math.max(1, e.v[6]) * 1.42;
      zone[0] = Math.min(zone[0], e.v[0] - r); zone[1] = Math.min(zone[1], e.v[1] - r); zone[2] = Math.max(zone[2], e.v[0] + r); zone[3] = Math.max(zone[3], e.v[1] + r);
    }
    vide(); if (zone[0] > zone[2]) return null;
    const k = s.w / s.W; return [Math.floor(zone[0] * k) - 1, Math.floor(zone[1] * k) - 1, Math.ceil(zone[2] * k) + 1, Math.ceil(zone[3] * k) + 1];
  }
  /** une fois par image : dépôts en attente, humidité, niveaux de détail */
  image(dt) {
    if (this.attente.length) {
      const l = this.attente.splice(0);
      for (const s of Object.values(this.surf)) {
        const z = this.dessiner(s, l, s.rt); if (z) this.mips.maj(s, ...z);
        const m = l.filter(e => e.k === EPONGE && e.s === s.n);
        if (m.length) { this.dessiner(s, m.map(e => ({ ...e, k: CRAIE, v: [...e.v.slice(0, 4), 1, e.v[5], e.v[6], .5, 1, 1, 1, e.v[11]] })), s.eau); s.humide = 26; }
      }
    }
    for (const s of Object.values(this.surf)) if (s.humide > 0) { s.humide -= dt; s.pas = (s.pas || 0) + dt; while (s.pas > .085) { s.pas -= .085; this.rendre(this.scSeche, s.eau); } }
  }
}

/** transforme des points (m, pression) en dépôts régulièrement espacés le long d'une courbe lisse */
class Trait {
  constructor(op, sortie) {
    this.o = op; this.out = sortie; this.f = FACES[op.f]; this.fi = NOMS.indexOf(op.f); this.rnd = alea(op.n); this.seed = this.rnd(); this.pts = []; this.reste = 0; this.long = 0; this.ang = null;
    const c = op.c || [1, 1, 1]; this.c = c;
    if (op.k === CRAIE) { this.r = op.l / 2; this.pas = op.l * .20; this.ratio = 1; } else if (op.k === BROSSE) { this.r = op.l * .5; this.pas = op.l * .075; this.ratio = .36; } else { this.r = op.l * .5; this.pas = op.l * .14; this.ratio = .72; }
  }
  depot(x, y, p, a) {
    const { o, rnd } = this, j = this.r * .10; let r = this.r, flux = .55;
    if (o.k === CRAIE) { r *= .80 + p * .36 + (rnd() - .5) * .12; x += (rnd() - .5) * j; y += (rnd() - .5) * j; a += (rnd() - .5) * .3; flux = .42 + p * .25; }
    else { if (this.ang === null) this.ang = a; let d = ((a - this.ang + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2; this.ang += d * .10; a = this.ang; flux = o.k === BROSSE ? .52 + p * .36 : 1; }
    this.out.push({ k: o.k, s: this.f.s, v: [this.f.x + x, y, r, a, p, this.seed, this.ratio, flux, this.c[0], this.c[1], this.c[2], this.fi] });
  }
  point(x, y, p) {
    const q = this.pts, n = q.length; q.push([x, y, p]);
    if (n === 0) return;
    if (n === 1) { const [a, b] = q; this.courbe(a, a, mi(a, b)); return; }
    const [a, b, c] = q.slice(-3); this.courbe(mi(a, b), b, mi(b, c)); if (q.length > 3) q.shift();
  }
  courbe(a, b, c) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]); if (L < 1e-6) return;
    const n = Math.max(2, Math.ceil(L / (this.pas * .6))); let px = a[0], py = a[1];
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], p = u * u * a[2] + 2 * u * t * b[2] + t * t * c[2];
      let d = Math.hypot(x - px, y - py); if (d < 1e-9) continue; const an = Math.atan2(y - py, x - px); let av = this.pas - this.reste;
      while (av <= d) { const k = av / d; this.depot(px + (x - px) * k, py + (y - py) * k, p, an); av += this.pas; this.long += this.pas; }
      this.reste = d - (av - this.pas); px = x; py = y;
    }
  }
  fin() {
    const q = this.pts; if (!q.length) return;
    if (this.long === 0 || q.length === 1) { const a = q.at(-1); for (let i = 0; i < 4; i++) this.depot(a[0] + (this.rnd() - .5) * this.r * .3, a[1] + (this.rnd() - .5) * this.r * .3, Math.max(a[2], .5), i); return; }
    const a = q.at(-2), b = q.at(-1); this.courbe(mi(a, b), mi(a, b), b);
  }
}
const mi = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** met à jour les niveaux de mipmap sur la seule zone modifiée (indispensable pour une craie sans latence) */
class Mips {
  constructor(r) {
    this.r = r; const gl = this.gl = r.getContext(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = this.p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, 0., 1.); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform sampler2D t; uniform vec2 inv; out vec4 o; void main(){ o = texture(t, gl_FragCoord.xy * inv); }')); gl.linkProgram(p);
    this.inv = gl.getUniformLocation(p, 'inv'); this.t = gl.getUniformLocation(p, 't'); this.fb = gl.createFramebuffer(); this.vao = gl.createVertexArray(); this.tw = this.th = 0; this.tmp = gl.createTexture();
  }
  // chaque niveau est réduit dans une texture tampon, puis recopié : jamais de lecture et d'écriture dans la même texture
  maj(s, x0, y0, x1, y1) {
    const gl = this.gl, tex = this.r.properties.get(s.rt.texture).__webglTexture; if (!tex) return;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(s.w, x1); y1 = Math.min(s.h, y1); if (x1 <= x0 || y1 <= y0) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    if (this.tw < s.w >> 1 || this.th < s.h >> 1) {
      this.tw = Math.max(this.tw, s.w >> 1); this.th = Math.max(this.th, s.h >> 1); gl.bindTexture(gl.TEXTURE_2D, this.tmp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.tw, this.th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tmp, 0);
    }
    gl.useProgram(this.p); gl.bindVertexArray(this.vao); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.t, 0);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    let w = s.w, h = s.h;
    for (let l = 1; w > 1 || h > 1; l++) {
      w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); x0 = Math.max(0, (x0 >> 1) - 1); y0 = Math.max(0, (y0 >> 1) - 1); x1 = Math.min(w, (x1 >> 1) + 2); y1 = Math.min(h, (y1 >> 1) + 2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, l - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, l - 1);
      gl.viewport(0, 0, w, h); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.uniform2f(this.inv, 1 / w, 1 / h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, l, x0, y0, x0, y0, x1 - x0, y1 - y0);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1000); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.r.resetState();
  }
}
