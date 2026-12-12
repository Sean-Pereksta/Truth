// Frame names shared by the runtime and the offline rig. A standard is part of
// the hand pose until its world entity takes over, even when the bearer falls.
export const heroFrames=Object.freeze([
  'idle','breath','watch','walk0','walk1','walk2','walk3','run0','run1','run2','run3',
  'wind','strike','recover','sweepWind','sweepStrike','sweepRecover',
  'guard','block','lower','brace','hit','tired','aim','load0','load1','load2','load3','load4',
  'command','rally','victory','fall','down',
  'carry','carryBreathe','carryWatch','carry0','carry1','carry2','carry3',
  'carryWind','carryStrike','carryRecover','carryGuard','carryHit','carryTired',
  'carryCommand','carryRally','carryVictory','carryFall','carryDown',
  'kneel','plant','raise','forge'
]);

export function heroPose(u,g,moving,windup,phase){
  const t=g.time||0,carry=u.heroMode==='carrying',beat=Math.floor(t*2+(u.id||0)*1.7);
  if(u.hp<=0){
    const age=t-(u.bornAt??t);
    if(carry&&age<.65)return age<.3?'carryFall':'carryDown';
    return age<.3?'fall':'down';
  }
  const action=u.standardAction?.phase==='handling'?u.standardAction:
    u.standardVisual?.phase==='abort'&&u.standardVisual.until>t?u.standardVisual:null;
  if(action){
    let f=(action.progress||0)/(action.duration||1);
    if(action.phase==='abort')f=(action.fromProgress||0)*(1-f);
    if(action.kind==='reforge'||action.kind==='refit')return f>.9?'raise':beat%2?'forge':'kneel';
    if(action.kind==='pickup')f=1-f;
    return f<.22?'raise':f<.61?'kneel':'plant';
  }
  if(g.winner!=null&&g.winner>=0&&(g.winner===u.team||g.allied?.(u.team,g.winner))){
    return carry?beat%3?'carryVictory':'carryRally':beat%3?'victory':'rally';
  }
  const strike=u.attackVisual,age=strike?(strike.elapsed??t-strike.at):Infinity;
  const sigil=g.teams?.[u.team]?.sigil;
  const marksman=sigil==='falcon'||sigil==='bridge'||sigil==='huntsman';
  const sweep=!marksman&&(((u.id||0)+Math.round((strike?.at??t)/(strike?.cycle||1)))&1);
  if(age>=0&&age<(u.reloading?.10:.34)){
    if(carry)return age<.15?'carryStrike':'carryRecover';
    return sweep?age<.15?'sweepStrike':'sweepRecover':age<.15?'strike':'recover';
  }
  if((u.hitVisual&&t>=u.hitVisual.at&&t-u.hitVisual.at<.20)||u.knockT>0){
    return carry?'carryHit':u.hitVisual?.blocked?'block':'hit';
  }
  if(!carry){
    if(!moving&&u.reloading&&u.reload)return 'load'+Math.max(0,['lower','span','retrieve','seat','raise'].indexOf(u.reload.stage));
    if(u.aiming||u.crossbowAim||u.pendingShot)return 'aim';
    if(u.spearState==='braced')return 'brace';
    if(u.spearState==='lowering')return 'lower';
  }
  if(windup>0||!strike&&u.attackAnim>.05){
    if(!windup&&u.attackAnim<.65)return carry?'carryStrike':'strike';
    return carry?'carryWind':!marksman&&(((u.id||0)+Math.round((t+(u.cooldown||0))/(strike?.cycle||1)))&1)?'sweepWind':'wind';
  }
  const orderAge=t-(u.heroCommandAt??-Infinity);
  if(orderAge>=0&&orderAge<.74){
    const raised=orderAge<.18||orderAge>.57||u.order?.bannerOrder==='regroup';
    return carry?raised?'carryRally':'carryCommand':raised?'rally':'command';
  }
  if(moving){
    const step=Math.floor((phase||0)*2/Math.PI)&3;
    return (carry?'carry':u.charging||u.order?.bannerOrder==='charge'||u.order?.mode==='retreat'?'run':'walk')+(u.backpedaling?3-step:step);
  }
  if(u.stamina<22||u.hp<u.maxHp*.23)return carry?'carryTired':'tired';
  if(u.shieldGuard==='guard'||u.shieldGuard==='raising'||u.order?.bannerOrder==='hold'&&beat%7<5)return carry?'carryGuard':'guard';
  if(beat%13===0)return carry?'carryWatch':'watch';
  return carry?beat%2?'carryBreathe':'carry':beat%2?'breath':'idle';
}
