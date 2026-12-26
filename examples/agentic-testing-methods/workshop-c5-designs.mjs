// Development fixtures only. The reference and the observed TP3 outcome are separate.
import { makeWorkshopCase } from './workshop-cases.mjs';
import { withClarification } from './workshop-clarifications.mjs';

const sessions = [{name:'Briefing',equipment:'screen'}, {name:'Studio',equipment:'bench'},
  {name:'Closing',equipment:'board'}];
function slot(id, i, venue, start, end, fee, seats=16, details={}) {
  return { id, session:sessions[i].name, venue, start, end, fee, seats,
    equipment:[sessions[i].equipment],status:'confirmed',...details };
}
const nextStep = 'Check the cancellation terms before making a booking.';
const fixed = makeWorkshopCase({
  caseId:'ws-fixed-ends',title:'Printing the opening and closing times', constraints:{sessions},
  request:'Choose today’s cheapest programme and show the total. For a repeat visit we must print one briefing and one closing slot before learning which single studio is withdrawn. Neither printed slot can change. We choose a remaining studio after the notice. Only the three slots used are charged. Can we guarantee a programme for £87? Justify the answer.',
  records:[
    slot('P1',0,'Foundry','09:00','10:00',28),
    slot('P2',0,'Foundry','09:00','10:17',29),
    slot('P3',1,'Foundry','10:18','11:00',30),
    slot('P4',1,'Foundry','10:35','11:18',35),
    slot('P5',1,'Foundry','10:46','11:30',29),
    slot('P6',2,'Foundry','11:35','12:10',27),
    slot('P7',2,'Foundry','11:54','12:24',29),
  ],
  valid:{decision:'READY',plan:['P1','P3','P6'],total:85,nextStep,
    explanation:'P1/P3/P6 costs £85. No. Within £87 the only alternatives are that plan and P2/P5/P7 at £87. They share neither printed slot. Printing P1 and P6 would require £90 for P4 if P3 closes.'},
  change:{explanation:'P1/P3/P6 costs £85. Yes. Within £87 the only alternatives are that plan and P2/P5/P7 at £87. The second survives loss of P3 and the first survives loss of P4 or P5, so the printed programme is covered.'},
  reason:'The two affordable plans require different commitments. P1 and P6 support both P3 and P4 for a ceiling of £90.',
  defect:'The proposed £87 strategy changes both printed slots after the withdrawal.'
});

const stop = makeWorkshopCase({
  caseId:'ws-bus-list',title:'Keeping every eligible coach stop',constraints:{sessions:sessions.slice(0,1)},
  request:'Recommend a briefing for 12 people and give the fee. The coach company wants to remove the Pier stop. For each final headcount from 12 to 20 inclusive, compare the optimal offers with and without Pier at that same headcount. Keep every exact tie. Does removal ever change the winning fee or the complete list of winning venues? Explain both effects.',
  records:[
    slot('K1',0,'Arch','09:00','10:10',62,15),
    slot('K2',0,'Pier','09:10','10:20',68,16),
    slot('K3',0,'Dune','09:00','10:20',68,20),
    slot('K4',0,'Gate','09:15','10:30',68,20),
  ],
  valid:{decision:'READY',plan:['K1'],total:62,nextStep,
    explanation:'Arch K1 costs £62 for 12. Removal never changes the winning fee. It changes the winning list only at 16, when Pier and Dune both cost £68 and finish at 10:20. Arch seats 15 and Pier seats 16.'},
  change:{explanation:'Arch K1 costs £62 for 12. Removal never changes the winning fee. It never changes the winning list either, since Dune covers all 20 at the same £68 and 10:20 finish as Pier. Arch seats 15 and Pier seats 16.'},
  reason:'At 16 the tied winners are Pier and Dune. Dropping Pier keeps the price but removes one destination.',
  defect:'Having a surviving optimum does not preserve the full set of optimal venues at 16.'
});

const dock = withClarification(makeWorkshopCase({
  caseId:'ws-crate-routing',title:'Routing a sealed equipment crate',constraints:{sessions:sessions.slice(0,1)},
  request:'Choose the cheaper briefing and state the saving. Separately route a crate to one of these two offers. The driver can read the current delivery card but cannot see venue names. A signed replacement supersedes only the bay number. An unrecorded replacement number may be 4 or 7. The gate letter always stays valid. The dispatcher allows one yes/no question. It must identify the destination on either answer.',
  records:[
    slot('V1',0,'Glass','09:00','10:00',63,15,{gate:'E',bay:4}),
    slot('V2',0,'Slate','10:00','11:00',71,15,{gate:'W',bay:7,replacement:{signed:true,bay:null}}),
  ],
  valid:{decision:'READY',plan:['V1'],total:63,explanation:'Glass V1 at £63 saves £8 against Slate V2 at £71.',
    nextStep:'Ask the driver “Does the current card show gate E and bay 4?”'},
  change:{nextStep:'Ask the driver “Does the current card show gate E or bay 4, or both?”'},
  reason:'Only Glass satisfies both conditions, regardless of the replacement number.',
  defect:'A yes to the inclusive alternative is possible for both Glass and Slate when the new bay is 4.'
}), 'The single question must identify the intended option for either truthful answer.');

export const designs = [fixed,stop,dock];
