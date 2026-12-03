// V10.4 owns collision envelopes and growth. V25 supplies the visible anatomy and demand overlay.
let linked = {people:[], pose:"stand", layer:"heat"};
let linkedProfile = null;
let linkedMappings = [];
let contactMappings = [];
let modelKey = "";
let renderedPeople = [];
const HEAT_MAP_DISTANCE = .84;
const HEAT_COLORS = [0x557984,0x8eb0b7,0xefad64,0xf76a59];
const COVER_ONLY = new Set(["head","face","neck"]);

function currentPersonIndex() {
  return activePeople.findIndex(person => person.kind === linked.pose);
}

function anatomyBounds(person) {
  const bounds = new __THREE_LIB__.Box3();
  for (const part of person.parts) {
    const ends = part.type === "ell" ? [part.c] : [part.a,part.b];
    const radii = part.type === "ell" ? part.r : Array(3).fill(part.r);
    for (const end of ends) {
      bounds.expandByPoint(v3(end.map((x,i)=>x-radii[i])));
      bounds.expandByPoint(v3(end.map((x,i)=>x+radii[i])));
    }
  }
  return bounds;
}

function makeAlignedBody(bodyPose, appearance) {
  const T = __THREE_LIB__;
  const person = buildV25Body(T,{...appearance,pose:bodyPose.kind});
  const root = new T.Group();
  root.add(person);
  const bounds = anatomyBounds(bodyPose);
  const original = new T.Box3().setFromObject(person);
  const scale = bounds.getSize(new T.Vector3()).y / original.getSize(new T.Vector3()).y;
  root.scale.setScalar(scale);
  if (bodyPose.mirror) root.scale.x *= -1;
  const origin = original.getCenter(new T.Vector3()).multiply(root.scale);
  root.position.copy(bounds.getCenter(new T.Vector3()).sub(origin));
  root.updateMatrixWorld(true);

  const zoneMeshes = {};
  root.traverse(mesh=>{
    const {zone,type} = mesh.userData;
    if (!zone || type || !mesh.geometry) return;
    mesh.geometry.computeBoundingBox();
    const position = mesh.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(mesh.matrixWorld);
    (zoneMeshes[zone] ??= []).push(position);
  });

  function anchors(zone, portion = "all") {
    let items = zoneMeshes[zone] || [];
    if (!items.length) return [];
    if (portion !== "all") {
      const midpoint = (Math.max(...items.map(p=>p.y)) + Math.min(...items.map(p=>p.y)))/2;
      items = items.filter(p=>portion==="upper" ? p.y >= midpoint : p.y <= midpoint);
    }
    const groups = ["hands","arms","thigh","calf","feet"].includes(zone)
      ? [items.filter(p=>p.x<bodyPose.x),items.filter(p=>p.x>=bodyPose.x)] : [items];
    return groups.filter(group=>group.length).map(group=>
      group.reduce((pos,p)=>pos.add(p),new T.Vector3()).divideScalar(group.length)
    );
  }

  function contactAnchors(id, zone) {
    const positions = anchors(zone,id==="shoulders" ? "upper" : id==="forearms" ? "lower" : "all");
    const offsets = {back:[0,.10,-.11],lumbar:[0,-.16,-.11],hug:[0,0,.11],seat:[0,-.08,0]};
    const offset = offsets[id];
    return offset ? positions.map(pos=>pos.add(v3(offset))) : positions;
  }
  return {root, anchors, contactAnchors};
}

function syncV25Models() {
  const bodyIndices = temporalMode ? [currentPersonIndex()] : activePeople.map((_,index)=>index);
  const distribution = bodyIndices.filter(i=>i>=0).map(i=>({
    i, body:activePeople[i], data:linked.people[i===currentPersonIndex() ? 0 : 1]
  })).filter(entry=>entry.data);
  const key = JSON.stringify([linkedProfile,distribution.map(({i,data})=>[i,data.appearance])]);
  if (modelKey !== key) {
    for (const entry of renderedPeople) {
      bodyGroup.remove(entry.root);
      entry.root.traverse(obj=>{obj.geometry?.dispose(); obj.material?.dispose();});
    }
    renderedPeople = distribution.map(({i, body, data})=>({i,...makeAlignedBody(body,data.appearance)}));
    modelKey = key;
  }
  return renderedPeople.map(entry=>({...entry,data:distribution.find(x=>x.i===entry.i).data}));
}

