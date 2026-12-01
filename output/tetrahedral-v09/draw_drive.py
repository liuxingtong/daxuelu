# coding: utf-8
"""Dimension-free diagram of integrated geared drives."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
W,H=2440,1370
im=Image.new('RGB',(W,H),'#f5f6f0')
d=ImageDraw.Draw(im)
ink,muted,blue,amber='#17353d','#536d70','#227d94','#ad6235'
def t(x,y,s,n=33,c=ink,a=None):
 d.text((x,y),s,font=ImageFont.truetype('/System/Library/Fonts/PingFang.ttc',n),fill=c,anchor=a)
def line(pts,c=muted,w=3):
 d.line(pts,fill=c,width=w,joint='curve')
def box(x,y,w,h,fill='#fff',edge='#c2d2cf',r=14):
 d.rounded_rectangle((x,y,x+w,y+h),r,fill=fill,outline=edge,width=2)
def circle(x,y,r,fill,stroke=ink,w=2):
 d.ellipse((x-r,y-r,x+r,y+r),fill=fill,outline=stroke,width=w)
def leader(pts,label,x,y,c=ink):
 line(pts,c,2)
 circle(*pts[0],5,'#fff',c)
 t(x,y,label,28,c)
t(108,49,'冬日假面舞会  /  四面体机器人',28,muted)
t(108,97,'万向头内嵌双轴传动',69)
t(2318,114,'04',52,blue,'ra')
line([(108,199),(2320,199)],'#afc2bf',2)
box(108,241,600,905)
t(140,274,'竖轴回转与驱动位置',37)
nodes=[('固定滑车','供电、气源和上部承托'),('Z 轴回转座','控制中位 ±360°'),('细伸缩吊杆','电线随管走向顶点'),('内嵌 X 与 Y 驱动','电机、减速箱和齿轮位于叉内'),('顶点十字轴万向头','叉架和销轴承担重量')]
for i,(a,b) in enumerate(nodes):
 y=381+i*138
 box(144,y,525,98,'#eef5f2')
 t(169,y+11,a,30)
 t(169,y+55,b,24,muted)
 if i<4:
  line([(401,y+98),(401,y+130)],blue,3)
  d.polygon([(394,y+123),(408,y+123),(401,y+133)],fill=blue)

def pairpanel(x,y,c,title,owner,moving):
 box(x,y,1545,423)
 t(x+29,y+24,title,37,c)
 sx,sy=x+185,y+238
 tx,ty=x+1055,sy
 box(sx-111,sy-46,208,92,'#dce8e6',ink,8)
 box(sx+101,sy-37,107,74,'#cce0e1',ink,6)
 line([(sx+209,sy),(tx-111,sy)],ink,15)
 pr=35
 sr=79
 px=tx-104
 circle(px,ty,pr,c,c,3)
 circle(px,ty,12,'#f6f8f2',ink,3)
 # Teeth are exaggerated for legibility; the sector is centered on the trunnion.
 import math
 for k in range(9):
  a=math.radians(124+k*14)
  line([(tx+sr*math.cos(a),ty+sr*math.sin(a)),
        (tx+(sr+8)*math.cos(a),ty+(sr+8)*math.sin(a))],c,6)
 d.arc((tx-sr,ty-sr,tx+sr,ty+sr),116,244,fill=c,width=16)
 line([(tx-sr,ty),(tx+115,ty)],c,11)
 circle(tx,ty,21,'#f7f9f3',c,4)
 t(sx-8,sy-93,'电机',27,ink,'ma')
 t(sx+156,sy-93,'减速箱',27,ink,'ma')
 t(px,sy+61,'输出小齿轮',27,c,'ma')
 t(tx-26,sy-136,'扇形齿轮',27,c,'ma')
 t(tx+128,ty-14,moving,27,c)
 t(tx+128,ty+35,'与销轴同轴',24,muted)
 t(x+32,y+370,owner,26,muted)

pairpanel(770,241,amber,'X · 上叉内嵌驱动','固定端在上叉，扇形齿轮与十字件固定。','带动十字件')
pairpanel(770,723,blue,'Y · 下叉内嵌驱动','电机壳固定在下叉，扇形齿轮与十字件固定。','下叉相对摆动')
line([(108,1195),(2315,1195)],'#afc2bf',2)
t(108,1228,'两张摆轴图分别沿各自轴向剖开  /  X 与 Y 在实体中正交并相交',31,ink)
t(108,1295,'大学路  /  V09',24,muted)
t(2320,1295,'走线、负载和摆角需样机校核',24,muted,'ra')
im.save(Path(__file__).resolve().parent/'04-双轴内嵌齿轮传动.png',dpi=(200,200))
