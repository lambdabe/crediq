#!/usr/bin/env python3
"""Generate CREDIQ brand assets: avatar 400x400, banner 1500x500, og-image 1200x630."""
from PIL import Image, ImageDraw, ImageFont

BG = (7, 9, 12)
MINT = (61, 255, 180)
FG = (231, 236, 243)
MUTED = (139, 149, 165)
GRID = (61, 255, 180, 18)

MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def grid_bg(draw, w, h, step, color):
    for x in range(0, w, step):
        draw.line([(x, 0), (x, h)], fill=color, width=1)
    for y in range(0, h, step):
        draw.line([(0, y), (w, y)], fill=color, width=1)


def glow(img, cx, cy, r, color, max_alpha=70):
    """Soft radial glow via radial_gradient mask — no banding blobs."""
    from PIL import ImageFilter
    g = Image.radial_gradient("L")  # 256x256, white edges, black center
    g = g.resize((int(r * 2), int(r * 2)))
    g = g.point(lambda p: max(0, (128 - p)) * 2)  # keep only soft core
    g = g.filter(ImageFilter.GaussianBlur(24))
    overlay = Image.new("RGBA", g.size, color + (0,))
    overlay.putalpha(g.point(lambda p: int(p * max_alpha / 255)))
    base = Image.new("RGBA", img.size, (0, 0, 0, 0))
    base.paste(overlay, (int(cx - r), int(cy - r)), overlay)
    return Image.alpha_composite(img, base)


def rounded(draw, box, radius, **kw):
    draw.rounded_rectangle(box, radius=radius, **kw)


