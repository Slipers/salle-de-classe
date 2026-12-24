"""Assemble les fichiers du jeu dans assets/ : textures, lightmaps encodées, géométrie, police, paysage."""
import sys, json, re, os, gzip, base64, numpy as np
from PIL import Image
S, DST, NPM = sys.argv[1], sys.argv[2], sys.argv[3]; cuit = sys.argv[4] if len(sys.argv) > 4 else 'cuit'; T = f'{S}/tex'; os.makedirs(DST, exist_ok=True)
for n in ('chene', 'chene_n', 'hetre', 'parquet', 'parquet_n', 'platre_n', 'globe'): Image.open(f'{T}/{n}.webp').save(f'{DST}/{n}.webp', quality=86, method=6)
Image.open(f'{T}/parquet_r.webp').convert('L').resize((1024, 1024), Image.LANCZOS).save(f'{DST}/parquet_r.webp', quality=80)
Image.open(f'{T}/affiches.png').convert('RGB').save(f'{DST}/affiches.webp', quality=88, method=6)
Image.open(f'{T}/ardoise.png').convert('RGB').save(f'{DST}/ardoise.webp', quality=88, method=6)
# paysage : azimuts utiles depuis les fenêtres (le soleil est au centre à u=0.6, soit 35° à droite de l'axe des fenêtres)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from paysage import paysage; from lissage import ilots, lisser as lisser_lm
paysage(f'{S}/pano/spruit4k.jpg', f'{DST}/paysage.webp')
def enc(a, m): return (np.sqrt(np.clip(a/m, 0, 1))*255+.5).astype(np.uint8)
meta = json.load(open(f'{S}/{cuit}/salle.json')); buf = bytearray(open(f'{S}/{cuit}/salle.bin', 'rb').read()); lm = {}
for g in ('murs', 'mobilier'):
    B = ilots(meta, bytes(buf), g, 2048 if cuit == 'cuit' else 1024)
    d = lambda j: lisser_lm(np.load(f'{S}/{cuit}/{g}_{j}.npy').astype('f4'), B)[0][::-1]
    print(g, len(B), 'îlots')
    for nom, a in (('jour', d('ciel')+d('soleil')), ('lampes', d('lampes'))):
        plein = a.sum(2) > 1e-6; m = min(3.2, float(np.percentile(a[plein], 99.7))); lm[f'{g}_{nom}'] = m
        e = enc(a, m); rng = np.random.default_rng(1); e = np.clip(np.sqrt(np.clip(a/m, 0, 1))*255+rng.random(a.shape[:2])[..., None], 0, 255).astype(np.uint8)
        Image.fromarray(e).save(f'{DST}/lumiere_{g}_{nom}_.webp'.replace('_.', '.'), quality=97, method=6); print(g, nom, 'max', round(m, 2), 'moy', a[plein].mean())
F = np.load(f'{S}/{cuit}/faces.npz')
from scipy.ndimage import gaussian_filter
faces = {}
def lisser(x):   # luminance un peu floue, teinte très floue : sans taches de couleur
    l = x@np.array([.2126, .7152, .0722]); f = lambda q, r: gaussian_filter(q, (r, r)+(0,)*(q.ndim-2), mode='nearest'); l1 = f(l, 1.6); return f(x, 7)/np.maximum(f(l, 7), 1e-6)[..., None]*l1[..., None]
for f, cote in (('gi', 'g'), ('go', 'g'), ('di', 'd'), ('do', 'd'), ('centre', 'gd')):
    L = []
    for c in cote:
        for i in range(6): L.append([lisser(x) for x in (F[f'ciel_{f}_{c}{i}']+F[f'soleil_{f}_{c}{i}'], F[f'lampes_{f}_{c}{i}'])])
    A = np.array(L); n, _, h, w, _ = A.shape; ent = {}
    for k, nom in enumerate(('jour', 'lampes')):
        m = float(A[:, k].max()); e = enc(A[:, k], m); e = np.concatenate([e, np.full(e.shape[:3]+(1,), 255, np.uint8)], 3)
        while len(buf) % 4: buf += b'\0'
        ent[nom] = dict(o=len(buf), max=m); buf += e.tobytes()
    faces[f] = dict(w=w, h=h, n=n, **ent); print(f, 'jour à plat', A[0, 0].mean(), 'lampes', A[0, 1].mean())
meta['faces'] = faces; meta['lm'] = lm
open(f'{DST}/geometrie.txt', 'wb').write(base64.b64encode(gzip.compress(bytes(buf), 9, mtime=0)));   # du texte : lisible partout, même sur un lien public
json.dump(meta, open(f'{DST}/salle.json', 'w'), separators=(',', ':'))
# écriture cursive (Hershey Script, un seul trait)
f = open(f'{NPM}/node_modules/hersheytext/svg_fonts/HersheyScript1.svg', encoding='utf8').read(); G = {}
import html
for g in re.findall(r'<glyph\s[^>]*?/>', f, re.S):
    u = re.search(r'unicode="([^"]*)"', g); a = re.search(r'horiz-adv-x="([\d.]+)"', g); d = re.search(r'\sd="([^"]*)"', g)
    if not u: continue
    strokes = []
    if d:
        for m in re.finditer(r'([ML])\s*(-?[\d.]+)[ ,]+(-?[\d.]+)', d[1]):
            p = [round(float(m[2])/10), round(float(m[3])/10)]
            if m[1] == 'M': strokes.append([p])
            else: strokes[-1].append(p)
    G[html.unescape(u[1])] = [round(float(a[1])/10) if a else 38, [sum(s, []) for s in strokes]]
json.dump(G, open(f'{DST}/cursive.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(G), 'glyphes', G['a'])
