# coding: utf-8
"""Compose the assembled raster image with a geometrically explicit pivot diagram."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
out=Path(__file__).resolve().parent
picture=Path('/Users/edy/.codex/generated_images/01a1eea8-f49c-7b82-a725-0a8e547e2a8e/exec-3190479b-3420-4cf4-86d9-1fbf7df70999.png')
im=Image.new('RGB',(2300,1500),'#f5f6f0')
draw=ImageDraw.Draw(im)
ink='#16383f'
blue='#197891'
amber='#a96030'
muted='#537075'
def text(x,y,s,n=35,c=ink,anchor=None):
    draw.text((x,y),s,font=ImageFont.truetype('/System/Library/Fonts/PingFang.ttc',n),fill=c,anchor=anchor)
def line(pts,c=muted,w=3):
    draw.line(pts,fill=c,width=w,joint='curve')
def oval(x,y,r,c,b=ink):
    draw.ellipse((x-r,y-r,x+r,y+r),fill=c,outline=b,width=3)
def call(target,elbow,end,label,c=ink):
    line([target,elbow,end],c,2)
    oval(*target,6,'#f8f9f2',c)
    text(end[0]+10,end[1],label,29,c,'lm')
def axis(a,b,col):
    dx,dy=b[0]-a[0],b[1]-a[1]
    for i in range(18):
        line([(a[0]+dx*i/18,a[1]+dy*i/18),(a[0]+dx*(i+.57)/18,a[1]+dy*(i+.57)/18)],col,2)

text(96,62,'冬日假面舞会   /   四面体机器人',28,muted)
text(96,114,'外接十字轴万向头',68)
text(2202,129,'V06',47,blue,'ra')
line([(96,224),(2204,224)],'#a9bcb8',2)
text(96,265,'装配近景',34)
text(1180,265,'双轴连接关系',34)
photo=Image.open(picture).convert('RGB').crop((0,0,700,1024))
photo.thumbnail((780,954),Image.Resampling.LANCZOS)
im.paste(photo,(106,320))
call((437,641),(596,600),(730,600),'周向回转座',blue)
call((486,815),(632,754),(730,754),'上叉',amber)
call((351,909),(621,979),(730,979),'下叉',blue)
call((331,1050),(558,1138),(730,1138),'接四面体顶点',ink)

ctr=(1643,779)
# X and Y are distinct 3D axes. Their screen projection is deliberately oblique.
x_axis=(222,-98);y_axis=(192,126)
def end(vec,sign=1):
    return (ctr[0]+vec[0]*sign,ctr[1]+vec[1]*sign)
x1,x2=end(x_axis,-1),end(x_axis)
y1,y2=end(y_axis,-1),end(y_axis)
axis((1180,984),(2115,570),amber)
axis((1210,495),(2110,1085),blue)
axis((1643,356),(1643,1188),'#8ba19d')
# Upper clevis grips opposite ends of the X trunnion; lower grips the Y pair.
line([x1,(x1[0],571),(1643,501),(x2[0],457),x2],'#ad8f7d',30)
line([y1,(y1[0],1049),(1643,1116),(y2[0],1160),y2],'#71949c',30)
line([(1643,501),(1643,388)],ink,22)
line([(1643,1116),(1643,1220)],ink,22)
line([x1,x2],amber,24)
line([y1,y2],blue,24)
for q,c in [(x1,amber),(x2,amber),(y1,blue),(y2,blue)]:
    oval(*q,22,'#eaf0ec',c)
oval(*ctr,24,'#e8eee8',ink)
call((1643,389),(1696,359),(1794,359),'Z 轴回转 ±360°',ink)
call(x2,(1929,622),(1987,622),'X 轴摆动',amber)
call(y2,(1918,964),(1987,964),'Y 轴摆动',blue)
call(ctr,(1490,795),(1220,795),'',ink)
text(1182,794,'十字轴',29,ink,'lm')
text(1643,1280,'X 与 Y 在机构上正交，图为斜投影。',27,muted,'ma')
line([(96,1365),(2204,1365)],'#a9bcb8',2)
text(96,1396,'伸缩吊杆 → 周向回转座 → 十字轴万向头 → 承力辐杆 → 内置中心球',35)
text(2200,1459,'机构示意  /  摆角、承载和止挡待校核',24,muted,'ra')
im.save(out/'外接十字轴万向头-V06.png',dpi=(200,200))
