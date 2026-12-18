// Shared by the simulation, packet bounds and instanced render buffers.
// Four party seats are separate from the reusable undead IDs 100..159.
export const MAX_HORDE=60;
export const LAST_UNDEAD=100+MAX_HORDE-1;
export const MAX_BODIES=MAX_HORDE+4;
export function waveCapacity(wave,quality='high'){
  const start=({low:15,medium:25,high:40,ultra:40})[quality]??25;
  const rise=Math.min(10,Math.max(0,wave-10));
  return start+Math.floor((MAX_HORDE-start)*rise/10);
}
