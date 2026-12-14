import {errands,jobs,description,newJob,activeErrand,pickUp,choosePiece,filePages,stampOrPrint,finishJob,materials,envelope} from './errands.js';

export function makeShift({s,world,dossier,btn,ico,row,money,roles,dest,show,sit,leave,go,hint,sound,persist,openTool,files,work,atDesk}){
 const $=id=>document.getElementById(id);
 const job=()=>activeErrand(s,dossier());
 function assign(index){
  if(errands.some(e=>e.before===index))s.errand=newJob(index,true);
 }
 function lead(q){
  const j=job();
  if(!j)return '';
  const direct=!atDesk()&&j.stage==='pickup'&&j.from===q.who;
  return '<div class="letter-note"><b>'+(direct?'One more thing…':'A request from '+dest(j.from))+'</b><p>'+j.ask+'</p></div>'+
   row(direct?btn('pickup','Take the '+j.item+ico('go'),'primary grow'):btn('next','Go to '+dest(j.target)+ico('go'),'primary grow'),btn('close',atDesk()?'Desk':'Office','light'));
 }
 const button=()=>btn('requests',ico('files')+(s.errand?'Office job • '+description(s).item:'Office jobs • '+(s.jobsDone||0)+' done'),'light');
 function requests(){
  const j=description(s);
  show('requests','Office jobs','<div class="row between"><h2>Team requests</h2>'+money(s.points)+'</div>'+
   (j?'<p>'+j.ask+'</p>'+envelope(j)+btn('resumeJob',job()?.title||'Return to this job','primary')+
   (!s.errand.story?btn('dropJob','Return this job to the board','light'):'<p class="faint">Part of your training. Finish this request to open your next lesson.</p>'):
   '<p>Help a colleague between files. Choose a job to walk over and get started.</p><div class="grid">'+
   jobs.map((label,i)=>btn('takeJob:'+i,'<div><strong>'+label+'</strong><small>+'+(i?20:10)+' points</small></div>','tile')).join('')+'</div><p class="faint">'+(s.jobsDone||0)+' requests finished. '+(s.files.some(f=>f.total&&!f.late)?'File deadlines keep running on your rounds.':'')+'</p>'),
   {icon:'files',back:atDesk()?desk:null});
 }
 function afterMove(){
  sound('paper');persist();leave();
  const j=job();
  hint(j.title+' • '+(j.target==='Desk'?'My desk':roles[j.target])+'. Tap your assignment to walk there.');
 }
 function pickup(){
  const j=job();
  if(!j||!pickUp(s.errand,j))return hint('Pack all three items on the list first.');
  afterMove();
 }
 function visitJob(){
  const j=job();if(!j)return;
  const pick=j.stage==='pickup',at=j.stage==='desk',pack=pick&&j.action==='pack';
  const text=pick||at?j.ask:({deliver:'Is that the envelope I’ve been waiting for?',pack:'You made it! Let’s see what’s in the box.',copy:'Are those the '+j.copies+' copies for our meeting?',stamp:'Thanks for coming over. Can I see the stamped copy?',order:'Got those pages in date order for me?'})[j.action];
  const main=at||pack?materials(s,j,btn):envelope(j);
  show('errand',at?'McGoofy • My desk':j.target==='Shop'?'Supplies • Pick list':dest(j.target)+' • '+roles[j.target],
    '<div class="small note">'+(s.errand.story?'Training':'Office job')+' • +'+j.reward+' points</div><h2>'+j.title+'</h2><p>'+text+'</p>'+main+
   (pick?btn('pickup',pack?'Close the box':'Take the '+j.item,'primary'):at?'':btn('deliver','Hand to '+j.to+ico('go'),'primary'))+
    (j.from==='Shop'&&pick?btn('supplies','Shop for my desk','light'):''),
    {seated:at,talk:at||j.target==='Shop'?'':j.target,back:at?desk:null,icon:at?'pen':'files'});
 }
 function complete(){
  const j=job();if(!j||!finishJob(s,dossier()))return;
  sound('coin');world.carry('');persist();
  const at=j.target==='Desk',n=job()?.target||work().who;
  show('receipt',at?'Mail ready':j.target+' • '+roles[j.target],
   '<div class="row between"><h2>'+(at?'Sorted!':'Delivered!')+'</h2>'+money(j.reward)+'</div><p>'+j.reply+'</p>'+
   '<div class="note">Next • '+(job()?.title||work().title)+'</div>'+btn('next',n===j.target?'Continue with '+n:'Go to '+dest(n)+ico('go'),'primary')+
   (at?btn('desk','Stay at my desk','light'):''),
   {icon:'tick',seated:at,talk:at?'':j.target,back:at?desk:null});
 }
 function piece(i){
  const a=s.errand,j=job();if(!j)return;
  if(!choosePiece(a,j,+i)){
   sound('error');
   return hint(j.action==='pack'?'Check the three items on the order slip.':j.action==='sort'?'Match the department on the letter to the tray.':'Find the earliest month you haven’t filed yet.');
  }
  if(j.action==='sort'&&a.picked.length===3)return complete();
  if(j.action==='order'&&filePages(a,j))return afterMove();
  sound('paper');persist();refreshJob();
 }
 function refreshJob(){
  const body=document.querySelector('#modal .body'),y=body?.scrollTop;
  visitJob();
  if(y)document.querySelector('#modal .body').scrollTop=y;
 }
 function process(value){
  const a=s.errand,j=job();if(!j)return;
  if(!stampOrPrint(a,j,value)){
   sound('error');return hint(j.action==='stamp'?'Look for “'+j.stamp+'” on the stamp rack.':j.to+' asked for '+j.copies+' copies. Use − or + to adjust.');
  }
  afterMove();
 }
 const iconBtn=(id,icon,label)=>btn(id,ico(icon)+label);
 function desk(){
  sit('desk',leave);
  const j=job(),f=dossier();
  const workBtn=j?.target==='Desk'?btn('deskJob',j.title+ico('go'),'sun'):!j&&f.briefed===f.part?btn('solve','Open my file'+ico('go'),'sun'):btn('next','Go to '+dest(j?.target||work().who)+ico('go'),'sun');
  $('deskView').innerHTML='<div class="desk-bar"><div class="desk-name">My desk<small>McGoofy • Shift '+s.shift+'</small></div>'+
   btn('side',ico('cam'),'round','Switch camera')+btn('away','Stand up','dark')+'</div>'+
   '<div class="desk-bottom"><div class="desk-focus">'+workBtn+btn('edit',ico('pen')+'Arrange','primary')+'</div>'+
   '<div class="desk-actions">'+iconBtn('files','files','In tray')+iconBtn('requests','map','Jobs')+iconBtn('notes','notes','Notes')+iconBtn('calc','calc','Calc')+iconBtn('walk:Shop','bag','Shop')+'</div></div>';
 }
 let snapshot;
 function edit(id){
  snapshot=world.desk.layout();sit('edit',cancel);
  const items=world.desk.items();
  const arrows=[['left','←'],['up','↑'],['down','↓'],['right','→']];
  $('deskView').innerHTML='<div class="desk-bar"><div class="desk-name">Arrange desk<small>Drag an item or use the arrows</small></div>'+btn('cancelEdit','Cancel','dark')+btn('saveEdit','Done','sun')+'</div>'+
   '<div class="desk-bottom"><div class="move-bar"><select id="deskObject" aria-label="Choose a desk item">'+items.map(p=>'<option value="'+p.id+'">'+p.label+'</option>').join('')+'</select>'+btn('turn','Rotate','primary')+btn('undo','Undo')+btn('resetDesk','Reset')+'</div>'+
   '<div class="move-pad">'+arrows.map(([key,mark])=>btn('nudge:'+key,mark,'','Move '+key)).join('')+'</div></div>';
  $('deskObject').onchange=e=>world.handles.select(e.target.value);
  world.handles.select(id||'notebook');
 }
 function cancel(){world.desk.load(snapshot);desk()}
 function saveEdit(){
  s.deskLayout=world.desk.layout();const ok=persist();desk();
  if(ok)hint('Desk layout saved.');
 }
 function signal(event,id){
  if(event==='select'){if($('deskObject')&&id)$('deskObject').value=id;return}
  if(event!=='use')return;
  if(id==='notebook'||id==='calculator')return openTool(id==='notebook'?'notes':'calc');
  if(['computer','keyboard','mouse','monitor'].includes(id))return files();
  edit(id);
 }
 function resumeJob(){
  if(!s.errand)return;
  const f=s.errand.story?s.files.find(f=>f.kind==='main'):s.files.find(f=>f.id===s.active);
  if(f)work(f);
  go();
 }
 const commands={desk,edit,saveEdit,cancelEdit:cancel,requests,resumeJob,pickup,piece,deliver:complete,stamp:process,print:()=>process(),deskJob:visitJob,
  takeJob:i=>{if(s.errand||!jobs[+i])return;s.errand=newJob(+i,false,s.jobsDone||0);persist();resumeJob()},
  dropJob:()=>{if(!s.errand||s.errand.story)return;delete s.errand;world.carry('');persist();requests()},
  copies:d=>{s.errand.count=Math.min(9,Math.max(1,s.errand.count+Number(d)));persist();refreshJob()},
  side:()=>world.switchSide(),turn:()=>world.handles.turn(),undo:()=>world.handles.undo(),resetDesk:()=>world.handles.reset(),
  nudge:dir=>world.handles.step(...({left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]})[dir])
 };
 return {commands,signal,desk,job,assign,visitJob,button,lead};
}
