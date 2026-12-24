"""Paysage : relit la dynamique complète du panorama (JPEG à carte de gain) et la ramène à l'écran sans brûler le ciel autour du soleil."""
import io, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
def paysage(src, dst):
    b = open(src, 'rb').read(); k = b.find(b'\xff\xd8\xff', 10)
    P = Image.open(io.BytesIO(b)).convert('RGB'); W, H = P.size; u0, u1 = .6-(35+88)/360, .6+(88-35)/360; v0, v1 = .20, .78; box = (int(u0*W), int(v0*H), int(u1*W), int(v1*H))
    lin = lambda x: np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4); s = lin(np.asarray(P.crop(box), 'f4')/255); g = np.asarray(Image.open(io.BytesIO(b[k:])).convert('RGB').crop(box), 'f4')/255
    h = np.maximum((s+.015625)*2**(g*15.9993)-.015625, 0); L = h@np.array([.2126, .7152, .0722], 'f4')
    # compression douce des hautes lumières, à teinte constante ; l'œil s'adapte localement (moyenne floue du logarithme)
    l = np.log2(L+1e-4); f = gaussian_filter(l, 60)*.6+gaussian_filter(l, 14)*.4; det = l-f; seuil = np.log2(.20); hf = np.maximum(f-seuil, 0); base = np.minimum(f, seuil)+2.3*hf/(hf+1.6)
    out = 2**(base+det*(1/(1+.10*hf))); c = h/np.maximum(L, 1e-4)[..., None]; k = np.clip(hf/3.2, 0, 1)[..., None]; c = c*(1-.8*k)+np.array([1.08, .985, .88], 'f4')*.8*k   # près du soleil : or pâle
    o = c*out[..., None]; m = o.max(2); o = o*(np.where(m > .75, .75+.25*(1-np.exp(-(m-.75)/.25)), m)/np.maximum(m, 1e-5))[..., None]
    o = np.where(o <= .0031308, o*12.92, 1.055*np.maximum(o, 1e-6)**(1/2.4)-.055); print('L', np.percentile(L, [5, 50, 90, 99, 100]).round(2))
    Image.fromarray((np.clip(o, 0, 1)*255+.5).astype('u1')).save(dst, quality=88, method=6)
if __name__ == '__main__': paysage(sys.argv[1], sys.argv[2])
