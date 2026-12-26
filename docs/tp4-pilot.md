# TP4a · Independent solver pilot

**Keep TP3 as the active profile.** On the Advance pair, all three workflows accepted the valid £100 guarantee and rejected the defective £85 guarantee. TP4a supplied a correct explanation of a loss that TP3’s blind tester misidentified. This matched pair alone gives no evidence of a reduction in wrong verdicts. The insurance trials are reported separately below.

[Open the local pilot](http://127.0.0.1:4188/workshops/tp4) from **Workshop scheduling → TP4 pilot**, or run `npm run tp4`. Both replay the [saved calls](../examples/agentic-testing-methods/tp4-captures.json) offline. Use `npm run tp4 -- --json` for reconstructed prompts, original answers, references, scored findings, stage identities and costs. The original menu and its complexity levels exclude these trials. All references remain provisional. No RP1 review or held-out assessment has been conducted for this pilot.

## What changed

[Issue #36](https://github.com/leonard01/agentic-testing-research/issues/36) separates the arrangement of testing agents from the policy for activating them. The [profile implementation](../examples/agentic-testing-methods/tp4.mjs) uses the same public requirements and evidence contracts as earlier profiles. The experiment uses prepared replies, so no scheduler call is needed.

| Profile | Testing calls | What the agents receive |
| --- | --- | --- |
| TP3 | 2–3 | Two testers independently inspect the reply. Only a disagreement triggers reconciliation of the disputed fields. |
| TP3 evidence revision | 2–3 | The same first finding. A fresh blind tester gets one additional instruction to identify decisive evidence and check combinations of changes. The reconciliation rule stays fixed. |
| TP4a · Always | 4 | Reuse both unchanged TP3 testers. A separate solver sees the task, records, policy and requirements with no reply or findings. One adjudicator sees the original evidence, reply, two findings and solver output. It checks all requirements, including agreements. |
| TP4b · Proposed | 4 | Replace the solver with a third independent tester who can see the reply. Keep the adjudication criteria and the first two assessments fixed. No live observations yet. |

**Always** means that both usable tester findings lead to a third assessment and adjudication even if the testers agree. A stopped stage or malformed response can end the workflow early. The adjudicator may reject an unsupported consensus, accept another valid answer or leave a question unresolved. The existing deterministic evaluator checks the final findings. A reference is used only for scoring. The solver cannot serve as a reference or as RP1.

The earlier names TP4a, TP4b and TP4c in #36 identified activation policies. Their names are now **Always**, **Risk-based** and **Risk-based plus sample**, respectively. Compare different arrangements under Always first. Keep the arrangement fixed when testing selective activation later. No third arrangement has been specified.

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

Both replies ran twice under the current settings. All four attempts stopped at the shared first tester. **TP4a has no insurance verdict.** Each attempt is a single provider call even though the stop affects all three workflows.

| Reply | Completed workflows per attempt | What happened in both trials |
| --- | --- | --- |
| A · Valid £128 | 0/3 | The first tester returned invalid JSON after repeating a sentence. Only the stop, prompt fingerprint and usage are retained publicly for the malformed output. |
| B · Defective £125 | 0/3 | The tester found the right £128 counterexample but repeated record IDs in the explanation finding. The existing validator requires unique citations. |

All four calls carried a reasoning-budget notice. None reached the total token ceiling. The notice alone does not explain why the outputs were invalid. Investigate response formatting and duplicate citations in the common tester before another architecture comparison. Test any general change against malformed and unknown citations as well as valid controls. Leave the original judgments and validation rules intact for this experiment.

The insurance attempts used 41,122 tokens. The full development run used 14 calls and 115,104 tokens across four distinct replies in two families. Only the two Advance replies yielded completed comparisons. Replaying these records adds zero calls.

## Reproduction and next decision

A fresh pair requires a trusted local adapter with a `run` method. Use `npm run tp4 -- --live --adapter=./classification-adapter.local.mjs ws-advance` or substitute `ws-premium`. This explicitly enables live calls. The maximum is seven actual testing calls per reply across the three workflows, including both possible TP3 reconciliations. The response allowance is 2,048 tokens and the per-call ceiling is 32,768 tokens with a 150-second timeout and zero automatic retries. The command saves local checkpoints after each reply under `.agentic-testing-local/tp4/`. It leaves the published recordings unchanged.

Keep #36's progression and adoption decisions separate from development. Agree error, escalation, maintenance and cost limits before opening independently labelled held-out families. Compare controls for both directions of error. Track unsupported explanations separately from incorrect field judgments, and preserve incomplete attempts. Report the cost of any independent batch review separately.
