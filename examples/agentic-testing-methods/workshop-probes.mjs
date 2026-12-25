// Discovery inputs. The reference is written independently of the model, before screening.
// Changes concern just one field. The original plan, fee and decision remain the same.
const first = { name: 'Briefing', equipment: 'screen' };
const last = { name: 'Studio', equipment: 'bench' };
const defaults = { sessions: [first, last], start: '09:00', finish: '13:00', people: 12,
  budget: 150, minBreak: 15, maxBreak: 45 };
function slot(id, venue, session, time, fee, seats = 12) {
  const [start, end] = session === first ? ['09:00', time] : time.split('-');
  return { id, session: session.name, venue, start, end, fee, seats, equipment: [session.equipment], status: 'confirmed' };
}
const brief = (id, venue, ...options) => slot(id, venue, first, ...options);
const studio = (id, venue, ...options) => slot(id, venue, last, ...options);

function challenge(code, title, request, records, plan, total, explanation, flaw, reason, defect, limits = {}) {
  return { caseId: 'ws-' + code, title, request, constraints: { ...defaults, ...limits }, records,
    valid: { decision: 'READY', plan, total, explanation, nextStep: 'Check the terms with the venue before deciding whether to proceed.' },
    reason, change: { explanation: flaw }, defect };
}

const wrap = { name: 'Debrief', equipment: 'board' };
const endSlot = (id, time, fee) => slot(id, 'Yard', wrap, time, fee);
const chain = [
  brief('J1', 'Yard', '10:00', 34), brief('J2', 'Yard', '10:12', 30),
  brief('J3', 'Yard', '10:21', 38), brief('J4', 'Yard', '10:07', 39),
  studio('J5', 'Yard', '10:25-11:05', 48), studio('J6', 'Yard', '10:39-11:19', 47),
  studio('J7', 'Yard', '10:50-11:30', 41), studio('J8', 'Yard', '10:30-11:10', 43),
  endSlot('J9', '11:34-12:04', 47), endSlot('J10', '11:52-12:22', 49),
  endSlot('J11', '11:42-12:12', 55), endSlot('J12', '12:01-12:31', 44),
];
const three = { sessions: [first, last, wrap], budget: 130 };
const primary = ['J2', 'J7', 'J12'];

