import {FORTS,PRESETS,STAGES,settlementInfo,fortPlan} from './fortifications.js';

const materials=['palisade','reinforced_palisade','stone_wall','reinforced_wall','inner_wall','moat','barricade'];
const button=(action,text)=>'<button type="button" data-fort="'+action+'">'+text+'</button>';
const options=list=>list.map(key=>'<option value="'+key+'">'+FORTS[key].label+' · '+FORTS[key].cost+'g</option>').join('');
const tabs={build:'Fortifications',defense:'Defense'};
const element=(parent,tag,id,markup)=>{
 const el=document.createElement(tag);
 el.id=id;el.hidden=true;el.innerHTML=markup;parent.appendChild(el);return el;
};
export function createFortPanel({field,gameOf,paintFort,ready,toast,reset,redraw,view,project,selected,buildingAt}){
 const sheet=element(field,'section','fortPanel',
  '<header><b id="fortName"></b>'+button('fold','−')+'</header>'+
  '<small id="fortStatus"></small>'+
  '<nav>'+Object.entries(tabs).map(([id,label])=>button(id,label)).join('')+'</nav>'+
  '<div id="fortWorks">'+
   '<small id="fortGrowth"></small>'+button('invest','Fund district')+
   '<label>Wall material<select id="fortMaterial">'+options(materials)+'</select></label>'+
   '<div class="fortGrid">'+button('perimeter','Fortify settlement')+button('expand','Expand perimeter')+
   button('upgrade','Upgrade defenses')+button('custom','Custom wall')+button('gate','Add gatehouse')+button('tower','Add tower')+
   button('repair','Repair defenses')+button('clear','Clear rubble')+'</div>'+
   '<label>All structures<select id="fortKind">'+options(Object.keys(FORTS))+'</select></label>'+
   '<div class="fortSpec"><canvas id="fortArt" width="112" height="96" aria-hidden="true"></canvas><small id="fortRole"></small></div>'+button('place','Place structure')+button('remove','Remove selected section')+
  '</div>'+
  '<div id="fortDefense"><label id="fortCompanyLabel">Defending company<select id="fortCompany"></select></label><div class="fortGrid">'+
   button('man','Man the walls')+button('close','Close gates')+button('open','Open gates')+
   button('reserves','Call reserves')+button('breach','Defend breach')+button('fallback','Fall back')+
   button('sally','Sally out')+button('alarm','Sound alarm')+button('emergency','Emergency repair')+
   button('withdraw','Withdraw guards')+'</div>'+
   '<label>Castellan<select id="fortCastellan">'+PRESETS.map(p=>'<option>'+p+'</option>').join('')+'</select></label>'+
   '<small id="fortControl"></small></div>');
 sheet.setAttribute('aria-label','Settlement command');
 sheet.querySelector('[data-fort=fold]').setAttribute('aria-label','Minimize fortifications');
 const quick=element(field,'div','fortQuick',button('show','Fortifications'));
 const quote=element(field,'section','fortQuote','<b id="fortCost"></b><small id="fortHint"></small><div>'+
  button('cancel','Cancel')+button('undo','Undo')+button('confirm','Build')+'</div>');
 quote.setAttribute('aria-label','Review fortification plan');
 const drawer=element(document.getElementById('buildingOrders'),'div','fortDrawer',button('show','Fortifications & defense'));
 const $=id=>document.getElementById(id),control=a=>sheet.querySelector('[data-fort="'+a+'"]');
 let current=null,section=null,tab='build',folded=false,plan=null,draft=null,lastGame=null;
 let companyKey=null,pressed=null,artKey=null;
 function showStructure(){
  if(!current)return;
  const team=gameOf().teams[current.team],type=$('fortKind').value;
  const key=team.sigil+'|'+team.color+'|'+type;
  if(artKey===key)return;
  status($('fortRole'),FORTS[type].role);
  paintFort($('fortArt'),type,team);
  artKey=key;
 }
 const status=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 function cancel(){draft=null;plan=null;quote.hidden=true;}
 function send(order){
  const g=gameOf(),r=g.fortify(order,g.playerTeam??0);
  if(r?.message)toast(r.message,!r.ok);
  if(r?.ok!==false)cancel();
  redraw();
 }
 function sync(buildings,active){
  const g=gameOf(),b=active&&buildings.length===1?buildings[0]:null;
  const keep=b?.type==='keep'?b:b?.fort?g.byId.get(b.fort):null;
  if(g!==lastGame||!keep||current?.id!==keep.id||section?.id!==(b?.fort?b.id:undefined)){
   cancel();folded=!!keep;
   tab=keep?.threatened||keep?.siegeStage?'defense':'build';
   if(keep)$('fortMaterial').value=keep.stage>=3?'stone_wall':'palisade';
   lastGame=g;
  }
  current=keep;section=b?.fort?b:null;
  const roster=g.teams[keep?.team]?.companies||[];
  if(keep&&tab==='defense'){
   const key=JSON.stringify(roster.map(c=>[c.id,c.name]));
   $('fortCompanyLabel').hidden=!roster.length;
   if(key!==companyKey){
    const list=$('fortCompany'),old=list.value;
    list.replaceChildren(new Option('Nearby defenders',''));
    for(const c of roster)list.add(new Option(c.name,String(c.id)));
    if(roster.some(c=>String(c.id)===old))list.value=old;
    companyKey=key;
   }
  }
  drawer.hidden=!keep;
  quick.hidden=!keep||!ready()||!!draft||!folded;
  sheet.hidden=!keep||!ready()||!!draft||folded;
  quote.hidden=!draft||!ready();
  if(!keep||!ready())return;
  if(draft){
   const cost=plan?.cost||0;
   quote.querySelector('[data-fort="confirm"]').disabled=!plan?.ok||g.teams[keep.team].gold<cost;
   return;
  }
  if(folded)return;
  const parts=g.buildings.filter(p=>p.fort===keep.id&&p.hp>0),guards=g.units.filter(u=>u.hp>0&&u.onWall&&g.byId.get(u.onWall)?.fort===keep.id);
  const info=settlementInfo(g,keep,parts),post=FORTS[section?.type],next=FORTS[post?.next];
  const gate=post?.gate,progress=section?.progress<1?Math.round(section.progress*100)+'% built · ':'';
  status($('fortName'),post?.label||'City '+(keep.cityLevel||1)+' · Defenses '+(keep.defenseLevel||1));
  const danger=keep.siegeStage||(keep.threatened?'Under attack':'');
  status($('fortStatus'),(danger?danger+' · ':'')+(keep.blockaded&&danger!=='Blockaded'?'Blockaded · ':'')+(section?progress+Math.ceil(section.hp)+' HP · '+(gate?(section.open?'Open · ':'Shut · '):''):'')+
   guards.length+' on duty · '+Math.floor(keep.supply??100)+'% supply'+(keep.breaches?.length?' · '+keep.breaches.length+' breaches':''));
  sheet.classList.toggle('underAttack',!!danger);
  $('fortWorks').hidden=tab!=='build';$('fortDefense').hidden=tab!=='defense';
  for(const key in tabs)control(key).setAttribute('aria-pressed',String(tab===key));
  status($('fortGrowth'),info.goal?'District '+info.score+'/'+info.goal+' · Next, '+STAGES[info.stage+1]:'District complete');
  control('invest').hidden=!info.cost;
  status(control('invest'),'Fund district · '+info.cost+'g');
  control('invest').disabled=g.teams[keep.team].gold<info.cost;
  control('remove').hidden=!section;
  control('clear').disabled=!keep.breaches?.length;
  control('upgrade').disabled=!!post&&(!next||section.progress<1||!!section.upgrading);
  status(control('upgrade'),post?section.upgrading?'Upgrading…':next?'Upgrade to '+next.label:'Fully upgraded':'Improve wall sections');
  status(control('close'),gate?'Close gate':'Close gates');status(control('open'),gate?'Open gate':'Open gates');
  $('fortCastellan').value=keep.castellan||'Manual';
  status($('fortControl'),keep.castellan&&keep.castellan!=='Manual'?'Your orders override the Castellan for 15 seconds.':'Tap a wall with soldiers selected to assign guards. Select a policy for automatic defense.');
  if(tab==='build')showStructure();
 }
 function preview(){
  const g=gameOf(),k=current;
  const manual=['place','custom'].includes(draft.action);
  plan=manual&&!draft.points.length?null:fortPlan(g,k,draft);
  const isCustom=draft.action==='custom';
  const valid=plan?.sites.filter(s=>!s.reason)||[];
  status($('fortCost'),!plan?'Choose a site':!plan.ok?plan.message:valid.length+' sections · '+plan.cost+' gold · '+plan.seconds+'s');
  const gates=valid.filter(s=>FORTS[s.type].gate).length,towers=valid.filter(s=>FORTS[s.type].tower).length;
  const next=FORTS[FORTS[draft.kind]?.next];
  status($('fortHint'),(manual?(isCustom?'Tap up to 9 corners. ':'Tap owned ground. '):'')+(plan?gates+' gold gates · '+towers+' blue towers'+
    (plan.invalid?' · '+plan.invalid+' red excluded':'')+(next?' · Next, '+next.label:''):'Pan or pinch to position the map.'));
  quote.querySelector('[data-fort="undo"]').hidden=!isCustom;
  quote.querySelector('[data-fort="confirm"]').disabled=!plan?.ok||g.teams[k.team].gold<plan.cost;
  status(quote.querySelector('[data-fort="confirm"]'),draft.action==='upgrade'?'Upgrade':draft.action==='repair'||draft.action==='emergency'?'Repair':'Build');
  sheet.hidden=true;quick.hidden=true;quote.hidden=false;
 }
 function click(e){
  const source=e.target.closest('[data-fort]'),action=source?.dataset.fort;
  // Some touch browsers send a click to the NEW control under a finger
  // after the battlefield's pointerup selected a keep. Require the matching
  // press. Keyboard and assistive activation have detail zero.
  if(e.detail&&source!==pressed){e.preventDefault();return;}
  pressed=null;
  if(!current||!action)return;
  if(action==='fold'){folded=true;redraw();return;}
  if(action==='show'){reset();folded=false;redraw();return;}
  if(action==='build'||action==='defense'){tab=action;redraw();return;}
  if(action==='cancel'){cancel();redraw();return;}
  if(action==='undo'){draft.points.pop();preview();return;}
  if(action==='confirm'){
   if(!plan?.ok)return;
   const fresh=fortPlan(gameOf(),current,draft);
   if(!fresh.ok||fresh.cost!==plan.cost||fresh.sites.length!==plan.sites.length){
    preview();toast('The plan changed. Review it before building.',true);return;
   }
   send(draft);return;
  }
  const order={keepId:current.id,action};
  const company=Number($('fortCompany').value);
  if(tab==='defense'&&company&&['man','sally','reserves','withdraw','breach','fallback'].includes(action)){
   order.ids=gameOf().units.filter(u=>u.team===current.team&&u.hp>0&&u.companyId===company).map(u=>u.id);
   if(!order.ids.length){toast('No surviving company members.',true);return;}
  }
  if(section&&(['remove','upgrade','repair','withdraw','man'].includes(action)||FORTS[section.type].gate&&['open','close'].includes(action)))order.sectionId=section.id;
  if(['custom','place','gate','tower','perimeter','expand','upgrade','repair','emergency'].includes(action)){
   reset();
   if(['custom','perimeter','expand'].includes(action))order.kind=$('fortMaterial').value;
   if(['place','gate','tower'].includes(action)){
    order.action='place';
    order.kind=action==='gate'?'gatehouse':action==='tower'?'archer_tower':$('fortKind').value;
   }
   draft={...order,points:[]};preview();return;
  }
  send(order);
 }
 for(const el of [quote,sheet,quick,drawer]){
  el.addEventListener('pointerdown',e=>{pressed=e.target.closest('[data-fort]');});
  el.addEventListener('pointercancel',()=>{pressed=null;});
  el.addEventListener('click',click);
 }
 $('fortKind').addEventListener('change',showStructure);
 $('fortCastellan').addEventListener('change',e=>send({keepId:current.id,action:'appoint',preset:e.target.value}));
 return {
  sync,cancel,
  fold(){folded=true;},
  open(panel){if(panel==='build'||panel==='defense')tab=panel;folded=false;redraw();},
  key(e){
   if(!draft||e.key!=='Escape')return false;
   e.preventDefault();cancel();redraw();return true;
  },
  tap(p,w,z){
   if(draft){
    if(z.button===2){cancel();redraw();return true;}
    if(z.button!==0||z.moved)return false;
    if(draft.action==='place')draft.points.length=0;
    if(draft.action==='custom'||draft.action==='place'){
     if(draft.points.length>=9){toast('Undo a corner to move it.');return true;}
     draft.points.push({x:Math.floor(w.x)+.5,y:Math.floor(w.y)+.5});
     preview();
    }
    return true;
   }
   if(z.moved||z.shift||z.button!==0||!ready())return false;
   const troops=selected();
   if(!troops.length)return false;
   const b=buildingAt(p,false,z.touch&&troops.length>1);
   if(!b?.fort||!FORTS[b.type].slots||b.progress<1)return false;
   send({keepId:b.fort,sectionId:b.id,action:'man',ids:troops.map(u=>u.id)});
   return true;
  },
  draw(c){
   if(!plan||quote.hidden)return;
   c.save();c.setTransform(view.dpr,0,0,view.dpr,0,0);
   const w=28*view.zoom,h=14*view.zoom;
   for(const s of plan.sites){
    const a=project(s.x,s.y,view),d=FORTS[s.type];
    c.beginPath();c.moveTo(a.x-w,a.y);c.lineTo(a.x,a.y-h);c.lineTo(a.x+w,a.y);c.lineTo(a.x,a.y+h);c.closePath();
    c.strokeStyle=s.reason?'#ff6352':d.gate?'#ffd463':d.tower?'#79caff':'#9bf4b9';
    c.fillStyle=c.strokeStyle+'80';c.fill();c.lineWidth=1.6;c.stroke();
    if(view.zoom>.44&&(d.gate||d.tower||s.reason)){
     c.textAlign='center';c.font='bold 12px system-ui';c.fillStyle='#102225';
     c.fillText(s.reason?'×':d.gate?'G':'T',a.x,a.y+4);
    }
   }
   c.restore();
  }
 };
}
