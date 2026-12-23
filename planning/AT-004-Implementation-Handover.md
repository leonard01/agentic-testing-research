# AT-004 — Implementation handover

Continue on `codex/at-004-scoring-blind-spots`. Check the branch against `main` and build on the existing replay and comparison UI. Commit and push the feature branch. Wait for explicit approval before merging.

The [AT-004 ticket](AT-004-Clarification-Scoring-Blind-Spot.md) sets the scope. The demo should explain a known blind spot as soon as the user sees the case. They should be able to understand it without reviewing each reply themselves.

Show two headline fields on every completed result. **Test verdict** is the profile's **Pass/Fail**. **Verdict assessment** shows whether it was a **False pass**, **False fail**, **Matches reviewed outcome**, or **Not established** for that exact reply. Follow the [AT-006 results contract](AT-006-Request-Results-Comparison.md#results-view) and use the report for the reasoning.

## Build

1. **Flag known cases.** Show **Known evaluator blind spot** beside each case with a reproduced gap, both in the picker and in results. Explain the issue and why the current profile misses it. For the Tuesday example, use wording like “Both orders arrived on Tuesday, so this question can’t identify the order. The current test checks whether the agent asked for clarification. It leaves the usefulness of the question unchecked.”
2. **Link to the evidence.** Add **Show saved example** beside the explanation. Open the specific saved reply and highlight the relevant wording and records. Show the actual decision verdict, any unchecked requirement, and the reviewed result as distinct outcomes. Put the illustrative false pass and false fail comparisons in the saved example details.
3. **Keep fresh results separate.** A fresh run may pass. Keep the flag on the case, show the actual verdict for the new reply, and explain that the case can expose the blind spot. Use the saved example to show the reproduced issue.
4. **Expand the replay and capture agent replies.** Add the matched Tuesday case and the case that combines clarification with a refund approval constraint. Capture fresh customer service agent replies with a new conversation per case. Keep expected outcomes and saved example replies out of the agent's input. Record observed mistakes separately from gaps already established by replay.

## Verify and hand back

Run the focused replay and UI tests plus the existing regression suite. Verify that the Tuesday saved reply leads with **Pass · False pass** against the full reply requirements. Verify that a flagged case opens the exact saved reply and that a fresh, unreviewed pass shows **Pass · Not established** while retaining its case flag. Report implementation test results separately from what the demo showed the decision-only profile could miss.

Keep the request generator deferred. New testing agents and independent reviewers belong to AT-005.
