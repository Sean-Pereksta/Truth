// Controller settings belong to the local seat, independent of online player
// IDs and the transient hardware indexes assigned by the browser.
const defaults={
  jump:0, crouch:1, use:2, switch:3, guard:4, ability:5,
  aim:6, fire:7, scores:8, pause:9, sprint:10
};
const labels={
  jump:'Jump / climb', crouch:'Slide / crouch', sprint:'Sprint', use:'Use / revive',
  fire:'Attack', aim:'Focus', guard:'Guard', ability:'Ability',
  switch:'Cycle gear', scores:'Scoreboard', pause:'Pause'
};
const names=['A','B','X','Y','LB','RB','LT','RT','View','Start','L3','R3','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];
const psNames=['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Share','Options'];
const actions=Object.keys(labels);
const validButton=n=>Number.isInteger(n)&&n>=0&&n<64;
const key=seat=>'stonefall.pad.v1.'+(seat+1);
const unsaved=new Map();
const zone=(v,fallback)=>Number.isInteger(v)&&v>=5&&v<=40?v:fallback;
export const pressed=(pad,i)=>!!pad.buttons[i]?.pressed||pad.buttons[i]?.value>.45;
export function cleanLayout(data){
  const values=actions.map(k=>data?.buttons?.[k]);
  const valid=values.every(validButton)&&new Set(values).size===actions.length;
  return {
    buttons:valid?Object.fromEntries(actions.map(k=>[k,data.buttons[k]])):{...defaults},
    moveZone:zone(data?.moveZone,16),lookZone:zone(data?.lookZone,13),
    swap:data?.swap===true,invert:data?.invert===true
  };
}
export function readLayout(seat){
  if(unsaved.has(seat))return cleanLayout(unsaved.get(seat));
  try{return cleanLayout(JSON.parse(localStorage.getItem(key(seat))));}
  catch{return cleanLayout();}
}
export function saveLayout(seat,layout){
  const copy=cleanLayout(layout);
  try{
    localStorage.setItem(key(seat),JSON.stringify(copy));
    unsaved.delete(seat);
    return true;
  }catch{
    unsaved.set(seat,copy);
    return false;
  }
}
// Every action stays reachable. Swapping also makes sense for triggers
// and for exchanging the two actions on the most familiar face buttons.
export function assignButton(layout,action,index){
  if(!validButton(index)||!actions.includes(action))return;
  const buttons=layout.buttons, other=actions.find(k=>buttons[k]===index);
  if(action===other)return;
  if(other)buttons[other]=buttons[action];
  buttons[action]=index;
  return other;
}

// Ignore buttons already held when listening starts, especially the one
// used to open the binding. Never turn a simultaneous pair into a guess.
export function listenForButton(pads){
  let armed=!pads.some(p=>p.buttons.some((_,i)=>pressed(p,i)));
  return devices=>{
    let found=null;
    for(const pad of devices)for(let i=0;i<pad.buttons.length;i++){
      if(!pressed(pad,i))continue;
      if(!armed)return;
      if(found||!validButton(i)){armed=false;return;}
      found={index:i,pad};
    }
    if(!found)armed=true;
    return found;
  };
}
let releasing=false;
export function releaseMenu(){releasing=true;}
export function pollMapping(lobby,pads,now){
  const open=lobby.dialog==='controls'||lobby.dialog==='inControls';
  if(!open&&lobby.scanMapping){
    delete lobby.scanMapping;
    delete lobby.cancelMapping;
  }
  const captured=open&&lobby.scanMapping?.(pads,now);
  if(releasing&&!pads.some(p=>p.buttons.some((_,i)=>pressed(p,i))))releasing=false;
  if(captured||releasing){
    lobby.padKey='';
    return true;
  }
  return false;
}

const $=id=>document.getElementById(id);
function buttonName(n,pad){
  const named=pad?.mapping!=='';
  const sony=/playstation|dualshock|dualsense|054c/i.test(pad?.id||'');
  return (named&&((sony&&psNames[n])||names[n]))||'Button '+(n+1);
}
function range(name,label){
  return '<label>'+label+'<output id="'+name+'Value"></output>'+
    '<input type="range" id="'+name+'" min="5" max="40" step="1"></label>';
}

export function mapController(lobby,inGame=false){
  const buttons=actions.map(k=>'<button data-bind-pad="'+k+'"><span>'+labels[k]+'</span><b></b></button>').join('');
  lobby.modal(inGame?'inControls':'controls','Controller layout',
    '<div class="controller-map">'+
    '<div class="pad-players"><label>Layout for<select id="padSeat">'+[1,2,3,4].map(n=>
      '<option value="'+(n-1)+'">Player '+n+'</option>').join('')+'</select></label>'+
    '<label>Listen to<select id="padSource"><option value="any">Any pad</option></select></label></div>'+
    '<span id="padDevice"></span>'+
    '<p>Select an action, then press a button. If it’s taken, the two actions swap. Menu controls stay the same.</p>'+
    '<div class="pad-state"><span role="status" id="padMessage"></span><button hidden id="padCancel">Cancel</button></div>'+
    '<div class="pad-buttons">'+buttons+'<button id="padTest">Test buttons</button></div>'+
    '<div class="pad-sticks"><label>Movement<select id="padSwap"><option value="0">Left stick</option><option value="1">Right stick</option></select></label>'+
    '<label>Vertical look<select id="padInvert"><option value="0">Normal</option><option value="1">Inverted</option></select></label>'+
    range('moveZone','Move dead zone')+range('lookZone','Look dead zone')+'</div>'+
    '<div class="pad-bottom"><button class="secondary" id="padReset">Reset layout</button>'+
    '<button class="primary" id="padDone">Done</button></div></div>');
  const panel=$('panel'),root=panel.querySelector('.controller-map');
  const keys=[...root.querySelectorAll('[data-bind-pad]')];
  const player=$('padSeat'),source=$('padSource'),cancel=$('padCancel');
  const message=$('padMessage'),reset=$('padReset');
  const keyboardFirst=lobby.p.keyboard&&lobby.p.locals>1&&!lobby.party;
  let devices=[],deviceKey,seat=keyboardFirst?1:0;
  let layout=readLayout(seat),undo=null,capture=null;
  const filtered=()=>source.value==='any'?devices:devices.filter(p=>p.index===+source.value);
  const name=n=>buttonName(n,filtered()[0]);
  const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function update(){
    player.value=String(seat);
    for(const el of keys){
      const k=el.dataset.bindPad;
      setText(el.lastElementChild,name(layout.buttons[k]));
    }
    $('padSwap').value=String(+layout.swap);
    $('padInvert').value=String(+layout.invert);
    for(const k of ['moveZone','lookZone']){
      $(k).value=layout[k];
      setText($(k+'Value'),layout[k]+'%');
    }
    setText(reset,undo?'Undo reset':'Reset layout');
  }
  function save(note='',resetting=false){
    if(!resetting)undo=null;
    const result=saveLayout(seat,layout)?'Saved for Player '+(seat+1)+'.':'Storage unavailable. Changes last until reload.';
    setText(message,(note?note+' ':'')+result);
    update();
  }
  function identify(){
    const pad=filtered()[0];
    const state=!pad?'Press any button to connect a controller.':
      (source.value==='any'&&devices.length>1?devices.length+' controllers connected':
        'Pad '+(pad.index+1)+' · '+(pad.id||'Controller').split('(')[0].trim());
    setText($('padDevice'),state+(keyboardFirst?' · Player 1 uses the keyboard in split-screen.':''));
    update();
  }
  function finish(note){
    const el=capture.el;
    capture=null;
    cancel.hidden=true;
    root.classList.remove('listening');
    el.classList.remove('listening');
    for(const node of root.querySelectorAll('select,button,input'))node.disabled=false;
    for(const btn of keys)btn.classList.remove('testing');
    if(note)setText(message,note);
    el.focus({preventScroll:true});
    releaseMenu();
  }
  lobby.cancelMapping=()=>{
    if(!capture)return false;
    finish('Layout unchanged.');
    return true;
  };
  function listen(el){
    const action=el.dataset.bindPad;
    capture={action,el,read:listenForButton(filtered()),until:performance.now()+(action?12000:15000)};
    root.classList.add('listening');
    el.classList.add('listening');
    for(const node of root.querySelectorAll('select,button,input'))node.disabled=node!==cancel;
    cancel.hidden=false;
    setText(cancel,action?'Cancel':'End test');
    setText(message,action?'Press a button for '+labels[action]+'.':'Press buttons to check your layout.');
    cancel.focus({preventScroll:true});
  }
  lobby.scanMapping=(pads,now)=>{
    devices=pads;
    const ids=pads.map(p=>p.index+'-'+p.id).join('|');
    if(deviceKey!==ids){
      deviceKey=ids;
      const selected=source.value;
      source.innerHTML='<option value="any">Any pad</option>'+pads.map(p=>'<option value="'+p.index+'">Pad '+(p.index+1)+'</option>').join('');
      if(pads.some(p=>String(p.index)===selected))source.value=selected;
      else if(selected!=='any'&&capture)finish('Controller disconnected. Try again.');
      identify();
    }
    if(!capture)return false;
    const {action,read,until}=capture;
    const left=Math.ceil((until-now)/1000),list=filtered();
    if(left<=0){finish(action?'No button detected. Try again.':'Test finished.');return true;}
    if(!action){
      const matches=[];
      for(const btn of keys){
        const k=btn.dataset.bindPad,hit=list.some(p=>pressed(p,layout.buttons[k]));
        btn.classList.toggle('testing',hit);
        if(hit)matches.push(labels[k]);
      }
      const unbound=list.flatMap(p=>p.buttons.flatMap((_,i)=>pressed(p,i)?[buttonName(i,p)]:[]));
      setText(message,(matches.join(', ')||(unbound.length?unbound.join(', ')+' is free':'Press buttons to test'))+' · '+left+'s');
      return true;
    }
    const hit=read(list);
    if(!hit){
      setText(message,(list.length?'Press a button for ':'Connect a pad for ')+labels[action]+' · '+left+'s');
      return true;
    }
    const other=assignButton(layout,action,hit.index);
    finish();
    save(labels[action]+' → '+buttonName(hit.index,hit.pad)+
      (other?' · '+labels[other]+' → '+buttonName(layout.buttons[other],hit.pad):'')+'.');
    return true;
  };
  player.onchange=()=>{
    seat=+player.value;layout=readLayout(seat);undo=null;
    setText(message,'Editing Player '+(seat+1)+'.');
    update();
  };
  source.onchange=identify;
  for(const el of keys)el.onclick=()=>listen(el);
  $('padTest').onclick=()=>listen($('padTest'));
  cancel.onclick=lobby.cancelMapping;
  $('padSwap').onchange=e=>{layout.swap=e.target.value==='1';save(layout.swap?'Look with the left stick.':'Look with the right stick.');};
  $('padInvert').onchange=e=>{layout.invert=e.target.value==='1';save();};
  for(const k of ['moveZone','lookZone'])$(k).oninput=e=>{
    layout[k]=Number(e.target.value);
    save();
  };
  reset.onclick=()=>{
    if(undo){layout=undo;undo=null;save('Reset undone.');}
    else{undo=layout;layout=cleanLayout();save('Defaults restored.',true);}
  };
  $('padDone').onclick=()=>lobby.dismiss();
  setText(message,'Editing Player '+(seat+1)+'. Changes save automatically.');
  update();
  player.focus({preventScroll:true});
}
