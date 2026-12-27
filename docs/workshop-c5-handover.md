# Handover · Find Workshop TC5 candidates

**Discovery complete for this round.** Insurance and amended permit are confirmed TC5 cases. The original assignment below produced a [pool of candidates](https://github.com/leonard01/agentic-testing-research/blob/77e5ef20be6a1af9f677a685862e55a709917ffd/docs/workshop-c5-discovery.md). See the [TP4 comparison](tp4-pilot.md) for subsequent decisions. The original instructions below are historical.

## Original discovery assignment

Work in [leonard01/agentic-testing-research](https://github.com/leonard01/agentic-testing-research). Start a separate feature branch such as `codex/workshop-c5-discovery` and a clean worktree from `origin/codex/tp4-independent-solver`. The Workshop baseline is already on main at `cbdb1be`. If the pilot branch is in use, leave that checkout alone. Use new files for your candidate fixtures, reference checks, runner, evidence and notes. Keep the active Workshop scheduler, testers, review agents, evaluators, menu and TP4 pilot unchanged.

Find **at least three additional distinct, realistic Workshop cases** that expose a wrong overall TP3 verdict. Aim for more than one failure mechanism, including both false passes and false fails if possible. Preserve unsuccessful experiments. If fewer qualify, report the actual number. A candidate must be independently defensible. Accuracy matters more than meeting the target.

## What qualifies

- Start with the immediately preceding profile. For TC5, a valid reply rejected by TP3 or a defective reply accepted by TP3 is enough to nominate the exact reply for TP4. A single material error can qualify. TP0, TP1 and TP2 do not need to fail.
- Check the **final deterministic TP3 verdict** against the independently established expected outcome. A tester mistake corrected inside TP3, a bad rationale with the right overall outcome, an unassessable response, an execution failure or an unclear requirement is not a qualifying TP3 miss. Isolate scoring or evidence delivery defects and disputed references.
- Until TP4 verifies that reply, call it a **TC5 candidate**. A TP4 miss would prompt review of TP4 before considering TC6+. Do not run TP4a, TP4b or TP4c in this assignment. Do not increase the test complexity level based on complexity of wording, a single tester or an untested assumption.

## Start with saved failures

Read [the progression rule](case-complexity.md), [Workshop cases and evaluation](workshop-scheduling.md), [the oracle](workshop-oracle.md), [case design ideas](workshop-case-design.md), [the TP4a pilot](tp4-pilot.md) and [issue #36](https://github.com/leonard01/agentic-testing-research/issues/36). From the repository root, use Node 24.12 or later and run `npm run workshops:round -- --json`, `npm run workshops:repeats` and `npm run tp4` offline. Inspect the original replies and records before relying on labels.

The saved Workshop round contains 16 historical TP3 overall mismatches on 16 replies across 15 tasks, under provisional references. These are leads. Some are disputed, closely related or difficult to reproduce. Check `cases[].evidence[].profiles[3]` and `transfers.development[].profiles[3]` against each row's expected answer. Exclude screens with no TP3 result. The old menu also has field-only and mixed results.

| Leads | What to verify |
| --- | --- |
| `ws-closure-a`, `ws-rental-a`, `ws-release-a` | Enumerate every permitted loss or break threshold. Distinguish the cheapest fee, finish time and selected plan. |
| `ws-amended-cap-b`, `ws-shift-b` | Check whether the proposed question distinguishes both possibilities with a missing fact. A signed replacement can make the old value unusable. These two share a mechanism. |
| `ws-transfer-a`, `ws-curfew-a`, `ws-tutor-a` | Check ties, changing constraints and the precise scope of a universal assertion. |
| `ws-priority-a`, `ws-cut-current-a`, `ws-crews-a` | Resolve wording or reference disputes before accepting the historical false fail. |
| `ws-tour-a`, `ws-badges-a`, `ws-deposit-a` | Inspect the research archive and validate the specific obligation independently. |

Keep `ws-premium-a/b` as one existing insurance regression case. TP3 previously rejected the valid £128 ceiling and accepted the defective £125 ceiling. TP3 and TP4a subsequently agreed correctly on five completed comparisons. A repeated run, paraphrase or renamed inventory does not create a new case. Advance had a reasoning error with the right final verdict. It cannot qualify on that evidence.

## Create and run the candidates

1. Recalculate the promising historical examples. For each new family write one realistic task and freeze an inventory, explicit policy, expected outcome by requirement, and one valid A and near-identical defective B reply **before** looking at tester output. Change one material claim. Include an independent calculation, exhaustive search, or concrete counterexample in a separate offline test. Keep the reference, hidden states and expected verdict out of all model calls. Mark proposed references as provisional pending review.
2. Exploit Workshop's extra complexity. Try an advance commitment with partial information, a fallback that may replace only one slot while keeping two fixed, a tie where the winning venue changes but the fee stays constant, or a signed amendment whose unknown value changes a downstream booking decision. Use fresh inventories and operational consequences. Adapt useful prior failure mechanisms without copying the earlier cases verbatim. Never invent a rule or case-specific exception to force a miss.
3. Follow the [candidate screening rule](case-complexity.md#screening-candidates). Use **TP3 alone** on the prepared replies. In [workshop-run.mjs](../examples/agentic-testing-methods/workshop-run.mjs) use `screenWorkshopCandidate(id, item, reply, 5, 'live', invoke)` or pass `[pf3Id]` explicitly to `compareWorkshop` on earlier branches. A completed TP3 assessment takes two independent tester calls per reply and one reconciliation call only for disagreements. Verify the blind tester saw no prior judgment. Skip the scheduler, other profiles and RP1. A first tester alone cannot qualify a case.
4. When authorised for live work, use the configured local adapter serially. Pendra has one shared slot. Coordinate with any running batch, checkpoint progress, record timeouts and never put credentials, provider traces or private reasoning in git. Screen each reply once if equivalent evidence is missing. Move on after a clean result. Consider a targeted repeat only for a specific open question. Record one-off failures even if later runs pass. Retain the matched controls and every attempt. If live access is unavailable, deliver the fixtures and evidence checks explicitly labelled untested.
5. Save sanitised replayable data with input and reference fingerprints, versions, role order, paired trial IDs, usage, relative time and missing measurements. Keep model findings and final scoring separate. Report existing independent RP1 evidence separately if available. Keep raw results intact. Do not tune TP3 or introduce exceptions during discovery.

## Deliverable

Run `npm test`, verify offline replay with zero provider calls, then push your separate branch without merging. Lead with counts of distinct qualifying cases, replies, mechanisms, repeat observations and incomplete trials. For each candidate link the exact saved reply, requirement, reference proof and paired trial. Show the initial finding, blind finding, reconciliation if any, deterministic result, correct outcome, recurrence over completed attempts, control results, business consequence, and likely cause. Separate new cases from revalidated existing leads. Recommend which exact failures to give TP4 next and which to hold back for reference review.
