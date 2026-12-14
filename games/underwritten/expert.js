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
    step('Nida','Use the contract floor','Payroll sent new headcounts, so I recalculated the employee-months. Let’s check the annual minimum in the contract before we tell the owner where group coverage begins.',
      `${units} employee-months × ${B(factor)} per employee-month\nAnnual minimum ${B(min)} • Use the greater amount.`,
      'After the minimum applies, what’s the annual aggregate attachment point?',attachment,'Calculate the factor total before comparing the minimum.',
      `The factor total is ${B(actual)}. The greater of that and ${B(min)} is ${B(attachment)}.`,
      job('Multiply exposure',`${units} × ${B(factor)}`,B(actual)+' factor total')),
    step('Arun','Strip out prior layers','Nida confirmed the threshold. My payment report still includes amounts the contract says to leave out. Let’s work out the full year’s benefit before settling any advances.',
      `Gross ${B(gross)} • Exclude specific ${B(specific)}${credit ? ' and pharmacy credit '+B(credit) : ''}.\nPay 100% over ${B(attachment)}${cap ? ', capped at '+B(cap) : ''}.`,
      'How much aggregate benefit is due for the year, before subtracting advances?',benefit,'Remove excluded amounts, subtract attachment, then check for a cap.',
      `Eligible ${B(retained)} leaves ${B(retained-attachment)} above attachment. Annual benefit is ${B(benefit)}.`),
    decision('Kwan','Money in either direction','The owner’s checking the bank statement now. We’ve already sent some money during the year. If we paid too much, the agreement requires them to return the difference.',
      `Final benefit ${B(benefit)} • Advances ${B(advanced)}\nSettle the full difference.`,
      'Who still owes money, if anyone?', ['Employer refunds the excess.','No further transfer.','Insurer pays the balance.'],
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
    step('Arun','The special schedule','I’ve sorted the annual bills by person. Check the signed schedule for the threshold that applies to each one before pooling the amounts above those thresholds.',
      `Eligible annual totals • A ${B(a)}, B ${B(b)}${c ? ', C '+B(c) : ''}\nThreshold ${B(line)} each.${custom!==line ? ' Signed exception for B only • '+B(custom)+'.' : ''}`,
      'How much do the individual excess amounts add up to?',excess,'Compute each positive excess separately. A shortfall never offsets another person.',
      `A contributes ${B(a-line)}, B contributes ${B(pos(b-custom))}${c ? ', C contributes '+B(c-line) : ''}. Sum ${B(excess)}.`),
    step('Lek','The shared hurdle','Arun’s total is ready, but there’s one more deductible the whole group shares. Earlier claims filled part of it. The reimbursement percentage applies after the rest is met.',
      `New eligible excess ${B(excess)}\nShared deductible ${B(shared)}, previously met ${B(prior)}\nReimburse ${share}% after the remaining deductible.`,
      'How much should we pay on this new batch of claims?',payable,'Deduct only the shared amount still unmet. Then apply the percentage.',
      `${B(shared-prior)} remains to be met. ${share}% of ${B(excess-shared+prior)} gives ${B(payable)}.`,
      job('Check shared balance',`${B(shared)} − ${B(prior)}`,B(shared-prior)+' remaining',15)),
    decision('Somchai','The payment queue','Before I send the payment through, I need to know whose sign-off belongs on it. There’s a separate rule for an amount exactly at your limit.',
      `Payable ${B(payable)} • Personal limit ${B(review)}\nBelow limit • ordinary release\nExactly at limit • second checker\nAbove limit • manager only`,
      'Who needs to review or release this payment?', ['Manager review','Ordinary release','Second checker'], payable > review ? 0 : payable < review ? 1 : 2,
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
    step('Dao','The primary split','The family brought in a hospital bill and a receipt for a room upgrade. Let’s work out their share of the covered care first. Keep the upgrade aside for later.',
      `Allowed care ${B(bill)} • Deductible remaining ${B(ded)}, then member pays ${pctMember}%.${rank>=2 ? '\nCovered member costs capped at '+B(ceiling)+' more this year.' : ''}\nSeparate uncovered upgrade ${B(excluded)}.`,
      'Before gap coverage, how much does the member owe for covered care alone?',owe,'Apply the deductible and coinsurance before any overall ceiling.',
      `Cost sharing starts at ${B(ded)} + ${B(normal-ded)}. The covered member amount is ${B(owe)}.`,
      job('Check the coinsurance',`(${B(bill)} − ${B(ded)}) × ${pctMember}%`,B(normal-ded)+' coinsurance before caps',25)),
    step('Lek','A second plan','I’ve found the family’s gap policy. It helps with their share of eligible care. Check how much it can reimburse after rounding and applying the remaining limits.',
      `Qualifying expense ${B(owe)} • Reimburse ${share}%, round down to whole baht.\nPerson limit left ${B(cap)}${family ? ' • Family limit left '+B(family) : ''}.\nUpgrade excluded.`,
      'How much will this gap policy reimburse?',payment,'Compare the rounded reimbursement with every remaining limit.',
      `The initial benefit is ${B(benefits)}. The smallest of that and all remaining limits gives ${B(payment)}.`),
    decision('Kwan','Check the household budget','The family set aside money for the whole stay. Now we can put the room upgrade back on the bill and take off the payment you found.',
      `Covered share ${B(owe)} • Gap pays ${B(payment)}\nUpgrade ${B(excluded)} outside both plans • Budget ${B(budget)}`,
      'Will the family pay more than they budgeted, less, or exactly that amount?', ['Under budget','Over budget','Exactly on budget'], left<budget?0:left>budget?1:2,
      'Subtract the supplemental payment and include the separate upgrade.',
      `The household pays ${B(owe-payment)} plus ${B(excluded)}, totaling ${B(left)}.`));
}

