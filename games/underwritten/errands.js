// Every story errand links two people in the teaching sequence. Save progress,
// not a copy of the script, so desk and delivery state survive interruptions.
export const errands = [
 {before:1,from:'Mali',to:'Pim',item:'Sunbeam envelope',label:'Sunbeam Printing • Premium invoice',action:'deliver',
  ask:'Pim keeps the incoming mail log. Could you take her Sunbeam’s premium envelope? She’ll show you how the rest of the team fits together.',
  reply:'Thanks, McGoofy. I’ll log that invoice. While you’re here, could you help me with the visitor from Lotus Books?'},
 {before:3,from:'Arun',to:'Lek',item:'claims packet',label:'Claims desk • Received today',action:'stamp',stamp:'Received',
  ask:'Before we review the visit, Lek needs a record of when this packet came in. Stamp it “Received” at your desk and bring it over to Records.',
  reply:'Perfect. I can tell when it reached us. Now let’s check another date that can change the whole decision.'},
 {before:6,from:'Shop',to:'Mali',item:'teaching kit',label:'Training • Ten counting tiles',action:'pack',list:['Counting tiles','Dry-erase pen','Board eraser'],
  ask:'Mali’s note is taped to the box. “Could you bring my counting tiles, a dry-erase pen and the eraser? I’ve got a quicker way to show you percentages.”',
  reply:'You found my tiles! I used to get nervous about percentages, too. Let’s spread these out and count together.'},
 {before:12,from:'Pim',to:'Dao',item:'benefit sheets',label:'Benefits • Open enrollment',action:'copy',copies:4,
  ask:'Dao’s meeting starts soon. Can you print four copies of the benefit sheet at your desk and bring the stack to her?',
  reply:'Four copies. One for everyone at the table. Have a look at the first line with me.'},
 {before:18,from:'Arun',to:'Nida',item:'roster folder',label:'Enrollment • Monthly rosters',action:'order',months:[3,1,2],
  ask:'I dropped these rosters in the hall. Mind putting them back in date order at your desk? Nida needs the oldest month on top.',
  reply:'Thanks for sorting these. Now we can see who joined and when, instead of treating everyone like they were here all year.'},
 {before:25,from:'Pim',to:'Desk',item:'morning mail',label:'Reception • Incoming post',action:'sort',
  ask:'The morning mail’s here. Take the bundle to your desk and sort it into the right trays. I’ll keep an eye on the front desk.',
  reply:'That’s the morning post taken care of. Pim saved a new request for you at Reception.'},
 {before:31,from:'Lek',to:'Arun',item:'ledger envelope',label:'Claims • Adjusted ledger',action:'stamp',stamp:'Revised',
  ask:'This ledger replaces yesterday’s copy. Please stamp it “Revised” at your desk so Arun can tell them apart.',
  reply:'Good catch on the revision. Before I add anything up, I always check how this report was put together.'},
 {before:37,from:'Shop',to:'Jin',item:'chart supplies',label:'Actuarial • Chart supplies',action:'pack',list:['Graph paper','Dry-erase pen','Ruler'],
  ask:'Jin has a room full of charts to draw. Pack his graph paper, ruler and a dry-erase pen, then bring them over.',
  reply:'Thanks. Before I draw our chart, let’s make sure we’re comparing the same number of people.'},
 {before:50,from:'Somchai',to:'Mali',item:'training letter',label:'Training • Stop-loss rotation',action:'deliver',
  ask:'Your next rotation starts today. Hand this letter to Mali. She’s been looking forward to showing you the stop-loss files.',
  reply:'Welcome back, McGoofy. We’re going to follow a big hospital bill and see whose money is actually at risk.'},
 {before:62,from:'Jin',to:'Lek',item:'policy file',label:'Records • Run-out payments',action:'order',months:[12,10,11],
  ask:'These three payment summaries are out of order. Sort them at your desk, oldest first, and ask Lek which contract dates matter.',
  reply:'Thanks. Keep the service date in one column and the payment date in another. We’ll need both.'},
 {before:75,from:'Pim',to:'Dao',item:'gap plan guide',label:'Benefits • Member handouts',action:'copy',copies:6,
  ask:'Six people are coming to our benefits session. Print a gap plan guide for each of them at your desk and take all six to Dao.',
  reply:'Just in time. The first question is always who this coverage helps. Will you take that one?'},
 {before:89,from:'Arun',to:'Jin',item:'payment snapshots',label:'Actuarial • Payment development',action:'order',months:[6,4,5],
  ask:'Jin wants to see how one month’s claims developed. Sort my three snapshots at your desk from earliest to latest, then bring them to him.',
  reply:'See how the totals keep changing? Let’s follow one row to find out why.'},
 {before:100,from:'Shop',to:'Jin',item:'pricing kit',label:'Actuarial • Pricing workshop',action:'pack',list:['Graph paper','Calculator','Pencil'],
  ask:'Jin asked for a calculator, graph paper and a pencil. Bring him the kit and he’ll let you take the lead on pricing today.',
  reply:'All set. Let’s start with what we’re actually insuring. That’s the easiest place to price the wrong thing.'},
 {before:118,from:'Kwan',to:'Lek',item:'comparison packet',label:'Records • Proposed terms',action:'stamp',stamp:'Draft',
  ask:'These are proposed terms. Mark the packet “Draft” at your desk before you give it to Lek. Nobody’s agreed to it yet.',
  reply:'Thanks for marking that. Let’s put it next to the other proposal. I think there’s more than price in this comparison.'},
 {before:131,from:'Pim',to:'Somchai',item:'signed instructions',label:'Management • Approval review',action:'deliver',
  ask:'Here are the client’s signed instructions. Put them straight into Somchai’s hands. He still has a couple of checks to do.',
  reply:'Having a signature is a good start. Come look at the conditions with me before we make a promise.'},
 {before:143,from:'Shop',to:'Mali',item:'welcome box',label:'Training • New starter',action:'pack',list:['Notebook','Pencil','Calculator'],
  ask:'There’s a new trainee in today. Pack a notebook, a calculator and a pencil for Mali. Remember your own first morning?',
  reply:'Look at you, bringing the next trainee their kit. How about you show them which part of a file to tackle first?'}
];
const actions=['deliver','stamp','copy','pack','order','sort'];
const onward=['Pim','Arun','Nida','Lek','Jin','Kwan','Mali','Somchai','Dao'];
const staples=['Pencil','Notebook','Calculator','Counting tiles','Ruler','Board eraser','Dry-erase pen','Graph paper'];
const stamps=['Received','Draft','Revised'];
const months='January February March April May June July August September October November December'.split(' ');
export const jobs=['Internal mail','Stamp a packet','Print handouts','Pack an order','Sort a folder','Sort the post'];
export function officeJob(number,serial){
 const n=serial+number,action=actions[number],to=onward[(serial*5+number+2)%onward.length];
 const source=onward[(serial*5+number)%onward.length],copies=2+n%7,stamp=stamps[n%3],i=1+n%10;
 const list=[0,3,5].map(k=>staples[(n+k)%staples.length]);
 const base={action,to,from:source,label:'Staff request • '+(serial+1)};
 switch(action){
  case 'deliver':return {...base,item:'sealed letter',ask:'Could you take this straight to '+to+'? There’s a signed form inside and I promised to get it across before lunch.',reply:'Thanks for bringing the original. I’ll file it with the signed paperwork.'};
  case 'stamp':return {...base,item:'review copy',stamp,ask:'I’m sending this across to '+to+'. Stamp it “'+stamp+'” at your desk so the right copy goes in the file.',reply:'That’s the mark I needed. I can tell the copies apart now.'};
  case 'copy':return {...base,item:'meeting handouts',copies,ask:to+' needs '+copies+' handouts for the meeting. Could you print exactly that many at your desk and drop them off?',reply:'That’s the whole table covered. I owe you a coffee.'};
  case 'pack':return {...base,from:'Shop',item:'supply order',list,ask:'Here’s the list '+to+' left at Supplies. Pull the three items from the shelf and take the box over.',reply:'All three things I asked for. That saves me a trip. Thanks!'};
  case 'order':return {...base,item:'monthly statements',months:serial%2?[i+1,i+2,i]:[i+2,i,i+1],ask:'Could you put these three statements in order at your desk? Start with the oldest month and give the folder to '+to+'.',reply:'That’s much easier to read. Now I can follow the changes from month to month.'};
  case 'sort':return {...base,from:'Pim',to:'Desk',item:'incoming post',ask:'I need a hand with the post. Carry these to your desk and put each one in the tray marked with its destination.',reply:'All three pieces of mail are ready for collection. Pim sent a thank-you note.'};
 }
}
export function description(s){
 const a=s.errand;
 if(!a)return;
 return a.story?errands.find(x=>x.before===a.story):officeJob(a.job,a.serial);
}
export function newJob(index,story=false,serial=0){
 return {story:story?index:0,job:story?0:index,serial,stage:'pickup',picked:[],count:1};
}
export function validJob(a){
 if(a==null)return true;
 if(typeof a!=='object'||!Number.isSafeInteger(a.serial)||a.serial<0||!Number.isInteger(a.job)||!actions[a.job]||
    !Number.isInteger(a.story)||!['pickup','desk','drop'].includes(a.stage)||!Array.isArray(a.picked)||
    a.picked.length>3||!a.picked.every(v=>Number.isInteger(v)&&v>=0&&v<6)||new Set(a.picked).size!==a.picked.length||
    !Number.isInteger(a.count)||a.count<1||a.count>9)return false;
 const task=description({errand:a});
 if(!task||a.stage==='desk'&&['deliver','pack'].includes(task.action)||a.stage==='drop'&&task.to==='Desk')return false;
 if(task.action==='copy'&&a.stage==='drop'&&a.count!==task.copies)return false;
 const check={...a,picked:[]};
 return a.picked.every(i=>choosePiece(check,task,i));
}
export function activeErrand(s,file){
 const a=s.errand;
 if(!a||file?.id===-1||a.story&&(file?.kind!=='main'||file.index!==a.story))return;
 const task=description(s),{stage}=a;
 const target=stage==='pickup'?task.from:stage==='desk'?'Desk':task.to;
 const title=stage==='drop'?'Give the '+task.item+' to '+task.to:
   stage==='pickup'?(task.action==='pack'?'Pack the ':'Pick up the ')+task.item:
   ({stamp:'Stamp the '+task.item,order:'Sort the pages by month',sort:'Sort the mail',copy:'Print '+task.copies+' copies for '+task.to})[task.action];
 return {...task,target,title,stage,carry:stage==='pickup'?'':task.action==='pack'?'parcel':'carry',reward:task.action==='deliver'?10:20}
}
export function pickUp(a,task){
 if(a.stage!=='pickup')return false;
 if(task.action==='pack'&&a.picked.length!==3)return false;
 a.picked=[];a.stage=['deliver','pack'].includes(task.action)?'drop':'desk';return true;
}
export function stampOrPrint(a,task,value){
 if(a.stage!=='desk')return false;
 const ok=task.action==='copy'?a.count===task.copies:task.action==='stamp'&&value===task.stamp;
 if(ok)a.stage='drop';return ok
}
export function filePages(a,task){
 if(a.stage!=='desk'||task.action!=='order'||a.picked.length!==3||!validJob(a))return false;
 a.stage='drop';a.picked=[];return true;
}
export function finishJob(s,file){
 if(!validJob(s.errand))return false;
 const task=activeErrand(s,file);
 if(!task||!(task.stage==='drop'||task.stage==='desk'&&task.action==='sort'&&s.errand.picked.length===3))return false;
 s.points+=task.reward;s.jobsDone=(s.jobsDone||0)+1;
 s.history.unshift({name:task.item+' • '+task.to,amount:task.reward,shift:s.shift});
 s.history.length=Math.min(50,s.history.length);delete s.errand;
 return true
}
const trays=[['Payment receipt','Claims','Arun'],['Signed contract','Records','Lek'],['New hire list','Enrollment','Nida']];
export function supplyList(a,task){
 const all=task.list.concat(staples.filter(v=>!task.list.includes(v)).slice(0,3));
 const shift=(a.story||a.serial)%6;
 return [4,0,5,2,1,3].map((_,i)=>all[[4,0,5,2,1,3][(shift+i)%6]]);
}
export function choosePiece(a,task,i){
 const place=a.picked.length;
 if(!Number.isInteger(i)||place>=3||i<0||i>5)return false;
 if(task.action==='pack'&&a.stage==='pickup'){
  const label=supplyList(a,task)[i];if(!task.list.includes(label))return false;
  if(a.picked.includes(i)){a.picked.splice(a.picked.indexOf(i),1);return true}
 }else if(task.action==='order'&&a.stage==='desk'){
  if(task.months[i]!==Math.min(...task.months)+place)return false;
 }else if(task.action==='sort'&&a.stage==='desk'){
  if((place+a.serial)%3!==i)return false
 }else return false;
 a.picked.push(i);return true
}
export function materials(s,task,btn){
 const a=s.errand,n=a.picked.length;
 if(task.action==='pack'){
  return '<div class="pick-list">Requested by '+task.to+'<strong>'+task.list.join(' · ')+'</strong></div><div class="pieces">'+supplyList(a,task).map((label,i)=>btn('piece:'+i,'<i class="supply s'+staples.indexOf(label)+'"></i>'+label,(a.picked.includes(i)?'packed ':'')+'piece')).join('')+'</div><div class="job-caption">In the box · '+n+' / 3</div>'
 }
 if(task.action==='copy'){
  return '<div class="printout"><i></i><i></i><i></i><b>Meeting handouts</b><br>'+task.to+' requested '+task.copies+' copies</div><div class="counter">'+btn('copies:-1','−','light','Remove one')+'<strong>'+a.count+'</strong>'+btn('copies:1','+','light','Add one')+'</div>'+btn('print','Print '+a.count+(a.count===1?' copy':' copies'),'primary')
 }
 if(task.action==='stamp'){
  return '<div class="printout"><i></i><i></i><b>'+task.label+'</b><br>Requested stamp &nbsp; <b>'+task.stamp+'</b></div><div class="stamp-set">'+stamps.map(k=>btn('stamp:'+k,k,'stamp-'+k)).join('')+'</div>'
 }
 if(task.action==='order'){
  return '<div class="pick-list"><strong>Oldest to newest</strong>Tap each page to put it in the folder.</div><div class="pieces">'+task.months.map((m,i)=>btn('piece:'+i,'<i>'+String(m).padStart(2,'0')+'</i>'+months[m-1],a.picked.includes(i)?'packed dated':'dated')).join('')+'</div><div class="job-caption">Filed · '+(n?a.picked.map(i=>months[task.months[i]-1]).join(' → '):'No pages yet')+'</div>'
 }
 if(task.action==='sort'){
  if(n===3)return '<div class="good">Mail sorted and ready for collection.</div>';
  const [item,unit,to]=trays[(n+a.serial)%3];
  return '<div class="job-caption">Letter '+(n+1)+' / 3 · Choose its tray</div>'+envelope({item,label:unit,to})+'<div class="pieces">'+[1,2,0].map(i=>btn('piece:'+i,trays[i][1],'tray')).join('')+'</div>'
 }
 return ''
}
export function envelope(task){
 return '<div class="mail-art '+(task.action==='pack'?'parcel':'')+'"><div class="postal-mark">AW</div><small>'+task.label+'</small><strong>To '+(task.to==='Desk'?'McGoofy':task.to)+'</strong><span>'+task.item+'</span></div>'
}
