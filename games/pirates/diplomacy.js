// Faction decisions use the same war list as ports, batteries and merchant routes.
// Store deadlines on the voyage clock so menus and closed saves cost no time.
import {active,colors,diplomacy,houses,rival} from './voyage.js'

const powers=[1,2,3,4]
const motives=['','naval firepower','control of trade','fleet size','island holdings']
const truce=300, accord=480, response=75, payment=250
const actions=new Set(['join','leave','war','peace','accept','refuse','pact'])
const timeLeft=(g,end)=>Math.max(0,Math.ceil(end-g.t))
const clock=(g,end)=>{
  const s=timeLeft(g,end)
  return Math.floor(s/60)+'m '+s%60+'s'
}

export function initDiplomacy(g){
  // Do not reset existing wars or agreements when loading an older voyage.
  return g.treaties??={
    next:g.t+45,pending:null,until:[0,0,0,0,0],lock:[0,0,0,0,0]
  }
}

function balance(g){
  const sails=[0,0,0,0,0,0],ports=sails.slice(),borders=new Set()
  let holdings=0,hubs=0,guns=0,merchants=0
  for(const s of g.ships)if(active(s)){
    sails[s.faction]++
    if(s.faction===0){
      guns+=s.guns
      if(s.mission==='Trade')merchants++
    }
  }
  for(const p of g.ports){
    ports[p.faction]++
    if(p.owned){
      holdings++
      if(p.policy==='Trade')hubs++
      if(p.region!=null)borders.add(p.region)
    }
  }
  const regional=new Set(g.ports.filter(p=>borders.has(p.region)).map(p=>p.faction))
  const influence=holdings*12+Math.max(0,sails[0]-1)*5+Math.floor(guns/40)
  const specialty=[0,Math.floor(guns/13),hubs*5+merchants*6,Math.max(0,sails[0]-1)*3,holdings*5]
  const score=[0]
  for(const i of powers){
    const nearby=regional.has(i)?6:0
    const goodwill=g.war.includes(rival[i])?8:0
    score[i]=influence+specialty[i]+nearby-goodwill
  }
  return {sails,ports,holdings,score}
}

function settleWar(g,i){
  const d=initDiplomacy(g)
  d.until[i]=0
  d.lock[i]=g.t+180
  if(d.pending?.flag===i)d.pending=null
  diplomacy(g,i,'war')
  // Reopen sea targeting only when a target is selected again.
  g.target=null
}

export function tickDiplomacy(g,dt,note=()=>{}){
  const d=initDiplomacy(g)
  if(d.pending){
    const {flag,until}=d.pending
    if(g.league===flag||g.war.includes(flag)){ d.pending=null;return }
    if(until>g.t)return
    // Do not start a war while the player cannot respond or is ashore.
    if(g.link!=null||g.dock!=null){d.pending.until=g.t+15;return}
    d.pending=null
    d.next=g.t+125
    if(!g.ports.some(p=>p.faction===flag))return
    settleWar(g,flag)
    note(houses[flag]+' declared war after the deadline.')
    return
  }
  if(g.t<d.next||g.dock!=null||g.link!=null)return
  d.next=g.t+20
  // Never force more than two political wars. The Armada is always hostile.
  if(powers.filter(i=>g.war.includes(i)).length>=2)return
  const {ports,score}=balance(g)
  const flag=powers.filter(i=>ports[i]&&i!==g.league&&!g.war.includes(i)&&
    d.until[i]<=g.t&&score[i]>=32).sort((a,b)=>score[b]-score[a])[0]
  if(!flag)return
  d.pending={flag,until:g.t+response,cost:payment}
  note(houses[flag]+' demands tribute. Open Factions within '+response+'s.')
}

// The strongest nearby enemy prefers contested regions, then poorly defended
// and valuable ports. Rotate the aggressor so a distant empire can still raid.
export function raidPlan(g){
  const owned=g.ports.filter(p=>p.owned)
  if(!owned.length)return null
  const {ports,score,sails}=balance(g)
  const enemies=g.war.filter(i=>i>0&&i!==g.league&&ports[i]>0)
  if(!enemies.length)return null
  const borders=new Map()
  for(const i of enemies)borders.set(i,new Set(g.ports.filter(p=>p.faction===i&&p.region!=null).map(p=>p.region)))
  const threat=i=>(owned.some(p=>borders.get(i).has(p.region))?100:0)+Math.min(90,score[i]||0)
  enemies.sort((a,b)=>threat(b)-threat(a))
  const wave=Math.floor(g.t/240)
  const flag=enemies[wave%3===0?0:wave%enemies.length]
  const priority=p=>(borders.get(flag).has(p.region)?200:0)+p.level*9-p.fort+
    (p.policy==='Defence'?-24:0)+(p.id+wave)%7
  const port=owned.sort((a,b)=>priority(b)-priority(a))[0]
  const count=Math.min(5,2+Math.floor(owned.length/5)+Math.floor(sails[0]/10))
  return {flag,port,count}
}

