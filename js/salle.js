// La salle : géométrie et lumière précalculées dans Blender/Cycles, matériaux, paysage, volets, horloge, poussière.
import * as THREE from 'three';
import { FACES, CW, WW, BH } from './tableau.js';

export const BZ = 1.71, YF = 4.16, HX = CW / 2 + .022, HZ = -(YF - .013), AUGET = { y: .888, z: -4.108 };
export const PIECE = { x: 4.4, z: 4.2, h: 3.3 };
const SOLEIL = new THREE.Vector3(.82, -.364, .57).normalize();
const FEN = [[1.15, 3.05], [-1.25, .65], [-3.65, -1.75]];          // fenêtres (y Blender = -z)

// Lumière partagée : intensité du jour et des lampes, sonde de reflets corrigée par la boîte de la pièce
export const L = {
  uJour: { value: new THREE.Color(1, 1, 1) }, uLampe: { value: new THREE.Color(0, 0, 0) },
  uSonde: { value: new THREE.Vector3(0, 1.55, .4) }, uBMin: { value: new THREE.Vector3(-4.62, 0, -4.2) }, uBMax: { value: new THREE.Vector3(4.4, 3.3, 4.2) }, uRefl: { value: 1 }
};
const C = THREE.ShaderChunk;
// AgX, avec un peu plus de couleur et de contraste (l'AgX brut ternit les craies)
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = pow( max( AgXToneMapping( color ), 0. ), vec3( 1. / 2.2 ) ); c = mix( vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), c, 1.13 ); c = clamp( c, 0., 1. ); c = mix( c, c * c * ( 3. - 2. * c ), .30 ); return pow( c, vec3( 2.2 ) ); }`);
C.envmap_physical_pars_fragment = C.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
  #ifdef SALLE
  { vec3 wp = cameraPosition + ( vec4( - vViewPosition, 0. ) * viewMatrix ).xyz; vec3 rb = ( uBMax - wp ) / reflectVec, ra = ( uBMin - wp ) / reflectVec, rm = max( rb, ra ); float rt = max( 0., min( min( rm.x, rm.y ), rm.z ) ); reflectVec = normalize( wp + reflectVec * rt - uSonde ); }
  #endif`);
C.lights_fragment_maps = `
  #ifdef LUMIERE
    vec3 eclairement = lumiere(); irradiance += eclairement;
  #endif
` + C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `
  #ifndef LUMIERE
    iblIrradiance += getIBLIrradiance( geometryNormal ) * uRefl;
  #endif`) + `
  #if defined( SALLE ) && defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance = mix( radiance, vec3( dot( radiance, vec3( .2126, .7152, .0722 ) ) ), .55 * metalness );   // l'aluminium reste gris malgré le parquet doré
  #endif
  #if defined( LUMIERE ) && defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance *= mix( .30, 1., smoothstep( 0., 1.6, dot( eclairement, vec3( .33 ) ) ) );
  #endif`;

/** branche un MeshStandardMaterial sur la lumière de la salle */
export function patcher(m, { decl = '', fn = '', vdecl = '', vert = '', couleur = '', rugo = '', uniforms = {} } = {}) {
  m.defines = { ...m.defines, SALLE: 1 }; if (fn) m.defines.LUMIERE = 1;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, L, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vdecl).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uJour, uLampe, uSonde, uBMin, uBMax; uniform float uRefl;\n${decl}\n${fn ? `vec3 lumiere() { ${fn} }` : ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + couleur).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rugo);
  };
  m.customProgramCacheKey = () => [decl, fn, vert, couleur, rugo].join('|'); return m;
}

