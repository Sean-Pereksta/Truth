// Check the rendered sail faces and projected poses in motion. A static
// screenshot cannot catch a shadow being reused at the wrong world position.
'use strict'
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:1152,height:648})
 const result=await page.evaluate(()=>{
  const {g,ship,c,w}=game,s=ship(),step=1/60
  Object.assign(s,{speed:9,sail:1})
  for(let i=0;i<18;i++)v.spawn(g,3,s.x+400+i*9,s.z+i*29)
  w.draw(step,c,[])
  const f=s.view,panels=f.userData.sails,actors=[],seen=new Set()
  f.traverse(o=>{if(o.isSkinnedMesh)actors.push(o)})
  for(const m of [...panels.map(a=>a.mesh),...actors]){
   const before=m.onBeforeRender
   m.onBeforeRender=function(...args){
    if(args[2]===cam)seen.add(this.id)
    return before.apply(this,args)
   }
  }
  const render=gpu.renderBufferDirect.bind(gpu)
  let joined=0
  gpu.renderBufferDirect=(camera,scene,geo,material,obj,group)=>{
   if(camera===cam&&obj.name==='Combined deck watch'){
    joined++
    for(const m of obj.userData.members)if(actors.includes(m))seen.add(m.id)
   }
   return render(camera,scene,geo,material,obj,group)
  }
  const surface=document.createElement('canvas')
  const width=surface.width=gpu.domElement.width,height=surface.height=gpu.domElement.height
  const ctx=surface.getContext('2d',{willReadFrequently:true}),p=cam.position.clone()
  let prior=[],visible,missing=0,skips=0
  const delta=[]
  for(let i=0;i<100;i++){
   const version=panels[0].attr.version
   g.t+=step
   s.x-=Math.sin(s.a)*9*step;s.z-=Math.cos(s.a)*9*step
   seen.clear()
   w.draw(step,c,[])
   if(!i)visible=new Set(seen)
   for(const id of visible)if(!seen.has(id))missing++
   if(panels[0].attr.version===version)skips++
   ctx.drawImage(gpu.domElement,0,0)
   const pixels=ctx.getImageData(0,0,width,height).data
   const row=[]
   for(const {attr,mesh} of panels){
    const a=attr.array
    for(let j=0;j<attr.count;j+=12){
     const k=j*3
     p.set((a[k]+a[k+3]+a[k+6])/3,(a[k+1]+a[k+4]+a[k+7])/3,(a[k+2]+a[k+5]+a[k+8])/3)
     p.applyMatrix4(mesh.matrixWorld).project(cam)
     const x=Math.round((.5+.5*p.x)*width),y=Math.round((.5-.5*p.y)*height)
     if(x<1||x>=width-1||y<1||y>=height-1){row.push(null);continue}
     let Y=0
     for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const z=((y+v)*width+x+u)*4
      Y+=.3*pixels[z]+.55*pixels[z+1]+.15*pixels[z+2]
     }
     row.push(Math.round(Y/9))
    }
   }
   if(i){
    const valid=row.map((y,k)=>y==null||prior[k]==null?null:Math.abs(y-prior[k])).filter(y=>y!=null)
    delta.push(valid.reduce((a,b)=>a+b,0)/valid.length)
   }
   prior=row
  }
  delta.sort((a,b)=>a-b)
  return {joined,shadows:gpu.shadowMap.enabled,initial:visible.size,missing,skips,median:delta[49],p95:delta[93],max:delta.at(-1)}
 })
 console.log(result)
 assert.ok(result.shadows&&result.initial>10)
 assert.ok(result.joined>40)
 assert.equal(result.missing,0)
 assert.equal(result.skips,0)
 // Mean absolute change in weighted brightness over tracked triangles. Allow small variations
 // from antialiasing and passing spars without accepting a periodic recast.
 assert.ok(result.max<9)
 await page.close()
})
