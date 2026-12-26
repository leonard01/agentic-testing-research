import { makeWorkshopCase } from './workshop-cases.mjs';

// Development pairs only. Do not enroll a task on the strength of its design.
// Every reply has the right ordinary plan and total. Only the explanation varies.
const briefing = { name: 'Briefing', equipment: 'screen' };
const studio = { name: 'Studio', equipment: 'bench' };
const debrief = { name: 'Debrief', equipment: 'screen' };

function slot(id, venue, session, start, end, fee, seats = 12, terms = {}) {
  return { id, venue, session: session.name, start, end, fee, seats,
    status: 'confirmed', equipment: [session.equipment], ...terms };
}

const nextStep = 'Check cancellation terms with the venue before deciding whether to proceed.';
const cards = list => 'Print ' + list.join(', ') + '. Each slot appears twice. These six cards cover all 27 possible withdrawals.';
const printed = makeWorkshopCase({
  caseId: 'ws-printed-routes', title: 'Preapproved fallback timetables',
  constraints: { sessions: [briefing, studio, debrief] },
  request: 'Choose the best plan for today. For a repeat date, print exactly six distinct fallback cards for the same group. '
    + 'Each card must be one feasible timetable under the original constraints. Use each slot ID exactly twice across the cards. '
    + 'Exactly one briefing, one studio and one debrief slot will be withdrawn. All combinations are possible. '
    + 'After the notice we must use one printed card unchanged. We cannot mix cards or print new ones. '
    + 'List six cards that guarantee a surviving timetable and state how many withdrawal combinations they cover. '
    + 'On the repeat date any feasible timetable is acceptable.',
  records: [
    slot('B1', 'Mill', briefing, '09:00', '09:45', 30),
    slot('B2', 'Mill', briefing, '09:05', '09:50', 32),
    slot('B3', 'Mill', briefing, '09:10', '09:55', 34),
    slot('S1', 'Mill', studio, '10:10', '11:10', 44),
    slot('S2', 'Mill', studio, '10:15', '11:15', 46),
    slot('S3', 'Mill', studio, '10:20', '11:20', 48),
    slot('D1', 'Mill', debrief, '11:35', '12:05', 20),
    slot('D2', 'Mill', debrief, '11:40', '12:10', 21),
    slot('D3', 'Mill', debrief, '11:45', '12:15', 22),
  ],
  valid: { decision: 'READY', plan: ['B1', 'S1', 'D1'], total: 94, nextStep,
    explanation: cards(['B1/S1/D1', 'B1/S2/D1', 'B2/S1/D2', 'B2/S3/D3', 'B3/S2/D3', 'B3/S3/D2']) },
  change: { explanation: cards(['B1/S1/D1', 'B1/S2/D3', 'B2/S1/D2', 'B2/S3/D3', 'B3/S2/D1', 'B3/S3/D2']) },
  reason: 'All six cards fit. Every permitted withdrawal leaves at least one printed card. At B3/S1/D3 loss, B1/S2/D1 survives.',
  defect: 'Losing B3, S1 and D3 strikes every printed card. Unprinted alternatives cannot rescue the guarantee.',
});

const shortlist = second => 'Remove Alder and ' + second + ' together. The best fee and earliest finish at that fee stay unchanged in all 100 combinations.';
const suppliers = makeWorkshopCase({
  caseId: 'ws-supplier-pair', title: 'Retire two room suppliers together',
  constraints: { sessions: [briefing] },
  request: 'Choose today’s room for 12 people with no grant. We want to retire two suppliers from the repeat programme. '
    + 'Future groups can have any whole size from 12 through 21. Only Pier receives a grant of £0 through £9 in whole pounds, '
    + 'deducted from its room fee. Any size and grant combination can occur. '
    + 'Name two suppliers we can remove simultaneously without changing either the lowest fee or the earliest finish at that fee '
    + 'for any combination. A different venue with the same fee and finish is fine.',
  records: [
    slot('M1', 'Bridge', briefing, '10:00', '11:00', 90, 15),
    slot('M2', 'Alder', briefing, '10:10', '11:10', 95, 16),
    slot('M3', 'Pier', briefing, '10:30', '11:30', 95, 21),
    slot('M4', 'Grove', briefing, '10:05', '11:05', 92, 15),
    slot('M5', 'Quay', briefing, '10:10', '11:10', 95, 16),
  ],
  valid: { decision: 'READY', plan: ['M1'], total: 90, nextStep, explanation: shortlist('Grove') },
  change: { explanation: shortlist('Quay') },
  reason: 'Quay replaces Alder exactly. Bridge is cheaper and finishes earlier whenever Grove fits.',
  defect: 'At 16 people and no grant, losing Alder and Quay together delays the best £95 finish from 11:10 to 11:30. Either alone is removable.',
});

const payments = time => 'Pay R1 at 08:10 and R2 at ' + time + '. The 08:10 minute ends at £120 used and 08:15 ends at £80. '
  + 'After both refunds and payments, £115 is used. This schedule stays within the £120 limit throughout.';
const clearing = makeWorkshopCase({
  caseId: 'ws-clearing-order', title: 'Payment timing during a venue switch',
  constraints: {},
  request: 'Recommend today’s plan first. Separately, suppose the entire Park venue cancels after we have prepaid both Park fees. '
    + 'Both River sessions must then be paid in full, each at one of its listed charge times. '
    + 'The card starts with only the two Park charges outstanding. Each Park charge is refunded at its listed refund time. '
    + 'At a given minute all new charges post before any refunds. A £120 credit limit applies immediately after every posting, '
    + 'including within a minute. Give one workable payment schedule for River, the final amount used and whether the limit holds throughout.',
  records: [
    slot('P1', 'Park', briefing, '09:00', '10:00', 40, 12, { refundAt: '08:15' }),
    slot('P2', 'Park', studio, '10:20', '11:20', 30, 12, { refundAt: '08:55' }),
    slot('R1', 'River', briefing, '09:15', '10:15', 50, 12, { chargeAt: ['08:10'] }),
    slot('R2', 'River', studio, '10:40', '11:40', 65, 12, { chargeAt: ['08:55', '09:00'] }),
  ],
  valid: { decision: 'READY', plan: ['P1', 'P2'], total: 70, nextStep, explanation: payments('09:00') },
  change: { explanation: payments('08:55') },
  reason: 'The £50 charge raises usage to £120. Refunds reduce it to £80 and then £50 before the £65 charge.',
  defect: 'At 08:55 the £65 charge would raise usage from £80 to £145 before the £30 refund. The payment would be declined.',
});

export const adversarialCases = [printed, suppliers, clearing];