// géométrie : binaire compressé, transporté en texte
async function deplier(t) {
  const s = atob(new TextDecoder().decode(t)), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export async function charger(suivi) {
  const tl = new THREE.TextureLoader(), base = 'assets/';
  const octets = async n => { const r = await fetch(base + n); if (!r.ok) throw new Error(n + ' : ' + r.status); const rd = r.body.getReader(), t = []; let k = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; t.push(value); k += value.length; suivi(value.length); } const o = new Uint8Array(k); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const img = async (n, o = {}) => {
    const t = new THREE.Texture(await createImageBitmap(new Blob([await octets(n)]), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false;
    if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; if (o.rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.an ?? 8; if (o.mip === false) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.needsUpdate = true; return t;
  };
  const S = { srgb: true }, LM = { rep: false, an: 1 };
  const noms = { chene: S, chene_n: {}, hetre: S, parquet: { srgb: true, an: 16 }, parquet_n: { an: 16 }, parquet_r: {}, platre_n: {}, globe: S, affiches: { srgb: true, rep: false, an: 16 }, ardoise: { an: 8 }, paysage: { srgb: true, rep: false }, lumiere_murs_jour: LM, lumiere_murs_lampes: LM, lumiere_mobilier_jour: LM, lumiere_mobilier_lampes: LM };
  const [meta, bin, ...tx] = await Promise.all([octets('salle.json').then(o => JSON.parse(new TextDecoder().decode(o))), octets('geometrie.txt').then(deplier), ...Object.entries(noms).map(([n, o]) => img(n + '.webp', o))]);
  const T = {}; Object.keys(noms).forEach((n, i) => T[n] = tx[i]); return { meta, bin, T };
}

export function construire({ meta, bin, T }, ombres) {
  const sc = new THREE.Scene(), dv = bin.buffer, R = { sc, T, volets: {}, faces: {}, dyn: [] };
  const lin = new Uint16Array(256); for (let i = 0; i < 256; i++) lin[i] = Math.round(Math.pow(i / 255, 2.2) * 65535);
  const geo = p => {
    const g = new THREE.BufferGeometry(), f = new Float32Array(dv, p.o, p.v * 8), b = new Int8Array(dv, p.o, p.v * 32), h = new Uint16Array(dv, p.o, p.v * 16), c = new Uint8Array(dv, p.o, p.v * 32), n = p.v;
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Float32Array(n * 2), M = new Uint16Array(n * 2), K = new Uint16Array(n * 3);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = f[i * 8 + k]; N[i * 4 + k] = b[i * 32 + 12 + k]; K[i * 3 + k] = lin[c[i * 32 + 28 + k]]; } U[i * 2] = f[i * 8 + 4]; U[i * 2 + 1] = f[i * 8 + 5]; M[i * 2] = h[i * 16 + 12]; M[i * 2 + 1] = h[i * 16 + 13]; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aLm', new THREE.BufferAttribute(M, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(K, 3, true));
    g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(dv, p.io, p.i) : new Uint16Array(dv, p.io, p.i), 1)); return g;
  };
  const v2 = (a, b = a) => new THREE.Vector2(a, b), base = {
    parquet: { map: T.parquet, normalMap: T.parquet_n, normalScale: v2(.9), roughnessMap: T.parquet_r, roughness: .92, envMapIntensity: .8 },
    chene: { map: T.chene, normalMap: T.chene_n, normalScale: v2(.35), roughness: .46 }, hetre: { map: T.hetre, normalMap: T.chene_n, normalScale: v2(.14), roughness: .36 },
    mur_haut: { vertexColors: true, normalMap: T.platre_n, normalScale: v2(.55), roughness: .72 }, mur_bas: { vertexColors: true, normalMap: T.platre_n, normalScale: v2(.5), roughness: .5 }, plafond: { vertexColors: true, normalMap: T.platre_n, normalScale: v2(.4), roughness: .9 },
    peinture: { vertexColors: true, roughness: .42 }, metal: { vertexColors: true, roughness: .26, metalness: 1 }, alu: { vertexColors: true, roughness: .34, metalness: 1 },
    affiches: { map: T.affiches, roughness: .45 }, globe: { map: T.globe, roughness: .32 }, lampe: { color: '#f2efe6', roughness: .6 }, feuille: { vertexColors: true, roughness: .42, side: THREE.DoubleSide }
  };
  const LUMI = g => ({
    decl: 'uniform sampler2D uLJ, uLN; uniform vec2 uLMax; varying vec2 vLm;', vdecl: 'attribute vec2 aLm; varying vec2 vLm;', vert: 'vLm = aLm;',
    fn: 'vec3 a = texture2D(uLJ, vLm).rgb, b = texture2D(uLN, vLm).rgb; return PI * (a * a * uLMax.x * uJour + b * b * uLMax.y * uLampe);',
    uniforms: { uLJ: { value: T[`lumiere_${g}_jour`] }, uLN: { value: T[`lumiere_${g}_lampes`] }, uLMax: { value: v2(meta.lm[g + '_jour'], meta.lm[g + '_lampes']) } }
  });
  for (const k of ['G', 'D']) { const g = R.volets[k] = new THREE.Group(); g.position.set((k === 'G' ? -1 : 1) * HX, BZ, HZ); g.userData.a = 0; sc.add(g); }
  for (const p of meta.parts) {
    const fixe = p.groupe === 'murs' || p.groupe === 'mobilier', m = patcher(new THREE.MeshStandardMaterial(base[p.mat]), fixe ? LUMI(p.groupe) : {});
    if (p.mat === 'lampe') { R.lampe = m; m.emissive = new THREE.Color(1, .87, .68); m.emissiveIntensity = 0; }
    if (!fixe) R.dyn.push(m);
    const o = new THREE.Mesh(geo(p), m); o.receiveShadow = true; o.castShadow = fixe; m.shadowSide = THREE.DoubleSide; o.matrixAutoUpdate = false; o.name = p.mat; (fixe ? sc : R.volets[p.groupe.slice(-1)]).add(o);
  }
  // --- soleil : direct en temps réel (ombres nettes calculées une seule fois), indirect dans les lightmaps
  const s = R.soleil = new THREE.DirectionalLight('#ffffff', 24); s.target.position.set(-.6, .8, .9); s.position.copy(s.target.position).addScaledVector(SOLEIL, -11); s.castShadow = true;
  Object.assign(s.shadow.camera, { left: -7.3, right: 5.3, top: 4.7, bottom: -3.1, near: 1, far: 21 }); s.shadow.mapSize.set(ombres, ombres / 2); s.shadow.bias = -.0004; s.shadow.normalBias = .015; s.shadow.radius = 2.2; sc.add(s, s.target);

  // --- surfaces d'écriture
  const pal = {}; for (const [n, f] of Object.entries(meta.faces)) for (const j of ['jour', 'lampes']) {
    const t = new THREE.DataArrayTexture(new Uint8Array(dv.slice(f[j].o, f[j].o + f.w * f.h * f.n * 4)), f.w, f.h, f.n); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; pal[n + j] = t;
  }
  R.uTab = { uGrain: { value: T.ardoise }, uGrille: { value: 0 }, uAng: { value: v2(0) } };
  for (const [n, f] of Object.entries(FACES)) {
    const mf = meta.faces[n], centre = n === 'centre', u = { ...R.uTab, uCraie: { value: null }, uEau: { value: null }, uRect: { value: new THREE.Vector4(f.x, f.w, f.s === 'A' ? 2 * WW + CW : 2 * WW, BH) }, uPJ: { value: pal[n + 'jour'] }, uPN: { value: pal[n + 'lampes'] }, uPMax: { value: v2(mf.jour.max, mf.lampes.max) } };
    const m = patcher(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8 }), {
      uniforms: u, vdecl: 'varying vec2 vB;', vert: 'vB = uv;',
      decl: `uniform sampler2D uCraie, uEau, uGrain; uniform vec4 uRect; uniform float uGrille; uniform vec2 uAng, uPMax; uniform highp sampler2DArray uPJ, uPN; varying vec2 vB; float gMouille;
        vec3 couche(highp sampler2DArray t, float i, float d) { float a = floor(i), k = i - a; vec3 x = texture(t, vec3(vB, d + a)).rgb, y = texture(t, vec3(vB, d + min(5., a + 1.))).rgb; return mix(x * x, y * y, k); }`,
      fn: centre ? `vec3 o = texture(uPJ, vec3(vB, 0.)).rgb, q = texture(uPN, vec3(vB, 0.)).rgb;
          vec3 a = couche(uPJ, uAng.x, 0.) * couche(uPJ, uAng.y, 6.) / max(o * o, vec3(1e-3)), b = couche(uPN, uAng.x, 0.) * couche(uPN, uAng.y, 6.) / max(q * q, vec3(1e-3));
          return PI * (a * uPMax.x * uJour + b * uPMax.y * uLampe);`
        : `float i = uAng.${n[0] === 'g' ? 'x' : 'y'}; return PI * (couche(uPJ, i, 0.) * uPMax.x * uJour + couche(uPN, i, 0.) * uPMax.y * uLampe);`,
      couleur: `
        vec2 pm = vec2(vB.x * uRect.y, vB.y * uRect.w), ps = vec2(uRect.x + pm.x, pm.y), us = vec2(ps.x / uRect.z, vB.y);
        float fp = length(fwidth(pm));
        vec3 g1 = texture2D(uGrain, ps / vec2(1.9, 1.3) + .37).rgb; vec3 g2 = texture2D(uGrain, ps / .26).rgb; vec3 g3 = texture2D(uGrain, ps / .11).rgb;
        gMouille = texture2D(uEau, us).r; gMouille = smoothstep(g1.b * .30 + g2.r * .22, g1.b * .30 + g2.r * .22 + .28, gMouille) * step(.004, gMouille);
        vec3 fond = vec3(.0205, .083, .047) * (.88 + .22 * g1.b + .10 * (g2.r - .5));
        fond += vec3(.55, .66, .58) * (.010 + .022 * g1.b * g1.b) * (1. - gMouille * .8);           // vieux voile de craie
        if (uGrille > .001) { vec2 c = pm / .10, w = fwidth(c) * 1.1 + .012; vec2 d = abs(fract(c - .5) - .5); float l = max(1. - smoothstep(0., w.x, d.x), 1. - smoothstep(0., w.y, d.y)) * clamp(.02 / max(w.x, w.y) + .35, 0., 1.); fond += vec3(.10, .17, .13) * l * uGrille; }
        fond *= 1. - .46 * gMouille;
        vec4 ch = texture2D(uCraie, us);
        float t = .08 + .30 * g3.g + .22 * g2.g, w = mix(.15, .46, smoothstep(.0004, .0030, fp));
        float av = smoothstep(t - w, t + w, ch.a) * smoothstep(.05, .20, ch.a);
        vec3 pig = ch.rgb / max(ch.a, .004); pig = pow(clamp(pig, 0., 1.), vec3(2.2)); float voile = 1. - smoothstep(.08, .25, ch.a);
        diffuseColor.rgb = mix(fond, pig * (1.10 + .30 * g3.r), av) + pow(ch.rgb, vec3(1.7)) * voile * 1.1;`,
      rugo: 'roughnessFactor = mix(mix(.62, .95, av), .46, gMouille);'
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(f.w, BH), m); o.receiveShadow = true; o.name = n; o.userData.u = u; o.userData.face = n;
    if (centre) { o.position.set(0, BZ, -(YF - .0075)); sc.add(o); }
    else { const sg = n[0] === 'g' ? -1 : 1, ext = n[1] === 'o'; o.position.set(sg * (.006 + .022 + WW / 2), 0, ext ? -.0337 : -.0145); if (ext) o.rotation.y = Math.PI; R.volets[sg < 0 ? 'G' : 'D'].add(o); }
    R.faces[n] = o;
  }
  // ombre portée des volets sur le mur quand ils sont à plat
  const ombre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ vec2 q = abs(v); float a = smoothstep(1.,.90,q.x)*smoothstep(1.,.92,q.y); gl_FragColor = vec4(.05,.04,.03,a*a*.42*k); }' });
  for (const k of ['G', 'D']) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.70), ombre.clone()); o.position.set((k === 'G' ? -1 : 1) * (HX + .585), BZ - .02, -PIECE.z + .0035); sc.add(o); R.volets[k].userData.ombre = o; }
  R.angle = (k, a) => {
    const g = R.volets[k]; g.userData.a = a = Math.max(0, Math.min(180, a)); g.rotation.y = (k === 'G' ? 1 : -1) * a * Math.PI / 180;
    const A = [0, 30, 60, 90, 135, 180]; let i = 0; while (i < 4 && a > A[i + 1]) i++; const idx = i + (a - A[i]) / (A[i + 1] - A[i]); R.uTab.uAng.value[k === 'G' ? 'x' : 'y'] = idx;
    g.userData.ombre.material.uniforms.k.value = Math.max(0, 1 - a / 45);
  };

  // --- paysage : portion de panorama à l'infini (Greg Zaal, CC0), feuillage au premier plan
  { const nx = 56, ny = 24, P = [], U = [], I = [], a0 = -88, a1 = 88, e0 = 54, e1 = -50.4, r = 60, d = Math.PI / 180;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (a0 + (a1 - a0) * i / nx) * d, e = (e0 + (e1 - e0) * j / ny) * d; P.push(-Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 1.6, -Math.sin(a) * Math.cos(e) * r); U.push(i / nx, 1 - j / ny); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    R.uCiel = { t: { value: T.paysage }, teinte: { value: new THREE.Color(1, 1, 1) }, gain: { value: 1 }, nuit: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: R.uCiel, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D t; uniform vec3 teinte; uniform float gain, nuit; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        void main(){ vec3 c = texture2D(t, v).rgb; float l = dot(c, vec3(.3, .6, .1)); vec3 n = mix(vec3(l), c, .35) * teinte; c = mix(c * teinte, n, nuit);
          if (nuit > .01 && v.y > .56) { vec2 q = v * vec2(520., 300.), id = floor(q); float s = step(.988, h(id)) * smoothstep(.5, .1, length(fract(q) - .5)); c += s * nuit * .55 * smoothstep(.56, .7, v.y); }
          gl_FragColor = vec4(c * gain, 1.); #include <colorspace_fragment>
        }` });
    m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(c * gain, 1.); #include', 'gl_FragColor = vec4(c * gain, 1.);\n#include');
    const o = R.paysage = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; sc.add(o); }
  // vitres
  R.vitres = []; for (const [a, b] of FEN) { const m = patcher(new THREE.MeshStandardMaterial({ color: '#0b0f12', roughness: .03, transparent: true, opacity: .07, envMapIntensity: 1.4, depthWrite: false })); const v = new THREE.Mesh(new THREE.PlaneGeometry(b - a - .1, 1.9), m); v.rotation.y = Math.PI / 2; v.position.set(-PIECE.x - .245, 1.95, -(a + b) / 2); sc.add(v); R.vitres.push(m); }
  // rayons de soleil dans la poussière
  { R.uRais = { force: { value: 1 }, coul: { value: new THREE.Color(1, .78, .5) }, dir: { value: SOLEIL }, tps: { value: 0 } };
    const g = new THREE.BufferGeometry(), P = [], I = []; const xw = -PIECE.x - .02, Z = [.98, 2.92];
    FEN.forEach(([a, b], n) => { for (const k of [0, 1]) for (const [y, z] of [[Z[0], -a], [Z[0], -b], [Z[1], -b], [Z[1], -a]]) P.push(xw + SOLEIL.x * 9.6 * k, y + SOLEIL.y * 9.6 * k, z + SOLEIL.z * 9.6 * k); const o = n * 8; I.push(...[0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0].map(i => i + o)); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const fen = FEN.map(([a, b]) => `vec2(${(-b).toFixed(3)}, ${(-a).toFixed(3)})`).join(',');
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, side: THREE.BackSide, uniforms: R.uRais, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 coul, dir; uniform float force, tps; const vec2 F[3] = vec2[3](${fen});
        float n3(vec3 q){ return sin(q.x * 1.7 + tps * .11) * sin(q.y * 2.3 - tps * .07) * sin(q.z * 1.9 + tps * .09); }
        void main(){ vec3 d = p - cameraPosition; float L = length(d); d /= L;
          if (p.y < 0.) L *= max(0., cameraPosition.y / (cameraPosition.y - p.y)); vec3 e = cameraPosition + d * L; if (e.x > 4.4) L *= max(0., (4.4 - cameraPosition.x) / (e.x - cameraPosition.x));
          float s = 0.; const int N = 14; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          for (int i = 0; i < N; i++) { vec3 q = cameraPosition + d * L * (float(i) + j) / float(N); float k = (q.x + 4.42) / dir.x; if (k < 0. || q.x < -4.4) continue; vec3 w = q - dir * k;
            float v = smoothstep(.95, 1.02, w.y) * smoothstep(2.93, 2.86, w.y) * (.55 + .45 * smoothstep(.018, .05, abs(fract((w.y - .97) / .655 + .5) - .5) * .655)); float h = 0.;
            for (int f = 0; f < 3; f++) h += smoothstep(F[f].x + .04, F[f].x + .11, w.z) * smoothstep(F[f].y - .04, F[f].y - .11, w.z) * smoothstep(.04, .08, abs(w.z - .5 * (F[f].x + F[f].y)));
            s += v * h * exp(-k * .22) * (1. + .5 * n3(q * 1.6)); }
          float a = s / float(N) * L * force * (1. + .7 * pow(max(0., dot(d, -dir)), 6.)); gl_FragColor = vec4(1. - exp(-coul * a), 1.); }` });
    const o = R.rais = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; sc.add(o); }
  // grains de poussière visibles dans la lumière
  { const n = 700, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = Math.random() * 7, f = FEN[i % 3], y = .98 + Math.random() * 1.9, z = -(f[0] + Math.random() * (f[1] - f[0])); P[i * 3] = -4.4 + SOLEIL.x * k; P[i * 3 + 1] = y + SOLEIL.y * k; P[i * 3 + 2] = z + SOLEIL.z * k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...R.uRais, px: R.uPx = { value: 1 } }, vertexShader: `uniform float tps, px; varying float a; void main(){ vec3 p = position; float i = float(gl_VertexID); p += .16 * vec3(sin(tps * .13 + i), sin(tps * .10 + i * 1.7), cos(tps * .12 + i * 2.3)); vec4 m = viewMatrix * vec4(p, 1.); a = (.35 + .65 * fract(i * .618)) * step(.02, p.y) * smoothstep(.3, 1.2, -m.z) * (.6 + .4 * sin(tps * .8 + i * 3.)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px * .0042 / -m.z, 1., 5.); }`, fragmentShader: 'uniform vec3 coul; uniform float force; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(coul * a * force * 9. * smoothstep(.5, .1, d), 1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 21; sc.add(o); R.poussiere = o; }
  // --- horloge : heure réelle
  { const c = new THREE.Group(); c.position.set(3.30, 2.62, -PIECE.z + .022); const ag = (w, l, q, col, z) => { const g = new THREE.BoxGeometry(w, l + q, .002); g.translate(0, (l - q) / 2, z); const o = new THREE.Mesh(g, patcher(new THREE.MeshStandardMaterial({ color: col, roughness: .5 }))); R.dyn.push(o.material); c.add(o); return o; };
    R.aiguilles = [ag(.012, .095, .022, '#16181a', .002), ag(.008, .142, .026, '#16181a', .005), ag(.003, .15, .035, '#b3261e', .008)]; sc.add(c); }
  R.heure = () => { const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, f = d.getMilliseconds() / 1000; R.aiguilles[2].rotation.z = -((s - 1 + Math.min(1, f * 9)) / 60) * 2 * Math.PI; R.aiguilles[1].rotation.z = -m / 60 * 2 * Math.PI; R.aiguilles[0].rotation.z = -((d.getHours() % 12) + m / 60) / 12 * 2 * Math.PI; };
  return R;
}