function placeAnchorMappings(anchor, moduleSolids, records, labels) {
  let index = -1, distance = Infinity;
  moduleSolids.forEach((solid,i)=>{
    const d = tetraDistanceToPoint(anchor,solid);
    if (d<distance) { index=i; distance=d; }
  });
  if (index>=0 && distance < HEAT_MAP_DISTANCE) records.push({index,distance,...labels});
}

function mapLinkedDemands(modules) {
  linkedMappings = [];
  contactMappings = [];
  const solids = modules.map(plainToTetra);
  for (const person of syncV25Models()) {
    const {data} = person;
    for (const zone of Object.values(data.zones)) {
      if (zone.level<2 || COVER_ONLY.has(zone.id)) continue;
      for (const anchor of person.anchors(zone.id)) placeAnchorMappings(anchor,solids,linkedMappings,
        {zone:zone.name,person:data.person,active:data.heating});
    }
    for (const row of Object.values(data.touch)) {
      if (!row.eligible) continue;
      for (const anchor of person.contactAnchors(row.id,row.zone)) placeAnchorMappings(anchor,solids,contactMappings,
        {zone:row.name,person:data.person,active:row.available});
    }
  }
  return new Set(linkedMappings.map(mapping=>mapping.index));
}

function moduleOverlay(index) {
  const layer = $("demandLayer").value;
  const records = layer === "heat" ? linkedMappings : layer === "attach" ? contactMappings : [];
  const hits = records.filter(record=>record.index===index);
  const active = hits.some(record=>record.active);
  const heat = layer === "heat";
  return {highlighted:hits.length>0,active,fill:heat ? (active?0xe85123:0xffa64d) : (active?0xbc8dff:0x9571ce),
    edge:heat ? 0xffcf8a : 0xe6d4ff};
}

function showAnchor(point,color,radius) {
  const T = __THREE_LIB__;
  const mesh = new T.Mesh(new T.SphereGeometry(radius,10,8),new T.MeshBasicMaterial({color}));
  mesh.position.copy(point);
  demandGroup.add(mesh);
}

