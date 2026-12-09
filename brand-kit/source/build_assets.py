#!/usr/bin/env python3
"""Build Kestrel Bay's revised arcade identity from editable vector geometry.

Python 3 and Pillow required; Inkscape is required for PNG rendering only.
The title path data are pure vector geometry, with no raster/font dependencies.
"""
from pathlib import Path
import json
import subprocess
import argparse
from html import escape
from PIL import Image
from gaming_wordmark import word_paths

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
CORAL, SAND, TEAL, NAVY = '#ff5a5f', '#ffd27a', '#19c3b1', '#0d1020'

# Bespoke related emblem: swept wing, hooked profile, broad unforked tail.
BIRD = 'M25 35L141 84L160 120L180 124Q202 111 220 125Q237 129 239 148Q229 137 215 144L192 166L164 167L32 218L65 183L20 197L37 173L113 157L84 149L51 124L81 128L31 106L12 70L79 90L46 75Z'
WING = 'M30 88L101 110L78 112L40 102Z M63 127L127 137L155 157L89 148L106 140Z'
SPEED = 'M18 231L196 185L181 214L125 233L247 212L220 236L29 244L77 222Z'


def svg(body, viewbox, title, desc, width, height):
    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" width="{width}" height="{height}" role="img" aria-labelledby="title desc">'
            f'<title id="title">{escape(title)}</title><desc id="desc">{escape(desc)}</desc>{body}</svg>\n')


def emblem(mono=None):
    if mono:
        return f'<g fill="{mono}"><path d="{BIRD}"/><path d="M18 234L198 190L180 216L250 215L221 236L30 244L80 222Z"/></g>'
    return (f'<circle cx="145" cy="108" r="87" fill="{NAVY}"/>'
            f'<circle cx="145" cy="108" r="81" fill="{SAND}"/>'
            f'<circle cx="145" cy="108" r="75" fill="{CORAL}"/>'
            f'<path fill="{NAVY}" stroke="{NAVY}" stroke-width="14" stroke-linejoin="miter" stroke-miterlimit="2" d="{SPEED}"/>'
            f'<path fill="{TEAL}" stroke="{SAND}" stroke-width="4" stroke-linejoin="miter" stroke-miterlimit="2" d="{SPEED}"/>'
            f'<path fill="{NAVY}" stroke="{NAVY}" stroke-width="12" stroke-linejoin="miter" stroke-miterlimit="2" d="{BIRD}"/>'
            f'<path fill="{NAVY}" stroke="{SAND}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="2" d="{BIRD}"/>'
            f'<path fill="{SAND}" d="{WING}"/>')


def wide(mono=None):
    top, width_a, _ = word_paths('KESTREL')
    tail, width_b, _ = word_paths('BAY')
    x_b = width_a + 22
    all_letters = top + f'<g transform="translate({x_b:.3f} 0)">{tail}</g>'
    scale_x = 1124 / (width_a + 22 + width_b)
    placement = f'translate(375 110) scale({scale_x:.6f} 1.52)'
    if mono:
        return (f'<g transform="translate(5 4) scale(1.45)">{emblem(mono)}</g>'
                f'<g transform="{placement}" fill="{mono}">{all_letters}</g>'
                f'<path fill="{mono}" d="M255 350L1514 286L1455 324L672 368L1041 332L346 377Z"/>')
    sweep = 'M250 351L1516 285L1460 326L670 369L1041 332L346 377Z'
    return (f'<path fill="{NAVY}" stroke="{SAND}" stroke-width="13" stroke-linejoin="miter" d="{sweep}"/>'
            f'<path fill="{TEAL}" stroke="{NAVY}" stroke-width="9" stroke-linejoin="miter" d="{sweep}"/>'
            f'<g transform="translate(5 4) scale(1.45)">{emblem()}</g>'
            f'<g transform="{placement}" stroke-linejoin="miter" stroke-miterlimit="2">'
            f'<g fill="{NAVY}" stroke="{SAND}" stroke-width="18">{all_letters}</g>'
            f'<g fill="{NAVY}" stroke="{NAVY}" stroke-width="11">{all_letters}</g>'
            f'<g fill="{SAND}">{top}</g><g transform="translate({x_b:.3f} 0)" fill="{CORAL}">{tail}</g></g>')


def micro():
    # A separate optical drawing. The bold sand bird has no eye, slots or fine
    # nested outlines; a dark backing and coral/teal masses give clear contrast.
    return (f'<path fill="{NAVY}" d="M1 1L6 3.5Q11 -1 15 5L14 10L15 13L4 15L1 13L4 10L1 7Z"/>'
            f'<path fill="{CORAL}" d="M6 4Q10.5 0 13.5 5L13.5 8L10 8Z"/>'
            f'<path fill="{SAND}" d="M2 3L9 6L10 8L11.5 7.5L14 9L12 9L10 11L7.5 11L2 13L5 10L3 8L6 8.5L3 6Z"/>'
            f'<path fill="{TEAL}" d="M2 14L11 11.5L14 12L7 14.5Z"/>')


