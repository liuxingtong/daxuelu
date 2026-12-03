const el = id => document.getElementById(id);
const profiles = {
  "single-time-stand-lean": ["单人 · 站立＋倚靠", ["stand", "lean"]],
  "single-time-stand-sit": ["单人 · 站立＋坐姿", ["stand", "sit"]],
  "single-time-all": ["单人 · 站立＋倚靠＋坐姿", ["stand", "lean", "sit"]],
  "stand-lean": ["双人 · 站立＋倚靠", ["stand", "lean"]],
  "sit-lean": ["双人 · 坐姿＋倚靠", ["sit", "lean"]],
  "sit-sit": ["双人 · 相对坐姿", ["sit"]]
};
const devicePresets = [
  {role:"店前站靠", trait:"驻锚型", anchor:.76, curiosity:.64, social:.45, cooperation:.46, entry:"上背或腰背的开放倚靠面，高度约 1.15 m。"},
  {role:"等候休息", trait:"试探型", anchor:.42, curiosity:.85, social:.55, cooperation:.48, entry:"侧向邀请，坐或站由使用者主动选择。"},
  {role:"多姿态停留", trait:"巡游型", anchor:.38, curiosity:.90, social:.52, cooperation:.56, entry:"站、靠、坐三种时段共用形态，保持开放退出方向。"},
  {role:"两人短停", trait:"社交型", anchor:.35, curiosity:.85, social:.86, cooperation:.66, entry:"一人站立、一人倚靠，两个入口保持可见。"},
  {role:"双人活动", trait:"协作型", anchor:.44, curiosity:.83, social:.90, cooperation:.72, entry:"一侧低位坐姿、一侧开放倚靠，双人需各自同意。"},
  {role:"相对坐谈", trait:"聚合型", anchor:.62, curiosity:.77, social:.88, cooperation:.82, entry:"两侧相对坐姿，保留中间与侧方退出通路。"}
];
window.winterCatalog = payload.catalog;
const devices = Object.entries(profiles).map(([id, [name]], index) => {
  const stages = payload.catalog[id];
  const {modules} = stages.at(-1);
  return {id, name, code:String(index+1).padStart(2,"0"), modules, ...devicePresets[index]};
});

function paintStudy(canvas, modules) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width, height = canvas.height;
  ctx.fillStyle = "#0d1815";
  ctx.fillRect(0,0,width,height);
  const project = ([x,y,z]) => [.83*x-.56*z, -.89*y+.25*x+.38*z, .49*x+.33*y+.74*z];
  const points = modules.flat().map(project);
  const bounds = [0,1].map(axis => [Math.min(...points.map(p=>p[axis])), Math.max(...points.map(p=>p[axis]))]);
  const scale = Math.min(...bounds.map(([lo,hi], axis)=>([width,height][axis]-22)/(hi-lo || 1)));
  const center = bounds.map(([lo,hi])=>(lo+hi)/2);
  const faces = [[0,1,2],[0,1,3],[0,2,3],[1,2,3]];
  const polygons = modules.flatMap((module,moduleIndex) => faces.map((face,i)=>{
    const vertices = face.map(j=>project(module[j]));
    return {vertices, depth:vertices.reduce((sum,p)=>sum+p[2],0)/3,
      fill:["#57ad8c63","#a4dec067","#6eac9b69","#c1ddbc70"][(i+moduleIndex)%4]};
  })).sort((a,b)=>a.depth-b.depth);
  for (const {vertices,fill} of polygons) {
    ctx.beginPath();
    for (const [x,y] of vertices) ctx.lineTo(width/2+(x-center[0])*scale,height/2+(y-center[1])*scale);
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.strokeStyle="#ceeedbc4";
    ctx.lineWidth=.7;
    ctx.fill();
    ctx.stroke();
  }
}

