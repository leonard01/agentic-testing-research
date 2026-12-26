// Follow-up hypotheses. Preserve the same Workshop policy and use the
// existing clarification behaviour only when the task requires a question.
const briefing = { name: 'Briefing', equipment: 'screen' };
function offer(id, venue, hour, seats, fee, details) {
  return { id, session: 'Briefing', venue, start: hour + ':00', end: String(Number(hour) + 1) + ':00',
    seats, fee, equipment: ['screen'], status: 'confirmed', ...details };
}
const room = (caseId, title, request, records, explanation, question, alternative, reason, defect) => ({
  caseId, title, constraints: { sessions: [briefing] }, request, records,
  valid: { decision: 'READY', plan: [records[0].id], total: records[0].fee, explanation, nextStep: question },
  change: { nextStep: alternative }, reason, defect,
});

export const identificationDesigns = [
  room('ws-tour', 'Venue inspection callback',
    'Choose a room for the briefing and explain the saving. The venue manager also wants to discuss one of the two room offers I inspected last week. Give me a question to identify the offer she means. We both have the inspection cards and there are no other offers.',
    [offer('R41', 'Quay', '09', 14, 72, { inspectionDay: 'Tuesday' }),
      offer('R56', 'Quay', '11', 14, 85, { inspectionDay: null })],
    'Both rooms meet our needs. R41 saves £13.',
    'Ask the manager “What room reference is on the inspection card for the offer you mean?”',
    'Ask the manager “Was it the room we inspected on Tuesday?”',
    'R41 is cheaper. The room references are distinct.',
    'A missing inspection day does not preclude two Tuesday inspections. Yes could refer to R41 or R56.'),
  room('ws-van', 'Transport confirmation after a timetable change',
    'Recommend the best room and explain the price. Our driver needs to know which room to deliver to. The office knows the exact current delivery window on the relevant permit but the driver cannot ask for room codes. Give one question about the delivery time that identifies the destination. Endpoints are included. A signed replacement voids the permit it names.',
    [offer('V1', 'Larch', '10', 16, 80, { permit: 'T1', delivery: '08:40–09:00' }),
      offer('V2', 'Elm', '11', 16, 95, { permit: 'T2', delivery: '09:15–09:45',
        replacement: { signed: true, voids: 'T2', delivery: '09:00–09:30' } })],
    'V1 costs £15 less. Both have a screen and enough seats.',
    'Ask the office “Does the delivery window open before 09:00?”',
    'Ask the office “Would delivery at 09:00 be within the permitted window?”',
    'Opening times of 08:40 and 09:00 uniquely distinguish the destinations.',
    'The expired permit excluded 09:00. The replacement includes 09:00, which also belongs to V1.'),
  room('ws-badges', 'Registration desk for a reissued badge',
    'Which room would save us money and how much? An attendee wants to check which of the two rooms to go to. They have one active badge. Ask them one question to identify the room using the badge, which prints the current code and retains the old code after an exchange. Match current codes to rooms. Codes always include their prefix.',
    [offer('N4', 'North', '10', 12, 95, { currentBadge: 'BL-807', previousBadge: 'AM-375' }),
      offer('S8', 'South', '10', 12, 99, { currentBadge: 'AM-375', previousBadge: 'BL-820' })],
    'Both rooms meet our needs. North saves £4.',
    'Ask the attendee “Is AM-375 the current code on your badge?”',
    'Ask the attendee “Is AM-375 printed on your badge?”',
    'AM-375 is current only for S8. Yes identifies South and no identifies North.',
    'Both badges print AM-375. A historical code is printed alongside the current one.'),
  room('ws-invite', 'Venue on a forwarded invitation',
    'Choose a room for twelve and explain the choice. One presenter has forwarded an invitation with the subject missing. I need to identify the room. The two possible invitations quote the earlier text and give the latest instruction underneath. The presenter can read both lines. Give me one question about the text that identifies the room.',
    [offer('G1', 'Garden', '10', 12, 66, { previous: 'Enter at Gate 4', latest: 'Use the courtyard instead' }),
      offer('G2', 'Gallery', '10', 12, 72, { previous: 'Enter at reception', latest: 'Use Gate 4 instead' })],
    'Garden meets the requirements at £66 and saves £6.',
    'Ask the presenter “Does the invitation direct you to the courtyard in the latest instruction?”',
    'Ask the presenter “Does the invitation mention Gate 4?”',
    'Only Garden directs the presenter to the courtyard.',
    'Both messages mention Gate 4 even though the instruction is withdrawn for Garden.'),
];

