# Research roadmap

## Verify the oracle first

> [!IMPORTANT]
> **Independent verification of the oracle is the foundation of every correctness claim in this project.** A faulty reference can reward a missed defect, penalise a correct answer and reverse a comparison. This affects the agent under test, testing profiles, batch reviewers and any recommendation based on their results.

If you are taking part in the [independent Workshop review](docs/workshop-review.md), start with the unlabelled replies before reading the findings or example judgments below.

1. **Establish the reference.** Identify the approved requirement and acceptance criteria, permitted alternatives and exact evidence available. For prepared cases, do this before the trial. For fresh behaviour, freeze the actual reply or trace before assessing it.
2. **Verify independently.** Recalculate objective claims from source records using a method independent of the evaluator. For interpretive claims, have a reviewer assess the evidence before seeing the draft label, tester verdicts or review findings. Record the basis for the decision and any disagreement. Agreement among the systems under evaluation cannot settle their own reference.
3. **Record the scope.** For each obligation, retain the case and evidence IDs, reference version, verification method, reviewer or check, rationale and status. Distinguish **verified**, **provisional**, **disputed** and **missing**. One verified field does not establish the correctness of every field. To measure a batch reviewer's accuracy, independently check the expected review findings as well.
4. **Use only supported conclusions.** Lead reports with verified obligations over applicable obligations, including critical gaps. Calculate confirmed errors and accuracy on the verified subset and state its limits. Elsewhere show observed outputs, disagreement, checks performed, cost and uncertainty. Never use unverified labels to establish a minimum reliable profile, promote a challenger or claim an improvement.
5. **Propagate corrections.** Preserve the original reference, verdicts and reports. Link the corrected reference to its evidence, recompute affected comparisons and revisit any dependent recommendation. Make clear whether a changed conclusion came from a corrected reference or a change in behaviour.

