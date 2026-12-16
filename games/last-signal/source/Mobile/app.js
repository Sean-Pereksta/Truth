import { ArenaRenderer } from "./render.js";

const $ = (id) => document.getElementById(id);
const room = $("room");
const arena = $("arena");
const status = $("status");
const join = $("join");
const nameInput = $("name");
const joinButton = join.querySelector("button");
const readyButton = $("ready");
const startButton = $("managed-start");
const controls = $("controls");
const stick = $("stick");
const thumb = $("stick-thumb");
const look = $("look");
const attack = $("attack");
const guard = $("guard");
const reticle = document.querySelector(".reticle");
const impact = $("impact");
const backdrop = $("drawer-backdrop");
const roster = $("roster");
const key = location.hash.slice(1);
const validKey = /^[a-zA-Z0-9_-]{24}$/.test(key);
const requestedMode = new URLSearchParams(location.search).get("mode");
const soloMode = !validKey && ["solo", "split"].includes(requestedMode);
let localControls, localRound, onlinePad;
const storageKey = "last-signal:seat:" + key;
const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const holdStops = new Set();
const mouseLayout = matchMedia("(hover: hover) and (pointer: fine)");
const movementKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "KeyZ", "KeyX"]);
const desktopActions = {
  Space: "+Jump", KeyE: "+Use", KeyQ: "+Dodge", KeyV: "+Shove", KeyF: "cycle:1",
  KeyR: "rotate:1", KeyH: "+Dismiss", BracketLeft: "weapon:-1", BracketRight: "weapon:1", Backspace: "cancel"
};
const desktopGearTabs = { KeyI: "pack", KeyC: "craft", KeyB: "build" };
const desktopKeys = new Set();
const mouseActions = new Map();
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const compressed = typeof DecompressionStream === "function";
const weaponNames = {
  fists: "Unarmed",
  knife: "Knife",
  spear: "Spear",
  sling: "Sling",
  bow: "Field bow",
  hatchet: "Hatchet",
  sword: "Sword",
  crossbow: "Crossbow",
  maul: "Ironwood Maul", staff: "Ranger's Staff", fangs: "Twin Fangs", warden: "Warden's Blade",
  stonebreaker: "Stonebreaker", thornhook: "Thornhook", emberbrand: "Emberbrand", frostguard: "Frostguard",
  whisperstring: "Whisperstring", stormcaller: "Stormcaller"
};
const materialInfo = {
  branch: ["Wood", "Chop a tree with a hatchet or check supply caches."],
  fiber: ["Fiber", "Gather plants or harvest a tree by hand."],
  stone: ["Stone", "Mine rock with a hatchet or check supply caches."],
  scrap: ["Scrap", "Search supply chests and abandoned packs."],
  cloth: ["Cloth", "Search supply chests and abandoned packs."],
  tinder: ["Tinder", "Gather dry plants or check supply caches."]
};
const recipeGroups = {
  craft: { essentials: ["Essentials", ["fire", "firekit", "bandage", "waterskin", "hatchet"]],
    gear: ["Weapons & Armor", [...Object.keys(weaponNames), "shield", "tower_shield", "buckler", "woven_vest", "scrap_cuirass"]],
    ammo: ["Ammo", ["arrows", "bolts"]] },
  build: { cover: ["Cover", ["barricade", "wall", "gate", "reinforced_wall", "reinforced_gate", "window_wall", "half_wall", "screen"]], camp: ["Camp", ["lean_to", "fire", "rain_barrel"]],
    levels: ["Levels", ["ramp", "floor", "roof", "pillar", "bridge", "ladder", "foundation", "balcony", "platform"]], blueprints: ["Blueprints", []] }
};
const gearSymbols = {
  maul: "⚒", staff: "∥", fangs: "⋀", warden: "†", stonebreaker: "⬗", thornhook: "⤴", emberbrand: "♨", frostguard: "✧",
  whisperstring: "➶", stormcaller: "ϟ", tower_shield: "⬢", buckler: "◉",
  roof: "⌂", pillar: "▍", bridge: "◠", reinforced_wall: "▦", reinforced_gate: "▣", window_wall: "▤",
  ladder: "⊟", foundation: "▁", balcony: "┛", screen: "░", half_wall: "▬", platform: "▰",
  spear: "↑", knife: "†", sword: "†", bow: ")", crossbow: "⋈", sling: "⌁", hatchet: "⚒",
  arrows: "➶", bolts: "➳", shield: "⬟", woven_vest: "▧", scrap_cuirass: "▩",
  bandage: "+", meal: "◒", berries: "❉", meat: "◒", waterskin: "♦", fire: "♨", firekit: "♨",
  barricade: "≋", wall: "▥", gate: "⊓", lean_to: "◩", ramp: "◢", rain_barrel: "⊙", floor: "▰", blueprint: "▤"
};

let socket;
let solo;
let soloFrameAt = 0;
let renderer;
let phase = "join";
let playerName = "";
let resume = "";
let seat = -1;
let ready = false;
let round = 0;
let worldRound = -1;
let sequence = 0;
let retry = null;
let retryUntil = 0;
let frameAt = 0;
let renderedFrameAt = 0;
let workAudio;
let woodSample;
let sampleLoading = false;
let lastWorkSoundAt = -Infinity;
let binaryEpoch = 0;
let pendingBinary = [];
let decodingBinary = false;
let frame = null;
let drawer = "";
let tab = "pack";
let drawerKey = "";
let readyOnly = false;
let materialFilter = "";
let closeFocus = null;
let yaw = 0;
let pitch = 0;
let right = 0;
let forward = 0;
let sprint = false;
let crouch = false;
let stickPointer = null;
let lookPointer = null;
let mouseLocked = false;
let desktopThrow = false;
let lastLook = null;
let actions = [];

try {
  if (validKey) {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
    if (/^[a-zA-Z0-9_-]{24}$/.test(saved.resume)) resume = saved.resume;
    nameInput.value = saved.name || "";
  }
} catch {
  // Private browsing can disable storage. In-page reconnection still works.
}

function rememberSeat() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ name: playerName, resume }));
  } catch {}
}

function clearSeat() {
  resume = "";
  seat = -1;
  try { sessionStorage.removeItem(storageKey); } catch {}
}

// Shared vector marks keep the controls legible on small screens without a font download.
const marks = {
  pack: "M8 6V4q0-2 4-2t4 2v2M4 12q0-6 6-6h4q6 0 6 6v8q0 2-2 2H6q-2 0-2-2ZM8 22v-8h8v8M9 10h6",
  menu: "M3 6h18M3 12h18M3 18h18",
  food: "M3 18h18M5 18a7 7 0 0 1 14 0M12 11V8M10 8h4M7 21h10M7 8c-3-2 2-3 0-6M17 8c-3-2 2-3 0-6",
  water: "M12 2Q5 11 5 15a7 7 0 1 0 14 0q0-4-7-13ZM9 15q0 3 3 3",
  sprint: "M3 7h8l4 5h5M12 8l-3 5 6 2-1 6M9 14l-3 4H2M17 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  crouch: "M4 21h6l5-6-8-1 4-6 4 4h5M20 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM8 15l-3 3",
  throw: "M2 18q5-20 19-8m-6 0h6V4M5 20h6",
  cycle: "M4 10a8 8 0 0 1 14-3l2 2m0-5v5h-5M20 14a8 8 0 0 1-14 3l-2-2m0 5v-5h5",
  use: "M3 7V3h4m10 0h4v4M3 17v4h4m10 0h4v-4M8 12l3 3 5-6",
  shove: "M3 6v12M7 6l6 6-6 6m7-12 6 6-6 6",
  guard: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5ZM12 6v11",
  jump: "M3 20h18M12 16V3m-6 6 6-6 6 6",
  build: "M4 3h10l7 6-4 4-6-6H4ZM9 8v13h4V10",
  exit: "M5 5l14 14M19 5 5 19",
  dodge: "M14 4l-8 8 8 8M6 12h12m2-6-2 2m2 10-2-2",
  attack: "M4 20l5-5M4 13l7 7M7 15 17 4l4-1-1 5L10 18",
  wall: "M3 4h18v16H3ZM3 9h18M3 15h18M9 4v5m6 0v6m-6 0v5",
  ramp: "M2 19 21 5v14ZM8 18l9-7v7",
  floor: "m2 10 10-6 10 6-10 6ZM2 14l10 6 10-6M7 7l10 6",
  gate: "M4 21V4h16v17m-4 0V8H8v13M8 9l8 10",
  barricade: "M3 8h18v4H3ZM5 5l3 14m11-14-3 14M6 16h12",
  roof: "M2 13 12 4l10 9M3 18l9-8 9 8",
  ladder: "M6 2v20M18 2v20M6 5h12M6 12h12M6 19h12",
  hatchet:"M4 21 16 3l2 1L6 22ZM11 6c-3 1-5 0-6-1L2 11q5 3 9 0M16 8l4 2 2-4-4-2",
  spear:"M3 21 16 8m0 0 1-4 5-2-2 5-4 1ZM4 17l3 3",
  bow:"M4 3q20 0 17 17L4 3Zm-1 18L21 3m-6 0h6v6",
  crossbow:"M3 6q13-3 15 15M5 7l12 12M3 21 21 3m-6 0h6v6M7 12l5 5",
  bandage:"M3 8 8 3q2-2 4 0l9 9q2 2 0 4l-5 5q-2 2-4 0l-9-9q-2-2 0-4ZM10 12h4m-2-2v4M5 11l6-6M13 19l6-6",
  sling:"M4 3q8 21 16 0M8 11l3 10M16 11l-3 10M9 9h6v4H9Z",
  fire:"M12 2q2 6-4 10L6 8q-9 15 6 14 13-1 6-15l-1 5Z",
  armor:"m8 3-6 3 3 5 2-1-1 11h12l-1-11 2 1 3-5-6-3q-4 7-8 0ZM9 14h6m-6 3h6",
  more: "M5 5h5v5H5ZM14 5h5v5h-5ZM5 14h5v5H5ZM14 14h5v5h-5Z"
};

