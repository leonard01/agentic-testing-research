# Case complexity

A case is **C1** when PF0 and every current higher profile have no known verification issues. For each next level, every profile below that level's starting profile has a known issue.

| Case group | Known issues below | No known issues from |
| --- | --- | --- |
| C1 | None | PF0 |
| C2 | PF0 | PF1 |
| C3 | PF0 and PF1 | PF2 |
| C4 | PF0 through PF2 | PF3 |
| C5 | PF0 through PF3 | PF4 |

Issues across PF0 through PF3 currently appear as **C5 or higher**. Use **Mixed results** when a higher profile has an issue and a lower profile has none. Use **Unconfirmed** when there is no usable verification evidence.

## Before adding complexity

The UI records observed issues immediately. Treat a higher group as a reason to investigate. Before recommending a higher profile for a family, use this checkpoint.

1. Inspect the exact reply, task, evidence and requirement. Check the reference independently. Separate a tester error from a scoring override, missing input or failed execution. Fix shared defects at their source and compare every affected profile with the same rule.
2. Try one bounded revision at the existing level. Keep the roles and call ceiling fixed. State the general behaviour it addresses before editing. A fix must work when IDs, names, numbers, wording and record order change. Never use a fixture identifier, expected answer, exception list or distinctive phrase as a shortcut.
3. Replay the original failures with valid and defective controls. Rerun any changed prompts. Check fresh examples from other families, report regressions, unresolved outcomes, tokens and maintenance, and retain both revisions. A single success is insufficient to close a confirmed issue.
4. Stop after this pass and review the trade-off. Continue tuning only with a new general hypothesis and a bounded budget. If the next fix needs exceptions, exceeds the budget or causes a regression, reject it. Consider a more complex workflow only when repeatable material failures warrant it. If evidence is thin, gather evidence first.

Use the [PF3 pilot](pf3-pilot.md) as a worked example. The same checkpoint applies to future profiles and the separate Test Results Review Agent.

## How to read the evidence

- A correct rejection of a defective reply is successful verification. A false acceptance, false rejection or wrong requirement judgment is a verification issue.
- Saved findings and open confirmed issues drive the groups. The evidence shows whether the issue came from a saved live assessment, deterministic replay, scripted example or manual confirmation. Timeouts and unresolved judgments remain in run evidence.
- A fresh pass on another reply leaves an open issue in place. Resolve it after the original reply and check receive the corrected judgment. Keep historical results available for replay.
- The grouping describes observed issues so far. Use independent references, repeats and matched controls when researching whether the profiles are reliable across a larger scope. Instruction settings, data and conversation depth remain separate attributes.

## Workshop scheduling

[Workshop scheduling](workshop-scheduling.md) uses the same minimum-profile rule. The case menu shows inventory and constraints separately from observed C levels. A complete paired live assessment of an exact prepared reply contributes evidence. A replay of the scripted acceptance control, a fresh response without a reference, an interrupted comparison or a disputed reference cannot establish the group. The view reports how many distinct prepared replies have coverage. Check both sides of the pair and repeat any interesting error before drawing a research conclusion.

The [workshop limits study](workshop-limits.md) records a C3 example on the active profiles. A projected C4 in the attendance case uses revised PF3 instructions. Projected levels describe the frozen experimental pair only. A stopped control leaves the projection unconfirmed.

## Examples from Classification

- **C1** includes the day-30 decision-only boundary case.
- **C2** includes the unrelated-purchase clarification case. PF0 has a known false pass.
- **C3** includes the local filing cutoff case. The saved evidence shows PF0 and PF1 errors and no known PF2 issue. The scripted refund example also has a scripted PF1 error.
- **C4** includes the unknown weekday, signed amendment, replacement delivery and corrected support note under the current profile versions. In offline replay, changing only the scoring rule removes the last three errors from both simpler profiles. Their baseline issues remain visible while verification is pending.

Run tests, Request results, the Review agent and exports use the same grouping rule. Open **Case complexity** for the per-profile issues and an evidence download.
