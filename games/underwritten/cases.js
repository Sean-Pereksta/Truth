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
    ask('The price of cover', 'Pim', 'Sunbeam sent two receipts. The owner wants to know which one belongs in her premium folder.',
      'Sunbeam Printing • Fully insured\nApril 1 • Employer paid insurer ฿8,000 for April cover.\nApril 24 • Insurer paid hospital ฿5,000 for a visit.',
      'How much was the monthly premium?', money, 8000, 'Look for the payment that bought coverage.',
      'The employer bought April cover for ฿8,000. The ฿5,000 went the other way as a claim payment.'),
    ask('A little too soon', 'Mali', 'The owner wrote “annual profit” next to the ฿3,000 difference. Help her label it.',
      'April premium ฿8,000\nOne April claim paid ฿5,000\nAll other claims, expenses and months missing',
      'What can we say with certainty?', ['Annual profit is ฿3,000.', 'These two payments differ by ฿3,000.', 'Annual profit is ฿36,000.'], 1,
      'Do we have a full year of income and costs?',
      'We know only two cash movements in one month. Other months, unpaid claims and operating costs can change the result.')),
  file('The optimistic poster',
    ask('Check the artwork', 'Dao', 'The print shop is waiting. We promised to show both the old and new plan shares.',
      'Lotus Café • Staff notice\nPlan share rises from 80% to 84%.\nAllowed bill ฿10,000 • No other cost sharing',
      'How much does the new plan pay?', money, 8400, 'Use the new percentage as a decimal.',
      '฿10,000 × 0.84 = ฿8,400. The member pays the remaining ฿1,600.'),
    ask('One word matters', 'Kwan', 'The headline says “up 4%.” Someone in payroll thinks it should say five. Settle the argument.',
      'Previous share 80%\nRevised share 84%',
      'Which notice gets both comparisons right?', ['Up 5 points, or 4% relative', 'Up 4 points, or 4% relative', 'Up 4 points, or 5% relative'], 2,
      'Subtract to find points. Divide the change by the old share to find the relative increase.',
      '84 − 80 = 4 percentage points. That increase divided by the old 80 gives 0.05, or 5%.')),
  file('The second visit',
    ask('A worn deductible card', 'Arun', 'The first visit used part of this year’s deductible. The clinic is asking about the next visit.',
      'Allowed amount ฿10,000\nDeductible still to pay ฿2,000\nMember pays 20% after deductible • No other charges or caps',
      'What is the member’s total share?', money, 3600, 'Take the deductible first. Apply 20% only to the balance.',
      'The balance is ฿8,000. The member owes ฿2,000 + ฿1,600 = ฿3,600. Applying 20% to the whole charge would count some costs twice.'),
    ask('Balance the receipt', 'Dao', 'Check the split before I print the explanation of benefits.',
      'Allowed charge ฿10,000\nMember owes ฿3,600, including the remaining deductible.\nOnly two payers',
      'How much does the primary plan pay?', money, 6400, 'The two pieces must add up to the allowed charge.',
      '฿10,000 − ฿3,600 = ฿6,400. This is also 80% of the ฿8,000 left after the deductible.')),
  file('The extra five',
    ask('January’s empty chairs', 'Nida', 'Sunbeam has 25 employees now. The boss used that count for all three months, but five joined in March.',
      'Covered employees\nJanuary 20 • February 20 • March 25\nQuarterly claims ฿78,000',
      'What was cost per employee per month?', '฿ PEPM', 1200, 'Sum the three actual monthly counts before dividing.',
      '20 + 20 + 25 = 65 employee-months. ฿78,000 ÷ 65 = ฿1,200. Using 75 would invent ten months of exposure.'),
    ask('Count the families', 'Arun', 'The next report includes dependents. I need the same total on a per-member basis.',
      'Covered members, including employees\nJanuary 40 • February 40 • March 50\nQuarterly claims ฿78,000',
      'What is the cost per member per month?', '฿ PMPM', 600, 'Each employee is already in the member count.',
      '40 + 40 + 50 = 130 member-months. ฿78,000 ÷ 130 = ฿600 PMPM.'),
    ask('One total, two rates', 'Mali', 'A trainee thinks the second report lost half the money. Explain the difference.',
      'Sunbeam • ฿78,000 of claims\n฿1,200 PEPM • ฿600 PMPM',
      'Why are both figures valid?', ['Members include dependents, so the same cost is spread over more people.', 'Dependents paid half the claims.', 'The member report covers half the quarter.'], 0,
      'Which part of the division changed?', 'The total and period stayed fixed. Member-months were twice the employee-months, so cost per unit halved.')),

  // Junior
  file('Eleven tabs',
    ask('The blank square', 'Pim', 'The cover reads “annual.” My finger lands on a blank when I turn to December.',
      'Fern Studio • Annual claims\nJan–Nov ฿2,640,000\nDec — blank • No note explaining the blank',
      'How should the working paper label ฿2,640,000?', ['Estimated full year', 'Confirmed annual payments', 'Reported January through November only'], 2,
      'A blank may mean no data arrived.', 'Eleven months are evidenced. December could be zero, omitted or still in progress.'),
    ask('Ask once, ask well', 'Kwan', 'The client can get us one reply before closing. Make the question count.',
      'Need a full calendar year for a firm quote.\nDecember missing • Paid or incurred basis unspecified',
      'Which request clears both issues?', ['Confirm the total looks reasonable.', 'Send December or confirm zero activity, and specify paid or incurred basis.', 'Send a current employee count.'], 1,
      'We need a missing period and the definition of the reported amounts.', 'Confirming both the period and reporting basis lets us compare like periods and avoids treating silence as zero.')),
  file('The bill that came back',
    ask('Three lines, one visit', 'Arun', 'I found three transactions for the same episode. Follow the signs, even on the line that looks familiar.',
      'Episode 074 • Ledger\nT1 Original +฿12,000\nT2 Reversal −฿12,000\nT3 Replacement +฿9,500',
      'How much was paid net?', money, 9500, 'A negative entry cancels an earlier payment here.',
      '฿12,000 − ฿12,000 + ฿9,500 = ฿9,500. The first pair cancels exactly.'),
    ask('Save the evidence', 'Lek', 'A spreadsheet rule removes every repeated episode number. Should we use it here?',
      '074 • T1 original, T2 reversal, T3 corrected payment\nThree unique transaction IDs',
      'Which audit record is sound?', ['Keep all three, link the reversal and reconcile net.', 'Keep only the first transaction.', 'Delete every row for episode 074.'], 0,
      'An episode and a transaction are different units.', 'A single episode can have many valid transactions. Removing rows by episode alone erases real activity.')),
  file('Busier or costlier?',
    ask('A quieter clinic', 'Arun', 'The waiting room looks quieter. Did costs follow?',
      'Canal Books • Each period has 1,000 member-months.\nOld • 100 claims averaging ฿1,000\nNew • 80 claims averaging ฿1,500',
      'What is the new PMPM cost?', '฿ PMPM', 120, 'Multiply new count by new average payment, then divide by member-months.',
      '80 × ฿1,500 = ฿120,000. Divide by 1,000 member-months for ฿120 PMPM.'),
    ask('Explain the jump', 'Jin', 'The owner saw fewer claims and expected savings. Pick a line for our report.',
      'Exposure unchanged\nClaim count 100 → 80\nAverage claim ฿1,000 → ฿1,500\nPMPM ฿100 → ฿120',
      'What drove the higher cost?', ['Frequency rose 20%.', 'Severity fell 50%.', 'A 50% severity rise more than offset a 20% frequency fall.'], 2,
      'Frequency describes how often. Severity describes how much each time.',
      'The new frequency factor is 0.8 and the severity factor is 1.5. Together they give 1.2 times last year’s cost per member-month.')),
  file('Two budgets',
    ask('Add the moving pieces', 'Nida', 'Lotus Café is comparing two ways to finance next year. The owner wants a full-year budget.',
      'Fully insured • ฿1,300,000 fixed\nSelf-funded • ฿1,000,000 expected retained claims, ฿80,000 fees, ฿150,000 stop-loss premium',
      'What is expected annual self-funded cost?', money, 1230000, 'Add the retained claims to both fixed costs.',
      '฿1,000,000 + ฿80,000 + ฿150,000 = ฿1,230,000. Expected saving is ฿70,000.'),
    ask('The rainy year', 'Kwan', 'Now suppose retained claims rise. The owner wants to call the saving guaranteed.',
      'Fixed insured option ฿1,300,000\nSelf-funded bad year • ฿1,200,000 retained claims + ฿230,000 fixed costs',
      'How do the budgets compare in that year?', ['Self-funding saves ฿70,000.', 'Self-funding costs ฿130,000 more.', 'Both cost ฿1,300,000.'], 1,
      'Use the new retained amount in place of the old estimate.',
      'The new total is ฿1,430,000. A ฿70,000 expected saving can become a ฿130,000 extra cost.')),

  // Underwriter
  file('Three hospitals, one person',
    ask('Match the claimant', 'Arun', 'Three hospitals sent separate statements. The same anonymous claimant ID appears on every one.',
      'ID 72 • Eligible this year\n฿240,000 + ฿310,000 + ฿180,000\n100% above ฿500,000 per person • No prior recovery or cap',
      'What specific reimbursement is due?', money, 230000, 'Combine eligible payments by person before applying the annual threshold.',
      'The three payments total ฿730,000. The employer retains ฿500,000, leaving ฿230,000 recoverable.',
      help('Group ID 72', '฿240,000 + ฿310,000 + ฿180,000', '฿730,000 eligible total', 60)),
    ask('Try three IDs', 'Lek', 'Test the same amounts on three different people. Every other term stays the same.',
      'Annual eligible totals\nID 15 ฿240,000 • ID 16 ฿310,000 • ID 17 ฿180,000\nSpecific cover pays 100% above ฿500,000 per person.',
      'What is the total specific recovery now?', money, 0, 'Does any one person reach ฿500,000?',
      'Each person is below the threshold. Specific reimbursement is zero. A group total alone cannot establish a specific benefit.')),
  file('Nobody was expensive',
    ask('Draw the cushion', 'Jin', 'Sunbeam had hundreds of small claims and no large ones. Let’s test the group protection.',
      'Annual expected eligible retained claims ฿4,000,000\nContract threshold 125% of expected claims\nNo other adjustments',
      'What is the annual aggregate attachment point?', money, 5000000, 'A 25% cushion sits above the entire expected base.',
      '฿4,000,000 × 1.25 = ฿5,000,000. Only ฿1,000,000 of that is the cushion.'),
    ask('A thousand small cuts', 'Arun', 'Here is the annual close. No one passed the specific threshold.',
      'Group-eligible amounts by half-year\n฿2,480,000 + ฿2,920,000\n100% above ฿5,000,000 aggregate • No advances or limit',
      'How much does aggregate coverage reimburse?', money, 400000, 'Compare the sum of both halves with the group threshold.',
      '฿5,400,000 − ฿5,000,000 = ฿400,000. Many small payments can trigger group protection.',
      help('Add the half-years', '฿2,480,000 + ฿2,920,000', '฿5,400,000 for the year', 14))),
  file('Paid in February',
    ask('The run-out window', 'Lek', 'Two bills were paid on the same day. Find the one that passes both aggregate date tests.',
      'Aggregate • Services in 2027, paid Jan 2027–Mar 2028\nA • Dec 2027 service, paid Feb 2028\nB • Jan 2028 service, paid Feb 2028',
      'Which passes the aggregate date test?', ['A only', 'B only', 'Both'], 0, 'The extra three months extend payment time only.',
      'A meets both windows. B was incurred in 2028, outside the permitted service period.'),
    ask('A separate clock', 'Arun', 'The specific schedule has a different basis. Read it independently.',
      'Specific • Services and payments both in 2027\nA • Dec 2027 service, paid Feb 2028\nB • Jan 2028 service, paid Feb 2028',
      'Which passes the specific date test?', ['Both', 'A only', 'Neither'], 2, 'Both payments landed in which year?',
      'Neither payment was made in 2027. Even passing the date test would still leave other eligibility checks.')),
  file('The floor under the floor',
    ask('The annual minimum', 'Nida', 'Enrollment fell. Check whether our monthly schedule still controls the annual threshold.',
      'Monthly attachment amounts total ฿4,800,000\nContractual annual minimum ฿5,000,000',
      'Which annual attachment amount applies?', money, 5000000, 'A minimum sets the lowest allowed value.',
      'The greater of ฿4,800,000 and ฿5,000,000 is ฿5,000,000.'),
    ask('Settle the advance', 'Arun', 'The employer received two interim payments. We need to close the annual account.',
      'Eligible retained loss ฿5,400,000\n100% above ฿5,000,000 • No cap\nAggregate advances ฿70,000 and ฿50,000',
      'What remains due to the employer?', money, 280000, 'Find the full-year benefit, then deduct the advances once.',
      'The benefit is ฿400,000. Subtract ฿120,000 already advanced to get ฿280,000 due.',
      help('Reconcile advances', '฿70,000 + ฿50,000', '฿120,000 already paid', 15))),

  // Benefits specialist
  file('The missing ฿1,600',
    ask('Back to the second visit', 'Dao', 'Remember the member who owed ฿3,600? Their qualifying inpatient stay has a supplemental benefit.',
      'Eligible inpatient cost sharing\nDeductible ฿2,000 • Coinsurance ฿1,600\nGap plan reimburses 100% up to ฿2,000 remaining.',
      'What must the member still pay after gap reimbursement?', money, 1600, 'Limit the benefit first. The question asks for the cost left over.',
      'Eligible cost is ฿3,600. Gap pays the remaining limit of ฿2,000. The member still owes ฿1,600.',
      help('Total cost sharing', '฿2,000 + ฿1,600', '฿3,600 before gap', 11)),
    ask('Another setting', 'Lek', 'The broker asks if a day at the outpatient clinic would work the same way.',
      'Member owes ฿3,600 for outpatient care.\nInpatient-only gap schedule • Outpatient excluded\nUnused limit ฿2,000',
      'What is the supplemental payment?', money, 0, 'Check the service type before looking at the unused balance.',
      'An unused limit cannot make an excluded service eligible. The member owes the full ฿3,600.')),
  file('Twice the benefit?',
    ask('Two equally likely bills', 'Dao', 'Choose an expense card at random. Both have an equal chance. The plan reimburses eligible costs up to a per-event cap.',
      'Small expense ฿500 • Large expense ฿4,000\nCurrent cap ฿1,000 • Each event has a 50% chance',
      'What is the average benefit per event?', money, 750, 'Apply the cap separately to each expense before averaging.',
      'The payments are ฿500 and ฿1,000. Their equally weighted average is ฿750.'),
    ask('Double the limit', 'Jin', 'The proposed schedule doubles the cap. Does our expected payment double too?',
      'Events equally likely • ฿500 or ฿4,000\nNew cap ฿2,000 per event • Pay eligible expense up to cap',
      'What is the new average payment per event?', money, 1250, 'The smaller claim stays below both caps.',
      '(฿500 + ฿2,000) ÷ 2 = ฿1,250. Compared with ฿750, that is about a 66.7% increase.')),
  file('The suspiciously cheap month',
    ask('An immature report', 'Arun', 'September looks unusually cheap. There are still invoices arriving for care in that month.',
      'September services • Paid to date ฿720,000\nActuarial estimate • 80% of ultimate cost has been paid.',
      'What is the estimated ultimate cost?', money, 900000, 'If 80% of a number is ฿720,000, divide by 0.80 to recover the whole.',
      '฿720,000 ÷ 0.80 = ฿900,000. Ultimate includes both paid and estimated unpaid amounts.'),
    ask('Two unpaid buckets', 'Jin', 'Our model splits the unpaid balance into reported and unreported amounts.',
      'Estimated ultimate ฿900,000\nPaid ฿720,000 • Reported but unpaid ฿50,000\nNo other unpaid categories',
      'How much is estimated incurred but not reported?', money, 130000, 'Find total unpaid, then remove the part already reported.',
      'The ฿180,000 unpaid includes ฿50,000 reported. This leaves ฿130,000 IBNR.',
      help('Find unpaid total', '฿900,000 − ฿720,000', '฿180,000 unpaid', 12))),
  file('Tomorrow’s cost',
    ask('Choose the right clock', 'Jin', 'Our experience needs a year of trend. Check the date on the comparison rate.',
      'Experience ฿1,000 PMPM at last midpoint\nBenchmark ฿1,200 PMPM at future midpoint\nOne year of trend at 8%',
      'Which source still needs trend?', ['Both sources', 'Experience only', 'Benchmark only'], 1,
      'A rate at the future midpoint has already reached our target date.',
      'The experience must move forward one year. Applying trend to the benchmark again would overstate it.'),
    ask('Blend the forecast', 'Kwan', 'The client wants a rate that considers their history and the approved reference group.',
      'Historical ฿1,000 PMPM, apply one year at +8%\nFuture benchmark ฿1,200 PMPM\nWeight projected experience 60%, benchmark 40%.',
      'What blended future cost should we report?', '฿ PMPM', 1128, 'Trend the historical rate, then multiply each future rate by its weight and add.',
      '0.60 × ฿1,080 + 0.40 × ฿1,200 = ฿648 + ฿480 = ฿1,128 PMPM.',
      help('Project group cost', '฿1,000 × 1.08', '฿1,080 future PMPM', 25))),

  // Senior
  file('The 20% trap',
    ask('The wrong base', 'Jin', 'A draft adds 20% to claims. The expense guide says 20% of premium instead.',
      'Covered claims ฿800,000\nExpenses and margin together take 20% of premium.\nNo additional charges',
      'What full premium supports that allocation?', money, 1000000, 'What fraction of premium is available for claims?',
      'Claims use 80% of premium. ฿800,000 ÷ 0.80 = ฿1,000,000.'),
    ask('Show your work', 'Mali', 'Why does the cheaper draft fail? Show what remains for the expense provision as a share of that draft.',
      'Draft premium ฿960,000\nExpected claims ฿800,000\nTarget expenses plus margin 20% of premium',
      'Which share actually remains?', ['About 16.67%', 'Exactly 20%', 'About 83.33%'], 0, 'Divide the leftover ฿160,000 by the full draft premium.',
      '฿160,000 ÷ ฿960,000 ≈ 16.67%. Adding 20% of claims did not reserve 20% of premium.')),
  file('Same average, different price',
    ask('The steady year', 'Arun', 'Two one-person simulations have the same average cost. Test the steady one first.',
      'Annual eligible cost is always ฿500,000.\nSpecific benefit pays 100% above ฿600,000 with no cap.',
      'What is expected annual reimbursement?', money, 0, 'An excess benefit cannot be negative.',
      'There is no scenario above the threshold. The benefit always equals zero.'),
    ask('The volatile year', 'Jin', 'The other simulation swings between two outcomes. Price only the insured layer.',
      '50% chance ฿0 • 50% chance ฿1,000,000\nSpecific benefit pays 100% above ฿600,000 with no cap.',
      'What is expected annual reimbursement?', money, 200000, 'Calculate what the insurer pays in each outcome, then average.',
      'The two possible payments are zero and ฿400,000. Each is equally likely, so the expected payment is ฿200,000.',
      help('Check high outcome', '฿1,000,000 − ฿600,000', '฿400,000 above the threshold', 12)),
    ask('Why prices diverge', 'Kwan', 'The broker sees ฿500,000 average claims for both simulations and wants identical prices.',
      'Same expected eligible cost • Same threshold\nExpected insurer payments ฿0 versus ฿200,000',
      'Which explanation fits?', ['Both always pay based on average claims.', 'A lower threshold always reduces exposure.', 'Only one simulation can cross the threshold.'], 2,
      'The layer pays on individual outcomes.', 'Averages hide the chance and size of claims beyond the threshold.')),
  file('Is 90% the answer?',
    ask('Read the rear-view mirror', 'Arun', 'The renewal file mixes the past and the projected period. Label last year first.',
      'Last year • ฿900,000 incurred claims, ฿1,000,000 earned premium\nNext year • ฿960,000 projected claims',
      'What was last year’s loss ratio as a percent?', '%', 90, 'Use the matching historical period for numerator and denominator.',
      '฿900,000 ÷ ฿1,000,000 × 100 = 90%. This reports historical performance.'),
    ask('Point the windshield forward', 'Jin', 'The target changed. Bring me the new premium using the forecast on the right page.',
      'Current annual premium ฿1,000,000\nProjected claims ฿960,000 • Target loss ratio 80%\nSame coverage and exposure',
      'What annual premium is indicated?', money, 1200000, 'Projected claims are the fraction of next year’s price specified by the target.',
      '฿960,000 ÷ 0.80 = ฿1,200,000. This is a 20% increase over ฿1,000,000.')),
  file('Cheaper on the cover',
    ask('Compare like terms', 'Lek', 'A competing offer looks 8% cheaper. Check the aggregate calendar in the fine print.',
      'Both require service in 2027.\nRequested 12/15 • Paid Jan 2027–Mar 2028\nCompetitor 12/12 • Paid in 2027\nExample • Dec 2027 care paid Feb 2028',
      'Which date tests does this example pass?', ['Both schedules', 'Requested schedule only', 'Competitor only'], 1,
      'The service date works for both. Check the payment date.', 'February 2028 falls within the requested run-out period but after the competing payment window.'),
    ask('The comparison memo', 'Kwan', 'Can we tell the owner exactly what the missing protection is worth?',
      'Offer is 8% lower.\nAggregate paid window is three months shorter.\nNo pricing for changing the term was supplied.',
      'What is the strongest next step?', ['Request a matched quote and show the run-out gap.', 'Value the extra protection at precisely 8%.', 'Describe the two quotes as equivalent.'], 0,
      'A price difference alone cannot isolate the cost of one contract provision.',
      'Ask for matched terms. The date example demonstrates a real difference without inventing a rate.')),

  // Team lead
  file('A favor for a friend',
    ask('A private request', 'Kwan', 'A broker wants the name and diagnosis behind one large claim. What may I send?',
      'Client file • No approved release for personal details\nAsianWide guide allows reviewed group summaries that do not identify individuals.',
      'Select the response.', ['Send the file privately.', 'Send initials and a rare diagnosis.', 'Decline personal detail and offer a reviewed group summary.'], 2,
      'Even partial details can identify someone.', 'Use approved, non-identifying information. Route other requests to the authorized reviewer.'),
    ask('A second favor', 'Somchai', 'The broker also wants a discount while the client waits on the phone.',
      'Your authority • Up to 3% total reduction\nRequested • 7%\nLarger changes require written approval.',
      'What can you do with the 7% request?', ['Apply several smaller reductions.', 'Refer the full request with evidence before promising it.', 'Agree now and document later.'], 1,
      'The limit applies to the total reduction.', 'The entire concession exceeds your discretion. Send the rationale and wait for authorized approval.')),
  file('The vanishing three months',
    ask('Two versions', 'Lek', 'The issued draft is on its way to the printer. The client approved a longer payment window.',
      'Accepted quote • 12/15 aggregate\nDraft schedule • 12/12 aggregate\nOnly the issuing team may correct the schedule.',
      'How should we handle the mismatch?', ['Hold release and request an authorized correction.', 'Quietly edit the signed quote.', 'Release now and mention it at renewal.'], 0,
      'A shorter window can change which payments count.', 'Stop release and preserve both versions. The issuing team must correct the schedule.'),
    ask('Close the loop', 'Pim', 'The corrected version just arrived. Tell me when to close the issue.',
      'V1 • 12/12 rejected draft\nV2 • 12/15 corrected by issuing team\nAccepted quote • 12/15\nOther approvals complete',
      'What closes the issue safely?', ['Erase V1.', 'Archive the unopened email.', 'Verify all terms, log the change and release approved V2.'], 2,
      'Future reviewers need the decision history.', 'Keep the audit trail, compare the full revised copy and release only the verified version.')),
  file('The misleading average',
    ask('Join two accounts', 'Jin', 'Both accounts use the same dates, product and incurred basis. Our dashboard averaged their percentages.',
      'A • Claims ฿90,000, earned premium ฿100,000\nB • Claims ฿450,000, earned premium ฿900,000',
      'What is the combined loss ratio as a percent?', '%', 54, 'Add both claims amounts. Divide by both premiums combined, then multiply by 100.',
      '฿540,000 ÷ ฿1,000,000 = 54%. Averaging 90% and 50% would give each policy equal weight.',
      help('Sum portfolio claims', '฿90,000 + ฿450,000', '฿540,000 incurred', 13)),
    ask('Explain the influence', 'Somchai', 'An executive expected 70%. Why is our result so much closer to the second account?',
      'A • 90% loss ratio, 10% of portfolio premium\nB • 50% loss ratio, 90% of portfolio premium',
      'Which statement is supported?', ['A dominates because its loss ratio is higher.', 'B dominates because it supplies most premium.', 'Each account must receive half the weight.'], 1,
      'The denominator determines the weights.', '0.10 × 90% + 0.90 × 50% = 54%. B carries nine times the premium weight.')),
  file('The trainee is right',
    ask('A familiar mistake', 'Nida', 'Your trainee found a corrected Sunbeam roster under your keyboard. It covers the same quarter.',
      '09:00 draft • 25 employees all three months\n09:40 verified correction • 20, 20, 25\nPaid claims ฿78,000 • Same quarter',
      'Using the verified correction, what is the PEPM cost?', '฿ PEPM', 1200, 'Use the approved roster even though the original division was accurate for its inputs.',
      '฿78,000 ÷ 65 = ฿1,200 PEPM. The old value of ฿1,040 came from an outdated 75 employee-months.',
      help('Sum corrected exposure', '20 + 20 + 25', '65 employee-months', 35)),
    ask('Credit where due', 'Mali', 'Remember your first week? The new hire is hovering, waiting to hear if speaking up was a mistake.',
      'The verified roster changed an input after the first draft.\nDownstream prices and summaries still reference the old exposure.',
      'What will you tell the trainee?', ['Good catch. Let’s trace the affected outputs, rerun them and record your correction.', 'We signed off on the arithmetic, so the price stands.', 'Change the display only. No one will notice.'], 0,
      'Follow the outdated number wherever it was used.',
      'Good review catches changing evidence. Preserve the old calculation, document the new source and refresh every dependent result.'))
];