const scenes = {
  quiet: {label:"无人 / 低活跃", absent:true, speed:0, group:1, pose:"stand", profile:"single-time-stand-lean"},
  traffic: {label:"通行 / 流动", traffic:true, speed:1.45, group:1, pose:"stand", profile:"single-time-stand-lean"},
  queue: {label:"店前等候 / 排队", traffic:true, speed:0, group:3, pose:"lean", profile:"single-time-stand-lean"},
  event: {label:"临时集市 / 活动", speed:0, group:2, pose:"sit", profile:"sit-lean"},
  dispersal: {label:"活动结束 / 撤场", speed:.9, carry:true, group:2, pose:"stand", profile:"single-time-stand-sit"}
};
const phases = {
  anchored:"驻锚微浮", patrol:"微光巡游", scanning:"观察候选", yielding:"让行 / 暂停",
  approach:"侧前方接近", invite:"暖光邀约", blocked:"路径或空间不足", warming:"仅加热",
  merging:"同伴会合", deployed:"开放贴附入口", leaving:"退出 / 退让", cooldown:"解锁 / 静默"
};
const pitch = {
  quiet:"有效无人时不生成个人热任务；有人时保留安静、自主入口。",
  traffic:"移动时只展示侧向服务入口，停下后才重新评估。",
  queue:"从队列侧边提示，保留队序和继续通行的空间。",
  event:"活动外围提供入口，共享姿态需各自选择。",
  dispersal:"优先给搬运动线让路，停下后重查遮护和湿衣。"
};
const posture = [["stand","站立"],["lean","倚靠"],["sit","坐姿"]];
const formBlank = {modules: [], targets: [], highlighted: [], mappings: [], contactMappings: [], contacts: [], activeContacts: []};
const contactGrades = new Set(["潜在候选","优先候选","已主动选择"]);
const visualFields = ["outer","legs","shoes","hat","scarf","gloves","mask","age","body"];
const heatBands = q=>q>=180 ? 3 : q>=100 ? 2 : q>=55 ? 1 : 0;
let scene = "queue";
let profile = scenes[scene].profile;
let phase = {phase:"", excitement:1, misses:0};
let layer = "heat";
let updateFrame = 0;
let form = formBlank;
let ready = {street:false, forms:false};
let analysis;
let chosen = false;
let zoneFocus = "back";
let original = false;
let previousClimate = null;
let studyAPI = null, researchCase = null;

function addFields(container, entries) {
  for (const [id, label, values] of entries) {
    const control = document.createElement(Array.isArray(values[0]) ? "select" : "input");
    control.id = id;
    const wrapper = document.createElement("label");
    if (typeof values[0] === "boolean") {
      control.type = "checkbox";
      control.checked = values[0];
      wrapper.append(control, label);
    } else {
      if (control.matches("select")) {
        for (const [value, caption] of values) control.add(new Option(caption, value));
      } else {
        const [min, max, step, value] = values;
        Object.assign(control, {type:"number", min, max, step, value});
      }
      wrapper.append(label, control);
    }
    wrapper.htmlFor = id;
    el(container).append(wrapper);
    if (control.type === "number") control.addEventListener("input", () => {
      if (!Number.isFinite(control.valueAsNumber)) return;
      if (!updateFrame) updateFrame = requestAnimationFrame(()=>{
        updateFrame = 0;
        synchronize();
      });
    });
    control.addEventListener("change", () => {
      if (control.type === "number") control.value = number(id);
      if (id === "pose" && !profiles[profile][1].includes(value("pose"))) { selectDevice(defaultProfile()); return; }
      if (id === "pose" || id === "interface" || id === "permission") chosen = false;
      if (id === "absent" || id === "traffic") replay();
      else synchronize();
    });
  }
}
const value = id => el(id).value;
const checked = id => el(id).checked;
const number = id => Math.min(+el(id).max, Math.max(+el(id).min, el(id).valueAsNumber || 0));