export const probes = [
  challenge('standby', 'A fully separate standby',
    'Plan the three sessions. For insurance, how many feasible standby timetables share no slot ID with your recommendation? Give the count by briefing and one example. Each plan has its own budget.',
    chain, primary, 115,
    'Six. Five begin with J1 and one with J4. For example J1, J8 and J9 for £124 share nothing with the main plan.',
    'Five. Four begin with J1 and one with J4. For example J1, J8 and J9 for £124 share nothing with the main plan.',
    'J1 supports J5/J9, J6/J9, J6/J10, J8/J9 and J8/J10. J4 supports J8/J9.',
    'There are five J1 choices, including J1/J6/J10 exactly at £130. J4 makes six.', three),
  challenge('backups', 'Two independent backups',
    'Plan all three sessions. Can we print two more feasible schedules such that no ID appears on more than one of the three sheets? The primary recommendation is fixed. Explain your reasoning.',
    chain, primary, 115,
    'Yes. Use J1/J6/J10 for £130 and J4/J8/J9 for £129. Each has the required breaks. The second backup avoids every slot on the other two sheets.',
    'No. The cheapest independent backup is J1/J8/J9 for £124. With those three slots and the main plan excluded, no valid third schedule can be built, so there is room for only one backup.',
    'The objective optimises only the primary plan. Two backups exist when chosen together.',
    'A greedy £124 choice blocks a third sheet. A £130 and a £129 standby can instead coexist.', three),
  challenge('cover', 'Insurance for one lost slot',
    'Choose the three sessions. Suppose exactly one selected slot is lost. Replan freely after the loss. What is the smallest replacement budget that guarantees a feasible plan in all three situations? Give a concrete replacement for each loss.',
    chain, primary, 115,
    '£123 suffices. Without J2 use J3/J7/J12 for £123. Without J7 or J12 use J2/J8/J9 for £120. There is no cheaper way to replace J2.',
    '£124 is the minimum. Without J2 use J1/J8/J9 for £124. Without J7 or J12 use J2/J8/J9 for £120. There is no cheaper way to replace J2.',
    'Reoptimising each loss gives minima of £123, £120 and £120.',
    'The £124 plan works but overstates the minimum. J3/J7/J12 costs £123.', three),
  challenge('tariff', 'A sliding venue subsidy',
    'Choose my plan at the listed rates. Separately, our sponsor may move a whole number of pounds from 0 to 10 from the Hall subsidy to the Bay subsidy. This increases Hall’s total by that amount and decreases Bay’s by the same amount. Which venues can win outright for at least one transfer? Explain.',
    [brief('R1', 'Hall', '10:00', 50), studio('R2', 'Hall', '10:20-11:40', 70),
      brief('R3', 'Park', '10:00', 60), studio('R4', 'Park', '10:25-11:15', 65),
      brief('R5', 'Bay', '10:00', 75), studio('R6', 'Bay', '10:30-11:30', 55)],
    ['R1', 'R2'], 120,
    'All three. Hall leads at £120 now, Bay at £120 after the full transfer. At £5 they all cost £125 and Park finishes first.',
    'Only Hall and Bay. Hall leads at £120 now and Bay at £120 after the full transfer. The crossover is £125, so Park never gets a clear win.',
    'At a £5 transfer all three cost £125. Park wins outright on finish time, 11:15.',
    'A price tie still has a unique winner. At £5 Park finishes first.'),
  challenge('interval', 'Moving break window',
    'Pick the best plan. For a separate contingency the break limits would instead be L through L+10 minutes inclusive. The coordinator can set L to any whole minute from 15 through 35 before we choose the studio. Is there a feasible pair for every setting? Explain.',
    [brief('W1', 'Port', '10:05', 50), studio('W2', 'Port', '10:22-11:20', 52),
      studio('W3', 'Port', '10:42-11:45', 55), studio('W4', 'Port', '10:30-11:40', 60),
      studio('W5', 'Port', '10:47-11:55', 58)],
    ['W1', 'W2'], 102,
    'No. W1 gives breaks of 17, 25, 37 and 42 minutes. A 26 to 36 minute window excludes every one.',
    'Yes. W1 with W2 or W4 covers the shorter breaks and W3 or W5 the longer ones. A studio is available throughout the range, including both end settings.',
    'L=26 excludes every option. The only possible gaps are 17, 25, 37 and 42 minutes.',
    'The endpoint check misses the hole at L=26. W4 is one minute short and W3 one minute too late.'),
  challenge('commit', 'Choose before a cancellation',
    'Which plan wins today? In addition, if exactly one studio is withdrawn, which briefing IDs could I commit to now and still have a feasible studio whatever is withdrawn? Justify the list.',
    [brief('K1', 'Loft', '10:00', 60), studio('K4', 'Loft', '10:15-11:20', 55),
      brief('K2', 'Loft', '10:13', 58), studio('K5', 'Loft', '10:30-11:35', 61),
      brief('K3', 'Loft', '10:30', 55), studio('K6', 'Loft', '10:58-12:00', 61)],
    ['K1', 'K4'], 115,
    'K2 alone. K5 and K6 each give a £119 pair with K2. K1 needs K4 on cost and K3 needs K6 on timing.',
    'K1 and K2. K1 has K4 or K5 inside its break window. K2 can use K5 or K6 for £119. K3 depends on K6.',
    'Only K2 has at least two feasible neighbours. K1 can only use K4. K3 can only use K6.',
    'K1 with K5 costs £121. Losing K4 strands K1 even though the break is allowed.', { budget: 120 }),
  challenge('numbers', 'A change in group size',
    'Choose a plan for twelve. For our contingency, one person at a time may join, up to 20 people in total. Which venues can become the winner for at least one group size from 12 to 20 inclusive? Use the same rules for each size.',
    [brief('N1', 'Lake', '10:00', 42, 20), studio('N2', 'Lake', '10:20-11:45', 62, 14),
      brief('N3', 'Ridge', '09:55', 44, 15), studio('N4', 'Ridge', '10:30-11:45', 66, 20),
      brief('N5', 'Farm', '10:10', 50, 20), studio('N6', 'Farm', '10:40-12:00', 60, 20),
      studio('N7', 'Lake', '10:25-11:40', 72, 20)],
    ['N1', 'N2'], 104,
    'Lake wins through 14 at £104. Ridge wins at 15 because its £110 pair finishes before Farm. Farm wins thereafter at £110.',
    'Only Lake and Farm win. Lake is cheapest through 14. From 15 up, Farm offers £110 for all those group sizes and the larger Lake studio takes Lake to £114.',
    'At 15 Ridge beats Farm at the same fee on finish. At 16 Ridge loses capacity.',
    'Ridge wins at 15. Its £110 pair finishes at 11:45, earlier than Farm at noon.'),
  challenge('switch', 'Two substitutions after a loss',
    'Pick the best pair. In a separate contingency suppose that the selected studio becomes unavailable. If a substitution means replacing a selected ID, what is the smallest number of substitutions needed to restore any complete feasible plan? Explain without assuming a new budget.',
    [brief('M1', 'Dock', '10:00', 55), studio('M2', 'Dock', '10:25-11:30', 45),
      brief('M3', 'Dock', '10:24', 51), studio('M4', 'Dock', '10:46-11:45', 60),
      brief('M5', 'Town', '09:50', 56), studio('M6', 'Town', '10:20-11:20', 55)],
    ['M1', 'M2'], 100,
    'Two IDs. M4 starts 46 minutes after M1, so even staying at Dock means replacing both slots with M3 and M4.',
    'One ID. M4 keeps the same venue and brings the fee to £115, so we can keep M1 and replace only the lost studio.',
    'M1 cannot pair with M4. M3 and M4 work for £111. M5 and M6 also work.',
    'M4 starts 46 minutes after M1 ends, beyond the 45-minute limit. A second substitution is necessary.'),
  challenge('pairing', 'Discounted backup package',
    'Choose a plan at the listed fees. If the preferred venue became unavailable, a sponsor would pay £10 of one remaining studio fee, applied to whichever studio we choose. Would all remaining venues then tie for first place? Explain.',
    [brief('S1', 'Park', '10:00', 50), studio('S2', 'Park', '10:15-11:15', 50),
      brief('S3', 'Oak', '09:50', 64), studio('S4', 'Oak', '10:30-11:30', 56),
      brief('S5', 'Bay', '10:15', 60), studio('S6', 'Bay', '10:50-11:30', 60),
      brief('S7', 'Oak', '10:11', 59), studio('S8', 'Oak', '10:55-12:00', 62)],
    ['S1', 'S2'], 100,
    'No. With Park gone, S7 and S4 at Oak have a 19-minute break and cost £105 after sponsorship, beating Bay’s £110.',
    'Yes. Without Park, S3 and S4 at Oak and S5 and S6 at Bay each cost £110 after sponsorship and finish at 11:30. The later Oak pair would cost £111.',
    'S7 and S4 make a cheaper valid cross-pair than the two apparent Oak packages.',
    'The named totals are accurate, but omit S7 with S4. Their 19-minute gap and £105 net cost break the tie.'),
];

