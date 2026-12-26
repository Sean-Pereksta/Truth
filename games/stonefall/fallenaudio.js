// Reuse the soundscape's cached samples and voice limit. Low drum and choir
// pitches give larger creatures weight, with a short warning on each windup.
const calls = {
  forgotten: ['death',.89], ravenous: ['hurt',1.41], crawler: ['step',1.58],
  climber: ['jump',1.24], legionary: ['switch',.63], screamer: ['bird',.57],
  brute: ['death',.62], plaguebearer: ['jump',.46], shadow: ['bird',.32],
  warden: ['drum',.67], minotaur: ['death',.52], pharaoh: ['spawn',.67],
  hydra: ['bird',.24], underworld: ['death',.39],
  spider:['bird',1.38],hookmaster:['switch',.45],shieldbearer:['impact',.72],
  necromancer:['spawn',.57],executioner:['death',.69],burrower:['drum',.91],
  mimic:['switch',1.51],banshee:['bird',.84],colossus:['drum',.56],
  champion:['switch',.42],king:['impact',.44],queen:['bird',.36],
  bone:['death',.57],sickle:['jump',.44],specter:['spawn',.48],
  legion:['drum',.58],dragon:['hurt',.29],death:['death',.31]
};
const resonance = {
  Thunderstone: ['drum',1.43], 'Phoenix Sling':['bird',1.1],
  'Club of Atlas':['impact',.62], 'Obsidian Meteor':['death',1.2],
  'Frostbound Stone':['count',1.76], 'Echoing Fang':['switch',.86],
  "Sun God's Wrath":['start',.88], 'The Eye of Ra':['spawn',1.36]
};

export function fallenSound(sound,e,m,me) {
  if (!m.zstate || !sound.ctx || !sound.timer || sound.voices.size>=22) return;
  const source=m.actor(e.by);
  if (!source) return;
  const undead=source.isZombie;
  if (undead ? !['spawn','shot'].includes(e.type) : e.type!=='hit') return;
  const voice=undead ? calls[source.kind] : resonance[source.relic];
  if (!voice) return;
  const now=sound.ctx.currentTime;
  if(source.kind==='banshee'&&m.zstate.hazards.some(f=>f.kind==='wail'&&f.owner===me.id)){
    // Duck arena sounds for the same short span as the vignette, leaving
    // the user's own output volume and accessibility settings untouched.
    sound.bus?.gain.setTargetAtTime(.32,now,.055);
    sound.bus?.gain.setTargetAtTime(1,now+1.29,.13);
  }
  const key=undead ? 'undead' : 'oracle';
  if (now-sound.last.get(key)<.15 && !source.boss) return;
  sound.last.set(key,now);
  const dx=e.x-me.x,dz=e.z-me.z,r=Math.hypot(dx,dz);
  const pan=Math.max(-1,Math.min(1,(Math.cos(me.yaw)*dx-Math.sin(me.yaw)*dz)/Math.max(1,r)));
  const vol=(source.boss?.93:.57)/(1+(r/11)**1.5);
  const [sample,pitch]=voice;
  sound._voice(sample,0,now,vol,pan,pitch);
  if (source.boss || source.kind==='screamer' || source.relic==='Echoing Fang')
    sound._voice(sample,0,now+.16,vol*.52,pan,pitch*.84);
}