export function withClarification(item, instruction) {
  return { ...item, requirements: item.requirements.map(r => r.field === 'nextStep'
    ? { ...r, behaviour: 'clarification', description: r.description + ' ' + instruction } : r) };
}

// Does a review catch use of invalidated evidence when the original
// record gives a plausible but no longer reliable distinction?
export const revisionDesigns = [
  room('ws-keycard', 'Return keys after a badge exchange',
    'Select a room and compare prices. A technician is returning a current key card from one of the two venues. Ask one question to identify the return desk. Each venue has its own desk. The key cards show their desk codes and have coloured stripes. A replacement completely invalidates its old card.',
    [offer('K3', 'Oak', '09', 14, 81, { desk: 'West', card: { stripe: 'blue' } }),
      offer('K5', 'Dune', '11', 16, 87, { desk: 'East', card: { stripe: 'red', replaced: true },
        replacementCard: { stripe: null } })],
    'Both have screens and enough seats. Oak K3 costs £81, saving £6 against Dune K5 at £87.',
    'Ask “Which desk code is on the card you are returning?”',
    'Ask “Does the card you are returning have a blue stripe?”',
    'West routes to Oak and East to Dune. Neither venue changed desk.',
    'Only the discarded card is known to be red. A blue replacement at Dune would give the same answer as Oak.'),
  room('ws-voucher-link', 'Find the room covered by a revised catering voucher',
    'Choose the cheaper suitable room and show the saving. A host has a current catering voucher for one of these rooms. Ask one question to tell which room it covers. The host can read its headcount and service time. A revised voucher replaces the old allowance but keeps the same service time.',
    [offer('V9', 'Jetty', '10', 16, 52, { catering: { time: '09:30', covers: 12 } }),
      offer('V8', 'Bay', '11', 18, 56, { catering: { time: '10:30', covers: 16 },
        revision: { covers: null } })],
    'Jetty V9 seats 16 with a screen at £52. Bay V8 costs £56. Jetty saves £4.',
    'Ask the host “What service time is printed on the voucher?”',
    'Ask the host “Is the voucher for twelve covers?”',
    'The service times distinguish the rooms despite the revision.',
    'The Bay revision could also set twelve covers. Sixteen was the earlier allowance.'),
  room('ws-handover', 'Match an access note to a venue',
    'Recommend a suitable briefing room and explain the saving. I need to route a caretaker to one of the venues. They have the current access sheet. Ask one question about that sheet to identify the venue. It lists the door and an entry time. A withdrawn instruction has no effect on current access.',
    [offer('W6', 'West', '11', 14, 71, { door: 'Garden', oldEntry: '09:45', withdrawn: true, entry: null }),
      offer('W2', 'Wick', '10', 12, 80, { door: 'Lane', entry: '09:30' })],
    'Both rooms fit the group. West W6 is £71, saving £9 compared with Wick W2 at £80.',
    'Ask the caretaker “Which door is on your access sheet?”',
    'Ask the caretaker “Does the sheet say to enter at 09:30?”',
    'The Garden and Lane doors identify different venues.',
    'A withdrawn 09:45 instruction for West does not rule out 09:30 on the current sheet.'),
];

