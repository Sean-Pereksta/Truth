const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const byId=id=>document.getElementById(id);
const commands=[
  ['lay','Lay siege','Form a line and raise a forward camp for 65 gold if space and funds permit.'],
  ['bombard','Bombard','Move catapults and deploy trebuchets in range of the objective.'],
  ['assault','Assault','Send infantry through the breach, rams to gates and climbers to walls.'],
  ['blockade','Blockade','Keep four soldiers within 11 tiles to stop the castle replenishing supplies.'],
  ['withdraw','Withdraw','Pack engines and return to friendly ground.']
];
export function siegePanel(getGame,selection,defs,tone,toast){
  let panel,trigger,castles,choices,info,chosenKeep,activeGame;
  function close(){
    panel.hidden=true;
    trigger.setAttribute('aria-expanded','false');
  }
  function init(button){
    trigger=button;
    panel=document.createElement('section');
    panel.id='siegeOrders';panel.hidden=true;
    panel.setAttribute('aria-label','Siege orders');
    panel.innerHTML='<header><strong></strong><button type="button" aria-label="Close siege orders">×</button></header>'+
      '<select aria-label="Enemy settlement" hidden></select><select aria-label="Siege objective"></select><div></div><output></output>';
    [castles,choices]=panel.querySelectorAll('select');
    castles.onchange=()=>{chosenKeep=Number(castles.value);update();};
    info=panel.querySelector('output');
    const grid=panel.querySelector('div');
    for(const [action,label,description] of commands){
      const b=document.createElement('button');
      b.type='button';b.dataset.operation=action;b.textContent=label;b.title=description;
      b.addEventListener('focus',()=>info.textContent=description);
      b.addEventListener('mouseenter',()=>info.textContent=description);
      b.onclick=()=>{
        const game=getGame();
        const result=game.siegeCommand(selection().map(u=>u.id),action,chosenKeep,Number(choices.value)||null);
        info.textContent=result.message;
        if(!result.ok){toast(result.message,true);return;}
        tone(300,action==='lay'?'siegeOrder':action);
        if(action==='withdraw')close();
      };
      grid.append(b);
    }
    panel.querySelector('header button').onclick=()=>{close();trigger.focus();};
    // Changing order modes must not leave an invisible tray capturing touches.
    byId('fieldCommands').addEventListener('click',e=>{
      if(!panel.hidden&&!trigger.contains(e.target)&&!panel.contains(e.target))close();
    });
    trigger.onclick=()=>{
      const roster=byId('companyRoster');
      if(roster)roster.hidden=true;
      panel.hidden=!panel.hidden;
      panel.scrollTop=0;
      info.textContent=commands[0][2];
      update();
    };
    trigger.setAttribute('aria-controls',panel.id);
    byId('fieldCommands').append(panel);
  }
  function update(army=selection()){
    if(!panel){
      const button=byId('siegeMenuButton');
      if(!button)return;
      init(button);
    }
    const g=getGame(),team=g.playerTeam??0;
    if(g!==activeGame){activeGame=g;panel.hidden=true;chosenKeep=null;delete castles.dataset.options;delete choices.dataset.options;}
    const near=army.length?g.buildings.filter(k=>k.hp>0&&k.type==='keep'&&!k.remembered&&g.hostile(team,k.team)&&g.isVisibleTo(team,k)&&army.some(u=>(u.x-k.x)**2+(u.y-k.y)**2<=324)):[];
    const ongoing=army.some(u=>u.order?.siegeKeep);
    trigger.hidden=!near.length&&!ongoing;
    if(trigger.hidden)panel.hidden=true;
    trigger.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden)return;
    const current=near.find(k=>k.id===chosenKeep)??near.sort((a,b)=>distance(army[0],a)-distance(army[0],b))[0];
    chosenKeep=current?.id;
    castles.hidden=near.length<2;
    if(!castles.hidden){
      const key=near.map(k=>k.id).join();
      if(castles.dataset.options!==key&&!castles.matches(':focus')){
        castles.replaceChildren(...near.map(k=>new Option(g.teams[k.team].castleName+' · '+Math.floor(k.x)+', '+Math.floor(k.y),String(k.id))));
        castles.dataset.options=key;
      }
      if(!castles.matches(':focus'))castles.value=String(chosenKeep);
    }
    const units=army.filter(u=>u.type==='siege'||u.type==='trebuchet');
    const targets=current?g.buildings.filter(b=>(b.fort===current.id||b===current)&&!b.remembered&&b.hp>0&&g.isVisibleTo(team,b)):[];
    const title=panel.querySelector('strong');
    title.textContent=current?g.teams[current.team].castleName+' · '+Math.ceil(100*current.hp/current.maxHp)+'%':'Castle out of sight';
    const signature=targets.map(b=>b.id+'-'+Math.ceil(10*b.hp/b.maxHp)).join();
    if(choices.dataset.options!==signature&&!choices.matches(':focus')){
      const prior=choices.value;
      choices.replaceChildren(new Option('Automatic target · gate first',''));
      for(const b of targets)choices.add(new Option(defs[b.type].label+' · '+Math.floor(b.x)+', '+Math.floor(b.y)+' · '+Math.ceil(100*b.hp/b.maxHp)+'%',String(b.id)));
      if(targets.some(b=>String(b.id)===prior))choices.value=prior;
      choices.dataset.options=signature;
    }
    choices.disabled=!current;
    const blocked=army.filter(u=>u.order?.siegeAction==='blockade'&&current&&u.order.siegeKeep===current.id&&distance(u,current)<11).length;
    for(const b of panel.querySelectorAll('[data-operation]')){
      const action=b.dataset.operation;
      b.disabled=action!=='withdraw'&&(!current||action==='bombard'&&!units.length);
      b.setAttribute('aria-pressed',String(army.some(u=>u.order?.siegeAction===action&&u.order.siegeKeep===chosenKeep)));
      if(action==='blockade')b.textContent=blocked>=4?'Cut supply':blocked?'Blockade '+blocked+'/4':'Blockade';
    }
  }
  return update;
}
