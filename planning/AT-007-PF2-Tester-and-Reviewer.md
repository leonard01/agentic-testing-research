# AT-007 — PF2 tester and reviewer

**Status** Workflow implemented. The live research comparison still needs [reproducible current PF1 failures](AT-006-Request-Results-Comparison.md#establish-current-pf1-limits-before-pf2).

The PF2 reviewer is part of a testing profile. The planned [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) examines completed results from *all* applicable profiles, including PF2. It can identify a shared miss or a correct rejection for the wrong reason without changing either judgment. The [next experiment](../ROADMAP.md#first-milestone) uses these distinctions to validate that agent.

Configure run includes cases awaiting live evidence. Under the [case complexity rules](../docs/case-complexity.md), Level 3 requires PF2 to be the minimum reliable profile. For a live correction, require two distinct paired trials correcting the same PF1 requirement error on the same reply without introducing another error. Also establish PF0's limitations and PF2's reliability across the controls. A fresh run can differ from the saved evidence.

## Research question

Does one additional agent reviewing the tester's assessment correct meaningful PF1 errors at a practical cost? Check what the reviewer fixes, what it makes worse, and where both agents reach the same wrong verdict.

## Testing profile names

| Profile | How it works |
| --- | --- |
| **Testing Profile 0 (PF0)** | A deterministic evaluator. |
| **Testing Profile 1 (PF1)** | One testing agent followed by the deterministic evaluator. |
| **Testing Profile 2 (PF2)** | One testing agent assesses the reply, a second testing agent reviews that assessment, and the deterministic evaluator checks the resulting findings. |

## First PF2 experiment

1. Give the tester the request, instructions, records and exact saved reply in a fresh conversation. Use the same tester setup and saved first finding as PF1 for the comparison.
2. Give the reviewer the same evidence and the tester's finding in a separate fresh conversation. Ask it to confirm, correct or leave each finding unresolved, with a reason grounded in the evidence. Keep the reference outcome out of both conversations.
3. Apply the same deterministic evaluator used in PF1. Save both findings and the final verdict. Keep verified facts separate from judgments about the full reply, and show which findings changed in review.

Use one review per reply. A back-and-forth exchange and a third testing agent are separate experiments. The existing comparison of independent testers and review on disagreement serves a different workflow.

## Acceptance criteria

- [ ] Start from multiple realistic, independently reviewed saved replies where the current PF1 verdict is reproducibly wrong. Include acceptable replies as well as unacceptable ones.
- [x] Compare PF1 and PF2 on the same replies with the same initial testing-agent finding and deterministic evaluator. The reviewer receives the initial finding and never receives the reference outcome.
- [x] Show both findings, the evidence, the final Pass or Fail, and whether the result was a false pass, false fail, match, or unresolved. Explain the result in plain English.
- [ ] Record errors corrected, new errors introduced, and incorrect verdicts that the reviewer left unchanged. Compare the same requirement across each [paired assessment](https://github.com/leonard01/agentic-testing-research/issues/4) and report [mixed diagnoses](https://github.com/leonard01/agentic-testing-research/issues/5) separately. Report disagreement and uncertain outcomes separately, along with calls, run time and review effort.
