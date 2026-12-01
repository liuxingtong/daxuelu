from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

folder=Path(__file__).resolve().parent
site=json.loads((folder.parent/'street-agent-lab/model.json').read_text())
rails=json.loads((folder/'rail-plan.json').read_text())
font_path='/System/Library/Fonts/PingFang.ttc'
ink='#183238'
muted='#4a6465'
blue='#087e9a'
orange='#b24721'
sheet=Image.new('RGB',(3200,1740),'#f6f7f2')
paint=ImageDraw.Draw(sheet)

def words(x,y,s,size=30,fill=ink,anchor=None):
    paint.text((x,y),s,font=ImageFont.truetype(font_path,size),fill=fill,anchor=anchor)

words(100,60,'冬日假面舞会   /   大学路全段轨道总平面',68)
words(104,159,'160 m 底图范围   ·   8 个独立区段   ·   16 条细线轨   ·   每段 2 条 / 轨距 2.4 m',34,muted)
paint.line((104,235,3094,235),fill='#99aa9f',width=2)

# Render directly into a pixel buffer. Clip CAD proxy shapes to the plan frame.
scale=17.5
plan=Image.new('RGB',(2800,1050),'#eef0e9')
draw=ImageDraw.Draw(plan)
ox,oy=198,276
def xy(x,y):
    return (round(x*scale),round((60-y)*scale))
def point(x,y,r,fill,outline=None,width=1):
    a,b=xy(x,y)
    draw.ellipse((a-r,b-r,a+r,b+r),fill=fill,outline=outline,width=width)
def shape(pts,fill,outline,width=1):
    draw.polygon([xy(*p) for p in pts],fill=fill,outline=outline,width=width)

for key,fill,outline in [('walk','#faf8ec','#bec7b8'),('road','#dbe3e1','#a7b6b3'),('buildings','#b0bcb3','#748981')]:
    for pts in site[key]:
        shape(pts,fill,outline,2)
for t in site['trees']:
    point(*t['pos'],round(t['r']*scale),None,'#a8bcaa',2)
for key,fill,outline in [('pits','#d9e3cb','#849c86'),('facilities','#a7b8b4','#738584'),('furniture','#c5c7b7','#899383'),('spillout','#e8d5b6','#b19977')]:
    for pts in site[key]:
        shape(pts,fill,outline)
for t in site['trees']:
    point(*t['pos'],round(t['trunkRadius']*scale),'#637f66')

# Indicate the original cross street and proposed gaps as part of the site layout.
for xx in (20,35,50,65,80,95,110,125,140):
    a,b=xy(xx,27.08)
    draw.line((a-40,b,a+42,b),fill='#b1c2bd',width=2)
for seg in rails:
    a,b=seg['x']
    for y in seg['y']:
        color=orange if y==seg['service'] else blue
        draw.line((*xy(a,y),*xy(b,y)),fill='#f7faf7',width=12)
        if color==orange and seg['mode']=='staging':
            a_px, yy=xy(a,y)
            b_px, _=xy(b,y)
            for xx in range(a_px,b_px,24):
                draw.line((xx,yy,min(xx+14,b_px),yy),fill=color,width=5)
        else:
            draw.line((*xy(a,y),*xy(b,y)),fill=color,width=5)
        for x in (a,b): point(x,y,5,'white',color,3)
    if seg['mode']=='service':
        point(seg['station'],seg['service'],10,'#fff6da',orange,4)
    hi=seg['service']>30
    label_x=(a+b)/2
    label_y=48 if hi else 8
    a1,b1=xy(label_x,label_y)
    a2,b2=xy(seg['station'],seg['service'])
    draw.line((a1,b1+27 if hi else b1-27,a2,b2-12 if hi else b2+12),fill='#596e64',width=2)
    draw.rounded_rectangle((a1-28,b1-27,a1+28,b1+27),radius=8,fill='#183238')
    draw.text((a1,b1),seg['id'],font=ImageFont.truetype(font_path,29),fill='white',anchor='mm')
for x,y,tag in [(135,37.1,'P1'),(140.5,39.5,'P2'),(146,39.5,'P3')]:
    if tag!='P2': point(x,y,7,'white',ink,3)
    xx,yy=xy(x,y)
    draw.text((xx+12,yy+17),tag,font=ImageFont.truetype(font_path,18),fill=ink,anchor='lt')
sheet.paste(plan,(ox,oy))
paint.rectangle((ox,oy,ox+plan.width,oy+plan.height),outline='#85988e',width=2)
words(ox+28,oy+502,'大学路',32,muted)
words(ox+790,oy+502,'路口断开',25,muted)
words(ox+2725,oy+52,'+X →',31,ink,anchor='ra')
words(ox+2725,oy+91,'局部模型轴',21,muted,anchor='ra')
for x in range(0,161,20):
    a=ox+round(x*scale)
    paint.line((a,oy+1050,a,oy+1067),fill='#6b8277',width=2)
    words(a,oy+1072,f'{x} m',23,muted,anchor='ma')
for x,w,s,c in [(202,72,'转运轨',blue),(515,72,'服务轨',orange)]:
    paint.line((x,1440,x+w,1440),fill=c,width=5)
    words(x+w+18,1421,s,28,ink)
paint.ellipse((828,1430,848,1450),fill='#fff6da',outline=orange,width=4)
words(866,1421,'停留工位',28)
paint.rectangle((1104,1427,1150,1453),fill='#e8d5b6',outline='#b19977')
words(1170,1421,'外摆',28)
paint.ellipse((1347,1424,1377,1454),outline='#a8bcaa',width=2)
paint.ellipse((1358,1435,1366,1443),fill='#637f66')
words(1396,1421,'树冠 / 树干',28)
words(2988,1421,'虚线：候场预留，暂不降杆   /   横向轨 0 条',28,ink,anchor='ra')
paint.line((198,1483,2998,1483),fill='#aebdb2',width=2)
for i,seg in enumerate(rails):
    x=198+(i%4)*711
    y=1502+(i//4)*65
    a,b=seg['x']
    words(x,y,seg['id'],32,blue)
    words(x+45,y+2,f'X {a:g}–{b:g} m   ·   双轨长各 {b-a:g} m',28)
words(199,1683,'底图：大学路 Rhino 提取数据。轨道为平面候选布置，树冠净高、支点和组团扫掠范围需现场复核。',25,muted)
sheet.save(folder/'01-大学路全段滑轨总平面.png',dpi=(200,200))
