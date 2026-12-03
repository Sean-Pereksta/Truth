global.window=global;
const assert=require('node:assert/strict');
for(const name of ['boss-colony','boss-relay','enemies','sprites'])require('../'+name+'.js');
const noop=()=>{},ctx=new Proxy({}, {get:(t,k)=>t[k]??noop});
global.document={createElement:()=>({getContext:()=>ctx})};
function game(){return {stage:4,time:0,map:{},enemies:[],hostile:[],player:{x:480,y:270,hp:100,r:8},rng:()=>.5,blocked:()=>false,move:(e,x,y)=>{e.x+=x;e.y+=y},sound:noop,fx:noop,hurtPlayer:noop,hurtEnemy:noop,settings:{}}}
for(let id=45;id<=49;id++){
 const g=game(),e=Foes.spawn(g,id,380,270);
 let hazard=false;
 for(let i=0;i<420;i++){
  g.time+=1/60;Foes.update(g,1/60);
  hazard||=!!(g.hostile.length||e.dash);
  assert(Number.isFinite(e.x+e.y));Art.enemy(ctx,e,g.time);Art.portrait(ctx,'enemy',id,0,0,40,g.time);
 }
 console.log(e.name,e.salvo,hazard);assert(e.salvo&&hazard);
}
for(let id=0;id<7;id++){
 const g=game(),e=Foes.spawn(g,id,320,270,{boss:true});e.hp=e.maxHp*.2;
 while(!e.attackName&&g.time<5){g.time+=.02;Foes.update(g,.02)}
 assert.equal(e.attackName,BossPatterns[id].moves.at(-1).name);
 console.log(e.name,e.attackName,g.hostile.length);
 assert(g.hostile.length&&g.hostile.every(b=>b.warn>=.6&&Number.isFinite(b.x+b.y)));
 e.dead=true;Foes.update(g,.02);assert.equal(g.hostile.length,0);
}
