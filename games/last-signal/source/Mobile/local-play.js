const $ = id => document.getElementById(id);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const names = ["A","B","X","Y","LB","RB","LT","RT","Back","Start","LS","RS","Up","Down","Left","Right"];
const tabs = ["pack", "craft", "build"];
const sections = ["Cover", "Levels", "Camp", "Blueprints"];
const quickOrder = ["wall", "ramp", "floor", "gate", "window_wall", "barricade", "half_wall",
  "reinforced_wall", "reinforced_gate", "platform", "bridge", "balcony", "screen", "lean_to",
  "fire", "rain_barrel", "foundation", "pillar", "roof", "ladder", "storage"];
function readyPieces(frame) {
  return quickOrder.map(id => frame.build.find(row => row[0] === id && row[3])).filter(Boolean);
}
const buttons = pad => names.filter((_, i) => pad.buttons[i]?.pressed || pad.buttons[i]?.value > .42);
const connected = () => {
  try { return Array.from(navigator.getGamepads?.() ?? []).filter(p => p?.connected); }
  catch { return []; }
};
const label = pad => "Pad " + (pad.index + 1) + " · " + pad.id.split(" (")[0].slice(0, 38);

export function validDevices(devices, pads) {
  return new Set(devices).size === devices.length && devices.every((id, index) =>
    id === "keys" ? index === 0 : pads.some(p => String(p.index) === id));
}

function options(selects, pads, split, prior) {
  const taken = new Set();
  for (const [index, select] of selects.entries()) {
    const preferred = prior?.[index] ?? select.value;
    const choices = pads.map(p => new Option(label(p), String(p.index)));
    if (index === 0) choices.unshift(new Option(split ? "Keyboard & mouse" : "Keyboard & mouse / touch", "keys"));
    const value = choices.find(c => c.value === preferred && !taken.has(c.value)) ||
      choices.find(c => !taken.has(c.value));
    if (!value) choices.push(new Option("Press a button on another pad", ""));
    select.replaceChildren(...choices);
    select.value = value?.value ?? "";
    taken.add(select.value);
  }
}

export function setupLocal(mode, submit, status) {
  const selectors = [$("device-1"), $("device-2")];
  const count = $("local-count");
  const split = () => count.value === "2";
  count.value = mode === "split" ? "2" : "1";
  if (innerWidth < innerHeight) $("local-layout").value = "stack";
  let signature;
  function refresh(force = false) {
    if ($("room").hidden || $("join").hidden) return;
    const pads = connected(), key = JSON.stringify(pads.map(p => [p.index, p.id]));
    if (!force && key === signature) return;
    signature = key;
    options(selectors, pads, split());
    $("second-seat").hidden = !split();
    submit.textContent = split() ? "Start split screen" : "Start solo match";
    status(split() ? "Last survivor wins. Choose a different input for each player." : "Play against 23 bots.");
  }
  refresh(true);
  count.onchange = selectors[0].onchange = () => refresh(true);
  setInterval(() => refresh(), 600);
  return {
    start: params => new LocalRound(params),
    selection() {
      const ids = selectors.slice(0, Number(count.value)).map(s => s.value);
      if (validDevices(ids, connected())) return ids;
      status("Press a button on each controller and assign a different device to each player.", true);
      return [];
    }
  };
}

function stick(pad, offset, zone) {
  const x = pad.axes[offset] || 0, y = pad.axes[offset + 1] || 0;
  const length = Math.hypot(x, y);
  const scale = length > zone ? Math.min(1, (length - zone) / (1 - zone)) / length : 0;
  return [x * scale, -y * scale];
}

