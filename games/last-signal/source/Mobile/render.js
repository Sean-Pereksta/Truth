import { vertexSource, fragmentSource, skyVertex, skyFragment, depthVertex, depthFragment, reliefPixels, sunMatrix } from "./surfaces.js";

const TAU = Math.PI * 2;
const PROP_CELL = 26;
const PROP_RANGE = 160;
const modelFiles = ["survivors.bin.gz", "equipment.bin.gz", "landmarks.bin.gz", "field.bin.gz"];
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, t) => a + (b - a) * t;
const solid = [1, 1, 1, 1];
// Resolution and cosmetic detail only. Never cull an opponent, structure or resource by preset.
const qualities = {
  performance: { density: 1.1, width: 1152, detail: 30, motes: 0, rig: 22 },
  balanced: { density: 1.65, width: 1620, detail: 52, motes: 48, rig: 36 },
  high: { density: 2, width: 2160, detail: 72, motes: 92, rig: 50 },
  ultra: { density: 2.5, width: 3200, detail: 96, motes: 144, rig: 64 }
};
const wildGear = ["maul", "staff", "fangs", "warden", "stonebreaker", "thornhook", "emberbrand",
  "frostguard", "whisperstring", "stormcaller", "tower_shield", "buckler"];
const longGear = new Set(["arrows", "arrow", "spear", "hatchet", "knife", "bow", "sling", "sword", "crossbow", "bolt", "bolts", ...wildGear]);
const bows = new Set(["bow", "whisperstring", "stormcaller"]);
const shields = new Set(["shield", "tower_shield", "buckler"]);
const solidGear = new Set(["sword", "shield", "crossbow", "crossbow_half", "crossbow_cocked", "bolt", "bolts"]);
const cuffFor = { woven_vest: "vest_cuff", scrap_cuirass: "cuirass_cuff" };
const tallLandmarks = new Set(["cornucopia", "watchtower", "aqueduct", "signal_lodge", "sand_arch",
  "wild_beacon", "wild_masonry", "wild_pile", "wild_planks"]);
const trees = new Set(["tree", "oak", "pine", "birch", "pinon", "snow_fir", "wild_palm", "wild_cypress"]);
const rocks = new Set(["rock", "boulder", "snow_boulder", "ice_teeth", "mesa_rock", "sand_hoodoo", "shore_rocks"]);
const costume = {
  player: [1, 1, 1, 1], hunter: [1, 0.91, 0.81, 1], runner: [0.85, 0.96, 1, 1],
  stalker: [0.76, 0.86, 0.79, 1], fighter: [1, 0.83, 0.74, 1],
};
const extraStructures = new Set(["roof", "pillar", "bridge", "reinforced_wall", "window_wall", "ladder",
  "foundation", "balcony", "screen", "reinforced_gate", "half_wall", "platform", "storage"]);
const rockTints = [[0.59,0.58,0.49,1], [0.76,0.48,0.31,1], [0.64,0.70,0.73,1], [0.41,0.49,0.42,1], [0.81,0.74,0.59,1]];
const woodTints = [[0.52,0.35,0.23,1], [0.6,0.39,0.24,1], [0.5,0.38,0.3,1], [0.44,0.33,0.25,1], [0.64,0.46,0.28,1]];
const dyes = [[0.24,0.44,0.33,1], [0.71,0.25,0.14,1], [0.20,0.33,0.51,1], [0.43,0.34,0.19,1], [0.67,0.18,0.12,1]];

const nativeCostume = { raider: "fighter", scout: "runner", shadow: "stalker" };

const shadowSettings = new Map([
  [qualities.balanced, { size: 768, radius: 29, interval: 420 }],
  [qualities.high, { size: 1024, radius: 36, interval: 300 }],
  [qualities.ultra, { size: 1536, radius: 45, interval: 220 }]
]);

function program(gl, vertexSrc, fragmentSrc) {
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const failure = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(failure || "Could not initialize arena graphics.");
    }
    return shader;
  }
  const vs = compile(gl.VERTEX_SHADER, vertexSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSrc);
  const result = gl.createProgram();
  gl.attachShader(result, vs);
  gl.attachShader(result, fs);
  gl.linkProgram(result);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
    const failure = gl.getProgramInfoLog(result);
    gl.deleteProgram(result);
    throw new Error(failure || "Could not link arena graphics.");
  }
  return result;
}

function uniforms(gl, shader, names) {
  return Object.fromEntries(names.split(" ").map(name => [name, gl.getUniformLocation(shader, name)]));
}

function pose(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, sx = 1, sy = sx, sz = sx) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const a = Math.sin(pitch);
  const b = Math.cos(pitch);
  return [
    c * sx, 0, -s * sx, 0,
    s * a * sy, b * sy, c * a * sy, 0,
    s * b * sz, -a * sz, c * b * sz, 0,
    x, y, z, 1,
  ];
}

function multiply(a, b) {
  const joined = new Array(16);
  for (let column = 0; column < 16; column += 4) {
    for (let row = 0; row < 4; row++) {
      joined[column + row] = a[row] * b[column] + a[row + 4] * b[column + 1]
        + a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3];
    }
  }
  return joined;
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(vector) {
  const length = Math.hypot(...vector) || 1;
  return vector.map(n => n / length);
}

function align(from, to) {
  const a = unit(from), b = unit(to);
  const axis = cross(a, b);
  const cosine = a.reduce((sum, n, i) => sum + n * b[i], 0);
  if (cosine < -0.99999) {
    const perpendicular = unit(cross(a, Math.abs(a[0]) < 0.75 ? [1, 0, 0] : [0, 1, 0]));
    return [0, 1, 2].flatMap(i => [...perpendicular.map((n, j) => 2 * n * perpendicular[i] - Number(i === j)), 0])
      .concat(0, 0, 0, 1);
  }
  return [0, 1, 2].flatMap(i => {
    const basis = [0, 0, 0];
    basis[i] = 1;
    const turn = cross(axis, basis);
    const correction = cross(axis, turn);
    return [...basis.map((n, j) => n + turn[j] + correction[j] / (1 + cosine)), 0];
  }).concat(0, 0, 0, 1);
}

function span(start, delta, width = 1) {
  const orientation = align([0, 1, 0], delta);
  return multiply(pose(...start), multiply(orientation, pose(0, 0, 0, 0, 0, width, Math.hypot(...delta), width)));
}

function readModels(bytes) {
  const data = new DataView(bytes);
  if (data.byteLength < 8 || data.getUint32(0, false) !== 0x4c534d31) {
    throw new Error("The host arena art has an unsupported format.");
  }
  const decode = new TextDecoder("utf-8", { fatal: true });
  let at = 4;
  function integer() {
    const value = data.getInt32(at, true);
    at += 4;
    return value;
  }
  function decimal() {
    const value = data.getFloat32(at, true);
    at += 4;
    return value;
  }
  function string() {
    let size = 0;
    for (let shift = 0; shift < 21; shift += 7) {
      const value = data.getUint8(at++);
      size += (value & 127) << shift;
      if (value < 128) {
        if (size > 512 || at + size > data.byteLength) break;
        const result = decode.decode(new Uint8Array(bytes, at, size));
        at += size;
        return result;
      }
    }
    throw new Error("Invalid arena model name.");
  }
  const count = integer();
  if (count < 1 || count > 1024) throw new Error("Invalid arena model count.");
  const models = new Map();
  for (let i = 0; i < count; i++) {
    const id = string();
    const size = integer();
    if (size < 1 || size > 1024) throw new Error("Invalid arena model rig.");
    const parts = [];
    for (let j = 0; j < size; j++) {
      const name = string();
      const parent = integer();
      const x = decimal();
      const y = decimal();
      const z = decimal();
      const vertices = integer();
      if (parent >= j || parent < -1 || vertices < 0 || vertices > 1000000 || at + vertices * 44 > data.byteLength) {
        throw new Error("Invalid arena model geometry.");
      }
      parts.push({ name, parent, x, y, z, bytes: new Uint8Array(bytes, at, vertices * 44) });
      at += vertices * 44;
    }
    models.set(id, { parts, flattened: null });
  }
  return models;
}

function appendVertex(vertices, p, n, tex = [0, 0], c = [1, 1, 1]) {
  vertices.push(p[0], p[1], p[2], n[0], n[1], n[2], tex[0], tex[1], c[0], c[1], c[2]);
}

function appendFace(vertices, points, n, tex, c) {
  for (const j of [0, 1, 2, 0, 2, 3]) appendVertex(vertices, points[j], n, tex, c);
}

function boxVertices() {
  const vertices = [];
  const a = -0.5;
  const b = 0.5;
  appendFace(vertices, [[a, 0, b], [b, 0, b], [b, 1, b], [a, 1, b]], [0, 0, 1]);
  appendFace(vertices, [[b, 0, a], [a, 0, a], [a, 1, a], [b, 1, a]], [0, 0, -1]);
  appendFace(vertices, [[b, 0, b], [b, 0, a], [b, 1, a], [b, 1, b]], [1, 0, 0]);
  appendFace(vertices, [[a, 0, a], [a, 0, b], [a, 1, b], [a, 1, a]], [-1, 0, 0]);
  appendFace(vertices, [[a, 1, b], [b, 1, b], [b, 1, a], [a, 1, a]], [0, 1, 0]);
  appendFace(vertices, [[a, 0, a], [b, 0, a], [b, 0, b], [a, 0, b]], [0, -1, 0]);
  return new Float32Array(vertices);
}

function footprintVertices() {
  const vertices = [];
  for (const [width, heel, toe] of [[0.040, -0.136, -0.045], [0.047, -0.006, 0.145]]) {
    appendFace(vertices, [[-width, 0, toe], [width, 0, toe], [width, 0, heel], [-width, 0, heel]], [0, 1, 0]);
  }
  return new Float32Array(vertices);
}

function shadowVertices() {
  const v = [];
  for (const [x, z] of [[-1,-1], [-1,1], [1,1], [-1,-1], [1,1], [1,-1]]) {
    appendVertex(v, [x, 0, z], [0, 1, 0], [x, z]);
  }
  return new Float32Array(v);
}

function transformedPoint(matrix, x, y, z, direction = 0) {
  return [matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12] * direction,
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13] * direction,
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14] * direction];
}

function fitBox(vertices, x, y, z, w, h, d, color, yaw = 0) {
  const shape = boxVertices();
  const matrix = pose(x, y - h / 2, z, yaw, 0, w, h, d);
  const rotation = pose(0, 0, 0, yaw);
  for (let i = 0; i < shape.length; i += 11) {
    appendVertex(vertices, transformedPoint(matrix, shape[i], shape[i + 1], shape[i + 2], 1),
      transformedPoint(rotation, shape[i + 3], shape[i + 4], shape[i + 5]), [0, 0], color);
  }
}

function bladeFace(vertices, a, b, c, color) {
  const u = b.map((n, i) => n - a[i]);
  const v = c.map((n, i) => n - a[i]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const point of [a, b, c]) appendVertex(vertices, point, normal, [0, 0], color);
}

function swordVertices() {
  const vertices = [];
  fitBox(vertices, 0, -0.065, 0, 0.059, 0.19, 0.053, [0.27, 0.16, 0.10]);
  fitBox(vertices, 0, -0.17, 0, 0.086, 0.051, 0.075, [0.44, 0.42, 0.34]);
  fitBox(vertices, 0, 0.03, 0, 0.242, 0.041, 0.073, [0.55, 0.49, 0.36]);
  for (const face of [1, -1]) {
    const center = [0, 0.052, face * 0.015];
    const ridge = [0, 0.66, face * 0.013];
    const top = [0, 0.84, 0];
    for (const side of [-1, 1]) {
      const base = [side * 0.054, 0.052, 0];
      const edge = [side * 0.041, 0.66, 0];
      const tint = face * side > 0 ? [0.72, 0.77, 0.77] : [0.46, 0.51, 0.51];
      if (face * side > 0) {
        bladeFace(vertices, center, base, ridge, tint);
        bladeFace(vertices, base, edge, ridge, tint);
        bladeFace(vertices, ridge, edge, top, tint);
      } else {
        bladeFace(vertices, center, ridge, base, tint);
        bladeFace(vertices, base, ridge, edge, tint);
        bladeFace(vertices, ridge, top, edge, tint);
      }
    }
  }
  return new Float32Array(vertices);
}

function shieldVertices() {
  const vertices = [];
  const edges = 12;
  for (let i = 0; i < edges; i++) {
    const a = i * TAU / edges;
    const b = (i + 1) * TAU / edges;
    const rim = (angle, inset, z) => {
      const y = Math.cos(angle);
      return [Math.sin(angle) * (0.36 + 0.042 * y) * inset, y * 0.465 * inset, z];
    };
    bladeFace(vertices, [0, 0, 0.079], rim(b, 0.89, 0.053), rim(a, 0.89, 0.053),
      i % 2 ? [0.42, 0.28, 0.14] : [0.48, 0.32, 0.17]);
    bladeFace(vertices, [0, 0, -0.038], rim(a, 1, -0.04), rim(b, 1, -0.04), [0.35, 0.23, 0.13]);
    appendFace(vertices, [rim(b, 0.89, 0.053), rim(b, 1, 0.032), rim(a, 1, 0.032), rim(a, 0.89, 0.053)],
      [0, 0, 1], [0, 0], [0.43, 0.47, 0.47]);
    appendFace(vertices, [rim(a, 1, 0.032), rim(b, 1, 0.032), rim(b, 1, -0.04), rim(a, 1, -0.04)],
      [Math.sin((a + b) / 2), Math.cos((a + b) / 2), 0], [0, 0], [0.29, 0.32, 0.31]);
    bladeFace(vertices, [0, 0, 0.135], [Math.sin(b) * 0.115, Math.cos(b) * 0.115, 0.078],
      [Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0.078], [0.58, 0.62, 0.59]);
  }
  for (const y of [-0.18, 0.16]) fitBox(vertices, 0, y, -0.062, 0.51, 0.058, 0.042, [0.25, 0.15, 0.08]);
  fitBox(vertices, -0.10, 0, -0.07, 0.082, 0.27, 0.074, [0.18, 0.14, 0.11]);
  return new Float32Array(vertices);
}

function crossbowVertices() {
  const vertices = [];
  const walnut = [0.39, 0.22, 0.12];
  const dark = [0.22, 0.23, 0.23];
  const steel = [0.46, 0.50, 0.49];
  fitBox(vertices, 0, -0.028, 0.105, 0.115, 0.079, 0.71, walnut);
  fitBox(vertices, 0, -0.093, -0.24, 0.11, 0.095, 0.42, walnut);
  fitBox(vertices, 0, -0.087, -0.445, 0.125, 0.118, 0.045, dark);
  fitBox(vertices, 0, 0.017, 0.132, 0.083, 0.021, 0.66, steel);
  fitBox(vertices, 0, -0.10, 0.045, 0.057, 0.13, 0.053, dark);
  for (const side of [-1, 1]) {
    fitBox(vertices, side * 0.11, -0.006, 0.318, 0.059, 0.033, 0.245, dark, side * 1.44);
    fitBox(vertices, side * 0.257, 0.001, 0.298, 0.048, 0.027, 0.116, steel, side * 2.03);
    fitBox(vertices, side * 0.332, 0.01, 0.269, 0.038, 0.038, 0.072, steel, side * 1.9);
    fitBox(vertices, side * 0.066, -0.012, 0.48, 0.026, 0.035, 0.13, dark);
  }
  fitBox(vertices, 0, -0.012, 0.55, 0.15, 0.034, 0.032, dark);
  return new Float32Array(vertices);
}

function boltVertices() {
  const vertices = [];
  const steel = [0.56, 0.60, 0.59];
  fitBox(vertices, 0, 0, -0.225, 0.014, 0.014, 0.39, [0.42, 0.30, 0.18]);
  fitBox(vertices, 0, 0, -0.38, 0.057, 0.003, 0.07, [0.31, 0.20, 0.19]);
  fitBox(vertices, 0, 0.015, -0.38, 0.003, 0.034, 0.07, [0.31, 0.20, 0.19]);
  const top = [0, 0.007, -0.045];
  const bottom = [0, -0.007, -0.045];
  const left = [-0.022, 0, -0.062];
  const right = [0.022, 0, -0.062];
  const tip = [0, 0, 0.014];
  bladeFace(vertices, top, left, tip, steel);
  bladeFace(vertices, top, tip, right, steel);
  bladeFace(vertices, bottom, tip, left, steel);
  bladeFace(vertices, bottom, right, tip, steel);
  return new Float32Array(vertices);
}

function smooth(t) {
  const amount = clamp(t);
  return amount * amount * (3 - 2 * amount);
}

function reloadMotion(progress) {
  return {
    lower: smooth(progress / 0.22) * (1 - smooth((progress - 0.79) / 0.21)),
    cock: smooth((progress - 0.22) / 0.32),
    seat: smooth((progress - 0.54) / 0.25)
  };
}

// Reusable crowns and fine twig tips. Heights match the art meshes, whose
// branches can extend above the walkable trunk collider (especially the pine).
const crownTint = [[1, 1, 1, 1], [0.93, 0.98, 1.04, 1], [1.14, 1.05, 0.89, 1], [1.02, 0.91, 0.86, 1]];

// An irregular skirt of foliage breaks up the branch silhouette in close views.
function leafCluster(vertices, x, y, z, radius, h, angle, leaves, far, fringe) {
  const sides = far ? 5 : 8;
  const point = (i, ring) => {
    const a = angle + TAU * i / sides + 0.29 * ring;
    const r = radius * (1 - 0.24 * Math.abs(ring) + 0.15 * Math.sin(3 * a + angle));
    return [x + r * Math.cos(a), y + h * (ring * 0.56 + 0.22 * Math.sin(5 * a)), z + r * Math.sin(a)];
  };
  const top = [x + 0.1 * radius, y + h, z], base = [x, y - h * 0.91, z + 0.12 * radius];
  for (let i = 0; i < sides; i++) {
    const a = point(i, 0), b = point(i + 1, 0), rgb = leaves.map(n => n * (1 + 0.12 * Math.sin(i + angle)));
    const shade = rgb.map(n => n * 0.78);
    if (far) {
      bladeFace(vertices, top, b, a, rgb);
      bladeFace(vertices, base, a, b, shade);
    } else {
      const u = point(i, 1), v = point(i + 1, 1), p = point(i, -1), q = point(i + 1, -1);
      bladeFace(vertices, top, v, u, rgb);
      bladeFace(vertices, u, v, a, rgb);
      bladeFace(vertices, a, v, b, rgb);
      bladeFace(vertices, a, b, p, shade);
      bladeFace(vertices, p, b, q, rgb);
      bladeFace(vertices, base, p, q, shade);
      fringe?.(i % 2 ? a : p, angle + TAU * i / sides, 0.36 + 0.21 * Math.cos(i), rgb);
    }
  }
}