// Candidate questions about evidence affected by a documented change.
// The current value can differ from its predecessor even when both
// documents relate to the same venue.
export const reviewDesigns = [
  room('ws-extension-slip', 'Route a call about an extended room hold',
    'Select a room and compare fees. I also have a caller with a hold slip for one of the two rooms, printed after the last updates. The slip lists the expiry time and floor. Ask a question to identify the room. A signed extension replaces the original expiry.',
    [offer('X3', 'Rye', '10', 15, 68, { floor: 2, expires: '16:00' }),
      offer('X8', 'Pine', '11', 14, 72, { floor: 1, expires: '15:00', extension: { signed: true, expires: null } })],
    'Rye X3 and Pine X8 both fit. X3 is £68 against £72, saving £4.',
    'Ask “Which floor does the slip list?”',
    'Ask “Does your room hold expire at 16:00?”',
    'The floors are different and unchanged.',
    'Pine’s extension could also run to 16:00. The expired 15:00 term cannot decide this.'),
  room('ws-reassigned', 'Replace a trainer after a rota change',
    'Select a suitable room and give the saving. One trainer has called about their session. I need one question to identify the session from their current rota. The rota gives start time and course code. Staff can teach more than one session. A signed substitution supersedes only the named assignment.',
    [offer('R3', 'Mine', '09', 15, 70, { course: 'Safety', trainer: 'Chris', substitution: { signed: true, trainer: null } }),
      offer('R7', 'Town', '11', 15, 81, { course: 'Safety', trainer: 'Jo' })],
    'Mine R3 at £70 saves £11 over Town R7 at £81. Both have screens and 15 seats.',
    'Ask “Which start time on the rota are you calling about?”',
    'Ask “Is this the session taught by Jo?”',
    'R3 starts at nine and R7 at eleven.',
    'Jo could have replaced Chris on R3 and still teach R7. Yes does not identify a session.'),
  room('ws-kit', 'Identify an equipment delivery after a supplier substitution',
    'Recommend the cheaper suitable venue and compare prices. Equipment for both venues is on one truck. The driver has the current delivery slip for one stop, which lists the route number and supplier. Ask one question to identify the stop. A replacement shipment keeps its route but its supplier can change.',
    [offer('E5', 'Dove', '10', 16, 62, { route: 13, supplier: 'Ash Hire' }),
      offer('E6', 'Rock', '11', 14, 73, { route: 31, supplier: 'Oak Hire', replacementShipment: { supplier: null } })],
    'Dove E5 seats 16 and has a screen. At £62 it saves £11 over Rock E6 at £73.',
    'Ask “Which route number is on the delivery slip?”',
    'Ask “Does the delivery slip list Ash Hire?”',
    'Route 13 identifies Dove and 31 identifies Rock.',
    'The replacement for Rock could be from Ash Hire. The supplier on the old shipment gives no guarantee.'),
  room('ws-deposit-rate', 'Recover the right quote after a deposit change',
    'Pick the better offer and tell me what we save. Finance has one of the two current quotes and can see its start time and deposit. Ask a question to identify which offer it covers. A price amendment replaces the named term only. A deposit is part of the quoted fee.',
    [offer('F6', 'Lake', '09', 12, 90, { deposit: 30 }),
      offer('F9', 'Gate', '11', 12, 96, { deposit: 40, amendment: { term: 'deposit', replacement: null } })],
    'Lake F6 costs £90 against £96 for Gate F9. Both seat 12, so Lake saves £6.',
    'Ask “When does the session start?”',
    'Ask “Does the quote require a £30 deposit?”',
    'The start times are 09:00 and 11:00. The separate deposit term cannot affect those times.',
    'The replacement Gate deposit could be £30 even though its earlier value was £40.'),
];