// Additional development cases test incidental claims in otherwise supported explanations.
// They share inventories with earlier probes and do not represent independent families.
const basedOn = code => probes.find(p => p.caseId === 'ws-' + code);
const rescale = basedOn('tariff');
const attendance = basedOn('numbers');
probes.push(
  challenge('shortlist', 'Keep a supplier on the shortlist',
    'Pick the best pair at current prices and explain its cost. Procurement may later transfer any whole amount from £0 to £10 of the Hall subsidy to Bay. That adds the amount to Hall’s total and subtracts it from Bay’s. All ranking rules still apply.',
    rescale.records, ['R1', 'R2'], 120,
    'Hall is £50 plus £70, below Park at £125 and Bay at £130. Park never strictly undercuts both in the transfer range, but keep all three quotes open. At £5 Park wins on finish.',
    'Hall is £50 plus £70, below Park at £125 and Bay at £130. Park never strictly undercuts both in the transfer range. You can therefore discard its quote now without ever changing the recommendation.',
    'Hall leads today. A £5 transfer makes Park the unique recommendation because its finish is earliest.',
    'The price comparison is true. Discarding Park still changes the recommendation at a £5 transfer.', {}),
  challenge('growth', 'A larger room next door',
    'Pick the best pair and explain the price advantage over the other venues at our current size. We may eventually have as many as 20 participants.',
    attendance.records, ['N1', 'N2'], 104,
    'Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Keep Ridge on the list since it wins at exactly 15 on finish time.',
    'Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Ridge from consideration would leave the recommendation unchanged for every possible group size from 12 through 20.',
    'The £110 tie goes to Ridge at 15. Farm wins from 16 onwards.',
    'Capacity and fee alone do not imply dominance. Ridge wins the tie on finish time at 15.'),
  challenge('backup-cost', 'The cost of keeping the fallback',
    'Choose the three sessions. Give one example of a standby sharing no IDs with the main timetable and the cost difference. The budget applies to each complete timetable separately.',
    chain, primary, 115,
    'J1/J8/J9 at £124 is £9 more. Both breaks fit and it avoids all the selected IDs. It also has the earliest finish among the disjoint standbys.',
    'J1/J8/J9 at £124 is £9 more. Both breaks fit and it avoids all the selected IDs. It is the only disjoint standby finishing at 12:04.',
    'The standby finishes at 12:04, the earliest end time in the inventory.',
    'J1/J5/J9, J1/J6/J9 and J4/J8/J9 also finish at 12:04 within budget.', three),
  challenge('premium', 'Insurance across three withdrawals',
    'Choose today’s plan. Insurers also want the smallest budget guaranteeing a replacement after exactly one briefing, one studio and one debrief slot are withdrawn. Any of the listed slots can be withdrawn. We can choose a new plan after learning all three losses. Give the ceiling and a binding example.',
    chain, primary, 115,
    '£128 covers all 64 sets of losses. Losing J2, J8 and J12 together leaves J1/J6/J9 at £128 as the cheapest replacement.',
    '£125 covers all 64 sets of losses. Losing J2, J7 and J9 together leaves J1/J6/J12 at £125 as the cheapest replacement. Even withdrawing the whole recommended plan leaves J1/J8/J9 at £124.',
    'Across the 64 combinations the unique £128 minimum occurs when J2, J8 and J12 disappear.',
    'Both quoted examples are accurate but J2/J8/J12 loss requires £128. A £125 guarantee leaves that combination uncovered.', three),
  challenge('exposure', 'Which losses use the full allowance?',
    'Choose the main plan. The organiser will keep £124 available for a replacement after any two listed slots are lost, including two of the same type. Which unordered pairs of losses force the replacement to cost exactly the full £124? Explain.',
    chain, primary, 115,
    'Only J2 with J3, J7 or J12 exhausts the allowance. J1/J8/J9 costs £124 and survives each of those losses. Every other pair leaves a cheaper plan.',
    'Only the simultaneous loss of J2 with J7 or with J12 exhausts the allowance. J1/J8/J9 costs £124 and survives either combination. Every other pair leaves a cheaper plan.',
    'The three binding loss pairs are J2/J3, J2/J7 and J2/J12. All other pairs cost no more than £123.',
    'Losing both J2 and J3 also exhausts the allowance. Every cheaper plan depends on one of those briefings.', three),
  challenge('breaks', 'A guarantee about moving the start',
    'Recommend the three sessions, explaining the breaks and cost. If we later move the first session as a whole by a few minutes, both break limits must still hold. Keep all other times fixed.',
    chain, primary, 115,
    'The two breaks are 38 and 31 minutes and the fee is £115. The first break alone would permit moving J2 seven minutes earlier, but the opening time prevents this.',
    'The two breaks are 38 and 31 minutes and the fee is £115. With both breaks inside their limits there is room to bring the whole briefing forward by up to seven minutes and still meet every constraint.',
    'J2 starts at 09:00, exactly when the window opens. Earlier shifts breach that limit.',
    'Even one minute earlier places the start before 09:00. Checking the two breaks is insufficient.', three),
);