function reserves({rank,k,draw,pick}) {
  const june = k(195,32), july = k(195,32), f1 = rank>=3 ? pick([85,90,95]) : 90, f2 = rank>=2 ? pick([58,65,75,80]) : 75;
  const p1 = pct(june,f1), p2 = pct(july,f2), unpaid = june+july-p1-p2;
  const known = k(15,5), extra = rank>=4 ? k(4,3) : 0, ibnr = unpaid-known-extra;
  const reassigned = k(3,4);
  return file('The two-month reserve',
    step('Arun','Separate the months','The July bills haven’t had as long to come in as June’s. I’ve given you a payment estimate for each month so we can tell Finance how much is still outstanding.',
      `June paid ${B(p1)} at ${f1}% complete\nJuly paid ${B(p2)} at ${f2}% complete\nPercent complete means paid divided by ultimate.`,
      'How much do we expect to pay for June and July combined, beyond what we’ve already paid?',unpaid,
      'For each month divide by the completion fraction and subtract the paid amount. Then sum the balances.',
      `June ultimate ${B(june)} leaves ${B(june-p1)}. July ultimate ${B(july)} leaves ${B(july-p2)}. Combined unpaid ${B(unpaid)}.`,
      job('Complete the older month',`${B(p1)} ÷ ${f1/100}`,B(june)+' June ultimate',28)),
    step('Jin','How much is unseen?','Arun’s estimate includes bills we’ve seen and bills that haven’t arrived. I’ve pulled the unpaid ones we already know about so you can separate the two groups.',
      `Total unpaid ${B(unpaid)}\nReported unpaid ${B(known)}${extra ? ' plus an omitted known invoice '+B(extra)+', already included in total unpaid' : ''}.`,
      'How much do we expect to owe on bills that haven’t been reported yet?',ibnr,'Remove every reported unpaid item from the total unpaid balance.',
      `${B(unpaid)} less ${B(known+extra)} in known amounts leaves ${B(ibnr)} unreported.`),
    decision('Somchai','Before the close','A new report just arrived. We already allowed for this exact amount in our estimate, and we haven’t paid it yet. I need an updated entry before we close.',
      `${B(reassigned)} moves from unreported to reported unpaid.\nNo payment yet • Estimated ultimate unchanged\nBefore transfer • Unreported ${B(ibnr)}, total unpaid ${B(unpaid)}`,
      'Which entry moves the amount into reported unpaid claims without counting it twice?',[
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
    step('Nida','Weight contracts, not heads','Our billing system counts half-units. A single contract takes two, and a couple takes more. Let’s convert each group on this month’s list.',
      `${a} singles × 1 • ${b} couples × ${w/2}${c ? ' • '+c+' families × 3' : ''}\nTo avoid fractions the system stores two half-units for one full unit.`,
      'How many half-units should we enter for all contracts combined?',halfUnits,'Double each tier multiple before multiplying it by its enrollment.',
      `${2*a} single half-units + ${w*b} couple half-units${c ? ' + '+6*c+' family half-units' : ''} = ${halfUnits}.`,null,'half-units'),
    step('Jin','Solve for the base','Nida gave me the half-unit count. I need a monthly rate for one person buying single coverage. Remember that one single contract uses two half-units.',
      `Monthly target ${B(premium)} covering ${halfUnits} half-units${fixed ? ' plus a fixed fee of '+B(fixed)+' included once in the target' : ''}.\nSingle coverage uses two half-units.`,
      'What monthly rate for single coverage meets the target?',rate,'Remove the included fixed fee if applicable. Divide by half-units, then double.',
      `${B(premium-fixed)} ÷ ${halfUnits} × 2 = ${B(rate)} per single contract.`,
      job('Convert billing exposure',`${halfUnits} ÷ 2`,`${halfUnits/2} full equivalent units`,16)),
    decision('Kwan','A change of tier','Payroll just switched some people from single to couple coverage. The owner budgeted for the extra cost, so take off the old single charges when you compare the bills.',
      `${moves} contracts switch tiers.\nSingle ${B(rate)} • Couple ${w/2} × single • Fixed fees unchanged\nIncrease budget ${B(limit)}`,
      'How does the monthly increase compare with the amount set aside?', ['Exceeds budget','Under budget','Exactly matches'],delta>limit?0:delta<limit?1:2,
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
    step('Arun','Replay the storm year','The owner asked what the extra group protection would pay in a really bad year. I’ve pulled the storm scenario and the amount specific stop-loss would already repay.',
      `Storm year gross ${B(high)} • Exclude ${B(specific)} paid by specific.\nAggregate pays 100% over ${B(threshold)}${cap ? ' up to '+B(cap)+' in total benefit' : ''}.`,
      'How much would aggregate coverage alone pay in the storm year?',hi,'Take out specific, then calculate eligible excess. Apply any benefit limit last.',
      `After specific the eligible excess is ${B(highExtra)}. The contract pays ${B(hi)}.`,
      job('Remove specific',`${B(high)} − ${B(specific)}`,B(high-specific)+' eligible',15)),
    step('Jin','Price the two paths','Arun handled the storm scenario. Now we need the average across all years. Find the other year’s payment before weighting each outcome by its chance.',
      `Storm year ${chance}% • Aggregate pays ${B(hi)}\nOther year ${100-chance}% • Eligible after specific ${B(low)}\n100% over ${B(threshold)}${cap ? ', capped at '+B(cap) : ''}.`,
      'What is the average annual aggregate reimbursement across both scenarios?',mean,'Find the other-year excess, floored at zero. Weight each benefit by its own probability.',
      `Other year pays ${B(lo)}. Weighting the two outcomes gives ${B(pct(hi,chance))} + ${B(pct(lo,100-chance))} = ${B(mean)}.`),
    decision('Kwan','Certainty has a price','The owner likes the extra protection. Before discussing peace of mind, they want to compare the extra premium with the average amount they’d get back. Everything else stays the same.',
      `Additional premium ${B(fee)}\nExpected reimbursement ${B(mean)} • Ignore payment timing.`,
      'How would adding aggregate coverage change the employer’s expected annual cost?', ['It falls.','It stays equal.','It rises.'], fee<mean?0:fee===mean?1:2,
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
    step('Arun','Read the rebate clause','The pharmacy statement still shows the full amount paid. The contract gives the employer the credits listed here, and none have been deducted yet.',
      `Gross pharmacy paid ${B(statement)} • Rebate ${B(rebate)}${returnAmt ? ' • Separate returned payments '+B(returnAmt) : ''}\n${members} member-months`,
      'After all credits, what is the pharmacy cost per member per month?',rate,'Subtract all credits before dividing by member-months.',
      `After ${B(rebate+returnAmt)} credits, ${B(net)} ÷ ${members} = ${B(rate)} PMPM.`,
      job('Apply available credits',`${B(statement)} − ${B(rebate+returnAmt)}`,B(net)+' net pharmacy paid',24),'฿ PMPM'),
    step('Jin','Two moving factors','Arun’s rate gives us a starting point. Next year we expect more prescriptions and a higher cost per fill. Apply both changes as you build the annual budget.',
      `Current net rate ${B(rate)} PMPM • Next year ${members} member-months\nUtilization +${util}% • Unit cost +${unit}%\nCompound both effects. No rounding until the end.`,
      'What total net pharmacy cost should we budget for next year?',projected,'Multiply exposure by the starting rate and both growth factors.',
      `${B(net)} × ${1+util/100} × ${1+unit/100} = ${B(projected)}.`),
    decision('Kwan','Compare vendor offers','A second vendor says they can beat our renewal price with the same benefits and guarantees. I want to compare the final bills after fees and any guaranteed credit.',
      `Renewal all-in ${B(projected)}\nAlternative ${B(alt-service+addBack)} plus ${B(service)} service fees${addBack ? ' less guaranteed credit '+B(addBack) : ''}.`,
      'Which offer has the lower annual net cost, or are they tied?', ['Renewal','Alternative','Equal cost'], projected<alt?0:projected>alt?1:2,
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
    step('Pim','Count available cash','The employer has to pay the claims before the insurer sends money back. I’ll go through Monday’s bank activity with you so we know what’s available for Wednesday.',
      `Opening cash ${B(cash)}${advance ? ' plus separate Monday deposit '+B(advance) : ''}\nMonday claims ${B(first)}${fee ? ' and fees '+B(fee) : ''} • No borrowing yet.`,
      'After Monday’s transactions, how much cash is left?',available,'Add any Monday deposit before deducting all Monday charges.',
      `${B(cash+advance)} available less ${B(first+fee)} leaves ${B(available)}.`,
      job('Reconcile Monday outflows',`${B(first)} claims + ${B(fee)} fees`,B(first+fee)+' paid',16)),
    step('Arun','Order the transfers','The bank wants to know how much to have ready when Wednesday’s claims clear. Check whether the reimbursement will actually be in the account by then.',
      `Starting cash ${B(available)}\nWednesday claims ${B(second)}\nReimbursement ${B(refund)} arrives ${early ? 'Tuesday' : 'Thursday'}.\nBorrow only to cover a deficit.`,
      'How much must the employer borrow by Wednesday? Enter zero if the cash is enough.',before,'Include only cash received by the time the claims go out. A surplus needs zero borrowing.',
      `Usable cash is ${B(available+(early?refund:0))}. The shortfall is ${B(before)}.`),
    decision('Somchai','Peak borrowing','The bank applies incoming cash to the loan first. It wants the largest outstanding balance during the week, so compare Wednesday’s borrowing with Friday’s remaining shortfall.',
      `Wednesday borrowing ${B(before)}\nCumulative cash through Friday before borrowing • Available ${B(available+refund)} vs outflows ${B(second+last)} since Monday close\nOnly Wednesday and Friday can set the peak.\nCredit limit ${B(limit)}`,
      'Will the credit line cover the highest amount the employer needs to borrow?', ['Yes, with spare capacity.','Exactly at the peak.','No, request more.'], peak<limit?0:peak===limit?1:2,
      'Find Friday’s cumulative shortfall. Compare the higher shortfall with the line.',
      `Friday requires ${B(after)}. Peak borrowing is ${B(peak)}, compared with a ${B(limit)} limit.`));
}
