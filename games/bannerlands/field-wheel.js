import {FORTS,fortPlan} from './fortifications.js';
import {MANPOWER_RESERVE,FARM_UPGRADES,farmVillages} from './farms.js';
import {MAX_RESERVE,RECRUIT_RADIUS,RECRUIT_POLICIES} from './recruitment.js';

// Display prices from the simulation. Only the match owner executes purchases.
const shapes = {
  shield: ['Shield Wall', [6,6,6]],
  column: ['Assault Column', [4,4,4,4,4]],
  wedge: ['Wedge', [1,3,5,7]]
};
const castleActions = [
  ['hall','Town Hall','crown',0,-82],
  ['defenses','Defenses','shield',-76,-42],
  ['city','City','castle',76,-42],
  ['recruit','Manpower','swords',76,43],
  ['repair','Repair','repair',0,82],
  ['rally','Rally','flag',-76,43],
  ['works','Works','works',0,0]
];
const structureActions={
  castle:castleActions,
  recruitment:[
    ['priority','Priority','upgrade',0,-82],
    ['normal','Normal','equal',-80,-42],
    ['low','Low','low',80,-42],
    ['hire','Hire now','swords',-80,43],
    ['reserve','Reserve','reserve',80,43],
    ['stop','Stop','pause',0,82],
    ['back','Back','castle',0,0]
  ],
  producer:[
    ['stop','Stop','pause',0,-70],
    ['normal','Resume','play',0,-70],
    ['rally','Rally','flag',-66,36],
    ['district','Manpower','castle',66,36]
  ],
  farm:[
    ['fields','Farmland','wheat',0,-82],
    ['market','Market','coin',-90,-42],
    ['hall','Muster hall','swords',90,-42],
    ['palisade','Palisade','shield',-90,43],
    ['watch','Watchtower','eye',90,43],
    ['district','Find castle','castle',0,82],
    ['dismiss','Close','close',0,0]
  ],
  reserve:[
    ['0','None','0',-84,-42],
    ['25','Save 25','25',84,-42],
    ['50','Save 50','50',-84,43],
    ['100','Save 100','100',84,43],
    ['dismiss','Close','close',0,-82],
    ['custom','Set custom','confirm',0,82]
  ],
  tower:[
    ['upgrade','Upgrade','upgrade',0,-70],
    ['details','Tower stats','eye',66,36],
    ['dismiss','Close','close',-66,36]
  ],
  fort:[
    ['upgrade','Upgrade','upgrade',-78,0],
    ['repair','Repair','repair',78,0],
    ['gate','Gate','castle',0,-82],
    ['defense','Defense','shield',0,82],
    ['works','Works','works',0,0]
  ]
};
const wheelTitles={formation:'Choose a formation',castle:'Castle actions',tower:'Tower actions',
  fort:'Fortification actions',farm:'Farm upgrades',producer:'Training post',recruitment:'Castle recruitment',reserve:'Manpower reserve'};
