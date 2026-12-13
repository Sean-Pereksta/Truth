// Thin client. The match owner validates all edits and resolves all orders.
import {BANNER_MARKS,BANNER_DYES,VETERANCY,moraleName,integrityName} from './companies.js';
import {DRILLS} from './company-geometry.js';

const $=id=>document.getElementById(id);
const esc=text=>String(text??'').replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';');
const number=n=>Math.round(n||0);
const DYES=['','#e8b95d','#c55446','#457dc7','#57ad84','#9466bf','#f5e6c7'];
const dye=(id,team)=>DYES[id]||team.color;
const OPTIONS=(values,current)=>Object.entries(values).map(([key,value])=>
  `<option value="${esc(key)}" ${String(current)===key?'selected':''}>${esc(value)}</option>`).join('');
const SELECT=(label,key,values,current)=>`<label>${label}<select name="${key}">${OPTIONS(values,current)}</select></label>`;
const ACTIONS={hold:['Hold','shield','Hold here and face the nearest threat'],advance:['Advance','flag','March forward and engage enemies in a 60° arc'],charge:['Charge','horse','Break ranks and engage the nearest threat'],regroup:['Retreat','crown','Disengage and reform at your rally or a friendly castle']};

function longPress(button,press,click){
  let timer=0,triggered=false;
  const cancel=()=>clearTimeout(timer);
  button.addEventListener('contextmenu',e=>e.preventDefault());
  button.addEventListener('pointerdown',e=>{
    cancel();triggered=false;
    if(e.button===0)timer=setTimeout(()=>{triggered=true;press();},490);
  });
  for(const type of ['pointerup','pointerleave','pointercancel'])button.addEventListener(type,cancel);
  button.onclick=e=>{if(!triggered||!e.detail)click(e);triggered=false;};
}
function make(tag,parent,attrs,html=''){
  const element=document.createElement(tag);
  Object.assign(element,attrs);element.innerHTML=html;parent.appendChild(element);return element;
}
function load(key,fallback){
  try{return JSON.parse(localStorage.getItem('bannerlands.'+key))||fallback;}catch{return fallback;}
}
function save(key,data){try{localStorage.setItem('bannerlands.'+key,JSON.stringify(data));}catch{}}

