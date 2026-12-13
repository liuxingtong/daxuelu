/* Axis-aligned cable graph in the original daxuelu meter coordinate system. */
(function(root){
  const stations=[74,84,96,108], rows=[36.2,37.2], edges=[];
  for(const y of rows)for(let i=1;i<stations.length;i++)edges.push([[stations[i-1],y],[stations[i],y]]);
  for(const x of stations)edges.push([[x,rows[0]],[x,rows[1]]]);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function project(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));return [a[0]+t*dx,a[1]+t*dy];}
  function onCable(p){return edges.some(([a,b])=>dist(project(p,a,b),p)<1e-6);}
  function path(start,end){
    if(!onCable(start)||!onCable(end))return null;
    const key=p=>p.map(v=>v.toFixed(7)).join(','), nodes=new Map();
    function add(p){const k=key(p);if(!nodes.has(k))nodes.set(k,{p,neighbors:[]});return k;}
    for(const [a,b] of edges){
      const points=[a,b,...[start,end].filter(p=>dist(project(p,a,b),p)<1e-6)].sort((p,q)=>dist(a,p)-dist(a,q));
      for(let i=1;i<points.length;i++){const u=add(points[i-1]),v=add(points[i]);if(u!==v){nodes.get(u).neighbors.push([v,dist(points[i-1],points[i])]);nodes.get(v).neighbors.push([u,dist(points[i-1],points[i])]);}}
    }
    const source=key(start),target=key(end),cost=new Map([[source,0]]),prev=new Map(),open=new Set(nodes.keys());
    while(open.size){let u=null,best=Infinity;for(const k of open)if((cost.get(k)??Infinity)<best){best=cost.get(k);u=k;}if(u===null)break;open.delete(u);if(u===target)break;for(const [v,d] of nodes.get(u).neighbors){if(best+d<(cost.get(v)??Infinity)){cost.set(v,best+d);prev.set(v,u);}}}
    if(!cost.has(target))return null;
    const points=[];let k=target;while(k){points.unshift(nodes.get(k).p);if(k===source)break;k=prev.get(k);}
    return {points,length:cost.get(target)};
  }
  function dock(person,start){
    const desired=[person.x,person.y-.65];
    const options=edges.map(([a,b])=>project(desired,a,b)).filter(p=>Math.abs(person.x-p[0])<=.55&&person.y-p[1]>=.25&&person.y-p[1]<=1.05).map(p=>({point:p,route:path(start,p),error:dist(p,desired)})).filter(o=>o.route);
    options.sort((a,b)=>(a.error+a.route.length*.015)-(b.error+b.route.length*.015));return options[0]??null;
  }
  root.CableRouting={edges,stations,rows,dist,project,onCable,path,dock};
  if(typeof module!=='undefined')module.exports=root.CableRouting;
})(typeof window==='undefined'?globalThis:window);
