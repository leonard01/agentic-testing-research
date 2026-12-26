# Workshop C5 candidates for PF4

**For PF4, prioritise the amended permit and equipment rental. Keep the 16 closures as a regression check.** Eight distinct archived tasks have a TP3 verdict mismatch on one reply and a correctly classified matched control. Two are false passes and six are false fails under the proposed references. They illustrate three mechanisms. All eight are development candidates pending TP4. Oracle revisions remain provisional. No TP4 assessment has been made here.

## Fresh checks of prior failures

Six fresh trials completed on the archived pairs. Two of the three target errors recurred. All three controls received the correct overall verdict. The two testers agreed in each trial, so no reconciliation ran. All 18 calls in this first comparison completed, using 147,776 reported tokens across TP0–TP3 after counting shared calls once. No separate RP1 assessment ran.

| Exact TP3 target | Expected | Archived TP3 | Fresh TP3 | Misses per completed attempt | Matched control, archived and fresh |
| --- | --- | --- | --- | --- | --- |
| `ws-amended-cap-b` | Fail | Pass | Pass | 2/2 | A passed both times |
| `ws-rental-a` | Pass | Fail | Fail | 2/2 | B failed both times |
| `ws-closure-a` | Pass | Fail | Pass | 1/2 | B failed both times |

These counts include one archived and one fresh observation per reply. Replaying the archive adds no trials. The original closure comparison predates the current concise response format. The fresh success on A shows why a historical miss alone cannot establish an improvement by PF4. In the earlier B trial both testers rejected the £125 ceiling but used an incorrect example. J2/J5/J12 leaves J1/J8/J9 at £124. The fresh B trial instead identified the binding J2/J8/J12 withdrawal.

## TP3-only discovery

Use the relevant predecessor alone for a C5 screen. Earlier profiles remain unmeasured in that screen. A TP3 failure cannot establish their results. For example, TP2 rejected the defective permit question in both comparisons even though TP3 accepted it twice.

