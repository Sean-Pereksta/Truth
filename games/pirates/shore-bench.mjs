// Run from either tree with node shore-bench.mjs [path/to/pirates].
// This measures CPU time for the same 118-agent simulation, without rendering.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const project=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):import.meta.url
const load=name=>import(new URL(name+'.js',project))
const {newGame}=await load('voyage')
const {joinBattle}=await load('shore-war')
const {fightTick}=await load('brawl')
const {makeIsland,ground}=await load('islands')
const {specialties}=await load('soldiers')

const samples=[]
for(let trial=0;trial<4;trial++){
 let seed=146
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const g=newGame(),p=g.ports[31],f=joinBattle(g,p)
 makeIsland(p,1)
 f.units.push(...f.units.slice(0,40).map(u=>({...u,foe:false})))
 for(const [i,u] of f.units.entries()){
  const role=specialties[[2,3,5,7,9,12,14,17][i%8]]
  const z=p.r*.724+i%4*1.12+(u.foe?0:12),x=(Math.floor(i/4)-(u.foe?8:24))*1.1
  const marksman=role.roster==='musketeers'
  Object.assign(u,{x,z,y:ground(p,x,z)??3.45,style:role.style,role,job:role.id,
    team:role.roster,officer:false,marksman,musket:marksman,assault:!marksman,
    hp:role.hp,max:role.hp,postAt:{x,z},linePost:{x,z}})
 }
 const begin=performance.now()
 for(let i=0;i<45;i++)fightTick(f,1/30,()=>{})
 const ms=(performance.now()-begin)/45
 if(trial)samples.push(ms)
}
console.log('118 actors, median milliseconds per shore simulation step',samples.sort((a,b)=>a-b)[1].toFixed(2))
