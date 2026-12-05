#!/usr/bin/env python3
"""alt/dorms-north: storefront sign atlas for dn-signage.js (State Street, Chauncey, Wabash Landing) and the batch-2 retail.

One 2048 x 1024 atlas of 512 x 128 cells (4 x 8; wide fronts take two cells, 1024 x 128; 128 x 128 quarter tiles hold the
pylon panel and the flat pole / board-back colours). Every cell is drawn at full size, shrunk into its slot less a G px gutter
and the gutter filled by extruding the edge pixels, so low mips never pick up the neighbouring cell (UVs are the inner rect). Chain logos are the en.wikipedia /
Commons PNG thumbs fetched into data/raw/alt-dorms-north/sign (gitignored; sources in that folder's meta.json and in
docs/alt/dorms-north.md, all needs-clearance as trademarks). Local names are set in macOS system fonts.
Cells with a panel colour are opaque; cells with bg None are cut-out letters (alpha, the module uses alphaTest).

usage: uv run -q --with pillow python tools/alt-dorms-north-signs.py
out:   packages/saltline/public/campus/hifi/dn-signage/atlas.webp (via cwebp) and
       packages/saltline/src/campus/hotspots/data/alt-dorms-north-signs.json  { cell: [u0, v0, u1, v1, aspect] } (v up, three.js)
"""
import json, os, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data/raw/alt-dorms-north/sign')
OUTD = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/dn-signage')
JS = os.path.join(ROOT, 'packages/saltline/src/campus/hotspots/data/alt-dorms-north-signs.json')
W, H, CW, CH = 2048, 1024, 512, 128
SUP = '/System/Library/Fonts/Supplemental/'
FONTS = {
    'arialb': SUP + 'Arial Bold.ttf', 'black': SUP + 'Arial Black.ttf', 'narrow': SUP + 'Arial Narrow Bold.ttf',
    'georgiab': SUP + 'Georgia Bold.ttf', 'futura': (SUP + 'Futura.ttc', 2), 'gill': (SUP + 'GillSans.ttc', 1),
    'cooper': SUP + 'Rockwell.ttc' if os.path.exists(SUP + 'Rockwell.ttc') else SUP + 'Georgia Bold.ttf', 'din': SUP + 'DIN Condensed Bold.ttf',
}


def font(key, size):
    f = FONTS[key]
    return ImageFont.truetype(f[0], size, index=f[1]) if isinstance(f, tuple) else ImageFont.truetype(f, size)


def logo(name, crop=None):
    im = Image.open(os.path.join(RAW, name + '.png')).convert('RGBA')
    if crop:
        w, h = im.size
        im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def fit(im, w, h):
    k = min(w / im.width, h / im.height)
    return im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)


def text_fit(d, txt, key, w, h, size=None):
    s = size or h
    while s > 8:
        f = font(key, s)
        bb = d.textbbox((0, 0), txt, font=f)
        if bb[2] - bb[0] <= w and bb[3] - bb[1] <= h:
            return f, bb
        s -= 2
    return font(key, 8), d.textbbox((0, 0), txt, font=font(key, 8))


def draw_text(d, txt, key, box, fill, size=None, align='c'):
    x0, y0, x1, y1 = box
    f, bb = text_fit(d, txt, key, x1 - x0, y1 - y0, size)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    x = x0 + ((x1 - x0) - tw) / 2 if align == 'c' else x0
    d.text((x - bb[0], y0 + ((y1 - y0) - th) / 2 - bb[1]), txt, font=f, fill=fill)


