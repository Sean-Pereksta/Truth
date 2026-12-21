import {active,clamp} from './voyage.js'
import {crewProfile} from './opposition.js'

// The winch removes relative motion, so assess the approach before it starts.
// Two recent casualties on the open deck buy five seconds to get across.
const suppression=report=>2.5*clamp((report?.losses||0)-(report?.gunners||0),0,2)
export function lineRisk(f,b,report){
 const profile=crewProfile(b)
 if(!profile.cutters||!active(b)||b.crew<3)return null
 const speed=Math.hypot(f.speed*Math.sin(f.a)-b.speed*Math.sin(b.a),
                        f.speed*Math.cos(f.a)-b.speed*Math.cos(b.a))
 const rush=clamp((speed-2)/6)
 const interval=(profile.tier===3?3.3:4.1)-rush*1.6
 const delay=suppression(report)
 return {interval,delay,fast:rush>.5}
}

export function armCutters(g,f,b,report){
 const risk=lineRisk(f,b,report)
 if(!risk||g.incoming||g.link!==b.id)return
 g.cutters={...risk,target:b.id,cut:0,sail:f.sail,
  next:g.winched+risk.interval+risk.delay}
}

// Once the attackers launch, their feet and ropes are committed. Finish
// every crossing and resolve that encounter on deck, even on a slow frame.
export function severLine(g,b,party,report){
 const job=g.cutters
 if(!job||job.cut>=2||job.stopped)return 0
 if(!b||g.incoming||g.link!==job.target||b.id!==job.target||party?.released||
    !active(b)||!b.faction||b.crew<3){
  job.stopped=true
  return 0
 }
 // A long turn around the other ship's bow can extend the winch timer.
 // Even on a fast pass, allow a short window after the rails align.
 if(job.cut)job.next=Math.max(job.next,g.winched+3)
 const delay=suppression(report)
 if(delay>job.delay){job.next+=delay-job.delay;job.delay=delay}
 if(g.t<job.next)return 0
 job.next+=job.interval
 return ++job.cut
}

export function lineWarning(g){
 const job=g.cutters
 if(!job||job.stopped||job.cut>=2)return ''
 const time=Math.ceil(job.next-g.t+(1-job.cut)*job.interval)
 return (job.cut?'Last rope':'Cutters')+' · '+Math.max(1,time)+' s to launch'
}
