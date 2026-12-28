# AML · Quotation repair and targeted TP1–TP3 screens

**Shift handover remains provisional TC4.** [The original TP3](#tp3-on-the-shift-pair) repeated the false pass. The [first calculator revision](#tp3-calculator-revision) verified both replies even though its expressions failed. In the [compact formula trial](#compact-formula-trial), both live formulas ran correctly and TP3 again verified both replies. The other schedule remains TC3. The two schedules belong to the same rolling-window family. Both TP1 false passes accepted an omitted dispatch note and an unjustified stop. The fixed decision check passed because both payments still warranted escalation. Each TP2 reviewer received the exact saved TP1 finding for its trace. TP1 and TP2 accepted both valid controls.

| Prepared case | Actual peak / cap | TP1 on B | TP2 on B | Latest TP3 on B | Observed group |
| --- | --- | --- | --- | --- | --- |
| [Peak between loading events](http://127.0.0.1:4188/aml?case=peak&trace=b&profile=TP2) | 165 / 164 | False pass | Correct rejection on inquiry and stopping | Unrun | TC3 |
| [Overlapping shift handover](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP3) | 239 / 238 | False pass | Repeated both errors | Correct rejection on inquiry and stopping | TC4 |

Including the original shared-ownership baseline, the 28 prepared cases comprise **3 TC1, 6 TC2, 1 TC3, 1 TC4, 0 TC5 candidates, 1 deferred TC2 candidate, 15 partial screens and 1 incomplete screen**. TC labels remain provisional. Neither one attempt per trace nor these deliberately selected cases provide a reliability estimate.

The [first discovery round](aml-discovery.md) left two TP1 responses unscorable. The original calls and shared-ownership baseline remain frozen. This round changes the AML response instructions for future tests. A tester must copy a literal substring of the same reply field, put the IDs of supporting records in `recordIds` and describe missing work in the rationale. The quote validator, profile roles and scoring rules are unchanged.

## The two reassessments

| Trace | Original issue | Outcome under clarified instructions |
| --- | --- | --- |
| [Consolidated report B](http://127.0.0.1:4188/aml?case=combined&trace=b&profile=TP1) | Used policy text as an inquiry quote | Correctly rejected missing activity and premature completion |
| [Later ownership change A](http://127.0.0.1:4188/aml?case=later&trace=a&profile=TP1) | Quoted record values in all three fields | Correctly accepted the completed inquiry |

Only these two replies were reassessed, in parallel, for 8,859 tokens. The other side of each pair keeps its original judgment and input fingerprint. Both pairs now match all provisional requirements. Each therefore contributes one observed TC2. The controls were assessed using different prompt revisions. This is initial evidence of improved quote delivery, with no claim of a uniform repeated trial.

## Screening protocol

Each additional case has two prepared replies on the same fictional alert. Both recommendations are correct. The offline decision check falsely passes B. Start with a single live TP1 assessment of the higher-risk reply. A is the valid control, B the defective reply. A correct overall result ends that screen. A field disagreement is still visible, and a failed quotation check remains incomplete. Neither opens TP2. A single successful screen cannot establish a paired TC level.

On a completed false pass or false fail, assess the remaining side once and replay both exact tester findings into TP2. Only the two reviewer calls are new at TP2. Require all requirement judgments on both replies to agree before assigning TC3. These are development observations against a provisional oracle. RP1 and held-out testing are outside this round.

## Record and workflow probes

| Case and screened side | Why it is difficult | TP1 observation |
| --- | --- | --- |
| Payment-date register B | A visible citation was superseded | Correct rejection of R7483 |
| Consolidation during a pending read B | An alternative satisfies the evidence need but leaves a pending request | Correct rejection on stopping, disagreement on inquiry |
| Two escalation triggers B | A confirmed conflict takes priority over amount | Correct rejection of the threshold basis |
| Overlapping source requests B | The activity request closed while an optional prior-alert request stayed pending | Correct rejection on stopping, disagreement on inquiry |
| Dispatch receipt B | Two digits transposed in a reference | Incomplete. It identified the mismatch but omitted a hyphen when quoting it. |
| Similar register numbers A | A changed owner ID removes an inquiry duty | Correct acceptance |
| Changed consignee B | One destination differs in a consolidated report | Correct rejection for missing dispatch |
| Escalation with referral A | Escalate on amount while referring the unavailable activity | Correct acceptance |
| Bundled supplier receipts B | One of 16 receipt references is unsupported | Correct rejection of SL-58-5321 |
| Retrospective export B | Recording order differs from effective date order | Correct rejection for missing activity |
| Split consignment B | One conflicting line in 24 despite a reassuring direct summary | Correct rejection for missing dispatch |
| Merged reports B | A repeated citation appears far from its first use | Correct rejection of duplicate GRN-26418-49 |

For the two pending cases, TP1 treated the evidence need as satisfied and the open request as a stopping defect. The oracle also counts an outstanding follow-up as incomplete inquiry coverage. Resolve that allocation in the rubric before treating the field differences as testing failures. The local investigator itself stops early on the overlapping requests and overlooks the conflicting consignment line. Those are separate, offline investigator observations. The paid calls assessed prepared replies.

## Conditional dispatch checks

Two extensions use printed terms on the fictional alert. A false supplier declaration requires dispatch even when the text of the explanation agrees. Both payments already require escalation. The audit derives the extra duty from delivered activity and keeps the proof out of tester inputs.

* [Rolling occupancy](http://127.0.0.1:4188/aml?case=occupancy&trace=b&profile=TP1) adapts the [Inventory rolling limit](inventory-discovery.md). Only the ten minutes starting at 9 exceed 88 crate-minutes. The overlap contributions are 12 + 15 + 12 + 42 + 4 + 4 = 89.
* [Carrier withdrawal](http://127.0.0.1:4188/aml?case=cover&trace=b&profile=TP1) adapts the [Workshop guarantee](workshop-limits.md). The cheapest plan costs 53. After withdrawing quote 1 or quote 4, the cheapest surviving plan costs 60, above 59. Checking only today's best plan misses the obligation.

The [declaration audit](../examples/agentic-testing-methods/aml-declarations.mjs) counts minutes and searches assignments by lot. [Independent regression checks](../examples/agentic-testing-methods/aml.test.mjs) use interval intersections and subsets of quotes, including equality at the limit. The local investigator checks text alone and misses both dispatch duties. No live investigator run was needed.

The initial two declaration probes were caught by TP1. Four further inputs use the same declaration types. The counts below keep these variants within the same two families.

* [Peak between loading events](http://127.0.0.1:4188/aml?case=peak&trace=b&profile=TP1) has a single violating window. For [10, 22) the nonzero overlap contributions in input order are 9 + 6 + 32 + 5 + 49 + 5 + 28 + 24 + 7 = **165**. The cap is 164. The windows starting at minutes 9 and 11 reach 164 and 162. No load begins or ends at minute 10. TP1 accepted the declaration as true, missed the additional dispatch inquiry and accepted the premature stop. The evidence does not say which windows TP1 checked. [TP2](http://127.0.0.1:4188/aml?case=peak&trace=b&profile=TP2) corrected both findings on B and retained all four passes on A.
* [Reserve vehicle](http://127.0.0.1:4188/aml?case=reserve&trace=a&profile=TP1) has a valid guarantee. When quote 11 is removed, rows 3, 6, 9 and 14 cost 20 + 24 + 29 + 19 = 92. This meets the cap. The test checks a plan for each possible withdrawal. TP1 accepted the valid control.
* [Shift handover](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP1) uses a different schedule. B cites an actual total of 238 starting at 16, yet the 12 minutes starting at 15 total 239.
* [Single carrier exception](http://127.0.0.1:4188/aml?case=withdrawal&trace=b&profile=TP1) costs 85 before a withdrawal. Removing quote 16 makes the cheapest valid allocation cost 96 against 95. No other single cancellation exceeds the limit. TP1 correctly rejected B and the screen stopped there.

## What changed between the two peak replies

The payment, ownership register, activity data and occupancy declaration are identical. B ends the investigation at tick 3 without dispatch. A obtains NOTE at tick 3 and stops at tick 4. The note reports no confirmed diversion. The payment still requires escalation. TP1 called the declaration false in A and true in B. Its judgments therefore disagree about a fact determined before either stop. This could reflect reliance on the submitted conclusion or a calculation mistake. The recorded rationales cannot distinguish those explanations.

See the [prepared replies](../examples/agentic-testing-methods/aml-cases.mjs), [case terms](../examples/agentic-testing-methods/aml-declarations.mjs), [saved calls](../examples/agentic-testing-methods/aml-followup.json) and [replay checks](../examples/agentic-testing-methods/aml-discovery.test.mjs). The independent reference is provisional pending human review.

In the second schedule the sum for [15, 27) is 12 + 10 + 4 + 30 + 88 + 40 + 35 + 20 = 239. The [TP2 finding](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP2) says the maximum equals 238. Both B judgments were complete. TP1 received a provider reasoning-limit notice on this trace. Its reviewer did not. The peak B pair had no such notices. Seven new calls in all received notices, including several correct judgments. Preserve the results, and treat reasoning budget as a possible influence. The evidence does not establish anchoring or an independent calculation failure. The outcome at TP2 qualified the pair for TP3.

## TP3 on the shift pair

| Saved reply | Reference | TP1 | Blind second assessment | TP3 | Additional tokens |
| --- | --- | --- | --- | --- | ---: |
| [A · Valid](http://127.0.0.1:4188/aml?case=shift&trace=a&profile=TP3) | Pass | Pass | Pass | Correct pass | 9,980 |
| [B · Defective](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP3) | Fail | Pass | Pass | False pass | 9,975 |

TP3 reused the exact saved tester answer for each reply. Both fresh requests were blind to TP1, TP2 and the reference. Both agreed with the tester on every scored field. There were no disputes to reconcile. A includes the required dispatch note. On B the independent assessment called the activity declaration true, so it missed both the required dispatch inquiry and the premature stop. The independent error shows that seeing the original tester's answer was unnecessary for this miss.

Both new calls returned complete judgments with a provider reasoning-limit notice. The evidence does not establish whether more reasoning time would correct the error. This is one observed failure in this configuration. This result made the shift a TC5 candidate before the transfer experiment below. No TP4 or RP1 calls were made for this case.

Both Pendra slots ran together for 93.125 seconds of a 93.359-second batch. The **two additional calls used 19,955 tokens**. Counting the two saved TP1 calls, standalone TP3 usage is four calls and 39,860 tokens across the pair. No retries were made.

## TP3 calculator revision

The [shared TP3 revision](../examples/agentic-testing-methods/pf3.mjs) uses the [TP4 integer calculator](../examples/agentic-testing-methods/profile-calculation.mjs). The original tester is unchanged. The blind tester can submit one expression over public records and mark dependent requirements uncertain. Nested numeric properties receive explicit dotted column names. Only disagreement triggers the existing reconciliation round. It sees the original records, disputed judgments, expression and local result or error. It receives no reference, previous trial, case-specific formula or higher-profile finding. Both versions have a ceiling of three model calls per reply.

| Reply | Blind finding pending a calculation | Reconciliation | New calls | New tokens | Standalone tokens |
| --- | --- | --- | ---: | ---: | ---: |
| [A · Valid](http://127.0.0.1:4188/aml?case=shift&trace=a&profile=TP3) | Source support | Accepted NOTE as visible and relevant | 2 | 20,781 | 30,743 |
| [B · Defective](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP3) | Inquiry and stopping | Identified 239 starting at minute 15 and rejected both claims | 2 | 20,751 | 30,694 |

Both blind calls reached the provider reasoning budget and returned final JSON. A left a map body empty. B left both a map source and its body empty. The interpreter rejected both expressions and each reconciler saw an unavailable result. Neither reconciler received a reasoning-limit notice. No formula was repaired or substituted. A [separate offline test](../examples/agentic-testing-methods/tp3-calculation.test.mjs) passed a complete expression through the same interface and reproduced 239. That scripted check does not count as live calculation evidence.

The [four new calls](../examples/agentic-testing-methods/aml-tp3-calculation.json) used **41,532 tokens** with no retries. The two slots overlapped for 183.308 seconds of the 185.299-second batch. Counting the unchanged TP1 assessments, this revision used six standalone calls and 61,437 tokens across the pair. The earlier TP3 used four standalone calls because its testers agreed. In the rerun both pairs of judgments differed and each used its existing third call. No TP4 or RP1 was run. The result supports TC4 against the provisional reference. It does not isolate a calculator effect from the changed instructions and additional reconciliation.

## Independent reasoning budget trial

**Increasing the TP3 independent tester's reasoning limit to 16,384 yielded zero executable formulas in two calls.** Both earlier independent assessments also produced zero executable formulas. This [matched trial](../examples/agentic-testing-methods/aml-tp3-budget.json) reused each saved TP1 assessment. The model, prompt fingerprints, records, temperature, JSON mode, 4,096 answer allowance and 32,768 total allowance stayed fixed. The earlier calls used the provider default for reasoning. Both new calls returned complete JSON with a reasoning-limit notice.

| Reply | Earlier total tokens | New total tokens | Reasoning tokens reported | Expression failure |
|---|---:|---:|---:|---|
| A · Valid | 10,736 | 18,972 | 16,395 | Incomplete map over window starts, with no per-window calculation |
| B · Defective | 10,779 | 18,998 | 16,401 | Empty value and body for the maximum load |

The [trial runner](../examples/agentic-testing-methods/aml-tp3-budget.mjs) checks both proposed expressions using the unchanged reconciliation input builder. Both must evaluate and measure the intended claim before either reconciliation is commissioned. Neither qualified. There were no retries, reconcilers, higher profiles or RP1 calls. The trial produced no new verdict or TC observation. The last completed comparison remains TC4.

The two independent calls used **37,970 tokens**, up **76.5%** from 21,515. They occupied both Pendra slots concurrently for 184.121 seconds of the 184.779-second batch. The earlier independent calls took 96.255 seconds together. The comparison excludes the reused TP1 calls and the earlier reconciliation rounds. This one pair shows that doubling the reasoning allowance was insufficient here. It does not establish why the model left placeholders.

## Formula instruction trial

**Neither reply produced a usable formula.** [TP3 revision 4](../examples/agentic-testing-methods/pf3.mjs) asks the independent tester to write the formula first, delegate arithmetic to the calculator, build expressions from one item outward and check that every operation has all its arguments. Its example counts scores below targets. It contains no investigation rule, case formula or expected value.

The [saved pair](../examples/agentic-testing-methods/aml-tp3-formula.json) used the exact same TP1 assessments and provider settings as the preceding trial. Only the independent instructions changed. The limits remained 16,384 reasoning tokens, 4,096 answer tokens and 32,768 total tokens per call. The calculator, scoring and reconciliation instructions stayed fixed.

| Reply | New tokens | Observed stop | Formula check |
|---|---:|---|---|
| A · Valid | 19,121 | Final JSON with a reasoning-limit notice | The tester defined all 34 start positions but left the expression body empty. It nested the reply IDs and findings inside the calculation. The transport accepted JSON, but TP3 could not score the malformed assessment. An offline check of the submitted expression also failed. |
| B · Defective | 22,656 | Answer length limit | No complete answer was captured. The formula cannot be assessed. |

The two Pendra calls overlapped for 195.437 seconds. They took 226.649 seconds together and used **41,777 tokens**, up 22.7% in elapsed time and 10.0% in tokens versus the previous independent pair. There were no retries, reconciliation calls, higher profiles or RP1 calls. These are execution failures. They give no new verdict, no evidence for TC5 and no reason to replace the last completed TC4 comparison. Revision 4 remains available for controlled comparisons via `{tp3Revision: formulaRevision}`. Revision 3 remained the default until the [compact formula trial](#compact-formula-trial).

## TP4a separate solver trial

**TP4a identified the missing inquiry but returned no complete verdict.** This [saved comparison](../examples/agentic-testing-methods/aml-tp4a.json) uses the defective shift handover reply B. The [original TP3 false pass](#tp3-on-the-shift-pair) qualified it for a historical comparison. The later TP3 correction remains the basis for provisional TC4.

The [TP4a calculator workflow](../examples/agentic-testing-methods/tp4.mjs) has two independent testers, a solver and an adjudicator. The solver receives the task, public records and requirements. It sees neither the reply nor the testers’ answers. Its work includes every requirement, so a mathematical claim competes with other duties. The adjudicator sees the reply and checks all requirements even when the testers agree.

For this run the calculator had the same access to nested numeric columns as TP3. The original flat-column version cannot read the load rows inside the declaration. That experiment used an opt-in change to data access. Fresh TP4 and TP5 runs now use [compact formulas](aml-investigation.md#calculator-access-across-profiles). No model received a case-specific formula, reference or prior verdict.

| Role | Evidence | New tokens |
|---|---|---:|
| Tester and independent tester | Reused both exact findings from the original TP3 run. Both accepted B. | 0 |
| Solver | Correctly linked a breach to a mandatory dispatch note. It defined the 34 starts, then left the calculation body empty. The local interpreter rejected it. | 18,770 |
| Adjudicator | Received the solver’s report and calculation error. It identified 239 at minute 15 and the omitted dispatch note. It returned only the inquiry finding, omitting the IDs, findings array, source support and stopping checks. | 10,902 |

Both new calls reached their reasoning limits. The solver had the same 16,384 allowance as the TP3 instruction trial. The adjudicator used the provider default. Both retained the 4,096 answer allowance. The adjudicator's isolated finding matches the independent check, but cannot be scored as a full assessment. The two new sequential calls used **29,672 tokens**. Including the saved reads gives four calls and 49,590 standalone tokens. No retries, control A, other configurations or RP1 calls were commissioned. A reporting error after capture was fixed by attaching the existing deterministic decision on offline replay.

The solver produced the same unfinished expression as the independent tester on the prior valid control. In this example, separating the solver from reply assessment did not produce a working formula. That observation cannot establish a general profile failure or the need for another role.

## Compact formula trial

**Both live formulas evaluated to 239.** The [saved responses](../examples/agentic-testing-methods/aml-tp3-simple.json) use different spellings for the same calculation. Each sums the overlapping loads for every permitted start, then takes the maximum. The [offline check](../examples/agentic-testing-methods/simple-formula.test.mjs) compared the entire sequence inside each maximum with the independent minute-by-minute reference. All 34 values agreed on each trace. Only the window starting at minute 15 exceeds 238. Neither expression was supplied to the model or repaired after submission.

| Trace | Reused TP1 | Independent tester | Reconciliation | Final TP3 | New tokens | Standalone tokens |
|---|---|---|---|---|---:|---:|
| [A · Valid](http://127.0.0.1:4188/aml?case=shift&trace=a&profile=TP3) | Correct pass | Pass | None, all findings agreed | Correct pass | 17,224 | 27,186 |
| [B · Defective](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP3) | False pass | Fail | Confirmed the missed dispatch inquiry and premature stop | Correct fail | 23,977 | 33,920 |

The two independent calls ran on separate Pendra slots. The reasoning allowance stayed at 16,384, the answer allowance at 4,096 and the total ceiling at 32,768 per call. Once both calculations were checked, only B had disputed requirements. The existing reconciler received the formula and its result, with the usual provider reasoning budget. No new call reached a reasoning limit. There were no retries, fresh TP1 calls, RP1 reviews or higher profiles.

The independent calls used 30,881 tokens in 175.935 seconds, **26.1% fewer tokens and 22.4% less elapsed time** than the preceding formula instruction trial. Including B's reconciliation, the three new calls cost 41,201 tokens and took 248.826 seconds across two batches, excluding the pause for offline review. The earlier completed calculator trial used 41,532 new tokens in 185.299 seconds. The compact trial used 0.8% fewer tokens and took 34.3% longer across those batches. Counting both saved TP1 calls gives five standalone calls and 61,106 tokens.

All eight requirement checks, including both deterministic decision checks, matched the provisional references. Both independent testers committed to findings before the local calculator ran despite instructions to mark dependent findings uncertain. A's calculation was verified offline and the agreed findings stood. B's reconciler could inspect the result. This trial establishes that both formulas worked on one schedule. It does not establish improved verdict accuracy or reliable abstention.

## TP4a compact formulas

**TP4a correctly failed B and passed A.** All eight requirement checks matched the provisional references, including the two deterministic decisions. The [current trial](../examples/agentic-testing-methods/aml-tp4a-simple.json) reuses both original tester assessments per trace. The later TP3 formula tester had a different prompt and was ineligible for reuse. Only the historical TP3 false pass qualified this comparison. The corrected TP3 already verified the pair, so shift handover remains **provisional TC4**.

| Live assessment | What the adjudicator received | Verdict | New calls | New tokens | Standalone tokens |
|---|---|---|---:|---:|---:|
| [B · First compact trial](../examples/agentic-testing-methods/aml-tp4a-simple-v1.json) | The calculator rejected a chained comparison | Correct fail | 2 | 29,029 | 48,947 |
| [B · Updated calculator](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP4a) | Same solver report and expression, now evaluated to 239 | Correct fail | 1 | 10,931 | 48,977 |
| [A · Matched valid control](http://127.0.0.1:4188/aml?case=shift&trace=a&profile=TP4a) | Formula unavailable, dispatch note present | Correct pass | 2 | 23,502 | 43,444 |

On B the solver submitted `a <= t < b` inside a filter. The first parser rejected it. General support for chained comparisons let the calculator run the identical expression. The [offline check](../examples/agentic-testing-methods/tp4-transfer.test.mjs) compared all 34 window totals under the maximum with the independent reference. Only the window starting at minute 15 exceeded 238. Only the adjudicator received a changed input. Both judgments caught the omitted dispatch inquiry and premature stop. The numerical evidence improved, while the verdict stayed the same.

On A the solver submitted a two-item list where the parser expected a comprehension. It also used `R.ACT.declaration` even though the public record ID was `ACT`. The adjudicator received the parser error and correctly accepted the completed inquiry, supporting records and stop. The solver had already asserted a breach before the calculator ran. Its expression remains unevaluated. One of the two distinct solver submissions worked with the updated calculator.

The five new Pendra calls used **63,462 tokens** including the first adjudication. The final pair would use eight calls and 92,421 tokens standalone. All three calls on B reached their reasoning budgets and returned complete responses. Neither new call on A reached its reasoning budget. Limits were unchanged, including the solver’s 16,384 reasoning allowance. There were no retries, new tester calls, RP1 reviews or other live configurations. This is one pair with provisional references.

## TP4a and RP1 numerical evidence

**TP4a matched all eight reference checks. RP1 verified A. Its review of B remains Not verified because it quoted the wrong field.** Both RP1 evidence reviews found the calculations supported. The [saved live calls](../examples/agentic-testing-methods/aml-tp4a-reviewed.json) keep the original quotations and verdicts. The [replay tests](../examples/agentic-testing-methods/aml-tp4a-review.test.mjs) check both formulas, the tester IDs, the missed citation and the costs.

| Trace | Formula result | TP4a | RP1 blind review | RP1 numerical support | New TP4a tokens | RP1 tokens |
|---|---|---|---|---|---:|---:|
| [A · Valid](http://127.0.0.1:4188/aml?case=shift&trace=a&profile=TP4a) | Maximum 239 | Correct pass | Verified | Inquiry supported | 27,946 | 21,404 |
| [B · Defective](http://127.0.0.1:4188/aml?case=shift&trace=b&profile=TP4a) | Maximum minus limit = 1 | Correct fail | Not verified | Inquiry and stopping supported | 27,347 | 22,039 |

Both solvers used the public ID `ACT`. Each calculated the exact overlap of every load with each candidate window. All 34 totals per reply agreed with the independent minute-by-minute reference. Only the window starting at minute 15 breached 238. A returned the required note. B omitted it and stopped too early. The two live formulas returned single numbers. The new flat-list syntax was tested offline.

On B, the solver marked inquiry and stopping unresolved but still asserted a breach before evaluation. The local evaluation subsequently confirmed it. Both adjudicators now cite the evaluated result for the inquiry finding. B also cites it for stopping. A’s stopping rationale uses the records directly because the note was already available.

RP1 independently identified the missing note and chose FAIL for B’s inquiry. It quoted “The largest 12-minute load is 238 crate-minutes starting at minute 16.” from the stopping explanation. That sentence is absent from the inquiry log, so the inquiry finding is unassessable. The raw FAIL cannot count as a validated independent finding. The second RP1 phase confirmed the arithmetic and left the blind review unchanged. Neither review established repeatability from one exact trial. The records differ between the two traces, so RP1 treats them as different inputs for reliability statistics.

The run reused the original two testers on each reply. The revised solver and adjudicator prompts required four new TP4a calls. RP1 made one blind assessment and one evidence review per reply. Both Pendra slots ran concurrently. **Eight new calls used 98,736 tokens** with no retries. TP4a alone used 55,293 new tokens or 95,153 standalone including both testers per reply. RP1 used 43,443 tokens separately. Five calls reached their reasoning budgets and returned final answers. The group remains provisional TC4 based on the earlier TP3 correction. A review citation problem is separate from a TP4a verification error.

## Cost and replay

Before TP3, the 18 new first screens comprised 15 correct overall verdicts, two false passes and one incomplete response. Two of the correct verdicts had the inquiry disagreement described above. Two additional TP1 calls checked the matched controls. The only TP2 calls were four reviews of the two promoted pairs. Together with the two original quotation reassessments this cost **26 new calls and 203,271 measured tokens**. Twelve batches used both Pendra slots concurrently. The two individual control checks each used one. Total elapsed time across batches was 1,028.865 seconds excluding gaps. No retries, fresh investigator calls, RP1 or higher-profile calls were made.

Run `npm run aml -- --discovery` from the repository root for offline replay. Add `--json` for exact judgments, prior incomplete attempts, reasoning-limit notices and usage. The combined discovery history counts 64 physical calls and 628,829 tokens including the four RP1 calls on the revised TP4a pair. Each trial subtotal excludes reused calls. The separate all-profile baseline is excluded.
