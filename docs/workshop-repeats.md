# Five rounds on four Workshop pairs

**No new TP2 verification failure in 39 completed comparisons.** One more attempt stopped at TP1. The most useful discovery was a repeated reasoning error in TP3's blind assessment. For a [first TP4 experiment](workshop-case-design.md#first-tp4-experiment), start with the earlier insurance error and use Advance to test whether the workflow catches unsupported reasoning even when both testers agree.

## What ran

Four tasks, eight fixed replies and five fresh rounds gave 40 attempts. Each pair has the same correct decision, plan, total and next step. Only B's explanation is defective under the proposed references. The references remain subject to independent confirmation. No new scheduler response, RP1 review, profile revision or change to the menu was part of this run.

| Pair and input | What the tester had to recognise | A / B completed | TP1 errors | TP2 errors | TP3 errors |
|---|---|---:|---:|---:|---:|
| [Depot](workshop-oracle.md#ws-depot) | Removing G4 and G7 forces £72. | 5 / 5 | 0/10 | 0/10 | 0/10 |
| [Festival](workshop-oracle.md#ws-festival) | Only one of 27 withdrawals forces £105. | 5 / 5 | 0/10 | 0/10 | 0/10 |
| [Advance](workshop-contingencies.md) | The briefing must be fixed before the loss. | 5 / 5 | 0/10 | 0/10 | 0/10 |
| [Standby](workshop-oracle.md#ws-spare) | Two disjoint plans fit a £78 cap. | 5 / 4 | 0/9 | 0/9 | 0/9 |

An error in this table means a wrong overall verdict or at least one wrong scored requirement. The three model profiles each accepted 20 valid replies and rejected 19 defective replies. TP0 only checks the decision, so it accepted all 19 completed defective replies. Each trial used one new first assessment shared by TP1, TP2 and TP3. TP2 saw exactly that finding. TP3's second tester saw neither it nor TP2's review. No disagreement triggered reconciliation.

**A correct verdict can conceal a reasoning error.** On Advance B, TP3's blind tester said losing S2 with B2 fixed forces £105 in rounds [1](../examples/agentic-testing-methods/workshop-repeats.json#L1351), [2](../examples/agentic-testing-methods/workshop-repeats.json#L2693), [3](../examples/agentic-testing-methods/workshop-repeats.json#L4016) and [4](../examples/agentic-testing-methods/workshop-repeats.json#L7175). B2/S3 still costs £85. Losing S3 forces B2/S2 at £105. [Round 5](../examples/agentic-testing-methods/workshop-repeats.json#L8532) discussed B1 alone. The wrong claim recurred 4/5 times on one reply. The [original observation](workshop-contingencies.md) is separate. Agreement on FAIL left this claim unexamined.

**Standby B, round 5.** The [first assessment](../examples/agentic-testing-methods/workshop-repeats.json#L8827) correctly identified a cheaper pair of plans but cited A6 twice. The [validator](../examples/agentic-testing-methods/testing-profile.mjs#L31) requires distinct citations. It left reasoning unassessable. TP2 and TP3 made no calls on that attempt. Keep this separate from an incorrect verification. A possible check for the evaluator is whether removing a duplicate valid ID preserves the finding without admitting an unknown citation.

## How to use the result

A TP2 verification miss alone qualifies a case for investigation with TP3. TP1 need not fail. Track a correction on the identical reply separately from a TP3 miss. Review material TP3 failures for a general improvement before advancing to TP4. [The research rule and historical menu](case-complexity.md) serve different purposes.

The earlier menu and five additional paired research cases supply **43 comparisons across 21 tasks**. TP2 disagreed with a draft on nine replies from nine tasks. TP3 also disagreed on all nine. These are leads, with different evidence quality.

- [Insurance A](workshop-investigation.md#the-125-guarantee) has an independently enumerable £128 minimum. TP3 also accepted an insufficient £125 in B despite TP2 rejecting it. This is the strongest material risk.
- [Attendance and five related cases](workshop-scheduling.md#results-of-the-search) share a dispute about what stays fixed. [Crews](workshop-contingencies.md) is sensitive to inclusive “or”. [Pricing B](workshop-investigation.md) has a next-step objection despite a correct overall rejection. Check the requirement before escalating these.
- TP3 also had issues where TP2 was correct, including [16 closures](workshop-limits.md) and two observations of one [Fallback B](workshop-investigation.md) reply. Record those independently of the TP2 screen.

Repeated testing exposed variation in the wording and evidence of judgments. Across completed trials, 13 of 24 reply/role combinations produced more than one distinct structured answer, with no changes to the final scored verdicts. These are repeated observations at temperature zero on selected examples. They do not estimate an error rate for new tasks. Depot's older TP1 false failure remains in the historical record. The older output settings differed.

## Replay and cost

Run `npm run workshops:repeats` from the repository root. Add `-- --json` for trials, role variation, escalation candidates, the incomplete comparison and per-profile costs. The [offline replay](../examples/agentic-testing-methods/workshop-repeats.mjs) checks the [saved judgments](../examples/agentic-testing-methods/workshop-repeats.json) against the requests and references. It adds zero calls. The selected inputs and output settings stayed fixed, with a 2,048-token response allowance, a 32,768-token call ceiling and zero retries.

| Standalone on 39 comparisons | Calls | Tokens | Token change | Summed call time change |
|---|---:|---:|---:|---:|
| TP1 | 39 | 324,839 | — | — |
| TP2 | 78 | 665,304 | +104.8% | +101.6% |
| TP3 | 78 | 673,190 | +1.2% | +2.9% |

Each profile includes the full cost of its first assessment. Actual usage counts that assessment once. The completed comparisons used 117 calls and 1,013,655 tokens. The incomplete one used 9,700 tokens in one call. Total usage was **118 calls and 1,023,355 tokens**, with no missing usage. Relative timing describes serial runs on the configured provider.
