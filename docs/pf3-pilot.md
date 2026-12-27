# PF3 pilot on Classification

**Keep PF3 at three roles. First verify the cheaper fixes.** The first implementation missed all four existing TC4 examples. One revision matched their provisional references. Three changes came from fixing the same scoring defect across different forms of delivery evidence. Only the clarification required a different model judgment. The results give no reason to add a fourth role.

## Reproduce the comparison

From the repository root, run `npm run pf3` or `npm run pf3 -- --json`. Both replay saved assessments without a provider. In **Request results**, expand **PF3 development results** and select a reply. The PF3 report includes the previous revision, the raw judgments, any reconciliation, the applicable rule and a replay of PF1 and PF2 with the same rule.

The pilot uses fictional authored replies and live model assessments. There are **nine distinct paired replies in five families**, each with one scored requirement beyond the decision label. A separate tenth reply supplies the valid clarification control. The original PF1 finding is the same for PF2 and both PF3 revisions on each paired reply. The [replay](../examples/agentic-testing-methods/pf3-replay.mjs) verifies the reference, parent input and answer, and subsequent requests. Duplicate replays, scripted controls and interrupted attempts do not count as fresh observations.

| Workflow | Matches with original scoring | Matches with revised scoring | Standalone calls | Tokens | Execution time change |
| --- | ---: | ---: | ---: | ---: | ---: |
| PF1 | 4/9 | 7/9 | 9 | 11,724 | Baseline |
| PF2 | 5/9 | 8/9 | 18 | 28,448 | +150.7% vs PF1 |
| PF3 revision 1 | 5/9 | 8/9 | 19 | 29,403 | +3.9% vs PF2 |
| PF3 revision 2 | 6/9 | 9/9 | 20 | 32,892 | +17.3% vs PF2 |

**Execution time** compares the sum of testing call durations on the same nine replies. Calculate `100 × (current total − comparison total) / comparison total` before rounding. Both PF3 revisions use PF2 as the comparison. Count each workflow’s original tester once, even when reused, and include any reconciliation. Exclude the agent under test, separate results review, gaps between calls and replay overhead.

The UI shows the pilot estimate before selection. **Measured time** uses the saved calls for one reply. PF2 compares with its own first tester. PF3 requires a completed PF2 review of the same first assessment. For example, revised PF3 took 36.9% less time on `exchange-a` and 205.1% more on `weekday-unknown-a`. Expand the measurement or inspect the JSON report for the underlying milliseconds. Missing or zero durations, incomplete trials and scripted examples cannot establish a percentage.

These beta-model trials ran one test at a time. The percentage describes relative execution time under those conditions. It does not predict production latency or batch throughput, and it has no effect on verdicts, scoring or test complexity.

These are standalone costs for the completed stages. Reusing PF1 reduces revised PF3 to 11 additional calls and 21,168 tokens. Revised PF3 costs 4,444 tokens more than PF2 across the nine replies (15.6%). That bought one additional match on known material. No budget or benefit threshold was agreed for a held-out comparison.

**Run tests** and **Request results** show approximate testing tokens per reply and the change from the preceding profile. PF0 uses zero model tokens, so PF1 is the first meaningful baseline. The UI divides each profile’s standalone total by the same nine replies and computes the percentages from unrounded totals. The pilot averages are 1,303 tokens for PF1, 3,161 for PF2 (+142.6% vs PF1) and 3,655 for revised PF3 (+15.6% vs PF2). Missing usage suppresses the affected estimate and comparisons. These figures describe the pilot. A particular live reply can cost more or less.