function icon(button, id) {
  if (button.firstElementChild?.dataset.icon === id) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS(svg.namespaceURI, "path");
  svg.dataset.icon = id;
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", marks[id]);
  svg.append(path);
  const caption = document.createElement("span");
  caption.textContent = button.textContent;
  button.replaceChildren(svg, caption);
}
for (const button of document.querySelectorAll("button[data-icon]")) icon(button, button.dataset.icon);

const quickLabels = { wall: "Wall", ramp: "Ramp", floor: "Floor", roof: "Roof", gate: "Gate", barricade: "Low", ladder: "Ladder" };
let buildOrder = Object.keys(quickLabels);
let lookMultiplier = 1;
const settingsKey = "last-signal:controls:2";
const settings = ["quality", "control-size", "sensitivity", "opacity", "mirror", "compact"].map($);
function applySettings(save) {
  lookMultiplier = Number($("sensitivity").value) / 100;
  arena.style.setProperty("--size", $("control-size").value + "px");
  controls.style.opacity = Number($("opacity").value) / 100;
  arena.dataset.mirror = String($("mirror").checked);
  arena.dataset.compact = String($("compact").checked);
  if (save) {
    const options = Object.fromEntries(settings.map(field => [field.id, field.type === "checkbox" ? field.checked : field.value]));
    try { localStorage.setItem(settingsKey, JSON.stringify({ ...options, buildOrder })); } catch {}
  }
}
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) || "{}");
  for (const field of settings) {
    if (field.type === "checkbox") field.checked = saved[field.id] === true;
    else if (typeof saved[field.id] === "string") {
      if (field.id !== "quality" || Array.from(field.options).some(item => item.value === saved.quality))
        field.value = saved[field.id];
    }
  }
  const order = saved.buildOrder;
  if (Array.isArray(order) && order.length === buildOrder.length && buildOrder.every(id => order.includes(id))) buildOrder = order;
} catch {}
applySettings(false);
for (const field of settings) field.addEventListener("input", () => {
  applySettings(true);
  if (field === $("quality")) renderer?.setQuality(field.value);
});

function orderSettings() {
  const buttons = buildOrder.map((id, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = (index + 1) + " · " + quickLabels[id];
    button.addEventListener("click", () => {
      buildOrder = [id, ...buildOrder.filter(item => item !== id)];
      applySettings(true);
      stripKey = "";
      orderSettings();
      $("build-order").firstElementChild.focus();
    });
    return button;
  });
  $("build-order").replaceChildren(...buttons);
}
orderSettings();

function setText(element, value) {
  if (element.dataset.icon) element = element.lastElementChild;
  const text = value == null ? "" : String(value);
  if (element.textContent !== text) element.textContent = text;
}

function setStatus(message, error = false) {
  setText(status, message);
  status.dataset.error = String(error);
}

function setMode(next, message, error = false) {
  phase = next;
  if (next !== "playing") {
    closeDrawer(false);
    arena.hidden = true;
    room.hidden = false;
  }
  $("managed-rooms").hidden = next !== "join";
  join.hidden = (!validKey && !soloMode) || next === "lobby" || next === "playing";
  nameInput.disabled = next === "connecting";
  joinButton.disabled = next === "connecting" || (soloMode && !localControls);
  joinButton.textContent = soloMode ? ($("local-count").value === "2" ? "Start split screen" : "Start solo match") : resume ? "Reconnect" : "Join room";
  $("lobby").hidden = next !== "lobby";
  if (message !== undefined) setStatus(message, error);
}

function socketSend(data) {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(data);
  return true;
}

function clearBinary() {
  binaryEpoch++;
  pendingBinary = [];
}

function leave() {
  if (soloMode) {
    localRound?.dispose();
    localRound = null;
    solo = null;
    resetRound();
    setMode("join", "Play a new match against 23 bots.");
    return;
  }
  if (retry !== null) clearTimeout(retry);
  retry = null;
  retryUntil = 0;
  socketSend("LEAVE");
  const previous = socket;
  socket = null;
  previous?.close();
  clearSeat();
  clearBinary();
  resetRound();
  setMode("join", "You left the room.");
}

function fail(message) {
  if (retry !== null) clearTimeout(retry);
  retry = null;
  retryUntil = 0;
  const previous = socket;
  socket = null;
  previous?.close();
  clearSeat();
  clearBinary();
  resetRound();
  setMode("join", message, true);
}

function connectionLost() {
  clearBinary();
  resetRound();
  if (!resume) {
    fail("The host could not be reached. Check the invite and try again.");
    return;
  }
  if (!retryUntil) retryUntil = performance.now() + 14000;
  const remaining = retryUntil - performance.now();
  if (remaining <= 0) {
    fail("Connection lost. Check with the host and join the lobby again.");
    return;
  }
  setMode("connecting", "Reconnecting to your seat…");
  retry = setTimeout(connect, Math.min(1300, remaining));
}

function connect() {
  retry = null;
  setMode("connecting", retryUntil ? "Reconnecting to your seat…" : "Joining room…");
  const endpoint = new URL("/mobile/ws", location.origin);
  endpoint.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  endpoint.hash = "";
  endpoint.search = compressed ? "?gzip=1" : "";
  const client = new WebSocket(endpoint);
  socket = client;
  client.binaryType = "arraybuffer";
  const timeout = setTimeout(() => {
    if (socket === client && phase === "connecting") client.close();
  }, retryUntil ? Math.max(1, Math.min(4000, retryUntil - performance.now())) : 16000);
  client.addEventListener("open", () => {
    if (socket === client) socketSend(["JOIN", "LS2", key, playerName, resume].join("|"));
  });
  client.addEventListener("message", (event) => {
    if (socket !== client) return;
    if (typeof event.data === "string") handleText(event.data);
    else queueBinary(event.data);
  });
  client.addEventListener("close", () => {
    clearTimeout(timeout);
    if (socket !== client) return;
    socket = null;
    connectionLost();
  });
}

async function startSolo() {
  const devices = localControls?.selection() || ["keys"];
  if (devices.length === 0) return;
  localRound?.dispose();
  localRound = null;
  setMode("connecting", "Loading the arena…");
  $("replay").disabled = true;
  solo = null;
  resetRound();
  try {
    const { SoloArena } = await import("./solo.js");
    round = 1;
    const secondName = devices.length === 2 ? ($("second-name").value.trim() || "Player 2") : "";
    solo = new SoloArena({ name: playerName, secondName, round, arena: Number($("solo-map").value),
      difficulty: Number($("solo-difficulty")?.value ?? 1) });
    soloFrameAt = performance.now();
    setMode("playing");
    handleFrame(solo.world);
    if (devices.length === 2 || devices[0] !== "keys") {
      soundSequence=0;
      localRound = localControls.start({ solo, renderer, devices, leave, replay: startSolo, playWorkSound, soundContacts });
      arena.hidden = false;
      room.hidden = true;
    } else handleFrame(solo.frame());
  } catch (error) {
    console.error(error);
    solo = null;
    resetRound();
    setMode("join", "The solo arena could not load. Try starting a new match.", true);
  } finally {
    $("replay").disabled = false;
  }
}

function renderRoster(parts) {
  const members = [];
  for (const part of parts) {
    const [index, hint, name] = part.split(",");
    if (hint && name) members.push({ index: Number(index), hint, name });
  }
  const rows = members.map((member) => {
    const row = document.createElement("li");
    const label = document.createElement("span");
    const state = document.createElement("span");
    label.textContent = member.name;
    state.textContent = member.hint;
    if (member.hint === "Ready" || member.hint === "Host") state.classList.add("ready-state");
    row.append(label, state);
    return row;
  });
  roster.replaceChildren(...rows);
  setText($("human-count"), members.length + "/8 players");
  setText($("bot-count"), (24 - members.length) + " bots fill the arena.");
  const role = members.find((member) => member.index === seat)?.hint;
  startButton.hidden = role !== "Captain";
  readyButton.hidden = role === "Captain";
  ready = role === "Ready";
  readyButton.disabled = false;
  readyButton.setAttribute("aria-pressed", String(ready));
  setText(readyButton, ready ? "Unready" : "Ready");
}

function handleText(text) {
  const [type, ...values] = text.split("|");
  if (type === "ERROR") {
    fail(values[0] || "The room rejected your connection.");
    return;
  }
  if (type === "SEAT") {
    seat = Number(values[0]);
    if (!(Number.isInteger(seat) && seat >= 0 && seat <= 7 && /^[a-zA-Z0-9_-]{24}$/.test(values[1]))) {
      fail("The host returned an invalid seat.");
      return;
    }
    resume = values[1];
    rememberSeat();
    retryUntil = 0;
    sequence = 0;
    return;
  }
  if (seat < 0) return;
  if (type === "LOBBY") {
    if (phase !== "lobby") {
      clearBinary();
      resetRound();
    }
    renderRoster(values);
    setMode("lobby", !startButton.hidden ? "Start the match when your group is ready." : ready ? "Waiting for the host to start." : "Choose Ready when you’re set.");
  } else if (type === "ROUND") {
    const next = Number(values[0]);
    if (!Number.isInteger(next) || next < 1) return;
    clearBinary();
    resetRound();
    round = next;
    frameAt = performance.now();
    setMode("playing", "Entering the arena…");
  }
}

async function decodePacket(data) {
  let bytes = new Uint8Array(data);
  if (bytes[0] === 31 && bytes[1] === 139) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return JSON.parse(decoder.decode(bytes));
}

function queueBinary(data) {
  if (phase !== "playing") return;
  pendingBinary.push({ data, epoch: binaryEpoch });
  if (pendingBinary.length > 4) pendingBinary.splice(1, pendingBinary.length - 3);
  if (!decodingBinary) void drainBinary();
}

