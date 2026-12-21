import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,dist,breach,classes} from './voyage.js'
import {upgradeVoyage} from './empire.js'
import {simulate} from './admiralty.js'
import {awardPrize} from './boarding.js'
import {challenge,legendPanel} from './legends.js'
import {deckGuns} from './mounts.js'

test('Hunts persist, require combat milestones, and do not duplicate prizes or targets',()=>{
 let g=newGame()
 assert.match(challenge(g,20),/Sink or capture/)
 assert.match(challenge(g,21),/Defeat Sea Kraken/)
 assert.match(challenge(g,22),/Defeat Sea Emperor/)
 g.kills=1
 const n=g.ships.length
 assert.match(challenge(g,20),/Sea Kraken/)
 g=upgradeVoyage(JSON.parse(JSON.stringify(g)))
 const f=flagship(g),s=g.ships.find(v=>v.id===g.target)
 assert.equal(g.course.hunt,s.id)
 assert.ok(dist(f,s)>360&&g.ports.every(p=>dist(s,p)>p.r+170))
 assert.deepEqual(deckGuns(s).map(v=>v.type),['siege'])
 assert.equal(s.guns,0)
 challenge(g,20);challenge(g,21)
 assert.equal(g.ships.length,n+1)
 assert.match(legendPanel(g),/Intercept/)
 g.link=s.id
 assert.ok(awardPrize(g,{landed:true,released:true,flag:f,opponent:s,hero:{host:s},host:s,result:'win',members:[]}))
 g.link=null
 assert.equal(s.legend,undefined)
 assert.equal(s.faction,0)
 assert.equal(g.course,null)
 assert.ok(g.legends[20])
 assert.match(challenge(g,20),/Already/)
 assert.match(challenge(g,21),/Dread Admiral/)
 g.bossDead=true
 assert.match(challenge(g,21),/Sea Emperor/)
 const emperor=g.ships.at(-1)
 assert.ok(emperor.max>g.ships.find(o=>o.kind===19).max)
 emperor.hp=0;emperor.lastHit=g.t;g.emit=()=>{}
 simulate(g,.02,()=>{},{play(){}})
 assert.ok(g.legends[21])
 assert.match(challenge(g,22),/Control three ports/)
 for(const p of g.ports.slice(0,3))p.owned=true
 assert.match(challenge(g,22),/Sea God/)
 const god=g.ships.at(-1)
 assert.ok(god.guns>emperor.guns&&god.max>emperor.max&&god.crew>emperor.crew)
 assert.equal(g.ships.filter(o=>o.legend).length,1)
 for(const k of [19,20,21,22])assert.ok(classes[k].prizeOnly)
})

test('A later smaller impact cannot narrow a siege hole',()=>{
 const s=flagship(newGame())
 breach(s,5,2,3,2.2)
 breach(s,5,2,3,.48)
 assert.equal(s.holes[0].size,2.2)
 breach(s,5,2,3,2.6)
 assert.equal(s.holes[0].size,2.6)
})
