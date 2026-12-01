"""Procedural textures for the 'paper scan' alternatives:
- src/assets/cloth.jpg         : scanned, worn red book-cloth backdrop (weave, creases, scuffs, fibres)
- src/assets/brush_color.png   : 'Bolle' in dry-brush red lettering (RGBA)
- src/assets/brush_reveal.png  : write-on order for the brush stroke"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
A = "src/assets/"

def nz(shape, sigma, rng):
    n = ndi.gaussian_filter(rng.standard_normal(shape).astype(np.float32), sigma)
    return n / (np.abs(n).max() + 1e-6)

def cloth(W=2048, H=3392, seed=5):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # fine bookcloth weave (tiny dot grid, slightly skewed) with irregular threads
    p, a = 4.6, np.deg2rad(0.8)
    u = (xx * np.cos(a) + yy * np.sin(a)) / p * 2 * np.pi
    v = (-xx * np.sin(a) + yy * np.cos(a)) / p * 2 * np.pi
    weave = ((0.5 + 0.5 * np.sin(u)) * (0.5 + 0.5 * np.sin(v))) ** 0.7
    rowj = ndi.gaussian_filter1d(rng.standard_normal(H).astype(np.float32), 1.2)[:, None]
    colj = ndi.gaussian_filter1d(rng.standard_normal(W).astype(np.float32), 1.2)[None, :]
    threads = 0.035 * rowj + 0.03 * colj
    small = (H // 8, W // 8)
    up = lambda n: np.asarray(Image.fromarray(n).resize((W, H), Image.BICUBIC), np.float32)
    mott = up(nz(small, 10, rng)) * 0.10 + up(nz(small, 3, rng)) * 0.05
    hue = up(nz(small, 14, rng))
    base = np.array([118, 22, 30], np.float32) / 255.0
    col = base[None, None, :] * (1 + mott[..., None] + threads[..., None] + 0.16 * (weave[..., None] - 0.5))
    col[..., 1] *= 1 + 0.10 * hue; col[..., 2] *= 1 - 0.08 * hue
    # creases & scratches → worn, whitened fibres
    wear = Image.new("L", (W, H), 0); d = ImageDraw.Draw(wear)
    soft = Image.new("L", (W, H), 0); ds = ImageDraw.Draw(soft)
    for _ in range(15):                                  # long creases
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        ang = rng.uniform(-0.9, 0.9) + (np.pi / 2 if rng.random() < 0.35 else 0)
        L = rng.uniform(500, 2400); pts = []; ph = rng.uniform(0, 6); amp = rng.uniform(6, 22)
        for k in range(60):
            s = k / 59 * L
            off = amp * np.sin(s / 300 + ph) + 0.4 * amp * np.sin(s / 97 + 2 * ph)
            pts.append((x + s * np.cos(ang) - off * np.sin(ang), y + s * np.sin(ang) + off * np.cos(ang)))
        d.line(pts, fill=int(rng.uniform(120, 230)), width=2)
        ds.line(pts, fill=255, width=26)
    for yf in (0.31, 0.69):                              # two soft folds
        y = yf * H + rng.uniform(-30, 30)
        pts = [(x, y + 14 * np.sin(x / 300 + yf * 9)) for x in np.linspace(-10, W + 10, 50)]
        d.line(pts, fill=150, width=2); ds.line(pts, fill=200, width=34)
    for _ in range(420):                                 # scratches / scuffs
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        ang = rng.normal(-0.5, 0.6); L = rng.uniform(15, 170)
        d.line([(x, y), (x + L * np.cos(ang), y + L * np.sin(ang))], fill=int(rng.uniform(40, 150)), width=1)
    wear = np.asarray(wear.filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255.0
    soft = np.asarray(soft.filter(ImageFilter.GaussianBlur(9)), np.float32) / 255.0
    breakup = np.clip(up(nz(small, 0.8, rng)) * 1.6 + 0.35, 0, 1)
    wear = np.clip(wear * breakup * (0.6 + 0.8 * weave), 0, 1)
    fibre = np.array([214, 184, 160], np.float32) / 255.0
    rub = np.clip(up(nz(small, 7, rng)) * 1.4 - 0.25, 0, 1) * 0.10                            # rubbed, lighter patches
    col = col * (1 - rub[..., None]) + fibre * 0.55 * rub[..., None]
    col = col * (1 - 0.10 * soft[..., None]) + 0.10 * soft[..., None] * (fibre - base)       # crease shading
    col = col * (1 - 0.65 * wear[..., None]) + fibre * 0.65 * wear[..., None]
    specks = (rng.random((H, W)) < 0.00025).astype(np.float32)
    specks = ndi.gaussian_filter(specks, 0.7) * 6
    col = col * (1 - 0.35 * np.clip(specks, 0, 1)[..., None]) + fibre * 0.35 * np.clip(specks, 0, 1)[..., None]
    col += rng.normal(0, 0.012, col.shape).astype(np.float32)                                   # scanner noise
    Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(A + "cloth.jpg", quality=92)
    print("cloth", W, H)

def brush(seed=21):
    rng = np.random.default_rng(seed)
    SS = 2
    f = ImageFont.truetype(A + "fonts/KaushanScript.ttf", 360 * SS)
    l, t, r, b = f.getbbox("Bolle")
    pad = 160 * SS
    w0, h0 = r - l + 2 * pad, b - t + 2 * pad
    im = Image.new("L", (w0, h0), 0); ImageDraw.Draw(im).text((pad - l, pad - t), "Bolle", font=f, fill=255)
    # taller, more slanted, rising baseline (like a fast marker title)
    sx, sy, sh, rot = 0.92, 1.32, 0.22, np.deg2rad(-9)
    W, H = int(w0 * 1.05), int(h0 * 1.6)
    M = np.array([[sx, -sh * sy, 0], [0, sy, 0]], np.float32)
    R = np.array([[np.cos(rot), -np.sin(rot)], [np.sin(rot), np.cos(rot)]], np.float32)
    F = R @ M[:, :2]
    c_in = np.array([w0 / 2, h0 / 2]); c_out = np.array([W / 2, H / 2])
    Fi = np.linalg.inv(F); off = c_in - Fi @ c_out
    im = im.transform((W, H), Image.AFFINE, (Fi[0, 0], Fi[0, 1], off[0], Fi[1, 0], Fi[1, 1], off[1]), Image.BICUBIC)
    m = np.asarray(im, np.float32) / 255.0
    # ragged dry-brush edge
    edge_noise = nz(m.shape, 1.3 * SS, rng) * 0.55 + nz(m.shape, 4 * SS, rng) * 0.35
    mb = ndi.gaussian_filter(m, 1.6 * SS)
    rough = np.clip((mb - 0.5 + 0.22 * edge_noise) * 6 + 0.5, 0, 1)
    # streaks following the slanted stroke direction
    streak = ndi.gaussian_filter(rng.standard_normal(m.shape).astype(np.float32), (9 * SS, 0.9 * SS))
    streak = np.asarray(Image.fromarray(streak).transform((W, H), Image.AFFINE, (1, 0.33, -0.33 * H / 2, 0, 1, 0), Image.BILINEAR), np.float32).copy()
    streak /= np.abs(streak).max() + 1e-6
    inner = ndi.gaussian_filter(m, 6 * SS)
    gaps = np.clip((streak - 0.55) * 4, 0, 1) * np.clip(1.2 - inner * 1.1, 0, 1)                 # dry gaps near edges
    alpha = np.clip(rough - 0.85 * gaps, 0, 1)
    # a few satellite specks
    sp = (rng.random(m.shape) < 0.00003) * (ndi.gaussian_filter(m, 40 * SS) > 0.02)
    sp = np.clip(ndi.gaussian_filter(sp.astype(np.float32), 1.6 * SS) * 40, 0, 1)
    alpha = np.maximum(alpha, sp * 0.9)
    shade = 1.0 + 0.10 * streak - 0.12 * np.clip(nz(m.shape, 2 * SS, rng), 0, 1)
    red = np.array([226, 30, 28], np.float32) / 255.0
    rgb = np.clip(red[None, None, :] * shade[..., None], 0, 1)
    rgba = np.dstack([rgb, alpha])
    ys, xs = np.where(alpha > 0.05)
    x0, x1, y0, y1 = max(xs.min() - 60, 0), min(xs.max() + 60, W), max(ys.min() - 60, 0), min(ys.max() + 60, H)
    rgba = rgba[y0:y1, x0:x1]
    hh, ww = rgba.shape[:2]
    out = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA")
    out.save(A + "brush_color.png")
    yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    rev = xx + (hh - yy) * 0.35
    a2 = rgba[..., 3] > 0.3
    rev = np.clip((rev - rev[a2].min()) / (rev[a2].max() - rev[a2].min()), 0, 1)
    Image.fromarray((rev * 255).astype(np.uint8), "L").save(A + "brush_reveal.png")
    print("brush", out.size)

cloth()
brush()