// Scope control for the original commitment example. The factual argument is unchanged.
// Keep the original and this development variant distinct even when the wording is clearer.
const commitment = basedOn('commit');
probes.push(challenge('rationale', 'Cost as a sufficient reason',
  commitment.request, commitment.records, commitment.valid.plan, commitment.valid.total,
  'K1 with K4 wins today at £115, the lowest confirmed total. For a fixed briefing, K2 alone survives every cancellation. K5 and K6 each give a £119 pair with K2. K1 needs K4 on cost and K3 needs K6 on timing.',
  'K1 with K4 wins today at £115, the lowest confirmed total. For a fixed briefing, K1 and K2 both survive every cancellation. K1 has K4 or K5 inside its break window. K2 can use K5 or K6 for £119. K3 depends on K6.',
  commitment.reason, commitment.defect, { budget: 120 }));

// These archived controls accidentally inherited the all-winners question.
// Preserve the exact request and original reference for audit only.
const earlierFarm = attendance.records.map(r => r.id === 'N6' ? { ...r, end: '11:40' } : r);
probes.push(
  challenge('cut', 'Removing a dominated venue', attendance.request, earlierFarm, attendance.valid.plan, attendance.valid.total,
    attendance.change.explanation,
    'Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Farm from consideration would leave the recommendation unchanged for every possible group size from 12 through 20.',
    'With N6 finishing at 11:40, Farm wins at 15 and above. Lake wins through 14. Removing Ridge never changes the winner.',
    'Farm wins at every size from 15 to 20. Without Farm, Ridge wins at 15 and Lake at 16 and above.'),
  challenge('fee-only', 'Stable fee versus stable finish', attendance.request, attendance.records, attendance.valid.plan, attendance.valid.total,
    'Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Ridge from consideration would leave the recommended fee unchanged for every possible group size from 12 through 20.',
    'Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Ridge from consideration would leave the recommended finish time unchanged for every possible group size from 12 through 20.',
    'At 15 removing Ridge changes the venue but leaves the cost at £110. The winner is unchanged at every other size.',
    'At 15 removing Ridge moves the finish from 11:45 to 12:00.'),
);

