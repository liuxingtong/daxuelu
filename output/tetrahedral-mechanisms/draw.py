from pathlib import Path
from itertools import combinations
from math import sqrt, sin, cos
from html import escape
import json
import csv

ROOT=Path(__file__).resolve().parent
SITE=json.loads((ROOT.parent/'street-agent-lab/model.json').read_text())
INK='#172b36'
MUTED='#536d78'
PALE='#dcebf0'
BLUE='#19778c'
ORANGE='#b2562f'
PAPER='#f8faf9'
GRAY='#b4c5c9'
WIDTH,HEIGHT=1200,804
out=[]
pages=[]

def add(s): out.append(s)
def line(x,y,u,v,c=INK,w=2,d=''):
    add(f'<line x1="{x:.2f}" y1="{y:.2f}" x2="{u:.2f}" y2="{v:.2f}" stroke="{c}" stroke-width="{w}" stroke-dasharray="{d}"/>')
def rect(x,y,w,h,fill='white',stroke=GRAY,r=0):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}"/>')
def circle(x,y,r,fill='white',stroke=INK,w=1.5):
    add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>')
def label(x,y,s,n=20,c=INK,anchor='start',weight=400):
    add(f'<text x="{x:.2f}" y="{y:.2f}" font-size="{n}" fill="{c}" text-anchor="{anchor}" font-weight="{weight}">{escape(s)}</text>')
def poly(ps,fill='none',stroke=INK,w=1.5,opacity=1):
    p=' '.join(f'{x:.2f},{y:.2f}' for x,y in ps)
    add(f'<polygon points="{p}" fill="{fill}" fill-opacity="{opacity}" stroke="{stroke}" stroke-width="{w}"/>')
def arrow(x,y,u,v,c=BLUE,w=2):
    line(x,y,u,v,c,w)
    dx,dy=u-x,v-y
    l=sqrt(dx*dx+dy*dy)
    a,b=dx/l,dy/l
    poly([(u,v),(u-10*a-4*b,v-10*b+4*a),(u-10*a+4*b,v-10*b-4*a)],c,c,1)
def call(px,py,x,y,s,c=MUTED):
    line(px,py,x,py,c,1)
    line(x,py,x,y-6,c,1)
    circle(px,py,3,c,c)
    label(x+6,y,s,17,c)
def dim(x,y,u,v,s):
    if y==v:
        line(x,y-8,x,y+8,BLUE,1); line(u,v-8,u,v+8,BLUE,1)
        line(x,y,u,v,BLUE,1); label((x+u)/2,y-10,s,16,BLUE,'middle')
    else:
        line(x-8,y,x+8,y,BLUE,1); line(u-8,v,u+8,v,BLUE,1)
        line(x,y,u,v,BLUE,1); label(x+13,(y+v)/2+5,s,16,BLUE)
def box(x,y,w,h,title):
    rect(x,y,w,h,'#ffffff','#d3e0e2',8)
    label(x+18,y+35,title,20,INK,weight=600)
def start(num,title,sub):
    out.clear()
    add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" width="{WIDTH}" height="{HEIGHT}" font-family="PingFang SC, Heiti SC, sans-serif">')
    add('<defs><radialGradient id="hub" cx="32%" cy="28%"><stop stop-color="#fff"/><stop offset="1" stop-color="#8aa5af"/></radialGradient><linearGradient id="skin" x2="1" y2="1"><stop stop-color="#f7ffff"/><stop offset="1" stop-color="#86b9c7"/></linearGradient><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="6" stroke="#7896a0" stroke-width="1"/></pattern></defs>')
    rect(0,0,WIDTH,HEIGHT,PAPER,PAPER)
    label(48,49,'冬日假面舞会  /  机械构造',17,BLUE,weight=600)
    label(48,109,title,43,INK,weight=600)
    label(49,143,sub,17,MUTED)
    label(1150,91,num,37,BLUE,'end',600)
    line(48,165,1152,165,GRAY,1)
    line(48,752,1152,752,GRAY,1)
    label(48,779,'大学路  /  方案深化  /  V02',14,MUTED)
    label(1152,779,'尺寸为设计输入  ·  节点待试验与校核',14,MUTED,'end')
def finish(name):
    add('</svg>')
    svg=''.join(out)
    (ROOT/(name+'.svg')).write_text(svg)
    pages.append(svg)