export function installBannerCommands({getGame,ui,view,selected,toast,tone,focusPoint,unitScreenFoot,updateHud,canvas,reset,select,ready}){
  const shell=$('gameShell'),orders=$('quickFormationOrders'),side=$('mobileTroopControls');
  const player=()=>getGame().playerTeam??0;
  const team=()=>getGame().teams[player()];
  const roster=()=>team()?.companies||[];
  const owner=id=>roster().find(c=>c.id===id);
  const chosen=()=>Array.from(ui.selected);
  const companyForSelection=(troops=selected())=>{
    const id=troops[0]?.companyId;
    return id&&troops.every(u=>u.companyId===id)?owner(id):null;
  };
  const cards=new Map(),spots=[];
  let previous=null,selectionOrder=[],lastTap=null,multi=false,dragging=null,currentGame=null;
  let shortcuts=load('bannerShortcuts',{}),presets=load('bannerPresets',[]);
  const dialog=make('dialog',document.body,{id:'companyEditor'});
  dialog.setAttribute('aria-labelledby','companyHeading');
  const toggle=make('button',shell,{id:'companyToggle',title:'Companies · Create, manage and select armies'},
    '<svg aria-hidden="true"><use href="#i-flag"/></svg><span>Companies</span><b></b>');
  toggle.setAttribute('aria-controls','companyRoster');
  const panel=make('section',shell,{id:'companyRoster',hidden:true},`
    <header><strong>Companies</strong><button id="companyMulti" aria-pressed="false">Multi</button>
      <button id="companyAll">All</button><button id="companyClose" aria-label="Close companies">×</button></header>
    <div id="companyCards"></div>
    <footer><button id="companyCreate">＋ Create company</button><button id="bannerOptions">Tactics</button></footer>`);
  panel.setAttribute('aria-label','Company roster');
  const tray=$('companyCards');
  function expand(open){
    panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open){
      const siege=$('siegeOrders');if(siege)siege.hidden=true;
      reset();updateHud();
    }
  }
  toggle.onclick=()=>expand(panel.hidden);
  $('companyClose').onclick=()=>expand(false);
  $('companyMulti').onclick=e=>{multi=!multi;e.currentTarget.setAttribute('aria-pressed',String(multi));};
  $('companyAll').onclick=()=>{
    select(getGame().units.filter(u=>u.team===player()&&u.hp>0&&u.companyId).map(u=>u.id));
    expand(false);
  };
  $('companyCreate').onclick=()=>edit(null,true);
  $('bannerOptions').onclick=()=>edit(companyForSelection(),false,'hold');
  const fold=make('button',$('topbar'),{id:'foldResources',title:'Collapse or expand resources'},'‹');
  fold.setAttribute('aria-label',fold.title);
  fold.onclick=()=>{const folded=$('topbar').classList.toggle('folded');fold.textContent=folded?'›':'‹';fold.setAttribute('aria-expanded',String(!folded));};
  const quick={hold:$('quickHoldButton'),advance:$('quickAdvanceButton'),charge:$('mobileAttack'),regroup:$('quickRetreatButton')};
  side.prepend($('quickFormButton'));
  $('quickFormButton').innerHTML='<svg aria-hidden="true"><use href="#i-swords"/></svg>Form';
  $('mobileOptions').innerHTML='<span aria-hidden="true">•••</span>More';
  $('mobileOptions').setAttribute('aria-label','More troop commands');
  const siege=make('button',$('fieldArmyControls'),{id:'siegeMenuButton',hidden:true,title:'Siege orders'},'<svg aria-hidden="true"><use href="#i-siege"/></svg>Siege');
  siege.addEventListener('click',()=>expand(false));
  for(const [key,button] of Object.entries(quick)){
    const [label,icon,tip]=ACTIONS[key];
    orders.append(button);
    button.title=tip+'. Hold for tactics and targeting.';
    button.innerHTML=`<svg aria-hidden="true"><use href="#i-${icon}"/></svg>${label}`;
    button.dataset.bannerAction=key;
    longPress(button,()=>edit(companyForSelection(),false,key),()=>doOrder(key));
  }
  function send(action,options={},ids=chosen()){
    const g=getGame();
    if(!ready()||typeof g.bannerCommand!=='function')return false;
    const result=g.bannerCommand(ids,action,options);
    if(!result?.ok){toast(result?.message||'Order unavailable.',true);return false;}
    tone(300,ACTIONS[action]?action:'rally');
    if(!g.remote&&result.message)toast(result.message);
    return true;
  }
  function aim(key,options={}){
    reset();expand(false);
    ui.advanceMode=true;ui.bannerTarget=key;ui.bannerData=options;
    $('buildBanner').firstChild.textContent=key==='rally'?'Choose a regroup point ':ACTIONS[key][0]+' · Tap a destination ';
    $('buildBanner').hidden=false;document.body.classList.add('placing');canvas.focus();updateHud();
  }
  function doOrder(key,options={}){
    if(!selected().length)return;
    const troops=selected();
    if(key==='advance'&&!options.tactics&&ui.flickShape){
      options={tactics:{drill:ui.flickShape.preset}};
    }
    reset();expand(false);
    // An existing front should stop where it is, without selecting a new drill.
    if(key==='hold'&&!options.tactics&&troops.every(u=>u.order?.placementId||u.order?.advanceId)){
      const result=getGame().hold(chosen());
      if(result?.ok===false)toast(result.message,true);
      else{tone(260,'hold');if(!getGame().remote)toast('Holding position');}
    }else send(key,options);
    updateHud();canvas.focus();
  }
  function place(p,enemy){
    const key=ui.bannerTarget;
    if(!key)return;
    const ok=key==='rally'?send('edit',{id:ui.bannerData.id,rally:p},[]):
      send(key,{...ui.bannerData,...(enemy?{target:enemy.id}:{point:p})});
    if(!ok)return;
    const g=getGame();
    ui.orderMarker={x:p.x,y:p.y,time:g.time,pending:!!g.remote,seq:g.lastPendingCommand,mode:key==='charge'?'attack':'advance'};
    reset();updateHud();
  }
  function choose(id,add=false){
    const c=owner(id);if(!c)return;
    const now=performance.now(),center=lastTap?.id===id&&now-lastTap.at<420;
    const members=getGame().units.filter(u=>u.team===player()&&u.companyId===id&&u.hp>0).map(u=>u.id);
    if(!members.length)return edit(c);
    if(center){focusPoint(c.x,c.y,Math.max(.9,view.zoom));lastTap=null;return;}
    lastTap={id,at:now};
    const ids=new Set(add||multi?ui.selected:[]);
    const remove=members.every(id=>ids.has(id));
    for(const id of members)if(remove)ids.delete(id);else ids.add(id);
    select(ids);tone(400);
  }
  function reorder(id,target){
    const list=selectionOrder.filter(k=>k!==id);
    list.splice(selectionOrder.indexOf(target),0,id);selectionOrder=list;
    for(const key of selectionOrder)if(cards.has(key))tray.appendChild(cards.get(key));
  }
  function createCard(c){
    const id=c.id;
    const card=make('article',tray,{className:'companyCard'},`
      <button class="cardHandle" aria-label="Drag to reorder or use arrow keys">⠿</button>
      <button class="cardMain"><i></i><span><b></b><small></small></span><em></em>
        <span class="companyBars">${['Health','Morale','Stamina','Integrity'].map(label=>`<span data-label="${label}"><strong></strong></span>`).join('')}</span>
      </button><button class="cardEdit" aria-label="Manage company">⋯</button>`);
    card.dataset.id=id;
    longPress(card.querySelector('.cardMain'),()=>edit(owner(id)),e=>choose(id,e.shiftKey));
    card.querySelector('.cardEdit').onclick=()=>edit(owner(id));
    const handle=card.querySelector('.cardHandle');
    handle.onpointerdown=e=>{
      e.preventDefault();handle.setPointerCapture(e.pointerId);dragging=id;
      card.classList.add('moving');
    };
    handle.onpointermove=e=>{
      if(dragging!==id)return;
      const other=document.elementFromPoint(e.clientX,e.clientY)?.closest('.companyCard');
      if(other&&other!==card){reorder(id,+other.dataset.id);handle.setPointerCapture(e.pointerId);}
    };
    handle.onpointerup=handle.onpointercancel=()=>{dragging=null;card.classList.remove('moving');};
    handle.onkeydown=e=>{
      const delta=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
      if(delta){e.preventDefault();const to=selectionOrder[selectionOrder.indexOf(id)+delta];if(to)reorder(id,to);handle.focus();}
    };
    cards.set(id,card);return card;
  }
  function sync(troops){
    const g=getGame();
    if(g!==currentGame){
      currentGame=g;tray.replaceChildren();cards.clear();selectionOrder=[];lastTap=null;multi=false;expand(false);
      $('companyMulti').setAttribute('aria-pressed','false');
    }
    const list=roster(),c=companyForSelection(troops);
    toggle.hidden=!ready()||!!ui.advanceMode||!!ui.buildMode||!!ui.rallyMode||!!ui.standardMode;
    if(toggle.hidden)expand(false);
    toggle.querySelector('b').textContent=list.length||'+';
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    if(c){
      $('fieldFormation').textContent=c.name+' · '+(c.routing?'Routing':DRILLS[c.tactic]||'Ready');
      $('fieldTypes').textContent=`HP ${number(c.health)} · Morale ${number(c.morale)} · Stamina ${c.stamina} · Ranks ${number(c.integrity)}`;
      $('fieldTypes').title=moraleName(c.morale)+' · '+integrityName(c.integrity)+' · '+VETERANCY[c.grade||0];
    }
    for(const [key,button] of Object.entries(quick)){
      const on=troops.length>0&&troops.every(u=>u.order?.bannerOrder===key||u.order?.mode===key);
      button.setAttribute('aria-pressed',String(on||ui.bannerTarget===key));
    }
    if(panel.hidden)return;
    $('companyCreate').disabled=!troops.length;
    $('companyAll').disabled=!list.length;
    for(const [id,card] of cards)if(!owner(id)){card.remove();cards.delete(id);}
    selectionOrder=selectionOrder.filter(id=>cards.has(id));
    for(const company of list){
      const {id,health,morale,stamina,integrity}=company;
      if(!selectionOrder.includes(id))selectionOrder.push(id);
      const card=cards.get(id)||createCard(company),selected=troops.some(u=>u.companyId===id);
      card.querySelector('.cardMain').setAttribute('aria-pressed',String(selected));
      const mark=card.querySelector('i');mark.textContent=BANNER_MARKS[company.symbol];mark.style.backgroundColor=dye(company.color,team());
      card.querySelector('b').textContent=company.name;
      const status=company.routing?'Routing':company.engaged?'In battle':company.dropped?'Flag down':company.auto&&company.living<company.max?'Replenishing':'Ready';
      card.querySelector('small').textContent=[VETERANCY[company.grade||0],company.order||'idle',status].join(' · ');
      card.querySelector('em').textContent=company.living+'/'+company.max;
      card.querySelectorAll('.companyBars span').forEach((bar,i)=>{
        const n=number([health,morale,stamina,integrity][i]);
        bar.style.setProperty('--fill',n+'%');bar.classList.toggle('critical',n<30);
        bar.querySelector('strong').textContent=bar.dataset.label+' '+n;
      });
    }
  }
  function edit(c,create=false,key=null){
    const g=getGame(),troops=selected(),form=key?ACTIONS[key][0]+' tactics':create?'Create company':c?.name;
    if(!form)return;
    const tactics=c?.tactics||{},keeps=g.buildings.filter(b=>b.type==='keep'&&b.team===player()&&b.hp>0);
    const hero=g.units.find(u=>u.team===player()&&u.type==='hero'&&u.hp>0);
    const commander=hero?{0:'None',[hero.id]:'House commander'}:{0:'Unavailable'};
    const homes={0:'Nearest castle'};
    keeps.forEach((b,i)=>homes[b.id]=`Castle ${i+1} · ${number(b.x)}, ${number(b.y)}`);
    const creator=create||c&&!key;
    dialog.innerHTML=`<form id="companyForm">
      <header><div><small>${creator?'COMPANY ROLL':esc(c?.name||'SELECTED TROOPS')}</small><h2 id="companyHeading">${esc(form)}</h2></div>
      <button type="button" aria-label="Close" id="companyDone">×</button></header>
      <div class="companyFields">
      ${creator?`<label class="wide">Company name<input name="name" maxlength="28" value="${esc(c?.name||'Company '+(roster().length+1))}"></label>
      ${SELECT('Emblem','symbol',BANNER_MARKS,c?.symbol??roster().length%BANNER_MARKS.length)}
      ${SELECT('Banner','color',BANNER_DYES,c?.color??0)}
      ${SELECT('On formation','behavior',{keep:'Keep orders',hold:'Hold',charge:'Charge',regroup:'Regroup'},c?.behavior||'keep')}
      ${SELECT('Commander','commander',commander,c?.commander??hero?.id??0)}
      ${SELECT('Home castle','home',homes,c?.home||0)}
      ${SELECT('Replacements','reinforce',{original:'Original classes',any:'Any class',infantry:'Infantry',archer:'Ranged',cavalry:'Cavalry',siege:'Siege'},c?.reinforce||'original')}
      <label class="wide"><input type="checkbox" name="auto" ${c?.auto?'checked':''}>Route new recruits here after losses</label>
      ${c?`<button id="companyRally" type="button">${c.rally?'Move rally':'Set rally'}</button>
      <button id="companyAssign" type="button" ${troops.length?'':'disabled'}>Add selection</button>
      ${c.rally?'<label class="wide"><input type="checkbox" name="clearRally">Use the castle instead of the marked rally</label>':''}
      <p class="wide">${esc(VETERANCY[c.grade||0])} · ${esc(moraleName(c.morale))} · ${esc(integrityName(c.integrity))} · ${c.recruits||0} replacements</p>`:''}`:''}
      ${SELECT('Formation','drill',DRILLS,tactics.drill||'auto')}
      ${SELECT('Target priority','priority',{near:'Nearest',infantry:'Infantry',cavalry:'Cavalry',archer:'Ranged',siege:'Siege',hero:'Commanders'},tactics.priority||'near')}
      </div>
      <details ${key?'open':''}><summary>Advanced formation</summary>
      <div class="companyFields">
        <label>Files across<input name="files" type="number" min="0" max="64" value="${tactics.files||0}"></label>
        <label>Ranks deep<input name="depth" type="number" min="0" max="32" value="${tactics.depth||0}"></label>
        <p class="wide">Zero means automatic. Width takes priority over depth.</p>
        ${SELECT('Spacing','spacing',{'.85':'Close',1:'Normal',1.2:'Open',1.45:'Wide'},tactics.spacing===.85?'.85':tactics.spacing||1)}
        ${SELECT('Discipline','discipline',{normal:'Balanced',tight:'Wait for ranks',free:'Rapid'},tactics.discipline||'normal')}
        <label>Pursuit · tiles<input name="pursuit" type="number" min="1" max="15" value="${tactics.pursuit||6}"></label>
        <label>Facing · degrees<input name="angle" type="number" min="-360" max="360" value="${Math.round((tactics.angle||0)*180/Math.PI)}"></label>
        <label><input type="checkbox" name="lockFacing" ${tactics.lockFacing?'checked':''}>Lock facing</label>
        <label><input type="checkbox" name="reserve" ${tactics.reserve?'checked':''}>Hold a reserve</label>
        <button type="button" id="rotateLeft">↶ 15°</button><button type="button" id="rotateRight">↷ 15°</button>
        <label>Preset name<input name="presetName" maxlength="18" placeholder="Custom drill"></label>
        <button id="presetSave" type="button">Save preset</button>
        <label class="wide">Use saved drill<select name="presets"></select></label>
      </div></details>
      <details><summary>Custom hotkeys</summary>
        <div class="companyFields">${Object.entries(ACTIONS).map(([a,[label]])=>`<label>${label}<input pattern="[a-zA-Z]?" name="key_${a}" maxlength="1" placeholder="Off" value="${esc(shortcuts[a])}"></label>`).join('')}</div>
        <p>Set a letter to override its normal action. Clear to restore.</p>
      </details>
      <footer>
        ${c&&!key?'<button id="companyDisband" type="button">Disband</button>':''}
        ${key?'<button id="companyPoint" type="button">Choose point</button>':''}
        <button class="primary" type="submit">${key?ACTIONS[key][0]:create?'Create company':'Save changes'}</button>
      </footer>
    </form>`;
    const formEl=$('companyForm'),field=k=>formEl.elements.namedItem(k);
    const readTactics=()=>({
      drill:field('drill').value,priority:field('priority').value,
      spacing:+field('spacing').value,files:+field('files').value,depth:+field('depth').value,
      discipline:field('discipline').value,pursuit:+field('pursuit').value,
      angle:+field('angle').value*Math.PI/180,lockFacing:field('lockFacing').checked,reserve:field('reserve').checked
    });
    const fillPresets=()=>{field('presets').innerHTML='<option value="">Choose a preset</option>'+OPTIONS(presets.map(p=>p.name));};
    fillPresets();
    $('presetSave').onclick=()=>{
      const name=field('presetName').value.trim()||'Custom '+(presets.length+1);
      presets=presets.filter(p=>p.name!==name).slice(-15);
      presets.push({name,tactics:readTactics()});save('bannerPresets',presets);fillPresets();
      field('presets').value=String(presets.length-1);
    };
    field('presets').onchange=e=>{
      const data=presets[e.target.value];if(!data)return;
      for(const [id,v] of Object.entries(data.tactics)){
        const el=field(id);if(!el)continue;
        if(el.type==='checkbox')el.checked=!!v;
        else el.value=id==='angle'?number(v*180/Math.PI):v===.85?'.85':v;
      }
    };
    for(const [button,delta] of [['rotateLeft',-15],['rotateRight',15]])$(button).onclick=()=>{
      field('angle').value=(+field('angle').value+delta)%360;field('lockFacing').checked=true;
    };
    $('companyDone').onclick=()=>dialog.close();
    if(c&&!key){
      $('companyRally').onclick=()=>{dialog.close();chooseForRally(c);aim('rally',{id:c.id});};
      $('companyAssign').onclick=()=>{if(send('assign',{id:c.id})){dialog.close();updateHud();}};
      $('companyDisband').onclick=e=>{
        if(!e.target.dataset.confirm){e.target.dataset.confirm='yes';e.target.textContent='Confirm disband';return;}
        if(send('disband',{id:c.id},[])){dialog.close();updateHud();}
      };
    }
    const submit=(target=false)=>{
      if(!formEl.reportValidity())return;
      const letters={};
      for(const action of Object.keys(ACTIONS)){
        const input=field('key_'+action);
        const value=input.value.toLowerCase();
        if(value&&Object.values(letters).includes(value)){input.setCustomValidity('Choose a different key.');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return;}
        letters[action]=value;
      }
      shortcuts=letters;save('bannerShortcuts',shortcuts);
      const data={id:c?.id,tactics:readTactics()};
      if(creator)Object.assign(data,{
        name:field('name').value,color:+field('color').value,symbol:+field('symbol').value,
        behavior:field('behavior').value,commander:+field('commander').value,
        home:+field('home').value,auto:field('auto').checked,reinforce:field('reinforce').value,
        ...(field('clearRally')?.checked?{rally:null}:{})
      });
      if((create||c)&&!send(create?'create':'edit',data,create?chosen():[]))return;
      dialog.close();
      if(key){if(target)aim(key,data);else doOrder(key,data);}
      else{updateHud();expand(true);}
    };
    formEl.onsubmit=e=>{e.preventDefault();submit();};
    if(key)$('companyPoint').onclick=()=>submit(true);
    dialog.showModal();
  }
  function chooseForRally(c){
    select(getGame().units.filter(u=>u.team===player()&&u.hp>0&&u.companyId===c.id).map(u=>u.id));
  }
  function key(e){
    if(dialog.open)return true;
    if(e.key==='Escape'&&!panel.hidden){expand(false);return true;}
    if(!ready()||e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.isComposing||
      /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||'')||e.target?.isContentEditable||!ui.selected.size||document.querySelector('dialog[open]'))return false;
    const action=Object.keys(ACTIONS).find(a=>shortcuts[a]===e.key.toLowerCase());
    if(!action)return false;
    e.preventDefault();if(!e.repeat)doOrder(action);return true;
  }
  function draw(ctx){
    const g=getGame(),me=player(),scale=Math.max(.78,Math.min(view.zoom,1.6));
    spots.length=0;
    ctx.save();ctx.setTransform(view.dpr,0,0,view.dpr,0,0);
    const drawFlag=(p,team,mark,id,selected,down=false)=>{
      if(p.x<-50||p.x>view.w+50||p.y<-30||p.y>view.h+130)return;
      const pole=down?19:Math.max(36,view.zoom*50);
      const x=p.x+4*scale,y=p.y-pole,ink=team.color;
      const wind=Math.sin(g.time*3.7+(id||0));
      if(id)spots.push({id,x:x+12*scale,y:y+10*scale});
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
      ctx.lineWidth=3;ctx.strokeStyle='#191916';ctx.beginPath();ctx.moveTo(0,pole/scale-5);ctx.lineTo(0,-4);ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#f2d292';ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(3,-2);ctx.lineTo(0,1);ctx.lineTo(-3,-2);ctx.closePath();ctx.fillStyle=selected?'#fff4b4':'#dcac5d';ctx.fill();
      const cloth=new Path2D();cloth.moveTo(0,0);
      cloth.bezierCurveTo(9,-4*wind,16,5*wind,27,2*wind);
      cloth.lineTo(23,9+wind);
      if(mark.damage>=1){cloth.lineTo(17,10);cloth.lineTo(24,11);}
      cloth.lineTo(27,19+wind);
      if(mark.damage>=2){cloth.lineTo(20,18);cloth.lineTo(16,14);cloth.lineTo(16,19);}
      if(mark.damage>=3){cloth.lineTo(11,18);cloth.lineTo(10,14);cloth.lineTo(8,19);}
      cloth.bezierCurveTo(7,19-wind,4,18,0,19);cloth.closePath();
      ctx.fillStyle=dye(mark.color,team);ctx.fill(cloth);
      ctx.lineWidth=selected?2:1.3;ctx.strokeStyle=selected?'#fff1b5':'#251d17';ctx.stroke(cloth);
      ctx.clip(cloth);ctx.fillStyle=ink;ctx.fillRect(0,-4,5,30);
      const shade=ctx.createLinearGradient(0,0,25,6);
      shade.addColorStop(0,'#15130866');shade.addColorStop(.3,'#fffacb55');shade.addColorStop(.65,'#1b130655');shade.addColorStop(1,'#fff7d933');
      ctx.fillStyle=shade;ctx.fillRect(0,-4,30,30);
      ctx.font='bold 14px Georgia, serif';ctx.textAlign='center';ctx.fillStyle='#211907';ctx.fillText(BANNER_MARKS[mark.symbol]||'✦',12,14+wind);
      ctx.restore();
      if(id){
        const company=owner(id);
        if(company){
          ctx.fillStyle='#121719';ctx.fillRect(x,y+21*scale,25*scale,3);
          ctx.fillStyle=company.routing?'#fd7c67':company.morale<50?'#f4b85d':'#a9e3b1';
          ctx.fillRect(x,y+21*scale,25*scale*company.morale/100,2);
        }
      }
    };
    for(const c of roster()){
      const u=g.byId.get(c.bearer);
      if(u?.hp>0&&u.pennant)drawFlag(unitScreenFoot(u),team(),u.pennant,c.id,ui.selected.has(u.id));
      else if(c.dropped)drawFlag(unitScreenFoot(c.dropped),team(),{symbol:c.symbol,color:c.color,damage:3},c.id,false,true);
    }
    for(const u of g.units){
      if(u.hp<=0||(!u.pennant&&!(u.grade>=2&&view.zoom>1.35)))continue;
      if(u.team!==me&&!g.isVisibleTo(me,u))continue;
      const p=unitScreenFoot(u);
      if(u.team!==me&&u.pennant)drawFlag(p,g.teams[u.team],u.pennant,0,false);
      if(u.grade>=2&&view.zoom>1.35&&p.x>0&&p.x<view.w&&p.y>0&&p.y<view.h){
        ctx.fillStyle=u.grade>=4?'#f7d370':'#e4eced';
        ctx.strokeStyle='#271d12';ctx.lineWidth=.7;
        for(let i=0;i<Math.min(3,u.grade-1);i++){
          ctx.beginPath();ctx.moveTo(p.x-8,p.y-5-i*3);ctx.lineTo(p.x-5,p.y-7-i*3);ctx.lineTo(p.x-2,p.y-5-i*3);
          ctx.lineTo(p.x-5,p.y-4-i*3);ctx.closePath();ctx.fill();ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  const hit=p=>spots.find(s=>Math.abs(s.x-p.x)<18&&Math.abs(s.y-p.y)<16);
  const tap=(p,add)=>{const spot=hit(p);if(!spot)return false;choose(spot.id,add);return true;};
  return {sync,draw,hit,tap,place,key,close:()=>expand(false)};
}
