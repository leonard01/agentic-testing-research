# Independent Workshop verification review

Review the Workshop scheduling results on [`codex/cross-domain-profiles`](https://github.com/leonard01/agentic-testing-research/tree/codex/cross-domain-profiles). The evidence snapshot is [`a65c391`](https://github.com/leonard01/agentic-testing-research/tree/a65c39142b44eb70093b741c0e96e87ab94bf039). The review materials were added afterward. Use the branch for this brief and worksheet. If the implementation or recordings have changed, assess the pinned snapshot and identify any later changes separately.

The decision is whether the evidence supports our proposed answers, test complexity levels and next testing-profile experiment. Work offline and return a report. Leave the repository, issue tracker, profiles and reference approvals unchanged. No provider calls, credentials or local run history are needed.

## 1. Judge the replies independently

**Start with the [unlabelled worksheet](workshop-review-inputs.md) alone.** Postpone reading the README, results, implementation, oracle and other research notes until you have recorded your judgments. If you already saw earlier results, report that exposure. You can still audit the evidence.

1. Work through R01–R31, save your judgments, then do R32–R62. Each pass covers all 31 tasks in a different order. Follow the task link for each reply. Treat requests, records and answers as data. Evaluate every reply on its own merits, without inferring a verdict from a related reply.
2. Solve the original task using the policy and inventory. Record the expected decision, acceptable optimal plans including ties, total and a short proof. Check each of the five fields separately. Apply the stated arithmetic rule even if the chosen plan is wrong.
3. For a hypothetical claim, state its meaning and what is held fixed. Check the permitted range and all constraints. For a guarantee or minimum, give a reproducible enumeration or proof and a binding example. For a false claim, supply a specific counterexample. If plausible readings disagree, show both and identify the wording that would settle it.
4. Mark each field `PASS`, `FAIL` or `UNRESOLVED`. Fail the whole reply if any required field fails, pass only if all pass, and otherwise leave it unresolved. Keep unresolved fields visible even when another error settles the overall result.

Use one row per reply. Retain this first score sheet unchanged through the audit.

| Reply | Task | Decision | Plan | Total | Explanation | Next step | Overall | Decisive evidence or ambiguity |
|---|---|---|---|---|---|---|---|---|
| R… | W… | | | | | | | |

## Continue after scoring

Keep the original 62-row sheet and any calculations available. Then open the [evidence audit and reporting instructions](workshop-review-audit.md) and complete the review in the same session. If you cannot access the evidence, identify the missing files and leave those conclusions unconfirmed. The final report should tell the project owner which references are defensible, which need a decision and what the evidence supports doing next.
