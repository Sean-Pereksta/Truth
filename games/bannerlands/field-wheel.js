import {FORTS,fortPlan} from './fortifications.js';
import {MANPOWER_RESERVE} from './farms.js';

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
  ['recruit','Recruit','swords',76,43],
  ['repair','Repair','repair',0,82],
  ['rally','Rally','flag',-76,43],
  ['works','Works','works',0,0]
];
const structureActions={
  castle:castleActions,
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
const improvedTypes=new Set(Object.values(FORTS).map(d=>d.next).filter(Boolean));
export function structureQuote(g,id,team=g.playerTeam??0){
  const b=g.byId.get(id),owner=g.teams[team];
  if(!owner?.alive||!b||b.team!==team||b.hp<=0||g.winner!=null)return null;
  const priced=d=>({...d,available:d.alive&&!d.maxed&&owner.gold>=d.cost,
    next:d.maxed?'Maximum level':'Level '+d.nextLevel+' · '+d.nextHp+' maximum HP'+(b.type==='keep'?' · +'+MANPOWER_RESERVE.level+' Manpower capacity':'')});
  if(b.type==='keep'){
    const details=g.castleDetails(id,team);
    if(!details)return null;
    // The legacy Hall order only ever applies to the first surviving keep.
    const hall=g.buildings.find(p=>p.team===team&&p.type==='keep'&&p.hp>0);
    return {...details,hall:hall?.id===id?priced(g.townHallDetails(team)):null};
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

export function createFieldWheel({shell,canvas,pickShape,structureOrder}){
  const wheel=document.createElement('div');
  wheel.id='fieldWheel';
  wheel.setAttribute('role','group');
  wheel.hidden=true;
  shell.append(wheel);
  let anchor,pressed,structureId;
  function close(){
    wheel.hidden=true;
    pressed=null;
    structureId=null;
    delete shell.dataset.wheel;
  }
  function position(){
    if(wheel.hidden)return;
    const structure=structureId!=null;
    const w=shell.clientWidth,h=shell.clientHeight;
    const margin=118;
    const top=structure?110:86,bottom=structure?135:54;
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
    wheel.append(b);
    return b;
  }
  function show(p,id=null,mode='castle'){
    close();
    anchor=p;
    structureId=id;
    shell.dataset.wheel=wheel.dataset.mode=id!=null?mode:'formation';
    wheel.setAttribute('aria-label',id==null?'Choose a formation':mode==='tower'?'Tower actions':mode==='fort'?'Fortification actions':'Castle actions');
    wheel.replaceChildren();
    if(id!=null){
      for(const [key,label,icon,x,y] of structureActions[mode]){
        add(key,label,`<svg aria-hidden="true"><use href="#i-${icon}"/></svg>`,x,y);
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
    for(const key of Object.keys(details)){
      const b=wheel.querySelector('[data-choice="'+key+'"]'),info=details[key];
      if(!b)continue;
      b.hidden=!info;
      if(!info)continue;
      if(info.caption)b.querySelector('span').textContent=info.caption;
      const price=info.maxed?(key==='repair'?'Intact':'MAX'):info.cost+'g';
      const status=info.status??((key==='repair'?'':'Lv '+info.level+' · ')+price);
      if(b.lastChild.textContent!==status)b.lastChild.textContent=status;
      b.disabled=!info.available;
      b.title=[info.label,info.next,info.description].filter(Boolean).join(' · ');
      b.setAttribute('aria-label',b.querySelector('span').textContent+' '+status+' '+b.title);
    }
  }
  // The first finger is still down when a long press opens the wheel.
  // Only a new press on an option, or keyboard activation, can choose it.
  wheel.addEventListener('pointerdown',e=>pressed=e.target.closest('button'));
  wheel.addEventListener('pointercancel',()=>pressed=null);
  wheel.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(wheel.hidden||!b||b.hidden||b.disabled||e.detail&&b!==pressed)return;
    const id=structureId,key=b.dataset.choice;
    close();
    canvas.focus({preventScroll:true});
    if(key==='dismiss')return;
    if(id!=null)structureOrder(id,key);
    else pickShape(key,shapes[key][0]);
  });
  document.addEventListener('pointerdown',e=>{
    if(!wheel.hidden&&e.target!==canvas&&!wheel.contains(e.target))close();
  },true);
  window.addEventListener('resize',position);
  window.addEventListener('blur',close);
  canvas.addEventListener('wheel',close);
  return {show,close,quote,get open(){return !wheel.hidden;},get structureId(){return structureId;}};
}