const wheelPaths={
  pause:'M8 5h2v14H8zM14 5h2v14h-2z',play:'M6 4l13 8-13 8z',
  equal:'M4 9h16M4 15h16',low:'M4 4l8 8 8-8M4 13l8 8 8-8',
  reserve:'M3 10h18v10H3zM3 10V7l3-3h12l3 3v3M10 10v4h4v-4M6 10v10m12-10v10',
  confirm:'M3 13l6 6L21 5',
  wheat:'M12 22V8m0 1Q8 6 12 2q4 4 0 7Zm0 5Q6 14 5 8q6 0 7 6Zm0 0q6 0 7-6-6 0-7 6Zm0 6q-6 0-7-6 6 0 7 6Zm0 0q6 0 7-6-6 0-7 6Z'
};
function wheelIcon(name){
  if(/^\d+$/.test(name))return name;
  const path=wheelPaths[name];
  return path?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>':
    '<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
}
const policyLabels={priority:'Priority',normal:'Normal',low:'Low',stop:'Stopped'};
const option=(status,description,selected)=>({status,description,available:true,selected});
function reserveQuote(owner){
  const saved=owner.manpowerReserve||0,limit=Math.min(owner.manpowerCap,MAX_RESERVE);
  const info={heading:'Kingdom reserve · '+saved+' Manpower',custom:option('0–'+limit,'Save Manpower for manual recruitment')};
  info.custom.limit=limit;
  info.custom.value=saved;
  for(const n of [0,25,50,100]){
    info[n]=option(n===saved?'Active':'',n?'Keep '+n+' Manpower for manual recruitment':'Spend freely on automatic training',n===saved);
    info[n].available=n<=limit;
  }
  return info;
}
function recruitmentQuote(g,b,owner){
  let posts=0;
  for(const p of g.buildings)if(p.hp>0&&p.team===b.team&&p.id!==b.id&&p.recruitKeep===b.id)posts++;
  const details={
    heading:'Castle + '+posts+' nearby post'+(posts===1?'':'s')+' · '+RECRUIT_RADIUS+' tiles',
    hire:option('Manual','Recruit troops from the army menu'),
    back:option('','Back to castle actions'),
    reserve:option('Realm · '+(owner.manpowerReserve||0),'Set the kingdom-wide reserve')
  };
  const rules={priority:'First',normal:'In order',low:'Last',stop:'Pause all'};
  for(const key of RECRUIT_POLICIES){
    const selected=key===(b.recruitPolicy||'normal');
    details[key]=option(selected?'Active':rules[key],rules[key]+' · Automatic training at this castle and its nearby posts',selected);
  }
  return details;
}
function producerQuote(g,b){
  const keep=g.byId.get(b.recruitKeep);
  return {
    heading:'Auto training · '+policyLabels[b.recruitPriority||'normal'],
    stop:b.trainingStopped?null:option('This post','Pause training here and save progress'),
    normal:b.trainingStopped?option('This post','Follow the local recruitment policy again'):null,
    rally:option('','Set a rally point for this post'),
    district:keep?option(policyLabels[keep.recruitPolicy||'normal'],'Manage the nearest castle’s recruitment'):null
  };
}
function farmQuote(g,id,owner){
  const f=g.farms[id];
  if(!f||f.ownerTeam!==owner.id)return null;
  const built=f.upgrades||[],recovery=Math.ceil(f.recoveryUntil-g.time);
  const blocked=recovery>0?'Rebuilding · '+recovery+'s':f.contested?'Under attack':'';
  const site=g.castles.find(c=>c.id===f.castleId);
  const rate='+'+Number((f.yieldRate||0).toFixed(2))+' MP/min';
  const penalty=f.cut?' · Cut off':f.excess?' · Over limit':'';
  const info={
    heading:(f.villageName||f.name)+' · '+(blocked||rate+penalty),
    dismiss:option(built.length+' / 2 built','Two improvements per '+(f.village?'village':'farm')),
    district:site?.team===owner.id?option('','Locate '+site.name):null
  };
  for(const [key,d] of Object.entries(FARM_UPGRADES)){
    const selected=built.includes(key),full=built.length>=2;
    const effect=(!f.village&&d.singleShort)||d.short;
    info[key]={label:d.label,cost:d.cost,description:d.description,selected,
      status:selected?'Built':full?'Full':d.cost+'g · '+effect,
      available:!selected&&!full&&!blocked&&owner.gold>=d.cost};
  }
  return info;
}

