// One transition drives the skeleton, camera, muzzle and swept hit test.
// Feet and the walkable ground remain in their normal coordinate system.
export const canDuck=h=>!!h&&!(h.mount||h.launch||h.air||h.boardClimb||h.gangway||
 h.shoreStep||h.stair||h.onSteps||h.climb||h.route||h.swimming||h.swing||h.evade)
export const lowered=h=>h?.duck?.value||0
export function crouch(h){
 if(!canDuck(h))return false
 const state=h.duck??={value:0}
 state.on=!state.on
 return true
}
export function stanceStep(h,dt,sprint){
 const state=h?.duck
 if(!state)return
 if(!canDuck(h)){delete h.duck;return}
 if(sprint)state.on=false
 state.value=Math.min(.42,Math.max(0,state.value+(state.on?1:-1)*dt*2.65))
 if(!state.on&&!state.value)delete h.duck
}
export const headHeight=h=>1.89-lowered(h)
export const chestHeight=h=>1.18-lowered(h)*.88
export const shotHeight=h=>1.46-lowered(h)
export const stability=h=>h?.aiming&&!h.move?1-.65*lowered(h):1
