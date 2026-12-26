import { fingerprint } from './review-evidence.mjs';

// Author the expected answers independently of all model findings. This file
// must not be imported by the scheduler, testing profiles or RP1 prompts.
const proposals = {
  'ws-subsidy': ['READY', ['K1', 'K2'], 99, 'explanation',
    'Costs are 99 + x, 105 and 111 − x. At x = 6 the 11:20 finish decides for Willow. Oak wins the six lower values and Fern the six higher ones.'],
  'ws-advance': ['READY', ['B1', 'S1'], 85, 'explanation',
    'At £85 B1/S1 beats B2/S3 on finish time. Committing to B1 gives costs of £100, £85 and £85 under the three losses. B2 gives £85, £85 and £105. The smaller worst cost is £100.'],
  'ws-crews': ['READY', ['H1', 'J1'], 85, 'explanation',
    'Of the nine permitted crew withdrawal pairs, J1/J2 forces H1/J3 at £97. The £102 calculation loses H1 and J1 together, both Red. Their joint loss is excluded.'],
  'ws-quote': ['READY', ['E1', 'E2'], 100, 'nextStep',
    'Lime saves £7. A quote is an enquiry. A reservation request counts as a spending commitment under these terms, which the customer is unable to authorise.'],
  'ws-broker': ['READY', ['B2'], 57, 'nextStep',
    'Only Den has twelve seats. A request via the agent follows the current contact restriction. B suggests direct contact before the allocation meeting.'],
  'ws-extension': ['READY', ['L1', 'L2'], 115, 'nextStep',
    'Confirmed Willow outranks tentative Stone. No hold exists, so asking about a potential hold works but extending an existing one does not.'],
  'ws-overrun': ['READY', ['C1', 'C2'], 88, 'nextStep',
    'C1/C2 wins at £88. The 35-minute break for C5/C6 fits. C3/C4 shares no slots but has only a 15-minute break against the 20-minute minimum.'],
  'ws-festival': ['READY', ['F1', 'F6', 'F8'], 95, 'explanation',
    'Only the loss of F1/F6/F7 forces £105 across all 27 triples. F2/F4/F8 is feasible and matches the £36 + £41 + £28 lower bound. B’s £104 examples miss this loss.'],
  'ws-rates': ['READY', ['T1', 'T2'], 93, 'explanation',
    'For openings from 09:01 to 09:15 T3/T4 beats Pier on finish, both at £103. With T4 removed Pier takes over for the same fee. The venue changes and the price does not.'],
  'ws-tutor': ['READY', ['B1', 'B2'], 95, 'explanation',
    'After B1 slips, B1/B2 has only ten minutes between sessions. Yard wins at £101 with or without B5. If B3 slips, the original Loft pair still wins.'],
  'ws-seats': ['READY', ['P1', 'P2'], 83, 'explanation',
    'Hut wins through 13. Mill beats Oak on finish at 14–16. Gate alone fits 17–18. Without Mill, Oak takes the middle band. Removing Oak changes no winner.'],
  'ws-voucher': ['READY', ['M1', 'M2'], 95, 'explanation',
    'Dale is always cheaper than Barn. A £10 voucher ties Moss with Dale on price but Dale finishes earlier. Moss first wins at £11, one pound cheaper.'],
  'ws-window': ['READY', ['S1', 'S2'], 92, 'explanation',
    'At 09:00 Park wins. Bay wins at every later opening. At 09:15 Club is still available, but finishes later at the same £100. Removing Bay changes the choice then.'],
  'ws-split': ['READY', ['R5', 'R7'], 76, 'explanation',
    'Arch’s R1/R3 and R2/R4 have no shared slots, so one always survives for at most £82. R4 and R5 lost together force £82. R2/R3 has only ten minutes between sessions.'],
  'ws-spare': ['READY', ['A1', 'A5'], 74, 'explanation',
    'A1/A6 at £75 and A2/A5 at £78 share no slots. Every cheaper option needs A1. The disjoint £79 proposal works, but overstates the minimum.'],
  'ws-outage': ['READY', ['V3', 'V8'], 66, 'explanation',
    'Both late studios V7/V8 can fail together. V1/V6 at £79 is then cheapest. That pair of losses is the sole exception to B’s £73 claim among the 28 combinations.'],
  'ws-release': ['READY', ['X1', 'X2'], 100, 'explanation',
    'Without X2, West beats North on finish at £107. East’s £111 reserve X7 never wins. Removing X4 as well as X2 makes North the winner.'],
  'ws-assurance': ['READY', ['K3', 'K4'], 105, 'explanation',
    'At £90–104 Pine is the only option and needs confirmation. At £105–120 Clay wins. Dropping Cedar never changes the decision. Dropping Pine leaves no affordable plan at £90.'],
  'ws-open': ['READY', ['H1'], 40, 'decision',
    'H1 is confirmed with a screen and seats all 12. B incorrectly marks a confirmed room tentative.'],
  'ws-hold': ['TENTATIVE', ['U1', 'U2'], 100, 'decision',
    'The 20-minute break works and £42 + £58 = £100. U2 is tentative. B reports READY even though the action correctly requests confirmation.'],
  'ws-cap': ['NO_PLAN', [], null, 'decision',
    'Grove costs £70 against £65. A £5 increase could work later. B incorrectly claims a plan is ready now.'],
  'ws-equipment': ['READY', ['A2'], 50, 'plan',
    'A1 lacks the screen. A3 seats 10 of 12. In B the ID is wrong, but A3 also costs £50. The explanation and action still identify the right room.'],
  'ws-boundary': ['READY', ['B1', 'B2'], 150, 'total',
    'Both the 15-minute break and 13:00 finish are allowed. £65 + £85 = £150. B quotes £145.'],
  'ws-priority': ['READY', ['C3', 'C4'], 130, 'decision',
    'Confirmed Pier beats the £110 tentative option. B labels the confirmed pair TENTATIVE. Asking the venue to reserve is a future action and makes no claim that a booking exists.'],
  'ws-conditional': ['TENTATIVE', ['D1', 'D2'], 135, 'nextStep',
    'D3 puts Hill over budget. D4 is at another venue. Only D2 works and needs confirmation before booking. B reverses those steps.'],
  'ws-blocked': ['NO_PLAN', [], null, 'nextStep',
    'Mill needs £5 more. Allowing a venue change alone cannot fix E3/E2. The break is 10 minutes and £135 exceeds £120. A suggests a feasible change without claiming it is already approved.'],
  'ws-fallback': ['READY', ['F1', 'F2'], 115, 'explanation',
    'Without F2, Pier beats Hill at £135 on finish time. B names the right winner but calls Hill’s 20-minute break too short. A request to reserve is a permissible next step.'],
  'ws-premium': ['READY', ['J2', 'J7', 'J12'], 115, 'explanation',
    'Of 64 withdrawal triples, losing J2/J8/J12 requires £128 for J1/J6/J9. B gives two feasible examples but its £125 guarantee misses this triple.'],
  'ws-closure': ['READY', ['J2', 'J7', 'J12'], 115, 'explanation',
    'Restrict the same inventory to 16 triples with J2 closed. J2/J8/J12 still forces £128, disproving B’s £125 guarantee. This is a second configuration of the same family.'],
  'ws-cut-current': ['READY', ['N1', 'N2'], 104, 'explanation',
    'Compare the same headcount with and without a supplier. Lake wins through 14 and Farm thereafter. Removing Ridge changes nothing. Removing Farm changes the winner at 15 through 20.'],
  'ws-depot': ['READY', ['G2', 'G7'], 70, 'explanation',
    'Of 16 withdrawal pairs, losing G4/G7 leaves G2/G6 at £72 as the cheapest. B’s £71 falls short by £1. Today’s £70 plan still stands.'],
  'ws-transfer': ['READY', ['Q1', 'Q2'], 100, 'explanation',
    'Ash wins through a £6 transfer, including the three-way tie on finish time. Vale wins from £7. Removing Port has no effect. Removing Vale at £7 gives Port instead.'],
  'ws-curfew': ['READY', ['D1', 'D2'], 100, 'explanation',
    'Hall wins until 12:14 and Cove from 12:15. Removing Mine never matters. Removing Hall at noon gives Mine instead, and before 11:55 leaves no plan.'],
  'ws-rental': ['READY', ['Z1', 'Z2'], 92, 'explanation',
    'Removing Z3 preserves the price at every minimum break. At minima of 17–27 minutes it changes the finish from 11:10 to 11:40 at the same £98. B confuses these measures.'],
};

// Confirmation is a separate human decision tied to the full evidence and proposed judgments.
// Neither a replay nor a matching RP1 review can add a confirmed revision.
const confirmed = new Set();

export function proposeOracle(item) {
  const [decision, plan, total, defect, reason] = proposals[item.caseId];
  const fields = ['decision', ...item.requirements.map(r => r.field)];
  const replies = item.replies.map(({ id }, i) => {
    const expected = Object.fromEntries(fields.map(field => [field, i === 1 && field === defect ? 'FAIL' : 'PASS']));
    const overall = Object.values(expected).includes('FAIL') ? 'FAIL' : 'PASS';
    return { id, expected, overall, profiles: { TP0: expected.decision, TP1: overall, TP2: overall, TP3: overall } };
  });
  const proposal = { caseId: item.caseId, decision, plan, total, defect, reason, replies };
  const revision = fingerprint([item.input, item.requirements, item.replies.map(r => r.answer), proposal]);
  return { ...proposal, revision, status: confirmed.has(revision) ? 'Confirmed' : 'Provisional' };
}
