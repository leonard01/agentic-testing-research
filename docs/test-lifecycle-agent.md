# Test lifecycle for agents

Use this guide to coordinate a run or hand it over. The [human walkthrough](test-lifecycle.md) uses the same nine stages. It contains example answers. Give each participant only the inputs for its role in a fresh context. Keep both guides and the complete run record out of blind assessments.

The worked configuration is **CP2 → TP1 → RP1**, with a human reference assessor and no oracle agent. The framework owns execution and storage. These are operating instructions for research, including planned creation and batch work. Check [current capabilities](../README.md#what-works-today) before selecting a mode. A plan alone does not authorise live calls.

## Select the starting point

| Purpose | Start with | Run | Preserve |
| --- | --- | --- | --- |
| Build a test | Approved scope | 1–3 | Versioned test, controls and reference status |
| Observe fresh behaviour | Approved test | 4–9 | New subject trial, assessment and review |
| Reassess a reply | Frozen evidence | 4, reuse 5, then 6–9 | New TP assessment linked to the same reply |
| Reassess a tester | Closed TP result | 4, reuse 5–6, then 7–9 | New RP review linked to the same history |
| Replay a report | Saved evidence and judgments | Recalculate at 8, inspect at 9 | Original trial counts and judgments, zero calls |

Start with saved evidence. For [targeted discovery](case-complexity.md#screening-candidates), use only the relevant TP on each prepared reply and omit separate review unless the research question requires it. For an initial comparison of TP0 and TP1, use identical evidence and show what TP0 leaves unchecked. Keep the deliberate choice of RP0 separate from a failed or missing RP1 review.

## Stage handoffs

### 1. Generate a scenario

- **Owner → creator.** Supply the approved source requirements, acceptance criteria, data boundaries, target capability and research question. Identify any TP weakness to challenge.
- **Creator → owner.** Propose a baseline, relevant variations and legitimate alternatives. Explain what each variation isolates. Record family, source versions, records and seed when applicable. Mark duplicates, dependencies and exclusions. Keep held-out families separate.
- **Exit.** The owner selects an in-scope scenario. Record the reason for selection. Treat the targeted weakness as a hypothesis until the evidence establishes a complexity level.

### 2. Generate an executable test

- **Creator → framework.** Supply a versioned test ID, scenario ID, starting state, subject-facing input, permitted data and tools, evidence to capture and explicit exclusions. Separate proposed controls and expected outcomes from the subject payload.
- **For each check**, link the requirement, approved criterion, observable condition, evidence source, acceptable alternatives and effect on the overall verdict. Identify what is merely exercised without a check.
- **Exit.** Validate fixtures and mappings. Send additions or changes of meaning to the owner. Keep exploratory observations unscored. See [creation and reconstruction](../ROADMAP.md#test-creation-and-requirements-reconstruction).

### 3. Validate the test and verify the reference

- **Owner.** Compare criteria with intent and executable checks with criteria. Look for omitted exceptions, invalid assumptions and legitimate answers that a narrow assertion rejects. Test matched valid and defective controls.
- **Independent assessor.** Use the approved contract and original records. Recompute objective facts independently of the scorer. For interpretation, record a judgment before revealing proposed answers or profile findings. A creator's expectation cannot certify its own test.
- **Exit.** For each obligation retain the evidence ID, reference revision, method, assessor, reason and status (`verified`, `provisional`, `disputed` or `missing`). Verify prepared replies now. For fresh trials, repeat this assessment on the exact capture in stage 5. [Only verified scope supports correctness claims](../ROADMAP.md#verify-the-oracle-first).

### 4. Choose the run

- **Owner → framework.** Freeze the question, suite and controls, evidence source, subject and backend versions, TP and RP configurations and revisions, scorer, review unit, order, independent repetition counts, budget and stop conditions. Record unavailable combinations. Never substitute a profile silently.
- **Framework.** Preview distinct calls, tokens, time and known cost. Keep unavailable estimates explicit. For this single-turn example, allow one subject call, one TP1 call and two RP1 calls per new result. Reuse saved stages where selected. Check authorisation before live work.
- **Exit.** Record the plan and run ID. For [planned GitHub Actions batches](https://github.com/leonard01/agentic-testing-research/issues/41), keep the same plan, budget and progress across sequential jobs. A job boundary does not close a review unit.

### 5. Execute and capture

- **Framework → subject.** Provide only the task, permitted context, tools and state. Exclude hidden checks, controls, reference labels and earlier findings. Reset independent trials. Preserve intended history within a trial.
- **Framework → evidence store.** Save the exact request, reply, tool events, observed state changes, trial ID, call IDs, usage, timings and completion status. Keep sensitive exchanges in restricted storage. For saved evidence, verify its identity and skip dispatch.
- **Exit.** Freeze the capture and obtain the independent assessment from stage 3. Withhold it from TP1 and the first RP1 call. If unavailable, record the gap and limit claims accordingly. Never repeat a subject action to compare testers.

### 6. Verify with TP1

- **Framework → tester.** Supply the frozen task, approved checks, admissible records and complete reply or trace. Withhold reference judgments, prior verdicts and the intended defect.
- **Tester → framework.** Return a finding per applicable check, supporting evidence and any uncertainty. Identify missing evidence explicitly.
- **Exit.** Preserve raw findings. Run deterministic validation and scoring. Save the rules applied, overrides, reasons and final TP result before review. A wrong completed verdict is a result. An incomplete assessment remains incomplete.

### 7. Review with RP1

| Order | Input and action | Save before advancing |
| --- | --- | --- |
| 1 · Reviewer | Judge the original task, requirements, records and reply blind. Hide TP outputs, references, warnings, prior findings and history. | Independent judgment per check, citations and unresolved questions |
| 2 · Framework | Join matching evidence and revisions. Compare the frozen judgments with checked references. Deduplicate replays and compute counts locally. | Comparison, denominators, gaps, history and controls |
| 3 · Reviewer | Examine the blind assessment, test design, TP findings, scoring, checked subject references and calculated history. Assess reliability and adequacy separately. | Affected checks, supporting and contrary evidence, suspected cause, uncertainty and smallest useful retest |

RP1 is one role with two calls. Keep the first judgment and original TP verdict immutable. If scoring RP1 itself, hide the independent **expected review findings** from both calls until the review is saved. See [RP1 procedure](https://github.com/leonard01/agentic-testing-research/issues/18) and [review experiments](https://github.com/leonard01/agentic-testing-research/issues/43).

### 8. Adjudicate and report

- **Framework.** Lead with verified obligations over applicable obligations and critical gaps. Separate subject behaviour, TP accuracy, RP findings and test coverage. Compare each requirement and the overall result. Trace a discrepancy through raw judgment, scoring rule and final verdict.
- **Human.** Resolve disputes from the underlying evidence. Record the decision, rationale, source links and revised reference where needed. Preserve the original report and label any recalculation.
- **Exit.** For verified outcomes, a TP pass on a defective reply is a false pass. A TP fail on an acceptable reply is a false fail. A correct rejection of a defective reply is a successful verification. Keep unverified outcomes, abstentions and incomplete attempts visible outside accuracy counts.

### 9. Decide what to test next

- **Framework → owner.** Return the run ID, frozen versions and evidence links, planned and completed counts, verified scope, outstanding disputes, confirmed errors, review findings, elapsed time, usage and recommended next action. Sanitise exports. Exclude credentials and private provider data.
- **Owner.** For a missing check, revise the test. For a scoring error, correct the scorer and replay. For a confirmed TP miss, preserve the exact evidence and test a targeted correction with a matched control. Version each change and link it to the earlier result.
- **Exit.** Record the decision and its limits. A single confirmed overall miss supports nomination. Follow the [complexity rules](case-complexity.md#comparing-every-active-configuration) before assigning Test Complexity (TC, currently displayed as C). Compare all active applicable variants for a level-wide claim. TP4a and TP4b share one level. Do not infer unobserved failures.

## Interruption and recovery

| Condition | Action |
| --- | --- |
| Pendra is busy | Wait. Share [two slots](pendra-concurrency.md) across interactive runs, batches and retries. Queue a third call until a slot is free. Keep independent contexts isolated. |
| Pause, cancellation or exhausted budget | Stop new dispatches. Save completed work and account for any in-flight call. Report remaining work against the original plan. |
| Timeout or uncertain side effect | Record the attempt. Reconcile its status before retrying or releasing its slot. Resume only unfinished work. |
| RP1 analysis fails after the blind call | Retain the blind result. An authorised retry can reuse it for the analysis call. Keep both attempts. |
| Missing or disputed reference | Route the obligation to human adjudication. Continue reporting verified obligations separately. Agreement alone cannot settle the dispute. |
| Blind role saw hidden material | Flag the affected assessment. Preserve it for audit and exclude it from blind comparisons. Use a fresh isolated context for an authorised rerun. |
