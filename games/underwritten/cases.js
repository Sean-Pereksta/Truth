// AsianWide training portfolio. Amounts refer only to the simulated contracts on the cards.
// Each step is self-contained so an interrupted file can be reopened at any desk.
const file = (title, ...steps) => ({title, steps});
const help = (label, work, result, seconds) => ({label, work, result, seconds});
function ask(title, who, teach, scene, q, choicesOrUnit, answer, hint, why, helper) {
  const task = {title, who, teach, scene, q, answer, hint, why};
  if (Array.isArray(choicesOrUnit)) task.options = choicesOrUnit;
  else task.unit = choicesOrUnit;
  if (helper) task.helper = helper;
  return task;
}
const money = '฿';

export const cases = [
  // Trainee
  file('The two envelopes',
    ask('The price of cover', 'Pim', 'Sunbeam’s owner handed me two receipts. “One bought us cover, and one paid for care. Which amount goes in my premium folder?”',
      'Sunbeam Printing • Fully insured\nApril 1 • Employer paid insurer ฿8,000 for April cover.\nApril 24 • Insurer paid hospital ฿5,000 for a visit.',
      'How much did Sunbeam pay for April’s insurance?', money, 8000, 'Look for the payment that bought coverage.',
      'The employer bought April cover for ฿8,000. The ฿5,000 went the other way as a claim payment.'),
    ask('A little too soon', 'Mali', 'You found the premium. Now look at the note she penciled in the margin, “Annual profit ฿3,000.” How much of the year have we actually seen?',
      'April premium ฿8,000\nOne April claim paid ฿5,000\nAll other claims, expenses and months missing',
      'What can we safely tell her about that ฿3,000?', ['Annual profit is ฿3,000.', 'These two payments differ by ฿3,000.', 'Annual profit is ฿36,000.'], 1,
      'Do we have a full year of income and costs?',
      'We know only two cash movements in one month. Other months, unpaid claims and operating costs can change the result.')),
  file('The optimistic poster',
    ask('Check the artwork', 'Dao', 'Lotus Café wants a real example on the staff poster. Suppose someone gets this bill after the new benefit starts.',
      'Lotus Café • Staff notice\nPlan share rises from 80% to 84%.\nAllowed bill ฿10,000 • No other cost sharing',
      'How much of the ฿10,000 bill will the plan pay?', money, 8400, 'Use the new percentage as a decimal.',
      '฿10,000 × 0.84 = ฿8,400. The member pays the remaining ฿1,600.'),
    ask('One word matters', 'Kwan', 'I’ve stopped the printer. Payroll says the plan’s share rose 5%, but the poster says 4%. Help me explain how the two numbers are related.',
      'Previous share 80%\nRevised share 84%',
      'Which line correctly describes the change from 80% to 84%?', ['Up 5 points, or 4% relative', 'Up 4 points, or 4% relative', 'Up 4 points, or 5% relative'], 2,
      'Subtract to find points. Divide the change by the old share to find the relative increase.',
      '84 − 80 = 4 percentage points. That increase divided by the old 80 gives 0.05, or 5%.')),
  file('The second visit',
    ask('A worn deductible card', 'Arun', 'A member called from the clinic. “I paid some of my deductible last time. What will this visit cost me?” I’ve pulled up what’s left for the year.',
      'Allowed amount ฿10,000\nDeductible still to pay ฿2,000\nMember pays 20% after deductible • No other charges or caps',
      'How much does the member owe for this visit, including the remaining deductible?', money, 3600, 'Take the deductible first. Apply 20% only to the balance.',
      'The balance is ฿8,000. The member owes ฿2,000 + ฿1,600 = ฿3,600. Applying 20% to the whole charge would count some costs twice.'),
    ask('Balance the receipt', 'Dao', 'Thanks for working out the member’s share. The clinic needs the other figure before I can send the statement.',
      'Allowed charge ฿10,000\nMember owes ฿3,600, including the remaining deductible.\nOnly two payers',
      'How much of this visit will the insurance plan pay?', money, 6400, 'The two pieces must add up to the allowed charge.',
      '฿10,000 − ฿3,600 = ฿6,400. This is also 80% of the ฿8,000 left after the deductible.')),
  file('The extra five',
    ask('January’s empty chairs', 'Nida', 'Sunbeam got ฿1,040 per employee per month by using today’s headcount for the whole quarter. But five people joined in March. Let’s check the monthly rosters.',
      'Covered employees\nJanuary 20 • February 20 • March 25\nQuarterly claims ฿78,000',
      'Using the actual headcounts, what did claims cost per employee per month?', '฿ PEPM', 1200, 'Sum the three actual monthly counts before dividing.',
      '20 + 20 + 25 = 65 employee-months. ฿78,000 ÷ 65 = ฿1,200. Using 75 would invent ten months of exposure.'),
    ask('Count the families', 'Arun', 'Nida counted employees for payroll. Claims needs a second rate that includes everyone covered, even the kids. We’re still dividing up the same ฿78,000.',
      'Covered members, including employees\nJanuary 40 • February 40 • March 50\nQuarterly claims ฿78,000',
      'What did claims cost per covered member per month?', '฿ PMPM', 600, 'Each employee is already in the member count.',
      '40 + 40 + 50 = 130 member-months. ฿78,000 ÷ 130 = ฿600 PMPM.'),
    ask('One total, two rates', 'Mali', 'Our new hire just asked, “How did half the money disappear between those reports?” I remember wondering that myself.',
      'Sunbeam • ฿78,000 of claims\n฿1,200 PEPM • ฿600 PMPM',
      'How would you explain why both rates are right?', ['Members include dependents, so the same cost is spread over more people.', 'Dependents paid half the claims.', 'The member report covers half the quarter.'], 0,
      'Which part of the division changed?', 'The total and period stayed fixed. Member-months were twice the employee-months, so cost per unit halved.')),

  // Junior
  file('Eleven tabs',
    ask('The blank square', 'Pim', 'Fern Studio sent a folder marked “Full year.” I’ve gone through it twice, and the December tab is blank. I’m labeling the subtotal before it goes to Pricing.',
      'Fern Studio • Annual claims\nJan–Nov ฿2,640,000\nDec — blank • No note explaining the blank',
      'Which label fits the ฿2,640,000 we can verify?', ['Estimated full year', 'Confirmed annual payments', 'Reported January through November only'], 2,
      'A blank may mean no data arrived.', 'Eleven months are evidenced. December could be zero, omitted or still in progress.'),
    ask('Ask once, ask well', 'Kwan', 'I can get one reply from Fern before they close. Besides the missing month, we need to know whether they sorted claims by payment date or date of care.',
      'Need a full calendar year for a firm quote.\nDecember missing • Paid or incurred basis unspecified',
      'Which message asks for both things we need?', ['Confirm the total looks reasonable.', 'Send December or confirm zero activity, and specify paid or incurred basis.', 'Send a current employee count.'], 1,
      'We need a missing period and the definition of the reported amounts.', 'Confirming both the period and reporting basis lets us compare like periods and avoids treating silence as zero.')),
  file('The bill that came back',
    ask('Three lines, one visit', 'Arun', 'The clinic says it sent one bill, but I see three entries. Look at what happened after the first payment, including the line with the minus sign.',
      'Episode 074 • Ledger\nT1 Original +฿12,000\nT2 Reversal −฿12,000\nT3 Replacement +฿9,500',
      'After all three entries, how much did the clinic receive?', money, 9500, 'A negative entry cancels an earlier payment here.',
      '฿12,000 − ฿12,000 + ฿9,500 = ฿9,500. The first pair cancels exactly.'),
    ask('Save the evidence', 'Lek', 'I’m glad you checked those signs. Our spreadsheet wants to drop repeated episode numbers. We need to be able to explain later how the payment changed.',
      '074 • T1 original, T2 reversal, T3 corrected payment\nThree unique transaction IDs',
      'Which approach keeps the evidence behind the final amount?', ['Keep all three, link the reversal and reconcile net.', 'Keep only the first transaction.', 'Delete every row for episode 074.'], 0,
      'An episode and a transaction are different units.', 'A single episode can have many valid transactions. Removing rows by episode alone erases real activity.')),
  file('Busier or costlier?',
    ask('A quieter clinic', 'Arun', 'Canal Books had fewer claims this time. The owner expects a smaller bill, but the average claim looks bigger. Let’s check the new cost per member.',
      'Canal Books • Each period has 1,000 member-months.\nOld • 100 claims averaging ฿1,000\nNew • 80 claims averaging ฿1,500',
      'In the new period, what did claims cost per member per month?', '฿ PMPM', 120, 'Multiply new count by new average payment, then divide by member-months.',
      '80 × ฿1,500 = ฿120,000. Divide by 1,000 member-months for ฿120 PMPM.'),
    ask('Explain the jump', 'Jin', 'So the cost per member went up. The owner just asked me, “How can that happen when we filed fewer claims?”',
      'Exposure unchanged\nClaim count 100 → 80\nAverage claim ฿1,000 → ฿1,500\nPMPM ฿100 → ฿120',
      'Which explanation matches both the number of claims and their average cost?', ['Frequency rose 20%.', 'Severity fell 50%.', 'A 50% severity rise more than offset a 20% frequency fall.'], 2,
      'Frequency describes how often. Severity describes how much each time.',
      'The new frequency factor is 0.8 and the severity factor is 1.5. Together they give 1.2 times last year’s cost per member-month.')),
  file('Two budgets',
    ask('Add the moving pieces', 'Nida', 'Lotus Café is setting next year’s budget. The insured offer comes as one price. I’ve separated the three costs they’d have to cover if they paid claims themselves.',
      'Fully insured • ฿1,300,000 fixed\nSelf-funded • ฿1,000,000 expected retained claims, ฿80,000 fees, ฿150,000 stop-loss premium',
      'How much should the café expect to spend for the year if it self-funds?', money, 1230000, 'Add the retained claims to both fixed costs.',
      '฿1,000,000 + ฿80,000 + ฿150,000 = ฿1,230,000. Expected saving is ฿70,000.'),
    ask('The rainy year', 'Kwan', 'The owner wants to count on that saving. Before she commits, let’s try a rough year when the café has to cover more claims itself.',
      'Fixed insured option ฿1,300,000\nSelf-funded bad year • ฿1,200,000 retained claims + ฿230,000 fixed costs',
      'In this rough year, how does self-funding compare with the fixed insured price?', ['Self-funding saves ฿70,000.', 'Self-funding costs ฿130,000 more.', 'Both cost ฿1,300,000.'], 1,
      'Use the new retained amount in place of the old estimate.',
      'The new total is ฿1,430,000. A ฿70,000 expected saving can become a ฿130,000 extra cost.')),

  // Underwriter
  file('Three hospitals, one person',
    ask('Match the claimant', 'Arun', 'Three different hospitals billed the plan. See the ID on each statement? It’s one person, so we need this person’s total for the year.',
      'ID 72 • Eligible this year\n฿240,000 + ฿310,000 + ฿180,000\n100% above ฿500,000 per person • No prior recovery or cap',
      'How much will specific stop-loss reimburse the employer for ID 72?', money, 230000, 'Combine eligible payments by person before applying the annual threshold.',
      'The three payments total ฿730,000. The employer retains ฿500,000, leaving ฿230,000 recoverable.',
      help('Group ID 72', '฿240,000 + ฿310,000 + ฿180,000', '฿730,000 eligible total', 60)),
    ask('Try three IDs', 'Lek', 'Arun’s case made me wonder what would happen if three different people had those same bills. Here’s a second file with exactly that change.',
      'Annual eligible totals\nID 15 ฿240,000 • ID 16 ฿310,000 • ID 17 ฿180,000\nSpecific cover pays 100% above ฿500,000 per person.',
      'How much specific reimbursement would the three people generate in total?', money, 0, 'Does any one person reach ฿500,000?',
      'Each person is below the threshold. Specific reimbursement is zero. A group total alone cannot establish a specific benefit.')),
  file('Nobody was expensive',
    ask('Draw the cushion', 'Jin', 'Sunbeam had hundreds of small bills. The owner wants to know when the insurer starts helping with the group’s total cost. Let’s find that line first.',
      'Annual expected eligible retained claims ฿4,000,000\nContract threshold 125% of expected claims\nNo other adjustments',
      'At what annual claims amount does aggregate protection begin?', money, 5000000, 'A 25% cushion sits above the entire expected base.',
      '฿4,000,000 × 1.25 = ฿5,000,000. Only ฿1,000,000 of that is the cushion.'),
    ask('A thousand small cuts', 'Arun', 'Here are the two half-year totals Jin asked for. No one person crossed the individual threshold, but the year as a whole was expensive.',
      'Group-eligible amounts by half-year\n฿2,480,000 + ฿2,920,000\n100% above ฿5,000,000 aggregate • No advances or limit',
      'How much will the employer recover under aggregate coverage for the year?', money, 400000, 'Compare the sum of both halves with the group threshold.',
      '฿5,400,000 − ฿5,000,000 = ฿400,000. Many small payments can trigger group protection.',
      help('Add the half-years', '฿2,480,000 + ฿2,920,000', '฿5,400,000 for the year', 14))),
  file('Paid in February',
    ask('The run-out window', 'Lek', 'Both bills cleared on the same day in February. Before I file them together, check when the care took place and when the plan paid.',
      'Aggregate • Services in 2027, paid Jan 2027–Mar 2028\nA • Dec 2027 service, paid Feb 2028\nB • Jan 2028 service, paid Feb 2028',
      'Which bill meets both dates required for aggregate coverage?', ['A only', 'B only', 'Both'], 0, 'The extra three months extend payment time only.',
      'A meets both windows. B was incurred in 2028, outside the permitted service period.'),
    ask('A separate clock', 'Arun', 'Lek checked the group coverage. Now I need to check those same bills against the separate contract for each person. Its payment window ends sooner.',
      'Specific • Services and payments both in 2027\nA • Dec 2027 service, paid Feb 2028\nB • Jan 2028 service, paid Feb 2028',
      'Which bill passes both date checks for specific coverage?', ['Both', 'A only', 'Neither'], 2, 'Both payments landed in which year?',
      'Neither payment was made in 2027. Even passing the date test would still leave other eligibility checks.')),
  file('The floor under the floor',
    ask('The annual minimum', 'Nida', 'Fewer people enrolled, so the monthly amounts add up to less than we expected. The employer wants to know how low the annual threshold can go.',
      'Monthly attachment amounts total ฿4,800,000\nContractual annual minimum ฿5,000,000',
      'Which annual threshold should we use after checking the minimum?', money, 5000000, 'A minimum sets the lowest allowed value.',
      'The greater of ฿4,800,000 and ฿5,000,000 is ฿5,000,000.'),
    ask('Settle the advance', 'Arun', 'Nida confirmed the threshold. I found two advances we sent during the year, so we need to give the employer a final balance.',
      'Eligible retained loss ฿5,400,000\n100% above ฿5,000,000 • No cap\nAggregate advances ฿70,000 and ฿50,000',
      'How much more do we owe the employer after both advances?', money, 280000, 'Find the full-year benefit, then deduct the advances once.',
      'The benefit is ฿400,000. Subtract ฿120,000 already advanced to get ฿280,000 due.',
      help('Reconcile advances', '฿70,000 + ฿50,000', '฿120,000 already paid', 15))),

  // Benefits specialist
  file('The missing ฿1,600',
    ask('Back to the second visit', 'Dao', 'Remember the member who owed ฿3,600 after that hospital visit? They’ve just found their gap policy. This admission qualifies, but there’s a limit left to check.',
      'Eligible inpatient cost sharing\nDeductible ฿2,000 • Coinsurance ฿1,600\nGap plan reimburses 100% up to ฿2,000 remaining.',
      'After the gap plan pays its share, how much will the member still owe?', money, 1600, 'Limit the benefit first. The question asks for the cost left over.',
      'Eligible cost is ฿3,600. Gap pays the remaining limit of ฿2,000. The member still owes ฿1,600.',
      help('Total cost sharing', '฿2,000 + ฿1,600', '฿3,600 before gap', 11)),
    ask('Another setting', 'Lek', 'The broker has a follow-up. “If the same bill came from an outpatient clinic, would the supplement still help?” Here’s the clause that matters.',
      'Member owes ฿3,600 for outpatient care.\nInpatient-only gap schedule • Outpatient excluded\nUnused limit ฿2,000',
      'How much would the gap plan pay for the outpatient visit?', money, 0, 'Check the service type before looking at the unused balance.',
      'An unused limit cannot make an excluded service eligible. The member owes the full ฿3,600.')),
  file('Twice the benefit?',
    ask('Two equally likely bills', 'Dao', 'I’ve put two sample bills face down. You’re equally likely to draw either. Before we change the benefit, work out what the plan would actually pay on each.',
      'Small expense ฿500 • Large expense ฿4,000\nCurrent cap ฿1,000 • Each event has a 50% chance',
      'Under the current cap, how much does the plan pay per event on average?', money, 750, 'Apply the cap separately to each expense before averaging.',
      'The payments are ฿500 and ฿1,000. Their equally weighted average is ฿750.'),
    ask('Double the limit', 'Jin', 'Dao’s two bills are still on my desk. The employer wants to double the limit and wonders if that doubles our average payment too.',
      'Events equally likely • ฿500 or ฿4,000\nNew cap ฿2,000 per event • Pay eligible expense up to cap',
      'With the higher cap, what is the new average payment per event?', money, 1250, 'The smaller claim stays below both caps.',
      '(฿500 + ฿2,000) ÷ 2 = ฿1,250. Compared with ฿750, that is about a 66.7% increase.')),
  file('The suspiciously cheap month',
    ask('An immature report', 'Arun', 'September looks like our cheapest month. I’d love that to be true, but we’re still getting bills for care people received then.',
      'September services • Paid to date ฿720,000\nActuarial estimate • 80% of ultimate cost has been paid.',
      'Once all September claims are in, what do we expect them to cost in total?', money, 900000, 'If 80% of a number is ฿720,000, divide by 0.80 to recover the whole.',
      '฿720,000 ÷ 0.80 = ฿900,000. Ultimate includes both paid and estimated unpaid amounts.'),
    ask('Two unpaid buckets', 'Jin', 'Arun’s estimate covers every September bill. Some unpaid bills are already in our inbox. I need to set aside the part we think hasn’t arrived yet.',
      'Estimated ultimate ฿900,000\nPaid ฿720,000 • Reported but unpaid ฿50,000\nNo other unpaid categories',
      'How much of September’s estimated cost is still unreported?', money, 130000, 'Find total unpaid, then remove the part already reported.',
      'The ฿180,000 unpaid includes ฿50,000 reported. This leaves ฿130,000 IBNR.',
      help('Find unpaid total', '฿900,000 − ฿720,000', '฿180,000 unpaid', 12))),
  file('Tomorrow’s cost',
    ask('Choose the right clock', 'Jin', 'I nearly applied a full year of 8% growth to both figures. Look at the dates first. We need both rates to describe the same future year.',
      'Experience ฿1,000 PMPM at last midpoint\nBenchmark ฿1,200 PMPM at future midpoint\nOne year of trend at 8%',
      'Which rate still needs a year of projected growth?', ['Both sources', 'Experience only', 'Benchmark only'], 1,
      'A rate at the future midpoint has already reached our target date.',
      'The experience must move forward one year. Applying trend to the benchmark again would overstate it.'),
    ask('Blend the forecast', 'Kwan', 'Jin checked the dates. The owner wants to know how much weight we gave their own history compared with similar groups. Let’s combine the two rates.',
      'Historical ฿1,000 PMPM, apply one year at +8%\nFuture benchmark ฿1,200 PMPM\nWeight projected experience 60%, benchmark 40%.',
      'What future cost per member per month should we report after weighting both rates?', '฿ PMPM', 1128, 'Trend the historical rate, then multiply each future rate by its weight and add.',
      '0.60 × ฿1,080 + 0.40 × ฿1,200 = ฿648 + ฿480 = ฿1,128 PMPM.',
      help('Project group cost', '฿1,000 × 1.08', '฿1,080 future PMPM', 25))),

  // Senior
  file('The 20% trap',
    ask('The wrong base', 'Jin', 'A draft quote adds 20% to the claims bill. Finance says it needs 20% of every premium payment for expenses and margin. Those give different prices.',
      'Covered claims ฿800,000\nExpenses and margin together take 20% of premium.\nNo additional charges',
      'What total premium leaves enough for both claims and the 20% provision?', money, 1000000, 'What fraction of premium is available for claims?',
      'Claims use 80% of premium. ฿800,000 ÷ 0.80 = ฿1,000,000.'),
    ask('Show your work', 'Mali', 'The trainee who wrote the cheaper quote wants to see where it falls short. Take out the claim cost and look at what’s left from each baht of premium.',
      'Draft premium ฿960,000\nExpected claims ฿800,000\nTarget expenses plus margin 20% of premium',
      'What percentage of the draft premium remains for expenses and margin?', ['About 16.67%', 'Exactly 20%', 'About 83.33%'], 0, 'Divide the leftover ฿160,000 by the full draft premium.',
      '฿160,000 ÷ ฿960,000 ≈ 16.67%. Adding 20% of claims did not reserve 20% of premium.')),
  file('Same average, different price',
    ask('The steady year', 'Arun', 'I’ve got two examples with the same average medical cost. Start with the easy one. This person’s costs come out exactly the same every year.',
      'Annual eligible cost is always ฿500,000.\nSpecific benefit pays 100% above ฿600,000 with no cap.',
      'In this steady example, how much would the insurer reimburse each year?', money, 0, 'An excess benefit cannot be negative.',
      'There is no scenario above the threshold. The benefit always equals zero.'),
    ask('The volatile year', 'Jin', 'Here’s the second example. Half the years cost nothing and the other half are expensive. Work out the insurer’s payment in each kind of year first.',
      '50% chance ฿0 • 50% chance ฿1,000,000\nSpecific benefit pays 100% above ฿600,000 with no cap.',
      'Across both possible years, what is the average specific reimbursement?', money, 200000, 'Calculate what the insurer pays in each outcome, then average.',
      'The two possible payments are zero and ฿400,000. Each is equally likely, so the expected payment is ฿200,000.',
      help('Check high outcome', '฿1,000,000 − ฿600,000', '฿400,000 above the threshold', 12)),
    ask('Why prices diverge', 'Kwan', 'The broker circled ฿500,000 on both reports. “Same average cost, so why would you price the protection differently?”',
      'Same expected eligible cost • Same threshold\nExpected insurer payments ฿0 versus ฿200,000',
      'Which explanation would help the broker understand the difference?', ['Both always pay based on average claims.', 'A lower threshold always reduces exposure.', 'Only one simulation can cross the threshold.'], 2,
      'The layer pays on individual outcomes.', 'Averages hide the chance and size of claims beyond the threshold.')),
  file('Is 90% the answer?',
    ask('Read the rear-view mirror', 'Arun', 'Someone tucked next year’s forecast into last year’s report. I need the share of last year’s earned premium that went toward that year’s claims.',
      'Last year • ฿900,000 incurred claims, ฿1,000,000 earned premium\nNext year • ฿960,000 projected claims',
      'What was last year’s loss ratio, as a percentage?', '%', 90, 'Use the matching historical period for numerator and denominator.',
      '฿900,000 ÷ ฿1,000,000 × 100 = 90%. This reports historical performance.'),
    ask('Point the windshield forward', 'Jin', 'That tells us how last year went. For the renewal, we have a new forecast and a target for the share of premium that should cover claims.',
      'Current annual premium ฿1,000,000\nProjected claims ฿960,000 • Target loss ratio 80%\nSame coverage and exposure',
      'What annual premium would meet next year’s target?', money, 1200000, 'Projected claims are the fraction of next year’s price specified by the target.',
      '฿960,000 ÷ 0.80 = ฿1,200,000. This is a 20% increase over ฿1,000,000.')),
  file('Cheaper on the cover',
    ask('Compare like terms', 'Lek', 'The owner found an offer that’s 8% cheaper. I put a December hospital bill on both calendars to see if the offers cover the same payments.',
      'Both require service in 2027.\nRequested 12/15 • Paid Jan 2027–Mar 2028\nCompetitor 12/12 • Paid in 2027\nExample • Dec 2027 care paid Feb 2028',
      'Which offer’s dates would allow this February payment to count?', ['Both schedules', 'Requested schedule only', 'Competitor only'], 1,
      'The service date works for both. Check the payment date.', 'February 2028 falls within the requested run-out period but after the competing payment window.'),
    ask('The comparison memo', 'Kwan', 'Now the owner wants a price for those three extra months to pay claims. All we have are the two quotes and the difference you spotted.',
      'Offer is 8% lower.\nAggregate paid window is three months shorter.\nNo pricing for changing the term was supplied.',
      'What should we do before calling the cheaper offer a saving?', ['Request a matched quote and show the run-out gap.', 'Value the extra protection at precisely 8%.', 'Describe the two quotes as equivalent.'], 0,
      'A price difference alone cannot isolate the cost of one contract provision.',
      'Ask for matched terms. The date example demonstrates a real difference without inventing a rate.')),

  // Team lead
  file('A favor for a friend',
    ask('A private request', 'Kwan', 'A broker just called about a large claim. “Can you send me the employee’s name and diagnosis?” I have the file open, but there’s no release on it.',
      'Client file • No approved release for personal details\nAsianWide guide allows reviewed group summaries that do not identify individuals.',
      'How should I respond to the broker?', ['Send the file privately.', 'Send initials and a rare diagnosis.', 'Decline personal detail and offer a reviewed group summary.'], 2,
      'Even partial details can identify someone.', 'Use approved, non-identifying information. Route other requests to the authorized reviewer.'),
    ask('A second favor', 'Somchai', 'That same broker is still on the phone, this time asking for a price cut. Before anyone gives an answer, check the discount you’re allowed to approve.',
      'Your authority • Up to 3% total reduction\nRequested • 7%\nLarger changes require written approval.',
      'How should you handle the requested 7% discount?', ['Apply several smaller reductions.', 'Refer the full request with evidence before promising it.', 'Agree now and document later.'], 1,
      'The limit applies to the total reduction.', 'The entire concession exceeds your discretion. Send the rationale and wait for authorized approval.')),
  file('The vanishing three months',
    ask('Two versions', 'Lek', 'The printer’s about to run the final copies. I checked the draft against what the client accepted, and three months of payment time are missing.',
      'Accepted quote • 12/15 aggregate\nDraft schedule • 12/12 aggregate\nOnly the issuing team may correct the schedule.',
      'What should happen before we release the schedule?', ['Hold release and request an authorized correction.', 'Quietly edit the signed quote.', 'Release now and mention it at renewal.'], 0,
      'A shorter window can change which payments count.', 'Stop release and preserve both versions. The issuing team must correct the schedule.'),
    ask('Close the loop', 'Pim', 'The issuing team just sent version two. I’ve kept both copies and the accepted quote. Tell me what to check before we close the file.',
      'V1 • 12/12 rejected draft\nV2 • 12/15 corrected by issuing team\nAccepted quote • 12/15\nOther approvals complete',
      'Which action verifies the correction and keeps a record?', ['Erase V1.', 'Archive the unopened email.', 'Verify all terms, log the change and release approved V2.'], 2,
      'Future reviewers need the decision history.', 'Keep the audit trail, compare the full revised copy and release only the verified version.')),
  file('The misleading average',
    ask('Join two accounts', 'Jin', 'The dashboard gave these two accounts equal weight. They cover the same period and product, but look how different the premiums are.',
      'A • Claims ฿90,000, earned premium ฿100,000\nB • Claims ฿450,000, earned premium ฿900,000',
      'What percentage of their combined earned premium went toward claims?', '%', 54, 'Add both claims amounts. Divide by both premiums combined, then multiply by 100.',
      '฿540,000 ÷ ฿1,000,000 = 54%. Averaging 90% and 50% would give each policy equal weight.',
      help('Sum portfolio claims', '฿90,000 + ฿450,000', '฿540,000 incurred', 13)),
    ask('Explain the influence', 'Somchai', 'An executive expected 70% and got a figure much closer to B’s result. I’d like you to explain that difference at the meeting.',
      'A • 90% loss ratio, 10% of portfolio premium\nB • 50% loss ratio, 90% of portfolio premium',
      'Why does B have more influence on the combined result?', ['A dominates because its loss ratio is higher.', 'B dominates because it supplies most premium.', 'Each account must receive half the weight.'], 1,
      'The denominator determines the weights.', '0.10 × 90% + 0.90 × 50% = 54%. B carries nine times the premium weight.')),
  file('The trainee is right',
    ask('A familiar mistake', 'Nida', 'Your trainee found a corrected Sunbeam roster under your keyboard. This feels familiar. Same quarter, same claims, but look at the time on each copy.',
      '09:00 draft • 25 employees all three months\n09:40 verified correction • 20, 20, 25\nPaid claims ฿78,000 • Same quarter',
      'Using the verified roster, what did claims cost per employee per month?', '฿ PEPM', 1200, 'Use the approved roster even though the original division was accurate for its inputs.',
      '฿78,000 ÷ 65 = ฿1,200 PEPM. The old value of ฿1,040 came from an outdated 75 employee-months.',
      help('Sum corrected exposure', '20 + 20 + 25', '65 employee-months', 35)),
    ask('Credit where due', 'Mali', 'I remember you catching those five March hires on your first file. Now your trainee has caught the same mistake and is waiting to hear what you think.',
      'The verified roster changed an input after the first draft.\nDownstream prices and summaries still reference the old exposure.',
      'What will you say to the trainee about fixing the rest of the file?', ['Good catch. Let’s trace the affected outputs, rerun them and record your correction.', 'We signed off on the arithmetic, so the price stands.', 'Change the display only. No one will notice.'], 0,
      'Follow the outdated number wherever it was used.',
      'Good review catches changing evidence. Preserve the old calculation, document the new source and refresh every dependent result.'))
];

