import numpy as np, sys
from PIL import Image
S = sys.argv[1]; rd = lambda n, m: np.asarray(Image.open(f'{S}/{n}').convert(m).resize((1024, 512), Image.LANCZOS)).astype(float)/255
a = rd('earth.jpg', 'RGB'); oc = np.clip((rd('eau.jpg', 'L')-.35)*4, 0, 1)[..., None]; m = a.mean(2, keepdims=True)
land = np.clip(m*.35+a*.65, 0, 1)**.44*np.array([1.08, 1.0, .78]); sea = np.array([.50, .70, .77])*(1+.3*(m-.12))
o = sea*oc+land*(1-oc)
for k in range(12): o[:, int(k*1024/12)] *= .85
for k in range(1, 6): o[int(k*512/6)] *= .85
Image.fromarray((np.clip(o, 0, 1)*255).astype(np.uint8)).save(f'{S}/globe.webp', quality=88)
