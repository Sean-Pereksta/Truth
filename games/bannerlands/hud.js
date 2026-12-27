// Commands open above a persistent corner minimap; the battlefield stays full size.
export function createBattleHud({navigate,onOpen=()=>{},onClose=()=>{}}){
 const $=id=>document.getElementById(id),panel=$('commandPanel');
 const titles={build:'Build',army:'Muster',orders:'Orders',map:'Map',council:'Council',realm:'Realm & objectives',settings:'Settings'};
 const captions={build:'Construction',army:'Recruitment',orders:'Battlefield',map:'Reconnaissance',council:'Your house',realm:'Campaign',settings:'Preferences'};
 const keys={build:'B',army:'U',orders:'O',map:'M',council:'C'};
 // Keep the battlefield and every sibling dock out of the tab and pointer order.
 const suspended=[];
 function isolateBuild(active){
  if(active){
   panel.setAttribute('role','dialog');
   panel.setAttribute('aria-modal','true');
   for(const sibling of panel.parentElement?.children||[]){
    if(sibling===panel||sibling.inert)continue;
    sibling.inert=true;
    suspended.push(sibling);
   }
  }else{
   for(const sibling of suspended)sibling.inert=false;
   suspended.length=0;
   panel.removeAttribute?.('role');
   panel.removeAttribute?.('aria-modal');
  }
 }
 let pane=null,touchSelect=false;
 function sync(){
  isolateBuild(pane==='build');
  panel.hidden=pane===null;
  document.body.classList.toggle('drawer-open',pane!==null);
  document.body.classList.toggle('build-open',pane==='build');
  if(pane==='build'){
   $('mobileOptionsMenu').hidden=true;
   $('mobileOptions').setAttribute('aria-expanded','false');
  }
  if(pane){
   panel.dataset.pane=pane;$('drawerTitle').textContent=titles[pane];
   $('drawerCaption').textContent=captions[pane];
   $('drawerKey').hidden=!keys[pane];$('drawerKey').textContent=keys[pane]||'';
   $('drawerArt').className='command-art art-'+(pane==='realm'?'map':pane==='settings'?'council':pane);
  }
  for(const section of panel.querySelectorAll('[data-hud-pane]'))section.hidden=section.dataset.hudPane!==pane;
  $('drawerNav').hidden=!['council','realm','settings'].includes(pane);
  for(const button of document.querySelectorAll('[data-drawer]')){
   const active=button.dataset.drawer===pane||button.dataset.drawer==='council'&&['realm','settings'].includes(pane);
   button.classList.toggle('active',active);button.setAttribute('aria-expanded',String(active));
  }
  for(const button of document.querySelectorAll('[data-drawer-section]')){
   const active=button.dataset.drawerSection===pane;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  }
 }
 function close(restoreFocus=false){
  // Every battlefield press dismisses drawers. An already closed panel
  // must not rewrite every tab before the next drag event reads layout.
  if(pane===null)return;
  const previous=pane;pane=null;sync();onClose();
  if(restoreFocus){const key=['realm','settings'].includes(previous)?'council':previous;document.querySelector(`[data-drawer="${key}"]`)?.focus({preventScroll:true});}
 }
 function open(name){
  if(!titles[name])return;
  pane=name;sync();onOpen();$('commandScroll').scrollTop=0;$('closeDrawer').focus({preventScroll:true});
 }
 for(const button of document.querySelectorAll('[data-drawer]'))button.addEventListener('click',()=>{
  const active=pane===button.dataset.drawer||button.dataset.drawer==='council'&&['realm','settings'].includes(pane);
  if(active)close(true);else navigate(button.dataset.drawer);
 });
 for(const button of document.querySelectorAll('[data-drawer-section]'))button.addEventListener('click',()=>navigate(button.dataset.drawerSection));
 $('closeDrawer').addEventListener('click',()=>close(true));
 $('touchModeButton').addEventListener('click',()=>{
  touchSelect=!touchSelect;$('touchModeButton').textContent=touchSelect?'Drag: Select':'Drag: Pan';
  $('touchModeButton').setAttribute('aria-pressed',String(touchSelect));
 });
 sync();
 return {open,close,get building(){return pane==='build';},get isOpen(){return pane!==null;},get touchSelect(){return touchSelect;},syncSelection(kind,count){
  const state=document.body.dataset,has=String(count>0);
  if(state.hasSelection!==has)state.hasSelection=has;
  if(state.selectionKind!==kind)state.selectionKind=kind;
  const button=$('selectionCommands'),label=kind==='building'?'Rally / upgrade (O)':'Commands (O)',expanded=String(pane==='orders');
  if(button.textContent!==label)button.textContent=label;
  if(button.getAttribute('aria-expanded')!==expanded)button.setAttribute('aria-expanded',expanded);
 }};
}
