'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

// Submit a single snapshot with and without shared draws. Hold lighting,
// wave phase, pose, camera and shadow casters fixed between submissions.
browserTest(async({load})=>{
 const p=await load({width:1280,height:720})
 const result=await p.evaluate(async()=>{
  const {g,ship,c,w}=game,s=ship()
  Object.assign(s,{x:2000,z:0,speed:8,sail:1})
  Object.assign(c,{yaw:-.58,pitch:.27,zoom:1.27})
  for(let i=0;i<18;i++)v.spawn(g,3,s.x+300+i*9,s.z+i*29)
  for(let i=0;i<6;i++){g.t+=.033;w.draw(.033,c,[])}
  const A=document.createElement('canvas')
  A.width=gpu.domElement.width;A.height=gpu.domElement.height
  const canvas=A.getContext('2d',{willReadFrequently:true})
  function pixels(){
   canvas.drawImage(gpu.domElement,0,0)
   return canvas.getImageData(0,0,A.width,A.height).data
  }
  let frame
  const render=gpu.render.bind(gpu)
  gpu.render=(scene,camera)=>{
   const group=scene.getObjectByName('Combined deck watch')
   if(!group?.visible||camera!==cam)return render(scene,camera)
   const members=group.userData.members
   render(scene,camera)
   const combined=gpu.info.render.calls,n=gpu.info.render.triangles,a=pixels()
   for(const m of members)m.visible=true
   group.visible=false
   render(scene,camera)
   const separate=gpu.info.render.calls,b=pixels()
   let total=0,clear=0
   for(let j=0;j<a.length;j+=4){
    const err=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))
    total+=err
    if(err>25)clear++
   }
   frame={members:members.length,separate,combined,triangles:[gpu.info.render.triangles,n],clear,
    change:clear/(a.length/4),mean:total/(a.length/4)}
  }
  w.draw(.033,c,[])
  gpu.render=render
  c.zoom=.49
  for(let i=0;i<4;i++){g.t+=.03;w.draw(.03,c,[])}
  const restored=ship().view.userData.watchNode.children.every(o=>o.children[0].visible)
  return {frame,restored}
 })
 console.log(result)
 const {frame}=result
 assert.ok(result.restored&&frame.members>10)
 assert.ok(frame.separate-frame.combined>=frame.members-1)
 assert.equal(frame.triangles[0],frame.triangles[1])
 assert.ok(frame.change<.001&&frame.mean<.1)
}).catch(e=>{console.error(e);process.exitCode=1})
