"""Broad, chunky Kestrel Bay title glyphs, constructed as original SVG paths.

No fonts are used. The cap height is 100 units. Main vertical stems are 24–28
units, with 22–24-unit horizontal bars and spacious polygonal closed counters.
The default forward lean is eleven degrees. The broader proportions are
deliberate: this is title art for a game, rather than a compact brand wordmark.

``word_paths`` returns one combined compound path, its exact geometric width,
and its cap height. There is no baked fill, so the caller can apply colour,
strokes, or multiple outlined layers to the same fragment. No stroke allowance
is included in the returned bounds. ``lean`` is an angle in degrees.
"""

from math import tan, radians
from html import escape

CAP_HEIGHT = 100.0

# (advance width, closed contours). Even-odd fill creates transparent counters.
# Deliberately asymmetric K/R diagonals add energy without fine decorations.
GLYPHS = {
    "K": (96, [
        [(6,0),(24,0),(24,36),(62,0),(94,0),(46,48),(96,100),
         (64,100),(24,61),(24,100),(0,100),(0,6)],
    ]),
    "E": (76, [
        [(8,0),(76,0),(76,22),(24,22),(24,39),(66,39),(66,61),
         (24,61),(24,78),(76,78),(76,100),(0,100),(0,8)],
    ]),
    "S": (82, [
        [(14,0),(82,0),(82,22),(30,22),(24,28),(24,39),(68,39),
         (82,53),(82,86),(68,100),(0,100),(0,78),(52,78),(58,72),
         (58,61),(14,61),(0,47),(0,14)],
    ]),
    "T": (82, [
        [(0,0),(82,0),(82,24),(54,24),(54,100),(28,100),(28,24),(0,24)],
    ]),
    "R": (92, [
        [(0,100),(0,8),(8,0),(72,0),(86,14),(86,50),(72,64),
         (92,100),(62,100),(40,66),(24,66),(24,100)],
        [(24,22),(56,22),(62,28),(62,40),(56,46),(24,46)],
    ]),
    "L": (74, [
        [(0,0),(24,0),(24,76),(74,76),(74,100),(0,100)],
    ]),
    "B": (86, [
        [(0,0),(72,0),(86,14),(86,42),(77,50),(86,58),(86,86),
         (72,100),(0,100)],
        [(24,22),(56,22),(62,28),(62,34),(56,40),(24,40)],
        [(24,60),(56,60),(62,66),(62,72),(56,78),(24,78)],
    ]),
    "A": (92, [
        [(0,100),(20,0),(72,0),(92,100),(67,100),(63,82),
         (29,82),(25,100)],
        [(36,22),(56,22),(63.6,60),(28.4,60)],
    ]),
    "Y": (92, [
        [(0,0),(28,0),(46,36),(64,0),(92,0),(59,62),
         (59,100),(33,100),(33,62)],
    ]),
}


def _number(value):
    return f"{value:.3f}".rstrip("0").rstrip(".") or "0"


def word_paths(text, tracking=7.0, lean=11.0, word_gap=32.0):
    """Return (single_path_markup, exact_width, height) for uppercase title.

    Supported letters are those of KESTREL BAY; any combination is permitted.
    Spaces use ``word_gap`` instead of normal tracking. ``lean`` is an angle
    in degrees, measured forward from upright. The output has no fill colour;
    fill and strokes can be inherited from a parent group. Bounds describe the
    geometric paths, excluding any stroke subsequently added by the caller.
    """
    text = " ".join(str(text).upper().split())
    if not text:
        raise ValueError("A non-empty title is required")
    unsupported = sorted(set(text) - set(GLYPHS) - {" "})
    if unsupported:
        raise ValueError("Unsupported title letters: " + " ".join(unsupported))
    if abs(float(lean)) >= 45:
        raise ValueError("Use a lean angle between -45 and +45 degrees")

    slope = tan(radians(float(lean)))
    x = 0.0
    contours = []
    words = text.split(" ")
    for wi, word in enumerate(words):
        if wi:
            x += float(word_gap)
        for li, letter in enumerate(word):
            width, glyph_contours = GLYPHS[letter]
            for contour in glyph_contours:
                contours.append([
                    (x + px + slope * (CAP_HEIGHT-py), float(py))
                    for px, py in contour
                ])
            x += width
            if li < len(word)-1:
                x += float(tracking)

    min_x = min(px for contour in contours for px, _ in contour)
    max_x = max(px for contour in contours for px, _ in contour)
    pieces = []
    for contour in contours:
        coords = [(_number(px-min_x), _number(py)) for px, py in contour]
        pieces.append("M" + "L".join(f"{px} {py}" for px, py in coords) + "Z")
    markup = (
        f'<path aria-label="{escape(text, quote=True)}" fill-rule="evenodd" '
        f'd="{" ".join(pieces)}"/>'
    )
    return markup, round(max_x-min_x, 3), int(CAP_HEIGHT)


if __name__ == "__main__":
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--text", default="KESTREL BAY")
    args = parser.parse_args()
    markup, width, height = word_paths(args.text)
    pad = 12
    args.output.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="{-pad} {-pad} {width+pad*2} {height+pad*2}" '
        'role="img"><title>Kestrel Bay game title lettering</title>'
        '<g fill="#ffd27a" stroke="#0d1020" stroke-width="8" '
        'stroke-linejoin="miter" paint-order="stroke">' + markup + '</g></svg>\n',
        encoding="utf-8",
    )
