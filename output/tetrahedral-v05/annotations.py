"""Typeset drawing captions and leaders around original ImageGen raster artwork."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT = Path(__file__).resolve().parent
FONT = '/System/Library/Fonts/PingFang.ttc'
INK = '#193439'
SUB = '#536d70'
TEAL = '#1d6871'
PAPER = '#f4f5f0'
WHITE = '#fcfcf8'
WIDTH = 2440
LEFT = 112
ARTWIDTH = WIDTH - 2 * LEFT
ARTTOP = 268

def font(size):
    return ImageFont.truetype(FONT, size)

def build(plate):
    source = Image.open(plate['source']).convert('RGB')
    artheight = round(ARTWIDTH * source.height / source.width)
    height = ARTTOP + artheight + 208
    canvas = Image.new('RGB', (WIDTH, height), PAPER)
    canvas.paste(source.resize((ARTWIDTH, artheight), Image.Resampling.LANCZOS), (LEFT, ARTTOP))
    d = ImageDraw.Draw(canvas)
    d.text((LEFT, 50), '冬日假面舞会  /  四面体机器人', font=font(28), fill=TEAL)
    d.text((LEFT, 102), plate['title'], font=font(64), fill=INK)
    d.text((WIDTH-LEFT, 100), plate['number'], font=font(58), fill=TEAL, anchor='ra')
    d.line((LEFT, 198, WIDTH-LEFT, 198), fill='#a1b4b1', width=2)

    for entry in plate['labels']:
        name, px, py, ox, side = entry
        ax = LEFT + int(px * ARTWIDTH)
        ay = ARTTOP + int(py * artheight)
        tx = LEFT + int(ox * ARTWIDTH)
        ty = ARTTOP-29 if side=='top' else ARTTOP+artheight+30
        elbow_y = ty + (25 if side=='top' else -25)
        # Leaders enter the figure from the nearest outer edge and end in short dot markers.
        points = [(tx,elbow_y),(tx, int(ay*.40+elbow_y*.60)),(ax,ay)]
        d.line(points, fill=WHITE, width=6, joint='curve')
        d.line(points, fill=TEAL, width=2, joint='curve')
        d.ellipse((ax-5,ay-5,ax+5,ay+5),fill=WHITE,outline=TEAL,width=2)
        d.text((tx,ty),name,font=font(27),fill=INK,anchor='mm')

    caption_y = ARTTOP+artheight+93
    d.line((LEFT, caption_y-12, WIDTH-LEFT, caption_y-12), fill='#a1b4b1', width=2)
    d.text((LEFT,caption_y+16),plate['caption'],font=font(29),fill=SUB)
    d.text((LEFT,caption_y+68),'大学路  /  方案深化 V05',font=font(21),fill=TEAL)
    d.text((WIDTH-LEFT,caption_y+68),'构造意向  ·  尺寸为样机目标',font=font(21),fill=SUB,anchor='ra')
    out = ROOT / (plate['number']+'-'+plate['title']+'.png')
    canvas.save(out,dpi=(200,200))

if __name__=='__main__':
    for plate in json.loads((ROOT/'plates.json').read_text()):
        build(plate)
