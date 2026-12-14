// Renewal desk. All dates, thresholds and authority rules belong to the file shown.
// Recreate from (seed, level) on resume. No dependency on wall time or global RNG.
const firms = ['Cloud Nine Textiles', 'Silk River Foods', 'Sunbeam Printing', 'Little Pepper Hotels',
  'Lantern Kitchens', 'Riverside Freight', 'Mint Leaf Studio', 'Orchid Toolworks', 'Kite & Key',
  'Copper Rain Records', 'Lime Tree Labs', 'New Bridge Travel', 'Blue Orchid Café'];
const B = n => '฿' + n.toLocaleString('en-US');
const job = (label,work,result,seconds = 30) => ({label,work,result,seconds});
const step = (who,title,teach,scene,q,answer,hint,why,helper,unit='฿') =>
  ({who,title,teach,scene,q,answer,hint,why,unit,...(helper ? {helper} : {})});
const decision = (who,title,teach,scene,q,options,answer,hint,why) =>
  ({who,title,teach,scene,q,options,answer,hint,why});
const file = (title,...steps) => ({title,steps});
const gap = (a,b) => Math.abs(a-b);
const pct = (n,p) => n*p/100;
const pos = n => Math.max(0,n);

export function expert(seed = 0, level = 1) {
  const rank = Math.max(1, Math.floor(Number(level)) || 1);
  let hash = 2166136261;
  for (const c of String(seed) + '/' + rank) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const draw = n => {
    hash = hash + 0x6D2B79F5 | 0;
    let t = Math.imul(hash ^ hash >>> 15, 1 | hash);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n);
  };
  const pick = xs => xs[draw(xs.length)];
  // Early renewals use round figures. Higher ranks add clauses and larger books.
  // Logarithmic growth admits long careers without impractically large amounts.
  const depth = Math.floor(Math.log2(Math.min(rank, Number.MAX_SAFE_INTEGER)));
  const k = (base, spread = 8) =>
    (base + draw(spread + Math.min(4,depth))) * 1000 + (rank >= 4 ? draw(10) * 100 : 0);
  const family = pick([settlement, pooled, gapPlan, reserves, tierRates, stopLoss, pharmacy, bridge]);
  const f = family({rank,depth,draw,pick,k});
  // Don't let the wording of a familiar desk predict the button position.
  for (const s of f.steps) if (s.options) {
    const order = draw(s.options.length);
    s.options.push(...s.options.splice(0,order));
    s.answer = (s.answer + s.options.length - order) % s.options.length;
  }
  f.title = pick(firms) + ' · ' + f.title;
  return f;
}

function settlement({rank,depth,draw,pick,k}) {
  const units = 900 + 10 * draw(35 + depth) + (rank >= 5 ? draw(10) : 0);
  const factor = 400 + 20 * draw(10) + (rank >= 6 ? draw(10) : 0);
  const actual = units * factor, min = actual + pick([-1,1]) * k(7);
  const attachment = Math.max(min,actual);
  const specific = k(62,32), credit = rank >= 3 ? k(4) : 0;
  const retained = attachment + k(55,25), gross = retained + specific + credit;
  const cap = rank >= 2 ? k(47,40) : null;
  const benefit = Math.min(retained - attachment, cap ?? Infinity);
  const advanced = benefit + pick([-1,0,1]) * k(8);
  const diff = gap(advanced,benefit);
  return file('Year-end true-up',
    step('Nida','Use the contract floor','A staffing change triggered a check of the annual aggregate threshold.',
      `${units} employee-months × ${B(factor)} per employee-month\nAnnual minimum ${B(min)} • Use the greater amount.`,
      'What attachment point applies?',attachment,'Calculate the factor total before comparing the minimum.',
      `The factor total is ${B(actual)}. The greater of that and ${B(min)} is ${B(attachment)}.`,
      job('Multiply exposure',`${units} × ${B(factor)}`,B(actual)+' factor total')),
    step('Arun','Strip out prior layers','Our worksheet starts before the separate specific recovery.',
      `Gross ${B(gross)} • Exclude specific ${B(specific)}${credit ? ' and pharmacy credit '+B(credit) : ''}.\nPay 100% over ${B(attachment)}${cap ? ', capped at '+B(cap) : ''}.`,
      'What is the annual aggregate benefit before advances?',benefit,'Remove excluded amounts, subtract attachment, then check for a cap.',
      `Eligible ${B(retained)} leaves ${B(retained-attachment)} above attachment. Annual benefit is ${B(benefit)}.`),
    decision('Kwan','Money in either direction','The agreement requires a refund if advances exceeded the final benefit.',
      `Final benefit ${B(benefit)} • Advances ${B(advanced)}\nSettle the full difference.`,
      'Which settlement closes the account?', ['Employer refunds the excess.','No further transfer.','Insurer pays the balance.'],
      benefit < advanced ? 0 : benefit === advanced ? 1 : 2,'Compare money already received with the amount earned.',
      diff ? `${benefit > advanced ? 'Insurer pays' : 'Employer returns'} ${B(diff)} to reconcile the file.` : 'Advances exactly equal the annual benefit.'));
}

