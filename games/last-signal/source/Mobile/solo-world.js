const RADIUS = 205;
const ORIGIN = -210;
const STEP = 3;
const SIZE = 141;
const TAU = Math.PI * 2;
const CELL = 8;
const { sin, cos, abs, min, max, hypot, floor } = Math;

export const soloArenas = ["Crownwood Basin", "Redstone Gorge", "Frostveil Pass", "Blackwater Marsh", "The Shattered Coast"];

const zones = [
  ["Cornucopia Plaza", "Forest Ridge", "Reed Basin", "Stone Terraces", "Outer Groves"],
  ["Cornucopia Plaza", "Needle Canyon", "Copperwash Oasis", "The Step Mesas", "Juniper Shelf"],
  ["Cornucopia Plaza", "Firline Ridge", "Meltwater Basin", "Blueglass Cirque", "The High Saddle"],
  ["Cornucopia Plaza", "Cypress Reach", "The drowned fen", "Lantern Slough", "Heron Flats"],
  ["Cornucopia Plaza", "Saltwind Cliffs", "Pearl Shoal", "Breaker Head", "Palmstrand"]
];

const dimensions = {
  cornucopia: [14, 7.5, 15], platform: [2.56, 0.27, 2.56], cache: [1.65, 0.77, 0.88],
  weapon_table: [2.4, 0.80, 1.05], stove: [1.22, 1.28, 1.22], spring: [1.9, 0.8, 1.5],
  watchtower: [3.7, 10.3, 3.7], ruin: [4.18, 2.71, 1.06], aqueduct: [11.42, 4.9, 1.65],
  floodgate: [8.65, 3.4, 1.02], bridge: [3, 0.1, 5], sand_arch: [9.6, 5.9, 2.6],
  signal_lodge: [6.3, 5.5, 4.5], oak: [0.79, 7.3, 0.79], birch: [0.37, 6.4, 0.37],
  pine: [0.62, 9.2, 0.62], pinon: [0.56, 5.2, 0.56], snow_fir: [0.62, 9.2, 0.62],
  rock: [3.45, 2.1, 3.23], boulder: [4.2, 3.65, 4.15], mesa_rock: [4.35, 3.9, 3.5],
  sand_hoodoo: [2.82, 6.8, 2.56], snow_boulder: [3.9, 2.05, 3.2], ice_teeth: [4.6, 5.9, 3.5],
  bush: [2.4, 1.45, 2.4], reed: [1.7, 1.7, 1.7], grass: [1.7, 0.6, 1.7],
  yucca: [2.14, 1.2, 2.14], snow_heath: [2.14, 1.2, 2.14], rushes: [1.42, 1.08, 1.42],
  wild_cypress: [0.9, 9, 0.9], wild_palm: [0.64, 8.2, 0.64]
};

const resourceTypes = {
  oak: "tree", birch: "tree", pine: "tree", pinon: "tree", snow_fir: "tree", wild_cypress: "tree", wild_palm: "tree",
  rock: "stone", boulder: "stone", mesa_rock: "stone", sand_hoodoo: "stone",
  snow_boulder: "stone", ice_teeth: "stone", bush: "berry", reed: "fiber", grass: "fiber",
  yucca: "fiber", snow_heath: "berry", rushes: "fiber"
};

const regionalModels = [
  ["pine pine pine birch boulder rock bush", "birch birch reed reed bush rock",
    "rock rock boulder pine birch grass", "oak oak oak birch bush grass rock"],
  ["mesa_rock mesa_rock sand_hoodoo yucca yucca pinon", "pinon pinon rushes yucca bush mesa_rock",
    "mesa_rock mesa_rock sand_hoodoo sand_hoodoo yucca pinon", "pinon pinon pinon yucca yucca mesa_rock"],
  ["snow_fir snow_fir snow_fir snow_fir snow_heath snow_boulder", "snow_fir snow_fir snow_heath rushes snow_boulder ice_teeth",
    "ice_teeth ice_teeth snow_boulder snow_boulder snow_heath snow_fir", "snow_fir snow_fir snow_fir snow_heath snow_heath snow_boulder"],
  ["wild_cypress wild_cypress wild_cypress oak grass bush rock", "reed rushes wild_cypress wild_cypress rock bush",
    "wild_cypress wild_cypress birch rock boulder reed grass", "rushes reed wild_cypress bush rock oak"],
  ["wild_palm wild_palm oak bush boulder rock", "wild_palm wild_palm reed bush yucca rock",
    "boulder rock rock wild_palm wild_palm yucca bush", "wild_palm wild_palm wild_palm oak grass rock bush"]
].map(arena => arena.map(list => list.split(" ")));

// Sculpt a pad under each authored landmark so stairs meet the ground cleanly.
// [layout, x, z, yaw, name, optional foundation elevation]
const settlements = [
  [["keep", -58, -51, 0.4, "The Fallen Kingdom"], ["hall", 47, 60, -0.2, "The Mill"],
    ["walk", -92, 78, 1.2, "The Canopy"], ["pier", 109, -5, 0, "Reedwater Village", -1.8],
    ["tower", -126, 29, 0.2, "Ridge watchtower"], ["tower", 126, 35, 0.15, "Basin watchtower"],
    ["viaduct", -26, -102, 1, "Old aqueduct"]],
  [["ring", -73, -65, 0.2, "The Broken Colosseum"], ["pier", 115, 40, 0, "Copperwash Oasis"],
    ["walk", 58, -125, -0.45, "The Hanging Village"], ["cavern", 10, 101, -0.7, "Dustfall Mines"],
    ["tower", 62, 80, 0.55, "Shelf watchtower"], ["viaduct", -52, -144, 0.72, "Old aqueduct"]],
  [["hall", -27, -47, 0.56, "Cirque signal lodge"], ["hall", 33, 114, -0.82, "Saddle signal lodge"],
    ["tower", -110, 83, 0.32, "Firline watchtower"], ["viaduct", -59, -41, 1.2, "Old aqueduct"],
    ["keep", 73, -126, 0.28, "Whitepeak Fortress"], ["cavern", -86, -73, 0.13, "Blueglass Caverns"],
    ["walk", 78, 72, 0.22, "Timberfall Camp"]],
  [["walk", -65, -20, 0.3, "Rookery crossing", 0.1], ["pier", 69, 18, 1.4, "Lantern Landing", 0.05],
    ["tower", -99, 71, 0.32, "Egret blind", 0.18], ["keep", 31, -107, -1, "Sunken Abbey", 0],
    ["hall", -30, 73, 0.26, "The Smuggler's Rest", 0.1], ["viaduct", 84, 110, 1, "The Old Causeway", 0.2]],
  [["lighthouse", -105, 31, 0.27, "Beacon Point", 11], ["pier", 87, -26, -1.4, "Pearl Landing", 0.1],
    ["wreck", 32, 107, 0.52, "Wreck of the Lark", -0.46], ["keep", -26, -76, 0.72, "The Coral Temple", 6],
    ["cavern", -64, 83, -1.2, "Smuggler's Grotto", 1], ["ring", 92, 94, 0, "Sun Court", 2]]
];