export function diplomaticOrder(g,action,index){
  if(!actions.has(action))return null
  const i=Number(index)
  if(i===5)return 'The Dread Armada refuses treaties.'
  if(!powers.includes(i))return 'Unknown faction.'
  const d=initDiplomacy(g),name=houses[i],war=g.war.includes(i)
  const pending=d.pending?.flag===i
  if(action==='join'){
    if(i===g.league)return 'Already a member.'
    if(d.lock[i]>g.t)return name+' will negotiate membership in '+clock(g,d.lock[i])+'.'
    if(!g.ports.some(p=>p.faction===i))return 'No ports remain under that flag.'
    if(g.ports[g.shoreVisit??g.dock]?.faction===rival[i])return 'Leave the rival port first.'
    // Joining breaks agreements with that faction's rival.
    if(!g.war.includes(rival[i]))settleWar(g,rival[i])
    diplomacy(g,i,'join')
    if(pending)d.pending=null
    d.until[i]=0
    d.next=g.t+125
    return 'Joined '+name+'. At war with '+houses[rival[i]]+'.'
  }
  if(action==='leave'){
    if(g.league!==i)return 'You do not sail under this banner.'
    diplomacy(g,i,'leave')
    return 'Left '+name+'. Existing wars continue.'
  }
  if(action==='peace'){
    if(!war)return 'Already at peace.'
    if(g.gold<400)return 'A truce costs 400 gold.'
    diplomacy(g,i,'peace')
    d.until[i]=g.t+truce
    d.lock[i]=0
    return name+' accepted a five-minute truce.'
  }
  if(war)return 'Already at war.'
  if((action==='accept'||action==='refuse')&&!pending)return 'These terms have expired.'
  if(action==='pact'||action==='accept'){
    if(g.league===i||d.until[i]>g.t)return 'This faction is already friendly.'
    if(g.gold<payment)return 'A pact costs '+payment+' gold.'
    g.gold-=payment
    d.until[i]=g.t+accord
    if(pending){d.pending=null;d.next=g.t+125}
    return name+' accepted eight minutes of peace.'
  }
  if(g.ports[g.shoreVisit??g.dock]?.faction===i)return 'Leave the harbor first.'
  settleWar(g,i)
  d.next=g.t+125
  return 'War declared on '+name+'.'
}

const badge=i=>'<b style="display:inline-block;width:.78em;height:.78em;margin-right:.5em;background:#'+colors[i].toString(16).padStart(6,'0')+';border:1px solid #fff9;transform:rotate(45deg)"></b>'
const button=(label,order,i,off=false)=>'<button data-do="cmd:'+order+':'+i+'"'+(off?' disabled':'')+'>'+label+'</button>'
const row=(name,info,buttons)=>'<div class="row"><span>'+name+'<small>'+info+'</small></span>'+buttons+'</div>'

export function relations(g){
  const d=initDiplomacy(g),{sails,ports,holdings,score}=balance(g)
  let html=''
  if(d.pending){
    const {flag,until,cost}=d.pending
    html+='<h3>Answer within '+clock(g,until)+'</h3>'
    html+=row('<em>'+houses[flag]+' demands tribute</em>',
      'They fear your '+motives[flag]+'. Pay for eight minutes of peace or join them below. Refusing or missing the deadline means war.',
      button('Pay '+cost+' g','accept',flag,g.gold<cost)+button('Refuse','refuse',flag))
  }
  html+='<h3>'+badge(g.league)+houses[g.league]+' · '+holdings+' islands · '+sails[0]+' ships</h3>'
  html+='<p>Join one faction for naval support and better sale prices at its ports. Joining ends your previous membership and puts you at war with its rival. Leaving keeps existing wars.</p>'
  html+='<p>As you expand, wary neighbors may demand tribute. Buy a pact before war or negotiate a truce afterward. Declaring war breaks your agreement.</p>'
  for(const i of [...powers,5]){
    const war=g.war.includes(i),member=g.league===i,protectedNow=d.until[i]>g.t
    const status=war?'<em>At war</em>':member?'<i>Your faction</i>':protectedNow?'<i>Peace · '+clock(g,d.until[i])+'</i>':score[i]>=32?'Wary':'Neutral'
    let info=ports[i]+' ports · '+sails[i]+' ships',buttons=''
    if(i===5)info+=' · No treaties'
    else{
      info+='<br>Rival · '+houses[rival[i]]+'<br>Watches your '+motives[i]
      if(member)buttons+=button('Leave','leave',i)
      else if(d.lock[i]>g.t)info+='<br>Membership closed for '+clock(g,d.lock[i])
      else if(ports[i])buttons+=button('Join','join',i)
      if(war)buttons+=button('Truce 5m · 400 g','peace',i,g.gold<400)
      else if(d.pending?.flag!==i){
        if(!member&&!protectedNow&&ports[i])buttons+=button('Pact 8m · 250 g','pact',i,g.gold<250)
        buttons+=button('Declare war','war',i)
      }
    }
    html+=row(badge(i)+houses[i]+' · '+status,info,buttons)
  }
  return html
}