// Edge detection belongs to one assignment, never to the shared game loop.
export class SeatControls {
  constructor(yaw, pitch = 0) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.reset();
  }

  reset() {
    this.actions = ["unfocus"];
    this.right = this.forward = this.lean = 0;
    this.sprint = this.crouch = false;
    this.menu = "";
    this.previous = null;
    this.buildHold = null;
    this.category = 0;
    this.onlyReady = false;
    this.repeat = 0;
    this.keys = new Set();
  }

  look(dx, dy) {
    this.yaw = Math.atan2(Math.sin(this.yaw + dx), Math.cos(this.yaw + dx));
    this.pitch = clamp(this.pitch + dy, -1.46, 1.46);
  }

  rows(frame) {
    if (!this.menu) return [];
    if(this.menu==="wheel") return this.ring;
    if(this.menu==="manage"){
      const s=frame.hud.repair;
      if(!s?.owned || s.pieceId!==this.structure)return [];
      const detail=s.target+" · "+s.hp+"/"+s.maxHealth;
      return [{id:"repair",name:"Repair · "+(s.reason||"1 wood"),detail,ready:s.enabled},
        {id:"reinforce",name:s.reinforced?"Reinforced":"Reinforce · 2 wood",detail,
          ready:!s.reinforced&&frame.pack.some(([id,,n])=>id==="branch"&&n>=2)},
        {id:"salvage",name:this.confirmRemoval?"Confirm dismantling":"Dismantle",detail:"Supports may collapse",ready:true}];
    }
    if(this.menu==="craft" && this.onlyReady)return frame.craft.filter(r=>r[3]).map(r=>({id:r[0],name:r[1],detail:r[2],ready:true}));
    return frame[this.menu].filter(row => this.menu !== "build" ||
      (row[4]?.category === sections[this.category] && (!this.onlyReady || row[3]))).map(([id, name, cost, ready, meta]) => ({
      id, name, ready: ready !== false || meta?.blueprint,
      detail: this.menu === "pack" ? "× " + cost : meta?.needs?.map(n => n.name + " " + n.held + "/" + n.required).join(" · ") || cost,
      saved: meta?.saved
    }));
  }

  open(menu) {
    this.menu = menu;
    this.gearHold = null;
    this.category = 0;
    this.onlyReady = false;
    this.buildHold = null;
    this.index = 0;
    this.sprint = false;
    this.actions = ["unfocus"];
  }

  quick(frame, direction) {
    this.buildHold = null;
    const pieces = readyPieces(frame);
    if (!pieces.length) return this.open("build");
    const index = pieces.findIndex(row => row[0] === frame.hud.buildId);
    const next = direction && index >= 0 ? (index + direction + pieces.length) % pieces.length : 0;
    if (pieces[next][0] !== frame.hud.buildId) this.actions.push("build:" + pieces[next][0]);
  }

  placeAlongRun(frame, dt) {
    const run = this.buildHold;
    if (!run || (run.delay -= dt) > 0 || !frame.ghostFits || frame.hud.buildId !== run.id) return;
    const target = frame.fortGhosts?.find(row => row[16] === "ready") || frame.ghost;
    if (!target) return;
    const slot = [target[0], ...target.slice(1,4).map(v => Math.round(v * 10)), frame.fortGuide?.placed].join("/");
    if (run.last === slot) return;
    run.last = slot;
    run.delay = .33;
    this.actions.push("repeat");
  }

  press(button, frame) {
    if (!frame.player.alive || frame.winner || frame.countdown > 0) return;
    if(this.menu==="wheel"){
      if(button==="B" || button==="Back") this.open("");
      return;
    }
    if (this.menu) {
      if(this.menu==="manage"){
        if(button==="Back"||button==="B")return this.open("");
        const rows=this.rows(frame);
        if(!rows.length)return this.open("");
        if(button==="Down"||button==="Up"){
          this.index=(this.index+(button==="Up"?2:1))%3;
          this.confirmRemoval=false;
        }
        const row=rows[this.index];
        if(button==="A"&&row.ready){
          if(row.id==="salvage"&&!this.confirmRemoval){this.confirmRemoval=true;return;}
          this.open("");this.actions.push(row.id==="repair"?"repair":row.id+":"+this.structure);
        }
        return;
      }
      if(button==="Y" && this.menu==="craft"){this.onlyReady=!this.onlyReady;this.index=0;return;}
      const rows = this.rows(frame);
      if (button === "B" || button === "Back") this.open("");
      if (this.menu === "build") {
        if (button === "LB" || button === "RB") {
          this.category = (this.category + (button === "LB" ? -1 : 1) + sections.length) % sections.length;
          this.index = 0;
        }
        if (button === "Y") { this.onlyReady = !this.onlyReady; this.index = 0; }
      } else if (button === "LB" || button === "RB") this.open(tabs[(tabs.indexOf(this.menu) + (button === "LB" ? 2 : 1)) % 3]);
      if (rows.length) {
        if (button === "Up" || button === "Down") this.index = (this.index + (button === "Up" ? -1 : 1) + rows.length) % rows.length;
        const row = rows[this.index];
        if (!row) return;
        if(button==="X" && this.menu==="craft" && row.ready && frame.stats?.[row.id]){
          this.open("");this.actions.push("makeEquip:"+row.id);return;
        }
        if (button === "A" && row.ready) {
          const verb = this.menu;
          this.open("");
          this.actions.push(verb + ":" + row.id);
        } else if (button === "X" && this.menu === "pack") this.actions.push("drop:" + row.id);
        else if (button === "X" && row.saved) this.actions.push("abandon-blueprint:" + row.id);
      }
      return;
    }
    if (frame.hud.buildId) {
      if (button !== "LT") this.buildHold = null;
      if (button === "Y" || button === "Up") {
        this.open("build");
        const category = frame.build.find(row => row[0] === frame.hud.buildId)?.[4]?.category;
        this.category = button === "Up" ? 3 : Math.max(0, sections.indexOf(category));
        return;
      }
      if (button === "Down" || button === "Left" || button === "Right")
        return this.quick(frame, button === "Down" ? 0 : button === "Left" ? -1 : 1);
      if (button === "RT") {
        this.buildHold = { id: frame.hud.buildId, delay: 0 };
        return this.placeAlongRun(frame, 0);
      }
      const verb = { A:"place", B:"cancel", LB:"rotate:-1", RB:"rotate:1" }[button];
      if (verb) this.actions.push(verb);
      return;
    }
    if(button==="Back" && frame.hud.repair?.owned){
      this.structure=frame.hud.repair.pieceId;
      this.confirmRemoval=false;return this.open("manage");
    }
    if (button === "Up" || button === "Back") return this.open("pack");
    if (button === "Left") return this.open("craft");
    if (button === "Right") return this.quick(frame, 0);
    if (button === "LS") { this.sprint = !this.sprint; this.crouch = false; }
    if (button === "RS") { this.crouch = !this.crouch; this.sprint = false; }
    const action = {
      A: "+Jump", X: "+Use", B: "+Dodge", Y: "weapon:1",
      RT: "+Attack", LT: "+Guard", RB: "+Shove", LB: "+Throw", Down: "cycle:1"
    }[button];
    if (action) this.actions.push(action);
  }

  release(button) {
    if (button === "RT") this.buildHold = null;
    const action = { RT: "-Attack", LT: "-Guard", LB: "-Throw" }[button];
    if (action && !this.menu) this.actions.push(action);
  }

  poll(pad, frame, dt, pause) {
    const now = new Set(buttons(pad));
    const [x, y] = stick(pad, 0, .19);
    const [rx, ry] = stick(pad, 2, .16);
    if (!this.previous) {
      if (!now.size && Math.hypot(x, y, rx, ry) < .1) this.previous = now;
      return;
    }
    if (now.has("Start") && !this.previous.has("Start")) return pause();
    for (const button of this.previous) if (!now.has(button)) this.release(button);
    for (const button of now) if (!this.previous.has(button)) {
      if(button==="Y" && !this.menu && !frame.hud.buildId && frame.countdown<=0 && frame.player.alive) this.gearHold=0;
      else this.press(button,frame);
    }
    if(this.gearHold!=null){
      if(!now.has("Y")){
        this.gearHold=null;
        if(this.menu==="wheel"){
          const id=this.ring[this.index]?.id;
          this.open("");
          if(id)this.actions.push(id==="fists"?"equip:fists":"pack:"+id);
        } else this.press("Y",frame);
      } else if((this.gearHold+=dt)>.24 && !this.menu){
        this.ring=frame.pack.filter(([id])=>!["branch","stone","cloth","fiber","tinder","scrap","meat","arrows","bolts"].includes(id))
          .map(([id,name,n])=>({id,name,detail:"× "+n,ready:true}));
        this.ring.push({id:"fists",name:"Unarmed",detail:"",ready:true});
        this.open("wheel");this.gearHold=.25;this.index=-1;
      }
    }
    if(this.menu==="wheel"){
      this.index=Math.hypot(rx,ry)<.44?-1:Math.round(Math.atan2(rx,ry)*this.ring.length/(2*Math.PI)+this.ring.length)%this.ring.length;
      this.previous=now;return;
    }
    if (now.has("RT") && frame.hud.buildId) this.placeAlongRun(frame, dt);
    if (this.menu) {
      const dir = now.has("Up") ? "Up" : now.has("Down") ? "Down" : "";
      if (!dir || !this.previous.has(dir)) this.repeat = .38;
      else if ((this.repeat -= dt) <= 0) { this.press(dir, frame); this.repeat = .12; }
    } else if (frame.player.alive && !frame.winner) {
      const gain = frame.hud.buildId && now.has("LT") ? .36 : frame.player.aim ? .55 : 1;
      const curve = v => v * (.29 + .71 * Math.abs(v)) * dt * gain;
      this.look(curve(rx) * 3.4, curve(ry) * 2.2);
    }
    this.previous = now;
    this.right = x;
    this.forward = y;
  }

  sample(keyboard) {
    if (keyboard) {
      const key = code => Number(this.keys.has(code));
      this.right = key("KeyD") - key("KeyA");
      this.forward = key("KeyW") - key("KeyS");
      this.lean = key("KeyX") - key("KeyZ");
      this.sprint = !!(key("ShiftLeft") || key("ShiftRight"));
      this.crouch = !!(key("ControlLeft") || key("ControlRight"));
    }
    const scale = Math.max(1, Math.hypot(this.right, this.forward));
    return {
      yaw: this.yaw, pitch: this.pitch, actions: this.actions.splice(0),
      right: this.menu ? 0 : this.right / scale, forward: this.menu ? 0 : this.forward / scale,
      lean: this.menu ? 0 : this.lean, sprint: !this.menu && this.sprint, crouch: this.crouch
    };
  }
}