function pooled({rank,k,pick}) {
  const line = k(210,40), custom = rank >= 2 ? line + k(35) : line;
  const a = line + k(52), b = custom + pick([-1,1])*k(26);
  const c = rank >= 4 ? line+k(18) : 0;
  const excess = pos(a-line)+pos(b-custom)+pos(c-line);
  const shared = k(42), prior = k(18), share = rank >= 3 ? pick([70,80,90]) : 100;
  const payable = pct(pos(excess-(shared-prior)),share);
  const review = payable + pick([-1,0,1])*2000;
  return file('One shared retention',
    step('Arun','The special schedule','Each person must first pass their own threshold.',
      `Eligible annual totals • A ${B(a)}, B ${B(b)}${c ? ', C '+B(c) : ''}\nThreshold ${B(line)} each.${custom!==line ? ' Signed exception for B only • '+B(custom)+'.' : ''}`,
      'What total exceeds the individual thresholds?',excess,'Compute each positive excess separately. A shortfall never offsets another person.',
      `A contributes ${B(a-line)}, B contributes ${B(pos(b-custom))}${c ? ', C contributes '+B(c-line) : ''}. Sum ${B(excess)}.`),
    step('Lek','The shared hurdle','Earlier claimants have already filled part of the extra shared deductible.',
      `New eligible excess ${B(excess)}\nShared deductible ${B(shared)}, previously met ${B(prior)}\nReimburse ${share}% after the remaining deductible.`,
      'How much is payable on this batch?',payable,'Deduct only the shared amount still unmet. Then apply the percentage.',
      `${B(shared-prior)} remains to be met. ${share}% of ${B(excess-shared+prior)} gives ${B(payable)}.`,
      job('Check shared balance',`${B(shared)} − ${B(prior)}`,B(shared-prior)+' remaining',15)),
    decision('Somchai','The payment queue','Choose the correct review path for the final payment.',
      `Payable ${B(payable)} • Personal limit ${B(review)}\nBelow limit • ordinary release\nExactly at limit • second checker\nAbove limit • manager only`,
      'Which queue is authorized?', ['Manager review','Ordinary release','Second checker'], payable > review ? 0 : payable < review ? 1 : 2,
      'Read the exact boundary rule.', `This amount is ${payable===review ? 'exactly at' : payable>review ? 'above' : 'below'} the personal limit.`));
}

function gapPlan({rank,k,pick,draw}) {
  const bill = k(27,20), ded = k(2,4), pctMember = pick([10,20,25,30]);
  const normal = ded + pct(bill-ded,pctMember);
  const ceiling = rank>=2 ? k(7,6) : normal;
  const owe = Math.min(normal,ceiling);
  const share = rank >= 4 ? pick([50,80]) : 100;
  const benefits = Math.floor(pct(owe,share));
  const cap = Math.max(500,benefits + pick([-1,1])*500);
  const family = rank>=3 ? Math.max(500,benefits + pick([-1,1])*1000) : null;
  const payment = Math.min(benefits,cap,family ?? Infinity);
  const excluded = 400+draw(10)*100;
  const left = owe - payment + excluded;
  const budget = left + pick([-1,0,1])*100;
  return file('Two ceilings, one admission',
    step('Dao','The primary split','First isolate the cost sharing on covered care. Set the room upgrade aside.',
      `Allowed care ${B(bill)} • Deductible remaining ${B(ded)}, then member pays ${pctMember}%.${rank>=2 ? '\nCovered member costs capped at '+B(ceiling)+' more this year.' : ''}\nSeparate uncovered upgrade ${B(excluded)}.`,
      'What is covered member cost sharing before gap?',owe,'Apply the deductible and coinsurance before any overall ceiling.',
      `Cost sharing starts at ${B(ded)} + ${B(normal-ded)}. The covered member amount is ${B(owe)}.`,
      job('Check the coinsurance',`(${B(bill)} − ${B(ded)}) × ${pctMember}%`,B(normal-ded)+' coinsurance before caps',25)),
    step('Lek','A second plan','This supplement reimburses qualifying member cost sharing only.',
      `Qualifying expense ${B(owe)} • Reimburse ${share}%, round down to whole baht.\nPerson limit left ${B(cap)}${family ? ' • Family limit left '+B(family) : ''}.\nUpgrade excluded.`,
      'What is the gap payment?',payment,'Compare the rounded reimbursement with every remaining limit.',
      `The initial benefit is ${B(benefits)}. The smallest of that and all remaining limits gives ${B(payment)}.`),
    decision('Kwan','Check the household budget','The member also paid for an excluded room upgrade.',
      `Covered share ${B(owe)} • Gap pays ${B(payment)}\nUpgrade ${B(excluded)} outside both plans • Budget ${B(budget)}`,
      'Where does the household finish?', ['Under budget','Over budget','Exactly on budget'], left<budget?0:left>budget?1:2,
      'Subtract the supplemental payment and include the separate upgrade.',
      `The household pays ${B(owe-payment)} plus ${B(excluded)}, totaling ${B(left)}.`));
}

