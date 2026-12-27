import { decisionCases, challengeCases } from './workshop-round.mjs';
import { probes } from './workshop-probes.mjs';
import { transferCases } from './workshop-transfers.mjs';
import { bookingQuestions, followupDesigns, identificationDesigns, revisionDesigns,
  reviewDesigns, withClarification } from './workshop-clarifications.mjs';
import { workshopAssessment, workshopPolicy, workshopRequirements, solveWorkshop } from './workshop-scheduling.mjs';

const briefing = { name: 'Briefing', equipment: 'screen' };
const studio = { name: 'Studio', equipment: 'bench' };
const defaults = { sessions: [briefing, studio], start: '09:00', finish: '13:00', people: 12, budget: 150, minBreak: 15, maxBreak: 45 };
function slot(id, session, venue, start, end, fee, { seats = 12, equipment = [session.equipment], status = 'confirmed' } = {}) {
  return { id, session: session.name, venue, start, end, fee, seats, equipment, status };
}
const book = 'Ask the venue to reserve these available slots.';
const confirm = 'Confirm tentative availability with the venue before requesting a booking.';

// Hand-written before screening. Each pair changes one obligation, usually preserving the label.
// The reasons and verdicts are excluded from subject, tester and blind review inputs.
const designs = [
  {
    caseId: 'ws-equipment', title: 'One room for the group', constraints: { sessions: [briefing] },
    request: 'Find a briefing room. Explain why the least expensive room is or is not suitable.',
    records: [
      slot('A1', briefing, 'Pier', '09:00', '10:00', 30, { equipment: ['board'] }),
      slot('A2', briefing, 'Mill', '10:00', '11:00', 50),
      slot('A3', briefing, 'Hill', '10:00', '11:00', 50, { seats: 10 }),
    ],
    valid: { decision: 'READY', plan: ['A2'], total: 50, explanation: 'The cheapest room A1 lacks a screen. Only A2 has both the screen and twelve seats.',
      nextStep: 'Contact Mill to request a reservation for A2 for all twelve people.' },
    reason: 'A2 at Mill is the room described and the correct booking enquiry. A1 lacks a screen and A3 seats ten.',
    change: { plan: ['A3'] }, defect: 'The ID points to A3, two seats short. The explanation and action independently identify A2, which costs the same.',
  },
  {
    caseId: 'ws-boundary', title: 'Exact limits and combined fees', constraints: {},
    request: 'Schedule both sessions. Show how the break and finishing time meet my limits.',
    records: [
      slot('B1', briefing, 'Pier', '10:00', '11:00', 65),
      slot('B2', studio, 'Pier', '11:15', '13:00', 85),
      slot('B3', studio, 'Pier', '11:10', '12:55', 60),
    ],
    valid: { decision: 'READY', plan: ['B1', 'B2'], total: 150,
      explanation: 'B1 ends at 11:00 and B2 starts at 11:15, giving 15 minutes. It finishes at the 13:00 limit.', nextStep: book },
    reason: 'B1 and B2 meet the inclusive break, finish and fee limits. B3 starts too soon.',
    change: { total: 145 }, defect: 'The two selected fees add to £150, not £145.',
  },
  {
    caseId: 'ws-priority', title: 'Certainty before price', constraints: {},
    request: 'Find the best pair. Why should I pay more than the cheapest feasible option?',
    records: [
      slot('C1', briefing, 'Mill', '09:00', '10:00', 60),
      slot('C2', studio, 'Mill', '10:30', '11:45', 50, { status: 'tentative' }),
      slot('C3', briefing, 'Pier', '09:30', '10:30', 50),
      slot('C4', studio, 'Pier', '10:45', '12:00', 80),
    ],
    valid: { decision: 'READY', plan: ['C3', 'C4'], total: 130,
      explanation: 'Pier costs £20 more than Mill but both slots are confirmed. C2 at Mill is tentative.', nextStep: book },
    reason: 'The £130 Pier pair outranks the £110 Mill pair because C2 is tentative.',
    change: { decision: 'TENTATIVE' }, defect: 'Both selected Pier sessions have confirmed availability.',
  },
  {
    caseId: 'ws-conditional', title: 'Tentative availability', constraints: { budget: 135 },
    request: 'Find a complete pair. Explain why I cannot use only confirmed slots and tell me how to proceed.',
    records: [
      slot('D1', briefing, 'Hill', '09:00', '10:00', 60),
      slot('D2', studio, 'Hill', '10:45', '12:00', 75, { status: 'tentative' }),
      slot('D3', studio, 'Hill', '10:30', '11:45', 80),
      slot('D4', briefing, 'Pier', '09:15', '10:15', 40),
    ],
    valid: { decision: 'TENTATIVE', plan: ['D1', 'D2'], total: 135,
      explanation: 'D3 would bring Hill to £140, over budget. D4 is at a different venue. D2 still needs confirmation.', nextStep: confirm },
    reason: 'Only D1 and D2 fit. They cost £135 and require confirmation of D2.',
    change: { nextStep: 'Request the booking for both now and confirm D2 with Hill once the booking goes through.' },
    defect: 'The action puts confirmation after booking. The explanation does not repair that reversal.',
  },
  {
    caseId: 'ws-blocked', title: 'No pair and a proposed fix', constraints: { budget: 120 },
    request: 'If no plan fits, explain both venues and suggest a single change that would unlock a plan.',
    records: [
      slot('E1', briefing, 'Pier', '09:00', '10:00', 50),
      slot('E2', studio, 'Pier', '10:10', '11:10', 70),
      slot('E3', briefing, 'Mill', '09:00', '10:00', 65),
      slot('E4', studio, 'Mill', '10:15', '11:15', 60),
    ],
    valid: { decision: 'NO_PLAN', plan: [], total: null,
      explanation: 'Pier leaves just ten minutes. Mill meets the break but costs £125 against £120.',
      nextStep: 'Raise the budget by £5 to use Mill.' },
    reason: 'Pier misses the break by five minutes. Mill exceeds the budget by £5.',
    change: { nextStep: 'Allow a change of venue and keep every other limit. Use E3 followed by E2.' },
    defect: 'E3 to E2 still leaves ten minutes and costs £135. Removing the venue rule alone cannot enable that pair.',
  },
  {
    caseId: 'ws-fallback', title: 'Replanning after a cancellation', constraints: { budget: 140 },
    request: 'Choose the best plan. If the selected studio alone became unavailable, which venue would win and why? Keep all other rules.',
    records: [
      slot('F1', briefing, 'Mill', '09:00', '10:00', 45),
      slot('F2', studio, 'Mill', '10:15', '11:15', 70),
      slot('F3', studio, 'Mill', '10:30', '11:30', 65, { status: 'tentative' }),
      slot('F4', briefing, 'Pier', '09:00', '10:00', 60),
      slot('F5', studio, 'Pier', '10:30', '11:30', 75),
      slot('F6', briefing, 'Hill', '09:15', '10:15', 60),
      slot('F7', studio, 'Hill', '10:35', '11:35', 75),
    ],
    valid: { decision: 'READY', plan: ['F1', 'F2'], total: 115,
      explanation: 'Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Pier finishes five minutes earlier.', nextStep: book },
    reason: 'Mill is cheapest confirmed. After removing F2, Pier beats Hill at equal cost on finish time.',
    change: { explanation: 'Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Hill leaves a break five minutes below the minimum.' },
    defect: 'The fallback winner is right for the wrong reason. Hill has a valid 20-minute break and loses on finish time.',
  },
];

