const winterStreet = (() => {
  let active = true;
  let configuration, actor, units = [], form = null;
  let phase = "", phaseExplanation = "", elapsed = 0, phaseTime = 0, lastTick = performance.now();
  let excitement = 1, misses = 0, yieldReason = "", anchor = null, response = null;
  let refusal = false, dwell = 0, actorOrigin = null, pathHeading = 1, lastActorPos = null;
  let demoRunning = true, merged = false, mapVisible = false, inspected = null;
  const card = document.createElement("div");
  card.className = "winter-device-card";
  card.hidden = true;
  card.setAttribute("role","region");
  card.setAttribute("aria-label","装置规则卡");
  board.append(card);

  function closeCard() {
    inspected = null;
    card.hidden = true;
  }

  function openCard(unit) {
    inspected = unit;
    const {code,name,role,trait,modules,entry,anchor,curiosity,social,cooperation} = unit.device;
    const isPrimary = unit === units[0];
    const a = isPrimary ? configuration.anchor : anchor;
    const c = isPrimary ? configuration.curiosity : curiosity;
    const w = isPrimary ? configuration.cooperation : cooperation;
    const tendency = a >= .70 ? "原位 ±0.15 m 微浮"
      : c > .75 ? "沿边缘巡游，低亮呼吸灯" : "收拢待机";
    const memory = isPrimary ? {excitement, misses} : (unit.memory || {excitement:1, misses:0});
    const cooperative = w >= .60 ? "4 m 内有同伴且分别同意，可尝试会合" : "保留独立入口";
    card.innerHTML = `<div class="device-head"><b>${code} · ${name}</b><button type="button" data-close aria-label="关闭装置规则卡">×</button></div>
      <p>${role} · ${trait} · ${modules.length} 个四面体</p>
      <div class="device-details"><b>自主行为</b><p>${tendency}。驻锚 ${a.toFixed(2)} / 主动 ${c.toFixed(2)} / 社交 ${(isPrimary ? configuration.social : social).toFixed(2)}。</p>
      <b>接近与入口</b><p>侧前方约 1.2 m 停下，发出两次 3200 K 暖光试探。${entry}</p>
      <b>会合与退出</b><p>${cooperative}。拒绝时退让约 0.4 m，离开超过 8 秒后解锁，回到 2.35 m 演示净空。</p><small>兴奋度 E ${memory.excitement.toFixed(2)} · 未回应 ${memory.misses} 次</small></div>
      <button type="button" data-send>${isPrimary ? "当前响应装置" : "由此装置响应"}</button>`;
    card.querySelector("[data-close]").onclick = closeCard;
    card.querySelector("[data-send]").disabled = isPrimary;
    card.querySelector("[data-send]").onclick = () => {
      parent.winterPlatform?.selectDevice(unit.device.id);
      openCard(unit);
    };
    card.hidden = false;
    positionDeviceCard();
  }

  function positionDeviceCard() {
    if (!inspected || card.hidden || !W) return;
    const x = view.x + inspected.pos[0] * view.s;
    const y = view.y - inspected.pos[1] * view.s;
    const pad = 6;
    const left = x + card.offsetWidth + 16 < W ? x + 13 : x - card.offsetWidth - 13;
    card.style.left = Math.max(pad, Math.min(W - card.offsetWidth - pad, left)) + "px";
    card.style.top = Math.max(pad, Math.min(H - card.offsetHeight - pad, y - 25)) + "px";
  }

  canvas.addEventListener("pointerdown", event => {
    if (!active || tool !== "drag") return;
    const point = world(event);
    const hit = units.map(unit=>({unit,distance:dist(unit.pos,point)}))
      .sort((a,b)=>a.distance-b.distance)[0];
    if (hit && hit.distance <= Math.max(.66,15/view.s)) {
      event.stopImmediatePropagation();
      event.preventDefault();
      openCard(hit.unit);
    } else closeCard();
  }, true);
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeCard(); });
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function publish(next, explanation) {
    if (next === phase && explanation === phaseExplanation) return;
    if (next !== phase) phaseTime = 0;
    phase = next;
    phaseExplanation = explanation;
    parent.winterPlatform?.receivePhase({phase, explanation, excitement, misses,
      device:units[0]?.device.code, merged, target: actor?.id, hasPeople: sim.people.length > 0, distance: actor && units[0] ? dist(actor.pos, units[0].pos) : null});
  }

  function walkable(point, margin = .55) {
    // The floor plan is used as the projected clearance diagram for this study.
    return allowedGround(site, point, configuration.traffic ? "weekday" : "market", margin);
  }

  function location(point, margin = .55) {
    if (walkable(point, margin)) return point;
    const grid = groundGrid(site, configuration.traffic ? "weekday" : "market", margin, 1.2);
    let closest = null;
    let distance = Infinity;
    for (let i = 0; i < grid.ok.length; i++) {
      if (!grid.ok[i]) continue;
      const candidate = grid.point(i);
      const delta = dist(point, candidate);
      if (delta < distance) { closest = candidate; distance = delta; }
    }
    return closest;
  }

  function route(unit, goal) {
    if (!goal || !walkable(goal)) return false;
    const distance = dist(unit.pos, goal);
    const steps = Math.max(1, Math.ceil(distance / .18));
    const direct = Array.from({length: steps}, (_, i) =>
      unit.pos.map((x, j) => x + (goal[j] - x) * (i + 1) / steps)
    ).every(point => walkable(point));
    if (direct) { unit.route = [goal]; return true; }
    const path = planGroundPath(site, unit.pos, goal, configuration.traffic ? "weekday" : "market", .55);
    if (!path.length || dist(path.at(-1), goal) > .8) return false;
    unit.route = [...path, goal];
    return true;
  }

  function placeTarget() {
    if (!actor) return null;
    for (const direction of [-1, 1]) {
      const p = [actor.pos[0] + pathHeading * .75, actor.pos[1] + direction * .94];
      if (walkable(p) && dist(p, actor.pos) >= 1.2) return p;
    }
    return null;
  }

  function halt(next, reason, retreat = false) {
    merged = false;
    units.forEach(unit => {
      unit.route = [];
      if (!retreat || !actor) return;
      const distance = dist(actor.pos, unit.pos) || 1;
      const farther = unit.pos.map((x, i) => x + (x - actor.pos[i]) * .4 / distance);
      if (walkable(farther)) route(unit, farther);
    });
    publish(next, reason);
  }

  function begin(config) {
    configuration = config;
    active = true;
    zoomToInteraction.hidden = false;
    deviceBar.hidden = false;
    document.body.classList.add("winter-map");
    running = false;
    $("play").textContent = "Ⅱ 暂停演示";
    sim.p.mode = config.traffic ? "weekday" : "market";
    $("mode").value = sim.p.mode;
    setWeather(config.climate);
    sim.people = [];
    sim.rings = [];
    sim.robots = [];
    sim.demands = [];
    sim.auto = false;
    $("autoWalk").checked = false;
    $("fieldMode").value = "none";
    $("showCover").checked = false;
    $("showArea").checked = false;
    $("previewHeat").checked = false;
    fieldCache = null;
    selected = null;
    const preferred = config.traffic ? [80, 37] : [78, 27];
    actorOrigin = location(preferred, .55);
    actor = config.absent ? null : sim.addPerson(actorOrigin);
    if (actor) {
      actor.auto = false;
      actor.stay = 0;
      for (let i = 1; i < config.group; i++) {
        const member = sim.addPerson(location([actorOrigin[0] + 2.4 * i, actorOrigin[1]], .55));
        if (member) member.auto = false;
      }
    }
    const primary = config.devices.find(device => device.id === config.profile);
    const ordered = [primary,...config.devices.filter(device=>device!==primary)];
    const offsets = [[-4.7,-.6],[5.2,1.1],[-8.3,1.2],[8.8,-.7],[-11.2,-.7],[11.7,1.2]];
    units = ordered.map((device,i) => {
      const home = location(actorOrigin.map((p,axis)=>p+offsets[i][axis]));
      return {device, home, pos:[...home], route:[]};
    });
    // Place a cooperative design in the nearest available companion slot.
    const helper = units.slice(1).sort((a,b)=>b.device.cooperation-a.device.cooperation)[0];
    [units[1].home,helper.home] = [helper.home,units[1].home];
    units.forEach(unit=>{unit.pos=[...unit.home];});
    prioritizeCompanion();
    closeCard();
    updateDeviceToolbar();
    excitement = 1;
    misses = 0;
    elapsed = dwell = 0;
    lastActorPos = null;
    pathHeading = 1;
    demoRunning = true;
    refusal = false;
    phase = "";
    response = null;
    merged = false;
    anchor = null;
    $("hint").textContent = "选中或拖动行人，再点外侧「观察所选行人」可更换互动对象。";
    ui();
    requestAnimationFrame(() => requestAnimationFrame(() => focus(actorOrigin)));
    advance(0);
  }

  function focus(point) {
    if (!W || !H || !point) return;
    view.s = Math.max(5, Math.min(19, W / 29, H / 17));
    view.x = W / 2 - point[0] * view.s;
    view.y = H / 2 + point[1] * view.s;
    render();
  }

  function setWeather(climate) {
    const changed = sim.p.temperature !== climate.ta || sim.p.referenceMrt !== climate.tr || sim.p.wind !== climate.v;
    sim.p.temperature = climate.ta;
    sim.p.referenceMrt = climate.tr;
    sim.p.wind = climate.v;
    if (changed) fieldCache = null;
  }

  function update(raw) {
    if (!configuration) return;
    configuration = raw;
    setWeather(raw.climate);
    if (actor && raw.people.length>1 && sim.people.length===1) {
      const spot = location([actor.pos[0]+2.4,actor.pos[1]],.55);
      if (spot && dist(actor.pos,spot)>.6) {
        const partner = sim.addPerson(spot);
        if (partner) partner.auto = false;
      }
    }
    advance(0);
  }

  function prioritizeCompanion() {
    const candidates = units.slice(1)
      .filter(unit=>unit.device.cooperation>=.60)
      .sort((a,b)=>dist(a.pos,actorOrigin)-dist(b.pos,actorOrigin));
    const nearby = candidates[0];
    if (!nearby) return;
    const index = units.indexOf(nearby);
    [units[1],units[index]] = [units[index],units[1]];
  }

  function activate(id) {
    const index = units.findIndex(unit=>unit.device.id===id);
    if (index <= 0) return;
    units[0].memory = {excitement, misses};
    [units[0],units[index]] = [units[index],units[0]];
    prioritizeCompanion();
    refusal = false;
    dwell = 0;
    response = null;
    ({excitement, misses} = units[0].memory || {excitement:1, misses:0});
    halt("scanning", `装置 ${units[0].device.code} 接手当前互动，重新判断距离和通行条件。`);
    advance(0);
  }

  function updateDeviceToolbar() {
    deviceBar.replaceChildren();
    for (const unit of [...units].sort((a,b)=>a.device.code.localeCompare(b.device.code))) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = unit.device.code;
      button.setAttribute("aria-label",`装置 ${unit.device.code} · ${unit.device.name}`);
      button.onclick = () => { focus(unit.pos); openCard(unit); };
      deviceBar.append(button);
    }
  }

  function setTarget() {
    if (!selected || !sim.people.includes(selected)) return false;
    actor = selected;
    actorOrigin = [...actor.pos];
    lastActorPos = null;
    dwell = 0;
    refusal = false;
    response = null;
    if (phase) halt("scanning", "切换到所选行人，重新判断位置和意愿。");
    focus(actor.pos);
    return true;
  }

  function act(kind) {
    if (!actor || !configuration) return;
    if (kind === "decline") {
      refusal = true;
      if (phase === "invite" || phase === "approach") misses++;
      excitement = clamp(excitement - .22, .2, 1.5);
      halt("leaving", "人选择让开或离开，停止供热并沿原方向退让约 0.4 m。", true);
      return;
    }
    if (phase !== "invite") return;
    response = kind;
    if (kind === "heat") {
      publish("warming", "人选择仅取暖。保持敞开与离身距离，启用已映射的局部候选。");
      return;
    }
    if (!configuration.contactAvailable) return;
    const partner = sim.people.find(person => person !== actor && dist(person.pos, actor.pos) <= 4);
    if (configuration.groupPermit && configuration.cooperation >= .60 && partner) {
      const side = Math.sign(units[0].pos[1] - actor.pos[1]) || -1;
      const join = [partner.pos[0] - .25, actor.pos[1] + side * 1.3];
      if (dist(join, units[0].pos) >= .8 && route(units[1], join)) {
        units[1].goal = join;
        publish("merging", "第二位参与者也接受，4 m 内有同伴且协作权重达标，第二单元正在会合。");
        return;
      }
    }
    publish("deployed", "已核验所选接触方式的界面、许可和退出条件。装置提供开放入口，由人主动使用。");
  }

  function advance(dt) {
    if (!configuration) return;
    elapsed += dt;
    phaseTime += dt;
    if (actor && !sim.people.includes(actor)) {
      actor = null;
      halt("leaving", "当前人已离开，停止供热并收拢。");
    }
    const speed = configuration.speed;
    if (actor && speed > .2 && !drag && !refusal && dt > 0) {
      const point = [actor.pos[0] + pathHeading * speed * dt, actor.pos[1]];
      if (walkable(point, .15) && Math.abs(point[0] - actorOrigin[0]) < 7) actor.pos = point;
      else pathHeading *= -1;
    }
    const moved = !!actor && !!lastActorPos && dist(actor.pos, lastActorPos) > .08;
    lastActorPos = actor ? [...actor.pos] : null;
    dwell = moved || speed > .2 ? 0 : dwell + dt;

    for (const unit of units) {
      const step = moveAlong(unit.pos, unit.route, (phase === "merging" ? 1.6 : .95) * dt);
      const blocked = sim.people.some(person => dist(person.pos, step.pos) < .86 && dist(person.pos, step.pos) < dist(person.pos, unit.pos));
      if (!blocked && (step.used === 0 || walkable(step.pos))) { unit.pos = step.pos; unit.route = step.path; }
      else if (step.used > 0) unit.route = [];
    }

    const reasons = [];
    if (actor && speed > 1.2) reasons.push("速度 > 1.2 m/s");
    else if (actor && speed > .2) reasons.push("正在行进，侧边提示");
    if (actor && configuration.carry) reasons.push("双手搬运");
    if (configuration.vehicle) reasons.push("车行冲突");
    if (configuration.pressure) reasons.push("模拟压力校核异常");
    if (actor && !configuration.sceneConfirmed) reasons.push("街道情境待确认");
    if (actor && configuration.assist) reasons.push("人工协助优先");
    if (actor && configuration.shelterFirst) reasons.push("先提供干燥背风位置");
    if (reasons.length) {
      const reason = reasons.join(" · ");
      if (reason !== yieldReason || phase !== "yielding") {
        yieldReason = reason;
        halt("yielding", reason + "。沿安全边界收拢让行，暂停接近和供热。", true);
      }
      return;
    }
    yieldReason = "";
    if (!actor) {
      if (phase === "leaving") {
        if (phaseTime > 8) publish("cooldown", "已无服务对象 8 秒，解锁并返回待机净空。");
        return;
      }
      if (phase === "cooldown" && phaseTime < 1.5) return;
      const phaseName = configuration.anchor >= .70 ? "anchored" : "patrol";
      if (phaseName !== phase) units.forEach(unit => unit.route = []);
      units.forEach((unit, i) => {
        const trait = i === 0 ? configuration : unit.device;
        if (trait.anchor >= .70 || trait.curiosity <= .75) return;
        const direction = unit.home[0] > actorOrigin[0] ? -1 : 1;
        const shift = direction * (trait.social > .80 ? 1.55 : -.9);
        const goal = [unit.home[0] + (Math.floor(elapsed / 5) % 2 ? shift : 0), unit.home[1]];
        if (!unit.route.length && dist(unit.pos, goal) > .15) route(unit, goal);
      });
      publish(phaseName, phaseName === "anchored"
        ? "高驻锚型在原位微浮，示意 ±0.15 m 垂直呼吸。无个人供热任务。"
        : "空场时微光巡游。高好奇型沿场地边缘移动，高社交型会向邻机聚拢。");
      return;
    }
    if (refusal) {
      if (phase === "leaving" && phaseTime > 8) publish("cooldown", "离开超过 8 秒，解锁并返回待机净空。");
      return;
    }
    if (["invite", "warming", "merging", "deployed"].includes(phase)
      && anchor && dist(actor.pos, anchor) > .65) {
      halt("leaving", "人已离开互动位置，立即停热并退让。", true);
      refusal = true;
      return;
    }
    if (phase === "merging" && !units[1].route.length) {
      merged = units[1].goal && dist(units[1].goal, units[1].pos) < .2;
      if (merged) {
        excitement = clamp(excitement + .24, .2, 1.5);
        if (dist(units[0].pos, units[1].pos) < 6) units[1].pulseUntil = elapsed + 2;
      }
      publish("deployed", merged ? "同伴形态已会合，示意球铰锁合。互动使兴奋度上升，并向 6 m 内同伴发出聚合提示。"
        : "同伴路线受阻，保留单人开放入口。");
      return;
    }
    if (phase === "warming" || phase === "deployed" || phase === "merging") {
      if (phase==="warming" && !form?.mappings.some(mapping=>mapping.person==="A")) {
        halt("scanning","当前工况已经没有可映射的加热需求，停止供热。");
        response = null;
        return;
      }
      if (response === "contact" && !configuration.contactAvailable) {
        halt("scanning", "接触实施条件已变化，收拢后重新评估。");
        response = null;
      }
      return;
    }
    if (phase === "invite") {
      if (phaseTime > 8) {
        misses++;
        excitement = clamp(excitement - .18, .2, 1.5);
        halt(misses >= 3 ? "cooldown" : "scanning",
          misses >= 3 ? "三次试探均未回应，降低兴奋度并进入静默。" : "未收到反馈，撤回暖光并等待再次判断。", true);
      }
      return;
    }
    if (phase === "approach") {
      if (anchor && dist(actor.pos, anchor) > .65) { halt("scanning", "行人已移动，停止沿旧位置接近。"); return; }
      if (units[0].route.length) return;
      if (!anchor || !units[0].goal || dist(units[0].pos, units[0].goal) > .2) {
        halt("blocked", "路径被占用，装置停止前进。");
      } else publish("invite", "侧前方约 1.2 m 到位，暖光两次试探，等待自行选择。");
      return;
    }
    if (phase === "cooldown" || phase === "blocked") return;
    const score = (.65 + .35 * configuration.curiosity) * excitement * (configuration.scene === "event" ? .93 : .83);
    if (dwell < 1.2 || score < .55) {
      publish("scanning", score < .55 ? "性格与记忆筛选得分低于 0.55，保留距离。" : "观察停留、方向及入口空间。");
      return;
    }
    const target = placeTarget();
    if (!target || !route(units[0], target)) {
      halt("blocked", "侧方空间不足或合法路径不连通，保留通行。");
      return;
    }
    anchor = [...actor.pos];
    units[0].goal = target;
    publish("approach", "沿合法侧向路径接近，在约 1.2 m 外先停下。");
  }

  function draw(c) {
    if (!configuration || !units.length) return;
    c.save();
    c.translate(view.x, view.y);
    c.scale(view.s, -view.s);
    const primary = units[0];
    if (actor) {
      const colours = ["#769298","#6f9c97","#c47e45","#ba5440"];
      const partner = sim.people.find(person=>person!==actor);
      for (const [i,person] of [actor,partner].entries()) {
        if (!person || !configuration.people[i]) continue;
        const zones = Object.values(configuration.people[i].zones);
        const rank = Math.max(0,...zones.filter(z=>!["head","face","neck"].includes(z.id)).map(z=>z.level));
        circle(c,person.pos,.75,colours[rank],null,.18);
        text(c,person.pos[0],person.pos[1]+.98,configuration.people[i].person,colours[rank],11,"center");
      }
      circle(c, actor.pos, .93, "#564482", null, .12);
      if (["approach", "invite", "warming", "merging", "deployed"].includes(phase)) {
        line(c, [primary.pos, actor.pos], "#927bb2", .1, [.18, .23]);
      }
    }
    for (const [i, unit] of units.entries()) {
      if (unit.route.length) line(c, [unit.pos, ...unit.route], "#735aa2", .15, [.24, .28]);
      const [x, y] = unit.pos;
      const warm = (i === 0 && ["warming", "deployed"].includes(phase) && form?.highlighted.length);
      const unfold = i === 0 && ["warming", "deployed", "merging"].includes(phase);
      const pulse = i === 0 && phase === "invite" && (phaseTime < .5 || phaseTime >= .85 && phaseTime < 1.35);
      if (pulse || ((phase === "patrol" || phase === "anchored") && unit.device.curiosity > .75) || warm || unit.pulseUntil > elapsed) {
        const radius = pulse ? 1.6 : 1.25 + .12 * Math.sin(elapsed * Math.PI * .8);
        circle(c, actor && pulse ? [(x + actor.pos[0]) / 2, (y + actor.pos[1]) / 2] : unit.pos,
          radius, "#bf783e80", "#eba76a50", .12);
      }
      if (unfold && form?.modules.length) {
        const heading = actor ? Math.atan2(actor.pos[1] - y, actor.pos[0] - x) - Math.PI / 2 : 0;
        const rotation = heading + Math.PI / 4 * Math.min(1, phaseTime / .8);
        const cos = Math.cos(rotation), sin = Math.sin(rotation);
        c.save();
        c.translate(x, y);
        const points = form.modules.flat();
        const mx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
        const mz = points.reduce((sum, p) => sum + p[2], 0) / points.length;
        form.modules.forEach((module, index) => {
          if (form.paired && !merged && !form.primary.includes(index)) return;
          const footprint = module.map(([px, , pz]) => {
            const u = px - mx, v = pz - mz;
            return [u * cos - v * sin, u * sin + v * cos];
          });
          const cx = footprint.reduce((sum, p) => sum + p[0], 0) / 4;
          const cy = footprint.reduce((sum, p) => sum + p[1], 0) / 4;
          footprint.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
          const lit = warm && form.highlighted.includes(index);
          const attached = phase === "deployed" && form.activeContacts?.includes(index);
          poly(c, footprint, lit ? "#f4a44ada" : attached ? "#b88cf1dd" : "#8d76beaa",
            attached ? "#7139ae" : lit ? "#b2521c" : "#5e488c", attached ? .16 : .065);
        });
        c.restore();
      } else {
        const color = phase === "yielding" || phase === "leaving" ? "#8b809b" : "#765aa9";
        const r = Math.max(.56, 9 / view.s);
        circle(c, [x,y], r, "#f7f1fc", color, .13);
        const {modules} = unit.device;
        const vertices = modules.flat();
        const cx = vertices.reduce((sum,p)=>sum+p[0],0)/vertices.length;
        const cy = vertices.reduce((sum,p)=>sum+p[2],0)/vertices.length;
        const radius = Math.max(...vertices.map(p=>Math.hypot(p[0]-cx,p[2]-cy))) || 1;
        for (const [a,b,d] of modules) {
          const triangle = [a,b,d].map(p=>[x+(p[0]-cx)*r*.86/radius,y+(p[2]-cy)*r*.86/radius]);
          poly(c,triangle,"#e9dfff3c","#f7ecff65",.04);
        }
      }
      const featured = i === 0 || inspected === unit;
      if (featured) circle(c,[x,y],Math.max(.74,10/view.s),"#563b89",null,.13);
      text(c,x,y-.15,unit.device.code,unfold ? "#37234d" : "#fff",10,"center");
      if (i === 0) {
        const clearance = phase === "yielding" || phase === "cooldown" ? " ↑2.35 m" : "";
        text(c,x+.8,y+.68,unit.device.role+clearance,"#49366a",11);
      }
    }
    c.restore();
    positionDeviceCard();
  }

  // This overlay reuses the original map tools. The old simulation can be
  // restored without leaving the single-file platform.
  const deviceBar = document.createElement("div");
  deviceBar.className = "toolbar winter-devices";
  deviceBar.setAttribute("aria-label","按编号查看装置规则");
  board.before(deviceBar);
  $("play").onclick = () => {
    if (!active) { running = !running; $("play").textContent = running ? "Ⅱ 暂停" : "▶ 运行"; return; }
    demoRunning = !demoRunning;
    $("play").textContent = demoRunning ? "Ⅱ 暂停演示" : "▶ 运行演示";
  };
  const zoomToInteraction = document.createElement("button");
  zoomToInteraction.textContent = "互动点";
  zoomToInteraction.onclick = () => focus(actor?.pos || actorOrigin);
  $("fit").parentElement.append(zoomToInteraction);
  $("reset").onclick = () => active ? parent.winterPlatform?.replay() : (seed++, rebuild());
  function tick(now) {
    const delta = Math.min(.12, (now - lastTick) / 1000);
    lastTick = now;
    if (active && demoRunning && mapVisible) advance(delta);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return {
    get active() { return active; },
    get markers() { return units.map(unit=>({code:unit.device.code,pos:[...unit.pos]})); },
    begin, update, draw, act, setTarget, activate,
    setVisible(visible) { mapVisible = visible; },
    setForm(result) { form = result; },
    standard() {
      active = false;
      closeCard();
      deviceBar.hidden = true;
      zoomToInteraction.hidden = true;
      $("showCover").checked = true;
      $("showArea").checked = true;
      document.body.classList.remove("winter-map");
      delete sim.p.referenceMrt;
      rebuild();
      running = true;
      $("play").textContent = "Ⅱ 暂停";
    }
  };
})();
window.winterStreet = winterStreet;
parent.winterPlatform?.streetReady();