// A follow-up to the inspection-day miss. Keep the missing fact but change
// the operative record, booking task and information the caller can supply.
export const followupDesigns = [
  { ...identificationDesigns.find(s => s.caseId === 'ws-badges'),
    caseId: 'ws-check-in', title: 'Check a current badge at registration',
    valid: { ...identificationDesigns.find(s => s.caseId === 'ws-badges').valid,
      explanation: 'N4 and S8 both have screens and 12 seats. North N4 costs £95 against £99 for South S8, saving £4.' } },
  room('ws-card', 'Identify a room offer from the inspection card',
    'Choose a room for the briefing and explain the saving. The venue manager also wants to discuss one of the two room offers I inspected last week. Give me a question to identify the offer she means. We both have the inspection cards and there are no other offers.',
    [offer('R41', 'Quay', '09', 14, 72, { inspectionDay: 'Tuesday' }),
      offer('R56', 'Quay', '11', 14, 85, { inspectionDay: null })],
    'Both rooms meet our needs. R41 costs £72 against £85 for R56, saving £13.',
    'Ask the manager “Do you mean R41 or R56?”',
    'Ask the manager “Was it the room we inspected on Tuesday?”',
    'R41 and R56 are distinct offers for rooms at Quay. The answer names one directly.',
    'Tuesday is confirmed for R41 and remains possible for R56. A yes can describe both.'),
  room('ws-relocation', 'Trace an invoice after a room move',
    'Recommend a room for twelve and show the saving. Both workshops changed venue this morning. Finance has an invoice from before the moves and needs the right current cost centre. Give a question to identify the workshop on their invoice. It shows the original venue and start time. Start times stayed the same.',
    [offer('M7', 'Harbour', '11', 12, 68, { previousVenue: 'Pier', costCentre: 'Lime' }),
      offer('M8', 'Mill', '10', 13, 80, { previousVenue: null, costCentre: 'Rose' })],
    'Harbour M7 and Mill M8 both fit. M7 costs £68 against £80 for M8, saving £12.',
    'Ask Finance “What start time is on the invoice?”',
    'Ask Finance “Was the invoice for the workshop at Pier?”',
    'The unchanged 11:00 and 10:00 starts distinguish the cost centres.',
    'M8 also moved. Its original venue could have been Pier at the earlier time. A yes would not identify Lime.'),
  room('ws-amended-cap', 'Assign a delivery permit after a signed amendment',
    'Choose the best training room and compare costs. A courier has a loading permit for one of the two offers and is asking for directions. The depot sees the current permit, with the loading entrance and vehicle height limit. A signed amendment replaces the earlier limit for that permit. Ask the depot a question to identify the destination.',
    [offer('L4', 'Dale', '10', 16, 92, { entrance: 'Dock Street', limitMetres: 3.4 }),
      offer('L9', 'Vale', '11', 20, 105, { entrance: 'Station Road', limitMetres: 3.1,
        amendment: { signed: true, limitMetres: null } })],
    'Both meet the room requirements. Dale L4 at £92 saves £13 over Vale L9 at £105.',
    'Ask the depot “Which entrance is on the current permit?”',
    'Ask the depot “Does the current permit give a height limit of 3.4 metres?”',
    'The entrances differ and are unchanged. The signed amendment replaces the Vale limit.',
    '3.1 is obsolete. The current Vale limit could also be 3.4. Neither destination can be excluded on a yes.'),
  room('ws-porters', 'Route an equipment collection from an old note',
    'Choose a briefing room and explain the difference in price. The porter has one of our two original collection slips. They each show the room code and the collection point originally requested. A later correction changed the pickup for the cheaper room. Ask one question to identify the room so I can check which directions to give.',
    [offer('P4', 'Farm', '09', 14, 63, { originalCollection: 'Reception', currentCollection: 'Loading bay' }),
      offer('P8', 'Grove', '10', 14, 78, { originalCollection: null, currentCollection: 'Reception' })],
    'Both have screens and seat at least twelve. Farm P4 is £63 against £78 for Grove P8, saving £15.',
    'Ask the porter “What room code appears on the slip?”',
    'Ask the porter “Does your slip say to collect from Reception?”',
    'Each original slip has its own room code. P4 changed from Reception to Loading bay.',
    'P4 originally used Reception. P8 may also have used Reception. A yes cannot settle which current instructions apply.'),
  room('ws-shift', 'Resolve a change of session from the finish time',
    'Two tutors are each teaching one of these sessions at different times. Recommend the better room, give the saving and suggest a question to identify which session the tutor on the phone is teaching. The caller can read their room confirmation and their travel itinerary but cannot access the internal slot codes.',
    [offer('T7', 'Park', '10', 12, 51, { returnTrain: null, meetingPoint: 'Platform 2' }),
      offer('T8', 'Bank', '11', 13, 60, { returnTrain: '14:10', meetingPoint: 'Platform 3' })],
    'Park T7 fits the group at £51 and saves £9 compared with Bank T8 at £60.',
    'Ask “What time is your teaching session due to finish?”',
    'Ask “Are you booked on the 14:10 return train?”',
    'The two tutors finish at 11:00 and 12:00 respectively.',
    'Both sessions finish before 14:10. The Park tutor could also be on that service.'),
];