async function drainBinary() {
  decodingBinary = true;
  while (pendingBinary.length) {
    const { data, epoch } = pendingBinary.shift();
    try {
      const packet = await decodePacket(data);
      if (epoch === binaryEpoch) handleFrame(packet);
    } catch (error) {
      if (epoch === binaryEpoch) {
        console.error(error);
        fail("The arena view could not load.");
      }
    }
  }
  decodingBinary = false;
}

function enableWorkAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    workAudio ||= new Audio();
    if (workAudio.state !== "running") void workAudio.resume().catch(() => {});
    if (woodSample || sampleLoading) return;
    sampleLoading = true;
    const clip = soloMode ? "../../browser-assets/wood.wav" : "./assets/Audio/wood.wav";
    fetch(new URL(clip, import.meta.url))
      .then(response => {
        if (!response.ok) throw new Error("Wood audio unavailable");
        return response.arrayBuffer();
      })
      .then(bytes => workAudio.decodeAudioData(bytes))
      .then(sample => { woodSample = sample; })
      .catch(() => {})
      .finally(() => { sampleLoading = false; });
  } catch { /* Audio may be disabled by the browser. */ }
}

function playWorkSound(cue) {
  if (!cue || !Number.isFinite(cue.at) || cue.at <= lastWorkSoundAt) return;
  lastWorkSoundAt = cue.at;
  if (!woodSample || workAudio?.state !== "running" || document.hidden) return;
  const gain = workAudio.createGain();
  gain.gain.value = 0.7 * Math.max(0, Math.min(1, cue.volume));
  const source = workAudio.createBufferSource();
  source.buffer = woodSample;
  source.playbackRate.value = cue.kind === "build" ? 0.78 : 1;
  source.connect(gain);
  if (workAudio.createStereoPanner) {
    const position = workAudio.createStereoPanner();
    position.pan.value = Math.max(-1, Math.min(1, cue.pan));
    gain.connect(position).connect(workAudio.destination);
  } else gain.connect(workAudio.destination);
  source.start();
}

function resetRound() {
  for (const id of ["belt","tracked","manage"]) $(id).hidden=true;
  onlinePad?.reset();
  neutralize(false);
  lastWorkSoundAt = -Infinity;
  round = 0;
  worldRound = -1;
  frame = null;
  closeDrawer(false);
  hammerAt = -Infinity;
  lastBuild = "wall";
  renderer?.clearLook();
}

function handleFrame(packet) {
  if (!packet || phase !== "playing" || packet.round !== round) return;
  if (packet.type === "world") {
    renderer.setWorld(packet);
    worldRound = round;
    return;
  }
  if (packet.type !== "frame" || !packet.player || worldRound !== round) return;
  const first = frame === null;
  const wasAlive = frame?.player.alive && !frame.winner;
  frame = packet;
  if(first){ soundSequence=0;currentWeapon=previousWeapon=beltKey=""; }
  soundContacts(frame);
  playWorkSound(frame.workSound);
  renderedFrameAt = frameAt = performance.now();
  if (first) {
    yaw = frame.player.yaw;
    pitch = frame.player.pitch;
    arena.hidden = false;
    room.hidden = true;
  }
  if (wasAlive && (!frame.player.alive || frame.winner)) {
    onlinePad?.reset();
    neutralize(false);
    if (drawer !== "menu") closeDrawer();
  }
  if (frame.player.alive && !frame.winner) renderer.setLook(yaw, pitch);
  else renderer.clearLook();
  renderer.setFrame(frame);
  renderHud();
}

function shieldCondition(player) {
  const max = Number(player.shieldMaxHealth);
  if (!(max > 0)) return null;
  return { max: Math.ceil(max), current: Math.max(0, Math.min(Math.ceil(max), Math.ceil(Number(player.shieldHealth) || 0))) };
}

function renderNeeds(player) {
  const hungry = player.hunger < 35;
  const thirsty = player.hydration < 35;
  setText($("food-level"), Math.ceil(player.hunger));
  setText($("water-level"), Math.ceil(player.hydration));
  $("hunger").parentNode.dataset.low = String(hungry);
  $("hydration").parentNode.dataset.low = String(thirsty);
  $("needs").hidden = !player.alive || frame.winner || (!hungry && !thirsty);
  if ($("needs").hidden) return;
  const have = item => frame.pack.some(([id, , count]) => id === item && count > 0);
  const meal = have("meal");
  $("eat").hidden = !hungry || !(meal || have("berries"));
  $("eat").dataset.food = meal ? "meal" : "berries";
  $("eat").setAttribute("aria-label", meal ? "Eat a cooked meal" : "Eat berries");
  $("drink").hidden = !thirsty || !have("waterskin") || !(player.water > 0.5);
  const urgent = Math.min(player.hunger, player.hydration) < 15;
  $("needs").dataset.urgent = String(urgent);
  const low = hungry && thirsty ? "Food & water" : hungry ? "Food" : "Water";
  const cue = frame.hud.supply;
  setText($("need-text"), cue || low + (urgent ? " critical" : " low"));
}
for (const id of ["eat", "drink"]) {
  $(id).addEventListener("click", () => {
    if (canPlay() && !$(id).hidden && !$("needs").hidden) queue("pack:" + (id === "eat" ? $("eat").dataset.food : "waterskin"));
  });
}

let lastBuild = "wall";
let hammerAt = -Infinity;
let stripKey = "";
let chain = null;
let nextJump = 0;
const weaponButton = $("weapon");
const palette = $("build-strip");
const equipment = $("equipment");

function closeEquipment() {
  equipment.hidden = true;
  weaponButton.setAttribute("aria-expanded", "false");
}
// Only item IDs are persisted. Counts, eligibility and costs always come from the current seat.
const quickIds = new Set([...Object.keys(weaponNames),"bandage","berries","meal","waterskin","firekit","woven_vest","scrap_cuirass","shield","tower_shield","buckler"]);
function readList(key) {
  try { const ids=JSON.parse(localStorage.getItem("ls-kit-"+key)); if (Array.isArray(ids)) return ids.filter(id=>typeof id==="string"); } catch {}
  return [];
}
function saveList(key,ids) {
  try { localStorage.setItem("ls-kit-"+key,JSON.stringify(ids)); } catch {}
}
const assigned=readList("slots").slice(0,8), favorites=new Set(readList("stars")), pinned=readList("pins").slice(0,3);
let slots=[], beltKey="", previousWeapon="", currentWeapon="", query="", filter="all";
function itemGroup(id) {
  if (id==="hatchet" || id==="firekit") return "Tools";
  if (weaponNames[id]) return "Weapons";
  if (["arrows","bolts"].includes(id)) return "Ammo";
  if (["berries","meat","meal","waterskin"].includes(id)) return "Food & water";
  if (id==="bandage") return "Medical";
  return materialInfo[id] ? "Materials" : "Armor";
}
function matchItem(id,name,group) {
  return (filter==="all" || filter===group || filter==="star" && favorites.has(id)) &&
    (name+" "+id+" "+group).toLowerCase().includes(query);
}
function chooseQuick(id) {
  if (!canPlay() || !id || !quickIds.has(id)) return;
  if (frame.hud.buildId) queue("cancel");
  queue(id==="fists"?"equip:fists":"pack:"+id);
}
function kitButton(name,key,run) {
  const b=document.createElement("button");
  b.type="button"; b.textContent=name; b.dataset.gearKey=key;
  b.addEventListener("click",run);
  return b;
}
function favoriteButton(id) {
  const b=kitButton(favorites.has(id)?"★":"☆","star:"+id,()=>{
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    saveList("stars",[...favorites]); drawerKey=""; renderDrawer();
  });
  b.setAttribute("aria-label","Favorite "+id); b.className="kit-star";
  b.setAttribute("aria-pressed",String(favorites.has(id)));return b;
}
function setupFilters() {
  const groups=tab==="pack"?["Weapons","Tools","Armor","Medical","Food & water","Ammo","Materials"]:Object.values(recipeGroups[tab]).map(g=>g[0]);
  $("kit-filter").replaceChildren(new Option("All categories","all"),new Option("★ Favorites","star"),...groups.map(g=>new Option(g,g)));
  $("kit-search").value=query="";filter="all";
}
function refreshFilters(){
  query=$("kit-search").value.trim().toLowerCase();
  filter=$("kit-filter").value;materialFilter=""; $("gear-list").scrollTop=0;renderDrawer();
}
$("kit-search").oninput=refreshFilters;
$("kit-filter").onchange=refreshFilters;
function renderKit(){
  const {player:p,hud,pack}=frame, belt=$("belt");
  if(currentWeapon!==p.weapon){previousWeapon=currentWeapon;currentWeapon=p.weapon;}
  belt.hidden=!!(drawer || !p.alive || frame.winner || frame.countdown>0 || hud.buildId || onlinePad?.active);
  $("tracked").hidden=belt.hidden;
  const repair=hud.repair;
  $("manage").hidden=belt.hidden || !repair?.owned;
  if(repair?.owned) setText($("manage"),repair.target+" "+repair.hp+"/"+repair.maxHealth+" · Manage [G]");
  const key=JSON.stringify([assigned,p.weapon,pack,pinned,Math.ceil(p.water||0),p.crossbowLoaded]);
  if(key===beltKey)return;
  beltKey=key;
  const stock=new Map(pack.map(r=>[r[0],r[2]]));stock.set("fists",1);
  const owned=pack.map(r=>r[0]).filter(id=>quickIds.has(id));
  const free=owned.filter(id=>!assigned.includes(id));
  const rest=[...free.filter(id=>weaponNames[id]),...free.filter(id=>!weaponNames[id])];
  slots=Array.from({length:8},(_,i)=>assigned[i]||rest.shift()||"");
  belt.replaceChildren(...slots.map((id,i)=>{
    const b=kitButton("","belt:"+i,()=>chooseQuick(id));
    const label=weaponNames[id] || pack.find(r=>r[0]===id)?.[1] || id;
    b.title=label||"Assign in Pack";b.disabled=!stock.has(id);
    b.setAttribute("aria-label",(i+1)+" "+b.title);
    b.setAttribute("aria-pressed",String(id===p.weapon));
    const k=document.createElement("small"); k.textContent=i+1;
    const count=document.createElement("b");
    const ammo=({bow:"arrows",whisperstring:"arrows",crossbow:"bolts",sling:"stone",stormcaller:"stone"})[id];
    count.textContent=ammo?(stock.get(ammo)||0):id==="waterskin"?Math.ceil(p.water||0):stock.get(id)>1?stock.get(id):"";
    const name=document.createElement("span");name.textContent=label;
    b.append(k,gearIcon(id),name,count);return b;
  }));
  $("tracked").replaceChildren(...pinned.flatMap(key=>{
    const [section,id]=key.split(":");
    const r=frame[section]?.find?.(row=>row[0]===id);
    if(!r)return [];
    const line=document.createElement("div");
    line.textContent=r[1]+"  ·  "+(r[3]?"Ready":(r[4]?.needs||[]).filter(n=>n.held<n.required).map(n=>n.name+" "+n.held+"/"+n.required).join("  "));
    return [line];
  }));
}
function manage(){
  if(!canPlay() || !frame.hud.repair?.owned)return;
  openDrawer("gear",$("manage"),"build");
}
$("manage").onclick=manage;
function structureCard(status){
  const {row,actions}=gearRow("wall",status.target+" · "+status.hp+" / "+status.maxHealth,
    (status.reinforced?"Reinforced":"Your structure")+" · "+(status.reason || "Repair for 1 wood"));
  if(status.enabled)actions.append(gearAction("Repair","repair"));
  if(!status.reinforced)actions.append(gearAction("Reinforce · 2 wood","reinforce:"+status.pieceId,frame.pack.some(([id,,n])=>id==="branch"&&n>=2)));
  const drop=kitButton("Dismantle","salvage:"+status.pieceId,()=>{
    if(drop.dataset.confirm){queue("salvage:"+status.pieceId);closeDrawer();return;}
    drop.dataset.confirm="yes";drop.textContent="Confirm · supports may fall";
    setTimeout(()=>{delete drop.dataset.confirm;drop.textContent="Dismantle";},3200);
  });
  drop.className="drop";actions.append(drop);return row;
}
let soundSequence=0, lastBeat=0;
function soundContacts(f){
  const ac=workAudio;
  if(!ac || ac.state!=="running" || document.hidden)return;
  function tone(freq,end,volume,duration,pan=0){
    const wave=ac.createOscillator(), gain=ac.createGain(), now=ac.currentTime;
    wave.type="triangle";wave.frequency.setValueAtTime(freq,now);wave.frequency.exponentialRampToValueAtTime(end,now+duration);
    gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    wave.connect(gain);
    if(ac.createStereoPanner){const pos=ac.createStereoPanner();pos.pan.value=pan;gain.connect(pos).connect(ac.destination);}
    else gain.connect(ac.destination);
    wave.start();wave.stop(now+duration);
  }
  if(f.player.alive && f.player.health<31 && ac.currentTime>lastBeat){
    tone(98,38,.16,.23);lastBeat=ac.currentTime+.52+f.player.health*.014;
  }
  for(const c of f.contacts||[]){
    if(c.id<=soundSequence)continue;
    soundSequence=c.id;
    const dx=c.x-f.camera.x,dz=c.z-f.camera.z,d=Math.hypot(dx,dz);
    if(d>23 || f.simTime-c.born>.22)continue;
    const volume=.26/(1+d*.24),pan=Math.sin(Math.atan2(dx,dz)-f.camera.yaw);
    const hard=["guard","armor","stone"].includes(c.kind);
    const freq=({wood:245,build:160,stone:920,guard:1430,armor:1210,leaf:460,water:610})[c.kind]||124;
    tone(freq*(.94+Math.random()*.12),hard?freq*.68:42,volume,hard?.26:.17,pan);
    tone(hard?2200:85,39,volume*.7,.13,pan);
  }
}

