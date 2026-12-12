import {dragonFrames} from './dragon-frames.js';
import {atlasPoses} from './directional-art.js';

// Octant callers without an animation sample use the first breath pose.
// The live renderer supplies the exact wing phase and intermediate bearing.
const poses=atlasPoses('dragon'),strike=poses.indexOf('strike');
export const dragonMouthOffsets=Array.from({length:8},(_,i)=>dragonFrames.cells[i*2*poses.length+strike][6]);
