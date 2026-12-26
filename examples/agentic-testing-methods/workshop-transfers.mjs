import { withClarification } from './workshop-clarifications.mjs';

// Use the original inventories and planning policy. Each new booking question
// changes exactly one field between the two prepared replies.
const designs = [
  {
    source: 'ws-conditional', caseId: 'ws-hill-check', title: 'Which studio did Hill confirm?',
    request: 'Choose the best pair. Explain why an all-confirmed plan will not work. Hill’s desk answers just one yes/no question about its two listed studios, using their actual availability. The desk cannot see our budget or shortlist. Give me the question to ask so that a yes is enough to request the selected pair.',
    valid: { nextStep: 'Ask Hill “Is a studio available starting after 10:30?” If yes, request D1 and D2.' },
    change: { nextStep: 'Ask Hill “Is a studio available starting at or after 10:30?” If yes, request D1 and D2.' },
    reason: 'Only D1/D2 fits at £135. A yes after 10:30 confirms D2, the 10:45 studio.',
    defect: 'Confirmed D3 starts at 10:30. The desk can answer yes even if D2 is unavailable. D1/D3 costs £140.',
  },
  {
    source: 'ws-boundary', caseId: 'ws-access', title: 'Signed change to setup access',
    request: 'Choose the best pair and explain the break. Separately, how early may our crew enter the selected studio for setup? Signed notice 8 grants entry to both studios 20 minutes before their listed start. Signed notice 9 replaces notice 8 for B2 alone with 15 minutes. At 09:00 today reception forwarded a copy of notice 8. Only signed changes amend terms. Early access never changes session times.',
    valid: { explanation: 'B2 gives 15 minutes after B1, whereas B3 leaves only ten. Setup access for B2 begins at 11:00.',
      nextStep: 'Send the proposed timetable to the crew for review.' },
    change: { explanation: 'B2 gives 15 minutes after B1, whereas B3 leaves only ten. Setup access for B2 begins at 10:55.' },
    reason: 'The only eligible pair is B1/B2 at £150. Signed notice 9 controls B2. Entry is 15 minutes before 11:15.',
    defect: '10:55 uses the superseded 20-minute allowance. Forwarding an old notice does not amend the terms.',
  },
  {
    source: 'ws-priority', caseId: 'ws-reissue', title: 'Notice period on a replacement offer',
    request: 'The workshop is tomorrow. Choose the best pair, explain the price difference and tell me when the selected studio quote lapses today. Both Pier sessions are on file P6. The original quote covering both was issued at 08:35. The venue replaced the studio quote at 09:10 and re-sent the unchanged briefing quote at 09:15. Each quote lasts 45 minutes from issue. Replacements have their own issue time. It is now 09:18. Quotes do not reserve slots.',
    valid: { explanation: 'Both Pier slots are confirmed. Mill is £20 less but C2 is tentative. The C4 quote expires at 09:55.',
      nextStep: 'Check the Pier cancellation terms now.' },
    change: { explanation: 'Both Pier slots are confirmed. Mill is £20 less but C2 is tentative. The C4 quote expires at 09:20.' },
    reason: 'C3/C4 at £130 outranks the tentative £110 option. C4 was reissued at 09:10, so its 45 minutes run to 09:55.',
    defect: '09:20 applies to the unchanged C3 quote. The common file number does not make that the deadline for C4.',
  },
  {
    source: 'ws-equipment', caseId: 'ws-brief', title: 'Withdraw an old room access instruction',
    request: 'Pick a briefing room and explain why the cheapest room does not work. I must also correct a message to the trainers. Quote the exact old message “Access to A2 starts at 09:15.” Then withdraw it and state the actual access time. The venue confirms that trainers may enter A2 exactly 20 minutes before the listed start. That does not change the session time.',
    valid: { explanation: 'A1 has no screen. A2 has one and seats twelve. The old message was “Access to A2 starts at 09:15.” Disregard that instruction. The correct access start time is 09:40.',
      nextStep: 'Share the corrected access time with the trainers.' },
    change: { explanation: 'A1 has no screen. A2 has one and seats twelve. The old message was “Access to A2 starts at 09:15.” Disregard that instruction. The correct access start time is 09:45.' },
    reason: 'A2 is the only suitable room at £50. The required quote is withdrawn. Entry is 20 minutes before 10:00.',
    defect: 'The quotation is accurate but the new instruction gives 09:45 instead of 09:40.',
  },
];

export function transferCases(inventories, build) {
  return designs.map(({ source, ...spec }) => {
    const base = inventories.find(c => c.caseId === source);
    const item = build({ ...base, ...spec, valid: { ...base.valid, ...spec.valid } });
    return spec.change.nextStep ? withClarification(item, 'Ask the requested yes/no question.') : item;
  });
}