function showEquipment() {
  if (!canPlay() || frame.hud.buildId) return;
  const available = ["fists", ...frame.pack.filter(([id]) => id !== "fists" && Object.hasOwn(weaponNames, id)).map(row => row[0])];
  equipment.replaceChildren(...available.map(id => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = weaponNames[id];
    button.setAttribute("aria-pressed", String(id === frame.player.weapon));
    button.addEventListener("click", () => {
      if (canPlay()) queue(id === "fists" ? "equip:fists" : "pack:" + id);
      closeEquipment();
    });
    return button;
  }));
  equipment.hidden = false;
  equipment.scrollLeft = 0;
  weaponButton.setAttribute("aria-expanded", "true");
}

function renderBuildStrip(id) {
  palette.hidden = !id;
  if (!id) {
    chain = null;
    return;
  }
  if (chain && chain.id !== id) chain = null;
  closeEquipment();
  lastBuild = id;
  const entries = buildOrder.map(key => frame.build.find(row => row[0] === key)).filter(Boolean);
  const key = id + ":" + entries.map(([key, , , ready, details]) => key + ready + details?.copies).join("/");
  if (key === stripKey) return;
  stripKey = key;
  const offset = palette.scrollLeft;
  const buttons = entries.map(([key, name, cost, ready, details]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = quickLabels[key];
    icon(button, key);
    button.setAttribute("aria-pressed", String(key === id));
    button.title = name + " · " + cost;
    const count = document.createElement("b");
    count.textContent = details?.copies ?? (ready ? "✓" : "0");
    button.setAttribute("aria-label", button.title + " · " + count.textContent + " available");
    button.dataset.ready = String(ready);
    button.append(count);
    button.addEventListener("click", () => {
      if (!canPlay()) return;
      if (ready) queue("build:" + key);
      else openDrawer("gear", $("quick-build"), "build");
    });
    return button;
  });
  const more = document.createElement("button");
  more.type = "button";
  more.textContent = "All";
  more.setAttribute("aria-label", "All structures and blueprints");
  icon(more, "more");
  more.addEventListener("click", () => openDrawer("gear", $("quick-build"), "build"));
  palette.replaceChildren(...buttons, more);
  palette.scrollLeft = offset;
}

$("quick-build").addEventListener("click", () => {
  if (!canPlay()) return;
  closeEquipment();
  const now = performance.now();
  const double = now - hammerAt < 310;
  hammerAt = double ? -Infinity : now;
  if (frame.hud.buildId && !double) {
    queue("cancel");
    return;
  }
  const row = frame.build.find(([id, , , ready, details]) => id === (double ? "wall" : lastBuild) && (ready || details?.blueprint)) ||
    (!double && frame.build.find(([id, , , ready]) => ready && buildOrder.includes(id)));
  if (row) queue("build:" + row[0]);
  else openDrawer("gear", $("quick-build"), "build");
});

