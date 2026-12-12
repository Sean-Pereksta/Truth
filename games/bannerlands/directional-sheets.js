import {atlasPoses} from './directional-art.js';
import {dragonFrames,dragonDetails} from './dragon-frames.js';
import {heroGeometry} from './hero-geometry.js';

// Painted battlefield sheets. Anchors and dimensions are source pixels.
export const directionalSheets={
  "infantry": {
    "src": "assets/directions/infantry.webp",
    "kit": "sword",
    "w": 134,
    "h": 77,
    "ax": 67,
    "ay": 75,
    "tint": true
  },
  "archer": {
    "src": "assets/directions/archer.webp",
    "kit": "bow",
    "w": 106,
    "h": 77,
    "ax": 62,
    "ay": 75,
    "tint": true
  },
  "cavalry": {
    "src": "assets/directions/cavalry.webp",
    "kit": "rider",
    "w": 401,
    "h": 120,
    "ax": 200,
    "ay": 118,
    "tint": true
  },
  "siege": {
    "src": "assets/directions/siege.webp",
    "kit": "catapult",
    "w": 226,
    "h": 149,
    "ax": 113,
    "ay": 147,
    "tint": true
  },
  "hero-wolf": {
    "src": "assets/directions/hero-wolf.webp",
    "kit": "sword",
    "tint": false
  },
  "hero-lion": {
    "src": "assets/directions/hero-lion.webp",
    "kit": "sword",
    "tint": false
  },
  "hero-dragon": {
    "src": "assets/directions/hero-dragon.webp",
    "kit": "greatsword",
    "tint": false
  },
  "hero-stag": {
    "src": "assets/directions/hero-stag.webp",
    "kit": "hammer",
    "tint": false
  },
  "hero-rose": {
    "src": "assets/directions/hero-rose.webp",
    "kit": "glaive",
    "tint": false
  },
  "hero-sun": {
    "src": "assets/directions/hero-sun.webp",
    "kit": "spear-shield",
    "tint": false
  },
  "hero-kraken": {
    "src": "assets/directions/hero-kraken.webp",
    "kit": "axes",
    "tint": false
  },
  "hero-falcon": {
    "src": "assets/directions/hero-falcon.webp",
    "kit": "crossbow",
    "tint": false
  },
  "hero-flayed": {
    "src": "assets/directions/hero-flayed.webp",
    "kit": "greatsword",
    "tint": false
  },
  "hero-bridge": {
    "src": "assets/directions/hero-bridge.webp",
    "kit": "crossbow",
    "tint": false
  },
  "hero-bear": {
    "src": "assets/directions/hero-bear.webp",
    "kit": "axe",
    "tint": false
  },
  "hero-fish": {
    "src": "assets/directions/hero-fish.webp",
    "kit": "sword",
    "tint": false
  },
  "hero-frog": {
    "src": "assets/directions/hero-frog.webp",
    "kit": "spear",
    "tint": false
  },
  "hero-beacon": {
    "src": "assets/directions/hero-beacon.webp",
    "kit": "hammer",
    "tint": false
  },
  "hero-huntsman": {
    "src": "assets/directions/hero-huntsman.webp",
    "kit": "bow",
    "tint": false
  },
  "hero-bone": {
    "src": "assets/directions/hero-bone.webp",
    "kit": "club",
    "tint": false
  },
  "winter_guard": {
    "src": "assets/directions/winter_guard.webp",
    "kit": "sword",
    "w": 117,
    "h": 77,
    "ax": 59,
    "ay": 75,
    "tint": false
  },
  "gilded_crossbow": {
    "src": "assets/directions/gilded_crossbow.webp",
    "kit": "crossbow",
    "w": 116,
    "h": 77,
    "ax": 59,
    "ay": 75,
    "tint": false
  },
  "dragonfire_acolyte": {
    "src": "assets/directions/dragonfire_acolyte.webp",
    "kit": "firepot",
    "w": 102,
    "h": 76,
    "ax": 58,
    "ay": 74,
    "tint": false
  },
  "storm_rider": {
    "src": "assets/directions/storm_rider.webp",
    "kit": "rider",
    "w": 450,
    "h": 118,
    "ax": 225,
    "ay": 116,
    "tint": false
  },
  "thorn_lancer": {
    "src": "assets/directions/thorn_lancer.webp",
    "kit": "rider",
    "w": 456,
    "h": 115,
    "ax": 228,
    "ay": 113,
    "tint": false
  },
  "dune_skirmisher": {
    "src": "assets/directions/dune_skirmisher.webp",
    "kit": "javelin",
    "w": 133,
    "h": 80,
    "ax": 66,
    "ay": 78,
    "tint": false
  },
  "ironborn_reaver": {
    "src": "assets/directions/ironborn_reaver.webp",
    "kit": "axes",
    "w": 96,
    "h": 76,
    "ax": 48,
    "ay": 74,
    "tint": false
  },
  "vale_sentinel": {
    "src": "assets/directions/vale_sentinel.webp",
    "kit": "crossbow",
    "w": 101,
    "h": 77,
    "ax": 47,
    "ay": 75,
    "tint": false
  },
  "dread_pike": {
    "src": "assets/directions/dread_pike.webp",
    "kit": "pike",
    "w": 360,
    "h": 87,
    "ax": 180,
    "ay": 85,
    "tint": false
  },
  "bridge_warden": {
    "src": "assets/directions/bridge_warden.webp",
    "kit": "spear-shield",
    "w": 248,
    "h": 88,
    "ax": 124,
    "ay": 86,
    "tint": false
  },
  "bear_mauler": {
    "src": "assets/directions/bear_mauler.webp",
    "kit": "maul",
    "w": 124,
    "h": 78,
    "ax": 62,
    "ay": 76,
    "tint": false
  },
  "river_ranger": {
    "src": "assets/directions/river_ranger.webp",
    "kit": "bow",
    "w": 122,
    "h": 80,
    "ax": 63,
    "ay": 78,
    "tint": false
  },
  "crannog_hunter": {
    "src": "assets/directions/crannog_hunter.webp",
    "kit": "bow",
    "w": 125,
    "h": 77,
    "ax": 63,
    "ay": 75,
    "tint": false
  },
  "beacon_engineer": {
    "src": "assets/directions/beacon_engineer.webp",
    "kit": "ballista",
    "w": 226,
    "h": 115,
    "ax": 113,
    "ay": 113,
    "tint": false
  },
  "hill_huntsman": {
    "src": "assets/directions/hill_huntsman.webp",
    "kit": "bow",
    "w": 132,
    "h": 82,
    "ax": 66,
    "ay": 80,
    "tint": false
  },
  "freefolk_berserker": {
    "src": "assets/directions/freefolk_berserker.webp",
    "kit": "axe",
    "w": 111,
    "h": 80,
    "ax": 58,
    "ay": 78,
    "tint": false
  },
  "shield_bearer-dragon": {
    "src": "assets/directions/shield_bearer-dragon.webp",
    "kit": "tower-shield",
    "w": 107,
    "h": 76,
    "ax": 54,
    "ay": 74,
    "tint": false
  },
  "shield_bearer-lion": {
    "src": "assets/directions/shield_bearer-lion.webp",
    "kit": "tower-shield",
    "w": 114,
    "h": 76,
    "ax": 57,
    "ay": 74,
    "tint": false
  },
  "shield_bearer-rose": {
    "src": "assets/directions/shield_bearer-rose.webp",
    "kit": "tower-shield",
    "w": 96,
    "h": 77,
    "ax": 48,
    "ay": 75,
    "tint": false
  },
  "shield_bearer-wolf": {
    "src": "assets/directions/shield_bearer-wolf.webp",
    "kit": "tower-shield",
    "w": 111,
    "h": 77,
    "ax": 56,
    "ay": 75,
    "tint": false
  },
  "winter_pikeman": {
    "src": "assets/directions/winter_pikeman.webp",
    "kit": "pike",
    "w": 324,
    "h": 89,
    "ax": 162,
    "ay": 87,
    "tint": false
  },
  "thornwall_pikeman": {
    "src": "assets/directions/thornwall_pikeman.webp",
    "kit": "pike",
    "w": 344,
    "h": 83,
    "ax": 172,
    "ay": 81,
    "tint": false
  },
  "lance_champion-bear": {
    "src": "assets/directions/lance_champion-bear.webp",
    "kit": "rider",
    "w": 376,
    "h": 128,
    "ax": 188,
    "ay": 126,
    "tint": false
  },
  "lance_champion-sun": {
    "src": "assets/directions/lance_champion-sun.webp",
    "kit": "rider",
    "w": 414,
    "h": 118,
    "ax": 207,
    "ay": 116,
    "tint": false
  },
  "lance_champion-falcon": {
    "src": "assets/directions/lance_champion-falcon.webp",
    "kit": "rider",
    "w": 430,
    "h": 121,
    "ax": 215,
    "ay": 119,
    "tint": false
  },
  "trebuchet": {
    "src": "assets/directions/trebuchet.webp",
    "kit": "trebuchet",
    "w": 306,
    "h": 224,
    "ax": 153,
    "ay": 222,
    "tint": true
  },
  "giant": {
    "src": "assets/directions/giant.webp",
    "kit": "club",
    "w": 216,
    "h": 124,
    "ax": 108,
    "ay": 122,
    "tint": false
  },
  "sharpshooter": {
    "src": "assets/directions/sharpshooter.webp",
    "kit": "crossbow",
    "w": 114,
    "h": 79,
    "ax": 61,
    "ay": 77,
    "tint": false
  },
  "stormbreaker": {
    "src": "assets/directions/stormbreaker.webp",
    "kit": "hammer",
    "w": 116,
    "h": 85,
    "ax": 58,
    "ay": 83,
    "tint": false
  },
  "saltwind_axethrower": {
    "src": "assets/directions/saltwind_axethrower.webp",
    "kit": "axe",
    "w": 105,
    "h": 76,
    "ax": 48,
    "ay": 74,
    "tint": false
  },
  "tollhouse_crossbow": {
    "src": "assets/directions/tollhouse_crossbow.webp",
    "kit": "crossbow",
    "w": 118,
    "h": 78,
    "ax": 60,
    "ay": 76,
    "tint": false
  },
  "crannog_spearhand": {
    "src": "assets/directions/crannog_spearhand.webp",
    "kit": "spear",
    "w": 177,
    "h": 87,
    "ax": 88,
    "ay": 85,
    "tint": false
  },
  "hornhill_halberdier": {
    "src": "assets/directions/hornhill_halberdier.webp",
    "kit": "glaive",
    "w": 192,
    "h": 90,
    "ax": 96,
    "ay": 88,
    "tint": false
  },
  "sun_horse_archer": {
    "src": "assets/directions/sun_horse_archer.webp",
    "kit": "horse-bow",
    "w": 171,
    "h": 112,
    "ax": 86,
    "ay": 110,
    "tint": false
  },
  "dragon": {
    "src": "assets/directions/dragon.webp",
    "kit": "dragon",
    "packed": dragonFrames,
    "details": dragonDetails,
    "detailSources": [
      'assets/dragon/dragon-detail-0.webp',
      'assets/dragon/dragon-detail-1.webp',
      'assets/dragon/dragon-detail-2.webp',
      'assets/dragon/dragon-detail-3.webp'
    ],
    "worldScale": dragonFrames.scale,
    "ay": 206,
    "tint": false
  }
};

