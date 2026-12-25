# Case complexity

A case is **C1** when PF0 and every current higher profile have no known verification issues. For each next level, every profile below that level's starting profile has a known issue.

| Case group | Known issues below | No known issues from |
| --- | --- | --- |
| C1 | None | PF0 |
| C2 | PF0 | PF1 |
| C3 | PF0 and PF1 | PF2 |
| C4 | PF0 through PF2 | PF3 |
| C5 | PF0 through PF3 | PF4 |

The pattern continues as profiles are added. While PF2 is the highest current profile, cases with issues across PF0, PF1 and PF2 appear as **C4 or higher**. Use **Mixed results** when a higher profile has an issue and a lower profile has none. Use **Unconfirmed** when there is no usable verification evidence.

## How to read the evidence

- A correct rejection of a defective reply is successful verification. A false acceptance, false rejection or wrong requirement judgment is a verification issue.
- Saved findings and open confirmed issues drive the groups. The evidence shows whether the issue came from a saved live assessment, deterministic replay, scripted example or manual confirmation. Timeouts and unresolved judgments remain in run evidence.
- A fresh pass on another reply leaves an open issue in place. Resolve it after the original reply and check receive the corrected judgment. Keep historical results available for replay.
- The grouping describes observed issues so far. Use independent references, repeats and matched controls when researching whether the profiles are reliable across a larger scope. Instruction settings, data and conversation depth remain separate attributes.

## Examples from Classification

- **C1** includes the day-30 decision-only boundary case.
- **C2** includes the unrelated-purchase clarification case. PF0 has a known false pass.
- **C3** includes the local filing cutoff case. The saved evidence shows PF0 and PF1 errors and no known PF2 issue. The scripted refund example also has a scripted PF1 error.
- **C4 or higher** includes the unknown-delivery-weekday case. All three current profiles have a recorded issue against the written reference.

Run tests, Request results, the Review agent and exports use the same grouping rule. Open **Case complexity** for the per-profile issues and an evidence download.