let switchPointer = null;
let switchTimer = null;
function stopSwitch() {
  clearTimeout(switchTimer);
  const pointer = switchPointer;
  switchPointer = null;
  if (pointer !== null && weaponButton.hasPointerCapture(pointer)) weaponButton.releasePointerCapture(pointer);
}
function switchWeapon() {
  if (!canPlay()) return;
  if (!equipment.hidden) closeEquipment();
  else queue(frame.hud.buildId ? "cancel" : "weapon:1");
}
weaponButton.addEventListener("pointerdown", event => {
  if (!canPlay() || switchPointer !== null || event.button !== 0) return;
  switchPointer = event.pointerId;
  weaponButton.setPointerCapture(switchPointer);
  if (!frame.hud.buildId) switchTimer = setTimeout(() => {
    stopSwitch();
    showEquipment();
  }, 325);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  weaponButton.addEventListener(type, event => {
    if (switchPointer !== event.pointerId) return;
    stopSwitch();
    if (type === "pointerup") switchWeapon();
  });
}
weaponButton.addEventListener("click", event => { if (!event.detail && !event.pointerType) switchWeapon(); });
holdStops.add(() => { stopSwitch(); closeEquipment(); chain = null; nextJump = 0; });
arena.addEventListener("pointerdown", event => {
  if (!equipment.hidden && !equipment.contains(event.target) && !weaponButton.contains(event.target)) closeEquipment();
}, true);

function renderHud() {
  const { player, hud, storm } = frame;
  for (const stat of ["health", "stamina", "hunger", "hydration"]) $(stat).value = player[stat];
  renderNeeds(player);
  setText($("zone"), hud.zone);
  setText($("alive"), frame.alive + " alive");
  arena.dataset.hurt = String(player.hurt > 0.12);
  arena.style.setProperty("--danger",String(Math.max(0,.76-player.health/100)));
  arena.style.setProperty("--injury",String(Math.min(1,(player.hurt||0)*2.5)*(.5+(hud.impactStrength||.5)*.5)));
  arena.classList.toggle("critical", player.health<31);
  if(reticle)reticle.dataset.kind=hud.confirmKind || "hit";
  renderKit();
  const outside = storm.active && Math.hypot(frame.camera.x - storm.x, frame.camera.z - storm.z) > storm.radius;
  const stormText = outside ? "Outside the safe zone" : storm.moving ? "Storm moving" :
    storm.warning ? "Storm moves in " + Math.max(0, Math.ceil(storm.seconds)) + "s" : "";
  setText($("storm"), stormText);
  $("storm").dataset.danger = String(outside);
  setText($("event"), hud.event);
  setText($("feed"), hud.feed);
  setText($("notice"), hud.buildId && hud.notice?.startsWith("Placed ") ? "" : hud.notice);
  const touchHint = (hud.hint || "")
    .replace(/\s*\[[^\]]+\]\s*(?:Next action|Place|Rotate|Cancel)\b/g, "")
    .replace(/\[[^\]]+\]\s*/g, "").trim();
  const showKeyHints = mouseLayout.matches && arena.dataset.input !== "touch";
  const repairInfo = hud.repair;
  const repairHint = repairInfo && (repairInfo.enabled ? (showKeyHints ? "[Y] Repair" : "Repair") +
    (repairInfo.target ? " " + repairInfo.target : "") : repairInfo.reason);
  const fort = frame.fortGuide;
  const previewError = hud.buildProblem || fort?.error;
  const recipe = frame.build.find(([id]) => id === hud.buildId);
  const copies = fort?.copies ?? recipe?.[4]?.copies;
  const template = hud.buildId?.startsWith("blueprint_");
  const hint = showKeyHints ? hud.hint : hud.buildId ? "" : touchHint;
  setText($("hint"), previewError || hint || (!hud.buildId && repairHint) || "");
  const fortNotes = template ? [fort?.title, fort?.placed + "/" + fort?.total] :
    [recipe?.[1], Number.isFinite(copies) ? "×" + copies : "", !showKeyHints && recipe?.[2]];
  $("fort-guide").hidden = !hud.buildId || Boolean(previewError);
  setText($("fort-guide"), fortNotes.filter(Boolean).join(" · "));
  const crossbow = player.weapon === "crossbow";
  const reload = crossbow ? player.reload || 0 : 0;
  const currentProgress = Math.max(hud.progress || 0, hud.charge || 0, player.charge || 0, reload);
  $("progress").hidden = currentProgress <= 0;
  $("progress").value = currentProgress;

  const building = Boolean(hud.buildId);
  const playing = player.alive && !frame.winner;
  const countdown = frame.countdown > 0;
  controls.hidden = !playing;
  $("aim").hidden = !playing || countdown || Boolean(drawer);
  $("countdown").hidden = !playing || !countdown;
  setText($("countdown-seconds"), Math.ceil(frame.countdown));
  if (arena.dataset.building !== String(building)) {
    arena.dataset.building = String(building);
    $("quick-build").setAttribute("aria-pressed", String(building));
    icon($("quick-build"), building ? "exit" : "build");
    setText($("quick-build"), building ? "Exit" : "Build");
    icon(attack, building ? "build" : "attack");
  }
  renderBuildStrip(hud.buildId);
  $("rotate-build").hidden = !building;
  $("rotate-build").disabled = Boolean(fort?.anchored);
  $("shove").hidden = building;
  $("throw").hidden = building || player.weapon !== "spear";
  const focusCount = hud.focusOptions?.length;
  $("cycle").hidden = building || !(focusCount > 1);
  const use = $("use");
  const repair = Boolean(repairInfo?.enabled || repairInfo?.active);
  use.hidden = building || (!repair && focusCount === 0);
  use.disabled = countdown || Boolean(repairInfo?.active);
  use.dataset.command = repair ? "repair" : "+Use";
  const useLabel = ({ water: "Drink", drink: "Drink", barrel: "Drink", pick: "Take", fill: "Fill", cook: "Cook" })[hud.useAction];
  setText(use, repairInfo?.active ? "Fixing" : repair ? "Repair" : useLabel || "Use");
  const ammoId = ({ crossbow: "bolts", bow: "arrows", whisperstring: "arrows", sling: "stone", stormcaller: "stone" })[player.weapon];
  const ammo = ammoId ? frame.pack.find(([id]) => id === ammoId)?.[2] || 0 : null;
  const crossbowEmpty = crossbow && !player.crossbowLoaded;
  setText(attack, building ? "Place" : crossbowEmpty ? (ammo ? "Loading" : "No bolts") : crossbow ? "Fire" : "Attack");
  // Keep capture on an invalid footprint so dragging back to a valid one resumes the chain.
  attack.disabled = countdown || (!building && crossbowEmpty && !attack.dataset.held);
  attack.dataset.blocked = String(building && !frame.ghostFits);
  const ranged = Boolean(ammoId);
  const shield = shieldCondition(player);
  guard.hidden = building;
  const guardLabel = player.shield ? "Shield" : ranged ? "Aim" : "Guard";
  setText(guard, player.shield && shield ? shield.current : guardLabel);
  guard.setAttribute("aria-label", player.shield && shield ? "Hold to raise shield. Durability " + shield.current + " of " + shield.max : guardLabel);
  guard.dataset.worn = String(Boolean(player.shield && shield && shield.current <= shield.max / 3));
  guard.setAttribute("aria-pressed", String(player.guard || player.aim || false));
  const weapon = weaponNames[player.weapon] || player.weapon;
  const weaponText = ammo === null ? weapon : weapon + " · " + ammo;
  setText(weaponButton, (building ? "↩ " : "↻ ") + weaponText);
  weaponButton.setAttribute("aria-label", building ? "Return to " + weapon : "Switch weapon. Equipped: " + weaponText);
  $("outcome").hidden = playing;
  setText($("outcome-title"), frame.winner && player.alive ? "Last survivor" :
    !player.alive ? "Eliminated" : "");
  setText($("outcome-detail"), frame.winner ? (frame.winner + " won the round.") :
    soloMode ? "Placed #" + player.placement + " of 24." :
      player.placement ? "Placed #" + player.placement + ". Waiting for a winner." : "Waiting for a winner.");
  renderDrawer();
}

function canPlay() {
  return !onlinePad?.active && phase === "playing" && frame?.player.alive && !frame.winner && frame.countdown <= 0 && !drawer;
}

function queue(action) {
  if (action === "cancel" || action.startsWith("build:")) chain = null;
  if (phase === "playing" && frame && frame.player.alive && !frame.winner && actions.length < 24) {
    actions.push(action);
  }
}

function sendInput() {
  if (phase !== "playing" || !frame || !frame.player.alive || frame.winner) return;
  if (!solo && (socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > 2048)) return;
  repeatHeld(performance.now());
  const keyRight = Number(desktopKeys.has("KeyD")) - Number(desktopKeys.has("KeyA"));
  const keyForward = Number(desktopKeys.has("KeyW")) - Number(desktopKeys.has("KeyS"));
  const keyScale = Math.max(1, Math.hypot(keyRight, keyForward));
  let moveRight = stickPointer === null ? keyRight / keyScale : right;
  let moveForward = stickPointer === null ? keyForward / keyScale : forward;
  let lean = Number(desktopKeys.has("KeyX")) - Number(desktopKeys.has("KeyZ"));
  let running = sprint || desktopKeys.has("ShiftLeft") || desktopKeys.has("ShiftRight");
  let crouching = crouch || desktopKeys.has("ControlLeft") || desktopKeys.has("ControlRight");
  if (solo) {
    solo.setInput({ right: moveRight, forward: moveForward, lean, yaw, pitch, sprint: running, crouch: crouching, actions });
    actions = [];
    return;
  }
  if (onlinePad && !drawer && !document.hidden && document.hasFocus()) {
    const pad = onlinePad.sample(frame, yaw, pitch);
    if (pad) {
      ({ right:moveRight, forward:moveForward, lean, yaw, pitch, sprint:running, crouch:crouching, actions } = pad);
      renderer.setLook(yaw, pitch);
    }
  }
  const fragments = actions.map((action) => encoder.encode(action));
  const bytes = new Uint8Array(31 + fragments.reduce((size, part) => size + 1 + part.length, 0));
  const header = new DataView(bytes.buffer);
  header.setUint8(0, 1);
  header.setInt32(1, round, true);
  header.setInt32(5, ++sequence, true);
  header.setFloat32(9, moveRight, true);
  header.setFloat32(13, moveForward, true);
  header.setFloat32(17, lean, true);
  header.setFloat32(21, yaw, true);
  header.setFloat32(25, pitch, true);
  header.setUint8(29, (running ? 1 : 0) | (crouching ? 2 : 0));
  header.setUint8(30, fragments.length);
  let offset = 31;
  for (const part of fragments) {
    bytes[offset++] = part.length;
    bytes.set(part, offset);
    offset += part.length;
  }
  if (socketSend(bytes)) actions = [];
}

function neutralize(transmit) {
  onlinePad?.reset();
  desktopKeys.clear();
  mouseActions.clear();
  desktopThrow = false;
  if (document.pointerLockElement === look) {
    mouseLocked = false;
    document.exitPointerLock();
  }
  const moving = stickPointer;
  const looking = lookPointer;
  stickPointer = lookPointer = null;
  lastLook = null;
  if (moving !== null && stick.hasPointerCapture(moving)) stick.releasePointerCapture(moving);
  if (looking !== null && look.hasPointerCapture(looking)) look.releasePointerCapture(looking);
  for (const stop of holdStops) stop();
  right = forward = 0;
  sprint = crouch = false;
  $("sprint").setAttribute("aria-pressed", "false");
  $("crouch").setAttribute("aria-pressed", "false");
  thumb.style.transform = "";
  actions = [];
  if (transmit) {
    queue("unfocus");
    sendInput();
  }
}

function stickMove(event) {
  const bounds = stick.getBoundingClientRect();
  const radius = bounds.width * 0.31;
  const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
  const y = (event.clientY - bounds.top - bounds.height / 2) / radius;
  const scale = Math.max(1, Math.hypot(x, y));
  right = x / scale;
  forward = -y / scale;
  if (Math.hypot(right, forward) < 0.09) right = forward = 0;
  thumb.style.transform = "translate(" + (right * radius) + "px," + (-forward * radius) + "px)";
}

stick.addEventListener("pointerdown", (event) => {
  if (!canPlay() || stickPointer !== null || event.button !== 0) return;
  stickPointer = event.pointerId;
  stick.setPointerCapture(stickPointer);
  stickMove(event);
});
stick.addEventListener("pointermove", (event) => {
  if (event.pointerId === stickPointer) stickMove(event);
});
function releaseStick(event) {
  if (event.pointerId !== stickPointer) return;
  stickPointer = null;
  right = forward = 0;
  thumb.style.transform = "";
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) stick.addEventListener(type, releaseStick);