export const boards = [
  file('Cover the front desk',
    ask('The owner’s first call', 'Pim', 'McGoofy, can you cover the desk? The owner of Canal Books just opened a second shop. She’s asking who picks up the cost if lots of employees get sick.',
      'Fully insured agreement\nThe owner pays a set premium.\nThe insurer promises to fund covered benefits under the policy.',
      'Under this agreement, who takes the risk that covered claims run high?', ['The broker', 'The insurer', 'The shop’s payroll clerk'], 1,
      'Who promised to pay covered benefits?', 'The insurer assumes the covered risk in this arrangement. The employer owes the premium.'),
    ask('A small clinic visit', 'Dao', 'She’s explaining the plan to staff over lunch. Let’s give her a simple clinic example, starting with what the member pays at the counter.',
      'Allowed clinic visit ฿900\nMember pays a flat ฿150 copay.\nThe insurer covers the rest.',
      'After the member pays the copay, how much will the insurer pay the clinic?', money, 750, 'Subtract the flat charge once.', '฿900 − ฿150 = ฿750. A fixed copay is a baht amount.'),
    ask('A larger bill', 'Arun', 'Someone at lunch asked what happens if they need a hospital stay. This time the member still owes part of the deductible before the percentage kicks in.',
      'Allowed admission ฿20,000\nMember pays ฿4,000 remaining deductible, then 10% of the balance.\nNo other adjustments',
      'Including the deductible, what will the member pay for the admission?', money, 5600, 'The share has two parts. Coinsurance applies only to the leftover amount.',
      '฿4,000 + 10% × ฿16,000 = ฿5,600. The insurer pays ฿14,400.'),
    ask('The late arrivals', 'Nida', 'One last thing before the owner comes back. Payroll counted the new shop’s two hires in months before they started. I’ve checked the actual dates.',
      'Verified monthly employee counts • 12, 12, 14\nDraft counts • 14, 14, 14',
      'How many employee-months should go in the corrected report?', 'employee-months', 38,
      'Follow the verified roster.', '12 + 12 + 14 = 38. The draft included four extra employee-months.'),
    ask('Your handover', 'Mali', 'I’m back. Thanks for taking those calls. The owner’s here too, so give us the short version of who pays, how benefits work and what the roster tells us.',
      'Fully insured • ฿150 fixed clinic copay\nAdmission deductible then 10% member share\n38 verified employee-months • Dependents not counted',
      'Which handover gets all three points right?', ['The owner funds all claims. There are 38 members.', 'The member pays 10% for every service.', 'Insurer funds covered benefits. Cost sharing varies. Verify dependents for PMPM.'], 2,
      'Employee-months alone cannot establish a denominator including dependents.',
      'You identified the funding, the service-specific rules and the missing exposure detail. The front desk is in good hands.')),
  file('The missing month',
    ask('A rush submission', 'Kwan', 'River Bikes needs a reply before the owner catches the afternoon ferry. They sent what looks like a full year of payments. Check the month labels with me.',
      'Requested • Jan–Dec paid experience\nReport • Jan–Oct paid and Dec paid\nNovember tab • empty, no certification of zero',
      'Which month do we still need the client to confirm?', ['November', 'December', 'January'], 0,
      'Identify the gap in the sequence.', 'November is unverified. A blank is not proof of zero payments.'),
    ask('Follow the reversal', 'Arun', 'I’m chasing that missing month. Meanwhile, a clinic corrected one bill in the months we do have. I’ve listed those three entries separately from all other payments.',
      'All other net payments ฿530,000\nT4 +฿24,000 • T5 −฿24,000 • T6 +฿20,000\nT5 reverses T4. T6 is the replacement.',
      'How much did the plan pay across the eleven verified months, after the correction?', money, 550000, 'Pair the original with the reversal before adding the replacement.',
      'The first two entries cancel. ฿530,000 + ฿20,000 = ฿550,000 for supplied months.'),
    ask('Align exposure', 'Nida', 'Arun’s total is ready. My enrollment sheet has all twelve months, though. Match the people and months to the payments we can actually verify.',
      'Jan–Oct plus Dec • 1,100 member-months\nNov • 120 member-months, payments unverified\nVerified paid ฿550,000 for supplied months',
      'What did claims cost per member per month over the verified period?', '฿ PMPM', 500, 'Match months on both sides of the division.',
      '฿550,000 ÷ 1,100 = ฿500 PMPM. Including November only in exposure would depress the estimate.'),
    ask('Catch the ferry', 'Somchai', 'The ferry is boarding. We can give the owner a useful update today, but our guide requires all twelve months before we commit to a price.',
      'Verified • ฿500 PMPM across eleven months\nOutstanding • November paid activity\nDeadline today',
      'Which reply meets today’s deadline and explains what we still need?', ['An annual quote assuming zero November payments.', 'The labeled partial result and a request for November paid data or confirmed zero.', 'A firm quote using the average as November.'], 1,
      'A complete request can meet today’s deadline while the firm price waits.',
      'The employer receives a useful update, the missing month is explicit and we have preserved the authority rule.')),
  file('The missing ฿700,000',
    ask('A million promised?', 'Kwan', 'Sunbeam’s owner is about to announce a million baht back. “I just took fifteen million away from sixteen. That’s right, isn’t it?”',
      'Gross payments ฿16,000,000\nAggregate threshold ฿15,000,000\nEligibility and specific adjustments not reviewed',
      'What should we tell the owner before the announcement goes out?', ['Confirm ฿1,000,000 as final.', 'Promise no reimbursement.', 'Hold the figure until we check eligible payments and prior layers.'], 2,
      'Gross payments can include costs outside the contract.', 'Open the signed terms and reconcile each layer before promising a total.'),
    ask('A December file', 'Lek', 'I’m glad you held that announcement. The contract sets a date range for care. One of the payments on that report was for a visit the previous December.',
      'Both covers require services in 2027.\nGross ฿16,000,000 includes ฿300,000 for Dec 2026 care.\nAll other payments qualify.',
      'After the service-date check, how much qualifies before any specific recovery?', money, 15700000, 'Remove the payment for the old service year.',
      '฿16,000,000 − ฿300,000 = ฿15,700,000. The excluded cost remains with the employer.'),
    ask('Three wires to one ID', 'Arun', 'Lek cleared the dates. These three payments belong to the only person whose costs crossed the individual threshold. Let’s work out that recovery first.',
      '฿560,000 + ฿490,000 + ฿350,000\nSpecific pays 100% above ฿1,000,000 per person.\nNo cap, prior payment or other person over threshold',
      'How much will Sunbeam recover under specific stop-loss for this person?', money, 400000, 'Add the three payments and then subtract the single-person threshold once.',
      '฿1,400,000 − ฿1,000,000 = ฿400,000. This part is already covered by the specific benefit.',
      help('Group the three payments', '฿560,000 + ฿490,000 + ฿350,000', '฿1,400,000 for the same person', 60)),
    ask('Only count it once', 'Jin', 'Arun’s figure is ready. The contract says we can’t count that same money a second time. I’ve pulled the group figures for you.',
      'Eligible ฿15,700,000 before specific\nExclude ฿400,000 reimbursed under specific.\nAggregate pays 100% over ฿15,000,000 without a cap.',
      'How much will aggregate coverage pay on its own?', money, 300000, 'Remove the specific payment before applying the aggregate threshold.',
      '฿15,700,000 − ฿400,000 = ฿15,300,000. The excess over ฿15,000,000 is ฿300,000.'),
    ask('In plain language', 'Kwan', 'The owner’s back on the line. “I thought we were getting a million. What happened?” Walk them through what we found under the original terms.',
      'Excluded payment ฿300,000\nSpecific ฿400,000 • Aggregate ฿300,000\nGross paid ฿16,000,000',
      'Which reply gives the correct combined recovery and explains why?', ['฿700,000 total. One payment was outside the term and the specific amount counts once.', '฿1 million aggregate plus specific.', 'Only the ฿300,000 aggregate amount is payable.'], 0,
      'Combine the two actual recoveries.', '฿700,000 comes back to the employer across both covers. Net cost from the report is ฿15,300,000.'),
    ask('One last amendment', 'Lek', 'Wait, I found a signed amendment. That December service qualifies after all. Its claimant still stays below the individual threshold, so only the group calculation changes.',
      'Now all ฿16,000,000 qualify.\nSpecific stays ฿400,000 and is excluded from aggregate.\nAggregate pays 100% above ฿15,000,000 without a cap.',
      'With the amendment, how much will both coverages pay together?', money, 1000000, 'Recalculate aggregate on the new eligible total, then add specific.',
      '฿16,000,000 − ฿400,000 − ฿15,000,000 = ฿600,000 aggregate. Add ฿400,000 specific for ฿1,000,000.')),
  file('The benefits fair',
    ask('At the booth', 'Dao', 'Lantern Foods is at our booth comparing two benefits packages. A staff member asks, “What would I still owe for a regular clinic visit if we picked B?”',
      'Member owes ฿900 after either primary plan.\nA • Inpatient-only gap\nB • Outpatient gap pays eligible cost up to ฿600 remaining.',
      'After B’s gap benefit, how much of the outpatient bill is left for the member?', money, 300, 'Subtract the capped benefit from member responsibility.',
      'B reimburses ฿600, leaving ฿300. A leaves all ฿900 because the visit was outpatient.'),
    ask('The expensive admission', 'Arun', 'Now the same employee wants to know about a hospital stay. Each supplement pays eligible costs up to its remaining limit. Compare the two balances they’d take home.',
      'Member owes ฿8,000 after either primary plan.\nA • ฿6,000 inpatient limit left\nB • ฿3,000 inpatient limit left',
      'How much less would the member owe with A than with B for this admission?', money, 3000, 'Compare both remaining costs under this new example.',
      'A leaves ฿2,000. B leaves ฿5,000. A protects an extra ฿3,000 for this admission.'),
    ask('Prepare the estimate', 'Nida', 'While they’re looking at those examples, the owner wants a cost estimate for A. Some claims haven’t come in yet. Start by estimating the full cost for the months we’ve seen.',
      'Paid gap benefits ฿96,000 at 80% completion\nExperience exposure 1,200 member-months\nAssume no trend or plan adjustment.',
      'Once all claims are in, what is A’s estimated gap benefit cost per member per month?', '฿ PMPM', 100, 'Divide paid by completion and spread the result across member-months.',
      '฿96,000 ÷ 0.80 = ฿120,000 ultimate. Divide by 1,200 for ฿100 PMPM.',
      help('Estimate ultimate amount', '฿96,000 ÷ 0.80', '฿120,000 ultimate', 26)),
    ask('The final projection', 'Jin', 'Nida gave us a starting rate. We don’t have much history yet, so we’ll mix in a rate from similar groups, then use next year’s enrollment to build a budget.',
      'Projected experience ฿100 PMPM • Weight 60%\nBenchmark ฿125 PMPM • Weight 40%\nFuture exposure 1,500 member-months',
      'What total do we expect A to pay in gap benefits next year?', money, 165000, 'Blend costs per member-month before multiplying by future exposure.',
      '0.60 × ฿100 + 0.40 × ฿125 = ฿110 PMPM. ฿110 × 1,500 = ฿165,000.'),
    ask('An honest comparison', 'Kwan', 'I’ll take the budget to the owner. Could you finish the card for the employees? They want to know which package leaves them paying less in each example.',
      'Member balances\nOutpatient • A ฿900, B ฿300\nAdmission • A ฿2,000, B ฿5,000',
      'Which message accurately compares the two member bills?', ['A leaves less for both.', 'B leaves less on the visit. A leaves less on the admission.', 'Either eliminates all member expense.'], 1,
      'Choose the lower balance separately for each service.', 'The choice depends on what the employer values. Both examples still leave some expense to the member.')),
  file('The renewal meeting',
    ask('Build proposal A', 'Jin', 'River Bikes finally sent the missing month. We can price both options now. For A, our projections already account for how the two coverages fit together.',
      'A • ฿800,000 specific threshold\nExpected specific ฿520,000 and aggregate ฿120,000, already coordinated\nTarget loss ratio 80% • All loads included',
      'What annual stop-loss premium meets the target for A?', money, 800000, 'Use expected insurer payments for both layers, divided by the target.',
      '(฿520,000 + ฿120,000) ÷ 0.80 = ฿800,000.',
      help('Add insured layers', '฿520,000 + ฿120,000', '฿640,000 expected recoveries', 15)),
    ask('The higher threshold', 'Arun', 'I’ve pulled B’s figures for you. The owner would keep more risk on each person, so B has its own forecast. Use the same pricing method you used for A.',
      'B • ฿1,100,000 specific threshold\nExpected specific ฿360,000 and aggregate ฿160,000, already coordinated\nTarget loss ratio 80% • All loads included',
      'What annual stop-loss premium meets the target for B?', money, 650000, 'Add the two expected recoveries and divide by 0.80.',
      '฿520,000 ÷ 0.80 = ฿650,000. B saves ฿150,000 in premium before considering retained costs.'),
    ask('An unexpected correction', 'Nida', 'Hold that second quote. Payroll sent a verified correction, and the updated roster raises B’s expected reimbursements by 10%. The pricing target stays the same.',
      'B • Prior expected recoveries ฿520,000\nIncrease 10% • Target loss ratio 80%',
      'What annual premium should replace B’s original price?', money, 715000, 'Apply a factor of 1.10 and use the same target.',
      '฿520,000 × 1.10 = ฿572,000. ฿572,000 ÷ 0.80 = ฿715,000.'),
    ask('The owner’s priority', 'Kwan', 'The owner likes B’s price but just told me, “After reimbursement, one person can’t cost us more than ฿900,000.” Check that promise even in a year without an aggregate payment.',
      'A • Premium ฿800,000, threshold ฿800,000\nB • Premium ฿715,000, threshold ฿1,100,000\n100% specific excess, no cap • Aggregate may pay nothing',
      'Which recommendation stays within the owner’s per-person limit?', ['Offer B because premium is lower.', 'Promise aggregate always covers the difference.', 'Offer A, or seek a new option within the owner’s limit.'], 2,
      'Compare each single-person retention with ฿900,000.', 'A fits the risk constraint. B can leave the employer ฿200,000 over its limit on one person.'),
    ask('Before the handshake', 'Somchai', 'Kwan thinks 5% off A would seal the deal. Before you shake hands, check what you can promise on your own.',
      'Authority 2% • Any larger concession requires prior manager approval.\nRequested 5% on option A',
      'Who needs to review the full discount before you can agree to it?', ['An authorized manager with the rationale', 'A trainee entering the discount', 'The broker alone'], 0,
      'The approval limit is based on the full request.', 'Submit the requested change with evidence. Keep the current authorized price in force until approval.')),
  file('Renewal Friday',
    ask('The first call', 'Dao', 'First call of the morning, McGoofy. This bill qualifies under A only. Earlier claims used part of the annual benefit, so the owner needs the balance before her meeting.',
      'Member expense ฿1,600\nA • Annual gap limit ฿3,000, used ฿2,100, reimburses up to remaining limit\nB • Service excluded',
      'After A pays what it can, how much is left for the member?', money, 700, 'Find the unused benefit first, then subtract the payment.',
      'A has ฿900 left and reimburses ฿900, leaving ฿700. B pays zero, leaving ฿1,600.'),
    ask('An urgent interruption', 'Pim', 'I have another owner on the line. They want a firm January renewal today, but the last month of payments is blank. What can I tell them while you’re busy?',
      'Required • Twelve months of confirmed paid experience\nReceived • January through November only',
      'Which reply meets today’s deadline without making an unsupported promise?', ['Promise a firm price from the eleven months.', 'Document the gap and request December paid results or confirmed zero.', 'Enter December as zero yourself.'], 1,
      'The immediate response can identify a specific missing input.', 'Requesting the missing information lets you protect the quote while the client obtains it.'),
    ask('Back to Sunbeam', 'Jin', 'Remember Sunbeam, your very first client? Look how they’ve grown. The projections already account for both coverages working together. Let’s start with what they’d pay us.',
      'A • Specific ฿720,000, aggregate ฿180,000\nB • Specific ฿420,000, aggregate ฿240,000\nExpected reimbursements • Target loss ratio 75% with all loads included',
      'How much less annual premium would Sunbeam pay for B than for A?', money, 320000, 'Calculate both total insured losses and divide their difference by 0.75.',
      'A costs ฿900,000 ÷ 0.75 = ฿1,200,000. B costs ฿660,000 ÷ 0.75 = ฿880,000. Premium saving is ฿320,000.',
      help('Reconcile projections', 'A 720,000 + 180,000 • B 420,000 + 240,000', 'Expected benefits A ฿900,000 • B ฿660,000', 45)),
    ask('A smaller saving', 'Arun', 'That’s the price difference. The owner wants to know what B would save them after they’ve paid claims and received reimbursements too.',
      'Expected claims ฿12,000,000 • Ignore common fees\nA • Recover ฿900,000 and pay ฿1,200,000 premium\nB • Recover ฿660,000 and pay ฿880,000 premium',
      'How much less would B cost Sunbeam overall in an average year?', money, 80000, 'Subtract recoveries from gross claims and add the premium for each option.',
      'A totals ฿12,300,000. B totals ฿12,220,000. The ฿320,000 premium saving shrinks by ฿240,000 of additional expected retained cost.'),
    ask('Sign or refer?', 'Kwan', 'The owner just gave us a hard limit on what they can bear for one person. Meanwhile the broker wants 7% off. I need an answer to both before I call back.',
      'Single-person retention ceiling ฿1,200,000\nA retains up to ฿1,000,000 • B up to ฿1,500,000\nAggregate may pay nothing • Your discount authority 3%',
      'Which recommendation respects the owner’s risk limit and your discount authority?', ['B and 7% off immediately.', 'A and 7% off immediately.', 'A or a revised compliant option. Refer the 7% request for approval.'], 2,
      'Both the retention and the requested discount must fit their respective limits.',
      'A meets the ceiling. B could exceed it even with lower expected cost. Refer the concession and discuss temporary cash needs before reimbursement.'),
    ask('Your turn to teach', 'Mali', 'I saw you wave to the new recruit as the lift opened. They’ve got a question for you. “If Sunbeam expects ฿12 million in claims, why didn’t you divide all of that by 0.75?”',
      'Total plan claims ฿12,000,000\nExpected stop-loss benefits under A ฿900,000\nPremium basis • Insured loss at a 75% target loss ratio',
      'How would you explain which part of the risk we’re pricing?', ['We price the reimbursements AsianWide expects to pay. The employer keeps the rest of the claims.', 'All claims belong to the stop-loss insurer.', 'The threshold is always the annual premium.'], 0,
      'Trace which portion actually leaves the insurer’s account.',
      '฿900,000 ÷ 0.75 prices A at ฿1,200,000. Your first customer is still here, and now you can teach the next underwriter.'))
];

