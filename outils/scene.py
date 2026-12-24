import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *
W, D, H = 4.4, 4.2, 3.3           # demi-largeur, demi-profondeur, hauteur
# tableau triptyque : panneau central, volets, hauteur utile, centre, profilé alu
CW, WW, BH, BZ, FP = 2.4, 1.16, 1.5, 1.71, .022
YF = D-.040; HX, HY = CW/2+FP, YF-.013   # plan d'écriture central ; axe des charnières
ALU, NOIR = '#d3d6d6', '#141617'
CREME, SOUB, BLANC = '#eadfc6', '#8d9a86', '#ece7da'
STEEL = '#33504c'
WIN = [(1.15, 3.05), (-1.25, .65), (-3.65, -1.75)]; WZ = (.95, 2.95); WX = -W-.26

def murs():
    group('murs')
    quad([(-W, -D, 0), (W, -D, 0), (W, D, 0), (-W, D, 0)], 'parquet', scale=1/2.4)
    quad([(-W, -D, H), (W, -D, H), (W, D, H), (-W, D, H)], 'plafond', BLANC, flip=True)
    R = .9
    def pan(a, b, z0, z1, m, c): quad([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], m, c)
    for a, b in [((-W, D), (W, D)), ((W, D), (W, -D)), ((W, -D), (-W, -D))]:
        pan(a, b, 0, R, 'mur_bas', SOUB); pan(a, b, R, H, 'mur_haut', CREME)
    # mur des fenêtres
    pan((-W, -D), (-W, D), 0, R, 'mur_bas', SOUB); pan((-W, -D), (-W, D), WZ[1], H, 'mur_haut', CREME)
    pan((-W, -D), (-W, D), R, WZ[0], 'mur_haut', CREME)
    ys = [-D]+[y for w in WIN[::-1] for y in w]+[D]
    for a, b in zip(ys[::2], ys[1::2]): pan((-W, a), (-W, b), *WZ, 'mur_haut', CREME)
    for a, b in WIN:
        z0, z1 = WZ
        quad([(-W, a, z0), (-W, a, z1), (WX, a, z1), (WX, a, z0)], 'mur_haut', CREME, flip=False)
        quad([(-W, b, z0), (WX, b, z0), (WX, b, z1), (-W, b, z1)], 'mur_haut', CREME)
        quad([(-W, a, z1), (-W, b, z1), (WX, b, z1), (WX, a, z1)], 'mur_haut', CREME)
        box((.36, b-a+.1, .035), (-W-.09, (a+b)/2, z0+.005), 'peinture', BLANC, .008, 2)
        # menuiserie : dormant, deux vantaux, petits bois
        f = lambda s, y, z: box(s, (WX+.02, y, z), 'peinture', '#f2eee4', .006)
        w = b-a; cy = (a+b)/2
        f((.07, .06, z1-z0), a+.03, (z0+z1)/2); f((.07, .06, z1-z0), b-.03, (z0+z1)/2); f((.07, w, .06), cy, z1-.03); f((.07, w, .07), cy, z0+.05)
        f((.075, .10, z1-z0), cy, (z0+z1)/2)
        for s in (-1, 1):
            yc = cy+s*(w/4+.005)
            for k in (1, 2): f((.045, w/2-.1, .03), yc, z0+(z1-z0)*k/3+.01)
            f((.055, .05, z1-z0-.1), cy+s*(w/2-.08), (z0+z1)/2)
        box((.03, .02, .13), (WX+.075, cy, z0+.95), 'metal', '#8d7a4a', .004); box((.02, .02, .10), (WX+.10, cy, z0+.9), 'metal', '#8d7a4a', .004)
    # plinthes, cimaise, corniche
    for (a, b, side) in [((-W, D), (W, D), 'y+'), ((W, -D), (W, 1.95), 'x+'), ((W, 3.2), (W, D), 'x+'), ((-W, -D), (W, -D), 'y-'), ((-W, -D), (-W, D), 'x-')]:
        ln = abs(b[0]-a[0])+abs(b[1]-a[1]); hz = side[0] == 'y'; s = 1 if side[1] == '+' else -1
        for z, h, t in [(.055, .11, .018), (.9, .045, .022)]:
            c = ((a[0]+b[0])/2, D*s-s*t/2, z) if hz else (W*s-s*t/2, (a[1]+b[1])/2, z)
            box((ln, t, h) if hz else (t, ln, h), c, 'chene', None, .005)
    for s in (-1, 1):
        box((2*W, .07, .07), (0, s*(D-.035), H-.035), 'peinture', BLANC, .03, 3); box((.07, 2*D, .07), (s*(W-.035), 0, H-.035), 'peinture', BLANC, .03, 3)
    # estrade
    y0, y1 = 2.72, D-.02
    n = 11; pw = (y1-y0)/n
    for i in range(n):
        cut = rnd.uniform(-1.2, 1.2)
        for a, b in ((-3.15, cut), (cut, 3.15)): box((b-a-.002, pw-.002, .024), ((a+b)/2, y0+pw*(i+.5), .148), 'chene', None, .002, noise=0)
    box((6.3, .022, .137), (0, y0+.013, .0685), 'chene', None, .003); [box((.022, y1-y0, .137), (s*3.138, (y0+y1)/2, .0685), 'chene', None, .003) for s in (-1, 1)]
    box((6.34, .035, .03), (0, y0-.004, .147), 'chene', None, .010, 3)
    # panneau central : caisson, cadre alu, réglette porte-cartes, auget
    x, z = CW/2, BH/2
    box((CW+2*FP, .030, BH+2*FP), (0, D-.0165, BZ), 'peinture', '#9aa09f', .002)
    for s in (-1, 1): box((FP, .046, BH+2*FP), (s*(x+FP/2), D-.0235, BZ), 'alu', ALU, .003, 2)
    box((CW, .046, FP), (0, D-.0235, BZ-z-FP/2), 'alu', ALU, .003, 2)
    box((CW, .046, .052), (0, D-.0235, BZ+z+.026), 'alu', ALU, .004, 2); box((CW, .006, .012), (0, D-.048, BZ+z+.046), 'alu', ALU, .002); box((CW, .005, .008), (0, D-.048, BZ+z+.010), 'alu', ALU, .002)
    for xx in (-.62, .30):   # crochets porte-cartes
        box((.05, .012, .03), (xx, D-.054, BZ+z+.030), 'peinture', '#c9cdcd', .003); tube([(xx-.018, D-.058, BZ+z+.03), (xx-.018, D-.085, BZ+z+.022), (xx-.018, D-.092, BZ+z+.040)], .004, 'metal', '#b9bdbd', 8, fillet=.01)
    sheet(lambda u, v: ((.98+(.012+.040*v)*math.sin((u-.5)*1.7)), D-.051, BZ+z+.052-(.012+.040*v)*math.cos((u-.5)*1.7)), 8, 2, .004, 'peinture', NOIR)
    for xx in (-1.05, -.35, .35, 1.05): lathe([(0, 0), (.005, 0), (.004, .003), (0, .004)], (xx, D-.0465, BZ+z+.030), 'metal', '#9da2a2', 10, rot=(math.pi/2, 0, 0))
    tz = .885   # dessus de l'auget
    box((CW+.05, .010, .060), (0, D-.041, tz+.030), 'alu', ALU, .002); box((CW+.05, .095, .006), (0, D-.0925, tz-.003), 'alu', ALU, .002); box((CW+.05, .007, .024), (0, D-.1375, tz+.008), 'alu', ALU, .003, 2)
    box((CW+.05, .040, .010), (0, D-.115, tz-.010), 'alu', ALU, .002); box((CW+.05, .005, .004), (0, D-.080, tz+.001), 'alu', ALU, .001)
    for s in (-1, 1): box((.020, .108, .036), (s*(CW/2+.033), D-.092, tz+.004), 'peinture', NOIR, .005, 2)
    for xx in (-1.1, -.37, .37, 1.1): lathe([(0, 0), (.005, 0), (.004, .003), (0, .004)], (xx, D-.046, tz+.044), 'metal', '#9da2a2', 10, rot=(math.pi/2, 0, 0))
    # demi-charnières fixes
    for s in (-1, 1):
        for zz in (BZ+z-.06, BZ-z+.06): tube([(s*HX, HY, zz-.052), (s*HX, HY, zz-.018)], .0065, 'alu', ALU, 10); tube([(s*HX, HY, zz+.018), (s*HX, HY, zz+.052)], .0065, 'alu', ALU, 10); box((.020, .004, .10), (s*(HX-.012), D-.0485, zz), 'alu', ALU, .001)
    # rampe lumineuse au-dessus du tableau
    for s in (-1, 1): tube([(s*1.2, D, 2.92), (s*1.2, D-.52, 2.92), (s*1.2, D-.60, 2.86)], .011, 'peinture', '#d8d6cf', fillet=.05)
    box((2.9, .13, .05), (0, D-.62, 2.84), 'peinture', '#d8d6cf', .015, 2, rot=(math.radians(-28), 0, 0)); box((2.82, .09, .012), (0, D-.606, 2.814), 'lampe', None, .003, rot=(math.radians(-28), 0, 0))
    # luminaires suspendus
    for lx in (-1.55, 1.55):
        for ly in (1.2, -.9, -3.0):
            box((.16, 1.5, .055), (lx, ly, 2.86), 'peinture', '#dcdad2', .016, 2); box((.13, 1.44, .012), (lx, ly, 2.829), 'lampe', None, .003)
            for s in (-1, 1): tube([(lx, ly+s*.55, 2.88), (lx, ly+s*.55, H)], .003, 'metal', '#888888', sides=5)
            box((.1, .1, .03), (lx, ly, H-.015), 'peinture', BLANC, .008)
    # porte
    dy0, dy1 = 2.05, 3.10; dc = (dy0+dy1)/2
    for yy in (dy0-.02, dy1+.02): box((.06, .09, 2.16), (W-.03, yy, 1.08), 'chene', None, .008, 2)
    box((.06, dy1-dy0+.13, .09), (W-.03, dc, 2.18), 'chene', None, .008, 2)
    box((.03, dy1-dy0-.05, 2.12), (W-.018, dc, 1.065), 'chene', None, .003)
    for z0, z1 in ((.18, .92), (1.06, 1.98)):
        for s in (-1, 1): box((.014, .045, z1-z0), (W-.038, dc+s*.36, (z0+z1)/2), 'chene', None, .005); 
        for z in (z0, z1): box((.014, .765, .045), (W-.038, dc, z), 'chene', None, .005)
    box((.012, .045, .20), (W-.040, dy0+.09, 1.03), 'metal', '#b9b4a6', .004); tube([(W-.04, dy0+.09, 1.07), (W-.095, dy0+.09, 1.07), (W-.095, dy0+.21, 1.07)], .009, 'metal', '#b9b4a6', fillet=.02)
    # interrupteur, prises, goulotte
    box((.012, .085, .085), (W-.006, 1.80, 1.15), 'peinture', '#f4f2ea', .006, 2)
    for yy in (.4, -2.4): box((.012, .085, .085), (W-.006, yy, .28), 'peinture', '#f4f2ea', .006, 2)
    box((.012, .02, H-1.2), (W-.006, 1.80, (H+1.2)/2), 'peinture', '#f0ecdf', .003)
    # affiches (coordonnées dans l'atlas 2048, origine en haut à gauche)
    def aff(px, py, pw_, ph_, w, c, wall, rot=0, th=.004):
        h = w*ph_/pw_; u0, u1, v1, v0 = px/2048, (px+pw_)/2048, 1-py/2048, 1-(py+ph_)/2048
        rz = {'n': 0, 'e': -math.pi/2, 's': math.pi, 'w': math.pi/2}[wall]
        with at(c, rz=rz):
            with at(ry=rot):
                quad([(-w/2, -th, -h/2), (w/2, -th, -h/2), (w/2, -th, h/2), (-w/2, -th, h/2)], 'affiches', None, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
        return h
    def cadre(w, h, c, wall, col=None):
        rz = {'n': 0, 'e': -math.pi/2, 's': math.pi}[wall]
        with at(c, rz=rz):
            for s in (-1, 1): box((w+.05, .024, .025), (0, -.012, s*(h/2+.0125)), 'chene' if not col else 'peinture', col, .004); box((.025, .024, h), (s*(w/2+.0125), -.012, 0), 'chene' if not col else 'peinture', col, .004)
    h = aff(0, 1152, 640, 896, .66, (-2.88, D-.004, 1.80), 'n'); cadre(.66, h, (-2.88, D, 1.80), 'n', '#22282a')
    h = aff(640, 1152, 640, 896, .66, (-3.78, D-.004, 1.80), 'n'); cadre(.66, h, (-3.78, D, 1.80), 'n', '#22282a')
    h = aff(0, 0, 2048, 1152, 1.75, (W-.006, .35, 1.92), 'e')
    for s in (-1, 1): tube([(W-.012, .35-.92, 1.92+s*h/2), (W-.012, .35+.92, 1.92+s*h/2)], .013, 'chene')
    # planisphère au fond
    with at((1.15, -D+.006, 2.30), rz=math.pi):
        w, h = 1.9, .95; quad([(-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2)], 'globe', None, [(0, 0), (1, 0), (1, 1), (0, 1)])
        for q in (-1, 1): tube([(-w/2-.03, -.006, q*h/2), (w/2+.03, -.006, q*h/2)], .013, 'chene')
    # liège
    lc = (W, -2.45, 1.72); box((.014, 1.5, .95), (W-.007, -2.45, 1.72), 'mur_bas', '#a9743f', 0); cadre(1.5, .95, (W, -2.45, 1.72), 'e')
    aff(1280, 1664, 384, 384, .36, (W-.016, -2.08, 1.86), 'e', .03); aff(1664, 1664, 272, 384, .23, (W-.016, -2.52, 1.82), 'e', -.05); aff(1792, 1152, 256, 512, .17, (W-.016, -2.88, 1.80), 'e', .06)
    aff(1664, 1664, 272, 384, .2, (W-.016, -2.80, 1.46), 'e', .09)
    for yy, z in ((-2.08, 2.02), (-2.52, 1.96), (-2.88, 1.95), (-2.80, 1.58)): lathe([(0, .012), (.007, .010), (.007, .004), (.004, 0)], (W-.018, yy, z), 'peinture', rnd.choice(['#c03a2b', '#2a6fb0', '#e0a91c']), 10, rot=(0, -math.pi/2, 0))
    # horloge (cadran ; les aiguilles sont animées dans le jeu)
    c = (3.30, D, 2.62); r = .19
    lathe([(0, 0), (r+.018, 0), (r+.018, .038), (r+.008, .046), (r, .040), (r-.002, .016), (0, .016)], c, 'peinture', '#23282a', 40, rot=(math.pi/2, 0, 0))
    bm_pts = [(c[0]+math.cos(a)*r, D-.018, c[2]+math.sin(a)*r) for a in [2*math.pi*k/40 for k in range(40)]]
    quad(bm_pts, 'affiches', None, [((1280+256+(p[0]-c[0])/r*250)/2048, 1-(1152+256-(p[2]-c[2])/r*250)/2048) for p in bm_pts])
    # instruments de tableau suspendus : règle, équerre, rapporteur, compas
    JAUNE = '#d9a640'
    box((.055, .012, 1.0), (2.60, D-.02, 1.72), 'hetre', None, .003); [box((.012 if k % 5 else .024, .001, .0022), (2.579 if k % 5 else 2.585, D-.0268, 1.24+k*.02), 'peinture', '#2a2016', 0) for k in range(49)]
    ex, ez, L = 2.79, 1.36, .56
    lv = [0]
    def bar(a, b, w=.045):
        lv[0] += 1; dy = D-.02-(lv[0] % 3)*.0022
        a, b = V((a[0], 0, a[1])), V((b[0], 0, b[1])); d = b-a; box((d.length+w*.6, .012, w), (((a+b)/2).x, dy, ((a+b)/2).z), 'hetre', None, .003, rot=(0, -math.atan2(d.z, d.x), 0))
    bar((ex, ez), (ex+L*.62, ez)); bar((ex, ez), (ex, ez+L)); bar((ex, ez+L), (ex+L*.62, ez))
    pc = (3.60, 1.42)
    for k in range(12):
        a, b = math.pi*k/12, math.pi*(k+1)/12; bar((pc[0]+.25*math.cos(a), pc[1]+.25*math.sin(a)), (pc[0]+.25*math.cos(b), pc[1]+.25*math.sin(b)), .04)
    bar((pc[0]-.25, pc[1]), (pc[0]+.25, pc[1]))
    cx, cz = 3.52, 2.24
    for s in (-1, 1): bar((cx, cz), (cx+s*.075, cz-.40), .028)
    lathe([(0, 0), (.022, 0), (.022, .03), (0, .03)], (cx, D-.005, cz+.005), 'metal', '#a9a498', 14, rot=(math.pi/2, 0, 0))
    for p in ((2.60, 2.19), (ex, ez+L-.03), (pc[0], pc[1]+.215), (cx, cz+.03)): lathe([(0, 0), (.005, 0), (.005, .035), (.008, .038), (0, .042)], (p[0], D, p[1]), 'metal', '#a9a498', 8, rot=(math.pi/2, 0, 0))

def radiateur(yc):
    n, sp = 15, .062
    for i in range(n):
        y = yc+(i-(n-1)/2)*sp
        for dx in (-.045, .045): box((.05, .046, .60), (-W+.13+dx, y, .43), 'peinture', '#e6dfce', .02, 2)
        box((.13, .05, .07), (-W+.13, y, .72), 'peinture', '#e6dfce', .022, 2); box((.13, .05, .07), (-W+.13, y, .15), 'peinture', '#e6dfce', .022, 2)
    for s in (-1, 1): box((.11, .035, .13), (-W+.13, yc+s*(n-1)/2*sp, .065), 'peinture', '#e6dfce', .01)
    tube([(-W+.13, yc+n/2*sp, .15), (-W+.13, yc+n/2*sp+.13, .15), (-W+.13, yc+n/2*sp+.13, 0)], .013, 'peinture', '#e6dfce', fillet=.03)
    lathe([(0, 0), (.02, 0), (.022, .05), (.012, .06), (0, .06)], (-W+.13, yc+n/2*sp+.02, .72), 'peinture', '#f4f2ea', 12, rot=(-math.pi/2, 0, 0))

COUV = ['#7a2b26', '#1f4e6b', '#2f5d43', '#b98a2f', '#5a3a5c', '#26323a', '#a4552d', '#6f7f86', '#8c1f3b', '#355f7a', '#d5c9a8', '#4c6b3c']
def livre(w, d, t, loc, rz, col=None):
    with at(loc, rz=rz):
        c = col or rnd.choice(COUV); box((w-.006, d-.008, t-.006), (.002, 0, t/2), 'peinture', '#e9e1cb', 0)
        for z in (.0015, t-.0015): box((w, d, .003), (0, 0, z), 'peinture', c, .001)
        box((.004, d, t), (-w/2+.002, 0, t/2), 'peinture', c, .0015)
def feuilles(loc, rz, n=1):
    for k in range(n):
        with at((loc[0]+rnd.uniform(-.006, .006), loc[1]+rnd.uniform(-.006, .006), loc[2]+k*.0012), rz=rz+rnd.uniform(-.05, .05)): box((.21, .297, .001), (0, 0, .0006), 'peinture', '#f6f3ea', 0, skip='-z')
def crayon(loc, rz, c):
    with at(loc, rz=rz): tube([(-.085, 0, .0036), (.072, 0, .0036)], .0036, 'peinture', c, 6); tube([(.072, 0, .0036), (.092, 0, .0036)], lambda t: .0036*(1-t)+.0006, 'peinture', '#d9b98a', 6)
def cahier(loc, rz):
    with at(loc, rz=rz):
        if rnd.random() < .5: box((.17, .22, .006), (0, 0, .003), 'peinture', rnd.choice(COUV), .001)
        else:
            for s in (-1, 1): sheet(lambda u, v: (s*u*.172, (v-.5)*.22, .006+.010*math.sin(min(1, u*2.2)*math.pi)*.8*(1-u*.4)), 6, 1, .002, 'peinture', '#f7f4ea')
def trousse(loc, rz):
    c = rnd.choice(COUV)
    with at(loc, rz=rz): tube([(-.10, 0, .028), (-.092, 0, .028), (.092, 0, .028), (.10, 0, .028)], lambda t: .028 if .05 < t < .95 else .021, 'peinture', c, 14); tube([(-.09, 0, .0565), (.09, 0, .0565)], .0022, 'metal', '#c8c4b8', 5)

def table(x, y, rz):
    with at((x, y, 0), rz=rz):
        L, P, HT = 1.30, .52, .75
        box((L, P, .024), (0, 0, HT-.012), 'hetre', None, .006, 2, grain='x')
        for s in (-1, 1):
            X = s*(L/2-.07)
            tube([(X, -P/2+.05, .012), (X, -P/2+.05, HT-.045), (X, P/2-.05, HT-.045), (X, P/2-.05, .012)], .0155, 'peinture', STEEL, 10, fillet=.045)
            tube([(X, -P/2+.05, .16), (X, P/2-.05, .16)], .0115, 'peinture', STEEL, 8, caps=False)
            for q in (-1, 1): lathe([(0, 0), (.019, 0), (.019, .03), (.016, .034), (0, .034)], (X, q*(P/2-.05), 0), 'peinture', '#1c1f20', 12)
        for q in (-1, 1): tube([(-L/2+.07, q*(P/2-.05), HT-.045), (L/2-.07, q*(P/2-.05), HT-.045)], .0125, 'peinture', STEEL, 8, caps=False)
        tube([(-L/2+.07, P/2-.05, .16), (L/2-.07, P/2-.05, .16)], .0115, 'peinture', STEEL, 8, caps=False)
        for s in (-1, 1):   # casiers en tôle
            box((.46, P-.14, .003), (s*.30, .01, HT-.135), 'peinture', STEEL, 0)
            for q in (-1, 1): box((.003, P-.14, .11), (s*.30+q*.23, .01, HT-.081), 'peinture', STEEL, 0)
            box((.46, .003, .11), (s*.30, P/2-.06, HT-.081), 'peinture', STEEL, 0)
        z = HT+.0005
        for s in (-1, 1):
            r = rnd.random(); cx = s*.31
            if r < .62: cahier((cx+rnd.uniform(-.05, .05), rnd.uniform(-.07, .02), z), rnd.uniform(-.25, .25))
            if r < .35: trousse((cx+rnd.uniform(-.08, .08), .19, z), rnd.uniform(-.3, .3))
            if .2 < r < .75: crayon((cx+.17, rnd.uniform(-.1, .1), z), rnd.uniform(.9, 2.2), rnd.choice(['#d9a021', '#b3261e', '#23577a', '#2b2b2b']))
            if r > .7: feuilles((cx, rnd.uniform(-.06, .02), z), rnd.uniform(-.2, .2), 2)
            if r > .86: livre(.17, .24, .026, (cx-.12, .10, z), rnd.uniform(-.3, .3))
def chaise(x, y, rz, s=1.0):
    with at((x, y, 0), rz=rz):   # l'élève regarde vers +y
        for q in (-1, 1):
            X = q*.185
            tube([(X, .19, .012), (X*.96, .165, .435), (X*.96, -.17, .425), (X*.98, -.235, .60), (X*.98, -.275, .80)], .011, 'peinture', STEEL, 8, fillet=.05)
            tube([(X*.96, -.02, .425), (X*1.02, -.215, .012)], .011, 'peinture', STEEL, 8)
            for p in ((X, .19), (X*1.02, -.215)): lathe([(0, 0), (.015, 0), (.014, .028), (0, .028)], (p[0], p[1], 0), 'peinture', '#1c1f20', 10)
        tube([(-.178, .14, .425), (.178, .14, .425)], .009, 'peinture', STEEL, 8, caps=False); tube([(-.19, -.13, .17), (.19, -.13, .17)], .008, 'peinture', STEEL, 6, caps=False)
        def seat(u, v):
            a, b = u*2-1, v*2-1; k = 1-.10*max(0, abs(b)-.6)*abs(a)**4*2.5
            return (a*.2*k*(1-.06*(b < 0)*-b), b*.195+.0, .448-.014*(1-a*a)*(1-b*b*.5)-(.028*max(0, b-.55)**2*8))
        sheet(seat, 10, 10, .009, 'hetre', grain='y', noise=0)
        def dos(u, v):
            a, b = u*2-1, v*2-1; k = 1-.05*abs(b)**4
            return (a*.205*k, -.262-.030*(1-a*a)-b*.022, .70+b*.095*(1-.08*abs(a)**4))
        sheet(dos, 10, 6, .009, 'hetre', grain='x')

def globe(loc):
    with at(loc):
        lathe([(0, 0), (.085, 0), (.085, .012), (.03, .022), (.012, .035), (.010, .075), (0, .075)], (0, 0, 0), 'chene', None, 28)
        t = math.radians(23); r = .135; c = (0, 0, .235)
        n = 14; prof = [(r*math.sin(math.pi*i/n), -r*math.cos(math.pi*i/n)) for i in range(n+1)]; prof[0] = (0, -r); prof[-1] = (0, r)
        lathe(prof, c, 'globe', None, 32, rot=(0, t, 3.9), uvsphere=True)
        R = r+.014; arc = [(math.sin(a)*R, 0, c[2]+math.cos(a)*R) for a in [t+math.pi*k/16 for k in range(17)]]; tube(arc, .005, 'metal', '#b08d49', 8)
def plante(loc, n=15, hmax=.42):
    with at(loc):
        lathe([(0, 0), (.062, 0), (.085, .125), (.092, .125), (.092, .152), (.080, .152), (.078, .13), (0, .13)], (0, 0, 0), 'peinture', '#a8593a', 26)
        lathe([(0, .132), (.078, .131)], (0, 0, 0), 'peinture', '#2c2018', 20)
        for i in range(n):
            a = i*2.4; r0 = .045*math.sqrt(i/n); h = hmax*rnd.uniform(.55, 1); w = rnd.uniform(.018, .027); lean = rnd.uniform(.02, .16); tw = rnd.uniform(-.6, .6)
            def f(u, v):
                s = (u*2-1)*w*(math.sin(min(1, v*1.15+.25)*math.pi*.5) if v < .7 else abs(math.cos((v-.7)/.3*math.pi/2))**.7+.02); b = a+math.pi/2+tw*v
                return (math.cos(a)*(r0+lean*v*v)+math.cos(b)*s, math.sin(a)*(r0+lean*v*v)+math.sin(b)*s, .128+h*v+abs(u*2-1)*.006)
            sheet(f, 2, 8, .0015, 'feuille', rnd.choice(['#3f6b35', '#4d7a3a', '#35602f', '#5a8543']))

def mobilier():
    group('mobilier')
    for a, b in WIN: radiateur((a+b)/2)
    for col, x in enumerate((-2.55, -.35, 1.85)):
        for row, y in enumerate((.72, -.78, -2.28)):
            rz = rnd.uniform(-.02, .02); xx, yy = x+rnd.uniform(-.03, .03), y+rnd.uniform(-.03, .03); table(xx, yy, rz)
            for s in (-1, 1): chaise(xx+s*.31+rnd.uniform(-.04, .04), yy-.46-rnd.uniform(0, .16), rnd.uniform(-.16, .16))
    # bureau du professeur
    with at((3.05, 1.55, 0), rz=-.06):
        L, P, HT = 1.45, .72, .77
        box((L, P, .032), (0, 0, HT-.016), 'chene', None, .008, 2)
        box((.42, P-.08, HT-.10), (L/2-.25, 0, (HT-.10)/2+.07), 'chene', None, .005); box((L-.12, .02, .42), (0, -P/2+.06, HT-.24), 'chene', None, .003)
        for k in range(3): box((.38, .016, .19), (L/2-.25, P/2-.036, .19+k*.205), 'chene', None, .006); tube([(L/2-.31, P/2-.03, .19+k*.205), (L/2-.31, P/2-.006, .19+k*.205), (L/2-.19, P/2-.006, .19+k*.205), (L/2-.19, P/2-.03, .19+k*.205)], .005, 'metal', '#9d9583', 8, fillet=.012)
        for q in (-1, 1): box((.055, .055, HT-.032), (-L/2+.06, q*(P/2-.06), (HT-.032)/2), 'chene', None, .006)
        globe((.50, -.08, HT)); z = HT
        for i, (t, w) in enumerate([(.034, .19), (.026, .18), (.041, .17), (.022, .16)]): livre(w, w*1.36, t, (-.48+rnd.uniform(-.01, .01), -.05, z), rnd.uniform(-.2, .2)); z += t+.0008
        feuilles((-.12, .05, HT), .12, 5); crayon((.03, .12, HT), 1.1, '#b3261e')
        with at((.22, -.20, HT)):
            lathe([(0, 0), (.036, 0), (.038, .09), (.034, .09), (.032, .008), (0, .008)], (0, 0, 0), 'peinture', '#e9e4d6', 22); tube([(.036, 0, .072), (.062, 0, .068), (.062, 0, .026), (.036, 0, .020)], .005, 'peinture', '#e9e4d6', 8, fillet=.018)
            for k, c in enumerate(['#d9a021', '#23577a', '#b3261e', '#2f6b3b']): tube([(.012*math.cos(k*1.7), .012*math.sin(k*1.7), .01), (.028*math.cos(k*1.7+.4), .028*math.sin(k*1.7+.4), .165-.01*k)], .0036, 'peinture', c, 6)
        # pomme
        with at((.10, .20, HT)): lathe([(0, .012), (.012, .004), (.024, .002), (.034, .018), (.037, .038), (.030, .060), (.016, .068), (.006, .062), (0, .058)], (0, 0, 0), 'peinture', '#a3211c', 22); tube([(0, 0, .058), (.004, 0, .078)], .0016, 'peinture', '#4a3018', 5)
    chaise(2.85, 2.22, math.pi-.25)
    # corbeille
    with at((3.95, .72, 0)):
        lathe([(0, .004), (.115, .004), (.145, .31), (.150, .315), (.147, .322), (.140, .315), (.111, .012), (0, .012)], (0, 0, 0), 'peinture', '#3c4446', 28)
        for k in range(5): lathe([(0, 0), (.028, .012), (.034, .034), (.018, .058), (0, .062)], (rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), .10+k*.025), 'peinture', '#efece2', 6, rot=(rnd.random()*3, rnd.random()*3, 0))
    # bibliothèque du fond
    with at((-1.9, -D+.19, 0)):
        L, Hh, P = 2.6, 2.0, .34
        for x in (-L/2, 0, L/2): box((.026, P, Hh), (x, 0, Hh/2), 'chene', None, .003)
        for k in range(6): box((L, P, .024), (0, 0, .08+k*.376), 'chene', None, .003)
        box((L, .01, Hh), (0, -P/2+.006, Hh/2), 'chene', None, 0); box((L+.06, P+.03, .035), (0, .01, Hh+.01), 'chene', None, .008, 2)
        for k in range(5):
            for c in (-1, 1):
                x = -L/2+.03 if c < 0 else .03; end = x+L/2-.06; z = .092+k*.376; fill = rnd.uniform(.55, .98)
                while x < end-(1-fill)*1.2:
                    t = rnd.uniform(.014, .046); h = rnd.uniform(.19, .29); d = rnd.uniform(.15, .22)
                    if rnd.random() < .06: x += .03; continue
                    lean = 0 if rnd.random() < .93 else -.12
                    box((t, d, h), (x+t/2+(abs(lean)*h/2), P/2-d/2-.03, z+h/2), 'peinture', rnd.choice(COUV), .002, rot=(0, lean, 0), noise=.25); x += t+.0012+(abs(lean)*h)
        plante((-.9, .02, Hh+.028), 13, .34)
        for i, t in enumerate((.04, .03, .05)): livre(.2, .28, t, (.8, 0, Hh+.028+sum((.04, .03, .05)[:i])), rnd.uniform(-.2, .2))
    # patère du fond et armoire basse
    box((1.9, .022, .10), (2.2, -D+.011, 1.62), 'chene', None, .004)
    for k in range(8): tube([(1.36+k*.24, -D+.02, 1.63), (1.36+k*.24, -D+.075, 1.62), (1.36+k*.24, -D+.085, 1.67)], .006, 'metal', '#8f8a7c', 7, fillet=.02)
    plante((-W-.02, .32, .975), 16, .40); plante((-W-.03, 2.72, .975), 12, .30)
    livre(.17, .24, .03, (-W-.02, -2.2, .975), .5); livre(.16, .22, .024, (-W-.02, -2.2, 1.006), .2)