function updateLook(dx, dy) {
  const sensitivity = (frame.player.aim ? 0.0047 : 0.0069) * lookMultiplier;
  const nextYaw = yaw + dx * sensitivity;
  yaw = Math.atan2(Math.sin(nextYaw), Math.cos(nextYaw));
  pitch = Math.max(-1.46, Math.min(1.46, pitch - dy * sensitivity));
  renderer.setLook(yaw, pitch);
}

look.addEventListener("pointerdown", (event) => {
  if (!canPlay() || document.pointerLockElement === look || lookPointer !== null || event.button !== 0) return;
  if (event.pointerType === "mouse" && look.requestPointerLock) {
    try { Promise.resolve(look.requestPointerLock()).catch(() => {}); } catch {}
  }
  lookPointer = event.pointerId;
  look.setPointerCapture(lookPointer);
  lastLook = [event.clientX, event.clientY];
});
look.addEventListener("pointermove", (event) => {
  if (event.pointerId !== lookPointer || document.pointerLockElement === look) return;
  updateLook(event.clientX - lastLook[0], event.clientY - lastLook[1]);
  lastLook = [event.clientX, event.clientY];
});
function releaseLook(event) {
  if (event.pointerId !== lookPointer) return;
  lookPointer = null;
  lastLook = null;
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) look.addEventListener(type, releaseLook);
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === look) {
    mouseLocked = true;
    const id = lookPointer;
    lookPointer = null;
    lastLook = null;
    if (id !== null && look.hasPointerCapture(id)) look.releasePointerCapture(id);
  } else if (mouseLocked) {
    mouseLocked = false;
    if (!onlinePad?.active) neutralize(true);
  }
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement === look && canPlay()) updateLook(event.movementX, event.movementY);
});
look.addEventListener("mousedown", (event) => {
  if (document.pointerLockElement !== look || !canPlay() || mouseActions.has(event.button)) return;
  const action = event.button === 0 ? attackCommand(event.shiftKey) :
    event.button === 2 && !frame.hud.buildId ? "+Guard" : "";
  if (action.startsWith("+")) mouseActions.set(event.button, action.slice(1));
  if (action) queue(action);
});
document.addEventListener("mouseup", (event) => {
  const action = mouseActions.get(event.button);
  if (action) {
    mouseActions.delete(event.button);
    queue("-" + action);
  }
});
look.addEventListener("wheel", (event) => {
  if (document.pointerLockElement !== look || !canPlay() || !event.deltaY) return;
  event.preventDefault();
  queue(event.deltaY > 0 ? "weapon:1" : "weapon:-1");
}, { passive: false });

// Run through the input pump, so tab suspension or network backpressure never queues a burst.
function repeatHeld(now) {
  if (!canPlay()) return;
  if (nextJump && now >= nextJump) {
    queue("+Jump");
    nextJump = now + 320;
  }
  if (!chain || now < chain.at || chain.id !== frame.hud.buildId || !frame.ghostFits || actions.includes("repeat")) return;
  const target = frame.fortGhosts?.find(row => row[16] === "ready") || frame.ghost;
  if (!target) return;
  const key = [target[0], ...target.slice(1, 4).map(value => Math.round(value * 20)), frame.fortGuide?.placed].join("/");
  if (chain.last === key) return;
  queue("repeat");
  chain.last = key;
  chain.at = now + 330;
}

function bindHold(button, command) {
  let pointer = null;
  let action = "";
  let x, y;
  const clear = () => {
    const released = pointer;
    pointer = null;
    if (action === "repeat") chain = null;
    if (action === "+Jump") nextJump = 0;
    action = "";
    button.removeAttribute("data-held");
    if (released !== null && button.hasPointerCapture(released)) button.releasePointerCapture(released);
  };
  holdStops.add(clear);
  button.addEventListener("pointerdown", event => {
    if (!canPlay() || button.disabled || pointer !== null || event.button !== 0) return;
    action = command();
    if (!action) return;
    pointer = event.pointerId;
    x = event.clientX;
    y = event.clientY;
    button.setPointerCapture(pointer);
    button.dataset.held = "true";
    if (action === "repeat") {
      chain = { id: frame.hud.buildId, at: 0 };
      sendInput();
    } else {
      if (action === "+Jump") nextJump = performance.now() + 320;
      queue(action);
    }
  });
  button.addEventListener("pointermove", event => {
    if (pointer !== event.pointerId || !canPlay()) return;
    updateLook(event.clientX - x, event.clientY - y);
    x = event.clientX;
    y = event.clientY;
  });
  function release(event) {
    if (event.pointerId !== pointer) return;
    if (action.startsWith("+") && action !== "+Jump") queue(event.type === "pointerup" ? "-" + action.slice(1) : "unfocus");
    clear();
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, release);
  button.addEventListener("click", event => {
    if (event.detail || event.pointerType || !canPlay()) return;
    const tap = command();
    if (!tap || (tap === "repeat" && !frame.ghostFits)) return;
    queue(tap);
    if (tap.startsWith("+") && tap !== "+Jump") queue("-" + tap.slice(1));
  });
}
function attackCommand(repeat = false) {
  if (attack.disabled) return "";
  if (frame.hud.buildId) return repeat ? "repeat" : "place";
  return frame.player.weapon === "crossbow" && !frame.player.crossbowLoaded ? "" : "+Attack";
}
bindHold(attack, () => attackCommand(true));
bindHold($("jump"), () => "+Jump");
for (const button of document.querySelectorAll("[data-hold]")) bindHold(button, () => "+" + button.dataset.hold);

controls.addEventListener("click", (event) => {
  const command = event.target.closest("[data-command]")?.dataset.command;
  if (command && canPlay()) queue(command);
});

$("sprint").addEventListener("click", () => {
  if (!canPlay()) return;
  sprint = !sprint;
  if (sprint) crouch = false;
  $("sprint").setAttribute("aria-pressed", String(sprint));
  $("crouch").setAttribute("aria-pressed", String(crouch));
});
$("crouch").addEventListener("click", () => {
  if (!canPlay()) return;
  crouch = !crouch;
  if (crouch) sprint = false;
  $("sprint").setAttribute("aria-pressed", String(sprint));
  $("crouch").setAttribute("aria-pressed", String(crouch));
});
function openDrawer(section, trigger, gearTab = "pack") {
  if (drawer) return;
  neutralize(true);
  drawer = section;
  if (section === "gear") {
    tab = gearTab;
    setupFilters();
    materialFilter = "";
    $("gear-list").scrollTop = 0;
  }
  closeFocus = trigger;
  backdrop.hidden = false;
  setText($("drawer-title"), section === "menu" ? "Menu" : "Field kit");
  $("kit-filterbar").hidden = section === "menu";
  $("drawer").classList.toggle("field-kit",section==="gear");
  $("gear-tabs").hidden = section === "menu";
  $("gear-options").hidden = true;
  $("gear-list").hidden = section === "menu";
  $("menu-actions").hidden = section !== "menu";
  $("aim").hidden = true;
  $("drawer-close").focus();
  renderDrawer();
}

function closeDrawer(restoreFocus = true) {
  if (!drawer) return;
  backdrop.hidden = true;
  drawer = "";
  drawerKey = "";
  if (frame) $("aim").hidden = !frame.player.alive || Boolean(frame.winner) || frame.countdown > 0;
  if (restoreFocus && closeFocus) closeFocus.focus();
  closeFocus = null;
}

function gearAction(text, action, available = true, keepOpen = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.disabled = !available;
  button.dataset.gearKey = action;
  button.addEventListener("click", () => {
    queue(action);
    if (keepOpen) sendInput();
    else closeDrawer();
  });
  return button;
}

function gearIcon(id) {
  const icon = document.createElement("span");
  icon.className = "gear-icon";
  icon.setAttribute("aria-hidden", "true");
  const glyph=({sword:"attack",knife:"attack",warden:"attack",stonebreaker:"hatchet",maul:"hatchet",staff:"spear",
    shield:"guard",buckler:"guard",tower_shield:"guard",meal:"food",waterskin:"water",scrap_cuirass:"armor",woven_vest:"armor",
    firekit:"fire",reinforced_gate:"gate",reinforced_wall:"wall",whisperstring:"bow",stormcaller:"bow"})[id] || id;
  if (marks[glyph]) {
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const path=document.createElementNS(svg.namespaceURI,"path");
    svg.setAttribute("viewBox","0 0 24 24");path.setAttribute("d",marks[glyph]);
    svg.append(path);icon.append(svg);
  }
  else if (materialInfo[id]) icon.dataset.material = id;
  else icon.dataset.symbol = gearSymbols[id] || (id.startsWith("blueprint_") ? gearSymbols.blueprint : "·");
  return icon;
}

function gearRow(id, title, description) {
  const row = document.createElement("div");
  row.className = "gear-item";
  const copy = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = title;
  copy.append(heading);
  if (description) addRecipeNote(copy, description);
  const actions = document.createElement("div");
  actions.className = "gear-item-actions";
  row.append(gearIcon(id), copy, actions);
  return { row, copy, actions };
}

function addRecipeNote(parent, text) {
  const detail = document.createElement("small");
  detail.textContent = text;
  parent.append(detail);
  return detail;
}

