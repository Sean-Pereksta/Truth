// Self-contained player tools. Only plain JSON belongs in state.tools.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=n=>Number(n.toPrecision(14));
const fmt=n=>Number.isFinite(n)?num(n).toLocaleString('en-US',{maximumSignificantDigits:12}):'—';
const nice=s=>s.replace(/\*/g,'×').replace(/\//g,'÷').replace(/-/g,'−');
const blank=()=>({name:'',paper:'lined',items:[],zoom:1});

// Small expression grammar. No evaluation of strings as executable code.
function evaluate(raw) {
  let at=0;
  const take=s=>raw[at]===s && ++at;
  function atom(){
    if(take('-'))return -atom();
    if(take('+'))return atom();
    let n;
    if(take('(')){
      n=sum();
      if(!take(')'))throw Error('Close the open parenthesis.');
    }else{
      const m=/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(raw.slice(at));
      if(!m)throw Error('Finish the number or equation.');
      n=Number(m[0]);at+=m[0].length;
    }
    if(take('%'))n/=100;
    if(take('^'))n=Math.pow(n,atom());
    return n;
  }
  function product(){
    let n=atom();
    while(at<raw.length){
      if(take('*'))n*=atom();
      else if(take('/')){
        const d=atom();
        if(!d)throw Error('You cannot divide by zero.');
        n/=d;
      }else break;
    }
    return n;
  }
  function sum(){
    let n=product();
    while(at<raw.length){
      if(take('+'))n+=product();
      else if(take('-'))n-=product();
      else break;
    }
    return n;
  }
  const n=sum();
  if(at!==raw.length)throw Error('Check for a missing operator.');
  if(!Number.isFinite(n))throw Error('This result is out of range.');
  return num(n);
}

const glyphs={
  pad:'M6 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6V3Zm-2 4h4M4 12h4M4 17h4m3-9h6m-6 4h5',
  calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 6h8v3H8zM8 13h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4-1v2',
  close:'m6 6 12 12M18 6 6 18',minus:'M5 12h14',plus:'M5 12h14 M12 5v14',
  both:'M3 4h18v16H3zM12 4v16',back:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  pen:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4M4 16l4 4',
  type:'M4 8V5h16v3 M12 5v14M8 19h8',
  mark:'m18 2-9 9 5 5 8-8m-12 4-4 4 4 4 4-4m-7 2-3 3h4l1-1',
  line:'M4 20 20 4M4 16v4h4M16 4h4v4',
  move:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  pan:'M8 12V5q0-3 3-2v8-9q3-1 3 2v7-7q3 0 3 2v6-4q3-1 3 2v5l-3 6H9l-6-9q1-4 5 0Z',
  erase:'m3 14 11-11 7 7-10 10H9Zm5-5 7 7m-4 4h10',
  undo:'M9 5 3 11l6 6 M3 11h10q8 0 8 8',redo:'m15 5 6 6-6 6m6-6H11q-8 0-8 8',
  menu:'M4 6h16M4 12h16M4 18h16',setup:'M3 7h6m4 0h8M9 5h4v4H9zM3 17h11m4 0h3m-7-2h4v4h-4z',
  cut:'M8 5h13v14H8l-6-7zM11 9l6 6m-6 0 6-6',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  dock:'M3 5h18v14H3z M9 5v14 M13 12h5m-2-2 2 2-2 2',
  paste:'M8 5H5v16h14V5h-3 M8 3h8v4H8z M9 12h6m-6 4h4',
};
const icon=(id,fill='none')=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+fill+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[id]+'"/></svg>';
const btn=(id,html,title='',cls='')=>'<button type="button" class="'+cls+'" data-act="'+id+'"'+(title?' aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+'>'+html+'</button>';
const ib=(id,title,pic=id)=>btn(id,icon(pic),title);
const palette=['#1e4169','#bd3534','#087867','#8a47ab'];
const pens={pen:'Pen',type:'Type on page',mark:'Highlighter',line:'Ruler',erase:'Erase item',move:'Move item',pan:'Scroll page'};
const models=['Pocket','Tape','Analyst','Pricing'];
const modes=['Pocket calculator','Tape calculator','Analyst calculator','Pricing workstation'];

// 9 bits per axis, three ASCII characters per point. Prevents paper drawings
// from bloating a save with embedded screenshots or long float arrays.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function pack(x,y){
  const v=(x<<9)|y;
  return alphabet[v>>12]+alphabet[(v>>6)&63]+alphabet[v&63];
}
function unpack(s,i){
  const a=alphabet.indexOf(s[i+1]);
  return [(alphabet.indexOf(s[i])<<3)|(a>>3),((a&7)<<6)|alphabet.indexOf(s[i+2])];
}

const css=`/* This shadow tree lives above, but never blocks, the active case. */
:host{--ink:#163548;--mint:#00786d;--ice:#e1f2e8;--paper:#fff8e9;--honey:#ffca52;position:fixed;inset:auto;z-index:90;display:block;width:min(315px,calc(100vw - 12px));font:800 14px/1.3 Nunito,system-ui,sans-serif;color:var(--ink);pointer-events:auto;user-select:none;touch-action:manipulation;letter-spacing:normal;text-align:left;isolation:isolate}
:host([hidden]),[hidden]{display:none!important}
:host([pad]){width:min(410px,calc(100vw - 12px))}
:host([dual]){width:740px}
*{box-sizing:border-box}
button,input,textarea,select{color:inherit;font:inherit;line-height:1.2;min-width:0;border:0;border-radius:9px;padding:6px 8px}
button,select{cursor:pointer;background:transparent;touch-action:manipulation}
button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:32px;min-height:32px}
button:focus-visible,textarea:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #ec9643;outline-offset:-2px}
button:disabled{opacity:.33;cursor:default}
@media(hover:hover){button:enabled:hover{background-color:#16354814} header button:enabled:hover{background-color:#ffffff2b}}
button:enabled:active{transform:translateY(1.5px)}
button[aria-pressed=true]{background:var(--ink);color:white}
input,textarea{user-select:text;font-size:16px;background:#fffefd}
textarea{resize:none}
svg{flex:none;display:block;width:19px;height:19px;pointer-events:none}
main{border:2px solid var(--ink);border-radius:22px;background:var(--paper);box-shadow:0 4px 0 var(--ink),0 14px 36px #0e262f45;overflow:hidden;display:flex;flex-direction:column;max-height:calc(var(--vh,100dvh) - 20px)}
header,.row,footer,nav,.group{display:flex;align-items:center;gap:4px}
header{background:linear-gradient(155deg,#12505a,#163548 72%);padding:6px 7px;color:white;touch-action:none;cursor:grab;flex:none}
header button{font-size:13px}
header button[aria-pressed=true]{background:var(--honey);color:var(--ink)}
.grip{display:grid;place-items:center;flex:1;min-width:17px;padding:7px 0;cursor:grab;touch-action:none}
.grip::after{content:'';display:block;width:min(34px,90%);height:7px;border-block:2px solid #ffffff70;border-radius:1px}
header:active,.grip:active{cursor:grabbing}
.group{align-items:stretch;gap:0;min-height:0}
section{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;position:relative;max-height:calc(var(--vh,100dvh) - 64px)}
:host([dual]) #calc{flex:0 0 316px;border-left:1px solid #16354836}
.body{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#c4c8bb transparent}
@media(max-width:720px) and (orientation:portrait){section{max-height:min(calc(var(--vh,100dvh) - 64px),59dvh)}}
.grow{flex:1;min-width:0}
.mini{font-size:12px;color:#486270;font-weight:700}
.kicker{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:#43606b;font-weight:900}
.accent{background:var(--mint);color:white}
.accent:hover{background:#006054!important}
#tip{position:absolute;top:54px;left:8px;right:8px;z-index:8;background:var(--ink);color:white;border-radius:12px;padding:9px 13px;font-size:13px;box-shadow:0 4px 8px #14354827;pointer-events:none}
#calc{background:linear-gradient(160deg,#eeeada,#d3e1dc)}
#cbody{padding:10px 12px 13px}
.brand{display:flex;justify-content:space-between;align-items:center;margin:0 1px 7px}
.brand .kicker:before{content:'◆';color:var(--mint);padding-right:6px}
.solar{width:52px;height:12px;display:block;background:repeating-linear-gradient(90deg,#6c4340 0 11px,#be8566 11px 13px);border:1px solid var(--ink);border-radius:3px}
.lcd{background:linear-gradient(145deg,#d6edc0,#b9d5aa);color:#17362e;box-shadow:inset 0 4px 0 #1830431a;border:3px solid #244856;border-radius:13px;text-align:right;padding:6px 10px;font-family:ui-monospace,Consolas,monospace;user-select:text}
.lcd>*{white-space:nowrap;overflow:auto;scrollbar-width:none}
#prev{font-size:12px;opacity:.8;min-height:16px}
#screen{line-height:1.2;font-size:29px;min-height:35px;letter-spacing:-.03em}
.pad{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 7px;margin:11px 0 5px}
.pad button{font-size:20px;line-height:1;font-weight:900;border-radius:11px;min-height:40px;background:#fffdf6;box-shadow:inset 0 1px 0 #ffffff70,0 3px 0 #869d9c,0 5px 3px #1830431a}
.pad button:hover{filter:brightness(.95);background:#fffdf6}
.pad button:active,.pad button.pressed{transform:translateY(2px);box-shadow:0 1px 0 #869d9c}
.pad .op,.pad .op:hover{background:#a0dfcd;color:#0b514e}
.pad .wipe,.pad .wipe:hover{background:#ff936f}
.pad .eq,.pad .eq:hover{background:var(--honey);box-shadow:0 3px 0 #b97b22,0 5px 3px #1830431a}
.pad .sm,.pad .sm:hover{font-size:13px;min-height:32px;background:#315364;color:#fff}
.pad .span2{grid-column:span 2}
.pad .span3{grid-column:span 3}
.pad .span4{grid-column:1/-1}
#menu{display:flex;justify-content:space-between;gap:2px;margin:5px 0 -5px}
#menu button{font-size:12px;padding-inline:6px}
.panel{padding:10px 12px;background:var(--paper)}
.panel p{font-weight:700;color:#486270;line-height:1.4;margin:6px 0 10px}
.panel>.row{margin-block:6px}
.panel h3{margin:10px 0;font-size:16px}
.panel input,.panel select{width:100%;background:white;border:1px solid #bdccc6;font-weight:700;min-height:37px}
.panel label{display:block;padding:5px 0;color:#385666;font-size:13px;flex:1;min-width:0}
.panel label input{margin-top:3px}
.sheetrow{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:5px;align-items:center;margin:5px 0;font-size:12px;overflow-wrap:anywhere}
.sheetrow input{padding:6px 4px;font-variant-numeric:tabular-nums}
.sheetrow strong{font-size:14px;color:var(--mint)}
.result{font-size:14px;overflow-wrap:anywhere;padding:10px;border-radius:10px;background:#d5eddf;color:#0c5c54;margin:7px 0;white-space:pre-line}
.entry{display:flex;align-items:center;gap:3px;border-bottom:1px dashed #b8c4bc;padding:4px 0}
.entry .grow{font:700 14px/1.3 Nunito,system-ui,sans-serif;white-space:normal;overflow-wrap:anywhere;text-align:left;align-items:flex-start;flex-direction:column;justify-content:start}
.entry b{font-size:15px;color:var(--mint)}
#notes{background:#fff7e3}
#headline{padding:5px 7px 2px}
#headline input{background:transparent;border-radius:6px;font-weight:900}
nav{gap:1px;justify-content:space-around;border-bottom:1px solid #b3b29a;padding:2px 6px 5px;flex-wrap:wrap}
nav button,footer button,#headline button{padding:5px;flex-shrink:0}
nav button[aria-pressed=true]{background:var(--mint)}
.dot{width:18px;height:18px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px #16354850}
#desk{position:relative;flex:1;min-height:95px;background:#e6b579;scrollbar-width:thin;scrollbar-color:#ad8555 #e9cfaa;max-height:clamp(90px,50dvh,520px)}
#canvasArea{position:relative;overflow:hidden;margin:auto}
#page{position:absolute;width:352px;height:496px;left:0;top:0;transform-origin:top left;background-color:#fffdf2;isolation:isolate;box-shadow:inset 8px 0 15px -8px #57391938}
#page[data-paper=lined]{background-image:linear-gradient(90deg,transparent 24px,#e6746b69 24px 25px,transparent 25px),repeating-linear-gradient(180deg,transparent 0 23px,#5088b23d 23px 24px)}
#page[data-paper=grid]{background-image:linear-gradient(#5088b22e 1px,transparent 1px),linear-gradient(90deg,#5088b22e 1px,transparent 1px);background-size:16px 16px}
#page:before{content:'';position:absolute;left:4px;top:2px;bottom:0;width:10px;background:radial-gradient(circle,#ab8558 0 3px,#e4c591 3.2px 4px,transparent 4.4px) center/10px 32px;pointer-events:none}
#page:after{content:attr(data-folio);position:absolute;right:7px;bottom:4px;font-size:11px;letter-spacing:.14em;color:#a99570;pointer-events:none}
#guide{position:absolute;left:36px;top:24px;font:18px/24px Kalam,cursive;color:#82969a;pointer-events:none}
#page canvas{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none}
#page[data-pen=type] canvas{cursor:text;touch-action:pan-x pan-y}
#page[data-pen=move] canvas{cursor:move}
#page[data-pen=pan] canvas{cursor:grab;touch-action:pan-x pan-y}
#page textarea{position:absolute;display:block;overflow:auto;padding:0;line-height:24px;min-height:24px;background:transparent;font:normal 18px/24px Kalam,'Segoe Print',cursive;white-space:pre-wrap;word-break:break-word;resize:none;pointer-events:none;border-radius:3px;scrollbar-width:thin}
#page.print textarea{font:600 16px/24px Nunito,system-ui,sans-serif}
#page[data-pen=type] textarea{pointer-events:auto}
#page textarea:focus{outline:1px dashed #14696386;background:#fffcecb3;z-index:2}
#page.turn{animation:flip .22s ease-out}
@keyframes flip{from{filter:brightness(.88);opacity:.5;translate:15px 0}}
@media(prefers-reduced-motion:reduce){#page.turn{animation:none}}
footer{padding:5px;gap:1px;flex-wrap:wrap;justify-content:space-between;border-top:1px solid #baac8e}
footer button{font-size:13px}
#nbody{min-height:100px}
:host([compact]) header{padding:3px}
:host([compact]) .pad{gap:5px;margin-top:6px}
:host([compact]) .pad button{min-height:29px;font-size:16px;padding:5px}
:host([compact]) .pad .sm{font-size:12px}
:host([compact]) #cbody{padding:5px 10px}
:host([compact]) #screen{font-size:21px;min-height:24px}
:host([compact]) .brand{display:none}
:host([compact]) nav{padding-block:0}
:host([compact]) .lcd{padding:2px 8px}
@media(max-width:355px){button,nav button{min-width:29px;padding-inline:4px}header button{font-size:12px;padding-inline:6px}header{gap:2px}.row,footer{gap:1px}}
`;
export function makeTools({state,save,sound=()=>{}}){
  const host=document.createElement('aside');
  host.id='aw-tools'; host.hidden=true;
  const root=host.attachShadow({mode:'open'});
  const $=q=>root.querySelector(q), action=a=>$(`[data-act="${a}"]`);
  const active=(a,v)=>action(a)?.setAttribute('aria-pressed',String(v));
  const tiny=s=>`<div class="mini">${esc(s)}</div>`;
  const title=s=>`<div class="kicker">${esc(s)}</div>`;
  const tier=()=>clamp(Number(state.calc)||0,0,3);
  root.innerHTML=`<style>${css}</style><main tabindex="-1" aria-label="Desk tools" role="region">
    <header>
      <div class="grip" title="Drag to move"></div>
      ${btn('notes',icon('pad')+'Notes')}${btn('calc',icon('calc')+'Calc')}
      ${ib('both','Show both tools')}${ib('dock','Switch sides')}
      <div class="grip"></div>${ib('minus','Fold up')}${ib('close','Close tools')}
    </header>
    <div class="group">
      <section id="notes">
        <div id="headline" class="row">
          ${ib('index','Find a page','menu')}<input id="name" class="grow" aria-label="Page title" maxlength="56">
          ${ib('star','Bookmark this page')}${ib('setup','Paper, ink and text settings')}
        </div>
        <nav aria-label="Drawing tools">${Object.entries(pens).map(([id,label])=>ib(id,label)).join('')}
        ${btn('color','<span class="dot"></span>','Change ink')}${ib('undo','Undo')}${ib('redo','Redo')}</nav>
        <div id="desk" class="body">
          <div id="canvasArea"><div id="page">
            <div id="guide">Draw here or tap T to type</div>
            <canvas width="704" height="992" aria-label="Notebook paper"></canvas><div id="text"></div>
          </div></div>
        </div>
        <footer>
          ${ib('back','Previous page')}${btn('num','','Page index')}${ib('next','Next page')}
          ${btn('add',icon('plus')+' Page','New page','accent')}${btn('zoom','100%','Cycle zoom')}
          ${ib('expand','Expand paper')}
        </footer>
      </section>
      <section id="calc"><div class="body" id="cbody"></div></section>
    </div><div role="status" id="tip" hidden></div>
  </main>`;
  document.body.append(host);
  let b,p,which='notes',dual=false,fold=false,expanded=false,sub='',beforeOpen;
  let timer,drag,side='right',pos=null;
  const screen=$('main'),desk=$('#desk'),sheet=$('#page'),canvas=$('canvas'),ctx=canvas.getContext('2d');
  // While writing, redraw only the active stroke over a cached page.
  const backing=canvas.cloneNode(false),base=backing.getContext('2d');
  const vv=window.visualViewport;
  function toast(msg,ms=2300){
    clearTimeout(timer);
    const tip=$('#tip');
    tip.textContent=msg; tip.hidden=false;
    timer=setTimeout(()=>tip.hidden=true,ms);
  }
  function init(){
    // Validate a newly imported notebook before using it as drawing data.
    if(!state.tools||typeof state.tools!=='object'||Array.isArray(state.tools))state.tools={};
    if(b!==state.tools){
      b=state.tools;
      const lines=(list,n)=>Array.isArray(list)?list.filter(r=>Array.isArray(r)&&typeof r[0]==='string'&&Number.isFinite(r[1])).slice(0,n):[];
      b.tape=lines(b.tape,32);b.register=lines(b.register,20);
      if(Array.isArray(b.pages))b.pages=b.pages.filter(a=>a&&Array.isArray(a.items)).slice(0,300).map(a=>{
        const page=blank();
        if(typeof a.name==='string')page.name=a.name.slice(0,56);
        if([1,1.5,2].includes(a.zoom))page.zoom=a.zoom;
        if(['lined','grid','blank'].includes(a.paper))page.paper=a.paper;
        page.star=!!a.star;
        for(const item of a.items.slice(0,500)){
          if(!item||typeof item!=='object')continue;
          const ink=clamp(item.ink|0,0,palette.length-1);
          if(typeof item.text==='string'){
            page.items.push({text:item.text.slice(0,1600),x:clamp(item.x|0,0,285),y:clamp(item.y|0,0,468),ink});
          }else if(typeof item.path==='string'&&item.path.length%3===0&&/^[a-zA-Z0-9_-]{3,12000}$/.test(item.path)){
            page.items.push({path:item.path,kind:['pen','mark','line'].includes(item.kind)?item.kind:'pen',
              x:clamp(item.x|0,-351,351),y:clamp(item.y|0,-495,495),ink});
          }
        }
        return page;
      });
      if(b.work){
        const incoming=b.work,values={};
        for(let i=0;i<5;i++){
          const row=incoming.values?.[i];
          if(Array.isArray(row)&&row.length===4&&row.every(v=>typeof v==='string'))values[i]=row.map(v=>v.slice(0,20));
        }
        b.work={id:clamp(incoming.id|0,0,4),values};
      }
    }
    if(!Array.isArray(b.pages)||!b.pages.length)b.pages=[blank()];
    b.index=clamp(b.index|0,0,b.pages.length-1);
    b.ink=clamp(b.ink|0,0,3);
    b.expr=typeof b.expr==='string'?b.expr.slice(0,100):'';
    if(!/^[\d.e+*/%()^\-]*$/.test(b.expr))b.expr='';
    if(!Number.isFinite(b.mem))b.mem=0;
    if(!Object.hasOwn(pens,b.pen))b.pen='pen';
    side=b.left?'left':'right';
    p=b.pages[b.index];
  }
  function position(){
    if(host.hidden)return;
    const w=vv?.width||innerWidth,h=vv?.height||innerHeight;
    const x=vv?.offsetLeft||0,y=vv?.offsetTop||0;
    host.style.setProperty('--vh',h+'px');
    host.toggleAttribute('compact',h<510||h<730&&w<721);
    action('both').hidden=w<765;
    if(dual&&w<765){dual=false;layout();return;}
    const width=host.offsetWidth,height=host.offsetHeight;
    const margin=w<660?7:18;
    let sx=pos?.x??(side==='right'?w-width-margin:margin);
    let sy=pos?.y??(w<=720?h-height-18:(h-height)*.46);
    host.style.left=(x+clamp(sx,5,Math.max(5,w-width-5)))+'px';
    host.style.top=(y+clamp(sy,4,Math.max(4,h-height-12)))+'px';
    if(!fold&&(which==='notes'||dual))resizePage();
  }
  function layout(){
    host.toggleAttribute('pad',which==='notes'&&!dual);
    host.toggleAttribute('dual',dual);
    $('#notes').hidden=!dual&&which!=='notes';
    $('#calc').hidden=!dual&&which!=='calc';
    $('.group').hidden=fold;
    active('notes',which==='notes'&&!fold);
    active('calc',which==='calc'&&!fold);
    active('both',dual);
    action('minus').innerHTML=icon(fold?'plus':'minus');
    action('minus').setAttribute('aria-label',fold?'Expand tools':'Fold up');
    position();
  }
  function open(key='notes'){
    end();
    if(host.hidden){
      beforeOpen=document.activeElement;
      init();pos=null;dual=false;
    }else if(b!==state.tools)init();
    root.activeElement?.blur();
    which=key==='calc'?'calc':'notes';
    fold=false;host.hidden=false;$('#tip').hidden=true;
    showNotes();calcPanel();
    layout();screen.focus({preventScroll:true});
    sound(which==='notes'?'paper':'tap');
  }
  function close(){
    if(host.hidden)return;
    end();root.activeElement?.blur();save();
    host.hidden=true;drag=null;
    if(beforeOpen?.isConnected&&document.activeElement===document.body)
      beforeOpen.focus?.({preventScroll:true});
  }
  $('header').onpointerdown=e=>{
    if(e.target.closest('button'))return;
    const r=host.getBoundingClientRect();
    drag=[e.clientX-r.x,e.clientY-r.y];e.target.setPointerCapture(e.pointerId);
  };
  $('header').onpointermove=e=>{
    if(!drag)return;
    pos={x:e.clientX-drag[0]-(vv?.offsetLeft||0),y:e.clientY-drag[1]-(vv?.offsetTop||0)};position();
  };
  $('header').onlostpointercapture=()=>drag=null;
  new ResizeObserver(position).observe(host);
  addEventListener('resize',position);
  vv?.addEventListener('resize',position);
  vv?.addEventListener('scroll',position);
  for(const event of ['pointerdown','pointerup','pointermove','pointercancel','mousedown','mouseup','touchstart','touchend','touchmove','wheel','dblclick','keyup','keypress','contextmenu']){
    host.addEventListener(event,e=>e.stopPropagation());
  }
  root.addEventListener('click',e=>{
    e.stopPropagation();
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const a=button.dataset.act;
    if(!a)return;
    end();
    if(a==='close')return close();
    if(a==='notes'||a==='calc'){dual=false;return open(a);}
    if(a==='dock'){side=side==='left'?'right':'left';pos=null;position();return;}
    if(a==='minus'){fold=!fold;layout();return;}
    if(a==='both'){dual=!dual;fold=false;layout();return;}
    $('#tip').hidden=true;
    sound(a==='='?'ok':'tap');
    if(button.closest('#calc')){
      if(e.detail)screen.focus({preventScroll:true});
      which='calc';calcAction(a);
    }else{
      which='notes';noteAction(a);
    }
    save();
    if(dual){active('calc',which==='calc');active('notes',which==='notes');}
  });
  host.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){
      e.preventDefault();
      if($('#nbody'))return showNotes();
      if(sub&&which==='calc')return calcPanel();
      return close();
    }
    if(e.composedPath()[0]?.matches?.('input,select,textarea'))return;
    if(fold)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&which==='notes'){
      e.preventDefault();undo(e.shiftKey);return;
    }
    if(e.altKey||e.ctrlKey||e.metaKey||which!=='calc'||sub)return;
    const k=({Enter:'=',Delete:'AC',Backspace:'del',x:'*',',':'.'})[e.key]||e.key;
    if((k==='='&&e.key==='Enter'&&root.activeElement?.matches('button:focus-visible')))return;
    if(/^[0-9.+*/\-=%()^]$/.test(k)||k==='AC'||k==='del'){
      e.preventDefault();screen.focus({preventScroll:true});sound('tap');key(k);
      const el=action(k);
      if(el){el.classList.add('pressed');setTimeout(()=>el.classList.remove('pressed'),100);}
      save();
    }
  });
  addEventListener('pagehide',()=>{if(!host.hidden)end()});


  // Notebook layer positions stay in logical paper pixels through rotation and zoom.
  const history=new WeakMap();
  let stroke=null,lastPage;
  const hist=()=>{if(!history.has(p))history.set(p,{past:[],future:[]});return history.get(p);};
  function updateUndo(){
    action('undo').disabled=hist().past.length===0;
    action('redo').disabled=hist().future.length===0;
    $('#guide').hidden=!!p.items.length;
  }
  function modify(i,after,merge=false){
    const before=p.items[i],h=hist(),last=h.past.at(-1);
    if(merge&&last&&last.after===before&&last.i===i)last.after=after;
    else {
      h.past.push({i,before,after});
      if(h.past.length>32)h.past.shift();
    }
    p.items.splice(i,before?1:0,...(after?[after]:[]));
    h.future.length=0;
    updateUndo();
    save();
  }
  function undo(forward){
    const h=hist(),from=forward?h.future:h.past,d=from.pop();
    if(!d)return;
    const value=forward?d.after:d.before;
    p.items.splice(d.i,(forward?d.before:d.after)?1:0,...(value?[value]:[]));
    (forward?h.past:h.future).push(d);
    renderPage();save();
  }
  function room(){
    if(p.items.length>=500){toast('This page is full. Start a fresh page.');return false;}
    if(JSON.stringify(b.pages).length>880000){toast('Notebook full. Erase a few items to make space.');return false;}
    return true;
  }
  function flip(idx){
    end();root.activeElement?.blur();
    b.index=idx;p=b.pages[idx];showNotes();
    sheet.classList.remove('turn');void sheet.offsetHeight;
    sheet.classList.add('turn');sound('paper');save();
  }
  function resizePage(){
    if(!desk.clientWidth||!p)return;
    const scale=desk.clientWidth/352*(p.zoom||1);
    sheet.style.transform=`scale(${scale})`;
    const area=$('#canvasArea');
    area.style.width=Math.floor(352*scale)+'px';
    area.style.height=Math.ceil(496*scale)+'px';
  }
  function pen(id){
    b.pen=id;
    for(const tool in pens)active(tool,id===tool);
    sheet.dataset.pen=id;
    for(const field of root.querySelectorAll('#text textarea'))field.tabIndex=id==='type'?0:-1;
  }
  function showNotes(){
    $('#nbody')?.remove();
    for(const el of $('#notes').children)el.hidden=false;
    $('#name').value=p.name||'';
    $('#name').placeholder='Page '+(b.index+1);
    action('star').innerHTML=icon('star',p.star?'#ffca52':'none');
    action('num').textContent=(b.index+1)+' / '+b.pages.length;
    action('back').disabled=b.index===0;
    action('next').disabled=b.index===b.pages.length-1;
    action('zoom').textContent=Math.round((p.zoom||1)*100)+'%';
    sheet.dataset.paper=p.paper;
    sheet.dataset.folio=String(b.index+1).padStart(2,'0');
    sheet.classList.toggle('print',!!b.print);
    $('.dot').style.background=palette[b.ink];
    $('nav').style.flexDirection=b.left?'row-reverse':'row';
    desk.style.maxHeight=expanded?'none':'';
    $('#notes').style.maxHeight=expanded?'calc(var(--vh) - 70px)':'';
    active('expand',expanded);
    pen(b.pen);
    renderPage();resizePage();
    if(lastPage!==p){desk.scrollTop=desk.scrollLeft=0;lastPage=p;}
  }
  $('#name').oninput=e=>{p.name=e.target.value;save()};
  function settings(index){
    for(const el of $('#notes').children)el.hidden=true;
    const body=document.createElement('div');
    body.id='nbody';body.className='body panel';
    const choices=(selected,items)=>items.map(([k,v])=>btn(k,v,'',k===selected?'accent':'')).join('');
    body.innerHTML=`<div class="row">${ib('return','Back to notebook','back')}
      <div class="grow">${index?'Page index':'Notebook settings'}</div>${btn('return','Done','','accent')}</div>`+
      (index?`<input id="filter" aria-label="Search notebook" type="search" placeholder="Find page, client or typed note"><div id="pages"></div>`:
      `<div class="row">${choices(p.paper,[['lined','Lined'],['grid','Grid'],['blank','Blank']])}</div>
       <div class="row">${choices(b.print?'plain':'hand',[['hand','Handwriting'],['plain','Print']])}</div>
       <div class="row">${choices(b.left?'left':'right',[['right','Right hand'],['left','Left hand']])}</div>
       <div class="row">${choices(b.stylus?'stylus':'all',[['all','Any pointer'],['stylus','Stylus & mouse']])}</div>
       <p>Stylus mode ignores fingers on the paper. Use the hand tool to scroll, the four arrows to move a mark or text, and the eraser to remove one item. Undo brings it back.</p>
       <p>Type a client name or #tag in a page title to find it later. Tap the star to pin a favorite at the top of the index.</p>`);
    $('#notes').append(body);
    if(index){
      const list=()=>{
        const filter=$('#filter').value.toLowerCase().trim();
        const rows=b.pages.map((page,i)=>({page,i})).sort((x,y)=>!!y.page.star-!!x.page.star);
        $('#pages').innerHTML=rows.filter(({page,i})=>[i+1,page.name,...page.items.map(a=>a.text)].join(' ').toLowerCase().includes(filter)).map(({page,i})=>
          `<div class="entry">${btn('goto'+i,`<b>${page.star?'★ ':''}${i+1} · ${esc(page.name||'Untitled')}</b>${tiny(page.items.map(a=>a.text||'').join(' ').trim().slice(0,68)||'Page '+(i+1))}`,'','grow')}</div>`
        ).join('')||tiny('No matching pages.');
      };
      $('#filter').oninput=list; list();
    }
  }
  function noteAction(a){
    if(Object.hasOwn(pens,a)){
      pen(a);toast(a==='type'?'Tap anywhere on the sheet to type.':pens[a],1200);return;
    }
    if(a==='back'||a==='next')return flip(b.index+(a==='next'?1:-1));
    if(a==='add'){
      if(b.pages.length>=300)return toast('All 300 pages are in use.');
      b.pages.push({...blank(),paper:p.paper});return flip(b.pages.length-1);
    }
    if(a.startsWith('goto'))return flip(+a.slice(4));
    if(a==='index'||a==='num'||a==='setup')return settings(a!=='setup');
    if(a==='undo'||a==='redo')return undo(a==='redo');
    if(a==='color'){
      b.ink=(b.ink+1)%palette.length;
      if(!['pen','type','mark','line'].includes(b.pen))pen('pen');
    }
    if(a==='star')p.star=!p.star;
    if(a==='expand')expanded=!expanded;
    if(a==='zoom'){
      p.zoom=({1:1.5,1.5:2,2:1})[p.zoom]||1;
      if(p.zoom>1)toast('Use the hand tool to scroll.',1200);
    }
    if(['blank','grid','lined'].includes(a))p.paper=a;
    if(['hand','plain'].includes(a))b.print=a==='plain';
    if(['stylus','all'].includes(a))b.stylus=a==='stylus';
    if(['right','left'].includes(a)){b.left=a==='left';side=a;pos=null;position();}
    showNotes();
    if(['blank','grid','lined','hand','plain','left','right','stylus','all'].includes(a))settings(false);
  }
  function textAt(i,a){
    const el=document.createElement('textarea');
    el.setAttribute('aria-label','Note '+(i+1));
    el.value=a.text;
    const w=Math.max(60,346-a.x);
    el.style.cssText=`top:${a.y}px;left:${a.x}px;width:${w}px;color:${palette[a.ink]}`;
    el.maxLength=1600;el.tabIndex=b.pen==='type'?0:-1;
    $('#text').append(el);
    function autosize(){
      el.style.height='24px';
      el.style.height=Math.min(494-a.y,Math.max(24,el.scrollHeight))+'px';
    }
    autosize();
    let typing=false;
    el.oninput=()=>{
      if(el.value.length>a.text.length&&JSON.stringify(b.pages).length>880000){
        el.value=a.text;toast('Notebook full. Delete some notes to continue.');return;
      }
      a={...a,text:el.value};modify(i,a,typing);typing=true;autosize();
    };
    el.onfocus=()=>{
      typing=!a.text;
      if(p.zoom===1&&desk.clientWidth<316)el.style.fontSize='20px';
    };
    el.onblur=()=>{
      typing=false;
      if(!a.text&&p.items[i]===a){modify(i,null,true);renderPage();}
    };
    return el;
  }
  function renderPage(){
    $('#text').replaceChildren();
    p.items.forEach((a,i)=>{if(a.text!==undefined)textAt(i,a)});
    redraw();updateUndo();
  }
  function draw(a){
    if(!a.path)return;
    const s=a.path;
    ctx.save();
    ctx.translate(a.x||0,a.y||0);
    ctx.lineWidth=a.kind==='mark'?15:2.3;
    ctx.globalAlpha=a.kind==='mark'?.4:1;
    ctx.strokeStyle=a.kind==='mark'?['#ffcf10','#ff8877','#55d490','#bc88ff'][a.ink]:palette[a.ink];
    ctx.lineJoin=ctx.lineCap='round';
    ctx.beginPath();
    let [x,y]=unpack(s,0);
    ctx.moveTo(x,y);
    if(s.length===3)ctx.lineTo(x+.02,y);
    for(let i=3;i<s.length;i+=3){
      const [nx,ny]=unpack(s,i);
      if(i===s.length-3)ctx.lineTo(nx,ny);
      else ctx.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);
      x=nx;y=ny;
    }
    ctx.stroke();ctx.restore();
  }
  function redraw(){
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,352,496);
    for(const a of p.items)draw(a);
  }
  function hit(x,y){
    for(let i=p.items.length-1;i>=0;i--){
      const a=p.items[i];
      if(a.text!==undefined){
        const el=$(`#text textarea[aria-label="Note ${i+1}"]`);
        if(el&&x>=a.x&&x<a.x+el.offsetWidth&&y>=a.y&&y<=a.y+el.offsetHeight)return i;
        continue;
      }
      const px=x-(a.x||0),py=y-(a.y||0);
      let [u,v]=unpack(a.path,0);
      for(let j=0;j<a.path.length;j+=3){
        const [xx,yy]=unpack(a.path,j),dx=xx-u,dy=yy-v;
        const t=clamp(((px-u)*dx+(py-v)*dy)/(dx*dx+dy*dy||1),0,1);
        if((px-u-t*dx)**2+(py-v-t*dy)**2<81)return i;
        u=xx;v=yy;
      }
    }
    return -1;
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    return [clamp(Math.round((e.clientX-r.x)*352/r.width),0,351),clamp(Math.round((e.clientY-r.y)*496/r.height),0,495)];
  }
  canvas.onpointerdown=e=>{
    if(stroke||b.pen==='pan'||b.stylus&&e.pointerType==='touch'||e.button!==0)return;
    const [x,y]=point(e);
    which='notes';
    if(b.pen==='type'){
      e.preventDefault();
      root.activeElement?.blur();
      if(!room())return;
      const a={x:Math.min(285,x),y:clamp(Math.round((y-12)/24)*24,0,468),text:'',ink:b.ink};
      modify(p.items.length,a);
      textAt(p.items.length-1,a).focus({preventScroll:true});
      return;
    }
    e.preventDefault();
    const i=b.pen==='erase'||b.pen==='move'?hit(x,y):-1;
    if(b.pen==='erase'){
      if(i>=0){modify(i,null);renderPage();}
      return;
    }
    if(b.pen==='move'&&i<0||b.pen!=='move'&&!room())return;
    $('#guide').hidden=true;
    canvas.setPointerCapture(e.pointerId);
    stroke={id:e.pointerId,i,x,y,x1:x,y1:y,item:b.pen==='move'?p.items[i]:{kind:b.pen,path:pack(x,y),ink:b.ink}};
    if(b.pen!=='move'){
      base.clearRect(0,0,704,992);base.drawImage(canvas,0,0);
      draw(stroke.item);
    }
  };
  canvas.onpointermove=e=>{
    const s=stroke;
    if(!s||e.pointerId!==s.id)return;
    const [x,y]=point(e),a=s.item;
    if(b.pen==='move'){
      const obj={...a,x:(a.x||0)+x-s.x,y:(a.y||0)+y-s.y};
      if(a.text!==undefined){
        obj.x=clamp(obj.x,0,285);obj.y=clamp(obj.y,0,468);
      }else{
        const [ax,ay]=unpack(a.path,0);
        obj.x=clamp(obj.x,-ax,351-ax);obj.y=clamp(obj.y,-ay,495-ay);
      }
      p.items[s.i]=obj;renderPage();
      return;
    }
    if((x-s.x1)**2+(y-s.y1)**2<3||a.path.length>=12000)return;
    a.path=(b.pen==='line'?a.path.slice(0,3):a.path)+pack(x,y);
    s.x1=x;s.y1=y;
    ctx.clearRect(0,0,352,496);ctx.drawImage(backing,0,0,352,496);draw(a);
  };
  function end(e){
    const s=stroke;
    if(!s||e&&e.pointerId!==s.id)return;
    stroke=null;
    if(b.pen==='move'){
      const moved=p.items[s.i];
      p.items[s.i]=s.item;
      if(moved!==s.item)modify(s.i,moved);
    }else modify(p.items.length,s.item);
    redraw();
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;


  // Calculator. Tape and memory survive tool switches and saved sessions.
  const box=$('#cbody');
  const input=(label,id,value='',type='text')=>`<label>${esc(label)}<input type="${type}" id="${id}" value="${esc(value)}" maxlength="48" ${type==='text'?'inputmode="decimal"':''}></label>`;
  function calcPanel(panel=''){
    sub=panel;
    if(panel){
      const titles={help:'Key guide',tape:'Calculation tape',reg:'Saved values',dates:'Date span',sci:'Power table',avg:'Weighted mean',work:'Pricing desk'};
      box.innerHTML=`<div class="panel"><div class="row">${ib('keys','Back to keys','back')}<b class="grow">${titles[panel]}</b>${btn('keys','Keys','','accent')}</div><div id="detail"></div></div>`;
      const d=$('#detail');
      if(panel==='help')d.innerHTML=`<p>Use your keyboard or tap the keys. Multiply and divide before adding and subtracting. AC clears the display. Backspace removes one character.</p>
        ${title('Example')}<p>For 80% of ฿1,000, press 1000 × 0.8 =</p>
        ${tier()?'<p>% divides the previous number by 100. Use 500 × 1.1 for a 10% increase. M+ adds the result to memory, MR recalls it and MC clears it. Open Tape to save a line to your notes.</p>':''}
        ${tier()>1?'<p>Use parentheses to group operations. ^ means a power. Raise 1.05 to 2 to apply 5% growth for two years. Save a value with its units in Values.</p>':''}
        ${btn('sci','Borrow a power table','','accent')}`;
      if(panel==='tape')d.innerHTML=(b.tape.length?tiny('Tap a result to recall it, or the clipboard to add it to your open page.'):'<p>Press = after a calculation to add a line.</p>')+b.tape.map(([s,v],i)=>`<div class="entry">${btn('read'+i,esc(s)+`<b>= ${fmt(v)}</b>`,'','grow')}${ib('paste'+i,'Add this line to notes','paste')}</div>`).join('');
      if(panel==='reg')d.innerHTML=`<p>Label the number on the display and reuse it later.</p><div class="row"><input id="label" placeholder="e.g. Cost · ฿ PMPM" maxlength="28">${btn('store','Save','','accent')}</div>`+b.register.map(([s,v],i)=>`<div class="entry">${btn('recall'+i,esc(s)+`<b>${fmt(v)}</b>`,'','grow')}${ib('drop'+i,'Remove value','close')}</div>`).join('');
      if(panel==='avg'||panel==='dates'||panel==='sci'){
        d.innerHTML=panel==='avg'?`<p>Sum of each value × its weight, divided by total weight. Use the same units throughout.</p>${[0,1,2,3].map(i=>`<div class="row">${input('Value '+(i+1),'v'+i)}${input('Weight','w'+i)}</div>`).join('')}`:
          panel==='dates'?`<p>Elapsed calendar days. The end date is excluded.</p>${input('Start','start','','date')}${input('End','end','','date')}`:
          `<p>To compound 8% over 18 months, use 1.08 as the base and 1.5 years as the power.</p>${input('Base','base','1.08')}${input('Power','power','1.5')}`;
        d.innerHTML+=btn('run','Calculate','','accent')+'<div id="out" class="result" hidden></div>';
      }
      if(panel==='work')work(d);
      box.scrollTop=0;position();return;
    }
    const k=tier();
    const keys=[
      ...(k>=2?['(',')','^','%']:[]),
      ...(k>=1?['MC','MR','M+',k>=2?'M−':'%']:[]),
      'AC','del','/','*','7','8','9','-','4','5','6','+','1','2','3','=','0','.'];
    const extras=[['help','Help'],['tape','Tape'],['reg','Values'],['avg','Mean'],['dates','Days'],['work','Price']];
    box.innerHTML=`<div class="brand">${title('AW · '+modes[k])}<span class="solar"></span></div>
      <div class="lcd"><div id="prev"></div><div id="screen" role="status"></div></div>
      <div id="menu">${extras.slice(0,[1,2,5,6][k]).map(([id,s])=>btn(id,s)).join('')}</div>
      <div class="pad">${keys.map((a,i)=>btn(a,a==='del'?icon('cut'):nice(a),a==='del'?'Backspace':'',i<keys.length-18?'sm':a==='AC'?'wipe':a==='='?'eq':a==='0'||a==='.'?'span2':/[0-9]/.test(a)?'':'op')).join('')}</div>`;
    display();box.scrollTop=0;position();
  }
  function display(){
    const lcd=$('#screen');
    if(!lcd)return;
    const prev=$('#prev');
    prev.textContent=(tier()&&b.mem?'M '+fmt(b.mem)+'   ':'')+(b.done&&b.tape[0]?b.tape[0][0]+' =':models[tier()]);
    lcd.textContent=b.done?fmt(Number(b.expr)):nice(b.expr)||'0';
    lcd.style.fontSize=lcd.textContent.length>13?'19px':'';
    lcd.scrollLeft=lcd.scrollWidth;prev.scrollLeft=prev.scrollWidth;
  }
  function record(label,value){
    if(!Number.isFinite(value))throw Error('Check your inputs.');
    b.tape.unshift([label,num(value)]);b.tape.length=Math.min(32,b.tape.length);
    b.done=true;b.expr=String(num(value));save();
  }
  function insert(n){
    const s=b.done?'':b.expr;
    b.expr=(s&&/[+\-*/^(]$/.test(s)?s:'')+String(n);
    b.done=false;calcPanel();
  }
  function key(k){
    if(!tier()&&k==='%'||tier()<2&&['(',')','^'].includes(k))return toast('Upgrade your calculator at Supplies.');
    try{
      if(k==='AC') {b.expr='';b.done=false;}
      else if(k==='del'){b.expr=b.expr.slice(0,-1);b.done=false;}
      else if(k==='='){
        if(b.done||!b.expr)return;
        record(nice(b.expr),evaluate(b.expr));
      }else if(k==='MC')b.mem=0;
      else if(k==='MR')return insert(b.mem);
      else if(k==='M+'||k==='M−'){
        const v=num(b.mem+evaluate(b.expr||'0')*(k==='M+'?1:-1));
        if(Number.isFinite(v)){b.mem=v;toast('Memory · '+fmt(v),1000);}
      }else{
        let s=b.done&&/[\d.(]/.test(k)?'':b.expr;
        if(s.length>=92)return toast('Calculate a subtotal first.');
        if(k==='.'&&/\.\d*$/.test(s))return;
        if(!s&&/^[*/^%)]$/.test(k))return;
        if(k==='.'&&!/\d$/.test(s))s+='0';
        if(k==='('&&/[\d)%]$/.test(s)||/[\d.]/.test(k)&&/[%)]$/.test(s))s+='*';
        if(/[+*/^]/.test(k)&&/[+*/^\-]$/.test(s))s=s.slice(0,-1);
        b.expr=s+k;b.done=false;
      }
      display();
    }catch(e){toast(e.message);}
  }
  function paste(i){
    const [label,v]=b.tape[i];
    const text=label+' = '+fmt(v);
    let y=24;
    for(const a of p.items){
      if(a.path){
        for(let j=0;j<a.path.length;j+=3)y=Math.max(y,unpack(a.path,j)[1]+(a.y||0)+16);
      }else y=Math.max(y,a.y+Math.max(1,Math.ceil(a.text.length/26),a.text.split('\n').length)*24+24);
    }
    if(y+Math.ceil(text.length/24)*24>488){
      if(b.pages.length>=300)return toast('Open a fresh page first.');
      b.pages.push(blank());p=b.pages[b.index=b.pages.length-1];y=24;
    }
    if(!room())return;
    modify(p.items.length,{x:30,y,text,ink:b.ink});
    pen('type');
    which='notes';showNotes();layout();desk.scrollTop=(y-72)*desk.clientWidth/352*(p.zoom||1);
    toast('Copied to page '+(b.index+1)+'.',1200);
  }
  function run(){
    let v,label;
    const val=id=>{
      const s=$('#'+id).value.trim().replace(/,/g,'');
      if(!s||!Number.isFinite(+s))throw Error('Enter a number in each required field.');
      return +s;
    };
    if(sub==='avg'){
      let t=0,n=0;
      for(let i=0;i<4;i++){
        if(!$('#v'+i).value&&!$('#w'+i).value)continue;
        const w=val('w'+i);
        if(w<0)throw Error('Use nonnegative weights.');
        n+=val('v'+i)*w;t+=w;
      }
      if(!t)throw Error('Total weight must be above zero.');
      label='Weighted · '+fmt(n)+' ÷ '+fmt(t);v=n/t;
    }else if(sub==='dates'){
      const a=$('#start').value,z=$('#end').value;
      v=(Date.parse(z)-Date.parse(a))/86400000;
      if(!Number.isFinite(v)||v<0)throw Error('Choose two dates in order.');
      label='Days · '+a+' to '+z;
    }else{
      const base=val('base'),power=val('power');
      label=base+' ^ '+power;v=base**power;
    }
    record(label,v);
    $('#out').hidden=false;
    $('#out').textContent=label+' = '+fmt(v);
    $('#out').scrollIntoView({block:'nearest'});
  }
  function work(d){
    const templates=[
      ['PMPM','Claims','Member months','Claims ÷ member months',(x,y)=>y>0?x/y:NaN],
      ['Required premium','Expected loss','Target ratio %','Loss ÷ (ratio ÷ 100)',(x,y)=>y>0?x*100/y:NaN],
      ['Loss ratio %','Incurred claims','Earned premium','Claims ÷ earned premium × 100',(x,y)=>y>0?x/y*100:NaN],
      ['Specific recovery','Eligible total','Threshold','Maximum of zero and eligible total less threshold. Assumes full reimbursement and no cap.',(x,y)=>Math.max(0,x-y)],
      ['Annual trend','Starting rate','Trend %','Starting rate × (1 + trend ÷ 100)',(x,y)=>x*(1+y/100)]];
    const s=b.work??={id:0,values:{}};
    if(!templates[s.id])s.id=0;
    const [name,x,y,formula,fn]=templates[s.id];
    const values=s.values[s.id]??=['','','',''];
    const field=(i,label)=>`<input aria-label="${label}" inputmode="decimal" maxlength="20" value="${esc(values[i])}">`;
    d.innerHTML=`<select aria-label="Pricing formula">${templates.map(([n],i)=>`<option value="${i}" ${i===s.id?'selected':''}>${n}</option>`).join('')}</select><p>${formula}</p>
      <div class="sheetrow"><span></span><b>Plan A</b><b>Plan B</b></div>
      ${[x,y].map((label,i)=>`<div class="sheetrow"><span>${label}</span>${field(i,label+' A')}${field(i+2,label+' B')}</div>`).join('')}
      <div class="sheetrow"><b>Result</b><strong id="ra"></strong><strong id="rb"></strong></div>
      <div class="sheetrow"><span></span>${btn('planA','Use A','','accent')}${btn('planB','Use B','','accent')}</div>
      <div id="diff" class="result"></div>`;
    d.querySelector('select').onchange=e=>{s.id=+e.target.value;work(d);save()};
    const recompute=()=>{
      const rows=[0,2].map(i=>{
        const pair=values.slice(i,i+2).map(v=>v.trim()?Number(v.replace(/,/g,'')):NaN);
        return pair.every(Number.isFinite)?fn(...pair):NaN;
      });
      $('#ra').textContent=fmt(rows[0]);$('#rb').textContent=fmt(rows[1]);
      $('#diff').textContent=rows.every(Number.isFinite)?'B − A = '+fmt(rows[1]-rows[0]):'Fill in both plans to compare. Divisors must be positive.';
      ['planA','planB'].forEach((k,i)=>{
        const el=action(k);
        el.disabled=!Number.isFinite(rows[i]);
        el.onclick=()=>{record(name+' · '+k.slice(-1),rows[i]);calcPanel()};
      });
    };
    d.querySelectorAll('input').forEach((el,i)=>el.oninput=()=>{values[i]=el.value;recompute();save()});
    recompute();
  }
  function calcAction(a){
    try{
      if(a==='keys')return calcPanel();
      if(['help','tape','avg','dates','reg','work','sci'].includes(a))return calcPanel(a);
      if(a==='run')return run();
      if(a==='store'){
        const n=evaluate(b.expr||'0'),label=$('#label').value.trim();
        if(!label)return toast('Add a name and unit first.');
        b.register.unshift([label,n]);b.register.length=Math.min(20,b.register.length);return calcPanel('reg');
      }
      if(a.startsWith('read'))return insert(b.tape[+a.slice(4)][1]);
      if(a.startsWith('recall'))return insert(b.register[+a.slice(6)][1]);
      if(a.startsWith('drop')){b.register.splice(+a.slice(4),1);return calcPanel('reg');}
      if(a.startsWith('paste'))return paste(+a.slice(5));
      if(!a.startsWith('plan'))key(a);
    }catch(e){toast(e.message);}
  }
  return {open,close,isOpen:()=>!host.hidden};
}