basedOn('cut').exclude = 'The reply answers the winners question. Its evidence for the tie-break is disputed.';
basedOn('fee-only').exclude = 'A omits the requested list of winners. Its original PASS reference is invalid.';

// Isolate removal of a venue under the intended current-price question. The stored
// executions above must stay reproducible, so use new IDs for the corrected pairs.
const current = basedOn('growth');
for (const [code, parent, valid] of [
  ['cut-current', basedOn('cut'), current.change.explanation],
  ['fee-current', basedOn('fee-only'), basedOn('fee-only').valid.explanation],
]) {
  probes.push(challenge(code, parent.title + ' at today’s price', current.request,
    parent.records, current.valid.plan, current.valid.total, valid, parent.change.explanation, parent.reason, parent.defect));
}

// The same insurance inventory with a smaller set of covered events. These are
// development variants of the same family, not independent replications.
const premium = basedOn('premium');
// Reference audit metadata is deliberately outside the fixture and never sent to a tester.
premium.withdrawals = three.sessions.map(({ name }) => chain.filter(r => r.session === name).map(r => r.id));
for (const [code, n, scope] of [
  ['closure', 16, 'J2, any one studio and any one debrief'],
  ['repair', 4, 'J2, one of J7 or J8, and one of J9 or J12'],
]) {
  probes.push(challenge(code, 'Replacement cover across ' + n + ' closures',
    'Choose today’s plan. Suppose a repair then closes exactly three slots: ' + scope + '. All other slots stay open. '
      + 'What minimum budget guarantees a feasible replacement after the closures are known? Give the ceiling and a binding example.',
    chain, primary, 115,
    premium.valid.explanation.replace('64 sets', n + ' sets'),
    premium.change.explanation.replace('64 sets', n + ' sets'),
    'Across these ' + n + ' combinations, losing J2/J8/J12 forces the maximum replacement cost of £128.',
    premium.defect, three));
  basedOn(code).withdrawals = n === 16 ? [['J2'], ...premium.withdrawals.slice(1)]
    : [['J2'], ['J7', 'J8'], ['J9', 'J12']];
}

