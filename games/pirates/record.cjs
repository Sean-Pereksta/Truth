// Deterministic, one-shot integration recording using the game's own renderer and actions.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {chromium}=require('playwright')
const root=process.cwd(), fps=10, frames=120
const output='preview'
fs.mkdirSync(output,{recursive:true})
fs.mkdirSync('frames',{recursive:true})
const instrumentation=`
let opponent,lead,landed=0,shot=0,jumped=0,swung=0
function moveClock(dt){
 const count=Math.ceil(dt/.027)
 for(let j=0;j<count;j++){
  let forward=0
  if(fight&&hero){
   const victim=fight.units.filter(u=>u.foe&&u.hp).sort((a,b)=>dist(a,hero)-dist(b,hero))[0]
   if(victim){
    const d=dist(victim,hero)
    c.yaw=hero.host.a+Math.atan2(hero.x-victim.x,hero.z-victim.z)
    if(d<2.28&&!fight.cd.slash&&!hero.attack){act('j');swung++}
    else if(d>1.55)forward=1
   }
  }
  tick(dt/count,0,forward)
 }
}
globalThis.recordFrame=i=>{
 if(!i){
  launch(false)
  lead=ship();opponent=g.ships[1]
  g.ships=[lead,opponent];g.engaged=true;g.t=10
  Object.assign(lead,{assault:6,musketeers:5,gunRange:50,speed:2.5,sail:.22,musketOrder:'Hold'})
  Object.assign(opponent,{x:50,z:0,a:-.036,speed:2.7,sail:.25,musketOrder:'Hold'})
  g.target=opponent.id
 }
 if(i===3){act('e');shot=g.balls.length}
 if(i===14){act('g');act('t');if(!party)throw Error('No boarding party')}
 if(i===43){
  for(let n=0;n<320&&(g.t<g.winched||party.members.filter(u=>!u.foe&&u.readyToJump).length<10);n++)moveClock(.032)
  act('b')
  if(!hero)throw Error('Captain did not begin approach')
 }
 const dt=i<14?.095:i<43?.24:crossing?.050:.095
 moveClock(dt)
 if(fight&&!landed){landed=i;lead.musketOrder='Deck'}
 if(party)jumped=Math.max(jumped,party.members.filter(u=>u.flight>0&&u.flight<1).length)
 const p=lead,q=opponent
 globalThis.director=camera=>{
  const anchor=(s,x,y,z)=>{const v=camera.position.clone().set(x,s.deck+y,z);return v.applyMatrix4(s.view.matrixWorld)}
  const mid=anchor(p,0,0,0).lerp(anchor(q,0,0,0),.5)
  let eye,look,fov=55
  if(i<26){
   const az=-.42+i*.021,range=62-i*.90
   eye=mid.clone().add(camera.position.clone().set(range*Math.sin(az),17-i*.20,range*Math.cos(az)))
   look=mid.clone();look.y+=4
  }else if(i<43){
   const t=(i-26)/17
   eye=anchor(p,2.2+2*t,7-2*t,20.8-4*t)
   look=anchor(p,4.6,.8,6.1-4*t)
  }else if(!landed||i<landed+9){
   const t=Math.min(1,(i-43)/38)
   eye=anchor(p,6.9+t*2,5.7-1.8*t,24-5*t)
   look=anchor(p,5.6+4*t,.95-1.8*t,4.4)
   fov=53
  }else{
   const t=(i-landed-9)/45
   const x=hero?.host===q?hero.x:0,z=hero?.host===q?hero.z:0
   eye=anchor(q,x-5.4+t*1.5,5.8,z+5.4)
   look=anchor(q,x+.5,.96,z-1.8)
  }
  camera.fov=fov;camera.updateProjectionMatrix()
  camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld()
 }
 const actors=[...(hero?[hero]:[]),...(party?party.members.filter(u=>u.hp>0&&!u.stoodDown):[])]
 w.draw(dt,c,actors,linked())
 return {data:canvas.toDataURL('image/jpeg',.93).split(',')[1],i,shot,landed,jumped,swung,phase:crossing,foes:fight?.foes}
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
  const page=await browser.newPage({viewport:{width:768,height:432},deviceScaleFactor:1})
  page.on('pageerror',e=>console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))})
  await page.addInitScript(()=>{let seed=70842;Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296})
  await page.goto('http://127.0.0.1:'+server.address().port+'/games/pirates/')
  await page.waitForFunction(()=>typeof globalThis.recordFrame==='function',null,{timeout:60000})
  let best=0,last
  for(let i=0;i<frames;i++){
   const {data,...stats}=await page.evaluate(i=>globalThis.recordFrame(i),i)
   if(!data)throw Error('Empty frame '+i)
   const jpeg=Buffer.from(data,'base64')
   fs.writeFileSync('frames/'+String(i).padStart(3,'0')+'.jpg',jpeg)
   if(i===8)fs.writeFileSync(output+'/broadside.jpg',jpeg)
   if(stats.phase>0){
    const score=stats.jumped+1-Math.abs(stats.phase-.76)
    if(score>best){best=score;fs.writeFileSync(output+'/boarding.jpg',jpeg)}
   }
   if(stats.landed&&i===stats.landed+19)fs.writeFileSync(output+'/fight.jpg',jpeg)
   if(i%15===0||i===frames-1)console.log(stats)
   last=stats
  }
  if(!last.shot||!last.landed||!last.jumped||!best)throw Error('Missing a battle beat')
 }finally{await browser.close()}
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','frames/%03d.jpg','-ss','5.1','-i','games/pirates/piratetheme.mp3','-t',String(frames/fps),'-vf','scale=768:432:flags=lanczos,format=yuv420p','-c:v','libx264','-preset','fast','-crf','19','-af','afade=t=in:d=0.65,afade=t=out:st=10.75:d=1.25','-c:a','aac','-b:a','128k','-movflags','+faststart',output+'/battle.mp4'])
}
server.listen(0,'127.0.0.1',()=>run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()))
