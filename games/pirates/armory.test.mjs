import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {catalog,initArmory,acquire,currentWeapon,currentItem,gearStats,itemAt,
 equip,unequip,selectSlot,cycleSlot,lootTier,giveLoot,merchant,resale,shop,buy,sell,refreshTime} from './armory.js'
import {makePirate} from './crew.js'
import {wearGear,weaponModel} from './gear.js'

const saved=g=>JSON.parse(JSON.stringify(g))
test('Half reload times preserve the loaded fraction in a pre-update save exactly once',()=>{
 const g={}
 assert.equal(catalog.militiaMusket.reload,3.5)
 assert.equal(catalog.wornFlintlock.reload,2.5)
 assert.equal(catalog.northStar.reload,4.75)
 assert.equal(catalog.magpie.reload,2.25)
 assert.equal(catalog.magpie.cycle,.17)
 const rifle=acquire(g,'northStar')
 rifle.rounds=0;rifle.reloadLeft=6
 g.armory.version=1
 initArmory(g);initArmory(g)
 assert.equal(rifle.reloadLeft,3)
 assert.equal(rifle.rounds,0)
 assert.equal(initArmory(saved(g)).items.at(-1).reloadLeft,3)
})
test('legacy captains retain their musket, crew and funds exactly once',()=>{
 for(const hasMusket of [true,false]){
  const g=newGame(),original=saved(g)
  g.hasMusket=hasMusket
  const a=initArmory(g)
  assert.equal(initArmory(g),a)
  assert.equal(a.items.length,hasMusket?3:2)
  assert.equal(currentWeapon(g).id,'rustyCutlass')
  assert.equal(itemAt(g,2).id,'wornFlintlock')
  assert.equal(itemAt(g,3)?.id,hasMusket?'militiaMusket':undefined)
  assert.deepEqual(saved(g.ships),original.ships)
  assert.equal(g.gold,original.gold)
  assert.deepEqual(initArmory(saved(g)),a)
 }
})

test('only compatible pieces may be equipped and no item can occupy two slots',()=>{
 const g={},a=initArmory(g)
 assert.equal(selectSlot(g,2),false)
 assert.equal(selectSlot(g,5),false)
 const axe=acquire(g,'axe'),hammer=acquire(g,'hammer')
 assert.equal(a.slots[1],axe.uid)
 assert.equal(a.slots.includes(hammer.uid),false)
 assert.equal(equip(g,axe.uid,2),false)
 assert.equal(equip(g,axe.uid,0),true)
 assert.equal(a.slots[1],1)
 assert.equal(new Set(a.slots.filter(Boolean)).size,3)
 assert.equal(unequip(g,axe.uid),true)
 assert.equal(currentItem(g).uid,1)
 assert.equal(unequip(g,1),true)
 assert.equal(unequip(g,2),false)
 assert.equal(currentWeapon(g).id,'wornFlintlock')
})

test('per-item loaded state and favorites survive switching and reload of a save',()=>{
 const g={}
 const first=acquire(g,'lastWord'),second=acquire(g,'lastWord')
 equip(g,first.uid,2)
 equip(g,second.uid,3)
 first.favorite=true;first.rounds=0;first.reloadLeft=4
 assert.equal(currentItem(g).rounds,2)
 cycleSlot(g,-1)
 assert.equal(currentItem(g),first)
 cycleSlot(g)
 assert.equal(currentItem(g),second)
 const next=saved(g)
 initArmory(next)
 assert.deepEqual(itemAt(next,2),first)
 assert.deepEqual(currentItem(next),second)
 assert.equal(currentWeapon(next).rarity,5)
})

test('named finds are unique by world encounter and rolls honor both tables',()=>{
 const g={}
 for(const [source,key,id] of [['legend','ship:20','king'],['island','island:29','reaper'],['fort','fort:31','judgment']]){
  assert.equal(giveLoot(g,source,key),catalog[id].name)
  assert.equal(giveLoot(saved(g),source,key),'')
 }
 assert.equal(g.armory.items.length,5)
 for(const [elite,bounds] of [[false,[.65,.9,.98,.998,.9999]],[true,[.1,.35,.7,.93,.995]]]){
  bounds.forEach((b,i)=>{
   assert.equal(lootTier(elite,b-1e-6),i)
   assert.equal(lootTier(elite,b),i+1)
  })
 }
 for(const roll of [0,.82,.95,.985,.999,.99998]){
  const other={}
  giveLoot(other,'wreck','wreck:7',()=>roll)
  assert.equal(catalog[other.armory.items.at(-1).id].rarity,lootTier(false,roll))
 }
})

