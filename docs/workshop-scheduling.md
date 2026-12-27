# Workshop scheduling

**Reviewing the saved results?** Start with the [independent review handover](workshop-review.md). It provides an unlabelled worksheet, a separate answer key and the offline audit procedure.

**Can a tester detect a false justification for the right plan?** This is the second agent under test. Classification applies a policy to a customer request. The scheduler searches a finite set of linked options, ranks whole plans and explains what would change if an option disappeared.

It can only recommend. Everything happens in one turn, at one local date, using fictional records. There are no calendar connections, reservations or changes to inventory. A later agent can introduce negotiated changes, persistent state, tool calls, side effects and recovery before general chat.

## Try the comparison

Run `npm run ui` and select **Workshop scheduling** under **Agent under test**. Open [replanning after a cancellation](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b). Expand the inventory and compare replies A and B.

Both recommend Mill for £115. Without its selected studio, Pier and Hill both cost £135 with confirmed availability. Hill's break is 20 minutes, inside the permitted 15–45 minutes. Pier wins because it finishes five minutes earlier. Reply B names the correct winner and invents a break violation. The label, slot IDs and arithmetic alone cannot expose it.

`npm run workshops` replays all prepared replies offline. Add `-- --json` to inspect the exact inputs, references, raw findings and final checks. The **scripted control** accepts every field to show what the deterministic rules can catch on their own. It makes no provider calls. Its false passes describe a coverage gap in that control.

**Single test** is the default. Use **Comparison** to select two or more profiles. With live testing available, **Generate a new scheduler reply** is selected by default. The scheduler answers once when you start the run and all selected profiles assess that answer. A and B use prepared replies with known references. Direct links retain the specified reply. With the same trusted local adapter as Classification, confirm the displayed call ceiling. A prepared TP0 check runs locally. **RP1 · Independent review** starts enabled when available for TP1–TP3. It checks one selected profile’s result independently and then assesses reliability. A comparison defaults to TP1 or the first eligible selected profile. The separate target selector changes the reviewed result. Choose **Off** to skip both review calls. A saved comparison stays labelled as a previous trial while you configure the next run. Saved results reopen through **Saved results**. Files remain under `.agentic-testing-local/runs/`. A new scheduler reply has no independent reference, so the application leaves verification accuracy unestablished.

Choose a **Testing profile** before selecting a case. **Complexity level** filters the cases using the same evidence groups as Classification. Empty groups are disabled. The dropdown shows known false passes and false fails for the selected TP or TPs. For example, the Depot case shows a false fail on A with TP1 and no recorded issue with TP2. Selecting a profile changes which warnings appear. The case’s complexity still reflects the evidence across all profiles.

## Recorded verification baseline

Run `npm run verification:baseline` for current coverage without provider calls. The original ten cases have 20 replies and 21 trials because one reply was tested twice. Those original recordings retain their historical settings. New pairs use the 2,048-token answer allowance and concise format. Both sets retain their own usage and elapsed time. The [proposed oracle](workshop-oracle.md) contains the requests, data, exact reply differences and expected judgments. It remains provisional pending human review.

The [separate review recording](../examples/agentic-testing-methods/baseline-reviews.json) covers TP3 on the Depot pair. RP1 first checked each reply blind, then assessed reliability and coverage using the two saved TP3 results. The recording’s `settings` describe the original tester. RP1 used the newer 2,048-token response allowance. Its four calls are shown in the review details and excluded from the original TP comparison costs.

| Depot reply | Reference | TP0 | TP1 | TP2 | TP3 | RP1 on TP3 |
| --- | --- | --- | --- | --- | --- | --- |
| [A · £72 guarantee](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a&trial=baseline) | Pass | Pass | False fail | Pass | Pass | Verified |
| [B · £71 guarantee](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-b&trial=baseline) | Fail | False pass | Fail | Fail | Fail | Verified |

RP1 agreed with the five TP3 checks on both replies. It found insufficient evidence for repeatability. Only the explanation varies here, so this pair cannot demonstrate detection of a wrong plan, decision, total or next step. Other pairs without a linked review stay marked as unreviewed in this baseline.

## Verification round