def title_art(mono=None):
    data = json.loads((ROOT / 'source' / 'title-paths.json').read_text())
    layers = data['layers']
    if mono:
        return f'<path fill="{mono}" d="{layers[1]["d"]}"/>'
    return ''.join(f'<path id="{layer["id"]}" fill="{layer["fill"]}" d="{layer["d"]}"/>' for layer in layers)


def write(name, body, box, w, h, title, desc):
    (ASSETS / name).write_text(svg(body, box, title, desc, w, h), encoding='utf-8')


def render(src, name, w, h, opaque=False):
    output = ASSETS / name
    subprocess.run(['inkscape', str(ASSETS / src), '--export-type=png', f'--export-filename={output}', f'--export-width={w}', f'--export-height={h}'], check=True, capture_output=True)
    with Image.open(output) as image:
        image.convert('RGB' if opaque else 'RGBA').save(output, optimize=True)


def build(raster=True):
    ASSETS.mkdir(exist_ok=True)
    desc = 'Kestrel Bay arcade driving game identity: sharp kestrel, heavy outlined lettering, coral sunset, and teal speed sweep.'
    write('title-logo.svg', title_art(), '-36 -36 2014 881', 2014, 881, 'Kestrel Bay — arcade title artwork', desc)
    write('title-logo-dark.svg', title_art(), '-36 -36 2014 881', 2014, 881, 'Kestrel Bay — arcade title on dark surfaces', desc)
    write('logo.svg', wide(), '0 0 1600 400', 1600, 400, 'Kestrel Bay — wide arcade logo', desc)
    write('logo-dark.svg', wide(), '0 0 1600 400', 1600, 400, 'Kestrel Bay — wide arcade logo on dark surfaces', desc)
    write('symbol.svg', emblem(), '0 0 256 256', 256, 256, 'Kestrel Bay — arcade emblem', 'Sharp swept kestrel across a partial coral sunset and broad teal speed slash.')
    write('favicon.svg', micro(), '0 0 16 16', 32, 32, 'Kestrel Bay favicon', 'Optically redrawn angular kestrel with coral and teal accents. No lettering or fine detail.')
    for suffix, ink in [('navy', NAVY), ('white', '#ffffff')]:
        write(f'logo-mono-{suffix}.svg', wide(ink), '0 0 1600 400', 1600, 400, f'Kestrel Bay — one colour, {suffix}', 'One-colour wide game logo with outlined lettering.')
        write(f'symbol-mono-{suffix}.svg', emblem(ink), '0 0 256 256', 256, 256, f'Kestrel Bay emblem — one colour, {suffix}', 'One-colour kestrel and speed slash.')
        write(f'title-logo-mono-{suffix}.svg', title_art(ink), '-36 -36 2014 881', 2014, 881, f'Kestrel Bay title — one colour, {suffix}', 'One-colour title with negative-space letter faces.')
    app = f'<path fill="{NAVY}" d="M0 0H256V256H0Z"/><g transform="translate(15 15) scale(.88)">{emblem()}</g>'
    write('apple-touch-icon.svg', app, '0 0 256 256', 180, 180, 'Kestrel Bay home-screen icon', 'Arcade kestrel emblem on a fully opaque navy square.')
    if not raster:
        return
    for name in ['logo', 'logo-dark', 'logo-mono-navy', 'logo-mono-white']:
        render(name+'.svg', name+'.png', 2400, 600)
    for name in ['title-logo', 'title-logo-dark', 'title-logo-mono-navy', 'title-logo-mono-white']:
        render(name+'.svg', name+'.png', 2400, 1050)
    for name in ['symbol', 'symbol-mono-navy', 'symbol-mono-white']:
        render(name+'.svg', name+'.png', 1024, 1024)
    for n in [16, 32, 48]:
        render('favicon.svg', f'favicon-{n}.png', n, n)
    render('apple-touch-icon.svg', 'apple-touch-icon.png', 180, 180, True)
    render('apple-touch-icon.svg', 'app-icon-192.png', 192, 192, True)
    render('apple-touch-icon.svg', 'app-icon-512.png', 512, 512, True)
    with Image.open(ASSETS/'favicon-48.png') as a, Image.open(ASSETS/'favicon-32.png') as b, Image.open(ASSETS/'favicon-16.png') as c:
        a.save(ASSETS/'favicon.ico', format='ICO', sizes=[(16,16),(32,32),(48,48)], append_images=[b,c])
    (ROOT/'palette.json').write_text(json.dumps({'coral':CORAL,'sand':SAND,'teal':TEAL,'deep_navy':NAVY}, indent=2)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--svg-only', action='store_true')
    args = parser.parse_args()
    build(not args.svg_only)