# Regular tetrahedron. Vertices A–D are shared by both unit types.
V=[(0,0,sqrt(2/3)),(-.5,-sqrt(3)/6,0),(.5,-sqrt(3)/6,0),(0,sqrt(3)/3,0)]
F=list(combinations(range(4),3))
def tetra(x,y,s,heat=False,angle=.38,deflate=False,tags=False):
    def proj(q):
        a,b,z=q
        return x+s*(a*cos(angle)-b*sin(angle)),y+s*((a*sin(angle)+b*cos(angle))*.53-z*.81)
    p=[proj(v) for v in V];h=proj(tuple(sum(a)/4 for a in zip(*V)))
    def face(f):
        q=[p[i] for i in f]
        cx,cy=[sum(c)/3 for c in zip(*q)]
        t=.8 if deflate else .96
        q=[(cx+(a-cx)*t,cy+(b-cy)*t) for a,b in q]
        path=f'M {q[0][0]} {q[0][1]}'
        for j,(a,b) in enumerate(q):
            u,v=q[(j+1)%3]
            mx,my=(a+u)/2,(b+v)/2
            k=-.06 if deflate else .12
            path+=f' Q {mx+(mx-cx)*k} {my+(my-cy)*k} {u} {v}'
        add(f'<path d="{path} Z" fill="url(#skin)" fill-opacity="{.12 if deflate else .37}" stroke="#82aeb9" stroke-width="1.2"/>')
    face((0,2,3));face((0,1,3));face((1,2,3));face((0,1,2))
    for i,j in combinations(range(4),2): line(*p[i],*p[j],GRAY,1,'3 5')
    for q in p: line(*h,*q,INK,max(1.15,s*.0058))
    circle(*h,max(4,s*.047),'url(#hub)',INK)
    if heat:
        face_points=[p[i] for i in (0,1,2)]
        cx,cy=[sum(c)/3 for c in zip(*face_points)]
        def inset(k): return [(cx+(a-cx)*k,cy+(b-cy)*k) for a,b in face_points]
        poly(inset(.68),'#f7eed8',ORANGE,2)
        poly(inset(.54),'#b57155',ORANGE,1)
    for q in p: circle(*q,max(3,s*.022),'#ebf2f3',INK)
    if tags:
        for (a,b),offset,tag in zip(p,[(8,-10),(-25,-3),(12,-4),(10,20)],'ABCD'):
            label(a+offset[0],b+offset[1],tag,15,BLUE,weight=600)
    return p,h

start('M01','两种四面体单元','共用四顶点、固定星形骨架和可拆膜片')
box(48,191,544,476,'A  普通单元')
box(608,191,544,476,'B  供热照明单元')
p,h=tetra(300,527,355,tags=True)
call(*h,370,427,'固定球枢纽')
call(*p[1],79,568,'顶点座')
p2,h2=tetra(865,527,355,True,tags=True)
call(866,413,980,391,'辐射热面',ORANGE)
call(898,474,984,501,'遮光 LED',ORANGE)
label(320,643,'设计边长 720 mm',16,BLUE,'middle')
label(880,643,'设计边长 720 mm',16,BLUE,'middle')
label(49,711,'正四面体高度 588 mm   /   球心至顶点 441 mm   /   四杆固定',17,MUTED)
finish('M01-units')

start('M02','单元剖面与光热分区','软皮充抽气  /  刚架维持几何  /  光热分开调节')
box(48,191,554,484,'A–A  膜片与气路')
box(619,191,533,484,'B–B  光热面盒')
for y,collapsed in [(365,False),(545,True)]:
    line(106,y,430,y,INK,4)
    for x in (106,430): circle(x,y,8,'#e4edef')
    rise=61 if not collapsed else 14
    add(f'<path d="M107 {y-6} Q268 {y-rise*2} 429 {y-6} Q268 {y+31} 107 {y-6} Z" fill="url(#skin)" fill-opacity=".65" stroke="{BLUE}" stroke-width="2"/>')
    label(118,y+45,'充气  /  鼓起' if not collapsed else '回抽  /  贴合',17,BLUE)
    line(410,y-12,474,y-12,BLUE,2)
    rect(474,y-35,70,45,PALE,BLUE,6)
    label(509,y-7,'阀组',16,BLUE,'middle')
line(509,375,509,510,BLUE,1,'5 5')
label(412,603,'泵与压力传感器',16,MUTED)
for i,(name,clr) in enumerate([('防触护罩','#dbeaec'),('辐射面与加热片','#b86e51'),('隔热与背板','#a9b9bd'),('空气隔层','#ffffff'),('独立气枕','#a7c9d4')]):
    y=279+i*57
    rect(654,y,257,24,clr,GRAY,3)
    call(873,y+12,936,y+18,name,ORANGE if i==1 else MUTED)
rect(654,581,257,18,'#fff0c6',ORANGE,3)
call(873,590,936,595,'独立 LED 与扩散罩',ORANGE)
label(49,714,'热 H0–H3  /  光 L0–L3  /  试验设定见构造表',17,MUTED)
finish('M02-sections')

