// Objets que l'on prend en main : craies, brosse feutre, éponge, règle et compas de tableau ; poussière qui tombe.
import * as THREE from 'three';
import { patcher, AUGET } from './salle.js';

export const CRAIES = [['Blanc', '#f6f4ea'], ['Jaune', '#fbdc4a'], ['Ocre', '#e2a63c'], ['Orange', '#fb9440'], ['Saumon', '#fba585'], ['Rouge', '#ee4f45'], ['Rose', '#fb9cc4'], ['Magenta', '#e55aa8'], ['Violet', '#a883ec'], ['Bleu', '#4d8ff2'], ['Bleu ciel', '#86cdfb'], ['Turquoise', '#58dccd'], ['Vert', '#4fc865'], ['Vert pomme', '#b4e25a'], ['Marron', '#b57c50'], ['Gris', '#b3b8b8']];
const INV = new THREE.MeshBasicMaterial();
const mat = o => patcher(new THREE.MeshStandardMaterial(o));

function geoCraie() { // tronc légèrement conique, arêtes émoussées ; la pointe est à l'origine, le corps vers +Y
  const p = [[0, 0], [.0030, .0002], [.0043, .0012], [.0049, .0032], [.0055, .080], [.0051, .0828], [.0035, .0838], [0, .0839]].map(a => new THREE.Vector2(...a));
  const g = new THREE.LatheGeometry(p, 22), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const n = 1 + .02 * Math.sin(i * 12.9) * (v.getY(i) > .002 ? 1 : 0); v.setX(i, v.getX(i) * n); v.setZ(i, v.getZ(i) * n); } g.computeVertexNormals(); return g;
}
const arrondi = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2); s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r * .6, bevelEnabled: true, bevelSize: r * .6, bevelThickness: r * .6, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, r * .6); return g; };

