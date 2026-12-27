// Exercise menus with the game's actual standard-pad input path. No pointer,
// browser Tab navigation or synthetic clicks are used to activate commands.
const {browserTest}=require('./lab.cjs')
browserTest(async({load})=>{
 const page=await load({width:1280,height:720,title:true})
 await page.waitForLoadState('networkidle')
 const summary=await page.evaluate(async()=>{
  const {g,w,c,show,input,paint,sound}=game
  const p={id:'Xbox',index:0,connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[p]})
  const $=sel=>document.querySelector(sel)
  const focus=()=>$('#panel .pad-focus')||document.activeElement
  function check(ok,msg){
   if(!ok)throw Error(msg+' in '+game.panel+' · '+(focus()?.outerHTML||'').slice(0,160))
  }
  const drive=(...ids)=>{
   p.buttons.forEach((b,i)=>b.pressed=ids.includes(i))
   if(c.title)advanceFrame(performance.now())
   else input(1/30)
  }
  const tap=(...ids)=>{drive(...ids);drive()}
  function seek(selector){
   const first=focus()
   for(let i=0;i<500;i++){
    if(focus().matches(selector))return
    tap(7)
    if(focus()===first)break
   }
   check(false,'No controller route to '+selector)
  }
  function choose(action){
   seek('[data-do="'+action+'"]');tap(0)
  }
  let pages=0,fields=0
  function traverse(){
   const all=[...document.querySelectorAll('#panel button:enabled,#panel input:enabled,#panel select:enabled,#panel summary')].filter(n=>n.offsetWidth)
   const start=focus(),touched=new Set()
   for(let i=0;i<all.length;i++){touched.add(focus());tap(7)}
   check(all.length&&all.every(n=>touched.has(n))&&focus()===start,'Unreachable field')
   pages++;fields+=all.length
  }
  w.draw=()=>{}
  tap(13);check(document.activeElement.dataset.do==='practice:open','Title')
  tap(0);check($('#welcome .practice-note'),'Practice')
  tap(1);check(!$('#welcome .practice-note'),'Back')
  tap(9);check(!c.title,'Start')
  window.v=await mod('voyage')
  const {recruit}=await mod('campaign')
  const f=game.ship(),home=g.ports[0]
  Object.assign(g,{t:65,gold:50000,dock:0,ships:[f]})
  for(const i of [0,1])Object.assign(g.ports[i],{owned:true,faction:0,level:3,fort:100})
  recruit(g,0)
  show('Ship');traverse()
  tap(5);check(game.panel==='Orders','Next tab');traverse()
  tap(4);check(game.panel==='Ship','Previous tab')
  tap(3);check(focus().dataset.do==='show:Ship','Header')
  choose('finder');check(focus().id==='book-search','Find commands')
  tap(0);tap(0);tap(10);tap(11)
  check(!$('#pad-writing').hidden&&game.panel==='Find','Keyboard owns both sticks')
  tap(9);check($('#book-search').value==='A','Commit search')
  tap(1);check(game.panel==='Ship','Return from search')
  choose('show:Council');traverse()
  choose('council:tab:islands');traverse()
  choose('council:harbor:0:economy')
  seek('#harbor-select');tap(15)
  check(focus().value==='1','Island picker')
  tap(14);check(focus().value==='0','Island picker return')
  for(const key of ['works','shipping','defenses','yards','governor']){
   choose('council:harbor:0:'+key);traverse()
  }
  choose('council:appoint:0')
  choose('council:authority:1')
  choose('council:fleetPlan:0')
  choose('council:duty:4')
  choose('council:fleetHull:1')
  choose('council:fleetLead:'+g.council.captains[0].id)
  choose('council:fleetSize:1')
  choose('council:budget:4')
  choose('council:reserve:2')
  const city=home.province
  check(city.duties.fleet&&city.fleetKind!==2&&city.fleetGoal===2&&city.budget===5500&&city.reserve===5000,'Fleet plan')
  check(focus().dataset.do==='council:reserve:2','Focus after review')
  traverse()
  tap(1)
  check(focus().dataset.do==='council:harbor:0:economy','Return to same island')
  choose('council:filter:5')
  check(document.querySelectorAll('.island-row').length===1,'Delegated fleet filter')
  choose('council:fleetPlan:0')
  check(focus().dataset.do==='council:duty:4','Direct fleet control')
  show('Voyage')
  choose('quality:auto')
  check($('#panel [data-do="quality:auto"].on'),'Select Auto with the controller')
  choose('quality:1')
  check($('#panel [data-do="quality:1"].on'),'Return to a fixed resolution')
  for(const tab of ['Voyage','Controls','Graphics','Market','Shipyard','Refit','Governor','Armament','Tavern','Invasion']){
   show(tab);check(game.panel===tab,'Open '+tab);traverse()
  }
  tap(5);check(game.panel==='Invasion','Inactive tab group')
  show('Tavern');tap(5);tap(1);check(game.panel==='Market','Tavern back')
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const lockerTap=async i=>{drive(i);await frame();drive();await frame()}
  choose('locker');await frame();await frame()
  check($('#locker[open]'),'Armory opens')
  await lockerTap(2);await lockerTap(3)
  check($('#locker select[aria-label="Category"]').selectedIndex===1,'Armory category')
  check($('#locker select[aria-label="Sort"]').selectedIndex===1,'Armory sort')
  await lockerTap(4)
  check($('#locker h2').textContent==='Equipment','Armory inventory')
  await lockerTap(13);check($('#locker .pad-focus'),'Armory navigation')
  await lockerTap(1);check(!$('#locker')&&game.panel==='Market','Return to merchant')
  show('Fleet',false,true);traverse()
  show('Chart',false,true);traverse()
  show('Controls')
  choose('remap:10');tap(11)
  check($('[data-do="remap:10"] b').textContent==='RS','Swap controller buttons')
  choose('remap:reset')
  check($('[data-do="remap:10"] b').textContent==='LS','Restore standard layout')
  seek('input[type=range]')
  const initial=focus().value
  tap(+initial<+focus().max?15:14);check(initial!==focus().value,'Adjust slider')
  show('')
  g.dock=null
  g.engaged=true
  v.spawn(g,4,f.x+85,f.z,g.war[0])
  let mode
  sound.update=(t,m)=>{mode=m}
  const score=()=>{drive();paint(.016,0);return mode}
  check(score()==='battle','Battle music')
  show('Chart');g.engaged=false
  check(score()==='battle','Retain battle music')
  show('Ship');check(score()==='battle','Retain through navigation')
  show('');check(score()==='peace','Resume sailing music')
  show('Council');g.engaged=true;check(score()==='peace','Retain sailing music')
  return {pages,fields,governor:city.governor,target:city.fleetGoal,music:mode}
 })
 console.log('Menus, governor, controls and music passed.',summary)
})
