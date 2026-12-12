// "March of the Crown" in D Dorian. Each cell is an eighth note. The same
// harmonic clock drives the quiet road tune and the siege drums, so panning
// across a battle never restarts a track or leaves the two scores out of sync.
const progression=[
  [50,53,57,62],[48,52,55,60],[43,47,50,55],[50,53,57,62],
  [45,48,52,57],[48,52,55,60],[43,47,50,55],[50,53,57,62],
  [41,45,48,53],[43,47,50,55],[45,48,52,57],[50,53,57,62],
  [48,52,55,60],[43,47,50,55],[45,48,52,57],[50,53,57,62]
];
const melody=[
  [62,65,69],[67,64,60],[62,59,57],[57,null,null],
  [60,64,67],[67,64,62],[59,62,64],[62,null,null],
  [69,72,69],[67,71,74],[72,69,67],[65,64,62],
  [64,67,64],[62,59,57],[60,64,60],[62,null,null]
];
const beat=60/91/2;

export class CrownScore {
  constructor(){this.step=0;this.next=0;}
  schedule(audio,heat,night){
    const now=audio.context.currentTime;
    // Skip a scheduling gap on resume or network stalls. Never catch up by
    // launching a burst of overdue notes, and never start a background timer.
    if(this.next<now)this.next=now+.035;
    if(!audio.buffers.score||!audio.mix.music)return;
    const note=(cue,midi,duration,level,pan=0)=>{
      if(level<.003)return;
      audio.sample(cue,'music',{at:this.next,rate:2**((midi-57)/12),duration:duration*beat,level,pan});
    };
    while(this.next<now+.28){
      const i=this.step%8,bar=Math.floor(this.step/8)%16;
      const chord=progression[bar],quiet=1-heat;
      const phrase=Math.floor(this.step/128)%3;
      if(!i){
        note('viol',chord[0],8.7,.078,-.28);
        note('viol',chord[2],7.8,.045,.28);
      }
      const pat=phrase===1?[0,2,1,3,2,3,1,2]:[0,2,1,2,3,1,2,1];
      if((i%2===0||bar%4===2||heat>.45)&&!(bar%4===3&&i>4)){
        note('lute',chord[pat[i]]+(i%2?12:0),3.2,(i%2?.046:.094)*(.66+.34*quiet),-.35);
      }
      if([0,3,5].includes(i)){
        const pitch=melody[bar][i===0?0:i===3?1:2];
        if(pitch&&phrase!==2)note('pipe',pitch,i===3?1.86:2.82,.059*quiet*(1-.42*night),.28);
        if(pitch&&heat>.28)note('brass',pitch-12,i===3?1.65:2.55,.085*heat,.2);
      }
      if(heat>.07){
        if(i===0||i===4||i===3&&heat>.45||i===7&&bar%2===1)note('drum',i===0?57:61,2,.175*heat);
        if(i===2||i===6||i===7&&bar%4===3)note('snare',i===2?57:55,1.5,.083*heat,-.15);
      }
      this.next+=beat;this.step++;
    }
  }
}
