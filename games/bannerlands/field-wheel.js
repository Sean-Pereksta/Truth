// Screen-space controls only. The match owner still quotes and executes purchases.
const shapes = {
  shield: ['Shield Wall', [6,6,6]],
  column: ['Assault Column', [4,4,4,4,4]],
  wedge: ['Wedge', [1,3,5,7]]
};
const castleActions = [
  ['defenses','Defenses','shield',-72,-42],
  ['city','City','castle',72,-42],
  ['recruit','Recruit','swords',74,43],
  ['repair','Repair','repair',0,82],
  ['rally','Rally','flag',-74,43],
  ['works','Works','works',0,0]
];
function insignia(rows){
  const dots = rows.flatMap((count,y)=>Array.from({length:count},(_,x)=>
    `<rect x="${16+(x-(count-1)/2)*4}" y="${12+(y-(rows.length-1)/2)*4.6}" width="3" height="3.4" rx=".65"/>`));
  return `<svg viewBox="0 0 35 27" aria-hidden="true" class="drillSign">${dots.join('')}</svg>`;
}

export function createFieldWheel({shell,canvas,pickShape,castleOrder}){
  const wheel=document.createElement('div');
  wheel.id='fieldWheel';
  wheel.setAttribute('role','group');
  wheel.hidden=true;
  shell.append(wheel);
  let anchor,pressed,keepId;
  function close(){
    wheel.hidden=true;
    pressed=null;
    keepId=null;
    delete shell.dataset.wheel;
  }
  function position(){
    if(wheel.hidden)return;
    const castle=keepId!=null;
    const w=shell.clientWidth,h=shell.clientHeight;
    const margin=castle?115:118;
    const top=castle?82:86,bottom=castle?135:54;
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
  function show(p,id=null){
    close();
    anchor=p;
    keepId=id;
    const castle=id!=null;
    shell.dataset.wheel=wheel.dataset.mode=castle?'castle':'formation';
    wheel.setAttribute('aria-label',castle?'Castle actions':'Choose a formation');
    wheel.replaceChildren();
    if(castle){
      for(const [key,label,icon,x,y] of castleActions){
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
    for(const key of ['city','defenses','repair']){
      const b=wheel.querySelector('[data-choice="'+key+'"]'),info=details[key];
      const price=info.maxed?(key==='repair'?'Intact':'MAX'):info.cost+'g';
      const status=(key==='repair'?'':'Lv '+info.level+' · ')+price;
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
    if(!b||b.disabled||e.detail&&b!==pressed)return;
    const id=keepId,key=b.dataset.choice;
    close();
    canvas.focus({preventScroll:true});
    if(id!=null)castleOrder(id,key);
    else pickShape(key,shapes[key][0]);
  });
  document.addEventListener('pointerdown',e=>{
    if(!wheel.hidden&&e.target!==canvas&&!wheel.contains(e.target))close();
  },true);
  window.addEventListener('resize',position);
  window.addEventListener('blur',close);
  canvas.addEventListener('wheel',close);
  return {show,close,quote,get open(){return !wheel.hidden;},get keepId(){return keepId;}};
}