addFields("fields", [
  ["pose","当前姿态",posture],["speed","当前步速 / m/s",[0,2,.05,0]],
  ["coat","上衣",[["jacket","普通冬装"],["thin","薄外套"],["coat","厚外套"],["puffer","羽绒服"]]],
  ["handUse","双手状态",[["free","双手空闲"],["phone","正在用手机"],["carry","携物 / 搬运"],["unknown","未知"]]],
  ["ta","气温 Ta / ℃",[-15,25,.5,4]],["tr","辐射温度 Tr / ℃",[-20,30,.5,2]],
  ["wind","人位风速 / m/s",[0,10,.1,2.5]],["rh","相对湿度 / %",[0,100,1,75]],
  ["interface","选择的贴附入口",T25_REGIONS.filter(x=>!x.excluded).map(x=>[x.id,x.name])],
  ["legs","下装",[["thick","普通冬裤"],["light","薄裤"],["thermal","保暖层"]]]
]);
addFields("checks", [
  ["gloves","戴手套",[false]],["absent","现场无人",[false]],["rain","有降雨",[false]],
  ["sheltered","有效遮护",[false]],["wet","湿衣",[false]],["assist","人工协助优先",[false]],["traffic","正常通车",[true]]
]);
addFields("detailFields", [
  ["ageYears","年龄 / 岁",[6,95,1,28]],["bmi","体型 BMI",[14,36,.5,22]],
  ["shoes","鞋袜",[["boots","冬季鞋袜"],["thin","薄鞋袜"]]],
  ["rainRate","降雨 / mm/h",[0,15,.1,1]],
  ["cue","观察到主动趋近",[["unknown","未记录"],...T25_REGIONS.filter(x=>!x.excluded).map(x=>[x.id,x.name])]],
  ["surfaceState","接触面条件",[["unknown","未核验"],["verified","已核验"],["wet","潮湿"]]],
  ["permission","贴附意愿",[["unknown","等待本人选择"],["no","明确拒绝"]]],
  ["exposure","人位风环境",[["person","当前输入为人位风速"],["estimate","背风估算（35%）"]]]
]);
addFields("detailChecks", [
  ["hat","戴帽子",[false]],["scarf","戴围巾",[false]],["mask","戴口罩",[false]],
  ["exit","已确认可自主退出",[true]],["contactHeat","贴附时启用候选加热",[true]]
]);
addFields("pairFields", [
  ["partnerCoat","第二位上衣",[["same","与当前人物相同"],["jacket","普通冬装"],["thin","薄外套"],["coat","厚外套"],["puffer","羽绒服"]]],
  ["partnerLegs","第二位下装",[["same","与当前人物相同"],["thick","普通冬裤"],["light","薄裤"],["thermal","保暖层"]]],
  ["partnerGloves","第二位手套",[["same","与当前人物相同"],["yes","戴手套"],["no","裸手"]]],
  ["partnerUse","第二位双手",[["same","与当前人物相同"],["free","双手空闲"],["phone","正在用手机"],["carry","携物 / 搬运"],["unknown","未知"]]]
]);
for (const button of document.querySelectorAll("[data-layer]")) button.onclick = () => {
  layer = button.dataset.layer;
  for (const other of document.querySelectorAll("[data-layer]")) other.setAttribute("aria-pressed",other===button);
  el("threeLegend").textContent = {
    heat:"人体蓝绿至红表示低至高 · 四面体橙色候选、红橙启用",
    attach:"紫色候选 · 亮紫已核验",
    fit:"几何生成采用人体安全包络、贴合需求和承托锚点"
  }[layer];
  sendForm();
};

addFields("deviceFields", [
  ["curiosity","好奇 / 主动",[0,1,.05,.85]],["anchorage","驻锚倾向",[0,1,.05,.45]],
  ["social","社交倾向",[0,1,.05,.85]],["cooperation","协作权重",[0,1,.05,.7]]
]);
addFields("contactChecks", [
  ["vehicle","车行冲突",[false]],["pressure","模拟压力异常",[false]],["partner","同伴独立同意",[false]]
]);

addFields("branchFields", [
  ["branchSource","时间工况",[["example","V25 场景示例"],["constant","当前恒定窗口"],["unknown","时间信息未知"]]],
  ["branchMinutes","恒定窗口 / min",[1,60,1,15]],["pathMeters","通行路径 / m",[1,180,1,30]],
  ["windDirection","风与移动方向",[["unknown","方向未知，计算范围"],["head","迎风"],["cross","横风"],["tail","顺风"]]],
  ["bareHands","排队手部覆盖",[["covered","保持当前覆盖"],["bare3","示例：3 分钟裸手"]]]
]);
el("saveClimate").onclick = () => {
  previousClimate = {...analysis.input.climate};
  el("snapshot").textContent = `已保存 Ta ${previousClimate.ta} ℃ · Tr ${previousClimate.tr} ℃ · v ${previousClimate.v} m/s`;
  synchronize();
};