test('merchant sale requires docking, money, available stock and an unprotected piece',()=>{
 const g=newGame(),p=g.ports[0],initial=g.gold
 assert.equal(merchant(p),'Pirate')
 assert.equal(buy(g,p,'axe'),false)
 g.dock=0
 g.gold=0
 assert.equal(buy(g,p,'axe'),false)
 g.gold=initial
 assert.equal(buy(g,p,'king'),false)
 const bought=buy(g,p,'axe')
 assert.ok(bought)
 assert.equal(g.gold,initial-catalog.axe.price)
 assert.equal(buy(g,p,'axe'),false)
 assert.equal(sell(g,p,bought.uid),false)
 assert.equal(unequip(g,bought.uid),true)
 bought.favorite=true
 assert.equal(sell(g,p,bought.uid),false)
 bought.favorite=false
 g.dock=null
 assert.equal(sell(g,p,bought.uid),false)
 g.dock=0
 assert.equal(sell(g,p,bought.uid),true)
 assert.equal(sell(g,p,bought.uid),false)
 assert.equal(g.gold,initial-catalog.axe.price+resale(catalog.axe,p))
 const next=saved(g)
 assert.equal(shop(next,p).ids.includes('axe'),false)
 next.t=refreshTime
 assert.equal(shop(next,p).ids.includes('axe'),true)
})

test('port specialties, refresh periods and resale values stay distinct',()=>{
 const g=newGame()
 assert.equal(new Set(g.ports.map(merchant)).size,6)
 for(const p of g.ports){
  const offers=shop(g,p).ids
  assert.equal(new Set(offers).size,offers.length)
  for(const id of offers){
   const w=catalog[id],amount=resale(w,p)
   assert.ok(w.rarity<5)
   assert.ok(amount>=Math.round(.4*w.price)&&amount<=Math.round(.65*w.price))
  }
 }
})

test('clothing changes stats and each design has reusable finite 3D geometry',()=>{
 const g={},actor=makePirate(0x336699,true)
 const base=gearStats(g)
 for(const id of ['cuirass','charm','greaves','cockade','bayonet','pike'])acquire(g,id)
 const now=gearStats(g)
 assert.ok(now.armor>.3&&now.weight>base.weight&&now.speed<base.speed&&now.guard>base.guard)
 for(const w of Object.values(catalog)){
  const model=weaponModel(w),geometry=model.children[0].geometry
  assert.equal(geometry,weaponModel(w).children[0].geometry)
  assert.ok(geometry.boundingSphere.radius>0)
  assert.ok(geometry.attributes.position.array.every(Number.isFinite))
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
 }
 wearGear(g,actor)
 const countPieces=()=>{let pieces=0;actor.traverse(node=>{if(node.isMesh&&!node.isSkinnedMesh)pieces++});return pieces}
 const count=countPieces()
 assert.equal(count,8)
 wearGear(g,actor);wearGear(g,actor)
 assert.equal(countPieces(),count)
 const old=actor.getObjectByName(catalog.pike.name)
 selectSlot(g,2);wearGear(g,actor)
 assert.equal(old.parent,null)
 assert.ok(actor.getObjectByName(catalog.rustyCutlass.name))
})

test('Scoped guns have usable models and a starter port purchase survives a save',()=>{
 const guns=Object.values(catalog).filter(w=>w.capacity)
 assert.ok(guns.length>=40)
 const optics=guns.filter(w=>w.scope)
 assert.ok(optics.length>=6)
 for(const w of optics){
  assert.ok(w.scope>2&&w.velocity>0)
  assert.ok(weaponModel(w).children[0].geometry.attributes.position.array.every(Number.isFinite))
 }
 const g=newGame(),p=g.ports[0]
 g.dock=p.id
 g.gold=catalog.lookout.price
 const item=buy(g,p,'lookout')
 assert.ok(item&&equip(g,item.uid,3))
 assert.equal(g.gold,0)
 assert.equal(currentWeapon(saved(g)).scope,3)
 assert.ok(!shop(g,p).ids.includes('lookout'))
})

test('Each harness is sold in full, a Swiss helm replaces the tricorn and plates follow the limbs',()=>{
 const g=newGame(),actor=makePirate(0x336699,true),body=actor.children[0],hat=body.geometry
 const pieces=Object.values(catalog).filter(w=>w.set)
 assert.equal(pieces.length,20)
 for(const w of pieces)assert.ok(g.ports.some(p=>shop(g,p).ids.includes(w.id)),w.name)
 const capital=g.ports.find(p=>merchant(p)==='Capital')
 g.gold=50000;g.dock=capital.id
 for(let i=0;i<4;i++)assert.ok(buy(g,capital,'swiss'+i))
 wearGear(g,actor,true)
 assert.notEqual(body.geometry,hat)
 assert.ok(gearStats(g).armor>.45&&gearStats(g).speed<.9)
 for(const n of [3,4,6,7,10,12])assert.ok(body.skeleton.bones[n].children.some(o=>o.name.startsWith('Swiss Knight')))
 assert.ok(unequip(g,itemAt(g,4).uid));wearGear(g,actor,true)
 assert.equal(body.geometry,hat)
})

test('Existing port stock gains new equipment once without replenishing purchases',()=>{
 const g=newGame(),p=g.ports[0]
 initArmory(g).shops[p.id]={epoch:Math.floor(g.t/refreshTime),ids:['boots']}
 g.dock=p.id;g.gold=2000
 assert.ok(buy(g,p,'brazier'))
 const ids=shop(saved(g),p).ids
 assert.ok(ids.includes('boots')&&ids.includes('honeycomb'))
 assert.ok(!ids.includes('brazier')&&!ids.includes('lookout'))
})