function reserves({rank,k,draw,pick}) {
  const june = k(195,32), july = k(195,32), f1 = rank>=3 ? pick([85,90,95]) : 90, f2 = rank>=2 ? pick([58,65,75,80]) : 75;
  const p1 = pct(june,f1), p2 = pct(july,f2), unpaid = june+july-p1-p2;
  const known = k(15,5), extra = rank>=4 ? k(4,3) : 0, ibnr = unpaid-known-extra;
  const reassigned = k(3,4);
  return file('The two-month reserve',
    step('Arun','Separate the months','July has had less time to develop. Use a separate completion estimate for each service month.',
      `June paid ${B(p1)} at ${f1}% complete\nJuly paid ${B(p2)} at ${f2}% complete\nPercent complete means paid divided by ultimate.`,
      'How much combined cost remains unpaid?',unpaid,
      'For each month divide by the completion fraction and subtract the paid amount. Then sum the balances.',
      `June ultimate ${B(june)} leaves ${B(june-p1)}. July ultimate ${B(july)} leaves ${B(july-p2)}. Combined unpaid ${B(unpaid)}.`,
      job('Complete the older month',`${B(p1)} ÷ ${f1/100}`,B(june)+' June ultimate',28)),
    step('Jin','How much is unseen?','Our two buckets are reported unpaid and unreported. Both sit inside the unpaid estimate.',
      `Total unpaid ${B(unpaid)}\nReported unpaid ${B(known)}${extra ? ' plus an omitted known invoice '+B(extra)+', already included in total unpaid' : ''}.`,
      'What is estimated unreported cost?',ibnr,'Remove every reported unpaid item from the total unpaid balance.',
      `${B(unpaid)} less ${B(known+extra)} in known amounts leaves ${B(ibnr)} unreported.`),
    decision('Somchai','Before the close','A report arrives after the draft. The service and its estimated amount were already captured.',
      `${B(reassigned)} moves from unreported to reported unpaid.\nNo payment yet • Estimated ultimate unchanged\nBefore transfer • Unreported ${B(ibnr)}, total unpaid ${B(unpaid)}`,
      'Which revised entry balances?',[
        `Unreported ${B(ibnr-reassigned)}, total unpaid ${B(unpaid-reassigned)}`,
        `Unreported ${B(ibnr-reassigned)}, total unpaid ${B(unpaid)}`,
        `Unreported ${B(ibnr)}, total unpaid ${B(unpaid+reassigned)}`],1,
      'Reclassifying a known amount does not move cash.',
      `Unreported falls to ${B(ibnr-reassigned)}. Reported unpaid rises equally. Total unpaid stays ${B(unpaid)}.`));
}

