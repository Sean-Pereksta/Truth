// Deterministic, one-shot integration recording using the game's own renderer and actions.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {chromium}=require('playwright')
const root=process.cwd(), fps=18, frames=162
const output='preview'
fs.mkdirSync(output,{recursive:true})
fs.mkdirSync('frames',{recursive:true})
const instrumentation=`

globalThis.breeze=async()=>{
 const ctx=new OfflineAudioContext(2,44100*9,44100),s=new Sound()
 s.c=ctx;s.setup()
 s.calm.gain.value=1;s.ambient.gain.value=.87;s.surf.gain.value=.24
 s.foam.gain.value=.068;s.wind.gain.value=.094
 for(let j=0;j<=31;j++)s.bar(.09+.285*j,j,.285,false)
 for(let t of [.3,2.6,5.3,7.6]){
   s.foam.gain.setTargetAtTime(.12,t,.32);s.foam.gain.setTargetAtTime(.028,t+1,.36)
 }
 for(let t of [1.8,2.2,6.6,7])s.tone(s.ambient,t,1210,.32,.015,'pipe',.04,.38,.38,768)
 const pcm=await ctx.startRendering(),l=pcm.getChannelData(0),r=pcm.getChannelData(1)
 const out=new Int16Array(l.length*2)
 for(let i=0;i<l.length;i++){out[2*i]=32767*clamp(l[i],-1,1);out[2*i+1]=32767*clamp(r[i],-1,1)}
 let bytes=new Uint8Array(out.buffer),val=''
 for(let i=0;i<bytes.length;i+=8192)val+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(val)
}
globalThis.recordFrame=i=>{
 if(i===0){
  sound.disabled=true;launch(false)
  const p=g.ports[0]
  g.ships=[ship()];g.war=[];g.t=21
  Object.assign(ship(),{x:p.x-89,z:p.z+p.r+57,a:-Math.PI/2,speed:16,sail:1,order:'Sail'})
 }
 const s=ship(),p=g.ports[0],dt=1/18
 for(let j=0;j<3;j++)tick(dt/3,0,0)
 globalThis.director=cam=>{
  let eye=cam.position.clone(),look=eye.clone(),t=i/162
  const shipX=s.x,shipZ=s.z
  if(i<80){
   eye.set(shipX-40+54*t,27-24*t,shipZ+57-17*t)
   look.set(shipX+9,10,shipZ-18)
   cam.fov=52
  }else{
   eye.set(shipX+48-30*(t-.5),7.5+14*(t-.5),shipZ+33+3*t)
   look.set(shipX-4,10,shipZ-12)
   cam.fov=51
  }
  cam.position.copy(eye);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 w.draw(dt,c,[],null)
 return {data:canvas.toDataURL('image/jpeg',.93).split(',')[1],i,port:p.name,shipX:s.x-p.x,shipZ:s.z-p.z,speed:s.speed,hp:s.hp}
}
`
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname
 if(!pathname.startsWith('/games/')){res.writeHead(404).end();return}
 const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''))
 if(!file.startsWith(path.join(root,'games')+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return}
 const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.mp3':'audio/mpeg'}[path.extname(file)]
 res.setHeader('Content-Type',type||'application/octet-stream')
 if(file.endsWith('/pirates/tides.js'))res.end(fs.readFileSync(file,'utf8').trimEnd().replace(/requestAnimationFrame\(frame\)\s*$/, '')+'\n'+instrumentation)
 else if(file.endsWith('/pirates/ocean.js'))res.end(fs.readFileSync(file,'utf8').replace('sea.update(camera,','globalThis.director?.(camera);sea.update(camera,'))
 else fs.createReadStream(file).pipe(res)
})
async function run(){
 const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--no-first-run']})
 try{
  const page=await browser.newPage({viewport:{width:896,height:504},deviceScaleFactor:1})
  page.on('pageerror',e=>console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))})
  await page.addInitScript(()=>{let seed=70842;Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296})
  await page.goto('http://127.0.0.1:'+server.address().port+'/games/pirates/')
  await page.waitForFunction(()=>typeof globalThis.recordFrame==='function',null,{timeout:60000})

  fs.writeFileSync('score.raw',Buffer.from(await page.evaluate(()=>globalThis.breeze()),'base64'))
  for(let i=0;i<frames;i++){
   const {data,...stats}=await page.evaluate(i=>globalThis.recordFrame(i),i)
   if(!data)throw Error('Empty frame '+i)
   const jpeg=Buffer.from(data,'base64')
   fs.writeFileSync('frames/'+String(i).padStart(3,'0')+'.jpg',jpeg)
   if(i===22)fs.writeFileSync(output+'/island.jpg',jpeg)
   if(i===79)fs.writeFileSync(output+'/pier.jpg',jpeg)
   if(i===110)fs.writeFileSync(output+'/frigate.jpg',jpeg)
   if(i%30===0||i===frames-1)console.log(stats)
  }
 }finally{await browser.close()}
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','frames/%03d.jpg','-f','s16le','-ar','44100','-ac','2','-i','score.raw','-t','9','-vf','format=yuv420p','-c:v','libx264','-preset','medium','-crf','21','-af','afade=t=in:d=0.45,afade=t=out:st=8:d=1','-c:a','aac','-b:a','128k','-movflags','+faststart',output+'/sailing.mp4'])
}
server.listen(0,'127.0.0.1',()=>run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()))
