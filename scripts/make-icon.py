"""Generates the AFTERGLOW application icon (original artwork)."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import os

SIZE = 1024
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "build")
os.makedirs(OUT, exist_ok=True)

y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
cx, cy = SIZE / 2, SIZE / 2
dist = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)

# Deep warm base
img = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
img[..., 0] = 7
img[..., 1] = 4
img[..., 2] = 3
img[..., 3] = 5

# Broad atmospheric glow
glow = np.clip(1 - dist / 560, 0, 1) ** 2.4
img[..., 0] += glow * 96
img[..., 1] += glow * 38
img[..., 2] += glow * 10

# Ember corona around the eclipse
ring = np.exp(-((dist - 268) / 66) ** 2)
img[..., 0] += ring * 255
img[..., 1] += ring * 112
img[..., 2] += ring * 38

# Bright disc with warm vertical gradient
disc = dist < 238
grad = np.clip((y - 270) / 470, 0, 1)
disc_r = 255 * (1 - grad * 0.16)
disc_g = 206 * (1 - grad * 0.55)
disc_b = 160 * (1 - grad * 0.78)
for c, val in enumerate([disc_r, disc_g, disc_b]):
    img[..., c] = np.where(disc, val, img[..., c])

# The eclipsing dark body, offset to leave a crescent
eclipse = np.sqrt((x - (cx + 54)) ** 2 + (y - (cy - 34)) ** 2) < 232
img[eclipse] = [6, 3, 2]

# Soft edge inner shadow
inner = np.sqrt((x - (cx + 54)) ** 2 + (y - (cy - 34)) ** 2)
edge = np.clip((inner - 214) / 26, 0, 1)
for c in range(3):
    img[..., c] = np.where(eclipse, img[..., c] * (0.55 + 0.45 * edge) + (18 * (1 - edge)), img[..., c])

# Fine grain
rng = np.random.default_rng(7)
grain = rng.normal(0, 3.1, (SIZE, SIZE, 1))
img = np.clip(img + grain, 0, 255)

# Vignette
vig = np.clip(1 - dist / 720, 0, 1) ** 1.35
img *= (0.34 + 0.66 * vig[..., None])

# Rounded-square mask
mask = Image.new("L", (SIZE, SIZE), 0)
mdraw = ImageDraw.Draw(mask)
mdraw.rounded_rectangle([44, 44, SIZE - 44, SIZE - 44], radius=190, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(0.6))

base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
base.putalpha(mask)
base.save(os.path.join(OUT, "icon.png"))

base.resize((256, 256), Image.LANCZOS).save(
    os.path.join(OUT, "icon.ico"),
    format="ICO",
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)
print("icon written")