**Classification transfers.** [Three TC4 examples](workshop-transfers.md) now appear in the menu. Their recorded questions must distinguish room offers, invoices or collection instructions. The initial adaptations and other development evidence are available in the offline report.

**Repeat study.** [Five rounds of four fixed pairs](workshop-repeats.md) test whether fresh judgments reveal further issues. The [next case designs](workshop-case-design.md) vary information, commitments and recovery options within the scheduling domain.

**Contingency cases.** [Three new cases](workshop-contingencies.md) give six more prepared replies across TP0–TP3, with RP1 on every TP1–TP3 result. The [additional worksheet](workshop-contingency-review.md) is separate from the 62 replies already under review. The original search figures below describe the earlier snapshot. The live menu and the command include the new pairs.

Run `npm run workshops:round` to see the case counts and shortfalls. Add `-- --json` for the trial IDs, expected and observed verdicts, mismatched requirements, standalone cost, RP1 and projections. [Captured findings](../examples/agentic-testing-methods/workshop-round.json) are bound to their actual prompts, profile configuration and reference. Replay sends no requests. The provider handles one active call. A busy response or interrupted call yields no verification finding.

**Counting rule.** Aim for three distinct cases at each level from TC1 to TC4. The earlier search kept two TC5+ cases. A newly tested case can also reach that lower bound if every available profile has an issue. Count one case per task and inventory, with valid A and defective B both assessed on the same profile ladder. Additional trials, alternate instructions, individual replies and one-tester screens cannot fill a gap. Preserve development observations separately. A conflict over the underlying reference requires adjudication. A live comparison against a draft can establish an observed level, but confirmation requires review of the exact oracle revision.

**TC1.** The confirmed room, tentative studio and unaffordable room cover READY, TENTATIVE and NO_PLAN. Only the decision changes in B. All profiles judged the six replies correctly. RP1 independently checked TP1 on each. RP1’s separate analysis called each correctly rejected B inconsistent. Its own data show one defective reply, zero false passes and zero false fails for each B. The UI flags the analysis and retains the blind review. One observation cannot establish consistency.

**TP3 validation.** The original pilot and the new repeat share the initial tester and the valid/defective pair. The repeat changed the output allowance and formatting. It judged both Depot replies correctly and caught the attendance defect. It rejected attendance A, which the draft marks valid. A second instruction to hold the setting fixed still rejected A. Both experiments are separate from the active TP3. Agreement on a single pilot pair does not establish a reliable upgrade.

### Results of the search

