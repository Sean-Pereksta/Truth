// Interactive exhibits for the scored lesson. These never change the underlying file.
const css=`.aw-v{container-type:inline-size;position:relative;display:grid;gap:9px;color:#163548;background:#fafffb;border:1px solid #c2d8cb;border-bottom:3px solid #bad2c6;border-radius:17px;padding:12px;line-height:1.32;font-size:15px;min-width:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.aw-v *{min-width:0;box-sizing:border-box}
.aw-v [hidden]{display:none!important}
.aw-v b,.aw-v strong{font-weight:1000}
.aw-v button{color:inherit;min-height:39px;border:1px solid #c4d8ce;border-radius:10px;line-height:1.2;font:inherit;font-weight:900;background:#fffef9;display:inline-flex;align-items:center;justify-content:center;padding:6px 8px;gap:4px;touch-action:manipulation;cursor:pointer;transition:box-shadow .16s,transform .16s}
.aw-v button:focus-visible{outline:3px solid #e37737;outline-offset:2px;z-index:4}
.aw-v button[aria-pressed=true]{border-color:#00786d;background:#d6f2e4;box-shadow:inset 0 0 0 1px #00786d}
.aw-v .v-tag{font-size:12px;font-weight:1000;letter-spacing:.08em;text-transform:uppercase;color:#07695f;display:flex;align-items:center;gap:7px}
.aw-v .v-tag:before{content:"";width:12px;height:12px;display:inline-block;flex:none;border-radius:3px;background:linear-gradient(135deg,#009781 49%,#ffca52 50%)}
.aw-v .v-text{font-size:15px;font-weight:800}
.aw-v .v-live{color:#425d62;font-size:13px;line-height:1.35;font-weight:800}
.aw-v .v-grid{display:grid;grid-template-columns:repeat(var(--n,2),minmax(0,1fr));gap:6px;align-items:stretch}
.aw-v .v-list{display:grid;gap:6px}
.aw-v .v-record{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;text-align:left;min-height:41px}
.aw-v .v-record strong{text-align:right}
.aw-v .v-record:after{content:'';flex:none;display:grid;place-items:center;width:16px;height:16px;border:1px solid #88a79e;border-radius:5px;background:#fff;font-weight:1000;font-size:13px}
.aw-v .v-record[aria-pressed=true]:after{content:'✓';background:#00786d;color:white;border-color:#00786d}
.aw-v .v-record span{margin-right:auto}
.aw-v .v-entry{display:flex;flex-direction:column;gap:2px;text-align:center;padding:8px 3px;font-size:14px}
.aw-v .v-entry small,.aw-v .v-entry em,.aw-v .v-record small{font-size:12px;color:#456463;font-style:normal;font-weight:800}
.aw-v .v-frame{border-radius:12px;background:#eaf2ea;box-shadow:inset 0 1px 2px #1635480f;padding:7px}
.aw-v .v-col{display:grid;gap:5px;text-align:center}
.aw-v .v-col>span{font-size:12px;font-weight:1000;color:#4a6868;text-transform:uppercase;letter-spacing:.035em}
.aw-v .v-frac{line-height:1.24;text-align:center;border-radius:10px;background:#fff4cb;padding:7px 9px;color:#693e15;font-size:14px;font-weight:900}
.aw-v .v-mat{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:5px;align-items:center;text-align:center;font-size:14px}
.aw-v .v-mat b{font-size:13px;color:#496764}
.aw-v .v-mat button{padding:4px 1px;min-height:42px}
.aw-v .v-mat button[aria-pressed=true]{outline:2px solid #00786d;outline-offset:-1px}
.aw-v .v-mat .v-label{color:#07695f;font-weight:900}
.aw-v .v-flow{display:flex;align-items:stretch;gap:5px}
.aw-v .v-flow button{flex:1}
.aw-v .v-flow i{align-self:center;font-size:17px;color:#326b67;font-style:normal}
.aw-v .v-calendar{font-size:14px;border-top:6px solid #cd6d4c;padding:7px 4px;min-height:52px;flex-direction:column;gap:1px;box-shadow:0 2px 0 #dad8c7}
.aw-v .v-calendar small{font-size:12px;color:#785545}
.aw-v .v-calendar[aria-pressed=true]{border-top-color:#00786d}
.aw-v .v-chip{font-size:13px;font-weight:900;display:inline-block;padding:3px 6px;border-radius:7px;background:#e1efe7;color:#0b584e;white-space:nowrap}
.aw-v .v-tiles{display:grid;grid-template-columns:minmax(0,4fr) minmax(48px,1fr);gap:9px;padding:2px 0}
.aw-v .v-tray{display:grid;gap:6px;padding:0 6px 10px;background:#e2f2e9;border-radius:12px;box-shadow:inset 0 -2px 0 #aec9bd}
.aw-v .v-tray:last-child{background:#fff0cd;box-shadow:inset 0 -2px 0 #e4c194}
.aw-v .v-tray .v-team{border:0;box-shadow:none;font-size:13px;color:#086153;background:transparent;padding:0;min-height:32px;border-radius:6px}
.aw-v .v-tray:last-child .v-team{color:#814916}
.aw-v .v-tray .v-grid{gap:9px 5px}
.aw-v .v-tray .v-coin{position:relative;display:grid;place-items:center;border-radius:9px;min-height:clamp(43px,13cqw,58px);font-size:clamp(13px,4cqw,18px);letter-spacing:-.04em;font-weight:1000;background:linear-gradient(155deg,#158b79,#00685f);border:1px solid #055a53;color:white;text-shadow:0 1px #144640;box-shadow:0 4px #054e4a,0 6px 4px #093c3535,inset 0 2px 0 #ffffff60;padding:2px;transform-origin:center bottom}
.aw-v .v-tray:last-child .v-coin{background:linear-gradient(155deg,#ffdf7c,#ffb347);color:#583607;text-shadow:0 1px #fff3c2;box-shadow:0 4px #b67021,0 6px 4px #58360730,inset 0 2px 0 #ffffffa0;border-color:#d69537}
.aw-v .v-tray .v-coin:before{content:'';position:absolute;inset:3px;border:1px solid #fff7ce60;border-radius:6px}
.aw-v .v-tray .v-coin[aria-pressed=true]{transform:translateY(-4px) rotate(-3deg);box-shadow:0 4px #163548,0 8px 5px #16354830;outline:2px solid #163548}
.aw-v .v-coin[aria-pressed=true]:after{content:'✓';position:absolute;right:-4px;top:-5px;background:#fffdf4;border:1px solid #163548;color:#163548;text-shadow:none;border-radius:50%;font-size:12px;width:17px;height:17px;display:grid;place-items:center}
.aw-v .v-mail{display:block;position:relative;border:1px solid #c9af83;border-radius:7px;padding:6px;background:repeating-linear-gradient(128deg,#1b676a 0 9px,#fff6df 9px 15px,#c35e45 15px 24px,#fff6df 24px 30px);box-shadow:0 3px 0 #d1ba93,0 6px 12px #7148251c;text-align:left}
.aw-v .v-letter{position:relative;display:block;overflow:hidden;padding:12px;background:linear-gradient(145deg,#f7e9cb,#fff9e4 46%,#ffeec9);border-radius:3px;border:1px solid #ebd4a6;color:#443828;line-height:1.26}
.aw-v .v-letter:before{content:'';position:absolute;top:48%;left:0;width:100%;height:55%;background:linear-gradient(30deg,#d7b87758,transparent 45%),linear-gradient(-30deg,#b8945940,transparent 40%);clip-path:polygon(0 0,50% 93%,100% 0,100% 100%,0 100%);pointer-events:none}
.aw-v .v-letter svg{position:absolute;top:6px;right:8px;width:98px;height:auto}
.aw-v .v-from{display:block;min-height:52px;margin-right:96px;font-size:11px;font-weight:1000;color:#956036;letter-spacing:.09em}
.aw-v .v-from b{display:block;font-size:15px;letter-spacing:0;color:#24484c}
.aw-v .v-address{display:block;margin-top:4px;font-size:15px;font-weight:850;position:relative}
.aw-v .v-address b{display:block;font-size:19px;font-family:Kalam,cursive;margin-top:4px;color:#1d5161}
.aw-v .v-mail[aria-pressed=true]{padding:6px;background:#efe2b7;border-color:#d6bd75}
.aw-v .v-slip{display:grid;background:repeating-linear-gradient(to bottom,#fffef9 0 23px,#e0e9e7 23px 24px);padding:12px;gap:5px;animation:slide .2s both}
.aw-v .v-slip strong{font-size:21px;color:#05665b}
.aw-v .v-slip small{letter-spacing:.08em;color:#346b6a;font-size:12px}
.aw-v .v-person{width:22px;height:29px;flex-shrink:1}
.aw-v .v-portraits{display:flex;gap:3px;align-items:center;justify-content:center}
.aw-v .v-badge{display:flex;align-items:center;gap:13px;background:#fffdf7;overflow:hidden;padding:0;text-align:left;justify-content:flex-start}
.aw-v .v-badge svg{width:66px;height:74px;flex:none;padding:12px 10px;background:#ddeee7}
.aw-v .v-badge small{display:block;margin:2px 0;font-size:12px;color:#096458}
.aw-v .v-box{position:relative;display:grid;gap:3px;background:linear-gradient(90deg,#d79c53 0 38%,#ffe6ac 38% 62%,#d79c53 62% 100%);border:1px solid #ab7131;border-bottom:5px solid #b67735;border-radius:6px;padding:8px 3px;box-shadow:inset 0 3px #f0c883,0 2px #5c4c3520}
.aw-v .v-box b{font-size:13px;background:#fff9e7;padding:3px 7px;border-radius:4px}
.aw-v .v-box[aria-pressed=true]{background:#87cfb2;transform:translateY(-2px)}
.aw-v .v-meter{display:grid;gap:5px;font-size:13px;width:100%;text-align:left;justify-content:stretch}
.aw-v .v-caption{display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap}
.aw-v .v-bar{display:flex;height:16px;background:#dfe9e3;position:relative;border-radius:6px;box-shadow:inset 0 1px 3px #103e4333}
.aw-v .v-bar>i{display:block;height:100%;background:#138c79;border-radius:inherit;transition:width .22s}
.aw-v .v-bar>i+ i{border-radius:0 6px 6px 0;background:#ffc254}
.aw-v .v-bar .v-mark{position:absolute;width:3px;height:24px;top:-4px;background:#ad4226;border:1px solid #893518}
.aw-v .v-bar .v-mark:before{content:'';position:absolute;top:-1px;left:-3px;border:4px solid transparent;border-top:5px solid #ad4226}
.aw-v .v-times{display:grid;gap:5px}
.aw-v .v-range{display:grid;grid-template-columns:minmax(74px,26%) 1fr;align-items:center;font-size:13px;gap:6px}
.aw-v .v-range>span{display:grid;grid-template-columns:repeat(19,1fr);height:18px;position:relative;border-radius:6px;background:repeating-linear-gradient(90deg,#e1e8e1 0 calc(100% / 19 - 1px),#fff calc(100% / 19 - 1px) calc(100% / 19))}
.aw-v .v-range i{grid-row:1;background:#248c7bc9;border-radius:4px}
.aw-v .v-range em{grid-row:1;height:18px;place-self:center;z-index:1;width:4px;border-radius:2px;background:#7d3e26;box-shadow:0 0 0 2px #fff3c2}
.aw-v .v-folder{position:relative;border:1px solid #e8c370;background:#ffe5a1;box-shadow:0 3px 0 #d4a75a;border-radius:0 9px 9px 9px;display:grid;gap:3px;justify-content:stretch;margin:9px 0 2px;font-size:13px}
.aw-v .v-folder:before{content:'';position:absolute;top:-8px;left:-1px;height:9px;width:52%;background:#e8c370;border-radius:6px 6px 0 0}
.aw-v .v-folder b{display:block;background:#fffaf0;border-radius:5px;padding:3px 4px}
@container (max-width:319px){.aw-v .v-folder{padding:6px 2px;font-size:12px}.aw-v .v-grid[style="--n:5"] button{font-size:12px;padding-inline:1px}.aw-v .v-mat b{font-size:12px}.aw-v .v-tag{font-size:11px}.aw-v .v-calendar small{font-size:11px}.aw-v .v-calendar,.aw-v .v-flow .v-entry{font-size:12px}.aw-v .v-flow{gap:3px}.aw-v .v-tray{padding-inline:3px}.aw-v .v-tray .v-grid{gap:9px 3px}.aw-v .v-tray .v-team{font-size:12px}.aw-v .v-mat,.aw-v .v-record,.aw-v .v-frac,.aw-v .v-entry,.aw-v .v-calendar{font-size:13px}.aw-v .v-from{margin-right:72px}.aw-v .v-letter svg{width:78px}.aw-v .v-entry{padding-inline:2px}.aw-v .v-mat{gap:4px}.aw-v .v-chip{font-size:12px;padding:2px 4px}}
`;

  // All exercises are optional manipulatives. Grading and progression stay in the host.
  const txt=s=>s?`<div class="v-text">${s}</div>`:'';
  const tip=s=>`<div class="v-live" role="status" aria-live="polite">${s}</div>`;
  const grid=(n,a)=>`<div class="v-grid" style="--n:${n}">${a.join('')}</div>`;
  const cols=(...a)=>grid(a.length,a);
  const chip=s=>`<span class="v-chip">${s}</span>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const btn=(text,cls='v-entry',op='check',arg='',label='')=>`<button type="button" class="${cls}" data-v="${op}" data-k="${arg}" ${label?`aria-label="${label}"`:''} aria-pressed="false">${text}</button>`;
  const box=(title,content,help)=>`<div class="v-tag">${title}</div>${content}${help?tip(help):''}`;
  const records=(items,op='check')=>`<div class="v-list">${items.map(([left,right],i)=>btn(`<span>${left}</span><strong>${right||''}</strong>`,'v-record',op,i)).join('')}</div>`;
  const matrix=(head,rows,op='check')=>`<div class="v-mat" style="--n:${head.length}">${head.map(s=>`<b>${s}</b>`).join('')}${rows.map(([row,...vals],i)=>`<span class="v-label">${row}</span>`+vals.map((v,j)=>v?btn(v,'',op,i+','+j,`${row}, ${head[j+1]}, ${v}`):'—').join('')).join('')}</div>`;
  const person=(color='#117c71')=>`<svg class="v-person" aria-hidden="true" viewBox="0 0 24 30"><path fill="${color}" d="M1 28q0-11 11-11t11 11z"/><circle cx="12" cy="10" r="8" fill="#edb47f"/><path d="M4 11Q1 1 12 1q10 0 8 10L14 6Q7 10 4 9" fill="#423330"/><path stroke="#253549" stroke-width="1.6" stroke-linecap="round" d="M9 10v1m6-1v1m-5 3q2 2 4 0"/></svg>`;
  const portraits=(n,all=false)=>`<div class="v-portraits">${repeat(n,i=>person(i&&!all?'#d17b48':'#117c71')).join('')}</div>`;
  const each=(list,op='check',cls='v-entry')=>list.map((t,i)=>btn(t,cls,op,i));
  const calendar=(items,columns=items.length)=>grid(columns,each(items.map(([caption,date])=>`<small>${caption}</small>${date}`),'check','v-calendar'));
  const bar=(name,amount,v,max,threshold,op='check',id=0)=>btn(`<span class="v-caption"><span>${name}</span><strong>${amount}</strong></span><span class="v-bar" aria-hidden="true"><i style="width:${100*v/max}%"></i>${threshold?`<span class="v-mark" style="left:${100*threshold/max}%"></span>`:''}</span>`,'v-meter',op,id);
  const note=s=>`<div class="v-frac">${s}</div>`;
  
  

  function mail(){
    const stamp=`<svg viewBox="0 0 126 76" aria-hidden="true"><g transform="rotate(7 93 36)"><path d="M68 6H119V68H68Z" fill="#fffef9" stroke="#e4c391" stroke-width="3" stroke-dasharray="3 2"/><path d="M72 10H115V64H72Z" fill="#117469"/><circle cx="90" cy="30" r="13" fill="#ffcc68"/><path d="M72 46l8-10 7 9 7-18 8 18 4-6 9 8v8H72ZM94 15l-2 20h4Z" fill="#fffaea"/><text x="93" y="62" text-anchor="middle" font-size="7" font-weight="900" fill="white">THAILAND</text></g><g stroke="#82483a" fill="none" opacity=".76" transform="rotate(-11 40 40)"><circle cx="39" cy="39" r="26" stroke-width="2"/><circle cx="39" cy="39" r="22"/><path stroke-width="2" d="M61 32q13-7 26 0t27 0M61 39q13-7 26 0t27 0M61 46q13-7 26 0t27 0"/><text x="39" y="36" text-anchor="middle" font-size="10" fill="#82483a" stroke="none">BKK</text><text x="39" y="48" text-anchor="middle" font-size="8" fill="#82483a" stroke="none">MAIL</text></g></svg>`;
    return box('Incoming mail',btn(`<span class="v-letter">${stamp}<span class="v-from">TO<b>Sunbeam Printing</b></span><span class="v-address">Please pay to keep your team insured for the coming month.<b>฿8,000 due on Monday</b></span></span><span class="v-slip" hidden><small>ASIANWIDE INSURANCE</small><b>Sunbeam Printing</b><span>One month of group coverage</span><strong>฿8,000</strong><span>Payment due Monday</span></span>`,'v-mail','mail'),'Tap the envelope to read the slip inside.');
  }
  function tiles(split){
    const tray=(name,count,payer)=>`<div class="v-tray">${btn(name,'v-team','tray',payer,'Select all '+name+' tiles')}${grid(count/2,repeat(count,i=>btn(split?'⅒':'฿100','v-coin','piece',payer,`${name} tile ${i+1}, ${split?'one tenth':'฿100'}`)))}</div>`;
    return box(split?'Approved bill · ฿2,500':'One bill · Ten ฿100 tiles',
      txt(split?'The plan pays 80%. The member pays the rest. Each tile is one tenth of the clinic bill. No extra charges apply.':'Teal tiles show what the plan paid. Gold tiles show what the member paid.')+
      `<div class="v-tiles">${tray('Plan',8,'plan')}${tray('Member',2,'member')}</div>`,'Tap individual tiles to count them, or tap a group name to pick up that set.');
  }

  // A 19-month strip runs from October 2026 through April 2028.
  function windows(n){
    const bands=(name,from,to,lane)=>`<div class="v-range"><b>${name}</b><span><i style="grid-column:${from+1}/${to+2}"></i><em data-lane="${lane}" hidden></em></span></div>`;
    const common=bands('Care',3,14,0);
    const [title,detail,rows,visits]={
      51:['2027 · Two terms','Both cover care in 2027. Specific payments end 31 Dec 2027. Aggregate payments end 31 Mar 2028. File both by 30 Apr 2028.',common+bands('Specific pay',3,14,1)+bands('Group pay',3,17,1),[['Visit','3 Dec 2027','8 Feb 2028','14,16']]],
      52:['12/12 · Calendar year','Both service and payment must fall between 1 Jan and 31 Dec 2027.',common+bands('Paid',3,14,1),[['A','30 Dec 2026','2 Jan 2027','2,3'],['B','2 Jan 2027','31 Dec 2027','3,14'],['C','29 Dec 2027','5 Jan 2028','14,15']]],
      53:['12/15 · Aggregate term','Care in Jan–Dec 2027. Payments in Jan 2027–Mar 2028.',common+bands('Paid',3,17,1),[['A','Jan 2028','Feb 2028','15,16'],['B','Dec 2027','Apr 2028','14,18'],['C','Nov 2027','Mar 2028','13,17']]],
      54:['2027 · Two offers','A, 15/12. Care Oct 2026–Dec 2027, paid in 2027. B, 12/15. Care in 2027, paid Jan 2027–Mar 2028.',bands('A · Care',0,14,0)+bands('A · Paid',3,14,1)+bands('B · Care',3,14,0)+bands('B · Paid',3,17,1),[['Visit','Dec 2026','Jan 2027','2,3']]]
    }[n];
    const controls=visits.map(([code,care,paid,period])=>btn(`${chip(code)}<span>Care ${care}</span><strong>Paid ${paid}</strong>`,'v-record','plot',period)).join('');
    return box(title,txt(detail)+`<div class="v-times"><div class="v-range" aria-hidden="true"><span style="display:block;height:auto;background:none"></span><div class="v-caption"><small>Oct ’26</small><small>2027</small><small>Apr ’28</small></div></div>${rows}</div>`+controls+(n===51?note('Filed 12 Mar 2028 · Deadline 30 Apr 2028'):''),
      'Tap a visit to plot its dates. Each box is a month. Compare the marks with the teal periods.');
  }

function more(n){
  switch(n){
    case 11:return box('Clinic statement',records([['Original bill','฿6,400'],['Allowed amount','฿5,100'],['Plan paid','฿4,000'],['Member owes','฿1,100']]),'Mark the two figures that show what the clinic billed and what it was allowed to charge.');
    case 13:return box('Benefit card · Clinic',cols(...each(['Consultation<b>฿150</b><small>Flat copay</small>','Lab work<b>15%</b><small>Member share</small>']))+
      note('Lab work only today · ฿1,200 allowed. He has already met his deductible.'),'Tap the benefit that matches today’s service.');
    case 14:return box('Annual out-of-pocket maximum',bar('Already counted','฿7,700 of ฿8,000',7700,8000)+
      records([['Today’s share before the cap','฿850'],['Extra room upgrade outside the plan','฿400']]),'Which charge counts toward the limit? Mark that one before adding the other.');
    case 15:return box('Clinic directory · Physiotherapy',txt('Network clinics only, starting 1 April. The plan excludes massage. Three of four visits in the shared therapy allowance have been used this year.')+
      grid(4,each(['Used','Used','Used','Open'],'check','v-calendar')),'Each ticket is good for one therapy visit. Tap any that are still available.');
    case 19:return box('Quarterly claims · ฿63,000',txt('The broker needs the cost per member per month (PMPM).')+cols(...each(['<b>60</b>employee-months','<b>90</b>member-months'])),'Mark the count that matches the requested unit before you divide.');
    case 21:return box('River Press · Mail received 4 June',txt('“Please quote group medical for 1 September. Include two deductible options. We need both proposals by 19 July.”')+
      calendar([['Received','4 Jun'],['Proposals','19 Jul'],['Start','1 Sep']]),'Tap a calendar card to flag the date you need to remember.');
    case 23:return box('HR files · K-81',txt('We need the approved second-quarter census for K-81.')+
      records([['2 Jul · HR sent K-81 Q2','v1'],['5 Jul · HR approved K-81 Q2 (replaces v1)','v2'],['6 Jul · HR sent K-18 Q2','v3']]),'Mark any files you can rule out. Check the group ID as carefully as the version.');
    case 24:return box('AsianWide · Group medical guide',note('Current file · 205 enrolled employees')+
      records([['50–200','Routine review'],['201–400','Manager referral'],['401 or more','Outside program']]),'Tap a range to flag it before choosing where to route the request.');
    case 25:return box('Paid claims · Spring report',calendar([['March','Complete'],['April','Blank'],['May','Complete']])+txt('The signed benefit schedule is already in the file.'),'Mark any month you need to ask about. A blank might mean several things.');
    case 28:return box('July payments · Separate categories',records([['Inpatient','฿96,000'],['Outpatient','฿41,000'],['Prescriptions','฿18,000']])+note('Reported total · ฿159,000'),'Check off each category as you add it. Compare your sum with the reported total.');
    case 30:return box('Attachment tray · Internal file',txt('The broker needs paid costs by quarter. Only quarterly group totals may be shared.')+
      grid(2,each(['Names','Coded IDs','Diagnoses','Quarterly group totals'])),'Select the fields you would include in the outgoing copy.');
    case 33:return box('Cost comparison',matrix(['Period','Claims per member-month','Cost per claim'],[['Last year','0.12','฿1,500'],['This year','0.12','฿1,800']]),'Mark the figures for the year you’re reporting.');
    case 35:return box('Two years of claims',bar('Year 1 · ฿400 PMPM','100 member-months',100,300)+bar('Year 2 · ฿600 PMPM','300 member-months',300,300),'The longer bar represents more member-months. Mark each period as you work through its cost.');
    case 36:return box('Fully insured · Six months',matrix(['Tier','Contracts','Monthly rate'],[['Employee only','10','฿900'],['Family','4','฿2,000']])+txt('Both rates and enrollment are fixed for all six months.'),'Mark the inputs for each tier before combining them.');
    case 39:return box('Cash calendar',calendar([['Wed · Claim','฿420,000'],['Wed · Fee','฿20,000'],['Fri · Repaid','฿250,000']])+txt('Friday’s reimbursement is confirmed. No new funds arrive before then.'),'Mark every payment that has to go out before the reimbursement arrives.');
    case 46:return box('Signed group contract',txt('Only medical and prescription costs count. There are no other adjustments.')+records([['Medical','฿370,000'],['Prescriptions','฿60,000'],['Dental','฿40,000']]),'Mark the items the contract allows, then add those amounts.');
    case 49:return box('Monthly factor · ฿1,000 per employee',bar('First six months','90 employees each month',90,100)+bar('Last six months','100 employees each month',100,100)+note('Annual minimum · ฿1,160,000'),'Work through the two periods separately. Then compare their total with the minimum.');
    case 55:return box('Change of carrier',records([['Old policy · 2027 care','Paid by 31 Dec 2027'],['New policy · 2028 care','Paid in 2028']])+calendar([['Service','20 Dec 2027'],['Paid','8 Jan 2028']])+txt('An unsigned email mentions an extension.'),'Check both dates against each policy. Which documents can you rely on?');
    case 59:return box('Year-end settlement',records([['August advance','฿120,000'],['October advance','฿80,000']])+note('Final annual benefit · ฿175,000')+txt('The employer must return any overpayment.'),'Mark each advance once as you compare payments with the final benefit.');
    case 70:return box('Sunbeam · Voluntary enrollment',bar('Elected the benefit','42 of 100 eligible',42,100,60,'check')+txt('The red mark shows the 60% participation requirement for standard pricing. Exceptions go to Actuarial.'),'Tap to mark the enrollment check once you have compared the two figures.');
    case 71:return box('Ceramic Works · 28 February snapshot',calendar([['Service','12 Jan'],['Paid','8 Feb']])+txt('The plan uses the service date as its incurred date.'),'Mark the date for each report separately.');
    case 75:return box('Same membership and benefits',bar('April · ฿98,000 paid','99% complete',99,100)+records([['May · ฿54,000 paid','Billing backlog']])+txt('May has no reliable completion estimate.'),'Mark the results you can meaningfully compare.');
    case 78:return box('From one midpoint to the next',txt('Starting cost ฿1,000 per member per month. Annual trend is 8%.')+calendar([['Experience','Jul 2026'],['One year on','Jul 2027'],['Forecast','Jul 2028']]),'Starting at the first card, mark a new date after each year of growth.');
    case 80:return box('Central forecast · ฿1 million',txt('Each scenario changes just one assumption.')+
      records([['Visits','฿960,000 – ฿1,040,000'],['Prices','฿880,000 – ฿1,120,000'],['Enrollment','฿990,000 – ฿1,010,000']]),'Mark each range as you subtract the low estimate from the high estimate.');
    case 82:return box('Moon Bakery · ฿500 PMPM',bar('First six months','200 members',200,240)+bar('Next six months','240 members',240,240),'Each band shows the monthly headcount. Mark each half as you calculate its exposure.');
    case 85:return box('Monthly target · ฿50,000',matrix(['Tier','Contracts','Rate'],[['Single','30','฿999'],['Family','10','฿1,998']])+note('Employer funds 60% · Employees fund 40%'),'Mark the figures needed to check the total price before splitting the bill.');
    case 89:return box('Two equally likely years',txt('Full aggregate reimbursement above ฿2 million. No cap.')+matrix(['Year','Eligible','Specific paid'],[['A','฿2.8 million','฿400,000'],['B','฿1.9 million','฿0']]),'Mark one year at a time. Only combine the results after checking each threshold.');
    case 95:return box('One eligible claimant · ฿800,000',txt('Both options reimburse the full excess. No other costs apply.')+
      matrix(['Option','Threshold','Premium'],[['A','฿500,000','฿200,000'],['B','฿650,000','฿150,000']]),'Mark one row at a time. Keep the price of coverage beside the cost the employer retains.');
    case 96:return box('Service windows · January to December',txt('A accepts payments through the following March. B ends payments in December and costs 6% less.')+calendar([['Service','December'],['Paid','Following February']]),'Follow the two dates through each offer.');
    case 107:return box('Specific threshold · Confirmation due today',records([['Accepted quote','฿1,000,000'],['Issued schedule','฿100,000']]),'Tap each figure as you read it aloud. Do they match?');
    case 110:return box('Review date · 10 April',txt('The monthly rate was ฿400 per enrolled employee. No other charges apply. A correction came in on 14 April.')+calendar([['Roster · 85','8 Apr'],['Decision','10 Apr'],['New count · 90','14 Apr']]),'Tap only the records available on the day of the original review.');
    case 113:return box('Network exposure',txt('Eight of ten groups share a hospital network. The network proposes a large fee increase. The forecast assumes fees stay flat.')+
      grid(5,each(repeat(10,i=>i<8?'Same':'Other'),'count')),'Mark the groups that could feel the effects of the same fee change.');
    default:return '';
  }
}
function scene(n){
    switch(n){
      case 1:return mail();
      case 2:return box('Lotus Books · Reception',btn(`${person()}<span><small>VISITOR PASS</small>Outside specialist<br>Role to confirm</span>`,'v-badge','pass')+txt('Lotus Books hired this visitor to gather prices from three insurers. They’re at Reception to pick up our offer.'),'Tap the badge to check the visitor’s assignment.');
      case 3:return box('Visit 187 · Claim log',records([['Care','Provided'],['Claim','Submitted'],['Eligibility check','Pending'],['Payment','None issued']]),'Tap each completed step. Where does the work stop?');
      case 4:return box('Policy calendar · 2027',txt('Original term 1 Jan–31 Dec 2027. Cancellation takes effect at 00:00 on 1 September. No renewal or replacement.')+
        grid(4,each('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),'check','v-calendar')),'Tap the months you think were covered before cancellation.');
      case 5:return box('Canal Bakery · Friday transfer',txt('Every Friday, the bakery adds money to a claims account. An outside company pays bills from that account.')+
        `<div class="v-flow">${each(['Bakery','Account','Payer'],'route').join('<i aria-hidden="true">→</i>')}</div>`+
        note('If claims rise, the bakery has to top up the account.'),'Tap each stop to trace the money.');
      case 6:return tiles(false);
      case 7:return box('Courier receipt · ฿1,440',txt('Six deliveries at the same price. The manager expects a little over ฿200 per delivery.')+
        grid(3,each(repeat(6,i=>`<b>Box ${i+1}</b>`),'count','v-box')),'Count the boxes, then split the receipt evenly.');
      case 8:return tiles(true);
      case 9:return box('Compare the plan shares',bar('Old share','50%',50,100,null,'base')+bar('New share','60%',60,100,null,'base',1)+note('The change is 10 percentage points.'),'Tap the share you want to use as your starting point.');
      case 10:return box('Invoice · ฿125.45 per employee each month',txt('The same eight employees were enrolled for all three months. Round only the final invoice to the nearest baht.')+
        records([1,2,3].map(i=>['Month '+i,portraits(8,true)+'<small>8 employees</small>'])),'Check off each month as you count it.');
      case 12:return box('Deductible · ฿5,000 each year',txt('The deductible resets on 1 January.')+
        bar('Last December','฿1,100',1100,5000,null,'bucket',1100)+bar('This January','฿1,400',1400,5000,null,'bucket',1400)+bar('This March','฿900',900,5000,null,'bucket',900)+
        `<div class="v-bar"><i data-fill style="width:0%"></i></div>`,'Tap the credits you think belong in this year’s deductible. Watch the lower bar fill.');
      case 16:return box('Enrollment census',cols(...each(['Eligible<br>employees','Enrolled<br>employees','Covered<br>dependents'].map((s,i)=>person(['#5d88b5','#08756a','#c7753f'][i])+`<b>${[50,42,19][i]}</b><small>${s}</small>`))),'Tap the groups you would count for coverage. Watch for people listed in two groups.');
      case 17:return box('Employee badges',cols(...each(['Alone','With spouse','With two children'].map((s,i)=>`<b>Employee ${'ABC'[i]}</b>${portraits(i+1)}<small>${s}</small>`))),'Tap each household once as you choose its billing tier.');
      case 18:return box('First quarter · Roster',txt('Members include employees and their dependents.')+matrix(['Month','Employees','Members'],[['Jan','12','21'],['Feb','12','23'],['Mar','15','27']]),'Tap the numbers for the column you need, one month at a time.');
      case 20:return box('May · Four entries on each list',matrix(['Line','Roster','Invoice'],[1,2,3,4].map(i=>['#'+i,'E0'+i,'E0'+(i===3?2:i)])),'Tap one roster ID and one matching invoice ID at a time. Which pair can’t you finish?');
      case 22:return box('Submission · Six items required',txt('One month has unusually high costs. Check what arrived before asking for the missing item.')+
        records(['Census','Plan summary','Monthly claim totals','Current rates','Requested terms'].map(n=>[n,'Received']),'count'),'Mark each item as you check it against the request.');
      case 26:return box('Paid claims · Year to date',bar('January','฿30,000',30,65)+bar('February','฿44,000',44,65)+bar('March','฿65,000',65,65),'Tap the two snapshots you need. Each bar includes all earlier months.');
      case 27:return box('Payment ledger',records([['T41 · Original','+฿7,000'],['T42 · Reversal of T41','−฿7,000'],['T43 · Replacement','+฿5,800'],['T44 · Separate visit','+฿1,200']]),'Try marking a payment and its reversal as a pair. Keep the signs when adding.');
      case 29:return box('Visit record',calendar([['Service','28 Feb'],['Received','4 Mar'],['Processed','29 Mar'],['Payment issued','2 Apr']],2),'Tap the date stamp you would use in a paid-claims report.');
      case 34:return box('Five claims · Received in payment order',grid(3,each([300,8000,400,200,350].map(v=>'฿'+v.toLocaleString('en-US')),'swap')),'Arrange the receipts from smallest to largest. Tap two amounts to swap their positions.');
      case 42:return box('Medical · 2027',txt('Only 2027 payments qualify.')+
        records([['P17 · Dec 2026','฿30,000'],['P17 · Jan 2027','฿95,000'],['P18 · Mar 2027','฿87,000'],['P17 · Apr 2027','฿140,000']]),'Tap the rows that match both the person and the year.');
      case 43:return box('P06 · Specific cover',txt('The policy reimburses 100% above ฿500,000. No cap or earlier payment.')+
        bar('Annual eligible cost','฿680,000',680,680,500,'layer')+note('The red line marks the attachment point.'),'Tap the bar to separate the amount below the threshold from what crosses it.');
      case 45:return box('One person · ฿650,000 eligible',txt('Both options reimburse every baht above the threshold with no cap.')+
        bar('A · Threshold','฿400,000',650,800,400,'layer')+bar('B · Threshold','฿800,000',650,800,800,'layer'),'Red lines mark the thresholds. Both bars show the same cost. Tap each to compare the two layers.');
      case 51:case 52:case 53:case 54:return windows(n);
      case 65:return box('Gap benefit · Eligible expense ฿4,600',txt('The event maximum is ฿3,000. The family total already includes this person.')+
        bar('Person used','฿3,700 of ฿6,000',3700,6000)+bar('Family used','฿8,400 of ฿10,000',8400,10000),'Each bar has its own limit. Tap each one as you calculate the amount still available.');
      case 73:return box('Cumulative paid · Month-end snapshots',matrix(['Care','Jan','Feb','Mar'],[['Jan','฿40,000','฿72,000','฿85,000'],['Feb',null,'฿38,000','฿64,000']]),'Each row follows one month of care. Tap two values to compare payments over time.');
      case 74:return box('Orchid Textiles · May care',txt('฿360,000 paid so far. The estimate says payments are 90% complete.')+
        grid(5,repeat(10,i=>btn(i<9?'Paid':'?','v-entry','count',i))),'Each piece is one tenth of the estimated total. Select the pieces already paid.');
      case 79:return box('Next year · Cost per member-month',txt('Group experience is ฿1,400. The comparable benchmark is ฿1,000. The approved group weight is 30%.')+
        grid(5,repeat(10,i=>btn('Ref.','v-entry','weight',i))),'Each piece represents 10%. Tap to switch a piece from the reference to the group.');
      case 86:return box('One person · 100% above ฿700,000',txt('A is constant. The two years shown for B are equally likely. Both average ฿600,000.')+
        bar('A · Every year','฿600,000',600,1000,700,'layer')+bar('B · Low year','฿200,000',200,1000,700,'layer')+bar('B · High year','฿1,000,000',1000,1000,700,'layer'),'Tap a possible year. The red line marks where coverage starts.');
      case 87:return box('One person · 100% above ฿400,000',txt('All costs shown qualify. There is no benefit cap.')+
        bar('75% chance','฿200,000',200,1200,400,'layer')+bar('25% chance','฿1,200,000',1200,1200,400,'layer'),'Tap each outcome first. The red line shows the threshold. Then weight each excess by its chance.');
      case 108:return box('Outpatient amendment',txt('Original limit ฿1,500 per visit. The new limit is ฿2,200 for services from 1 July. Eligible cost ฿2,000. No other limits.')+
        calendar([['Service','30 Jun'],['New limit','1 Jul'],['Paid','4 Jul']]),'Tap the dates you would compare to choose the right version.');
      case 111:return box('Portfolio · Same product and period',txt('The two groups use the same valuation basis.')+
        matrix(['Group','Claims','Premium'],[['A','฿80,000','฿100,000'],['B','฿200,000','฿400,000']]),'Mark one column at a time. Keep the two totals separate.');
      case 115:return box('Three files · It’s 10:00',txt('The folders show when each file is due. Sending a referral takes one minute. The senior reviewer can only start after receiving it.')+
        cols(...each(['<b>A · 10:08</b>Approval<br>7 min after referral','<b>B · 10:10</b>Routine<br>3 min','<b>C</b>Archive<br>Tomorrow'],'order','v-folder')),'Tap the folders in the order you would start them.');
      case 120:return box('Training desk · ฿72,000 in paid claims',txt('The recruit used June’s count for all three months. Here’s the original employee roster.')+
        cols(...each(['April','May','June'].map((m,i)=>`<b>${m}</b><strong>${[18,18,24][i]}</strong><small>employees</small>`))),'Tap each month as you count its employees. Compare your approach with the recruit’s.');
      default:return more(n);
    }
  }
export function visual(num){
  if(!Number.isInteger(num))return '';
  const inside=scene(num);
  return inside?'<div class="aw-v" data-lesson="'+num+'"><style>'+css+'</style>'+inside+'</div>':'';
}
export function wireVisual(root,num){
  if(!root||!Number.isInteger(num))return;
  const sel=`.aw-v[data-lesson="${num}"]`;
  const v=root.matches?.(sel)?root:root.querySelector(sel);
  if(!v)return;
  const live=v.querySelector('.v-live'),hint=live.textContent;
  const by=op=>[...v.querySelectorAll(`[data-v="${op}"]`)];
  const on=el=>el.getAttribute('aria-pressed')==='true';
  const press=(el,set)=>el.setAttribute('aria-pressed',String(set));
  const sum=op=>by(op).filter(on).length;
  const say=s=>{live.textContent=s||hint};
  let order=[];
  v.onclick=e=>{
    const el=e.target.closest('button[data-v]');
    if(!el||!v.contains(el))return;
    e.stopPropagation();
    const {v:op,k}=el.dataset;
    const value=!on(el);
    press(el,value);
    if(op==='mail'){
      v.querySelector('.v-letter').hidden=value;v.querySelector('.v-slip').hidden=!value;
      say(value?'The slip is open. Which tray would you use? Tap the slip to close it.':'');
    }else if(op==='pass'){
      say(value?'“I’m here for Lotus Books. I’ll compare all three insurers’ offers and take them back to the owner.”':'');
    }else if(op==='route'||op==='base'){
      by(op).filter(b=>el!==b).forEach(b=>press(b,false));
      const hints=op==='route'?['The bakery deposits money from its own budget.','This account holds the bakery’s money for claims.','The outside processor uses that money to pay approved claims.']:['Your selected base is the original 50% share.','This is the new share. Which amount were you starting from?'];
      say(value?hints[+k]:'');
    }else if(op==='piece'||op==='tray'){
      const groups=by('tray').map(group=>{
        const pieces=by('piece').filter(p=>p.dataset.k===group.dataset.k);
        if(op==='tray'&&group===el)pieces.forEach(p=>press(p,value));
        const n=pieces.filter(on).length;
        press(group,n===pieces.length);
        return n;
      });
      say(groups[0]+groups[1]?`Tiles in hand · Plan ${groups[0]} · Member ${groups[1]}. Tap again to put them back.`:'');
    }else if(op==='order'){
      order=value?[...order,'ABC'[+k]]:order.filter(i=>i!=='ABC'[+k]);
      say(order.length?'Your order  '+order.join(' → ')+'. Tap again to remove a folder.':'');
    }else if(op==='weight'){
      el.textContent=value?'Group':'Ref.';
      const n=sum(op);
      say(n?`Group weight ${n*10}% · Reference weight ${100-n*10}%. Match the approved group weight.`:'');
    }else if(op==='count'){
      const n=sum(op);
      say(n?`Marked ${n} of ${by(op).length}. Tap again to unmark.`:'');
    }else if(op==='bucket'){
      const amount=by(op).filter(on).reduce((a,b)=>a+Number(b.dataset.k),0);
      v.querySelector('[data-fill]').style.width=amount/50+'%';
      say(amount?'Teal shows the credits you marked. Are they all in the same year?':'');
    }else if(op==='check'){
      const n=sum(op);
      say(n?`${n} marked. ${hint}`:'');
    }else if(op==='layer'){
      const mark=el.querySelector('.v-mark'),bar=el.querySelector('.v-bar i');
      const split=Math.min(100,parseFloat(mark.style.left)*100/parseFloat(bar.style.width));
      bar.style.background=value?`linear-gradient(90deg,#138c79 ${split}%,#ffbf4c ${split}%)`:'';
      say(sum(op)?'Teal stays below the threshold. If the cost crosses it, the extra portion turns gold.':'');
    }else if(op==='plot'){
      by(op).filter(b=>b!==el).forEach(b=>press(b,false));
      v.querySelectorAll('[data-lane]').forEach(pin=>{
        pin.style.gridColumn=String(1+Number(k.split(',')[pin.dataset.lane]));
        pin.hidden=!value;
      });
      say(value?'The dark marks are the visit dates. Check each against the relevant teal window.':'');
    }else if(op==='swap'){
      const other=by(op).find(b=>b!==el&&on(b));
      if(!other)return say(value?'Now tap a second receipt to swap the two.':'');
      const before=other.textContent;
      other.textContent=el.textContent;el.textContent=before;
      press(other,false);press(el,false);
      say('Swapped. Keep arranging from left to right, then continue on the next row.');
    }
  };
}