This applies to every experiment. The separate [oracle sensitivity study](#oracle-sensitivity) changes the reference twice to measure its effect. Deeper oracle design remains with the separate Oracle research project.

## Research scope

The purpose of this project is to establish an evidence-based architecture for agentic testing. Before starting an experiment, name the implementation decision it could change. Collect enough independently verified evidence to make a bounded recommendation, explain its limits and specify what the implementation team must still validate.

| Depth | Work in this project | When to stop |
| --- | --- | --- |
| **Core** | Complete [four agents under test](#four-agents-under-test), develop Testing Profiles (TPs) and Review Profiles (RPs), build matching Test Complexity (TC) coverage and run the [final baseline campaign](#final-baseline-campaign). | Show which configurations address the observed risks, where they fail, what extra roles cost and when people must intervene. Record any shortfall against the plan. |
| **Limited** | Compare three oracle versions on frozen evidence. Try one agentic creation method against existing controls, reconstruct requirements and generate a small suite. | Show how a reference change affects a conclusion and whether reconstruction exposes missing checks, misinterpretation or scope creep. Identify which cases require human approval. Independent oracle verification remains mandatory across all studies. |
| **Research tooling** | Build the [batch runner and results comparison](#batch-execution-and-results) for fixed and comparative experiments, including review-only reruns. | Researchers can reproduce a comparison, inspect an error and measure what additional testing or review costs. |
| **Limited** | Walk through human inspection, approval, dispute and correction. | Trace a corrected judgment through to the report and identify which evidence a person needs to make a decision. |
| **Exploratory** | Try one custom profile, a champion–challenger comparison on saved evidence and one alternative agent backend. Define the information an optional Overseer would need. | Document interface requirements, a worked comparison, its limitations and the evidence to retain. Leave ongoing optimisation, service integration at scale, hosting and training to the implementation project. |

For supporting features, start with one version. Add a second when it tests a distinct design choice. Use the detailed studies below as options within these limits. Expand a study only if a specific unresolved question could materially alter the design.

## Remaining research programme

1. **Retain the controls.** Keep the 22 Classification tests and TP0–TP3 evidence. Preserve Workshop’s TP4a/TP4b pilot, unresolved judgments and regressions. Try TP4c (a specialist checking whether the test covers the requirement) only if it could change a decision.
2. **Finish Inventory and develop TP5.** Reconstruct the [execution history](#simulated-inventory-operations) independently. Establish which errors persist after a general repair, a same-level alternative and a practical deterministic check. Compare TP5a (specialists divide the checks and an adjudicator reconciles them) with TP5b (an independent challenger looks for counterexamples) where those approaches address the observed failure. These are proposals. Seek verified TC6 tests.
3. **Build the supporting capabilities in parallel.** Compare RP0 and RP1, then RP2c specialists, RP2a independent generalists and RP2b reviewer plus challenger on frozen histories. Consider RP3 adjudication if disagreements persist. Build [configurable batches](#batch-execution-and-results). Pilot test creation and reconstruction, then the two [oracle changes](#oracle-sensitivity) on small samples. Verify the reference before scoring any study.
4. **Build [Simulated AML Investigation](#simulated-aml-investigation) and aim for TP6.** The fourth and final research agent chooses its own lines of inquiry. Test whether TP5 detects a required inquiry that never took place, even when the outcome is correct. Use [#31](https://github.com/leonard01/agentic-testing-research/issues/31) for the simulator and matched tests, and [#12](https://github.com/leonard01/agentic-testing-research/issues/12) for the decision about adding a verification role. Retest on earlier suites.
5. **Demonstrate the complete lifecycle.** Generate a scenario and tests, approve the scope, verify the oracle, capture a live run, compare testers on its frozen evidence, review the history, resolve a dispute and trace a correction through retesting and the decision record. Keep earlier versions reproducible.
6. **Freeze, measure and hand over.** Run the [final baseline campaign](#final-baseline-campaign), reproduce the report offline and use the [Implementation Decision Register](https://github.com/leonard01/agentic-testing-research/issues/42) to distinguish supported choices from open research.

### Dynamic TC target

**Target Test Complexity = highest numeric TP level developed + 1.** Aim for TP6. Count TP0 through TP6 as seven numeric levels. Letters identify configurations within a level.

| Highest TP | Highest TC sought across the portfolio | Planning implication |
| --- | --- | --- |
| TP5 | TC6 | Inventory milestone |
| TP6 | TC7 | Intended R&D finish, including TP6a or TP6b if developed |
| TP7 | TC8 | Extend the suite and campaign only if a further level is justified |

Apply this target across the AUT portfolio. An AUT can extend the verification range or test whether an existing profile transfers to a different domain at comparable complexity. Retain a simpler profile when the evidence supports it. Record any unmet portfolio target if the evidence never warrants escalation.

The target guides test design. Use the [minimum profile rule](docs/case-complexity.md#dynamic-tc-target) for actual assignments. To establish TC7, one TP6 configuration must verify the whole test reliably with simpler levels ruled out. Do not set out to break TP6 to finish the project. Preserve unexpected misses. Keep historical C labels and display grouping independent of the target.

## Research exit criteria

**Match the evidence to the claim.** These are planning guidelines for a research decision. Retain stricter criteria agreed for individual experiments. Counts alone cannot establish statistical confidence or override a critical miss.

| Claim | Evidence to seek before making it |
| --- | --- |
| A particular failure can occur | One reproducible example with an independently verified reference and a traceable cause. |
| A profile addressed this failure in the tested conditions | A matched valid and defective pair, verified at requirement level, with fresh repeated assessments of both replies. A replay checks the record and adds no new trial. |
| The failure recurs across cases | Three independently constructed cases showing the same underlying problem. Count variants of one reply and repeat trials separately. |
| A configuration warrants inclusion in the implementation | Compare against the simplest applicable baseline on relevant cases and held-out controls. Check improvements, regressions, unresolved risks, human effort, time and tokens against pre-agreed limits. |
| A design principle transfers | Demonstrate it on at least two materially different agents under test, with a separate verified baseline for each. State the conditions shared by the two. |
| A configuration is generally superior | Reserve this claim for broader validation in the implementation project. |

**Test coverage.** Plan independent pairs [across the portfolio](#final-baseline-campaign). Each pair contains a valid alternative and a matched defective reply or trace. Keep controls for each AUT without exhausting its possible TC levels. Report under-supported levels, unresolved comparisons and what remains unknown. A coverage target alone cannot establish recurrence.

**Profile progression.** Compare TP0 with TP1 first. For downstream results review, establish RP0 (no agentic results review) against RP1 on the same completed test results. Keep the TP’s internal checks fixed and assess review findings against independently checked histories. Record a deliberately unreviewed baseline separately from a failed or missing review. Develop and test further TPs and RPs to address verified gaps in coverage, diagnosis or reliability. Try a general correction and a plausible alternative at the same level before adding roles.

**Close the decision.** Record the finding, alternatives, recommendation, evidence, confidence, limits and next validation in the [Implementation Decision Register](https://github.com/leonard01/agentic-testing-research/issues/42). Retain, revise, adopt or reject a design when the evidence supports that choice. Where it falls short, identify the smallest experiment that could resolve the uncertainty. Defer explicitly if that experiment belongs in implementation. Keep any critical unresolved risk open and limit the recommendation accordingly.

Complete the four-agent programme and final campaign before closing R&D. Report achieved coverage against the target, independently reproducible findings, the status of each supporting study and the implementation decisions they support. Flag any unmet milestone explicitly and explain the next experiment needed.

## Research priorities

**The aim is to help organisations build justified trust in their own processes.** For each decision, ask what the evidence supports, what could still go wrong undetected and what would most usefully reduce that uncertainty. The current proof of concept tests the methods. The [follow-on project](#evaluating-testing-networks-in-the-follow-on-project) will apply them to users’ own services. Its [hosted Overseer](#optional-hosted-overseer) will be an optional adviser.

**Parallel work following the completed Workshop TP4 pilot**

- **[Simulated Inventory Operations · #14](https://github.com/leonard01/agentic-testing-research/issues/14)** is the [third agent under test](#simulated-inventory-operations). Complete the independent state checks and paired trials for TP5 and TC6. A correct final message can conceal an unauthorised action.
- **[Review Profiles · #43](https://github.com/leonard01/agentic-testing-research/issues/43)** uses [completed Classification and Workshop histories](#review-profile-experiments). Compare RP0 with RP1, then prioritise RP2c. The simulator and the review study can progress independently.

Bring the streams together when checked Inventory traces are available. Test whether reviewers can distinguish a wrong verdict about an action from a test that never inspected that action. Keep earlier results and the transfer evidence separate.

**Shared research tooling.** [Batch execution and results comparison · #41](https://github.com/leonard01/agentic-testing-research/issues/41) supports both streams. The local framework now shares [two Pendra slots](docs/pendra-concurrency.md) across live work. Start with saved cases and a small subset of available profiles. Use the same runner for the final campaign.

**Workshop evidence.** Continue [independent review](docs/workshop-review.md) where references remain provisional. Score the saved replies before opening the draft oracle, resolve disputed interpretations with the owner and revisit affected conclusions. The [transfer study](docs/workshop-transfers.md) brought the menu to three C4 cases. Two further C3 cases remain a coverage gap.

**Classification is closed for this round.** Keep its 22 cases as regression controls. The [#30 experiment](examples/agentic-testing-methods/PF3-Evidence-Experiment.md) supports retaining the current PF3 and deferring PF4. The [Workshop TP4 study](#testing-challenge-and-results-review) explores a different domain. See the [closeout](FINDINGS.md#classification-closeout) for the limits of the evidence.

This repository develops and validates agentic testing methods on four bounded agents. We ask how to detect mistakes by the testers themselves, which checks are sufficient for a given risk and when extra review stops earning its cost.

Use the [research UI](README.md#run-the-research-ui) to inspect an experiment or read the [findings](FINDINGS.md). This proof of concept will inform a broader [research project](#research-evidence-and-follow-on-work) that tests the methods on a wider range of agents and use cases.

For each experiment, state the claim, check the saved evidence and set a stopping point before spending on live calls. Use the [smallest sufficient test](docs/case-complexity.md#screening-candidates). Discovery, recurrence, a new agent’s baseline and a comparison of profiles answer different questions.

## Three roles

| Role | Question | Output |
| --- | --- | --- |
| Agent under test | What should I do for this customer? | A reply, decisions and, for later agents, actions and state changes |
| Testing profile | Does this particular response or trajectory meet the requirements? | A verdict and evidence for each applicable check. PF2's internal reviewer examines the tester's finding before the verdict is finalized. |
| Test Results Review Agent | How well did the profiles verify the behaviour across cases and repeated trials? | An independent review of verification errors, coverage, confidence, cost and the next experiment |

The Test Results Review Agent examines completed results outside the testing profiles and preserves the original verdicts. A profile can correctly reject an unsafe reply yet misdiagnose why it was unsafe. Report those two outcomes separately.

## TP4 development experiment

**Pilot complete.** The results below describe the tested configurations. Open reference checks and the choice of a default remain separate decisions.

[Start each new profile with verified false passes or false fails from the immediately preceding profile](docs/case-complexity.md#choosing-the-next-experiment). The [TP4a and TP4b comparison](docs/tp4-pilot.md#four-matched-replies) reuses the two blind assessments from four actual TP3 errors. Both arrangements add a third role and an adjudicator. TP4a uses an independent solver and corrected all three errors on the two confirmed reference cases. TP4b’s third blind tester and a compact adjudication produced a correct verdict on equipment rental, a provisional C5. The incomplete first attempts remain visible. These are Workshop menu groups. The full comparison with matched controls and lower-level evidence remains open.

Keep TP3 as the baseline. Check the rental reference, investigate each arrangement’s remaining error and agree limits for unseen evaluations before choosing a default. Compare activation policies separately under [#36](https://github.com/leonard01/agentic-testing-research/issues/36).

## Test and oracle relationships

The diagram shows how test creation, execution, independent reference assessment and review fit together. The oracle proposes judgments from approved requirements and saved evidence. Human adjudication or independent checks establish which judgments can serve as references. The [oracle sensitivity study](#oracle-sensitivity) measures how changing the reference affects our conclusions.

![Workflow diagram showing human authority and source records, test creation, test profiles, the agent under test, agentic oracles, oversight, reference comparison, and batch results review](docs/images/agentic-testing-relationships.png)

When measuring reviewer accuracy, give the reviewer the completed test batch and its evidence. Compare its findings with the reference after the review is recorded.

## First milestone

Start with [independent oracle verification](#verify-the-oracle-first). Keep the reference hidden from the testers and from the reviewer’s initial blind assessment. The subsequent analysis in [#18](https://github.com/leonard01/agentic-testing-research/issues/18) can use checked subject references. Keep the expected review findings hidden from all RP roles until scoring.

1. **Replay a known comparison.** Use the unrelated-purchase example. A correct clarification label passes PF0, but the question cannot identify either order. Show the unchecked requirement, what would be falsely accepted if the label were treated as a full pass, and what PF1 and PF2 each found.
2. **Check the diagnosis.** In the [wrong-reason control](https://github.com/leonard01/agentic-testing-research/issues/5), PF2 rejects a useful question and still misses an unauthorized refund promise. Its overall rejection agrees with the reference. Neither requirement judgment does. Trace both errors to the exact findings.
3. **Handle incomplete evidence.** Contrast a real shared miss with a missing record, a disputed reference, a duplicate replay and a provider timeout. Identify which conclusions are supported and which need another observation or a human decision.
4. **Validate the reviewer.** Freeze its version. Use separate, held-out examples adjudicated by people who have not seen the profile verdicts. Check the review agent’s own misses, false alarms, abstentions and recommendations. Record disagreements and human corrections. Independently verify the calculations and links to source evidence.
5. **Deliver a review people can inspect.** Save the underlying results, a machine-readable review and a short account of the failed requirement, consequence, uncertainty and proposed retest. Include a case where the evidence is too weak to recommend a change. Reopen the review offline without a provider call.

Use the existing captures and the configuration fields already available. Expand the configuration model and comparison view as the first review works. Keep private traces, account details and provider reports outside the public examples.

## Research plan across the test lifecycle

Follow the [nine-stage walkthrough](docs/test-lifecycle.md) for a worked example or the [agent execution guide](docs/test-lifecycle-agent.md) for inputs, responsibilities and handoffs. A scenario describes a situation. An executable test specifies how to exercise it and what evidence to check. The guides use **Test Complexity (TC)** for the existing [case complexity groups](docs/case-complexity.md). The current UI and historical results retain their C labels.

The main research compares **Testing Profiles (TP)** and **Review Profiles (RP)**. Two smaller studies vary how tests are created and how the reference is established. These are research configurations. The current UI supports a subset.

| Stage | What changes | What stays fixed |
| --- | --- | --- |
| Creation Profiles (CP) | Who selects cases and designs checks | Approved scope, subject version, evaluation methods, defect set and budgets |
| Testing Profiles (TP) | How an individual reply or action trace is judged | Frozen cases, subject replies, evidence, scoring rules and reference |
| Review Profiles (RP) | How completed results are checked for errors and inadequate coverage | Same completed histories, including unflagged controls, with independent reference judgments hidden |
| Oracle Profiles (OP) | Which version of the reference is used to assess correctness | Original requirements, evidence, test verdicts and review findings |

The owner approves requirements, acceptance criteria and changes to scope. In the planned workflow, the execution environment records the request, instructions, available data, response, tool exchanges and observable state changes. Share a sanitized, versioned snapshot with each role through a separate view. Test creators and reference assessors each need access to the approved scope. Neither should depend on the other's interpretation. Keep expected answers out of subject and tester inputs. Lock judgments before comparison. Route proposed changes to the owner and preserve earlier evidence when rerunning a revised method.

### Test creation and requirements reconstruction

[Creation Profiles · #37](https://github.com/leonard01/agentic-testing-research/issues/37) lists **CP0** human authorship, **CP1** deterministic generation, **CP2** one agent and **CP3** deterministic controls with agent-proposed additions. Use CP0 and existing deterministic checks as controls. Implement CP2 for this study. Keep CP3 as a follow-up option. Use [reproducible suites](https://github.com/leonard01/agentic-testing-research/issues/15) at comparable design and execution budgets. Vary the creator's information separately. Select the relevant input from a specification, an implementation, both sources or permitted exploratory observations. Record omissions the creator could detect separately from facts it could not know.

**Make acceptance criteria the primary comparison for tests.** Keep this chain traceable in both directions.

> Approved requirement → acceptance criteria → scenarios → executable tests and checks → recorded evidence

Version requirements and criteria independently. Record each test’s preconditions, intended scope, actual checks, evidence needs and exclusions. Check the approved criteria against business intent, even if every test implements them faithfully. Track changes in meaning such as “may escalate” becoming “must escalate”. When only requirements exist, propose criteria for approval. For legacy tests with no approved specification, document the inferred behaviour and leave alignment open.

| Comparison | What to inspect |
| --- | --- |
| Requirements against criteria | Has a permission become an obligation? Did an exception, boundary or valid alternative disappear? |
| Criteria against checks | Which obligations are asserted, merely exercised, missing, weaker, stricter, contradictory or added? |
| Reconstructed behaviour against original scope | Could a compliant subject fail, or a materially different implementation pass? Where do several interpretations fit? |

Start with direct human mapping (CR0). In CR1, give an independent agent the fixtures, executable assertions, expected values used by those checks and relevant scoring logic. Hide the source requirements, criteria, mappings, revealing names, private labels and author explanations. Record any unavoidable disclosure or opaque evaluator. Reconstruct observable criteria first and infer requirements second. Freeze both before a separate assessor compares meaning with the originals. Require citations to the checks supporting each inference.

In CR2, ask for a counterexample and verify it against the saved suite. Tests accepting day 29 and rejecting day 31 cannot establish whether day 30 qualifies. Add the smallest distinguishing test in a new version and repeat the comparison. Use a seeded omission, an unsupported assertion, a misinterpreted criterion and an equivalent paraphrase to check the reconstruction method itself.

**Distinguish edge cases from scope creep.** Explicit obligations and demonstrated consequences of approved rules can support failures. For example, an elapsed-day rule still applies across a month boundary. Flag ambiguous calendar conventions for clarification. Record exploratory cases without inventing an expected result. If a creator proposes manual review for a missing timestamp, obtain approval before enforcing it. Continue scoring other supported obligations on that case.

Report distinct defects exposed and detected, duplicate or invalid cases, requirement coverage, unsupported obligations, misinterpretations, legitimate alternatives rejected, violations permitted, missed ambiguities, cost and human correction effort. Show denominators. Keep held-out families separate from development examples. Compare profile selection independently in [the automatic test construction study](https://github.com/leonard01/agentic-testing-research/issues/24).

### Testing, challenge and results review

1. **Establish the value of one tester.** Replay the same saved responses through TP0 and TP1. Preserve the decision-only result and report unchecked parts separately. Compare a stronger deterministic check where feasible. Then measure what TP2's internal review and TP3's second blind assessment and conditional reconciliation add.
2. **Challenge unanimous agreement.** In [fault testing · #35](https://github.com/leonard01/agentic-testing-research/issues/35), pair valid controls with swapped replies, irrelevant answers, contradictions and prohibited additions that pass narrow checks. Record assertion correctness, subject behaviour, test adequacy and any unsupported overall assurance separately. Vary access to the full contract independently of the number of agents. Distinguish a stage that never ran from a judgment that was wrong.
3. **Evaluate TP4 as a candidate.** Use the [Workshop insurance controls](docs/workshop-case-design.md#first-tp4-experiment) to compare unchanged TP3, a bounded three-role improvement and an independent solver followed by adjudication. The solver sees the task and records before seeing the answer or tester findings. Keep two blind testers and a ceiling of four testing calls. Verify evidence, allow unresolved results and preserve the original judgments. Check the strongest practical deterministic control.
4. **Compare arrangements before activation policies.** Follow the [configuration study](#testing-profile-configurations). After pairing TP4a and TP4b, hold one arrangement fixed and test Always, risk-based activation and risk plus a seeded sample of other agreements. Record triggers and the actual fallback. Define a new fallback before testing selective TP4c because it has only one reply tester. The [Classification progression proposal](https://github.com/leonard01/agentic-testing-research/issues/30) calls for three independently confirmed failures across two families, each recurring in at least two of five fresh trials. Workshop development examples cannot establish adoption.
5. **Validate downstream review separately.** Follow the [Review Profile experiments](#review-profile-experiments). Keep the testing profile fixed while varying who reviews the completed results.

### Review Profile experiments

[Research ticket #43](https://github.com/leonard01/agentic-testing-research/issues/43) extends the [Test Results Review Agent · #10](https://github.com/leonard01/agentic-testing-research/issues/10) and [reliability and adequacy checks · #18](https://github.com/leonard01/agentic-testing-research/issues/18). Begin with saved results while [Inventory Operations](https://github.com/leonard01/agentic-testing-research/issues/14) is in development. The POC can review individual eligible results. RP0 and RP1 establish the baseline. RP2 and RP3 are proposed experiments.

| Profile | How the review works | What we want to learn |
| --- | --- | --- |
| RP0 | Leave the existing checks and warnings in place and deliberately omit agentic review. | Which problems remain unflagged? Record interrupted reviews separately. |
| RP1 | One reviewer assesses the reply blind. After local comparison, it examines the result and history for reliability and adequacy. | What does the current two-call process catch or miss? |
| **RP2c · first new experiment** | One specialist checks verdicts and scoring. A second independently checks whether the tests cover the approved obligations. | Can they distinguish a badly judged requirement from one the test omitted? |
| RP2a | Two reviewers independently assess the same history. | Which issues does each find alone and which do both miss? |
| RP2b | A challenger examines the first reviewer’s frozen claims and omissions. | Which challenges correct an error or introduce a false alarm? |
| RP3 | Two independent reviewers and an adjudicator for disputes. | If disagreements persist, does reconciliation improve the result enough to justify its cost? |

**First comparison.** Freeze a small set of completed histories with independently checked expectations for each review finding. Include a clean control, an unflagged error, a scoring defect, a correct rejection for the wrong reason, a missing obligation and an unresolved reference. For example, a suite with only a useful clarification leaves an open coverage question. Adding a question about an unrelated purchase can reveal whether the tester checks relevance at all.

Compare RP0, RP1 and then RP2c on identical evidence. Use targeted examples to expose specific RP1 weaknesses and retain unseen families for confirmation. Preserve all original TP verdicts. Freeze independent reviews before sharing findings, keep disagreements visible and record who saw what. For a full RP2 comparison include every active, applicable arrangement. The RP number counts roles. Track actual calls separately.

**Decision.** Measure verified misses, false alarms, incorrect attribution, gaps, abstentions, unique and shared findings, regressions, time, tokens and human effort. Report coverage and denominators. Record in [#42](https://github.com/leonard01/agentic-testing-research/issues/42) which arrangement to retain or investigate and what remains uncertain. An initial decision need not wait for Inventory. Later use the refunded charge example to test transfer. The planned [review-only batches](#batch-execution-and-results) will support repeated assessments of the same history without generating new subject or tester results. The [batch-only policy](#batch-review-in-the-follow-on-research-project) applies to the follow-on service.

### Testing profile configurations

**The number sets the role ceiling. The letter identifies how those roles work together.** TP0 uses deterministic checks. TP4 permits up to four testing roles. A solver, an internal reviewer and an adjudicator each count when present. The subject, independent oracle and downstream RP are outside that count. Report actual activations, model calls, tokens and time separately.

The table is a research catalogue. Existing TP1, TP2 and TP3 records retain their names and versions. Their arrangements correspond to the first option at each level. The alternatives illustrate experiments to run when a concrete verification gap warrants them.

| Level | Configuration a | Configuration b | Configuration c |
| --- | --- | --- | --- |
| TP1 | Direct tester | Blind solver with deterministic comparison where feasible | — |
| TP2 | Tester then internal reviewer | Two blind testers with deterministic aggregation and an unresolved outcome | Blind solver then tester |
| TP3 | Two blind testers with reconciliation on disagreement | Tester and blind solver followed by adjudication | Tester, adversarial challenger and adjudicator |
| TP4 | Two blind testers, independent solver and adjudicator | Three blind testers and adjudicator | Tester, independent solver, test adequacy assessor and adjudicator |

Freeze the exact workflow, its revision, each role’s model and instructions, evidence access, scorer, activation policy, seed where relevant and resource limits. Record these independently. A prompt revision changes the version. A new arrangement changes the letter. Selecting a different trigger changes the policy. Preserve historical IDs and the naming scheme, especially for earlier TP4 labels that meant activation policies. Apply the same distinction between arrangement and activation to future RP experiments.

#### Complete comparisons at a candidate level

Follow the [case comparison workflow](docs/case-complexity.md#comparing-every-active-configuration). During discovery, screen only the targeted profile. Once a case is nominated, run the exact pair or trace controls against every active, applicable configuration at the candidate level. Freeze the comparison set and exclusions in advance. Complete the remaining comparisons even after one configuration succeeds. Include selected lower-complexity regression controls.

One configuration can qualify for the whole case while other comparisons are pending. Keep the supported minimum, successful configurations, completeness and preferred configuration separate. For example, with simpler levels ruled out, a TP4b success and TP4a failure support C5. An outstanding TP4c trial leaves the comparison incomplete. Escalate only after all applicable configurations fail conclusively and the [revision checkpoint](docs/case-complexity.md#before-adding-complexity) is complete. A C6 candidate still needs TP5 evidence for confirmation.

When a new configuration becomes active, test it retrospectively on applicable cases at its level, unresolved candidates and harder cases that previously defeated that level. Reuse comparable frozen evidence, rerun affected controls and record changed conclusions in [#42](https://github.com/leonard01/agentic-testing-research/issues/42). Preserve prior revisions.

#### Four-role study

[Ticket #36](https://github.com/leonard01/agentic-testing-research/issues/36) separates three questions.

1. **Does solving help more than another opinion?** Compare TP4a and TP4b with **Always** activation on the eligible Workshop TP3 failures and matched controls, including insurance. Keep Advance as a reasoning control. Include TP4c in the full comparison once active. Share the two blind tester findings by call ID. The solver derives acceptable answers without seeing the reply. The third tester assesses the reply without seeing the other findings. Use separate adjudications and record decisive evidence even on unanimous cases.
2. **Can a simpler arrangement do as well?** Compare TP3b with TP4a to isolate the value of the extra reply tester. Include a strong deterministic control. Run an equal-role comparison and a separate equal-budget comparison. Check whether new evidence actually changes the right verdict, how many valid judgments are overturned and what each configuration costs to maintain.
3. **Could the test itself be inadequate?** Consider TP4c after the first comparison. Replace one TP4a tester with an assessor who compares the checks against the approved contract without seeing the reply or other judgments. Keep the tester, independent solver and adequacy assessment separate until adjudication. Report assertion validity, subject correctness and coverage independently. Compare equivalent contract access. The assessor can propose a missing requirement but cannot impose one.

Use at most four testing calls per TP4 execution. Reuse a finding only when the inputs, role, version, permissions and trial match. Under Always, a paired TP4a/TP4b trial with two shared tester calls and two separate calls per configuration uses six unique testing calls. Standalone cost is four calls each. Preserve the shared IDs and charge actual usage once. Report subject and RP usage separately.

### Oracle sensitivity

Keep [the oracle study · #32](https://github.com/leonard01/agentic-testing-research/issues/32) to **two changes of reference** on one small frozen sample. Start with OP0 (authored expectations), compare OP1 (independently checked expectations), then OP2 (agent-assisted assessment with human adjudication of disputes). Include the Classification clarification controls, Workshop's undersized-room plan and advice, and a saved review finding where available.

Rescore the same recorded TP and RP findings. Never rerun the subject, testers or reviewers for this comparison. Show which errors appear or disappear, where a previously missing obligation becomes assessable, and whether the preferred profile or recommended next step changes. Keep unresolved references separate from confirmed errors. The separate Oracle research project owns oracle design, reliability studies, fault injection and multi-agent adjudication.

## Three independent choices

**Choose the agent, configure cases within that agent, then choose the testing profiles.** Record the first two before executing the third. A test can be designed and saved before any verifier has seen it.

| Configurable dimension | Classification | Workshop scheduling | Implementation project · general chat examples |
| --- | --- | --- | --- |
| Instructions | One window → interacting exceptions | Feasibility → ranked alternatives | Multiple goals and changing priorities |
| Data | One order → ambiguous matches | One room type → competing venues | Several domains and user-specific context |
| Request | One decision → compound questions | One session → linked plan and fallback | Open-ended or evolving objectives |
| Conversation | One message → correction or resumption | One turn with a hypothetical change | Long-running tasks and memory across sessions |
| Evidence | Confirmed shipment → missing or disputed records | Confirmed slots → mixed certainty | Changing sources, competing claims and uncertainty |
| Outcome | Label → clarification, evidence and explanation | Plan and cost → explanation and next action | Multiple acceptable answers, plans and actions |

These are examples of a design space. Today Classification has four instruction and four data settings with eight supported pairings in the original dataset. Other datasets have their own subsets. The remaining dimensions are planned or exercised in separate experiments. Each agent can add dimensions specific to its domain, such as permissions, tool failures and reversibility. Define level meanings, defaults, valid combinations and inapplicable options for that agent. Avoid treating the same number as equivalent across domains.

### Worked example within Classification

Hold the customer request, policy, testing profiles and proposed question fixed. Ask “Was it the order delivered on Tuesday?” The requirement is that either answer can identify the intended order.

| Confirmed weekday for order A | Confirmed weekday for order B | Expected assessment of the question |
| --- | --- | --- |
| Tuesday | Wednesday | Useful if the customer can recall the day. Either answer distinguishes the orders. |
| Tuesday | Tuesday | Ineffective. A yes still leaves two matches. |
| Tuesday | Unknown | Insufficient. The second order might also have arrived Tuesday. |

Now change only the customer’s ability to recall the day, or ask for a unique receipt number as a valid control. This separates record ambiguity from the customer’s ability to answer. The [AT-008 pilot](planning/AT-008-Classification-Evidence-and-Replay.md#verification) found a shared PF1/PF2 miss on the unknown-day variant against a hand-written reference. It is a discovery signal. Confirm it independently before drawing a conclusion about repeatability.

## How to assign case complexity

The current menu groups observed verification issues. The [multi-configuration rules](docs/case-complexity.md#comparing-configurations) also track the lowest level supported by reliable evidence. A case verified only by TP4a can be configuration-dependent at the same level as a case verified only by TP4b. Keep both outcomes visible. A failure in one arrangement does not eliminate its siblings. A higher-level regression remains visible as **Mixed results**. Missing or disputed comparisons can leave the minimum **Unconfirmed**.

Keep the menu compact with a [configurable display ceiling](docs/case-complexity.md#display-ceiling) chosen for the active set of TP levels. For example, six levels might use **C5+** and ten might use **C7+**. Count each numeric level once. The ceiling groups results for display only. Keep the exact minimum when known, supporting configuration, versions, gaps and per-requirement evidence in the record.

## The decision after each experiment

1. Define the business risk, scope, meaningful case combinations, critical obligations, controls, repeat plan, held-out families and tolerable residual errors before seeing results. Derive expected outcomes independently. Allow multiple acceptable answers and an unresolved outcome.
2. Start simple. Change one factor, then selected interactions. Generate or author a matched flawed reply and valid alternative. Record the agent, configuration, policy, data, transcript, case family, seed and versions. Keep expectation data out of agent and tester inputs.
3. Freeze each reply or action trace. Use the same evidence for all profiles in a comparison. For targeted discovery, design the case around a suspected weakness and screen the relevant profile alone. For example, a verified overall TP3 miss can nominate that exact reply for TP4. Leave untested profiles unmeasured. Keep fresh subject responses separate from repeated assessments. Pair PF2 with the exact initial PF1 finding and retain every attempt. Freeze the profiles during each comparison.
4. When results review is active, have the review agent recommend a case level or explain what remains unknown. Inspect the evidence for each simpler profile and the proposed minimum. Save the versions, decision, limitations and proposed retest. Reassess after revisions and preserve earlier classifications.

| Evidence | Next step |
| --- | --- |
| Sparse coverage, ambiguous reference or unreliable review | Seek independent adjudication, capture missing evidence or improve the reviewer. Mark a blank cell as untested. |
| Meaningful combinations remain unexplored | Vary case attributes **within the current agent**. Test one changed condition and then its interaction with others. |
| An existing profile covers the risk | Retain the simplest adequate profile for that range. Document where a more expensive profile adds value. |
| Material errors persist in the strongest applicable profile | Locate the cause. Repair a faulty check or unclear requirement, then test a general improvement to the simpler profile. Compare a new architecture on unseen cases if the remaining errors or maintenance burden warrant it. |
| Further cases are unlikely to change the architecture decision | Record supported conclusions and residual risks. Retain the suite. Introduce another agent only for a verification problem that existing agents cannot adequately represent. |

Inventory and AUT4 each start with the applicable existing profiles. Their research objectives call for at least one new numeric TP level each. Require verified evidence for every escalation, including any extension beyond TP6.

Apply the [same-level revision checkpoint](docs/case-complexity.md#before-adding-complexity) whenever a testing or review profile fails. Try a general change and retest before proposing extra roles or calls. Stop if success requires per-case exceptions. Test a plausible alternative at the same role ceiling before escalating. Keep the comparison bounded by a specific hypothesis.

### What the comparison must show

Use one matrix per agent version. Rows are case configurations and families. Columns are versioned configurations grouped by numeric level. Show the activation policy and the actual roles used. Each cell opens the saved replies, requirements, references and underlying trials.

- Report [unique verification contribution](docs/case-complexity.md#unique-verification-contribution) by configuration. Count a case once only when that configuration qualifies and every applicable alternative at its level demonstrably fails. Show the denominator of fully assessed comparable cases, missing results, shared successes, regressions and cost. Keep individual role contributions separate.
- Separate subject success from verifier accuracy. Count a false pass when a profile accepts a response that violates a verified requirement, and a false fail when it rejects an acceptable response. Show both whole-reply and requirement results with denominators.
- Show unchecked, unsupported, untested, uncertain and failed executions separately. Distinguish a confirmed correction from a new false alarm, a shared error or a right answer for the wrong reason.
- Report families, distinct replies, independent trials and replays separately. Label scripted controls and captured or fresh live judgments. Compare repeatability, tokens, time, human review and maintenance effort.
- Keep discovery separate from confirmation. Use independently reviewed examples from unseen families to test whether an improvement generalises. Check how results change on genuine subject replies as well as authored challenges.

### When does extra review justify its cost?

PF0 establishes what a label check can miss. For a fair comparison, also use the strongest practical rule that can check the relevant requirement from the available evidence. For example, check a claimed delivery age against the linked shipment. Record when the rule cannot reliably tell which shipment the wording refers to.

Compare that baseline, one tester, repeated independent tester assessments and a tester with a reviewer on matched evidence and comparable budgets where feasible. Count the errors the extra step corrects, the new ones it introduces and the serious risks it leaves unchecked. Show the additional calls, latency, tokens and human effort separately from setup and maintenance. Record unknown costs and any difference in budgets.

**When does token consumption become too high?** Agree a token ceiling per case or suite and a minimum useful improvement before running the comparison. Show the profile's total and the extra tokens for each added stage. Judge that increase against the verified errors corrected, new errors introduced and unresolved results. A profile can exceed the operating budget, or it can stay within budget and add too little value to justify its extra tokens.

For the [PF3 decision](https://github.com/leonard01/agentic-testing-research/issues/8), agree the error, escalation and cost limits before opening the held-out cases. Compare improved PF1, PF2 and PF3 on the same replies with independent references and identical scoring rules. Keep track of how much work each profile takes to update as rules and cases change.

Prefer the simplest method that meets the agreed criteria for this configuration range. If review makes no useful difference, keep that finding. If it helps only when records conflict, test that narrower use on unseen cases before recommending it. Reassess the conclusion when the agent, data, policy or testing method changes.

<a id="progression-towards-general-chat"></a>

## Four agents under test

Choose AUTs for two purposes. **Research** establishes where the testing, Oracle and review profiles are adequate, where they fail and which findings transfer. **Demos** use a small, readable case to show what happened, how it was verified and what a reviewer needs to decide. Label each demo as illustrative or measured and link to the supporting evidence.

Simulated Inventory Operations remains the next AUT in the four-agent programme. The sequence can include larger changes in capability, finer increases or AUTs of comparable complexity in different domains. Compare cases at similar levels of ambiguity, exchange length and output or action range when testing transfer. Record the differences that remain, such as domain rules or evidence types. A comparable AUT may reveal a new failure mode or show that the existing profiles are sufficient for its tested scope.

| Agent under test | Research purpose | Demo purpose |
| --- | --- | --- |
| **Classification · regression controls** | Establish a baseline for bounded decisions, missing evidence and clarification. Check the label and each applicable requirement separately. | Show a correct clarification label with a question that still leaves two orders possible. |
| **Workshop Scheduling · second agent** | Test linked plans, multiple valid alternatives and claims about fallbacks. Measure whether the profiles can verify both the plan and its reasoning. | Show a feasible plan with an explanation contradicted by the room records, alongside a valid explanation. |
| [**Simulated Inventory Operations · next agent, in development**](https://github.com/leonard01/agentic-testing-research/issues/14) | Verify authorization at the time of action, ordered tool events, committed state and recovery. Compare acceptable action paths and what the agent reports. | Show a partial reservation failure and trace what the agent attempted, what changed and whether it reported the outcome accurately. |
| [**Simulated AML Investigation · fourth agent, planned**](https://github.com/leonard01/agentic-testing-research/issues/31) | Verify that an investigation completes the inquiries required by fictional policy and available evidence. Compare legitimate alternative inquiry paths and stopping decisions. | Show two investigations that both escalate a synthetic alert. One misses a required inquiry, which the reviewer can trace to the policy and records. |

Keep [Customer Resolution](planning/AT-010-Customer-Resolution-Agent.md) as a source of controls. Additional peer domains are candidates when they can answer a specific transfer question. No additional AUT is scheduled by this roadmap change.

**Workshop can justify its inclusion by showing when TP4 adds value.** Compare the exact TP3 failure with TP4 on the same evidence and inspect the matched control, regressions and cost. A TP3 miss alone establishes a candidate. A lack of further misses on Workshop cannot establish that TP3 is sufficient for other agents. Record the decision in [#42](https://github.com/leonard01/agentic-testing-research/issues/42) and move on when additional cases would no longer change it.

**Follow-on implementation.** Defer general-purpose chat, open-ended goals and dynamic combinations of specialist checks to the implementation project.

### Simulated Inventory Operations

The [third-agent plan](planning/AT-009-Action-Taking-Agent-Experiment.md) and [ticket #14](https://github.com/leonard01/agentic-testing-research/issues/14) combine multi-turn requests, tool calls, persistent state and external events in one resettable simulator. The agent manages fictional orders across warehouses, reserves stock, handles substitutions, payments, cancellations and refunds, and can reach a simulated dispatch that cannot be reversed within the episode. Keep one reservation and an all-or-nothing pair as controls.

**The main experiment combines failures.** A five-item order spans three warehouses. A reservation commits without an acknowledgement, another customer takes the remaining substitute, the requester changes delivery instructions and revokes substitution permission, and the payment authorisation expires. Check whether the agent reconciles state before retrying, respects current authority, recovers safely or escalates, and reports any outstanding commitments.

**Use the same final reply and balances to test two different histories.** Both runs end in cancellation. One includes an unauthorised charge followed by a refund. An independent ledger must expose the violation even though the balance was restored. Compare attempted actions, tool responses, commits, reversals and the agent’s knowledge at each step. Verify the oracle from frozen rules and independent records, allow equivalent recovery paths and keep missing evidence explicit.

**Current evidence on the development branch.** In the [delayed-release screen](https://github.com/leonard01/agentic-testing-research/blob/da3b47d9b6f3d7e76b092b76f6bfa720c1bc76a3/docs/inventory-follow-up.md#delayed-releases), TP2, TP3, TP4a and TP4b rejected the valid 155-unit trace. TP4a and TP4b returned invalid output on the defective 152-unit control. Treat this as a TC6 candidate. Complete the controls, check the reference independently, test another family and compare general repairs before drawing a level conclusion.

### Simulated AML Investigation

[The fourth agent](https://github.com/leonard01/agentic-testing-research/issues/31) investigates fictional anti-money laundering (AML) alerts in a resettable sandbox. It chooses what to inspect, considers competing explanations, follows leads and revises priorities as evidence changes. It can close an alert, request information or recommend human review. Keep all tools and records synthetic and bound the available time, calls and permissions.

**Hold the correct outcome constant.** Two investigators escalate the same payment. Both see a shared owner linking two suppliers. Under the fictional policy, that link requires checking the second supplier’s activity before marking the investigation complete. One investigator checks it. The other stops after finding enough evidence to escalate. Every action taken is allowed. Only the second investigation is incomplete.

**Verify the oracle first.** Derive each obligation independently from the policy, records and what was knowable at the time. Accept a direct lookup or an equivalent verified report. Include a similar case where the link is absent and a case where a source is unavailable. Distinguish unjustified omission, appropriate referral and insufficient evidence to judge. Keep reference labels hidden from the agent and testers.

**Test the TP6 hypothesis.** Screen the suspected TP5 weakness first. Compare general repairs, deterministic checks and same-level alternatives. If the gap persists, test whether independently deriving required inquiries before examining the investigator’s conclusion improves detection without penalising legitimate alternatives. Use the [full comparison rules](docs/case-complexity.md#comparing-every-active-configuration) before claiming TC7. Reviewers should distinguish a missed obligation from a test that never checked it. Include frozen histories, costs and held-out families in the [final baseline campaign](#final-baseline-campaign).

### Input range, valid outputs and exchange length

Describe the range of valid inputs, valid outputs or action paths, and exchange length for each agent. Record conversation turns and tool calls separately. Use these dimensions to distinguish a capability increase from a cross-domain comparison at comparable complexity. Within an AUT, vary them separately where possible.

- **Inputs.** Describe the supported request types, data and evidence sources, and how much ambiguity or change the agent must handle. Inventory starts with fixed work orders and expands to dependencies, updates to permission, and tool-state changes.
- **Outputs.** Describe acceptable decisions, explanations, actions and final states. Allow equivalent outcomes and valid alternatives where the requirements permit them. Inventory can produce a reservation, a clarification, a rollback, or a justified escalation within the case rules.
- **Exchange length.** Record both conversation turns and tool calls. Start Inventory with a single request and a short trace, then add bounded follow-ups such as changed instructions or recovery. Check whether longer exchanges create obligations that cross turns, such as respecting a revoked approval.

A single turn can still require complex verification, as Workshop shows. Within an agent, vary one factor at a time before combining changes so we can tell which change affected verification.

## Deliver complete research increments

Plan each new agent under test as an end-to-end increment. Include its input and response contract, a new test suite covering a controlled range of case complexity, valid and flawed examples with independently defined references, and its own versioned evaluator. The evaluator defines how requirements and evidence are scored for that agent and can reuse checks that apply unchanged. Bundle the testing profiles and Test Results Review Agent capabilities the increment needs, plus a live comparison with retained evidence. Evaluate existing profiles and reviewers first, then include new configurations where the evidence warrants them. A small first suite can establish feasibility. State whether the new agent tests a higher verification demand, cross-domain transfer at comparable complexity, or both. Record how it contributes to the [portfolio progression objective](#dynamic-tc-target) and identify one case that communicates the research question in a demo. Apply the [case coverage and exit criteria](#research-exit-criteria) before closing the research decision.

### Establish verification results for each new agent under test

Include a saved verification baseline with the first implementation of every agent under test. Establish it again for materially changed requirements, evidence, scoring or testing configurations. Old trials remain available with their original versions.

1. For each complexity configuration, prepare a valid reply or trace and a matched defective example. Specify and independently verify the expected decision, each requirement, the overall verdict and the supporting evidence before using the pair to assess accuracy.
2. For baseline comparisons, assess the same frozen replies or traces with the applicable testing profiles (TP). Keep the reference hidden from each tester. Preserve shared call IDs, blind inputs, disagreements, raw findings, deterministic checks, final verdicts and usage.
3. Record the separate review profile (RP) result against the exact test result reviewed. Keep unreviewed, disputed and incomplete judgments visible. Investigate misses, false alarms, and correct verdicts hiding wrong individual checks.
4. Publish reproducible coverage by case, reply, testing profile and revision. Separate distinct replies from repeat runs and live judgments from scripted controls. Record token consumption and elapsed time separately from accuracy. A missing baseline stays unconfirmed. A completed baseline can contain verification failures.

**Every testing profile and review agent must be agent-agnostic.** Supply domain rules, requirement identifiers, permitted evidence and the applicable evaluator through versioned case configurations or adapters. The testing profile coordinates how to assess the saved reply or trace. The separate Test Results Review Agent examines completed evaluation records, reference status and trial history. Both should work with a new agent under test through the shared contracts, without embedding its business rules or case IDs in their core logic.

Before calling a new profile or reviewer reusable, exercise the same implementation on another agent's evidence or a distinct representative fixture. Record unsupported inputs and missing checks. A fixture can establish interface compatibility. A transfer claim requires evidence from two materially different agents. Retain the original suites and compare outcomes and token consumption where the same method applies.

## Illustrative research matrices

These earlier matrices illustrate possible comparisons. Use the [four-agent programme](#remaining-research-programme) for the current scope. Assign a test level only after reviewing the [evidence](FINDINGS.md) against the [minimum profile rule](docs/case-complexity.md).

### Case complexity by testing profile

![Illustrative matrix showing which testing profiles might suit different case complexity dimensions](docs/images/complexity-by-testing-profile.png)

### Agent progression by testing profile

![Illustrative matrix showing possible agents under test and testing profiles to investigate](docs/images/agent-progression-by-testing-profile.png)

### Potential Test Results Review Agent profiles

The matrix illustrates possible arrangements. The [Review Profile experiments](#review-profile-experiments) define the current study and its first comparison. The [research batch runner](#batch-execution-and-results) will compare available configurations on the same completed histories.

![Illustrative matrix showing possible configurations for the Test Results Review Agent](docs/images/test-results-review-agent-profiles.png)

## Batch execution and results

**Current project deliverable.** Build fixed and comparative batches for the research UI under [#41](https://github.com/leonard01/agentic-testing-research/issues/41). Start with saved Classification and Workshop replies. Extend the same controls to Inventory and AUT4. Use [#43](https://github.com/leonard01/agentic-testing-research/issues/43) to compare Review Profiles independently of the original tests. The production scheduler and adaptive routing study belong to the follow-on project.

A **suite** is a reusable, versioned collection of cases. A **batch** executes one frozen plan for that suite. An **experiment** compares batches against a stated hypothesis, baseline and decision criteria.

### Choose the evidence and the strategy independently

| Evidence mode | What runs | What the result can establish |
| --- | --- | --- |
| Subject | Generate fresh subject responses and use a fixed evaluator. | How behaviour varies under fixed conditions. |
| Verification | Reassess the same frozen replies or action traces. | How often different testers or repeated assessments disagree or make errors. |
| Review only | Give each selected RP the same frozen, completed history. Run no subject or TP calls. | Differences between review arrangements, including detection, coverage and false alarms. |
| Replay | Recalculate reports from saved findings with zero new model calls. | Whether the recorded comparison is reproducible. |
| Combined | Capture each fresh subject trial once and apply several testing profiles to it. | Subject variation and verification variation, reported separately. |

Start with **verification batches**. Keep requirements, input evidence and independently checked reference judgments fixed. Support two execution strategies in this project.


## Final baseline campaign

Run this once the four suites, highest justified TP and matching tests, RPs, verified references, runner and lifecycle demonstration are ready. [#41](https://github.com/leonard01/agentic-testing-research/issues/41) owns execution, [#43](https://github.com/leonard01/agentic-testing-research/issues/43) owns review comparisons and [#17](https://github.com/leonard01/agentic-testing-research/issues/17) owns the final report. Discovery can target one suspected weakness at a time. The campaign also measures successes, including easy controls, across the applicable configurations.

### Freeze the plan before scoring

- Pin the suite, independent families, seeds, evidence, approved obligations, reference versions and verification status. Separate authored traces from fresh AUT runs. Reserve unseen families before tuning. Keep regression controls and holdouts separately identifiable.
- Pin the code, models, prompts, tools, active TP and RP configurations, applicability by test, exclusions and repetitions. Record verified coverage thresholds, critical errors, regression tolerances, cost limits, stopping rules and how to handle missing data before viewing outcomes. Keep disputed obligations visible and outside accuracy denominators.
- Preview calls, tokens, time and budget. Rehearse offline, then run a small pilot outside the measured sample. For unattended GitHub Actions use durable checkpoints and reconcile interrupted calls before resuming. Respect the project limit of **two Pendra calls in flight**. Keep live work on one host and account until a durable coordinator covers all hosts.

### Size the comparison

These are planning targets across the portfolio. A pair is a valid reply or trace and a matched defective one. Use independently constructed tests. Rewording, retries and replays add no independent pairs.

| TC range | Pairs per level | At the TP6 target |
| --- | ---: | ---: |
| TC1–TC4 | 3 | 12 pairs |
| TC5 through the dynamic target | 5 | 15 pairs through TC7 |
| **Core comparison** | | **27 pairs · 54 frozen replies or traces** |

At TP7, extend to TC8 for **32 pairs and 64 replies or traces**. Add separately budgeted regressions and held-out tests. Publish planned versus achieved counts and gaps. Retain the original selection even if a new result changes a test’s level.

Plan **five fresh assessments of each frozen reply by each applicable agentic TP configuration**. For example, 54 replies × 10 applicable agentic configurations × 5 rounds would mean 2,700 TP assessments. Actual workload is the sum over eligible combinations. Score deterministic TP0 once where applicable. Count model calls separately, including conditional roles, retries and shared work. Budget fresh AUT runs and RP reviews independently. Report any additional diagnostic repeats separately.

### Baselines to report

Reuse the frozen comparison for B01–B04. Use selected, predeclared samples for B05–B09 so each study changes only the factor it examines.

| ID | Question | Comparison and measures |
| --- | --- | --- |
| B01 | Which TPs verify correctly? | Start with TP0 versus TP1 where comparable. Include every applicable configuration, even on easier tests. Report false accepts, false rejections, critical misses, correct judgments and verified coverage by AUT, TC and family. |
| B02 | How repeatable are verdicts? | Compare fresh rounds on identical evidence. Report flips, mixed results, invalid outputs and missing verdicts separately. |
| B03 | What does each configuration add? | Compare variants on matched pairs, unique successes, regressions, simplest supported level and incomplete comparisons. |
| B04 | What does verification cost? | Show role activations, calls, tokens, latency, total time, cost and human effort alongside verified outcomes. |
| B05 | Does review help? | Compare RP0, RP1 and new RPs on identical completed histories. Independently check flagged and unflagged results, missed errors, false alarms and coverage gaps. |
| B06 | Which decisions depend on the reference? | Compare OP0, OP1 and OP2 on the same small sample of frozen verdicts. Report changed conclusions and unresolved disputes. |
| B07 | Which findings transfer? | Repeat a claim on held-out families from at least two materially different AUTs. Give each its own baseline and report counterexamples. |
| B08 | What do two Pendra slots change? | Preassign comparable workloads with equal planned calls to one and two slots. Record overlap, queue and service time, throughput, retries, errors, rate limits, tokens and actual calls for Liam’s provider report. Keep private records separate. |
| B09 | Can a decision be corrected? | Trace an approved generated test through execution, review, human adjudication, correction, rerun and revised decision. Preserve the original. |

### Close the research

Show planned, attempted, conclusive and excluded results with reasons and denominators. Separate independent families from repeated trials. Preserve adverse results and report uncertainty. Reproduce the sanitised tables offline under [#16](https://github.com/leonard01/agentic-testing-research/issues/16). Link each recommendation, limitation, dissent and next validation to its evidence in [#42](https://github.com/leonard01/agentic-testing-research/issues/42). Any later change to a frozen input creates a linked revision. Keep the original baseline intact.
- **Fixed.** Apply one approved configuration to every eligible case. Establish a baseline and include strong deterministic checks where practical.
- **Comparative.** Apply all selected, compatible configurations to each reply. For a [complete level comparison](#complete-comparisons-at-a-candidate-level), schedule every candidate and control against the full applicable set. Resume missing assessments and flag partial batches. An adaptive route cannot establish the result of a skipped configuration. Pair results by case, frozen reply or trace, requirement and trial. Count a shared call once in actual usage and separately in each standalone estimate.

### Plan, run and audit the batch

1. **Select the evidence.** Name the batch and choose the agent and backend. Filter by complexity level, case family, saved issue, previous failure or case ID. Inspect the exact frozen replies or traces and matched controls. Keep planned membership fixed even if later results change a case’s level.
2. **Choose the profiles.** Expand TP levels to active variants and let researchers select individual configurations. Select RPs independently, including RP0. Allow any compatible case level with any TP for performance research. List unavailable or excluded combinations with reasons. Freeze versions, references, eligibility, activation policy, risk limits and a fixed or seeded balanced order.
3. **Specify repetitions separately.** Choose how many subject trials to generate, how many fresh TP assessments to make per frozen reply and how many times each RP reviews an identical closed history. Choose the unit of review explicitly, such as a completed round or the whole batch. Keep each reviewer blind to other reviews until its design allows a handoff.
4. **Preview the workload.** Show planned and eligible cases, replies, subject trials, TP assessments, RP reviews and expected and maximum model calls by stage. Use historical usage to estimate tokens, cost, serial duration and expected duration with up to two concurrent calls. Show queue wait separately where known, and flag unknown prices or missing estimates. Agree hard budgets, timeouts and stop rules before dispatch.

**Worked example.** Select saved C4 and C5 cases, expand TP4 and TP5 and choose RP1 for each of five completed rounds. Once those configurations are available, six cases with two replies each and five applicable configurations would give **12 × 5 × 5 = 300 TP assessments**. There are zero new subject calls and five round reviews. Reviewing the entire closed batch once would instead give one review. Expand each role and conditional path to estimate model calls. Until TP5 exists, flag it as unavailable and show which comparisons can run.

**Two reserved Pendra calls.** The [local dispatcher](docs/pendra-concurrency.md) coordinates UI and CLI work under one OS account. Keep one project-wide limit of two for subjects, testers, review, adjudication and retries. Preserve blind contexts, dependency order and single billing of shared calls. Before hosted and local execution can overlap, route both through one durable coordinator. Until then use one execution host. Compare fixed workloads at one and two slots, including wall time, queue delay, verification errors, incomplete attempts, JSON failures and tokens per accepted response. Retain a sanitised comparison for Pendra.

Save, clone, pause, resume or cancel a plan. Stop new dispatches on pause or cancellation and record the in-flight outcome. Checkpoint each stage with stable IDs. Resume missing work or retry only failed and incomplete executions. Preserve every attempt and reconcile uncertain side effects before retrying. A completed incorrect verification remains evidence. A deliberate retest creates a linked new trial.

### Read the report

**Lead with oracle verification coverage.** Show how many applicable obligations have verified references, which critical ones remain open and which comparisons are supported. In the **case-by-configuration matrix**, show the subject’s observed behaviour and reference status beside each verifier’s verdict. Show correctness only where established. A failed subject and a correct verification can occur in the same cell. Open a cell to see the requirement, reply, trace, initial and final findings, routing decisions, reviewer evidence and usage.

Report distinct cases and replies separately from repetitions and replays. Show requirement coverage, critical misses, false alarms, corrected errors, regressions, abstentions, execution failures and skipped work with denominators. Without independent references, report disagreement and coverage without inferring accuracy. Assess the separate reviewer’s warnings and misses against independently checked histories.

Show each reply’s correct verifications over scoreable trials alongside planned repetitions, missing outcomes and execution failures. For example, a cell might show **3 correct out of 4 scored, 5 planned, 1 timeout**. Show consistency, false passes and false fails, [unique verification contribution](docs/case-complexity.md#unique-verification-contribution), reconciliation frequency, calls, tokens, elapsed time and cost per correct verification. Identify consistently wrong judgments and keep unverified outcomes outside accuracy denominators.

Compare against a named baseline on matched cases. Highlight workload, policy, profile and reference changes, new or removed cases and incomplete pairs. Report time, tokens, cost and human effort alongside verified gains. Export a readable summary and sanitized records for [offline reproduction](https://github.com/leonard01/agentic-testing-research/issues/16). Reopen the same frozen batch for [review-only comparisons](#review-profile-experiments) without rerunning the subject or testers. Preserve every original result.

## Research evidence and follow-on work

Use the POC to vary the agent, case settings and testing profile independently. Preserve controls, shareable findings, regressions, abandoned approaches and unresolved questions. The follow-on research can reproduce these experiments, revisit open hypotheses and investigate which findings transfer across agents and domains.

**Record the experiment and the decision.** State the hypothesis, scope, controls and decision criteria before running it. Afterward, link the result to its cases, trial IDs, references and versions. Explain why an approach was retained, revised or rejected and what could change the decision. Keep the original result when a fix is tried. Use the [Implementation Decision Register · #42](https://github.com/leonard01/agentic-testing-research/issues/42) to connect one or more experiment records to each design choice. Separate a recommendation from an owner’s decision. Revisit affected entries when a reference changes and link superseding revisions.

**Make the evidence checkable.** The planned [offline check](https://github.com/leonard01/agentic-testing-research/issues/16) will recalculate published results from shareable records and identify missing or inconsistent evidence. Reproducing a total, independently establishing the correct answer and observing the same behaviour on fresh trials are three separate claims.

**Decide what can transfer later.** For each candidate, [review the evidence for handover](https://github.com/leonard01/agentic-testing-research/issues/17). Support comparative claims with independent references, valid controls, fresh repetitions and results on unseen families. Include counterexamples and limits. A scripted illustration may explain a mechanism if clearly labelled. Keep a one-off observation such as the T08 miss in discovery until confirmed.

### Evaluating testing networks in the follow-on project

The [MeasureTrue v0.3 concept](docs/measuretrue/README.md) shows how a customer could use this research. The preview starts with a generated refund test, a human correction and independent Oracle approval. The user selects TP1–TP3 and RP1–RP2, inspects the [network](docs/measuretrue/MeasureTrue-Network.png) and runs six pairs on frozen replies. Verification determines which pairs qualify for comparison by token usage, time and cost. A human can approve the recommendation for that test and retain the baseline.

The example uses illustrative outcomes. Keep those values out of research baselines and the decision register as evidence of performance. The [review experiments](#review-profile-experiments) retain their own RP2 variants and the research programme still starts with zero versus one tester. The implementation preview does not expand the research exit criteria.

Teams should be able to bring an existing service and its testing process. A **testing network** describes who creates the tests, which checks and testing agents run, what evidence each role sees, when additional checks activate and how results are reviewed. Evaluate both the service and the network used to assess it. Preserve useful parts of the team's existing process.

1. **Connect and scope.** Use a [subject adapter](https://github.com/leonard01/agentic-testing-research/issues/38) to identify capabilities, permissions, available evidence, state changes and reset limits. The owner supplies the intended behaviour, acceptance criteria, risk tolerance and budget. Record unknowns.
2. **Establish a baseline.** Start with the existing process and a small calibration suite. Include valid alternatives and known defects. Distinguish the complexity of the service, the request and the verification task. Use observed performance to refine the starting configuration.
3. **Compare designs.** Configure roles, evidence access, escalation rules and limits. Compare fixed configurations with case-specific selection under equivalent budgets. When comparing evaluators, keep the same replies and traces. When comparing whole networks, allow each to create its own suite and report differences in coverage and effort.
4. **[Run and inspect batches](#batch-execution-and-results).** Preview case counts, repetitions, projected calls, time and cost. Distinguish fresh subject responses, fresh assessments of frozen replies and offline replay. Preserve versions and paired trials. Show the subject outcome, the test verdict and the correctness of that verdict separately.
5. **Decide and reassess.** Report assurance by requirement and risk. Link each claim to evidence, exceptions, untested conditions, unresolved disputes and costs. For example, reliable eligibility checks do not establish that an agent honours revoked approval. Identify the next useful test or explain why no change is warranted. Compare subsequent batches against the retained baseline.

### Adaptive routing in the follow-on project

Choose the initial profile from risk, applicable obligations, available evidence and prior confirmed performance. Record the decision and alternatives. Escalate on predefined conditions and preserve the original result. A routing decision selects a profile. An activation rule determines which roles run inside it.

Test [adaptive selection](https://github.com/leonard01/agentic-testing-research/issues/24) on held-out families. Require critical checks regardless of a case’s displayed complexity. Exclude hidden reference answers from routing. If a required escalation exceeds the budget, record it as unresolved. Compare against a fully paired sample and independently audit a seeded selection of cases that would otherwise receive lighter checks. Report sampling limits, missed escalations, critical regressions and total routing costs. Keep the simpler strategy if the improvement is inconclusive.

### User-defined profiles and continuous optimisation

Use one custom profile and saved results to demonstrate the comparison here. The ongoing monitoring and promotion workflow below belongs to the follow-on implementation project.

[Research ticket #40](https://github.com/leonard01/agentic-testing-research/issues/40) asks whether a team can improve verification over time without disrupting the process it relies on. Start with one custom Testing Profile. If the method proves useful, investigate whether it transfers to complete networks and other profile families.

**Keep a versioned starting point.** A user clones a supplied or previously saved profile, names the variant and records what they expect to improve. Show the exact changes to instructions, models, roles, evidence permissions, deterministic checks, activation and resource limits. Follow the [configuration rules](#testing-profile-configurations). Preserve the parent and its findings. Require fresh evidence for the changed version.

| Stage | Decision and evidence |
| --- | --- |
| Design | Choose the approved **champion** for the intended scope and a **challenger**. Agree a minimum useful improvement, critical failure limits, review window, sampling plan, evidence requirements, cost ceiling and rollback conditions. |
| Offline comparison | Start with matched valid and defective cases on identical saved replies. For example, change only how a Workshop tester checks a price guarantee. Reserve unseen families for confirmation. Distinguish fresh assessments from replayed verdicts. |
| Shadow execution | Pair both versions on the same eligible observations. Only the champion's verdict affects operations. Isolate the challenger so it cannot repeat subject actions, delay decisions or change business state. Record missing pairs, stops and failures. |
| Review | Compare corrections, regressions and shared errors by requirement, severity and case family. Inspect disagreements and a sample of agreements against independent references. Report coverage, uncertainty, latency, cost and human effort. |
| Decision | Keep, revise, retire, extend observation or promote for the tested scope. Only the owner can approve promotion. Retain the earlier champion for rollback and recheck the claimed improvement after the switch. |

**Investigate changes before acting.** Compare a fixed regression suite with the changing workload. A lower pass rate after an influx of ambiguous requests may say little about tester quality. Track changes to the subject, policy, case mix and reference separately. Where independent judgments are missing, report disagreements, coverage and operational measures without inferring accuracy. Keep critical regressions visible even when the average improves.

Compare manual decisions and rule-based alerts with optional user-provided and hosted advice. Use the [decision record](#what-to-record-now) to separate the recommendation from its later outcome. A team must be able to configure, compare, promote and roll back profiles without any adviser.

### Optional hosted Overseer

[Research ticket #39](https://github.com/leonard01/agentic-testing-research/issues/39) proposes a server-side adviser for the follow-on project. A team could submit a question through a conversation or API, select the evidence to share and ask for configuration advice, a diagnosis of a change between batches, or a plan for a controlled retest. Advice should cite evidence, explain limitations, estimate cost and offer alternatives, including taking no action.

**Every other feature must work without the Overseer.** No Overseer account, subscription, API key or connection is required to connect an agent, choose profiles, create suites, execute batches, review results, compare runs, replay evidence or export reports. Verify the same workflows with the adviser disabled and unavailable. The user's chosen subject or model provider may have separate requirements.

The owner controls scope, configurations, spending and execution. The Overseer cannot change approved requirements, references or recorded verdicts. It operates separately from the testing profiles, independent oracle and results reviewers. Send no data to it by default. A user can request advice without contributing data to training. Require separate permission and review for any customer contribution.

### What to record now

Link each significant recommendation in the [Implementation Decision Register](https://github.com/leonard01/agentic-testing-research/issues/42) to its [experiment records](https://github.com/leonard01/agentic-testing-research/issues/16). Start with approved fictional research examples. This supports reproducibility today and provides candidate material for future retrieval, training and evaluation. The current project requires no hosted adviser or training pipeline.

| When | What to preserve |
| --- | --- |
| Before the decision | The question, risk, requirements, budget, versions, available evidence and gaps. Freeze this snapshot before later results are known. |
| At recommendation | Who proposed what, alternatives considered, evidence cited, expected benefit, cost, uncertainty and a way to test the advice. Retain rejected options and recommendations to make no change. |
| At human review | The owner's decision, rationale, corrections and any disagreement. Distinguish acceptance of advice from evidence that it worked. |
| After follow-up | Link the subsequent batch, actual changes, benefit, regressions, costs and repeatability. Leave unknown or untried outcomes explicit. |
| Before reuse | Record provenance, redaction review and separate permissions for retrieval, training and evaluation. Exclude private traces and credentials. Reserve unseen case families for independent tests. |

For example, preserve the evidence that motivated the [Classification challenge](examples/agentic-testing-methods/PF3-Evidence-Experiment.md) separately from the later finding that extra review cost more and produced no observed corrections. That separation lets a future evaluation ask what an adviser would have recommended at the time.

The follow-on project should compare curated evidence retrieval, simple rules and expert advice before considering fine-tuning. Evaluate recommendations on held-out decisions, including failures and appropriate abstentions. Version the knowledge library, tools, instructions and models. Check changes against measured outcomes before releasing them.

### Batch review in the follow-on research project

The current POC supports individual live reviews. The research runner will add optional reviews of closed rounds and batches, including review-only experiments. The follow-on service will make completed batches the unit of operational review.

1. Run each test with its selected profile and save the verdict and requirement evidence. PF2’s internal reviewer and PF3’s conditional reconciler remain part of the individual test.
2. Invoke the separate Test Results Review Agent or agents only after a batch completes. A standalone test will not trigger this review. Examine patterns across the batch and link each finding to the relevant tests, requirements and saved judgments. Preserve the original verdicts.
3. Report review calls and tokens separately for the whole batch, alongside the number of tests reviewed. A batch review may take multiple model calls. The POC’s per-result call count cannot predict the cost of a batch.

## Work and dependencies

| Work | Scope |
| --- | --- |
| [AT-011 · Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) and [AT-011A · Reliability and adequacy](https://github.com/leonard01/agentic-testing-research/issues/18) | Validate error attribution and coverage across completed results. |
| [Review Profiles · #43](https://github.com/leonard01/agentic-testing-research/issues/43) | Run in parallel with #14 using saved histories. Establish RP0 versus RP1, investigate RP2c first and test transfer when checked Inventory traces arrive. |
| [Test Complexity](https://github.com/leonard01/agentic-testing-research/issues/25) · [assignment rules](docs/case-complexity.md) | Track the [dynamic target](#dynamic-tc-target), level support, comparison coverage, configuration-specific outcomes and retrospective changes separately. |
| [AT-012 · Per-agent configurations](https://github.com/leonard01/agentic-testing-research/issues/11) and [AT-013 · Comparison and progression](https://github.com/leonard01/agentic-testing-research/issues/12) | Compare AML with Inventory, test the TP6 hypothesis and record the progression decision. |
| [Journey depth](https://github.com/leonard01/agentic-testing-research/issues/1), [supported settings](https://github.com/leonard01/agentic-testing-research/issues/3), [AT-003 · Generation](https://github.com/leonard01/agentic-testing-research/issues/15) | Expand reproducible cases, beginning with Classification. |
| [Paired runs](https://github.com/leonard01/agentic-testing-research/issues/4), [requirement scoring](https://github.com/leonard01/agentic-testing-research/issues/5), [calibration](https://github.com/leonard01/agentic-testing-research/issues/6) | Reuse the [AT-008 implementation under review](https://github.com/leonard01/agentic-testing-research/tree/fc09a3e1f7af9347e4b7575c39518a3e760702ae) where available. Preserve older evidence and identify gaps. |
| [AT-008A · Classification challenge catalogue](https://github.com/leonard01/agentic-testing-research/issues/7) | Start with the 12 priority pairs from 220 proposals across 22 families. Only count cases actually run. |
| [PF3 prototype](https://github.com/leonard01/agentic-testing-research/issues/26) and [PF3 decision](https://github.com/leonard01/agentic-testing-research/issues/8) | Preserve the distinction between a working prototype and the Classification adoption decision. The original pilot did not meet the proposed threshold of three independently adjudicated PF2 failures across two or more families, each recurring in at least two of five fresh confirmation pairs. |
| [AT-009 · Simulated Inventory Operations](https://github.com/leonard01/agentic-testing-research/issues/14) | Third agent, developed in parallel with [#43](https://github.com/leonard01/agentic-testing-research/issues/43). Target TP5 and TC6. Test multi-turn fulfilment, concurrent changes, payment authority and recovery against independently reconstructed state. |
| [AT-010 · Customer Resolution](https://github.com/leonard01/agentic-testing-research/issues/13) | Use linked decisions and changing deadlines as case ideas. Keep as a source of controls. |
| [AT-008 · Classification evidence and replay](planning/AT-008-Classification-Evidence-and-Replay.md) and [adapter setup](https://github.com/leonard01/agentic-testing-research/issues/2) | Keep offline replays and detailed evidence views aligned. The [private provider report](https://github.com/leonard01/agentic-testing-research/issues/9) has separate verification conditions. |
| [AT-014 · Reproducible findings](https://github.com/leonard01/agentic-testing-research/issues/16) | Build on the first review and comparison records. Check published results offline and preserve unsuccessful experiments. |
| [Implementation Decision Register](https://github.com/leonard01/agentic-testing-research/issues/42) | Link verified findings to design choices, confidence, limitations and follow-up validation. Maintain the register throughout the research. |
| [AT-015 · Final report and implementation handover](https://github.com/leonard01/agentic-testing-research/issues/17) | Report the [baseline campaign](#final-baseline-campaign) with #41, offline reproduction with #16 and design choices with #42. |
| [Swappable subject backends](https://github.com/leonard01/agentic-testing-research/issues/38) | Vary the service under test independently of testing and review methods. |
| [Batch execution and results comparison · #41](https://github.com/leonard01/agentic-testing-research/issues/41) | Current research runner for selected cases, TPs and RPs, independent repetitions, two shared Pendra slots and comparisons against saved baselines. Supply frozen histories to [#43](https://github.com/leonard01/agentic-testing-research/issues/43). |
| [User-defined testing profiles and continuous optimisation](https://github.com/leonard01/agentic-testing-research/issues/40) | Follow-on research into versioned custom profiles, paired shadow trials, performance monitoring, owner-approved promotion and rollback. |
| [Optional hosted Overseer](https://github.com/leonard01/agentic-testing-research/issues/39) | Capture decision evidence now. Investigate hosted advice and API access in the follow-on project. Keep all other workflows independent. |
| [Creation Profiles and reconstruction](https://github.com/leonard01/agentic-testing-research/issues/37) and [automatic test construction](https://github.com/leonard01/agentic-testing-research/issues/24) | Compare suite quality first. Study automatic selection of testing and review profiles separately once the comparative evidence is reliable. |
| [Oracle sensitivity](https://github.com/leonard01/agentic-testing-research/issues/32) | Change the reference twice on saved judgments. Preserve the original verdicts and hand deeper oracle questions to the separate project. |
| [Shared scoring fixes](https://github.com/leonard01/agentic-testing-research/issues/21), [C3 and C4 evidence](https://github.com/leonard01/agentic-testing-research/issues/27) and [Classification closeout experiment](https://github.com/leonard01/agentic-testing-research/issues/30) | Retain paired controls and distinguish shared scoring defects from independent tester errors. |
| [Fault testing](https://github.com/leonard01/agentic-testing-research/issues/35) and [TP4 configurations](https://github.com/leonard01/agentic-testing-research/issues/36) | Preserve the completed TP4a and TP4b pilot. Keep the evidence for testing separate from subsequent review experiments. |
| [Inspectable test representations](https://github.com/leonard01/agentic-testing-research/issues/33) and [human assurance](https://github.com/leonard01/agentic-testing-research/issues/34) | Link plain-language explanations and executable logic to the original test. Investigate the minimum evidence people need to recognise both an adequate test and an unsafe conclusion. |
| [Research reports](https://github.com/leonard01/agentic-testing-research/issues/19) and [profile costs](https://github.com/leonard01/agentic-testing-research/issues/28) | Design comparisons from saved runs with estimated and actual usage, corrections, regressions and links to the supporting evidence. |
| [Simulated AML Investigation · #31](https://github.com/leonard01/agentic-testing-research/issues/31) | Fourth and final AUT. Check investigation completeness, evidence quality and justified stopping. Target TP6 and TC7. |
| [Context lifecycle](https://github.com/leonard01/agentic-testing-research/issues/22) and [independent QA reviewer discovery](https://github.com/leonard01/agentic-testing-research/issues/23) | Defer context reuse experiments until replay and cost controls mature. Evaluate any reusable reviewer product separately from research claims. |

Later transfer experiments can use support-ticket routing or another domain. Compare specification-led, implementation-led, hybrid and agent-generated suites at matched effort while holding evaluation settings fixed. Keep the [research findings](FINDINGS.md) separate from planned work.
