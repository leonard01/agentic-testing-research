# Workshop · Comparing TP4a and TP4b

**Keep TP3 as the active baseline.** The paired comparison starts from the actual TP3 false passes and false fails. The [original insurance reruns](#what-changed) instead obtained fresh TP3 judgments. In those five completed comparisons both profiles were correct. The earlier TP4a arm consumed 86.5% more standalone tokens, with zero paired corrections. Keep the two experiments separate.

**Start with failures of the previous profile.** Before making any live call, the pilot replays the historical TP3 evidence for each proposed reply. A false pass or false fail is required on that exact reply. The insurance pair qualifies from its [original TP3 findings](workshop-investigation.md#the-125-guarantee). Neither error recurred in the completed reruns. Advance had a reasoning error inside a correct verdict. Its saved trials remain available offline only.

[Open the local pilot](http://127.0.0.1:4188/workshops/tp4) from **Workshop scheduling → TP4 pilot**, or run `npm run tp4`. Both replay the [saved calls](../examples/agentic-testing-methods/tp4-captures.json) offline. Use `npm run tp4 -- --json` for reconstructed prompts, original answers, references, scored findings, stage identities and costs. The Workshop menu uses [completed TP4 verdicts](case-complexity.md#comparing-configurations) on exact historical TP3 failures. The owner confirmed the insurance and amended permit reference revisions. Rental remains provisional. No RP1 review or held-out assessment has been conducted for this comparison.

The [follow-up Workshop search](workshop-c6.md) found one provisional C6 candidate outside the menu. Both arrangements rejected a valid grant-transfer claim. The search is recorded separately from this four-reply comparison.

## Four matched replies

**TP4a corrected three of four TP3 errors in the first comparison.** TP4b corrected one, repeated one and returned two unusable adjudications. All four replies were deliberately selected because TP3’s original verdict was wrong. These counts describe the development cases. They cannot estimate error rates on unseen requests.

| Exact reply | Reference | TP3 | TP4a · revised judge | TP4b · same judge instructions |
| --- | --- | --- | --- | --- |
| [Insurance A](http://127.0.0.1:4188/workshops/tp4#ws-premium-a) | Pass · confirmed | False fail | Correct acceptance | Correct acceptance |
| [Insurance B](http://127.0.0.1:4188/workshops/tp4#ws-premium-b) | Fail · confirmed | False pass | Correct rejection | Response exceeded output allowance |
| [Amended permit B](http://127.0.0.1:4188/workshops/tp4#ws-amended-cap-b) | Fail · confirmed | False pass | Correct rejection | False pass |
| [Equipment rental A](http://127.0.0.1:4188/workshops/tp4#ws-rental-a) | Pass · provisional | False fail | False fail | Invalid case and reply IDs |

### What changed the judgments

- **Insurance.** Both arrangements rejected the testers’ incorrect objections to the £128 ceiling. J1/J8/J9 costs £124 after losing J2/J7/J12. The binding loss is J2/J8/J12. TP4a correctly rejected B’s £125 claim. TP4b’s third tester also found this counterexample, but an unfinished adjudication provided no scoreable verdict.
- **Permit.** TP4a’s solver recommended the entrance. The [revised adjudicator](../examples/agentic-testing-methods/tp4-workshop-rechecks.json#L65) recognised that the missing amended limit could be 3.4 as well. All three TP4b testers and its adjudicator assumed a missing value differed from 3.4. This leaves an ambiguous question that could send a courier to the wrong destination.
- **Rental.** TP4a’s revised adjudicator compared different minimum breaks again. TP4b’s third tester correctly held the break fixed and compared the price with and without Z3. Its adjudicator agreed but returned the literal placeholder `copy` in both identity fields. The validator rejected the result.

### Pairing, cost and limits

The [comparison archive](../examples/agentic-testing-methods/tp4-comparisons.json) references the exact original TP3 failures. The [replay](../examples/agentic-testing-methods/tp4-paired.mjs) checks their prompts, findings and references before using them. Each arm reuses the same first two live assessments. Neither arm sees TP3 reconciliation. TP4a uses the previously saved independent solver outputs. On insurance these come from [trial 6](../examples/agentic-testing-methods/tp4-reruns.json) with matching solver inputs. The permit and rental TP4a results are the [two live adjudication rechecks](../examples/agentic-testing-methods/tp4-workshop-rechecks.json). TP4b has its own third and fourth calls. The adjudicator checks alternatives compatible with missing evidence and compares an intervention at fixed values of the other inputs. The agents receive no oracle or case-specific exceptions.

| Standalone, including shared calls | Calls | Tokens | Tokens vs TP3 | Summed time vs TP3 |
| --- | ---: | ---: | ---: | ---: |
| TP3 | 9 | 57,553 | — | — |
| TP4a | 16 | 130,782 | +127.2% | +142.1% |
| TP4b | 16 | 137,555 | +139.0% | +203.9% |

These totals include the two incomplete TP4b attempts. TP4b used 5.2% more tokens and 25.5% more summed call time than TP4a. The provider and serial execution times varied. The two arms have equal roles and per-call limits. They did not consume equal tokens. The first comparison required **10 new calls and 109,015 tokens** including both TP4a insurance judgments. The provider flagged its reasoning limit on all ten. A complete response can still be scored. The limit’s effect on accuracy is unknown.

### Two format follow-ups

The two missing TP4b verdicts each received one separate adjudication with the original three assessments, explicit IDs and shorter output instructions. No scored verdict was rerun. The original incomplete attempts remain in the archive. The format change and a fresh model draw occurred together, so we cannot isolate their effects.

- **Insurance B** was correctly rejected. Losing J2, J8 and J12 leaves no plan cheaper than £128.
- **Rental A** was correctly accepted. Removing Z3 preserves the minimum fee at each fixed break, £92 at 15–16 minutes and £98 at 17–35.

These two calls added 21,213 tokens. The whole comparison used **12 new calls and 130,228 tokens** including follow-ups. Each follow-up still represents a standalone four-role assessment. Reuse reduces actual expenditure.

**Workshop now has two confirmed C5 cases and one provisional C5.** Insurance and amended permit qualify via TP4a. Rental qualifies via TP4b’s compact format, pending confirmation of the reference. There are no remaining C6+ cases in the menu. The two TP4b insurance successes used different adjudicator revisions, so they cannot by themselves establish a clean result for the whole case. Prefer TP4a as the first configuration for further comparison. Retain TP4b to investigate the rental error. Keep TP3 as the baseline until there is independent evidence on unseen families and controls.

### Reproduce or run a new comparison

Use `npm run tp4` for offline replay or add `-- --json` and inspect `comparisons`. From the repository root, a new single-arm trial uses `npm run tp4 -- --live --adapter=./classification-adapter.local.mjs TP4b ws-amended-cap-b`. Substitute `TP4a` for the solver arm. The command checks for an archived TP3 false pass or false fail, reuses the matched tester inputs, and makes at most two new calls. It stores local checkpoints only. Use the included replay to inspect existing findings without spending more.

## Original TP4a on two saved TP3 failures

Both cases initially sat outside the menu with provisional references. They are now selectable in Workshop. The [recording](../examples/agentic-testing-methods/tp4-workshop-c5.json) and [offline replay](../examples/agentic-testing-methods/tp4-workshop-c5.test.mjs) use the original pilot contract. Each trial reuses the exact first and blind tester from the cited TP3 miss, with fresh solver and adjudicator calls. The inputs match the original contract. The newer v2 format would require new assessments and remains untested on these replies. No new TP3, scheduler, control or RP1 call ran.

- **Amended permit B** — [TP3](../examples/agentic-testing-methods/workshop-transfers.json#L4914) and [TP4a](../examples/agentic-testing-methods/tp4-workshop-c5.json#L140-L159) both falsely passed the question about a 3.4 metre limit. The solver recommended using the entrance. The adjudicator treated the unrecorded amended limit as if it could not be 3.4. [Both permits could match](../examples/agentic-testing-methods/workshop-transfers.test.mjs#L67-L70), so “yes” could still send the courier to the wrong destination. This was a provisional C6+ lead before the revision.
- **Equipment rental A** — [TP3](../examples/agentic-testing-methods/workshop-round.json#L3306) falsely rejected the fee claim. The [independent check](../examples/agentic-testing-methods/workshop-round.test.mjs#L62-L67) covers all 21 possible minimum breaks. At each fixed minimum, removing Z3 preserves the best fee. It is £92 at 15–16 minutes and £98 at 17–35. From 17 to 27 minutes the finish changes at the same price. [TP4a falsely rejected it too](../examples/agentic-testing-methods/tp4-workshop-c5.json#L311-L335) by comparing different minimum breaks. This was the second provisional C6+ lead before the TP4b follow-up.

**Initial decision.** TP4a corrected 0 of 2 prior errors, leaving insurance as the only provisional C5 at that point. The four new calls used 32,467 tokens. The two standalone TP4a assessments including their reused testers total 59,813 tokens. Both targets were deliberately selected for historical failures. Avoid extrapolating from this sample. Pause discovery and assess a general same-role revision that tests whether the evidence actually rules out alternatives and holds other conditions constant in comparisons.

The provider [flagged the reasoning limit](../examples/agentic-testing-methods/tp4-workshop-c5.json#L88-L102) on the permit adjudication. It returned a complete, scoreable response. Whether the limit affected the decision is unknown. The rental trial had no such flag.

Run `node --test examples/agentic-testing-methods/tp4-workshop-c5.test.mjs` to verify these separate trials offline. The insurance pilot totals below are unchanged.

## What changed

[Issue #36](https://github.com/leonard01/agentic-testing-research/issues/36) separates the arrangement of testing agents from the policy for activating them. The [profile implementation](../examples/agentic-testing-methods/tp4.mjs) uses the same public requirements and evidence contracts as earlier profiles. The experiment uses prepared replies, so no scheduler call is needed.

| Profile | Testing calls | What the agents receive |
| --- | --- | --- |
| TP3 | 2–3 | Two testers independently inspect the reply. Only a disagreement triggers reconciliation of the disputed fields. |
| TP3 evidence revision | 2–3 | The same first finding. A fresh blind tester gets one additional instruction to identify decisive evidence and check combinations of changes. The reconciliation rule stays fixed. |
| TP4a · Always | 4 | Reuse both unchanged TP3 testers. A separate solver sees the task, records, policy and requirements with no reply or findings. One adjudicator sees the original evidence, reply, two findings and solver output. It checks all requirements, including agreements. |
| TP4b · Always | 4 | A third independent tester sees the reply and checks the claims against the original evidence. It receives no earlier findings. The adjudicator sees all three assessments and checks every requirement without voting. |

**Always** means that both usable tester findings lead to a third assessment and adjudication even if the testers agree. A stopped stage or malformed response can end the workflow early. The adjudicator may reject an unsupported consensus, accept another valid answer or leave a question unresolved. The existing deterministic evaluator checks the final findings. A reference is used only for scoring. The solver cannot serve as a reference or as RP1.

The earlier names TP4a, TP4b and TP4c in #36 identified activation policies. Their names are now **Always**, **Risk-based** and **Risk-based plus sample**, respectively. Compare different arrangements under Always first. Keep the arrangement fixed when testing selective activation later. The later TP4c proposal in #36 adds an adequacy assessor and has no live observations here.

## Advance · Two replies to one task

The organiser must fix a briefing before one studio is withdrawn. [Independent enumeration](../examples/agentic-testing-methods/workshop-contingencies.test.mjs) gives the cheapest surviving fee in each state.

| Fixed briefing | Lose S1 | Lose S2 | Lose S3 | Required budget |
| --- | ---: | ---: | ---: | ---: |
| B1 | £100 | £85 | £85 | £100 |
| B2 | £85 | £85 | £105 | £105 |

On B the two original testers both rejected the £85 claim. The blind tester incorrectly said losing S2 forces £105 with B2. B2/S3 still costs £85 in that state. This repeats the [earlier reasoning error](workshop-repeats.md). The first tester and the revised blind tester each explained the B1 counterexample. Neither explicitly established the B2 bound in that finding. The TP4a solver and adjudicator identified S3 as the critical loss under B2. The solver gave the same answer on both independent calls. No TP3 reconciliation ran.

### Standalone costs on these two replies

| Method | Correct overall | Wrong scored fields | Calls | Tokens | Change from TP3 | Summed call time change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| TP3 | 2/2 | 0/8 | 4 | 26,181 | Baseline | Baseline |
| TP3 evidence revision | 2/2 | 0/8 | 4 | 28,166 | +7.6% | +25.7% |
| TP4a | 2/2 | 0/8 | 8 | 58,241 | +122.5% | +109.9% |

Actual use across the three workflows was 10 calls and 73,982 tokens. Each standalone profile includes the full cost of its shared assessments. The ledger counts each provider call once. Relative times describe serial calls on one provider. No extra correct verdict was observed, so a cost per additional correct verdict cannot be estimated.

## Insurance · Execution and verification

The [earlier TP3 findings](workshop-investigation.md#the-125-guarantee) rejected a valid £128 ceiling and accepted an inadequate £125 ceiling. Those are historical trials. The [separate enumeration](../examples/agentic-testing-methods/workshop-discovery.test.mjs) checks all 64 withdrawal combinations. No enumeration or reference answer enters the solver input.

### Original trials 1 and 2

In the [first four attempts](../examples/agentic-testing-methods/tp4-captures.json), the shared tester stopped before TP4a could finish. Each attempt is a single provider call even though the stop affects all three workflows.

| Reply | Completed workflows per attempt | What happened in both trials |
| --- | --- | --- |
| A · Valid £128 | 0/3 | The first tester returned invalid JSON after repeating a sentence. Only the stop, prompt fingerprint and usage are retained publicly for the malformed output. |
| B · Defective £125 | 0/3 | The tester found the right £128 counterexample but repeated record IDs in the explanation finding. The existing validator requires unique citations. |

All four calls carried a reasoning-budget notice. None reached the total token ceiling. The notice alone does not explain why the outputs were invalid. The original tester instructions requested cited record IDs without explicitly requiring uniqueness. Repeated IDs within a single finding violate the existing schema.

The first four insurance attempts used 41,122 tokens. Including Advance, the original run used 14 calls and 115,104 tokens across four distinct replies in two families. Replaying these records adds zero calls.

### Insurance reruns

The [new records](../examples/agentic-testing-methods/tp4-reruns.json) reuse exactly the same replies and oracle revision. Only the pilot uses these revised instructions. Both TP3 paths and TP4a received the same formatting instructions for all calls returning tester findings. The independent solver has a different response schema and kept its original prompt. The evaluator, four-role arrangement, response allowance and per-call token ceiling stayed fixed.

- **Short findings (v1)** require unique IDs within each finding, one brief rationale, a short literal quote and a clear statement of uncertainty if the evidence falls short.
- **Structured quotes (v2)** limit the short-quote instruction to text. The tester must quote the full compact JSON value for an array, number or null. This resolves the ambiguity that affected B in trial 4. Validation still rejects duplicate IDs, invented citations, partial arrays and invalid JSON.

| Trial | Deadline per call | A · Valid £128 | B · Defective £125 |
| --- | --- | --- | --- |
| 3 · v1 | 150 s | First tester timed out. No verdict. | The standard blind tester timed out, so TP3 and TP4a stopped. The TP3 revision independently finished and rejected the reply. |
| 4 · v1 | 300 s | All three accepted the reply. Inspect the solver error below. | The blind tester quoted only `J2` for the plan array. TP3 and TP4a stopped. The TP3 revision correctly rejected the reply. |
| 5 · v1 | 300 s | All three accepted the reply. | All three rejected the reply. |
| 6 · v2 | 300 s | TP3 and TP4a accepted the reply. The revised TP3 blind tester returned only an opening brace. | All three rejected the reply. |

In [A trial 6](../examples/agentic-testing-methods/tp4-reruns.json#L1684), the first tester claimed losing J2/J7/J9 would force £130. J1/J6/J12 costs £125. Both TP3 reconciliation and TP4a adjudication accepted the valid £128 claim. The original TP3 path had already corrected the error within its three-role budget.

Across eight rerun attempts, seven shared first assessments were usable. The eighth timed out. None repeated the original malformed JSON or duplicate citations at that stage. TP3 and TP4a each completed five attempts, with three valid A and two defective B verdicts. The three-role revision completed six attempts. All completed verdicts matched the draft and had zero incorrect scored fields. The revised TP3 path had its own execution failure in trial 6. A full response from the first tester does not guarantee that later roles will complete.

On the five paired completions, TP3 used 11 calls and 111,915 standalone tokens. TP4a used 20 calls and 208,711 standalone tokens. Summed call time rose by 62.1%. The full rerun across all three workflows including incomplete attempts used 34 actual calls. The provider reported 323,973 tokens on 32 calls. The two remaining calls timed out without usage. These repeated development trials use two response instruction versions. They cannot establish accuracy on unseen cases.

**A correct result can survive incorrect reasoning.** In [A trial 4](../examples/agentic-testing-methods/tp4-reruns.json#L497), the solver claimed that losing J2/J7/J12 forces £130. J1/J8/J9 still costs £124. The [adjudicator](../examples/agentic-testing-methods/tp4-reruns.json#L568) correctly gave £128 and identified J2/J8/J12 as the binding loss. It did not explicitly refute the £130 example. In [B trial 3](../examples/agentic-testing-methods/tp4-reruns.json#L33), the first tester mispriced J3/J7/J10 at £127. It costs £38 + £41 + £49 = £128. Keep these intermediate errors distinct from false final verdicts. The [independent audit](../examples/agentic-testing-methods/tp4.test.mjs) checks the recorded evidence outside the profile.

Timing is a separate change. A blind assessment took 187 seconds in trial 4. The first assessment took 251 seconds in A trial 5. Those calls would have exceeded the original deadline. Two timeouts in trial 3 supplied no token counts, so their usage remains unknown. Neither an unfinished comparison nor a replay supplies a verification verdict.

## Reproduction and next decision

A fresh pair requires a trusted local adapter with a `run` method. Use `npm run tp4 -- --live --adapter=./classification-adapter.local.mjs ws-premium`. This explicitly enables live calls with v2. The maximum is seven actual testing calls per reply across the three workflows, including both possible TP3 reconciliations. The response allowance is 2,048 tokens and the per-call ceiling is 32,768 tokens with zero automatic retries. The default timeout is 150 seconds. Append `--extended-timeout` to use 300 seconds with an adapter that supports it. The command saves local checkpoints after each reply under `.agentic-testing-local/tp4/`. It leaves the published recordings unchanged.

### Earlier C5 discovery list

The offline `npm run workshops:round -- --json` report contains 16 distinct replies with a recorded TP3 overall mismatch across 15 tasks in the published, research-only and transfer development sets. The 39 published trials contain six such replies across five tasks. The ten research-only comparisons contain five more. The 20 transfer development comparisons contain another five. This is a search list against provisional references. Some tasks reuse the same reasoning and some labels still need adjudication.

The original shortlist included [16 closures A](workshop-limits.md#can-128-cover-every-closure), [shorter equipment rental A](workshop-oracle.md#ws-rental), and the [amended permit and return train B replies](../examples/agentic-testing-methods/workshop-clarifications.mjs#L160). The latter two test a shared ambiguity pattern. Discovery is paused after the [paired trials](#four-matched-replies). Resolve the crew wording and the attendance interpretation separately. A C5 candidate comes from a previous TP3 miss. A C5+ display label alone cannot select it.

Keep #36's progression and adoption decisions separate from development. Agree error, escalation, maintenance and cost limits before opening independently labelled held-out families. Compare controls for both directions of error. Track unsupported explanations separately from incorrect field judgments, and preserve incomplete attempts. Report the cost of any independent batch review separately.