# cell spec: (name, span, bg, items) items: ('logo', file, box, crop) | ('text', str, font, box, colour)
# boxes are in cell pixels (span*512 x 128); M is the inner margin
M = 10
CELLS = [
    ('starbucks', 1, '#1e3932', [('logo', 'starbucks', (M, M, 118, 118)), ('text', 'STARBUCKS', 'futura', (130, 34, 500, 94), '#ffffff')]),
    ('chipotle', 1, '#451400', [('logo', 'chipotle', (M, M, 118, 118)), ('text', 'CHIPOTLE', 'black', (130, 36, 500, 92), '#ffffff')]),
    ('panda', 1, '#c8102e', [('logo', 'panda', (M, M, 118, 118)), ('text', 'PANDA EXPRESS', 'arialb', (128, 40, 502, 88), '#ffffff')]),
    ('einstein', 1, '#3b2414', [('logo', 'einstein', (M, M, 118, 118)), ('text', 'EINSTEIN BROS.', 'arialb', (128, 22, 502, 70), '#f6b221'), ('text', 'BAGELS', 'arialb', (128, 76, 502, 108), '#f6b221')]),
    ('noodles', 1, '#f7f2ea', [('logo', 'noodles', (24, 16, 488, 112))]),
    ('panera', 1, '#f3eedf', [('logo', 'panera', (40, 12, 472, 116))]),
    ('canes', 1, None, [('logo', 'canes', (60, 2, 452, 126))]),
    ('ampm', 1, '#ffffff', [('logo', 'ampm', (40, 10, 472, 118))]),
    ('target', 2, '#cc0000', [('logo', 'target', (170, 10, 278, 118), (0, 0, 1, 0.74), '#ffffff'), ('text', 'TARGET', 'arialb', (300, 18, 860, 110), '#ffffff')]),
    ('mcd', 1, '#c8102e', [('logo', 'mcd', (M, 12, 140, 116)), ('text', "McDonald's", 'arialb', (150, 30, 502, 98), '#ffffff')]),
    ('chase', 1, '#ffffff', [('logo', 'chase', (24, 26, 488, 102))]),
    ('jj', 1, '#141414', [('logo', 'jj', (M, M, 118, 118)), ('text', "JIMMY JOHN'S", 'black', (128, 38, 502, 90), '#ffffff')]),
    ('potbelly', 1, None, [('logo', 'potbelly', (128, 2, 384, 126))]),
    ('wendys', 1, '#ffffff', [('logo', 'wendys', (24, 8, 488, 120))]),
    ('speedway', 1, '#ffffff', [('logo', 'speedway', (M, M, 118, 118)), ('text', 'SPEEDWAY', 'black', (132, 34, 500, 94), '#d71920')]),
    ('vons', 1, '#7a1f1a', [('text', "VON'S", 'georgiab', (30, 14, 330, 114), '#f3e6c4'), ('text', 'SHOPS', 'arialb', (340, 40, 482, 88), '#f3e6c4')]),
    ('madmush', 1, '#1f5c2e', [('text', 'MAD MUSHROOM', 'black', (18, 14, 494, 76), '#ffffff'), ('text', 'PIZZA', 'arialb', (18, 82, 494, 116), '#f5c518')]),
    ('greyhouse', 1, '#2a2a2a', [('text', 'GREYHOUSE', 'gill', (18, 16, 494, 84), '#ffffff'), ('text', 'COFFEE & SUPPLY CO.', 'gill', (18, 88, 494, 116), '#cfcfcf')]),
    ('fiesta', 1, '#b5121b', [('text', 'FIESTA', 'georgiab', (18, 10, 494, 80), '#ffd23f'), ('text', 'MEXICAN GRILL', 'arialb', (18, 84, 494, 118), '#ffffff')]),
    ('maru', 1, '#121212', [('dot', '#d0202a', (22, 24, 102, 104)), ('text', 'MARU SUSHI', 'futura', (120, 30, 500, 98), '#ffffff')]),
    ('harrysblade', 1, '#1d3b2a', [('text', "HARRY'S", 'georgiab', (16, 12, 496, 116), '#f3e6c4')]),
    ('harrys', 2, None, [('text', "HARRY'S CHOCOLATE SHOP", 'georgiab', (20, 18, 1004, 110), '#f1ece0')]),
    ('triplexxx', 2, '#f26a1b', [('text', 'TRIPLE XXX', 'black', (24, 10, 640, 118), '#111111'), ('text', 'FAMILY', 'arialb', (660, 14, 1000, 62), '#111111'), ('text', 'RESTAURANT', 'arialb', (660, 68, 1000, 116), '#111111')]),
    ('boilerupcycle', 1, '#2b2b2b', [('text', 'BOILER UPCYCLE', 'arialb', (18, 18, 494, 80), '#cfb991'), ('text', 'REUSE  ·  REPURPOSE', 'arialb', (18, 86, 494, 112), '#ffffff')]),
    ('williamsburg', 2, '#20402c', [('text', 'WILLIAMSBURG ON THE WABASH', 'georgiab', (24, 20, 1000, 82), '#f1ece0'), ('text', 'CLUBHOUSE', 'arialb', (24, 86, 1000, 114), '#d8c79a')]),
    ('leasing', 1, '#20402c', [('text', 'LEASING OFFICE', 'arialb', (18, 30, 494, 98), '#f1ece0')]),
    # quarter tiles (128 x 128): McDonald's pylon panel, flat colours for poles and board backs
    ('mcdsq', 0.25, '#c8102e', [('logo', 'mcd', (14, 16, 114, 112))]),
    ('pole', 0.25, '#5b5e61', []),
    ('back', 0.25, '#2a2a2a', []),
]
G = 6  # gutter px round every cell


