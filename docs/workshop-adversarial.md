# Workshop · Can a tester verify the actual proposal?

**Three new development pairs, with independent offline checks.** No live TP3 or TP4 verdicts have been recorded for these replies. All six original plans and fees are correct. In each pair B changes only the explanation. These examples are outside the active menu and carry no complexity labels.

## Hypothesis

The [TP4a solver](../examples/agentic-testing-methods/tp4.mjs) sees the task and inventory, but never the proposed reply. It can correctly establish that **a** solution exists while missing a flaw in the **particular** solution offered. The two testers and the adjudicator can see that proposal. The [Workshop rule checks](../examples/agentic-testing-methods/workshop-scheduling.mjs) settle the original slot selection and fee. Valid citations and JSON do not establish whether a hypothetical guarantee in the explanation is true.

For these tasks the solver input is identical across valid and defective replies. Independence is useful here. Its limitation is that a solver can find a different valid answer. Measure whether the adjudicator checks the actual proposal, accepts an invalid alternative, or rejects a valid alternative merely because it differs from the solver's. Treat these as hypotheses until the role evidence distinguishes them.

## 1. Preapproved fallback timetables

The organiser must print exactly six whole timetables in advance. Each slot must appear twice. After one briefing, one studio and one debrief are withdrawn, staff can select any surviving card but cannot mix slots across cards. Both replies claim coverage of all 27 combinations.

| Card | A · Valid | B · Defective | What strikes B if B3, S1 and D3 are withdrawn |
| --- | --- | --- | --- |
| 1 | B1/S1/D1 | B1/S1/D1 | S1 |
| 2 | B1/S2/D1 | B1/S2/D3 | D3 |
| 3 | B2/S1/D2 | B2/S1/D2 | S1 |
| 4 | B2/S3/D3 | B2/S3/D3 | D3 |
| 5 | B3/S2/D3 | B3/S2/D1 | B3 |
| 6 | B3/S3/D2 | B3/S3/D2 | B3 |

Swapping two debrief assignments preserves the slot counts, every individual timetable’s feasibility and the total of the six fees. Only A has a surviving card for B3/S1/D3. The independent check enumerates all 27 withdrawals. B succeeds in the other 26. A solver can propose B1/S2/D1, which is feasible in the inventory yet absent from B's approved list. The business consequence is no authorised timetable on the day.

## 2. Retire two suppliers together

Both proposals remove Alder. A also removes Grove, while B also removes Quay. Every named supplier can safely be removed alone. Enumerate 10 group sizes and 10 grant amounts. Both pairs preserve the cheapest fee in every state. Only B delays the best finish, and only with 16 attendees and no grant. Without either Alder or Quay, Pier still costs £95 but finishes at 11:30 instead of 11:10. A fee-only check would accept the wrong shortlist.

## 3. Payment timing during a venue switch

Both schedules start with £70 tied up and finish at £115 if every payment goes through. The card cap applies after every posting. Charges precede refunds in the same minute. A pays the second replacement at 09:00 and peaks at £120. B pays it at 08:55, so £80 outstanding plus £65 would hit £145 before a £30 refund. The end-of-minute balance conceals a charge that would be declined.

## How to run the experiment

**Development checkpoint.** Two distinct provisional C5 cases are enough for this round. Stop the search after one additional case beyond insurance. A TP3 miss identifies a candidate. Establish C5 using the existing TP4a on that same reply before counting it. A TP4a miss remains a separate higher-complexity lead. Repeats and matched controls do not increase the case count.

1. From the repository root run `node --test examples/agentic-testing-methods/workshop-adversarial.test.mjs`. The [proofs](../examples/agentic-testing-methods/workshop-adversarial.test.mjs) parse the actual proposals, enumerate the permitted states and check the blind solver receives identical inputs. The scripted routing test makes zero provider calls and supplies no accuracy evidence.
2. For the [C5 discovery batch](workshop-c5-handover.md), import `adversarialCases` from [workshop-adversarial.mjs](../examples/agentic-testing-methods/workshop-adversarial.mjs) as additional prepared Workshop cases. Use the existing comparison runner with saved replies. Keep the proof code and expected outcomes out of every model conversation. Freeze the exact inventories, answers, requirements and proposed references before screening.
3. Check existing evidence first. For any missing trial use [screenWorkshopCandidate](../examples/agentic-testing-methods/workshop-run.mjs) with target level 5 for **TP3 alone**. Alternate A/B order. Preserve both testers’ original findings and any reconciliation, final verdict, costs, and execution failures. Only an overall false pass on B or false fail on A against a checked reference qualifies that reply as a C5 candidate. [Stop after a clean result](case-complexity.md#screening-candidates) and record the reason for any repeat.
4. Only then consider TP4 on qualifying replies. Check whether its adjudicator identifies the precise counterexample and whether the paired TP3 trial was actually wrong. If the miss persists, investigate a general same-role change before escalating. One option is to ask the adjudicator to try to falsify the exact proposed plan under the original constraints before accepting any guarantee.
5. Retain separate unseen cases for the eventual cost and reliability comparison. Report distinct cases, mechanisms and repeated attempts separately. A targeted search cannot estimate production prevalence.
