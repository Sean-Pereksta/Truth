import {pressed,readLayout,releaseMenu} from './controller.js';

const heldActions=['jump','crouch','use','guard','ability','fire','sprint'];
// Controller indexes can be sparse and can be reused after a reconnect.
// Keep the binding for every occupied seat while another pad is unplugged.
export function pads(){
  try{return [...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected!==false);}
  catch{return [];}
}
export function stick(x,y,threshold=.16){
  const norm=Math.hypot(x,y);
  if(!(norm>threshold))return [0,0];
  const gain=(Math.min(norm,1)-threshold)/(1-threshold)/norm;
  return [x*gain,y*gain];
}
export class Seats {
  constructor(ids,keyboard,profile,keyboardControls,action){
    this.profile=profile;
    this.action=action;
    this.keyboard=keyboard;
    this.controls=keyboardControls;
    this.ids=ids;
    this.seats=ids.map((id,i)=>({id,index:null,look:!i?keyboardControls.look:{yaw:0,pitch:0,aim:false},weapon:0}));
    this.looks=this.seats.map(s=>s.look);
  }
  bind(devices=pads()){
    const free=new Map(devices.map(p=>[p.index,p]));
    for(const s of this.seats){
      if(s.index!=null&&free.has(s.index))free.delete(s.index);
      else s.index=null;
      s.prev=new Set();s.pending=new Set();s.armed=false;
    }
    for(let i=0;i<this.seats.length;i++){
      const s=this.seats[i];
      // Refresh when resuming from Settings, never inside the frame loop.
      s.layout=readLayout(i);
      // Solo supports switching freely between keyboard and one pad.
      if(!i&&this.keyboard&&this.seats.length>1)continue;
      if(s.index==null){
        const next=free.values().next().value;
        if(!next){
          if(!i&&this.keyboard)continue;
          return 'Connect a controller for Player '+(i+1)+' and press a button.';
        }
        s.index=next.index;free.delete(s.index);
      }
    }
    return '';
  }
  reset(p,weapon){
    const s=this.seats.find(s=>s.id===p.id);
    if(!s)return;
    Object.assign(s.look,{yaw:p.yaw,pitch:p.pitch,aim:false});
    s.weapon=weapon;
    if(s===this.seats[0]){this.controls.focus=false;this.controls.weapon=weapon;}
  }
  read(dt,consume,devices=pads()){
    const inputs={};
    for(let i=0;i<this.seats.length;i++){
      const s=this.seats[i],look=s.look;
      const key=!i&&this.keyboard;
      const input=inputs[s.id]=key?this.controls.read(dt,consume):{...look,aim:false,weapon:s.weapon};
      if(s.index==null&&key&&devices.length&&this.seats.length===1)s.index=devices[0].index;
      if(s.index==null)continue;
      const pad=devices.find(p=>p.index===s.index);
      if(!pad){
        this.action('lost',i+1);
        return null;
      }
      const now=new Set();
      for(let j=0;j<pad.buttons.length;j++)if(pressed(pad,j))now.add(j);
      if(!s.armed){s.prev=now;s.armed=true;}
      for(const k of now)if(!s.prev.has(k))s.pending.add(k);
      s.prev=now;
      const {buttons:b,moveZone,lookZone,swap,invert}=s.layout;
      if(s.pending.has(b.pause)||s.pending.has(b.scores)){
        releaseMenu();
        this.action(s.pending.has(b.pause)?'pause':'scores');return null;
      }
      const move=swap?2:0,turn=swap?0:2;
      const [x,y]=stick(pad.axes[move],pad.axes[move+1],moveZone/100);
      const [rx,ry]=stick(pad.axes[turn],pad.axes[turn+1],lookZone/100);
      if(x||y){input.forward=-y;input.right=x;}
      const down=j=>now.has(j)||s.pending.has(j);
      input.aim=look.aim=!!input.aim||down(b.aim);
      const speed=dt*3.65*this.profile.sensitivity*(look.aim?.54:1);
      input.yaw=look.yaw-=rx*(.44+.56*Math.abs(rx))*speed;
      input.pitch=look.pitch=Math.max(-1.43,Math.min(1.43,look.pitch+(invert?ry:-ry)*(.38+.42*Math.abs(ry))*speed));
      for(const k of heldActions)input[k]=!!input[k]||down(b[k]);
      // A render-only frame must not consume a tap before physics or the next send.
      if(consume&&s.pending.has(b.switch)&&!this.controls.gun){
        input.cycle=true;
        input.weapon=s.weapon=this.controls.lava?(input.weapon===0?2:0):(input.weapon+1)%3;
        if(i===0)this.controls.weapon=s.weapon;
        this.action('switch');
      }
      input.charge=!!input.charge||now.has(b.fire);
      if(consume)s.pending.clear();
    }
    return inputs;
  }
}