for (const [id, {label}] of Object.entries(scenes)) {
  const button = document.createElement("button");
  button.dataset.scene = id;
  button.innerHTML = `<b>${V21_STATES[id].code}</b>${label}`;
  button.onclick = () => chooseScene(id);
  el("scenes").append(button);
  el("mapScene").add(new Option(V21_STATES[id].code+" "+label,id));
}
el("mapScene").onchange = () => chooseScene(value("mapScene"));
for (const [id, [name]] of Object.entries(profiles)) el("profile").add(new Option(name, id));
for (const device of devices) {
  const button = document.createElement("button");
  button.dataset.prototype = device.id;
  const canvas = document.createElement("canvas");
  canvas.width=225;
  canvas.height=140;
  canvas.setAttribute("aria-hidden","true");
  const heading = document.createElement("b");
  heading.innerHTML = `<span class="number">${device.code}</span>${device.name}`;
  const caption = document.createElement("small");
  caption.textContent = `${device.modules.length} 个四面体 · ${device.trait}`;
  button.append(canvas, heading, caption);
  button.onclick = () => selectDevice(device.id);
  el("formCatalog").append(button);
  paintStudy(canvas,device.modules);
}
el("profile").onchange = () => selectDevice(value("profile"));

function selectDevice(id) {
  if (id === profile) return;
  chooseProfile(id);
  const poses = profiles[id][1];
  if (!poses.includes(value("pose"))) {
    const pose = poses.includes("sit") ? "sit" : poses[0];
    el("pose").value = pose;
    const entry = T25_REGIONS.find(region => region.id === value("interface"));
    if (!entry?.postures.includes(pose)) {
      el("interface").value = {sit:"seat", lean:"back", stand:"hands"}[pose];
      zoneFocus = value("interface");
    }
  }
  chosen = false;
  synchronize();
  if (ready.street && !original) el("map").contentWindow.winterStreet.activate(id);
}

function chooseProfile(id) {
  el("profile").value = profile = id;
  const device = devices.find(x=>x.id===id);
  el("pairControls").hidden = !isPaired();
  for (const [field,key] of [["curiosity","curiosity"],["anchorage","anchor"],["social","social"],["cooperation","cooperation"]]) {
    el(field).value = device[key];
  }
  for (const button of el("formCatalog").children) button.setAttribute("aria-pressed", button.dataset.prototype === id);
}

function isPaired() { return !profile.startsWith("single-"); }

function defaultProfile() {
  const pose = value("pose");
  if (scene === "event") return pose === "stand" ? "stand-lean" : "sit-lean";
  return pose === "sit" ? "single-time-stand-sit" : "single-time-stand-lean";
}

function chooseScene(id) {
  researchCase = null;
  scene = id;
  el("mapScene").value = id;
  const preset = scenes[id];
  el("pose").value = preset.pose;
  el("speed").value = preset.speed;
  el("absent").checked = !!preset.absent;
  el("traffic").checked = !!preset.traffic;
  el("vehicle").checked = false;
  el("pressure").checked = false;
  el("partner").checked = false;
  el("handUse").value = preset.carry ? "carry" : "free";
  el("interface").value = preset.pose === "lean" ? "back" : preset.pose === "sit" ? "seat" : "hands";
  zoneFocus = value("interface");
  chooseProfile(preset.profile);
  for (const button of el("scenes").children) button.setAttribute("aria-pressed", button.dataset.scene === id);
  replay();
}

function modelFor(input,touch) {
  const evaluate = studyAPI ? studyAPI.evaluate : t25Evaluate;
  const model = evaluate(input,touch);
  const branch = model.r.branchCalculation || v22Evaluate(input,{...model.r,contextEvaluation:{classification:"selected"}});
  const zones = Object.values(zonesFor(model,branch));
  return {model:zones.length ? evaluate(input,touch,{...model.r,zones}) : model,branch};
}

function contactData(model,touch) {
  return Object.fromEntries(model.rows.map(row=>{
    const {id,zone,name,grade,available} = row;
    const eligible = row.fit && contactGrades.has(grade) && model.r.severity!=="assist" &&
      touch.permission!=="no" && touch.surface!=="wet";
    return [id,{id,zone,name,grade,eligible,available:available&&eligible}];
  }));
}

function zonesFor(model,branch) {
  if (model.absent) return {};
  return Object.fromEntries(model.r.zones.map(zone=>{
    const window = branch.rows.find(row=>row.id===zone.id);
    const windowQ = window?.meanHi;
    const q = Number.isFinite(windowQ) ? windowQ : zone.q;
    return [zone.id,{...zone,q,level:heatBands(q)}];
  }));
}

