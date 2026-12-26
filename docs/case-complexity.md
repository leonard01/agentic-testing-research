# Case complexity

For an independent assessment of the method, use the [review handover](complexity-case-review-handover.md). It includes a worked case, saved trials and questions about what the evidence establishes.

## Choosing the next experiment

**Always start a new testing profile with the immediately preceding profile’s verified false passes and false fails.** Identify the exact saved reply, requirements, records, independent reference and prior trial. If there are no such failures, gather evidence on the existing profile first. A TP2 miss qualifies a reply for TP3 regardless of TP1. Every TP4 arrangement starts from TP3 failures.

A case label alone, a correctly rejected defective reply, a reasoning error inside a correct overall verdict, a timeout or a disputed reference cannot qualify a new challenge. Keep matched controls and execution diagnostics separate. Test general same-level improvements before adding complexity.

Keep historical eligibility and a current correction distinct. A historical failure can be replayed for regression testing. Credit the next profile with a correction only if the paired predecessor got the same reply wrong and the next profile got it right. Count repeated observations separately from distinct replies and families.

For each new agent under test, start with decisions that its capabilities make possible. Include some tests inspired by verified errors on earlier agents where the same reasoning is relevant. Give each new task its own reference, controls and observed results. See [Workshop case designs](workshop-case-design.md) for examples.

## Screening candidates

Use the fewest new model calls that can answer the question. First check the saved trial, exact reply, reference and configuration. Replaying evidence costs no calls and adds no observations. Establish the reference and check the matched valid and defective replies offline before a live screen.