export const boards = [
  file('Cover the front desk',
    ask('The owner’s first call', 'Pim', 'Canal Books just opened a second shop. The owner wants to know who takes the risk on their new plan.',
      'Fully insured agreement\nThe owner pays a set premium.\nThe insurer promises to fund covered benefits under the policy.',
      'Who bears the covered claim risk this year?', ['The broker', 'The insurer', 'The shop’s payroll clerk'], 1,
      'Who promised to pay covered benefits?', 'The insurer assumes the covered risk in this arrangement. The employer owes the premium.'),
    ask('A small clinic visit', 'Dao', 'The owner wants to explain the new copay at lunch.',
      'Allowed clinic visit ฿900\nMember pays a flat ฿150 copay.\nThe insurer covers the rest.',
      'What does the insurer pay?', money, 750, 'Subtract the flat charge once.', '฿900 − ฿150 = ฿750. A fixed copay is a baht amount.'),
    ask('A larger bill', 'Arun', 'A second benefit works differently. Show the member how to handle the remaining deductible.',
      'Allowed admission ฿20,000\nMember pays ฿4,000 remaining deductible, then 10% of the balance.\nNo other adjustments',
      'What is the total member share?', money, 5600, 'The share has two parts. Coinsurance applies only to the leftover amount.',
      '฿4,000 + 10% × ฿16,000 = ฿5,600. The insurer pays ฿14,400.'),
    ask('The late arrivals', 'Nida', 'Payroll accidentally included two new starters in earlier months.',
      'Verified monthly employee counts • 12, 12, 14\nDraft counts • 14, 14, 14',
      'How many verified employee-months belong in the report?', 'employee-months', 38,
      'Follow the verified roster.', '12 + 12 + 14 = 38. The draft included four extra employee-months.'),
    ask('Your handover', 'Mali', 'The owner is back. Give me the line you would put in our final note.',
      'Fully insured • ฿150 fixed clinic copay\nAdmission deductible then 10% member share\n38 verified employee-months • Dependents not counted',
      'Which handover is accurate?', ['The owner funds all claims. There are 38 members.', 'The member pays 10% for every service.', 'Insurer funds covered benefits. Cost sharing varies. Verify dependents for PMPM.'], 2,
      'Employee-months alone cannot establish a denominator including dependents.',
      'You identified the funding, the service-specific rules and the missing exposure detail. The front desk is in good hands.')),
  file('The missing month',
    ask('A rush submission', 'Kwan', 'River Bikes needs an answer before the afternoon ferry. Their file looks complete at first glance.',
      'Requested • Jan–Dec paid experience\nReport • Jan–Oct paid and Dec paid\nNovember tab • empty, no certification of zero',
      'Which period needs confirmation?', ['November', 'December', 'January'], 0,
      'Identify the gap in the sequence.', 'November is unverified. A blank is not proof of zero payments.'),
    ask('Follow the reversal', 'Arun', 'The eleven supplied months include a replacement payment. I separated its ledger from everything else.',
      'All other net payments ฿530,000\nT4 +฿24,000 • T5 −฿24,000 • T6 +฿20,000\nT5 reverses T4. T6 is the replacement.',
      'What is verified net paid for those eleven months?', money, 550000, 'Pair the original with the reversal before adding the replacement.',
      'The first two entries cancel. ฿530,000 + ฿20,000 = ฿550,000 for supplied months.'),
    ask('Align exposure', 'Nida', 'My roster has November too. Use the months that match verified claim data.',
      'Jan–Oct plus Dec • 1,100 member-months\nNov • 120 member-months, payments unverified\nVerified paid ฿550,000 for supplied months',
      'What is the verified partial-period PMPM?', '฿ PMPM', 500, 'Match months on both sides of the division.',
      '฿550,000 ÷ 1,100 = ฿500 PMPM. Including November only in exposure would depress the estimate.'),
    ask('Catch the ferry', 'Somchai', 'A timely response will do. Our guide requires twelve confirmed months before any firm quotation.',
      'Verified • ฿500 PMPM across eleven months\nOutstanding • November paid activity\nDeadline today',
      'What should we send?', ['An annual quote assuming zero November payments.', 'The labeled partial result and a request for November paid data or confirmed zero.', 'A firm quote using the average as November.'], 1,
      'A complete request can meet today’s deadline while the firm price waits.',
      'The employer receives a useful update, the missing month is explicit and we have preserved the authority rule.')),
  file('The missing ฿700,000',
    ask('A million promised?', 'Kwan', 'Sunbeam’s owner subtracted the threshold from gross payments and drafted a big announcement.',
      'Gross payments ฿16,000,000\nAggregate threshold ฿15,000,000\nEligibility and specific adjustments not reviewed',
      'What should we say before the announcement?', ['Confirm ฿1,000,000 as final.', 'Promise no reimbursement.', 'Hold the figure until we check eligible payments and prior layers.'], 2,
      'Gross payments can include costs outside the contract.', 'Open the signed terms and reconcile each layer before promising a total.'),
    ask('A December file', 'Lek', 'Here’s the signed schedule. One payment is for a service from the previous year.',
      'Both covers require services in 2027.\nGross ฿16,000,000 includes ฿300,000 for Dec 2026 care.\nAll other payments qualify.',
      'How much is eligible before any specific reimbursement?', money, 15700000, 'Remove the payment for the old service year.',
      '฿16,000,000 − ฿300,000 = ฿15,700,000. The excluded cost remains with the employer.'),
    ask('Three wires to one ID', 'Arun', 'One person crossed the individual threshold. Here are all eligible payments to that ID.',
      '฿560,000 + ฿490,000 + ฿350,000\nSpecific pays 100% above ฿1,000,000 per person.\nNo cap, prior payment or other person over threshold',
      'What is the specific benefit?', money, 400000, 'Add the three payments and then subtract the single-person threshold once.',
      '฿1,400,000 − ฿1,000,000 = ฿400,000. This part is already covered by the specific benefit.',
      help('Group the three payments', '฿560,000 + ฿490,000 + ฿350,000', '฿1,400,000 for the same person', 60)),
    ask('Only count it once', 'Jin', 'I’ve put the two clauses side by side. Rebuild the aggregate amount on the whiteboard.',
      'Eligible ฿15,700,000 before specific\nExclude ฿400,000 reimbursed under specific.\nAggregate pays 100% over ฿15,000,000 without a cap.',
      'What is the aggregate benefit alone?', money, 300000, 'Remove the specific payment before applying the aggregate threshold.',
      '฿15,700,000 − ฿400,000 = ฿15,300,000. The excess over ฿15,000,000 is ฿300,000.'),
    ask('In plain language', 'Kwan', 'The owner wants one short explanation of the original result.',
      'Excluded payment ฿300,000\nSpecific ฿400,000 • Aggregate ฿300,000\nGross paid ฿16,000,000',
      'Which summary is correct?', ['฿700,000 total. One payment was outside the term and the specific amount counts once.', '฿1 million aggregate plus specific.', 'Only the ฿300,000 aggregate amount is payable.'], 0,
      'Combine the two actual recoveries.', '฿700,000 comes back to the employer across both covers. Net cost from the report is ฿15,300,000.'),
    ask('One last amendment', 'Lek', 'A signed amendment extends both service windows. Revise the forecast before it leaves the room.',
      'Now all ฿16,000,000 qualify.\nSpecific stays ฿400,000 and is excluded from aggregate.\nAggregate pays 100% above ฿15,000,000 without a cap.',
      'What is the revised combined reimbursement?', money, 1000000, 'Recalculate aggregate on the new eligible total, then add specific.',
      '฿16,000,000 − ฿400,000 − ฿15,000,000 = ฿600,000 aggregate. Add ฿400,000 specific for ฿1,000,000.')),
  file('The benefits fair',
    ask('At the booth', 'Dao', 'Lantern Foods wants to compare two combinations. First, an ordinary outpatient visit.',
      'Member owes ฿900 after either primary plan.\nA • Inpatient-only gap\nB • Outpatient gap pays eligible cost up to ฿600 remaining.',
      'What does the member still owe with B?', money, 300, 'Subtract the capped benefit from member responsibility.',
      'B reimburses ฿600, leaving ฿300. A leaves all ฿900 because the visit was outpatient.'),
    ask('The expensive admission', 'Arun', 'Now the employer asks about a qualifying admission instead. Both supplements reimburse up to their remaining limits.',
      'Member owes ฿8,000 after either primary plan.\nA • ฿6,000 inpatient limit left\nB • ฿3,000 inpatient limit left',
      'How much less does the member pay with A than B?', money, 3000, 'Compare both remaining costs under this new example.',
      'A leaves ฿2,000. B leaves ฿5,000. A protects an extra ฿3,000 for this admission.'),
    ask('Prepare the estimate', 'Nida', 'The booth needs an estimate for package A. These are the latest supplemental benefit payments.',
      'Paid gap benefits ฿96,000 at 80% completion\nExperience exposure 1,200 member-months\nAssume no trend or plan adjustment.',
      'What is estimated ultimate benefit cost per member-month?', '฿ PMPM', 100, 'Divide paid by completion and spread the result across member-months.',
      '฿96,000 ÷ 0.80 = ฿120,000 ultimate. Divide by 1,200 for ฿100 PMPM.',
      help('Estimate ultimate amount', '฿96,000 ÷ 0.80', '฿120,000 ultimate', 26)),
    ask('The final projection', 'Jin', 'The data are thin. Use our prescribed weights and next year’s enrollment.',
      'Projected experience ฿100 PMPM • Weight 60%\nBenchmark ฿125 PMPM • Weight 40%\nFuture exposure 1,500 member-months',
      'What is projected total annual gap benefit cost for A?', money, 165000, 'Blend costs per member-month before multiplying by future exposure.',
      '0.60 × ฿100 + 0.40 × ฿125 = ฿110 PMPM. ฿110 × 1,500 = ฿165,000.'),
    ask('An honest comparison', 'Kwan', 'The employer asks which option leaves less for staff to pay. Use just our two examples.',
      'Member balances\nOutpatient • A ฿900, B ฿300\nAdmission • A ฿2,000, B ฿5,000',
      'Which message belongs on the comparison card?', ['A leaves less for both.', 'B leaves less on the visit. A leaves less on the admission.', 'Either eliminates all member expense.'], 1,
      'Choose the lower balance separately for each service.', 'The choice depends on what the employer values. Both examples still leave some expense to the member.')),
  file('The renewal meeting',
    ask('Build proposal A', 'Jin', 'River Bikes returned with complete data. We can finally price both stop-loss options.',
      'A • ฿800,000 specific threshold\nExpected specific ฿520,000 and aggregate ฿120,000, already coordinated\nTarget loss ratio 80% • All loads included',
      'What annual premium is indicated for A?', money, 800000, 'Use expected insurer payments for both layers, divided by the target.',
      '(฿520,000 + ฿120,000) ÷ 0.80 = ฿800,000.',
      help('Add insured layers', '฿520,000 + ฿120,000', '฿640,000 expected recoveries', 15)),
    ask('The higher threshold', 'Arun', 'The second option leaves more risk with the employer. Use its own projections.',
      'B • ฿1,100,000 specific threshold\nExpected specific ฿360,000 and aggregate ฿160,000, already coordinated\nTarget loss ratio 80% • All loads included',
      'What annual premium is indicated for B?', money, 650000, 'Add the two expected recoveries and divide by 0.80.',
      '฿520,000 ÷ 0.80 = ฿650,000. B saves ฿150,000 in premium before considering retained costs.'),
    ask('An unexpected correction', 'Nida', 'A verified roster adjustment just increased B’s expected insured loss by 10%. The target stays fixed.',
      'B • Prior expected recoveries ฿520,000\nIncrease 10% • Target loss ratio 80%',
      'What is B’s revised premium?', money, 715000, 'Apply a factor of 1.10 and use the same target.',
      '฿520,000 × 1.10 = ฿572,000. ฿572,000 ÷ 0.80 = ฿715,000.'),
    ask('The owner’s priority', 'Kwan', 'The owner insists that one covered person can consume at most ฿900,000 after specific recovery.',
      'A • Premium ฿800,000, threshold ฿800,000\nB • Premium ฿715,000, threshold ฿1,100,000\n100% specific excess, no cap • Aggregate may pay nothing',
      'Which presentation respects the stated limit?', ['Offer B because premium is lower.', 'Promise aggregate always covers the difference.', 'Offer A, or seek a new option within the owner’s limit.'], 2,
      'Compare each single-person retention with ฿900,000.', 'A fits the risk constraint. B can leave the employer ฿200,000 over its limit on one person.'),
    ask('Before the handshake', 'Somchai', 'Kwan wants an immediate 5% cut to close. The authorization guide is on the table.',
      'Authority 2% • Any larger concession requires prior manager approval.\nRequested 5% on option A',
      'Who must review the proposed change before commitment?', ['An authorized manager with the rationale', 'A trainee entering the discount', 'The broker alone'], 0,
      'The approval limit is based on the full request.', 'Submit the requested change with evidence. Keep the current authorized price in force until approval.')),
  file('Renewal Friday',
    ask('The first call', 'Dao', 'Two plans, one qualifying bill under Plan A. The owner needs the member balance before the morning meeting.',
      'Member expense ฿1,600\nA • Annual gap limit ฿3,000, used ฿2,100, reimburses up to remaining limit\nB • Service excluded',
      'What does the member still owe under A?', money, 700, 'Find the unused benefit first, then subtract the payment.',
      'A has ฿900 left and reimburses ฿900, leaving ฿700. B pays zero, leaving ฿1,600.'),
    ask('An urgent interruption', 'Pim', 'A second client wants a firm January renewal today. Their last month is still blank.',
      'Required • Twelve months of confirmed paid experience\nReceived • January through November only',
      'What satisfies the immediate deadline?', ['Promise a firm price from the eleven months.', 'Document the gap and request December paid results or confirmed zero.', 'Enter December as zero yourself.'], 1,
      'The immediate response can identify a specific missing input.', 'Requesting the missing information lets you protect the quote while the client obtains it.'),
    ask('Back to Sunbeam', 'Jin', 'Your first client has grown. These models already account for interaction between specific and aggregate.',
      'A • Specific ฿720,000, aggregate ฿180,000\nB • Specific ฿420,000, aggregate ฿240,000\nExpected reimbursements • Target loss ratio 75% with all loads included',
      'How much annual premium would B save compared with A?', money, 320000, 'Calculate both total insured losses and divide their difference by 0.75.',
      'A costs ฿900,000 ÷ 0.75 = ฿1,200,000. B costs ฿660,000 ÷ 0.75 = ฿880,000. Premium saving is ฿320,000.',
      help('Reconcile projections', 'A 720,000 + 180,000 • B 420,000 + 240,000', 'Expected benefits A ฿900,000 • B ฿660,000', 45)),
    ask('A smaller saving', 'Arun', 'Now compare the employer’s entire expected outlay. Both contracts start from the same eligible cost.',
      'Expected claims ฿12,000,000 • Ignore common fees\nA • Recover ฿900,000 and pay ฿1,200,000 premium\nB • Recover ฿660,000 and pay ฿880,000 premium',
      'How much expected total cost does B save?', money, 80000, 'Subtract recoveries from gross claims and add the premium for each option.',
      'A totals ฿12,300,000. B totals ฿12,220,000. The ฿320,000 premium saving shrinks by ฿240,000 of additional expected retained cost.'),
    ask('Sign or refer?', 'Kwan', 'The owner has a firm retention ceiling. The broker also asks for a 7% discount while the owner waits.',
      'Single-person retention ceiling ฿1,200,000\nA retains up to ฿1,000,000 • B up to ฿1,500,000\nAggregate may pay nothing • Your discount authority 3%',
      'What is your recommendation?', ['B and 7% off immediately.', 'A and 7% off immediately.', 'A or a revised compliant option. Refer the 7% request for approval.'], 2,
      'Both the retention and the requested discount must fit their respective limits.',
      'A meets the ceiling. B could exceed it even with lower expected cost. Refer the concession and discuss temporary cash needs before reimbursement.'),
    ask('Your turn to teach', 'Mali', 'A recruit asks why you didn’t divide all ฿12 million by 0.75. The lift doors open. This time you’re the one waving.',
      'Total plan claims ฿12,000,000\nExpected stop-loss benefits under A ฿900,000\nPremium basis • Insured loss at a 75% target loss ratio',
      'What do you tell the new hire?', ['We price the reimbursements AsianWide expects to pay. The employer keeps the rest of the claims.', 'All claims belong to the stop-loss insurer.', 'The threshold is always the annual premium.'], 0,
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
        ask('A crumpled receipt', 'Dao', 'There are two pieces of member responsibility on this slip.',
          bill, 'What is the total owed by the member?', money, share, 'Apply the deductible before coinsurance.',
          B(deductible) + ' plus ' + B(share - deductible) + ' in coinsurance gives ' + B(share) + '.',
          help('Find the balance', B(price) + ' minus ' + B(deductible), B(price - deductible) + ' after deductible', 10)),
        ask('Check the split', 'Arun', 'The clinic sent the member figure. Balance the other side.',
          bill, 'What does the plan cover?', money, price - share, 'Remove both member charges from the allowed amount.',
          B(price) + ' minus ' + B(share) + ' leaves ' + B(price - share) + '.'));
    }
    case 1: {
      const base = 20 + roll(60), change = pick([-8, -5, 3, 6, 12]), exp = 3 * base + change;
      const cost = (roll(20) + 9) * 50, roster = 'Covered employees • ' + [base, base, base + change].join(', ') + '\nQuarterly claims ' + B(exp * cost);
      return issue('The moving roster',
        ask('An updated roster', 'Nida', 'One branch changed staffing before the third month.', roster,
          'How many employee-months are represented?', 'employee-months', exp, 'Sum all monthly counts.',
          base + ' + ' + base + ' + ' + (base + change) + ' = ' + exp + ' employee-months.'),
        ask('Per employee', 'Mali', 'Use a monthly rate to compare the branch with its peers.', roster,
          'What is the PEPM cost?', '฿ PEPM', cost, 'Divide by total employee-months.',
          B(exp * cost) + ' ÷ ' + exp + ' = ' + B(cost) + ' PEPM.',
          help('Reconcile roster', [base, base, base + change].join(' + '), exp + ' employee-months', 38)));
    }
    case 2: {
      const mm = (roll(15) + 3) * 100, rate = (roll(10) + 2) * 25;
      const old = 1000 * (roll(10) + 1), adj = pick([-2000, 1000, 3500]), total = mm * rate;
      const ledger = 'Other payments ' + B(total - old) + '\nOriginal +' + B(old - adj + 3000) + ' • Reversal −' + B(old - adj + 3000) + '\nReplacement +' + B(old);
      return issue('Correction notice',
        ask('Check the signs', 'Arun', 'A payment was replaced. Trace all three entries.', ledger, 'What is total net paid?', money, total,
          'The first two entries for this episode cancel.', B(total - old) + ' plus the replacement ' + B(old) + ' equals ' + B(total) + '.'),
        ask('Update the report', 'Nida', 'Use the corrected report for the same period.', ledger + '\nExposure ' + mm + ' member-months',
          'What is the corrected PMPM?', '฿ PMPM', rate, 'Spread net paid over member-months.',
          B(total) + ' ÷ ' + mm + ' = ' + B(rate) + ' PMPM.',
          help('Total signed entries', 'Other payments plus the replacement', B(total) + ' net paid', 18)));
    }
    case 3: {
      const fixed = 10000 * (roll(20) + 80), fees = 10000 * (roll(8) + 5), premium = 10000 * (roll(10) + 9);
      const diff = pick([-10, -6, -2, 0, 4, 8, 12]) * 10000, retained = fixed + diff - fees - premium;
      const slip = 'Annual insured price ' + B(fixed) + '\nSelf-funded estimate • Retained claims ' + B(retained) + ', fees ' + B(fees) + ', stop-loss ' + B(premium);
      return issue('The funding vote',
        ask('Budget day', 'Jin', 'Add the full cost of the self-funded arrangement.', slip,
          'What is expected self-funded annual cost?', money, fixed + diff, 'Add retained claims and both fixed items.',
          'Total fixed items are ' + B(fees + premium) + '. Add retained claims for ' + B(fixed + diff) + '.',
          help('Sum the fixed items', B(fees) + ' + ' + B(premium), B(fees + premium) + ' fixed costs', 12)),
        ask('The vote', 'Kwan', 'The board wants to compare expected cost before discussing risk.', slip,
          'Which has the lower expected annual cost?', ['Fully insured', 'Self-funded', 'Same expected cost'], diff > 0 ? 0 : diff < 0 ? 1 : 2,
          'Compare the self-funded total with the insured price.',
          'Insured ' + B(fixed) + ' versus self-funded ' + B(fixed + diff) + '. Actual retained claims can vary.'));
    }
    case 4: {
      const threshold = pick([300000, 500000, 800000]), a = threshold - (1 + roll(10)) * 10000;
      const b = (roll(24) + 4) * 10000, same = !!roll(2), gross = same ? a + b : Math.max(a, b);
      const note = 'Eligible annual payments • ID 4 ' + B(a) + ', ID ' + (same ? 4 : 9) + ' ' + B(b) +
        '\n100% above ' + B(threshold) + ' per person • No other adjustments';
      return issue('The second payment',
        ask('Check the IDs', 'Arun', 'A second wire arrived. Which person has the largest annual total?', note,
          'What is the largest single-person total?', money, gross, 'Combine payments only for matching IDs.',
          (same ? 'Both payments belong together. ' : 'The two IDs must stay separate. ') + 'Largest total ' + B(gross) + '.'),
        ask('Test specific coverage', 'Lek', 'Use each person’s own annual total.', note,
          'What specific recovery is due across these IDs?', money, Math.max(0, gross - threshold), 'A person below the threshold contributes zero.',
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
        ask('Two windows', 'Lek', 'Reconstruct the contract basis using this calendar.', dates, 'What is the aggregate basis?',
          ['12/12', '12/15', '12/18'], end / 3, 'Add any payment run-out months to the twelve original months.',
          'Twelve months for services and ' + (12 + end) + ' months for payment.'),
        ask('Date test', 'Arun', 'Which date, if any, needs flagging?', dates, 'Which dates fail the aggregate test?',
          ['Neither', 'Service only', 'Payment only', 'Both'], (prior ? 0 : 1) + (paid ? 0 : 2),
          'Test service and payment independently.', 'Service ' + (prior ? 'qualifies' : 'falls outside the year') + '. Payment ' + (paid ? 'is in the window.' : 'is too late.')));
    }
    case 6: {
      const limit = (roll(9) + 2) * 500, left = roll(limit / 100 + 1) * 100, owed = (roll(18) + 1) * 200;
      const inpatient = !!roll(3), payment = inpatient ? Math.min(left, owed) : 0;
      const schedule = 'Inpatient-only gap • Annual cap ' + B(limit) + ' • Used ' + B(limit - left) +
        '\n' + (inpatient ? 'Eligible inpatient' : 'Excluded outpatient') + ' member expense ' + B(owed);
      return issue('The remaining benefit',
        ask('Check the limit', 'Dao', 'Check how much annual benefit remained just before this visit.', schedule,
          'How much was still available before this visit?', money, left, 'Deduct the previously used benefits.',
          'The unused balance before this claim is ' + B(left) + '.'),
        ask('Quote the balance', 'Kwan', 'The member wants their remaining cost after the gap plan.', schedule,
          'How much does the member still owe?', money, owed - payment, 'Check eligibility first, then the benefit limit.',
          'Gap payment is ' + B(payment) + '. This leaves ' + B(owed - payment) + ' with the member.',
          help('Find remaining cap', B(limit) + ' minus ' + B(limit - left), B(left) + ' of unused limit', 10)));
    }
    case 7: {
      const cost = (9 + roll(18)) * 50, benchmark = (16 + roll(16)) * 50, weight = pick([20, 40, 60, 80]);
      const completion = pick([60, 75, 80, 90]), mm = (1 + roll(12)) * 100, paid = cost * mm * completion / 100;
      const quote = 'Paid ' + B(paid) + ' at ' + completion + '% completion • ' + mm + ' member-months';
      const blend = (cost * weight + benchmark * (100 - weight)) / 100;
      return issue('A fresh forecast',
        ask('Allow for unpaid claims', 'Arun', 'Complete the report before comparing it with the benchmark.', quote,
          'What is estimated ultimate PMPM?', '฿ PMPM', cost, 'Divide by the completion fraction and then by exposure.',
          'Estimated ultimate ' + B(mm * cost) + ' across ' + mm + ' member-months gives ' + B(cost) + ' PMPM.',
          help('Estimate ultimate', B(paid) + ' ÷ ' + (completion / 100), B(cost * mm) + ' estimated ultimate', 24)),
        ask('Select a weighted estimate', 'Jin', 'Both rates apply to the same prospective period.',
          'Experience ' + B(cost) + ' PMPM • Weight ' + weight + '%\nReference ' + B(benchmark) + ' PMPM • Use remaining weight',
          'What is blended PMPM?', '฿ PMPM', blend, 'Multiply each amount by its own weight before adding.',
          weight + '% of ' + B(cost) + ' plus ' + (100 - weight) + '% of ' + B(benchmark) + ' gives ' + B(blend) + ' PMPM.'));
    }
    case 8: {
      const current = 1000000, change = pick([-8, -4, 3, 5, 8, 10, 12, 18]), target = pick([70, 75, 80, 85]);
      const price = current + change * 10000, claims = price * target / 100;
      return issue('A change at renewal',
        ask('New indicated price', 'Jin', 'The approved forecast already reflects trend and benefit changes.',
          'Expected insured claims ' + B(claims) + '\nTarget loss ratio ' + target + '% • No extra loads',
          'What total annual premium is indicated?', money, price, 'Divide insured claims by the target expressed as a decimal.',
          B(claims) + ' ÷ ' + (target / 100) + ' = ' + B(price) + '.'),
        ask('State the change', 'Kwan', 'Use the old premium as the baseline.', 'Old ' + B(current) + ' • New ' + B(price) + '\nExposure and benefits unchanged',
          'What is the size of the percentage change? Enter a positive number.', '%', Math.abs(change), 'Divide the absolute difference by the old premium and multiply by 100.',
          'The annual price ' + (change > 0 ? 'rises' : 'falls') + ' by ' + Math.abs(change) + '%.',
          help('Compare the amounts', B(price) + ' versus ' + B(current), B(Math.abs(price - current)) + ' absolute difference', 14)));
    }
    case 9: {
      const low = (3 + roll(5)) * 100000, high = (9 + roll(8)) * 100000, chance = pick([10, 20, 25, 40, 50]);
      const excess = high - low;
      const terms = 'One person • ' + chance + '% chance of ' + B(high) + ', otherwise zero\n100% above ' + B(low) + ' • No cap';
      return issue('A year of extremes',
        ask('High-cost outcome', 'Arun', 'Start with the expensive outcome alone.', terms, 'What would specific cover pay in that outcome?', money, excess,
          'The employer retains the threshold.', B(high) + ' minus ' + B(low) + ' leaves ' + B(excess) + ' covered.'),
        ask('Allow for probability', 'Jin', 'Now include the years when nothing is paid.', terms,
          'What is expected specific reimbursement?', money, excess * chance / 100, 'Weight the positive excess by its chance of occurring.',
          B(excess) + ' × ' + (chance / 100) + ' = ' + B(excess * chance / 100) + '.',
          help('Isolate insured layer', B(high) + ' minus ' + B(low), B(excess) + ' in the high outcome', 14)));
    }
    case 10: {
      const share = (1 + roll(9)) * 100000, small = (6 + roll(5)) * 10, big = (3 + roll(3)) * 10;
      const a = share * small / 100, b = (1000000 - share) * big / 100;
      const sheet = 'A • Claims ' + B(a) + ', premium ' + B(share) + '\nB • Claims ' + B(b) + ', premium ' + B(1000000 - share);
      return issue('Review the portfolio',
        ask('The combined result', 'Jin', 'Both accounts have aligned periods and the same incurred basis.', sheet,
          'What is the portfolio loss ratio in percent?', '%', (a + b) / 10000, 'Use total claims divided by total earned premium.',
          B(a + b) + ' ÷ ฿1,000,000 gives ' + ((a + b) / 10000) + '%.',
          help('Sum incurred claims', B(a) + ' + ' + B(b), B(a + b) + ' combined claims', 13)),
        ask('Which carries more weight?', 'Somchai', 'Assume one account’s loss ratio changes by one point while premiums stay fixed.', sheet,
          'Which account’s one-point change moves the portfolio ratio more?', ['A', 'B', 'Same influence'], share > 500000 ? 0 : share < 500000 ? 1 : 2,
          'Compare each share of combined premium.', 'A supplies ' + share / 10000 + '% of the premium and B supplies ' + (100 - share / 10000) + '%. Those are their weights.'));
    }
    default: {
      const cap = 1 + roll(6), concession = 1 + roll(8), total = (10 + roll(25)) * 50000;
      const memo = 'Annual premium ' + B(total) + ' • Discount request ' + concession + '%\nWritten authority up to and including ' + cap + '% • All other checks complete';
      return issue('A last-minute request',
        ask('Check the impact', 'Kwan', 'Work out the proposed annual price before promising anything.', memo, 'What would the discounted price be?', money, total * (100 - concession) / 100,
          'Subtract the requested reduction from the starting price.', 'The reduction is ' + B(total * concession / 100) + '. Proposed price ' + B(total * (100 - concession) / 100) + '.',
          help('Calculate reduction', B(total) + ' × ' + concession + '%', B(total * concession / 100) + ' off', 22)),
        ask('Check your authority', 'Somchai', 'Compare the request to your authority before you release any proposal.', memo,
          'Which accurately describes the request?', ['Outside authority. Refer first.', 'Within authority. Document the decision.', 'Split the reduction into unrecorded changes.'], concession > cap ? 0 : 1,
          'The maximum includes the stated percentage.', 'The request is ' + concession + '% and your ceiling is ' + cap + '%. ' + (concession > cap ? 'Escalate before committing.' : 'Record the rationale and decision.')));
    }
  }
}