start('M03','四顶点接口与外部关节','同一末端法兰可装刚性接头、外接关节或吊耳')
box(48,191,1104,308,'顶点连接  /  轴向剖视')
for x,w,h,fill in [(99,145,21,PALE),(244,68,65,GRAY),(312,63,88,PALE),(375,61,57,'#d2e0e2'),(545,61,57,'#d2e0e2'),(606,63,88,PALE),(669,68,65,GRAY),(737,125,21,PALE)]:
    rect(x,355-h/2,w,h,fill,INK,5)
line(84,355,883,355,MUTED,1,'8 5')
arrow(449,355,521,355,BLUE)
call(271,327,150,277,'杆端锁固')
call(354,390,321,443,'防转键及止口')
rect(560,314,12,54,'#e6b99f',ORANGE,2)
circle(566,310,6,'#fff3e8',ORANGE)
call(566,310,555,274,'俘获式锁销',ORANGE)
call(661,384,701,443,'锁闭状态检测')
rect(893,278,216,145,PAPER,GRAY,7)
circle(1000,351,39,PALE,INK,2)
for xx in (1000-25,1000+25): circle(xx,351,5,INK,INK)
rect(995,324,10,15,BLUE,BLUE)
label(1001,413,'接口端面',15,MUTED,'middle')
box(48,520,541,200,'刚性接头  /  定角')
box(610,520,542,200,'外接关节  /  单轴')
for x in (285,854):
    line(x-139,634,x-31,634,INK,8)
    line(x+30,634,x+129,634,INK,8)
    rect(x-38,610,76,48,PALE,INK,5)
rect(269,619,32,30,'url(#hatch)',INK,2)
circle(854,634,17,'#fff4e8',ORANGE,3)
line(854,598,854,670,ORANGE,1,'3 3')
arrow(898,646,911,622,ORANGE)
label(938,686,'电机＋制动',16,ORANGE)
line(907,650,930,675,ORANGE,1)
finish('M03-docking')

start('M04','悬索、刚性轨与伸缩吊杆','位移在轨上  /  升降在吊杆  /  姿态在末端')
box(48,191,703,527,'组团吊挂  /  立面')
box(767,191,385,527,'滑车与吊杆  /  局部剖视')
add('<path d="M80 254 Q359 300 721 254" stroke="#172b36" fill="none" stroke-width="3"/>')
for x,y in [(148,265),(290,275),(530,274),(661,260)]:line(x,y,x,305,INK,1.5)
line(80,322,721,322,INK,2.2)
rect(265,316,235,15,'#c2d9df',INK,5)
for x in (285,479): circle(x,322,6,'white')
for x in (300,461):
    rect(x-3,331,6,74,PALE,INK,2)
    rect(x-2,403,4,48,'white',INK,2)
    line(x,450,x,476,INK,1.2)
    line(x+10,331,x+10,476,ORANGE,1.1,'4 4')
left,_=tetra(300,563,130);right,_=tetra(461,563,130,True,angle=-.38)
a,b=left[2],right[1]
line(*a,*b,INK,2.4)
joint=((a[0]+b[0])/2,(a[1]+b[1])/2)
circle(*joint,5,'#fff4e8',ORANGE)
arrow(496,356,584,356)
call(465,399,548,434,'双伸缩吊杆')
call(473,447,548,499,'保险绳',ORANGE)
call(*joint,523,604,'外接关节')
label(83,683,'每组双点吊挂  ·  保持吊点间距',16,MUTED)
rect(800,278,313,76,PALE,INK,4)
rect(821,297,270,32,'white',INK,4)
line(825,307,1085,307,BLUE,1.5)
for x in (865,1047):circle(x,318,10,'#c4dbe1')
rect(877,330,159,27,GRAY,INK,5)
rect(931,357,50,125,'url(#hatch)',INK,5)
rect(943,462,26,97,PALE,INK,4)
rect(950,548,12,56,'white',INK,3)
line(956,366,956,563,BLUE,1.4,'4 3')
circle(956,608,8,'white',INK)
call(1053,306,1015,270,'封闭牵引索')
call(979,382,1001,414,'丝杠 / 制动')
call(969,516,1000,488,'防转套管')
dim(838,374,838,603,'z 行程')
label(801,670,'样机行程设定  600 mm',16,MUTED)
finish('M04-suspension')

