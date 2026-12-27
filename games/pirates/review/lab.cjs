// Development-only instrumentation. Nothing here is imported by the game.
// Use a temporary browser profile and serve only the checked-out game.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright-core')
const origin='http://127.0.0.1:17777/'
const directory=origin+'games/pirates/'
const types={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',
 webp:'image/webp',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml',mp3:'audio/mpeg'}
const root=path.resolve(process.env.PIRATES_ROOT||path.join(__dirname,'../../..'))
const fileFor=rel=>path.join(root,rel)
const api=`
window.game={g,c,w,ship,fx,show,action,stepAboard,helm,launch,input,before,ocean,after,paint,refresh,
 saveNow,syncWeapon,equip,salvo,ord,muskets,sound,keys,
 get panel(){return panel},get paused(){return paused},get hero(){return hero},set hero(v){hero=v},
 get chart(){return typeof chart==='undefined'?null:chart},get fight(){return fight}}
window.mod=name=>import('./'+name+'.js')
`
async function browserTest(run){
 const launch=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}
 const browser=await chromium.launch({...launch,headless:true,args:[
  '--enable-webgl',...(process.env.PIRATES_D3D11==='1'?['--enable-gpu','--use-angle=d3d11']:[]),
  '--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--mute-audio','--js-flags=--expose-gc']})
 const errors=[]
 try{
  async function load({width=1280,height=720,touch=false,save,seed=12431,live=false,title=false}={}){
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch})
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
   page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text())})
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),rel=url.pathname.slice(1)
    if(url.origin+'/'!==origin)return route.abort()
    if(rel==='hub/play-signal.mjs')return route.fulfill({contentType:types.mjs,body:''})
    const ext=rel.split('.').at(-1)
    if(!Object.hasOwn(types,ext)||!(rel.startsWith('games/pirates/')||rel==='games/stonefall/three.module.js'))return route.fulfill({status:204})
    let body
    try{body=await fs.promises.readFile(fileFor(rel))}catch{return route.fulfill({status:404})}
    if(rel.endsWith('/tides.js')){
     body=body.toString()
     if(!live)body=body.replaceAll('requestAnimationFrame(frame)','window.advanceFrame=frame')
     body+=api
    }
    if(rel.endsWith('/ocean.js'))body=body.toString()
     .replace('const camera=new T.PerspectiveCamera','window.gpu=renderer;const camera=window.cam=new T.PerspectiveCamera')
     .replace('const scene=new T.Scene()','const scene=window.stage=new T.Scene()')
    return route.fulfill({contentType:types[ext],body})
   })
   await page.addInitScript(({save,seed})=>{
    if(save&&!sessionStorage.getItem('fixtureLoaded')){
     localStorage.setItem('pirates.meridian.1',save)
     sessionStorage.setItem('fixtureLoaded','1')
    }
    window.reseed=n=>{seed=n}
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
   },{save,seed})
   await page.goto(directory+'index.html',{timeout:90000})
   await page.waitForFunction(()=>window.game,undefined,{timeout:20000})
   if(title)return page
   await page.evaluate(async resume=>{
    window.v=await mod('voyage')
    const gl=gpu.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    window.rendererName=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
    game.launch(resume)
    window.draw=(dt=1/30)=>{game.g.t+=dt;game.w.draw(dt,game.c,game.hero?[game.hero]:[])}
   },!!save)
   await page.waitForLoadState('networkidle')
   return page
  }
  await run({browser,load,errors,root})
  if(errors.length)throw Error(errors.join('\n'))
 }finally{await browser.close()}
}
module.exports={browserTest}
