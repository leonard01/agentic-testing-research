# Case complexity

**The minimum testing profile that reliably verifies a case determines its complexity.** Apply this rule to every agent under test. The [implementation ticket](../planning/Case-Complexity-Ticket.md) covers the transition from historical UI groups.

| Confirmed case level | Minimum profile | Evidence required |
| --- | --- | --- |
| 1 | PF0 | The decision check alone covers every required obligation and verifies the controls correctly. |
| 2 | PF1 | PF0 is insufficient. PF1 reliably verifies the case. |
| 3 | PF2 | PF0 and PF1 are insufficient. PF2 reliably verifies the case, including the requirement PF1 missed. |
| 4 | PF3 | PF0 through PF2 are insufficient. PF3 reliably verifies the case. PF3 is still proposed. |

Continue the same mapping for future profiles. Add one to the minimum profile number to get the case level. A higher profile can still regress. For example, if PF1 is the minimum and PF2 reverses its correct finding, keep Level 2 and record the PF2 regression.

## How to establish the minimum

1. **Define the case before running it.** Freeze the agent and case revisions, obligations, evidence, allowed outcomes, saved replies or traces and matched valid and defective controls. Have the references checked independently of the profile outputs. Record the coverage, repetition plan and acceptable error and unresolved limits before confirmation.
2. **Compare like with like.** Give each applicable profile the same evidence for each reply. Link each review to its exact initial finding. Save raw findings, deterministic checks and final verdicts separately. A correct FAIL on a defective reply counts as successful verification. A correct overall verdict with a wrong requirement judgment leaves a verification error.
3. **Check reliability across the case.** One profile version must satisfy the agreed criteria across all required obligations and both sides of the controls. Keep counts for distinct replies, fresh trials and replays separate. For a live PF2 correction, [issue #5](https://github.com/leonard01/agentic-testing-research/issues/5) requires at least two distinct paired corrections of the same PF1 error on the same reply without a new error. The full case must also meet its reliability criteria.
4. **Account for every simpler profile.** Show a reproducible verification gap or a documented inability to assess a required obligation. For example, PF0 checks a decision label and cannot establish that a clarification identifies the order. A missing trial cannot rule a profile out. Combining partial successes from different profiles cannot establish a minimum.
5. **Record the review.** The [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/18) recommends a result, cites the decisive requirements, trials, controls and denominators, and identifies missing evidence. The recommendation must be independently checkable from the saved records. Keep its own review profile separate from the profile that verified the case.

## When the evidence is incomplete

| State | What to show |
| --- | --- |
| Unconfirmed | The minimum is still unknown. Show which reference, trial, comparison or control is missing. New cases start here. |
| Lower bound | If every profile through PF2 is demonstrably insufficient, show **Level 4 or higher**. Only reliable PF3 results can establish exactly Level 4. Apply the same rule to later profiles. |
| Confirmed | Show the minimum reliable profile, the corresponding level and the evidence that rules out simpler profiles. |

Keep unconfirmed cases available for testing. A single miss is a lead for investigation. Scripted controls and repeated playback can demonstrate behaviour without adding fresh observations. Keep timeouts, missing evidence, disputed references and [scoring defects](https://github.com/leonard01/agentic-testing-research/issues/21) visible in the end-to-end results. Resolve them and recheck before using the affected results to justify a higher level.

The [decision to experiment with PF3](https://github.com/leonard01/agentic-testing-research/issues/8) concerns a pattern across cases and families. A lower bound for one case cannot authorise that experiment.

## Examples from Classification

- **E04, local cutoff.** [PF2 corrected one PF1 error](../FINDINGS.md#six-matched-classification-challenges). This is a Level 3 candidate. A second clean paired correction and evidence across the controls are still needed.
- **T08, unknown weekday.** The [pilot](../planning/AT-008-Classification-Evidence-and-Replay.md#verification) recorded a shared miss against a provisional reference. Keep the old UI label in history. The current minimum and even a Level 4 lower bound remain unconfirmed.
- **Delivery age.** A shared rule overrode correct findings on three [saved replies](../FINDINGS.md#six-matched-classification-challenges). Repair and verify the rule before drawing a conclusion about the profiles.

## Maintaining the rule

Instruction settings, data ambiguity, conversation depth and other [case attributes](https://github.com/leonard01/agentic-testing-research/issues/11) describe what was tested. They can guide test selection. A generated prediction or a chosen starting profile cannot assign a confirmed level.

Reassess when the case, requirements, reference, profile or evaluator changes. If an improved PF1 now meets the criteria while PF0 remains inadequate, a case previously at Level 3 becomes Level 2. Keep the previous classification, versions, evidence and reason for the change in history. A single later pass cannot erase a verification issue.

When changing the UI, reports, exports, case generation or review logic, check that all of them use the same definition, display uncertainty and preserve prior results. Include regression checks for a single correction, a shared miss, a reviewer regression, a scoring defect and a change of minimum after a revision.

## Record a confirmation plan

Use **Download complexity evidence** in Run tests or Request results to see the scope revision, reply revisions, trial identifiers and verifier revisions. The local UI reads an optional `.agentic-testing-local/case-complexity-plans.json` next to the runs directory. Keep that file local. It contains an array of plans in revision order. Append a plan when the contract or acceptable criteria change. The latest entry for that case is used in the current view. Earlier plans and decisions saved with completed assessments remain available.

Each plan records the `caseId`, `scopeRevision`, `frozenUtc`, `profileRevisions` keyed by `PF0`, `PF1` and `PF2`, and `criteria`. Set `minTrialsPerReply`, `minFailuresToRuleOut`, `maxErrorsPerReply` and `maxUnresolvedPerReply` before collecting confirmation results. The deterministic PF0 assessment uses one unique replay per frozen control. PF1 and PF2 use independent calls and PF2 requires distinct, linked PF1 parents.

Add `controls` with `replyId`, the exported reply `revision`, `judgments` keyed by `decision` and every required field, and an `adjudication` object with `status` set to `Independent` and an `evidence` reference to the adjudication record. Provide a matched valid and defective reply for each required check. The confirmation plan stays outside subject and tester prompts.

The archived discovery and demonstration cases have no qualifying confirmation plan. Their saved findings remain available, and their current complexity is **Unconfirmed**.
