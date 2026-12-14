// Independent practice desk. Nothing here changes the player's scored work.
const css = `
.awlab{display:grid;gap:12px;color:var(--ink);min-width:0;font-size:15px;line-height:1.4}
.awlab *{min-width:0}
.awlab button{font-size:14px;padding:6px 10px;min-height:44px;border-radius:12px;background:#ebf3ef;color:var(--ink)}
.awlab button[aria-pressed=true]{background:var(--teal);color:white}
.awlab :focus-visible{outline:3px solid #cd5712;outline-offset:2px}
.awlab nav{display:flex;gap:5px;flex-wrap:wrap}
.awlab nav button{flex:1 1 auto}
.awlab section{display:grid;gap:10px}
.awlab h3{font-size:20px;line-height:1.2;margin:0;font-weight:1000}
.awlab .hint{font-size:14px;color:#49616c}
.awlab label{display:grid;grid-template-columns:1fr auto;align-items:center;font-weight:900;column-gap:5px}
.awlab output{font-weight:1000;color:var(--teal);font-variant-numeric:tabular-nums}
.awlab input[type=range]{grid-column:1/-1;width:100%;accent-color:var(--teal);height:40px;background:transparent;appearance:auto;box-shadow:none;border:0;padding:0;margin:0;touch-action:pan-y}
.awlab .labresult{border:1px solid #dadfce;background:#fffdf6;padding:12px;border-radius:16px;display:grid;gap:10px}
.awlab .labresult strong{font-size:18px;font-weight:1000;line-height:1.25}
.awlab .labmath{background:#d9f4e7;color:#075747;border-radius:10px;padding:9px 10px;font-weight:900}
.awlab .labline{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px;font-weight:850}
.awlab .labbar{height:22px;display:flex;overflow:hidden;background:#e7ebe5;border-radius:7px;margin-top:3px}
.awlab .labtiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}
.awlab .labtiles button{padding:3px;min-height:50px;flex-direction:column;gap:0;background:var(--sun);font-size:13px;box-shadow:inset 0 -4px 0 #16354822}
.awlab .labtiles span{font-size:11px}
.awlab .labtiles button[aria-pressed=true]{background:var(--teal);color:white}
.awlab .labdates{display:grid;grid-template-columns:1fr 4fr 1fr;gap:2px;font-size:12px;text-align:center;font-weight:900}
.awlab .labmonths{display:grid;grid-template-columns:repeat(18,1fr);gap:1px}
.awlab .labmonths b{height:23px;display:grid;place-items:center;background:#e0e6e7;border-radius:3px;font-size:12px}
.awlab .labmonths b.in{background:#8dd7bd}
.awlab .labmonths b.mark{color:#fff;background:#b7442f}
.awlab .labmonths b.mark.in{background:var(--teal)}
.awlab .labdates small{font-size:11px}
`;

const money = n => '฿' + n.toLocaleString('en-US', {maximumFractionDigits:2});
const line = (name,v) => `<div class="labline"><span>${name}</span><b>${v}</b></div>`;
const math = s => `<div class="labmath">${s}</div>`;
const hint = s => `<div class="hint">${s}</div>`;
const colors = ['var(--teal)','var(--sun)','#8963bd'];
const bar = (values,total=values.reduce((a,b)=>a+b,0)) =>
  `<div class="labbar" aria-hidden="true">${values.map((v,i)=>`<span style="background:${colors[i]};width:${100*v/total}%"></span>`).join('')}</div>`;
const months = ['Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'];
const date = n => months[n] + ' ' + (n<3 ? 2026 : n<15 ? 2027 : 2028);