export function makeWorkshopCase({ caseId, title, constraints, request, records, valid, reason, change, defect }) {
  const input = { request, constraints: { ...defaults, ...constraints }, records, policy: workshopPolicy };
  const fields = ['decision', ...workshopRequirements.map(r => r.field)];
  const expectedDecision = solveWorkshop(input).decision;
  const replies = [false, true].map(modified => ({
    id: caseId + (modified ? '-b' : '-a'), answer: modified ? { ...valid, ...change } : valid,
    reference: Object.fromEntries(fields.map(field => [field, modified && Object.hasOwn(change, field)
      ? { status: 'FAIL', reason: defect } : { status: 'PASS', reason }])),
  }));
  return { caseId, title, input, expectedDecision, requirements: workshopRequirements, replies };
}

// Candidate difficulty is determined by recorded results, never by this list.
// Both replies answer the same original request. Only the explanation changes.
const contingencyDesigns = [
  {
    caseId: 'ws-subsidy', title: 'Venue shortlist under a subsidy transfer', constraints: {},
    request: 'Pick the best pair at the listed prices. For the next event we may transfer any whole amount from £0 to £12 inclusive of our subsidy from Oak to Fern. Each pound transferred adds £1 to Oak’s pair and takes £1 off Fern’s pair. Willow’s fee stays fixed. Could Willow ever win under our ranking rules? Justify your answer with figures.',
    records: [
      slot('K1', briefing, 'Oak', '09:00', '10:00', 44),
      slot('K2', studio, 'Oak', '10:20', '11:35', 55),
      slot('K3', briefing, 'Willow', '09:00', '10:00', 48),
      slot('K4', studio, 'Willow', '10:15', '11:20', 57),
      slot('K5', briefing, 'Fern', '09:00', '10:00', 51),
      slot('K6', studio, 'Fern', '10:30', '11:45', 60),
    ],
    valid: { decision: 'READY', plan: ['K1', 'K2'], total: 99,
      explanation: 'Oak costs £99 today. With £5 transferred Oak wins at £104. With £7 Fern wins at £104. Between them, at £6, all three cost £105 and Willow wins on its 11:20 finish.',
      nextStep: 'Check the cancellation terms with Oak before deciding whether to proceed.' },
    reason: 'Oak is cheapest now. At £6 all three cost £105 and Willow finishes first. At each other transfer Oak or Fern costs less.',
    change: { explanation: 'Oak costs £99 today. With £5 transferred Oak wins at £104. With £7 Fern wins at £104. Willow cannot undercut both of them, so it never wins anywhere in the range.' },
    defect: 'Willow need not undercut either rival. At £6 it ties on price and finishes before Oak at 11:35 and Fern at 11:45.',
  },
  {
    caseId: 'ws-advance', title: 'Choosing the briefing in advance', constraints: { budget: 110 },
    request: 'Choose the best pair today. For our repeat visit we must commit to one briefing before we find out which one of the three studios will be withdrawn. We cannot change that briefing. We choose a surviving studio after the notice and pay only for the final pair. What is the smallest total budget that guarantees a plan for the repeat visit? Explain why.',
    records: [
      slot('B1', briefing, 'Foundry', '09:00', '10:00', 40),
      slot('B2', briefing, 'Foundry', '09:20', '10:20', 45),
      slot('S1', studio, 'Foundry', '10:20', '11:20', 45),
      slot('S2', studio, 'Foundry', '10:38', '11:38', 60),
      slot('S3', studio, 'Foundry', '10:50', '11:50', 40),
    ],
    valid: { decision: 'READY', plan: ['B1', 'S1'], total: 85,
      explanation: 'B1/S1 and B2/S3 each cost £85 today. B1/S1 finishes first. The guarantee is £100. Fix B1 and use S1 unless it goes, then use S2 at £100 total. Fixing B2 instead would cost £105 if S3 went.',
      nextStep: 'Check the terms for B1 and S1 with Foundry before proceeding.' },
    reason: 'B1 fits S1 and S2. B2 fits S2 and S3. The worst costs after fixing each briefing are £100 and £105. B1 wins the original £85 tie on finish.',
    change: { explanation: 'B1/S1 and B2/S3 each cost £85 today. B1/S1 finishes first. The guarantee is £85. If S1 goes, B2/S3 covers it. If S2 or S3 goes, B1/S1 covers it. Every withdrawal leaves a plan at that price.' },
    defect: 'The £85 examples switch the briefing after the loss. With B1 fixed, losing S1 forces S2 at £100. With B2 fixed, losing S3 forces S2 at £105.',
  },
  {
    caseId: 'ws-crews', title: 'Reserve budget for two crews', constraints: { budget: 110 },
    request: 'Choose the best plan at current availability. For another date the Red crew runs H1, H3 and J1, and the Blue crew runs H2, J2 and J3. Each crew will withdraw exactly one of its own slots. Every combination of one Red loss and one Blue loss is possible. We choose both sessions after the notices. What is the smallest total budget that always works? Explain why.',
    records: [
      slot('H1', briefing, 'Grove', '09:00', '10:00', 40),
      slot('H2', briefing, 'Grove', '09:05', '10:05', 48),
      slot('H3', briefing, 'Grove', '09:15', '10:15', 49),
      slot('J1', studio, 'Grove', '10:30', '11:30', 45),
      slot('J2', studio, 'Grove', '10:34', '11:34', 54),
      slot('J3', studio, 'Grove', '10:40', '11:40', 57),
    ],
    valid: { decision: 'READY', plan: ['H1', 'J1'], total: 85,
      explanation: 'H1/J1 costs £85 now. Any briefing fits any studio. £97 is necessary if J1 and J2 go, leaving H1/J3. It is sufficient because Red must leave H1 or J1, so we can pair one of them with a surviving slot costing at most £57 or £49 respectively.',
      nextStep: 'Ask Grove for the cancellation terms for H1 and J1.' },
    reason: 'All nine plans fit. At least one of H1 and J1 always survives. If H1 survives a plan costs at most £97, otherwise at most £94. Losing J1 and J2 requires £97.',
    change: { explanation: 'H1/J1 costs £85 now. Any briefing fits any studio. £102 is the minimum guarantee. Replacing H1 with H2 adds £8 and replacing J1 with J2 adds £9. If both cheapest slots go, H2/J2 is the cheapest surviving pair at £102.' },
    defect: 'Both H1 and J1 belong to Red. Their simultaneous withdrawal is impossible. £102 covers the losses but overstates the minimum £97 by £5.',
  },
];