def volets():
    """deux volets en coordonnées locales (origine = axe de charnière, ouverts à plat)"""
    for nom, s in (('voletG', -1), ('voletD', 1)):
        group(nom); z = BH/2; x0 = .006; x1 = x0+2*FP+WW; y0, y1 = .013, .035; ym = (y0+y1)/2
        box((WW+.01, .016, BH+.01), (s*(x0+FP+WW/2), ym, 0), 'peinture', '#1d4a35', 0)
        for xx in (x0+FP/2, x1-FP/2): box((FP, y1-y0+.004, BH+2*FP), (s*xx, ym, 0), 'alu', ALU, .003, 2)
        for q in (-1, 1): box((WW, y1-y0+.004, FP), (s*(x0+FP+WW/2), ym, q*(z+FP/2)), 'alu', ALU, .003, 2)
        for q in (-1, 1):   # coins noirs aimantés
            cx, cz = s*(x1-.028), q*(z+FP-.028)
            box((.066, y1-y0+.012, .066), (s*(x1-.030), ym, q*(z+FP-.030)), 'peinture', NOIR, .010, 3)
            box((.066, y1-y0+.010, .030), (s*(x1-.050), ym, q*(z+FP-.013)), 'peinture', NOIR, .006, 2); box((.030, y1-y0+.010, .066), (s*(x1-.013), ym, q*(z+FP-.050)), 'peinture', NOIR, .006, 2)
            for yy, r in ((y0-.0055, math.pi/2), (y1+.0055, -math.pi/2)): lathe([(0, 0), (.0125, 0), (.0125, .002), (.010, .0035), (0, .0035)], (cx, yy, cz), 'metal', '#cfd3d3', 18, rot=(r, 0, 0))
            zz = q*(z-.06); tube([(0, 0, zz-.0165), (0, 0, zz+.0165)], .0065, 'alu', ALU, 10); box((.022, .004, .10), (s*.017, y0-.003, zz), 'alu', ALU, .001)