def main():
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    QW, used, out, row = 128, set(), {}, 0
    cols = W // QW

    def place(n):  # first fit, n quarter units in one row
        for r in range(H // CH):
            for c in range(cols - n + 1):
                if all((r, c + i) not in used for i in range(n)):
                    for i in range(n):
                        used.add((r, c + i))
                    return r, c
        raise SystemExit('atlas full')
    order = sorted(CELLS, key=lambda c: -c[1])  # wide first
    for name, span, bg, items in order:
        n = int(span * 4)
        row, col = place(n)
        cw = n * QW
        cell = Image.new('RGBA', (cw, CH), (0, 0, 0, 0) if bg is None else bg)
        d = ImageDraw.Draw(cell)
        if bg is not None:  # thin darker frame, reads as a fascia panel edge
            d.rectangle((0, 0, cw - 1, CH - 1), outline=(0, 0, 0, 90), width=3)
        for it in items:
            if it[0] == 'logo':
                if not os.path.exists(os.path.join(RAW, it[1] + '.png')):
                    print('missing logo', it[1]); continue
                im = fit(logo(it[1], it[3] if len(it) > 3 else None), it[2][2] - it[2][0], it[2][3] - it[2][1])
                if len(it) > 4:  # recolour (keep alpha)
                    im = Image.composite(Image.new('RGBA', im.size, it[4]), Image.new('RGBA', im.size, (0, 0, 0, 0)), im.getchannel('A'))
                x = it[2][0] + (it[2][2] - it[2][0] - im.width) // 2
                y = it[2][1] + (it[2][3] - it[2][1] - im.height) // 2
                cell.alpha_composite(im, (x, y))
            elif it[0] == 'text':
                draw_text(d, it[1], it[2], it[3], it[4])
            elif it[0] == 'dot':
                d.ellipse(it[2], fill=it[1])
        x0, y0 = col * QW, row * CH
        iw, ih = cw - 2 * G, CH - 2 * G
        inner = cell.resize((iw, ih), Image.LANCZOS)
        slot = Image.new('RGBA', (cw, CH), (0, 0, 0, 0))
        slot.paste(inner, (G, G))
        for i in range(G):  # extrude the edges into the gutter
            slot.paste(inner.crop((0, 0, iw, 1)), (G, i)); slot.paste(inner.crop((0, ih - 1, iw, ih)), (G, CH - 1 - i))
        for i in range(G):
            slot.paste(slot.crop((G, 0, G + 1, CH)), (i, 0)); slot.paste(slot.crop((G + iw - 1, 0, G + iw, CH)), (cw - 1 - i, 0))
        atlas.paste(slot, (x0, y0))
        # uv rect of the inner image (v up), inset half a texel; aspect = the drawing's own (span * 4)
        out[name] = [round((x0 + G + 0.5) / W, 5), round(1 - (y0 + G + ih - 0.5) / H, 5), round((x0 + G + iw - 0.5) / W, 5), round(1 - (y0 + G + 0.5) / H, 5), span * 4, 1 if bg is None else 0]
    out = {c[0]: out[c[0]] for c in CELLS}
    os.makedirs(OUTD, exist_ok=True)
    png = os.path.join(ROOT, 'data/raw/alt-dorms-north/sign/atlas.png')
    atlas.save(png)
    webp = os.path.join(OUTD, 'atlas.webp')
    subprocess.run(['cwebp', '-quiet', '-q', '88', '-alpha_q', '100', '-exact', png, '-o', webp], check=True)
    open(JS, 'w').write('{\n' + ',\n'.join(f'"{k}":{json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + '\n}\n')
    print('cells', len(out), 'slots used', len(used), '/', (H // CH) * cols, webp, os.path.getsize(webp))


if __name__ == '__main__':
    main()