const landmarkSites = [
  [["floodgate", 85.5, -17, 1, 0.17, "Basin floodgate"]],
  [["sand_arch", -52, -12, 1.36, 0.92, "Needle Canyon arch"], ["sand_arch", 41, -81, 1.48, 0.14, "Mesa arch"],
    ["sand_arch", -112, 63, 1.15, -0.62, "Juniper arch"]],
  [], [], [["sand_arch", 14, -134, 1.45, 0.45, "Sea gate"]]
];

// The three arena profiles use the same regional gradients, rings, channels and
// district names as Terrain.cs and Terrain.Variants.cs in the Windows game.
function smooth(start, end, value) {
  const t = max(0, min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function sector(x, z) {
  if (abs(x) > abs(z)) return x < 0 ? 1 : 2;
  return z < 0 ? 3 : 4;
}

function polar(district, forward, side) {
  if (district === 1) return [-forward, side];
  if (district === 2) return [forward, side];
  return [side, district === 3 ? -forward : forward];
}

function routeCenter(arena, f, district) {
  if (arena === 1) return (14.5 * sin(f * 0.057 + district * 0.61) + 5.5 * sin(f * 0.103 - district)) * smooth(17, 53, f);
  if (arena === 2) return (21 * sin(f * 0.032 + district * 1.35) + 6.5 * cos(f * 0.081 - district)) * smooth(19, 68, f);
  return (4.9 * sin(f * 0.072 + district * 0.72) + 2.2 * sin(f * 0.157 - district)) * smooth(16, 43, f);
}

function pathAt(arena, x, z, r, f, side, district) {
  if (r < 20) return 0;
  const center = routeCenter(arena, f, district);
  const near = abs(side - center);
  if (arena) {
    const alternate = center + (arena === 1 ? -1 : 1) * (16 + 5 * sin(f * 0.065 + district));
    const ring = arena === 1 ? 78 + 14 * sin(x * 0.034) + 9 * cos(z * 0.031) : 98 + 18 * sin(x * 0.024 - z * 0.032);
    const outer = 169 + 10 * sin(x * 0.032 + z * 0.019);
    return max(1 - smooth(2, 5.5, near), 0.88 * (1 - smooth(1, 2.95, abs(side - alternate))),
      0.84 * (1 - smooth(1.4, 4, abs(r - ring))), 0.67 * (1 - smooth(1.15, 3.8, abs(r - outer))));
  }
  const alternate = center + 12 + 3 * sin(f * 0.102 + district);
  const ring = 60 + 3 * sin(x * 0.055) + 2 * cos(z * 0.081);
  const outer = 94 + 3.5 * sin(z * 0.063);
  const far = 173 + 6 * sin(x * 0.036) + 3 * cos(z * 0.043);
  return max(1 - smooth(2.5, 5.9, near), 0.75 * (1 - smooth(0.85, 2.4, abs(side - alternate))),
    0.90 * (1 - smooth(1.1, 3.1, abs(r - ring))), 0.66 * (1 - smooth(1, 2.7, abs(r - outer))),
    0.78 * (1 - smooth(1.3, 4, abs(r - far))));
}

function basin(arena, x) {
  if (arena === 1) return [8 + 18 * sin(x * 0.038 - 0.95) + 6 * sin(x * 0.087),
    3.2 + 5.7 * (1 - smooth(2, 29, abs(x - 112))), -0.92 - 0.012 * (x - 65)];
  return [-8 + 18 * sin(x * 0.032 + 0.45) - 7 * cos(x * 0.075),
    4.4 + 7.2 * (1 - smooth(1, 31, abs(x - 147))), 1.82 - 0.012 * (x - 65)];
}

function stream(arena, district, side) {
  const v = max(-96, min(96, side));
  const depth = 0.17 + (0.99 + 0.30 * sin(side * 0.076 + district)) * smooth(2.5, 8, min(abs(side - 38), abs(side + 46)));
  if (arena === 1) return [(district === 1 ? 127 : district === 3 ? 164 : 143) + 11 * sin(v * 0.044 + district * 0.9) + 4.2 * cos(v * 0.088),
    2.4 + 0.90 * (0.5 + 0.5 * sin(side * 0.085)), (district === 1 ? 2.9 : district === 3 ? 7.7 : 3.4) - 0.013 * v, depth * 1.13];
  if (arena === 2) return [(district === 1 ? 164 : district === 3 ? 123 : 155) + 8 * sin(v * 0.058 - district * 0.7) + 3.6 * sin(v * 0.104 + district),
    3.2 + 0.66 * cos(side * 0.09 + district), (district === 1 ? 7.8 : district === 3 ? 3.4 : 6.1) - 0.014 * v, depth * 0.92];
  const phase = district * 0.78;
  const reach = district === 1 ? 148 : district === 3 ? 140 : 154;
  return [reach + 8.4 * sin(v * 0.034 + phase) + 4.7 * sin(v * 0.084 - phase) + 1.5 * cos(v * 0.136),
    3.1 + 0.54 * sin(v * 0.127 + district) + 0.28 * cos(v * 0.047 + district),
    (district === 1 ? 3.8 : district === 3 ? 5.4 : 1.08) + v * (district === 4 ? 0.0065 : -0.008), depth];
}

function crownwoodHeight(x, z, r, path) {
  const rough = (sin(x * 0.085 + z * 0.031) * cos(z * 0.092) + 0.5 * sin(x * 0.173 - z * 0.072)) * (1.25 - 0.5 * path);
  const ridge = smooth(18, 68, -x) * smooth(-22, 19, -x - abs(z) * 0.66);
  const terrace = smooth(15, 69, -z) * smooth(-19, 15, -z - abs(x) * 0.58);
  const grove = smooth(17, 64, z) * smooth(-22, 21, z - abs(x) * 0.68);
  const lowland = smooth(20, 58, x) * smooth(-15, 20, x - abs(z) * 0.70);
  const channel = z - (3 + sin(x * 0.058) * 9);
  const bank = 1 - smooth(4, 16, abs(channel));
  const steps = 1.55 * smooth(42, 47, -z) + 1.82 * smooth(62, 69, -z) + 2.15 * smooth(83, 89, -z);
  const hills = ridge * (4 + 4.8 * sin(z * 0.051 + x * 0.032) + 2.25 * cos(x * 0.088));
  const ground = rough + hills + terrace * (steps + 1) + grove * (1.9 + 1.7 * sin(x * 0.055))
    + lowland * (-1.5 - 2.25 * bank + 0.54 * cos(z * 0.15));
  return smooth(22, 41, r) * ground + smooth(202, 225, r) * (6 + 3.2 * sin(x * 0.071 + z * 0.039));
}

function variantHeight(arena, x, z, r, f, side, district, path) {
  const rim = smooth(188, 230, r);
  const rough = sin(x * 0.091 + z * 0.031) * cos(z * 0.101 - x * 0.021) + 0.5 * sin(x * 0.151 - z * 0.079);
  const off = abs(side - routeCenter(arena, f, district));
  const profile = (cx, cz, w, d) => hypot((x - cx) / w, (z - cz) / d);
  if (arena === 1) {
    const shelf = smooth(12, 24, off) * smooth(34, 76, f);
    const mesas = 3 - smooth(0.57, 1.08, profile(-91, 59, 43, 35)) - smooth(0.55, 1.06, profile(62, -119, 43, 36))
      - smooth(0.58, 1.10, profile(37, 131, 33, 48));
    const levels = 2.6 * smooth(0, 0.37, mesas) + 4.2 * smooth(0.38, 0.62, mesas) + 4.1 * smooth(0.66, 0.94, mesas);
    return 0.8 + rough * (1.55 - 0.62 * path) + levels + shelf * (4.1 * (district === 1 ? 1 : 0.46) + 2.4 * (district === 3 ? 1 : 0.42))
      + smooth(65, 144, f) * (district === 3 ? 2.6 : 1.3) + rim * (8 + 5 * sin(x * 0.057 + z * 0.019));
  }
  const mountain = smooth(8, 45, off) * smooth(30, 96, f);
  const notch = 1 - smooth(10, 32, abs(r - (104 + 14 * sin(x * 0.027 - z * 0.041))));
  const peaks = 9 * (1 - smooth(0.08, 1.10, profile(-86, -73, 37, 49)))
    + 16 * (1 - smooth(0.1, 1.12, profile(73, -126, 45, 48))) + 13 * (1 - smooth(0.12, 1.14, profile(-73, 132, 40, 42)));
  const bowl = district === 3 ? 3.1 * smooth(62, 115, f) * (1 - smooth(12, 40, abs(side + 9))) : 0;
  return 2.35 + 0.99 * rough + smooth(32, 166, r) * 4 + mountain * (9.5 - 5.2 * notch)
    + peaks - bowl + rim * (12 + 6 * cos(x * 0.043 - z * 0.03));
}

function terrainSample(arena, x, z) {
  const r = hypot(x, z);
  const district = sector(x, z);
  const f = district < 3 ? abs(x) : abs(z);
  const side = district < 3 ? z : x;
  const path = pathAt(arena, x, z, r, f, side, district);
  if (arena >= 3) {
    const marsh = arena === 3;
    const level = marsh ? -0.44 : -0.64;
    const rough = sin(0.085 * x + 0.041 * z) * cos(0.067 * z) + 0.51 * sin(0.14 * z - x * 0.054);
    let land;
    if (marsh) {
      // Intersecting channels with grassy causeways where the footpaths cross.
      const cut = min(abs(z + 14 * sin(x * 0.064) - 4), abs(x - 18 * cos(z * 0.049) + 40));
      const banks = smooth(1.5, 14, cut);
      land = -1.65 + banks * (2.03 + 1.33 * rough) + 0.54 * path;
    } else {
      // Cove to the east, cliffs to the west and a chain of offshore islets.
      const coast = r + sin(z * 0.068) * 9 + sin(x * 0.041 + z * 0.022) * 12;
      const cliffs = smooth(36, 94, -x) * (9 + rough * 1.5);
      land = -3.1 + (1 - smooth(73, 107, coast)) * (5.3 + 1.67 * rough + cliffs);
      for (const [cx, cz, radius, peak] of islands) {
        const edge = hypot(x - cx, z - cz) / radius;
        if (edge < 1.1) land = max(land, -3.1 + (peak + 3.1) * (1 - smooth(0.18, 1.1, edge)) + rough * 0.35);
      }
    }
    return { height: smooth(24, 46, r) * land, path, level, flood: level + (marsh ? 0.35 : 0.54) };
  }
  let height = arena ? variantHeight(arena, x, z, r, f, side, district, path) : crownwoodHeight(x, z, r, path);
  let level = -Infinity;
  let flood = -Infinity;
  if (district === 2 && arena && x > 33) {
    const [line, width, basinLevel] = basin(arena, x);
    const distance = abs(z - line);
    const margin = distance - width;
    const depth = 0.17 + 1.12 * smooth(2, 9, min(abs(x - 91), abs(x - 156)));
    const bed = margin < 0 ? basinLevel - depth * (1 - smooth(0.18, 1, distance / width)) : basinLevel + min(2.2, margin * 0.31);
    height += (bed - height) * (1 - smooth(4, 20, margin)) * smooth(33, 46, x);
    if (x >= 38 && margin < 6) {
      level = basinLevel;
      flood = level + 0.85;
    }
  } else if (district === 2 && x >= 35 && abs(z) <= x * 0.84) {
    level = -2.26;
    flood = -1.41;
  } else if (district !== 2 && f >= 105 && f <= 197 && abs(side) <= 117) {
    const [center, width, streamLevel, depth] = stream(arena, district, side);
    const distance = hypot(f - center, max(0, abs(side) - 96));
    const margin = distance - width;
    if (abs(side) < 117 && (arena ? f > 105 && f < 197 : r > 111 && f > 106 && f < 195)) {
      const bed = margin < 0 ? streamLevel - depth * (1 - smooth(0.18, 1, distance / width))
        : streamLevel + min(arena ? 1.9 : 1.95, margin * (arena ? 0.28 : 0.30));
      height += (bed - height) * (1 - smooth(arena ? 4.1 : 4, arena ? 19 : 16, margin));
    }
    if (f >= 106 && f <= 195 && margin < 4.1) level = flood = streamLevel;
  }
  if (arena) height *= smooth(22, 46, r);
  return { height, path, level, flood };
}

const islands = [[-109, 41, 55, 11], [45, -128, 42, 6], [97, -35, 44, 1.15], [-91, -88, 36, 4],
  [-40, 140, 37, 3], [54, 137, 29, 1.3], [139, 58, 31, 6], [94, 94, 36, 3],
  [14, -134, 24, 0.6], [-148, -21, 33, 2], [-54, -134, 31, 3.4]];
const terrainByArena = new Map();

function makeTerrain(arena) {
  if (terrainByArena.has(arena)) return terrainByArena.get(arena);
  const terrain = { originX: ORIGIN, originZ: ORIGIN, step: STEP, size: SIZE,
    heights: new Float32Array(SIZE ** 2), paths: new Float32Array(SIZE ** 2), waters: [], floodWaters: [] };
  const pads = settlements[arena].map(([, x, z, , , height]) => {
    const raw = terrainSample(arena, x, z);
    return [x, z, height ?? max(raw.height, raw.level + 0.5)];
  });
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const x = ORIGIN + STEP * i, z = ORIGIN + STEP * j;
      let { height, path, level, flood } = terrainSample(arena, x, z);
      for (const [cx, cz, y] of pads) {
        const range = (x - cx) ** 2 + (z - cz) ** 2;
        if (range >= 29 ** 2) continue;
        const blend = 1 - smooth(14, 29, Math.sqrt(range));
        height += (y - height) * blend;
        path = max(path, blend * 0.44);
      }
      const index = j * SIZE + i;
      terrain.heights[index] = height;
      terrain.paths[index] = path;
      terrain.waters[index] = level > height + 0.025 ? level : null;
      terrain.floodWaters[index] = flood > height + 0.025 ? flood : null;
    }
  }
  terrainByArena.set(arena, terrain);
  return terrain;
}