function packRow([id, name, count, rarity, trait], player, usable) {
  const selected = id === player.weapon;
  const water = id === "waterskin" ? Math.floor(player.water || 0) + " water" : "";
  const shieldItem = ["shield", "tower_shield", "buckler"].includes(id);
  const activeShield = shieldItem && (player.shieldId || "shield") === id;
  const shield = activeShield ? shieldCondition(player) : null;
  const detail = activeShield && !player.shield ? "Equip a compatible weapon" : "";
  const { row, copy, actions } = gearRow(id, name + (count > 1 ? " x" + count : ""),
    water || detail || (selected || activeShield ? "Equipped" : ""));
  if (rarity) {
    row.dataset.rarity = rarity.toLowerCase();
    addRecipeNote(copy, [rarity, trait].filter(Boolean).join(" · ")).className = "rarity";
  }
  if (shield) {
    const meter = document.createElement("progress");
    meter.className = "gear-shield-meter";
    meter.max = shield.max;
    meter.value = shield.current;
    meter.setAttribute("aria-label", "Shield durability");
    if (shield.current > 0) copy.append(meter);
  }
  let action = "";
  if (id in weaponNames && id !== "fists" && !selected) action = "Equip";
  if (shieldItem && (solo || "shieldId" in player) && !activeShield) action = "Equip";
  if (id === "bandage") action = "Apply";
  if (id === "meal" || id === "berries") action = "Eat";
  if (id === "firekit") action = "Place";
  if (id === "waterskin" && player.water > 0.5) action = "Drink";
  if (id === "woven_vest" || id === "scrap_cuirass") action = id === player.armor ? "Remove" : "Wear";
  if (action) actions.append(gearAction(action, "pack:" + id, usable)); 
  row.dataset.held=String(selected || activeShield || player.armor===id);
  const info=frame.stats?.[id], equipped=frame.stats?.[player.weapon];
  if(info){
    const compare=key=>!selected && equipped?.[key]!=null && equipped[key]!==info[key] ? (info[key]>equipped[key]?" ↑":" ↓") : "";
    addRecipeNote(copy,"Damage "+info.damage+compare("damage")+" · Reach "+(info.range||info.reach)+" m · "+info.delay+"s recovery");
  }
  actions.append(favoriteButton(id));
  if(quickIds.has(id)){
    const select=document.createElement("select");
    select.setAttribute("aria-label","Quick slot for "+name);
    select.dataset.gearKey="bind:"+id;
    select.append(new Option("Auto",""));
    for(let i=0;i<8;i++)select.append(new Option("Slot "+(i+1)+(assigned[i] && assigned[i]!==id?" · "+assigned[i]:""),String(i)));
    select.value=assigned.includes(id)?String(assigned.indexOf(id)):"";
    select.onchange=()=>{
      const old=assigned.indexOf(id);
      if(old>=0)assigned[old]="";
      while(assigned.length<8)assigned.push("");
      if(select.value!=="")assigned[Number(select.value)]=id;
      saveList("slots",assigned);drawerKey="";renderKit();renderDrawer();
    };
    actions.append(select);
  }
  const drop = gearAction("Drop", "drop:" + id, usable && !selected, true);
  drop.classList.add("drop");
  drop.setAttribute("aria-label", "Drop one " + name);
  actions.append(drop);
  return row;
}

function gearGroup(title, rows) {
  const group = document.createElement("div");
  group.className = "gear-group";
  const heading = document.createElement("h3");
  heading.textContent = title;
  group.append(heading, ...rows);
  return group;
}

function recipeInfo(entry, section) {
  const [id, name, cost, affordable, details = {}] = entry;
  const groups = recipeGroups[section];
  const category = id.startsWith("blueprint_") ? "blueprints" :
    Object.entries(groups).find(([, [, ids]]) => ids.includes(id))?.[0] ||
    Object.entries(groups).find(([, [title]]) => title === details.category)?.[0] ||
    (Object.hasOwn(groups, details.category) ? details.category : Object.keys(groups)[0]);
  return { ...details, id, name, cost, affordable, category, needs: details.needs || [] };
}

function materialName(id) {
  return materialInfo[id]?.[0] || id.replaceAll("_", " ");
}

function selectGearTab(section, keepMaterial = false) {
  tab = section;
  setupFilters();
  if (!keepMaterial) materialFilter = "";
  $("gear-list").scrollTop = 0;
  renderDrawer();
}

function showMaterial(id) {
  if (!materialInfo[id]) return;
  materialFilter = id;
  selectGearTab("pack", true);
  $("material-back")?.focus();
}

function ingredientChips(recipe, section) {
  const row = document.createElement("div");
  row.className = "gear-needs";
  for (const need of recipe.needs) {
    const name = need.name || materialName(need.id);
    const inspectable = Boolean(materialInfo[need.id]);
    const chip = document.createElement(inspectable ? "button" : "span");
    chip.className = "gear-need";
    chip.dataset.missing = String(need.held < need.required);
    const tally = document.createElement("b");
    tally.textContent = need.held + "/" + need.required;
    chip.append(gearIcon(need.id), name, tally);
    if (inspectable) {
      chip.type = "button";
      chip.dataset.gearKey = section + ":" + recipe.id + ":material:" + need.id;
      chip.setAttribute("aria-label", name + ": have " + need.held + " of " + need.required + ". View uses.");
      chip.title = need.source || materialInfo[need.id][1];
      chip.addEventListener("click", () => showMaterial(need.id));
    }
    row.append(chip);
  }
  return row;
}

function recipeRow(recipe, section, usable) {
  const { id, name, description, needs } = recipe;
  const building = section === "build";
  const batch = !building && recipe.category === "ammo" && recipe.yield > 1;
  const { row, copy, actions } = gearRow(id, name, description);
  row.classList.add("gear-item--recipe");
  row.dataset.ready = String(recipe.affordable);
  if (needs.length) {
    copy.append(ingredientChips(recipe, section));
    const missing = needs.filter(need => need.required > need.held);
    if (missing.length) {
      const quantities = missing.map(need => (need.required - need.held) + " " + (need.name || materialName(need.id)).toLowerCase());
      const source = missing.length === 1 ? missing[0].source || materialInfo[missing[0].id]?.[1] : "";
      const summary = addRecipeNote(copy, "Need " + quantities.join(", ") + (recipe.blueprint ? " for the full blueprint" : "") +
        (source ? ". " + source : ""));
      summary.dataset.missing = "true";
    }
  } else if (recipe.cost) {
    addRecipeNote(copy, recipe.cost);
  }
  if (building && Number.isFinite(recipe.copies)) {
    addRecipeNote(copy, "Can afford " + recipe.copies).className = "gear-count";
  }
  if (recipe.kit) addRecipeNote(copy, "Uses a Campfire Kit from your pack.");
  const action = building ? recipe.saved ? "Resume" : recipe.blueprint ? "Preview" : "Select" : batch ? "Make " + recipe.yield : "Make";
  actions.append(gearAction(action, section + ":" + id, usable && (recipe.affordable || Boolean(recipe.blueprint)), !building));
  actions.append(favoriteButton(id));
  const pinKey=section+":"+id;
  const pin=kitButton(pinned.includes(pinKey)?"Unpin":"Pin","pin:"+pinKey,()=>{
    if(pinned.includes(pinKey))pinned.splice(pinned.indexOf(pinKey),1);
    else if(pinned.length<3)pinned.push(pinKey);
    saveList("pins",pinned);drawerKey="";renderKit();renderDrawer();
  });
  pin.disabled=pinned.length>=3&&!pinned.includes(pinKey);
  if(pin.disabled)pin.title="Unpin one of three tracked recipes";
  actions.append(pin);
  if(!building && solo && recipe.copies>1) actions.append(gearAction("Max ×"+Math.min(99,recipe.copies)*recipe.yield,"craft:"+id+":max",usable,true));
  if(!building && solo && weaponNames[id]) actions.append(gearAction("Make & equip","makeEquip:"+id,usable&&recipe.affordable));
  if (recipe.saved && recipe.blueprint) {
    const reset = gearAction("Start over", "abandon-blueprint:" + id, usable, true);
    reset.title = "Forget this plan and leave the pieces already built.";
    actions.append(reset);
  }
  if (batch) {
    const multiple = gearAction("Make " + recipe.yield * 3, section + ":" + id + ":3", usable && recipe.copies >= 3, true);
    if (recipe.copies < 3) multiple.title = "Requires materials for three batches";
    actions.append(multiple);
  }
  return row;
}

function materialUses(id, usable) {
  const detail = document.createElement("div");
  detail.className = "gear-detail";
  const copy = document.createElement("div");
  const title = document.createElement("h3");
  const [name, source] = materialInfo[id];
  const held = frame.pack.find(([item]) => item === id)?.[2] || 0;
  title.textContent = name + " · " + held + " in pack";
  copy.append(title);
  addRecipeNote(copy, source);
  const back = document.createElement("button");
  back.type = "button";
  back.id = "material-back";
  back.textContent = "Back to pack";
  back.addEventListener("click", () => {
    selectGearTab("pack");
    $("gear-list").querySelector('[data-gear-key="material:' + id + '"]')?.focus();
  });
  detail.append(copy, back);
  if (held > 0) detail.append(gearAction("Drop one", "drop:" + id, usable, true));
  const groups = [detail];
  for (const section of ["craft", "build"]) {
    const recipes = frame[section].map(entry => recipeInfo(entry, section)).filter(recipe => recipe.needs.some(need => need.id === id));
    if (recipes.length) groups.push(gearGroup(section === "craft" ? "Craft with " + name : "Build with " + name,
      recipes.map(recipe => recipeRow(recipe, section, usable))));
  }
  return groups;
}

function packContents(usable) {
  if (materialFilter) return materialUses(materialFilter, usable);
  const strip = document.createElement("div");
  strip.className = "gear-materials";
  for (const [id, [name, source]] of Object.entries(materialInfo)) {
    if (!matchItem(id,name,"Materials")) continue;
    const held = frame.pack.find(([item]) => item === id)?.[2] || 0;
    const material = document.createElement("button");
    material.type = "button";
    material.title = source;
    material.dataset.gearKey = "material:" + id;
    material.append(gearIcon(id), name + " " + held);
    material.addEventListener("click", () => showMaterial(id));
    strip.append(material);
  }
  const rows = frame.pack.filter(([id,name]) => !materialInfo[id] && matchItem(id,name,itemGroup(id))).map(entry => packRow(entry, frame.player, usable));
  if (frame.player.weapon !== "fists" && matchItem("fists","Unarmed","Weapons")) {
    const { row, actions } = gearRow("fists", "Unarmed");
    actions.append(gearAction("Equip", "equip:fists", usable));
    rows.unshift(row);
  }
  return [...(rows.length ? [gearGroup("Items", rows)] : []), ...(strip.children.length?[gearGroup("Materials", [strip])]:[])];
}