function woodlandTree(id, far, model) {
  const vertices = [];
  const fir = id === "snow_fir", pine = id === "pine" || fir;
  const birch = id === "birch", pinon = id === "pinon";
  const height = fir ? 10.46 : pine ? 12 : pinon ? 5.2 : birch ? 6.5 : 9.4;
  const width = fir ? 2.52 : pine ? 2.95 : pinon ? 2.7 : birch ? 1.85 : 4.3;
  const trunk = birch ? 0.187 : pinon ? 0.333 : fir ? 0.38 : pine ? 0.43 : 0.54;
  const wood = birch ? [0.82, 0.77, 0.64] : pine ? [0.36, 0.25, 0.16] : [0.37, 0.30, 0.20];
  const leaves = pine ? [0.20, 0.37, 0.28] : birch ? [0.48, 0.60, 0.25] :
    pinon ? [0.37, 0.40, 0.19] : [0.30, 0.46, 0.19];
  const shade = (rgb, k) => rgb.map(n => n * k);
  const spin = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const poly = (a, b, c, rgb) => bladeFace(vertices, a, b, c, rgb);
  const step = 2.39996323;
  const source = model?.parts.length === 1 ? model.parts[0].bytes : null;
  if (!model) {
    rail(vertices, [0, -0.34, 0], [0, height * (pine ? 0.91 : 0.78), 0],
      trunk, wood, pine ? 0.21 : 0.47, far ? 5 : 10);
  }
  if (!far) {
    // Short tapering roots ground the existing trunk on uneven slopes.
    for (let i = 0; i < 7; i++) {
      const a = i * step;
      rail(vertices, spin(a, trunk * 0.44, trunk * (1.24 + 0.72 * Math.sin(i))),
        spin(a + 0.17, trunk * (1.85 + 0.39 * Math.cos(i)), -0.14),
        trunk * 0.42, shade(wood, birch ? 0.66 : 0.98 + 0.12 * Math.sin(i)), 0.46, 4);
    }
    if (birch && !model) {
      for (let i = 0; i < 38; i++) {
        const a = i * step, y = 0.1 + i * 0.094;
        const r = trunk * (1 - 0.53 * (y + 0.34) / (height * 0.78 + 0.34));
        const point = (da, dy) => spin(a + da, r * 1.024, y + dy);
        poly(point(-0.59, 0.02), point(0.45, 0), point(0.16, 0.04 + 0.03 * Math.sin(i)), [0.21, 0.20, 0.16]);
      }
    }
  }

  // Each fan attaches to the crown, with a dark underside and a lighter tip.
  const foliage = vertices.length;
  const sprig = (p, a, len, rgb) => {
    const at = (t, w, drop) => [
      p[0] + len * (t * Math.cos(a) - w * Math.sin(a)), p[1] - len * drop,
      p[2] + len * (t * Math.sin(a) + w * Math.cos(a))];
    const base = at(-0.13, 0, -0.04), tip = at(0.76, 0, pine ? 0.44 : 0.36);
    for (const s of [-1, 1]) {
      const edge = at(0.49, s * 0.28, 0.21);
      poly(base, edge, tip, shade(rgb, 0.99 + 0.12 * s));
      poly(base, edge, at(0.6, s * 0.50, 0.56), shade(rgb, 0.86 - 0.11 * s));
    }
    if (fir) poly(base, at(0.3, 0.30, 0.075), at(0.64, -0.12, 0.26), [0.85, 0.92, 0.94]);
  };
  if (source) {
    // Sample the original mesh in its own coordinates so the wind-blown
    // accents stay attached as the tree rotates and falls. No per-frame work.
    const points = new DataView(source.buffer, source.byteOffset, source.byteLength);
    const stride = Math.max(1, Math.floor(source.byteLength / (44 * 116))) * 44;
    for (let k = 0; k < source.byteLength; k += stride) {
      const x = points.getFloat32(k, true), y = points.getFloat32(k + 4, true), z = points.getFloat32(k + 8, true);
      if (y < height * 0.17 || x * x + z * z < 0.46) continue;
      const t = k / stride;
      sprig([x, y, z], Math.atan2(z, x) + Math.sin(t), 0.36 + 0.11 * Math.sin(7 * t),
        shade(leaves, 0.95 + 0.26 * Math.cos(3 * t)));
    }
  } else if (pine) {
    // Irregular, interleaved whorls retain each conifer's silhouette at range.
    for (let j = 0; j < 6; j++) {
      const t = j / 6, y = height * (0.19 + t * 0.78), r = width * (1 - t * 0.92);
      const apex = [0, Math.min(height, y + 0.23 * height), 0], center = [0, y + 0.21, 0];
      const lip = i => spin(i * TAU / 9 + j * step, r * (1 + 0.15 * Math.cos(i * TAU * 4 / 9)),
        y - 0.22 * Math.sin(i * TAU * 4 / 9 + j));
      for (let i = 0; i < 9; i++) {
        const p = lip(i), q = lip(i + 1);
        poly(apex, q, p, fir && (i + j) % 3 ? [0.69, 0.79, 0.82] : shade(leaves, 1 + t * 0.26));
        poly(center, p, q, shade(leaves, 0.86));
        if (!far) sprig(p, Math.atan2(p[2], p[0]), 0.5, leaves);
      }
    }
  } else if (!model) {
    // One asymmetric crown per branch, fading from olive in shade to sunlit lime.
    const count = birch ? 9 : 8;
    for (let j = 0; j < count; j++) {
      const a = j * step, t = j / (count - 1);
      const radius = width * (0.43 + 0.07 * Math.sin(j));
      const [cx, y, cz] = spin(a, width * (0.62 - 0.56 * t * t), height * (0.52 + 0.35 * t));
      const h = height * (0.16 - t * 0.03);
      if (!far || j < 3) rail(vertices, [0, y - h * 1.7, 0], [cx, y, cz], trunk * 0.39, shade(wood, 0.74), 0.25, 3);
      leafCluster(vertices, cx, y, cz, radius, h, a, shade(leaves, 0.78 + 0.31 * t), far, sprig);
    }
  }
  for (let i = foliage; i < vertices.length; i += 11) {
    vertices[i + 6] = clamp(Math.hypot(vertices[i], vertices[i + 2]) / width) * (pine ? 0.58 : 0.81);
  }
  return new Float32Array(vertices);
}

// Missing plant models and distant resources retain their individual silhouettes.
// All points use the resource's bounding box and follow its existing visibility.
function harvestPlant(id, far) {
  const v = [];
  const snowy = id === "snow_heath";
  if (snowy || id === "bush") {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const r = i === 0 ? 0 : 0.26;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, y = i === 0 ? 0.65 : 0.38 + 0.056 * Math.sin(i);
      const start = v.length;
      leafCluster(v, x, y, z, 0.231, 0.34, a, snowy ? [0.21, 0.35, 0.32] : [0.27, 0.43, 0.18], far);
      if (snowy) {
        for (let k = start; k < v.length; k += 11) {
          const cap = smooth((v[k + 1] - y) * 8);
          for (let j = 0; j < 3; j++) v[k + j + 8] = mix(v[k + j + 8], 0.82 + j * 0.055, cap);
        }
      }
      if (!far && i > 0) {
        const tip = [x * 1.8, y + 0.065, z * 1.8];
        rail(v, [x, y + 0.12, z], tip, 0.018, [0.36, 0.25, 0.16], 0.62, 3);
        for (let j = -1; j <= 1; j++) {
          const bx = tip[0] + 0.039 * j * Math.sin(a), bz = tip[2] - 0.039 * j * Math.cos(a);
          const by = y + 0.008 + Math.abs(j) * 0.037;
          rail(v, [bx, by, bz], [bx, by + 0.069, bz], 0.025, [0.84, 0.13, 0.07], 0.65, 4);
        }
      }
    }
  } else {
    const reed = id === "reed" || id === "rushes", spikes = id === "yucca";
    const count = far ? 11 : 26;
    for (let j = 0; j < count; j++) {
      const a = 2.4 * j, f = j / count;
      const r = (spikes ? 0.04 : 0.29) * f, tip = 0.15 + 0.32 * f;
      const y = (1 - 0.55 * f) * (0.81 + 0.17 * Math.sin(j * 1.81));
      const point = (d, h, w = 0) => [d * Math.cos(a) - w * Math.sin(a), h, d * Math.sin(a) + w * Math.cos(a)];
      const rgb = [0.34 + 0.09 * Math.cos(a), 0.48 + 0.10 * Math.sin(a), spikes ? 0.32 : 0.20];
      const root = point(r, -0.065), mid = point(r * 0.85 + 0.11, y * 0.56);
      for (const side of [-1, 1]) {
        const edge = point(r * 0.85 + 0.071, y * 0.58, side * (spikes ? 0.083 : 0.045));
        bladeFace(v, root, mid, edge, rgb.map(c => c * 0.7));
        bladeFace(v, edge, mid, point(tip, y), rgb);
      }
      if (!far && (reed || id === "flowers") && j % 5 === 1) {
        const head = point(r + 0.04, y * 0.58 + 0.36);
        rail(v, root, head, 0.009, [0.49, 0.51, 0.22], 0.77, 3);
        rail(v, head, point(r + 0.047, head[1] + (reed ? 0.11 : 0.05)), reed ? 0.022 : 0.043,
          reed ? [0.57, 0.33, 0.16] : [0.95, 0.72, 0.27], 1.08, 5);
      }
    }
  }
  for (let k = 0; k < v.length; k += 11) v[k + 6] = clamp(v[k + 1]) * 0.55;
  return new Float32Array(v);
}

function coneVertices(sides, taper) {
  const vertices = [];
  for (let j = 0; j < sides; j++) {
    const a = j * TAU / sides;
    const b = (j + 1) * TAU / sides;
    const x = Math.sin(a) * 0.5;
    const z = Math.cos(a) * 0.5;
    const xx = Math.sin(b) * 0.5;
    const zz = Math.cos(b) * 0.5;
    const n = [x + xx, (1 - taper) * 0.28, z + zz];
    appendFace(vertices, [[x, 0, z], [xx, 0, zz], [xx * taper, 1, zz * taper], [x * taper, 1, z * taper]], n);
    for (const p of [[0, 1, 0], [x * taper, 1, z * taper], [xx * taper, 1, zz * taper]]) {
      appendVertex(vertices, p, [0, 1, 0]);
    }
  }
  return new Float32Array(vertices);
}

// Bake the extra meshes once per GL context. All parts of an item share one instanced draw.
function rail(vertices, start, end, width, color, taper = 1, sides = 6) {
  const delta = end.map((v, i) => v - start[i]);
  const axis = unit(delta);
  const right = unit(cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const front = cross(axis, right);
  const ring = (pos, j, r) => {
    const a = j * TAU / sides;
    return pos.map((v, i) => v + r * (Math.cos(a) * right[i] + Math.sin(a) * front[i]));
  };
  for (let j = 0; j < sides; j++) {
    const a = ring(start, j, width), b = ring(start, j + 1, width);
    const c = ring(end, j + 1, width * taper), d = ring(end, j, width * taper);
    bladeFace(vertices, a, b, d, color);
    if (taper) bladeFace(vertices, b, c, d, color);
    if (taper) bladeFace(vertices, end, d, c, color);
    bladeFace(vertices, start, b, a, color);
  }
}

// Bow gear is drawn in one pass per style. UV carries each vertex's displacement
// at full draw, so the same mesh can flex independently for every contestant.
const bowNockY = 0.082;
const bowAtRest = -0.166;
const bowTipY = 0.734;
const bowPull = 0.365;
function arcOffset(y, draw) {
  const t = clamp((Math.abs(y) - 0.13) / (bowTipY - 0.13));
  return [-Math.sign(y) * 0.062 * t * t * draw, -0.142 * t * t * draw];
}

function arcVertices(id) {
  const v = [];
  const storm = id === "stormcaller", forest = id === "whisperstring";
  const metal = storm ? [0.84,0.90,0.98] : [1.08,0.73,0.30];
  const wood = storm ? [0.20,0.23,0.38] : forest ? [0.16,0.39,0.31] : [0.60,0.30,0.135];
  const dark = storm ? [0.095,0.11,0.21] : forest ? [0.086,0.18,0.16] : [0.24,0.10,0.055];
  const enamel = storm ? [0.36,0.46,0.95] : forest ? [0.23,0.67,0.50] : [0.64,0.15,0.083];
  const light = storm ? [0.63,1.32,1.75] : forest ? [0.69,1.17,0.84] : [1.04,0.87,0.59];
  const center = t => 0.048 * Math.sin(TAU * t) + bowAtRest * t * t * (2 - t);
  const yFor = t => 0.13 + (bowTipY - 0.13) * t;
  const width = t => (storm ? 0.038 : 0.032) - 0.018 * t + 0.007 * Math.sin(2 * TAU * t);
  const band = (a, b, radius, color, taper = 1) => rail(v, [0,a,0], [0,b,0], radius, color, taper, 10);
  band(-0.14, 0.14, 0.024, dark);
  for (let j = -6; j <= 5; j++) {
    const y = j * 0.014;
    band(y, y + 0.0125, 0.0255, j % 4 ? wood : dark, 1.05);
  }
  for (const side of [-1, 1]) {
    band(side * 0.094, side * 0.149, 0.026, dark, 1.44);
    band(side * 0.101, side * 0.112, 0.030, metal, 1.14);
    band(side * 0.120, side * 0.146, 0.036, enamel, 1.07);
    band(side * 0.143, side * 0.153, 0.039, metal);
    // Bevelled limbs with contrasting edge laminations and a raised central spine.
    const rim = [[-1,-0.48],[-0.80,-0.85],[-0.32,-1],[0,-1.08],[0.32,-1],[0.80,-0.85],
      [1,-0.48],[1,0.43],[0.65,0.9],[-0.65,0.9],[-1,0.43]];
    const palette = [metal,dark,wood,wood,dark,metal,wood,dark,enamel,dark,wood];
    let last;
    for (let i = 0; i <= 32; ++i) {
      const t = i / 32, y = side * yFor(t), z = center(t), w = width(t);
      const ring = rim.map(([u,k]) => [u * w,y,z + k * w * 0.72]);
      if (last) {
        const collar = [4,5,12,25,31].includes(i);
        ring.forEach((point, j) => {
          const k = (j + 1) % ring.length;
          const color = collar ? i === 4 ? enamel : metal : palette[j];
          const a = last[j], b = last[k], c = ring[k], d = point;
          if (side > 0) {
            bladeFace(v, a,d,b,color); bladeFace(v, b,d,c,color);
          } else {
            bladeFace(v, a,b,d,color); bladeFace(v, b,c,d,color);
          }
        });
      }
      last = ring;
    }
    // Inlaid lozenges and a polished centre rivet on the player's side.
    for (const [t, span] of [[0.073,0.028],[0.208,0.043],[0.304,0.043],[0.56,0.067],[0.71,0.026]]) {
      for (const size of [1,0.64]) {
        const gem = (a,b) => {
          const k = t + b * span * size;
          return [width(k) * a * size, side * yFor(k), center(k) - width(k) * (size === 1 ? 0.86 : 0.95)];
        };
        const ridge = gem(0,0); ridge[2] -= 0.006;
        const border = [gem(0,-1),gem(-0.63,0),gem(0,1),gem(0.63,0)];
        const shade = size === 1 ? metal : t < 0.1 ? light : enamel;
        for (let j = 0; j < 4; j++) bladeFace(v, border[j], border[(j+1)%4], ridge, shade);
      }
    }
    rail(v, [0,side*0.724,center(0.984)], [0,side*0.759,bowAtRest+0.01], 0.017, metal, 0.48);
    if (storm) {
      for (const t of [0.15,0.23,0.31]) {
        const y = side * yFor(t), z = center(t);
        rail(v, [0,y,z], [0, y+side*0.085,z+0.072], 0.032, enamel, 0);
        rail(v, [0,y,z], [0, y+side*0.065,z+0.077], 0.014, light, 0);
      }
    }
  }
  for (let i = 0; i < v.length; i += 11) {
    const [dy, dz] = arcOffset(v[i + 1], 1);
    v[i + 6] = dy; v[i + 7] = dz;
  }
  return new Float32Array(v);
}

function featheredArrow(forest) {
  const v = [], gold = [0.98,0.72,0.31], ink = [0.14,0.11,0.10];
  const plume = forest ? [0.20,0.74,0.57] : [0.90,0.24,0.10];
  const ivory = [1.0,0.95,0.78];
  const stripe = (a,b,r,c,taper=1) => rail(v, [0,0,a], [0,0,b], r,c,taper,8);
  stripe(0,0.675,0.0078,[0.72,0.47,0.26]);
  for (const z of [0,0.022,0.146,0.155,0.628,0.652]) stripe(z,z+0.007,0.0098,gold);
  for (let j=0;j<3;j++) {
    const angle = j * TAU / 3 + 0.22;
    const p = (z,r) => [Math.cos(angle)*r,Math.sin(angle)*r,z];
    for (let i = 0; i < 11; i++) {
      const z = 0.026 + i*0.0095;
      const color = i<2 || i>6 ? ivory : i===3 ? ink : plume;
      const r = 0.034 - 0.019*(i/10)**2;
      const a=p(z,0.006),b=p(z-0.015,r),c=p(z-0.006,r-0.0009),d=p(z+0.0095,0.006);
      bladeFace(v,a,b,c,color);bladeFace(v,a,c,d,color);
    }
  }
  stripe(0.665,0.738,0.021,[0.81,0.86,0.87],0);
  stripe(0.654,0.665,0.010,ink,1.9);
  return new Float32Array(v);
}

function bank(angle) {
  const s=Math.sin(angle), c=Math.cos(angle);
  return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1];
}

// Two-link arm solve in contestant torso space. Pull the rear elbow outward
// and the front elbow down so both grips stay attached throughout the motion.
function bowArm(joints, side, target) {
  const suffix = side > 0 ? "L" : "R";
  const shoulder = [0.207 * side, 0.412, 0.002];
  const delta = target.map((x,i) => x - shoulder[i]);
  const axis = unit(delta);
  const pole = side > 0 ? [0.58,-1,0.09] : [-1,0.12,-0.22];
  const outward = unit(cross(axis,cross(pole,axis)));
  const half = Math.min(0.249,Math.hypot(...delta) * 0.5);
  const lift = Math.sqrt(0.249 ** 2 - half ** 2);
  const upper = axis.map((x,i) => x * half + lift * outward[i]);
  const elbow = [side * 0.038,-0.245,0.017];
  const turn = align(elbow,upper);
  // The elbow's parent already includes the shoulder rotation.
  const lower = delta.map((x,i) => x - upper[i]);
  const local = [0,4,8].map(i => turn[i]*lower[0]+turn[i+1]*lower[1]+turn[i+2]*lower[2]);
  joints["upperarm"+suffix] = multiply(pose(...shoulder),turn);
  joints["forearm"+suffix] = multiply(pose(...elbow),align([0,-0.24,0.075],local));
}

function relicVertices(id) {
  const v = [];
  const brass = [0.88, 0.62, 0.27], steel = [0.56, 0.65, 0.69], iron = [0.19, 0.22, 0.24];
  const hide = [0.33, 0.18, 0.11], bark = [0.48, 0.29, 0.15], jade = [0.26, 0.67, 0.56];
  const accent = ({ emberbrand: [1.48, 0.33, 0.08], frostguard: [0.5, 1.05, 1.32],
    fangs: jade, thornhook: [0.61, 0.77, 0.31], stormcaller: [0.64, 0.68, 1.43],
    whisperstring: jade, staff: jade })[id] ?? brass;
  const bar = (a, b, width, color, taper) => rail(v, a, b, width, color, taper);
  const shaft = (a, b, width, color, taper) => bar([0, a, 0], [0, b, 0], width, color, taper);
  if (shields.has(id)) {
    if (id === "buckler") {
      rail(v, [0, 0, -0.03], [0, 0, 0.03], 0.287, brass, 1, 16);
      rail(v, [0, 0, 0.03], [0, 0, 0.092], 0.26, iron, 0.44, 16);
      bar([0, 0, 0.092], [0, 0, 0.155], 0.1, steel, 0.36);
    } else {
      for (let i = -4; i <= 4; i++) {
        const z = 0.06 - 0.008 * i ** 2;
        fitBox(v, i * 0.097, 0, z, 0.098, 1.33 - 0.013 * i ** 2, 0.07,
          Math.abs(i) === 4 ? steel : i % 2 ? hide : [0.24, 0.32, 0.34]);
        for (const s of [-1, 1]) fitBox(v, i * 0.097, s * (0.62 - 0.0065 * i ** 2), z, 0.1, 0.08, 0.093, brass);
      }
      for (const s of [-1, 1]) {
        bar([0, 0, 0.11], [0.31 * s, 0.32, 0.063], 0.033, brass);
        bar([0, 0, 0.11], [0.31 * s, -0.32, 0.063], 0.033, brass);
      }
      bar([0, 0, 0.09], [0, 0, 0.22], 0.135, steel, 0.6);
    }
    fitBox(v, 0, 0, -0.065, 0.056, 0.23, 0.06, hide);
    return new Float32Array(v);
  }
  shaft(-0.15, 0.12, 0.032, hide);
  for (let i = -3; i < 3; i++) shaft(i * 0.04, i * 0.04 + 0.013, 0.034, i === -3 || i === 2 ? brass : bark);
  if (bows.has(id)) {
    for (const s of [-1, 1]) {
      let last = [0, 0.1 * s, 0];
      for (let j = 1; j <= 7; j++) {
        const t = j / 7;
        const point = [0, (0.1 + 0.56 * t) * s, 0.11 * Math.sin(t * Math.PI * 1.42) - 0.05 * t];
        bar(last, point, 0.034 - 0.015 * t, j === 6 || j === 2 ? accent : id === "stormcaller" ? iron : bark, 0.87);
        if (id === "stormcaller" && j < 4) bar(point, [0, point[1] + s * 0.1, point[2] + 0.11], 0.04, accent, 0);
        last = point;
      }
    }
  } else if (id === "maul" || id === "stonebreaker") {
    const stone = id === "stonebreaker";
    shaft(0.11, 0.72, 0.037, bark, 0.85);
    for (let j = 0; j < 3; j++) shaft(0.42 + j * 0.045, 0.45 + j * 0.045, 0.041, j % 2 ? brass : iron);
    for (const s of [-1, 1]) {
      bar([0, 0.64, 0], [s * 0.17, 0.64, 0], 0.127, stone ? iron : bark, 0.86);
      bar([s * 0.14, 0.64, 0], [s * 0.18, 0.64, 0], 0.13, stone ? brass : iron);
      bar([s * 0.18, 0.64, 0], [s * (stone ? 0.32 : 0.23), 0.64, 0], 0.104, stone ? steel : hide, stone ? 0 : 1);
    }
    shaft(0.52, 0.775, 0.07, brass, 0.83);
  } else if (id === "staff" || id === "thornhook") {
    shaft(-0.44, 0.75, 0.026, bark);
    for (const j of [-0.39, 0.51, 0.57, 0.70]) shaft(j, j + 0.035, 0.032, brass);
    if (id === "thornhook") {
      bar([0, 0.74, 0], [0.1, 0.83, 0], 0.05, iron);
      bar([0.1, 0.83, 0], [0.21, 0.72, 0], 0.05, steel, 0.65);
      bar([0.21, 0.72, 0], [0.175, 0.57, 0], 0.036, accent, 0);
    } else {
      shaft(0.72, 0.80, 0.043, jade, 1.57);
      shaft(0.80, 0.94, 0.067, jade, 0);
      for (const s of [-1, 1]) bar([0, 0.68, 0], [0.088 * s, 0.87, 0], 0.037, brass, 0);
    }
  } else {
    const length = id === "fangs" ? 0.42 : id === "warden" ? 0.78 : 0.88;
    const width = id === "warden" ? 0.085 : 0.054;
    for (const side of [-1, 1]) {
      bar([0, 0.08, 0], [side * (id === "fangs" ? 0.084 : 0.17), 0.115, 0], 0.03, brass, 0.52);
      for (const face of [-1, 1]) {
        const edge = [side * width, 0.114, 0], ridge = [0, 0.11, 0.021 * face];
        const shoulder = [width * side * 0.72, length * 0.77, 0], spine = [0, length * 0.77, face * 0.015];
        const color = side * face > 0 ? [0.85, 0.89, 0.91] : steel;
        if (side * face > 0) {
          bladeFace(v, ridge, edge, spine, color);
          bladeFace(v, edge, shoulder, spine, color);
          bladeFace(v, spine, shoulder, [0, length, 0], color);
        } else {
          bladeFace(v, ridge, spine, edge, color);
          bladeFace(v, edge, spine, shoulder, color);
          bladeFace(v, spine, [0, length, 0], shoulder, color);
        }
      }
      bar([0, 0.107, 0.021 * side], [0, length * 0.74, 0.015 * side], 0.009, accent, 0.31);
    }
    shaft(-0.16, -0.119, 0.048, accent);
  }
  return new Float32Array(v);
}