const personLabels = new Map();
function labelPerson(person) {
  const T = __THREE_LIB__;
  const code = person.data.person;
  if (!personLabels.has(code)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 80;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = code==="A" ? "#18383e" : "#4b3b60";
    ctx.beginPath();
    ctx.arc(40,40,37,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 45px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(code,40,44);
    personLabels.set(code,new T.CanvasTexture(canvas));
  }
  const label = new T.Sprite(new T.SpriteMaterial({map:personLabels.get(code),depthTest:false}));
  const bounds = anatomyBounds(activePeople[person.i]);
  label.position.copy(bounds.getCenter(new T.Vector3()));
  label.position.y = bounds.max.y+.13;
  label.scale.set(.17,.17,1);
  demandGroup.add(label);
}

function drawV25Anchors() {
  for (const person of syncV25Models()) {
    if (!Object.keys(person.data.zones).length) continue;
    labelPerson(person);
    if ($("demandLayer").value === "heat") {
      for (const zone of Object.values(person.data.zones)) {
        for (const anchor of person.anchors(zone.id)) {
          showAnchor(anchor,HEAT_COLORS[zone.level],.018+.008*zone.level);
        }
      }
    } else {
      for (const row of Object.values(person.data.touch)) {
        if (!row.eligible) continue;
        for (const anchor of person.contactAnchors(row.id,row.zone)) {
          showAnchor(anchor,row.available?0xe6c5ff:0xa97ad6,row.available?.045:.031);
        }
      }
    }
  }
}

const drawCollisionBodies = drawBody;
drawBody = function() {
  for (const entry of renderedPeople) bodyGroup.remove(entry.root);
  if ($("demandLayer").value === "fit" || !linked.people.some(person=>Object.keys(person.zones).length)) {
    drawCollisionBodies();
    return;
  }
  clearGroup(bodyGroup);
  if (!$("showBody").checked) return;
  const attached = $("demandLayer").value === "attach";
  for (const person of syncV25Models()) {
    bodyGroup.add(person.root);
    person.root.traverse(mesh=>{
      const {zone,type,base} = mesh.userData;
      if (!base || !mesh.material) return;
      const matching = Object.values(person.data.touch).filter(row=>row.zone===zone && row.eligible);
      const color = attached ? (matching.length ? (matching.some(row=>row.available)?0xd9b6ff:0x9f79cc) : base)
        : (person.data.zones[zone] ? HEAT_COLORS[person.data.zones[zone].level] : base);
      mesh.material.color.set(color);
      mesh.material.transparent = true;
      mesh.material.depthWrite = false;
      mesh.material.opacity = zone ? (type ? .72 : .83) : .57;
    });
  }
};

function reportLinkedForm(step) {
  const targets = [...activeHeatModuleIndices];
  const highlighted = [...new Set(linkedMappings.filter(m=>m.active).map(m=>m.index))];
  const contacts = [...new Set(contactMappings.map(m=>m.index))];
  const activeContacts = [...new Set(contactMappings.filter(m=>m.active).map(m=>m.index))];
  const layer = $("demandLayer").value;
  const ids = indices=>indices.map(index=>"T"+(index+1)).join("、");
  const people = linked.people.map(person=>person.person+" "+(poseNames[person.pose]||person.pose)).join(" · ");
  const status = layer==="heat" ? (targets.length ? `加热候选 ${ids(targets)}${highlighted.length ? " · 启用 "+ids(highlighted) : ""}` : "无满足热分级与 0.84 m 阈值的候选")
    : layer==="attach" ? (contacts.length ? `贴附候选 ${ids(contacts)}${activeContacts.length ? " · 已核验 "+ids(activeContacts) : ""}` : "暂无满足姿态、占用与界面条件的贴附模块")
      : "人体安全包络、需求覆盖与承托锚点";
  $("linkedStatus").textContent = people+" · "+status;
  const paired = !temporalMode && activePeople.length > 1;
  const currentX = activePeople[currentPersonIndex()]?.x ?? 0;
  const primary = step.modules.map((tetra, i) => {
    const x = tetra.reduce((sum, p) => sum+p[0], 0)/4;
    const mappedA = [...linkedMappings,...contactMappings].some(hit=>hit.index===i&&hit.person==="A");
    return mappedA || activePeople.every(person=>Math.abs(x-currentX)<=Math.abs(x-person.x)) ? i : null;
  }).filter(i=>i!==null);
  parent.winterPlatform?.receiveForm({modules:step.modules,paired,primary,targets,highlighted,mappings:linkedMappings,
    contactMappings,contacts,activeContacts,layer});
}

const baseRenderStep = renderStep;
renderStep = function() {
  baseRenderStep();
  if (!history.length) parent.winterPlatform?.receiveForm({modules: [], targets: [], highlighted: [], mappings: [], contactMappings: [], contacts: []});
  if ($("demandLayer").value !== "fit" && history.length) {
    $("demandDiagnostics").textContent = $("demandLayer").value === "heat"
      ? "人体与色点同步显示 V25 各区域热等级。头脸、颈部优先用衣物遮护。橙色为候选，红橙为已启用。"
      : "紫色为符合姿态、占用和界面条件的贴附候选，亮紫表示已通过当次核验。";
  }
};

window.winterForms = {
  update(input) {
    linked = input;
    $("demandLayer").value = input.layer;
    if (linkedProfile !== input.profile) {
      linkedProfile = input.profile;
      const profile = morphologyProfiles.find(item => item.pose === input.profile);
      if (!profile) return;
      $("posePreset").value = profile.pose;
      $("clearance").value = clearance = profile.clear;
      $("band").value = bandMax = profile.band;
      $("cover").value = coverThreshold = profile.cover;
      $("clearVal").textContent = clearance.toFixed(2) + "m";
      $("bandVal").textContent = bandMax.toFixed(2) + "m";
      $("covVal").textContent = coverThreshold.toFixed(2) + "m";
      $("usePoint").checked = profile.point;
      $("useEdge").checked = profile.edge;
      $("useFace").checked = profile.face;
      configurePoseArrangement();
      $("modN").value = maxModules = profile.n;
      const preset = parent.winterCatalog?.[profile.pose];
      if (preset?.length) {
        history = preset;
        currentStep = history.length - 1;
        $("timeline").max = currentStep;
        $("status").textContent = `已生成 ${history.at(-1).modules.length} 个连续连接模块（当前原型范围 ${profile.min}–${profile.max}）`;
        $("seedDiagnostics").textContent = "已载入该原型的生成结果。重新生成可查看逐轮诊断。";
        $("growthDiagnostics").textContent = "已载入完整的生长步骤。";
        renderMini();
        renderStep();
        fitView();
      } else {
        generateConnectedEnvelope();
        if (!history.length) renderStep();
      }
    } else renderStep();
  }
};
$("demandLayer").value = "heat";
$("demandLayer").closest("label").hidden = true;
$("showDemand").checked = true;
$("morphFocus").checked = false;
$("posePreset").closest("label").hidden = true;
$("posePreset").disabled = true;
$("buildMorphLibrary").hidden = true;
$("buildMorphLibrary").disabled = true;
parent.winterPlatform?.formsReady();
