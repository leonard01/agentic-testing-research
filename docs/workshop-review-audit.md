# Workshop evidence audit

Complete the [independent assessment](workshop-review.md) first. This file identifies the reported problem cases. Use evidence snapshot [`a65c391`](https://github.com/leonard01/agentic-testing-research/tree/a65c39142b44eb70093b741c0e96e87ab94bf039).

## 2. Reconcile the evidence

Once both passes are recorded, open the [ID key](workshop-oracle.md#independent-review-key) and [draft oracle](workshop-oracle.md#review-table). Check the mapping against the saved inputs and both exact replies. Record any disagreement with the draft separately from your original finding. Only the project owner can confirm an oracle revision.

From the repository root with Node.js 24.12 or later, run the offline replays. If execution is unavailable, inspect the saved files and state which checks you could not reproduce.

```sh
git rev-parse HEAD
npm run --silent workshops:round -- --json
npm run --silent verification:baseline -- --json
npm run --silent workshops -- --captured --json
npm run --silent workshops:limits -- --json
npm test
```

The JSON output can be large. Filter it by case and trial before inspecting full stages. `workshops` without `--captured` is a scripted control. It cannot verify the live results. The bundled baseline covers the published menu. Discovery screens and experimental reviews have separate denominators.

Use the [counting rules](case-complexity.md#workshop-scheduling), [reported results](workshop-scheduling.md#results-of-the-search) and [earlier TP3 study](workshop-limits.md) as claims to check. Independently reconstruct the counts from the saved records. A successful replay establishes reproducibility. Reference correctness requires a separate judgment.

### Evidence map

All paths in this table are relative to [the methods directory](../examples/agentic-testing-methods/).

| Question | Evidence to inspect |
|---|---|
| Which replies belong to the public menu? | `workshop-cases.mjs`, `workshop-probes.mjs`, `workshop-round.mjs`. Compare the policy, data and evaluator in `workshop-scheduling.mjs` with the draft in `workshop-oracle.mjs`. |
| Which active trials actually ran? | `workshop-pilot.json`, `workshop-followup.json`, `workshop-limits.json`, and `workshop-round.json` → `trials`. Use the catalogue and exact input checks in `workshop-run.mjs`. |
| Which challenges were screened or fully assessed? | `workshop-round.json` → `screens`, `research`, `stops`. Compare the saved stages with the summary computed by `workshop-round-report.mjs`. |
| Which TP3 instructions and results belong together? | `workshop-limits.json` → `candidate` and `table`, `workshop-round.json` → `validation` and `matched`. Check `pf3-claim-check.mjs`, `workshop-limits.mjs` and `profile-policy.mjs`. Historical PF names refer to testing profiles. |
| What did RP1 actually review? | `baseline-reviews.json`, `workshop-round.json` → `reviews` and `experimentReviews`. Follow `baseline-review.mjs`, `result-verification.mjs` and `review-evidence.mjs`. |
| How were raw judgments scored and grouped? | `paired-profiles.mjs`, `testing-profile.mjs`, `tester-reviewer.mjs`, `pf3.mjs`, `blind-spot-verdict.mjs`, `workshop-run.mjs` and `case-complexity.mjs`. |

### Checks that matter for the decision

- Trace each mismatch to its reply ID, trial, profile revision, field and source file with a JSON path or line link. Check that TP2 reviewed that trial’s TP1 finding. Check that TP3 shared the initial assessment, made a blind second assessment and reconciled only disagreements. Compare raw findings, deterministic overrides and final verdicts, including a right verdict masking a wrong field.
- Separate TP0’s decision-only scope from whole-reply correctness. Recompute the first profile with no known issues across both controls and all eligible trials. Show mixed, lower-bound, disputed and incomplete results separately. Keep published counts distinct from the counts you would accept after adjudication. Quantify the gap to three each at TC1–TC4. Keep the two published TC5+ cases separate from discovery evidence.
- Reconcile the 18 discovery pairs against both TP1 screens and complete trials. Check every apparent recovery or repeated error. Never infer a TP2 or TP3 result from a TP1 screen. Count distinct tasks, replies, repeated trials and shared failure mechanisms separately.
- Revisit attendance, grant transfer, deadline, rental, reserve room and tutor. Compare the consequence of changing one factor at a fixed setting with the consequence of varying the setting itself. Decide whether each actual sentence supports a unique interpretation. Check Depot and the insurance guarantees exhaustively.
- Separate the active TP3, original pilot, repeat and follow-up instruction. Identify which settings changed, which calls were reused and which results RP1 checked. Distinguish agreement with a tester, agreement with the reference and sufficient evidence of reliability. Check the three TC1 defective replies against RP1’s own false-pass and false-fail statistics.
- Reconcile actual completed calls, RP1 calls, shared stages, interruptions, missing usage, token totals and elapsed time. Report standalone costs separately. A replay adds no observations. Missing evidence stays unconfirmed.

## 3. Return a decision

Lead with what you would retain, correct or defer, the material business risk and what evidence could reverse your recommendation. Include the 62-row first score sheet, coverage by level and a compact discrepancy table. Give the audited commit, replay commands, any checks you could not run and any prior exposure to results. Distinguish independently derived judgments from conclusions that depend on the saved model outputs.

| Case, reply, trial | Field and evidence link | Independent judgment | Draft | TP0–TP3 | RP1 and target | Cause, confidence and consequence |
|---|---|---|---|---|---|---|

Distinguish unclear requirements, wrong references, evidence delivery, scoring defects, testing-profile errors, review errors and execution failures. Give an explicit list of oracle revisions suitable for human confirmation, revisions needing correction, and unresolved questions. Explain whether the evidence supports a general TP3 change, another controlled search or a TP4 experiment. Propose the smallest discriminating follow-up with matched controls, explicit error and cost limits, and a stopping rule. Do not run it.
