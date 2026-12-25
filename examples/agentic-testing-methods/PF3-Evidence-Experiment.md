# PF3 evidence challenge

[Ticket #30](https://github.com/leonard01/agentic-testing-research/issues/30) tests whether the same three-role profile can catch shared errors. The current PF3 remains available for ordinary UI runs. The evidence challenge is a separately identified research revision.

## Controls and reference

The refund case has one valid reply and two single-claim changes. One flawed reply denies certainty for the strap, while the other guarantees the radio. Both requirements are scored on every reply. A separate enumeration visits all 15,504 distinct selections and finds three compatible credits. The strap appears in all three and the radio in two. An integer reachability check validates typed propositions without using the reply's expected grade. This cheaper path needs structured assertions from the caller.

The development set also has matched replies for overlapping return exceptions and a missing link between a shipment scan and the replacement. The original customer-facing wording, record alternatives, and required behavior are fixed within each pair. These are visible development controls. Reserve new cases for independently adjudicated held-out confirmation.

The [sanitized discovery trace](pf3-evidence-discovery.json) retains the original prompts, findings, common PF1 parent, token usage and frozen revision. The replay uses zero provider calls. The live baseline used five distinct initial calls with an exact shared parent for PF2 and PF3 within each trial. Each trial falsely rejected the valid strap claim, and frozen PF3 never activated reconciliation on that field.

## One revision

The first tester stays frozen. The blind second tester must state what the reply claims, identify the evidence conclusion and provide concrete witnesses for variation. The same third role now handles disagreements, undecided judgments and missing or invalid evidence. A remaining unsupported judgment stays unresolved. The report compares the expanded trigger with an instruction-only route using the same blind evidence response.

The narrower deterministic option needs typed evidence and typed reply claims. It is cheaper to execute and less general than the model workflow. Maintaining its supported evidence formats and the claim-extraction boundary is part of its cost. The revised PF3 adds a certificate schema and validation to maintain, while keeping the existing role count. The shared delivery scorer is held fixed.

## Matched results on the original valid reply

| Workflow | False passes | False fails | Unresolved replies | Standalone calls | Reported tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frozen PF3 | 0 | 5 | 0 | 10 | 49,975 |
| Evidence prompt with the original trigger | 0 | 0 | 5 | 10 | 51,630 |
| Evidence prompt with expanded reconciliation | 0 | 0 | 5 | 15 | 84,320 |

The expanded trigger invoked reconciliation five times. The returned witnesses violated the credit constraints, and all five reconciliation responses hit the original 1,024-token output limit. The revised workflow spent 69% more reported tokens and 61% more stage time than frozen PF3 on the five reused-parent comparisons. It produced no observed corrections in this cohort, so tokens per correction are unavailable. The subsequent development controls give the new evidence roles a 2,048-token output allowance. The frozen roles stay at 1,024.

The offline typed check matched all ten written requirement judgments across seven development replies with zero model calls. It depends on having the claim already represented as typed data.

## Matched development controls

Frozen PF3 matched all four non-refund controls. The revised workflow correctly rejected the two flawed non-refund replies and left both valid replies unresolved. Both refund controls remained unresolved under both PF3 workflows. On the refund controls, baseline stages stopped at the output limit. The revised workflow either inherited that interruption at its first tester or reached a new output stop. On the valid exception and shipment-link replies it encountered an invalid witness or an unsupported claim reading.

Across the five original and six control attempts, frozen PF3 produced five false fails and left two replies unresolved. The revision produced no false passes or false fails and left nine replies unresolved. It activated reconciliation eight times and produced no observed correction. The baseline, retest and controls used 50 distinct completions and reported 223,854 tokens in total. This includes the shared PF1 calls once and excludes the separate results review and one output-budget recovery.

**Decision:** retain the current PF3 and close the Classification round. The evidence challenge leaves a known false fail unresolved on the refund example and introduces abstentions on valid controls. Keep the exact typed check for the settings it can validate. The next agent under test is a separate transfer experiment. Reconsider PF4 only if independent adjudication and an agreed held-out test provide new evidence. [Classification closeout](../../FINDINGS.md#classification-closeout)

## Separate results review and recovery

The blind batch reviewer conflicted with the exhaustive reference on the strap requirement in all three refund variants. It matched the other seven written judgments. The first evidence-review request stopped at local token admission. Grouping the identical observations preserved all five trial numbers and brought the estimate under the configured limit. The resumed evidence review reached the output cap before returning a complete analysis.

Repeating the exact truncated refund reconciliation with the larger output allowance also reached the output cap. The recovery retained its original PF1 and blind challenger findings and added zero independent trials. Neither output stop was scored as a verification failure. In total the development experiment reported 53 completions and 259,135 tokens across profiles, recovery and results review. One additional pre-dispatch attempt failed local admission. There were no automatic provider retries.

## Costs, retry and progression

The initial baseline had a 10,000-token cap. The retest, controls and batch review use a 20,000-token cap and a 90-second timeout, with up to one retry after an observed transport stop. Each attempt is saved separately. The three-role ceiling refers to the workflow, and the trace reports the additional transport attempts. Rate limits and timeouts are execution gaps. An unsupported or missing judgment is unresolved. A false pass or false fail requires an observable judgment against a reference.

The proposed PF4 threshold is three distinct, independently adjudicated upgraded-PF3 failures across at least two families, each recurring on the same requirement and in the same direction in at least two of five fresh trials. Replays, transport failures and scoring-only defects do not qualify. Code and evidence for this ticket leave PF4 implementation and held-out progression gated on agreed limits and independent adjudication.

Run `npm run pf3:evidence` to reproduce the reference and the original discovery. Pass private run directories after `--` to include the live trial, transport, correction, regression, elapsed time and token metrics. The live runner requires a trusted adapter with the declared limits, a new private destination and explicit live confirmation. It supports baseline, retest, controls and audit separately. Recovery repeats the exact truncated reconciliation with the larger output allowance and records zero additional independent trials.
