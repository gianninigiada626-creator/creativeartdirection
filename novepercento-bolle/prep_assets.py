"""Pre-computes the glossy 'liquid ink' signature textures for 'novepercento'.
Output: src/assets/sig_alpha.png (mask), sig_normal.png (tangent-space normal map),
        sig_reveal.png (write-on timing map: 0 = first ink, 1 = last ink)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

A = "src/assets/"
SS = 2                      # supersampling for clean distance fields
TEXT = "novepercento"
font = ImageFont.truetype(A + "fonts/MrDafoe.ttf", 330 * SS)
l, t, r, b = font.getbbox(TEXT)
pad = 90 * SS
W, H = (r - l) + 2 * pad, (b - t) + 2 * pad
img = Image.new("L", (W, H), 0)
ImageDraw.Draw(img).text((pad - l, pad - t), TEXT, font=font, fill=255)
img = img.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.2))   # bolder, wetter stroke
mask = np.asarray(img, np.float32) / 255.0
inside = mask > 0.5

# distance to edge inside the strokes -> rounded "tube" height profile
d = ndi.distance_transform_edt(inside).astype(np.float32)
skel = skeletonize(inside)
Rw = np.percentile(d[skel], 80)          # typical half stroke width
u = np.clip(d / Rw, 0, 1)
h = np.sqrt(1 - (1 - u) ** 2) * Rw
h = ndi.gaussian_filter(h, 1.6 * SS)
# subtle liquid irregularity (bulges like wet ink)
rng = np.random.default_rng(7)
blob = ndi.gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), 18 * SS)
blob /= np.abs(blob).max()
h = h * (1 + 0.18 * blob * inside)

gy, gx = np.gradient(h)
k = 1.15
nx, ny, nz = -gx * k, gy * k, np.ones_like(h)   # +y up (OpenGL normal-map convention)
n = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
nx, ny, nz = nx / n, ny / n, nz / n
nrm = np.stack([(nx + 1) / 2, (ny + 1) / 2, (nz + 1) / 2], -1)

# write-on order: along the baseline, following the script slant
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
slant = 0.32
rev = (xx + (H - yy) * slant)
rev = (rev - rev[inside].min()) / (rev[inside].max() - rev[inside].min())
rev = np.clip(rev, 0, 1)

def save(arr, name, mode):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), mode)
    im = im.resize((W // SS, H // SS), Image.LANCZOS)
    im.save(A + name)
    return im.size

# grow mask by 1px before downsampling the normal map so edges don't fetch flat normals
save(mask, "sig_alpha.png", "L")
save(nrm, "sig_normal.png", "RGB")
print("size", save(rev, "sig_reveal.png", "L"), "Rw", Rw)