// Keep architecture detail in local space and bake it only once per material set.
// Relief and standards follow the solid walls and leave traversal routes clear.
function landmarkTrim(name, arena) {
  const v = [], gold = [0.93, 0.69, 0.31], bronze = [0.54, 0.32, 0.15], verdigris = [0.16, 0.32, 0.29];
  const iron = [0.19, 0.21, 0.215], oak = [0.31, 0.20, 0.135], bevel = [0.54, 0.37, 0.23];
  const stone = rockTints[arena] ?? rockTints[0], dye = dyes[arena] ?? dyes[0];
  const box = (...args) => fitBox(v, ...args);
  const strut = (...args) => rail(v, ...args);
  const band = (b, t, r, r2, c) => strut([0,b,0],[0,t,0],r,c,r2/r,8);
  const face = (a,b,c,d,normal,tint) => appendFace(v,[a,b,c,d],normal,[0,0],tint);
  if (name === "plaza") {
    // One spoke per contestant. The broken borders and alternating enamel
    // triangles read as a worn compass rose even at a grazing camera angle.
    const up = [0,1,0];
    for (let i = 0; i < 96; i++) {
      const point = (a,r) => [Math.sin((i+a)*TAU/96)*r,0.018,Math.cos((i+a)*TAU/96)*r];
      const strip = (r,s,tint) => face(point(.01,r),point(.99,r),point(.99,s),point(.01,s),up,tint);
      strip(14.76,14.86,bronze);
      strip(14.86,15.13,(i%4) ? verdigris : gold);
      strip(15.13,15.21,gold);
      strip(15.38,15.46,i%2 ? bronze : gold);
      if (i%4) continue;
      const tip = point(0,i%24 ? 13.46 : 12.45);
      for (const s of [-1,1]) {
        const color = s>0 ? gold : bronze;
        for (const p of [tip,point(0,14.76),point(s*.44,14.76)]) appendVertex(v,p,up,[0,0],color);
        for (const p of [point(0,15.95),point(0,15.46),point(s*.32,15.46)]) appendVertex(v,p,up,[0,0],color);
      }
    }
  } else if (name === "crest") {
    // Hammered crown and paired crossbars attached to the bronze horn.
    const at = (a,r,z) => [Math.sin(a)*r,7.51+Math.cos(a)*r,z];
    for (let j = -7; j <= 7; j++) {
      const a = j*Math.PI/16;
      const reach = j%2 ? 1.44 : j===0 ? 2.23 : 1.92-0.055*Math.abs(j);
      const left = at(a-.094,.92,.38), right = at(a+.094,.92,.38), tip = at(a,reach,.29);
      const high = at(a,1.12,.55);
      bladeFace(v,left,high,tip,gold);
      bladeFace(v,high,right,tip,bronze);
      bladeFace(v,right,high,left,bronze);
    }
    for (const [from,to,r,tint] of [[-.05,.43,1.05,bronze],[.43,.51,.94,gold],[.51,.55,.8,verdigris]]) {
      strut([0,7.51,from],[0,7.51,to],r,tint,1,20);
    }
    for (let i=-2;i<=2;i++) box(i*.222,7.5,.578,.13,1.17-.31*Math.abs(i),.07,gold);
    for (const s of [-1,1]) {
      strut([4.35*s,5.26,.37],[6.57*s,5.26,.37],.079,bronze);
      strut([4.47*s,5.26,.37],[4.47*s,5.20,-.36],.081,gold);
      strut([6.4*s,5.26,.37],[6.71*s,5.26,.37],.146,gold,.25);
    }
  } else if (name === "banner" || name === "sail") {
    const sail = name === "sail";
    const baseColor = sail ? [0.86,0.72,0.51] : dye;
    const cols = 14, rows = sail ? 5 : 12;
    const point = (i,j) => {
      const u = i/cols, t = j/rows;
      const hem = sail ? .78+.16*Math.cos(5.1*i)+.06*Math.cos(i) : .96-.28*Math.abs(u-.5);
      const bulge = sail ? .12*Math.sin(t*2.1) : 0;
      return [u-.5, -t*hem, bulge+(.024+.019*t)*Math.sin(u*17+t*2.4)];
    };
    for (let i=0;i<cols;i++) for (let j=0;j<rows;j++) {
      if (sail && ((i===3 || i===10) && j>=3 || i===6 && j===4)) continue;
      const a=point(i,j), b=point(i+1,j), c=point(i+1,j+1), d=point(i,j+1);
      const normal=unit([a[2]-b[2], d[2]-a[2], 1/cols]);
      const edge = i===0 || i===cols-1 || j===rows-2 || j===1;
      const signal = i>=2 && i<cols-2 && i%2===0 && Math.abs(j-5)<=2-Math.abs(i-6)/2;
      const tint = (edge || signal) ? (sail ? dye : gold) : baseColor;
      for (const p of [a,b,c,a,c,d]) {
        const fold = .79 + .18*Math.sin(p[0]*17 + p[1]*1.2);
        appendVertex(v,p,normal,[-p[1]*(sail ? 1 : .41),0],[tint[0]*fold,tint[1]*fold,tint[2]*fold]);
      }
    }
  } else if (name === "rigging") {
    for (const side of [-1,1]) {
      strut([0,.91,0],[side*1.32,.36,-.024],.022,oak);
      strut([side*1.32,.36,-.024],[side*2.47,.185,0],.022,oak);
      for (const length of [.61,2.45]) {
        const x = side*length;
        strut([x,.09,0],[x+side*.17,.09,0],.177,iron,1,8);
      }
    }
    for (const level of [.31,.76,.843]) band(level,level+.065,.29,.29,oak);
  } else if (name === "casement" || name === "parapet") {
    // Window, shutter and drip ledge. Local X runs the length of the side wall.
    const keep = name === "parapet", cold = arena === 2;
    const cap = cold ? [.84,.88,.87] : keep ? stone : bevel;
    box(0,-.074,0,3.23,.15,.686,keep ? stone : oak);
    box(0,.619,0,3.65,.112,.643,cap);
    box(0,-1.474,0,3.04,.148,.632,keep ? stone : oak);
    for (const side of [-1,1]) {
      box(side*1.39,-.73,0,.229,1.34,.511,keep ? stone : oak);
      box(side*1.38,-.241,0,.319,.157,.559,bronze);
      for (const dir of [-1,1]) {
        // Slim hinged shutters fold flat against the outer and inner siding.
        const x = side*2.13, z = dir*.241;
        if (keep) {
          for (let i=0;i<6;i++) box(1.44*side,-1.29+i*.212,z,i%2?.346:.248,.192,.081,stone);
          box(x,-.58,z,.74,1.65,.096,iron);
          box(x,-.58,z+dir*.055,.612,1.5,.04,dye);
          for (let j=-1;j<=1;j++) box(x+.14*j,-.57,z+dir*.092,.073,.77-.33*Math.abs(j),.039,gold);
        } else {
          for (let j=-2;j<=2;j++) box(x+.191*j,-.74,z,.179,1.44,.061,j%2 ? bevel : oak);
          for (const level of [-1.235,-.25]) {
            box(x,level,z+dir*.045,1.02,.098,.055,iron);
            box(x+side*.405,level,z+dir*.074,.058,.058,.031,gold);
          }
          strut([x+.456*side,-.29,z+dir*.041],[x-.456*side,-1.17,z+dir*.041],.052,dye,1,4);
        }
        if (cold) {
          for (let j=0;j<10;j++) {
            const a=side*(.82+j*.11);
            strut([a,.64,dir*.303],[a,.411+.142*Math.sin(4*j),dir*.308],.054,[.66,.79,.83],.03,4);
          }
        } else if (arena===0 || arena===3) {
          // Damp walls collect ivy. Do not cover the open sight line.
          for (let stem=0;stem<3;stem++) {
            const n=3+((stem*3+(dir+1)*2+side+1)%6);
            for (let i=0;i<n;i++) {
              const a = (stem*.26+1.39+.053*Math.sin(i*1.21))*side;
              const b = .68-i*.102, c = dir*(.34+.025*stem);
              const left = [a-.111,b,c], right = [a+.111,b+.032,c];
              const tip = [a+.067*Math.sin(i),b-.213,c+dir*.034];
              const mid = [a,b-.048,c+dir*.086];
              const leaf = [.23,.34+.095*Math.sin(i+stem),.135];
              bladeFace(v,left,tip,mid,leaf);
              bladeFace(v,mid,tip,right,leaf);
              bladeFace(v,left,mid,right,leaf);
            }
          }
        }
      }
    }
  } else if (name === "hearth") {
    // A tapered fire basket. The moving flame and firelight are rendered separately.
    band(0,.105,.53,.48,iron);
    band(.105,.16,.49,.39,bronze);
    band(.16,.54,.31,.21,oak);
    band(.23,.27,.33,.34,gold);
    band(.47,.53,.28,.29,gold);
    band(.53,.64,.29,.53,iron);
    band(.64,.69,.54,.55,bronze);
    band(.69,.87,.42,.44,[1.38,.48,.08]);
    band(.87,.91,.44,.39,[1.66,1.02,.19]);
    for (let i=0;i<8;i++) {
      const x=Math.sin(i*TAU/8), z=Math.cos(i*TAU/8);
      strut([x*.48,.64,z*.48],[x*.57,1.03,z*.57],.05,iron,.55,4);
    }
    band(.89,.92,.55,.55,bronze);
  } else if (name === "tread") {
    for (const s of [-1,1]) box(0,-.038,s*.475,1.008,.073,.074,[.89,.83,.76]);
    for (const s of [-1,1]) box(s*.45,-.078,0,.044,.111,1.037,[.38,.32,.26]);
  } else if (name === "lintel" || name === "arch") {
    const block = name === "arch";
    const rim = block ? stone : oak;
    box(0,.049,0,2.68,.098,.445,rim);
    box(0,.498,0,2.68,.095,.42,rim);
    for (const s of [-1,1]) {
      box(1.19*s,.267,0,.153,.52,.432,block ? stone : bevel);
      box(.98*s,.267,0,.06,.46,.424,bronze);
      for (const y of [.165,.374]) box(.59*s,y,0,.61,.041,.386,bronze);
      for (const face of [-1,1]) {
        const z = .232*face;
        strut([.209*s,.27,z],[0,.496,z],.032,gold,1,4);
        strut([.209*s,.27,z],[0,.072,z],.032,gold,1,4);
      }
    }
    box(0,.276,0,.338,.584,.42,iron);
    box(0,.277,0,.071,.204,.51,gold);
  } else if (name === "battlement" || name === "gable") {
    const block = name === "battlement";
    const c = block ? stone : oak;
    for (const s of [-1,1]) {
      box(s*1.49,1.42,0,.16,2.85,.458,c);
      for (const side of [-1,1]) {
        const z=side*.21;
        if (block) {
          for (let i=0;i<7;i++) {
            const width=i%2===0 ? .39 : .255;
            box(s*(1.55-width/2),.30+i*.365,z,width,.336,.088,stone);
          }
        } else {
          strut([s*1.43,1.71,z],[s*.58,2.64,z],.107,oak,1,4);
          strut([s*1.45,.24,z],[s*.63,.86,z],.078,oak,1,4);
          for (const height of [.27,.83,1.78,2.61]) box(s*1.37,height,side*.263,.069,.069,.045,bronze);
        }
      }
      box(0,2.45,s*.257,1.13,.066,.086,iron);
      for (const side of [-1,1]) box(side*.52,2.445,s*.257,.083,.111,.112,gold);
    }
    for (const y of [.13,2.65]) box(0,y,0,3.16,.154,.475,c);
    if (!block) box(0,.85,0,3.13,.091,.465,bevel);
  }
  return new Float32Array(v);
}

function wetlandTree(palm, distant) {
  const v = [];
  const bark = palm ? [0.53, 0.34, 0.2] : [0.29, 0.215, 0.152];
  const crown = palm ? 6.9 : 6.15;
  rail(v, [0, -0.45, 0], [0, crown, 0], palm ? 0.34 : 0.5, bark, palm ? 0.63 : 0.51, distant ? 5 : 9);
  if (!distant) {
    for (let j = 0; j < (palm ? 13 : 7); j++) {
      if (palm) {
        const y = 0.22 + 0.51 * j, r = 0.34 - j * 0.009;
        // Tapered leaf scars. The trunk closes the rings, so no interior caps.
        const ring = (i, edge) => {
          const a = i * TAU / 9 + 0.17;
          const radius = r * (edge ? 1.097 : 0.96);
          return [Math.cos(a) * radius, y + Math.sin(3 * a + j) * 0.054 + edge * 0.18, Math.sin(a) * radius];
        };
        for (let i = 0; i < 9; i++) {
          const tint = [0.35 + 0.046 * Math.sin(i + j), 0.23, 0.14];
          bladeFace(v, ring(i, 0), ring(i, 1), ring(i + 1, 1), tint);
          bladeFace(v, ring(i, 0), ring(i + 1, 1), ring(i + 1, 0), tint);
        }
      } else {
        const t = TAU * j / 7, side = 0.6 + 0.37 * Math.abs(Math.sin(j));
        rail(v, [0, 1.45, 0], [Math.cos(t) * side, -0.2, Math.sin(t) * side], 0.17, bark, 1.16, 4);
      }
    }
  }
  const start = v.length;
  for (let j = 0; j < (distant ? 7 : 13); j++) {
    const a = j * 2.399963;
    const point = (r, y, side = 0) => [Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side];
    if (palm) {
      const reach = 2.6 + Math.sin(j) * 0.53, angle = 1.1 + Math.cos(j) * 0.82;
      const shape = (t, side = 0) => point(t * reach, crown + angle * t * (2 - t) - 2.15 * t ** 3 - Math.abs(side) * 0.43, side);
      const segments = distant ? 3 : 7;
      for (let i = 0; i < segments; i++) {
        const t = i / segments, u = (i + 1) / segments;
        const width = (0.25 + 0.24 * Math.sin(t * Math.PI)) * (1 - t ** 3);
        for (const side of [1, -1]) {
          const green = 0.36 + 0.09 * t + 0.035 * side + 0.066 * Math.cos(j);
          const leaf = [0.56 * green, green, 0.35 * green];
          const out = shape(u + 0.012, width * side * (1 - u * 0.71));
          bladeFace(v, shape(t), shape(u), out, leaf);
          bladeFace(v, shape(t), out, shape(t + 0.05, side * width), leaf);
          if (!distant) {
            const edge = shape(u + 0.052, side * width * (1.29 - u * 0.43));
            edge[1] -= 0.22;
            bladeFace(v, shape(t, side * width * 0.47), edge, out, leaf.map(c => c * 1.13));
          }
        }
      }
    } else {
      const r = 0.74 + 1.39 * Math.abs(Math.sin(j));
      const y = 7.52 - 0.94 * Math.cos(j);
      const tip = point(r, y - 0.7);
      if (!distant) rail(v, [0, y - 2.6, 0], tip, 0.128, bark, 0.4, 4);
      const leaf = [0.19 + 0.034 * Math.sin(j), 0.34 + 0.07 * Math.cos(j), 0.24];
      const center = point(r, y - 0.13);
      leafCluster(v, ...center, 1.58, 1.03, a, leaf, distant);
      if (!distant) {
        for (let i = -1; i <= 1; i++) {
          const edge = r + 1.06 - Math.abs(i) * 0.2, drop = 1.62 + 0.8 * Math.sin(3.1 * i + j);
          const strip = t => point(edge + 0.19 * Math.sin(t * 3.4), y - 0.27 - t * drop, i * 0.52 + 0.13 * t);
          const tint = [0.35, 0.46, 0.32];
          const knot = strip(0.49);
          bladeFace(v, strip(0), knot, point(edge, y - 0.28, i * 0.52 - 0.22), tint);
          bladeFace(v, knot, point(edge + 0.24, knot[1] - 0.1, i * 0.52 - 0.12), strip(1.21), tint);
          bladeFace(v, strip(0.24), knot, point(edge + 0.33, knot[1] - 0.54, i * 0.52 + 0.20), leaf);
        }
      }
    }
  }
  // Bake the wind mask into the unused first UV channel. Roots never move.
  for (let i = start; i < v.length; i += 11) v[i + 6] = clamp(Math.hypot(v[i], v[i + 2]) / 2.6);
  return new Float32Array(v);
}

// Each type has a single instanced mesh per LOD. Plant roots carry no wind
// weight. The blades lighten toward their tips, even in diffuse light.
function groundCoverMesh(type, coarse) {
  const v = [], up = [0, 1, 0];
  const tint = (c, s) => c.map(n => n * s);
  const vegetation = type !== "gravel" && type !== "drift";
  const vertex = (p, c, n) => appendVertex(v, p, n, [vegetation ? clamp(p[1]) * 0.88 : 0, 0], c);
  const tri = (a, b, c, color, normal = up) => {
    vertex(a, color, normal); vertex(b, color, normal); vertex(c, color, normal);
  };
  if (type === "lily") {
    for (const [x, z, r, turn] of [[0,0,0.19,0], [0.29,0.18,0.13,2], [-0.23,0.17,0.08,4]]) {
      const rim = a => [x + r * Math.sin(turn + a), 0.005, z + r * Math.cos(turn + a)];
      for (let i = 0; i < 9; i++) {
        tri([x,0,z], rim(i*TAU/10), rim((i+1)*TAU/10), [0.22, 0.48 + 0.025 * (i % 3), 0.20]);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      tri([0,0.015,0], [0.063*Math.sin(a),0.085,0.063*Math.cos(a)],
        [0.043*Math.sin(a+0.8),0.047,0.043*Math.cos(a+0.8)], [1,0.81 + 0.11 * (i % 2),0.92]);
    }
  } else if (type === "gravel") {
    for (const [x, z, r] of [[0, 0, 0.14], [0.16, 0.16, 0.07], [-0.23, 0.09, 0.055], [0.24, -0.07, 0.04]]) {
      const edge = i => [x + r * Math.sin(i * TAU / 5), -0.028, z + r * 0.72 * Math.cos(i * TAU / 5)];
      for (let i = 0; i < 5; i++) {
        const angle = (i + 0.5) * TAU / 5;
        tri(edge(i), edge(i + 1), [x + r * 0.23, r * 0.63, z - r * 0.12],
          [0.89, 0.9, 0.92], [Math.sin(angle), 1, Math.cos(angle)]);
      }
    }
  } else if (type === "drift") {
    rail(v, [-0.39, 0.02, -0.1], [0.05, 0.06, 0.02], 0.058, [0.68,0.52,0.33], 0.8, 5);
    rail(v, [0, 0.058, 0.02], [0.38, 0.02, -0.06], 0.045, [0.74,0.59,0.39], 0.4, 5);
    rail(v, [0.09, 0.05, 0.01], [0.23, 0.13, 0.25], 0.03, [0.65,0.52,0.38], 0.29, 4);
  } else {
    const fan = type === "rosette", reed = type === "reeds", fern = type === "fern";
    const tuft = type === "tuft", frost = type === "heather";
    const leaf = frost ? [0.24,0.35,0.34] : tuft ? [1,1,1] : reed ? [0.53,0.63,0.25] :
      fern ? [0.24,0.53,0.22] : fan ? [0.25,0.51,0.38] : [0.36,0.56,0.22];
    const count = fern ? 6 : coarse ? 9 : fan ? 15 : 21;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, s = Math.sin(a), c = Math.cos(a);
      const r = i * 0.61803 % 1;
      const length = (fern ? 0.48 : fan ? 0.31 : reed ? 0.26 : 0.19) * (0.63 + r * 0.66);
      const height = (reed ? 0.73 : fan ? 0.4 : fern ? 0.32 : 0.35) * (1.06 - 0.53 * r);
      const spread = fan || fern ? 0 : ((i * 0.423) % 1) * 0.27;
      const point = (t, side = 0) => {
        const offset = spread + length * t * (0.4 + 0.6 * t);
        const y = height * t * (1 + (fern ? 1.85 : 0.65) * (1 - t)) - (1 - t) * 0.046;
        return [s * offset + c * side, y, c * offset - s * side];
      };
      const w = fan || frost ? 0.065 : fern ? (coarse ? 0.089 : 0.014) : coarse ? 0.054 : 0.022;
      const base = tint(leaf, 0.39 + 0.18 * r), mid = tint(leaf, 0.7 + 0.26 * r);
      const tip = frost ? [0.81,0.87,0.92] : tint(leaf, 1.05 + 0.17 * r);
      const n = [s, 0.85, c], left = point(0, -w), right = point(0, w), apex = point(1);
      if (coarse) {
        vertex(left, base, n); vertex(right, mid, n); vertex(apex, tip, n);
        continue;
      }
      const l = point(0.57, -w * 0.65), h = point(0.57, w * 0.65);
      vertex(left, base, n); vertex(right, base, n); vertex(l, mid, n);
      vertex(l, mid, n); vertex(right, base, n); vertex(h, mid, n);
      vertex(l, mid, n); vertex(h, mid, n); vertex(apex, tip, n);
      if (frost) {
        tri(point(0.7, -0.072), apex, point(0.75, 0.072), [0.78,0.81,0.82], n);
      } else if (fern) {
        for (let j = 0; j < 5; j++) {
          const t = 0.23 + j * 0.13;
          for (const side of [-1, 1]) {
            tri(point(t), point(t + 0.2, side * (0.10 - j * 0.014)), point(t + 0.16),
              tint(mid, 0.91 + j * 0.078 + side * 0.067), n);
          }
        }
      }
    }
    if (reed || type === "blooms") {
      for (const side of [-1, 1]) {
        const y = (reed ? 0.81 : 0.4) + side * 0.057, x = 0.15 * side, z = side * 0.073;
        const bud = [x, y, z];
        const stem = [0.45, 0.53, 0.18];
        for (const [dx, dz] of [[0.01,0], [0,0.01]]) {
          const a = [x - dx, y, z - dz], b = [x + dx, y, z + dz];
          tri([x * 0.52, -0.02, z], a, b, stem);
          if (reed) {
            const head = [0.44, 0.23, 0.086];
            tri([x - dx * 3, y - 0.12, z - dz * 3], [x + dx * 3, y - 0.12, z + dz * 3], [x, y + 0.1, z], head);
          }
        }
        if (!reed) {
          const petals = side > 0 ? [1, 0.94, 0.75] : [0.92, 0.62, 0.18];
          const petal = a => [x + Math.sin(a) * 0.066, y + 0.014 + Math.cos(a) * 0.026, z + Math.cos(a) * 0.056];
          for (let i = 0; i < (coarse ? 3 : 6); i++) {
            const t = i * TAU / (coarse ? 3 : 6);
            tri(bud, petal(t), petal(t + (coarse ? 2 : 0.88)), petals);
          }
          tri([x - 0.023, y + 0.019, z], [x + 0.023, y + 0.019, z], [x, y + 0.013, z + 0.024], [0.85,0.42,0.09]);
        }
      }
    }
  }
  return new Float32Array(v);
}