// Check the visible footprint only on a tap. A village center and its three
// fields open the same improvements. Troop orders take priority in app.js.
export function farmAt(g,p,view,project){
  const team=g.playerTeam??0,z=view.zoom;
  let closest=null,best=1;
  function hit(site,f,width){
    if(f.ownerTeam!==team)return;
    const pos=project(site.x,site.y,view);
    const dx=(p.x-pos.x)/Math.max(12,width*z),dy=(p.y-pos.y+13*z)/Math.max(12,65*z);
    const score=dx*dx+dy*dy;
    if(score<best){best=score;closest=f;}
  }
  for(const f of g.farms)hit(f,f,98);
  for(const v of farmVillages(g))hit(v,v.farms[0],72);
  return closest;
}
const improvedTypes=new Set(Object.values(FORTS).map(d=>d.next).filter(Boolean));
export function structureQuote(g,id,team=g.playerTeam??0,mode){
  const owner=g.teams[team];
  if(!owner?.alive||g.winner!=null)return null;
  if(mode==='reserve')return reserveQuote(owner);
  if(mode==='farm')return farmQuote(g,id,owner);
  const b=g.byId.get(id);
  if(!b||b.team!==team||b.hp<=0)return null;
  if(mode==='recruitment')return b.type==='keep'?recruitmentQuote(g,b,owner):null;
  if(mode==='producer')return b.type!=='keep'&&g.productionUnit(b)?producerQuote(g,b):null;
  const priced=d=>({...d,available:d.alive&&!d.maxed&&owner.gold>=d.cost,
    next:d.maxed?'Maximum level':'Level '+d.nextLevel+' · '+d.nextHp+' maximum HP'+(b.type==='keep'?' · +'+MANPOWER_RESERVE.level+' Manpower capacity':'')});
  if(b.type==='keep'){
    const details=g.castleDetails(id,team);
    if(!details)return null;
    // The legacy Hall order only ever applies to the first surviving keep.
    const hall=g.buildings.find(p=>p.team===team&&p.type==='keep'&&p.hp>0);
    return {...details,hall:hall?.id===id?priced(g.townHallDetails(team)):null,
      recruit:option(policyLabels[b.recruitPolicy||'normal'],'Recruitment priority, reserve and manual hiring')};
  }
  if(b.type==='tower')return {upgrade:priced(g.towerDetails(id,team))};
  const k=g.byId.get(b.fort),d=FORTS[b.type];
  if(!d||!k||k.team!==team||k.type!=='keep'||k.hp<=0)return null;
  const complete=b.progress>=1;
  function work(action,busy,done){
    const next=action==='upgrade'?FORTS[d.next]?.label:null;
    const job=!complete?'Building':busy?busy:done?(action==='upgrade'?'MAX':'Intact'):null;
    const plan=job?null:fortPlan(g,k,{action,sectionId:b.id});
    return {label:d.label,next,cost:plan?.cost||0,available:!!plan?.ok&&owner.gold>=plan.cost,
      description:plan?.ok?plan.seconds+' seconds':plan?.message||job,
      status:job||(!plan.ok?'Unavailable':plan.cost+'g · '+plan.seconds+'s')};
  }
  return {
    upgrade:d.next||improvedTypes.has(b.type)?work('upgrade',b.upgrading&&'Upgrading',!d.next):null,
    repair:work('repair',b.repairing&&'Repairing',b.hp>=b.maxHp),
    gate:d.gate?{label:d.label,caption:b.open?'Close gate':'Open gate',available:complete,status:complete?'':'Building'}:null
  };
}
function insignia(rows){
  const dots = rows.flatMap((count,y)=>Array.from({length:count},(_,x)=>
    `<rect x="${16+(x-(count-1)/2)*4}" y="${12+(y-(rows.length-1)/2)*4.6}" width="3" height="3.4" rx=".65"/>`));
  return `<svg viewBox="0 0 35 27" aria-hidden="true" class="drillSign">${dots.join('')}</svg>`;
}

