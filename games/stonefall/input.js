import {activeCode} from './loadouts.js';
const $=id=>document.getElementById(id);
const clamp=(v,b)=>Math.min(b,Math.max(-b,v));
export class Controls {
  constructor(settings,action) {
    this.settings=settings;
    this.action=action;
    this.pointers=new Map();
    this.keys=new Set();
    this.touch=matchMedia('(pointer:coarse)').matches;
    this.look={yaw:0,pitch:0,aim:false};
    this.clear();
    const hud=$('hud');
    const key=(e,down)=>{
      if(!this.enabled || e.defaultPrevented) return;
      if(this.padOnly&&!['Tab','Escape','KeyP'].includes(e.code))return;
      if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
      if(down===this.keys.has(e.code)) return;
      if(!down) {this.keys.delete(e.code);return;}
      this.keys.add(e.code);
      if(e.code==='Escape'||e.code==='KeyP') action('pause');
      if(e.code==='Tab') action('scores');
      if(e.code==='KeyQ') this.swap();
      if(e.code==='Space') this.tapJump=true;
      if(e.code==='KeyF')this.tapFire=true;
      const latch={KeyC:'crouch',KeyG:'guard',KeyV:'ability',KeyR:'use'}[e.code];
      if(latch)this.tapped.add(latch);
      if(/^Digit[1-3]$/.test(e.code)) this.swap(+e.code[5]-1);
    };
    addEventListener('keydown',e=>key(e,true));
    addEventListener('keyup',e=>key(e,false));
    addEventListener('blur',()=>{this.clear(); if(this.enabled) action('pause');});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && this.enabled) action('pause');
    });
    document.addEventListener('pointerlockchange',()=>{
      if(document.pointerLockElement===hud) {
        this.locked=true;
        if(!this.enabled) this.release();
      } else if(this.locked) {
        this.locked=false;
        if(this.enabled) action('pause');
      }
    });
    hud.addEventListener('contextmenu',e=>e.preventDefault());
    hud.addEventListener('wheel',e=>{if(this.enabled) {e.preventDefault();this.swap();}},{passive:false});
    document.addEventListener('mousemove',e=>{
      if(this.enabled && this.locked) this.rotate(e.movementX,e.movementY,false);
    });
    hud.addEventListener('pointerdown',e=>{
      if(this.padOnly||!this.enabled || e.target.closest('#actions,#weapon')) return;
      const touch=e.pointerType!=='mouse';
      if(touch!==this.touch) {
        this.touch=touch;
        hud.classList.toggle('mobile',touch);
      }
      let bind=e.target.closest('[data-bind]')?.dataset.bind || (e.target.closest('#walk')?'walk':'look');
      if(!touch) {
        this.lock();
        bind=e.button===2?'aim':'fire';
        this.keys.add(bind);
      }
      e.preventDefault();
      const point={bind,x:e.clientX,y:e.clientY,touch};
      this.pointers.set(e.pointerId,point);
      if(!this.locked) {try{hud.setPointerCapture(e.pointerId);}catch{}}
      if(bind==='walk') {
        $('pad').style.left=point.x+'px'; $('pad').style.top=point.y+'px';
        $('pad').classList.add('drag');
      }
      if(['guard','crouch','ability','use'].includes(bind))this.tapped.add(bind);
      if(bind==='jump') this.tapJump=true;
      if(bind==='fire') this.tapFire=true;
      if(touch && bind==='aim') this.focus=!this.focus;
      if(touch && bind==='fire') this.fireButton.classList.add('pressed');
    });
    hud.addEventListener('pointermove',e=>{
      if(!this.enabled) return;
      const a=this.pointers.get(e.pointerId);
      if(!a || (!a.touch && this.locked)) return;
      const x=e.clientX-a.x, y=e.clientY-a.y;
      if(a.bind==='walk'){
        const scale=Math.max(1,Math.hypot(x,y)/42);
        this.stickX=x/scale/42; this.stickY=-y/scale/42;
        $('pad').firstElementChild.style.transform='translate('+x/scale+'px,'+y/scale+'px)';
      } else if(['fire','aim','look'].includes(a.bind)) {
        this.rotate(x,y,a.touch); a.x=e.clientX;a.y=e.clientY;
      }
    });
    const end=e=>{
      const a=this.pointers.get(e.pointerId);
      if(e.pointerType==='mouse') this.keys.delete(e.button===2?'aim':'fire');
      if(!a) return;
      if(a.bind==='walk') this.resetPad();
      if(a.bind==='fire') this.fireButton.classList.remove('pressed');
      this.pointers.delete(e.pointerId);
    };
    addEventListener('pointerup',end);
    addEventListener('pointercancel',end);
    addEventListener('mouseup',e=>this.keys.delete(e.button===2?'aim':'fire'));
    addEventListener('mousedown',e=>{
      if(!this.enabled || !this.locked) return;
      if(e.button===2) this.keys.add('aim');
      if(e.button===0) {this.keys.add('fire'); this.tapFire=true;}
    });
    this.fireButton=hud.querySelector('[data-bind=fire]');
    $('weapon').onclick=()=>this.swap();
  }
  resetPad() {
    this.stickX=this.stickY=0;
    $('pad').classList.remove('drag');
    $('pad').removeAttribute('style');
    $('pad').firstElementChild.removeAttribute('style');
  }
  clear(){
    this.pointers.clear();
    this.keys.clear();
    this.tapped=new Set();
    this.tapFire=this.tapJump=this.focus=this.look.aim=false;
    this.fireButton?.classList.remove('pressed');
    this.resetPad();
  }
  rotate(dx,dy,touch) {
    const scale=(touch?3.7/Math.max(530,innerWidth):.0026)*this.settings.sensitivity*(this.look.aim?.63:1);
    this.look.yaw-=dx*scale;
    this.look.pitch=clamp(this.look.pitch-dy*scale,1.43);
  }
  swap(index) {
    if(this.gun || !this.enabled) return;
    if(index==null){
      this.tapped.add('cycle');
      index=(this.weapon+1)%3;
    }else this.tapped.add('select');
    this.weapon=this.lava?(index===0?0:2):index;
    this.action('switch');
  }
  lock(){
    if(this.padOnly || this.touch || document.pointerLockElement || !this.enabled) return;
    try{$('hud').requestPointerLock?.()?.catch(()=>{});}catch{}
  }
  release(){
    if(document.pointerLockElement) document.exitPointerLock?.();
  }
  enable(yes){
    this.clear();
    this.enabled=yes;
    $('hud').classList.toggle('mobile',this.touch&&!this.padOnly);
    if(yes) this.lock();
    else this.release();
  }
  read(dt,consume=true){
    const down=k=>this.keys.has(k);
    let firing=down('fire'),jumping=down('Space');
    for(const p of this.pointers.values()) {
      if(!p.touch) continue;
      if(p.bind==='fire') firing=true;
      if(p.bind==='jump') jumping=true;
    }
    this.look.aim=this.focus||down('aim')||down('KeyE');
    this.look.yaw+=dt*2.3*(down('ArrowLeft')-down('ArrowRight'));
    this.look.pitch=clamp(this.look.pitch+dt*1.6*(down('ArrowUp')-down('ArrowDown')),1.43);
    const data={...this.look,forward:down('KeyW')-down('KeyS')+this.stickY,right:down('KeyD')-down('KeyA')+this.stickX,
      sprint:down('ShiftLeft')||this.stickY>.91,fire:firing||this.tapFire||down('KeyF'),jump:jumping||this.tapJump,
      weapon:this.weapon,kit:this.gun||this.lava?0:activeCode(this.settings)};
    for(const [k,code] of [['ability','KeyV'],['guard','KeyG'],['crouch','KeyC'],['use','KeyR']])
      data[k]=down(code)||this.tapped.has(k)||[...this.pointers.values()].some(p=>p.bind===k);
    if(this.tapped.has('cycle'))data.cycle=true;
    if(this.tapped.has('select'))data.select=true;
    data.charge=firing||down('KeyF');
    if(consume){this.tapFire=this.tapJump=false;this.tapped.clear();}
    return data;
  }
}
