'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {browserTest}=require('./lab.cjs')

// Compare identical poses, wave phase, sun and camera. Repeat a draw with
// the closest casts everywhere and the complete uniforms in the depth pass.
browserTest(async({load})=>{
 const p=await load({width:1280,height:720,save:fs.readFileSync(process.argv[2],'utf8')})
 const rows=await p.evaluate(async shots=>{
  const {frameBattery}=await mod('gunview')
  const {g,c,ship,stepAboard}=game,s=ship(),p=g.ports[0]
  Object.assign(s,{x:p.x-37,z:p.z+p.r+133,a:0,speed:8,sail:1})
  Object.assign(c,{yaw:-.35,pitch:.28,zoom:1.23,first:false})
  const canvas=document.createElement('canvas')
  canvas.width=gpu.domElement.width;canvas.height=gpu.domElement.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const read=()=>{
   ctx.drawImage(gpu.domElement,0,0)
   return ctx.getImageData(0,0,canvas.width,canvas.height).data
  }
  const rows=[]
  for(const view of ['helm','foot','below']){
   if(view==='foot'){stepAboard(s);c.first=true;c.yaw=-.21;c.pitch=.06}
   if(view==='below')Object.assign(game.hero,{level:1,y:s.deck-2.65,x:1.25})
   for(let n=0;n<5;n++)draw()
   const render=gpu.render.bind(gpu)
   let full=false
   const triangles=[0,0]
   const direct=gpu.renderBufferDirect.bind(gpu)
   gpu.renderBufferDirect=(camera,scene,geo,mat,o,group)=>{
    const n=Math.min(geo.drawRange.count,geo.index?.count||geo.attributes.position.count)
    triangles[+full]+=n/3*(o.count??1)
    return direct(camera,scene,geo,mat,o,group)
   }
   gpu.render=(scene,camera)=>{
    render(scene,camera)
    const a=read(),preview=shots?canvas.toDataURL().split(',')[1]:null
    full=true
    frameBattery(s.view,{position:cam.position,fov:1})
    const restore=[]
    scene.traverse(o=>{
     if(o.geometry?.userData.colorCount){
      restore.push([o,o.onBeforeShadow])
      o.onBeforeShadow=()=>{}
     }
    })
    render(scene,camera)
    const b=read(),original=shots?canvas.toDataURL().split(',')[1]:null
    for(const [o,fn] of restore)o.onBeforeShadow=fn
    let delta=0,visible=0
    for(let i=0;i<a.length;i+=4){
     const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
     delta+=d
     if(d>25)visible++
    }
    rows.push({view,triangles,visible,frac:visible/(a.length/4),delta:delta/(a.length/4),preview,original})
   }
   draw()
   gpu.render=render
   gpu.renderBufferDirect=direct
  }
  return rows
 },!!process.env.SNAPS)
 assert.equal(rows.length,3)
 for(const {preview,original,...r} of rows){
  console.log(r)
  if(preview)for(const [label,data] of Object.entries({preview,original}))
   fs.writeFileSync(process.env.SNAPS+'-'+r.view+'-'+label+'.png',Buffer.from(data,'base64'))
  assert.ok(r.triangles[0]<r.triangles[1])
  assert.ok(r.frac<.01&&r.delta<1)
 }
}).catch(e=>{console.error(e);process.exitCode=1})
