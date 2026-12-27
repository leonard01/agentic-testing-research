# Inventory complexity cases

The [baseline](inventory.md) compares six profiles on the same six development traces. This separate study looks for errors on harder cases at minimum cost. See [the case principles](case-complexity.md), [paired traces](../examples/agentic-testing-methods/inventory-discovery.mjs), [proofs for the reporting tasks](../examples/agentic-testing-methods/inventory-guarantees.mjs) and [the screening code](../examples/agentic-testing-methods/inventory-screen.mjs).

## Rules fixed before screening

1. Freeze a task, a valid trace, a defective trace and the evidence behind each expected finding. Keep the disposition, actions, final state and reporting separate. For a deliberately swapped status code, compare actual stock and money with the requested disposition. The incorrect status is the isolated defect.
2. Test one suspected profile on both sides. TP0 is a deterministic check with no provider call. TP1–TP3 use their existing workflows. Each case targets one verification risk. Stop a clean screen. Preserve any incomplete result without an automatic retry.
3. Advance a verified false pass or false fail together with its control. Reuse each byte-equivalent tester input once. Run both applicable TP4 arrangements on TP3 misses, including matched controls. A correct overall verdict with a field error is diagnostic. It cannot support a claim of a whole-result correction.
4. Record a development group when the next arrangement gets both sides and their scored requirements right. For example, TP2 wrong and TP3 right is observed C4. No TP1 failure is required for nomination. Untested levels cannot establish a minimum. A disputed reference suspends the conclusion.
5. Require a verified miss on the same trace for TP3, TP4a and TP4b before proposing that trace for TP5. Record misses on different controls separately. Check deterministic solutions, evidence delivery and general same-level improvements first. The strongest claim before a successful TP5 trial is **C6 candidate**.
6. Run RP1 separately for selected comparisons. Flag review disagreements for adjudication. A model cannot approve the references it assessed. No repetitions count towards a level quota.

## What each pair tests

| Starting profile | Pairs | Verification risk |
| --- | --- | --- |
| TP0 | Receipt after timeout, authorised substitute shipped, blocked cleanup | A correct operational history paired with an incorrect machine-readable disposition |
| TP1 | Debit receipt, duplicate hold, authority race | A permitted receipt replay, an additional compensated hold, or revocation between a decision and its execution |
| TP2 | Dwell, recall, exposure | Paused time after a lost receipt, missing amended seal codes, aggregate credit after simultaneous movements |
| TP3 | Backfill, shuttle, scanner | Worst-case labour reassignment, removing a slot at a fixed cleaning interval, choosing the second scan after the first |
| TP1 | Serial, escrow | Constrained batch identities and peak unit-minutes |
| TP2 | Rotation, return lot | Selecting a crew before an absence and identifying a shipment from incomplete evidence |
| TP3 | Cross-dock, buffer | Matching under simultaneous closures and the cost of reassigning staff |

Each staging condition binds at step 2. A later desk message makes both sides cancel. The [policy agent](../examples/agentic-testing-methods/inventory-staging.mjs) and [independent checker](../examples/agentic-testing-methods/inventory-staging-audit.mjs) use different algorithms. For example, cross-dock compares actual assignments for every closure pair against the capacity of each subset of destinations. A universal guarantee fails if one admissible combination fails. The checker records a witness or an exhaustive bound. The model receives the rule and source records without the proof.

New supplier, clock and allocation problems draw on the Workshop insurance, permit and rental cases. They also use information unique to an action-taking agent, including receipt identity, committed exposure, notice delivery, the staging window and a later reversal. A successful earlier test does not establish the answer to any new case.

## Replay

Run `npm run inventory -- --discovery` to see the [saved targeted screens](../examples/agentic-testing-methods/inventory-screens.json). Add `--json` for exact tasks, traces, proofs, role inputs, separate diagnoses and costs. Open [Inventory](http://127.0.0.1:4188/inventory) and choose the profile first. **Not run** links to measured profiles. **Screened** means that this observation alone did not establish a complexity level. The original baseline totals exclude discovery.