function element(parent, tag, cls, text = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
function write(node, message) {
  if (node.textContent !== message) node.textContent = message;
}

class SeatHud {
  constructor(root) {
    this.el = element(root, "section", "seat-hud");
    this.top = element(this.el, "div", "seat-stats");
    this.info = element(this.el, "div", "seat-info");
    this.middle = element(this.el, "strong", "seat-middle");
    this.gear = element(this.el, "div", "seat-gear");
  }

  paint(index, frame, control, keys) {
    const { player: p, hud, winner, alive, countdown } = frame;
    const n = Math.ceil;
    write(this.top, "P" + (index + 1) + "  " + p.name + "    ·    " + alive + " left    ·    " + hud.zone +
      "\nHP " + n(p.health) + "     STA " + n(p.stamina) + "     Food " + n(p.hunger) + "     Water " + n(p.hydration));
    this.el.classList.toggle("wounded", p.hurt > .15);
    this.el.style.setProperty("--danger",String(Math.max(0,.76-p.health/100)));
    this.el.style.setProperty("--injury",String(Math.min(1,(p.hurt||0)*2.5)*(.5+(hud.impactStrength||.5)*.5)));
    this.el.classList.toggle("critical",p.health<31);
    this.middle.classList.toggle("confirmed", hud.confirmed > 0);
    write(this.middle, winner ? winner + " wins" : !p.alive ? "Eliminated  ·  #" + p.placement :
      countdown > 0 ? String(n(countdown)) : hud.confirmed > 0 ? "×" : "+");
    const storm = frame.storm;
    const outside = storm.active && Math.hypot(storm.x - frame.camera.x, storm.z - frame.camera.z) > storm.radius;
    const warning = outside ? "Outside the safe zone" : storm.warning ? "Storm in " + n(storm.seconds) + "s" : storm.moving ? "Storm moving" : "";
    const hint = keys ? hud.hint : hud.hint.replace("[E]", "[X]").replace("[Attack]", "[RT]");
    const ammo = ["bow","whisperstring","stormcaller"].includes(p.weapon) ? "arrows" :
      p.weapon === "crossbow" ? "bolts" : p.weapon === "sling" ? "stone" : "";
    const stock = ammo ? "  ·  " + (frame.pack.find(row => row[0] === ammo)?.[2] || 0) + " " + ammo : "";
    const meter = hud.charge || hud.progress || (p.weapon === "crossbow" && !p.crossbowLoaded ? p.reload : 0);
    write(this.info, !p.alive || winner ? hud.feed : [
      warning, hud.notice || hud.buildProblem || hint || hud.feed, hud.supply,
      hud.repair?.owned ? (keys?"G":"View")+" · Manage "+hud.repair.target+" "+hud.repair.hp+"/"+hud.repair.maxHealth : "",
      (hud.buildId || p.weapon).replaceAll("_", " ") + stock + (meter ? "  ·  " + n(meter * 100) + "%" : ""),
      keys ? "I pack   C craft   B build   Esc pause" : "↑ Pack   ← Craft   → Build   Menu pause"
    ].filter(Boolean).join("\n"));
    if (hud.buildId && p.alive && !winner) {
      const recipe = frame.build.find(row => row[0] === hud.buildId);
      const pieces = readyPieces(frame);
      const at = pieces.findIndex(row => row[0] === hud.buildId);
      const guide = frame.fortGuide;
      const left = at >= 0 && pieces.length > 1 ? "‹ " + pieces[(at + pieces.length - 1) % pieces.length][1] + "    " : "";
      const right = at >= 0 && pieces.length > 1 ? "    " + pieces[(at + 1) % pieces.length][1] + " ›" : "";
      const title = guide?.blueprint ? guide.title + " " + guide.placed + "/" + guide.total :
        (recipe?.[1] || hud.buildId) + " ×" + (recipe?.[4]?.copies ?? 0);
      const step = guide?.blueprint && frame.fortGhosts?.find(row => ["ready","blocked"].includes(row[16]));
      const cost = step ? frame.build.find(row => row[0] === step[0])?.[2] : recipe?.[2];
      write(this.info, [warning, keys ? title : left + "[ " + title + " ]" + right,
        hud.buildProblem || cost || hud.notice,
        keys ? "Click place   R rotate   B catalog   Backspace cancel" : "Hold RT build   A single   LT fine aim   LB/RB rotate   B cancel",
        keys ? "" : "← → Piece   ↓ Wall   ↑ Plans   Y Catalog"].filter(Boolean).join("\n"));
    }
    this.gear.hidden = !control.menu || !p.alive || !!winner;
    if (this.gear.hidden) return;
    const rows = control.rows(frame);
    this.gear.classList.toggle("radial",control.menu==="wheel");
    if(control.menu==="wheel"){
      const key="wheel"+control.index+rows.map(r=>r.id).join();
      if(this.last===key)return;
      this.last=key;this.gear.replaceChildren();
      const item=rows[control.index];
      element(this.gear,"strong","",item?item.name+" "+item.detail:"Right stick");
      rows.forEach((r,i)=>{
        const a=i*Math.PI*2/rows.length;
        const node=element(this.gear,"div",i===control.index?"chosen":"",r.name);
        node.style.left=50+38*Math.sin(a)+"%";node.style.top=50-38*Math.cos(a)+"%";
      });
      return;
    }
    control.index = clamp(control.index, 0, Math.max(0, rows.length - 1));
    const start = clamp(control.index - 2, 0, Math.max(0, rows.length - 5));
    const selected = rows[control.index];
    const extra = control.menu === "pack" ? "drop" : control.menu==="craft" && frame.stats?.[selected?.id] ? "make & equip" : selected?.saved ? "clear plan" : "";
    const key = JSON.stringify([control.index, control.menu, control.category, control.onlyReady, rows]);
    if (key === this.last) return;
    this.last = key;
    this.gear.replaceChildren();
    if(control.menu==="manage"){
      element(this.gear,"strong","","STRUCTURE");
      for(let i=0;i<rows.length;i++)element(this.gear,"div",i===control.index?"chosen":"",rows[i].name);
      element(this.gear,"small","",selected?.detail || "Out of range");
      element(this.gear,"small","",keys?"Enter select · Esc close":"A select · B close");
      return;
    }
    const tab = control.menu === "build" ? sections[control.category] : control.menu.toUpperCase();
    const filter = control.menu !== "pack" ? (keys ? "   F " : "   Y ") + (control.onlyReady ? "Show all" : "Ready only") : "";
    element(this.gear, "strong", "", tab + "   ·   " + (keys ? "← → tabs" : "LB / RB tabs") + filter);
    if (!selected) element(this.gear, "p", "", control.menu === "pack" ? "Pack empty" : "No pieces ready");
    for (let i = start; i < Math.min(rows.length, start + 5); i++) {
      const row = rows[i];
      element(this.gear, "div", i === control.index ? "chosen" : "", (row.id===p.weapon?"◆ ":"")+row.name + (row.ready ? "" : "  ·  missing supplies"));
    }
    element(this.gear, "small", "", selected?.detail || "");
    element(this.gear, "small", "", (keys ? "↑ ↓   Enter select   Esc close" : "↑ ↓   A select   B close") +
      (extra ? (keys ? "   Del " : "   X ") + extra : ""));
  }
}

class LocalRound {
  constructor({ solo, renderer, devices, leave, replay, playWorkSound, soundContacts }) {
    this.solo = solo;
    this.renderer = renderer;
    this.devices = devices;
    this.playSound = playWorkSound;
    this.soundContacts=soundContacts;
    this.events = new AbortController();
    this.root = $("local-hud");
    this.stack = $("local-layout").value === "stack";
    this.root.className = devices.length === 1 ? "single" : this.stack ? "stack" : "side";
    this.views = devices.map(() => renderer.localView());
    this.controls = solo.seats.map(s => new SeatControls(s.player.yaw));
    this.huds = devices.map(() => new SeatHud(this.root));
    this.root.hidden = false;
    $("arena").classList.add("local-round");
    const pause = element(this.root, "button", "local-pause", "Ⅱ");
    pause.setAttribute("aria-label","Pause and assign controls");
    pause.onclick = () => this.pause();
    this.overlay = element(this.root, "div", "local-overlay");
    this.overlay.hidden = true;
    const card = element(this.overlay, "div", "room-card");
    this.title = element(card, "h2", "", "Paused");
    this.reassign = devices.map((_, i) => {
      const row = element(card, "label", "", "Player " + (i + 1));
      return element(row, "select", "");
    });
    this.message = element(card, "p", "muted");
    this.resume = element(card, "button", "primary", "Resume");
    this.resume.onclick = () => {
      const chosen = this.reassign.map(select => select.value);
      if (!validDevices(chosen, connected())) {
        this.message.textContent = "Assign a different device to each player.";
        return;
      }
      chosen.forEach((id, i) => { $("device-" + (i + 1)).value = id; });
      if (this.ended) return replay();
      this.devices = chosen;
      this.overlay.hidden = true;
      this.last = performance.now();
      this.controls.forEach(c => c.reset());
    };
    element(card, "button", "", "Leave match").onclick = leave;
    this.bindInput();
    this.refresh();
    this.last = performance.now();
    this.elapsed = 0;
  }

  bindInput() {
    const on = (target, name, handler) => target.addEventListener(name, handler, { signal: this.events.signal });
    const c = this.controls[0];
    const keyboard = () => this.devices[0] === "keys" && this.overlay.hidden;
    const captured = () => keyboard() && document.pointerLockElement === this.root;
    on(window, "blur", () => this.pause());
    on(document, "visibilitychange", () => { if (document.hidden) this.pause(); });
    on(window, "gamepaddisconnected", e => {
      if (this.devices.includes(String(e.gamepad.index))) this.pause("Controller disconnected. Reconnect or choose a replacement.");
    });
    on(document, "keydown", e => {
      if (!this.overlay.hidden || e.altKey || e.metaKey || e.repeat) return;
      if (e.code === "Escape" && !c.menu) return this.pause();
      if (!keyboard()) return;
      e.preventDefault();
      c.keys.add(e.code);
      if (!c.menu && ["KeyI","KeyC","KeyB"].includes(e.code)) {
        c.open({KeyI:"pack",KeyC:"craft",KeyB:"build"}[e.code]);
        return;
      }
      const action = c.menu ? { ArrowUp:"Up", ArrowDown:"Down", ArrowLeft:"LB", ArrowRight:"RB",
        Enter:"A", Escape:"B", Delete:"X", KeyF:"Y", KeyI:"B", KeyB:"B", KeyC:"B" }[e.code] :
        { KeyG:"Back", KeyF:"Down", KeyE:"X", Space:"A", KeyQ:"B",
          KeyV:"RB", KeyT:"LB", BracketRight:"Y" }[e.code];
      if (action && (c.menu || !this.frames[0].hud.buildId)) c.press(action, this.frames[0]);
      else if (!c.menu) {
        const verb = { KeyR:"rotate:1", Backspace:"cancel", BracketLeft:"weapon:-1" }[e.code];
        if (verb) c.actions.push(verb);
      }
    });
    on(document, "keyup", e => {
      c.keys.delete(e.code);
      if (keyboard() && e.code === "KeyT") c.release("LB");
    });
    on(this.root, "mousedown", e => {
      if (!keyboard() || e.target.closest("button,select")) return;
      if (!captured()) {
        try { Promise.resolve(this.root.requestPointerLock?.()).catch(() => {}); } catch {}
        return;
      }
      if (!c.menu) c.press(e.button === 2 ? "LT" : this.frames[0].hud.buildId ? "A" : "RT", this.frames[0]);
    });
    on(document, "mouseup", e => { if (captured()) c.release(e.button === 2 ? "LT" : "RT"); });
    on(document, "mousemove", e => {
      if (captured() && !c.menu) {
        const gain = .003 * Number($("sensitivity").value) / 100;
        c.look(e.movementX * gain, -e.movementY * gain);
      }
    });
    on(document, "wheel", e => {
      if (!captured()) return;
      if (c.menu) c.press(e.deltaY > 0 ? "Down" : "Up", this.frames[0]);
      else c.actions.push(e.deltaY > 0 ? "weapon:1" : "weapon:-1");
    });
    on(document, "pointerlockchange", () => {
      if (this.locked && !captured()) this.pause();
      this.locked = captured();
    });
  }

  pause(reason = "") {
    if (!this.overlay.hidden) return;
    this.overlay.hidden = false;
    this.controls.forEach(c => c.reset());
    if (document.pointerLockElement === this.root) document.exitPointerLock();
    this.title.textContent = this.ended ? (this.solo.winner ? this.solo.winner + " wins" : "Eliminated") : "Paused";
    this.resume.textContent = this.ended ? "Play again" : "Resume";
    this.message.textContent = this.ended ? this.solo.seats.map(({player:p}) => p.name + "  #" + (p.placement || 1)).join("   ·   ") :
      reason || "Press Menu to resume or choose new controls.";
    options(this.reassign, connected(), this.devices.length === 2, this.devices);
    this.padSignature = null;
    this.armed = false;
    this.resume.focus();
  }

  refresh() {
    this.frames = this.views.map((view, i) => {
      const frame = this.solo.seatFrame(i);
      view.setFrame(frame);
      this.huds[i].paint(i, frame, this.controls[i], this.devices[i] === "keys");
      return frame;
    });
    for(const frame of this.frames)this.soundContacts?.(frame);
    const cue = this.frames.map(f => f.workSound).filter(Boolean).sort((a,b) => b.volume - a.volume)[0];
    if (cue) this.playSound(cue);
  }

  update(now) {
    const pads = connected();
    if (!this.overlay.hidden) {
      const signature = pads.map(p => p.index + p.id).join("|");
      if (signature !== this.padSignature) {
        options(this.reassign, pads, this.devices.length === 2);
        this.padSignature = signature;
      }
      const start = pads.some(p => buttons(p).includes("Start"));
      if (start && this.armed && document.hasFocus()) this.resume.click();
      this.armed = !start;
      return;
    }
    if (!validDevices(this.devices, pads)) return this.pause("Reconnect or reassign a controller.");
    const dt = clamp((now - this.last) / 1000, 0, .10);
    this.last = now;
    for (const [i, id] of this.devices.entries()) {
      const c = this.controls[i];
      if (id !== "keys") c.poll(pads.find(p => String(p.index) === id), this.frames[i], dt, () => this.pause());
      if (!this.overlay.hidden) return;
      this.views[i].setLook(c.yaw, c.pitch);
    }
    this.elapsed += dt;
    if (this.elapsed >= 1 / 30) {
      this.controls.forEach((c,i) => this.solo.setSeatInput(i, c.sample(this.devices[i] === "keys")));
      this.solo.step(this.elapsed);
      this.elapsed = 0;
      this.refresh();
      this.ended = !!this.solo.winner || this.frames.every(f => !f.player.alive);
      if (this.ended) this.pause();
    }
    this.renderer.renderLocal(this.views, now, this.stack);
  }

  dispose() {
    this.events.abort();
    if (document.pointerLockElement === this.root) document.exitPointerLock();
    this.root.replaceChildren();
    this.root.hidden = true;
    $("arena").classList.remove("local-round");
  }
}

// Hosted rooms keep a single network seat. Menu claims that seat on a pad or
// hands it back to touch/keyboard. Never pause the host's simulation.
export class OnlinePad {
  constructor() {
    this.root = $("local-hud");
    const tip = element($("lobby"), "p", "muted", "Controller · Press Menu in the arena to take control. Press it again to return to keyboard or touch.");
    tip.hidden = !navigator.getGamepads;
    this.armed = false;
  }

  reset() {
    this.armed = false;
    if (!this.active) return;
    this.active = false;
    this.root.replaceChildren();
    this.root.hidden = true;
    $("arena").classList.remove("local-round");
    this.control.reset();
  }

  sample(frame, yaw, pitch) {
    const pads = connected(), now = performance.now();
    const claim = pads.find(p => buttons(p).includes("Start"));
    if (!this.active) {
      if (!claim || !this.armed) { this.armed = !claim; return null; }
      if (document.pointerLockElement) document.exitPointerLock();
      this.active = true;
      this.index = claim.index;
      this.control = new SeatControls(yaw, pitch);
      this.root.hidden = false;
      this.root.className = "single";
      $("arena").classList.add("local-round");
      this.hud = new SeatHud(this.root);
      const exit = element(this.root,"button","local-pause","Use touch / keys");
      exit.onclick = () => { this.releaseRequested = true; };
      this.releaseRequested = false;
      this.last = now;
    }
    const pad = pads.find(p => p.index === this.index);
    if (!pad || this.releaseRequested) this.reset();
    else {
      this.control.poll(pad, frame, clamp((now - this.last) / 1000, 0, .1), () => this.reset());
      if (this.active) this.hud.paint(0, frame, this.control, false);
      this.last = now;
    }
    return this.control.sample(false);
  }
}