const COVER_CELL = 8, COVER_SAMPLES = 10;
const coverKey = (x, z) => x + 512 * z;
const coverTints = [[0.47,0.62,0.24], [0.8,0.61,0.31], [0.59,0.62,0.54], [0.44,0.56,0.22], [0.68,0.71,0.27]];

// Rasterize a conservative footprint into a sparse tile index. Building a floor
// clears the cosmetic layer beneath it without changing the simulated world.
function coverBlockers(rows) {
  const cells = new Map();
  for (const row of rows) {
    if (!row || row[9] === "vegetation" || Math.abs(row[1]) > 10000 || Math.abs(row[3]) > 10000) continue;
    const [, x, , z, , yaw = 0, w, , d] = row;
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const rx = Math.min(32, (w * c + d * s) * 0.5 + 0.56);
    const rz = Math.min(32, (d * c + w * s) * 0.5 + 0.56);
    const box = { x, z, rx, rz };
    for (let b = Math.floor((z - rz) / COVER_CELL); b <= Math.floor((z + rz) / COVER_CELL); b++) {
      for (let a = Math.floor((x - rx) / COVER_CELL); a <= Math.floor((x + rx) / COVER_CELL); a++) {
        const key = coverKey(a, b);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(box);
      }
    }
  }
  return cells;
}

function coveredByProp(boxes, x, z) {
  if (boxes) for (const b of boxes) if (Math.abs(b.x - x) < b.rx && Math.abs(b.z - z) < b.rz) return true;
  return false;
}

function groundCoverTile(world, tx, tz, boxes) {
  const { arena, terrain } = world;
  const { size, originX, originZ, step, heights, paths, waters } = terrain;
  let seed = (Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663) ^ world.seed) >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const tile = [];
  for (let j = 0; j < COVER_SAMPLES; j++) for (let k = 0; k < COVER_SAMPLES; k++) {
    const x = (tx + (k + rand()) / COVER_SAMPLES) * COVER_CELL;
    const z = (tz + (j + rand()) / COVER_SAMPLES) * COVER_CELL;
    if (x*x + z*z < 22.6**2 || coveredByProp(boxes, x, z)) continue;
    const fx = (x - originX) / step, fz = (z - originZ) / step;
    if (fx < 0 || fz < 0 || fx >= size - 1 || fz >= size - 1) continue;
    const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b;
    const i = b * size + a, next = i + (u > v ? 1 : size), last = i + size + 1;
    // Interpolate on the same diagonal as buildTerrain, including the path mask.
    const path = paths ? paths[i] * (1 - Math.max(u,v)) + paths[next] * Math.abs(u-v) + paths[last] * Math.min(u,v) : 0;
    if (path > 0.53) continue;
    const dx = (u > v ? heights[next] - heights[i] : heights[last] - heights[next]) / step;
    const dz = (u > v ? heights[last] - heights[next] : heights[next] - heights[i]) / step;
    if (dx*dx + dz*dz > 0.61) continue;
    const y = heights[i] + step * (dx * u + dz * v);
    const level = waters?.[i] ?? waters?.[next] ?? waters?.[last] ?? waters?.[i + (u > v ? size : 1)];
    const margin = level == null ? Infinity : y - level;
    const lily = arena === 3 && margin < -0.32 && margin > -1.25;
    if (margin < -0.32 && !lily) continue;
    const wet = margin < 0.28 || (arena === 3 && y < -0.13);
    const sand = arena === 4 && y < 1.15;
    const patch = Math.sin(0.37*x + Math.sin(z*0.62)) * Math.cos(z*0.34) + 0.4 * Math.sin(0.23*z - x*0.19);
    const density = lily ? 0.14 : wet ? 0.6 : sand ? 0.33 : arena === 1 || arena === 2 ? 0.34 : 0.79;
    if (rand() > density * (1 + 0.77 * patch) * (1 - smooth((path - 0.28) / 0.29))) continue;
    const f = rand();
    const type = lily ? "lily" : sand ? (f < 0.46 ? "gravel" : f < 0.58 ? "drift" : "tuft") :
      wet ? "reeds" : arena === 2 ? (f < 0.28 ? "gravel" : f < 0.58 ? "heather" : "tuft") :
      arena === 1 ? (f < 0.4 ? "gravel" : f < 0.53 ? "rosette" : "tuft") :
      f < 0.089 ? "gravel" : f < 0.18 ? "blooms" : f < 0.3 ? (arena === 4 ? "rosette" : "fern") :
      arena === 3 && f < 0.46 ? "reeds" : "tuft";
    const scale = (wet ? 0.63 : 0.74) + 0.56 * rand(), lum = 0.76 + 0.43 * rand();
    const tone = type === "tuft" ? coverTints[arena] : type === "gravel" ? rockTints[arena] : solid;
    const tint = [(tone?.[0] ?? 1) * lum, (tone?.[1] ?? 1) * lum, (tone?.[2] ?? 1) * lum, 1];
    const matrix = pose(x, lily ? level + 0.028 : y - 0.014, z, TAU * rand(), 0, scale);
    if (!lily) {
      matrix[1] = dx * matrix[0] + dz * matrix[2];
      matrix[9] = dx * matrix[8] + dz * matrix[10];
    }
    tile.push({ type, x, z, scale, tint, matrix, rarity: rand() });
  }
  return tile;
}

// Five silhouettes share the collision footprint and an even landing at
// the stone's actual top. Keep the same outline in the shadow and far passes.
function outcropVertices(variant) {
  const data = [];
  let seed = 45216 + variant*91;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  function facet(x,z,w,h,d,count,shade,main) {
    const seam = random()*TAU;
    const angles = Array.from({length:count}, (_,i)=> (i+random()*0.44) * TAU / count + seam);
    const radii = angles.map(()=>0.91+0.09*random());
    const tilt = random()*0.12-0.06;
    const ring = (y,r,rough) => angles.map((angle,i) => {
      const length = radii[i]*r*(1.0-random()*rough*0.46);
      return [x + Math.cos(angle)*w*length + tilt*y*w,
        (y+rough*(random()-0.5))*h, z+Math.sin(angle)*d*length-tilt*y*d];
    });
    const courses = main ? [ring(-0.18,0.51,0.07),ring(0.31,0.53,0.31),ring(0.79,0.48,0.19),ring(1,0.34,0)]
      : [ring(-0.15,0.51,0.15),ring(0.76,0.43,0.3),ring(1,0.28,0)];
    for(let i=0;i<count;i++) {
      const j = (i+1)%count;
      for(let k=1;k<courses.length;k++) {
        const a = courses[k-1], b = courses[k];
        const tone = shade * (0.65 + 0.28*k/courses.length + 0.18*random());
        const color = [tone,tone,tone];
        bladeFace(data,a[i],b[i],b[j],color);
        bladeFace(data,a[i],b[j],a[j],color);
      }
      const top = courses[courses.length-1];
      bladeFace(data,top[i],[x,h,z],top[j],[shade,shade,shade]);
    }
  }
  facet(0,0,1,1,1,9,1,true);
  for (let i=0; i<3; i++) {
    const a = variant + i * 2.15 + random();
    const r = 0.18+random()*0.14;
    facet(Math.cos(a)*0.397,Math.sin(a)*0.397,r,0.13+random()*0.35,r*0.94,5,0.75+random()*0.28,false);
  }
  return new Float32Array(data);
}

function terrainTint(arena, x, z, height) {
  const zone = Math.abs(x) > Math.abs(z) ? x < 0 ? 1 : 2 : z < 0 ? 3 : 4;
  const b = 0.93 + 0.043 * Math.sin(x * 0.47 + z * 0.19) + 0.045 * Math.cos(z * 0.24 - x * 0.15);
  if (arena === 1) return [b, b * (zone === 3 ? 0.83 : 0.91), b * 0.80];
  if (arena === 2) return [b * (1 - 0.23 * clamp((height - 13) / 13)), b * 0.96, b];
  if (arena === 3) {
    const reed = smooth((height + 0.2) / 1.7);
    return [0.67 * b, b * mix(0.68, 0.92, reed), b * mix(0.58, 0.69, reed)];
  }
  if (arena === 4) {
    const shore = smooth((height - 0.18) / 1.62);
    return [b * mix(1.62, 0.69, shore), b * mix(1.49, 1.06, shore), b * mix(1.18, 0.62, shore)];
  }
  return [
    [0.62 * b, 0.77 * b, 0.57 * b], [0.63 * b, 0.82 * b, 0.68 * b],
    [0.95 * b, 0.91 * b, 0.78 * b], [0.82 * b, 0.88 * b, 0.66 * b],
  ][zone - 1];
}

function buildTerrain(info, arena) {
  const { originX, originZ, size, step, heights, paths } = info;
  const vertices = new Float32Array((size - 1) ** 2 * 66);
  const grid = new Array(size ** 2);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const index = j * size + i;
      const x = originX + i * step;
      const z = originZ + j * step;
      const y = heights[index];
      const xn = heights[j * size + Math.max(0, i - 1)] - heights[j * size + Math.min(size - 1, i + 1)];
      const zn = heights[Math.max(0, j - 1) * size + i] - heights[Math.min(size - 1, j + 1) * size + i];
      const color = terrainTint(arena, x, z, y);
      grid[index] = [x, y, z, xn, step * 2, zn, paths?.[index] ?? 0, 0, ...color];
    }
  }
  let index = 0;
  for (let j = 0; j < size - 1; j++) {
    for (let i = 0; i < size - 1; i++) {
      const top = j * size + i;
      for (const corner of [top, top + size, top + size + 1, top, top + size + 1, top + 1]) {
        vertices.set(grid[corner], index);
        index += 11;
      }
    }
  }
  return vertices;
}

function buildWater(info, levels) {
  if (!levels) return null;
  const { originX, originZ, size, step, heights } = info;
  const vertices = [];
  for (let j = 0; j < size - 1; j++) {
    for (let i = 0; i < size - 1; i++) {
      const top = j * size + i;
      const ids = [top, top + size, top + size + 1, top + 1];
      const wet = ids.filter(k => levels[k] != null && levels[k] > heights[k] + 0.005);
      if (!wet.length) continue;
      const mean = wet.reduce((sum, k) => sum + levels[k], 0) / wet.length;
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        const k = ids[corner];
        const x = originX + (k % size) * step;
        const z = originZ + Math.floor(k / size) * step;
        const level = levels[k] ?? mean;
        appendVertex(vertices, [x, level + 0.014, z], [0, 1, 0], [clamp((level - heights[k]) / 1.3), 0]);
      }
    }
  }
  return new Float32Array(vertices);
}

function skyConditions(frame, arena, camera) {
  const day = clamp(frame.daylight ?? 1);
  const storm = frame.storm;
  const outside = storm?.active ? clamp((Math.hypot(camera.x - storm.x, camera.z - storm.z) - storm.radius) / 13) : 0;
  const rain = frame.rain ? 1 : 0;
  const tint = [[0.98, 1, 0.98], [1.11, 0.93, 0.79], [0.89, 0.97, 1.05],
    [0.76, 0.93, 0.89], [1.04, 1.11, 1.16]][arena] ?? solid.slice(0, 3);
  const daylightFog = [0.55, 0.63, 0.61].map((value, i) => value * tint[i]);
  const nightFog = [0.10, 0.14, 0.23];
  const stormFog = [0.27, 0.20, 0.39];
  const fog = daylightFog.map((value, i) => mix(mix(nightFog[i], value, day), stormFog[i], outside * 0.72) * (1 - rain * 0.13));
  const phase = (frame.time ?? frame.clock ?? 0) % 720;
  const angle = phase / 720 * TAU + 1.36 + (day < 0.22 ? Math.PI : 0);
  const arc = (phase + 55) % 720;
  const elevation = arc < 460 ? -0.02 + 0.98 * Math.sin(Math.PI * arc / 460) : -0.02 - 0.64 * Math.sin(Math.PI * (arc - 460) / 260);
  const sunY = clamp(day < 0.22 ? 0.065 - elevation : elevation, 0.16, 0.98);
  const sunScale = Math.sqrt(1 - sunY * sunY);
  const sun = [Math.sin(angle) * sunScale, sunY, Math.cos(angle) * sunScale];
  const wet = [[0.24, 0.48, 0.48], [0.20, 0.67, 0.54], [0.42, 0.66, 0.75],
    [0.14, 0.32, 0.26], [0.05, 0.73, 0.72]][arena] ?? [0.24, 0.48, 0.48];
  return { day, rain, tint, fog, sun, wet, range: [mix(mix(37, arena === 3 ? 41 : 75, day), 9, outside) - rain * 12,
    mix(mix(163, 270, day), 66, outside) - rain * 23] };
}

export class ArenaRenderer {
  constructor(canvas, staticSite = false) {
    this.canvas = canvas;
    this.assetRoot = new URL(staticSite ? "../../browser-assets/" : "./assets/", import.meta.url);
    this.legacyModels = !staticSite;
    this.gl = canvas.getContext("webgl2", {
      alpha: false, depth: true, antialias: false, powerPreference: "high-performance",
    });
    if (!this.gl) throw new Error("This browser needs WebGL 2 enabled to play Last Signal.");
    this.world = null;
    this.frame = null;
    this.look = null;
    this.props = [];
    this.propGrid = new Map();
    this.propChanges = new Map();
    this.models = new Map();
    this.meshes = new Set();
    this.res = 1;
    this.quality = qualities.balanced;
    this.lastDraw = 0;
    this.avgDraw = 16;
    this.lost = event => {
      event.preventDefault();
      this.assets?.abort();
      this.contextLost = true;
    };
    this.restored = () => {
      this.contextLost = false;
      this.meshes.clear();
      this.init();
      if (this.world) this.uploadTerrain();
    };
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.restored);
    try {
      this.init();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  init() {
    const gl = this.gl;
    this.assets = new AbortController();
    this.scene = program(gl, vertexSource, fragmentSource);
    this.backdrop = program(gl, skyVertex, skyFragment);
    this.sceneU = uniforms(gl, this.scene, "eye rightSide upSide forwardSide projection viewModel paint ground soil pavers fog sun waterColor fogRange nearestFire light clock material relief shadows lightSpace shadowTexel rain biome detail");
    this.skyU = uniforms(gl, this.backdrop, "sky painted rightSide upSide forwardSide fog sun skyTint projection light rain clock biome relief");
    this.attrib = uniformsForAttributes(gl, this.scene);
    this.instanceBuffer = gl.createBuffer();
    this.blankVAO = gl.createVertexArray();
    this.models.clear();
    this.terrainMesh = this.waterMesh = this.floodMesh = null;
    this.stormMeshes = [null, null];
    this.stormKeys = ["", ""];
    this.box = this.makeMesh(boxVertices());
    this.timbers = this.makeMesh(boxVertices(), 6);
    this.masonry = this.makeMesh(boxVertices(), 7);
    this.botany = new Map();
    this.outcrops = new Map();
    this.trunk = this.makeMesh(coneVertices(7, 0.66));
    this.rock = this.makeMesh(coneVertices(6, 0.47));
    this.flame = this.makeMesh(coneVertices(6, 0));
    this.footprint = this.makeMesh(footprintVertices());
    this.shadow = this.makeMesh(shadowVertices(), 9);
    this.sword = this.makeMesh(swordVertices());
    this.shield = this.makeMesh(shieldVertices());
    this.crossbow = this.makeMesh(crossbowVertices());
    this.bolt = this.makeMesh(boltVertices());
    this.archery = new Map();
    this.bowMotion = null;
    this.gearFallback = { sword: this.sword, shield: this.shield, bolt: this.bolt };
    this.textures = new Map();
    this.painted = false;
    this.modelRequest = false;
    this.sharedTextureRequest = false;
    this.createTexture("paint", 0, [255, 255, 255]);
    this.createTexture("ground", 1, [130, 126, 112]);
    this.createTexture("soil", 2, [118, 101, 78]);
    this.createTexture("pavers", 3, [123, 121, 112]);
    this.createTexture("sky", 4, [102, 144, 174]);
    this.createTexture("relief", 5, [128, 128, 128]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, reliefPixels());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
    this.depthPass = program(gl, depthVertex, depthFragment);
    this.depthU = gl.getUniformLocation(this.depthPass, "lightSpace");
    this.shadowMap = null;
    this.allocateShadows();
    if (this.world) this.requestAssets(this.world.arena);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.13, 0.18, 0.16, 1);
  }

  async requestAssets(arena) {
    const signal = this.assets.signal;
    const load = async (name, names, arenaAsset = false) => {
      for (const path of names) {
        const url = new URL(path, this.assetRoot);
        try {
          const response = await fetch(url, { signal });
          if (!response.ok) continue;
          const blob = await response.blob();
          const image = await imageFromBlob(blob);
          if (!signal.aborted && (!arenaAsset || (this.world?.arena ?? 0) === arena)) {
            this.updateTexture(name, image);
            return;
          }
        } catch {
          if (signal.aborted) return;
        }
      }
    };
    const loadModels = async (path, fillMissing = false) => {
      try {
        const response = await fetch(new URL(path, this.assetRoot), { signal });
        if (!response.ok) return false;
        let bytes = await response.arrayBuffer();
        const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
        if (header[0] === 31 && header[1] === 139) {
          if (typeof DecompressionStream !== "function") return false;
          const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
          bytes = await new Response(decoded).arrayBuffer();
        }
        if (signal.aborted) return false;
        for (const [id, model] of readModels(bytes)) {
          if (!fillMissing || !this.models.has(id)) this.models.set(id, model);
        }
        return true;
      } catch {
        // The arena can still render with its compact scene meshes while art is unavailable.
        return false;
      }
    };
    if (!this.modelRequest) {
      this.modelRequest = true;
      void Promise.all(modelFiles.map(path => loadModels(path))).then(packs => {
        if (this.legacyModels && !signal.aborted && packs.some(loaded => !loaded)) void loadModels("models.bin", true);
      });
    }
    const prefix = arena === 1 ? "gorge_" : arena === 2 ? "frost_" : "";
    const textures = [
      load("ground", prefix ? [prefix + "floor.png", "ground.png"] : ["ground.png"], true),
      load("soil", prefix ? [prefix + "path.png", "soil.png"] : ["soil.png"], true),
    ];
    if (!this.sharedTextureRequest) {
      this.sharedTextureRequest = true;
      textures.push(load("paint", ["modelpaint.png", "paint.png"]), load("pavers", ["pavers.png"]), load("sky", ["sky.png"]));
    }
    await Promise.all(textures);
  }