function tierRates({rank,depth,draw,pick}) {
  const a = 30+draw(26+depth), b = 16+draw(12+depth), c = rank>=2 ? 6+draw(10+depth) : 0;
  const w = rank>=4 ? pick([3,4,5]) : 3;
  const rate = rank>=3 ? 702+2*draw(200+depth) : 700+50*draw(8);
  const fixed = rank>=3 ? (10+draw(60))*100 : 0;
  const halfUnits = 2*a+w*b+6*c, premium = halfUnits*rate/2+fixed;
  const moves = 1+draw(5), delta = moves*rate*(w-2)/2, limit = delta+pick([-1,0,1])*50;
  return file('The rate grid',
    step('Nida','Weight contracts, not heads','Each enrollment tier has a premium multiple. Count weighted billing units for this month.',
      `${a} singles × 1 • ${b} couples × ${w/2}${c ? ' • '+c+' families × 3' : ''}\nTo avoid fractions the system stores two half-units for one full unit.`,
      'How many half-units should we enter?',halfUnits,'Double each tier multiple before multiplying it by its enrollment.',
      `${2*a} single half-units + ${w*b} couple half-units${c ? ' + '+6*c+' family half-units' : ''} = ${halfUnits}.`,null,'half-units'),
    step('Jin','Solve for the base','Find the monthly single rate that funds the target across the supplied tier mix.',
      `Monthly target ${B(premium)} covering ${halfUnits} half-units${fixed ? ' plus a fixed fee of '+B(fixed)+' included once in the target' : ''}.\nSingle coverage uses two half-units.`,
      'What is the single monthly rate?',rate,'Remove the included fixed fee if applicable. Divide by half-units, then double.',
      `${B(premium-fixed)} ÷ ${halfUnits} × 2 = ${B(rate)} per single contract.`,
      job('Convert billing exposure',`${halfUnits} ÷ 2`,`${halfUnits/2} full equivalent units`,16)),
    decision('Kwan','A change of tier','Payroll just moved existing employees from single to couple coverage. Their single charges must come off.',
      `${moves} contracts switch tiers.\nSingle ${B(rate)} • Couple ${w/2} × single • Fixed fees unchanged\nIncrease budget ${B(limit)}`,
      'How does the monthly increase compare?', ['Exceeds budget','Under budget','Exactly matches'],delta>limit?0:delta<limit?1:2,
      'Use the difference between tier prices for each switch.',
      `${moves} × (${B(rate*w/2)} − ${B(rate)}) = ${B(delta)} additional premium.`));
}

function stopLoss({rank,k,pick}) {
  const threshold = k(900,240), specific = k(110), highExtra = k(260,150), lowDelta = pick([-1,1])*k(52,20);
  const high = threshold + specific + highExtra, low = threshold+lowDelta;
  const cap = rank>=2 ? k(205,165) : null;
  const hi = Math.min(highExtra,cap ?? Infinity), lo = pos(lowDelta);
  const chance = rank>=4 ? pick([13,17,23,31,37]) : pick([10,20,30,40]);
  const mean = pct(hi,chance)+pct(lo,100-chance);
  const fee = mean + pick([-1,0,1])*k(4,3);
  return file('The storm-year option',
    step('Arun','Replay the storm year','These are simulated payment paths, each covering the same one-year term.',
      `Storm year gross ${B(high)} • Exclude ${B(specific)} paid by specific.\nAggregate pays 100% over ${B(threshold)}${cap ? ' up to '+B(cap)+' in total benefit' : ''}.`,
      'How much aggregate benefit in the storm year?',hi,'Take out specific, then calculate eligible excess. Apply any benefit limit last.',
      `After specific the eligible excess is ${B(highExtra)}. The contract pays ${B(hi)}.`,
      job('Remove specific',`${B(high)} − ${B(specific)}`,B(high-specific)+' eligible',15)),
    step('Jin','Price the two paths','Keep the year types separate until you have a benefit for each.',
      `Storm year ${chance}% • Aggregate pays ${B(hi)}\nOther year ${100-chance}% • Eligible after specific ${B(low)}\n100% over ${B(threshold)}${cap ? ', capped at '+B(cap) : ''}.`,
      'What is expected annual aggregate reimbursement?',mean,'Find the other-year excess, floored at zero. Weight each benefit by its own probability.',
      `Other year pays ${B(lo)}. Weighting the two outcomes gives ${B(pct(hi,chance))} + ${B(pct(lo,100-chance))} = ${B(mean)}.`),
    decision('Kwan','Certainty has a price','We are comparing only the expected annual cash cost of adding aggregate protection. All other terms stay fixed.',
      `Additional premium ${B(fee)}\nExpected reimbursement ${B(mean)} • Ignore payment timing.`,
      'What happens to expected employer cost?', ['It falls.','It stays equal.','It rises.'], fee<mean?0:fee===mean?1:2,
      'Compare the price paid with the expected amount received.',
      `The difference is ${B(gap(fee,mean))}. The employer can also value protection in the storm year separately.`));
}