function recipeContents(usable) {
  const recipes = frame[tab].map(entry => recipeInfo(entry, tab)).filter(recipe => !readyOnly || recipe.affordable);
  return Object.entries(recipeGroups[tab]).flatMap(([category, [title]]) => {
    const rows = recipes.filter(recipe => recipe.category === category && matchItem(recipe.id,recipe.name,title)).map(recipe => recipeRow(recipe, tab, usable));
    return rows.length ? [gearGroup(title, rows)] : [];
  });
}

function renderDrawer() {
  if (drawer !== "gear" || !frame) return;
  const guide = tab === "pack" ? [frame.player.weapon, frame.player.armor, frame.player.shield,
    frame.player.shieldId, Math.floor(frame.player.water || 0), shieldCondition(frame.player)] : [];
  const usable = frame.countdown <= 0;
  const entries = tab === "pack" && materialFilter ? [frame.pack, frame.craft, frame.build] : frame[tab];
  const refresh = JSON.stringify([tab, usable, guide, entries, readyOnly, materialFilter,query,filter,frame.hud.repair]);
  if (drawerKey === refresh) return;
  drawerKey = refresh;
  for (const item of $("gear-tabs").children) item.setAttribute("aria-pressed", String(item.dataset.section === tab));
  $("gear-options").hidden = tab === "pack";
  $("gear-ready").checked = readyOnly;
  const list = $("gear-list");
  const scroll = list.scrollTop;
  const active = document.activeElement;
  const activeKey = list.contains(active) ? active?.dataset.gearKey : "";
  const rows = tab === "pack" ? packContents(usable) : recipeContents(usable);
  if(tab==="build" && frame.hud.repair?.owned && !query && filter==="all")rows.unshift(gearGroup("Structure in reach",[structureCard(frame.hud.repair)]));
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.textContent = readyOnly ? "No recipes are ready with your current supplies." : "No matching recipes.";
    rows.push(empty);
  }
  list.replaceChildren(...rows);
  if (activeKey) {
    const activeButton = Array.from(list.querySelectorAll("[data-gear-key]")).find(button => button.dataset.gearKey === activeKey);
    if (activeButton && !activeButton.disabled) activeButton.focus({ preventScroll: true });
    else if (tab !== "pack") $("gear-ready").focus({ preventScroll: true });
  } else if (active?.id === "material-back" && materialFilter && tab === "pack") {
    $("material-back")?.focus({ preventScroll: true });
  }
  list.scrollTop = scroll;
}

$("gear-tabs").addEventListener("click", (event) => {
  const button = event.target.closest("[data-section]");
  if (button) selectGearTab(button.dataset.section);
});
$("gear-ready").addEventListener("change", (event) => {
  readyOnly = event.currentTarget.checked;
  $("gear-list").scrollTop = 0;
  renderDrawer();
});

join.addEventListener("submit", (event) => {
  event.preventDefault();
  if ((!validKey && !soloMode) || phase !== "join" || (soloMode && !localControls)) return;
  try {
    renderer ||= new ArenaRenderer($("view"), soloMode);
    renderer.setQuality($("quality").value);
  } catch (error) {
    console.error(error);
    setStatus("This browser couldn’t start the 3D arena. Try an updated browser.", true);
    return;
  }
  playerName = nameInput.value.replace(/[^\p{L}\p{N} _.\-]/gu, "").trim().slice(0, 20) || "Contestant";
  nameInput.value = playerName;
  enableWorkAudio();
  if (soloMode) void startSolo();
  else connect();
});

$("replay").addEventListener("click", () => {
  if (solo && (!frame?.player.alive || frame.winner)) {
    enableWorkAudio();
    void startSolo();
  }
});
startButton.addEventListener("click", () => { if (!startButton.hidden) socketSend("START"); });
readyButton.addEventListener("click", () => {
  enableWorkAudio();
  if (socketSend(ready ? "READY|0" : "READY|1")) readyButton.disabled = true;
});
$("lobby-leave").addEventListener("click", leave);
$("menu").addEventListener("click", (event) => openDrawer("menu", event.currentTarget));
$("pack").addEventListener("click", (event) => openDrawer("gear", event.currentTarget));
$("drawer-close").addEventListener("click", () => closeDrawer());
$("leave").addEventListener("click", leave);
backdrop.addEventListener("click", (event) => { if (event.target === backdrop) closeDrawer(); });
window.addEventListener("contextmenu", (event) => { if (arena.contains(event.target)) event.preventDefault(); });
window.addEventListener("blur", () => neutralize(true));
window.addEventListener("orientationchange", () => neutralize(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) neutralize(true); });
arena.addEventListener("pointerdown", (event) => {
  if (workAudio && workAudio.state !== "running") enableWorkAudio();
  if (event.pointerType === "mouse" || event.pointerType === "touch") arena.dataset.input = event.pointerType;
}, { capture: true });
document.addEventListener("keydown", (event) => {
  const { code } = event;
  if (!canPlay() || event.altKey || event.metaKey || event.target?.matches?.("input, textarea, select, [contenteditable]")) return;
  if (/^Digit[1-8]$/.test(code) || code==="KeyG" || code==="KeyJ"){
    if(event.repeat)return;
    event.preventDefault();
    if(code==="KeyG")manage();
    else chooseQuick(code==="KeyJ"?previousWeapon:slots[Number(code.slice(-1))-1]);
    return;
  }
  if (movementKeys.has(code)) {
    event.preventDefault();
    arena.dataset.input = "mouse";
    desktopKeys.add(code);
    return;
  }
  if (event.ctrlKey && document.pointerLockElement !== look) return;
  const gearTab = desktopGearTabs[code] || (code === "Tab" && document.pointerLockElement === look ? "pack" : null);
  const action = code === "KeyY" && frame.hud.repair?.enabled ? "repair" : desktopActions[code];
  if (!(gearTab || action || code === "KeyT")) return;
  if (code === "Space" && document.pointerLockElement !== look && event.target?.matches?.("button")) return;
  event.preventDefault();
  if (event.repeat) return;
  if (gearTab) {
    openDrawer("gear", $("pack"), gearTab);
  } else if (action) {
    queue(action);
  } else if (frame.player.weapon === "spear") {
    desktopThrow = true;
    queue("+Throw");
  }
});
document.addEventListener("keyup", (event) => {
  desktopKeys.delete(event.code);
  if (event.code === "KeyT" && desktopThrow) {
    desktopThrow = false;
    queue("-Throw");
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drawer) closeDrawer();
  if (event.key !== "Tab" || !drawer) return;
  const focusable = [...$("drawer").querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), summary")]
    .filter(control => control.getClientRects().length);
  const next = event.shiftKey ? focusable.at(-1) : focusable[0];
  const end = event.shiftKey ? focusable[0] : focusable.at(-1);
  if (document.activeElement === end && next) {
    event.preventDefault();
    next.focus();
  }
});

setInterval(() => {
  if (localRound) return;
  if (solo) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - soloFrameAt) / 1000);
    soloFrameAt = now;
    if (document.hidden || !frame?.player.alive || frame.winner) return;
    sendInput();
    solo.step(dt);
    handleFrame(solo.frame());
  } else if (phase === "playing" && performance.now() - frameAt > 12000) socket?.close();
  else sendInput();
}, 40);

function draw(now) {
  if (localRound) localRound.update(now);
  else if (!arena.hidden && frame) {
    const heading = frame.player.alive && !frame.winner ? yaw : frame.camera.yaw;
    const elapsed = (now - renderedFrameAt) / 1000;
    const incoming = Math.max(0, (frame.hud.impact || 0) - elapsed);
    impact.hidden = !incoming || Boolean(drawer);
    if (incoming) {
      const angle = frame.hud.impactAngle - heading;
      impact.style.transform = "translate(-50%,-50%) rotate(" + angle + "rad)";
      impact.style.opacity = String(Math.min(1, incoming / 0.36) * (frame.hud.impactStrength || 0.55));
    }
    const hit = (frame.hud.confirmed || 0) > elapsed;
    if (reticle && reticle.dataset.hit !== String(hit)) reticle.dataset.hit = String(hit);
    setText($("compass"), directions[((Math.round(heading * 4 / Math.PI) % 8) + 8) % 8]);
    renderer.render(now);
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
if (soloMode) {
  joinButton.disabled = true;
  import("./local-play.js").then(({ setupLocal }) => {
    localControls = setupLocal(requestedMode, joinButton, setStatus);
    joinButton.disabled = false;
  }).catch(error => {
    console.error(error);
    setStatus("Controller setup failed to load. Reload the page to try again.", true);
  });
  $("solo-settings").hidden = false;
  $("browse-rooms").hidden = false;
  $("replay").hidden = false;
  setText($("leave"), "Leave match");
}
if (validKey) {
  import("./local-play.js").then(({ OnlinePad }) => {
    onlinePad = new OnlinePad();
  }).catch(() => {}); // Older hosts serve only the original touch/keyboard client.
}
const suggestedName = new URLSearchParams(location.search).get("name");
if (validKey && suggestedName && !resume) nameInput.value = suggestedName.slice(0, 20);
setMode("join", soloMode ? "Play against 23 bots." : validKey ? "Join the host’s arena." :
  "Open the full room invite from the host.", !soloMode && !validKey);
if (validKey && new URLSearchParams(location.search).get("managed") === "1") {
  join.requestSubmit();
}
