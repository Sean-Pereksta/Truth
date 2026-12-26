import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn} from './voyage.js'
import {roster,selection,findRows,zoomAt,unproject,fitBounds,worldBounds,project} from './flotillas.js'

test('A long fleet register finds exact first, including duplicates and a ship within a fleet',()=>{
 const g=newGame()
 const captains=Array.from({length:134},(_,id)=>({id,name:'Captain '+id,fleetName:'Unit '+id}))
 g.council={captains}
 captains[5].name='Red Hawke'
 captains[115].name=captains[131].name='Hawke'
 captains[131].fleetName='Ivory Fleet'
 for(const c of captains)spawn(g,2,0,0).commodore=c.id
 const ship=spawn(g,4,0,0)
 ship.commodore=131;ship.name='Evening Star'
 const rows=roster(g)
 assert.equal(rows.length,135)
 assert.deepEqual(findRows(rows,'  HAwKe   ').map(r=>r.captain.id),[115,131,5])
 assert.equal(findRows(rows,'IVoRy F')[0],rows[131])
 assert.equal(findRows(rows,' ning STa')[0],rows[131])
 assert.equal(findRows(rows,'xxx').length,0)
 assert.equal(findRows(rows,'   '),rows)
 assert.equal(ship.mission,'Follow')
 const [partial]=selection(rows,new Set(['c131']),new Set([ship.id]))
 assert.deepEqual(partial.ships,[ship])
 assert.equal(partial.partial,captains[131])
 assert.equal(partial.captain,null)
 assert.equal(rows[131].ships.length,2)
})

test('Fitting the entire Caribbean and zooming keep the pointed world coordinate stable',()=>{
 const g=newGame()
 const v={x:0,z:0,k:1,min:.004,width:375,height:710}
 fitBounds(v,worldBounds(g))
 for(const p of g.ports){
  const {x,y}=project(v,p)
  assert.ok(x>=0&&x<=v.width&&y>=0&&y<=v.height)
 }
 const p=unproject(v,217,432)
 for(const k of [1.4,20,4,.66,.1]){
  zoomAt(v,k,217,432)
  const q=project(v,p)
  assert.ok(Math.abs(q.x-217)+Math.abs(q.y-432)<1e-6)
 }
})
