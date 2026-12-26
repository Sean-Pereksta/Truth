// Run with "node small-arms-bench.mjs" on Node 22+. The same script can be
// copied beside an earlier revision to compare the small-arms simulation.
// This measures CPU time per step, excluding rendering and hull movement.
import {Group,Scene} from '../stonefall/three.module.js'
import {spawn,newGame,gunWatch} from './voyage.js'
import {firearms} from './firearms.js'
import {deckCrew,watchTargets} from './crew.js'

let seed=42
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const g=Object.assign(newGame(),{ships:[],ports:[],t:10,engaged:true,flag:1,serial:0})
const scene=new Scene(),quiet=()=>{}
const arms=firearms(g,{}, {},quiet,quiet,quiet)
// Two opposing lines of war galleons with their rail watches and rifles.
for(let i=0;i<24;i++){
 const side=i%2?-1:1,row=i>>1
 const x=side*(25+Math.floor(row/5)*32),z=((row+2)%5-2)*65
 const s=spawn(g,12,x,z,i%2?3:0)
 s.musketeers=gunWatch(s.kind,s.id)
 s.watchSide=-side
 s.view=new Group()
 s.view.position.set(x,0,z)
 scene.add(s.view)
 deckCrew(s.view,s,g.t,1/60,1,Infinity,true)
}
scene.updateMatrixWorld()
const hands=()=>g.ships.reduce((sum,s)=>sum+watchTargets(s).length,0)
const initial=hands(),samples=[]
for(let i=0;i<480;i++){
 g.t+=1/60
 for(const s of g.ships)if((i+s.id)%6===0)deckCrew(s.view,s,g.t,.1,1,Infinity,true)
 const start=performance.now()
 arms.prepare(null,null)
 arms.update(1/60)
 if(i>=60)samples.push(performance.now()-start)
}
samples.sort((a,b)=>a-b)
const percentile=p=>samples[Math.ceil(p*samples.length)-1].toFixed(2)
console.log({ships:g.ships.length,initial,remaining:hands(),steps:samples.length,
 meanMs:(samples.reduce((a,b)=>a+b,0)/samples.length).toFixed(2),
 p95Ms:percentile(.95),p99Ms:percentile(.99),maxMs:percentile(1)})
