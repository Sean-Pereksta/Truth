// The overlay, reticle, input coordinates and simulation stay at their
// usual sizes and cadence. Only the 3D drawing buffer changes, just
// before a live frame, and only when the captain selected Auto.
export function autoResolution(){
 const scales=[1,.9,.8,.7,.6]
 let level=0,previous=null,count=0,elapsed=0,worst=0,fast=0
 let probe=null,blocked=0,lastRaise=-Infinity,nextRaise=0
 function clear(){
  previous=null
  count=elapsed=worst=fast=0
  probe=null
 }
 function sample(now,active){
  if(!active){if(previous!=null)clear();return false}
  const dt=now-previous
  if(previous==null||dt<=0||dt>250){
   clear();previous=now
   return false
  }
  previous=now
  count++
  elapsed+=dt
  worst=Math.max(worst,dt)
  // Ignore a single long load or collection. Avoid reallocating a canvas
  // for a stray cannon volley, a menu pause or an unfocused tab.
  if(elapsed<1800||count<12)return false
  const mean=(elapsed-worst)/(count-1)
  count=elapsed=worst=0
  if(probe){
   const prior=probe
   probe=null
   // A capped display or a CPU-bound fight may gain nothing. Restore
   // the last crisp size and stop trying until the workload changes.
   if(mean>=prior.ms*.96&&mean<=prior.ms*1.08){
    blocked=mean;level=prior.level;fast=0
    return true
   }
  }
  if(blocked&&Math.abs(mean-blocked)>blocked*.15)blocked=0
  fast=mean<18.4?fast+1:0
  if(mean>22.5&&!blocked&&level<scales.length-1){
   if(now-lastRaise<4500)nextRaise=now+24000
   probe={ms:mean,level}
   level=Math.min(scales.length-1,level+(mean>34?2:1))
   return true
  }
  if(fast>=3&&level&&now>=nextRaise){
   level--;fast=0;lastRaise=now
   return true
  }
  return false
 }
 return {get scale(){return scales[level]},sample}
}
