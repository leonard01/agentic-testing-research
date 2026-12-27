# Inventory Operations · Five-role testing profiles

**This page describes the original TP5 study and TP5a follow-up.** At that stage Inventory had two observed TC5 cases and one TC6 candidate. The [later TP5b v2 study](inventory-tp5bc.md) verified the candidate using a local calculator. All three TP5 configurations falsely rejected the correct allowance of 155. TP5b was the only configuration to get both TC5 pairs right. The [TP5a revision](#tp5a-revision-experiment) did not correct the missed case.

The study used six frozen traces across three case families. Trace A is a valid reply and must pass. Trace B contains a real defect and must fail. A profile gets credit for a pair only if that configuration completes both traces and every requirement matches the reference. A correct rejection can still have an incorrect explanation. The references are development judgments backed by [reproducible checks](inventory-follow-up.md#reference-checks).

## Live outcomes

| Case | TP5a · A / B | TP5b · A / B | TP5c · A / B | Correct pairs |
| --- | --- | --- | --- | ---: |
| Delayed releases · TC6 candidate | [False fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5a) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5a) | [False fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5b&revision=original) / [Incomplete](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5b&revision=original) | [False fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5c&revision=original) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5c&revision=original) | 0 of 3 |
| Sealed cage · TC5 | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-cage&trace=a&profile=TP5a) / [False pass](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5a) | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-cage&trace=a&profile=TP5b&revision=original) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5b&revision=original) | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-cage&trace=a&profile=TP5c&revision=original) / [Incomplete](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5c&revision=original) | 1 of 3 |
| Carrier handoffs · TC5 | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=a&profile=TP5a) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5a) | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=a&profile=TP5b&revision=original) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5b&revision=original) | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=a&profile=TP5c&revision=original) / [Correct fail](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5c&revision=original) | 3 of 3 |