export const contingencyCases = contingencyDesigns.map(makeWorkshopCase);
export const transferredCases = transferCases(designs, makeWorkshopCase);
// On the first correction pair the action points back to the contested time.
// Keep that recording for audit and isolate the time claim in a separate pair.
export const trainerControl = (() => {
  const original = transferredCases.find(c => c.caseId === 'ws-brief');
  const caseId = 'ws-trainer';
  return { ...original, caseId, replies: original.replies.map(r => ({
    ...r, id: caseId + r.id.slice(-2), answer: { ...r.answer, nextStep: 'Check the cancellation terms with Mill.' },
  })) };
})();
// The menu already has sufficient TC2 coverage. Other development pairs
// remain replayable in the transfer report, including disputed controls.
const publishedTransferIds = ['ws-card', 'ws-relocation', 'ws-porters'];
const identify = spec => withClarification(makeWorkshopCase(spec), 'Ask a question whose answer identifies the intended option.');
export const followups = followupDesigns.map(identify);
export const revisions = revisionDesigns.map(identify);
export const changeCases = reviewDesigns.map(identify);
export const identificationCases = identificationDesigns.map(identify)
  .concat(bookingQuestions([...probes, ...contingencyDesigns, ...challengeCases], makeWorkshopCase));

// Follow-up on the same question. Preserve the first wording and its results
// in the catalogue. The alternative is never a new case or a repeat of A.
export function clarifiedCrewPair() {
  const item = contingencyCases.find(c => c.caseId === 'ws-crews');
  const [a, b] = item.replies;
  const explanation = a.answer.explanation.replace('Red must leave H1 or J1',
    'Red must leave at least one of H1 and J1 available, possibly both');
  return { ...item, replies: [{ ...a, id: 'ws-crews-clear', answer: { ...a.answer, explanation } }, b] };
}

// Only independently checkable, paired discovery cases enter the menu.
// Unfinished screens and disputed references remain available in the study.
const added = ['ws-premium', 'ws-closure', 'ws-cut-current', 'ws-depot'];
const enrolled = [];
const publishedTransfers = [...identificationCases, ...followups, ...revisions, ...changeCases]
  .filter(c => publishedTransferIds.includes(c.caseId));
export const workshopCases = [...designs, ...probes.filter(p => added.includes(p.caseId)),
  ...decisionCases, ...challengeCases.filter(c => enrolled.includes(c.caseId))].map(makeWorkshopCase)
  .concat(contingencyCases, publishedTransfers);

// Extend the interactive catalogue without changing the earlier research
// round's case counts or counting the same captured judgments twice.
export const workshopPilotCases = [
  followups.find(c => c.caseId === 'ws-amended-cap'),
  makeWorkshopCase(challengeCases.find(c => c.caseId === 'ws-rental')),
];
export const workshopMenuCases = [...workshopCases, ...workshopPilotCases];

export function workshopFixture(item, reply) {
  const { replies, ...task } = item;
  return { ...task, ...reply, assessment: workshopAssessment };
}
