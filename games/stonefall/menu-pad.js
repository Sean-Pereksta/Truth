// Menu focus stays inside an open dialog. D-pad up/down visits every
// control, including controls below the fold. Left/right adjust fields.
import {pads as connectedPads} from './pads.js';
import {pollMapping} from './controller.js';
function key(p){
  const press=i=>p.buttons[i]?.pressed;
  if(press(0))return 'accept';
  if(press(1))return 'back';
  if(press(9))return 'start';
  if(press(4))return 'prev';
  if(press(5))return 'next';
  if(press(12)||p.axes[1]<-.60)return 'up';
  if(press(13)||p.axes[1]>.60)return 'down';
  if(press(14)||p.axes[0]<-.60)return 'left';
  if(press(15)||p.axes[0]>.60)return 'right';
  return '';
}
function focus(el){
  if(!el)return;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'nearest',inline:'nearest'});
}
function adjust(el,delta){
  if(el.tagName==='SELECT'){
    const n=el.options.length;
    el.selectedIndex=(el.selectedIndex+delta+n)%n;
  }else if(el.tagName==='INPUT'&&el.type==='range'){
    if(delta>0)el.stepUp();else el.stepDown();
  }else return false;
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}
export function pollMenu(lobby,now){
  const pads=connectedPads();
  if(pollMapping(lobby,pads,now))return;
  const counter=document.getElementById('padCount');
  if(counter&&counter.dataset.found!==String(pads.length)){
    counter.dataset.found=String(pads.length);
    counter.textContent=pads.length+' connected · '+counter.dataset.needed+' required. Press any button on each controller.';
  }
  const button=pads.map(key).find(Boolean)||'';
  if(!button){lobby.padKey='';return;}
  if(button===lobby.padKey){
    if(!['up','down','left','right'].includes(button)||now<lobby.padRepeat)return;
    lobby.padRepeat=now+155;
  } else {
    lobby.padKey=button;
    lobby.padRepeat=now+410;
  }
  const dialog=lobby.dialog;
  if(button==='back'||button==='start'){
    if(dialog==='result'&&button==='back')document.getElementById('exit')?.click();
    else if(dialog&&button==='back')lobby.dismiss();
    else if(dialog==='setup'&&button==='start')document.getElementById('ready')?.click();
    else if(button==='start'&&['pause','scores'].includes(dialog))lobby.dismiss();
    else if(!dialog&&button==='start'&&['play','zombies'].includes(lobby.tab))document.getElementById('start').click();
    else if(!dialog)lobby.show();
    return;
  }
  const scope=document.getElementById(dialog?'panel':'menu');
  const controls=[...scope.querySelectorAll('button,select,input,summary,a')].filter(el=>!el.disabled&&el.getClientRects().length);
  if(!dialog&&['prev','next'].includes(button)){
    const tabs=controls.filter(e=>e.dataset.tab);
    const selected=tabs.findIndex(e=>e.dataset.tab===lobby.tab);
    const target=tabs[(selected+(button==='prev'?-1:1)+tabs.length)%tabs.length];
    target?.click();focus(target);return;
  }
  const current=document.activeElement,i=controls.indexOf(current);
  if(i===-1){
    focus(controls.find(el=>el.id==='resume'||el.id==='start'||el.id==='again')||
      controls.find(el=>!el.classList.contains('close')));return;
  }
  if(button==='accept'){
    if(!adjust(current,1))current.click();
    return;
  }
  const delta=button==='up'||button==='left'||button==='prev'?-1:1;
  if((button==='left'||button==='right')&&adjust(current,delta))return;
  focus(controls[(i+delta+controls.length)%controls.length]);
}
