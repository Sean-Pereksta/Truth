'use strict'
// node report.cjs prefix results.csv [revision-before] [revision-after]
// Comparable 60 s samples only. Each scenario has three independent runs.
const fs=require('node:fs')
const [prefix='paired',csv='results.csv',before='before',after='after']=process.argv.slice(2)
const series=['giant','battle','harbor','scope','assault','return']
const columns=['frame','simulation','draw','calls','triangles','actors']
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]
const totals=(a,k)=>a.reduce((sum,item)=>sum+item[k],0)
const quote=x=>typeof x==='string'?'"'+x.replaceAll('"','""')+'"':x??''
const output=[['scenario','revision','run','seconds','browser','gpu','width','height','quality','system_cpu_percent','frames','over50ms','over100ms',
 ...columns.flatMap(k=>['median','p95','p99'].map(q=>k+'_'+q)), 'peak_actors','peak_particles','peak_balls','peak_small_arms',
 'peak_boats','initial_event_ships','initial_event_people','raid_launches','landing_hands','rotary_volley','sim_steps',
 'elapsed_game_seconds','serialized_copies','geometries','textures','cleanup_geometries','cleanup_textures','cleanup_js_mb']]
let device
const summaries={}
for(const [suffix,revision] of [['before',before],['after',after]]){
 const rows=fs.readFileSync(prefix+'-'+suffix+'.jsonl','utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row))
 for(const scenario of series){
  const a=rows.filter(r=>r.scenario===scenario&&r.seconds===60)
  if(!a.length)continue
  if(a.length!==3)throw Error('Expected three samples for '+scenario+' '+revision)
  for(const [i,r] of a.entries()){
   const config=[r.browser,r.gpu,r.width,r.height,r.quality].join('|')
   device??=config
   if(device!==config)throw Error('Mixed devices or settings')
   output.push([scenario,revision,i+1,r.seconds,r.browser,r.gpu,r.width,r.height,r.quality,r.systemCpuPct,r.frames,r.over50,r.over100,
    ...columns.flatMap(k=>r[k]),r.peak.actors,r.peak.particles,r.peak.balls,r.peak.marks,r.peak.boats,
    r.ships,r.men,r.raids,r.landed,r.rounds,r.live,r.elapsedGame,r.serializations,r.geometries,r.textures,r.cleanup.geometries,
    r.cleanup.textures,r.cleanup.heapMB])
  }
  const med=(k,i=0)=>median(a.map(r=>r[k][i]))
  const slow=totals(a,'over50'),n=totals(a,'frames')
  const cell=[med('frame'),med('frame',1),med('frame',2)].join(' / ')
  const more=[revision,med('simulation'),med('draw'),med('calls'),med('actors'),Math.max(...a.map(r=>r.peak.particles)),median(a.map(r=>r.cleanup.heapMB))].join(' | ')
  ;(summaries[scenario]??=[]).push({cell,slow:slow+' / '+n+' ('+(100*slow/n).toFixed(1)+'%)',more})
 }
}
fs.writeFileSync(csv,output.map(row=>row.map(quote).join(',')).join('\n')+'\n')
console.log('| Scenario | Original ms | Overhaul ms | Original over 50 ms | Overhaul over 50 ms |')
console.log('|---|---|---|---|---|')
for(const [name,[a,b]] of Object.entries(summaries))console.log('| '+[name,a.cell,b.cell,a.slow,b.slow].join(' | ')+' |')
console.log('\n| Scenario | Revision | Simulation ms | Render ms | Calls | Actors | Peak effects | Heap MB |')
console.log('|---|---|---:|---:|---:|---:|---:|---:|')
for(const [name,rows] of Object.entries(summaries))for(const r of rows)console.log('| '+name+' | '+r.more+' |')