  createTexture(name, unit, color) {
    const gl = this.gl;
    const texture = gl.createTexture();
    this.textures.set(name, { texture, unit });
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...color, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (name === "sky") gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  updateTexture(name, image) {
    const gl = this.gl;
    const { texture, unit } = this.textures.get(name);
    const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 2048);
    const size = Math.max(image.width, image.height);
    let source = image;
    if (size > limit) {
      source = document.createElement("canvas");
      source.width = Math.max(1, Math.round(image.width * limit / size));
      source.height = Math.max(1, Math.round(image.height * limit / size));
      source.getContext("2d").drawImage(image, 0, 0, source.width, source.height);
    }
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (name === "sky") this.painted = true;
    else this.filterTexture();
  }

  filterTexture() {
    const gl = this.gl, ext = this.anisotropy;
    if (!ext) return;
    this.filterLimit ??= gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    const amount = this.quality === qualities.performance ? 1 : this.quality === qualities.balanced ? 2 : 4;
    gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(amount, this.filterLimit));
  }

  releaseShadows() {
    if (!this.shadowMap) return;
    this.gl.deleteTexture(this.shadowMap.texture);
    this.gl.deleteFramebuffer(this.shadowMap.target);
    this.shadowMap = null;
  }

  allocateShadows() {
    const gl = this.gl;
    const settings = shadowSettings.get(this.quality);
    const size = settings?.size ?? 1;
    if (this.shadowMap?.size === size) return;
    this.releaseShadows();
    const target = gl.createFramebuffer(), texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.shadowMap = { texture, target, size, complete, valid: false };
  }

  renderShadows(camera, conditions, now, elapsed) {
    const settings = shadowSettings.get(this.quality);
    const map = this.shadowMap;
    if (!settings || !map.complete) return;
    const { radius, size, interval } = settings;
    const sun = conditions.sun;
    // Refresh at a limited rate. A stationary camera only needs updates
    // when the sun has moved perceptibly or construction changes.
    if (map.valid && this.propChanges.size === map.changes) {
      const travel = Math.hypot(camera.x-map.x,camera.y-map.y,camera.z-map.z);
      const movement = Math.hypot(sun[0]-map.sun[0],sun[1]-map.sun[1],sun[2]-map.sun[2]);
      if (travel < 4 && movement < 0.02 && now - map.stamp < 1250 && map.modelCount === this.models.size) return;
      if (travel < radius * 0.32 && movement < 0.08 && now - map.stamp < interval) return;
    }
    const gl = this.gl, batch = new Map();
    const {x,y,z} = camera;
    const matrix = sunMatrix(x,y,z,sun,radius,size);
    // Include scenery behind the camera, so shadows survive a turn.
    for (const p of this.propsNear(camera)) {
      const [id, px, , pz, , , w, h, d, kind] = p;
      if (kind === "pickup" || kind === "vegetation" || !(h > 0.35 || kind === "structure" || id.startsWith("wild_"))) continue;
      const range = radius*1.25 + Math.max(w,d,Math.min(h,14));
      if ((x-px)**2 + (z-pz)**2 > range*range) continue;
      this.prop(batch, p, elapsed, trees.has(id) && (x-px)**2 + (z-pz)**2 > radius**2);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.target);
    gl.viewport(0, 0, size, size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depthPass);
    gl.uniformMatrix4fv(this.depthU, false, matrix);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.35, 2);
    const cast = (mesh, instances) => {
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(instances), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, instances.length/20);
    };
    cast(this.terrainMesh, [...pose(), ...solid]);
    for (const [mesh, instances] of batch) cast(mesh, instances);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    Object.assign(map, { x,y,z,sun,matrix,stamp:now,valid:true,changes:this.propChanges.size,modelCount:this.models.size });
  }

  makeMesh(vertices, material = 0, dynamic = false) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const entries = [["vertex", 3, 0], ["normal", 3, 12], ["uv", 2, 24], ["color", 3, 32]];
    for (const [name, size, offset] of entries) {
      const attribute = this.attrib[name];
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 44, offset);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    for (let j = 0; j < 5; j++) {
      const attribute = j === 4 ? this.attrib.tint : this.attrib.model + j;
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 80, j * 16);
      gl.vertexAttribDivisor(attribute, 1);
    }
    gl.bindVertexArray(null);
    const mesh = { vao, buffer, count: vertices.byteLength / 44, material };
    this.meshes.add(mesh);
    return mesh;
  }

  releaseMesh(mesh) {
    if (!mesh || this.contextLost) return;
    this.gl.deleteVertexArray(mesh.vao);
    this.gl.deleteBuffer(mesh.buffer);
    this.meshes.delete(mesh);
  }

  flatModel(id) {
    const model = this.models.get(id);
    if (!model) return null;
    if (model.flattened) return model.flattened;
    const parts = model.parts;
    const root = parts[0];
    if (parts.length === 1 && !root.x && !root.y && !root.z) {
      model.flattened = this.makeMesh(root.bytes, solidGear.has(id) ? 0 : rocks.has(id) ? 11 : 2);
      return model.flattened;
    }
    const offsets = [];
    const total = parts.reduce((sum, p) => sum + p.bytes.byteLength, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      const base = offsets[part.parent] ?? [0, 0, 0];
      const shift = [base[0] + part.x, base[1] + part.y, base[2] + part.z];
      offsets.push(shift);
      merged.set(part.bytes, offset);
      if (shift.some(Boolean)) {
        const data = new DataView(merged.buffer, offset, part.bytes.byteLength);
        for (let vertex = 0; vertex < data.byteLength; vertex += 44) {
          for (let axis = 0; axis < 3; axis++) {
            const cursor = vertex + axis * 4;
            data.setFloat32(cursor, data.getFloat32(cursor, true) + shift[axis], true);
          }
        }
      }
      offset += part.bytes.byteLength;
    }
    model.flattened = this.makeMesh(merged, solidGear.has(id) ? 0 : rocks.has(id) ? 11 : 2);
    return model.flattened;
  }

  partMesh(part) {
    if (!part?.bytes.length) return null;
    part.mesh ||= this.makeMesh(part.bytes, 2);
    return part.mesh;
  }

  rig(batch, id, start, color, move, equip) {
    const model = this.models.get(id);
    if (!model) return false;
    const joints = [];
    for (const part of model.parts) {
      const root = joints[part.parent] ?? start;
      const local = move(part);
      const matrix = multiply(root, local ?? pose(part.x, part.y, part.z));
      joints.push(matrix);
      this.queue(batch, this.partMesh(part), matrix, color);
      equip?.(part, matrix);
    }
    return true;
  }

  queue(batch, mesh, matrix, color = solid) {
    if (!mesh || !mesh.count) return;
    let instances = batch.get(mesh);
    if (!instances) {
      instances = [];
      batch.set(mesh, instances);
    }
    instances.push(...matrix, ...color);
  }

  draw(mesh, instances, material = mesh.material) {
    const gl = this.gl;
    gl.uniform1i(this.sceneU.material, material);
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(instances), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, instances.length / 20);
  }

  drawBatch(batch, material) {
    for (const [mesh, instances] of batch) this.draw(mesh, instances, material);
  }

  setWorld(world) {
    const info = world?.terrain;
    const size = info?.size;
    if (!Number.isInteger(size) || size < 2 || size > 256 || info.heights?.length !== size * size
      || !Number.isFinite(info.originX) || !Number.isFinite(info.originZ) || !(info.step > 0)) {
      throw new Error("The host sent an unsupported arena map.");
    }
    const previousArena = this.world?.arena;
    this.world = world;
    this.props = [];
    this.propGrid.clear();
    this.propChanges.clear();
    this.placementAt = null;
    for (const [id, row] of (world.props ?? []).entries()) {
      if (!row) continue;
      const key = propCell(Math.floor(row[1] / PROP_CELL), Math.floor(row[3] / PROP_CELL));
      if (!this.propGrid.has(key)) this.propGrid.set(key, []);
      this.propGrid.get(key).push([id, row]);
    }
    this.frame = null;
    this.lastCamera = null;
    if (!this.contextLost) {
      if (world.arena !== previousArena) this.requestAssets(world.arena);
      this.uploadTerrain();
    }
  }

  uploadTerrain() {
    this.shadowMap.valid = false;
    this.releaseMesh(this.terrainMesh);
    this.releaseMesh(this.waterMesh);
    this.releaseMesh(this.floodMesh);
    const info = this.world.terrain;
    this.terrainMesh = this.makeMesh(buildTerrain(info, this.world.arena), 1);
    const water = buildWater(info, info.waters);
    const flood = buildWater(info, info.floodWaters);
    this.waterMesh = water?.length ? this.makeMesh(water, 3) : null;
    this.floodMesh = flood?.length ? this.makeMesh(flood, 3) : null;
    for (const mesh of this.stormMeshes) this.releaseMesh(mesh);
    this.stormMeshes = [null, null];
    this.stormKeys = ["", ""];
  }

  setFrame(frame) {
    if (frame?.round !== this.world?.round || !frame?.camera) return;
    if (frame.props) this.props = frame.props;
    this.propChanges = new Map(frame.propChanges ?? []);
    if (this.frame?.hud?.buildId && (frame.fortGuide?.placed > this.frame.fortGuide?.placed ||
      frame.fortGuide?.copies < this.frame.fortGuide?.copies ||
      (frame.workSound?.kind === "build" && frame.workSound.volume >= 0.99 && frame.workSound.at !== this.frame.workSound?.at))) {
      this.placementAt = frame.clock;
    }
    this.lastCamera = this.frame?.mode === frame.mode ? this.currentCamera ?? this.frame?.camera : null;
    this.frame = frame;
    this.frameAt = performance.now();
  }

  setLook(yaw, pitch) {
    this.look = { yaw, pitch };
  }

  clearLook() {
    this.look = null;
  }

  *propsNear(camera) {
    if (!this.propGrid.size && !this.propChanges.size) {
      yield* this.props;
      return;
    }
    const lowX = Math.floor((camera.x - PROP_RANGE) / PROP_CELL);
    const highX = Math.floor((camera.x + PROP_RANGE) / PROP_CELL);
    const lowZ = Math.floor((camera.z - PROP_RANGE) / PROP_CELL);
    const highZ = Math.floor((camera.z + PROP_RANGE) / PROP_CELL);
    for (let z = lowZ; z <= highZ; z++) {
      for (let x = lowX; x <= highX; x++) {
        for (const [id, row] of this.propGrid.get(propCell(x, z)) ?? []) {
          if (!this.propChanges.has(id)) yield row;
        }
      }
    }
    for (const row of this.propChanges.values()) if (row) yield row;
  }

  resize(now) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return false;
    if (this.lastDraw && now - this.lastDraw < 160) {
      this.avgDraw = mix(this.avgDraw, now - this.lastDraw, 0.05);
      if (this.avgDraw > 31) this.res = Math.max(0.72, this.res - 0.003);
      if (this.avgDraw < 19) this.res = Math.min(1, this.res + 0.001);
    }
    this.lastDraw = now;
    const density = Math.min(this.quality.density, window.devicePixelRatio || 1, this.quality.width / Math.max(width, height));
    const realWidth = Math.max(2, Math.round(width * density * this.res / 8) * 8);
    const realHeight = Math.max(2, Math.round(height * density * this.res / 8) * 8);
    if (this.canvas.width !== realWidth) this.canvas.width = realWidth;
    if (this.canvas.height !== realHeight) this.canvas.height = realHeight;
    this.gl.viewport(0, 0, realWidth, realHeight);
    return true;
  }

  setQuality(name) {
    this.quality = Object.hasOwn(qualities, name) ? qualities[name] : qualities.balanced;
    if (!this.contextLost) {
      this.allocateShadows();
      for (const [id, {unit, texture}] of this.textures) {
        if (id === "sky" || id === "relief") continue;
        this.gl.activeTexture(this.gl.TEXTURE0 + unit);
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
        this.filterTexture();
      }
    }
    this.res = 1;
  }

  cameraAt(now) {
    const incoming = this.frame.camera;
    const previous = this.lastCamera;
    const distance = previous ? Math.hypot(previous.x - incoming.x, previous.y - incoming.y, previous.z - incoming.z) : Infinity;
    const alpha = distance < 9 ? clamp((now - this.frameAt) / (this.legacyModels ? 86 : 38)) : 1;
    const control = this.frame.mode == null || this.frame.mode === "match" ? this.look : null;
    const camera = {
      x: previous ? mix(previous.x, incoming.x, alpha) : incoming.x,
      y: previous ? mix(previous.y, incoming.y, alpha) : incoming.y,
      z: previous ? mix(previous.z, incoming.z, alpha) : incoming.z,
      yaw: control?.yaw ?? incoming.yaw, pitch: control?.pitch ?? incoming.pitch,
    };
    const hud = this.frame.hud;
    const injury = clamp((hud?.impact || 0)/.43) * (hud?.impactStrength ?? .6);
    if (injury && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const kick = Math.sin(injury*5.9)*injury;
      camera.pitch += kick*.038;
      camera.yaw += Math.sin((hud.impactAngle || 0)-camera.yaw)*kick*.032;
    }
    this.currentCamera = camera;
    const yawSin = Math.sin(camera.yaw);
    const yawCos = Math.cos(camera.yaw);
    const pitchSin = Math.sin(camera.pitch);
    const pitchCos = Math.cos(camera.pitch);
    camera.forward = [yawSin * pitchCos, pitchSin, yawCos * pitchCos];
    camera.right = [yawCos, 0, -yawSin];
    camera.up = [-yawSin * pitchSin, pitchCos, -yawCos * pitchSin];
    camera.yawSin = yawSin;
    camera.yawCos = yawCos;
    return camera;
  }

  visible(camera, x, z, distance, aspect, allowance) {
    const dx = x - camera.x;
    const dz = z - camera.z;
    const ahead = dx * camera.yawSin + dz * camera.yawCos;
    return dx * dx + dz * dz < distance * distance && ahead > -allowance
      && Math.abs(dx * camera.yawCos - dz * camera.yawSin) < Math.max(0, ahead) * aspect + allowance * 2 + 2;
  }

  shadeScene(camera, conditions, projection, clock, fire) {
    const gl = this.gl;
    const u = this.sceneU;
    gl.useProgram(this.scene);
    gl.uniform3f(u.eye, camera.x, camera.y, camera.z);
    gl.uniform3fv(u.rightSide, camera.right);
    gl.uniform3fv(u.upSide, camera.up);
    gl.uniform3fv(u.forwardSide, camera.forward);
    gl.uniform2fv(u.projection, projection);
    gl.uniform1i(u.viewModel, 0);
    gl.uniform1i(u.paint, 0);
    gl.uniform1i(u.ground, 1);
    gl.uniform1i(u.soil, 2);
    gl.uniform1i(u.pavers, 3);
    gl.uniform1i(u.relief, 5);
    gl.uniform1i(u.shadows, 6);
    gl.uniform1i(u.biome, this.world.arena ?? 0);
    gl.uniform1i(u.detail, this.quality === qualities.performance ? 0 : this.quality === qualities.balanced ? 1 : 2);
    gl.uniform1f(u.rain, conditions.rain);
    gl.uniform1f(u.shadowTexel, this.shadowMap.valid ? 1 / this.shadowMap.size : 0);
    if (this.shadowMap.valid) gl.uniformMatrix4fv(u.lightSpace, false, this.shadowMap.matrix);
    gl.uniform3fv(u.fog, conditions.fog);
    gl.uniform3fv(u.sun, conditions.sun);
    gl.uniform3fv(u.waterColor, conditions.wet);
    gl.uniform2fv(u.fogRange, conditions.range);
    gl.uniform4fv(u.nearestFire, fire);
    gl.uniform1f(u.light, conditions.day);
    gl.uniform1f(u.clock, clock);
  }

  drawSky(camera, conditions, projection, clock) {
    const gl = this.gl;
    const u = this.skyU;
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.backdrop);
    gl.bindVertexArray(this.blankVAO);
    gl.uniform1i(u.sky, 4);
    gl.uniform1i(u.relief, 5);
    gl.uniform1i(u.biome, this.world.arena ?? 0);
    gl.uniform1f(u.clock, clock);
    gl.uniform1i(u.painted, this.painted);
    gl.uniform3fv(u.rightSide, camera.right);
    gl.uniform3fv(u.upSide, camera.up);
    gl.uniform3fv(u.forwardSide, camera.forward);
    gl.uniform2fv(u.projection, projection);
    gl.uniform3fv(u.fog, conditions.fog);
    gl.uniform3fv(u.sun, conditions.sun);
    gl.uniform3fv(u.skyTint, conditions.tint);
    gl.uniform1f(u.light, conditions.day);
    gl.uniform1f(u.rain, conditions.rain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  groundHeight(x, z) {
    const { originX, originZ, step, size, heights } = this.world.terrain;
    const ix = clamp((x - originX) / step, 0, size - 1.001);
    const iz = clamp((z - originZ) / step, 0, size - 1.001);
    const a = Math.floor(ix);
    const b = Math.floor(iz);
    const i = b * size + a;
    return mix(mix(heights[i], heights[i + 1], ix - a), mix(heights[i + size], heights[i + size + 1], ix - a), iz - b);
  }

  stormMesh(index, x, z, radius) {
    const key = [x, z, radius].map(n => Math.round(n * 3)).join();
    if (this.stormKeys[index] === key) return this.stormMeshes[index];
    this.releaseMesh(this.stormMeshes[index]);
    this.stormKeys[index] = key;
    const vertices = [];
    const heights = index ? [0.03, 0.21, 1.49] : [0.04, 0.44, 5.8, 21, 37];
    const opacity = index ? [0.02, 0.39, 0] : [0.18, 0.57, 0.26, 0.14, 0];
    const shells = [0.03, 0.13, 0.6, 1.78, 4];
    const colors = [[0.35, 0.38, 0.62], [0.68, 0.75, 1], [0.40, 0.45, 0.72], [0.36, 0.39, 0.64], [0.43, 0.46, 0.67]];
    const segments = 96;
    for (let j = 0; j < segments; j++) {
      const a = j * TAU / segments;
      const b = (j + 1) * TAU / segments;
      for (let row = 0; row < heights.length - 1; row++) {
        for (const [angle, i] of [[a, row], [b, row], [b, row + 1], [a, row], [b, row + 1], [a, row + 1]]) {
          const rim = radius + shells[i];
          const xx = x + rim * Math.sin(angle);
          const zz = z + rim * Math.cos(angle);
          const h = this.groundHeight(xx, zz) + heights[i];
          appendVertex(vertices, [xx, h, zz], [0, 1, 0], [opacity[i], 0], colors[i]);
        }
      }
    }
    const mesh = this.makeMesh(new Float32Array(vertices), 5, true);
    this.stormMeshes[index] = mesh;
    return mesh;
  }

  trim(batch, name, matrix, tint) {
    // This mesh owns the current GL context's trim cache, including after context restore.
    const cache = this.timbers.trim ??= new Map();
    const animated = name === "banner" || name === "sail";
    const arena = animated || name === "arch" || name === "battlement" || name === "casement" || name === "parapet" ? this.world.arena : 0;
    const key = name + arena;
    let mesh = cache.get(key);
    if (!mesh) {
      mesh = this.makeMesh(landmarkTrim(name, arena), animated ? 8 : 0);
      cache.set(key, mesh);
    }
    this.queue(batch, mesh, matrix, tint);
  }

  architecture(batch, p, highlight) {
    const [id, x, y, z, , yaw, w, h, d] = p;
    const arena = this.world.arena;
    const wood = woodTints[arena] ?? woodTints[0], stone = rockTints[arena] ?? rockTints[0];
    const dark = [0.28, 0.19, 0.135, 1], metal = [0.28, 0.32, 0.33, 1], brass = [0.77, 0.54, 0.25, 1];
    if (id === "wild_planks" || id === "wild_masonry") {
      const blocks = id === "wild_masonry";
      this.queue(batch, blocks ? this.masonry : this.timbers, pose(x, y, z, yaw, 0, w, h, d), blocks ? stone : wood);
      const near = this.currentCamera && (x-this.currentCamera.x)**2 + (z-this.currentCamera.z)**2 <
        (this.quality.detail * this.res)**2;
      // Match the modular pieces, including the shared layouts on hosted maps.
      // Only the trim depends on viewing distance, never the base geometry.
      if (h > 2.45 && w > 2.95 && w < 3.3 && d < .5) {
        const origin = pose(x,y,z,yaw);
        if (near) this.trim(batch, blocks ? "battlement" : "gable", origin);
        for (const s of [-1,1]) this.trim(batch, "banner",
          multiply(origin, pose(0,h-.415,s*(d/2+.126),s===1 ? 0 : Math.PI,0,.91,1.8,1)));
      } else if (w > 2.59 && w < 2.69 && d < .45 && h >= .56 && h < .61) {
        if (near) this.trim(batch, blocks ? "arch" : "lintel", pose(x,y,z,yaw));
      } else if (!blocks && w > 5.4 && d < .24 && h < .25) {
        // Torn sails remain high above the wreck's stair and deck.
        this.trim(batch, "sail", pose(x,y+.035,z,yaw,0,w*.97,1.55,2.1));
        if (near) this.trim(batch, "rigging", pose(x,y,z,yaw));
      } else if (near && d > 2.55 && d < 2.65 && w < .45 && h > .6 && h < .66) {
        this.trim(batch, blocks ? "parapet" : "casement", pose(x,y,z,yaw+Math.PI/2));
      } else if (near && w > 1.9 && w < 2.03 && d <= .6 && d > .4) {
        this.trim(batch, "tread", pose(x,y+h+.004,z,yaw,0,w,1,d), blocks ? stone : wood);
      } else if (h > 2.45 && Math.max(w, d) <= 3.5 && Math.min(w, d) < 1.2) {
        const trim = blocks ? stone.map((n, i) => i === 3 ? n : n * 0.76) : dark;
        for (const level of [0.09, h - 0.22]) {
          this.queue(batch, this.box, pose(x, y + level, z, yaw, 0, w + 0.054, 0.155, d + 0.054), trim);
        }
        this.queue(batch, this.box, pose(x, y + h - 0.32, z, yaw, 0, w + 0.021, 0.078, d + 0.021),
          dyes[arena] ?? brass);
        if (blocks && h > 3.8 && w > 1 && d > 1) {
          const origin = pose(x,y,z,yaw);
          this.trim(batch,"banner",multiply(origin,pose(0,h-.28,d/2+.103,0,0,.9,2.46,1)));
        }
      } else if (h < 0.41 && w > 3.5 && d > 2) {
        this.queue(batch, this.box, pose(x, y + h * 0.32, z, yaw, 0, w + 0.026, h * 0.4, d + 0.026),
          arena === 2 ? [0.82,0.87,0.89,1] : blocks ? metal : dark);
      }
      return;
    }
    const origin = pose(x, y, z, yaw);
    const part = (mesh, color, a, b, c, width, height, depth, angle = 0, tilt = 0) =>
      this.queue(batch, mesh, multiply(origin, pose(a, b, c, angle, tilt, width, height, depth)), highlight ?? color);
    const beam = (a, b, c, width, height, depth, color = dark) =>
      part(this.box, color, a, b, c, width, height, depth);
    if (id === "storage") {
      part(this.timbers, wood, 0, 0.045, 0, w - 0.08, h - 0.215, d - 0.08);
      for (const level of [0, h - 0.185]) beam(0, level, 0, w, 0.085, d);
      part(this.timbers, wood, 0, h - 0.10, 0, w, 0.089, d);
      for (const s of [-1, 1]) {
        beam(s * w * 0.319, 0, 0, 0.095, h, d + 0.012, metal);
        for (const face of [-1, 1]) {
          beam(s * (w / 2 - 0.064), 0, face * (d / 2 - 0.059), 0.128, h - 0.18, 0.118);
          beam(s * w * 0.319, h - 0.16, face * d / 2, 0.051, 0.043, 0.024, brass);
        }
        beam(0, h - 0.283, s * d / 2, 0.198, 0.21, 0.045, brass);
        beam(0, h - 0.24, s * (d / 2 + 0.023), 0.068, 0.073, 0.018, metal);
      }
    } else if (id === "wild_beacon") {
      this.trim(batch, "hearth", pose(x,y,z,yaw,0,w,h,d));
    } else if (id === "pillar" || id === "wild_pile") {
      part(this.timbers, wood, 0, 0, 0, w * 0.94, h, d * 0.94);
      for (const r of [0.1, 0.86]) beam(0, r * h, 0, w, Math.min(h * 0.08, 0.12), d, metal);
    } else if (id === "foundation") {
      part(this.masonry, stone, 0, 0, 0, w, h - 0.08, d);
      part(this.timbers, wood, 0, h - 0.08, 0, w, 0.08, d);
    } else if (id === "roof") {
      const rise = h - 0.1;
      for (const s of [-1, 1]) {
        part(this.timbers, arena === 2 ? [0.79,0.85,0.89,1] : [0.53,0.25,0.16,1],
          s * w * 0.25, rise * 0.5, 0, s * Math.PI / 2, Math.atan2(rise, w / 2),
          d, 0.1, Math.hypot(w / 2, rise));
        beam(s * (w / 2 - 0.045), 0, 0, 0.10, 0.11, d);
      }
      beam(0, h - 0.13, 0, 0.15, 0.13, d);
    } else if (id === "ladder") {
      for (const s of [-1, 1]) beam(s * (w / 2 - 0.05), 0, 0, 0.1, h, d * 0.71);
      for (let i = 0; i < 7; i++) beam(0, (i + 0.5) * h / 7, 0.03, w - 0.04, 0.075, 0.12, wood);
    } else if (id === "bridge" || id === "platform" || id === "balcony") {
      part(this.timbers, wood, 0, 0.03, 0, w, h - 0.03, d);
      for (const s of [-1, 1]) {
        beam(s * (w / 2 - 0.07), 0, 0, 0.14, h + 0.01, d, id === "bridge" ? brass : id === "platform" ? metal : dark);
      }
      if (id === "balcony") beam(0, 0, d / 2 - 0.05, w, h + 0.01, 0.1, brass);
    } else if (id === "window_wall") {
      part(this.timbers, wood, 0, 0, 0, w, 0.95, d);
      part(this.timbers, wood, 0, 1.7, 0, w, h - 1.7, d);
      for (const s of [-1, 1]) {
        part(this.timbers, wood, s * w * 0.375, 0.95, 0, w / 4, 0.75, d);
        beam(s * (w / 4 + 0.04), 0.86, 0, 0.08, 0.94, d + 0.036);
      }
      for (const level of [0.87, 1.7]) beam(0, level, 0, w * 0.59, 0.08, d + 0.072);
    } else if (id === "screen") {
      for (const s of [-1, 1]) beam(s * (w / 2 - 0.04), 0, 0, 0.08, h, d);
      for (let i = 0; i < 6; i++) beam((i - 2.5) * w / 6, 0, 0, w / 6, h, d / 2,
        i % 2 ? [0.27, 0.34, 0.19, 1] : [0.31, 0.39, 0.22, 1]);
      for (const r of [0.12, 0.88]) beam(0, h * r, 0, w, 0.04, d * 0.75, brass);
    } else {
      const gate = id === "reinforced_gate", half = id === "half_wall";
      for (const s of [-1, 1]) beam(s * (w / 2 - 0.07), 0, 0, 0.14, h, d + 0.02);
      if (gate && p[13]) return;
      part(this.timbers, wood, 0, 0, 0, w - 0.21, h, d * 0.84);
      for (const r of [0.085, 0.85]) beam(0, h * r, 0, w, 0.12, d, half ? dark : metal);
      if (gate) {
        beam(0, 0, 0, 0.094, h, d, metal);
        for (const s of [-1, 1]) beam(s * 0.14, h * 0.45, 0, 0.057, 0.19, d + 0.048, brass);
      } else if (!half) {
        for (const s of [-1, 1]) beam(s * w / 4, 0, 0, 0.13, h, d + 0.01, metal);
      }
    }
  }

  prop(batch, p, elapsed, lowDetail = false, highlight = null) {
    const [id, x, y, z, size, yaw, w, h, d, kind, lit, felledAge, fallYaw, open, damagedMesh, shelterFrame] = p;
    const oldTree = felledAge != null && felledAge >= 0;
    let matrix = pose(x, y, z, yaw, 0, size);
    if (!oldTree && this.frame?.marks?.length && !lowDetail && !highlight &&
        Math.hypot(x-this.frame.camera.x,z-this.frame.camera.z)<12) {
      const mark=this.frame.marks.find(m=>m.cx===x && m.cz===z && m.wood);
      if (mark) {
        const age=this.frame.simTime+elapsed-mark.born;
        const lean=mark.wear**4*.086+Math.sin(age*27)*Math.max(0,1-age*2.2)*.042;
        matrix[4]+=Math.sin(mark.angle)*lean;
        matrix[6]+=Math.cos(mark.angle)*lean;
      }
    }
    if (kind==="structure" && !lowDetail && !open && (p[17]<.99 || p[18])) {
      const base=pose(x,y,z,yaw);
      if (p[18]) this.queue(batch,this.box,multiply(base,pose(0,h*.65,0,0,0,w+.03,.12,d+.04)),[.34,.39,.41,1]);
      for(let j=0;j<Math.floor((1-p[17])*8);j++){
        const scar=pose(Math.sin(j*23)*w*.3,h*(.23+j*.07),0,0,0,w*.18,.045,d+.05);
        scar[1]=(j%2?-1:1)*.12;
        this.queue(batch,this.box,multiply(base,scar),[.12,.07,.032,1]);
      }
    }
    if (shelterFrame) {
      const timber = [0.40, 0.29, 0.17, 1], sapling = [0.57, 0.43, 0.26, 1], cord = [0.75, 0.62, 0.38, 1];
      for (const side of [-1, 1]) {
        const end = side * w * 0.34;
        this.queue(batch, this.trunk, multiply(matrix, pose(end, 0, 0, 0, 0, 0.09, 1.68, 0.09)), timber);
        this.queue(batch, this.trunk, multiply(matrix, pose(end, 0, 0.96, 0, -0.54, 0.075, 1.88, 0.075)), sapling);
        this.queue(batch, this.box, multiply(matrix, pose(end, 1.54, 0, 0, 0, 0.14, 0.08, 0.16)), cord);
      }
      this.queue(batch, this.box, multiply(matrix, pose(0, 1.57, 0, 0, 0, w * 0.76, 0.08, 0.09)), timber);
    }
    if (kind === "remnant") {
      if (id === "cache") {
        // Leave the lid propped against the far side, exposing the empty interior.
        const board = (ox, oy, oz, width, height, depth, color, tilt = 0) =>
          this.queue(batch, this.box, multiply(matrix, pose(ox, oy, oz, 0, tilt, width, height, depth)), color);
        const timber = [0.41, 0.29, 0.17, 1];
        board(0, 0.03, 0, w, 0.10, d, [0.20, 0.16, 0.11, 1]);
        for (const side of [-1, 1]) {
          board(0, 0, side * d * 0.47, w, h * 0.62, 0.06, timber);
          board(side * w * 0.47, 0, 0, 0.07, h * 0.62, d, timber);
        }
        board(0, h * 0.58, -d * 0.46, w, 0.09, d, timber, -1.08);
        return;
      }
      matrix = pose(x, y, z, yaw, 0, size * 1.22, size * 0.23, size * 1.16);
    }
    if (oldTree) {
      const age = felledAge + elapsed;
      if (age > 1.65) return;
      const tilt = Math.PI * 0.4833 * clamp(age / 1.18) ** 2;
      const root = pose(x, y - Math.max(0, age - 1.24) * 2.3, z, fallYaw, tilt);
      matrix = multiply(root, pose(0, 0, 0, yaw - fallYaw, 0, size));
    } else if (kind === "pickup") {
      if (id === "crossbow") {
        this.drawCrossbow(batch, pose(x, y + 0.13, z, yaw, -0.07, size), 0, false);
        return;
      }
      if (id === "bolts" && !this.models.has(id)) {
        for (let i = 0; i < 3; i++) {
          this.queue(batch, this.bolt, pose(x + i * 0.045, y + 0.15 + i * 0.015, z, yaw + i * 0.075, 0, size));
        }
        return;
      }
      if (shields.has(id)) matrix = pose(x, y + 0.115, z, yaw, -Math.PI / 2, size);
      else if (longGear.has(id)) matrix = pose(x, y + (id === "spear" ? 0.074 : 0.13), z, yaw, 1.50, size);
      const gear = this.gearMesh(id);
      if (gear) {
        if (gear === this.bolt) matrix = pose(x, y + 0.13, z, yaw, 0, size);
        this.queue(batch, gear, matrix);
        return;
      }
    }

    if (id === "cornucopia") {
      this.trim(batch, "crest", matrix);
      for (const side of [-1,1]) this.trim(batch, "banner",
        multiply(matrix, pose(5.57*side,5.25,.52,0,0,1.57,3.51,1)));
      const camera = this.currentCamera;
      if (camera && (x-camera.x)**2+(z-camera.z)**2 < 44**2) this.trim(batch, "plaza", matrix, [.84,.83,.8,1]);
    }
    if (id === "wild_palm" || id === "wild_cypress") {
      const key = id + (lowDetail ? "_far" : "");
      if (!this.botany.has(key)) this.botany.set(key, this.makeMesh(wetlandTree(id === "wild_palm", lowDetail), 8));
      this.queue(batch, this.botany.get(key), matrix);
      return;
    }
    if (id.startsWith("wild_") || (kind === "structure" && extraStructures.has(id))) {
      this.architecture(batch, p, highlight);
      return;
    }
    if ((!damagedMesh || damagedMesh === id) && kind !== "remnant" && (id === "rock" || id === "boulder" || id === "mesa_rock" || id === "snow_boulder")) {
      const index = Math.abs(Math.floor(x*7.13 + z*5.91)) % 5;
      if (!this.outcrops.has(index)) this.outcrops.set(index,this.makeMesh(outcropVertices(index),13));
      const stone = [[0.53,0.54,0.51,1], [0.82,0.47,0.31,1], [0.59,0.68,0.77,1],
        [0.43,0.49,0.44,1], [0.64,0.58,0.50,1]][this.world.arena] ?? rockTints[0];
      this.queue(batch,this.outcrops.get(index),pose(x,y,z,yaw,0,w,h,d),stone);
      return;
    }
    const model = damagedMesh || id;
    if (open && id === "gate" && this.rig(batch, model, matrix, highlight ?? solid,
      part => part.name === "leaf" ? pose(part.x, part.y, part.z, Math.PI / 2) : null)) return;
    const mesh = lowDetail ? null : this.flatModel(model) ?? this.flatModel(id);
    if (trees.has(id)) {
      const art = mesh && (this.models.get(model) ?? this.models.get(id));
      const key = id + (lowDetail ? "_far" : art ? "_tips" : "_full");
      if (!this.botany.has(key)) this.botany.set(key, this.makeMesh(woodlandTree(id, lowDetail, art), 8));
      const tint = crownTint[Math.abs(Math.floor(x * 5 + z * 3)) % crownTint.length];
      if (mesh) this.queue(batch, mesh, matrix, highlight ?? tint);
      this.queue(batch, this.botany.get(key), matrix, highlight ?? tint);
      return;
    }
    if (mesh) {
      this.queue(batch, mesh, matrix, highlight ?? solid);
      return;
    }

    const add = (mesh, ox, oy, oz, width, height, depth, color, angle = 0) => {
      const local = pose(ox / size, oy / size, oz / size, angle, 0, width / size, height / size, depth / size);
      this.queue(batch, mesh, multiply(matrix, local), highlight ?? color);
    };
    if (rocks.has(id)) {
      const color = this.world.arena === 1 ? [0.53, 0.35, 0.24, 1] : this.world.arena === 2 ? [0.60, 0.69, 0.73, 1] : [0.35, 0.39, 0.35, 1];
      add(this.rock, 0, 0, 0, w, h, d, color);
    } else if (kind === "vegetation") {
      const key = "plant_" + id + (lowDetail ? "_far" : "");
      if (!this.botany.has(key)) this.botany.set(key, this.makeMesh(harvestPlant(id, lowDetail), 8));
      add(this.botany.get(key), 0, 0, 0, w, h, d, solid);
    } else if (id === "cornucopia") {
      const bronze = [0.63, 0.42, 0.19, 1];
      for (let j = 0; j < 11; j++) {
        const a = (j - 5) * Math.PI / 11;
        const taper = 0.48 + 0.52 * Math.cos(a);
        add(this.box, -w * 0.47 * Math.sin(a), h * 0.78 * Math.cos(a) - 0.06,
          -d * 0.26, w * 0.15, h * 0.18, d * taper, bronze);
      }
    } else if (id === "gate" && open) {
      add(this.box, -w * 0.42, 0, 0, w * 0.10, h, d, [0.39, 0.26, 0.14, 1]);
      add(this.box, w * 0.42, 0, 0, w * 0.10, h, d, [0.39, 0.26, 0.14, 1]);
    } else if (kind === "structure" && id === "ramp") {
      const incline = pose(0, h * 0.5 / size, 0, 0, -Math.atan2(h, d),
        w / size, 0.12 / size, Math.hypot(d, h) / size);
      this.queue(batch, this.box, multiply(matrix, incline), highlight ?? [0.46, 0.34, 0.21, 1]);
    } else if (kind === "structure" && id === "wall") {
      for (let i = 0; i < 6; i++) {
        add(this.trunk, ((i + 0.5) / 6 - 0.5) * w, 0, 0, w * 0.18, h * (0.94 + (i % 2) * 0.06), d, [0.43, 0.30, 0.18, 1]);
      }
    } else {
      const color = kind === "pickup" ? [0.75, 0.60, 0.35, 1]
        : lit ? [0.44, 0.31, 0.20, 1] : id === "platform" ? [0.48, 0.43, 0.31, 1] : [0.44, 0.38, 0.28, 1];
      add(this.box, 0, 0, 0, w, h, d, color);
    }
  }

  actor(batch, a, clock, nearby) {
    const [x, y, z, yaw, alive, crouch, style, , fallYaw, anim, speed, weapon, shield, guard,
      guardBlend, reload, loaded, striking, recoil = 0, armor, draw = 0, arrow = false,
      windup = 0, heavy = false, evade = 0, stagger = 0, shieldKind = "shield", climb = 0] = a;
    const tint = costume[nativeCostume[style] ?? style] ?? solid;
    const gait = alive ? Math.sin(anim ?? clock * 5) * clamp((speed ?? 0) * 0.25) : 0;
    const duck = clamp(evade / 0.16), staggered = clamp(stagger * 4);
    const reach = Number.isFinite(climb) ? Math.sin(clamp(climb) * Math.PI) : 0;
    const ready = windup > 0 ? heavy ? 1 : 0.65 : 0;
    const matrix = alive ? pose(x, y - (crouch ? 0.20 : 0) - recoil * 0.1, z, yaw,
      -0.42 * recoil * Math.cos((a[28] ?? yaw)-yaw) - 0.21 * staggered + 0.29 * duck + 0.12 * reach, 1, (crouch ? 0.86 : 1) - duck * 0.14, 1)
      : pose(x, y + 0.18, z, fallYaw ?? yaw, -Math.PI / 2);
    if (alive && recoil) {
      const bend = Math.sin((a[28] ?? yaw)-yaw)*recoil*.34;
      matrix[4] += bend*Math.cos(yaw);
      matrix[6] -= bend*Math.sin(yaw);
      matrix[13] -= .08*recoil;
    }
    let bowJoints;
    if (alive && nearby && !reach) {
      const advance = shield ? clamp(Math.max(guard ? 0.85 : 0, guardBlend || 0)) : 0;
      if (shield) this.queue(batch, this.gearMesh(shields.has(shieldKind) ? shieldKind : "shield"), multiply(matrix,
        pose(-0.30 + advance * 0.09, 0.77 + advance * 0.42, 0.14 + advance * 0.42, -0.58 * (1 - advance), 0.05, 0.98)));
      if (weapon === "crossbow") {
        const movement = reloadMotion(reload || 0);
        this.drawCrossbow(batch, multiply(matrix, pose(-0.21, 1.14 - movement.lower * 0.27, 0.31,
          0.3 * movement.lower, 0.2 + movement.lower * 0.45)), reload || 0, loaded);
      } else if (bows.has(weapon)) {
        const release = clamp(1 - striking / 0.36);
        const pull = striking ? 1 - smooth(release * 5) : clamp(draw);
        const snap = Math.sin(Math.PI * smooth(release));
        const raise = Math.max(pull, guardBlend || 0, 1 - release);
        const torso = multiply(matrix,pose(0,0.93,0,0,crouch ? 0.24 : 0));
        const local = multiply(pose(0.18 - raise*0.045,0.31 + raise*0.18 + 0.025*gait,0.34 + raise*0.12,
          0.63 - raise*0.14,0.18*(1-raise) - 0.12*snap,-0.74,0.74,0.74), bank(-0.28 + raise * 0.24));
        const string = this.drawBow(batch,multiply(torso,local),pull,arrow && !striking,weapon);
        bowJoints = {};
        bowArm(bowJoints,1,transformedPoint(local,0,-0.018,0,1));
        bowArm(bowJoints,-1,transformedPoint(local,0.035 + snap * 0.12,bowNockY,
          string - (1 - smooth(release)) * bowPull * (1-pull),1));
      }
    }
    const armorMesh = this.flatModel(armor);
    const cuff = nearby ? this.flatModel(cuffFor[armor]) : null;
    const armed = weapon && !bows.has(weapon) && weapon !== "fists" && weapon !== "crossbow";
    const swing = Math.sin(clamp((striking || 0) / 0.48) * Math.PI);
    if (nearby && this.rig(batch, "contestant", matrix, tint, part => {
      if (!alive) return null;
      if (bowJoints?.[part.name]) return bowJoints[part.name];
      if (reach && (part.name === "upperarmL" || part.name === "upperarmR")) {
        return pose(part.x, part.y, part.z, 0, -0.65 - reach * 1.62);
      }
      if (part.name === "upperarmL" && (bows.has(weapon) || weapon === "crossbow" || weapon === "fangs")) {
        return pose(part.x, part.y, part.z, 0, -1.04);
      }
      if (part.name === "upperarmR" && (shield || armed || weapon === "crossbow" || bows.has(weapon))) {
        return pose(part.x, part.y, part.z, -0.42 * swing + 0.3 * ready,
          -0.58 - swing * 0.64 - (guard ? 0.31 : 0) - 1.38 * ready);
      }
      if (part.name === "forearmR" && armed) return pose(part.x, part.y, part.z, 0, -0.34);
      const move = part.name === "thighL" || part.name === "upperarmR" ? 0.4 * gait
        : part.name === "thighR" || part.name === "upperarmL" ? -0.4 * gait
        : crouch && part.name === "torso" ? 0.24 : 0;
      return move ? pose(part.x, part.y, part.z, 0, move) : null;
    }, (part, joint) => {
      if (part.name === "torso") this.queue(batch, armorMesh, joint);
      if (cuff && (part.name === "forearmR" || part.name === "forearmL")) {
        this.queue(batch, cuff, multiply(joint, span([0, 0, 0], [0, -0.225, 0.059])));
      }
      if (alive && armed && !reach && (part.name === "gripR" || (weapon === "fangs" && part.name === "gripL"))) {
        const pitch = weapon === "spear" ? 2.28 : 1.22;
        this.queue(batch, this.gearMesh(weapon), multiply(joint, weapon === "hatchet" ? multiply(pose(0,.07,0,0,pitch),pose(0,0,0,-Math.PI/2)) : pose(0,0,0,0,pitch)));
      }
    })) return;
    const mesh = this.flatModel("contestant");
    if (mesh) {
      this.queue(batch, mesh, matrix, tint);
      this.queue(batch, armorMesh, multiply(matrix, pose(0, 0.93, 0)));
      return;
    }
    const add = (mesh, x2, y2, z2, w, h, d, c, pitch = 0) => {
      this.queue(batch, mesh, multiply(matrix, pose(x2, y2, z2, 0, pitch, w, h, d)), c);
    };
    const cloth = [0.27 * tint[0], 0.34 * tint[1], 0.31 * tint[2], 1];
    add(this.box, 0, 0.80, 0, 0.46, 0.51, 0.27, cloth);
    add(this.rock, 0, 1.28, 0, 0.28, 0.29, 0.25, [0.55, 0.39, 0.29, 1]);
    for (const side of [-1, 1]) {
      add(this.box, side * 0.34, 0.76, 0, 0.15, 0.51, 0.16, cloth, gait * side * 0.34);
      add(this.box, side * 0.14, 0.03, 0, 0.19, 0.77, 0.21, [0.28, 0.25, 0.20, 1], -gait * side * 0.34);
    }
  }

  animal(batch, a, clock, nearby) {
    const [id, x, y, z, yaw, alive, anim] = a;
    const matrix = pose(x, y, z, yaw, alive ? 0 : -1.53);
    if (nearby && alive && this.rig(batch, id, matrix, solid, part => {
      if (!/leg|paw|wing/i.test(part.name)) return null;
      const phase = /r$/i.test(part.name) ? Math.PI : 0;
      return pose(part.x, part.y, part.z, 0, 0.28 * Math.sin((anim ?? clock * 2) + phase));
    })) return;
    const mesh = this.flatModel(id);
    if (mesh) {
      this.queue(batch, mesh, matrix);
      return;
    }
    const scale = id === "grazer" ? 1.1 : id === "wolf" ? 0.76 : 0.40;
    this.queue(batch, this.rock, multiply(matrix, pose(0, scale * 0.22, 0, 0, 0, scale * 0.48, scale * 0.44, scale * 0.88)),
      [0.42, 0.34, 0.26, 1]);
  }

  gearMesh(id) {
    if (wildGear.includes(id) && !this.gearFallback[id]) this.gearFallback[id] = this.makeMesh(relicVertices(id));
    return this.flatModel(id) ?? this.gearFallback[id];
  }

  bowGear(weapon) {
    let gear = this.archery.get(weapon);
    const storm = weapon === "stormcaller";
    if (!gear) {
      gear = {
        bow: this.makeMesh(arcVertices(weapon), 12),
        arrow: storm ? null : this.makeMesh(featheredArrow(weapon === "whisperstring"))
      };
      this.archery.set(weapon, gear);
    }
    return gear;
  }

  // The drawn mesh starts at the string and points along local +Z. The world
  // shot reports its tip. Keep the same mesh and change coordinate spaces
  // exactly once, using the real shot as the only trigger for a release.
  flyingArrow(batch, row, camera, elapsed) {
    const [,x,y,z,yaw,pitch,,owner,age,forest,reflected,hitAge] = row;
    const weapon = forest ? "whisperstring" : "bow";
    const mesh = this.bowGear(weapon).arrow;
    const lodged = hitAge != null;
    const distance = Math.hypot(x-camera.x,y-camera.y,z-camera.z);
    const mine = this.frame.mode === "match" && owner != null && owner === this.frame.player?.id;
    const flight = age == null ? 1 : Math.max(0,age + elapsed);
    const handoff = mine && !reflected && this.releasePose?.weapon === weapon && flight < 0.17;
    const swell = Math.min(5.4,1 + distance * (lodged ? 0.074 : 0.21));
    const tilt = lodged ? Math.sin(hitAge*92)*0.037*Math.exp(-hitAge*21) : 0;
    const target = multiply(pose(x,y,z,yaw,(pitch ?? Math.PI/2)-Math.PI/2+tilt,swell,swell,1),
      pose(0,0,lodged ? -0.686 : -0.738));
    let matrix = target;
    if (handoff) {
      // Use the current animated nock and the same camera basis as the
      // first-person pass. Keep the shaft legible as it clears the hand.
      const basis = [...camera.right,0,...camera.up,0,...camera.forward,0,camera.x,camera.y,camera.z,1];
      const source = multiply(basis,this.releasePose.matrix);
      const t = clamp((flight-0.036)/0.134);
      const move = smooth(t*t);
      const orient = smooth(t);
      matrix = source.map((v,i) => mix(v,target[i],i>=12 ? move : orient));
      // The tail follows the release hand for a moment, with the tip
      // converging first. The simulation's path and hit time never change.
      const swing = Math.sin(Math.PI*t);
      for (let i=0;i<3;i++) {
        const offset = (camera.right[i]*0.14 - camera.up[i]*0.085)*swing;
        matrix[12+i] += offset;
        matrix[8+i] -= offset/0.738;
      }
    }
    this.queue(batch,mesh,matrix,forest ? [1.16,1.39,1.34,1] : [1.35,1.23,1.12,1]);
  }

  drawBow(batch, matrix, draw, loaded, weapon, vibration = 0, seat = 1) {
    const gear = this.bowGear(weapon);
    const storm = weapon === "stormcaller";
    this.queue(batch, gear.bow, matrix, [1,1,1,draw]);
    const nock = bowAtRest - draw * bowPull + vibration;
    const thread = storm ? [0.85,1.25,1.60,1] : [0.96,0.86,0.65,1];
    for (const side of [-1,1]) {
      const [dy,dz] = arcOffset(side * bowTipY, draw);
      const line = span([0,bowNockY,nock], [0,side * bowTipY + dy - bowNockY,bowAtRest + dz - nock], 0.0048);
      this.queue(batch, this.box, multiply(matrix,line), thread);
    }
    if (loaded) {
      const offset = 1 - seat;
      const shaft = multiply(matrix,pose(0.22*offset,bowNockY-0.51*offset,nock+0.064*offset,
        Math.atan2(0.042,-nock)-0.22*offset,-0.48*offset));
      if (storm) {
        const pulse = [0.35+draw*0.50,0.45+draw*0.77,0.72+draw*1.1,1];
        this.queue(batch, this.rock, multiply(shaft,pose(0,-0.041,0.033,0,0,0.082)),pulse);
      } else {
        this.queue(batch,gear.arrow,shaft);
      }
    }
    return nock;
  }

  bowHands(batch, frame, clock, draw, bob, flinch) {
    const { player } = frame;
    const { weapon } = player;
    const ammo = weapon === "stormcaller" ? "stone" : "arrows";
    const loaded = frame.pack?.some(([id, , count]) => id === ammo && count > 0);
    const remaining = player.swing || 0;
    const now = frame.clock ?? clock;
    let state = this.bowMotion;
    if (state?.weapon !== weapon || state.owner !== player.id || now < state.time || now - state.time > 0.6) {
      state = this.bowMotion = { weapon, owner: player.id, time: now, start: now, draw, aim:0, released:0, remaining };
    }
    // A shot starts only when the game reports a swing. Releasing an empty
    // draw, cancelling or opening a menu must not generate a false shot.
    if (remaining > state.remaining) state.released = Math.max(state.draw, 0.24);
    const dt = now - state.time;
    state.time = now;
    state.remaining = remaining;
    state.draw = draw;
    state.aim = mix(state.aim, Number(!!player.aim), 1 - Math.exp(-dt * 17));
    const age = 0.36 - clamp(remaining - (clock - now), 0, 0.36);
    const release = smooth(age / 0.062);
    const recover = 1 - smooth((age - 0.07) / 0.26);
    const snap = release * recover * state.released;
    const pull = Math.max(draw,state.released * (1 - release));
    const vibration = snap * 0.038 * Math.sin(108 * (age - 0.05)) * Math.exp(-13 * Math.max(0,age - 0.05));
    const seat = smooth((age - 0.19) / 0.17);
    const lift = Math.max(smooth(pull / 0.85), state.aim * 0.44, snap, smooth(state.released/0.85)*recover);
    const equip = 1 - smooth((clock - state.start) / 0.19);
    const breath = Math.sin(clock * 2.8) * (0.005 - 0.003 * lift);
    const grip = pose(-0.154 + 0.122*lift + 0.004*Math.sin(clock * 2.2),
      -0.226 + 0.083*lift + breath + bob*(1 - 0.62*lift) - 0.45*equip - 0.12*flinch,
      0.54 + 0.094*pull + 0.028*snap,
      -1.04 + 0.69*lift, 0.04 - 0.13*lift - 0.10*snap + 0.27*equip, 0.74);
    const bow = multiply(grip,bank(0.37 - 0.06*lift + 0.06*snap));
    const nock = this.drawBow(batch,bow,pull,loaded && seat > 0,weapon,vibration,seat);
    if (weapon !== "stormcaller" && age < 0.18 && remaining > 0) {
      this.releasePose = { weapon, matrix: multiply(bow,pose(0,bowNockY,nock,Math.atan2(0.042,-nock))) };
    }
    this.forearm(batch, [-0.34,-0.48,0.10], transformedPoint(bow,-0.012,-0.018,0,1), true, player.armor);
    // The draw hand follows the string until release, continues past it,
    // then dips below the camera to bring the next arrow into view.
    const follow = 1 - smooth((age - 0.10) / 0.12);
    const out = (1 - follow) * (1 - seat);
    const hand = transformedPoint(bow,0.046 + 0.125*snap + 0.22*out,
      bowNockY - 0.037 - 0.51*out, nock - follow * release * state.released * bowPull + 0.064*out,1);
    this.forearm(batch, [0.325,-0.40,0.05], hand, false, player.armor);
  }

  drawCrossbow(batch, matrix, reload, loaded) {
    const cock = loaded ? 1 : reloadMotion(reload).cock;
    const limbPose = Math.round(cock * 2) / 2;
    const native = this.flatModel(limbPose === 1 ? "crossbow_cocked" : limbPose === 0.5 ? "crossbow_half" : "crossbow");
    this.queue(batch, native ?? this.crossbow, native ? multiply(matrix, pose(0, 0, 0, 0, Math.PI / 2)) : matrix);
    const center = native ? 0.425 - 0.34 * cock : mix(0.27, -0.12, cock);
    const tipX = native ? 0.382 - 0.025 * limbPose : 0.333;
    const tipZ = native ? 0.421 - 0.063 * limbPose : 0.27;
    const stringY = native ? 0.084 : 0.026;
    for (const side of [-1, 1]) {
      const dx = side * tipX;
      const dz = tipZ - center;
      this.queue(batch, this.box, multiply(matrix,
        pose(dx / 2, stringY - 0.004, center + dz / 2, Math.atan2(dx, dz), 0, 0.008, 0.008, Math.hypot(dx, dz))),
      [0.66, 0.58, 0.42, 1]);
    }
    if (loaded || reload >= 0.79) this.crossbowBolt(batch, matrix, 0, 0.087, 0.208, 0);
  }

  crossbowBolt(batch, matrix, x, y, z, yaw) {
    const native = this.flatModel("bolt");
    const local = native ? pose(x, y, z, yaw, Math.PI / 2) : pose(x, y - 0.04, z + 0.212, yaw);
    this.queue(batch, native ?? this.bolt, multiply(matrix, local));
  }

  forearm(batch, shoulder, hand, left, armor) {
    const suffix = left ? "L" : "R";
    const parts = this.models.get("arms")?.parts;
    const sleeve = parts?.find(part => part.name === "forearm" + suffix);
    const glove = parts?.find(part => part.name === "hand" + suffix);
    const reach = hand.map((n, i) => n - shoulder[i]);
    if (sleeve && glove) {
      const rest = [glove.x, glove.y, glove.z];
      const size = 0.77;
      const turn = align(rest, reach);
      const grip = transformedPoint(turn, glove.x, glove.y + 0.026, glove.z + 0.066);
      const elbow = hand.map((n, i) => n - grip[i] * size);
      const matrix = multiply(pose(...elbow), multiply(turn, pose(0, 0, 0, 0, 0, size)));
      const upper = elbow.map((n, i) => n - shoulder[i]);
      this.queue(batch, this.trunk, span(shoulder, upper, 0.15), [0.30, 0.35, 0.28, 1]);
      this.queue(batch, this.partMesh(sleeve), matrix);
      this.queue(batch, this.partMesh(glove), multiply(matrix, pose(...rest)));
      this.queue(batch, this.flatModel(cuffFor[armor]), multiply(matrix, span([0, 0, 0], rest, 1.32)));
      return;
    }
    this.queue(batch, this.trunk, span(shoulder, reach, 0.14), [0.30, 0.35, 0.28, 1]);
    this.queue(batch, this.rock, pose(hand[0], hand[1] - 0.042, hand[2], 0, 0.18, 0.105, 0.12, 0.098),
      [0.53, 0.40, 0.30, 1]);
  }

  crossbowHands(batch, frame, clock, bob) {
    const { player } = frame;
    const reload = player.reload ? clamp(player.reload + (clock - frame.clock) / (player.reloadSeconds || 4)) : 0;
    const motion = reloadMotion(reload);
    const aim = player.aim ? 1 - motion.lower : 0;
    const recoil = Math.sin(clamp((player.swing || 0) / 0.36) * Math.PI);
    const matrix = pose(0.16 - 0.14 * aim + motion.lower * 0.10,
      -0.24 + bob + 0.15 * aim - 0.22 * motion.lower,
      0.58 - 0.09 * motion.lower - 0.075 * recoil, 0.07 + 0.20 * motion.lower, motion.lower * 0.32 - recoil * 0.12, 0.77);
    const right = transformedPoint(matrix, 0, -0.096, -0.062, 1);
    this.forearm(batch, [0.27, -0.46, 0.08], right, false, player.armor);

    const grip = [-0.072, -0.035, 0.333];
    let left = transformedPoint(matrix, ...grip, 1);
    if (reload > 0) {
      const fingertips = [-0.025, 0.084, mix(0.425, 0.085, motion.cock)];
      const start = smooth(reload / 0.22);
      const withdraw = smooth((reload - 0.79) / 0.21);
      const motionWeight = start * (1 - withdraw);
      if (reload >= 0.54 && reload < 0.79) {
        const boltX = mix(-0.205, 0, motion.seat);
        const boltY = mix(-0.043, 0.087, motion.seat);
        const boltZ = mix(0.015, 0.208, motion.seat);
        const grabbing = pose(boltX, boltY, boltZ, (1 - motion.seat) * -0.63);
        this.crossbowBolt(batch, matrix, boltX, boltY, boltZ, (1 - motion.seat) * -0.63);
        left = transformedPoint(multiply(matrix, grabbing), -0.016, -0.04, -0.078, 1);
      } else {
        left = transformedPoint(matrix, ...grip.map((n, i) => mix(n, fingertips[i], motionWeight)), 1);
      }
    }
    this.forearm(batch, [-0.28, -0.43, 0.10], left, true, player.armor);
    this.drawCrossbow(batch, matrix, reload, player.crossbowLoaded);
  }

  hand(batch, frame, clock) {
    const player = frame.player;
    if (!player || player.alive === false) return;
    const weapon = player.weapon;
    if (!bows.has(weapon) || frame.hud?.buildId || player.climb) this.bowMotion = null;
    const stride = clamp((player.speed ?? 0) / 7);
    const swing = Math.sin(clamp((player.swing ?? 0) / 0.48) * Math.PI);
    const aiming = player.aim ? 1 : 0;
    const effort = clamp((35 - (player.stamina ?? 100)) / 35);
    const bob = Math.cos(clock * 11.5) * stride * 0.012 + Math.sin(clock * 5.1) * effort * 0.016;
    if (Number.isFinite(player.climb) && player.climb > 0) {
      // Hands catch the rim one at a time, then drop below the view as the player rises.
      for (const side of [-1, 1]) {
        const t = clamp(player.climb - (side > 0 ? 0.057 : 0));
        const catchEdge = smooth(t / 0.31), pull = smooth((t - 0.3) / 0.64);
        this.forearm(batch, [side * 0.36, -0.53, 0.08],
          [side * (0.23 + 0.05 * pull), -0.41 + catchEdge * 0.44 - pull * 0.55, 0.44 + catchEdge * 0.24 - 0.34 * pull],
          side < 0, player.armor);
      }
      return;
    }
    if (frame.hud?.buildId) {
      const placed = this.placementAt != null ? Math.sin(clamp((clock - this.placementAt) / 0.32) * Math.PI) : 0;
      const grip = [0.235 - 0.065 * placed, -0.31 + bob + 0.067 * placed, 0.51 + 0.088 * placed];
      this.forearm(batch, [0.30, -0.53, 0.08], grip, false, player.armor);
      const hammer = pose(...grip, -0.44, 0.25 + placed * 1.04);
      this.queue(batch, this.box, multiply(hammer, pose(0, -0.09, 0, 0, 0, 0.04, 0.31, 0.04)), [0.48,0.31,0.18,1]);
      this.queue(batch, this.box, multiply(hammer, pose(0, 0.18, 0, 0, 0, 0.081, 0.076, 0.18)), [0.4,0.43,0.47,1]);
      this.queue(batch, this.box, multiply(hammer, pose(0, 0.18, 0, 0, 0, 0.085, 0.079, 0.035)), [0.86,0.63,0.29,1]);
      return;
    }
    const draw = clamp(player.draw ?? player.charge ?? (frame.hud?.charge || (player.aim ? 0.5 : 0)));
    const ready = bows.has(weapon) || weapon === "sling" ? 0 :
      Math.max(draw * 0.73, player.windup > 0 ? (player.heavy ? 1 : 0.52) : 0);
    const flinch = Math.max(clamp((player.hurt || 0)*2.4), clamp((player.stagger || 0) * 4), clamp((player.evade || 0) * 5));
    const reach = weapon === "spear" || weapon === "staff" ? 0.26 : 0.08;
    const left = -0.18 - swing * 0.03;
    const right = 0.24 - aiming * 0.13 - swing * (reach > 0.1 ? 0.13 : 0.21) + ready * 0.081;
    if (bows.has(weapon)) {
      this.bowHands(batch,frame,clock,draw,bob,flinch);
      return;
    }
    if (weapon === "crossbow") {
      this.crossbowHands(batch, frame, clock, bob);
      return;
    }
    if (weapon === "hatchet") {
      // The edge is local +X. Rotate in grip space before the wrist pitches.
      const age = 1-clamp((player.swing || 0)/.48);
      const bite = 1-smooth((age-.08)/.92);
      const rebound = Math.sin(age*9)*bite;
      const hand = [.224+.09*ready-.16*bite, -.31+bob+.18*ready+.124*bite-.11*flinch,
        .48+.35*bite-.08*ready-.05*rebound];
      this.forearm(batch,[.32,-.54,.08],hand,false,player.armor);
      this.forearm(batch,[-.30,-.53,.08],[-.22,-.34+bob+.07*ready,.42],true,player.armor);
      const wrist = pose(...hand,-.24+.19*bite,.25-.95*ready+.62*bite+.18*rebound,.96);
      this.queue(batch,this.gearMesh(weapon),multiply(wrist,pose(0,.075,0,-Math.PI/2)));
      return;
    }
    const armY = -0.31 + bob + swing * 0.15 + aiming * 0.10 + ready * 0.095 - 0.108 * flinch;
    const grip = [right - 0.04, armY + 0.03, 0.49 + swing * reach - 0.08 * ready];
    this.forearm(batch, [0.30, -0.53, 0.08], grip, false, player.armor);
    if (player.shield) {
      const raised = clamp(Math.max(player.shieldRaised ? 0.84 : 0, player.guardBlend || 0));
      const shield = pose(-0.39 + 0.12 * raised, -0.52 + 0.33 * raised + bob, 0.59 - 0.025 * raised,
        -0.52 * (1 - raised), -0.25 + 0.18 * raised, 0.73);
      this.forearm(batch, [-0.28, -0.46, 0.10], transformedPoint(shield, -0.16, 0, -0.105, 1), true, player.armor);
      this.queue(batch, this.gearMesh(shields.has(player.shieldKind) ? player.shieldKind : "shield"), shield);
    } else if (weapon === "fangs") {
      const offhand = [left - 0.04, armY - 0.03, 0.52 - 0.06 * swing];
      this.forearm(batch, [-0.30, -0.53, 0.08], offhand, true, player.armor);
      this.queue(batch, this.gearMesh(weapon), pose(...offhand, 0.23 + 0.46 * swing, 0.67 - swing * 0.45, 0.77));
    } else if (!weapon || weapon === "fists" || weapon === "spear" || weapon === "staff") {
      this.forearm(batch, [-0.30, -0.53, 0.08], [left + 0.03, armY + 0.02, 0.46], true, player.armor);
    }
    if (!weapon || weapon === "fists") return;
    const tilt = reach > 0.1 ? 1.12 : 0.29;
    const direction = (weapon === "fangs" || weapon === "sword" || weapon === "warden") && player.combo % 2 === 0 ? -1 : 1;
    const position = pose(...grip, -0.04 - swing * 0.74 * direction + 0.44 * ready,
      tilt + swing * (reach > 0.1 ? 0.22 : 0.77) - ready * 0.33, 0.77);
    const mesh = this.gearMesh(weapon);
    if (mesh) {
      const heat = weapon === "emberbrand" ? (player.embers ?? 0) * (0.17 + Math.sin(clock * 8.5) * 0.05) : 0;
      this.queue(batch, mesh, position, heat ? [1 + heat, 1 - 0.54 * heat, 1 - heat, 1] : solid);
    }
    else this.queue(batch, this.box, multiply(position, pose(0, 0.03, 0, 0, 0, 0.06, 0.35, 0.055)), [0.57, 0.54, 0.44, 1]);
  }

  contactShadow(batch, x, y, z, radius, alpha) {
    const ground = this.groundHeight(x, z);
    if (Math.abs(ground - y) > 0.55) return;
    const tilt = pose(x, ground + 0.034, z, 0, 0, radius, 1, radius * 0.83);
    tilt[1] = (this.groundHeight(x + radius, z) - this.groundHeight(x - radius, z)) * 0.5;
    tilt[9] = (this.groundHeight(x, z + radius) - this.groundHeight(x, z - radius)) * 0.415;
    this.queue(batch, this.shadow, tilt, [0.08, 0.077, 0.071, alpha]);
  }

  contactScene(batch,frame,camera,elapsed) {
    const time = frame.simTime + elapsed;
    for (const m of frame.marks || []) {
      if (m.wear >= 1) {
        if (m.wood) {
          this.queue(batch,this.trunk,pose(m.cx,m.base+.18,m.cz,0,0,m.radius*1.7,.42,m.radius*1.7),[.32,.18,.084,1]);
          this.queue(batch,this.trunk,pose(m.cx,m.base+.4,m.cz,0,0,m.radius*1.64,.024,m.radius*1.64),[.82,.58,.32,1]);
        }
        continue;
      }
      const size = .08+.42*m.wear;
      for(let i=0;i<(m.wood?2:4);i++) {
        const cut = pose(m.x,m.y-i*.043,m.z,m.angle,0);
        const local = pose((i%2)*.046,0,-.01,0,0,m.wood?size:size*.52,.026+.03*m.wear,m.wood?.10:.18);
        local[1] = (i%2?1:-1)*size*(m.wood?.08:.46);
        this.queue(batch,this.box,multiply(cut,local),m.wood && !i?[.97,.69,.35,1]:[.115,.075,.044,1]);
      }
    }
    const sparks = {guard:[1,.85,.45,1],armor:[1,.72,.27,1],stone:[.73,.75,.72,1],
      wood:[.87,.57,.26,1],build:[.66,.48,.27,1],leaf:[.37,.61,.19,1],water:[.5,.82,1,1],
      hit:[.78,.13,.065,1],down:[.94,.24,.06,1],earth:[.5,.38,.25,1]};
    let budget = this.quality.motes ? 160 : 60;
    const events = frame.contacts || [];
    for (let i=events.length-1;i>=0 && budget>0;i--) {
      const p=events[i], t=time-p.born;
      if (t<0 || t>.68 || Math.hypot(camera.x-p.x,camera.z-p.z)>32) continue;
      const hard = p.kind==="armor" || p.kind==="guard";
      for(let j=0;j<(this.quality.motes?15:8)*p.force && budget>0;j++) {
        const life = .29+(j%6)*.076, fade = 1-t/life;
        if (fade<=0) continue;
        const a=p.angle+Math.PI+Math.sin(j*51+p.id)*1.48;
        const reach=(.06+t*(1+j%5*.48))*p.force;
        const y=p.y+t*(.45+(j*7%11)*.32)-5*t*t;
        const s=(.018+j%4*.008)*Math.sqrt(fade);
        this.queue(batch,this.box,pose(p.x+Math.sin(a)*reach,y,p.z+Math.cos(a)*reach,
          a,t*13+j,s,hard?s*.48:s*.8,s*(hard?4.3:2.1)),sparks[p.kind] || sparks.earth);
        budget--;
      }
    }
  }

  groundCover(batch, shadows, camera, horizontal) {
    if (this.understory?.world !== this.world) {
      this.understory = { world: this.world, tiles: new Map(), blocked: coverBlockers(this.world.props ?? []) };
    }
    const cache = this.understory;
    if (cache.changes !== this.propChanges) {
      cache.changes = this.propChanges;
      cache.extra = coverBlockers(this.propChanges.values());
    }
    const low = this.quality === qualities.performance, high = this.quality === qualities.high;
    const ultra = this.quality === qualities.ultra;
    const range = (low ? 14 : ultra ? 41 : high ? 33 : 26) * this.res;
    const near = range * 0.34, density = low ? 0.44 : ultra ? 1 : high ? 0.97 : 0.84;
    const tiles = cache.tiles, cx = Math.floor(camera.x / COVER_CELL), cz = Math.floor(camera.z / COVER_CELL);
    const radius = Math.ceil(range / COVER_CELL);
    if (tiles.size > 320) {
      for (const [key, tile] of tiles) if (Math.max(Math.abs(cx - tile.x), Math.abs(cz - tile.z)) > radius + 2) tiles.delete(key);
    }
    for (let z = cz - radius; z <= cz + radius; z++) for (let x = cx - radius; x <= cx + radius; x++) {
      if (!this.visible(camera, (x + 0.5) * COVER_CELL, (z + 0.5) * COVER_CELL, range + 6, horizontal, 6)) continue;
      const key = coverKey(x, z);
      if (!tiles.has(key)) tiles.set(key, { x, z, plants: groundCoverTile(this.world, x, z, cache.blocked.get(key)) });
      const excluded = cache.extra.get(key);
      for (const plant of tiles.get(key).plants) {
        const { x, z, type, matrix, tint, scale, rarity } = plant;
        if (rarity > density || !this.visible(camera, x, z, range, horizontal, 1) || coveredByProp(excluded, x, z)) continue;
        const d = Math.sqrt((camera.x-x)**2 + (camera.y-matrix[13])**2 + (camera.z-z)**2);
        const small = type === "gravel" || type === "drift" || type === "lily";
        if (type === "lily" && this.frame?.flood) continue;
        const limit = (small ? near * 1.65 : range) * (0.84 + 0.16 * rarity);
        if (d >= limit) continue;
        const coarse = !small && d > near * (0.87 + 0.25 * rarity);
        const name = type + (coarse ? "_far" : "_near");
        if (!this.botany.has(name)) this.botany.set(name, this.makeMesh(groundCoverMesh(type, coarse), small ? 0 : 8));
        const fade = smooth((1 - d/limit) * 4);
        matrix[5] = scale * fade;
        this.queue(batch, this.botany.get(name), matrix, tint);
        if (!low && d < near && type !== "lily") {
          const shadow = matrix.slice();
          const width = type === "gravel" ? 0.24 : 0.42;
          for (const i of [0,1,2,8,9,10]) shadow[i] *= width;
          shadow[13] += 0.04;
          this.queue(shadows, this.shadow, shadow, [0.065,0.08,0.055,0.31 * clamp((near - d) * 0.5)]);
        }
      }
    }
  }

  atmosphere(batch, arena, camera, clock, rain) {
    // A wraparound volume means there is no per-frame particle simulation or allocation of GL buffers.
    const snow = arena === 2, drizzle = rain && !snow, dust = arena === 1;
    const speed = drizzle ? 6.5 : snow ? 0.74 : dust ? 0.035 : -0.089;
    const wind = dust ? 2.7 : snow ? 0.42 : 0.19;
    const color = drizzle ? [0.75,0.85,0.91] : [[1,0.91,0.65], [0.98,0.72,0.43], [0.92,0.96,1],
      [0.93,1,0.54], [0.86,0.97,1]][arena] ?? [1,1,1];
    const wrap = (a, period) => a - Math.floor(a / period + 0.5) * period;
    const count = snow || drizzle ? this.quality.motes : Math.floor(this.quality.motes * 0.63);
    for (let j = 0; j < count; j++) {
      const phase = j * 0.427 + clock;
      const dx = wrap(j * 5.417 + clock * wind - camera.x, 15);
      const dz = wrap(j * 23.755 + Math.sin(phase) * 0.37 - camera.z, 15);
      if (dx * camera.yawSin + dz * camera.yawCos < 0.6) continue;
      const dy = wrap(j * 1.379 - clock * speed - camera.y, 6);
      const edge = clamp((7.5 - Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy) * 2.5)) / 1.2);
      const fade = edge * (arena === 3 ? 0.36 + Math.sin(phase * 1.6) * 0.22 : snow ? 0.63 : 0.32);
      const width = drizzle ? 0.008 : snow ? 0.023 : 0.014;
      this.queue(batch, this.rock, pose(camera.x + dx, camera.y + dy, camera.z + dz,
        phase, drizzle ? 0.12 : phase, width, drizzle ? 0.23 : width, width), [...color, fade]);
    }
  }

  // Camera interpolation, hand animation and placement feedback are private.
  // Inherit the same GPU buffers, terrain, textures and prop grid for both views.
  localView() {
    return Object.assign(Object.create(this), {
      frame: null, look: null, currentCamera: null, lastCamera: null,
      bowMotion: null, releasePose: null, placementAt: null
    });
  }

  renderLocal(views, now, stacked) {
    if (this.disposed || this.contextLost || !this.resize(now)) return;
    const gl = this.gl, split = views.length > 1;
    const w = this.canvas.width / (split && !stacked ? 2 : 1);
    const h = this.canvas.height / (split && stacked ? 2 : 1);
    if (split) gl.enable(gl.SCISSOR_TEST);
    try {
      views.forEach((view, index) => {
        const x = stacked ? 0 : index * w, y = stacked && split ? (1 - index) * h : 0;
        gl.viewport(x, y, w, h);
        if (split) gl.scissor(x, y, w, h);
        view.drawScene(now, w / h, split);
      });
    } finally {
      if (split) gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  render(now = performance.now()) {
    if (this.disposed || this.contextLost || !this.resize(now)) return;
    this.drawScene(now, this.canvas.width / this.canvas.height, false);
  }

  drawScene(now, aspect, split) {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.frame || !this.terrainMesh) return;
    const frame = this.frame;
    const camera = this.cameraAt(now);
    const arena = this.world.arena;
    const elapsed = clamp((now - this.frameAt) / 1000, 0, 0.16);
    const clock = (frame.clock ?? 0) + elapsed;
    const conditions = skyConditions(frame, arena, camera);
    const fov = clamp(frame.fov ?? 77, 60, 98) * Math.PI / 180;
    const vertical = Math.tan(fov / 2) / (split ? clamp(aspect / 1.25, .78, 1.72) : Math.min(1, aspect * 1.42));
    const horizontal = vertical * aspect;
    const projection = [1 / horizontal, 1 / vertical];

    const nearby = new Map();
    const fire = [0, 0, 0, 0];
    const flames = new Map();
    const shadows = new Map();
    let underCover = false;
    let fireDistance = 13;
    for (const p of this.propsNear(camera)) {
      const [id, x, y, z, , , w, h, d, kind, lit] = p;
      const dx = x - camera.x;
      const dz = z - camera.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      if (y > camera.y && distance <= (w + d) * 0.5 &&
          (kind === "structure" || id === "wild_planks" || id === "wild_masonry")) {
        const c = Math.cos(p[5]), s = Math.sin(p[5]);
        if (Math.abs(dx * c - dz * s) <= w / 2 && Math.abs(dx * s + dz * c) <= d / 2) underCover = true;
      }
      const limit = tallLandmarks.has(id) ? 160 : kind === "pickup" ? 44 : kind === "vegetation" ? 39 : 124;
      if (lit || id === "wild_beacon") {
        const base = y + (id === "wild_beacon" ? h * 0.88 : id === "stove" ? 0.79 : 0.15);
        const flutter = 0.82 + 0.18 * Math.sin(clock * 18 + x);
        if (distance < fireDistance) {
          fire.splice(0, 4, x, base + 0.58, z, flutter);
          fireDistance = distance;
        }
        if (this.visible(camera, x, z, 100, horizontal, 2)) {
          this.queue(flames, this.flame, pose(x, base, z, clock * 2.3, 0, 0.52, 1.06 * flutter, 0.49), [0.92, 0.29, 0.06, 0.58]);
          this.queue(flames, this.flame, pose(x, base + 0.04, z, -clock * 1.7, 0, 0.30, 0.72 / flutter, 0.29), [1, 0.72, 0.27, 0.82]);
        }
      }
      if (distance > limit || !this.visible(camera, x, z, limit, horizontal, Math.max(2, w * 0.66, d * 0.66, tallLandmarks.has(id) ? h : 0))) continue;
      const lowDetail = distance > this.quality.detail * this.res && (trees.has(id) || rocks.has(id) || kind === "vegetation");
      this.prop(nearby, p, elapsed, lowDetail);
      if (distance < 26 && (trees.has(id) || rocks.has(id) || kind === "pickup") && !lowDetail) {
        const radius = trees.has(id) ? Math.max(0.66, w) : kind === "pickup" ? 0.39 : w * 0.64;
        this.contactShadow(shadows, x, y, z, radius, 0.35 * clamp((26 - distance) / 6));
      }
    }
    for (const a of frame.actors ?? []) {
      if (!this.visible(camera, a[0], a[2], 108, horizontal, 2)) continue;
      this.actor(nearby, a, clock, Math.hypot(a[0] - camera.x, a[2] - camera.z) < this.quality.rig);
      if (Math.hypot(a[0] - camera.x, a[2] - camera.z) < 28) this.contactShadow(shadows, a[0], a[1], a[2], 0.49, 0.4);
    }
    for (const a of frame.wildlife ?? []) {
      if (!this.visible(camera, a[1], a[3], 92, horizontal, 2)) continue;
      this.animal(nearby, a, clock, Math.hypot(a[1] - camera.x, a[3] - camera.z) < this.quality.rig * 0.75);
    }
    // Resolve hand poses before the world pass so flight can start at the
    // exact string position. The hands themselves are still drawn last.
    this.releasePose = null;
    const equipment = new Map();
    if (frame.mode === "match") this.hand(equipment,frame,clock);
    for (const row of frame.arrowMarks ?? []) {
      if (this.visible(camera,row[1],row[3],56,horizontal,2)) this.flyingArrow(nearby,row,camera,elapsed);
    }
    for (const row of frame.shots ?? []) {
      const [id, x, y, z, yaw = 0, pitch, pulse] = row;
      if (!this.visible(camera, x, z, 120, horizontal, 2)) continue;
      if (pulse) {
        for (let i = 0; i < 4; i++) {
          const trail = multiply(pose(x, y, z, yaw, pitch || 0), pose(0, -0.14 * (i + 1), 0, clock * 9, 0, 0.23 - i * 0.024, 0.16, 0.23 - i * 0.024));
          this.queue(flames, this.rock, trail, [0.55, 0.79, 1, 0.69 - 0.16 * i]);
        }
      }
      if (id === "arrow") {
        this.flyingArrow(nearby,row,camera,elapsed);
        continue;
      }
      const bolt = id === "bolt" && this.flatModel(id);
      if (id === "bolt" && !bolt) {
        this.queue(nearby, this.bolt, pose(x, y, z, yaw, (pitch ?? Math.PI / 2) - Math.PI / 2));
        continue;
      }
      const mesh = bolt || this.flatModel(id) || this.rock;
      const scale = id === "stone" ? 0.38 : mesh === this.rock ? 0.12 : 1;
      let transform = pose(x, y, z, yaw, pitch ?? 0, scale);
      if (pitch != null && mesh !== this.rock && (id === "spear" || id === "bolt")) {
        transform = multiply(transform, pose(0, id === "spear" ? -1.355 : -0.260, 0));
      }
      this.queue(nearby, mesh, transform);
    }

    this.contactScene(nearby,frame,camera,elapsed);
    this.groundCover(nearby, shadows, camera, horizontal);
    // Split views keep contact shadows. A shared directional map follows only one camera.
    if (split) this.shadowMap.valid = false;
    else this.renderShadows(camera, conditions, now, elapsed);
    this.drawSky(camera, conditions, projection, clock);
    this.shadeScene(camera, conditions, projection, clock, fire);
    const identity = [...pose(), ...solid];
    this.draw(this.terrainMesh, identity);
    this.drawBatch(nearby);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.drawBatch(shadows);
    const tracks = new Map();
    for (const [x, y, z, yaw, fade] of frame.tracks ?? []) {
      if (fade <= 0 || !this.visible(camera, x, z, 18, horizontal, 0.4)) continue;
      const ground = this.groundHeight(x, z);
      if (Math.abs(y - ground) > 0.55) continue;
      const forward = this.groundHeight(x + Math.sin(yaw) * 0.16, z + Math.cos(yaw) * 0.16);
      this.queue(tracks, this.footprint, pose(x, ground + 0.032, z, yaw, -Math.atan2(forward - ground, 0.16)),
        [0.17, 0.14, 0.10, 0.52 * clamp(fade)]);
    }
    this.drawBatch(tracks, 4);
    const water = frame.flood ? this.floodMesh ?? this.waterMesh : this.waterMesh;
    if (water) this.draw(water, identity);
    if (!underCover && this.quality.motes) this.atmosphere(flames, arena, camera, clock, conditions.rain);
    const s = frame.storm;
    if (s?.active && Number.isFinite(s.radius)) this.draw(this.stormMesh(0, s.x, s.z, s.radius), identity);
    if (s?.warning && Number.isFinite(s.nextRadius)) this.draw(this.stormMesh(1, s.x, s.z, s.nextRadius), identity);
    this.drawBatch(flames, 4);

    if (frame.ghost || frame.fortGhosts?.length || frame.fortGuide?.support || frame.fortGuide?.ramp) {
      const batch = new Map();
      const issue = frame.fortGuide?.error || frame.hud?.buildProblem || "";
      const ready = frame.fortGuide?.support ? [0.26, 0.76, 1, 0.32] : [0.34, 0.92, 0.65, 0.32];
      const blocked = /support|connection/i.test(issue) ? [1, 0.85, 0.21, 0.32] :
        /need|material|afford/i.test(issue) ? [1, 0.51, 0.17, 0.32] : [1, 0.28, 0.18, 0.32];
      const pending = [0.75, 0.92, 1, 0.135];
      if (frame.ghost) this.prop(batch, frame.ghost, 0, false, frame.ghostFits ? ready : blocked);
      for (const ghost of frame.fortGhosts || []) {
        const status = ghost[16];
        this.prop(batch, ghost, 0, false, status === "ready" ? ready : status === "blocked" ? blocked : pending);
      }
      const support = frame.fortGuide?.support;
      if (support) {
        const [, x, y, z, , angle, w, h, d] = support;
        const bracket = pose(x, y + h + 0.05, z, angle);
        const color = [0.35, 0.79, 1, 0.93];
        for (const side of [-1, 1]) {
          this.queue(batch, this.box, multiply(bracket, pose(0, 0, d * 0.5 * side, 0, 0, w + 0.06, 0.035, 0.065)), color);
          this.queue(batch, this.box, multiply(bracket, pose(w * 0.5 * side, 0, 0, 0, 0, 0.065, 0.035, d + 0.06)), color);
        }
      }
      const ramp = frame.fortGuide?.ramp;
      if (ramp) {
        const { x, y, z, h, d, angle } = ramp;
        const rampPlane = pose(x, y + h / 2 + 0.13, z, angle, -Math.atan2(h, d));
        const color = [1, 0.87, 0.37, 0.96];
        this.queue(batch, this.box, multiply(rampPlane, pose(0, 0, -0.18, 0, 0, 0.10, 0.024, 0.92)), color);
        for (const side of [-1, 1]) {
          this.queue(batch, this.box, multiply(rampPlane, pose(side * 0.17, 0, 0.34, -side * 0.66, 0, 0.085, 0.024, 0.50)), color);
        }
      }
      this.drawBatch(batch, 10);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    if (equipment.size) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(this.sceneU.viewModel, 1);
      gl.uniform1f(this.sceneU.light, Math.max(0.42, conditions.day));
      this.drawBatch(equipment);
    }
    gl.bindVertexArray(null);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.assets?.abort();
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.restored);
    if (this.contextLost) return;
    const gl = this.gl;
    for (const mesh of this.meshes) this.releaseMesh(mesh);
    for (const { texture } of this.textures?.values() ?? []) gl.deleteTexture(texture);
    gl.deleteBuffer(this.instanceBuffer);
    gl.deleteVertexArray(this.blankVAO);
    gl.deleteProgram(this.scene);
    gl.deleteProgram(this.backdrop);
    if (this.depthPass) gl.deleteProgram(this.depthPass);
    this.releaseShadows();
  }
}

function uniformsForAttributes(gl, shader) {
  return Object.fromEntries(["vertex", "normal", "uv", "color", "model", "tint"].map(name => [name, gl.getAttribLocation(shader, name)]));
}

function propCell(x, z) {
  return (x + 64) + (z + 64) * 128;
}

async function imageFromBlob(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
