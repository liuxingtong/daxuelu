/* Simulation mechanics only. Physiological demand remains in the original v44. */
(function(root){
 const R=root.CableRouting||(typeof require!=='undefined'?require('./routing.js'):null);
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function random(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
 function inside(p,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
 function makeNavigation(site){
  const boxes=polys=>polys.map(poly=>({poly,b:[Math.min(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[1]))]}));
  const walks=boxes(site.walk),obstacles=boxes(site.obstacles),buildings=boxes(site.buildings);
  const contains=(p,items)=>items.some(o=>p[0]>=o.b[0]&&p[0]<=o.b[2]&&p[1]>=o.b[1]&&p[1]<=o.b[3]&&inside(p,o.poly));
  function valid(p){if(p[0]<72||p[0]>110||p[1]<35.25||p[1]>39.25)return false;if(!contains(p,walks)||contains(p,obstacles)||contains(p,buildings))return false;return !site.trees.some(t=>R.dist(p,t.pos)<t.trunkRadius+.22);}
  const cells=[],lookup=new Map(),key=(x,y)=>x+','+y;
  for(let x=0;x<=76;x++)for(let y=0;y<=8;y++){const p=[72+x*.5,35.25+y*.5];if(valid(p)){const cell={p,x,y,index:cells.length,neighbors:[]};cells.push(cell);lookup.set(key(x,y),cell);}}
  for(const cell of cells)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=lookup.get(key(cell.x+dx,cell.y+dy));if(n&&[.25,.5,.75].every(t=>valid([cell.p[0]+(n.p[0]-cell.p[0])*t,cell.p[1]+(n.p[1]-cell.p[1])*t])))cell.neighbors.push(n.index);}
  function nearest(p){return cells.reduce((a,b)=>!a||R.dist(b.p,p)<R.dist(a.p,p)?b:a,null);}
  function path(a,b){const start=nearest(a),end=nearest(b);if(!start||!end)return[];const queue=[start.index],prev=new Map([[start.index,null]]);for(let i=0;i<queue.length;i++){const u=queue[i];if(u===end.index)break;for(const v of cells[u].neighbors)if(!prev.has(v)){prev.set(v,u);queue.push(v);}}if(!prev.has(end.index))return[];const points=[];let k=end.index;while(k!==null){points.unshift(cells[k].p.slice());k=prev.get(k);}return points;}
  return {valid,cells,path};
 }
 function makeCrowd(count,seed,nav){const rng=random(seed),pick=arr=>arr[Math.floor(rng()*arr.length)],people=[];
  const close=nav.cells.filter(c=>!!R.dock({x:c.p[0],y:c.p[1]},[74,36.2]));
  for(let i=0;i<count;i++){
   const walking=i%3!==0,cell=pick(walking?nav.cells:close.length?close:nav.cells);
   const p={id:'P'+String(i+1).padStart(2,'0'),x:cell.p[0],y:cell.p[1],pose:walking?'walk':i%2?'stand':'lean',outer:pick(['thin','jacket','coat','puffer']),legs:pick(['light','thick','thermal']),shoes:pick(['thin','boots']),hat:rng()<.4,scarf:rng()<.4,gloves:rng()<.35,mask:rng()<.25,ageYears:Math.round(18+rng()*60),bmi:Math.round(18+rng()*11),height:1.53+rng()*.33,minutes:2+rng()*43,windFactor:.4+rng()*.6,backrest:i===9?'yes':'no',consent:pick(['unknown','unknown','yes','no']),action:pick(['follow','waiting','browsing','working']),role:pick(['passer','shopper','staff','courier','resident']),psy:pick(['neutral','rest','quiet','company']),report:pick(['none','none','hands','feet','back']),wet:'dry',symptom:'none',hold:35+rng()*65,pace:.55+rng()*.85,heading:0,phase:rng()*6.28,path:[],seed:Math.floor(rng()*1e9),manual:false,servedUntil:0};
   if(!walking&&i%4===3)p.pose='sit';if(p.pose==='walk'){p.action='follow';p.backrest='no';p.path=nav.path([p.x,p.y],pick(nav.cells).p);}
   people.push(p);
  }return people;
 }
 const SCENARIOS={quiet:{name:'低活跃街段',count:6,description:'6 人疏散分布，少量慢行与较长静止停留；机器人关注稀疏需求。'},traffic:{name:'通车与流动通行',count:24,description:'24 人中 20 人以穿行为主，少量短暂停留；车行道保留，机器人不追随行走者贴附。'},queue:{name:'店前等候',count:18,description:'18 人中 12 人沿店前带形成等候队列，6 人流动经过；等候时间和衣物差异参与排序。'},event:{name:'集市活动',count:24,description:'24 人在三处活动节点聚集、浏览与移动；同伴/邻近位置不替代每个人的独立需求。'},dispersal:{name:'活动结束撤场',count:18,description:'18 人混合搬运作业、行走离开与等候；手工作业通过 v44 活动项影响局部需求。'}};
 function makeSceneCrowd(scene,seed,nav){
  const config=SCENARIOS[scene]||SCENARIOS.queue,rng=random(seed+Object.keys(SCENARIOS).indexOf(scene)*7919),people=makeCrowd(config.count,seed,nav),used=new Set();
  function place(p,xy){const cells=nav.cells.filter(c=>!used.has(c.index)).sort((a,b)=>R.dist(a.p,xy)-R.dist(b.p,xy));const cell=cells[0];used.add(cell.index);p.x=cell.p[0];p.y=cell.p[1];p.home=cell.p.slice();}
  people.forEach((p,i)=>{
   p.scene=scene;p.group='flow';p.home=[p.x,p.y];p.backrest='no';
   let walking=true;
   if(scene==='quiet'){walking=i<3;p.pose=walking?'walk':i%2?'lean':'stand';p.hold=50+rng()*80;p.pace=.5+rng()*.35;p.action=walking?'follow':'waiting';}
   if(scene==='traffic'){walking=i<20;p.pose=walking?'walk':'stand';p.hold=5+rng()*10;p.pace=.9+rng()*.5;p.action='follow';}
   if(scene==='queue'){walking=i>=12;p.pose=walking?'walk':i%3===0?'lean':'stand';p.action=walking?'follow':'waiting';p.hold=60+rng()*100;p.group=walking?'flow':'queue';if(!walking)place(p,[77+i*1.7,37.75]);}
   if(scene==='event'){walking=i%2===0;p.pose=walking?'walk':i%3===0?'lean':'stand';p.action='browsing';p.role='shopper';p.hold=15+rng()*45;p.pace=.45+rng()*.5;p.group='activity';place(p,[[80,37.25],[93,37.75],[104,37.75]][i%3].map((v,k)=>v+(rng()-.5)*(k?1.2:3)));}
   if(scene==='dispersal'){walking=i>=6&&i<15;p.pose=walking?'walk':i<6?'stand':'lean';p.action=i<6?'working':walking?'follow':'waiting';p.role=i<6?'staff':'passer';p.group=i<6?'work':'flow';p.hold=20+rng()*55;p.pace=.8+rng()*.6;}
   if(!walking)p.heading=Math.PI;
   p.path=walking?nav.path([p.x,p.y],nav.cells[Math.floor(rng()*nav.cells.length)].p):[];
  });return people;
 }
 function dwell(p,rng){
  const scene=p.scene;
  p.pose=rng()<.55?'lean':'stand';
  p.action=scene==='event'?'browsing':scene==='dispersal'&&p.group==='work'?'working':'waiting';
  p.hold=scene==='traffic'?4+rng()*10:scene==='queue'?45+rng()*80:scene==='quiet'?40+rng()*80:20+rng()*45;
  if(scene==='traffic')p.pose='stand';p.heading=Math.PI;
 }
 function stepPerson(p,dt,nav){
  p.minutes=Math.min(60,p.minutes+dt/60);p.phase+=dt*p.pace*5;
  if(p.manual&&p.pose!=='walk')return;
  if(p.pose!=='walk'){p.hold-=dt;if(p.hold>0)return;p.pose='walk';p.backrest='no';p.action=p.scene==='event'?'browsing':'follow';p.path=[];}
  if(!p.path.length){const rng=random(++p.seed);let dest=nav.cells[Math.floor(rng()*nav.cells.length)].p;if(p.group==='queue'&&p.home&&R.dist([p.x,p.y],p.home)>2&&rng()<.7)dest=p.home;p.path=nav.path([p.x,p.y],dest);if(p.path.length<3){dwell(p,rng);return;}}
  let budget=p.pace*dt;
  while(budget>0&&p.path.length){const end=p.path[0],d=R.dist([p.x,p.y],end);if(d<1e-8){p.path.shift();continue;}const t=Math.min(1,budget/d),next=[p.x+(end[0]-p.x)*t,p.y+(end[1]-p.y)*t];if(!nav.valid(next)){p.path=[];break;}p.heading=Math.atan2(end[0]-p.x,-(end[1]-p.y));p.x=next[0];p.y=next[1];budget-=d*t;if(t===1)p.path.shift();}
  if(!p.path.length){const rng=random(++p.seed);if(p.scene==='traffic'&&rng()<.85){p.pose='walk';}else dwell(p,rng);}
 }
 function bodyNodes(p,phase=0){
  const out=[],s=(p.height||1.72)/1.72,width=clamp(1+((p.bmi||22)-22)*.012,.9,1.16),sit=p.pose==='sit',lean=p.pose==='lean',walk=p.pose==='walk',drop=sit?-.38:0;
  function add(id,name,zone,x,y,z,source=null){const leg=['thigh','calf','feet'].includes(zone),side=x<0?-1:1;if(walk){if(leg){z+=Math.sin(phase+side*1.2)*(zone==='thigh'?.13:.22);y+=zone==='feet'?Math.max(0,Math.cos(phase+side*1.2))*.1:0;}else if(zone==='arms'||zone==='hands')z-=Math.sin(phase+side*1.2)*.14;}if(sit&&leg){z+=zone==='thigh'?.22:.4;y+=zone==='thigh'?-.24:0;}else y+=drop;if(lean&&y>.8)z+=(y-.8)*.10;out.push({id,name,zone,pos:[x*s*width,y*s,z*s],source:source||zone});}
  add('head','头顶','head',0,1.76,0,'head');add('face','面部','face',0,1.65,.095,'face');add('neck','颈前','neck',0,1.49,.07,'neck');add('neckBack','颈后','neck',0,1.49,-.065,'neck');
  add('chest','胸前','chest',0,1.37,.105,'chest');add('abdomen','腹部','chest',0,1.14,.105,'chest');add('back','上背','back',0,1.32,-.125,'back');add('lumbar','腰背','back',0,1.01,-.12,'lumbar');
  for(const [side,sign,cn] of [['L',-1,'左'],['R',1,'右']]){
   for(const [suffix,name,x,y,z,source] of [['shoulder','肩',.22,1.43,0,'shoulder'],['elbow','肘',.29,1.15,.02,'elbow'],['forearm','前臂',.30,1.02,.04,'elbow']])add(suffix+side,cn+name,'arms',sign*x,y,z,source+side);
   add('hand'+side,cn+'手','hands',sign*.31,.86,.12,'hand'+side);
   add('hip'+side,cn+'髋','pelvis',sign*.16,.92,0,'seat'+side);add('seat'+side,cn+'臀','pelvis',sign*.115,.85,-.10,'seat'+side);
   add('thigh'+side,cn+'大腿','thigh',sign*.13,.68,-.04,'thigh'+side);
   add('knee'+side,cn+'膝','calf',sign*.13,.47,.035,'calf'+side);add('calf'+side,cn+'小腿','calf',sign*.13,.30,-.035,'calf'+side);add('ankle'+side,cn+'踝','feet',sign*.13,.12,.015,'foot'+side);add('foot'+side,cn+'足','feet',sign*.13,.07,.12,'foot'+side);
  }return out;
 }
 function nodeValues(nodes,demand,dock,p){return nodes.map(n=>{
  const zone=demand?.zones?.find(z=>z.id===n.zone),source=demand?.points?.find(z=>z.id===n.source);const heat=zone?.heat??source?.heat??0,contact=zone?.contact??source?.contact??0;
  const supported=!!(zone?.supported||source?.supported),isBack=n.zone==='back',height=n.pos[1],limits=n.id.startsWith('lumbar')?[.55,1.15]:[.8,1.5];
  const heightFit=Math.max(0,1-Math.max(limits[0]-height,height-limits[1],0)/.35),poseFit=p.pose==='lean'?1:p.pose==='sit'?.65:.82;
  const spatialFit=isBack&&dock?heightFit*Math.max(0,1-dock.error/.8)*poseFit:0;
  return {...n,heat,contact,supported,spatialFit,heatFit:heat*spatialFit,contactFit:contact*spatialFit};
 });}
 function candidate(p,demand,robot,elapsed){
  const dock=R.dock(p,robot),nodes=nodeValues(bodyNodes(p),demand,dock,p),service=nodes.filter(n=>n.zone==='back');
  const mean=k=>service.reduce((sum,n)=>sum+n[k],0)/Math.max(1,service.length);
  const factors=[demand.heat,demand.contact,mean('heatFit'),mean('contactFit'),dock?Math.max(0,100*(1-dock.route.length/55)):0];
  const reason=p.declined||p.consent==='no'?'拒绝接触服务':demand.severity==='assist'?'v44：人工协助优先':demand.severity==='shelter'?'v44：先整体遮护':!dock?'悬索服务范围不可达':p.pose==='walk'?'行走中，保留热需求，暂停贴附':p.backrest==='yes'?'已有背靠，不重复支撑':p.servedUntil>elapsed?'刚完成服务，轮候复核':factors[3]<=0?'无剩余背腰接触需求':'';
  const score=factors.reduce((sum,n,i)=>sum+n*[.2,.15,.25,.3,.1][i],0);
  return {p,demand,dock,nodes,factors,score,reason,eligible:!reason};
 }
 function chooseTarget(rows,current){const eligible=rows.filter(r=>r.eligible).sort((a,b)=>b.score-a.score),held=eligible.find(r=>r.p.id===current),best=eligible[0];return held&&best.score<held.score+8?held:best??null;}
 function isServiceActive(p,row,robot,status){if(!row?.eligible||!status.arrived||status.target!==p.id||status.accepted!==p.id||p.pose==='walk'||p.backrest==='yes'||p.consent==='no'||p.declined)return false;const dock=R.dock(p,robot);return !!dock&&R.dist(robot,dock.point)<=.05;}
 function applyCoverage(nodes,options={}){const permitted=options.eligible&&options.active;return nodes.map(n=>{const fit=permitted?clamp(n.spatialFit||0,0,1):0,heatCoverage=fit*clamp(options.heatEfficiency??.75,0,1),contactCoverage=fit*clamp(options.contactEfficiency??.9,0,1);return {...n,heatCoverage,contactCoverage,heatMet:n.heat*heatCoverage,contactMet:n.contact*contactCoverage,heatGap:n.heat*(1-heatCoverage),contactGap:n.contact*(1-contactCoverage)};});}
 function coverageSummary(nodes,demand){const result={heat:0,contact:0,heatGap:0,contactGap:0,heatMet:0,contactMet:0};let total=0;for(const [zone,weight]of Object.entries(demand.weights||{})){const group=nodes.filter(n=>n.zone===zone);if(!group.length)continue;total+=weight;for(const key of Object.keys(result))result[key]+=weight*group.reduce((sum,n)=>sum+(n[key]||0),0)/group.length;}if(total)for(const key of Object.keys(result))result[key]/=total;return result;}
 root.RobotSimulation={random,inside,makeNavigation,makeCrowd,makeSceneCrowd,SCENARIOS,stepPerson,bodyNodes,nodeValues,candidate,chooseTarget,isServiceActive,applyCoverage,coverageSummary,clamp};
 if(typeof module!=='undefined')module.exports=root.RobotSimulation;
})(typeof window==='undefined'?globalThis:window);