// Stable local seed keeps saved answers and delegated work attached to the same file.
// Optional stage is 1-based and limits the available specialties for early practice.
const clients = ['Sunbeam Printing', 'Lotus Café', 'River Bikes', 'Canal Books', 'Fern Studio',
  'Lantern Foods', 'Orchid Textiles', 'Blue Kite Games', 'Pearl Ceramics', 'Rainy Day Records'];
const baht = n => '฿' + n.toLocaleString('en-US');
export function extra(seed = 0, stage = 6) {
  let hash = 2166136261;
  for (const c of String(seed)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  let state = hash >>> 0;
  const roll = n => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * n);
  };
  const pick = xs => xs[roll(xs.length)];
  const count = 2 * Math.min(6, Math.max(1, Math.floor(Number(stage)) || 6));
  const kind = (Number.isSafeInteger(seed) ? Math.abs(seed) : state) % count;
  const client = pick(clients);
  const B = baht;
  const issue = (label, ...steps) => file(client + ' · ' + label, ...steps);
  switch (kind) {
    case 0: {
      const price = 1000 * (roll(25) + 3), deductible = 500 * (roll(5) + 1);
      const percent = pick([10, 20, 25, 30]), share = deductible + (price - deductible) * percent / 100;
      const bill = 'Allowed ' + B(price) + '\nDeductible remaining ' + B(deductible) + '\nMember pays ' + percent + '% of balance. No other cost sharing.';
      return issue('The clinic slip',
        ask('A crumpled receipt', 'Dao', 'The member circled the percentage on this clinic bill. There’s also a deductible left to pay. Let’s make sure they know what to bring to the counter.',
          bill, 'Including both charges, how much does the member owe?', money, share, 'Apply the deductible before coinsurance.',
          B(deductible) + ' plus ' + B(share - deductible) + ' in coinsurance gives ' + B(share) + '.',
          help('Find the balance', B(price) + ' minus ' + B(deductible), B(price - deductible) + ' after deductible', 10)),
        ask('Check the split', 'Arun', 'Thanks for sorting out the member’s bill. The clinic needs the amount it should expect from the insurer too.',
          bill, 'How much of the allowed bill does the plan pay?', money, price - share, 'Remove both member charges from the allowed amount.',
          B(price) + ' minus ' + B(share) + ' leaves ' + B(price - share) + '.'));
    }
    case 1: {
      const base = 20 + roll(60), change = pick([-8, -5, 3, 6, 12]), exp = 3 * base + change;
      const cost = (roll(20) + 9) * 50, roster = 'Covered employees • ' + [base, base, base + change].join(', ') + '\nQuarterly claims ' + B(exp * cost);
      return issue('The moving roster',
        ask('An updated roster', 'Nida', 'One branch changed staffing in the last month of the quarter. I’ve put the monthly counts in order so we can check the exposure before quoting a rate.', roster,
          'How many employee-months did the branch have across all three months?', 'employee-months', exp, 'Sum all monthly counts.',
          base + ' + ' + base + ' + ' + (base + change) + ' = ' + exp + ' employee-months.'),
        ask('Per employee', 'Mali', 'Those counts give us a fair way to compare this branch with branches of different sizes. Use the full quarter’s claims and the employee-months you just counted.', roster,
          'What was the cost per employee per month?', '฿ PEPM', cost, 'Divide by total employee-months.',
          B(exp * cost) + ' ÷ ' + exp + ' = ' + B(cost) + ' PEPM.',
          help('Reconcile roster', [base, base, base + change].join(' + '), exp + ' employee-months', 38)));
    }
    case 2: {
      const mm = (roll(15) + 3) * 100, rate = (roll(10) + 2) * 25;
      const old = 1000 * (roll(10) + 1), adj = pick([-2000, 1000, 3500]), total = mm * rate;
      const ledger = 'Other payments ' + B(total - old) + '\nOriginal +' + B(old - adj + 3000) + ' • Reversal −' + B(old - adj + 3000) + '\nReplacement +' + B(old);
      return issue('Correction notice',
        ask('Check the signs', 'Arun', 'The clinic corrected a bill, and now the first payment shows up twice with opposite signs. I’ve kept the other payments separate so you can trace the change.', ledger, 'What’s the net total paid, including the other payments?', money, total,
          'The first two entries for this episode cancel.', B(total - old) + ' plus the replacement ' + B(old) + ' equals ' + B(total) + '.'),
        ask('Update the report', 'Nida', 'I have the matching enrollment count for Arun’s corrected ledger. We can finally give the owner a monthly cost for each covered person.', ledger + '\nExposure ' + mm + ' member-months',
          'What’s the corrected cost per member per month?', '฿ PMPM', rate, 'Spread net paid over member-months.',
          B(total) + ' ÷ ' + mm + ' = ' + B(rate) + ' PMPM.',
          help('Total signed entries', 'Other payments plus the replacement', B(total) + ' net paid', 18)));
    }
    case 3: {
      const fixed = 10000 * (roll(20) + 80), fees = 10000 * (roll(8) + 5), premium = 10000 * (roll(10) + 9);
      const diff = pick([-10, -6, -2, 0, 4, 8, 12]) * 10000, retained = fixed + diff - fees - premium;
      const slip = 'Annual insured price ' + B(fixed) + '\nSelf-funded estimate • Retained claims ' + B(retained) + ', fees ' + B(fees) + ', stop-loss ' + B(premium);
      return issue('The funding vote',
        ask('Budget day', 'Jin', 'The owner has one price for the insured plan. To put self-funding beside it, we’ll need to include the costs they’d pay even in a quiet year.', slip,
          'What is the full expected annual cost of self-funding?', money, fixed + diff, 'Add retained claims and both fixed items.',
          'Total fixed items are ' + B(fees + premium) + '. Add retained claims for ' + B(fixed + diff) + '.',
          help('Sum the fixed items', B(fees) + ' + ' + B(premium), B(fees + premium) + ' fixed costs', 12)),
        ask('The vote', 'Kwan', 'Thanks for totaling the budget. The board wants to see the expected amounts side by side before we discuss how far actual claims could swing.', slip,
          'Which option has the lower expected annual cost, or do they cost the same?', ['Fully insured', 'Self-funded', 'Same expected cost'], diff > 0 ? 0 : diff < 0 ? 1 : 2,
          'Compare the self-funded total with the insured price.',
          'Insured ' + B(fixed) + ' versus self-funded ' + B(fixed + diff) + '. Actual retained claims can vary.'));
    }
    case 4: {
      const threshold = pick([300000, 500000, 800000]), a = threshold - (1 + roll(10)) * 10000;
      const b = (roll(24) + 4) * 10000, same = !!roll(2), gross = same ? a + b : Math.max(a, b);
      const note = 'Eligible annual payments • ID 4 ' + B(a) + ', ID ' + (same ? 4 : 9) + ' ' + B(b) +
        '\n100% above ' + B(threshold) + ' per person • No other adjustments';
      return issue('The second payment',
        ask('Check the IDs', 'Arun', 'Another payment came in just before close. Check the IDs before you add anything together. We need the largest amount that belongs to any one person.', note,
          'What is the highest annual total for one person?', money, gross, 'Combine payments only for matching IDs.',
          (same ? 'Both payments belong together. ' : 'The two IDs must stay separate. ') + 'Largest total ' + B(gross) + '.'),
        ask('Test specific coverage', 'Lek', 'Arun’s checked who each payment belongs to. The employer wants to know how much comes back once we apply the threshold separately to each person.', note,
          'What is the total specific stop-loss reimbursement across all IDs?', money, Math.max(0, gross - threshold), 'A person below the threshold contributes zero.',
          'The most any one person reached is ' + B(gross) + '. Total qualifying excess is ' + B(Math.max(0, gross - threshold)) + '.'));
    }
    case 5: {
      const year = 2027 + roll(9), end = pick([0, 3, 6]), lag = roll(7), prior = !!roll(2);
      const service = prior ? 'December ' + year : 'January ' + (year + 1);
      const label = n => n ? ['Jan','Feb','Mar','Apr','May','Jun'][n - 1] + ' ' + (year + 1) : 'Dec ' + year;
      const dates = 'Aggregate • Services in ' + year + ', paid Jan ' + year + ' through ' + label(end) +
        '\nClaim • Service ' + service + ', paid ' + label(lag || 1);
      const paid = (lag || 1) <= end;
      return issue('The calendar desk',
        ask('Two windows', 'Lek', 'The quote left out the shorthand for the group’s coverage period. The signed schedule still has both date ranges. Count the months for care first and payment second.', dates, 'Which contract term matches these aggregate coverage dates?',
          ['12/12', '12/15', '12/18'], end / 3, 'Add any payment run-out months to the twelve original months.',
          'Twelve months for services and ' + (12 + end) + ' months for payment.'),
        ask('Date test', 'Arun', 'Now try the bill against Lek’s calendar. Let’s tell the client exactly which date, if any, keeps this bill from counting.', dates, 'Which of the bill’s dates fall outside the allowed windows?',
          ['Neither', 'Service only', 'Payment only', 'Both'], (prior ? 0 : 1) + (paid ? 0 : 2),
          'Test service and payment independently.', 'Service ' + (prior ? 'qualifies' : 'falls outside the year') + '. Payment ' + (paid ? 'is in the window.' : 'is too late.')));
    }
    case 6: {
      const limit = (roll(9) + 2) * 500, left = roll(limit / 100 + 1) * 100, owed = (roll(18) + 1) * 200;
      const inpatient = !!roll(3), payment = inpatient ? Math.min(left, owed) : 0;
      const schedule = 'Inpatient-only gap • Annual cap ' + B(limit) + ' • Used ' + B(limit - left) +
        '\n' + (inpatient ? 'Eligible inpatient' : 'Excluded outpatient') + ' member expense ' + B(owed);
      return issue('The remaining benefit',
        ask('Check the limit', 'Dao', 'The member remembers using some of this year’s benefit, but they’ve lost track of how much. Let’s check the balance before we look at the new bill.', schedule,
          'How much of the annual gap limit was unused before this visit?', money, left, 'Deduct the previously used benefits.',
          'The unused balance before this claim is ' + B(left) + '.'),
        ask('Quote the balance', 'Kwan', 'We’ve got the remaining limit. Now the member’s asking, “Does my visit qualify, and how much is coming out of my pocket?” Check the type of care first.', schedule,
          'After any gap reimbursement, how much is left for the member to pay?', money, owed - payment, 'Check eligibility first, then the benefit limit.',
          'Gap payment is ' + B(payment) + '. This leaves ' + B(owed - payment) + ' with the member.',
          help('Find remaining cap', B(limit) + ' minus ' + B(limit - left), B(left) + ' of unused limit', 10)));
    }
    case 7: {
      const cost = (9 + roll(18)) * 50, benchmark = (16 + roll(16)) * 50, weight = pick([20, 40, 60, 80]);
      const completion = pick([60, 75, 80, 90]), mm = (1 + roll(12)) * 100, paid = cost * mm * completion / 100;
      const quote = 'Paid ' + B(paid) + ' at ' + completion + '% completion • ' + mm + ' member-months';
      const blend = (cost * weight + benchmark * (100 - weight)) / 100;
      return issue('A fresh forecast',
        ask('Allow for unpaid claims', 'Arun', 'Some of this group’s bills are still arriving. Before Jin compares them with other groups, we need an estimate that includes the unpaid part too.', quote,
          'What is the estimated cost per member per month once all claims are in?', '฿ PMPM', cost, 'Divide by the completion fraction and then by exposure.',
          'Estimated ultimate ' + B(mm * cost) + ' across ' + mm + ' member-months gives ' + B(cost) + ' PMPM.',
          help('Estimate ultimate', B(paid) + ' ÷ ' + (completion / 100), B(cost * mm) + ' estimated ultimate', 24)),
        ask('Select a weighted estimate', 'Jin', 'Arun’s estimate and the reference group’s rate now cover the same future period. The guide tells us how much weight to give our own figures.',
          'Experience ' + B(cost) + ' PMPM • Weight ' + weight + '%\nReference ' + B(benchmark) + ' PMPM • Use remaining weight',
          'After combining the two rates, what cost per member per month should we use?', '฿ PMPM', blend, 'Multiply each amount by its own weight before adding.',
          weight + '% of ' + B(cost) + ' plus ' + (100 - weight) + '% of ' + B(benchmark) + ' gives ' + B(blend) + ' PMPM.'));
    }
    case 8: {
      const current = 1000000, change = pick([-8, -4, 3, 5, 8, 10, 12, 18]), target = pick([70, 75, 80, 85]);
      const price = current + change * 10000, claims = price * target / 100;
      return issue('A change at renewal',
        ask('New indicated price', 'Jin', 'The renewal forecast already includes the benefit changes and expected cost growth. We need a price that gives claims their agreed share of the premium.',
          'Expected insured claims ' + B(claims) + '\nTarget loss ratio ' + target + '% • No extra loads',
          'What annual premium meets the target loss ratio?', money, price, 'Divide insured claims by the target expressed as a decimal.',
          B(claims) + ' ÷ ' + (target / 100) + ' = ' + B(price) + '.'),
        ask('State the change', 'Kwan', 'I have the two prices. The owner’s asking how big the change is relative to the original premium. I’ll tell them which direction it went.', 'Old ' + B(current) + ' • New ' + B(price) + '\nExposure and benefits unchanged',
          'How large is the percentage change? Enter a positive number.', '%', Math.abs(change), 'Divide the absolute difference by the old premium and multiply by 100.',
          'The annual price ' + (change > 0 ? 'rises' : 'falls') + ' by ' + Math.abs(change) + '%.',
          help('Compare the amounts', B(price) + ' versus ' + B(current), B(Math.abs(price - current)) + ' absolute difference', 14)));
    }
    case 9: {
      const low = (3 + roll(5)) * 100000, high = (9 + roll(8)) * 100000, chance = pick([10, 20, 25, 40, 50]);
      const excess = high - low;
      const terms = 'One person • ' + chance + '% chance of ' + B(high) + ', otherwise zero\n100% above ' + B(low) + ' • No cap';
      return issue('A year of extremes',
        ask('High-cost outcome', 'Arun', 'We’re testing a year when one person needs expensive care. For this first calculation, assume that bill actually arrives. We’ll consider how likely it is next.', terms, 'How much would specific coverage pay in that high-cost year?', money, excess,
          'The employer retains the threshold.', B(high) + ' minus ' + B(low) + ' leaves ' + B(excess) + ' covered.'),
        ask('Allow for probability', 'Jin', 'That’s what happens in the expensive year. For the budget we need an average that also includes the years with no claim.', terms,
          'Across both outcomes, what is the expected annual specific reimbursement?', money, excess * chance / 100, 'Weight the positive excess by its chance of occurring.',
          B(excess) + ' × ' + (chance / 100) + ' = ' + B(excess * chance / 100) + '.',
          help('Isolate insured layer', B(high) + ' minus ' + B(low), B(excess) + ' in the high outcome', 14)));
    }
    case 10: {
      const share = (1 + roll(9)) * 100000, small = (6 + roll(5)) * 10, big = (3 + roll(3)) * 10;
      const a = share * small / 100, b = (1000000 - share) * big / 100;
      const sheet = 'A • Claims ' + B(a) + ', premium ' + B(share) + '\nB • Claims ' + B(b) + ', premium ' + B(1000000 - share);
      return issue('Review the portfolio',
        ask('The combined result', 'Jin', 'Both teams sent reports for the same period and counted claims the same way. I need one figure for the whole book, taking both premiums into account.', sheet,
          'What percentage of total earned premium went toward claims?', '%', (a + b) / 10000, 'Use total claims divided by total earned premium.',
          B(a + b) + ' ÷ ฿1,000,000 gives ' + ((a + b) / 10000) + '%.',
          help('Sum incurred claims', B(a) + ' + ' + B(b), B(a + b) + ' combined claims', 13)),
        ask('Which carries more weight?', 'Somchai', 'I’m testing how sensitive that combined result is. Suppose one account’s loss ratio changes by a percentage point and the premiums stay the same.', sheet,
          'Which account’s change would move the combined ratio more, or would they tie?', ['A', 'B', 'Same influence'], share > 500000 ? 0 : share < 500000 ? 1 : 2,
          'Compare each share of combined premium.', 'A supplies ' + share / 10000 + '% of the premium and B supplies ' + (100 - share / 10000) + '%. Those are their weights.'));
    }
    default: {
      const cap = 1 + roll(6), concession = 1 + roll(8), total = (10 + roll(25)) * 50000;
      const memo = 'Annual premium ' + B(total) + ' • Discount request ' + concession + '%\nWritten authority up to and including ' + cap + '% • All other checks complete';
      return issue('A last-minute request',
        ask('Check the impact', 'Kwan', 'A broker has asked for a discount. I’d like to know what that request would cost before I call back. We haven’t agreed to anything yet.', memo, 'If approved, what would the new annual premium be?', money, total * (100 - concession) / 100,
          'Subtract the requested reduction from the starting price.', 'The reduction is ' + B(total * concession / 100) + '. Proposed price ' + B(total * (100 - concession) / 100) + '.',
          help('Calculate reduction', B(total) + ' × ' + concession + '%', B(total * concession / 100) + ' off', 22)),
        ask('Check your authority', 'Somchai', 'Now we know the price. Before Kwan calls the broker, check where the requested percentage falls under your written authority.', memo,
          'Can you approve this discount yourself, or does it need review?', ['Outside authority. Refer first.', 'Within authority. Document the decision.', 'Split the reduction into unrecorded changes.'], concession > cap ? 0 : 1,
          'The maximum includes the stated percentage.', 'The request is ' + concession + '% and your ceiling is ' + cap + '%. ' + (concession > cap ? 'Escalate before committing.' : 'Record the rationale and decision.')));
    }
  }
}