function pharmacy({rank,pick,draw,k}) {
  const members = (3+draw(18))*500, rate = 100+10*draw(18), net = members*rate;
  const rebate = k(23), returnAmt = rank>=2 ? k(6) : 0;
  const statement = net + rebate + returnAmt;
  const util = rank>=3 ? pick([2,3,5,8,11]) : 5, unit = pick([4,6,8,10]);
  const projected = net*(100+util)*(100+unit)/10000;
  const alt = projected + pick([-1,0,1])*k(8);
  const service = k(12), addBack = rank>=4 ? k(3) : 0;
  return file('The pharmacy carve-out',
    step('Arun','Read the rebate clause','The contract credits the employer for every item listed below. No credit has reached the ledger yet.',
      `Gross pharmacy paid ${B(statement)} • Rebate ${B(rebate)}${returnAmt ? ' • Separate returned payments '+B(returnAmt) : ''}\n${members} member-months`,
      'What is net pharmacy PMPM?',rate,'Subtract all credits before dividing by member-months.',
      `After ${B(rebate+returnAmt)} credits, ${B(net)} ÷ ${members} = ${B(rate)} PMPM.`,
      job('Apply available credits',`${B(statement)} − ${B(rebate+returnAmt)}`,B(net)+' net pharmacy paid',24),'฿ PMPM'),
    step('Jin','Two moving factors','Volume and net price change independently in our forecast.',
      `Current net rate ${B(rate)} PMPM • Next year ${members} member-months\nUtilization +${util}% • Unit cost +${unit}%\nCompound both effects. No rounding until the end.`,
      'What is next year’s projected total net cost?',projected,'Multiply exposure by the starting rate and both growth factors.',
      `${B(net)} × ${1+util/100} × ${1+unit/100} = ${B(projected)}.`),
    decision('Kwan','Compare vendor offers','Both options supply the same benefits and guarantees. Compare the full net amounts.',
      `Renewal all-in ${B(projected)}\nAlternative ${B(alt-service+addBack)} plus ${B(service)} service fees${addBack ? ' less guaranteed credit '+B(addBack) : ''}.`,
      'Which offer costs less?', ['Renewal','Alternative','Equal cost'], projected<alt?0:projected>alt?1:2,
      'Include every fee and guaranteed credit exactly once.',
      `Alternative net cost is ${B(alt)} versus ${B(projected)} to renew.`));
}

function bridge({rank,k,pick}) {
  const cash = k(120,35), first = k(70), second = k(140,30), refund = k(80), last = k(40,68);
  const early = !!pick([true,false]), fee = rank>=2 ? k(12) : 0, advance = rank>=4 ? k(22) : 0;
  const available = cash + advance - first - fee;
  const before = pos(second - available - (early?refund:0));
  const after = pos(second + last - available - refund);
  const peak = Math.max(before,after);
  const limit = Math.max(0,peak + pick([-1,0,1])*5000);
  return file('The Friday cash squeeze',
    step('Pim','Count available cash','The employer must front claims while reimbursement is in transit.',
      `Opening cash ${B(cash)}${advance ? ' plus separate Monday deposit '+B(advance) : ''}\nMonday claims ${B(first)}${fee ? ' and fees '+B(fee) : ''} • No borrowing yet.`,
      'How much cash remains Monday evening?',available,'Add any Monday deposit before deducting all Monday charges.',
      `${B(cash+advance)} available less ${B(first+fee)} leaves ${B(available)}.`,
      job('Reconcile Monday outflows',`${B(first)} claims + ${B(fee)} fees`,B(first+fee)+' paid',16)),
    step('Arun','Order the transfers','The bank needs the shortfall at the moment the claim transfer clears.',
      `Starting cash ${B(available)}\nWednesday claims ${B(second)}\nReimbursement ${B(refund)} arrives ${early ? 'Tuesday' : 'Thursday'}.\nBorrow only to cover a deficit.`,
      'How much must be borrowed by Wednesday?',before,'Include only cash received by the time the claims go out. A surplus needs zero borrowing.',
      `Usable cash is ${B(available+(early?refund:0))}. The shortfall is ${B(before)}.`),
    decision('Somchai','Peak borrowing','Incoming cash repays any outstanding borrowing first. The bank sets a limit on the highest balance used.',
      `Wednesday borrowing ${B(before)}\nCumulative cash through Friday before borrowing • Available ${B(available+refund)} vs outflows ${B(second+last)} since Monday close\nOnly Wednesday and Friday can set the peak.\nCredit limit ${B(limit)}`,
      'Does the credit line cover both days?', ['Yes, with spare capacity.','Exactly at the peak.','No, request more.'], peak<limit?0:peak===limit?1:2,
      'Find Friday’s cumulative shortfall. Compare the higher shortfall with the line.',
      `Friday requires ${B(after)}. Peak borrowing is ${B(peak)}, compared with a ${B(limit)} limit.`));
}
