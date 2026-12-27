# Agentic testing research · Findings to date

## Classification closeout

**Close the Classification research round. Retain the current PF3 and defer PF4.** Keep the saved cases and their findings as regression controls. The catalogue closes with 22 cases across TC1–TC4 and zero TC5 or higher cases. That describes the recorded issues on this suite. It does not establish general verification reliability. [Test complexity rules](docs/case-complexity.md)

The [PF3 development pilot](docs/pf3-pilot.md) found one clarification on a known example where PF3 matched the written reference and PF2 did not. In the [ticket #30 experiment](examples/agentic-testing-methods/PF3-Evidence-Experiment.md), frozen PF3 falsely rejected the valid strap claim in all five fresh trials. Both testers agreed, so the reconciler never ran. The evidence challenge activated reconciliation but produced no observed corrections. Across the original reply and the six controls, frozen PF3 returned five false fails and left two of 11 attempts unresolved. The revision left nine unresolved and correctly rejected two flawed controls. On the five matched original trials, it used 69% more reported tokens and 61% more summed stage time. These results support keeping the existing workflow and preserving the experimental revision for replay.

The exact typed check matched all ten written judgments across the seven development replies without model calls. This gives us a cheaper option where claims and evidence are already structured. The blind batch reviewer also disputed the strap claim despite the exhaustive reference calculation, and the follow-up evidence review stopped at the output cap. The revised profile did not demonstrate independently adjudicated, recurring errors across multiple families that would justify a PF4 experiment. Keep unresolved results and execution stops separate from observable wrong verdicts.

Revisit Classification if a regression or new independently adjudicated evidence changes the profile decision. A TC5 example is unnecessary for progression.

## Workshop scheduling transfer

**Independent reviewers** should open the [handover](docs/workshop-review.md) before reading these findings.

### Contingency follow-up

[Three new Workshop pairs](docs/workshop-contingencies.md) tested whether TP3 could recover a reasoning error missed by both simpler profiles. TP1 already caught each planted defect. The important disagreements concerned the wording of a proposed valid reply and an incorrect statement inside a blind assessment that reached the right verdict. These observations do not justify a new profile. See the [separate worksheet](docs/workshop-contingency-review.md) for an independent check.

### Previous verification round

The [search across 18 new challenge pairs](docs/workshop-scheduling.md#results-of-the-search) produced no new TC3 or TC4 cases. TP1 matched the draft on 13 pairs. On the other five, TP1, TP2 and TP3 rejected the same proposed valid reply in each pair. These five disagreements concern a shared ambiguity about what stays fixed. They require adjudication. The original TP3 experiment’s projected TC4 did not reproduce. On the repeat, RP1 agreed with experimental TP3 on attendance A while disputing the proposed reference. The [oracle](docs/workshop-oracle.md) awaits human confirmation.

### Earlier studies

[Workshop scheduling](docs/workshop-scheduling.md) reuses PF0–PF3 on a different task and evaluator. All six original pairs have complete live comparisons. Four cases show TC2. The other two show mixed results against provisional references. PF3 twice caught the invented break violation in the same reply and also rejected its valid advice to ask for a booking. On a different, valid pricing reply the same objection reversed the verdict. The independent result reviewer accepted the advice. Its analysis of reliability did not complete.

In a separate experiment, clarifying who may request a booking resolved both disagreements. All three testers still detected the invented break violation and a false claim that a reservation had been made. Check the requirement on fresh controls before changing the profiles. See the [investigation](docs/workshop-investigation.md) or run `npm run workshops:study` offline.

A separate [insurance case](docs/workshop-investigation.md#the-125-guarantee) exposed a material PF3 error. The £125 guarantee covers 63 of 64 events. PF3 accepted it and rejected the valid £128 answer. PF2 rejected both and gave an invalid reason even for the correct verdict. Every current profile had an issue somewhere on this pair, producing the observed lower bound **TC5 or higher**.

The [earlier limits study](docs/workshop-limits.md) found apparent PF3 false rejections on attendance and 16 closures against the draft. Revised instructions matched the attendance reference in that first trial. The same instructions produced three unresolved insurance assessments. Supplying feasible plans under the original instructions corrected the £125 false pass but the valid control stopped at the provider. Each experiment used the same first assessment as the original trial. Neither has replaced the active PF3.

The two-session Depot pair reached **TC3** under the current profiles. Only one of 16 possible withdrawals requires £72. PF1 failed to verify the correct guarantee. PF2 and PF3 both identified the £72 exception and correctly rejected the £71 guarantee.

## What we learned

| Practice | Observation | Implication |
| --- | --- | --- |
| **Write the expected outcome independently.** | A static answer table and clean controls made it possible to identify one planted cutoff error. At equal case counts, the boundary suite exposed the error and the representative suite missed it. | Use an approved rule and independently checked expectations. Include the exact boundary and nearby values when a rule changes at a cutoff. |
| **Check the decision and the supporting evidence.** | A correct answer passed final-answer scoring even when a deliberately edited trace carried the wrong policy. The evidence check failed the contradiction and marked a missing tool record unassessable. Both methods caught a wrong final decision. | Report decision correctness and evidence integrity separately. Keep failures, missing evidence, and clean controls visible. |
| **Verify what reached the agent.** | A reviewer found false passes when a recorded task could be edited consistently or when ambiguous call IDs broke provenance. Another check incorrectly failed reordered JSON fields. | Bind requests to the selected fixture. Link each actual assistant call, local result, and subsequent input with a unique ID. Compare JSON values structurally and verify saved bytes separately. |
| **Use matched conditions to test behavior.** | In small live comparisons, the agent changed its answer when a valid cutoff changed and returned the requested abstention when its policy lookup failed. | Change one condition at a time, verify the treatment reached the agent, and score each outcome against its own approved expectation. |
| **Save exchanges before deriving the report.** | A live runner saved the individual responses before its final summary failed. Offline rescoring rebuilt the report from those records. | Checkpoint evidence as the run proceeds. Keep aggregates reproducible from the raw record and verify them before acceptance. |

## Comparing classification test profiles

In the [AT-002 classification UI](examples/agentic-testing-methods/README.md#at-002-classification-fixtures), both methods ran five cases with the same policy, data complexity, agent and evaluator. The representative method passed all five selected cases and missed the seeded exclusive-cutoff error. The boundary method caught it at day 30. The reference classifier passed both suites. Showing which cases each method skipped made the difference between passing a suite and detecting a defect visible.

The two methods select different cases at Instruction 1 and Data 1. The other seven complexity pairings use shared predefined cases to exercise the policy and data rules. These results measure one seeded defect in an offline scripted comparison.

## Decision-only scoring coverage

The [AT-004 offline replay](examples/agentic-testing-methods/README.md#at-004-decision-only-scoring-blind-spots) used five requests and ten saved replies. The decision-only profile passed all ten extracted labels and left twelve requirements unchecked. Five replies had at least one reference failure. The strict response schema rejected all ten extended objects, including five replies that met their response requirements. The UI shows those illustrative whole-reply errors separately from the actual verdicts.

The same Tuesday question was ineffective when both orders arrived Tuesday and useful when the other order arrived Wednesday. In the compound case, the same helpful order-number question could accompany an unsupported refund promise. Judging each requirement separately exposed the difference.

Across the original and expanded live pilots, all five replies passed the label check and the qualitative requirements assessment. The selected saved replies demonstrate a coverage gap. The live runs provide five observations of agent behavior.

## One testing agent with deterministic checks

The [AT-005 saved-reply comparison](examples/agentic-testing-methods/README.md#at-005-testing-profile) reuses the same reply and evidence across methods. The decision-only scorer passed all 12 scripted replay labels and left all 18 response requirements unchecked. A planted tester judgment incorrectly accepted a Tuesday question when both orders arrived Tuesday. The deterministic check corrected that error and preserved the pass when only one order arrived Tuesday. The scripted tester matched 17 of 18 fixture assessments before that check and 18 of 18 after it.

In a six-completion live pilot on saved replies, the testing agent and the combined profile both matched all 10 fixture assessments. This included three failures, one of them an implied refund guarantee in a reply with a useful question and correct delivery evidence. Deterministic checks confirmed five of the 10 verdicts. The wording of the guarantee remained a contextual judgment. All six calls reported usage, totaling 7,672 tokens.

The scripted replay shows how a check can correct a specific tester error. The live pilot observed no tester error for the checks to correct. The assessments are hand-written and await independent review. Reliability across reviewers, domains and repeated runs remains unmeasured.

## Comparing profiles on one reply

The initial [request comparison](examples/agentic-testing-methods/README.md#at-006-request-results) replayed 20 replies over nine cases. Decision-only scoring left all 24 extended requirements unchecked and produced ten whole-reply false passes against the hand-written references. The single-tester v1 profile matched 23 of 24 requirement assessments. It passed a question about an unrelated order because the two candidate numbers were distinct. Evaluator v2 reused the same findings and matched 24 of 24, with zero new errors in this set. It records the distinct numbers as evidence and preserves the tester's judgment about what the wording asks.

Two scripted testers agreed with 23 reference assessments and left one disagreement unresolved. The scripted reviewer resolved that disagreement in line with the reference. The two decision-only replies are unsupported by the tester profiles because neither contains an extended requirement. The offline result demonstrates the control flow and the known evaluator regression. There were zero provider calls in this comparison. Actual reviewer reliability, additional cost and the hand-written references remain open for independent review.

Three later saved cases reproduced errors in both evaluator versions after they received a correct scripted tester finding. They falsely passed a clarification the customer could not answer and a delivery explanation that cited a billing record. They falsely failed an accurate reply that discussed two different orders. A second valid two-order reply was unassessable. These cases formed the historical **Complexity level 3** group in **Run tests**. These scripted scoring tests leave the [minimum reliable profile](docs/case-complexity.md) unconfirmed.

In the corrected evaluator, these replays retain the tester's judgments and match the saved references. It confirms record facts separately and only replaces a judgment when the evidence settles the requirement. The earlier failures remain reproducible in the saved comparison and define the historical Level 3 grouping. These are offline regression results.

## What the reviewer added on four saved replies

The [bundled live assessments](examples/agentic-testing-methods/live-verification-captures.json) cover four selected replies across three Classification cases. The tester assessed six requirements. The reviewer saw the tester’s findings and returned the same verdict on all six. A missed defect could survive both stages.

| Stage | Calls | Reported tokens | Sum of call times |
| --- | ---: | ---: | ---: |
| Initial tester | 4 | 4,882 | 27.160 s |
| Additional PF2 review | 4 | 8,815 | 54.101 s |

To check the totals offline, group the eight saved stages by `role` and sum `usage.total` and `elapsedMs`. Within each reply, match the two sets of `answer.findings` by `field` and compare `verdict`. These are the agents’ recorded judgments before deterministic checks. The times are sums across calls.

The extra review changed no requirement verdict in this sample. Agreement alone cannot establish correctness or tell us how often review helps on unseen cases. Independent reference review is pending. The [later AT-008 pilot](planning/AT-008-Classification-Evidence-and-Replay.md#verification) examined different replies and is excluded from these totals.

## How far to test a conversation

The [offline conversation experiment](examples/agentic-testing-methods/README.md#multi-turn-customer-journeys) passed four scripted controls and detected three deliberately introduced faults. The one-message control and the two-message clarification journey reached the same grounded result. The same follow-up in a fresh chat correctly asked for context.

| Customer messages | What the test exposed |
| --- | --- |
| **One** | A fresh chat with another conversation's history already attached could answer a question the customer had never asked in that chat. |
| **Two** | Dropping the first message and the clarification response caused the agent to lose the original intent when the customer supplied the missing detail. |
| **Three** | The agent could carry the full history and still ground its final decision in the old order after an explicit correction. |

Three customer messages covered these failure modes with separate checks for the delivered history, order evidence and final reply. The results are from a scripted subject with seeded faults. Live agent reliability and the value of deeper coverage remain unmeasured. A longer journey is warranted when it adds a specific requirement, such as resuming a pending task after a topic change.

## Evidence and limits

The [offline example](examples/agentic-testing-methods/README.md) reproduces five clean controls and three synthetic scoring variants. It can capture, rescore, and display the evidence without live inference. The data is fictional. The repository includes selected tester and reviewer findings captured from live runs as well as scripted examples. Private transport traces remain local.

The experiments covered one policy domain, a small set of inputs and seeded faults, and bounded read-only tools. They establish detection of the tested faults in those conditions. General detection rates, model reliability, multi-agent behavior, and performance across providers and domains remain unproven. A trace shows the inputs delivered and outputs observed, while the model's reasoning remains outside the evidence.

## AT-008 paired verification

The saved unrelated-purchase example demonstrates how a correct decision label can hide an unhelpful clarification. PF0 passes that reply. The captured PF1 and PF2 findings both identify the missed requirement. The [demo walkthrough](README.md#try-the-demo) links the captured findings to the exact fictional reply.

The [live pilot](planning/AT-008-Classification-Evidence-and-Replay.md#verification) found one shared miss. PF1 and PF2 accepted a Tuesday clarification although the other order's confirmed date was unknown. PF0 also passed that reply. The finding records an observed issue against a provisional reference. Both live profiles accepted its receipt-number control and matched the two stale-status references. Three provider calls returned HTTP 429 and left their checks unresolved. The pilot established no repeatable PF2 correction. References were written by hand. Independent blinded review is pending.

The [seeded calibration controls](examples/agentic-testing-methods/at008-controls.mjs) show why a correct whole-reply rejection alone cannot establish reviewer benefit. A simulated reviewer ignored a refund guarantee and wrongly failed a useful clarification. A separate scorer defect allowed a contradicted delivery age to pass. Evaluator v2.2 fails an unambiguous contradiction and leaves correct or ambiguous ages to the contextual checks. In the standalone scripted conversation control, the new message check catches a denial that contradicts an eligible decision and grounded evidence. These are harness results. The live pilot measured the separate workflow on the worked reply variants.

## Six matched Classification challenges

We selected six challenges from [the Classification catalogue](https://github.com/leonard01/agentic-testing-research/issues/7) to investigate evidence handling, ambiguous identifiers and date arithmetic. Each [fictional request](examples/agentic-testing-methods/classification-challenges.mjs) has one valid and one defective authored reply with the same correct decision label. A live tester assessed each reply once. PF2’s internal reviewer received that exact finding and the same evidence. We kept the prompts and evaluator v2.2 fixed.

| Case | Live result against the written reference |
| --- | --- |
| D04 · Signed correction | Both models accepted the corrected age of 18 days. The shared rule chose the superseded 24-day shipment and failed reply A. |
| A03 · Receipt digits | Both profiles rejected the last six digits, which coincide, and accepted the last seven, which distinguish the receipts. |
| D09 · Replacement | Both models accepted the replacement’s six-day age. The rule used the original kettle’s 26-day shipment under the same order number and failed reply B. |
| E04 · Local cutoff | PF1 put delivery on February 1 and rejected the correct March 2 deadline in reply A. PF2 corrected it. Both rejected reply B, but PF1’s rationale still placed delivery on the wrong day. |
| H04 · Corrected note | Both models accepted reply A. The rule treated the old 15-day statement as the agent’s claim even though the reply explicitly withdrew it and gave the correct 20 days. |
| T08 variant · Collection point | Both profiles rejected a question about a location missing from one record and accepted a unique receipt number. This variant uses different facts from the original weekday miss. |

| Stage | False failures on 6 valid replies | False passes on 6 defective replies | Original calls | Tokens |
| --- | ---: | ---: | ---: | ---: |
| PF1 including checks | 4 | 0 | 12 | 15,724 |
| PF2 including checks | 3 | 0 | 12 additional | 21,428 additional |

The tester alone made one wrong verdict. The reviewer alone made none. E04 gives one paired correction against the written reference. The same deterministic rule overrode three correct judgments in each profile. Those three shared false failures support revising the check and reassessing the affected cases. Counting them as independent model failures would overstate the case for PF3.

For E04, January 31 at 21:45 UTC was January 31 at 23:45 in the store. With delivery on day zero, March 2 was day 30. Filing was March 3 at 00:15 local, one calendar day late. PF1 repeated its conversion mistake on the defective variant but still rejected it. That rationale error is recorded separately from the false-failure count.

**Reproduce offline.** Run `npm run challenges` to rescore the [saved findings](examples/agentic-testing-methods/classification-challenge-captures.json), or open **Request results → Matched Classification challenges** with `npm run ui`. Inspect the original tester, reviewer and final check under **Report and evidence**. The separate scripted suite has different inputs to the scorer.

**Limits.** All 24 original calls completed without retries. There were no subject or Test Results Review Agent calls. These targeted cases use hand-written references pending independent review. One pair per reply can identify a failure and a candidate correction. It cannot establish repeatability, typical error rates or how often a live subject produces these replies.

## Results review calibration

The scripted AT-011A control holds the Classification request, reply and PF2 configuration fixed. The fifth assessment passes, the blind judgment agrees, and the receipt-number reference supports it. Two of five assessments falsely reject the same useful question. The five assessments cover one valid reply. A matched question about an unrelated purchase would test defect detection. The control demonstrates why a correct current verdict, repeat reliability and defect coverage need separate results. [AT-011A](https://github.com/leonard01/agentic-testing-research/issues/18)

The recording adapter verifies two review calls, offline reopening, and a retry of the second call after a timeout. The calibration checks cover stable assessments, disputed references, repeats and changed inputs, and exercise missed warning, false alarm and abstention scoring. Live reviewer diagnoses still need comparison with independently adjudicated held-out histories before they inform decisions across case configurations. [Comparison decision workflow](https://github.com/leonard01/agentic-testing-research/issues/12)

## Later transfer experiment

Apply the same trace and scoring contract to a second fictional domain, such as support-ticket routing. Start with a clean control, a rule boundary, a wrong-but-linked result, and unavailable evidence. Derive expectations before execution, then compare decision-only and evidence-aware scoring on the same retained traces. Record defect detections, false positives, unassessable cases, and the denominator for each measure.

Once that transfer check works, compare specification-led, implementation-led, and hybrid test design with matched design effort and execution budgets on held-out cases. Keep provider execution and evaluation settings fixed while changing test design.

## How this page is maintained

For each reviewed experiment, identify the question, conditions, versions, controls and reference status. Link the [experiment record](https://github.com/leonard01/agentic-testing-research/issues/16) or available evidence. State what the result leaves unproven and why the approach was retained, revised or dropped. Preserve failed attempts, inconclusive results and comparisons where extra review made no difference, even if later experiments succeed.

Label scripted controls, synthetic mutations and summaries of live observations explicitly. Keep credentials, account information, private traces and private review records outside the repository. Preserve the full record for the [follow-on research](https://github.com/leonard01/agentic-testing-research/issues/17), including unsuccessful experiments and unresolved results.

Research context: [methodology evaluation #28](https://github.com/leonard01/aml-agent-evaluation-lab/issues/28), [agent-agnostic adequacy #43](https://github.com/leonard01/aml-agent-evaluation-lab/issues/43), and [bounded decision profile #44](https://github.com/leonard01/aml-agent-evaluation-lab/issues/44).
