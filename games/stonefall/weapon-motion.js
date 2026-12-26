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
  let loadedSling=-1,wound=0;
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
    rig.emptyCast=w<18&&w%3===0&&attack>.365;
    if(loadedSling!==w||!charge&&!attack){loadedSling=w;wound=0;}
    rig.spin=rig.twist=rig.lean=left.weight=right.weight=0;
    if(state.climb||state.downed||state.dead||state.win||state.reviving||state.sunbreak)return rig;
    // A shorter world-space reach keeps both wrists inside the IK envelope.
    if(w>=19){
      place(left,-.235*narrow,fp?-.19:-.14,fp?-.51:-.35,.17,-.51,-1.21,false,.15);
      place(right,(.205-.045*a)*narrow,fp?-.18:-.11,fp?-.583-.061*a:-.4,-.31,.17,-.21);
    }
    if(w<18&&w%3===1){
      const slow=w===4,storm=w===7,silent=w===13;
      // Continue from the last visible winding angle, even when release
      // zeroes the simulation's charge on the same tick.
      if(charge)wound=charge*(slow?1.42:storm?3:2.1)%1;
      if(charge||attack){
        const throwTime=slow?.21:storm?.145:.175;
        const push=ease(t/throwTime),sweep=ease((t-.11)/.25);
        const cock=attack?1-push:pull;
        const cast=envelope(t,0,throwTime,.285,.61);
        const reload=envelope(t,.35,.65,.795,.975);
        const feed=envelope(t,.54,.74,.815,.959);
        const angleProgress=charge?wound:wound+(1+(wound>.79?1:0)-wound)*ease(t/(slow?.49:.44));
        rig.spin=-2*PI*angleProgress;
        place(right,.239*narrow,fp?-.167:-.087,fp?-.586:-.32,-.23,.21,-.145);
        guide(right,cock,(silent?.284:.337)*narrow,fp?.009:.156,
          fp?-.484:.027,-.17,.13,-.28);
        guide(right,cast,(.131-.178*sweep)*narrow,(fp?-.036:.128)-.122*sweep,
          (fp?-.935:-.667)+.103*sweep,-.71-.36*sweep,.28,.47*sweep);
        guide(right,reload,.138*narrow,fp?-.262:-.257,fp?-.633:-.398,-.59,.11,.327);
        right.weight=attack?ease((1-t)/.19)*max(cast,ease(t/.063),ease(wound*6)):pull;
        // Bring the free hand into the pouch only after the cord uncoils.
        place(left,-.186*narrow,fp?-.195:-.13,fp?-.52:-.35,.31,-.54,-.52,false,.53);
        guide(left,cock,-.144*narrow,fp?-.11:.057,fp?-.728:-.552,.29,-.42,-.96);
        guide(left,cast,-.325*narrow,fp?-.229:-.255,fp?-.421:-.192,.15,-.52,-1.18);
        v.set(-.051,w<=4?.314:.293,.048).multiplyScalar(size);
        v.applyQuaternion(rot.setFromEuler(angle.set(-.25+rig.spin+.11*sin(time*3),0,0)));
        v.applyQuaternion(right.quaternion).add(right.position);
        left.position.lerp(v,feed);
        left.weight=max(feed,cast,cock*right.weight);
        rig.twist=.24*cast-(slow?.43:.34)*cock*right.weight;
        rig.lean=.13*cast;
      }
    }else if(w<18&&w%3===0){
      const disc=w===6,magic=w>=9,shard=w===3;
      const cast=envelope(t,0,shard?.127:.17,.246,.54);
      if(pull||attack){
        const arc=ease((t-.103)/.309),belt=envelope(t,.299,.561,.701,.986);
        const close=ease((t-.558)/.116);
        place(right,.252*narrow,fp?-.164:-.105,fp?-.522:-.309,
          -.21,.29,-.22,!rig.emptyCast,.084+.73*close);
        guide(right,pull,.34*narrow,fp?.035:.198,fp?-.418:.085,.11,.18,disc?-1.18:.07);
        guide(right,cast,narrow*(.092-(disc?.19:.131)*arc),
          (fp?-.014:.142)-.153*arc,fp?-.914+.084*arc:-.667+.065*arc,
          -.24-.52*arc,.34+(shard?.47:.11)*arc,disc?-.96:.79+.48*arc);
        // The reload hand opens on the follow-through, dips below the
        // camera at the right hip and closes around the next item there.
        guide(right,belt,(fp?.384:.313)*narrow,fp?-.652:-.592,
          fp?-.238:-.106,-.565,.27,-.259);
        right.weight=attack?ease(t/.11)*ease((1-t)/.193):pull;
        place(left,-.164*narrow,fp?-.159:-.064,fp?-.629:-.531,.23,-.65,-.78,false,.13);
        guide(left,cast,-.305*narrow,fp?-.206:-.231,fp?-.475:-.266,.18,-.49,-1.18);
        left.weight=(magic?1:.68)*max(pull,cast);
        rig.twist=.285*cast-.27*pull-.183*belt;
        rig.lean=.149*cast+.072*belt;
      }
    }else if(w===5&&(attack||pull)){
      const swingWeight=envelope(t,0,.163,.56,1),sweep=1-2*ease((t-.145)/.433);
      const across=heavy||swing===2?0:(swing===1?-1:1)*sweep;
      const lift=heavy||swing===2?sweep:.32*sweep;
      place(right,.265*narrow,.068,fp?-.455:-.354,fp?.44:-.22,.19,fp?-.37:.62);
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
      const draw=max(pull,attack*(1-ease(reload/.4)));
      place(left,fp?narrow*(-.216+.046*a):-.065,
        fp?-.157+.027*draw+.014*a+flutter:-.058+.172*draw,
        fp?-.76-.082*draw-.06*a+.044*recoil:-.583-.151*draw,
        .012*recoil,0,-.416+.107*pull-.14*recoil);
      if(fp){
        // Keep the tip just under the reticle. Work back from the nock
        // and the actual arrow length so focus and narrow screens agree.
        left.quaternion.setFromEuler(angle.set(.149+.055*recoil+flutter,
          -.034*narrow,.36-.07*draw-.125*recoil,'YXZ'));
        bowPoint(v,1,draw);
        v.z-=.831;
        v.multiplyScalar(scale).applyQuaternion(left.quaternion);
        // Keep the bow on line through release. Only lower it to nock
        // once the shaft has cleared the grip.
        const seated=1-envelope(reload,.055,.38,.48,.92);
        left.position.x+=(-v.x-left.position.x)*seated;
        left.position.y+=(-v.y-.028-left.position.y)*seated;
        // Sway may tilt the bow without walking the shot off the sight line.
        sway*=1-seated;
        bob*=1-.89*seated;
      }
      place(right,0,0,0,.15-.14*pull,.41-.21*pull,-.03-.45*unseat,false,
        .83-.69*unseat-.18*envelope(reload,.24,.36,.5,.86));
      bowPoint(right.position,reload,pull).multiplyScalar(scale).applyQuaternion(left.quaternion)
        .add(left.position);
      // The string sits in the finger pads, slightly inside the palm.
      right.position.x+=(fp?.064:.095)*size+.046*unseat;
      right.position.y-=.043*size;
      right.position.z+=.047*size+.092*unseat;
      // Let the drawing hand trail the released string briefly and keep
      // the front shoulder extended while the arrow leaves the bow.
      right.position.z+=(fp?.38*scale:.36)*(draw-pull);
      rig.twist=fp?-.26*pull:-.31-.436*draw-.41*sin(PI*attack);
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
      const flight=thrown&&attack>0,drive=ease((windup-.12)/.88);
      const raise=flight?0:spear?ease(charge/.53):windup?max(pull,ease(windup/.34)):pull;
      const follow=flight?ease((.85-t)/.56):0;
      const trail=follow*ease(t/.37);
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
      // Lift the shaft first, then draw the grip behind the ear. The
      // eye-space wrist stops short of the near plane to keep it visible.
      if(spear){
        const back=ease((raise-.18)/.82);
        guide(hand,raise,.226*narrow,fp?.052:.231,fp?-.54:-.115,
          -1.49,fp?.235*narrow:.035,.015);
        guide(hand,back,fp?.214*narrow:.285,fp?.05:.228,fp?-.269-.096*k:.324,
          -Math.PI/2+.021,fp?.197*narrow:.026,0);
      }else{
        guide(hand,raise,side*narrow*(disc?.36:.292),
          fp?(disc?-.078:.049):(disc?0:.284),fp?-.382:(disc?-.03:.193),
          disc?-.76:.51,side*.08,side*(disc?-1.44:-.49));
      }
      const brace=(raise*(1-drive)+max(drive,follow)*(1-trail))*(axe?.21:1);
      guide(other,brace,-side*narrow*.175,fp?-.066:.084,fp?-.736:-.592,.24,-side*.27,-side*.86);
      guide(hand,max(drive,follow),side*narrow*(.098-.215*trail),
        (fp?.014:.137)-.216*trail,fp?-.893+.149*trail:-.664+.147*trail,
        spear?-1.555-.15*trail:disc?-.33:-.84,side*.12,side*(disc?1.16:.094+.62*trail));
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
      rig.twist=side*(.34*max(drive,follow)-.48*raise*(1-drive));
      rig.lean=.16*trail+.042*max(drive,follow);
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
      }else guide(right,max(pull,heavy?1-ease(t/.21):0),fp?.244:flail?.388:.20,
        fp?.054:.192,fp?-.46:flail?-.238:-.342,flail?-.46:.06,
        flail?.4*sin(spin):.17,flail?-.62*cos(spin):.55);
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
