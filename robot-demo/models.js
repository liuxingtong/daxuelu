(function(root){
const $=id=>document.getElementById(id);
const names=['躯干包裹 / 上身加热','单人倚靠 / 背腰加热','头部上方加热','置物 / 手臂承托'];
const descriptions=['多向斜面围绕躯干，用途待确认。','最低的第二组，本轮模拟背腰支撑与加热。','头部周围的高位局部服务。','身前台面，可置物或承托前臂。'];
const anchors=[[.6109,-1.0654],[3.1657,-1.355],[5.9058,-.7167],[8.540,-1.5241]];
function makeModel(index,withPeople=true){
 const group=new THREE.Group(),a=anchors[index];
 for(const item of ROBOT_MODEL.groups[index].meshes){if(item.person&&!withPeople)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(item.vertices.flatMap(v=>[v[0]-a[0],v[2],-(v[1]-a[1])]),3));geometry.setIndex(item.indices);geometry.computeVertexNormals();const mat=new THREE.MeshStandardMaterial({color:item.person?0x8399a5:0xe4a066,roughness:.74,metalness:.03,side:THREE.DoubleSide,transparent:item.person,opacity:item.person?.42:1});group.add(new THREE.Mesh(geometry,mat));}
 for(const line of ROBOT_MODEL.groups[index].lines){const points=line.map(v=>new THREE.Vector3(v[0]-a[0],v[2],-(v[1]-a[1])));const geo=new THREE.BufferGeometry().setFromPoints(points);group.add(new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x5f7a89,transparent:true,opacity:.4})));}
 return group;
}
function setupScene(container,background){const scene=new THREE.Scene();scene.background=new THREE.Color(background);const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));container.appendChild(renderer.domElement);scene.add(new THREE.HemisphereLight(0xe8f5ff,0x607781,2));const sun=new THREE.DirectionalLight(0xffe4c4,2.5);sun.position.set(-4,8,4);scene.add(sun);return {scene,renderer};}
const galleryScenes=[];
function buildGallery(){
 if(galleryScenes.length)return;
 $('modelCards').innerHTML=names.map((n,i)=>`<article class="modelCard ${i===1?'selected':''}"><div class="modelView" id="model${i}"><span class="galleryTag">原模型 ${i+1} · 拖动旋转</span></div><div class="modelInfo"><h3>${n}</h3><p>${descriptions[i]}</p><small>${i===1?'本轮动态 demo':'形态预览 · 暂未启用独立服务逻辑'}</small></div></article>`).join('');
 names.forEach((n,i)=>{const container=$('model'+i),{scene,renderer}=setupScene(container,0xe7eff2),model=makeModel(i),camera=new THREE.PerspectiveCamera(34,1,.01,100);scene.add(model);const grid=new THREE.GridHelper(5,10,0xb8cbd4,0xd3dfe5);grid.position.y=-.52;scene.add(grid);camera.position.set(3,2,4.8);camera.lookAt(0,1.15,0);let last=null;container.onpointerdown=e=>{last=e.clientX;container.setPointerCapture(e.pointerId);};container.onpointermove=e=>{if(last!==null){model.rotation.y+=(e.clientX-last)*.01;last=e.clientX;}};container.onpointerup=()=>last=null;galleryScenes.push({container,scene,renderer,model,camera});});
}

function renderGallery(){if($('gallery').hidden)return;for(const g of galleryScenes){const w=g.container.clientWidth,h=g.container.clientHeight;g.renderer.setSize(w,h,false);g.camera.aspect=w/h;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);}}
root.RobotModels={makeModel,setupScene,buildGallery,renderGallery};
})(window);
