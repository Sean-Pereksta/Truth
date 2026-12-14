import {early} from './early.js?v=desk2';
import {late} from './late.js?v=desk2';
import {cases,boards,extra} from './cases.js?v=desk2';
import {expert} from './expert.js?v=desk2';
import {validJob} from './errands.js';
export const ranks=['Trainee','Junior underwriter','Underwriter','Benefits specialist','Senior underwriter','Team lead','Chief underwriter'];
export const chapters=['Where the money goes','Everyday math','What the plan pays','Counting people','The submission','Reliable data','Reading claims','Funding risk','Specific stop-loss','Aggregate loss','Contract periods','Contract complications','Medical gap','Benefit design','Unpaid claims','Forecasting','Pricing','Risk above the threshold','Renewals','Broker negotiation','Judgment and authority','Binding and amendments','Portfolio performance','Mentoring'];
const lessons=[...early,...late];
export const course=[];
for(let c=0;c<24;c++){
 for(let l=0;l<5;l++){
  const j=c*5+l;
  course.push({title:lessons[j].title,steps:[lessons[j]],type:'Lesson',num:j+1,c,reward:10})
 }
 course.push({...cases[c],type:'Field case',num:c+1,c,reward:50});
 if(c%4===3)course.push({...boards[c>>2],type:'Promotion',num:1+(c>>2),c,reward:100})
}
export function fresh(mode='career'){
 return {version:1,mode,seed:Math.floor(Math.random()*1000000),i:0,shift:1,points:0,marks:[],flags:{},tools:{},jobs:[],files:[],next:0,stream:0,arrival:0,finished:0,owned:[],equipped:[],calc:0,assistant:false,trained:false,mute:false,reduced:false,pace:1,errors:{},history:[],fired:false,started:true,active:0}
}
export const rank=s=>Math.min(6,Math.floor(s.i/25));
export const level=s=>1+Math.floor(s.finished/4);
export const count=s=>s.i<150?Math.min(3,1+Math.floor(rank(s)/2)):Math.min(6,2+Math.floor((level(s)+1)/3));
// Leave time to clear the active queue, including when a busy shift is retried.
function allowance(s,files){
 const steps=files.filter(f=>!f.late).reduce((n,f)=>n+fileData(f).steps.length-f.part,0);
 return Math.ceil(steps*Math.max(18,27-level(s)*.48)*s.pace);
}
export function fileData(f){
 if(f.kind==='main')return course[f.index];
 let task=f.hard?expert(f.seed,f.level):extra(f.seed,f.stage);
 return {...task,type:f.hard?'Complex file':'Client file',num:f.index+1,reward:f.hard?100:50};
}
export function addFile(s,main=false){
 const end=s.i>=150,n=main?s.i:s.stream++,r=rank(s),lv=level(s);
 const f={id:++s.next,kind:main?'main':'additional',index:n,stage:end?6:Math.max(1,r),level:lv,seed:s.seed+n*1019,hard:!main&&end&&n%5<Math.min(4,1+Math.floor(lv/3)),part:0,late:false,attempts:0};
 const data=fileData(f);
 if(data.type!=='Lesson'&&r&&s.mode==='career'){
   const time=end?Math.max(65,210*Math.pow(.92,lv-1))+(f.hard?70:0):main?Math.max(185,360-30*r)+(data.steps.length-2)*78:Math.max(140,330-34*r);
   f.left=f.total=Math.max(Math.ceil(time*s.pace),allowance(s,[...s.files,f]));
 }
 s.files.push(f);return f;
}
export function ensure(s){
 if(s.i<150&&!s.files.some(f=>f.kind==='main'))addFile(s,true);
 if(!s.files.length)addFile(s);
 if(!s.files.some(f=>f.id===s.active))s.active=s.files[0].id;
}
export function current(s){return s.files.find(f=>f.id===s.active)||s.files[0]}
export function advance(s,f){
 const data=fileData(f);
 if(f.part+1<data.steps.length){
   f.part++;f.attempts=0;delete f.draft;delete f.hinted;return {amount:0,partial:true};
 }
 const main=f.kind==='main',oldRank=rank(s),oldLv=level(s),bonus=!!f.total&&!f.late?20:0,amount=data.reward+bonus;
 s.points+=amount;
 s.history.unshift({name:data.title,amount,bonus,shift:s.shift,late:f.late,main});s.history.length=Math.min(s.history.length,50);
 s.files=s.files.filter(x=>x.id!==f.id);s.jobs=s.jobs.filter(x=>x.id!==f.id);
 if(main)s.i++;else if(s.i>=150)s.finished++;
 if(data.type!=='Lesson'||s.i%5===0)s.shift++;
 s.marks=s.marks.filter(x=>s.shift-x<5);
 ensure(s);
 const promotion=oldRank!==rank(s),upgrade=oldLv!==level(s);
 if(main){s.active=(s.files.find(x=>x.kind==='main')||s.files[0]).id;s.arrival=0}
 else s.active=s.files.slice().sort((a,b)=>(a.left||Infinity)-(b.left||Infinity))[0].id;
 return {amount,bonus,promotion,upgrade};
}
export function elapse(s,dt){
 let events=[];
 if(s.fired)return events;
 let job=s.jobs.find(j=>j.left>0);
 if(job){
  job.left=Math.max(0,job.left-dt);
  if(!job.left)events.push('Beam’s worksheet is ready.')
 }
 if(s.mode!=='career')return events;
 for(let f of s.files){
   if(!f.left||f.late)continue;
   f.left=Math.max(0,f.left-dt);
   if(!f.left){
     s.marks.push(s.shift);f.late=true;
     events.push(s.marks.length===2?'Final warning • One more mark could end your job.':'Deadline missed • One mark. Finish for base credit.');
     if(s.marks.length>=3){s.fired=true;return events}
   }
 }
 const main=s.files.find(f=>f.kind==='main');
 if((!main||fileData(main).type!=='Lesson')&&s.files.length<count(s)){
   s.arrival+=dt;
   if(s.arrival>=(s.i>=150?Math.max(8,34-level(s)*2):50)*s.pace){
     s.arrival=0;const n=addFile(s);events.push('New file • '+fileData(n).title)
   }
 }
 return events;
}
export function retry(s){
 s.marks=[];s.fired=false;s.arrival=0;
 let line=[];
 for(let f of s.files){
   f.late=false;line.push(f);
   if(f.total)f.left=Math.max(f.total,allowance(s,line));
 }
}
export function valid(s){
 const num=n=>Number.isSafeInteger(n)&&n>=0;
 if(!validJob(s?.errand)||s?.errand?.story&&s.errand.story!==s.i)return false;
 if(s?.jobsDone!==undefined&&!num(s.jobsDone))return false;
 if(!s||s.version!==1||!['study','career'].includes(s.mode)||![1,1.5,2].includes(s.pace)||!num(s.i)||s.i>150||![s.shift,s.finished,s.points,s.calc,s.seed,s.stream,s.next].every(num)||s.calc>3||![s.marks,s.jobs,s.owned,s.equipped,s.history,s.files].every(Array.isArray)||!s.errors||!s.tools||!s.files.length||s.files.length>6)return false;
 if(!s.marks.every(num)||s.jobs.some(j=>!j||!num(j.id)||!Number.isFinite(j.left))||s.history.some(x=>!x||!num(x.amount)||!num(x.shift)))return false;
 return s.files.every(f=>f&&num(f.id)&&num(f.index)&&num(f.part)&&num(f.stage)&&f.stage<=6&&num(f.seed)&&num(f.level)&&['main','additional'].includes(f.kind)&&(f.kind!=='main'||f.index===s.i&&s.i<150)&&fileData(f)?.steps?.[f.part]&&(!f.total||num(f.total)&&Number.isFinite(f.left)));
}
