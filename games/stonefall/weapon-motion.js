// Gesture targets are shared by the two rendering paths. A first-person
// target lives in eye space. The world rig solves for the same grip with
// elbow limits, expressed relative to the centre of the shoulders.
import {Vector3,Quaternion,Euler} from './three.module.js';

const {sin,cos,PI,max,min}=Math;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const envelope=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
const sizes=[.88,.8,.67,.91,.78,.82,.89,.88,.83,.76,.79,.96];
export const viewSize=w=>sizes[w-19]??1;

function hand(){
  return {position:new Vector3(),quaternion:new Quaternion(),closed:false,curl:0,weight:0};
}

export function createWeaponMotion(fp,bowPoint,crossPoint){
  const left=hand(),right=hand(),angle=new Euler(),rot=new Quaternion(),v=new Vector3();
  const rig={left,right,pull:0,reload:1,hide:false,hideLeft:false,twist:0,lean:0,spin:0,update};
  function place(h,x,y,z,pitch,yaw,roll,closed=true,curl=.75){
    h.position.set(x,y,z);
    h.quaternion.setFromEuler(angle.set(pitch,yaw,roll,'YXZ'));
    h.closed=closed;
    h.curl=curl;
    h.weight=1;
  }
  function guide(h,k,x,y,z,pitch,yaw,roll){
    h.position.lerp(v.set(x,y,z),k);
    h.quaternion.slerp(rot.setFromEuler(angle.set(pitch,yaw,roll,'YXZ')),k);
  }
  function update(state,attack,guard,narrow=1,size=1,sway=0,bob=0){
    const {weapon:w=0,aim=0,time=0,swing=0,charge=0,axes=2,javelin=1,boomerang=1,
      reload=1,windup=0,strikeStyle:style,pickup=0,pickupWeapon,hook=1}=state;
    const t=1-attack,heavy=style==='heavy';
    const thrown=w===22||w===29||w===30||w===26&&(windup>0||style==='throw'&&attack>0||!javelin);
    const pull=ease(charge/(w===24?.8:.62)),scale=fp?viewSize(w)*size:1;
    const k=1-narrow,a=fp?aim:0;
    rig.pull=pull;
    rig.vitality=state.vitality??1;
    rig.restore=state.restore??0;
    rig.reload=reload;
    rig.hide=w===22?axes<2:w===26?!javelin:w===29?!boomerang:w===30?!hook:false;
    rig.hideLeft=w===22&&!axes;
    rig.spin=rig.twist=rig.lean=left.weight=right.weight=0;
    if(state.climb||state.downed||state.dead||state.win||state.reviving||state.sunbreak)return rig;
    // A shorter world-space reach keeps both wrists inside the IK envelope.
    if(w>=19){
      place(left,-.235*narrow,fp?-.19:-.14,fp?-.51:-.35,.17,-.51,-1.21,false,.15);
      place(right,(.205-.045*a)*narrow,fp?-.18:-.11,fp?-.583-.061*a:-.4,-.31,.17,-.21);
    }
    if(w<18&&w%3===1){
      const slow=w===4,storm=w===7,silent=w===13,reach=slow?.47:storm?.29:.375;
      const toss=envelope(t,0,.19,.27,.56),feed=envelope(t,.435,.692,.787,1);
      const arc=pull*(slow?.74:silent?.56:1);
      rig.spin=-2*PI*(ease(t/(slow?.55:.426))+charge*(slow?1.42:storm?3:2.1));
      if(arc||attack){
        place(right,(.147+.136*arc-.038*toss)*narrow,(fp?-.166:-.091)+arc*.149+.091*toss-.097*feed,
          (fp?-.584:-.342)-.178*toss,-.28-.43*toss,.21-.16*arc,-.145+.51*feed);
        // Return the pouch to a steady position before guiding in the next
        // charge. The FOV scales the prop and the contact by the same ratio.
        right.weight=max(pull,toss,feed);
        place(left,0,0,0,.31,-.54,-.52,false,.53);
        left.position.set(-.051,w<=4?.314:.293,.048).multiplyScalar(size)
          .applyAxisAngle(v.set(1,0,0),-.25+rig.spin+.11*sin(time*3))
          .applyQuaternion(right.quaternion).add(right.position);
        left.weight=feed;
        rig.twist=reach*(toss-arc);
      }
    }else if(w<18&&w%3===0){
      const disc=w===6,magic=w>=9,shard=w===3;
      const cast=envelope(t,0,shard?.084:.137,.22,magic?.81:.63);
      if(pull||cast){
        place(right,(.292-.235*cast)*narrow,(fp?-.151:-.041)+.125*pull+.095*cast,
          (fp?-.488:-.261)-(magic?.304:.223)*cast,
          -.18+.45*pull-.33*cast,.38+cast*(shard?.62:.09),disc?-1.11+.33*cast:.28+1.03*cast,
          attack<.19,magic?.084:.177);
        right.weight=max(pull,cast);
        if(magic){
          place(left,-.14*narrow,fp?-.16:-.054,fp?-.622:-.483,.23,-.65,-.78,false,.13);
          left.weight=max(pull,cast);
        }
        rig.twist=.3*cast-.23*pull;
      }
    }else if(w===5&&(attack||pull)){
      const swingWeight=envelope(t,0,.163,.56,1),sweep=1-2*ease((t-.145)/.433);
      const across=heavy||swing===2?0:(swing===1?-1:1)*sweep;
      const lift=heavy||swing===2?sweep:.32*sweep;
      place(right,.265*narrow,.068,fp?-.455:-.034,.44,.19,-.37);
      guide(right,swingWeight,(.042+.295*across)*narrow,-.09+.203*lift,fp?-.723:-.432,
        -1.31+.97*lift,.14,-.99*across);
      place(left,0,0,0,0,0,0);
      left.position.set(0,.149*size,0).applyQuaternion(right.quaternion).add(right.position);
      left.quaternion.copy(right.quaternion).multiply(rot.setFromEuler(angle.set(0,-1.97,0)));
      right.weight=left.weight=max(pull,ease((.15-t)/.15)*(heavy?1:0),swingWeight);
    }else if(w===24){
      const recoil=envelope(reload,0,.08,.11,.34),tired=ease((charge-1.9)/2.25);
      const unseat=envelope(reload,0,.11,.23,.44);
      const flutter=tired*.016*sin(12*time);
      // Tilt the bow outwards to open the line of sight to the arrow.
      place(left,fp?narrow*(-.216+.046*a+.127*pull):-.103,
        fp?-.157+.027*pull+.014*a+flutter:-.024+.203*pull,
        fp?-.76-.082*pull-.06*a+.044*recoil:-.535-.046*pull,
        .044+.055*recoil+flutter,.13+.142*pull-.137*a,-.416+.107*pull-.14*recoil);
      place(right,0,0,0,.15-.14*pull,.41-.21*pull,-.03-.45*unseat,false,
        .83-.69*unseat-.18*envelope(reload,.24,.36,.5,.86));
      bowPoint(right.position,reload,pull).multiplyScalar(scale).applyQuaternion(left.quaternion)
        .add(left.position);
      // The string sits in the finger pads, slightly inside the palm.
      right.position.x+=.095*size+.046*unseat;
      right.position.y-=.043*size;
      right.position.z+=.047*size+.092*unseat;
      rig.twist=-.26*pull;
    }else if(w===25){
      const recoil=envelope(reload,0,.047,.07,.20),lift=envelope(reload,.09,.26,.82,1);
      const grasp=envelope(reload,.08,.25,.82,.984),bolt=envelope(reload,.51,.62,.78,.91);
      place(right,fp?narrow*(.089-.064*a-.068*lift):.124,
        fp?-.177+.046*a-.051*lift+.024*recoil:.032+.07*aim-.113*lift,
        fp?-.557-.03*a+.036*recoil-.064*k:-.242+.062*recoil,
        -1.514+.132*recoil+.165*lift,.112-.065*a-.16*lift,.04-.54*lift);
      place(left,0,0,0,.16-.38*grasp,-.69-.08*lift,-1.28+1.89*grasp,false,.72-.33*bolt);
      crossPoint(left.position,reload).lerp(v.set(0,.26,.025),1-grasp);
      left.position.x-=.065*grasp;
      left.position.z+=.04*grasp-.052*(1-grasp);
      left.position.multiplyScalar(scale).applyQuaternion(right.quaternion).add(right.position);
      // Grip the upright trigger handle below the stock. The stock's own
      // axis points downrange and must not dictate the wrist direction.
      right.position.add(v.set(0,0,-.046*size).applyQuaternion(right.quaternion));
      right.quaternion.multiply(rot.setFromEuler(angle.set(PI/2,0,0)));
      rig.lean=.13*lift;
    }else if(w===26||thrown){
      const spear=w===26,axe=w===22,disc=w===29,side=axe&&(windup?axes===1:!axes)?-1:1;
      const hand=side===1?right:left,other=side===1?left:right;
      const flight=thrown&&attack>0,drive=ease((windup-.21)/.79);
      const raise=flight?0:windup?max(pull,spear?1:ease(windup/.34)):pull;
      const follow=flight?ease((.84-t)/.57):0;
      const trail=follow*ease(t/.33);
      if(axe){
        place(left,-.248*narrow,fp?-.173:-.1,fp?-.55:-.37,-.36,-.18,.21,!!axes);
        right.closed=axes===2;
        right.curl=right.closed?.75:.22;
      }
      if(spear){
        const stab=thrown?0:envelope(t,0,.33,.4,.87);
        place(right,(.242-.157*stab-.058*a)*narrow,fp?-.174+.117*stab:-.1+.14*stab,
          fp?-.598-.328*stab-.04*k-.056*a:-.235-.322*stab,
          -1.175-.36*stab,.42-.28*stab,.045,!!javelin);
      }
      // The whole silhouette moves into view above the shoulder. Drive the
      // elbow forward first, then accelerate the wrist through the release.
      guide(hand,raise,side*narrow*(disc?.38:.295),
        fp?(disc?-.076:.089):(disc?0:.413),fp?-.414:(disc?-.03:.156),
        spear?-1.45:disc?-.76:.82,side*(spear?(fp?.38:.12):.08),side*(disc?-1.44:spear?.07:-.49));
      guide(other,raise*(axe?.19:1),-side*narrow*.156,fp?-.066:.104,fp?-.702:-.561,.24,-side*.27,-side*.86);
      guide(hand,max(drive,follow),side*narrow*(.091-.24*trail),
        (fp?.036:.13)-.176*trail,fp?-.774+.161*trail:-.588+.19*trail,
        spear?-1.53-.15*trail:disc?-.33:-.84,side*.12,side*(disc?1.16:.094+.62*trail));
      if(flight||rig.hide&&side===1||axe&&!axes){
        hand.closed=false;
        hand.curl=.19*(1-follow);
        // The shaft no longer dictates the wrist orientation after release.
        guide(hand,follow,hand.position.x,hand.position.y,hand.position.z,.19-.52*trail,side*.21,side*(.78+.5*trail));
      }
      if(w===30&&!hook){
        const tug=ease((t-.23)/.48);
        guide(right,tug,.184*narrow,-.146,fp?-.39:-.25,-.28,.38,.11);
        guide(left,tug,-.06*narrow,-.115,fp?-.6:-.442,-.41,-.35,-.68);
        left.curl=.91*tug;
        right.curl=.93*tug;
      }
      rig.twist=side*(.4*follow-.49*raise*(1-drive));
      rig.lean=.18*trail;
    }else if(w===19||w===27){
      const daggers=w===19,stab=daggers?heavy:style==='counter';
      const bash=!daggers&&style==='bash';
      const cut=envelope(t,0,.32,.41,.9),travel=1-2*ease((t-.145)/.45);
      const hand=daggers&&((state.shots??swing)%2===1)?left:right;
      if(daggers)place(left,-.236*narrow,fp?-.17:-.1,fp?-.55:-.36,-.48,-.29,.14);
      else{
        const shield=max(guard,bash?cut:0);
        place(left,narrow*(-.306+.164*shield),fp?-.208+.116*shield:-.14+.21*shield,
          fp?-.56-.235*(bash?cut:0):-.393-.212*(bash?cut:0),.1,-.175,-.09-.08*shield);
      }
      if(!bash){
        const direct=stab||style==='counter',s=hand===right?1:-1;
        if(direct){
          guide(right,cut,.091*narrow,-.036,fp?-.898:-.58,-1.47,.13,.16);
          if(daggers)guide(left,cut,-.089*narrow,-.07,fp?-.872:-.57,-1.42,-.094,-.55);
        }else{
          guide(hand,cut,s*.287*travel*narrow,-.083+.189*travel,fp?-.754:-.534,
            -1.22+.79*travel,s*.19,-s*1.01*travel);
        }
      }
      guide(right,pull,.34*narrow,.08,fp?-.426:-.08,.18,.38,-.61);
      guide(right,guard,.104*narrow,-.075,fp?-.47:-.255,-.37,.21,1.16);
    }else if(w===20||w===21||w===23||w===28){
      const pole=w===21,flail=w===28,slam=w===23&&heavy;
      const high=!pole&&!flail&&(heavy||swing===2),pierce=pole&&style==='thrust';
      const cut=envelope(t,0,.25,.5,slam?1:.92);
      const arc=(swing===1?-1:1)*(1-2*ease((t-.173)/.379));
      const spin=time*11;
      place(right,(.165-.053*a)*narrow,fp?-.197:-.128,fp?-.604-.077*a:-.304,pole?-.73:-.49,.05,.24);
      if(flail)guide(right,1,(.202-.023*a)*narrow,fp?-.125:-.054,fp?-.55:-.312,-.27,.18,.69);
      // Keep the supporting forearm below the sight line while shouldering
      // long weapons. In world space the hands can rise above the brow.
      if(fp&&!flail){
        guide(right,pull,.375*narrow,-.117,-.621,pole?-.96:-.51,.15,.55);
      }else guide(right,pull,fp?.244:.28,fp?.054:.266,fp?-.46:.032,flail?-.46:.66,
        flail?.4*sin(spin):.17,flail?-.62*cos(spin):-.43);
      if(high){
        const drop=ease((t-.114)/.273);
        guide(right,cut,.065*narrow,fp?.15-.298*drop:.3-.398*drop,fp?-.665:-.494,
          .67-drop*(slam?2.84:2.29),.12,.035);
      }else if(pierce){
        guide(right,cut,.099*narrow,-.036,fp?-.821:-.523,-1.5,.17,.1);
      }else{
        guide(right,cut,.31*narrow*arc,-.089+(pole?.031:.15)*arc,fp?-.632:-.411,
          -1.27+.32*arc,.29*arc,-1.12*arc);
      }
      guide(right,guard,.134*narrow,-.12,fp?-.49:-.31,-.27,.11,1.02);
      if(!flail){
        place(left,0,0,0,0,0,0);
        left.position.set(0,(pole?.337:.224)*scale,0).applyQuaternion(right.quaternion).add(right.position);
        left.quaternion.copy(right.quaternion).multiply(rot.setFromEuler(angle.set(0,-1.97,0)));
      }
      rig.lean=(slam?.36:.13)*cut;
    }
    if(state.deflect&&w>=19){
      const hand=w===27&&!state.parried?left:right;
      const recoil=state.deflect;
      hand.position.z+=.095*recoil;
      hand.position.x+=(hand===left?-.17:.19)*narrow*recoil;
      hand.quaternion.multiply(rot.setFromEuler(angle.set(.42*recoil,0,(hand===left?.52:-.72)*recoil)));
    }
    if(pickup>0){
      const caught=pickupWeapon===29,grip=pickupWeapon===w?right:(w===24?right:left);
      const p=1-min(1,pickup/.32),amount=sin(p*PI);
      if(!grip.weight){
        place(grip,0,0,0,0,0,0,false);
        grip.weight=amount;
      }
      guide(grip,amount,(grip===left?-.12:.12)*narrow,caught?.038:-.359,
        fp?-.666:-.482,caught?.32:-.55,.186,grip===left?-.48:.59);
      grip.closed=p>.43;
      grip.curl=ease(p/.48);
      rig.lean+=caught?0:.27*amount;
    }
    if(fp){
      left.position.x+=sway;
      right.position.x+=sway;
      right.position.y+=bob;
      left.position.y+=bob;
    }
    return rig;
  }
  return rig;
}