export function creer(R) {
  const O = { zones: [] }, g = geoCraie(), sc = R.sc, T = R.T;
  const rel = { normalMap: T.platre_n, normalScale: new THREE.Vector2(.5, .5) };
  O.mCraies = CRAIES.map(([, c]) => mat({ color: c, roughness: .93, ...rel }));
  // --- craies posées dans l'auget
  const alea = i => { const x = Math.sin(i * 91.7) * 4375.5; return x - Math.floor(x); };
  O.posees = CRAIES.map(([nom], i) => {
    const m = new THREE.Mesh(g, O.mCraies[i]), l = .72 + alea(i) * .28; m.scale.set(1, l, 1); const p = new THREE.Vector3(-1.11 + i * .1005 + (alea(i + 40) - .5) * .01, AUGET.y + .0112, AUGET.z + (alea(i + 9) - .5) * .02);
    m.rotation.set(Math.PI / 2 + .0, 0, Math.PI / 2 + (alea(i + 77) - .5) * .30, 'ZXY'); m.rotation.set(0, 0, 0); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, (alea(i + 77) - .5) * .5).normalize()); m.position.copy(p); m.userData = { p, l, h: 0 }; sc.add(m);
    zone(O, 'craie', nom, [.098, .06, .075], [p.x + .04, p.y + .012, p.z], { i }); return m;
  });
  // miettes et poudre dans l'auget
  { const n = 46, im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.0028, 0), mat({ roughness: .95 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const s = .35 + alea(i + 200) * 1.1; M.compose(new THREE.Vector3(-1.12 + alea(i + 300) * 2.2, AUGET.y + .001 * s, AUGET.z + (alea(i + 400) - .5) * .05), q.setFromEuler(new THREE.Euler(alea(i) * 6, alea(i + 5) * 6, 0)), new THREE.Vector3(s, s * .7, s)); im.setMatrixAt(i, M); im.setColorAt(i, c.set(CRAIES[alea(i + 500) < .5 ? 0 : (alea(i + 600) * 16) | 0][1])); } sc.add(im); }
  // --- brosse : dos en bois, feutre
  const brosse = () => { const G = new THREE.Group(), b = new THREE.Mesh(arrondi(.145, .050, .020, .006), mat({ map: T.hetre, roughness: .5, color: '#ead6bb' })); b.geometry.attributes.uv.array.forEach((v, i, a) => a[i] = v * 1.4); b.position.z = .026; const f = new THREE.Mesh(arrondi(.142, .047, .026, .004), mat({ color: '#4c5154', roughness: 1, ...rel })); const u = new THREE.Mesh(new THREE.BoxGeometry(.139, .044, .003), mat({ color: '#b9bdb4', roughness: 1 })); u.position.z = .0014; G.add(b, f, u); return G; };   // face feutre en z=0, dos vers +Z
  const eponge = () => { const g = arrondi(.115, .078, .036, .012), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const n = 1 + .035 * Math.sin(v.getX(i) * 210 + v.getY(i) * 170); v.setX(i, v.getX(i) * n); } g.computeVertexNormals(); return new THREE.Mesh(g, mat({ color: '#e9c552', roughness: .95, normalMap: T.platre_n, normalScale: new THREE.Vector2(2.4, 2.4) })); };
  const poser = (o, x, rx) => { o.position.set(x, AUGET.y, AUGET.z); o.rotation.x = rx; sc.add(o); return o; };
  O.brosse = poser(brosse(), .70, -Math.PI / 2); O.eponge = poser(eponge(), .96, -Math.PI / 2);
  zone(O, 'brosse', 'Brosse', [.17, .08, .09], [.70, AUGET.y + .03, AUGET.z]); zone(O, 'eponge', 'Éponge mouillée', [.14, .08, .09], [.96, AUGET.y + .03, AUGET.z]);
  // --- boîte de craies au bout de l'auget
  // --- en main
  O.main = new THREE.Group(); O.main.visible = false; sc.add(O.main); O.mainCraie = new THREE.Mesh(g, O.mCraies[0]); O.mainBrosse = brosse(); O.mainEponge = eponge(); O.main.add(O.mainCraie, O.mainBrosse, O.mainEponge); O.mLibre = mat({ color: '#ffffff', roughness: .93, ...rel });
  // ombre de contact sur le tableau
  O.ombre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: .5 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d = 1.-smoothstep(0.,1.,length(v)); gl_FragColor = vec4(0.,.02,.01,d*d*k); }' })); O.ombre.visible = false; sc.add(O.ombre);
  // --- règle et compas en main
  { const G = O.regle = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(1, .052, .011), mat({ map: T.hetre, roughness: .5, color: '#f2dcb4' })); b.position.set(.5, -.032, .008); G.add(b); G.userData.b = b; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.0016, 1, .0006), mat({ color: '#2a1d10' }), 301), M = new THREE.Matrix4(); for (let i = 0; i <= 300; i++) { const h = i % 10 ? i % 5 ? .007 : .011 : .017; M.makeScale(1, h, 1).setPosition(i * .01, -.0065 - h / 2, .0138); im.setMatrixAt(i, M); } G.add(im); G.userData.im = im; O.longueurRegle = l => { b.scale.x = l + .012; b.position.x = l / 2; im.count = Math.round(l * 100) + 1; }; im.frustumCulled = false; O.longueurRegle(1); G.visible = false; sc.add(G); }
  { const G = O.compas = new THREE.Group(), m = mat({ map: T.hetre, roughness: .5, color: '#f2dcb4' }), mm = mat({ color: '#c9cdcd', metalness: 1, roughness: .3 }); O.bras = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0065, 1, 12), m); G.add(b); return b; }); O.tete = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .05, 18), mm); G.add(O.tete); G.visible = false; sc.add(G); }
  // aperçu (formules à placer, règle, compas)
  O.apercu = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false })); O.apercu.visible = false; O.apercu.frustumCulled = false; sc.add(O.apercu);
  // --- autres zones cliquables
  zone(O, 'inter', 'Interrupteur', [.05, .16, .16], [4.39, 1.15, -1.80]); zone(O, 'regle', 'Règle', [.10, 1.02, .06], [2.60, 1.72, -4.17]); zone(O, 'compas', 'Compas', [.22, .46, .06], [3.52, 2.06, -4.17]); 
  // --- poussière
  { const n = O.nP = 360; O.pP = new Float32Array(n * 3).fill(-9); O.pC = new Float32Array(n * 4); O.pV = new Float32Array(n * 3); O.pI = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(O.pP, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', new THREE.BufferAttribute(O.pC, 4).setUsage(THREE.DynamicDrawUsage)); O.pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: R.uPx, l: { value: 1 } }, vertexShader: 'attribute vec4 c; varying vec4 k; uniform float px; void main(){ k = c; vec4 m = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*m; gl_PointSize = clamp(px*.0022/-m.z, 1., 4.); }', fragmentShader: 'varying vec4 k; uniform float l; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(k.rgb*l, k.a*smoothstep(.5,.2,d)); #include <colorspace_fragment>\n}'.replace(' #include', '\n#include') }); O.poudre = new THREE.Points(g, O.pMat); O.poudre.frustumCulled = false; sc.add(O.poudre); }
  O.semer = (p, n, c, k) => { for (let i = 0; i < k; i++) { const j = O.pI = (O.pI + 1) % O.nP, a = j * 3; O.pP[a] = p.x + (Math.random() - .5) * .006; O.pP[a + 1] = p.y - Math.random() * .004; O.pP[a + 2] = p.z + n.z * .003; O.pV[a] = (Math.random() - .5) * .05 + n.x * .03; O.pV[a + 1] = -Math.random() * .1; O.pV[a + 2] = n.z * (.01 + Math.random() * .05); O.pC.set([c.r, c.g, c.b, .55 + Math.random() * .3], j * 4); } };
  O.tomber = dt => { let v = false; for (let j = 0; j < O.nP; j++) { if (O.pC[j * 4 + 3] <= 0) continue; v = true; const a = j * 3; O.pV[a + 1] = Math.max(-.55, O.pV[a + 1] - 2.4 * dt); for (let k = 0; k < 3; k++) O.pP[a + k] += O.pV[a + k] * dt; O.pC[j * 4 + 3] -= dt * .75; if (O.pP[a + 1] < AUGET.y) O.pC[j * 4 + 3] = 0; } O.poudre.visible = v; if (v) { O.poudre.geometry.attributes.position.needsUpdate = true; O.poudre.geometry.attributes.c.needsUpdate = true; } };
  return O;
}
export function zone(O, type, nom, t, p, x = {}, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(...t), INV); m.position.set(...p); m.userData = { type, nom, ...x }; m.visible = false; m.updateMatrixWorld(); if (parent) parent.add(m); O.zones.push(m); return m; }

