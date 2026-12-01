"""Turns the official red lettering renders (on pure black) into 3D-ready layers:
<name>_color.png (un-premultiplied colour, bled past the edges), <name>_alpha.png (matte),
<name>_height.png (inflated relief from the silhouette), <name>_normal.png (for moving reflections),
nove_reveal.png (write-on order for the signature)."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize, remove_small_holes
A = "src/assets/logos/"

def process(src, name, pad=40, K=0.30, profile=0.5, reveal=False, slant=0.3, hblur=2.0, shade=0.0):
    rgb = np.asarray(Image.open(A + src).convert("RGB"), np.float32) / 255.0
    mx = rgb.max(-1)
    mask = mx > 10 / 255
    mask = ndi.binary_closing(mask, iterations=2)
    mask = remove_small_holes(mask, max_size=900)            # dark creases stay solid, real counters stay open
    ys, xs = np.where(mask)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, rgb.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, rgb.shape[1])
    rgb, mx, mask = rgb[y0:y1, x0:x1], mx[y0:y1, x0:x1], mask[y0:y1, x0:x1]
    core = ndi.binary_erosion(mask, iterations=2)
    alpha = np.maximum(ndi.gaussian_filter(core.astype(np.float32), 0.7), np.clip(mx / K, 0, 1))
    alpha *= ndi.binary_dilation(mask, iterations=2)
    col = np.where(alpha[..., None] > 0.02, rgb / np.maximum(alpha[..., None], 1e-3), 0)
    col = np.clip(col, 0, 1)
    # bleed edge colours outward so mip-mapped blur never pulls in black
    solid = alpha > 0.6
    idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    col = col[idx[0], idx[1]]
    # inflated relief from the silhouette
    d = ndi.distance_transform_edt(mask).astype(np.float32)
    sk = skeletonize(mask)
    Rw = np.percentile(d[sk], 80) * profile * 2
    u = np.clip(d / Rw, 0, 1)
    h = np.sqrt(1 - (1 - u) ** 2)
    h = ndi.gaussian_filter(h, hblur)
    if shade:                                                      # carve creases where the render itself is dark
        L = ndi.gaussian_filter(mx, 3.0); L = L / (np.percentile(L[mask], 95) + 1e-6)
        h = h * (1 - shade + shade * np.clip(L, 0, 1)) * mask
        h = ndi.gaussian_filter(h, 1.5); h /= h.max()
    gy, gx = np.gradient(h * Rw)
    k = 1.0
    nx, ny, nz = -gx * k, gy * k, np.ones_like(h)
    n = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    nrm = np.stack([(nx / n + 1) / 2, (ny / n + 1) / 2, (nz / n + 1) / 2], -1)
    sv = lambda a, nm, mode: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), mode).save(A + f"{name}_{nm}.png")
    sv(col, "color", "RGB"); sv(alpha, "alpha", "L"); sv(h, "height", "L"); sv(nrm, "normal", "RGB")
    if reveal:
        H, W = mask.shape
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        rv = xx + (H - yy) * slant
        rv = np.clip((rv - rv[mask].min()) / (rv[mask].max() - rv[mask].min()), 0, 1)
        sv(rv, "reveal", "L")
    print(name, "size", (x1 - x0, y1 - y0), "relief radius px", round(float(Rw), 1), "depth/width", round(float(Rw / (x1 - x0)), 4))

process("novepercento_src.webp", "nove", reveal=True, slant=0.25)
process("bolle_src.webp", "bolle", profile=0.62, hblur=7.0, shade=0.3)