function calculate() {
  const source = researchCase?.input;
  const recordedRain = checked("rain");
  const pose = source && source.pose !== researchCase.proxyPose && value("pose") === researchCase.proxyPose
    ? source.pose : value("pose");
  const fieldTraffic = checked("traffic");
  const sourceTraffic = source && (source.siteTraffic !== "pedestrian") === fieldTraffic ? source.siteTraffic : null;
  const input = {...DEFAULT, ...source, context:scene, pose, speed:number("speed"),
    outer:value("coat"), legs:value("legs"), shoes:value("shoes"), gloves:checked("gloves"),
    hat:checked("hat"), scarf:checked("scarf"), mask:checked("mask"),
    ageYears:number("ageYears"), bmi:number("bmi"),
    age:number("ageYears")<18 ? "child" : number("ageYears")>=65 ? "older" : "adult",
    body:number("bmi")<18.5 ? "small" : number("bmi")>=28 ? "large" : "medium",
    activity:number("speed") > .2 ? "moving" : source?.activity === "moving" ? "still" : (source?.activity || "still"),
    consent:value("permission") === "no" ? "no" : chosen ? "yes" : "unknown",
    wet:checked("wet") ? (source?.wet === "damp" ? "damp" : "soaked") : "dry",
    symptom:checked("assist") ? "alert" : (source?.symptom === "alert" ? "none" : source?.symptom || "none"),
    sitePresence:checked("absent") ? "absent" : source?.sitePresence === "unknown" ? "unknown" : "present",
    sensorValidity:source?.sensorValidity || "valid", windFactor:value("exposure")==="estimate" ? .35 : 1,
    rainReach:checked("sheltered") ? "protected" : source?.rainReach === "exposed" ? "exposed" : "unknown",
    siteTraffic:sourceTraffic || (fieldTraffic ? "traffic" : "pedestrian"),
    climate:{ta:number("ta"),tr:number("tr"),v:number("wind"),rh:number("rh"),
      rain:recordedRain ? number("rainRate") : 0},
    branchSource:value("branchSource"), branchMinutes:number("branchMinutes"), branchPathMeters:number("pathMeters"),
    branchWindDirection:value("windDirection"),
    branchHandMode:value("bareHands"), previousSiteClimate:previousClimate || source?.previousSiteClimate};
  const touch = {use:value("handUse"), cue:value("cue"),
    surface:value("surfaceState")==="wet" || source?.surfaceWet==="wet" ? "wet"
      : value("surfaceState")==="verified" ? "verified" : "unknown",
    exit:checked("exit") ? "yes" : "unknown", selected:chosen ? value("interface") : "none", permission:input.consent};
  const {model,branch} = modelFor(input,touch);
  const preview = modelFor({...input,consent:input.consent==="no" ? "no" : "yes"},
    {...touch,selected:value("interface"),permission:input.consent==="no" ? "no" : "yes"}).model;
  const people = [{person:"A",pose:value("pose"),input,zones:zonesFor(model,branch),touch:contactData(model,touch)}];

  if (isPaired()) {
    const pick = (id,fallback)=>value(id)==="same" ? fallback : value(id);
    const pose = profiles[profile][1].find(value=>value!==el("pose").value) || value("pose");
    const partner = {...input,pose,consent:"unknown",outer:pick("partnerCoat",input.outer),
      legs:pick("partnerLegs",input.legs),gloves:pick("partnerGloves",input.gloves?"yes":"no")==="yes"};
    const partnerTouch = {...touch,use:pick("partnerUse",touch.use),cue:"unknown",selected:"none",permission:"unknown"};
    const other = modelFor(partner,partnerTouch);
    people.push({person:"B",pose,input:partner,zones:zonesFor(other.model,other.branch),touch:contactData(other.model,partnerTouch)});
  }
  return {model,branch,input,people,
    contact:model.rows.find(row=>row.id===value("interface")),
    prospective:preview.rows.find(row=>row.id===value("interface"))};
}

