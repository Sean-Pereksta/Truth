export {ladderFrame} from './traversal.js'
import {hullHalf,ladders,mastLocations,ladderClearance} from './ship.js'
import {freePoint,solids,landing,pathTo} from './traversal.js'

// A ladder needs a clear way past the gun muzzles as well as a clear
// dismount. Choose a usable ladder before committing a single passenger.
export function railLane(s,side,near,{fixed=false,avoid=[],limit=3.4}={}){
 const obstacles=solids(s)
 const options=[]
 const score=z=>{
  if(Math.abs(z)>.423*s.length||avoid.some(v=>Math.abs(z-v.z)<.94))return
  const rail=hullHalf(s,z)
  const old=fixed&&ladders(s).some(r=>Math.abs(z-r*s.length)<.001)
  const high=obstacles.some(b=>Math.abs(z-b.z)<b.d*.5+(b.gunMount?.72:.43)&&side*b.x+b.w*.5>rail-1.75)
  const shrouds=mastLocations(s).some(at=>Math.abs(at*s.length-z)<1.58)
  const bore=ladderClearance(s,z)<.085
  const cost=Math.abs(z-near)+(old?-1.54:0)+(high?6:0)+(bore?15:0)+(shrouds?1.42:0)
  options.push({cost,z,fixed:old,rail,stand:old?.43:bore?.968:.565})
 }
 if(fixed)for(const u of ladders(s))if(Math.abs(u*s.length-near)<1.5)score(u*s.length)
 score(near)
 for(let j=1;j*.185<=limit;j++){score(near+j*.185);score(near-j*.185)}
 const exit=landing(s,1)
 for(const option of options.sort((a,b)=>a.cost-b.cost)){
  const {rail,z,stand}=option
  const deck=freePoint(s,0,side*Math.max(.7,rail-1.08),z)
  if(!deck||Math.abs(deck.z-z)>1.87||!pathTo(s,0,deck,exit))continue
  return {...option,side,deck,x:side*(rail+stand)}
 }
}


