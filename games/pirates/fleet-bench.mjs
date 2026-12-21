// node fleet-bench.mjs
// Headless naval simulation only. No WebGL, browser, crew meshes or audio.
// Keep the rest of the campaign and run the full ballistics and collision
// pipeline. Use identical conditions for each size and count warm-up frames
// separately so initial salvos are included in the timing sample.
import {performance} from 'node:perf_hooks'
import {newGame,flagship} from './voyage.js'
import {simulate} from './admiralty.js'
import {stageBattle} from './conflicts.js'

const quiet=()=>{},sound={play:quiet}
function trial(size,ticks){
 const g=newGame()
 Object.assign(flagship(g),{x:2000,z:150,a:0})
 Object.assign(g,{t:15,emit:quiet,nextDispatch:9999})
 const event=stageBattle(g,size,{x:2000,z:0})
 const times=[]
 let peak=0
 for(let i=0;i<ticks;i++){
  const start=performance.now()
  simulate(g,1/30,quiet,sound)
  times.push(performance.now()-start)
  peak=Math.max(peak,g.balls?.length||0)
 }
 times.sort((a,b)=>a-b)
 return {ships:size,sailors:event.crew,peakBalls:peak,ticks,
  meanMs:+(times.reduce((a,b)=>a+b,0)/ticks).toFixed(3),p95Ms:+times[Math.floor(ticks*.95)].toFixed(3)}
}
const original=Math.random
try{
 let seed=71237
 Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 trial(36,120)
 console.table([4,12,24,36,48,60].map(n=>trial(n,240)))
}finally{
 Math.random=original
}