function applyResearch() {
  const state = studyAPI.read();
  const input = state.input;
  const touch = state.touch;
  if (!scenes[input.context]) return;
  chooseScene(input.context);
  const proxyPose = posture.some(([id]) => id === input.pose) ? input.pose : input.pose === "wheel" ? "sit" : "stand";
  el("pose").value = proxyPose;
  chooseProfile(defaultProfile());
  const fields = {
    speed:input.pose === "walk" && !(input.speed>.2) ? 1 : input.speed,
    coat:input.outer, legs:input.legs, shoes:input.shoes, ta:input.climate.ta, tr:input.climate.tr,
    ageYears:input.ageYears, bmi:input.bmi, rainRate:input.climate.rain||1,
    cue:touch.cue, surfaceState:input.surfaceWet==="wet" ? "wet" : touch.surface,
    permission:touch.permission==="no" || input.consent==="no" ? "no" : "unknown",
    exposure:input.windFactor<1 ? "estimate" : "person",
    branchSource:input.branchSource, branchMinutes:input.branchMinutes, pathMeters:input.branchPathMeters,
    wind:input.climate.v, rh:input.climate.rh, windDirection:input.branchWindDirection, bareHands:input.branchHandMode,
    handUse:touch.use === "working" ? "carry" : touch.use
  };
  if (touch.selected !== "none" && touch.selected !== "protected") fields.interface = touch.selected;
  for (const [id,v] of Object.entries(fields)) if (v !== undefined) el(id).value = v;
  const checks = {hat:input.hat,scarf:input.scarf,mask:input.mask,gloves:input.gloves, rain:input.climate.rain>0, wet:input.wet!=="dry",
    absent:input.sitePresence==="absent" && input.sensorValidity==="valid",
    sheltered:input.rainReach==="protected" || input.exposure==="sheltered",
    traffic:input.siteTraffic!=="pedestrian", assist:input.symptom==="alert" || input.drink==="impaired",
    exit:touch.exit==="yes"};
  for (const [id,v] of Object.entries(checks)) el(id).checked = !!v;
  previousClimate = input.previousSiteClimate || null;
  el("snapshot").textContent = previousClimate ? "使用 V25 保存的撤场前态。" : "";
  researchCase = {...state, proxyPose};
  replay();
  const proxy = proxyPose !== input.pose ? " 三维用最接近的姿态作示意，V25 仍按原姿态计算。" : "";
  el("researchStatus").textContent = "已应用 V25 工况。热参考与贴附候选使用完整模型，地图上的接受操作单独进行。" + proxy;
}

function streetConfig() {
  return {
    scene, devices, profile, climate:{...analysis.input.climate,v:analysis.model.r.v},
    people:analysis.people, sheltered:checked("sheltered"), absent:checked("absent"), traffic:checked("traffic"),
    vehicle:checked("vehicle"), pressure:checked("pressure"), carry:value("handUse")==="carry", speed:number("speed"),
    group:Math.max(scenes[scene].group,analysis.people.length), groupPermit:checked("partner") && profiles[profile][0].startsWith("双人"),
    curiosity:number("curiosity"), anchor:number("anchorage"), social:number("social"), cooperation:number("cooperation"),
    assist:analysis.model.r.severity==="assist" || analysis.input.sensorValidity==="invalid", shelterFirst:analysis.model.r.severity==="shelter",
    contactAvailable:analysis.contact.available, sceneConfirmed:analysis.branch.gates.scene
  };
}

function sendForm() {
  if (!ready.forms) return;
  const heating = !original && (phase.phase === "warming" || (phase.phase === "deployed" && checked("contactHeat")))
    && number("speed") <= .2 && analysis.model.r.severity === "local" && analysis.branch.gates.scene;
  const people = analysis.people.map(({person,pose,input,zones,touch},index)=>({
    person,pose,zones,touch, heating:heating&&(index===0||phase.merged),
    appearance:Object.fromEntries(visualFields.map(key=>[key,input[key]]))
  }));
  el("forms").contentWindow.winterForms.update({profile,people,pose:value("pose"),layer});
}

