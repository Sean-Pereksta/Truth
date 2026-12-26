'use strict'
// Build a common save using the earlier revision. Reuse the exact file for
// both checkouts. A staging marker prevents the migration from changing
// the ship IDs, number of resting patrols or the order of local lookouts.
const fs=require('node:fs')
const {browserTest}=require('./lab.cjs')
browserTest(async({load})=>{
 const page=await load()
 const data=await page.evaluate(async()=>{
  const {g,saveNow}=game
  g.ships=g.ships.filter(s=>!s.major)
  g.serial=Math.max(...g.ships.map(s=>s.id))
  g.admiralsDeployed=true
  Object.assign(g,{t:13,day:.39,weather:.12,wind:.6,engaged:true,nextDispatch:9999})
  g.graphics.preset='High'
  if(!saveNow(false))throw Error('Cannot save voyage')
  return localStorage.getItem('pirates.meridian.1')
 })
 const save=JSON.parse(data)
 console.log('Saved',save.ships.length,'ships',save.ports.length,'ports',save.graphics.preset)
 fs.writeFileSync(process.argv[2]||'fixture.json',data)
}).catch(e=>{console.error(e);process.exitCode=1})