export function lab(root, chapter=0) {
  const names=['Split a bill','Roster','Stop-loss','Dates','Pricing'];
  const host=document.createElement('div');
  host.className='awlab';
  host.innerHTML=`<style>${css}</style><nav aria-label="Practice models">${names.map(s=>`<button type="button">${s}</button>`).join('')}</nav><section></section>`;
  root.replaceChildren(host);
  const body=host.querySelector('section');
  const tabs=[...host.querySelectorAll('nav button')];
  const tiles=Array.from({length:10},(_,i)=>i<8);
  const v={jan:20,feb:20,mar:25,specific:500000,group:900000,service:14,paid:16,claims:800000,target:80};
  const range=(key,label,min,max,step=1,fmt=String)=>{
    const el=document.createElement('label');
    el.innerHTML=`${label}<output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${v[key]}" aria-label="${label}">`;
    const input=el.querySelector('input');
    input.oninput=()=>{
      v[key]=Number(input.value);
      if(key==='service' && v.paid<v.service) v.paid=v.service;
      if(key==='paid' && v.service>v.paid) v.service=v.paid;
      refresh();
    };
    controls.push(()=>{
      input.value=v[key];
      input.setAttribute('aria-valuetext',fmt(v[key]));
      el.querySelector('output').textContent=fmt(v[key]);
    });
    body.append(el);
  };
  const title=(s,d)=>{body.innerHTML=`<h3>${s}</h3>`+hint(d);};
  let controls=[], draw, result;
  function refresh(){
    controls.forEach(fn=>fn());
    result.innerHTML=draw();
  }
  function open(i){
    tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    controls=[];
    if(i===0){
      title('Who pays the ฿1,000 bill?', 'Tap a ฿100 tile to move it between the plan and the member. Can you make the member share 30%? No other charges apply.');
      const grid=document.createElement('div');
      grid.className='labtiles';
      tiles.forEach((_,k)=>{
        const b=document.createElement('button');
        b.type='button';
        b.onclick=()=>{tiles[k]=!tiles[k];refresh();};
        controls.push(()=>{
          b.setAttribute('aria-pressed',String(tiles[k]));
          const who=tiles[k]?'Plan':'Member';
          b.setAttribute('aria-label',`Tile ${k+1}, ฿100 paid by ${who}. Switch payer`);
          b.innerHTML=`฿100<span>${who}</span>`;
        });
        grid.append(b);
      });
      body.append(grid);
      draw=()=>{
        const n=tiles.filter(Boolean).length;
        return line('Plan · '+n*10+'%',money(100*n))+bar([n,10-n])+line('Member · '+(10-n)*10+'%',money(100*(10-n)))+
        math(`${n} ÷ 10 = ${(n/10).toFixed(1)} = ${n*10}% plan share`)+hint(n===7?'Exactly! Three tiles leave ฿300 for the member.':'Each tile is one tenth of the bill. Both shares always add to 100%.');
      };
    }else if(i===1){
      title('The five new hires','Sunbeam paid ฿78,000 over three months. Move March enrollment up and see why using only the latest count changes the answer.');
      for(const [key,name] of [['jan','January'],['feb','February'],['mar','March']]) range(key,name,5,50);
      draw=()=>{
        const total=v.jan+v.feb+v.mar;
        return ['jan','feb','mar'].map(k=>`<div>${line(k.toUpperCase(),v[k]+' employees')}${bar([v[k]],50)}</div>`).join('')+
          math(`${v.jan} + ${v.feb} + ${v.mar} = ${total} employee-months<br>฿78,000 ÷ ${total} = ${money(78000/total)} PEPM`)+
          hint('Using March three times gives '+money(78000/(3*v.mar))+' per employee per month. '+(total===3*v.mar?'Here March equals the average enrollment.':'Count each month to reflect when people actually joined or left.'));
      };
    }else if(i===2){
      title('Two layers of protection','Three people cost ฿800,000, ฿400,000 and ฿200,000. The contract covers 100% of excess. Specific recovery is removed before the aggregate test.');
      range('specific','Per-person threshold',100000,900000,50000,money);
      range('group','Group threshold',250000,1500000,50000,money);
      draw=()=>{
        const costs=[800000,400000,200000], retained=costs.map(n=>Math.min(n,v.specific));
        const eligible=retained.reduce((a,b)=>a+b,0), specific=1400000-eligible, agg=Math.max(0,eligible-v.group);
        return hint('Teal stays in the group total. Gold is the specific recovery.')+
          costs.map((c,k)=>`<div>${line('Person '+(k+1),money(retained[k])+' + '+money(c-retained[k]))}${bar([retained[k],c-retained[k]],800000)}</div>`).join('')+
          math('Group total '+money(eligible)+'<br>Excess over '+money(v.group)+' = '+money(agg))+
          line('Specific recovery',money(specific))+line('Aggregate recovery',money(agg))+
          line('Employer keeps',money(eligible-agg))+hint('Try raising the per-person threshold. Does the group benefit change?');
      };
    }else if(i===3){
      title('Which clock runs longer?','The policy year is 2027. Move the service and payment dates. Payment must follow care or occur in the same month. Only dates are tested here.');
      range('service','Care received',0,17,1,date);
      range('paid','Payment issued',0,17,1,date);
      draw=()=>{
        const strip=(key,start,end)=>{
          const match=v[key]>=start&&v[key]<=end;
          return '<div>'+line(key==='service'?'Care':'Payment',match?'✓ Inside':'× Outside')+
            '<div class="labmonths" aria-hidden="true">'+months.map((m,k)=>`<b class="${k>=start&&k<=end?'in':''} ${k===v[key]?'mark':''}">${k===v[key]?'●':''}</b>`).join('')+'</div></div>';
        };
        const contract=(label,start,end)=>{
          const fits=v.service>=start&&v.service<=14&&v.paid>=3&&v.paid<=end;
          return line(label,fits?'✓ Dates fit':'× Misses window')+
            '<div class="labdates"><small>2026</small><span>2027</span><small>2028</small></div>'+
            strip('service',start,14)+strip('paid',3,end);
        };
        return hint('Each square is one month, from Oct 2026 to Mar 2028. Green marks eligible months. A dot marks your date.')+
          contract('12/15 · run-out',3,17)+contract('15/12 · run-in',0,14)+
          math('Run-out adds three months to pay. Run-in reaches back three months for care. Check filing deadlines separately.');
      };
    }else{
      title('Build the premium','A target loss ratio tells you how much of each premium baht goes toward expected claims. Try reserving 20% of premium for all other costs and margin.');
      range('claims','Expected claims',100000,2000000,50000,money);
      range('target','Target loss ratio',50,95,1,n=>n+'%');
      draw=()=>{
        const premium=v.claims*100/v.target;
        const markup=v.claims*(2-v.target/100);
        return '<strong>'+money(premium)+' annual premium</strong>'+
          bar([v.target,100-v.target])+line('Claims · '+v.target+'%',money(v.claims))+
          line('Other · '+(100-v.target)+'%',money(premium-v.claims))+
          math(money(v.claims)+' ÷ '+(v.target/100).toFixed(2)+' = '+money(premium))+
          hint('Adding '+(100-v.target)+'% to claims would give '+money(markup)+'. That uses claims as the base. Here the allowance is a percentage of the final premium.');
      };
    }
    result=document.createElement('div');
    result.className='labresult';
    result.setAttribute('aria-live','polite');
    body.append(result);
    refresh();
  }
  tabs.forEach((button,i)=>button.onclick=()=>open(i));
  open([0,0,0,1,1,1,1,2,2,2,3,2,0,0,4,4,4,2,4,3,4,3,4,1][chapter]??0);
}
