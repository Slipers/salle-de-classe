"""Textures procédurales raccordables : parquet, chêne, hêtre, plâtre, ardoise, grain de craie."""
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def spectral(h, w, beta=2.0, ax=1.0, ay=1.0, lo=0.0, hi=1e9, seed=None):
    """bruit gaussien périodique en 1/f^beta, étiré (ax, ay = facteur de fréquence), moyenne 0, écart-type 1"""
    r = np.random.default_rng(seed if seed is not None else rng.integers(1 << 31))
    f = np.fft.rfft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h * ay; fx = np.fft.rfftfreq(w)[None] * w * ax
    k = np.sqrt(fx * fx + fy * fy); k[0, 0] = 1
    a = k ** (-beta / 2); a[(k < lo) | (k > hi)] = 0; a[0, 0] = 0
    n = np.fft.irfft2(f * a, s=(h, w)); return (n - n.mean()) / n.std()

def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t[..., None]
def col(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def save(name, a, q=90):
    a = np.clip(a, 0, 1); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}', quality=q, method=6)
def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5

def grain(h, w, k, warp, seed, along=0.12):
    """champ de cernes + fibres + pores ; fil du bois suivant x"""
    y = np.arange(h)[:, None] / h
    w1 = spectral(h, w, 3.6, 5.0, 1.0, hi=60, seed=seed) * warp
    w2 = spectral(h, w, 2.4, 9, .8, lo=5, seed=seed + 1) * warp * .10
    ph = (y * k + w1 + w2) % 1.0
    ring = np.where(ph < .72, sm(0, .72, ph) ** 1.6, 1 - sm(.72, 1.0, ph))
    fib = spectral(h, w, 1.1, 14, .35, lo=30, seed=seed + 2)
    fib2 = spectral(h, w, .5, 26, .5, lo=120, seed=seed + 3)
    pores = sm(1.25, 2.3, spectral(h, w, .7, 11, .45, lo=90, seed=seed + 4)) * (1 - ring * .7)
    mott = spectral(h, w, 2.6, 1.5, 1.2, lo=1, hi=30, seed=seed + 5)
    return ring, fib, fib2, pores, mott

def wood(h, w, k, warp, seed, pal, contrast=1.0):
    ring, fib, fib2, pores, mott = grain(h, w, k, warp, seed)
    light, mid, dark, pore = [col(c) for c in pal]
    t = np.clip(.42 + (ring - .45) * .55 * contrast + fib * .085 + fib2 * .045 + mott * .07, 0, 1)
    c = np.where((t < .5)[..., None], mix(light, mid, t * 2), mix(mid, dark, t * 2 - 1))
    c = mix(c, pore, pores * .55)
    hgt = .5 - pores * .5 + fib * .05 - ring * .06
    rough = .52 + pores * .25 - ring * .06 + fib * .02
    return c, hgt, rough

OAK = ['#c99c64', '#ad7d49', '#835730', '#4a2d17']
BEECH = ['#e2bf92', '#d6ad7c', '#c39360', '#9a6c41']

# --- chêne massif (cadre, estrade, porte, bureau) : 1 m x 1 m
c, h, r = wood(1024, 1024, 26, 1.7, 100, OAK, .9)
save('chene.webp', c); save('chene_n.webp', normal(gaussian_filter(h, .6, mode='wrap'), 1.6), 88)
# --- hêtre / stratifié (tables, chaises)
c, h, r = wood(1024, 1024, 15, 1.1, 200, BEECH, .55)
scr = sm(2.2, 3.2, spectral(1024, 1024, .6, 1, 1, lo=60, seed=9)) * .25
save('hetre.webp', mix(c, col('#8a6440'), scr * .4))

# --- parquet : 2,4 m x 2,4 m, lames de 8 cm
N = 2048; M = 2.4; rows = 30; rh = N / rows
src = [wood(1024, 1024, k, wa, 300 + i * 10, OAK, 1.0) for i, (k, wa) in enumerate([(24, 1.6), (18, 2.4), (32, 1.2), (13, 2.9)])]
C = np.zeros((N, N, 3)); H = np.zeros((N, N)); R = np.zeros((N, N))
yy, xx = np.mgrid[0:N, 0:N].astype(float)
for i in range(rows):
    y0, y1 = int(round(i * rh)), int(round((i + 1) * rh))
    cuts = []; x = rng.uniform(0, N * .3); s = x
    while x < s + N - N * .22: cuts.append(x); x += rng.uniform(.26, .5) * N
    cuts.append(s + N)
    for a, b in zip(cuts[:-1], cuts[1:]):
        cs, hs, rs = src[rng.integers(4)]
        xs = np.arange(int(a), int(b)); ys = np.arange(y0, y1)
        ox, oy = rng.integers(1024, size=2); sgn = rng.choice([-1, 1])
        X, Y = np.meshgrid((xs * sgn * 1.0 + ox).astype(int) % 1024, (ys + oy) % 1024)
        tint = rng.normal(1, .075); warm = rng.normal(0, .018)
        pc = np.clip(cs[Y, X] * tint * np.array([1 + warm, 1, 1 - warm * 1.6]), 0, 1)
        dy = np.minimum(ys - y0 + .5, y1 - ys - .5)[:, None]; dx = np.minimum(xs - a + .5, b - xs - .5)[None]
        d = np.minimum(dy, dx)
        gap = 1 - sm(.2, 1.7, d); bev = 1 - sm(1, 6, d)
        pc = pc * (1 - bev[..., None] * .16); pc = mix(pc, col('#20130a'), gap * .74)
        ix = np.ix_(ys, xs % N)
        C[ix] = pc; H[ix] = hs[Y, X] * .35 - gap * 2.2 - bev * .35 + rng.normal(0, .12); R[ix] = rs[Y, X] + gap * .4
wear = spectral(N, N, 2.8, 1, 1, lo=1, hi=60, seed=50); dirt = spectral(N, N, 1.6, 1, 1, lo=4, seed=51)
C *= (1 + wear * .045 + dirt * .02)[..., None]
sc = sm(2.6, 3.6, spectral(N, N, .3, 3, .6, lo=100, seed=52)); C = mix(np.clip(C, 0, 1), col('#d8b98c'), sc * .16)
save('parquet.webp', C, 88)
Hn = gaussian_filter(H, .7, mode='wrap'); save('parquet_n.webp', normal(Hn, .55), 86)
save('parquet_r.webp', np.clip(.46 + (R - .52) * .9 + wear * .055 + dirt * .03, 0, 1), 80)

# --- plâtre peint : relief seul + variation de teinte neutre
p = spectral(1024, 1024, 1.5, 1, 1, lo=10, hi=330, seed=60) * .5 + spectral(1024, 1024, 2.6, 1, 1, lo=2, hi=60, seed=61) * .5
save('platre_n.webp', normal(p, .16), 85)

# --- ardoise du tableau : R = grain moyen (dents), G = grain fin, B = traînées / vieux voile de craie
S = 1024
def rank(a): o = a.ravel().argsort().argsort().reshape(a.shape); return o / o.size
g1 = rank(spectral(S, S, .9, 1, 1, lo=45, hi=300, seed=70))
g2 = rank(spectral(S, S, .35, 1, 1, lo=120, seed=71))
g3 = rank(spectral(S, S, 2.4, .5, 1.6, lo=1, hi=200, seed=72) + .35 * spectral(S, S, .8, 3, .4, lo=30, seed=73))
Image.fromarray((np.dstack([g1, g2, g3]) * 255).astype(np.uint8)).save(f'{OUT}/ardoise.png', optimize=True)