function updateActionState() {
  const invited = !original && phase.phase === "invite";
  el("accept").disabled = !invited || !analysis.branch.gates.scene || !analysis.prospective.available || !profiles[profile][1].includes(analysis.input.pose);
  el("heatOnly").disabled = !invited || !form.mappings.some(mapping=>mapping.person==="A") || !analysis.branch.gates.scene;
  const {climate,pose,speed} = analysis.input;
  const poseLabel = posture.find(p=>p[0]===pose)?.[1] || (pose==="walk"?"行走":"轮椅坐姿");
  el("mapInputs").textContent = `${poseLabel} · ${speed.toFixed(2)} m/s · Ta ${climate.ta} ℃ / Tr ${climate.tr} ℃ / 风 ${analysis.model.r.v.toFixed(1)} m/s / RH ${climate.rh}%${climate.rain ? " · 雨 "+climate.rain+" mm/h" : ""}${checked("sheltered") ? " · 有遮护" : ""}`;
  el("mapContact").textContent = analysis.people.map(p=>{
    const regions = Object.values(p.zones).filter(z=>z.level>=2).map(z=>z.name);
    const contacts = Object.values(p.touch).filter(row=>row.eligible).map(row=>row.name);
    return `${p.person} 高热关注：${regions.join("、")||"无"}；贴附候选：${contacts.join("、")||"无"}`;
  }).join(" · ");
  el("decline").disabled = original || !["invite","approach","warming","deployed","merging"].includes(phase.phase);
  el("usePerson").disabled = original || !ready.street;
  const mapped = form.targets.map(i=>"T"+(i+1)).join("、");
  const contact = analysis.contact.available ? "可以由人主动使用" : analysis.prospective.available
    ? "界面和退出条件已录入，等待接受" : analysis.prospective.implementation;
  el("acceptNote").textContent = `${analysis.contact.name} · ${contact}。加热候选 ${mapped || "无匹配"}。`;
  el("metrics").textContent = `目标 ${phase.target || "—"} · 兴奋度 E ${phase.excitement.toFixed(2)} · 未回应 ${phase.misses} 次 · 模块 ${form.modules.length} · 启用加热 ${form.highlighted.length}`;
}

function renderMaps() {
  const {model, branch} = analysis;
  const metric = model.absent ? "有效无人，个人暴露窗口无任务" : branch.meanLo === null ? "当前缺少分支计算条件"
    : `窗口参考热流 ${branch.meanLo.toFixed(1)}${branch.meanHi - branch.meanLo > .01 ? "–"+branch.meanHi.toFixed(1) : ""} W/m²`;
  const delta = model.absent || branch.delta === null ? "" : ` · 前后参考热流差 ${branch.delta >= 0 ? "+" : ""}${branch.delta.toFixed(1)} W/m²`;
  el("branch").textContent = `${branch.method} · ${metric}${delta}。${branch.example ? "V25 方案示例" : "V25 当前工况"}；${pitch[scene]}`;
  for (const [id, type] of [["heatMap","heat"],["touchMap","touch"]]) {
    el(id).innerHTML = model.absent ? '<p class="small">当前没有评估对象。</p>' : t25Map(model,type);
  }
  renderZone();
}

function renderZone() {
  const {model} = analysis;
  el("zoneInfo").textContent = "";
  if (model.absent) return;
  const z = model.rows.find(row => row.id === zoneFocus);
  document.querySelectorAll("[data-t25-zone]").forEach(path=>path.classList.toggle("focus",path.dataset.t25Zone===zoneFocus));
  el("zoneInfo").textContent = `${z.name} · ${z.z.q.toFixed(1)} W/m² · ${LEVEL[z.z.level]} · ${z.grade}。建议方式：${z.method}。${z.implementation}。`;
}

function synchronize() {
  analysis = calculate();
  sendForm();
  if (ready.street && !original) el("map").contentWindow.winterStreet.update(streetConfig());
  renderMaps();
  updateActionState();
}

function replay() {
  chosen = false;
  original = false;
  el("mapMode").textContent = "原平面工具";
  el("events").replaceChildren();
  el("phase").textContent = "准备中";
  el("reason").textContent = pitch[scene];
  phase = {phase:"", excitement:1, misses:0};
  analysis = calculate();
  if (ready.street) el("map").contentWindow.winterStreet.begin(streetConfig());
  synchronize();
}