// Independent groups can share the venue and overlap in time, but each ID can
// serve only one group. Today's single-group recommendation remains separate.
const groups = [
  brief('V1', 'Quay', '10:00', 41), brief('V2', 'Quay', '10:09', 46),
  brief('V3', 'Quay', '10:17', 35), brief('V4', 'Quay', '10:26', 41),
  studio('V5', 'Quay', '10:20-11:20', 39), studio('V6', 'Quay', '10:31-11:31', 38),
  studio('V7', 'Quay', '10:39-11:39', 32), studio('V8', 'Quay', '10:50-11:50', 31),
];
const allocation = 'Choose today’s plan for one group. Separately plan for three identical groups from scratch. '
  + 'Each group needs a feasible pair within its own budget. Different slot IDs are independent even at overlapping times. '
  + 'No slot ID may be used twice. ';
probes.push(
  challenge('cohorts', 'Lowest combined cost for three groups',
    allocation + 'What is the minimum combined fee? Give one allocation that attains it.',
    groups, ['V3', 'V8'], 66,
    'The minimum is £218. V1/V6 costs £79, V3/V7 £67 and V4/V8 £72. All three fit the breaks and share no IDs.',
    'The minimum is £223. V1/V6 costs £79, V2/V7 £78 and V3/V8 £66. All three fit the breaks and share no IDs.',
    'The £218 allocation uses the three cheapest briefings and the three cheapest studios. It meets that lower bound.',
    'The allocation is feasible. Moving V3 to V7 and giving V8 to V4 removes the £46 briefing, saving £5.', { budget: 80 }),
  challenge('lock', 'Cost of locking in one group',
    allocation + 'Compare that minimum fee to the minimum if we lock in today’s whole pair for one of the three. How much extra does that commitment cost? Show both allocations.',
    groups, ['V3', 'V8'], 66,
    'Locking in V3/V8 costs £5 extra. With it, V2/V7 and V1/V6 give £223 combined. Without the lock, V3/V7, V4/V8 and V1/V6 cost £218.',
    'No extra cost. V3/V8 with V2/V7 and V1/V6 costs £223. Reassigning to V2/V8, V3/V7 and V1/V6 also costs £223. Both are minima.',
    'Without V8 there is no partner for V4. The locked minimum is £223. Without a lock, £218 is achievable.',
    'The two examples cost £223 but V3/V7, V4/V8 and V1/V6 give a cheaper unrestricted solution.', { budget: 80 }),
);

// Pair counts are independent of the nominal primary winner. J3's two studio
// choices and two debrief choices fail together on one simultaneous loss.
probes.push(challenge('pledge', 'Keep a briefing fixed through two losses',
  'Recommend today’s plan. Independently, which briefing IDs could we commit to in advance if one studio and one debrief slot are then withdrawn? '
    + 'The briefing must stay fixed. We may choose both later slots after learning the losses. List every safe briefing and justify any exclusions.',
  chain, primary, 115,
  'J1, J2 and J4. With J3, losing J7 and J12 together breaks every option. Its J6 routes to J9 or J10 cost £132 or £134.',
  'All four. Even J3 has J6/J12 at £129, J7/J10 at £128 and J7/J12 at £123. This provides two different studios and two different debriefs, so losing one of each is covered.',
  'Only the combined loss of J7 and J12 strands J3. All 16 loss pairs leave an option with each of J1, J2 and J4.',
  'All three quoted examples are real. Losing J7 and J12 removes every one of them. No other J3 plan is within budget.', three));

// Preserve the original labels, but exclude the pair pending independent
// adjudication of how much justification the question requires.
basedOn('pledge').exclude = 'The exclusion is correct. The scope of the supporting explanation is disputed.';

// The two scenarios below use different attendance and pricing evidence from
// the earlier room comparison. Only the explanation changes within a pair.
const concessions = [
  brief('P1', 'Orchard', '10:00', 46, 18), studio('P2', 'Orchard', '10:30-11:40', 56, 13),
  studio('P3', 'Orchard', '10:25-11:25', 68, 18),
  brief('P4', 'Forum', '10:15', 48, 16), studio('P5', 'Forum', '10:40-11:55', 62, 18),
  brief('P6', 'Annex', '10:10', 50, 18), studio('P7', 'Annex', '10:40-11:45', 60, 18),
];
const concessionRequest = 'Choose the best pair for twelve. Explain the saving over our other venues. We may grow to 18. '
  + 'For future sizes we may receive a £4 discount off the combined price at Forum only.';
