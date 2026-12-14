import {makeWorld} from './world.js?v=desk2';
import {makeShift} from './shift.js';
import {visual,wireVisual} from './visuals.js';
import {makeAudio} from './audio.js';
import {makeTools} from './tools.js';
import {glossary} from './glossary.js';
import {ranks,chapters,course,rank,level,fresh,fileData,advance,ensure,current,elapse,retry,valid} from './career.js?v=desk2';

const $=id=>document.getElementById(id);
const escape=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const paths={
 desk:'M2 12h20v3H2zM4 15v7m16-7v7M6 2h12v7H6zM12 9v3',
 go:'M4 12h16m-7-7 7 7-7 7',close:'M6 6l12 12M6 18 18 6',
 calc:'M5 2h14v20H5zM8 6h8M9 11h.2M15 11h.2M9 15h.2M15 15h.2M9 19h.2M15 19h.2',
 notes:'M5 3h15v18H5zM3 7h4M3 12h4M3 17h4M11 8h5M11 12h5',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
 bag:'M3 8h18l1 13H2zM8 10V6a4 4 0 0 1 8 0v4',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 files:'M2 19V5h8l2 3h10v11zM6 12h12M6 15h8',menu:'M4 6h16M4 12h16M4 18h16',
 cam:'M12 2v5M12 17v5M2 12h5M17 12h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-7h8v7',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
 tick:'M4 12l5 5L20 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 pen:'M4 16 17 3l4 4-13 13-5 1zM15 5l4 4',person:'M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0M3 21a9 7 0 0 1 18 0'
};
const ico=x=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[x]+'"/></svg>';
const btn=(id,txt,cls='',label='')=>'<button type="button" data-act="'+id+'" class="'+cls+'" '+(label?'aria-label="'+label+'" title="'+label+'"':'')+'>'+txt+'</button>';
const tile=(id,title,desc,icon='go')=>btn(id,ico(icon)+'<div><strong>'+escape(title)+'</strong><small>'+escape(desc)+'</small></div>','tile');
const row=(...a)=>'<div class="row">'+a.join('')+'</div>';
const track=p=>'<div class="track"><i style="width:'+Math.min(100,p)+'%"></i></div>';
const money=n=>'<span class="money">'+n.toLocaleString('en-US')+'</span>';
const pad=n=>String(n).padStart(2,'0'), clock=t=>pad(Math.floor(Math.ceil(t)/60))+':'+pad(Math.ceil(t)%60);
const roles={Mali:'Training',Pim:'Reception',Arun:'Claims',Nida:'Enrollment',Dao:'Benefits',Lek:'Records',Jin:'Actuarial',Kwan:'Broker relations',Somchai:'Management',Desk:'My workspace',Beam:'Assistant',Shop:'Office supplies'};
const key='underwritten.career.v1';
const audio=makeAudio();
let saveTimer,notifyTimer,cached,storageFailed=false;
function read(){
 for(const suffix of ['','.bak']){
  try{const v=JSON.parse(localStorage.getItem(key+suffix));if(valid(v))return v}catch{}
 }
}
const state=read()||fresh(),s=state;
let returning=s.files.length>0,inGame=false,panel='',nearby='',review=null,helpReturn=null,startedAt=0,prevRush=false,closeAction=null,dirtyTimer=0,lastTicker=0;
ensure(s);
function sound(e){if(!s.mute||e==='off')audio(e)}
function hint(msg){$('toast').textContent=msg;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('toast').textContent='',3500)}
function persist(){
 clearTimeout(saveTimer);if(!returning&&!inGame)return false;
 try{
   const value=JSON.stringify(s);
   if(value===cached)return true;
   localStorage.setItem(key,value);cached=value;returning=true;
   try{localStorage.setItem(key+'.bak',value)}catch{}
   storageFailed=false;return true;
 }catch{if(!storageFailed)hint('Device storage unavailable. Export your save from Menu.');storageFailed=true;return false}
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,200)}
addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
document.addEventListener('pointerdown',()=>sound('start'),{passive:true});
const tools=makeTools({state,save,sound});
const world=makeWorld({state,visit,near:k=>{nearby=k;interact()},hint,tick,canWalk:()=>inGame&&!panel&&!tools.isOpen(),sound,onDesk:(...args)=>shift.signal(...args)});
const dossier=()=>review||current(s);
const assignment=()=>fileData(dossier());
function stepFor(f,part=f.part){
 const q=fileData(f).steps[part];
 // Beam can prepare a complete routine calculation once trained. The player
 // still checks the result, handles the other step, and owns every decision.
 if(s.trained&&f.kind==='additional'&&!f.hard&&!q.options&&!q.helper){
   const seconds=part===0?30:55;
   return {...q,helper:{label:'Prepare the calculation',seconds,work:q.why,result:'Check my figure • '+q.answer.toLocaleString('en-US')+' '+q.unit}};
 }
 return q
}
const question=()=>stepFor(dossier());
const getRank=()=>ranks[rank(s)]+(s.i>=150?' • Lv '+level(s):'');
const target=()=>shift.job()?.target||question().who;
const dest=n=>n==='Shop'?'Supplies':n==='Desk'?'My desk':n;
const go=(n=target())=>{leave();world.walk(n)};
const bar=(str,x='files')=>'<div class="small">'+ico(x)+str+'</div>';
const helpButtons=()=>btn('calc',ico('calc')+'Calc')+btn('notes',ico('notes')+'Notes')+btn('terms',ico('book')+'Terms')+btn('files',ico('files')+'Inbox');
let seated=false;
function sit(type,back){
 panel=type;closeAction=back;seated=true;
 $('hud').hidden=$('modal').hidden=$('pins').hidden=true;
 $('modal').innerHTML='';$('deskView').hidden=false;
 world.view(type);persist();
}
const shift=makeShift({s,world,dossier,btn,ico,row,money,roles,dest,show,sit,leave,go,hint,sound,persist,
 openTool:name=>tools.open(name),files:inbox,atDesk:()=>seated,
 work:f=>{if(f){review=null;s.active=f.id;persist()}return question()}
});
const desk=shift.desk;
function show(type,title,body,opts={}){
 if(type==='errand'||type==='receipt'||type==='visit'){clearTimeout(notifyTimer);$('toast').textContent=''}
 seated=!!opts.seated||(seated&&!opts.talk&&!['fired','import','restart'].includes(type));
 panel=type;closeAction=opts.back||(seated?desk:null);
 $('deskView').hidden=true;
 $('modal').className=opts.talk||seated&&!opts.wide?'talk':'';
 $('modal').innerHTML='<div class="panel '+(opts.wide?'wide':'')+'" role="dialog" aria-label="'+escape(title)+'"><div class="bar">'+bar(escape(title),opts.icon||'files')+(opts.block?'':btn('close',ico('close'),'slim','Close'))+'</div><div class="body stack">'+body+'</div>'+(opts.foot?'<div class="foot">'+opts.foot+'</div>':'')+'</div>';
 $('modal').hidden=false;$('hud').hidden=true;$('pins').hidden=true;
 if(inGame)world.view(seated?'work':opts.talk?'dialog':'pause',seated?'':opts.talk||'');
}
function leave(){
 tools.close();panel='';seated=false;$('deskView').hidden=true;closeAction=null;$('modal').hidden=true;$('modal').innerHTML='';
 $('cover').hidden=inGame;$('hud').hidden=$('pins').hidden=!inGame;
 world.view(inGame?'play':'title');if(inGame)hud()
}
function title(){
 inGame=false;review=null;leave();
 $('startup').innerHTML=btn('start',(returning?'Continue • '+(s.i>=150?'Level '+level(s):'Shift '+s.shift):'Start your career')+ico('go'),'sun')+
 '<div class="row">'+btn('study',ico('book')+(returning?'Career options':'Study mode'))+btn('load',ico('save')+'Import')+'</div>';
}
function start(mode){
 if(mode)s.mode=mode;
 inGame=true;returning=true;document.body.classList.toggle('reduce',!!s.reduced);
 sound('start');leave();persist();if(s.fired)return fired();
 if(!s.flags?.intro){
  s.flags={...s.flags,intro:true};save();
  hint('Tap Mali or your assignment to walk over.');
 }else hint('Welcome back, McGoofy.');
}
function interact(){
 const j=shift.job();
 if(j&&nearby===j.target){
  $('interact').innerHTML=btn('walk:'+nearby,(j.stage==='pickup'?(j.action==='pack'?'Pack order':'Collect mail'):j.stage==='desk'?'Sit and work':'Hand to '+j.to)+ico('go'),'dark');
  return;
 }
 $('interact').innerHTML=nearby?btn('walk:'+nearby,(nearby==='Shop'?'Browse supplies':nearby==='Desk'?'Sit at desk':'Talk to '+nearby)+' '+ico('go'),'dark'):''
}
function hud(){
 const f=dossier(),d=assignment(),q=question(),n=target();
 const j=shift.job();
 world.setTarget(n);world.carry(j?.carry||'');
 $('identity').innerHTML='<div class="idmark">M</div><div>McGoofy<small>'+getRank()+'</small></div>'+money(s.points);
 $('right').innerHTML=[['files','files','Inbox'],['camera','cam','Reset camera'],['menu','menu','Save and settings']].map(([a,i,label])=>btn(a,ico(i),'round',label)).join('');
 $('mission').innerHTML=btn('walk:'+n,'<div><small>'+(review?'Practice':d.type+' '+d.num)+' &nbsp; / &nbsp; '+(d.steps.length>1?(f.part+1)+' of '+d.steps.length:'Meet '+n)+'</small><strong>'+escape(d.steps.length>1?n+' • '+q.title:d.title)+'</strong></div><b>'+ico('go')+'</b>','box','Go to '+n);
 if(j)$('mission').innerHTML=btn('walk:'+n,'<div><small>'+dest(n)+' • '+(n==='Desk'?'Workspace':roles[n])+'</small><strong>'+j.title+'</strong></div><b>'+ico('go')+'</b>','box','Go to '+dest(n));
 $('dock').innerHTML=[['map','map','Team'],['walk:Desk','desk','Desk'],['binder','book','Course'],['notes','notes','Notes'],['calc','calc','Calc'],['walk:Shop','bag','Shop']].map(([a,i,x])=>btn(a,ico(i)+x)).join('');
 refreshClocks();interact()
}
function timer(f){
 return f.total?'<span data-clock="'+f.id+'" class="clock '+(f.left<45?'late':'')+'">'+(f.late?'Late':clock(f.left))+'</span>':''
}
function refreshClocks(){
 const running=s.jobs.find(j=>j.left>0)||s.jobs[0];
 $('deadlines').innerHTML=s.files.filter(f=>f.total).map(f=>btn('open:'+f.id,'#'+f.id+timer(f),f.id===s.active?'sun':'')).join('')+
 (s.marks.length?btn('files',s.marks.length+' / 3 marks','late'):'')+
 (running?btn('beam','Beam • <span data-job="'+running.id+'">'+(running.left?clock(running.left):'Ready')+'</span>','dark'):'');
}
function tick(dt){
 if(!inGame||s.fired||document.hidden)return;
 const learning=review||current(s).kind==='main'&&course[current(s).index].type==='Lesson';
 if(!panel||panel==='task'||panel==='assistant'||panel==='inbox'){
   const live=!learning&&s.files.some(f=>f.total&&!f.late),rush=live&&s.files.some(f=>f.left&&f.left<=40);
   if(rush!==prevRush){sound(rush?'rush':'calm');world.panic(rush);prevRush=rush}
   let events=learning?[]:elapse(s,dt);
   if(events.length){
     sound('bell');persist();if(s.fired)return fired();
     hint(events.join('  •  '));refreshClocks();if(panel==='inbox')inbox();if(panel==='assistant')beam();
     if(panel==='task'){
       const others=s.files.filter(x=>x.id!==s.active&&x.total);
       if(others.length){
         const bar=document.querySelector('.panel .bar');
         if(!document.querySelector('.panel .others'))bar.insertAdjacentHTML('afterend','<div class="row others"></div>');
         document.querySelector('.panel .others').innerHTML=others.map(x=>btn('open:'+x.id,'#'+x.id+timer(x),'slim')).join('');
       }
     }
   }
   if(!learning&&(live||s.jobs.length)){
    lastTicker+=dt;
    if(lastTicker>.28){
     lastTicker=0;
     for(let el of document.querySelectorAll('[data-clock]')){
       let f=s.files.find(v=>v.id===Number(el.dataset.clock));
       if(f){el.textContent=f.late?'Late':clock(f.left);el.classList.toggle('late',f.left<45)}
     }
     for(let el of document.querySelectorAll('[data-job]')){
       let j=s.jobs.find(v=>v.id===Number(el.dataset.job));if(j)el.textContent=j.left?clock(j.left):'Ready';
     }
    }
   }
   dirtyTimer+=dt;if(dirtyTimer>4){dirtyTimer=0;persist()}
 }
}
function visit(n){
 const j=shift.job();
 if(j&&j.target===n)return shift.visitJob();
 if(j&&j.carry&&!['Shop','Desk','Beam'].includes(n)){
  const msg=j.stage==='desk'?'You’ll want your desk first. '+j.ask:'That’s addressed to '+j.to+'. You’ll find '+j.to+' in '+roles[j.to]+'.';
  return show('visit',roles[n],'<h2>'+n+'</h2><p>'+msg+'</p>'+btn('next',j.title+ico('go'),'primary'),{talk:n});
 }
 if(n===target())return task();
 if(n==='Shop')return shop();
 if(n==='Beam')return beam();
 if(n==='Desk')return desk();
 let other=s.files.find(f=>fileData(f).steps[f.part].who===n);
 let words={
  Mali:'Here’s my favorite question. What does each number count? Label the people, months and money before you touch the calculator.',
  Pim:'I flag deadlines in the inbox. If a file is missing a month, ask for the exact month. A blank cell is not a zero.',
  Nida:'The roster on the cover is only a snapshot. Come find me if the enrollment totals don’t add up.',
  Arun:'Claim numbers can repeat. Check the transaction and any reversals before you drop a row.',
  Dao:'Pick one example visit and follow it through both benefit schedules. A lower premium can hide a larger share of the bill.',
  Lek:'I keep the signed version. Check the dates of service and payment separately, then the filing deadline.',
  Jin:'If I gave you two groups with the same average cost, would they need the same price above a threshold? Think about their worst years.',
  Kwan:'When you send me a recommendation, include the decision, the reason and what you need from the client.',
  Somchai:'Asking for a review is a good decision when your authority ends. I’d rather hear about a difficult exception early.'
 };
 show('visit',roles[n],'<h2>'+n+'</h2><p>'+words[n]+'</p>'+(other?btn('open:'+other.id,'Work on '+escape(fileData(other).title),'primary'):btn('next','Find '+target()+ico('go'),'primary')),{talk:n});
}
function team(){
 show('team','Office directory','<h2>Who do you need?</h2><p class="faint">Pick a destination to walk there. Drag the view to look around. Tap the floor to walk, or use WASD and the arrow keys. Space interacts nearby.</p><div class="grid">'+Object.keys(roles).map(n=>tile('walk:'+n,dest(n),roles[n],target()===n?'star':n==='Shop'?'bag':n==='Desk'?'pen':'person')).join('')+'</div>',{icon:'map',wide:true})
}
function inbox(){
 show('inbox','Shift '+s.shift+' • '+(s.mode==='study'?'Study':'Career'),'<div class="row between"><h2>In tray</h2>'+money(s.points)+'</div><p class="faint">'+(s.mode==='study'?'Take your time. Study mode has no deadlines.':s.marks.length+' of 3 marks in five shifts. '+(s.marks.length?'Next mark expires at shift '+(s.marks[0]+5)+'.':'Deadlines begin on practiced work.'))+'</p>'+
 shift.button()+(review?btn('exitReview','Leave practice','dark'):'')+
 s.files.map(f=>{let d=fileData(f);return btn('open:'+f.id,'<span class="no">'+f.id+'</span><div class="grow"><strong>'+escape(d.title)+'</strong><small>'+d.type+' • '+d.steps[f.part].who+' • Step '+(f.part+1)+'/'+d.steps.length+'</small></div>'+timer(f),'tile')}).join('')+
 (s.assistant?btn('beam','Beam’s work tray • '+s.jobs.length,'light'):'')+
 '<details><summary>Recently completed</summary>'+s.history.map(h=>'<p class="row between">'+escape(h.name)+' <b>+'+Number(h.amount)+'</b></p>').join('')+'</details>',{icon:'files'})
}
function worksheet(f,q){
 if(!q.helper||!s.assistant||review)return '';
 const j=s.jobs.find(j=>j.id===f.id);
 if(!j)return btn('delegate',ico('person')+'Ask Beam • '+escape(q.helper.label),'light');
 if(j.part!==f.part)return '<p class="faint">Beam has already worked on this file.</p>';
 return j.left?btn('beam','Beam is working • <span data-job="'+j.id+'">'+clock(j.left)+'</span>','light'):'<div class="good"><b>Beam’s worksheet</b><br>'+escape(q.helper.work)+'<br>'+escape(q.helper.result)+'</div>'
}
function task(){
 if(shift.job())return go();
 clearTimeout(notifyTimer);$('toast').textContent='';
 const f=dossier(),d=assignment(),q=question();
 f.briefed=f.part;save();
 const num=d.type==='Lesson'?d.num:0,art=visual(num);
 const scene=art?'<div id="questVisual">'+art+'</div>':'<div class="doc">'+escape(q.scene)+'</div>';
 const sub=d.type+' '+d.num+(d.steps.length>1?' / '+(f.part+1)+' of '+d.steps.length:'');
 const choices=q.options?'<div class="choices">'+q.options.map((opt,j)=>btn('ans:'+j,'<span class="letter">'+String.fromCharCode(65+j)+'</span>'+escape(opt))).join('')+'</div>':
 '<form class="answer" id="math"><input id="number" inputmode="decimal" autocomplete="off" placeholder="Your answer" aria-label="Your answer" value="'+escape(f.draft)+'" required><b>'+escape(q.unit)+'</b><button type="submit" class="primary">Submit</button></form>';
 const helper=worksheet(f,q)+(d.type==='Lesson'?btn('lab',ico('pen')+'Try a hands-on example','light'):'');
 const location=seated?'At my desk • '+q.who+'’s file':q.who+' • '+roles[q.who];
 show('task',location,'<div class="row between"><div class="small note">'+(review?'Practice • ':'')+sub+'</div>'+timer(f)+btn('jump','See question ↓','jump')+'</div><h2>'+escape(q.title)+'</h2><p class="brief">'+escape(q.teach)+'</p>'+scene+
 '<div class="response"><div class="small note">Your answer</div><h3 class="question">'+escape(q.q)+'</h3>'+choices+'</div><div id="result" class="stack" hidden></div>'+
 row(btn('hint','Need a hint?','light slim'),seated?btn('desk','Back to desk','slim'):btn('walk:Desk',ico('desk')+'Work at desk','slim'))+'<div class="faint" id="clue" '+(f.hinted?'':'hidden')+'>'+escape(q.hint)+'</div>'+helper,
 {seated,talk:seated?'':q.who,icon:'person',foot:helpButtons()});
 if(art)wireVisual($('questVisual'),num);
 const body=document.querySelector('.panel .body');
 body.querySelector('.jump').hidden=body.scrollHeight<=body.clientHeight+10;
 if(f.total){
  const rivals=s.files.filter(x=>x.id!==f.id&&x.total);
  if(rivals.length)document.querySelector('.panel .bar').insertAdjacentHTML('afterend','<div class="row others">'+rivals.map(x=>btn('open:'+x.id,'#'+x.id+timer(x),'slim')).join('')+'</div>');
 }
 const input=$('number');
 if(input){input.oninput=()=>{f.draft=input.value.slice(0,64);save()};$('math').onsubmit=e=>{e.preventDefault();answer(input.value)}}
 sound('paper');
}
function answer(value){
 if(panel!=='task')return;
 const f=dossier(),d=assignment(),q=question(),v=String(value).replace(/[,\s฿%]/g,'');
 if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(v))return hint('Enter a number. Use a decimal point if needed.');
 if(Math.abs(Number(v)-q.answer)>.00001){
   f.attempts++;f.hinted=true;
   if(!review&&d.c!==undefined)s.errors[d.c]=(Number(s.errors[d.c])||0)+1;
   sound('error');save();$('clue').hidden=true;
   const r=$('result');r.hidden=false;
   r.innerHTML='<div class="alert"><b>Let’s check that.</b> '+escape(q.hint)+(f.attempts>1?'<br><br>'+escape(q.why):'')+'</div>';
   r.scrollIntoView({block:'nearest'});$('number')?.select();return
 }
 const outcome=review?{amount:0,partial:f.part+1<d.steps.length}:advance(s,f);
 let reviewed=!!review;
 if(!reviewed&&f.kind==='main'&&!outcome.partial)shift.assign(s.i);
 if(review){if(outcome.partial)review.part++;else review=null}
 const correct=q.options?q.options[q.answer]:q.answer.toLocaleString('en-US')+' '+q.unit;
 const welcome=!reviewed&&f.kind==='main'&&s.i===1&&!s.owned.includes('plant');
 if(welcome){s.owned.push('plant');s.equipped.push('plant')}
 if(welcome||outcome.promotion){world.updateOffice();s.deskLayout=world.desk.layout()}
 sound(outcome.promotion||outcome.upgrade?'level':'ok');world.cheer();persist();
 const milestone=outcome.promotion||outcome.upgrade;
 const top=milestone?getRank():outcome.partial?'Step complete':reviewed?'Practice complete':d.type==='Field case'?'Chapter stamped!':'Nicely done!';
 const desc=outcome.promotion?[null,'Your first timed files arrive after training. Watch your inbox.','You can now hire Beam from Supplies.','You’ve joined the Benefits team.','Your gold desk plaque is here.','Beam can queue a second file.','Your career continues forever. Four client files earn a level. Watch for overlapping deadlines and increasingly complex work.'][rank(s)]:outcome.upgrade?'Expect more clients and tighter deadlines.':'';
 const next=target(),lead=reviewed?'':shift.lead(q);
 show('feedback',milestone?'Promotion day':'File review','<div class="row between"><h2>'+escape(top)+'</h2>'+(outcome.amount?money(outcome.amount):ico('tick'))+'</div><div class="good"><b>'+escape(correct)+'</b></div><p>'+escape(q.why)+'</p>'+(desc?'<p class="alert">'+desc+'</p>':'')+(outcome.bonus?'<div class="note">Includes 20 points for meeting the deadline</div>':'')+(lead||'<div class="note">Next • '+escape(question().title)+'</div>'+row(btn('next','Go to '+next+' '+ico('go'),'primary grow'),btn('close',seated?'Desk':'Office','light')))+(welcome?'<p class="note">Mali left a welcome plant on your desk. Try Desk → Arrange to move it.</p>':''),
 {seated,talk:seated?'':q.who,icon:'tick',foot:btn('notes',ico('notes')+'Notes')+btn('files',ico('files')+'In tray')+btn('binder',ico('book')+'Course')});
}
function delegate(){
 const f=current(s),q=question();
 if(!s.assistant||review||!q.helper||s.jobs.some(j=>j.id===f.id))return;
 if(s.jobs.filter(j=>j.left>0).length>=(rank(s)>=5?2:1))return hint('Beam’s queue is full.');
 s.jobs.push({id:f.id,part:f.part,left:Math.ceil(q.helper.seconds*(s.trained?.75:1))});
 sound('bell');persist();task();hint('Beam has the worksheet. You can work on another file.');
}
function beam(){
 const work=s.jobs.map(j=>{
  let f=s.files.find(x=>x.id===j.id);if(!f)return '';
  let h=stepFor(f,j.part).helper;if(!h)return '';
  return '<div class="doc"><b>#'+j.id+' • '+escape(h.label)+'</b><br>'+(j.left?'<span data-job="'+j.id+'">'+clock(j.left)+'</span> of work remaining':escape(h.work)+'<br>'+escape(h.result))+'</div>'+btn('open:'+j.id,'Go to file','light')
 }).join('');
 show('assistant','Assistant • Beam','<h2>Work tray</h2>'+(s.assistant?'<p>Send me a worksheet from a case with the “Ask Beam” button. I’ll show my figures. You make the decision.</p>'+ (work||'<p class="doc">All clear. One assignment per file.</p>'):'<p>Hire Beam after the second promotion for help with routine calculations.</p>'+btn('walk:Shop','Visit Supplies','primary')),{icon:'person'})
}
function binder(){
 const done=course.slice(0,s.i),complete=done.filter(x=>x.type==='Lesson').length;
 show('binder','Training binder','<div class="row between"><h2>'+getRank()+'</h2>'+btn('terms','Glossary','light')+'</div>'+track(s.i/1.5)+
 '<p>'+complete+' / 120 lessons • '+done.filter(x=>x.type==='Field case').length+' / 24 stamps • '+rank(s)+' / 6 promotions</p>'+
 (s.i>=150?'<div class="good">'+s.finished+' client files closed • '+(4-s.finished%4)+' to next level</div>':'')+
 (review?btn('exitReview','Leave practice','dark'):'')+
 '<p class="faint">Revisit completed work for practice. Corrections are listed beside the chapter. Practice pays no points.</p>'+
 btn('lab',ico('pen')+'Practice at the whiteboard','light')+chapters.map((c,k)=>{
  let list=course.map((x,i)=>({x,i})).filter(t=>t.x.c===k);
  return '<details '+(list.some(t=>t.i===s.i)?'open':'')+'><summary>'+pad(k+1)+' &nbsp; '+c+' '+(list.at(-1).i<s.i?'✓':'')+(s.errors[k]?' • '+Number(s.errors[k])+' corrections':'')+'</summary><div class="choices">'+list.map(({x,i})=>i<=s.i?btn(i===s.i?'main':'review:'+i,(i===s.i?'Next • ':'✓ ')+escape(x.title)):('<p class="faint">'+escape(x.title)+'</p>')).join('')+'</div></details>'
 }).join(''),{icon:'book'})
}
function terms(){
 let from=panel,back=from==='task'?task:from==='binder'?binder:null;
 show('terms','Reference • Training contracts','<h2>Underwriting glossary</h2><input id="filter" type="search" placeholder="Search a term or definition" aria-label="Search glossary"><div class="stack" id="definitions"></div>',{back,icon:'book',foot:btn('close',back?'Back to work':'Back to office','light')});
 const normalize=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
 function filter(){
  const q=normalize($('filter').value);
  $('definitions').innerHTML=Object.entries(glossary).filter(([k,v])=>normalize(k+' '+v).includes(q)).sort(([a],[b])=>Number(normalize(b).startsWith(q))-Number(normalize(a).startsWith(q))).map(([k,v])=>'<div><strong>'+escape(k)+'</strong><p class="faint">'+escape(v)+'</p></div>').join('')||'<p>No match. Try a shorter phrase.</p>';
 }
 $('filter').oninput=filter;filter()
}
const stock=[
 ['plant','Potted plant',50],['mug','Ceramic mug',75],['train','Skytrain model',125],['lamp','Reading lamp',160],['fan','Desk fan',185],['rug','Woven rug',220],['chair','Executive chair',280],['art','Framed print',300],['monitor','Extra screen',350],['shelf','Bookshelf',425],['aquarium','Aquarium',550],['garden','Window garden',720]
];
function shop(){
 const nc=s.calc+1;
 let y=document.querySelector('#modal .body')?.scrollTop||0;
 show('shop','Office supplies','<div class="row between"><h2>Your workspace</h2>'+money(s.points)+'</div><h3>Equipment & team</h3><div class="grid">'+
 (nc<=3?tile('buy:calc',['','Tape calculator','Analyst calculator','Pricing workstation'][nc],['','250 • Memory & history','900 • Powers & date spans','1,600 • Compare projections'][nc],'calc'):'<div class="good">Pricing workstation ✓</div>')+
 (s.trained?'<div class="good">Trained assistant ✓</div>':tile('buy:assistant',s.assistant?'Train Beam':'Hire Beam',s.assistant?'1,200 • 25% quicker • Specialist':'600 • After promotion 2','person'))+'</div><h3>Desk collection</h3><p class="faint">Tap an owned item to display it or put it away. Sit at your desk and choose Arrange to move things around.</p><div class="grid">'+stock.map(([id,name,price])=>tile('buy:'+id,name,s.equipped.includes(id)?'On display • Store':s.owned.includes(id)?'Owned • Display':price+' points',s.equipped.includes(id)?'tick':'bag')).join('')+'</div>'+btn('walk:Desk','See my desk','primary'),{icon:'bag',wide:true});
 document.querySelector('#modal .body').scrollTop=y
}
function buy(id){
 let cost=0;
 if(id==='calc'){if(s.calc>=3)return;cost=[250,900,1600][s.calc]}
 else if(id==='assistant'){if(s.trained)return;if(rank(s)<(s.assistant?3:2))return hint('Earn the required promotion first.');cost=s.assistant?1200:600}
 else if(!s.owned.includes(id))cost=stock.find(x=>x[0]===id)[2];
 if(cost>s.points)return hint('Earn '+(cost-s.points)+' more points.');
 s.points-=cost;
 if(id==='calc')s.calc++;else if(id==='assistant'){if(s.assistant)s.trained=true;else s.assistant=true}
 else{if(cost)s.owned.push(id);if(s.equipped.includes(id))s.equipped=s.equipped.filter(x=>x!==id);else s.equipped.push(id)}
 world.updateOffice();s.deskLayout=world.desk.layout();persist();sound('coin');shop()
}
function fired(){
 tools.close();sound('fire');persist();review=null;
 show('fired','Performance review','<h2>Somchai needs your badge.</h2><p>Three deadlines slipped within five shifts. You’ve been dismissed.</p><div class="doc">Missed on shifts '+s.marks.join(', ')+'.\n\nMali saved your notebook, progress, points and purchases. She can arrange a second chance with fresh deadlines.</div>'+btn('retry','Retry this shift','sun')+btn('retryStudy','Continue without deadlines','light'),{block:true,icon:'clock'})
}
function menu(){
 show('menu','Underwritten • Paused','<div class="row between"><h2>'+getRank()+'</h2>'+money(s.points)+'</div><p>Shift '+s.shift+' • '+s.i+' / 150 activities • '+s.finished+' continuing files</p>'+
 '<div class="grid">'+tile('save','Save now','Autosaves on this device','save')+tile('export','Export career','Includes your notebook','files')+tile('load','Import career','Restore a backup','files')+tile('mode',s.mode==='career'?'Career mode':'Study mode',s.mode==='career'?'Switch to untimed study':'Enable future deadlines','clock')+tile('pace','Timer ×'+s.pace,'Applies to new files','clock')+tile('mute',s.mute?'Sound off':'Sound on','Music and effects','star')+tile('reduce',s.reduced?'Reduced motion':'Full motion','Camera transitions','cam')+tile('title','Title screen','Save and return','go')+'</div><p class="faint">Fictional international training contracts at AsianWide Insurance in Bangkok. Examples are for learning, not professional advice or Thai policy rules.</p>'+row(btn('close','Resume','primary grow'),btn('restart','New career','light')),{icon:'menu'})
}
function setMode(mode){
 s.mode=mode;
 if(mode==='study')for(let f of s.files){delete f.total;delete f.left;f.late=false}
 persist()
}
function download(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='Underwritten-shift-'+s.shift+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
let pending;
$('restore').onchange=async e=>{
 let f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>5e6)throw Error();
  let value=JSON.parse(await f.text());if(!valid(value))throw Error();
  pending=value;
  show('import','Restore backup','<h2>Resume shift '+value.shift+'?</h2><p>This replaces your current career on this device.</p>'+btn('apply','Restore backup','primary')+(returning?btn('export','Export current career first','light'):''))
 }catch{hint('Could not read this career backup. Your save is unchanged.')}
};
function replace(v){
 tools.close();review=null;Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,v);ensure(s);
 world.reset();pending=null;start();if(s.mute)audio('off')
}
const commands={
 jump:()=>document.querySelector('.response')?.scrollIntoView({block:'start',behavior:s.reduced?'auto':'smooth'}),
 ...shift.commands,supplies:shop,solve:task,
 lab:async()=>{
  const back=panel==='task'?task:binder;
  const c=assignment().c??9;
  const {lab}=await import('./lab.js');
  show('lab','Training • Whiteboard','<div id="whiteboard"></div>',{icon:'pen',back,foot:btn('close','Return to file','light')});
  lab($('whiteboard'),c);
 },
 start:()=>start(), study:()=>returning?show('options','Career options','<h2>'+getRank()+'</h2><p>Your notebook, points and progress stay with you in either mode. Study removes current deadlines. Career gives deadlines to new files.</p>'+btn('studyNow','Continue in Study mode','primary')+btn('careerNow','Continue in Career mode','light')+btn('restart','Start over…','light')):start('study'),
 studyNow:()=>{setMode('study');start()},careerNow:()=>{setMode('career');start()},
 walk:n=>go(n),next:()=>go(),away:leave,close:()=>{if(closeAction)closeAction();else leave()},
 calc:()=>tools.open('calc'),notes:()=>tools.open('notes'),camera:()=>world.recenter(),map:team,files:inbox,binder,terms,menu,beam,delegate,buy,
 hint:()=>{dossier().hinted=true;$('clue').hidden=false;$('clue').scrollIntoView({block:'nearest'});save()},
 ans:answer,
 open:id=>{if(s.errand&&!s.errand.story){hint('Deliver this job or return it to the board to resume files.');return shift.commands.requests()}if(!s.files.some(f=>f.id===Number(id)))return;s.active=Number(id);review=null;save();go()},
 main:()=>commands.open(s.files.find(f=>f.kind==='main').id),
 review:i=>{review={kind:'main',index:Number(i),part:0,id:-1,attempts:0};go()},
 exitReview:()=>{review=null;leave()},
 save:()=>hint(persist()?'Career saved on this device.':'Export your career to keep a backup.'),
 export:download,load:()=>$('restore').click(),apply:()=>{if(pending)replace(pending)},
 title:()=>{persist();sound('calm');title()},
 restart:()=>show('restart','New career','<h2>Start over at AsianWide?</h2><p>This resets your notebook, purchases and progress. Export a backup first to keep them.</p>'+btn('export','Export backup','light')+btn('erase','Start fresh','dark')),
 erase:()=>replace(fresh()),mode:()=>{setMode(s.mode==='career'?'study':'career');menu()},
 mute:()=>{s.mute=!s.mute;sound(s.mute?'off':'start');save();menu()},
 pace:()=>{s.pace=s.pace===1?1.5:s.pace===1.5?2:1;save();menu()},
 reduce:()=>{s.reduced=!s.reduced;document.body.classList.toggle('reduce',s.reduced);save();menu()},
 retry:()=>{retry(s);persist();leave()},retryStudy:()=>{retry(s);setMode('study');leave()}
};
document.addEventListener('click',e=>{
 let button=e.target.closest('button[data-act]');if(!button||tools.isOpen())return;
 const [act,arg]=button.dataset.act.split(':');
 sound('tap');button.blur();commands[act]?.(arg);
});
document.addEventListener('keydown',e=>{
 if(tools.isOpen()||s.fired||e.repeat||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){if(panel)commands.close();else if(inGame)menu();return}
 if(!inGame||e.target.matches('input,select,textarea'))return;
 if(e.key==='Backspace')e.preventDefault();
 if(panel==='edit'&&e.key.startsWith('Arrow')){e.preventDefault();commands.nudge(e.key.slice(5).toLowerCase());return}
 if(!panel||panel==='task'||panel==='desk'){if(e.code==='KeyC')tools.open('calc');if(e.code==='KeyN')tools.open('notes')}
 if(!panel){if(e.code==='KeyM')team();if(e.code==='KeyF')go()}
});
title();
