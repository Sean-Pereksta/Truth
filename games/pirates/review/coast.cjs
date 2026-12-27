'use strict'
// Run the actual wave functions in WebGL 2. Reading transform feedback
// avoids comparing colours, lighting, interpolation or a particular GPU's
// antialiasing. Probe both sides of the atlas seam and fractional angle samples.
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:800,height:450})
 const result=await page.evaluate(async()=>{
  const {surfField,tideline,sprayGLSL,samples,reefCount,beachDistance}=await mod('surf')
  const {swell,waveGLSL}=await mod('swell')
  const gl=document.createElement('canvas').getContext('webgl2')
  const program=gl.createProgram()
  function shader(type,code){
   const s=gl.createShader(type)
   gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(program,s)
  }
  shader(gl.VERTEX_SHADER,`
   #define texture2D texture
   #define varying out
   layout(location=0) in vec3 probe;
   out float y;
   vec3 cameraPosition;
   uniform float amplitude;
   ${waveGLSL}
   ${sprayGLSL}
   void main(){
    cameraPosition=vec3(probe.x,6.,probe.y);
    vec3 slope=vec3(0.);
    float h=waveY(probe.xy,probe.z,amplitude);
    y=sprayWave(probe.xy,probe.z,h,slope);
    gl_Position=vec4(0.,0.,0.,1.);
   }`)
  shader(gl.FRAGMENT_SHADER,'out vec4 c; void main(){c=vec4(1.);}')
  gl.transformFeedbackVaryings(program,['y'],gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc=k=>gl.getUniformLocation(program,k)
  const input=gl.createBuffer(),output=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,input)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const flag of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,flag,gl.LINEAR)
  gl.enable(gl.RASTERIZER_DISCARD)
  const ports=game.g.ports,field=surfField(ports,reefCount)
  const bytes=field.bank.image.data,reefs=new Float32Array(4*reefCount)
  let worst=0,total=0,count=0
  for(let start=0;start<ports.length;start+=reefCount){
   const batch=ports.slice(start,start+reefCount),probes=[]
   for(const [row,p] of batch.entries()){
    bytes.set(tideline(p),row*samples*4)
    reefs.set([p.x,p.z,p.r,p.id],row*4)
    for(let i=0;i<64;i++){
     const a=(i===0?-.0001:i===1?.0001:i*2.39996323)
     const c=Math.cos(a),s=Math.sin(a),r=p.r-beachDistance(p,p.r*c,p.r*s)
     for(const d of [-.75,3,8,19,29,42,49])probes.push(p.x+c*(r+d),p.z+s*(r+d),1+i*42.34)
    }
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,samples,reefCount,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
   gl.uniform1i(loc('banked'),batch.length)
   gl.uniform4fv(loc('reefs[0]'),reefs)
   const points=new Float32Array(probes),heights=new Float32Array(probes.length/3)
   gl.bufferData(gl.ARRAY_BUFFER,points,gl.STREAM_DRAW)
   const target=gl.TRANSFORM_FEEDBACK_BUFFER
   gl.bindBufferBase(target,0,output)
   gl.bufferData(target,heights.byteLength,gl.STREAM_READ)
   for(const weather of [0,.48,1]){
    gl.uniform1f(loc('storm'),weather)
    gl.uniform1f(loc('amplitude'),swell(weather))
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS,0,heights.length)
    gl.endTransformFeedback()
    gl.getBufferSubData(target,0,heights)
    for(let i=0;i<heights.length;i++){
     const h=field.sample(points[i*3],points[i*3+1],points[i*3+2],weather)
     const delta=Math.abs(heights[i]-h)
     worst=Math.max(worst,delta);total+=delta;count++
    }
   }
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Water sampling error')
  return {ports:ports.length,count,mean:total/count,worst}
 })
 console.log('Surf height error in metres',result)
 assert.ok(result.count>100000)
 assert.ok(result.mean<.005&&result.worst<.055)
}).catch(e=>{console.error(e);process.exitCode=1})