FACES = {'centre': ('c', CW), 'gi': ('voletG', WW), 'go': ('voletG', WW), 'di': ('voletD', WW), 'do': ('voletD', WW)}
def faces(piv):
    """surfaces d'écriture ; UV orientés comme vus par l'élève"""
    out = {}
    for n, (par, w) in FACES.items():
        z = BH/2
        if n == 'centre': p = [(-w/2, YF-.0075, BZ-z), (w/2, YF-.0075, BZ-z), (w/2, YF-.0075, BZ+z), (-w/2, YF-.0075, BZ+z)]
        else:
            s = -1 if n[0] == 'g' else 1; a, b = s*(.006+FP), s*(.006+FP+WW); xl, xr = min(a, b), max(a, b)
            if n[1] == 'i': p = [(xl, .0145, -z), (xr, .0145, -z), (xr, .0145, z), (xl, .0145, z)]
            else: p = [(xr, .0335, -z), (xl, .0335, -z), (xl, .0335, z), (xr, .0335, z)]
        me = bpy.data.meshes.new(n); me.from_pydata([V(q) for q in p], [], [(0, 1, 2, 3)])
        for k in ('UV', 'LM'):
            l = me.uv_layers.new(name=k)
            for i, u in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): l.data[i].uv = u
        o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials['ardoise']); out[n] = o
        if par != 'c': o.parent = piv[par]
    return out