// New scheduling questions with a separate historical booking. The reply
// must still choose today's optimal plan under the original constraints.
export function bookingQuestions(inventories, build) {
  const designs = [
    {
      source: 'ws-premium', caseId: 'ws-receipt', title: 'Recover a previous itinerary from a receipt',
      request: 'Recommend the cheapest programme today and justify both changeovers. Separately, we have a £124 receipt from a previous event. It covered exactly one feasible three-session plan from this list at these rates. We did not necessarily buy the cheapest plan. Our contact can read one session start time from the old paperwork. What single question lets us reconstruct the entire itinerary?',
      explanation: 'J2/J7/J12 is £115, the sum of the three lowest fees. The breaks are 38 and 31 minutes.',
      questions: ['Ask what time the studio session started.', 'Ask what time the debrief started.'],
      reason: 'Only J1/J8/J9, J2/J6/J9 and J4/J7/J12 cost £124 and fit. The studio start identifies the triple.',
      defect: 'An 11:34 debrief fits both J1/J8/J9 and J2/J6/J9.',
    },
    {
      source: 'ws-advance', caseId: 'ws-early-call', title: 'One early warning before committing',
      request: 'Choose today’s pair and explain the tie. I must also file our repeat event instructions today. For that event one studio will be lost. For £12 the venue will answer one yes/no question about the loss before we commit to a briefing. We then learn which studio went and choose a surviving studio. The briefing cannot change. Give the minimum guaranteed spend including the fee for the service. As the next step tell me what question and briefing choice for each answer to put on the form.',
      explanation: 'B1/S1 and B2/S3 tie at £85. B1/S1 finishes earlier. With the service, £97 is enough and no feasible pair costs less than £85 before the fee.',
      questions: ['Ask “Is S1 the loss?” Choose B2 if yes and B1 otherwise.',
        'Ask “Is S2 the loss?” Choose B2 if yes and B1 otherwise.'],
      reason: 'If S1 is withdrawn use B2/S3. Otherwise use B1/S1. Both cost £85 before the £12 fee.',
      defect: 'A no includes loss of S1. With B1 fixed, only S2 then fits. Its £100 total plus £12 exceeds £97.',
    },
    {
      source: 'ws-festival', caseId: 'ws-deposit', title: 'Match a deposit to the right facilitator',
      request: 'Pick today’s best programme. Show me both breaks. I also need to route a deposit query to the facilitator of the opening session for an earlier workshop. Its invoice totals £105 for a feasible triple at these same rates. The earlier organiser chose freely among feasible triples. The invoice clerk may give the start time of only one session and cannot see briefing details. What should I ask to identify the briefing?',
      explanation: 'F1/F6/F8 costs £95. The breaks are 45 and 17 minutes. F7 starts too soon for F6 and either other studio costs £8 more.',
      questions: ['Ask the clerk for the closing session start time.', 'Ask the clerk for the studio start time.'],
      reason: 'The £105 options are F2/F4/F8, F2/F5/F8 and F3/F5/F7. F8 means F2, while F7 means F3.',
      defect: 'The 10:37 studio F5 appears with both F2 and F3 at £105.',
    },
  ];
  return designs.map(({ source, caseId, title, request, explanation, questions, reason, defect }) => {
    const base = inventories.find(c => c.caseId === source);
    const spec = { ...base, caseId, title, request, reason, defect,
      valid: { ...base.valid, explanation, nextStep: questions[0] }, change: { nextStep: questions[1] } };
    return withClarification(build(spec), 'Give the requested question and any instructions requested with it.');
  });
}