// Direction and pose offsets calibrated in source pixels against the torso,
// horse body or siege chassis. Keep authored foot lift and weapon motion.
// An idle offset also sets the default for the other poses in that direction.
const horizontalAnchors={
  infantry:{
    0:{walk0:3,walk3:-7,strike:10},
    1:{walk0:7,walk1:-4,walk2:-6,wind:-5},
    2:{walk3:-7,strike:4},
    3:{walk0:-7,walk1:4,walk2:6,wind:5},
    4:{walk0:-4,walk3:6,strike:-10},
    6:{walk1:-5,walk2:-5,wind:4},
  },
  archer:{
    0:{walk1:7,walk3:8,hit:7},
    1:{walk0:8,walk1:-5,walk2:-6,aim:-4,load0:-4,load1:-5,load3:-5,load4:-4},
    2:{walk0:7,walk3:6,wind:3},
    3:{walk0:-8,walk1:5,walk2:6,aim:4,load0:4,load1:5,load3:5,load4:4},
    4:{walk1:-7,walk3:-8,hit:-7},
    5:{walk1:-12,walk2:-12,aim:-12,load0:-12,load1:-12,load2:-12,load3:-12,load4:-12},
    6:{walk1:3,walk2:3,load0:3,load1:3,load2:3,load3:3,load4:3},
    7:{walk1:12,walk2:12,aim:12,load0:12,load1:12,load3:12,load4:12},
  },
  cavalry:{
    0:{walk0:26,walk1:24,walk3:23,strike:30,recover:24,hit:18},
    1:{walk1:10,walk2:-18},
    2:{walk2:-5},
    3:{walk1:-10,walk2:18},
    4:{walk0:-26,walk1:-24,walk3:-23,strike:-30,recover:-24,hit:-18},
    5:{walk1:-10,walk2:-10},
    7:{walk1:9,walk2:10},
  },
  siege:{
    0:{idle:52,walk2:44,walk3:19,wind:32,strike:34,recover:32,deploy2:32,deployed:32},
    2:{idle:20,walk0:23},
    4:{idle:-52,walk1:-48,walk2:-42,walk3:-18,wind:-32,strike:-33,recover:-32,deploy2:-32,deployed:-32},
    5:{walk1:-5,walk2:-10},
    6:{idle:-10,walk2:-5},
    7:{walk1:4,walk2:10,strike:4},
  },
  winter_guard:{
    0:{walk1:8,walk2:10,recover:4},
    1:{strike:5},
    2:{walk0:6,walk3:5,wind:-4,strike:5,hit:4},
    3:{strike:-5},
    4:{walk1:-8,walk2:-10,recover:-4},
    5:{walk1:-12,walk2:-12},
    6:{strike:-5},
    7:{walk1:12,walk2:12},
  },
  gilded_crossbow:{
    0:{walk1:4,walk3:8},
    2:{walk1:-4,walk2:-5,load0:-4,load1:-4,load2:-3,load3:-4,load4:-4},
    3:{load1:9,walk1:9,walk2:9,aim:9,load0:9,load2:9,load3:9,load4:9},
    4:{walk1:-4,walk3:-8},
    6:{walk1:7,walk2:7,aim:7,load0:6,load1:6,load2:5,load3:6,load4:6},
    1:{walk1:-9,walk2:-9,aim:-9,load0:-9,load1:-9,load2:-9,load3:-9,load4:-9},
    5:{walk1:-9,walk2:-9,aim:-9,load0:-9,load1:-9,load2:-9,load3:-9,load4:-9},
    7:{walk1:9,walk2:9,aim:9,load0:9,load1:9,load2:9,load3:9,load4:9},
  },
  dragonfire_acolyte:{
    0:{walk1:5,walk3:7,hit:6},
    2:{walk0:8,walk1:5,walk2:4},
    4:{walk1:-6,walk3:-8,hit:-6},
    6:{walk1:-4,walk2:-4},
  },
  storm_rider:{
    1:{walk0:10,walk1:22,walk2:23},
    2:{walk1:-6,walk2:-6},
    3:{walk0:-10,walk1:-22,walk2:-23},
    5:{walk1:-16,walk2:-16},
    6:{walk1:6,walk2:7},
    7:{walk1:16,walk2:17},
  },
  thorn_lancer:{
    0:{walk0:-15,hit:-27},
    1:{walk0:10,walk1:-11,walk2:-13},
    3:{walk0:-10,walk1:11,walk2:13},
    4:{walk0:15,hit:27},
    5:{walk1:-13,walk2:-15},
    6:{walk0:-7,walk3:-7},
    7:{walk1:13,walk2:15},
  },
  dune_skirmisher:{
    0:{walk2:7},
    2:{walk0:12,walk1:10,walk2:9},
    4:{walk1:-4,walk2:-7},
    6:{walk1:8,walk2:8},
  },
  ironborn_reaver:{
    0:{walk1:-4,walk2:-4},
    1:{walk1:-6,walk2:-7,wind:-4},
    2:{walk1:-5,walk2:-6,wind:-4,strike:5},
    3:{walk1:5,walk2:7,strike:-6},
    4:{walk1:4,walk2:4},
    5:{walk2:-12},
    6:{walk0:-8,wind:3},
    7:{walk2:12},
  },
  vale_sentinel:{
    0:{walk0:11,walk2:4,walk3:12},
    2:{walk0:6,walk1:4,walk2:4,walk3:6,aim:4,load0:4,load1:3,load3:4,load4:4},
    4:{walk0:-11,walk2:-4,walk3:-12},
    5:{walk1:-9,walk2:-9,aim:-9,load0:-8,load1:-8,load2:-8,load3:-8,load4:-8},
    6:{walk0:-6,walk1:-4,walk2:-4,aim:-4,load0:-4,load3:-4,load4:-4},
    7:{walk1:9,walk2:9,aim:8,load0:8,load1:8,load2:8,load3:8,load4:8},
  },
  dread_pike:{
    0:{walk0:4,walk1:10,walk2:-4},
    1:{walk0:13,walk2:-4,walk3:13},
    2:{walk0:11,walk3:10},
    3:{walk0:-13,walk2:4,walk3:-13},
    4:{walk0:-3,walk1:-10,walk2:4,walk3:-14},
  },
  bridge_warden:{
    0:{walk1:10,recover:11,hit:7},
    2:{walk0:8,walk1:3,walk2:3,walk3:8},
    4:{walk1:-10,recover:-12,hit:-7},
    5:{walk1:-5,walk2:-4},
    6:{walk0:-8,walk1:-3,walk2:-3,walk3:-4},
    7:{walk1:5,walk2:4},
  },
  bear_mauler:{
    1:{strike:5},
    2:{walk1:-5,walk2:-5,wind:-4,strike:4},
    3:{strike:-5},
    4:{recover:-10},
    5:{walk1:-5,walk2:-5},
    6:{walk0:-12,walk3:-12},
    7:{walk1:4,walk2:5},
  },
  river_ranger:{
    0:{walk2:10},
    2:{walk0:8,walk3:8,wind:3},
    4:{walk2:-10},
    5:{load1:-6,load2:-6},
    6:{walk1:3,walk2:3,aim:3,load0:3,load1:3,load2:3,load3:3,load4:3},
    7:{walk2:6,load1:6,load2:6},
  },
  crannog_hunter:{
    0:{walk3:-5,hit:-5},
    2:{walk1:-7,walk2:-7,aim:-7,load0:-8,load1:-7,load2:-7,load3:-7,load4:-8},
    3:{strike:3},
    4:{walk3:5,hit:5},
    5:{load1:-4,load2:-5,load3:-3,load4:-3},
    6:{walk3:3,hit:3},
    7:{load1:4,load2:5,load3:3,load4:3},
  },
  beacon_engineer:{
    0:{idle:-17,walk1:-14,walk2:-8,walk3:-13,recover:-12},
    1:{idle:-15,walk1:-18,walk2:-19},
    2:{walk0:22,walk1:-22,walk2:-26,walk3:10},
    3:{idle:15,walk1:18},
    4:{idle:17,walk1:14,walk2:9,walk3:12,recover:12},
    5:{idle:-40},
    6:{idle:4},
    7:{idle:40},
  },
  hill_huntsman:{
    0:{walk0:8,walk2:-3,strike:-10,hit:6},
    1:{load2:-13},
    2:{walk1:-10,walk2:-12,aim:-10,load0:-10,load1:-10,load2:-9,load3:-10,load4:-10},
    3:{load2:13},
    4:{walk0:-9,hit:-7},
    5:{aim:-12},
    6:{walk0:-8,walk3:-7},
    7:{aim:12},
  },
  freefolk_berserker:{
    0:{wind:6},
    1:{walk0:12},
    2:{walk0:3,strike:5},
    3:{walk0:-12},
    4:{wind:-7,recover:-6},
    6:{strike:-4},
  },
  'shield_bearer-dragon':{
    0:{walk1:5,walk3:6,recover:5},
    1:{walk0:9,walk2:-3,walk3:5,wind:-5},
    2:{walk0:5,strike:6},
    3:{walk0:-9,walk2:3,walk3:-5,wind:5,strike:-7},
    4:{walk1:-5,walk3:-6,recover:-5},
    5:{walk1:-9,walk2:-9},
    6:{walk0:-10,walk1:-8,walk2:-8,wind:4},
    7:{walk1:8,walk2:9},
  },
  'shield_bearer-lion':{
    0:{walk0:8,walk1:8,walk2:-4,walk3:3,strike:-3,recover:-3},
    1:{walk0:10,walk3:5,wind:-5,strike:5},
    2:{walk0:5,walk3:-6,strike:5},
    3:{walk0:-10,walk3:-5,strike:-5},
    4:{walk0:-8,walk1:-8,walk2:4,walk3:-3,strike:3,recover:3},
    6:{walk0:-10,walk1:-8,walk2:-8,wind:3},
    7:{walk1:9,walk2:9},
  },
  'shield_bearer-rose':{
    0:{strike:-6},
    1:{walk0:9,walk3:10,strike:6},
    2:{walk0:4,strike:6},
    3:{walk0:-9,walk3:-10,wind:8,strike:-6},
    4:{strike:6},
    6:{walk0:-10,walk1:-8,walk2:-8,wind:4},
  },
  'shield_bearer-wolf':{
    1:{strike:5},
    2:{walk0:10,walk1:5,walk2:5,walk3:10,wind:-4},
    3:{strike:-5},
    6:{walk0:-10,walk3:-6,wind:4},
  },
  winter_pikeman:{
    0:{walk1:4},
    4:{walk1:-4},
    6:{walk1:8,walk2:9},
  },
  thornwall_pikeman:{
    0:{walk1:12,walk2:10},
    1:{walk0:5,walk1:-4,walk2:-6},
    2:{walk0:9,walk1:7,walk2:6,walk3:9},
    3:{walk0:-5,walk1:4,walk2:6},
    4:{walk1:-12,walk2:-9},
    6:{walk0:-4,walk3:-4},
  },
  'lance_champion-bear':{
    0:{walk0:11,walk1:18,walk2:14,walk3:26,strike:-14,recover:17,hit:14},
    4:{walk0:-11,walk1:-18,walk2:-14,walk3:-26,strike:15,recover:-17,hit:-14},
    5:{walk1:-19,walk2:-22},
    7:{walk1:20,walk2:22},
  },
  'lance_champion-sun':{
    0:{walk0:-24,walk1:-6,walk2:-10,walk3:-14,recover:-9},
    1:{walk1:30},
    3:{walk1:-31},
    4:{walk0:24,walk1:6,walk2:10,walk3:15,recover:10},
    5:{walk2:-16},
    7:{walk2:16},
  },
  'lance_champion-falcon':{
    0:{walk3:-34,recover:13},
    1:{walk0:10,walk1:8,walk2:8},
    3:{walk0:-10,walk2:-8},
    4:{walk3:34,recover:-13},
  },
  trebuchet:{
    0:{idle:-10,wind:-5,deploy2:-5,deployed:-5},
    1:{wind:-10,strike:-5,recover:-9,deploy2:-10,deployed:-10},
    2:{idle:8,wind:3,strike:1,recover:1,deploy2:3,deployed:3},
    3:{wind:10,strike:6,recover:9,deploy2:9,deployed:9},
    4:{idle:10,wind:7,deploy2:7,deployed:7},
    5:{wind:-9,strike:-7,recover:-8,deploy2:-7,deployed:-8},
    6:{idle:4,wind:-2,strike:0,recover:-1,deploy2:-1,deployed:-1},
    7:{wind:9,strike:8,recover:8,deploy2:8,deployed:8},
  },
  giant:{
    0:{walk1:16,walk3:16,hit:14},
    1:{strike:7,hit:-3},
    3:{strike:-7,hit:3},
    4:{walk1:-16,walk3:-16,hit:-14},
    6:{walk0:-3,strike:-7},
  },
  sharpshooter:{
    0:{walk0:10,walk3:9},
    1:{walk1:-5,walk2:-5,aim:-4,load0:-4,load3:-5,load4:-4},
    2:{walk0:8,walk3:8,wind:3},
    3:{walk1:5,walk2:5,aim:4,load0:5,load3:5,load4:4},
    4:{walk0:-10,walk3:-8},
    5:{load1:-3,load2:-3},
    6:{walk1:6,walk2:6,aim:5,load0:5,load1:5,load2:5,load3:5,load4:6},
    7:{load1:3,load2:3},
  },
  stormbreaker:{
    0:{walk3:3,wind:-4,hit:3},
    1:{walk1:-14,walk2:-14,strike:3},
    2:{walk0:12,walk1:4,walk3:11},
    3:{walk1:14,walk2:14,strike:-3},
    4:{wind:4,strike:6},
    6:{walk0:-11,walk3:-11},
  },
  saltwind_axethrower:{
    0:{walk1:-7,walk3:-6,strike:-6,recover:11,hit:-5},
    1:{walk0:9,walk3:10,wind:-3},
    2:{walk0:8,walk1:5,walk2:5,walk3:8,wind:-4},
    3:{walk0:-9,walk3:-10},
    4:{walk1:6,walk3:7,strike:6,recover:-11,hit:6},
    6:{walk1:-3,wind:3},
  },
  tollhouse_crossbow:{
    1:{walk0:10,walk2:-5,wind:3,load0:-4,load3:-3,load4:-4},
    2:{walk0:11,walk1:6,walk2:7,aim:7,load0:6,load1:8,load2:7,load3:8,load4:6},
    3:{walk0:-10,walk2:5,load0:3,load3:3},
    4:{hit:-10},
    5:{walk1:-3,aim:-3,load0:-3,load1:-4,load2:-4,load3:-4,load4:-3},
    6:{walk1:8,walk2:8,aim:8,load0:8,load1:8,load2:7,load3:8,load4:8},
    7:{walk1:3,walk2:3,aim:3,load0:3,load1:4,load2:4,load3:4,load4:3},
  },
  crannog_spearhand:{
    0:{recover:7},
    1:{walk0:12,walk3:14},
    2:{walk0:10,walk3:10},
    3:{walk0:-12,walk3:-14},
    4:{recover:-7},
    5:{walk1:-4,walk2:-4},
    6:{walk1:5,walk2:5},
    7:{walk1:4,walk2:4},
  },
  hornhill_halberdier:{
    0:{walk1:5},
    2:{walk0:14,walk1:10,walk2:10,walk3:13},
    4:{walk1:-5},
    5:{walk1:3},
    6:{walk1:6,walk2:6},
    7:{walk1:-3,walk2:-3},
  },
  sun_horse_archer:{
    0:{walk1:-10,walk2:-10,walk3:-15,wind:-4,strike:-5,recover:-5,hit:-12,aim:-4},
    1:{walk0:8,walk1:-17,walk2:-21,aim:-15,load0:-15,load1:-14,load2:-16,load3:-14,load4:-15},
    3:{walk0:-8,walk1:17,walk2:22,aim:15,load0:15,load1:14,load2:16,load3:16,load4:16},
    4:{walk1:10,walk2:10,walk3:15,wind:4,strike:5,recover:5,hit:12,aim:4},
    5:{load1:-8,load2:-8,load3:-7},
    7:{load1:8,load2:8,load3:8},
  },
};

for(const [id,headings] of Object.entries(horizontalAnchors)){
  const definition=directionalSheets[id];
  const poses=atlasPoses(definition.kit,id.startsWith('hero-'));
  const anchors=definition.anchors=[];
  for(const [heading,offsets] of Object.entries(headings)){
    const row=anchors[heading]=[];
    for(const [column,pose] of poses.entries()){
      const offset=offsets[pose]??offsets.idle;
      if(offset)row[column]={x:definition.ax+offset,y:definition.ay};
    }
  }
}

// The hero rig follows the moving hand, cape and standard. Cropped cells
// preserve the ground pivot on each heading, including during a fall.
for(const [house,[w,h,ground]] of Object.entries(heroGeometry)){
  const d=directionalSheets['hero-'+house],count=ground.length/8;
  const anchors=Array.from({length:8},(_,heading)=>
    ground.slice(heading*count,(heading+1)*count).map(xy=>({x:xy>>8,y:xy&255})));
  Object.assign(d,{w,h,ax:anchors[0][0].x,ay:anchors[0][0].y,worldScale:.615,anchors});
}