start('M05','大学路轨道与停靠点','复用原 Rhino 提取底图  /  160 m 模型区间  /  +X 沿主街')
box(48,188,1104,254,'全段  /  试点位置')
box(48,456,1104,264,'试点局部  /  双轨同向平行，可分别双向往返')
def map_panel(key, x, y, scale, width, height, left, bottom, detailed):
    add(f'<defs><clipPath id="{key}"><rect x="{x}" y="{y}" width="{width}" height="{height}"/></clipPath></defs>')
    add(f'<g clip-path="url(#{key})">')
    def tr(q): return x+(q[0]-left)*scale,y+height-(q[1]-bottom)*scale
    styles=[('walk','#eff3ef','#c6d3ce'),('road','#dce3e4','#b9c7ca'),('buildings','#bac7c9','#8ca0a4')]
    if detailed: styles += [('pits','#d9e5d6','#acb9aa'),('furniture','#c6d1cc','#969f96'),('spillout','#e3d9c8','#b9a997'),('facilities','#bdcbd0','#91a9b2')]
    for group,fill,stroke in styles:
        for pts in SITE[group]: poly([tr(p) for p in pts],fill,stroke,.8)
    for tree in SITE['trees']:
        if detailed: circle(*tr(tree['pos']),tree['r']*scale,'none','#b7c9b6',.65)
        circle(*tr(tree['pos']),max(2.3,tree['trunkRadius']*scale),'#709778','#709778',.5)
    for yy,col in [(37.1,BLUE),(39.5,ORANGE)]:
        line(*tr((134,yy)),*tr((147,yy)),col,2.1)
        for xx in (134,147): circle(*tr((xx,yy)),4,'white',col,2)
    for xx,yy,tag in [(135,37.1,'P1'),(140.5,39.5,'P2'),(146,39.5,'P3')]:
        a,b=tr((xx,yy))
        circle(a,b,5,'white',INK,1.4)
        if detailed: label(a,b+(-10 if yy>38 else 21),tag,15,INK,'middle',600)
    if not detailed:
        a,b=tr((140.5,42))
        arrow(a-80,b+52,a-6,b+14);label(a-86,b+61,'双轨试点',15,BLUE,'end',600)
    else:
        a,b=tr((134,34.9));u,v=tr((147,34.9));dim(a,b,u,v,'13.0 m')
    add('</g>')
map_panel('overview',63,233,6.66,1074,194,0,12.5,False)
map_panel('detail',67,504,22,664,195,125,32.6,True)
line(761,507,761,699,GRAY,1)
for j,(name,detail,col) in enumerate([('X1  转运轨','Y = 37.1 m   /   P1 候场',BLUE),('X2  服务轨','Y = 39.5 m   /   P2 服务、P3 检修',ORANGE),('Y 向  0 条','路口断开，本期不跨轨',MUTED)]):
    yy=533+j*52
    label(779,yy,name,18,col,weight=600)
    label(779,yy+23,detail,15,MUTED)
label(779,690,'轨间距 2.4 m  /  坐标为底图局部值',15,BLUE)
finish('M05-site')

start('M06','全系统传动与调度','机械、电气和气路分开走  /  轨道按工位占用调度')
def chain(y,items,c):
    for i,(title,desc) in enumerate(items):
        x=48+i*283
        rect(x,y,255,79,'white','#cddbdd',6)
        label(x+15,y+31,title,19,c,weight=600)
        label(x+15,y+59,desc,16,MUTED)
        if i<3:arrow(x+258,y+40,x+281,y+40,c,1.5)
label(48,217,'水平与垂直运动',19,INK,weight=600)
chain(232,[('轨端电机','细径牵引索驱动滑车'),('滑车','轨上水平往返'),('伸缩吊杆','丝杠升降'),('外接关节','转动相邻单元')],BLUE)
label(48,363,'气路与电路',19,INK,weight=600)
chain(378,[('拖链供电','轨上走线'),('吊杆随动线束','机械接头旁独立插接'),('分路控制','气路与光热供电分支'),('执行端','换向阀 / LED / 加热片')],ORANGE)
label(48,509,'调度顺序',19,INK,weight=600)
chain(524,[('① 预留工位','占用锁＋设备匹配'),('② 收杆移行','抬高、合拢、到位锁止'),('③ 降杆展开','停稳后才允许开合'),('④ 光热服务','撤离后收拢、释放工位')],BLUE)
label(48,649,'锁止检测  ·  断电制动  ·  断热  ·  人工解除',17,MUTED)
label(48,680,'拼接只在检修位进行；两个组团接触时各自保持独立承托。',17,MUTED)
finish('M06-drive')

html='''<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><title>大学路 · 四面体机器人技术图册</title>
<style>@page{size:A3 landscape;margin:0}body{margin:0;background:#e4ebed}section{width:min(100%,1200px);margin:16px auto}svg{display:block;width:100%;height:auto}@media print{section{width:420mm;height:297mm;margin:0;display:grid;align-items:center;break-after:page}section:last-child{break-after:auto}}</style>'''
(ROOT/'技术图册.html').write_text(html+''.join('<section>'+p+'</section>' for p in pages))
