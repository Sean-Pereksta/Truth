// Rendering preferences affect presentation only. Do not cull combatants from the simulation.
const labels={
 shipDetail:['Ship detail',202,225,250,310],crewRange:['Crew distance',185,210,235,280],
 shadows:['Shadows',0,0,1,1],water:['Water quality',0,1,2,3],
 smoke:['Smoke density',25,50,80,100],debris:['Floating debris',15,40,75,100],
 particles:['Particles',30,50,80,100],sailors:['Detailed sailors',16,32,60,100],
 animation:['Animation rate',12,20,30,60],distance:['Render distance',480,720,960,1280]
}
const presets=['Low','Medium','High','Ultra']
function profile(i){
 return Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[i+1]]))
}
export function initPreferences(g,quality=1){
 const i=quality<.7?0:quality<1?1:2
 g.graphics={preset:presets[i],...profile(i),...g.graphics}
 g.bindings??={}
 g.voices??=false
 g.difficulty??=1
}
export function changeGraphics(g,key,v){
 if(key==='preset'&&presets.includes(v))g.graphics={preset:v,...profile(presets.indexOf(v))}
 else if(key==='difficulty')g.difficulty=+v
 else if(key==='voices')g.voices=!g.voices
 else if(labels[key]?.slice(1).includes(+v)){
  g.graphics[key]=+v;g.graphics.preset='Custom'
 }
}
const button=(title,id,on)=>'<button data-do="'+id+'" class="'+(on?'on':'')+'">'+title+'</button>'
export function graphicsPanel(g){
 const q=g.graphics
 let html='<h3>Battle detail · '+q.preset+'</h3><p>Pick a preset or tune individual options. Choose Auto or a fixed resolution under Game &amp; sound.</p>'+
 presets.map(name=>button(name,'graphics:preset:'+name,q.preset===name)).join('')
 for(const [k,[label,...choices]] of Object.entries(labels)){
  const unit=['smoke','debris','particles'].includes(k)?'%':['crewRange','shipDetail','distance'].includes(k)?' m':''
  html+='<div class="row"><span>'+label+'</span><div>'+[...new Set(choices)].map(v=>
   button(k==='shadows'?v?'On':'Off':k==='water'?presets[v]:v+unit,'graphics:'+k+':'+v,q[k]===v)).join('')+'</div></div>'
 }
 return html
}
const commands={
 w:'Forward / raise sail',s:'Back / trim sail',a:'Left',d:'Right',shift:'Sprint / boost',' ':'Jump / volley / bail',alt:'Dodge',q:'Rally / port battery',e:'Interact / board / starboard battery',
 '[':'Lower barrel / shorten range',']':'Raise barrel / extend range','\\':'Reset to waterline',
 attack:'Attack / fire',guard:'Guard / aim broadside',bayonet:'Bayonet thrust',brace:'Bayonet guard',
 r:'Reload / repair / anchor',f:'Helm / cannon',x:'Cycle weapon',v:'Camera',g:'Lines',t:'Prepare boarding / call sailors',b:'Cross',n:'Recall / swim away',
 j:'Down / firing pattern',u:'Up',k:'Lookout',l:'Ammunition',i:'Inventory',c:'Crouch / hold for crew orders',o:'Ship orders',h:'Dock / lifeboat',m:'Chart',tab:'Fleet','.':'Battle near me'
}
const standard={attack:'mouse1',guard:'mouse2',bayonet:'z',brace:'control'}
const names={' ':'Space',alt:'Alt',shift:'Shift',mouse1:'LMB',mouse2:'RMB',control:'Ctrl',tab:'Tab'}
export function keyLabel(g,k){
 if(k==='aim')k='guard'
 if(k==='crouch')k='c'
 const key=g.bindings?.[k]||standard[k]||k
 return names[key]||key.toUpperCase()
}
export function logicalKey(g,k){
 return Object.keys(commands).find(a=>(g.bindings?.[a]||standard[a]||a)===k)||
  (commands[k]?'':k)
}
export function remap(g,key,v){
 if(!commands[key]||!v||v==='escape'||v==='p'||v==='meta'||v==='enter'||/^[0-9]$/.test(v))return false
 const previous=g.bindings[key]||standard[key]||key,other=logicalKey(g,v)
 if(commands[other])g.bindings[other]=previous
 g.bindings[key]=v
 return true
}
export function bindKey(g,key,refresh){
 if(key==='reset'){g.bindings={};refresh();return}
 const btn=document.querySelector('[data-do="bind:'+key+'"]')
 btn.textContent='Press a key…'
 function take(e){
  e.preventDefault();e.stopImmediatePropagation()
  const input=e.key.toLowerCase()
  if(input!=='escape')remap(g,key,input)
  refresh()
 }
 window.addEventListener('keydown',take,{once:true,capture:true})
 btn.addEventListener('blur',()=>{window.removeEventListener('keydown',take,true);btn.textContent=keyLabel(g,key)},{once:true})
 btn.focus()
}
export function controlsPanel(g){
 const key=k=>keyLabel(g,k)
 return '<h3>Quick commands</h3><p>Press 0 or tap the brass menu to change equipment or gunnery orders while the battle continues. Esc closes it. Hold '+key('c')+' or the Orders button, point at a crew command, then release. With a controller, hold View + left bumper and use the left stick. Return to the centre to cancel. At the helm tap '+key('c')+' to select by number or R for Repel Boats. On foot tap '+key('c')+' to crouch or stand. Sprinting brings you upright. With a firearm drawn, 5 raises or lowers it. A fitted scope zooms automatically. At a deck cannon, ] raises the barrel and [ lowers it.</p><h3>At sea</h3><p>Drag to look. Trim sail with '+key('w')+' / '+key('s')+' and steer with '+key('a')+' / '+key('d')+'. '+key('r')+' drops or raises anchor. Tap '+key('q')+' / '+key('e')+' to range, hold and release for a broadside. '+key('j')+' changes the firing pattern. '+key('l')+' changes shot and '+key('[')+' / '+key(']')+' adjusts range.</p><h3>Aim a battery</h3><p>Hold '+key('guard')+' or the left trigger while looking over the rail. With the trigger held, tilt the look stick up or down to set the range for both sides and all gun decks in 25 m steps. Wheel up raises elevation. Hold '+key('shift')+' for fine adjustments, or use '+key('[')+' / '+key(']')+' or the D-pad. Press '+key('\\')+' for the waterline at the chosen range. Press '+key('attack')+' or pull the right trigger to fire one round. Use '+key(' ')+' or the bottom face button for a volley. On touch, drag the Port or Starboard button up to enter the sights. Use the slider or + and −, then tap Fire. Release aim or tap × to leave. '+key('v')+' changes view.</p>'+
 '<h3>Find a battle</h3><p>Press '+key('m')+' at the helm and choose Battles. On the chart, click the left stick to open the same list. Sail to battle with Travel or Fast travel ×5. If the sea is quiet, choose Watch for battles to let time pass. Press '+key('6')+' or click the left stick at the helm to switch speeds on any course in clear water. Steering cancels the trip. After an attack, tap Resume or press '+key('6')+' or the left stick to follow the battle again at normal speed until clear.</p>'+
 '<h3>Fleet map</h3><p>Open the map with '+key('m')+' or '+key('tab')+'. Pan with WASD, arrow keys, the middle mouse button or a touch drag. Scroll or pinch to zoom. Left-click a ship or drag a box around several. Shift adds ships and Ctrl toggles them. A grouped marker selects its entire fleet. Right-click water to move. Hold right-click to open the command wheel. Press B for Battles, F for Flagship or G for General attack. An open card takes priority. Long routes offer Travel or Fast travel ×5. Right-click a friendly island and confirm Defend to keep the selected escorts there until recalled. Follow me calls available escorts within 500 m. On touch, use Select in Fleets and tap a destination.</p>'+
 '<h3>Fleet signals</h3><p>Choose a hostile ship and call for capture. Pick captains or individual ships. Port and Starboard turn the chosen guns toward that ship. General attack releases selected escorts from formation. With only the flagship selected it signals free escorts within 500 m. Use Follow me to reform.</p>'+
 '<h3>Island command</h3><p>Choose Council → Islands to manage construction, ship cargo, set governor duties or request defense. In Governor, choose Plan fleet to set a hull, a captain, a target and a budget. On the map, select a hostile island and call a siege. Open siege orders with F2 to change approach or recall.</p>'+
 '<h3>Ship orders</h3><p>On the map, open Ship orders and choose Fit fleet to see all your ships. Drag a box around escorts and tap water to send them there. Use the zoom buttons, − and + keys, or scroll over a point to zoom there. When placing an area order, scrolling adjusts its radius. Flagship restores the default view.</p>'+
 '<h3>Lifeboats</h3><p>Ships 34 m or longer carry lifeboats. Press '+key('h')+' on the main deck or jump beside a stowed boat. If the ship starts sinking, use '+key('h')+' to escape before it goes under. Hold '+key('shift')+' to boost or press '+key(' ')+' to bail. You are exposed to gunfire. Use '+key('x')+' to draw a gun. Pull alongside and press '+key('e')+' to board your fleet or raid an enemy alone. Press '+key('n')+' to abandon a raid and swim. At a beach or pier, use the Land prompt to go ashore. On land, press '+key('h')+' or choose Port for the market, tavern, governor, shipyard and refit services at a friendly island. Use '+key('e')+' inland to search and '+key('i')+' for the arms dealer. Return to the boat and press '+key('f')+' to push off. Send spare lifeboats with 9. Each brings back one chest. Replace lost boats at friendly ports.</p>'+
 '<h3>Raiding parties</h3><p>Tap an enemy nameplate to mark it. Inside 350 m tap Raid (7) for one boat or hold for one second to order nearby escorts to capture it. In Ship orders, select escorts and tap a hostile hull, then Capture together. In Orders, use Set guard to keep soldiers back. A red anchor warns of hostile grapples. Turn away or cut enemy lines with '+key('g')+' on your main deck.</p><h3>Boarding and guns</h3><p>'+key('g')+' within 68 m (85 m for galleys) casts lines. '+key('t')+' musters the party, '+key('b')+' crosses and '+key('m')+' sends them while you stay aboard. During a ship-to-ship raid, press '+key('t')+' to call spare sailors in waves. Repair and pump teams stay on duty. '+key('f')+' leaves the helm or takes a nearby gun. Swivel 360° by dragging, moving the mouse or using '+key('a')+' / '+key('d')+' or the stick. The dotted line estimates the center shot against current cover. Use the wheel for elevation, 1–6 for shot, '+key('r')+' to reload and '+key('f')+' to leave. At the shipyard, Rig cannons installs a Tempest Gatling for 24,000 gold per rail. Hold fire to crank through the 48-round drum. Solid (1) and scatter (2) rounds target sailors and barely chip hulls. Rig the incendiary feed for 60,000 gold per gun to unlock incendiary rounds (3). K climbs, J / U take stairs. With a blade drawn, hold R near a fire to douse it with water, or order Repairs. Below deck, R also patches breaches or pumps. Repeated hits and unchecked fires can tear open scorched planks.</p>'+
 '<h3>On foot</h3><p>Click for a quick strike or hold to charge. Right click just before contact to parry, then strike for a riposte. Hold right to block or aim. Strike while guarding to shove an enemy away at the cost of 26 guard. A perfect parry takes priority for a riposte. Land three quick attacks in succession for a guard-breaking finisher. Equip Dockside Knuckles for jabs and hooks. Alt dodges. Z thrusts with a bayonet and Ctrl braces it. Use 1–4 or scroll to swap weapons, Shift + scroll for camera distance. Find equipment at arms dealers, in wreckage and by exploring inland with E. Try Nassau or Tempest Reach.</p>'+
 '<h3>Captain orders</h3><p>Select a captain in Fleets or Council. Hunt for gold sends the squadron after isolated or weakened enemies. The captain collects actual treasure from wrecks until recalled or forced to retreat. Loot nearby signals available escorts within 500 m of your flagship to collect unclaimed treasure. Assigned defenders stay on station.</p>'+
 '<h3>Controller</h3><p>Use the sticks to move and look. At the helm, hold the left trigger and tilt the look stick up or down for ship-wide range. You can also hold View (Share or −) and tap D-pad up for longer cannon range or down for shorter range. Each tap moves one 25 m mark. Hold to keep adjusting. Tap View alone for the map at the helm. The triggers attack and guard on foot. Follow the button prompts. In menus, use the D-pad to move, bottom face button to select, right face button to return and shoulders to switch tabs.</p>'+
 '<p>On the map, pan with the movement stick, fine-tune with the look stick and zoom with the shoulders. Hold the bottom face button and pan to box-select. Hold the left face button for the wheel. Click the left stick for Battles or the right stick for Flagship. Use D-pad up for General attack, left for Fleets, right for Orders and down for Signals. The top face button jumps to the menu bar.</p>'+
 '<h3>Key bindings</h3><p>Choose an action, then press a key. Existing bindings swap. Esc cancels.</p>'+button('Restore defaults','bind:reset')+
 Object.entries(commands).map(([key,label])=>'<div class="row"><span>'+label+'</span>'+button(keyLabel(g,key),'bind:'+key)+'</div>').join('')
}
