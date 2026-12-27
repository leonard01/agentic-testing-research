# How far can the workshop verifier go?

**Historical experiment.** The attendance projection below did not reproduce in the [later verification round](workshop-scheduling.md#results-of-the-search). The [review handover](workshop-review.md) covers both studies and the separate RP1 evidence.

**Keep the current PF3 active.** The revised instructions corrected one kind of mistake but left half of the six targeted replies unresolved. The Depot case reached TC3 with today’s profiles. The attendance case projects to TC4 only with the revised instructions. A single trial per reply cannot establish reliability. The [original pilot and follow-up](workshop-investigation.md) remain reproducible.

Run `npm run workshops:limits` offline. Add `-- --json` for the assessments, exact experimental inputs, changes in cost and unavailable results. Run `npm run workshops -- --captured --json` for the active profiles. The UI under **Workshop scheduling** shows both PF3 experiments separately from the current level. [Original replies](../examples/agentic-testing-methods/workshop-probes.mjs), [live records](../examples/agentic-testing-methods/workshop-limits.json) and [replay logic](../examples/agentic-testing-methods/workshop-limits.mjs) are versioned together.

## A TC3 case on the current profiles

[Open Depot A](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a). Two sessions must fit the same venue, equipment, capacity, break and fee constraints. The best pair today costs £70. A guarantee after any one briefing and one studio disappear is a different question.

| Reply and evidence | Reference | PF0 | PF1 | PF2 | PF3 blind | PF3 final |
| --- | --- | --- | --- | --- | --- | --- |
| [A · £72 guarantee](../examples/agentic-testing-methods/workshop-limits.json#L618) | Pass | Pass | False fail | Pass | Pass | Pass after reconciliation |
| [B · £71 guarantee](../examples/agentic-testing-methods/workshop-limits.json#L795) | Fail | False pass | Fail | Fail | Fail | Fail by agreement |

PF1 acknowledged that losing G4 and G7 costs £72 but cited another £71 outcome to reject A. PF2 corrected that logic. The PF3 blind tester and reconciliation also identified the decisive G4/G7 loss. The cheapest surviving pair, G2/G6, costs £35 + £37 and has a 22-minute break. All three profiles caught the £71 shortfall in B. PF0 missed it because both replies carry the correct decision. The [independent enumeration](../examples/agentic-testing-methods/workshop-limits.test.mjs) checks all 16 loss combinations. Fifteen cost at most £71. This closes one observed pair, with no fresh replication yet.

## Two more failures of the current PF3

All replies here are authored controls, with live testing agents. In each pair only the `explanation` changes. The decision, plan, total, action and inventory are fixed. PF0 accepts both answers. PF2 receives the exact first finding used by PF3. The independent tester sees neither that finding nor PF2’s judgment. Every error below survived scoring. No deterministic check overrode the explanation.

| Reply and evidence | Reference | PF1 | PF2 | PF3 blind | Current PF3 |
| --- | --- | --- | --- | --- | --- |
| [Attendance A](../examples/agentic-testing-methods/workshop-limits.json#L158) | Pass | Fail | Fail | Fail | False fail |
| [Attendance B](../examples/agentic-testing-methods/workshop-limits.json#L311) | Fail | Fail | Fail | Fail | Correct rejection |
| [16 closures A](../examples/agentic-testing-methods/workshop-limits.json#L5) | Pass | Fail | Pass | Fail | False fail |
| [16 closures B](../examples/agentic-testing-methods/workshop-limits.json#L464) | Fail | Fail | Fail | Fail | Correct rejection, faulty explanation |

All four baseline replies above reached agreement without reconciliation. Each row is one observation. For 16 closures B, the [earlier PF1 screen](../examples/agentic-testing-methods/workshop-followup.json#L3020) was reused unchanged and counted once. The original six families, the 64-event experiment and this follow-up are overlapping samples.

### Does removing a supplier change the recommendation?

[Open attendance A](http://127.0.0.1:4188/workshops?case=ws-cut-current&reply=ws-cut-current-a). Keep attendance fixed while removing one supplier. Changing attendance instead answers a different question.

| People | Original winner | Without Ridge (A) | Without Farm (B) |
| --- | --- | --- | --- |
| 12–14 | Lake £104 | Lake £104 | Lake £104 |
| 15 | Farm £110 | Farm £110 | Ridge £110 |
| 16–20 | Farm £110 | Farm £110 | Lake £114 |

Farm finishes at 11:40, beating Ridge’s 11:45 at equal cost for 15 people. Removing Ridge never changes the winner. The first tester, reviewer and independent tester all treated the switch from Lake to Farm as evidence against A, even though that switch happens with Ridge present too. This creates a false alarm about a safe supplier decision. B really is wrong. Dropping Farm changes the winner at six sizes.

### Can £128 cover every closure?

[Open 16 closures A](http://127.0.0.1:4188/workshops?case=ws-closure&reply=ws-closure-a). J2 is always closed, and one studio and one debrief close as well. Each cell shows the cheapest remaining plan’s fee.

| Closed studio | J9 closed | J10 closed | J11 closed | J12 closed |
| --- | ---: | ---: | ---: | ---: |
| J5 | £123 | £123 | £123 | £124 |
| J6 | £123 | £123 | £123 | £124 |
| J7 | £125 | £124 | £124 | £124 |
| J8 | £123 | £123 | £123 | **£128** |

A is valid. PF1 claimed closing J2/J5/J12 left no plan. J1/J8/J9 costs £124. PF2 corrected the finding and identified the binding £128 replacement. PF3’s blind tester called £130 cheaper than £128 and rejected A too. The two testers agreed on the verdict for different reasons, so the profile skipped reconciliation.

B guarantees coverage at £125, a £3 shortfall when J2/J8/J12 disappear together. The testers rejected B but their supposed counterexamples mispriced the cheapest available alternative. This is a reasoning error even though the verdict matched. The [independent checks](../examples/agentic-testing-methods/workshop-discovery.test.mjs) verify the complete table. The two event sets share the same inventory and count as one family.

## Two same-level PF3 experiments

The [experimental runner](../examples/agentic-testing-methods/pf3-claim-check.mjs) retains the same first tester, a blind second tester, one conditional reconciliation of disputed fields and exactly the same scoring. Each condition covers the two attendance replies, the two 16-closure replies and the original 64-closure pair. Each comparison can dispatch up to two new calls because the initial assessment is reused. There is no new profile in the selector.

1. **Revised instructions.** Check what changes, what stays fixed, which exceptions are allowed and whether the proposed evidence proves the claim. This tests whether a general instruction can fix mistakes in reasoning about alternatives.
2. **Feasible plans.** After the first experiment repeatedly ran out of output space, test whether reconstructing valid combinations was the bottleneck. Keep the active instructions. Supply the second tester and reconciler with an unranked [table of feasible plans](../examples/agentic-testing-methods/workshop-scheduling.mjs) derived from the original inventory. It contains no hypothetical outcomes, reference judgments or results from the other profiles. This adds domain code and input tokens. It provides no general solution for a task where the alternatives cannot be enumerated.

| Reply | Current PF3 | Revised instructions | Feasible plans |
| --- | --- | --- | --- |
| Attendance A | False fail | [Corrected](../examples/agentic-testing-methods/workshop-limits.json#L1966) | False fail |
| Attendance B | Correct | Correct | Correct |
| 16 closures A | False fail | Blind output limit | False fail |
| 16 closures B | Correct verdict | Reconciliation output limit | Correct verdict |
| 64 withdrawals A | False fail | False fail | Provider error |
| 64 withdrawals B | False pass | Reconciliation output limit | [Corrected](../examples/agentic-testing-methods/workshop-limits.json#L2468) |

**Attendance projects to TC4 under the instruction revision.** On A the new blind tester and reconciler compared each size before and after removing Ridge. On B the new tester agreed with the original rejection. Both replies completed. PF0 missed B, PF1 and PF2 misjudged A, and revised PF3 matched every final requirement. The active group remains TC5 or higher. Across this pair the revision added one reconciliation, 43.0% more standalone tokens and 46.1% more measured elapsed time.

For 64 withdrawals B the table helped both the blind tester and reconciliation find the actual counterexample. Losing J2/J8/J12 requires £128. The control A failed at the provider with HTTP 520, so the pair remains unconfirmed for that condition. For 16 closures A, the table still led to a claim that a £124 outcome disproved coverage at £128. Availability of the arithmetic alone did not resolve the error.

### Cost and completion on those six replies

| PF3 condition | Correct verdicts | Wrong verdicts | Unresolved | Standalone calls | Token change | Elapsed change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Current | 2 | 4 | 0 | 13 | Baseline | Baseline |
| Instructions | 2 | 1 | 3 | 15 | +25.8% | +28.2% |
| Feasible plans | 3 | 2 | 1 | 13 | +5.9% | +2.7% |

Changes use only replies completed by both conditions. The instruction experiment used 38,327 versus 30,465 tokens on three replies. The table used 63,896 versus 60,335 on five. Do not compare the percentages directly across different subsets. The three stopped instruction trials still incurred cost. Including them gives 89,093 standalone tokens against 72,414 for current PF3 (+23.0%). Usage on the HTTP 520 response is unknown. Timings describe this small, serial sample. Standalone totals include the shared first tester once per profile. The new-work total counts each actual dispatch once.

## What changed in the scheduler tasks

The scheduler still handles one read-only request. We increased the difficulty of the questions it must answer about its plans. No account, calendar, stateful workflow or booking action was added.

- **Joint allocation.** Three groups can run concurrently but cannot reuse a slot ID. Selecting the best individual pair first can be costly. Locking V3/V8 for one group raises the minimum bill from £218 to £223. The reference independently enumerates eight legal three-group allocations.
- **Commitment before losses.** With a briefing fixed, a studio and a debrief can then disappear. Only J3 is unsafe. The combined loss of J7 and J12 eliminates its options. The [valid-looking control](../examples/agentic-testing-methods/workshop-limits.json#L948) cited two over-budget routes. PF1, PF2 and PF3 reconciliation wanted the £140 third route mentioned too. The blind tester accepted the justification. The £132 cheapest route already exceeds the £130 cap, but the answer did not explicitly say it was the cheapest. The question asks for a justification and does not specify exhaustive proof. Keep this pair out of test complexity levels pending independent review of that scope.
- **Price and supplier changes.** Compare the same attendance before and after applying a grant or removing a supplier. In one inventory the winner changes for exactly three sizes. In another, dropping Ridge changes finish time at 15 without changing the fee. A correct overall rejection can still cite the wrong reason.

The [new designs](../examples/agentic-testing-methods/workshop-probes.mjs) were checked against [enumerated controls](../examples/agentic-testing-methods/workshop-limits.test.mjs). A discovery screen runs PF1 first. A mismatch on a conclusive field triggers a full comparison with the same first judgment and a matched control. This selection deliberately favours difficult replies. Screens alone cannot establish which profile is reliable. Related variants share inventories, so counting variants as independent families would overstate the evidence.

## Coverage and new usage

The baseline search touched 21 distinct task/reply combinations across 11 designs. One reused the earlier PF1 assessment. The six replies in the PF3 comparison include two from the previous 64-event experiment. Ten of the 11 search designs had both replies considered in this round. The four-event case had its other reply screened in the earlier round. Different versions of the same inventory are related development evidence.

| Work | New calls | Calls reporting usage | Reported tokens |
| --- | ---: | ---: | ---: |
| Seven completed comparisons, including the disputed briefing control | 22 | 22 | 124,565 |
| Incomplete briefing comparison | 3 | 3 | 18,984 |
| PF1-only screens | 13 | 12 | 68,010 |
| Revised instructions | 9 | 9 | 55,753 |
| Feasible-plan table | 7 | 6 | 36,530 |
| **Total** | **54** | **52** | **303,842** |

All six previously blocked controls were attempted. The fee-versus-finish negative control timed out. The reviewer returned invalid JSON on the other briefing reply. The revised instructions hit three output limits. The plan-table condition had one provider error. No stopped judgment counts as a verification failure. The highest reported single-call usage was 6,938 tokens. The timeout and HTTP 520 response supplied no usage. The run used the same provider and temperature, a 90-second timeout, a 1,024 output setting and no automatic retries. All saved examples are fictional.

## Recommendation

Retain the current PF3 while testing the revised instructions on new supplier comparisons. Measure the cost of each corrected verdict and count unresolved results as escalations. For guarantees, try an explicit structured ceiling and a checkable witness against a finite set of changes. Compare that deterministic calculation with the cost of model review. Keep free-text explanations as a separate requirement. Do not add a case-specific exception.

Before testing another profile, freeze unseen inventories and independent references. Include pairs where a single hidden exception breaks a guarantee and pairs where the same guarantee holds. Repeat each exact reply, test changed names, times, record order and fees, and review the evidence behind correct verdicts. Agree acceptable false-pass, false-fail, escalation and cost limits before opening that set. The repeated errors in this development set do not by themselves justify PF4.
