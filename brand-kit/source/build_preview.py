"""Compose the gaming identity preview from the SVG-derived PNG exports."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'assets'
NAVY='#0d1020'; SAND='#ffd27a'; TEAL='#19c3b1'

def build():
    canvas=Image.new('RGB',(1600,800),NAVY)
    draw=ImageDraw.Draw(canvas)
    font_path='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    label=ImageFont.truetype(font_path,17)
    draw.text((52,34),'KESTREL BAY / ARCADE GAME IDENTITY',font=label,fill=SAND)
    with Image.open(ASSETS/'title-logo.png') as im:
        im=im.resize((1500,656),Image.Resampling.LANCZOS)
        canvas.paste(im,(50,88),im)
    draw.rectangle((52,768,1548,772),fill=TEAL)
    canvas.save(ROOT/'brand-preview.png',optimize=True)

    sheet=Image.new('RGB',(1600,1420),'#ffffff')
    sheet.paste(canvas,(0,0))
    draw=ImageDraw.Draw(sheet)
    draw.text((52,831),'WIDE LOGO / 4:1',font=label,fill=NAVY)
    with Image.open(ASSETS/'logo.png') as im:
        im=im.resize((1500,375),Image.Resampling.LANCZOS)
        sheet.paste(im,(50,860),im)
    for x, name, text in [(52,'symbol.png','SYMBOL'),(452,'symbol-mono-navy.png','ONE COLOUR'),(852,'apple-touch-icon.png','HOME SCREEN')]:
        draw.text((x,1250),text,font=label,fill=NAVY)
        with Image.open(ASSETS/name) as im:
            im=im.convert('RGBA').resize((118,118),Image.Resampling.LANCZOS)
            sheet.paste(im,(x,1284),im)
    draw.text((1252,1250),'FAVICON / NATIVE SIZES',font=label,fill=NAVY)
    for x, size in [(1260,16),(1350,32)]:
        with Image.open(ASSETS/f'favicon-{size}.png') as im:
            sheet.paste(im,(x,1300),im)
        draw.text((x,1350),f'{size} px',font=label,fill=NAVY)
    sheet.save(ROOT/'asset-sheet.png',optimize=True)

if __name__=='__main__':
    build()
