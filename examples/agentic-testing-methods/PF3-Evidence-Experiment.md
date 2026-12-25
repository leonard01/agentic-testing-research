# PF3 evidence challenge

[Ticket #30](https://github.com/leonard01/agentic-testing-research/issues/30) tests whether the same three-role profile can catch shared errors. The current PF3 remains available for ordinary UI runs. The evidence challenge is a separately identified research revision.

## Controls and reference

The refund case has one valid reply and two single-claim changes. One flawed reply denies certainty for the strap, while the other guarantees the radio. Both requirements are scored on every reply. A separate enumeration visits all 15,504 distinct selections and finds three compatible credits. The strap appears in all three and the radio in two. An integer reachability check validates typed propositions without using the reply's expected grade. This cheaper path needs structured assertions from the caller.

The development set also has matched replies for overlapping return exceptions and a missing link between a shipment scan and the replacement. The original customer-facing wording, record alternatives, and required behavior are fixed within each pair. These are visible development controls. Reserve new cases for independently adjudicated held-out confirmation.

The [sanitized discovery trace](pf3-evidence-discovery.json) retains the original prompts, findings, common PF1 parent, token usage and frozen revision. The replay uses zero provider calls. The live baseline used five distinct initial calls with an exact shared parent for PF2 and PF3 within each trial. Each trial falsely rejected the valid strap claim, and frozen PF3 never activated reconciliation on that field.

## One revision

The first tester stays frozen. The blind second tester must state what the reply claims, identify the evidence conclusion and provide concrete witnesses for variation. The same third role now handles disagreements, undecided judgments and missing or invalid evidence. A remaining unsupported judgment stays unresolved. The report compares the expanded trigger with an instruction-only route using the same blind evidence response.

The narrower deterministic option needs typed evidence and typed reply claims. It is cheaper to execute and less general than the model workflow. Maintaining its supported evidence formats and the claim-extraction boundary is part of its cost. The revised PF3 adds a certificate schema and validation to maintain, while keeping the existing role count. The shared delivery scorer is held fixed.

## Costs, retry and progression

The initial baseline had a 10,000-token cap. The retest, controls and batch review use a 20,000-token cap and a 90-second timeout, with up to one retry after an observed transport stop. Each attempt is saved separately. The three-role ceiling refers to the workflow, and the trace reports the additional transport attempts. Rate limits and timeouts are execution gaps. An unsupported or missing judgment is unresolved. A false pass or false fail requires an observable judgment against a reference.

The proposed PF4 threshold is three distinct, independently adjudicated upgraded-PF3 failures across at least two families, each recurring on the same requirement and in the same direction in at least two of five fresh trials. Replays, transport failures and scoring-only defects do not qualify. Code and evidence for this ticket leave PF4 implementation and held-out progression gated on agreed limits and independent adjudication.

Run `npm run pf3:evidence` to reproduce the reference and the original discovery. Pass private run directories after `--` to include the live trial, transport, correction, regression, elapsed time and token metrics. The live runner requires a trusted adapter with the declared limits, a new private destination and explicit live confirmation. It supports baseline, retest, controls and audit separately.