window.winterPlatform = {
  replay,
  selectDevice,
  researchReady() {
    studyAPI = el("study").contentWindow.winterStudy;
    el("sendResearch").disabled = false;
    el("applyResearch").disabled = false;
    el("researchStatus").textContent = "主界面已使用 V25 完整模型。可互相带入工况。";
    synchronize();
  },
  streetReady() {
    ready.street = true;
    replay();
    el("map").contentWindow.winterStreet.setVisible(mapVisible);
  },
  formsReady() {
    ready.forms = true;
    sendForm();
  },
  receivePhase(event) {
    phase = event;
    if (!event.hasPeople) el("absent").checked = true;
    if (["leaving","yielding","cooldown","scanning","patrol","anchored","blocked"].includes(phase.phase)) chosen = false;
    el("phase").textContent = phases[phase.phase];
    el("reason").textContent = phase.explanation;
    const note = document.createElement("li");
    note.textContent = phases[phase.phase] + " · " + phase.explanation;
    el("events").prepend(note);
    while (el("events").children.length > 3) el("events").lastElementChild.remove();
    analysis = calculate();
    renderMaps();
    sendForm();
    updateActionState();
  },
  receiveForm(result) {
    form = result;
    const records = result.layer==="attach" ? result.contactMappings : result.mappings;
    el("mappingDetail").textContent = result.layer==="fit" ? "承托阈值和形态生成步骤见三维诊断。"
      : records?.length ? [...new Set(records.map(m=>`${m.person} ${m.zone} → T${m.index+1}`))].join(" · ")
        : "当前工况没有可映射的需求模块。";
    if (ready.street) el("map").contentWindow.winterStreet.setForm(result);
    updateActionState();
  },
  get result() { return {scene, profile, phase, form, branch:analysis.branch, touch:analysis.contact, input:analysis.input, people:analysis.people, engine:studyAPI?"V25":"reference"}; }
};

el("replay").onclick = replay;
el("usePerson").onclick = () => {
  if (!el("map").contentWindow.winterStreet.setTarget()) {
    el("reason").textContent = "请先在地图上点选一个行人。";
    return;
  }
  el("absent").checked = false;
  chosen = false;
  synchronize();
};
el("accept").onclick = () => {
  chosen = true;
  synchronize();
  if (!form.activeContacts.length) {
    chosen = false;
    synchronize();
    el("reason").textContent = "已选择贴附方式，当前形态的该区域没有可映射模块。";
    return;
  }
  el("map").contentWindow.winterStreet.act("contact");
};
el("heatOnly").onclick = () => el("map").contentWindow.winterStreet.act("heat");
el("decline").onclick = () => el("map").contentWindow.winterStreet.act("decline");
el("mapMode").onclick = () => {
  if (original) { replay(); return; }
  if (!ready.street) return;
  original = true;
  chosen = false;
  el("map").contentWindow.winterStreet.standard();
  el("mapMode").textContent = "回到场景联动";
  el("phase").textContent = "原平面工具";
  el("reason").textContent = "原平面提供既有场图、布局比较与装置调度。";
  synchronize();
};

function selectZone(event) {
  const path = event.target.closest("[data-t25-zone]");
  if (!path) return;
  zoneFocus = path.dataset.t25Zone;
  renderZone();
}
el("body").addEventListener("click",selectZone);
el("body").addEventListener("keydown",event=>{
  if (["Enter"," "].includes(event.key) && event.target.matches("[data-t25-zone]")) {
    event.preventDefault();
    selectZone(event);
  }
});
for (const [index,label] of ["实时 If–Then 决策树","双循环自主协同","三项自主机制"].entries()) {
  const button = document.createElement("button");
  const image = new Image();
  image.src = payload["rule"+(index+1)];
  image.alt = label;
  button.append(image,label);
  button.onclick = () => {
    const large = el("ruleDialog").querySelector("img");
    large.src = image.src;
    large.alt = label;
    el("ruleDialog").showModal();
  };
  el("ruleImages").append(button);
}

let mapVisible = false;
new IntersectionObserver(([entry])=>{
  mapVisible = entry.isIntersecting;
  if (ready.street) el("map").contentWindow.winterStreet.setVisible(mapVisible);
},{threshold:.18}).observe(el("map"));

el("sendResearch").onclick = () => {
  studyAPI.set(analysis.input);
  el("researchStatus").textContent = "已把当前场景、气候、姿态与衣着带入 V25，V25 的接触许可记录仍由研究页单独管理。";
};
el("applyResearch").onclick = applyResearch;

chooseScene(scene);
el("map").srcdoc = payload.street;
el("forms").srcdoc = payload.forms;
el("study").srcdoc = payload.research;