def make_avatar():
    s = 2  # supersample
    W, H = 400 * s, 400 * s
    img = Image.new("RGBA", (W, H), BG)
    d = ImageDraw.Draw(img, "RGBA")
    grid_bg(d, W, H, 40 * s, GRID)

    # rounded ring
    rounded(d, [34 * s, 34 * s, W - 34 * s, H - 34 * s], 72 * s,
            outline=MINT + (90,), width=3 * s)

    # subtle glow behind C
    img = glow(img, 178 * s, 185 * s, 70 * s, MINT, max_alpha=50)
    d = ImageDraw.Draw(img, "RGBA")

    # big C monogram
    f = ImageFont.truetype(MONO_B, 200 * s)
    bbox = d.textbbox((0, 0), "C", font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((178 * s - tw / 2, 185 * s - th / 2 - bbox[1] * 1.0), "C",
           font=f, fill=MINT)

    # terminal cursor at baseline, right of C
    cw = (bbox[2] - bbox[0]) / 2
    rounded(d, [178 * s + cw + 10 * s, 185 * s + 52 * s,
                178 * s + cw + 42 * s, 185 * s + 106 * s], 5 * s, fill=MINT)

    # check chip
    rounded(d, [W - 106 * s, H - 106 * s, W - 44 * s, H - 44 * s], 20 * s, fill=MINT)
    fc = ImageFont.truetype(MONO_B, 34 * s)
    bb = d.textbbox((0, 0), "OK", font=fc)
    d.text((W - 75 * s - (bb[2] - bb[0]) / 2, H - 75 * s - (bb[3] - bb[1]) / 2 - bb[1]),
           "OK", font=fc, fill=(4, 18, 12))

    return img.resize((400, 400), Image.LANCZOS)


def make_banner():
    s = 2
    W, H = 1500 * s, 500 * s
    img = Image.new("RGBA", (W, H), BG)
    d = ImageDraw.Draw(img, "RGBA")
    grid_bg(d, W, H, 50 * s, GRID)

    # radial glow left — very subtle
    img = glow(img, 230 * s, 280 * s, 150 * s, MINT, max_alpha=34)
    d = ImageDraw.Draw(img, "RGBA")

    # mark ring
    rounded(d, [70 * s, 110 * s, 350 * s, 390 * s], 40 * s,
            outline=MINT + (115,), width=3 * s)

    f = ImageFont.truetype(MONO_B, 190 * s)
    bb = d.textbbox((0, 0), "C", font=f)
    cx0, cy0 = 195 * s, 245 * s
    d.text((cx0 - (bb[2] - bb[0]) / 2, cy0 - (bb[3] - bb[1]) / 2 - bb[1]),
           "C", font=f, fill=MINT)
    # terminal cursor at baseline, right of C
    rounded(d, [cx0 + (bb[2] - bb[0]) / 2 + 14 * s, cy0 + 52 * s,
                cx0 + (bb[2] - bb[0]) / 2 + 46 * s, cy0 + 104 * s], 5 * s, fill=MINT)

    # wordmark
    fw = ImageFont.truetype(MONO_B, 118 * s)
    d.text((430 * s, 150 * s), "CREDIQ", font=fw, fill=FG)

    # tagline — measure precisely
    ft = ImageFont.truetype(MONO_B, 30 * s)
    ft2 = ImageFont.truetype(MONO, 30 * s)
    t1, t2 = "PROOF OVER HYPE", "  -  every prediction has a track record."
    tx, ty = 438 * s, 330 * s
    d.text((tx, ty), t1, font=ft, fill=MINT)
    d.text((tx + d.textlength(t1, font=ft), ty), t2, font=ft2, fill=MUTED)

    # badge
    fb = ImageFont.truetype(MONO, 24 * s)
    text = "CREDIQ.TECH - SOLANA"
    bb = d.textbbox((0, 0), text, font=fb)
    tw = bb[2] - bb[0]
    x1, y1 = W - 60 * s - tw - 44 * s, H - 100 * s
    rounded(d, [x1, y1, W - 60 * s, y1 + 62 * s], 31 * s,
            outline=(26, 33, 43), width=2 * s)
    d.text((x1 + 22 * s, y1 + 31 * s - (bb[3] - bb[1]) / 2 - bb[1]),
           text, font=fb, fill=MUTED)

    return img.resize((1500, 500), Image.LANCZOS)


def make_og():
    s = 2
    W, H = 1200 * s, 630 * s
    img = Image.new("RGBA", (W, H), BG)
    d = ImageDraw.Draw(img, "RGBA")
    grid_bg(d, W, H, 44 * s, GRID)
    img = glow(img, W / 2, 250 * s, 170 * s, MINT, max_alpha=34)
    d = ImageDraw.Draw(img, "RGBA")

    fh = ImageFont.truetype(MONO_B, 120 * s)
    t = "PROOF OVER HYPE"
    bb = d.textbbox((0, 0), t, font=fh)
    d.text((W / 2 - (bb[2] - bb[0]) / 2, 200 * s), t, font=fh, fill=FG)
    # highlight OVER in mint
    w_proof = d.textlength("PROOF ", font=fh)
    w_over = d.textlength("OVER", font=fh)
    x0 = W / 2 - (bb[2] - bb[0]) / 2
    d.rectangle([x0 + w_proof, 196 * s, x0 + w_proof + w_over, 196 * s + 128 * s],
                fill=MINT + (60,))
    d.text((x0 + w_proof, 200 * s), "OVER", font=fh, fill=(4, 18, 12))

    fs = ImageFont.truetype(MONO, 29 * s)
    t2 = "Every prediction has a track record. Every claim needs proof."
    bb2 = d.textbbox((0, 0), t2, font=fs)
    d.text((W / 2 - (bb2[2] - bb2[0]) / 2, 400 * s), t2, font=fs, fill=MUTED)

    fb = ImageFont.truetype(MONO_B, 34 * s)
    t3 = "C R E D I Q . T E C H"
    bb3 = d.textbbox((0, 0), t3, font=fb)
    d.text((W / 2 - (bb3[2] - bb3[0]) / 2, 500 * s), t3, font=fb, fill=MINT)

    return img.resize((1200, 630), Image.LANCZOS)


for name, fn in [("avatar", make_avatar), ("banner", make_banner), ("og-image", make_og)]:
    im = fn().convert("RGB")
    im.save(f"/root/crediq/assets/{name}.png", optimize=True)
    print(name, im.size)
