"""Pre-computes the glossy 'liquid ink' script textures.
For each text: <prefix>_alpha.png (mask), <prefix>_normal.png (tangent-space normals),
<prefix>_height.png (tube height, for real 3D displacement), <prefix>_reveal.png (write-on order 0→1)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

A = "src/assets/"
SS = 2

def make(text, prefix, size, seed=7, dilate=9):
    font = ImageFont.truetype(A + "fonts/MrDafoe.ttf", size * SS)
    l, t, r, b = font.getbbox(text)
    pad = 90 * SS
    W, H = (r - l) + 2 * pad, (b - t) + 2 * pad
    img = Image.new("L", (W, H), 0)
    ImageDraw.Draw(img).text((pad - l, pad - t), text, font=font, fill=255)
    img = img.filter(ImageFilter.MaxFilter(dilate)).filter(ImageFilter.GaussianBlur(1.2))   # bolder, wetter stroke
    mask = np.asarray(img, np.float32) / 255.0
    inside = mask > 0.5
    d = ndi.distance_transform_edt(inside).astype(np.float32)
    Rw = np.percentile(d[skeletonize(inside)], 80)
    u = np.clip(d / Rw, 0, 1)
    h = np.sqrt(1 - (1 - u) ** 2) * Rw
    h = ndi.gaussian_filter(h, 1.6 * SS)
    rng = np.random.default_rng(seed)
    blob = ndi.gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), 18 * SS)
    blob /= np.abs(blob).max()
    h = h * (1 + 0.18 * blob * inside)
    gy, gx = np.gradient(h)
    k = 1.15
    nx, ny, nz = -gx * k, gy * k, np.ones_like(h)
    n = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    nrm = np.stack([(nx / n + 1) / 2, (ny / n + 1) / 2, (nz / n + 1) / 2], -1)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rev = xx + (H - yy) * 0.32
    rev = np.clip((rev - rev[inside].min()) / (rev[inside].max() - rev[inside].min()), 0, 1)
    hn = ndi.gaussian_filter(h, 2.0 * SS) / max(h.max(), 1e-6)

    def save(arr, name, mode):
        im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), mode)
        im = im.resize((W // SS, H // SS), Image.LANCZOS)
        im.save(A + f"{prefix}_{name}.png")
        return im.size
    save(mask, "alpha", "L"); save(nrm, "normal", "RGB"); save(hn, "height", "L")
    print(prefix, "size", save(rev, "reveal", "L"), "Rw", round(float(Rw), 2), "hmax/W", round(float(h.max() / (W / SS) / SS), 4))

make("novepercento", "sig", 330)
make("fuori ora", "fo", 420, seed=11, dilate=11)
