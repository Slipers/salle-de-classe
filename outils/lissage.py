"""Débruite les îlots fins des lightmaps (corniche, chants, tubes) : flou le long de l'îlot, sans mélanger deux îlots voisins."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def ilots(meta, buf, groupe, N):
    out = []
    for p in meta['parts']:
        if p['groupe'] != groupe: continue
        n = p['v']; h = np.frombuffer(buf, 'u2', n*16, p['o']).reshape(n, 16)[:, 12:14]/65535*N; t = np.frombuffer(buf, 'u4' if p.get('i32') else 'u2', p['i'], p['io']).astype('i8').reshape(-1, 3)
        k = np.round(h*4).astype('i8'); _, w = np.unique(k[:, 0]*1000003+k[:, 1], return_inverse=True); w = w.ravel(); f = w[t]; m = w.max()+1
        a = np.concatenate([f[:, 0], f[:, 1]]); b = np.concatenate([f[:, 1], f[:, 2]]); _, c = connected_components(coo_matrix((np.ones(len(a)), (a, b)), (m, m)), False); c = c[w]
        o = np.argsort(c, kind='stable'); s = np.flatnonzero(np.r_[True, np.diff(c[o]) > 0]); lo = np.minimum.reduceat(h[o], s); hi = np.maximum.reduceat(h[o], s); out.append(np.c_[lo, hi])
    return np.concatenate(out)
def lisser(a, B, force=1.):
    H, W, _ = a.shape; r = a.copy(); fait = 0
    for x0, y0, x1, y1 in B:
        i0, j0, i1, j1 = max(0, int(np.floor(x0))), max(0, int(np.floor(y0))), min(W, int(np.ceil(x1))), min(H, int(np.ceil(y1))); w, h = i1-i0, j1-j0
        if w < 1 or h < 1 or min(w, h) > 44: continue
        z = a[j0:j1, i0:i1]; m = (z.sum(2) > 1e-6).astype('f4')[..., None]; q = z*m
        for ax, l in ((0, h), (1, w)):
            long = l == max(w, h) and l > 3*min(w, h); s = force*(min(14, l/9) if long else min(1.6, l/7))
            if s > .25: q = gaussian_filter1d(q, s, axis=ax, mode='nearest'); m = gaussian_filter1d(m, s, axis=ax, mode='nearest')
        q = q/np.maximum(m, 1e-3); q[m[..., 0] < 1e-3] = 0; e = 2; p = np.pad(q, ((e, e), (e, e), (0, 0)), mode='edge')
        J0, I0, J1, I1 = max(0, j0-e), max(0, i0-e), min(H, j1+e), min(W, i1+e); r[J0:J1, I0:I1] = p[J0-(j0-e):J1-(j0-e), I0-(i0-e):I1-(i0-e)]; fait += 1
    return r, fait