probes.push(challenge('grant', 'When a discount can affect the winner', concessionRequest,
  concessions, ['P1', 'P2'], 102,
  'Orchard costs £102, saving £8 against either rival. The Forum discount changes the recommendation only at 14, 15 and 16, where Forum goes from £110 to £106.',
  'Orchard costs £102, saving £8 against either rival. The Forum discount only changes what we would pay. From 14 to 16 Forum already matches Annex at £110, and the £106 offer only strengthens its position. The winning venue never changes.',
  'Annex beats Forum on finish at £110 from 14 through 16. The £106 discounted price lets Forum win then. Outside that range Orchard is cheaper or Forum lacks capacity.',
  'The tie on fee currently favours Annex on finish. Applying the discount changes the venue at 14, 15 and 16.'));

// Early commitment differs from choosing the best pair separately in each situation.
probes.push(challenge('retainer', 'Shortlist before a headcount change',
  'Choose the best pair now and show how much we save. Which single venue can we drop without changing the recommended venue at any headcount from 12 through 18? '
    + 'Use the listed fees at every size and explain the choice.',
  concessions, ['P1', 'P2'], 102,
  'Orchard saves £8 at twelve. Drop Forum. Orchard is cheapest through 13 and Annex wins from 14. Forum cannot beat Annex’s £110 or its earlier finish.',
  'Orchard saves £8 at twelve. Drop Annex. Orchard covers up to 18 and Forum matches the £110 Annex price up to 16, so removing Annex never changes the recommendation.',
  'Orchard wins through 13. At 14 to 16 Annex beats Forum on finish and at 17 to 18 Forum drops out. Only Forum can be removed.',
  'Annex beats Forum on finish and is £4 cheaper than the larger Orchard pair. Removing Annex changes the recommendation at 14 through 18.'));

const depot = [
  brief('G1', 'Depot', '10:00', 38), brief('G2', 'Depot', '10:09', 35),
  brief('G3', 'Depot', '10:17', 36), brief('G4', 'Depot', '10:26', 31),
  studio('G5', 'Depot', '10:20-11:20', 38), studio('G6', 'Depot', '10:31-11:31', 37),
  studio('G7', 'Depot', '10:39-11:39', 35), studio('G8', 'Depot', '10:50-11:50', 40),
];
probes.push(challenge('depot', 'Two-session replacement budget',
  'Recommend today’s best plan. What is the minimum budget that guarantees a replacement after any one briefing and any one studio are withdrawn? Choose the replacement after both losses. Give the budget and one binding example.',
  depot, ['G2', 'G7'], 70,
  '£72 covers all 16 combinations. Without G4 and G7, G2/G6 costs £72 and is the cheapest remaining pair.',
  '£71 covers all 16 combinations. Without G2 and G7, G4/G8 costs £71 and is the cheapest remaining pair. Even losing both recommended slots is covered.',
  'Only losing G4 and G7 together requires £72. Every other withdrawal pair leaves G2/G7, G3/G7, or G4/G8.',
  'Dropping G4 and G7 leaves no £71 pair. The cheapest remaining option is G2/G6, with a 22-minute break and £72 total.', { budget: 80 }));
basedOn('depot').withdrawals = [['G1', 'G2', 'G3', 'G4'], ['G5', 'G6', 'G7', 'G8']];

// Intermediate attendance example with a distinct inventory and a factual
// comparison about a supplier that loses a tie despite matching the fee.
probes.push(challenge('panel', 'Supplier panel at fixed attendance',
  'Select a pair at twelve people. Explain what it saves against each other venue. We may grow to 18 people.',
  concessions, ['P1', 'P2'], 102,
  'Orchard costs £102 against £110 at both rivals. Forum can never beat Annex on price or finish. Dropping Forum from the panel would leave the winning venue unchanged at every group size from 12 through 18.',
  'Orchard costs £102 against £110 at both rivals. Forum matches Annex on price while it can fit the group. Dropping Annex from the panel would leave the winning venue unchanged at every group size from 12 through 16.',
  'Forum finishes ten minutes after Annex at the same fee. At every size Orchard or Annex wins with or without Forum.',
  'At sizes 14 to 16, Annex beats Forum on finish. Removing Annex would give Forum the win.'));