def tourner(piv, g, d): piv['voletG'].rotation_euler = (0, 0, math.radians(g)); piv['voletD'].rotation_euler = (0, 0, -math.radians(d))

def materiaux(tex):
    N = {}
    def mat(n, img=None, rough=.5, metal=0, vcol=False, base=None, emit=None):
        m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if img:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{tex}/{img}', check_existing=True); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UV'; nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs['Base Color'])
        elif vcol:
            a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
        else: b.inputs['Base Color'].default_value = base
        k = nt.nodes.new('ShaderNodeTexImage'); k.name = 'CUISSON'; k.select = True; nt.nodes.active = k; u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'LM'; nt.links.new(u.outputs[0], k.inputs[0])
        N[n] = m; return m
    mat('parquet', 'parquet.webp', .42); mat('chene', 'chene.webp', .5); mat('hetre', 'hetre.webp', .4)
    for n in ('mur_haut', 'mur_bas', 'plafond'): mat(n, vcol=True, rough=.85)
    mat('peinture', vcol=True, rough=.45); mat('metal', vcol=True, rough=.3, metal=1); mat('affiches', 'affiches.png', .6); mat('globe', 'globe.webp', .35); mat('lampe', base=(.9, .9, .88, 1)); mat('feuille', vcol=True, rough=.5)
    mat('ardoise', base=(.030, .105, .058, 1), rough=.7); mat('alu', vcol=True, rough=.38, metal=1)
    return N