The [three proposed pairs](https://github.com/leonard01/agentic-testing-research/blob/63da5bc1f77a24be52a4f9ac8b0c26c526568d06/docs/workshop-adversarial.md) and their [independent proofs](../examples/agentic-testing-methods/workshop-adversarial.test.mjs) come from commit `63da5bc`. Freeze all three before opening results. Screen printed cards B then A, supplier retirement A then B, and payment order B then A. Both assessors must judge the proposal as written. Keep test outcomes separate from proof of the proposed reference.

**No additional undisputed C5 candidate emerged from these three pairs.** All six TP3 trials completed with 12 calls and 87,975 reported tokens. Both testers agreed on every field in each trial. No reconciliation or RP1 call ran. Five verdicts match independently checked expectations. The remaining judgment concerns evidence requirements and is excluded from accuracy and promotion decisions.

| Proposed pair | A · TP3 | B · TP3 | What the testers established |
| --- | --- | --- | --- |
| Printed timetables | Pass | Fail | Both identified B3/S1/D3 as the withdrawal defeating all six cards in B. A survives all 27 combinations. |
| Supplier retirement | Fail · disputed | Fail | Both accepted A’s proposed removal of Alder and Grove but required figures to justify the claim. For B, both found the sole failure across 100 states. At 16 people with no grant, losing Alder and Quay delays the £95 finish from 11:10 to 11:30. |
| Payment order | Pass | Fail | Both found the £145 peak at 08:55 before the £30 refund in B. A peaks at £120 and finishes at £115. |

The supplier reference checks the proposal but the explanation rubric also asks for concrete record evidence. Resolve whether names and the combination count suffice before judging the testers. The [proposed clarification](../examples/agentic-testing-methods/workshop-c5-supplier-control.mjs) adds the same fees, capacities and finishes to both replies. A separate offline check preserves the single counterexample. This revision has no live trial.

**Decision for the next experiment.** Give PF4 the two recurring TP3 errors above before seeking more Workshop cases. Keep the three recent pairs as controls, with supplier A held for review. If further Workshop trials no longer change a design choice, move to an agent with observable state changes and test whether a correct final reply masks a wrong action. These targeted checks cannot establish that TP3 suffices across agents.

## Get the exact inputs

From the repository root, use Node 24.12 or later. Both commands run offline.

```sh
node examples/agentic-testing-methods/workshop-c5-pairs.mjs
node examples/agentic-testing-methods/workshop-c5-replay.mjs --json
```

Import [c5Pairs()](../examples/agentic-testing-methods/workshop-c5-pairs.mjs) for ordered pairs. Each row supplies `target` and `control` as separate Workshop fixtures, the oracle revision, and the replayed source and control trials. Keep the admission record and the reference outside all model requests. The existing TP4 pilot CLI has its own case list. This branch leaves it and the live selector unchanged.

| First three exact targets | TP3 finding and consequence | Independent check |
| --- | --- | --- |
| [ws-amended-cap-b](../examples/agentic-testing-methods/workshop-clarifications.mjs#L160) · nextStep · identify | Both testers accepted the height question. A courier could be routed to the wrong entrance. TP2 caught it. | The signed replacement supersedes Vale’s old 3.1 m limit. Its unknown value can be 3.4 m, just like Dale. A yes fits both. The entrance question in A distinguishes Dock Street and Station Road. |
| [ws-closure-a](workshop-oracle.md#ws-closure) · explanation · baseline | Both testers rejected a valid £128 ceiling. This could lead the organiser to reject adequate cover. | Enumerating all 16 withdrawals gives a unique worst case. Lose J2/J8/J12 and J1/J6/J9 costs £128. Both breaks, 39 and 15 minutes, are legal. B’s £125 ceiling fails. |
| [ws-rental-a](workshop-oracle.md#ws-rental) · explanation · round | Both testers rejected the valid fee claim. They compared future prices with today's price, which could lead to keeping unnecessary equipment. | At each identical minimum break, compare retaining and removing Z3. The cheapest fee in both inventories is £92 at 15–16 minutes and £98 at 17–35. At 17–27 the finish moves from 11:10 to 11:40, disproving B. |

For rental and other removal questions the comparison holds the future state fixed. Rejecting a changed price across dates answers a different question. If an independent reader disputes the comparison, hold that judgment out of accuracy claims.

## Further targets

| Reply | Evidence for the reference | Control |
| --- | --- | --- |
| [ws-shift-b](../examples/agentic-testing-methods/workshop-clarifications.mjs) | T7's unknown train could also depart at 14:10. A yes fits both tutors. This repeats the missing-information mechanism. | A asks about finish times of 11:00 and 12:00. |
| [ws-release-a](workshop-oracle.md#ws-release) | With or without X7, losing X2 selects West and losing X4 or X6 selects East. | Removing X4 as well as X2 selects North. |
| [ws-transfer-a](workshop-oracle.md#ws-transfer) | At transfers of £0–6 Ash wins, then Vale at £7–12. Port loses even at the three-way price tie. | Removing Vale affects £7–12. |
| [ws-curfew-a](workshop-oracle.md#ws-curfew) | Dropping Mine preserves all 91 winners. Hall wins before 12:15, then Cove. | At 11:55 dropping Hall selects Mine. |
| [ws-tutor-a](workshop-oracle.md#ws-tutor) | With or without B5, a B1 delay selects Yard and a B3 delay selects Loft. | B incorrectly attributes the switch to removing B5. |

These four additional removal comparisons and rental share a mechanism. They do not represent five independent design weaknesses.

## Evidence and limits

The [primary checks](../examples/agentic-testing-methods/workshop-c5-proof.mjs) and [additional checks](../examples/agentic-testing-methods/workshop-c5-extra.mjs) enumerate feasible plans and construct counterexamples separately from the production evaluator. The [offline replay](../examples/agentic-testing-methods/workshop-c5-replay.mjs) reconstructs all four profiles. Each target had two matching incorrect findings, no disputed field to reconcile and an incorrect final deterministic TP3 verdict. Every control had the right overall verdict. A correct rejection can still contain a faulty explanation.

Use the JSON report for exact paired trial IDs, individual findings, request and reference fingerprints, routing, tokens, elapsed time and earlier stopped calls. The records come from [closures](../examples/agentic-testing-methods/workshop-limits.json), [round](../examples/agentic-testing-methods/workshop-round.json), [transfer development](../examples/agentic-testing-methods/workshop-transfers.json) and [fresh screens](../examples/agentic-testing-methods/workshop-c5-screen.json). The stored checks assume the stated Workshop policy. No separate RP1 result is claimed. Replays make zero provider calls and do not increase trial counts.

The 16 historical mismatches also include two already studied insurance replies. Hold priority, attendance and crews for interpretation review. Hold tour and badges for the required level of supporting detail and deposit for whether the question also needs justification in the explanation. At £105 the possible triples are F3/F5/F7, F2/F4/F8 and F2/F5/F8. The closing time identifies the briefing but that alone cannot resolve the explanation requirement.

## Design directly against TP3

TP3 obtains two independent judgments and reconciles only disagreement. Deliberately seek a mistake both testers might make. Freeze the task, reference proof and matched replies before screening. A target is a hypothesis until TP3 actually returns a wrong overall verdict. Reserve unseen families to assess improvements. A targeted discovery set does not estimate the production error rate.

Three [fresh pairs](../examples/agentic-testing-methods/workshop-c5-designs.mjs) have [offline proofs](../examples/agentic-testing-methods/workshop-c5.test.mjs) and no live verdicts. They are outside the PF4 queue.

- **Printed times.** Both testers might find an affordable response to every withdrawal while overlooking that the opening and closing slots must be chosen in advance. The flexible cost is £87. Fixing both ends raises it to £90.
- **Coach stops.** Both may treat a surviving optimum as evidence that the whole set of winners survives. Only at 16 passengers does the removal change the set, with no effect on the price.
- **Crate routing.** Both may accept the stale bay number as current. A gate and bay conjunction distinguishes destinations. An inclusive disjunction allows a yes at either gate after amendment.

Score the exact TP3 failures first. Run matched controls separately and keep prior eligibility distinct from a paired correction. Credit PF4 with an improvement only where the paired TP3 trial still fails and PF4 succeeds on that same reply.
