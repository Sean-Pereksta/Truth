'use strict'
// Compare High water at identical poses and times in one WebGL context.
// Exclude islands, ships, spray, sky and post effects. Both tests draw
// the real surface, with live reefs, hull clipping and wake uniforms.
const {browserTest}=require('./lab.cjs')
const fs=require('node:fs')
const path=require('node:path')
const width=+(process.argv[2]||960),rounds=+(process.argv[3]||16),batch=8
const baseline=process.env.PIRATES_BASELINE
browserTest(async({load,browser})=>{
 const page=await load({width,height:Math.round(width*9/16)})
 // Use only the two baseline modules that implement the prior surface.
 // Everything else, including the renderer, camera and fixtures, is shared.
 if(baseline)for(const name of ['sea','waterline']){
  const src=fs.readFileSync(path.join(baseline,'games','pirates',name+'.js'),'utf8')
  const body=src.replace("'./waterline.js'","'./waterline-prior.js'")
  await page.route('**/games/pirates/'+name+'-prior.js',route=>route.fulfill({contentType:'text/javascript',body}))
 }
 const result=await page.evaluate(async({rounds,batch,compare})=>{
  const {g,w,c,ship}=game,p=g.ports[0],f=ship(),cases=[]
  for(const module of compare?['sea-prior','sea']:['sea']){
   const {createSea}=await mod(module)
   const scene=new stage.constructor(),surface=new stage.constructor()
   const sea=createSea(scene,gpu,g.ports)
   sea.detail(2)
   const water=scene.children.find(m=>m.material?.vertexShader?.includes('sounding'))
   const u=water.material.uniforms
   surface.fog=scene.fog
   surface.add(water)
   for(let i=0;i<600&&!u.reefReady.value;i++)await new Promise(r=>requestAnimationFrame(r))
   if(!u.reefReady.value)throw Error('Reef texture not loaded')
   cases.push({module,sea,surface,u})
  }
  const gl=gpu.getContext(),pixel=new Uint8Array(4),data={}
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const params={renderer:rendererName,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
   gpuTimer:!!timer,samples:gl.getParameter(gl.SAMPLES),rounds,batch}
  const views=[
   ['open',104,5,356,123,2,486,62,.38],
   ['quay',-80,7.2,58,-36,2,92,58,.205],
   ['beach',-44,14.8,111,-34,0,78,60,.205],
   ['sailing',54,29,239,-41,0,108,58,.46]
  ]
  g.ships=[f]
  gpu.shadowMap.enabled=false
  for(const [name,x,y,z,X,Y,Z,angle,weather] of views){
   const moving=name==='sailing'
   Object.assign(f,{x:p.x+(moving?8:-6),z:p.z+(moving?172:184),a:moving?-.91:0,speed:moving?10:0})
   Object.assign(g,{t:32,weather,day:.458})
   w.draw(.016,c,[])
   cam.position.set(p.x+x,y,p.z+z)
   cam.lookAt(p.x+X,Y,p.z+Z)
   cam.fov=angle;cam.near=.13;cam.updateProjectionMatrix()
   const rows=data[name]={}
   for(const entry of cases){
    entry.sea.update(cam,g.t,weather,g.day,[f],null,f)
    rows[entry.module]={syncMs:[],gpuMs:[],triangles:0}
   }
   const queue=[]
   async function drain(wait){
    // A disjoint event invalidates all outstanding counts.
    for(let i=0;queue.length;i++){
     if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Disjoint GPU timer, rerun')
     const {query,row}=queue[0]
     if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
      if(!wait)return
      if(i>1500)throw Error('GPU query timed out')
      await new Promise(r=>setTimeout(r,4))
      continue
     }
     row.gpuMs.push(gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6/batch)
     queue.shift()
     gl.deleteQuery(query)
    }
   }
   if(timer)gl.getParameter(timer.GPU_DISJOINT_EXT)
   for(let round=-3;round<rounds;round++){
    for(const entry of round%2?[...cases].reverse():cases){
     const {surface,u,module}=entry,row=rows[module]
     const query=timer&&round>=0?gl.createQuery():null
     if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
     const start=performance.now()
     for(let j=0;j<batch;j++){
      u.clockTime.value=32+.1*(round*batch+j)
      gpu.render(surface,cam)
     }
     if(query)gl.endQuery(timer.TIME_ELAPSED_EXT)
     gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
     const elapsed=performance.now()-start
     if(gl.getError()!==gl.NO_ERROR||gpu.info.render.calls!==1)throw Error('Unexpected water draw')
     if(round>=0){
      row.triangles=gpu.info.render.triangles
      row.syncMs.push(elapsed/batch)
     }
     if(query)queue.push({query,row})
    }
    if(queue.length){
     await new Promise(r=>setTimeout(r,1))
     await drain(false)
    }
   }
   if(timer)await drain(true)
  }
  return {params,data}
 },{rounds,batch,compare:!!baseline})
 if(result.params.size[0]!==width)throw Error('Unexpected canvas width')
 console.log(JSON.stringify({browser:browser.version(),...result}))
}).catch(e=>{console.error(e);process.exitCode=1})