def construire(tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    murs(); mobilier(); volets(); N = materiaux(tex); objs = []
    for g, bm in ACC.items():
        me = bpy.data.meshes.new(g); bmesh.ops.remove_doubles(bm, verts=[], dist=0); bm.to_mesh(me); bm.free()
        for m in MATS: me.materials.append(N[m])
        me.set_sharp_from_angle(angle=math.radians(40)); o = bpy.data.objects.new(g, me); bpy.context.scene.collection.objects.link(o)
        md = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 90; objs.append(o)
        print(g, len(me.vertices), 'sommets', len(me.polygons), 'faces')
    piv = {}
    for o in objs[2:]:
        e = bpy.data.objects.new('axe_'+o.name, None); e.location = ((-1 if o.name == 'voletG' else 1)*HX, HY, BZ); bpy.context.scene.collection.objects.link(e); o.parent = e; piv[o.name] = e
    return objs, piv, faces(piv)

SUN_DIR = V((.82, -.57, -.364)).normalized()
def lumieres():
    """retourne {jeu: [objets]} ; unités arbitraires, l'exposition est réglée dans le jeu"""
    sc = bpy.context.scene.collection; L = {'ciel': [], 'soleil': [], 'lampes': []}
    def area(n, sx, sy, loc, rot, col, power, jeu, spread=180):
        d = bpy.data.lights.new(n, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = sx, sy; d.color = col; d.energy = power; d.spread = math.radians(spread)
        o = bpy.data.objects.new(n, d); o.location = loc; o.rotation_euler = rot; sc.objects.link(o); L[jeu].append(o); o.visible_camera = False; o.visible_glossy = False
    for i, (a, b) in enumerate(WIN):  # ciel vu par la fenêtre + un peu de vert du parc en bas
        w, h = b-a, WZ[1]-WZ[0]
        area(f'ciel{i}', w*.98, h*.62, (WX-.12, (a+b)/2, WZ[0]+h*.67), (0, -math.radians(90-14), 0), (.84, .92, 1.0), 120, 'ciel')
        area(f'parc{i}', w*.98, h*.36, (WX-.12, (a+b)/2, WZ[0]+h*.19), (0, -math.radians(90+6), 0), (1.0, .88, .55), 38, 'ciel')
    s = bpy.data.lights.new('soleil', 'SUN'); s.energy = 24; s.angle = math.radians(.9); s.color = (1, .80, .55); o = bpy.data.objects.new('soleil', s); o.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler(); sc.objects.link(o); L['soleil'].append(o)
    chaud = (1, .86, .68)
    for lx in (-1.55, 1.55):
        for ly in (1.2, -.9, -3.0): area('neon', .12, 1.42, (lx, ly, 2.820), (0, 0, 0), chaud, 34, 'lampes')
    area('rampe', 2.8, .085, (0, D-.600, 2.800), (math.radians(38), 0, 0), (1, .90, .76), 34, 'lampes', 150)
    return L