function sampleHeight(terrain, x, z) {
  const i = max(0, min(SIZE - 1.001, (x - ORIGIN) / STEP));
  const j = max(0, min(SIZE - 1.001, (z - ORIGIN) / STEP));
  const ic = floor(i);
  const jc = floor(j);
  const a = jc * SIZE + ic;
  const u = i - ic;
  const v = j - jc;
  const { heights } = terrain;
  // Interpolate the same diagonal used for the rendered triangles.
  if (u > v) return heights[a] * (1 - u) + heights[a + 1] * (u - v) + heights[a + SIZE + 1] * v;
  return heights[a] * (1 - v) + heights[a + SIZE] * (v - u) + heights[a + SIZE + 1] * u;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSoloWorld(seed, arena = 0) {
  if (!Number.isInteger(arena) || !soloArenas[arena]) arena = 0;
  const random = seededRandom(seed);
  const range = (low, high) => low + (high - low) * random();
  const terrain = makeTerrain(arena);
  const props = [];
  const nodes = [];
  const caches = [];
  const waterSources = [];
  const wildlife = [];
  const landmarks = [];
  const spawns = [];
  const collisions = new Map();
  const bridges = [];
  const terrainHeight = (x, z) => sampleHeight(terrain, x, z);
  const heightAt = (x, z) => {
    let height = terrainHeight(x, z);
    for (const bridge of bridges) {
      const dx = x - bridge[1];
      const dz = z - bridge[3];
      const angle = bridge[5];
      if (abs(cos(angle) * dx - sin(angle) * dz) <= bridge[6] / 2
          && abs(sin(angle) * dx + cos(angle) * dz) <= bridge[8] / 2) height = max(height, bridge[2] + bridge[7]);
    }
    return height;
  };
  const surfaceAt = (x, z, flood = false) => {
    const sample = terrainSample(arena, x, z);
    const surface = flood ? sample.flood : sample.level;
    return surface > heightAt(x, z) + 0.025 ? surface : -Infinity;
  };
  const zoneAt = (x, z) => {
    if (x * x + z * z < 22 * 22) return zones[arena][0];
    for (const place of landmarks) if ((x - place.x) ** 2 + (z - place.z) ** 2 < 15 ** 2) return place.name;
    return zones[arena][sector(x, z)];
  };
  const cellKey = (x, z) => floor(x / CELL) + 128 * floor(z / CELL);
  const emptyCell = [];
  const bodiesAt = (x, z) => collisions.get(cellKey(x, z)) ?? emptyCell;
  const block = (index, x, z, radius, type = "other", overrides = {}) => {
    const [, , y, , , angle, w, h, d] = props[index];
    const body = { index, x, y, z, w, h, d, angle, type, radius, ...overrides };
    body.c = cos(body.angle);
    body.s = sin(body.angle);
    // Include a margin for player capsule queries at cell boundaries.
    const rad = (radius || hypot(body.w, body.d) * 0.5) + 1;
    const lowX = floor((x - rad) / CELL);
    const highX = floor((x + rad) / CELL);
    const lowZ = floor((z - rad) / CELL);
    const highZ = floor((z + rad) / CELL);
    for (let cx = lowX; cx <= highX; cx++) {
      for (let cz = lowZ; cz <= highZ; cz++) {
        const key = cx + 128 * cz;
        if (!collisions.has(key)) collisions.set(key, []);
        collisions.get(key).push(body);
      }
    }
  };
  function contains(body, x, z, padding) {
    const dx = x - body.x, dz = z - body.z;
    if (body.radius) return dx * dx + dz * dz < (body.radius + padding) ** 2;
    const u = abs(dx * body.c - dz * body.s) - body.w * 0.5;
    const v = abs(dx * body.s + dz * body.c) - body.d * 0.5;
    if (u <= 0 || v <= 0) return max(u, v) <= padding;
    return u * u + v * v < padding * padding;
  }

  function groundBelow(x, z, maxY = Infinity, removed, baseY) {
    let ground = baseY ?? (this?.heightAt ?? heightAt)(x, z);
    if (this && this.heightAt !== heightAt && this.canOccupy !== canOccupy) return ground;
    for (const body of bodiesAt(x, z)) {
      const top = body.y + body.h;
      if (body.type === "tree" || body.type === "other" || top > maxY + 0.002 || top <= ground ||
          removed?.has(body.index)) continue;
      if (contains(body, x, z, body.type === "stone" ? 0.28 : 0.055)) ground = top;
    }
    return ground;
  }

  function canOccupy(x, z, removed, feet, height = 1.7, padding = 0.28) {
    if (x * x + z * z >= RADIUS * RADIUS) return false;
    const bodies = bodiesAt(x, z);
    if (!bodies.length) return true;
    if (feet === undefined) feet = groundBelow(x, z, heightAt(x, z) + 0.43, removed);
    for (const body of bodies) {
      if (feet >= body.y + body.h - 0.01 || feet + height <= body.y + 0.01 || removed?.has(body.index)) continue;
      // Keep feet near a tread from snagging on the next riser or the edge of a deck.
      const margin = body.type === "deck" ? min(padding, 0.04) : padding;
      if (contains(body, x, z, margin)) return false;
    }
    return true;
  }

  // Test the whole view segment against thin panels as well as round trees and rocks.
  function intersects(body, x, y, z, dx, dy, dz, lengthSq) {
    let near = 0, far = 1;
    if (dy === 0) {
      if (y < body.y || y > body.y + body.h) return false;
    } else {
      const bottom = (body.y - y) / dy, top = (body.y + body.h - y) / dy;
      near = max(near, min(bottom, top));
      far = min(far, max(bottom, top));
      if (far < near) return false;
    }
    const ox = x - body.x, oz = z - body.z;
    if (body.radius) {
      const along = max(near, min(far, -(ox * dx + oz * dz) / lengthSq));
      return (ox + dx * along) ** 2 + (oz + dz * along) ** 2 <= body.radius ** 2;
    }
    for (let axis = 0; axis < 2; axis++) {
      const p = axis ? ox * body.s + oz * body.c : ox * body.c - oz * body.s;
      const delta = axis ? dx * body.s + dz * body.c : dx * body.c - dz * body.s;
      const extent = (axis ? body.d : body.w) * 0.5;
      if (abs(delta) < 1e-7) {
        if (abs(p) > extent) return false;
      } else {
        const a = (-extent - p) / delta, b = (extent - p) / delta;
        near = max(near, min(a, b));
        far = min(far, max(a, b));
        if (far < near) return false;
      }
    }
    return true;
  }

  function clearSight(from, to, eye, end, removed) {
    const dx = to.x - from.x, dz = to.z - from.z, lengthSq = dx * dx + dz * dz;
    if (lengthSq < 0.0001) return true;
    const steps = Math.ceil(Math.sqrt(lengthSq) / 1.5);
    let lastCell;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = from.x + dx * t, z = from.z + dz * t;
      if (i && i < steps && terrainHeight(x, z) > eye + (end - eye) * t) return false;
      const key = cellKey(x, z);
      if (key === lastCell) continue;
      lastCell = key;
      for (const body of collisions.get(key) ?? emptyCell) {
        if (!removed?.has(body.index) && intersects(body, from.x, eye, from.z, dx, end - eye, dz, lengthSq)) return false;
      }
    }
    return true;
  }

  function add(model, x, z, { scale = 1, yaw = 0, y = terrainHeight(x, z), kind = "decor", lit = false, solid = 0 } = {}) {
    const [w, h, d] = dimensions[model] ?? [0.62, 0.35, 0.57];
    const index = props.length;
    const record = [model, x, y, z, scale, yaw, w * scale, h * scale, d * scale, kind, lit, -1, 0, false, model];
    props.push(record);
    if (solid && resourceTypes[model] === "stone") {
      // The lower shelf is both a foothold on large boulders and a wider
      // landing surface. Harvesting the single prop retires both colliders.
      const ledge = record[7] * 0.53;
      block(index, x, z, solid, "stone", { h: ledge });
      block(index, x, z, 0.57 * solid, "stone", { y: y + ledge, h: record[7] - ledge });
    } else if (solid) block(index, x, z, solid, resourceTypes[model] ?? "other");
    if (model === "bridge") bridges.push(record);
    return index;
  }

  function addCache(model, x, z, items, y = heightAt(x, z)) {
    const kind = model === "cache" ? "cache" : "pickup";
    const propIndex = add(model, x, z, { kind, yaw: random() * TAU, y: y + 0.035 });
    caches.push({ x, y, z, propIndex, items });
  }

  const horn = add("cornucopia", 0, 0);
  block(horn, -5.3, -3, 1.1);
  block(horn, 5.3, -3, 1.1);
  block(horn, 0.7, -8.5, 2.1);
  landmarks.push({ x: 0, z: 0, name: "Bronze Cornucopia" });
  for (let i = 0; i < 24; i++) {
    const angle = i * TAU / 24;
    const x = sin(angle) * 18;
    const z = cos(angle) * 18;
    spawns.push({ x, z, yaw: angle + Math.PI });
    add("platform", x, z, { yaw: angle + Math.PI });
  }

  for (const [x, z, weapon, ammo, supply] of [
    [-4.9, 8.65, "spear", {}, { stone: 4, bandage: 1 }], [4.9, 8.65, "hatchet", {}, { arrows: 4, cloth: 2 }],
    [-9.15, -1.75, "shield", {}, { fiber: 3, bandage: 1 }], [9.15, -1.75, "sling", { stone: 5 }, { tinder: 2 }],
    [-3.38, 3, "sword", {}, { cloth: 2, branch: 2 }], [3.10, 3.72, "spear", {}, { fiber: 2, scrap: 2 }],
    [-2.18, -4.06, "bow", { arrows: 8 }, { bandage: 2 }], [2.65, -6.3, "knife", {}, { meal: 2 }],
    [-7.95, -8.82, "sword", {}, { shield: 1, bandage: 1 }], [7.95, -8.82, "bow", { arrows: 3 }, { fiber: 2 }],
    [-4.72, -13.38, "sling", { stone: 5 }, { cloth: 1 }], [4.72, -13.38, "hatchet", {}, { tinder: 2, bandage: 1 }]
  ]) {
    if (hypot(x, z) < 11) add("weapon_table", x, z - 0.6);
    addCache(weapon, x, z, { [weapon]: 1, ...ammo });
    addCache("cache", x + 0.65, z + 1.3, supply);
  }

  for (const [id, x, z, scale, yaw, name] of landmarkSites[arena]) {
    const index = add(id, x, z, { scale, yaw });
    if (id === "sand_arch") {
      for (const side of [-1, 1]) {
        const offset = 3.75 * side * scale;
        block(index, x + cos(yaw) * offset, z - sin(yaw) * offset, 0.96 * scale, "stone", { h: 4.4 * scale });
      }
      block(index, x, z, 0, "deck", { y: props[index][2] + 4.4 * scale, h: 1.4 * scale });
    } else block(index, x, z, 0, "wall");
    landmarks.push({ x, z, name });
  }

  // Keep scenery and collision in lockstep. Every architectural part uses the
  // same local frame, bottom height and extents for rendering and movement.
  function buildSite(kind, x, z, yaw, name) {
    const c = cos(yaw), s = sin(yaw), base = terrainHeight(x, z);
    const point = (u, v) => [x + u * c + v * s, z + v * c - u * s];
    const stone = "wild_masonry", wood = "wild_planks";
    const material = ["keep", "ring", "viaduct", "cavern", "lighthouse"].includes(kind) ? stone : wood;
    function part(u, b, v, w, h, d, model = material, type = "wall", turn = 0) {
      const [px, pz] = point(u, v);
      const i = add(model, px, pz, { y: base + b, yaw: yaw + turn, lit: model === "wild_beacon" });
      const row = props[i];
      row[6] = w; row[7] = h; row[8] = d;
      if (type) block(i, px, pz, 0, type);
    }
    const deck = (u, top, v, w, d, model = material, h = 0.22) => part(u, top - h, v, w, h, d, model, "deck");
    const post = (u, v, top, width = 0.4) =>
      part(u, -0.1, v, width, top + 0.1, width, material === wood ? "wild_pile" : stone);
    const lamp = (u, b, v) => part(u, b, v, 0.48, 0.87, 0.48, "wild_beacon", null);
    const stash = (u, b, v) => addCache("cache", ...point(u, v), { bandage: 1, meal: 1, fiber: 2 }, base + b);
    function stairs(u, v, top, sign, first = 0) {
      const count = Math.ceil((top - first) / 0.33);
      for (let i = 0; i < count; i++) {
        const rise = top - (top - first) * i / count;
        deck(u, rise, v + sign * (i + 0.5) * 0.57, 1.94, 0.58, material, rise - first);
      }
    }
    landmarks.push({ x, z, name });
    if (kind === "ring") {
      // Broken tiers with four cardinal exits, open archways and an outer walk.
      for (let i = 0; i < 24; i++) {
        if (!(i % 6)) continue;
        const angle = TAU * i / 24, a = sin(angle), b = cos(angle);
        for (let j = 0; j < 3; j++) {
          const r = 5.6 + j * 1.08;
          part(a * r, 0, b * r, r * 0.27, 0.31 * (j + 1), 1.14, stone, "deck", angle);
        }
        if (!(i % 2)) {
          const h = i % 8 === 0 ? 2 : 4;
          part(a * 8.9, 0, b * 8.9, 1.08, h, 1.08, stone, "wall", angle);
          part(a * 8.9, h, b * 8.9, 1.42, 0.38, 1.4, stone, "deck", angle);
          lamp(a * 8.9, h + 0.38, b * 8.9);
        }
      }
      stash(-3.5, 0, 0);
    } else if (kind === "viaduct" || kind === "walk") {
      const h = kind === "walk" ? 3 : 3.6;
      for (const u of [-7, 0, 7]) {
        for (const v of [-1.28, 1.28]) post(u, v, h + 0.65, kind === "walk" ? 0.44 : 0.84);
        deck(u, h, 0, 7, 2.9);
        if (kind === "walk") add(arena === 2 ? "snow_fir" : arena === 3 ? "wild_cypress" : "oak",
          ...point(u + 1.9, 3.2), { scale: 1.4, solid: 0.54 });
      }
      for (const dir of [-1, 1]) {
        const u = 6 * dir;
        stairs(u, 1.45 * dir, h, dir);
        part(-u, h, dir * 1.35, 4, 0.68, 0.2);
        lamp(7 * dir, h + 0.65, 1.28 * dir);
      }
      stash(0, h, 0);
    } else if (kind === "cavern") {
      // Through tunnel with staggered side entrances, climbable cut faces and a skylight.
      for (const v of [-6, 0, 6]) {
        for (const dir of [-1, 1]) {
          if (!v && dir < 0) continue;
          part(dir * 3.2, -0.1, v, 2, 3.45, 5.75);
          part(dir * 4.7, 0, v, 1.9, 1.8, 5.1);
          part(dir * 5.95, 0, v, 1.24, 0.85, 4.35);
          if (v) lamp(dir * 1.95, 0, v);
        }
        if (v) deck(0, 4.1, v, 8.9, 6.2, stone, 0.76);
      }
      stash(1.8, 0, 0);
    } else if (kind === "wreck") {
      deck(0, 0.27, 0, 5.5, 15);
      for (const dir of [-1, 1]) {
        part(2.64 * dir, 0, 1.9 * dir, 0.24, 1.36, 10.9);
        post(0, 4 * dir, dir < 0 ? 7.8 : 4.8, 0.38);
        part(0, dir < 0 ? 6 : 3.7, 4 * dir, 5.5, 0.2, 0.22);
        lamp(2.64 * dir, 1.36, 6 * dir);
      }
      deck(0, 2.63, 6, 5.48, 3);
      stairs(1.28, 4.5, 2.63, -1, 0.27);
      stash(-1, 0.27, -2);
    } else if (kind === "tower" || kind === "lighthouse") {
      // Two offset stair flights, a clear lower level and an open lookout.
      for (const u of [-2.4, 2.4]) for (const v of [-2.4, 2.4]) post(u, v, u > 0 && v < 0 ? 6 : 6.8, 0.49);
      deck(0, 3, 0, 5.4, 5.4);
      deck(0, 3, 3.7, 5.4, 2);
      deck(0, 6, 0, 5.4, 5.4);
      stairs(-1, -2.7, 3, -1);
      // The return flight climbs along the side, from the extended first landing.
      deck(3.72, 3, 3.7, 2.06, 2);
      deck(3.72, 6, -2.18, 2.06, 1.6);
      post(4.44, 4.34, 3, 0.38);
      post(4.44, -2.62, 6, 0.38);
      for (let i = 0; i < 10; i++) deck(3.72, 3.3 + i * 0.3, 2.49 - 0.42 * i, 2.02, 0.43);
      for (const u of [-2.4, 2.4]) part(u, 6, 0.68, 0.2, 0.79, 2.9);
      if (kind === "lighthouse") {
        for (const u of [-1.28, 1.28]) for (const v of [-1.28, 1.28]) part(u, 6, v, 0.25, 2.62, 0.25);
        deck(0, 8.78, 0, 3.65, 3.65);
        deck(0, 9.13, 0, 2.6, 2.6, wood, 0.36);
        deck(0, 9.46, 0, 1.7, 1.7, wood, 0.34);
        lamp(0, 6, 0);
        lamp(0, 9.46, 0);
      } else lamp(2.4, 6.8, 2.4);
      stash(0.72, 6, 1);
    } else {
      // Lodge, stilt village or keep. Both doorways stay open even if the
      // adjacent paths are crowded; the upper walk has two independent stairs.
      const pier = kind === "pier", keep = kind === "keep";
      const ground = pier ? 0.33 : 0.2;
      deck(0, ground, 0, 8.8, pier ? 15 : 7.5);
      for (const dir of [-1, 1]) {
        for (const side of [-1, 1]) {
          part(2.72 * side, ground, dir * 3.45, 3.14, 2.85, 0.36);
          post(4.16 * side, dir * 3.45, keep ? 5.24 : 3.74, keep ? 0.88 : 0.42);
          part(dir * 4.13, ground, side * 2.35, 0.43, 2.85, 2.14);
        }
        part(dir * 4.13, ground, 0, 0.4, 0.86, 2.6);
        part(dir * 4.13, 2.46, 0, 0.4, 0.63, 2.6);
        part(0, 2.49, dir * 3.45, 2.64, 0.58, 0.36);
        stairs(1.94 * dir, 3.75 * dir, 3.24, dir, pier ? ground : 0);
        lamp(dir * 4.16, keep ? 5.24 : 3.74, -3.45);
        if (keep) for (const v of [-2, 0, 2]) part(dir * 4.16, 3.24, v, 0.7, 0.95, 1.12);
        if (pier) for (const v of [-7, -5, 5, 7]) post(dir * 4.16, v, 1.24);
      }
      deck(0, 3.24, 0, 8.9, 7.5);
      part(-2.48, ground, 0.54, 1.88, 0.77, 0.91, wood);
      lamp(-2.48, ground + 0.77, 0.54);
      stash(2.5, ground, -1);
    }
    // Stable drinking and foraging spots independent of procedural resources.
    const [sx, sz] = point(-9, -4.6);
    const spring = add("spring", sx, sz, { kind: "water", yaw });
    waterSources.push({ x: sx, z: sz, propIndex: spring, name: "Freshwater spring" });
    for (const dir of [-1, 1]) {
      const [bx, bz] = point(8.4, dir * 5.7);
      const propIndex = add(arena === 2 ? "snow_heath" : "bush", bx, bz, { kind: "vegetation", yaw });
      nodes.push({ x: bx, z: bz, type: "berry", propIndex });
    }
  }
  for (const site of settlements[arena]) buildSite(...site);

  function crossStream(x, z, level, yaw, segments) {
    for (let i = 0; i < segments; i++) {
      const offset = (i - (segments - 1) / 2) * 4.92;
      add("bridge", x + sin(yaw) * offset, z + cos(yaw) * offset, { y: level + 0.34, yaw });
    }
  }

  if (arena === 1 || arena === 2) {
    const x = arena === 1 ? 75 : 94;
    const [z, , level] = basin(arena, x);
    crossStream(x, z, level, 0, arena === 1 ? 3 : 4);
  } else if (!arena) {
    crossStream(74, -5.75, -1.68, 0, 6);
    for (let i = 0; i < 10; i++) {
      const index = add("ruin", (i % 2 ? 1 : -1) * (9 + (i % 3) * 4.1), -43 - floor(i / 2) * 10.5,
        { scale: range(0.84, 1.25), yaw: range(-0.5, 0.5) });
      block(index, props[index][1], props[index][3], 0, "wall");
    }
  }

  const springs = [[-37, 6], [41, -13], [3, -44], [-5, 38]];
  const stoves = [[-31, 16], [40, 19], [-9, -52], [24, 62]];
  for (let district = 1; district <= 4; district++) {
    const near = routeCenter(arena, 48, district);
    const [x, z] = arena ? polar(district, 42 + 2 * district, near + (district % 2 ? 7 : -7)) : springs[district - 1];
    const propIndex = add("spring", x, z, { kind: "water", yaw: district * 0.92 });
    waterSources.push({ x, z, propIndex, name: "Freshwater spring" });
    const [fx, fz] = arena ? polar(district, 33 + 5 * district, near + (district % 2 ? -8 : 7)) : stoves[district - 1];
    add("stove", fx, fz, { kind: "stove", lit: true, yaw: district * 0.65, solid: 0.62 });
    if (district !== 2 && arena < 3) {
      const side = arena === 1 ? 11 : arena === 2 ? -13 : 0;
      const [center, , level] = stream(arena, district, side);
      const [bx, bz] = polar(district, center, side);
      crossStream(bx, bz, level, district === 1 ? Math.PI / 2 : 0, 2);
    }
  }

  const open = (x, z, dryLimit = 0.26) => hypot(x, z) > 22 && hypot(x, z) < RADIUS - 3 &&
    canOccupy(x, z, null, heightAt(x, z)) && surfaceAt(x, z) - heightAt(x, z) < dryLimit;
  // No procedural scenery on playable architecture, bridges, springs or loot.
  // Space solids so even the narrowest generated gaps admit a contestant.
  const safeForNode = (x, z, radius) => {
    if (settlements[arena].some(([, cx, cz]) => (x - cx) ** 2 + (z - cz) ** 2 < 13 ** 2) ||
        bridges.some(([, cx, , cz]) => (x - cx) ** 2 + (z - cz) ** 2 < (3.5 + radius) ** 2)) return false;
    if (!radius) return true;
    const near = (point) => (x - point.x) ** 2 + (z - point.z) ** 2 < (radius + 1.45) ** 2;
    if (waterSources.some(near) || caches.some(near) || wildlife.some(near)) return false;
    // Generation only. Query neighboring cells to avoid one-cell edge cases.
    const gap = radius + 1.12;
    for (const sx of [-gap, gap]) for (const sz of [-gap, gap]) {
      for (const b of bodiesAt(x + sx, z + sz)) if (contains(b, x, z, gap)) return false;
    }
    return true;
  };

  for (let district = 1; district <= 4; district++) {
    const cacheSide = routeCenter(arena, 28, district) + (district % 2 ? 2.5 : -2.5);
    const [cacheX, cacheZ] = polar(district, 28, cacheSide);
    const startingItems = [{ spear: 1, fiber: 2 }, { hatchet: 1, bandage: 1 },
      { spear: 1, cloth: 1 }, { hatchet: 1, bandage: 1 }][district - 1];
    addCache("cache", cacheX, cacheZ, startingItems);
    const models = regionalModels[arena][district - 1];
    const density = arena === 4 ? 630 : arena === 3 ? 420 : 320;
    for (let i = 0; i < density; i++) {
      const f = range(25, 201);
      const [x, z] = polar(district, f, range(-f, f));
      if (hypot(x - cacheX, z - cacheZ) < 2.6 || !open(x, z)
          || pathAt(arena, x, z, hypot(x, z), f, district < 3 ? z : x, district) > 0.61) continue;
      const model = models[floor(random() * models.length)];
      const type = resourceTypes[model];
      const plant = type === "berry" || type === "fiber";
      const scale = range(0.68, 1.31);
      const [w, , d] = dimensions[model];
      const solid = type === "tree" ? scale * w * 0.5 : type === "stone" ? scale * min(w, d) * 0.45 : 0;
      if (!safeForNode(x, z, solid)) continue;
      const propIndex = add(model, x, z, { scale, kind: plant ? "vegetation" : "decor", yaw: random() * TAU, solid });
      if (type && (!plant || i % 3 === 0)) nodes.push({ x, z, propIndex, type });
    }
    for (let i = 0; i < 12; i++) {
      const f = i === 0 ? 25 : i === 1 ? 32 : range(34, 184);
      const side = i < 2 ? routeCenter(arena, f, district) + (i ? -3 : 3) : range(-0.56 * f, 0.56 * f);
      const [cx, cz] = polar(district, f, side);
      const supplies = [["branch", 4], ["stone", 4], ["fiber", 3], ["tinder", 2], ["cloth", 2], ["scrap", 2]];
      for (const [item, count] of supplies) {
        for (let attempt = 0; attempt < 6; attempt++) {
          const x = cx + range(-3.6, 3.6);
          const z = cz + range(-3.6, 3.6);
          if (!open(x, z) || settlements[arena].some(([, sx, sz]) => (x - sx) ** 2 + (z - sz) ** 2 < 12 ** 2)) continue;
          addCache(item, x, z, { [item]: count });
          break;
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const f = range(32, 176);
      const [x, z] = polar(district, f, range(-0.42 * f, 0.42 * f));
      if (!open(x, z)) continue;
      const model = ["hare", "hen", "grazer"][i % 3];
      wildlife.push({ model, x, z, yaw: random() * TAU, health: [17, 16, 52][i % 3] });
    }
  }

  const rare = seededRandom((seed >>> 0) ^ (arena * 1009) ^ 0x43bc27);
  const fieldSites = caches.filter(cache => cache.items.scrap && hypot(cache.x, cache.z) >= 42 && hypot(cache.x, cache.z) <= 118);
  if (rare() < 1 / 3 && fieldSites.length) {
    const site = fieldSites[floor(rare() * fieldSites.length)];
    site.items = { crossbow: 1, bolts: 4 };
    props[site.propIndex][14] = props[site.propIndex][0] = "crossbow";
  }

  return { arena, radius: RADIUS, terrain, props, landmarks, caches, nodes, waterSources, wildlife,
    spawns, heightAt, surfaceAt, zoneAt, canOccupy, clearSight, bodiesAt, groundBelow, random };
}
