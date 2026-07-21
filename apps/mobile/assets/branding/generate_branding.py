"""Génère les assets de branding natif ColiGo (icône + splash) — 100 % local.

Aucune ressource externe/internet : tout est dessiné avec Pillow (cube
isométrique « colis » + dégradé bleu -> cyan ColiGo). Produit trois PNG sources
consommés ensuite par `flutter_launcher_icons` et `flutter_native_splash` :

  - icon.png            : 1024x1024, fond dégradé bleu/cyan + colis blanc (icône)
  - icon_foreground.png : 1024x1024 transparent, colis blanc (adaptive Android)
  - splash.png          : 1024x1024 transparent, colis bleu (logo splash clair)

Régénérer :  python apps/mobile/assets/branding/generate_branding.py
"""

import os

from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))
SIZE = 1024
SS = 2  # supersampling (anti-aliasing) puis réduction LANCZOS

# Palette ColiGo (alignée sur le thème mobile / web).
BLUE = (8, 105, 211)
CYAN = (5, 184, 202)
BG_LIGHT = (239, 245, 253)  # #EFF5FD (fond splash)


def _lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def _diagonal_gradient(size, c1, c2):
    """Dégradé diagonal lisse (basse résolution puis agrandissement)."""
    small = Image.new("RGB", (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            px[x, y] = _lerp(c1, c2, (x + y) / 126)
    return small.resize((size, size), Image.LANCZOS)


def _draw_cube(draw, cx, cy, w, hh, depth, top, left, right, outline, ow):
    """Colis isométrique : face haute (top), gauche (left), droite (right)."""
    t_pt = (cx, cy - hh)
    r_pt = (cx + w, cy)
    b_pt = (cx, cy + hh)
    l_pt = (cx - w, cy)
    l2 = (cx - w, cy + depth)
    b2 = (cx, cy + hh + depth)
    r2 = (cx + w, cy + depth)
    draw.polygon([l_pt, b_pt, b2, l2], fill=left, outline=outline, width=ow)
    draw.polygon([r_pt, b_pt, b2, r2], fill=right, outline=outline, width=ow)
    draw.polygon([t_pt, r_pt, b_pt, l_pt], fill=top, outline=outline, width=ow)
    # Ruban clair sur l'arête avant (b_pt -> b2).
    tape = tuple(min(255, c + 40) for c in outline[:3]) + (140,)
    draw.line([b_pt, b2], fill=tape, width=max(2, ow // 2))


def _save(img, name):
    path = os.path.join(OUT, name)
    img.resize((SIZE, SIZE), Image.LANCZOS).save(path)
    print("wrote", path)


def make_icon():
    s = SIZE * SS
    img = _diagonal_gradient(s, BLUE, CYAN).convert("RGBA")
    d = ImageDraw.Draw(img)
    w, hh, depth = 285 * SS, 158 * SS, 250 * SS
    cy = s // 2 - depth // 2
    _draw_cube(
        d, s // 2, cy, w, hh, depth,
        top=(255, 255, 255, 255),
        left=(214, 231, 255, 255),
        right=(183, 211, 249, 255),
        outline=(120, 170, 235, 255), ow=3 * SS,
    )
    _save(img.convert("RGB"), "icon.png")


def make_foreground():
    s = SIZE * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Plus petit : zone de sécurité des adaptive icons (~66 % centrés).
    w, hh, depth = 205 * SS, 114 * SS, 182 * SS
    cy = s // 2 - depth // 2
    _draw_cube(
        d, s // 2, cy, w, hh, depth,
        top=(255, 255, 255, 255),
        left=(214, 231, 255, 255),
        right=(183, 211, 249, 255),
        outline=(120, 170, 235, 255), ow=3 * SS,
    )
    _save(img, "icon_foreground.png")


def make_splash():
    s = SIZE * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    w, hh, depth = 235 * SS, 130 * SS, 208 * SS
    cy = s // 2 - depth // 2
    # Colis bleu (lisible sur fond clair du splash).
    _draw_cube(
        d, s // 2, cy, w, hh, depth,
        top=(79, 155, 240, 255),
        left=(47, 128, 237, 255),
        right=(21, 101, 192, 255),
        outline=(13, 80, 150, 255), ow=3 * SS,
    )
    _save(img, "splash.png")


if __name__ == "__main__":
    make_icon()
    make_foreground()
    make_splash()
    print("done. background light:", BG_LIGHT)
