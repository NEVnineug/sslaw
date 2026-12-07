"""Generate optimised responsive image variants (WebP + JPEG) from src/assets/img/src.

usage: python3 tools/prepare-images.py
Writes to src/assets/img/ ; the build copies them to dist/assets/img/.
"""
from PIL import Image, ImageEnhance
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'img')
SRC = os.path.join(ROOT, 'src')

JOBS = {
    # name: (source, widths, crop box ratio (w/h) or None, warm-tone)
    'parchment-quill': ('parchment-quill.jpg', [960, 1600, 2400], None, False),
    'lawyer-signing': ('lawyer-signing.jpg', [640, 1000], None, False),
    'gavel-scales': ('gavel-scales.jpg', [640, 960], None, False),
    'esv-table': ('esv-table.jpg', [768], None, False),
    'salary-net': ('salary-net.jpg', [780], None, False),
    'real-estate-taxes': ('real-estate-taxes.jpg', [620], None, False),
    'fop-stamp': ('fop-stamp.jpg', [400], None, False),
}


def save(im, name, w):
    h = round(im.height * w / im.width)
    r = im.resize((w, h), Image.LANCZOS) if w < im.width else im
    r.save(os.path.join(ROOT, f'{name}-{w}.webp'), 'WEBP', quality=78, method=6)
    r.save(os.path.join(ROOT, f'{name}-{w}.jpg'), 'JPEG', quality=80, optimize=True, progressive=True)
    return r.size


for name, (src, widths, ratio, warm) in JOBS.items():
    im = Image.open(os.path.join(SRC, src)).convert('RGB')
    for w in widths:
        size = save(im, name, min(w, im.width))
        print(name, size)
