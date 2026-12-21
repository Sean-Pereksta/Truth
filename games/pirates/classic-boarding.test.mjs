import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Load the classic engine without starting its browser animation loop.
const window={}
runInNewContext(readFileSync(new URL('./game.js',import.meta.url),'utf8'),{
 window,document:{readyState:'loading',addEventListener(){}}
})

function encounter(){
 const game=Object.create(window.PiratesGame.prototype)
 const hull={x:0,y:0,a:0,L:240,W:90}
 const player={...hull,id:1,team:'player',flagColor:'#3570c8',grappleInitiatorId:1,
  crew:Array.from({length:10},(_,id)=>({id,hp:20,team:'player',lx:0,ly:0}))}
 const last={id:40,hp:10,team:'enemy'}
 const target={...hull,y:120,id:2,name:'Raven',team:'enemy',flagColor:'#a12626',
  hp:5,hpMax:100,crew:[last],gold:10,cannons:2}
 const state={player,target,grapple:target,mode:'play',stats:{captured:0},captures:0}
 Object.assign(game,{state,keys:new Set(),notify(){},sound(){},assignCrew(){},save(){},
  markEncounterDefeated(){},reward(){},addCrew(){},checkQuest(){}})
 return {game,state,target,last}
}

test('Classic requires a landing and a deck victory before giving an escort the player flag',()=>{
 const {game,state,target,last}=encounter()
 const blocked=()=>{
  game.capture()
  game.resolvePrize('escort')
  assert.deepEqual([state.mode,target.team,target.flagColor,state.captures],['play','enemy','#a12626',0])
 }
 blocked()
 game.board()
 assert.ok(game.boardingStatus().ownBoardersEnRoute>0)
 blocked()
 last.hp=0
 blocked()
 last.hp=10
 for(const sailor of target.crew)sailor.boarding=null
 blocked()
 last.hp=0
 game.capture()
 assert.equal(state.mode,'prize')
 last.hp=10
 game.resolvePrize('escort')
 blocked()
 last.hp=0
 game.capture()
 game.resolvePrize('escort')
 game.resolvePrize('escort')
 assert.deepEqual([state.mode,target.team,target.flagColor,state.captures],['play','ally',state.player.flagColor,1])
})

test('Classic accepts a surrender only with a landed party, broken morale and two secured objectives',()=>{
 const {game,target}=encounter()
 game.board()
 const b=target.boardingCombat
 b.surrendered=true
 b.control.bow=1
 for(const sailor of target.crew)sailor.boarding=null
 const ready=()=>game.boardingStatus().canCapture
 assert.equal(ready(),false)
 b.morale=0
 assert.equal(ready(),false)
 b.control.helm=1
 assert.equal(ready(),true)
 for(const sailor of target.crew)if(sailor.team==='player')sailor.hp=0
 assert.equal(ready(),false)
})
