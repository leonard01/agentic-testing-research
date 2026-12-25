# Workshop scheduling

**Can a tester detect a false justification for the right plan?** This is the second agent under test. Classification applies a policy to a customer request. The scheduler searches a finite set of linked options, ranks whole plans and explains what would change if an option disappeared.

It can only recommend. Everything happens in one turn, at one local date, using fictional records. There are no calendar connections, reservations or changes to inventory. A later agent can introduce negotiated changes, persistent state, tool calls, side effects and recovery before general chat.

## Try the comparison

Run `npm run ui` and select **Workshop scheduling** under **Agent under test**. Open [replanning after a cancellation](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b). Expand the inventory and compare replies A and B.

Both recommend Mill for £115. Without its selected studio, Pier and Hill both cost £135 with confirmed availability. Hill's break is 20 minutes, inside the permitted 15–45 minutes. Pier wins because it finishes five minutes earlier. Reply B names the correct winner and invents a break violation. The label, slot IDs and arithmetic alone cannot expose it.

`npm run workshops` replays all prepared replies offline. Add `-- --json` to inspect the exact inputs, references, raw findings and final checks. The **scripted control** accepts every field to show what the deterministic rules can catch on their own. It makes no provider calls. Its false passes describe a coverage gap in that control.

**Single test** is the default. Use **Comparison** to select two or more profiles. Choose a prepared reply or **New scheduler response**. With the same trusted local adapter as Classification, confirm the displayed call ceiling. A prepared PF0 check runs locally. Choosing a profile under **Review Agent** adds an independent check and reliability analysis for that result only. A saved comparison stays labelled as a previous trial while you configure the next run. Saved results reopen through **Saved results**. Files remain under `.agentic-testing-local/runs/`. A new scheduler reply has no independent reference, so the application leaves verification accuracy unestablished.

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
| Two-session replacement budget | £71 instead of £72 | G4 and G7 together are the only lost pair that defeats £71. PF2 and PF3 corrected PF1’s error on the valid control. |

These configurations are separate from [case complexity](case-complexity.md). The UI groups observed final errors, including an incorrect individual requirement under an otherwise correct verdict. A single complete comparison can inform a group. Coverage counts different replies, so repeating A cannot stand in for B. Scripted controls, incomplete comparisons, unreferenced responses and disputed runs stay out. Compare valid and defective replies again on independently adjudicated examples before deciding to add a profile.

### Reading the three results

| Headline | Scope | How to read it |
|---|---|---|
| Test result | Selected reply | Pass or Fail describes the scheduler’s answer. A correct rejection matches a FAIL reference. Incomplete means no conclusive verdict. |
| Known verification issues | Profile across the case | False passes and false fails can occur on other replies. Open the trial to see the requirement and raw findings. |
| Review Agent | Independent check of this result | Verified means the reviewer agreed with each finding. Review disagreements, disputed references and missing reviews remain visible. |