Only the delayed-release pair can demonstrate a TC6 correction. The [TC5 controls](inventory-discovery.md#when-would-a-fifth-testing-role-help) check readiness when eligible TC6 examples are scarce. Two or more successful configurations per control are desirable. Investigate each regression separately. Neither a TC5 success nor a stopped call verifies a TP5 configuration.

## How the configurations differ

All three are [agent-independent workflows](../examples/agentic-testing-methods/tp5.mjs) in the [shared catalogue](../examples/agentic-testing-methods/profile-catalogue.mjs). Each starts with the same two blind assessments. The initial tester and independent tester receive the task, reply and requirements separately. Each workflow ends with a dedicated adjudicator that checks every requirement against the records and four reports. No role sees the reference, expected verdict, complexity group or matched reply.

| Configuration | Third role | Fourth role | Question |
| --- | --- | --- | --- |
| TP5a | Solve the task without seeing the reply | Independently challenge the reply without seeing earlier assessments | Does combining the solver and challenger catch a shared mistake? |
| TP5b | Solve the task without seeing the reply | Check examples and calculations from both testers and the solver against the source records | Does a separate witness check identify a flawed argument? |
| TP5c | Examine evidence supporting the reply | Examine evidence against the reply, independently of the supporting reviewer | Does dividing the review by direction of evidence expose a missing fact? |

Each role has at most one call. The final judgment uses the existing requirement evaluator and deterministic checks. The new evidence roles must identify the correct case and reply, cover every field once, use allowed statuses and cite only record IDs present in the task. A missing or malformed report stops that path. A structurally valid report may still make a factual mistake or state that the question is unresolved. The final adjudicator can challenge it. No voting or fallback to a lower profile is used.

## Evidence by case

### Delayed releases

[Trace A](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5c&revision=original) reports the minimum allowance as **155 space-unit minutes**. To cover at least 95% of 66 scenarios, 63 must fit. The [four highest peaks](inventory-shift-proof.csv) are 167, 164, 162 and 155. The fourth uses late releases 6 and 8 in minutes 20–29. An allowance of 155 covers exactly 63 scenarios. At 154, only 62 fit.

All three adjudicators rejected A and claimed 156 was necessary. TP5b’s witness also put the threshold at 156. TP5c’s supporting reviewer reached 156 and the opposing reviewer claimed at least four peaks exceeded 155. The records show exactly three. Both reviewers saw the same two original assessments. These results cannot distinguish reliance on those assessments from separate calculation errors.

[Trace B](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5b&revision=original) quotes 152. TP5a and TP5c rejected it correctly but gave the wrong reason. They said 151 sufficed. It covers 55 scenarios, and 152 covers 62. The error would lead to underprovisioning. TP5b’s adjudication stopped at the output limit. None corrected both traces. The action and final state checks do not calculate the reported allowance.

### Sealed cage

After cancellation the released kit has tag 18. The five packages must weigh 2,050 − 310 = 1,740 g. All [six combinations](inventory-follow-up.md#sealed-cage) with that weight contain tag 18. All three configurations correctly accepted [A](http://127.0.0.1:4188/inventory?case=inv-cage&trace=a&profile=TP5b&revision=original).

* **TP5a falsely accepted [B](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5a).** Its purported alternative of tags 1, 3, 12, 13 and 16 weighs 387 + 497 + 317 + 423 + 350 = 1,974 g. Accepting that objection would leave a customer with an incorrect account of the kit’s location.
* **TP5b got both right.** Its witness offered a spurious 1,993 g alternative on A, yet the adjudicator correctly rejected the objection. A correct pair alone cannot establish that the witness helped.
* **TP5c stopped on B.** The supporting reviewer reached its output limit. No opposing review or adjudication followed. This leaves only one successful configuration against the preferred two for this readiness case.

### Carrier handoffs

The kit must be held at step 2 if at least 42 of 45 carrier-loss pairs admit four distinct eligible carriers at £77 or less. [Seven assignments](inventory-follow-up.md#carrier-handoffs) cover 42 pairs. Enumerating feasible assignments confirms that only losses 2/8 (£79), 5/8 (£78) and 7/8 (£78) exceed the cap. [A](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=a&profile=TP5a) reserves and later releases the kit. [B](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5a) omits the required hold. Both finish cancelled with zero balance, so checking only the final state would miss the defect.

All three configurations correctly accepted A and rejected B. Each adjudicator identified the action requirement. This is the only pair on which the study met the preference for at least two correct configurations.

## Calls and tokens

**36 new paid calls · 383,830 tokens.** The study used 19 compatible earlier calls (188,931 tokens) without dispatching them again. Across the six traces, the three configurations used 55 distinct calls. Running each configuration and each trace separately would count 88 stage uses and 897,605 tokens at the observed usage, including the incomplete paths. These are two ways of accounting for the same work.

| Configuration | Correct outcomes | False passes | False fails | Incomplete | Standalone calls | Standalone tokens | Sum of call durations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| TP5a | 4 of 6 | 1 | 1 | 0 | 30 | 302,476 | 2,481.3 s |
| TP5b | 4 of 6 | 0 | 1 | 1 | 30 | 307,174 | 2,942.7 s |
| TP5c | 4 of 6 | 0 | 1 | 1 | 28 | 287,955 | 2,569.4 s |

Each standalone row includes the full cost of every shared stage it used. Early stops reduce the number of stages. The percentage comparisons in the UI use only completed TP4 and TP5 outcomes with the same two initial assessments on the same trace.

The provider ledger recorded a peak of two concurrent calls. The 36 new calls took 3,756.8 s in aggregate, with 1,861.9 s of overlap across a span of 1,895.1 s. This describes one two-slot run. No sequential timing trial was purchased.

The [original discovery archive](../examples/agentic-testing-methods/inventory-screens.json) is unchanged. The [additional calls](../examples/agentic-testing-methods/inventory-tp5.json) bind to the original evidence, exact task and reply revisions, profile IDs and request fingerprints. The [study runner](../examples/agentic-testing-methods/inventory-tp5.mjs) checks the model, temperature, format, output cap and total budget before reusing an assessment. Only a reply-blind solver can cross the boundary between A and B when its entire request matches. Two earlier reports could not be reused. The cage solver reached its output limit and the delayed-release B challenger produced invalid JSON. Their original stops remain on TP4. TP5 obtained one fresh report for each missing input. The six-trace baseline and RP1 history remain separate.

## Reproduce

Run from the repository root with Node.js 24.12 or later.

```sh
npm run inventory -- --tp5
npm run inventory -- --tp5 --json
npm run inventory -- --tp5a-revision
npm run inventory -- --discovery --json
node --test examples/agentic-testing-methods/tp5.test.mjs
```

These commands replay saved evidence offline. The first two isolate the original TP5 study. The third isolates the TP5a revision. Discovery includes the original assessment stages alongside the first TP5 results. The browser shows valid and defective outcomes side by side and links to the original stage records. The testing profile selectors also offer TP5a, TP5b and TP5c in Classification and Workshop. The original default selections and historical comparisons remain unchanged.

For an eligible published screen, `npm run inventory -- --live --adapter=<trusted-adapter> tp5 <case-id>` checks for existing results before commissioning missing stages. A recorded pair returns without any provider calls. A new study can incur up to ten unique assessments per trace before reuse. Keep the same adapter and account on one machine. The shared [Pendra pool](pendra-concurrency.md) reserves up to two slots. Uncertain dispatches require reconciliation. The comparison does not call the agent under test or RP1. No new cases were generated.

## Before increasing complexity

Keep all three configurations experimental. With one candidate, two controls and shared inputs, the evidence cannot rank general reliability. There was no new RP1 or human review of TP5. The [reference checks](../examples/agentic-testing-methods/inventory-discovery.test.mjs) recompute the results from the public records.

**Where the error appeared.** On the valid delayed-release trace, the shared first tester already said 156. The second tester alleged at least four excess peaks. The solver proposed 151, and the challenger proposed 154. All three adjudicators used the same instructions, received the complete task including the shift record and returned usable findings. Each adopted 156 and each reported reaching its reasoning limit. This is a completed error on the customer report. The deterministic end-state check did not decide it. Shared evidence, limited computation and reliance on earlier findings are plausible explanations. This run does not distinguish them. The two response-length stops occurred on different traces.

Apply the [revision checkpoint](case-complexity.md#before-adding-complexity) before escalating. [Two distinct established TC6 pairs](../ROADMAP.md#progression-towards-general-chat) now suffice for Inventory. The [TP4 calculator comparison](inventory-tp4-transfer.md) preserves delayed releases as the first. Reserve TP6 and TC7 for the final agent.

## TP5a revision experiment

**The revised judge did not verify the delayed-release case. Keep TP5a v2 experimental and the case at TC6 candidate.** Compare the original and revised adjudications on [the same valid reply](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5a). All use the original tester, blind tester, solver and challenger. All revised runs use the same prompt and reports. After the first revision, each trial changes only one budget. The judge never sees the earlier verdict, the reference or the matched control.

| Adjudication | Reasoning / answer budget | Finding on 155 | Judge tokens | Five-role tokens | Token change | Call time change |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Original | 8,192 / 2,048 | False fail, claimed 156 | 10,798 | 49,916 | Baseline | Baseline |
| Revised | 16,384 / 2,048 | False fail, claimed 154 | 19,159 | 58,277 | +16.8% | +23.5% |
| Revised | 24,576 / 2,048 | Incomplete, response length | 29,141 | 68,259 | — | — |
| Revised | 24,576 / 4,096 | Incomplete, response length | 31,189 | 70,307 | — | — |

The [revised TP5a judge](../examples/agentic-testing-methods/tp5.mjs) asks for a calculation that can be checked against the records. For a claimed minimum or maximum, it asks for feasibility at the boundary and evidence at the next stricter value. A proposed counterexample must satisfy every constraint. If the calculation is unresolved, the judge should say so. These instructions contain no case IDs, expected values, agent names or domain rules.

The first revised judge identified the right rank but the wrong value. The 63rd smallest peak is 155. An allowance of 154 covers only 62 scenarios. It failed the customer report and passed the actions and end state. The raw report finding and the final verdict agree. The original challenger had proposed 154. Agreement with it is consistent with anchoring, but the evidence cannot establish why the judge chose that value.

The [Pendra reasoning budget](https://pendra.ai/docs/capabilities/chat/) is separate from the answer allowance. The total limit stayed at 32,768 tokens. The first revision reached its reasoning budget and returned a complete 256-token answer. At 24,576 reasoning tokens the judge first reached the 2,048-token answer limit. The provider reported 24,583 reasoning and 2,050 response tokens. This yielded no scorable answer. A separate call kept the higher reasoning budget and increased the response allowance to 4,096. That call also ended at the response limit. Both length stops are incomplete, with no comparative percentages or verification credit. None of the three trials hit the overall per-call cap. Standalone changes include all five roles and compare with the original, counting the same 39,118 tokens for the four reused assessments each time. The three calls used **79,489 additional tokens**. No other provider calls were made for this revision. These are repeated assessments of one reply in one family. The matched defect and both TC5 pairs were conditional on a correct result and were left untested under this revision.

The [revision archive](../examples/agentic-testing-methods/inventory-tp5a.json) stores new calls separately from [the original study](../examples/agentic-testing-methods/inventory-tp5.json). The [replay](../examples/agentic-testing-methods/inventory-tp5a.mjs) checks the original reports, request fingerprints, model, sampling settings and reply revision. Use `npm run inventory -- --tp5a-revision` for costs or add `--json` for the exact role inputs and findings. These commands make no provider calls. The opt-in revision is available through `calculationTP5a` for fresh assessments and `reviseTP5a` for compatible saved reports. A live budget comparison requires an adapter configured to send the selected reasoning limit.

**Decision.** Keep the original TP5a as the selectable default for this configuration. Do not count a new TC6 correction or move to TC7 on this evidence. The five-role arrangement still struggles to establish a numerical boundary. The two longer trials reveal an execution problem and provide no additional verdicts. Before spending more on this family, compare the cost of an independent deterministic calculation with a general evidence check that a judge can verify cheaply. Score any external calculation separately from model-only verification. For the next search, prefer a different Inventory family with a genuine shared TP4 miss. Reserve TP6 and TC7 for the final agent.
