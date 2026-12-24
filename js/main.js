import * as THREE from 'three';
import { Tableau, FACES, CW, WW, BH, CRAIE, BROSSE, EPONGE, NET } from './tableau.js';
import { charger, construire, L, BZ, HX, HZ, PIECE } from './salle.js';
import { creer, zone, CRAIES } from './objets.js';
import { latex, cursive, chargerPolice, versSvg } from './formules.js';
import { Son } from './son.js';

const $ = s => document.querySelector(s), borne = (x, a, b) => Math.min(b, Math.max(a, x)), mel = (a, b, k) => a + (b - a) * k;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const mobile = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(x => Math.round(x / 2.55) / 100); };

const E = Object.assign({ outil: 'craie', coul: 0, libre: '#7df3ff', ep: 9, lisse: .3, sens: 1, grille: false, amb: 0, lampes: false, son: true, nettete: mobile ? 1 : 2 }, lire('classe.reglages', {}));
const garder = () => ecrire('classe.reglages', E);
const son = new Son(); son.actif = E.son;
const toile = $('#vue'), P0 = +toile.dataset.octets;

async function lancer(chaud) {
  // --- rendu
  let rendu; try { rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance', stencil: false }); } catch { return panne('Ton navigateur n’a pas pu ouvrir la 3D (WebGL 2). Active l’accélération matérielle dans ses réglages, puis recharge la page.'); }
  let recu = 0; const barre = n => { recu += n; const k = Math.min(1, recu / P0); $('#chargement').style.setProperty('--k', k); $('#pct').textContent = Math.round(k * 100) + ' %'; };
  const [don, police] = await Promise.all([charger(barre), fetch('assets/cursive.json').then(r => r.json())]); chargerPolice(police); $('#pct').textContent = 'On allume la lumière…'; await new Promise(r => setTimeout(r, 30));
  rendu.toneMapping = THREE.CustomToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.shadowMap.autoUpdate = false;
  const R = construire(don, mobile ? 2048 : 4096), O = creer(R), sc = R.sc, cam = new THREE.PerspectiveCamera(50, 1, .04, 90); sc.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.receiveShadow = true; });
  const maxT = rendu.capabilities.maxTextureSize, pxm = Math.min([800, 900, 1300, 1735][E.nettete], maxT / 4.75), tab = new Tableau(rendu, R.T.ardoise, pxm);
  for (const [n, f] of Object.entries(FACES)) { const u = R.faces[n].userData.u, s = tab.surface(f.s); u.uCraie.value = s.rt.texture; u.uEau.value = s.eau.texture; }

  // --- volets
  const volet = { G: { a: 0, v: 0 }, D: { a: 0, v: 0 } };
  for (const k of ['G', 'D']) { const s = k === 'G' ? -1 : 1; for (const q of [-1, 1]) zone(O, 'coin', 'Pivoter le volet', [.13, .13, .10], [s * 1.18, q * .735, -.024], { k }, R.volets[k]); zone(O, 'coin', 'Pivoter le volet', [.05, 1.4, .05], [s * 1.205, 0, -.024], { k }, R.volets[k]); }
  const ouvrir = (g, d, vite) => { volet.G.v = g; volet.D.v = d; if (vite) { volet.G.a = g; volet.D.a = d; R.angle('G', g); R.angle('D', d); } else son.charniere(); sauver(); };
  const POS = [['à plat', 0, 0], ['inclinés', 32, 32], ['repliés', 180, 180]]; let posV = 0;
  const cycleVolets = () => { posV = (posV + 1) % 3; ouvrir(POS[posV][1], POS[posV][2]); if (vueNom === 'tableau') aller('tableau'); dire('Volets ' + POS[posV][0]); };

  // --- lumière et ambiance
  const AMB = [
    { nom: 'Matin', jour: [.96, 1, 1.11], sol: 16, csol: [1, .80, .55], teinte: [1.06, 1.04, 1.0], nuit: 0, expo: 1.35, rais: .11 },
    { nom: 'Fin d’après-midi', jour: [.60, .44, .34], sol: 13, csol: [1, .52, .22], teinte: [1.0, .70, .50], nuit: 0, expo: 1.85, rais: .11 },
    { nom: 'Nuit', jour: [.008, .013, .028], sol: .22, csol: [.55, .70, 1], teinte: [.05, .075, .15], nuit: 1, expo: 1.35, rais: .0006 }];
  const BLANC = new THREE.Color(1, 1, 1), lum = { jour: new THREE.Color(), csol: new THREE.Color(), teinte: new THREE.Color(), lampe: 0, sol: 0, nuit: 0, expo: 1, rais: 0 }; let aSonder = 0;
  const cibleLum = () => { const a = AMB[E.amb], n = E.lampes ? 1 : 0; return { ...a, lampe: n, expo: E.amb === 2 ? (n ? 1.30 : 7) : a.expo / (1 + n * .55) }; };
  const appliquerLum = k => {
    const c = cibleLum(); let d = 0; for (const n of ['jour', 'csol', 'teinte']) { const t = new THREE.Color(...c[n]); d += Math.abs(lum[n].r - t.r) + Math.abs(lum[n].b - t.b); lum[n].lerp(t, k); } for (const n of ['lampe', 'sol', 'nuit', 'expo', 'rais']) { d += Math.abs(lum[n] - c[n]) / (n === 'sol' ? 20 : 1); lum[n] = mel(lum[n], c[n], k); }
    L.uJour.value.copy(lum.jour); L.uLampe.value.setRGB(1.10, 1.15, 1.25).multiplyScalar(lum.lampe); R.lampe.emissiveIntensity = lum.lampe * 7; R.soleil.intensity = lum.sol; R.soleil.color.copy(lum.csol); R.uCiel.teinte.value.copy(lum.teinte); R.uCiel.nuit.value = lum.nuit; rendu.toneMappingExposure = lum.expo; R.uRais.force.value = lum.rais; R.uRais.coul.value.copy(lum.csol).lerp(BLANC, .45);
    O.pMat.uniforms.l.value = borne(lum.jour.g * 1.0 + lum.lampe, .05, 1); L.uRefl.value = .85; for (const v of R.vitres) v.opacity = mel(.05, .30, lum.nuit); return d;
  };
  const pm = new THREE.PMREMGenerator(rendu), rtC = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 80, rtC); cc.position.copy(L.uSonde.value);
  let envRT = pm.fromScene(new THREE.Scene()); sc.environment = envRT.texture;
  const sonder = () => { const c = [R.rais, R.poussiere, O.main, O.poudre, O.apercu, ...['G', 'D'].map(k => R.volets[k].userData.ombre)], v = c.map(o => o.visible); c.forEach(o => o.visible = false); R.uCiel.gain.value = mel(7, 1, lum.nuit); const tm = rendu.toneMapping; rendu.toneMapping = THREE.NoToneMapping; cc.update(rendu, sc); rendu.toneMapping = tm; R.uCiel.gain.value = 1; c.forEach((o, i) => o.visible = v[i]); const n = pm.fromCubemap(rtC.texture); sc.environment = n.texture; envRT.dispose(); envRT = n; };

  // --- caméra
  const V = { p: new THREE.Vector3(1.55, 1.65, 3.35), y: .22, t: -.06, vise: null }, touches = new Set();
  // cadre le tableau dans la place laissée libre par le bandeau et l'auget de l'interface
  const vueTableau = () => {
    const tf = Math.tan(cam.fov * Math.PI / 360), ta = tf * cam.aspect, large = cam.aspect >= 1.15, bout = v => { const a = v * Math.PI / 180; return (1.25 + 1.26 * Math.max(0, Math.cos(a))) / ta + 1.26 * Math.sin(a); }, dl = Math.max(1.31 / ta, ...(large ? [bout(volet.G.v), bout(volet.D.v)] : [])), hud = !document.body.classList.contains('sans-hud') && rect.h > 1;
    const haut = hud ? $('#haut').offsetHeight + 14 : 0, bas = hud ? $('#bas').offsetHeight : 0, libre = Math.max(.35, (rect.h - haut - bas) / rect.h), d = Math.max(dl, .93 / (tf * libre)), cy = (haut - bas) / 2 / rect.h;
    return { p: new THREE.Vector3(0, BZ - .03 + cy * 2 * d * tf, Math.min(3.95, -4.15 + d)), y: 0, t: 0 };
  };
  const VUES = { tableau: () => vueTableau(), proche: () => ({ p: new THREE.Vector3(V.p.z < -1.2 && Math.abs(V.y) < .7 ? borne(V.p.x, -2, 2) : 0, 1.68, -4.15 + 1.35), y: 0, t: 0 }), pupitre: () => ({ p: new THREE.Vector3(-.06, 1.22, .62), y: 0, t: .085 }), fond: () => ({ p: new THREE.Vector3(1.75, 1.66, 3.55), y: .20, t: -.055 }), fenetre: () => ({ p: new THREE.Vector3(-1.75, 1.60, -2.05), y: 1.98, t: .0 }) };
  let vueNom = 'tableau'; const aller = (n, s = 1.1) => { vueNom = n; const c = VUES[n](); let dy = c.y - V.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); V.vise = { ...c, y: V.y + dy, p0: V.p.clone(), y0: V.y, t0: V.t, k: 0, s }; document.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vue === n)); };
  const OBST = [...[-2.55, -.35, 1.85].flatMap(x => [.72, -.78, -2.28].map(y => [x, -y, .72, .34])), [3.05, -1.55, .80, .42], [-1.9, 4.05, 1.4, .30]];
  const marcher = dt => {
    let f = 0, l = 0; const h = c => touches.has(c); if (h('KeyW') || h('ArrowUp')) f++; if (h('KeyS') || h('ArrowDown')) f--; if (h('KeyD') || h('ArrowRight')) l++; if (h('KeyA') || h('ArrowLeft')) l--; if (!f && !l) return; V.vise = null; vueNom = '';
    const v = (touches.has('ShiftLeft') ? 3.2 : 1.7) * dt / Math.hypot(f, l), dx = (-Math.sin(V.y) * f + Math.cos(V.y) * l) * v, dz = (-Math.cos(V.y) * f - Math.sin(V.y) * l) * v;
    const libre = (x, z) => !OBST.some(([ox, oz, w, d]) => Math.abs(x - ox) < w + .16 && Math.abs(z - oz) < d + .16 && !(Math.abs(V.p.x - ox) < w + .15 && Math.abs(V.p.z - oz) < d + .15));
    const X = borne(V.p.x + dx, -PIECE.x + .35, PIECE.x - .35), Z = borne(V.p.z + dz, -PIECE.z + .5, PIECE.z - .35); if (libre(X, V.p.z)) V.p.x = X; if (libre(V.p.x, Z)) V.p.z = Z;
    V.p.y = mel(V.p.y, 1.62 + (V.p.z < -2.72 && Math.abs(V.p.x) < 3.2 ? .16 : 0) + Math.sin(performance.now() * .0095) * .008, 1 - Math.exp(-dt * 6));
  };
  const bornerCam = () => { V.p.x = borne(V.p.x, -PIECE.x + .15, PIECE.x - .15); V.p.y = borne(V.p.y, .35, 3.1); V.p.z = borne(V.p.z, -4.15 + .28, PIECE.z - .15); V.t = borne(V.t, -1.35, 1.35); };

  // --- visée
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3(), listeF = Object.values(R.faces), rect = { l: 0, t: 0, w: 1, h: 1 };
  const pointer = (x, y) => { ndc.set((x - rect.l) / rect.w * 2 - 1, 1 - (y - rect.t) / rect.h * 2); ray.setFromCamera(ndc, cam); };
  const viser = (x, y) => { pointer(x, y); const f = ray.intersectObjects(listeF, false)[0], z = ray.intersectObjects(O.zones, false)[0]; return z && (!f || z.distance < f.distance + .03) ? { zone: z.object, pt: z.point } : f ? { face: f.object.userData.face, pt: f.point } : null; };
  const surFace = n => { const m = R.faces[n], w = FACES[n].w; inv.copy(m.matrixWorld).invert(); o3.copy(ray.ray.origin).applyMatrix4(inv); d3.copy(ray.ray.direction).transformDirection(inv); if (o3.z <= 0 || d3.z >= -1e-4) return null; const k = -o3.z / d3.z; return [o3.x + d3.x * k + w / 2, o3.y + d3.y * k + BH / 2]; };
  const dansFace = (n, p) => p && p[0] >= 0 && p[0] <= FACES[n].w && p[1] >= 0 && p[1] <= BH;
  const monde = (n, x, y, z = 0) => new THREE.Vector3(x - FACES[n].w / 2, y - BH / 2, z).applyMatrix4(R.faces[n].matrixWorld);

  // --- traits
  const couleur = () => E.coul < 0 ? E.libre : CRAIES[E.coul][1], sorte = () => E.outil === 'brosse' ? BROSSE : E.outil === 'eponge' ? EPONGE : CRAIE, taille = k => k === CRAIE ? E.ep / 1000 : k === BROSSE ? .145 * (.6 + E.ep / 22) : .17 * (.6 + E.ep / 18);
  let trait = null; const usure = CRAIES.map(() => 0); usure[-1] = 0; const main3 = { p: new THREE.Vector3(), n: new THREE.Vector3(0, 0, 1), d: new THREE.Vector3(.5, -.35, .8), lev: 0, vis: false, appui: 0, ang: 0, v: 0, press: 0 };
  const debutOp = (face, g) => { const k = sorte(), op = { k, f: face, l: taille(k), g, c: k === CRAIE ? hex(couleur()) : undefined }; const t = tab.debut(op); return { op, t, face, f: null, der: null }; };
  const mettre = (T, x, y, p) => { x = Math.round(x * 1e4) / 1e4; y = Math.round(y * 1e4) / 1e4; p = Math.round(p * 100) / 100; T.op.p.push(x, y, p); T.t.point(x, y, p); if (T.der) { const l = Math.hypot(x - T.der[0], y - T.der[1]); if (T.op.k === CRAIE) usure[E.coul] = (usure[E.coul] + l * .012) % .62; } T.der = [x, y]; };
  const finOp = T => { if (!T || !T.op.p.length) return; T.t.fin(); tab.valider(T.op); };
  // un stylet bloqué à 0,5 ne transmet pas de vraie pression (Windows Ink coupé dans le pilote) : on se sert alors de la vitesse, comme FocUs Board
  const plume = { fixe: 0, vraie: false, vu: -1e9 };
  const pression = (e, v) => { if (e.pointerType === 'pen' && !plume.vraie) { if (e.pressure === .5) plume.fixe++; else if (e.pressure > 0) plume.vraie = true; } const figee = !plume.vraie && plume.fixe > 12; if ((e.pointerType === 'pen' && !figee) || (e.pointerType !== 'pen' && e.pressure > 0 && e.pressure !== .5 && e.pressure !== 1)) return .10 + .90 * borne(e.pressure * (.55 + E.sens * .75), 0, 1) ** (1.25 - E.sens * .35); return borne(.80 - v * .11, .46, .80); };
  const tracer = (e, fini) => {
    const l = (!fini && e.getCoalescedEvents?.()) || [], ev = l.length ? l : [e];
    for (const c of ev) {
      pointer(c.clientX, c.clientY); let face = trait.T?.face, p = face && surFace(face); const t = c.timeStamp || performance.now();
      if (!dansFace(face ?? 'centre', p) || !face) {
        if (trait.T && p) { mettre(trait.T, borne(p[0], 0, FACES[face].w), borne(p[1], 0, BH), trait.pr || .6); } finOp(trait.T); trait.T = null;
        const h = ray.intersectObjects(listeF, false)[0]; if (!h || fini) continue; face = h.object.userData.face; p = surFace(face); if (!p) continue; trait.T = debutOp(face, trait.g); trait.g = trait.T.op.g; if (trait.k0) son.touche(.5);
      }
      const T = trait.T; if (!T.f) { T.f = p.slice(); T.brut = p; T.t0 = t; trait.pr = pression(c, 0); mettre(T, p[0], p[1], trait.pr); continue; }
      const dt = Math.max(1, t - T.t0) / 1000, v = Math.hypot(p[0] - T.brut[0], p[1] - T.brut[1]) / dt; trait.v = mel(trait.v || 0, Math.min(v, 6), .35); T.t0 = t; T.brut = p; trait.pr = mel(trait.pr, pression(c, trait.v), e.pointerType === 'pen' ? .55 : .2);
      const k = 1 - E.lisse * .85; T.f[0] = mel(T.f[0], p[0], k); T.f[1] = mel(T.f[1], p[1], k); if (Math.hypot(T.f[0] - T.der[0], T.f[1] - T.der[1]) > .0007) mettre(T, T.f[0], T.f[1], trait.pr);
    }
  };

  // --- la craie qui écrit seule : formules, textes, règle, compas, grand coup d'éponge
  const file = []; let job = null;
  const scribe = j => { file.push(j); };
  const avancerScribe = (dt, tout) => {
    let reste = tout ? 1e9 : dt;
    while (reste > 0) {
      if (!job) { job = file.shift(); if (!job) return; job.i = 0; job.j = 0; job.T = null; job.pos = job.traits[0]?.[0] || [0, 0]; }
      const w = FACES[job.f].w, tr = job.traits[job.i]; if (!tr) { const f = job.fin; job = null; f?.(); continue; }
      const but = tr[job.j], d = Math.hypot(but[0] - job.pos[0], but[1] - job.pos[1]), v = job.T ? job.v : Math.max(1.4, job.v * 2.2), pas = v * reste;
      if (pas < d) { job.pos = [job.pos[0] + (but[0] - job.pos[0]) * pas / d, job.pos[1] + (but[1] - job.pos[1]) * pas / d]; reste = 0; if (job.T && job.pos) { job.att = (job.att || 0) + pas; } break; }
      reste -= d / v; job.pos = but;
      if (!job.T) { const op = { k: job.k, f: job.f, l: job.l, g: job.g, c: job.c }; job.T = { op, t: tab.debut(op) }; job.g = op.g; if (!tout && job.k === CRAIE) { son.touche(.45); reste -= .012; } }
      mettre(job.T, borne(but[0], 0, w), borne(but[1], 0, BH), job.k === CRAIE ? .70 + .10 * Math.sin(job.j * 1.7 + job.i) : .8); job.j++;
      if (job.j >= tr.length) { finOp(job.T); job.T = null; job.i++; job.j = 0; if (!job.traits[job.i]) sauver(); }
    }
  };
  const finirScribe = () => { if (job || file.length) avancerScribe(0, true); };
  const decouper = (pts, w) => { const o = []; let c = null; for (const p of pts) { if (p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= BH) { if (!c) o.push(c = []); c.push(p); } else c = null; } return o.filter(x => x.length > 1); };
  const toutEffacer = () => {
    finirScribe(); let g; const fs = ['centre', ...['G', 'D'].map(k => (volet[k].v < 90 ? 'i' : 'o')).map((x, i) => 'gd'[i] + x)].filter((f, i) => i || !(volet.G.v > 120 && volet.D.v > 120)); g = ++tab.n;
    for (const f of fs) { const w = FACES[f].w, t = []; [.21, .57, .93, 1.29].forEach((y, i) => { const a = [.02, BH - y], b = [w - .02, BH - y]; t.push(...(i % 2 ? [b, a] : [a, b])); }); scribe({ f, k: EPONGE, l: .46, g, v: 7.5, traits: [t], fin: () => { tab.valider({ k: NET, f, g, p: [] }); tab.attente.push({ net: true, f }); sauver(); } }); }
    dire('Tableau effacé. Ctrl + Z pour revenir en arrière');
  };

  // --- pointeur : écrire, prendre, regarder, zoomer
  let geste = null, placer = null, survol = null, espace = false; const doigts = new Map();
  const outilTableau = () => ['craie', 'brosse', 'eponge'].includes(E.outil);
  const montrerApercu = seg => { const g = O.apercu.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); O.apercu.visible = true; O.apercu.material.color.set(couleur()); };
  const segs = (n, traits) => { const o = []; for (const t of traits) for (let i = 1; i < t.length; i++) { const a = monde(n, t[i - 1][0], t[i - 1][1], .002), b = monde(n, t[i][0], t[i][1], .002); o.push(a.x, a.y, a.z, b.x, b.y, b.z); } return o; };
  const cercle = (c, r, a0 = 0) => { const n = Math.max(40, Math.ceil(r * 160)), o = []; for (let i = 0; i <= n + 2; i++) { const a = a0 + i / n * Math.PI * 2; o.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } return o; };
  const poserCompas = (n, a, b) => { const A = monde(n, ...a), B = monde(n, ...b), r = A.distanceTo(B), N = new THREE.Vector3(0, 0, 1).transformDirection(R.faces[n].matrixWorld), P = B.clone().sub(A).normalize().cross(N).negate(), h = Math.sqrt(Math.max(.03, .16 - r * r / 4)), H = A.clone().add(B).multiplyScalar(.5).addScaledVector(N, h * .55).addScaledVector(P, h * .83); O.compas.visible = true;
    [A, B].forEach((q, i) => { const s = O.bras[i], d = H.clone().sub(q), l = d.length(); s.position.copy(q).addScaledVector(d, .5); s.scale.y = l; s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }); O.tete.position.copy(H).addScaledVector(N, .015); O.tete.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), N); };
  const instrument = (e) => {
    pointer(e.clientX, e.clientY); const G = geste, b = surFace(G.face); if (!b) return; let [x, y] = b; const w = FACES[G.face].w;
    if (E.outil === 'regle') {
      let a = Math.atan2(y - G.a[1], x - G.a[0]), l = Math.hypot(x - G.a[0], y - G.a[1]); if (e.shiftKey || Math.abs(Math.sin(a * 2)) < .035) { const p = e.shiftKey ? Math.PI / 12 : Math.PI / 2; a = Math.round(a / p) * p; } x = G.a[0] + Math.cos(a) * l; y = G.a[1] + Math.sin(a) * l; G.b = [x, y];
      O.regle.visible = true; O.regle.position.copy(monde(G.face, ...G.a, .001)); O.regle.quaternion.copy(new THREE.Quaternion().setFromRotationMatrix(R.faces[G.face].matrixWorld)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a)); O.longueurRegle(borne(Math.ceil(l * 10 + .5) / 10, .5, 3)); montrerApercu(segs(G.face, [[G.a, G.b]])); etiquette(e, `${(l * 100).toFixed(0)} cm · ${Math.round(((a * 180 / Math.PI) + 360) % 360)}°`);
    } else { const r = Math.hypot(x - G.a[0], y - G.a[1]); G.b = [x, y]; if (r > .01) { montrerApercu(segs(G.face, decouper(cercle(G.a, r), w))); poserCompas(G.face, G.a, G.b); } etiquette(e, `rayon ${(r * 100).toFixed(0)} cm`); }
  };
  const etiq = $('#etiquette'); const etiquette = (e, t) => { if (!t) { etiq.hidden = true; return; } etiq.hidden = false; etiq.textContent = t; etiq.style.transform = `translate(${Math.min(rect.w - etiq.offsetWidth - 8, e.clientX - rect.l + 18)}px, ${Math.max(6, e.clientY - rect.t - 40)}px)`; };
  const montrerPlacement = e => { pointer(e.clientX, e.clientY); const h = ray.intersectObjects(listeF, false)[0]; if (!h) { O.apercu.visible = false; placer.ou = null; return; } const n = h.object.userData.face, p = surFace(n), w = FACES[n].w, t = Math.min(placer.t, (w - .06) / placer.w, (BH - .06) / placer.h); const x = borne(p[0] - placer.w * t / 2, .03, w - placer.w * t - .03), y = borne(p[1] + placer.h * t / 2, placer.h * t + .03, BH - .03); placer.ou = { n, traits: placer.traits.map(q => q.map(([a, b]) => [x + a * t, y + b * t])), t }; montrerApercu(segs(n, placer.ou.traits)); };
  const finPlacement = () => { placer = null; O.apercu.visible = false; document.body.classList.remove('placer'); };

  const prendre = z => {
    const { type, i, k } = z.userData;
    if (type === 'craie') { choisir('craie', i); son.poser(); } else if (type === 'brosse' || type === 'eponge' || type === 'regle' || type === 'compas') { choisir(E.outil === type ? 'craie' : type); son.feutre(); }
    else if (type === 'inter') lampes(); return type === 'coin' ? k : null;
  };
  toile.addEventListener('pointerdown', e => {
    son.demarrer(); fermerPanneaux(); toile.focus({ preventScroll: true }); if (e.pointerType === 'pen') plume.vu = performance.now();
    if (e.pointerType === 'touch') { if (geste && plume.id === geste.id || performance.now() - plume.vu < 700) return;   // la paume posée pendant qu'on écrit au stylet
      doigts.set(e.pointerId, [e.clientX, e.clientY]); if (doigts.size === 2) { if (trait) { finTrait(); } geste = { type: 'pince' }; pince0(); return; } if (doigts.size > 2) return; }
    if (geste) return; e.preventDefault(); try { toile.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    const h = viser(e.clientX, e.clientY), depl = { x: e.clientX, y: e.clientY, id: e.pointerId };
    if (e.button === 1 || (espace && e.button === 0)) { geste = { type: 'glisser', ...depl }; return; }
    if (e.button === 2) { geste = { type: 'regard', ...depl }; return; }
    if (placer) { montrerPlacement(e); if (placer.ou) { const { n, traits, t } = placer.ou, p = placer; finPlacement(); scribe({ f: n, k: CRAIE, l: Math.min(E.ep / 1000, t * .16), c: hex(couleur()), v: borne(t * 26, .9, 3.4), traits }); if (E.outil !== 'craie') choisir('craie', E.coul); void p; } return; }
    if (h?.zone) { const k = prendre(h.zone); if (k) { etiquette(e); toile.style.cursor = 'grabbing'; geste = { type: 'volet', k, h: h.pt.y, a0: volet[k].a, ...depl, bouge: 0 }; const a = angleVers(k, h.pt.y); geste.d = a === null ? 0 : volet[k].a - a; } return; }
    const gomme = e.buttons & 32 || e.button === 5; if (gomme && E.outil !== 'brosse') { geste0 = E.outil; choisir('brosse'); }
    if (h?.face) { finirScribe(); if (outilTableau()) { geste = { type: 'trait', id: e.pointerId }; trait = { T: null, g: undefined, v: 0, pr: .6, id: e.pointerId, k0: 0 }; tracer(e); trait.k0 = 1; document.body.classList.add('ecrit'); sorte() === CRAIE ? son.touche(trait.pr) : son.feutre(); } else { pointer(e.clientX, e.clientY); geste = { type: 'instrument', face: h.face, a: surFace(h.face), id: e.pointerId }; son.touche(.4); instrument(e); } return; }
    geste = { type: 'regard', ...depl };
  });
  let geste0 = null; const finTrait = () => { finOp(trait?.T); trait = null; document.body.classList.remove('ecrit'); son.frotter(-1, 0, 0); if (geste0) { choisir(geste0); geste0 = null; } sauver(); };
  const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), q3 = new THREE.Vector3();
  const angleVers = (k, h) => { const s = k === 'G' ? -1 : 1; pl.constant = -h; if (Math.abs(ray.ray.direction.y) > .035 && ray.ray.intersectPlane(pl, q3) && q3.distanceTo(ray.ray.origin) < 9) { const x = (q3.x - s * HX) * s, z = q3.z - HZ; if (Math.hypot(x, z) < 2.6) { const a = Math.atan2(z, x) * 180 / Math.PI; return a < -90 ? 180 : Math.max(0, a); } } return null; };
  let p0; const pince0 = () => { const [a, b] = [...doigts.values()]; p0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  const glisser = (dx, dy) => { const d = Math.max(.4, V.p.z + 4.15), k = 2 * d * Math.tan(cam.fov * Math.PI / 360) / rect.h; V.vise = null; V.p.x -= dx * k * Math.cos(V.y); V.p.y += dy * k; bornerCam(); };
  const zoomer = (f, x, y) => { V.vise = null; vueNom = ''; pointer(x, y); const h = ray.intersectObjects(listeF, false)[0], d = h ? h.distance : 2.5, pas = d * (1 - f); if (h && d * f < .30) return; V.p.addScaledVector(ray.ray.direction, pas); bornerCam(); };
  toile.addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') { plume.vu = performance.now(); plume.id = e.pointerId; }
    if (doigts.has(e.pointerId)) doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if (geste?.type === 'pince') { if (doigts.size < 2) return; const o = p0; pince0(); glisser(p0.x - o.x, p0.y - o.y); zoomer(borne(o.d / p0.d, .8, 1.25), p0.x, p0.y); return; }
    if (geste && geste.id !== undefined && geste.id !== e.pointerId) return;
    main3.e = e;
    if (geste?.type === 'trait') { tracer(e); return; } if (geste?.type === 'instrument') { instrument(e); return; }
    if (geste?.type === 'volet') { geste.bouge += Math.abs(e.movementX) + Math.abs(e.movementY); pointer(e.clientX, e.clientY); const a = angleVers(geste.k, geste.h); if (a !== null) geste.d *= .97; const v = volet[geste.k]; v.v = a !== null ? borne(a + geste.d, 0, 180) : borne(v.v + (geste.k === 'G' ? 1 : -1) * (e.clientX - geste.x) * .35, 0, 180); if (a === null) geste.x = e.clientX; v.a = v.v; R.angle(geste.k, v.a); return; }
    if (geste) { const dx = e.clientX - geste.x, dy = e.clientY - geste.y; geste.x = e.clientX; geste.y = e.clientY; if (geste.type === 'regard') { V.vise = null; vueNom = ''; V.y += dx * .0032; V.t += dy * .0028; bornerCam(); } else glisser(dx, dy); return; }
    if (placer) montrerPlacement(e); else survoler(e);
  });
  const survoler = e => { const h = viser(e.clientX, e.clientY); survol = h?.zone || null; main3.face = h?.face || null; toile.style.cursor = survol ? (survol.userData.type === 'coin' ? 'grab' : 'pointer') : h?.face ? 'none' : 'default'; etiquette(e, survol?.userData.nom); };
  const lever = e => {
    doigts.delete(e.pointerId); if (geste?.type === 'pince') { if (!doigts.size) geste = null; return; } if (!geste || (geste.id !== undefined && geste.id !== e.pointerId)) return; const G = geste; geste = null;
    if (G.type === 'trait') { if (trait) { if (e.type === 'pointerup') tracer(e, true); const T = trait.T; if (T?.brut && T.der && Math.hypot(T.brut[0] - T.der[0], T.brut[1] - T.der[1]) > .0008) mettre(T, borne(T.brut[0], 0, FACES[T.face].w), borne(T.brut[1], 0, BH), trait.pr); finTrait(); } }
    else if (G.type === 'instrument') { etiquette(e); O.regle.visible = false; O.apercu.visible = false; O.compas.visible = false; if (G.b) { const w = FACES[G.face].w, r = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]); if (r > .012) { const c = E.outil === 'compas', pts = c ? cercle(G.a, r, Math.atan2(G.b[1] - G.a[1], G.b[0] - G.a[0])) : Array.from({ length: Math.ceil(r / .02) + 1 }, (_, i, n = Math.ceil(r / .02)) => [mel(G.a[0], G.b[0], i / n), mel(G.a[1], G.b[1], i / n)]); scribe({ f: G.face, k: CRAIE, l: E.ep / 1000, c: hex(couleur()), v: c ? 5 : 3.2, traits: decouper(pts, w), compas: c ? G.a : null, regle: !c && { a: G.a, b: G.b }, fin: () => { O.compas.visible = O.regle.visible = false; } }); } } }
    else if (G.type === 'volet') { toile.style.cursor = 'default'; const v = volet[G.k]; if (G.bouge < 6) { v.v = v.a > 90 ? 0 : v.a > 8 ? 0 : 180; } else if (v.v < 6) v.v = 0; else if (v.v > 172) v.v = 180; son.charniere(); sauver(); }
    if (e.pointerType === 'touch') { main3.face = null; etiquette(e); }
  };
  toile.addEventListener('pointerup', lever); toile.addEventListener('pointercancel', lever); toile.addEventListener('pointerleave', () => { if (!geste) { main3.face = null; survol = null; etiq.hidden = true; } });
  toile.addEventListener('contextmenu', e => e.preventDefault()); toile.addEventListener('auxclick', e => e.preventDefault());
  toile.addEventListener('wheel', e => { e.preventDefault(); zoomer(Math.exp(borne(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * .0014), e.clientX, e.clientY); if (main3.e) main3.e = e; }, { passive: false });

  // --- interface
  const dire = (() => { let t; const m = $('#message'); return s => { m.textContent = s; m.classList.add('vu'); clearTimeout(t); t = setTimeout(() => m.classList.remove('vu'), 2600); }; })();
  $('#craies').innerHTML = CRAIES.map(([n, c], i) => `<button type="button" class="baton" data-c="${i}" style="--c:${c}" aria-label="Craie ${n.toLowerCase()}" title="${n}"></button>`).join('') + '<label class="baton libre" title="Couleur au choix"><input type="color" id="libre" aria-label="Choisir une couleur libre"></label>';
  const choisir = (o, c) => { finirScribe(); E.outil = o; if (c !== undefined) E.coul = c; maj(); garder(); };
  const maj = () => {
    document.querySelectorAll('.baton').forEach(b => b.setAttribute('aria-pressed', ['craie', 'regle', 'compas'].includes(E.outil) && +(b.dataset.c ?? -1) === E.coul)); document.querySelectorAll('[data-outil]').forEach(b => b.setAttribute('aria-pressed', b.dataset.outil === E.outil));
    $('.libre').style.setProperty('--c', E.libre); $('#libre').value = E.libre; $('#epaisseur').value = E.ep; $('#lisse').value = E.lisse; $('#sens').value = E.sens; $('#nettete').value = E.nettete; $('#grille').setAttribute('aria-pressed', E.grille); $('#lampes').setAttribute('aria-pressed', E.lampes); $('#son').setAttribute('aria-pressed', E.son); $('#ambiance span').textContent = AMB[E.amb].nom;
    O.mainCraie.visible = !['brosse', 'eponge'].includes(E.outil); O.mainBrosse.visible = E.outil === 'brosse'; O.mainEponge.visible = E.outil === 'eponge'; O.mLibre.color.set(E.libre); O.mainCraie.material = E.coul < 0 ? O.mLibre : O.mCraies[E.coul];
    O.posees.forEach((m, i) => m.visible = !(i === E.coul)); O.brosse.visible = E.outil !== 'brosse'; O.eponge.visible = E.outil !== 'eponge';
  };
  const lampes = () => { E.lampes = !E.lampes; son.clic(); aSonder = 1; maj(); garder(); }, ambiance = () => { E.amb = (E.amb + 1) % 3; if (E.amb === 2) E.lampes = true; else if (E.amb === 0) E.lampes = false; aSonder = 1; maj(); garder(); dire(AMB[E.amb].nom); };
  const couper = () => { E.son = !E.son; son.demarrer(); son.couper(E.son); maj(); garder(); }, quadrillage = () => { E.grille = !E.grille; maj(); garder(); };
  const annuler = () => { finirScribe(); if (!tab.annuler()) dire('Rien à annuler'); sauver(); }, refaire = () => { if (!tab.refaire()) dire('Rien à rétablir'); sauver(); };
  const fermerPanneaux = () => document.querySelectorAll('.panneau').forEach(p => p.hidden = true), panneau = n => { const p = $(n), v = p.hidden; fermerPanneaux(); p.hidden = !v; if (v) (p.querySelector('textarea') || p.querySelector('button, input'))?.focus({ preventScroll: true }); };
  const plein = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => dire('Plein écran refusé par le navigateur : essaie la touche F11')); };
  $('#craies').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { son.demarrer(); son.poser(); choisir(['regle', 'compas'].includes(E.outil) ? E.outil : 'craie', +b.dataset.c); } });
  $('#libre').addEventListener('input', e => { E.libre = e.target.value; choisir(['regle', 'compas'].includes(E.outil) ? E.outil : 'craie', -1); }); $('#libre').addEventListener('click', () => choisir('craie', -1));
  document.querySelectorAll('[data-outil]').forEach(b => b.onclick = () => { son.demarrer(); son.feutre(); choisir(E.outil === b.dataset.outil ? 'craie' : b.dataset.outil); }); document.querySelectorAll('[data-vue]').forEach(b => b.onclick = () => aller(b.dataset.vue));
  for (const [i, k] of [['#epaisseur', 'ep'], ['#lisse', 'lisse'], ['#sens', 'sens']]) $(i).oninput = e => { E[k] = +e.target.value; garder(); }; $('#nettete').onchange = e => { E.nettete = +e.target.value; garder(); dire('Netteté appliquée au prochain chargement'); };
  Object.entries({ '#annuler': annuler, '#refaire': refaire, '#effacer': toutEffacer, '#volets': cycleVolets, '#lampes': lampes, '#ambiance': ambiance, '#son': couper, '#grille': quadrillage, '#plein': plein, '#b-aide': () => panneau('#aide'), '#b-reglages': () => panneau('#reglages'), '#b-formule': () => panneau('#formule'), '#photo': () => photo() }).forEach(([s, f]) => $(s).onclick = () => { son.demarrer(); f(); }); document.querySelectorAll('.fermer').forEach(b => b.onclick = fermerPanneaux);
  // formule
  let mode = 'latex', trace = null; const src = $('#source'); const TEX = { latex: '\\int_0^{\\pi} \\sin x \\, dx = 2', texte: 'Théorème de Pythagore' }, memo = { ...TEX, ...lire('classe.formule', {}) };
  const apercevoir = () => { try { trace = src.value.trim() ? (mode === 'latex' ? latex(src.value) : cursive(src.value)) : null; } catch { trace = null; } const ok = trace?.traits.length; $('#rendu').innerHTML = ok ? versSvg(trace) : '<p>' + (src.value.trim() ? 'Formule incomplète : vérifie les accolades.' : 'Écris quelque chose ci-dessus.') + '</p>'; if (ok) $('#rendu svg').style.height = `min(100%, ${trace.h * 1.7 + .4}em)`; $('#ecrire').disabled = !ok; memo[mode] = src.value; ecrire('classe.formule', memo); };
  const modeF = m => { mode = m; src.value = memo[m]; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); $('#exemples').hidden = m !== 'latex'; $('label[for=source]').textContent = m === 'latex' ? 'Formule en LaTeX' : 'Texte à écrire en cursive'; apercevoir(); };
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => modeF(b.dataset.mode)); src.oninput = apercevoir;
  $('#exemples').innerHTML = [['Trinôme', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'], ['Euler', 'e^{i\\pi} + 1 = 0'], ['Bâle', '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}'], ['Limite', '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1'], ['Matrice', 'A = \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'], ['Logique', '\\forall x \\in \\mathbb{R}, \\; x^2 \\geq 0']].map(([n, f]) => `<button type="button" data-f="${f.replace(/"/g, '&quot;')}">${n}</button>`).join(''); $('#exemples').onclick = e => { const f = e.target.dataset?.f; if (f) { src.value = f; apercevoir(); } };
  $('#ecrire').onclick = () => { if (!trace) return; const t = +$('#taille').value / 100; placer = { ...trace, t }; fermerPanneaux(); document.body.classList.add('placer'); dire('Clique sur le tableau à l’endroit où écrire (Échap pour annuler)'); if (Math.abs(V.y) > .7 || V.p.z > 2.5) aller('tableau'); toile.focus(); };
  src.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#ecrire').click(); });
  // clavier
  addEventListener('keydown', e => {
    if (e.target.closest?.('textarea, input:not([type=range]), select')) { if (e.key === 'Escape') { fermerPanneaux(); toile.focus(); } return; } const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === 'z') { e.preventDefault(); e.shiftKey ? refaire() : annuler(); return; } if (c && k === 'y') { e.preventDefault(); refaire(); return; } if (c || e.altKey) return;
    if (e.code === 'Space' && !e.target.closest?.('button')) { espace = true; e.preventDefault(); return; }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code) && !(e.target.closest?.('input'))) { touches.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return; const n = '1234567890'.indexOf(e.code.replace(/^(Digit|Numpad)/, '')); if (/^(Digit|Numpad)\d$/.test(e.code)) { choisir('craie', n); son.poser(); return; }
    const A = { escape: () => { if (placer) finPlacement(); fermerPanneaux(); }, e: () => choisir(E.outil === 'brosse' ? 'craie' : 'brosse'), p: () => choisir(E.outil === 'eponge' ? 'craie' : 'eponge'), r: () => choisir(E.outil === 'regle' ? 'craie' : 'regle'), c: () => choisir(E.outil === 'compas' ? 'craie' : 'compas'), f: () => { e.preventDefault(); panneau('#formule'); }, o: cycleVolets, v: () => { const l = Object.keys(VUES); aller(l[(l.indexOf(vueNom) + 1) % l.length]); }, b: () => aller('tableau'), g: quadrillage, l: lampes, n: ambiance, m: couper, h: () => { document.body.classList.toggle('sans-hud'); if (vueNom === 'tableau') aller('tableau', .5); }, delete: toutEffacer, '+': () => { E.ep = borne(E.ep + 1, 3, 26); maj(); garder(); }, '-': () => { E.ep = borne(E.ep - 1, 3, 26); maj(); garder(); }, '?': () => panneau('#aide') }[k]; if (A) A();
  });
  addEventListener('keyup', e => { touches.delete(e.code); if (e.code === 'Space') espace = false; }); addEventListener('blur', () => { touches.clear(); espace = false; });

  // --- mémoire du tableau
  const NOMS = Object.keys(FACES), coder = () => ({ v: 1, a: [volet.G.v, volet.D.v], ops: tab.export().map(o => [o.k, NOMS.indexOf(o.f), o.c || 0, Math.round(o.l * 1e4), o.g, o.n, o.p.map((x, i) => Math.round(x * (i % 3 === 2 ? 100 : 1e4)))]) });
  const decoder = d => d.ops.map(([k, f, c, l, g, n, p]) => ({ k, f: NOMS[f], c: c || undefined, l: l / 1e4, g, n, p: p.map((x, i) => x / (i % 3 === 2 ? 100 : 1e4)) }));
  let tS, averti = false; const sauver = () => { clearTimeout(tS); tS = setTimeout(() => { if (!ecrire('classe.tableau', coder()) && !averti && tab.histo.length > 40) { averti = true; dire('Tableau trop chargé pour être mémorisé : prends-le en photo.'); } }, 700); };
  addEventListener('pagehide', () => { if (tS) ecrire('classe.tableau', coder()); }); window.claude?.hot?.snapshot?.(() => ({ tableau: coder(), vue: [V.p.x, V.p.y, V.p.z, V.y, V.t] }));

  // --- photo du tableau
  let telecharger = null; window.claude?.use?.('downloads').then(d => telecharger = d).catch(() => {});
  const photo = () => {
    finirScribe(); tab.image(0); const ferme = volet.G.v > 90 && volet.D.v > 90, lg = ferme ? 2.6 : 5.0, w = ferme ? 2000 : 3600, h = Math.round(w * 1.72 / lg), c = new THREE.OrthographicCamera(-lg / 2, lg / 2, .86, -.86, .1, 9); c.position.set(0, BZ - .02, -1.9); c.updateMatrixWorld();
    const m = O.main.visible; O.main.visible = O.ombre.visible = R.rais.visible = R.poussiere.visible = false; const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const vw = new THREE.Vector2(); rendu.getSize(vw); const pr = rendu.getPixelRatio(); rendu.setPixelRatio(1); rendu.setSize(w, h, false); rendu.render(sc, c); cv.getContext('2d').drawImage(toile, 0, 0); rendu.setPixelRatio(pr); rendu.setSize(vw.x, vw.y, false); O.main.visible = m; R.rais.visible = R.poussiere.visible = true;
    cv.toBlob(b => { const u = URL.createObjectURL(b), d = new Date(), nom = `tableau-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.png`; $('#cliche img').src = u; fermerPanneaux(); $('#cliche').hidden = false; son.clic();
      $('#telecharger').onclick = async () => { try { if (telecharger) { await telecharger.save({ filename: nom, data: b }); } else if (window.self === window.top) { const a = document.createElement('a'); a.href = u; a.download = nom; a.click(); } else dire('Clic droit sur l’image, puis « Enregistrer l’image »'); } catch { dire('Enregistrement annulé'); } }; }, 'image/png');
  };

  // --- taille, qualité automatique
  let ratio = Math.min(devicePixelRatio || 1, 2), lent = 0, rapide = 0; const ajuster = () => { const b = toile.parentElement.getBoundingClientRect(); rect.l = b.left; rect.t = b.top; rect.w = b.width || 1; rect.h = b.height || 1; rendu.setPixelRatio(ratio); rendu.setSize(rect.w, rect.h, false); cam.aspect = rect.w / rect.h; cam.fov = cam.aspect < .8 ? 62 : 50; cam.updateProjectionMatrix(); R.uPx.value = rect.h * ratio; if (vueNom === 'tableau' && !geste) { const c = vueTableau(); if (V.vise) Object.assign(V.vise, { p: c.p }); else V.p.copy(c.p); } };
  new ResizeObserver(ajuster).observe(toile.parentElement); ajuster();

  // --- mise en place
  appliquerLum(1); const memoire = chaud?.tableau || lire('classe.tableau', null); R.angle('G', 0); R.angle('D', 0);
  if (memoire?.ops?.length) { try { tab.charger(decoder(memoire)); ouvrir(memoire.a?.[0] || 0, memoire.a?.[1] || 0, true); } catch (x) { console.warn('tableau illisible', x); } }
  maj(); modeF('latex'); sc.updateMatrixWorld(true); rendu.shadowMap.needsUpdate = true; sonder(); sonder(); if (chaud?.vue) { const v = chaud.vue; V.p.set(v[0], v[1], v[2]); V.y = v[3]; V.t = v[4]; vueNom = ''; }
  toile.addEventListener('webglcontextrestored', () => { tab.toutRefaire(); rendu.shadowMap.needsUpdate = true; sonder(); });

  // --- boucle
  const horl = new THREE.Vector3(3.3, 2.62, -4.2), qA = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), cP = new THREE.Color(); let avant = performance.now(), vPos = null, img = 0;
  const image = t => {
    requestAnimationFrame(image); const brut = (t - avant) / 1000, dt = Math.min(.05, Math.max(.001, brut)); avant = t; img++;
    if (!document.hidden && img > 90 && brut < .5) { if (brut > .030) { lent++; rapide = 0; } else { lent = Math.max(0, lent - .5); rapide++; } if (lent > 45 && ratio > .8 && !trait) { ratio = Math.max(.8, ratio * .82); lent = 0; if (ratio < 1.05) R.rais.visible = false; ajuster(); } }
    marcher(dt); if (V.vise) { const v = V.vise; v.k = Math.min(1, v.k + dt / v.s); const k = v.k < .5 ? 4 * v.k ** 3 : 1 - (-2 * v.k + 2) ** 3 / 2; V.p.lerpVectors(v.p0, v.p, k); V.y = mel(v.y0, v.y, k); V.t = mel(v.t0, v.t, k); if (v.k >= 1) V.vise = null; }
    cam.position.copy(V.p); cam.rotation.set(V.t, V.y, 0, 'YXZ'); cam.updateMatrixWorld();
    for (const k of ['G', 'D']) { const v = volet[k]; if (Math.abs(v.a - v.v) > .05) { v.a = mel(v.a, v.v, 1 - Math.exp(-dt * 6)); if (Math.abs(v.a - v.v) < .06) v.a = v.v; R.angle(k, v.a); } R.volets[k].updateMatrixWorld(true); }
    if (aSonder) { const d = appliquerLum(1 - Math.exp(-dt * 5)); if (d < .02) { appliquerLum(1); aSonder = 0; sonder(); } }
    R.uTab.uGrille.value = mel(R.uTab.uGrille.value, E.grille ? 1 : 0, .15); R.uRais.tps.value = t / 1000; R.heure();
    avancerScribe(dt);
    // main : craie, brosse, éponge
    let f = null, p = null; if (trait?.T) { f = trait.T.face; p = trait.T.f; } else if (job && (job.T || job.pos)) { f = job.f; p = job.pos; } else if (main3.face && main3.e && !placer && !geste) { pointer(main3.e.clientX, main3.e.clientY); f = main3.face; p = surFace(f); if (!dansFace(f, p)) f = null; }
    const appui = !!(trait?.T || job?.T); main3.lev = mel(main3.lev, appui ? 0 : .010, 1 - Math.exp(-dt * 40)); O.main.visible = O.ombre.visible = !!f && !geste?.k && geste?.type !== 'regard' && geste?.type !== 'glisser' && geste?.type !== 'instrument';
    if (f && p) {
      const F = R.faces[f], N = tmp.set(0, 0, 1).transformDirection(F.matrixWorld).clone(), w = monde(f, p[0], p[1], main3.lev + .0004), e = main3.e; qA.setFromRotationMatrix(F.matrixWorld);
      const v = vPos && dt ? w.distanceTo(vPos) / dt : 0; main3.v = mel(main3.v, Math.min(v, 4), .3); if (vPos && v > .05) { let a = Math.atan2(w.y - vPos.y, (w.x - vPos.x) * qA.w + 1e-6) + Math.PI / 2; let d = a - main3.ang; d = Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2; main3.ang += d * Math.min(1, dt * 7); } vPos = w.clone(); O.main.position.copy(w);
      if (O.mainCraie.visible) { let tx = .62, ty = -.42; if (e?.pointerType === 'pen' && (e.tiltX || e.tiltY)) { tx = Math.tan(e.tiltX * Math.PI / 180); ty = -Math.tan(e.tiltY * Math.PI / 180); } const l = Math.hypot(tx, ty), m = Math.min(1.5, l) / (l || 1); main3.d.lerp(d3.set(tx * m, ty * m, .85).normalize(), .25).normalize(); O.main.quaternion.copy(qA); O.mainCraie.quaternion.setFromUnitVectors(Y, main3.d); O.mainCraie.scale.set(1.0, 1 - usure[E.coul], 1.0); O.mainCraie.position.set(0, 0, .0035); }
      else { O.main.quaternion.copy(qA); const s = taille(sorte()) / (E.outil === 'brosse' ? .145 : .125), o = O.mainBrosse.visible ? O.mainBrosse : O.mainEponge; o.rotation.z = main3.ang + Math.PI / 2 + (E.outil === 'eponge' ? Math.PI / 2 : 0); o.scale.set(s, s, 1 + (s - 1) * .4); }
      const br = !O.mainCraie.visible, h = main3.lev, ds = br ? .20 : .034; O.ombre.quaternion.copy(qA); O.ombre.position.copy(monde(f, p[0] + (br ? .006 : .010) + h * .7, p[1] - (br ? .010 : .010) - h * .7, .0012)); O.ombre.scale.set(ds * (1 + h * 22), ds * (br ? 1 : .72) * (1 + h * 22), 1); O.ombre.material.uniforms.k.value = (br ? .5 : .55) / (1 + h * 45);
      if (appui && (trait?.T?.op.k ?? job?.k) === CRAIE) { cP.set(couleur()); const k = main3.v * dt * 95 * (.4 + (trait?.pr ?? .6)); let n = Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); O.semer(w, N, cP, Math.min(n, 8)); }
    } else vPos = null;
    son.frotter(appui ? (trait?.T?.op.k ?? job?.k ?? 0) : -1, appui ? main3.v : 0, trait?.pr ?? .65);
    if (job?.compas && job.T) poserCompas(job.f, job.compas, job.pos);
    O.posees.forEach((m, i) => { const u = m.userData, v = survol?.userData.type === 'craie' && survol.userData.i === i ? 1 : 0; u.h = mel(u.h, v, .2); m.position.y = u.p.y + u.h * .012; }); O.tomber(dt);
    tab.image(dt); if (img % 20 === 0) { document.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vue === vueNom)); son.image(V.p.distanceTo(horl), E.amb < 2); } rendu.render(sc, cam);
  };
  // accueil : la date s'écrit toute seule au tableau
  $('#chargement').classList.add('fini'); setTimeout(() => $('#chargement').remove(), 900); document.body.classList.add('pret');
  if (!chaud?.vue) { V.p.set(1.75, 1.66, 3.55); V.y = .20; V.t = -.055; setTimeout(() => aller('tableau', 3.2), 500); }
  if (!tab.histo.length) {
    const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), a = cursive(d[0].toUpperCase() + d.slice(1)), b = cursive('Prends une craie, et à toi !'), t = .085, x = (CW - a.w * t) / 2, y = BH - .13, place = (o, X, Y, T) => o.traits.map(q => q.map(([u, v]) => [X + u * T, Y + v * T]));
    setTimeout(() => { scribe({ f: 'centre', k: CRAIE, l: .0095, c: hex(CRAIES[0][1]), v: 1.9, traits: place(a, x, y, t) }); scribe({ f: 'centre', k: CRAIE, l: .009, c: hex(CRAIES[5][1]), v: 2.4, traits: [Array.from({ length: 40 }, (_, i) => [x - .02 + i / 39 * (a.w * t + .04), y - a.h * t - .035 + .002 * Math.sin(i * .7)])] }); scribe({ f: 'centre', k: CRAIE, l: .009, c: hex(CRAIES[1][1]), v: 2.0, traits: place(b, (CW - b.w * .07) / 2, y - .36, .07) }); }, 2600);
  }
  window.jeu = { E, V, R, O, tab, volet, aller, choisir, scribe, finirScribe, sonder, ouvrir, rendu, sc, cam, L, lum, ajuster, photo, image, lampes, ambiance, get job() { return job; } };
  requestAnimationFrame(image);
}
const panne = m => { const c = $('#chargement'); c.classList.add('erreur'); $('#pct').textContent = m; };
const go = d => lancer(d && Object.keys(d).length ? d : null).catch(e => { console.error(e); panne('La salle n’a pas pu s’ouvrir (' + e.message + '). Recharge la page.'); });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