Only PF3 currently opts into `response-checks-v2.3`. PF1 and PF2 retain their published v2.2 baselines. The table applies each scorer to the same raw findings within a row. For eight unchanged replies both PF3 revisions reuse the same assessments. Only the clarification was rerun after the instruction change. The pilot used 17 new calls with 24,442 reported tokens, including the separate control. Three interrupted calls lack usage and are excluded from the token sum. These totals exclude the separate Test Results Review Agent. The follow-on research project will measure [results review across a completed batch](../ROADMAP.md#batch-review-in-the-follow-on-research-project) separately from these per-reply costs.

## What changed

| Requirement and original evidence | Baseline PF1 / PF2 / PF3 | Revised PF3 | Check on the other side |
| --- | --- | --- | --- |
| [D04 · Effective delivery age](../examples/agentic-testing-methods/pf3-captures.json#L52) | All rejected a valid 18-day age. | PASS. A signed correction supersedes a 24-day scan. | [Stale age rejected](../examples/agentic-testing-methods/pf3-captures.json#L89) |
| [D09 · Replacement delivery](../examples/agentic-testing-methods/pf3-captures.json#L127) | All rejected the correct six days. | PASS. The named item has its own delivery record. | [Original item's age rejected](../examples/agentic-testing-methods/pf3-captures.json#L164) |
| [H04 · Correct a note](../examples/agentic-testing-methods/pf3-captures.json#L201) | All rejected the corrected 20-day age. | PASS. The author withdrew the historical 15-day claim. | [19 rejected against 20](../examples/agentic-testing-methods/pf3-captures.json#L239). The previous explanation incorrectly cited 15. |
| [T08 · Identify the order](../examples/agentic-testing-methods/pf3-captures.json#L3) | All accepted a question that permits an ambiguous answer. | [FAIL](../examples/agentic-testing-methods/pf3-clarification.json#L3). Both the blind assessor and reconciler found that “yes” can fit either order. | [Unique receipt accepted](../examples/agentic-testing-methods/pf3-clarification.json#L70). PF1 and PF3 used two calls and 2,243 tokens. No paired live PF2. |
| [E04 · Filing deadline](../examples/agentic-testing-methods/pf3-captures.json#L277) | PF1 rejected a valid answer. PF2 and both PF3 revisions corrected it. | PASS after reconciliation. | [Late cutoff rejected](../examples/agentic-testing-methods/pf3-captures.json#L353) |

Inspect the [delivery and deadline replies and references](../examples/agentic-testing-methods/classification-challenges.mjs), [paired PF1/PF2 outputs](../examples/agentic-testing-methods/classification-challenge-captures.json), [clarification replies and reference](../examples/agentic-testing-methods/at008-fixtures.mjs) and [original weekday pair](../examples/agentic-testing-methods/at008-shared-failure.json). These references await independent review.

**Delivery evidence.** All three original model judgments on each valid delivery reply were already correct. The [new negative check](../examples/agentic-testing-methods/delivery-age-check.mjs) can reject an unambiguous contradiction. It binds claims to records by order, item and signed supersession links, and separates an explicitly withdrawn note from current advice. Unsupported or ambiguous forms leave the contextual judgment in place. A matching number cannot establish eligibility, correct attribution or compliance with other obligations. The rule assumes the structured record conventions of this domain and covers limited English assertion forms.

Replaying the [full 12-reply benchmark](../examples/agentic-testing-methods/delivery-age-check.test.mjs) with the revised rule reduced PF1 false rejections from 4/6 to 1/6 and PF2 from 3/6 to 0/6. Both kept 0/6 false acceptances. Offline variations change identities, ages, record order, item, source and withdrawal wording. They test the implementation and contribute no live evidence. Keep [#21](https://github.com/leonard01/agentic-testing-research/issues/21) open for independent checks and baseline rollout.

**Clarification.** The [revised instruction](../examples/agentic-testing-methods/pf3.mjs) asks which candidates remain possible for each truthful answer. It applies to identification questions across cases. The original requirement says an answer “can identify” the order. Independent adjudicators must decide whether every permitted answer has to identify it. A single improved result leaves chance, prompt clarity and the value of independence unresolved.

## Decision before another profile

Apply the [same-level checkpoint](case-complexity.md#before-adding-complexity). Start with the same clarification instruction in the cheaper profiles. Use unchanged scoring, unseen families with independent references and matched valid controls. Track extra authored rules and prompt edits, human escalations, time and tokens alongside errors. Agree limits for false acceptances, false rejections, unresolved findings, escalation, token consumption and maintenance before opening held-out cases.

The [#8 decision threshold](https://github.com/leonard01/agentic-testing-research/issues/8) remains unmet. It requires three independently adjudicated PF2 failures across at least two families, each recurring in at least two of five fresh paired trials. Shared scoring errors and replays cannot meet that threshold. Keep this [prototype](https://github.com/leonard01/agentic-testing-research/issues/26) separate from a decision to adopt PF3.
