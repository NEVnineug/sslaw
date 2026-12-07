"""Build vector outlines for the SSLAW logo (so the logo never depends on font loading).

Writes src/data/logo.json with SVG path data for: the § mark, the "SSLAW" wordmark and the
"ЮРИДИЧНА КОМПАНІЯ" descriptor. The composition reproduces the original raster logo
(§ in a silver ring + gold "SSLAW" + "Юридична компанія") as a clean, scalable vector.
"""
import json, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

NM = os.path.join(os.path.dirname(__file__), '..', 'node_modules', '@fontsource')
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'logo.json')


def text_path(font_files, text, size, tracking=0.0):
    fonts = [TTFont(f) for f in font_files]
    x = 0.0
    d = []
    upm = fonts[0]['head'].unitsPerEm
    scale = size / upm
    for ch in text:
        if ch == ' ':
            x += fonts[0]['hmtx']['space'][0] * scale + tracking * size
            continue
        for f in fonts:
            cmap = f.getBestCmap()
            if ord(ch) in cmap:
                gname = cmap[ord(ch)]
                gs = f.getGlyphSet()
                pen = SVGPathPen(gs)
                # flip Y, baseline at y=0
                tp = TransformPen(pen, (scale, 0, 0, -scale, x, 0))
                gs[gname].draw(tp)
                d.append(pen.getCommands())
                x += f['hmtx'][gname][0] * scale + tracking * size
                break
        else:
            raise SystemExit(f'glyph missing: {ch}')
    return ' '.join(d), x - tracking * size


def fmt(d):
    import re
    return re.sub(r'(\d+\.\d{2})\d+', r'\1', d)


m800 = [f'{NM}/manrope/files/manrope-latin-800-normal.woff2']
m600 = [f'{NM}/manrope/files/manrope-cyrillic-600-normal.woff2', f'{NM}/manrope/files/manrope-latin-600-normal.woff2']
cg = [f'{NM}/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2']

word, word_w = text_path(m800, 'SSLAW', 30, 0.06)
sub, sub_w = text_path(m600, 'ЮРИДИЧНА КОМПАНІЯ', 8.6, 0.16)
sect, sect_w = text_path(cg, '§', 34)

json.dump({
    'word': fmt(word), 'wordW': round(word_w, 2),
    'sub': fmt(sub), 'subW': round(sub_w, 2),
    'sect': fmt(sect), 'sectW': round(sect_w, 2),
}, open(OUT, 'w'), indent=1)
print('word', word_w, 'sub', sub_w, 'sect', sect_w)