export function createFieldWheel({shell,canvas,pickShape,structureOrder,economyOrder}){
  const wheel=document.createElement('div');
  wheel.id='fieldWheel';
  wheel.setAttribute('role','group');
  wheel.hidden=true;
  shell.append(wheel);
  let anchor,pressed,structureId,heading,amount;
  const choices=new Map();
  function close(){
    wheel.hidden=true;
    pressed=null;
    structureId=null;
    delete shell.dataset.wheel;
  }
  function position(){
    if(wheel.hidden)return;
    const structure=wheel.dataset.mode!=='formation';
    const w=shell.clientWidth,h=shell.clientHeight;
    const margin=heading?Math.min(142,w/2):118;
    const top=heading?140:structure?110:86,bottom=structure?135:54;
    const reserve=Math.max(0,Math.min(58,(h-top-bottom)/2));
    const x=Math.min(w-margin,Math.max(margin,anchor.x));
    const y=Math.min(h-bottom-reserve,Math.max(top+reserve,anchor.y));
    wheel.style.left=x+'px';
    wheel.style.top=y+'px';
  }
  function add(id,label,graphic,x,y){
    const b=document.createElement('button');
    b.type='button';
    b.dataset.choice=id;
    b.style.setProperty('--dx',x+'px');
    b.style.setProperty('--dy',y+'px');
    b.innerHTML=`<i>${graphic}</i><span>${label}</span><small></small>`;
    choices.set(id,b);
    wheel.append(b);
    return b;
  }
  function show(p,id=null,mode=id==null?'formation':'castle'){
    close();
    anchor=p;
    structureId=id;
    shell.dataset.wheel=wheel.dataset.mode=mode;
    wheel.setAttribute('aria-label',wheelTitles[mode]);
    choices.clear();
    wheel.replaceChildren();
    heading=amount=null;
    if(['recruitment','producer','farm','reserve'].includes(mode)){
      heading=document.createElement('strong');
      wheel.append(heading);
    }
    if(mode==='reserve'){
      amount=document.createElement('input');
      amount.type='number';amount.inputMode='numeric';amount.min='0';amount.step='1';amount.required=true;
      amount.setAttribute('aria-label','Custom Manpower reserve for manual recruitment');
      amount.addEventListener('focus',()=>amount.select());
      amount.addEventListener('keydown',e=>{
        if(e.key==='Enter'){e.preventDefault();choices.get('custom').click();}
      });
      wheel.append(amount);
    }
    if(mode!=='formation'){
      for(const [key,label,icon,x,y] of structureActions[mode]){
        add(key,label,wheelIcon(icon),x,y);
      }
    }else{
      Object.entries(shapes).forEach(([key,[label,rows]],i)=>{
        add(key,label,insignia(rows),(i-1)*78,i===1?-48:0);
      });
    }
    wheel.hidden=false;
    position();
  }
  function quote(details){
    if(!details)return close();
    if(heading&&heading.textContent!==details.heading)heading.textContent=details.heading;
    if(amount){
      if(!amount.max)amount.value=String(details.custom.value);
      if(amount.max!==String(details.custom.limit))amount.max=String(details.custom.limit);
    }
    for(const key of Object.keys(details)){
      if(key==='heading')continue;
      const b=choices.get(key),info=details[key];
      if(!b)continue;
      if(b.hidden!==!info)b.hidden=!info;
      if(!info)continue;
      const label=b.querySelector('span');
      if(info.caption&&label.textContent!==info.caption)label.textContent=info.caption;
      const price=info.maxed?(key==='repair'?'Intact':'MAX'):info.cost+'g';
      const status=info.status??((key==='repair'?'':'Lv '+info.level+' · ')+price);
      if(b.lastChild.textContent!==status)b.lastChild.textContent=status;
      if(b.disabled!==!info.available)b.disabled=!info.available;
      if(info.selected!=null&&b.getAttribute('aria-pressed')!==String(info.selected))b.setAttribute('aria-pressed',String(info.selected));
      const title=[info.label,info.next,info.description].filter(Boolean).join(' · ');
      if(b.title!==title)b.title=title;
      const name=label.textContent+' '+status+' '+title;
      if(b.getAttribute('aria-label')!==name)b.setAttribute('aria-label',name);
    }
  }
  // The first finger is still down when a long press opens the wheel.
  // Only a new press on an option, or keyboard activation, can choose it.
  wheel.addEventListener('pointerdown',e=>pressed=e.target.closest('button'));
  wheel.addEventListener('pointercancel',()=>pressed=null);
  wheel.addEventListener('keydown',e=>{
    if(e.key!=='Escape')e.stopPropagation();
  });
  wheel.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(wheel.hidden||!b||b.hidden||b.disabled||e.detail&&b!==pressed)return;
    const id=structureId,key=b.dataset.choice,mode=wheel.dataset.mode;
    if(key==='custom'&&!amount.reportValidity())return;
    const value=key==='custom'?amount.valueAsNumber:null;
    close();
    canvas.focus({preventScroll:true});
    if(key==='dismiss')return;
    if(heading)economyOrder(id,mode,key,value);
    else if(id!=null)structureOrder(id,key);
    else pickShape(key,shapes[key][0]);
  });
  document.addEventListener('pointerdown',e=>{
    if(!wheel.hidden&&e.target!==canvas&&!wheel.contains(e.target))close();
  },true);
  window.addEventListener('resize',position);
  window.addEventListener('blur',close);
  canvas.addEventListener('wheel',close);
  return {show,close,quote,get open(){return !wheel.hidden;},get structureId(){return structureId;},get mode(){return wheel.dataset.mode;}};
}