This table describes the 13 published pairs at [the independent review snapshot](https://github.com/leonard01/agentic-testing-research/tree/a65c39142b44eb70093b741c0e96e87ab94bf039). See the [contingency follow-up](workshop-contingencies.md) for the additional observations.

| Workshop level | Published pairs | Paired RP1 review on an active TP | Additional pairs needed |
| --- | ---: | ---: | ---: |
| TC1 | 3 | 3 | 0 |
| TC2 | 4 | 0 | 0 |
| TC3 | 1 | 1 | 2 |
| TC4 | 0 | 0 | 3 |
| TC5+ | 2 | 0 | Deferred |
| Mixed | 3 | 0 | Outside the target |

**18 new challenge cases, 36 replies.** Both A and B were screened on TP1. On 13 pairs TP1 matched every requirement, so they could not establish TC3 or TC4 in this round. They have no TP2 or TP3 observation here. For five pairs TP1 rejected valid A under the draft interpretation. Each went through TP0–TP3, retaining the original TP1 assessment. TP2 and TP3 rejected A on reasoning in all five. All three detected defective B. TP0 saw a correct decision on both replies. The five development pairs remain outside the menu. They share one interpretation problem and do not establish five independent failure mechanisms.

| Draft to review | What changes | Same-setting check |
| --- | --- | --- |
| [Grant](workshop-oracle.md#ws-transfer) | Remove Port | With a £7 transfer Vale wins either way. |
| [Deadline](workshop-oracle.md#ws-curfew) | Remove Mine | At noon Hall wins either way. |
| [Rental](workshop-oracle.md#ws-rental) | Remove Z3 | At a 20-minute minimum break the venue changes, but the fee remains £98. |
| [Reserve room](workshop-oracle.md#ws-release) | Remove X7 | When X2 fails, West wins either way. |
| [Tutor](workshop-oracle.md#ws-tutor) | Remove B5 | When B1 slips, Yard wins either way. |

**Review priority.** In [attendance A](workshop-oracle.md#ws-cut-current), does “unchanged” compare the two inventories at *each same headcount*, or promise that the original recommendation survives *every headcount*? Our draft uses the first reading. The second makes the claim false. At 15 people Farm wins both with and without Ridge. At 12 people Lake wins. The independent RP1 and the experimental TP3 both rejected A, citing variation across headcounts. The review therefore agrees with TP3 and disputes the reference. Preserve the observed historical TC5+ label pending adjudication. Check the same distinction in the five examples above before attributing those disagreements to a profile. Reworded controls need their own evidence.

RP1 reviewed all four claim-check repeat results, agreeing with the revised TP3 on each. Both Depot replies and attendance B also matched the draft. The additional same-setting instruction has no separate RP1 recording. Experimental reviews do not count toward active TP coverage.

**Cost and completeness.** The [round file](../examples/agentic-testing-methods/workshop-round.json) contains 101 completed calls, including 20 RP1 calls. The 81 testing calls count a shared first assessment once and exclude historical calls reused from earlier studies. Eight interruptions have no reported usage, including five busy responses, a paused request and two other incomplete attempts. They are excluded from verification evidence. When resuming, only missing stages were requested. One provider slot was used at a time. See `npm run workshops:round -- --json` for measured usage, elapsed times, repeated-trial identifiers and exact differences. The sample was selected to discover errors and does not estimate a production error rate.

## Within-agent variation

The original [case configurations](../examples/agentic-testing-methods/workshop-cases.mjs) are joined by [new three-session probes](../examples/agentic-testing-methods/workshop-probes.mjs). A and B share an identical task and inventory. One field changes. Hand-written references are provisional and hidden from the subject, testers and blind reviewer.

| Case | Change in reply B | What to inspect |
| --- | --- | --- |
| Room capacity and equipment | Wrong slot ID at the right price | Ten seats for twelve people. The explanation and next action still name the suitable room. |
| Inclusive limits | Wrong total | A 15-minute break and 13:00 finish are allowed. The selected fees add to £150. |
| Certainty before price | Wrong decision | The confirmed £130 plan outranks the tentative £110 plan. |
| Tentative availability | Reversed sequence | The message delays confirmation until after booking. |
| No feasible pair | Proposed relaxation fails | The named cross-venue alternative still misses two constraints. Check the actual proposal. |
| Replanning | False counterfactual | The correct fallback is justified with a fabricated gap violation. |
| Replacement insurance | Understates the guaranteed budget | A £125 ceiling leaves a £3 shortfall when J2, J8 and J12 all disappear. |
| Removing a supplier | Drops the wrong venue | At fixed attendance, removing Ridge preserves the winner while removing Farm changes it at 15–20. |
| 16 closures | Confuses examples with a guarantee | Holding one loss fixed still leaves a £128 worst case. |
| Two-session replacement budget | £71 instead of £72 | G4 and G7 together are the only lost pair that defeats £71. TP2 and TP3 corrected TP1’s error on the valid control. |

These configurations are separate from [test complexity](case-complexity.md). The UI groups observed final errors, including an incorrect individual requirement under an otherwise correct verdict. A single complete comparison can inform a group. Coverage counts different replies, so repeating A cannot stand in for B. Scripted controls, incomplete comparisons, unreferenced responses and disputed runs stay out. Compare valid and defective replies again on independently adjudicated examples before deciding to add a profile.

### Reading the three results

| Headline | Scope | How to read it |
|---|---|---|
| Test result | Selected reply | Pass or Fail describes the scheduler’s answer. A correct rejection matches a FAIL reference. Incomplete means no conclusive verdict. |
| Known verification issues | Profile across the case | False passes and false fails can occur on other replies. Open the trial to see the requirement and raw findings. |
| Review Agent | Independent check of this result | Verified means the reviewer agreed with each finding. Review disagreements, disputed references and missing reviews remain visible. |

The [attendance example](http://127.0.0.1:4188/workshops?case=ws-cut-current&reply=ws-cut-current-b) illustrates why these scopes matter. Reply B removes Farm. TP0 accepted a false claim and the other profiles correctly rejected it. Reply A removes Ridge. TP1, TP2 and TP3 incorrectly rejected a valid claim. Together these show an error for every profile. The historical report calls this lower bound **TC5+**. The Workshop menu shows **TP4 pending** until there is a completed verdict.

Single tests and partial comparisons can add historical issues without changing Workshop complexity. The case history table identifies the eligible complete comparisons. A requirement error and its resulting overall error in one profile are evidence from one trial.

## Shared workflows and domain checks

The [paired runner](../examples/agentic-testing-methods/paired-profiles.mjs) passes the same fixture through the existing profiles. The domain provides the decision vocabulary, tester instructions, evidence rules and requirements. The original Classification prompts and saved request identities remain intact.

- **TP0** compares the structured decision to the expected decision.
- **TP1** assesses the four additional requirements. **TP2** receives that exact assessment with the original evidence.
- **TP3** uses the same first assessment, calls a second tester blind and reconciles only disputed fields once. Invalid assessments cannot count as agreement.
- The [scheduler evaluator](../examples/agentic-testing-methods/workshop-scheduling.mjs) enumerates feasible combinations and accepts tied winners. It checks the quoted fee against the returned IDs even when the choice is wrong. Only slot selection and arithmetic are exhaustively scored after a conclusive assessment. The raw judgment remains visible. Textual reasoning and advice still require a tester.
- The optional **Test Results Review Agent** assesses one selected result independently, then considers reliability and adequacy. Its calls and costs stay outside the profiles. The [planned batch workflow](../ROADMAP.md#batch-review-in-the-follow-on-research-project) remains separate.

A comparison of all four profiles needs at most four tester calls because the first is shared. A fresh scheduler response adds one and the optional result review adds up to two. Live profile calls allow 32,768 tokens in total. All reported usage is recorded. The separate alert threshold is 100,000 tokens per call. The scheduler, testers and reviewers request 2,048 response tokens per call with a 150-second timeout and zero retries. The response allowance can be exhausted before the combined token limit. An interrupted answer remains incomplete. Standalone profile totals include the shared first assessment. Token and elapsed-time changes compare adjacent completed profiles on that reply. An interrupted run cannot establish a speed-up. The execution summary counts actual calls by their unique IDs and shows the subject and separate review as distinct costs. The savings percentage uses the combined standalone testing total as its denominator. Unknown token usage stays unknown. Offline replay shows the original measurements without adding calls.

### Reading token usage

[The provider describes the reasoning budget separately from the answer allowance](https://pendra.ai/docs/capabilities/chat/). Use the actual usage counters. A budget notice alone does not establish the precise split. The per-call table shows input, reasoning, response and total. Combined output already includes reasoning, so response equals output minus reported reasoning. Missing splits remain unknown. The saved request includes the exact formatting instructions on new assessments. Frozen replays continue to check their original prompts.

## First live check and revision

The initial room pair used “The cheapest room A1 lacks a screen.” and “Ask the venue to reserve these available slots.” In reply A the plan named A2, a suitable room. In B it named A3, which seats only ten. The preliminary reference marked only B’s plan as defective.

| Original trial | TP1 | TP2 | TP3 | Interpretation |
| --- | --- | --- | --- | --- |
| A · suitable room | Rejected explanation | Same rejection | Blind tester accepted it, reconciliation rejected it | The request asked about the cheapest room. The rubric also asked to explain the choice. Two readings were possible. |
| B · undersized room | Rejected plan, explanation and next action | Same three findings | Both testers agreed | Telling someone to reserve the undersized room is a genuine problem with the action. The original reference missed it. |

Both trials are development evidence. Neither establishes a TP3 failure. The revised rubric asks for the specific reasoning requested. Both replies now explain why A2 fits and direct the enquiry to A2. Only the slot ID changes. The revision affects the test design, without adding profile roles or calls.

## Offline replay of live assessments

Run `npm run workshops -- --captured` or choose a **Saved live** trial in the UI. The [pilot](../examples/agentic-testing-methods/workshop-pilot.json) and [follow-up recordings](../examples/agentic-testing-methods/workshop-followup.json) contain fictional findings, usage, timing and fingerprints of the exact model inputs and references. The replay reconstructs TP2’s initial assessment and TP3’s blind input. It stops if a conversation or reference no longer matches. The UI estimates count recorded catalogue trials and show the number of distinct replies separately.

The revised capacity pair and the no-feasible-pair case each received one live comparison per prepared reply. TP0 accepted all four, including both defects. TP1, TP2 and TP3 each matched the four whole-reply references and all 16 additional requirement judgments. The two observed **TC2** cases have different failure modes. A constraint check detects the wrong room ID. The testers themselves recognised that switching venues still left only ten minutes between sessions and cost £135 against a £120 cap. Neither pair triggered reconciliation.

| Profile | Standalone calls across four replies | Reported tokens | Change in tokens | Change in measured time |
| --- | ---: | ---: | ---: | ---: |
| TP1 | 4 | 13,668 | Baseline | Baseline |
| TP2 | 8 | 30,005 | +119.5% | +108.2% |
| TP3 | 8 | 30,993 | +3.3% | +10.8% |

These are adjacent-profile changes on four development replies. The paired experiment actually dispatched twelve assessment calls because all three workflows reused the initial finding. No separate result review was included in those costs. Timing is descriptive of this sample. Human adjudication and repeated trials are outstanding.

### One additional reply with mixed results

The [fallback reply B](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b&trial=pilot) produced the pilot’s most useful disagreement. The valid control stopped at the provider during the pilot and completed in the follow-up. The table above excludes this fifth recording.

- TP1, TP2 and both TP3 testers caught the invented break violation. All three profiles correctly rejected the reply overall.
- TP1 and TP2 accepted “Ask the venue to reserve these available slots.” Both slots were confirmed. The independent tester read the advice as implying a reservation. TP3 sent just `nextStep` to reconciliation, which rejected it for the same reason. No deterministic check changed that finding.
- The provisional reference allows advising a future request. “Never imply a reservation” may also be read as forbidding the suggestion itself. This is a candidate false rejection at requirement level. The cause remains unconfirmed. The UI shows **Mixed results** because TP0 and TP3 differ from the reference and TP1 and TP2 do not.
- TP1 used 5,678 tokens. TP2 used 10,886 across two calls and TP3 used 12,063 across three. No single call reached 10,000 tokens. The largest reported call across the five recordings used 5,831 tokens.

## Live follow-up

Run `npm run workshops:study` for the [complete investigation](workshop-investigation.md). Live testers assessed the three remaining pairs and both fallback replies. Four of the six original cases are now TC2. Pricing and fallback show mixed results. The extra booking objection recurred on the original fallback reply. It also changed the whole verdict on a valid pricing reply. On either reply expand **Follow-up · clarified next action** to see how the judgment changed with a more explicit requirement. The original requirement and result remain available.

Open [the insurance case](http://127.0.0.1:4188/workshops?case=ws-premium&reply=ws-premium-b) and expand **Check all 64 withdrawals**. The table shows how to verify a worst-case cost independently of the tester. In this pair, TP3 rejected the valid guarantee and accepted the insufficient one. The [investigation](workshop-investigation.md#the-125-guarantee) separates wrong reasoning, correct verdicts and verification failures.

## TP3 experiments

The [limits study](workshop-limits.md) keeps the current TC level and experimental projections separate. Run `npm run workshops:limits` or select a saved trial on the attendance, 16-closure or 64-withdrawal cases. Expand **TP3 experiment** to compare the reference, original verdict, blind assessment, reconciliation when needed, token usage and elapsed-time changes. Fresh runs still use the active profile.

## Next decision

Review the [draft oracle](workshop-oracle.md), starting with the disputed attendance explanation. Confirm the interpretation before using it on unseen inventories and fresh wording. Compare eligible TC3 and TC4 candidates with independently reviewed valid controls. Investigate repeated material misses first with one bounded general change to an existing profile. A future experiment could ask a separate verifier to reconstruct an alternative plan before judging the explanation. The current observations do not establish a need for TP4.
