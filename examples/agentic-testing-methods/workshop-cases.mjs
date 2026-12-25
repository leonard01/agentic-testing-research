import { decisionCases, challengeCases } from './workshop-round.mjs';
import { probes } from './workshop-probes.mjs';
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

// Only independently checkable, paired discovery cases enter the menu.
// Unfinished screens and disputed references remain available in the study.
const added = ['ws-premium', 'ws-closure', 'ws-cut-current', 'ws-depot'];
const enrolled = [];
export const workshopCases = [...designs, ...probes.filter(p => added.includes(p.caseId)),
  ...decisionCases, ...challengeCases.filter(c => enrolled.includes(c.caseId))].map(makeWorkshopCase);

export function workshopFixture(item, reply) {
  const { replies, ...task } = item;
  return { ...task, ...reply, assessment: workshopAssessment };
}