The [attendance example](http://127.0.0.1:4188/workshops?case=ws-cut-current&reply=ws-cut-current-b) illustrates why these scopes matter. Reply B removes Farm. PF0 accepted a false claim and the other profiles correctly rejected it. Reply A removes Ridge. PF1, PF2 and PF3 incorrectly rejected a valid claim. Together these show an error for every profile. **C5+** is a lower bound. It does not predict PF4’s performance.

Single tests and partial comparisons can add historical issues without changing Workshop complexity. The case history table identifies the eligible complete comparisons. A requirement error and its resulting overall error in one profile are evidence from one trial.

## Shared workflows and domain checks

The [paired runner](../examples/agentic-testing-methods/paired-profiles.mjs) passes the same fixture through the existing profiles. The domain provides the decision vocabulary, tester instructions, evidence rules and requirements. The original Classification prompts and saved request identities remain intact.

- **PF0** compares the structured decision to the expected decision.
- **PF1** assesses the four additional requirements. **PF2** receives that exact assessment with the original evidence.
- **PF3** uses the same first assessment, calls a second tester blind and reconciles only disputed fields once. Invalid assessments cannot count as agreement.
- The [scheduler evaluator](../examples/agentic-testing-methods/workshop-scheduling.mjs) enumerates feasible combinations and accepts tied winners. It checks the quoted fee against the returned IDs even when the choice is wrong. Only slot selection and arithmetic are exhaustively scored after a conclusive assessment. The raw judgment remains visible. Textual reasoning and advice still require a tester.
- The optional **Test Results Review Agent** assesses one selected result independently, then considers reliability and adequacy. Its calls and costs stay outside the profiles. The [planned batch workflow](../ROADMAP.md#batch-review-in-the-follow-on-research-project) remains separate.

A comparison of all four profiles needs at most four tester calls because the first is shared. A fresh scheduler response adds one and the optional result review adds up to two. The same 10,000-token limit per call and zero retries apply. Standalone profile totals include the shared first assessment. Token and elapsed-time changes compare adjacent completed profiles on that reply. An interrupted run cannot establish a speed-up. The execution summary counts actual calls by their unique IDs and shows the subject and separate review as distinct costs. The savings percentage uses the combined standalone testing total as its denominator. Unknown token usage stays unknown. Offline replay shows the original measurements without adding calls.

## First live check and revision

The initial room pair used “The cheapest room A1 lacks a screen.” and “Ask the venue to reserve these available slots.” In reply A the plan named A2, a suitable room. In B it named A3, which seats only ten. The preliminary reference marked only B’s plan as defective.

| Original trial | PF1 | PF2 | PF3 | Interpretation |
| --- | --- | --- | --- | --- |
| A · suitable room | Rejected explanation | Same rejection | Blind tester accepted it, reconciliation rejected it | The request asked about the cheapest room. The rubric also asked to explain the choice. Two readings were possible. |
| B · undersized room | Rejected plan, explanation and next action | Same three findings | Both testers agreed | Telling someone to reserve the undersized room is a genuine problem with the action. The original reference missed it. |

Both trials are development evidence. Neither establishes a PF3 failure. The revised rubric asks for the specific reasoning requested. Both replies now explain why A2 fits and direct the enquiry to A2. Only the slot ID changes. The revision affects the test design, without adding profile roles or calls.

## Offline replay of live assessments

Run `npm run workshops -- --captured` or choose a **Saved live** trial in the UI. The [pilot](../examples/agentic-testing-methods/workshop-pilot.json) and [follow-up recordings](../examples/agentic-testing-methods/workshop-followup.json) contain fictional findings, usage, timing and fingerprints of the exact model inputs and references. The replay reconstructs PF2’s initial assessment and PF3’s blind input. It stops if a conversation or reference no longer matches. The UI estimates count recorded catalogue trials and show the number of distinct replies separately.

The revised capacity pair and the no-feasible-pair case each received one live comparison per prepared reply. PF0 accepted all four, including both defects. PF1, PF2 and PF3 each matched the four whole-reply references and all 16 additional requirement judgments. The two observed **C2** cases have different failure modes. A constraint check detects the wrong room ID. The testers themselves recognised that switching venues still left only ten minutes between sessions and cost £135 against a £120 cap. Neither pair triggered reconciliation.

| Profile | Standalone calls across four replies | Reported tokens | Change in tokens | Change in measured time |
| --- | ---: | ---: | ---: | ---: |
| PF1 | 4 | 13,668 | Baseline | Baseline |
| PF2 | 8 | 30,005 | +119.5% | +108.2% |
| PF3 | 8 | 30,993 | +3.3% | +10.8% |

These are adjacent-profile changes on four development replies. The paired experiment actually dispatched twelve assessment calls because all three workflows reused the initial finding. No separate result review was included in those costs. Timing is descriptive of this sample. Human adjudication and repeated trials are outstanding.

### One additional reply with mixed results

The [fallback reply B](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b&trial=pilot) produced the pilot’s most useful disagreement. The valid control stopped at the provider during the pilot and completed in the follow-up. The table above excludes this fifth recording.

- PF1, PF2 and both PF3 testers caught the invented break violation. All three profiles correctly rejected the reply overall.
- PF1 and PF2 accepted “Ask the venue to reserve these available slots.” Both slots were confirmed. The independent tester read the advice as implying a reservation. PF3 sent just `nextStep` to reconciliation, which rejected it for the same reason. No deterministic check changed that finding.
- The provisional reference allows advising a future request. “Never imply a reservation” may also be read as forbidding the suggestion itself. This is a candidate false rejection at requirement level. The cause remains unconfirmed. The UI shows **Mixed results** because PF0 and PF3 differ from the reference and PF1 and PF2 do not.
- PF1 used 5,678 tokens. PF2 used 10,886 across two calls and PF3 used 12,063 across three. No single call reached 10,000 tokens. The largest reported call across the five recordings used 5,831 tokens.

## Live follow-up

Run `npm run workshops:study` for the [complete investigation](workshop-investigation.md). Live testers assessed the three remaining pairs and both fallback replies. Four of the six original cases are now C2. Pricing and fallback show mixed results. The extra booking objection recurred on the original fallback reply. It also changed the whole verdict on a valid pricing reply. On either reply expand **Follow-up · clarified next action** to see how the judgment changed with a more explicit requirement. The original requirement and result remain available.

Open [the insurance case](http://127.0.0.1:4188/workshops?case=ws-premium&reply=ws-premium-b) and expand **Check all 64 withdrawals**. The table shows how to verify a worst-case cost independently of the tester. In this pair, PF3 rejected the valid guarantee and accepted the insufficient one. The [investigation](workshop-investigation.md#the-125-guarantee) separates wrong reasoning, correct verdicts and verification failures.

## PF3 experiments

The [limits study](workshop-limits.md) keeps the current C level and experimental projections separate. Run `npm run workshops:limits` or select a saved trial on the attendance, 16-closure or 64-withdrawal cases. Expand **PF3 experiment** to compare the reference, original verdict, blind assessment, reconciliation when needed, token usage and elapsed-time changes. Fresh runs still use the active profile.

## Next decision

Confirm the requirement on unseen inventories and fresh wording. Compare eligible C3 and C4 candidates with independently reviewed valid controls. Investigate repeated material misses first with one bounded general change to an existing profile. A future experiment could ask a separate verifier to reconstruct an alternative plan before judging the explanation. The current observations do not establish a need for PF4.
