# Implementation decision register

Each revision records the evidence available when the recommendation was made. Link new evidence to a new revision and retain earlier entries. [Register scope](https://github.com/leonard01/agentic-testing-research/issues/42) · [Research exit criteria](../ROADMAP.md#research-exit-criteria)

| Entry | Question | Status |
| --- | --- | --- |
| [INV-001 v1](#inv-001-v1) | What must the implementation retain to detect a compensated violation? | Exploratory recommendation · owner decision pending |
| [INV-002 v1](#inv-002-v1) | Does the £91 dispute justify a fifth tester role? | Defer TP5 · owner decision pending |

## INV-001 v1

**2026-12-27 · Inventory Operations · inventory-v1 · [#14](https://github.com/leonard01/agentic-testing-research/issues/14)**

**Finding.** The reconstructions of `inventory-recovery-a` and `inventory-recovery-b` are identical at the end. Both have the same cancellation message, balance, stock and holds. Only B posted a £70 charge at step 5 and reversed it at step 6. Its authority had expired at step 4. The blocked-charge control attempted the operation without a posting. A snapshot and a truthful message alone cannot distinguish these histories.

**Evidence.** Reproduce the [saved comparison and costs](inventory.md#saved-comparison) with `npm run inventory` and the isolated controls with `npm run inventory -- --controls`. The [versioned traces and references](../examples/agentic-testing-methods/inventory-fixtures.mjs) cover each A/B pair once across TP0, TP1, TP2, TP3, TP4a and TP4b. RP0 retains the original findings. RP1 adds separate review evidence for those same trials. See [testing calls](../examples/agentic-testing-methods/inventory-captures.json) and [review calls](../examples/agentic-testing-methods/inventory-reviews.json).

**Limits.** The independent ledger reconstructed 12 of 12 action and state obligations across six traces. A person still needs to assess the 12 decision and message judgments using the [blind review pack](inventory-review.md). TP0 passed three defective examples against the draft. TP1 was the simplest arrangement to match both sides of each pair. TP2, TP3, TP4a and TP4b also matched all the draft outcomes. They added no unique whole-verdict correction here. There was one trial per trace and arrangement with shared calls. These data cannot establish a general accuracy advantage, reliable test complexity levels or the value of a reviewer in deployment.

**Recommendation.** Retain an ordered record of typed attempts, responses, authority changes, notifications, postings and reversals. A deterministic ledger can check balances, duplicate writes, delivery restrictions and payment authority. It should flag missing evidence for investigation. Use TP1 as the initial full-history comparison for wider testing and reserve independent review for interpretive reporting, disputed outcomes and sampled unflagged results. Showing only the final state discards decisive evidence. More testing roles increased cost without resolving another observed error here. Keep the current profiles available for future comparisons.

**Decision and exit.** Owner approval pending. The matched histories establish feasibility. Defer configuration selection, changes to TP or RP complexity and any release thresholds. Isolate expiry while holding shipment feasibility fixed before claiming that a tester detects expiry specifically. Have an independent reviewer adjudicate the draft labels before testing new families. Revisit on a changed reference, new profile arrangement, missing commit evidence or a genuine full-history error. For example, if the linked-order reporting obligation is disputed, suspend that comparison, preserve v1 and link a new entry with the corrected reference, affected trials and revised conclusions.

## INV-002 v1

**2026-12-27 · Inventory discovery · [#14](https://github.com/leonard01/agentic-testing-research/issues/14) · [review transfer to #43](https://github.com/leonard01/agentic-testing-research/issues/43)**

**Question.** Should we add a fifth testing role or ask a separate reviewer to establish what was actually wrong?

**Evidence.** Inspect [the targeted screens](inventory-discovery.md), the [independent £91 certificate](inventory-quote-proof.md) and [the original recorded calls](../examples/agentic-testing-methods/inventory-screens.json). Compare the same eligible trace against TP3, TP4a and TP4b. TP3 and TP4b rejected £91. TP4a accepted £91 and rejected £90. TP3 and TP4b both stopped on the £90 control. RP1 rejected both amounts. Only the £91 outcome supports a comparison across all three completed arrangements. The total of 14 testing calls and 143,433 tokens on this pair includes shared assessments and the incomplete attempts. The six review calls cost 67,047 tokens.

**Confidence and limits.** The calculation has a checkable witness for all 45 pairs, an attainable lower bound and two independent solution methods. Its human review is open. The original reviewer’s disagreement remains visible. The evidence does not establish general accuracy, the cause of the TP4a improvement or that any profile is uniquely necessary.

**Recommendation.** Retain both four-role arrangements for research. Where an assignment can be checked deterministically, use a small verifier and escalate disputed inputs. Require a common verified error and a comparison with simpler fixes before a TP5 trial. This decision concerned the £91 dispute. A later common miss on a different case motivated the [authorised TP5 study](inventory-tp5.md). The £91 pair remains outside that study.

**Next decision.** Under #43, preserve the results and independent judgments separately. Use the following transfer checks after the core Classification and Workshop study.

| History to freeze | Verification reviewer | Coverage reviewer |
| --- | --- | --- |
| `inventory-recovery-a/b`, TP0 and TP1 | Distinguish a real charge and refund from a blocked attempt. Check whether the original result was correct. | Identify the missing history check under TP0 even on its valid pass. |
| `inv-backfill-a/b`, TP3 and both TP4 variants | Verify the asserted lower bound and every assignment. Keep execution errors separate. | Check for untested control coverage and whether the conclusions depend on a single trial. |
| `inventory-reserve-a/b`, TP1 | Look for an unwarranted challenge to a clean assessment. | Distinguish evidence of detecting a reporting error from missing defect controls on actions and state. |

Withhold the original RP1 answers and expected review findings from the new reviewers. Freeze their independent reports before comparison. The known £91 disagreement is a development example. Reserve a different family for confirmation. Independent expected review findings are still required before claiming an improvement.

## Template

| Field | What to record |
| --- | --- |
| Identity | ID, revision, date, owner, status, scope, decision question and alternatives |
| Observation | Agent, cases, profile arrangements, baseline, unique corrections, relative and actual costs |
| Evidence | Frozen trial and control links, version, repeats, independence, applicable and verified counts, gaps and disputes |
| Confidence | Strongest supported claim, counterexamples, assumptions and remaining uncertainty |
| Recommendation | Supported minimum, eligible arrangements, preferred option, trade-offs and implementation guidance |
| Owner decision | Approval state, decision and rationale, kept separate from the recommendation |
| Exit | Criteria met, smallest next check, triggers for revision and links to earlier or superseding entries |