1. **Discovery.** If fresh evidence is needed, run each prepared reply once with only the preceding profile. Use TP0 for C2, TP1 for C3, TP2 for C4 and TP3 for C5. Use the full workflow of that profile, including conditional stages. Skip generating a reply, other profiles and separate results review. The shared [candidateProfileIds](../examples/agentic-testing-methods/paired-profiles.mjs) selection supports both domains.
2. **Correct verdict.** Move on after a clean result. One success establishes only what happened on that trial. If the findings show a concrete risk of an intermittent miss, such as a tester using a false premise or reconciliation rescuing an incorrect assessment, consider one fresh repeat of that exact reply. Record the reason. Keep the task, reference, settings and reply fixed. Stop after the repeat unless a separate study needs more trials.
3. **Wrong verdict.** Check the evidence, scoring and reference. A single genuine overall false pass or false fail is enough to nominate that reply. A timeout or an unresolved result gives no verdict. Preserve all attempts and keep matched controls separate.
4. **Recurrence or comparison.** For a frequency claim, set the sample and trial count in advance. Report misses over completed trials, incomplete attempts and cost separately. Selective repeats cannot estimate a general error rate. Use the next profile on a qualifying reply to assess a correction. Reserve all-profile runs and independent reviews for claims that require them, including the [new agent baseline](#establish-the-baseline).

For more complex agents, choose what varies. Repeat the tester on a frozen conversation, tool results and final state to measure verification consistency. Run the agent under test afresh from the same initial state to measure behaviour across different paths. Check each new path against its applicable reference. Start by sampling distinct high-risk paths. Repeat selected paths when the claim concerns stability or rare failures. Complexity alone sets no fixed run count.

## What the current menu displays

A case is **C1** when TP0 and every current higher profile have no known verification issues. The historical TP0–TP3 grouping below describes the older reports and the first four levels.

| Case group | Known issues below | No known issues from |
| --- | --- | --- |
| C1 | None | TP0 |
| C2 | TP0 | TP1 |
| C3 | TP0 and TP1 | TP2 |
| C4 | TP0 through TP2 | TP3 |
| C5+ in earlier reports | TP0 through TP3 | Unknown |

The **Workshop selector** uses the exact TP3 false passes and false fails to decide which cases need TP4 evidence. Earlier lower-profile successes cannot exclude a TP3 miss. The [TP4 pilot](tp4-pilot.md) supplies the saved verdicts. Inspect the separate TP4 pilot for the two arrangements and their costs.

## Comparing configurations

TP4a and TP4b share a complexity level. Either can establish C5, even after the other failed. A revised adjudicator can do so without adding a role. For the same task and oracle revision, one configuration must cover every affected reply correctly, with no wrong overall verdict in that configuration and revision. Never combine partial successes across arrangements, response contracts or prompt revisions. Keep earlier misses and incomplete attempts visible. A missing verdict cannot establish a failure.

The owner confirmed the exact insurance and amended permit references. Changing the records, reply, requirements or proposed judgments returns that case to provisional status. This confirms the examples for research. It makes no claim about production reliability.

| Workshop filter | Rule | Saved cases |
| --- | --- | ---: |
| C5 | One TP4 configuration verified all affected replies. Insurance and amended permit are confirmed via TP4a. Equipment rental is provisional via TP4b’s compact follow-up. | 3 |
| C6+ | A TP4 verdict was wrong on a TP3 failure and no configuration has verified the whole case. Investigate improving TP4 before escalating. | 0 |
| TP4 pending | One or more historical TP3 misses lack a completed TP4 verdict on that exact reply and reference revision. | 4 |

The four pending cases are priority, attendance, closures and crews. Pending status alone does not resolve a reference dispute. The selector counts cases, so two insurance replies and repeated trials still contribute one case. A halted call never assigns C6+. Use **Mixed results** for other non-monotonic observations and **Unconfirmed** where usable evidence is missing. The earlier offline TP0–TP3 round still reports its original groups.

## Before adding complexity

The UI records observed issues immediately. Treat a higher group as a reason to investigate. Before recommending a higher profile for a family, use this checkpoint.

1. Inspect the exact reply, task, evidence and requirement. Check the reference independently. Separate a tester error from a scoring override, missing input or failed execution. Fix shared defects at their source and compare every affected profile with the same rule.
2. Try one bounded revision at the existing level. Keep the roles and call ceiling fixed. State the general behaviour it addresses before editing. A fix must work when IDs, names, numbers, wording and record order change. Never use a fixture identifier, expected answer, exception list or distinctive phrase as a shortcut.
3. Replay the original failures with valid and defective controls. Rerun any changed prompts. Check fresh examples from other families, report regressions, unresolved outcomes, tokens and maintenance, and retain both revisions. A single success is insufficient to close a confirmed issue.
4. Stop after this pass and review the trade-off. Continue tuning only with a new general hypothesis and a bounded budget. If the next fix needs exceptions, exceeds the budget or causes a regression, reject it. Consider a more complex workflow only when repeatable material failures warrant it. If evidence is thin, gather evidence first.

Use the [TP3 pilot](pf3-pilot.md) as a worked example. The same checkpoint applies to future profiles and the separate Test Results Review Agent.

## Establish the baseline

Follow the [new agent verification checklist](../ROADMAP.md#establish-verification-results-for-each-new-agent-under-test). Record the first results on prepared valid and defective replies before drawing conclusions about case levels. Independent review is a separate measurement. A profile can agree with a review agent and still conflict with the reference. A missing review, a stopped call and a wrong verification have different meanings.

## How to read the evidence

- A correct rejection of a defective reply is successful verification. A false acceptance, false rejection or wrong requirement judgment is a verification issue.
- Saved findings and open confirmed issues drive the groups. The evidence shows whether the issue came from a saved live assessment, deterministic replay, scripted example or manual confirmation. Timeouts and unresolved judgments remain in run evidence.
- A fresh pass on another reply leaves an open issue in place. Resolve it after the original reply and check receive the corrected judgment. Keep historical results available for replay.
- The grouping describes observed issues so far. Use independent references, repeats and matched controls when researching whether the profiles are reliable across a larger scope. Instruction settings, data and conversation depth remain separate attributes.

## Workshop scheduling

[Workshop scheduling](workshop-scheduling.md) uses the same minimum-profile rule. The case menu shows inventory and constraints separately from observed C levels. A complete paired live assessment of an exact prepared reply contributes evidence. A replay of the scripted acceptance control, a fresh response without a reference, an interrupted comparison or a disputed reference cannot establish the group. The view reports how many distinct prepared replies have coverage. Check both sides of the pair and use fresh trials before making a claim about recurrence.

The [workshop limits study](workshop-limits.md) records a C3 example on the active profiles. A projected C4 in the attendance case uses revised TP3 instructions. Projected levels describe the frozen experimental pair only. A stopped control leaves the projection unconfirmed. The [repeat](workshop-scheduling.md#results-of-the-search) did not reproduce that C4 projection. An RP1 dispute on an experimental revision should be reported separately from the historical menu level. Use the [review handover](workshop-review.md) to recalculate defensible levels from the records.

## Examples from Classification

- **C1** includes the day-30 decision-only boundary case.
- **C2** includes the unrelated-purchase clarification case. TP0 has a known false pass.
- **C3** includes the local filing cutoff case. The saved evidence shows TP0 and TP1 errors and no known TP2 issue. The scripted refund example also has a scripted TP1 error.
- **C4** includes the unknown weekday, signed amendment, replacement delivery and corrected support note under the current profile versions. In offline replay, changing only the scoring rule removes the last three errors from both simpler profiles. Their baseline issues remain visible while verification is pending.

Run tests, Request results, the Review agent and exports use the same grouping rule. Open **Case complexity** for the per-profile issues and an evidence download.
