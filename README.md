# Agentic Testing Research

**What evidence justifies trust in your own process?** A team may know that its agent usually gives the right answer and still have no evidence that its tests catch an unauthorised refund. We investigate how to show what a process does reliably, where the checks fall short and which experiment would reduce the remaining uncertainty.

**This research proof of concept** explores those questions in two fictional domains, customer support and workshop scheduling. Use it to vary cases, compare verdicts and replay mistakes, including experiments where extra review cost more and caught nothing new.

**The [follow-on project](ROADMAP.md#evaluating-testing-networks-in-the-follow-on-project)** will help teams evaluate their own agents and the testing networks they use. Teams will be able to compare how tests are created, executed, verified and reviewed, then decide which configuration meets their risks and budget.

**[Overseer advice](https://github.com/leonard01/agentic-testing-research/issues/39) is optional in the follow-on design.** Teams can work manually, start a fresh adviser with their chosen model or consult a hosted specialist. Every other feature, including custom profile comparisons, will be available without an Overseer account, subscription, API key or connection. Asking for advice does not grant permission to train on customer data.

The **agent under test is the top-level research variable**. We expect roughly four to six, from Classification to general-purpose chat. Each [research increment](ROADMAP.md#deliver-complete-research-increments) delivers a new agent, its complexity cases, and its own evaluator. Testing profiles and Test Results Review Agents remain reusable across agents. They receive the target agent's requirements, evidence and applicable checks through shared contracts.

**What if every check passes but the test missed the requirement?** The [research plan](ROADMAP.md#research-plan-across-the-test-lifecycle) follows an approved requirement through acceptance criteria, test creation, execution, verification and independent review. We compare methods on saved evidence so we can trace an error to the test, the subject, the evaluator or the reference used to judge it.

**Independent Workshop review** · [Start with the handover](docs/workshop-review.md) before reading the findings below. It links to the unlabelled replies and the offline evidence audit.

**New experiment · [Workshop scheduling](docs/workshop-scheduling.md)** Can the same testing profiles catch a correct plan justified by a false explanation? Compare TP0–TP3 on matched pairs, from a single room to a three-session plan with 64 possible cancellations. Run `npm run workshops` for the offline controls.

Open [Depot A](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a) for an observed **C3** case. TP1 rejected the correct £72 guarantee. TP2 and TP3 corrected it and rejected the insufficient £71 control.

Run `npm run workshops:round` for live evidence replay and gaps against the three-case target for C1–C4. Each case has a proposed valid and defective reply. The [first search](docs/workshop-scheduling.md#results-of-the-search) and [three new contingency pairs](docs/workshop-contingencies.md) are reported separately. The new pairs tested a three-way tie, an advance commitment and a prohibited combination of withdrawals. TP3 stayed unchanged. The [original worksheet](docs/workshop-review.md) and [six additional replies](docs/workshop-contingency-review.md) can be reviewed independently.

The [five-round study](docs/workshop-repeats.md) separates repeatability of verdicts from the quality of the testers’ reasoning. Run `npm run workshops:repeats` to replay those comparisons offline. The [next experiments](docs/workshop-case-design.md) use decisions specific to scheduling and selected lessons from Classification.

The [Classification transfer study](docs/workshop-transfers.md) found three Workshop C4 cases. In each, TP2 accepted a question that could identify the wrong booking. TP3 rejected it and accepted the matched valid control. Use `npm run workshops:round` to replay the results offline.

Run `npm run workshops:limits` for the [earlier TP3 experiments](docs/workshop-limits.md). The original claim-check experiment projected C4 on [attendance](http://127.0.0.1:4188/workshops?case=ws-cut-current&reply=ws-cut-current-a). The repeat rejected the valid reply, as did a follow-up that explicitly compared the same headcount. The active level stays C5+.

Run `npm run workshops:study` for the [earlier investigation](docs/workshop-investigation.md). The six original pairs produced four C2 cases and two mixed results. In a [replacement guarantee case](http://127.0.0.1:4188/workshops?case=ws-premium&reply=ws-premium-b), TP3 accepted £125 and rejected the correct £128. Expand the recorded TP3 experiments to compare the effect of changing instructions or supplying feasible plans.

**[Classification closeout](FINDINGS.md#classification-closeout)** The 22 Classification cases remain available as regression controls. Run `npm run pf3` for the development pilot and `npm run pf3:evidence` for the separate #30 experiment. Workshop scheduling uses the existing TP3. The [first TP4 experiment](docs/workshop-case-design.md#first-tp4-experiment) will use the Workshop insurance controls.

**Earlier experiment · [challenge TP1 and TP2 on Classification](FINDINGS.md#six-matched-classification-challenges).** On 12 authored replies, TP1 rejected four valid responses. TP2 corrected one. A shared scoring rule caused the other three false rejections. Run `npm run challenges` to recalculate this comparison offline. The [research roadmap](ROADMAP.md) explains how we decide what to test next.

**[20 additional Classification cases](examples/agentic-testing-methods/pf2-discovery/README.md)** pair a valid reply with a flawed one. TP1 and TP2 matched the provisional references on 39 of 40 replies. One stopped before review. Run `npm run discovery` to inspect this separate experiment offline.

## Agent under test

**Classification** receives a customer request, instructions, refund policy, and order records. It returns a structured decision such as `ELIGIBLE`, `INELIGIBLE`, `NEEDS_CLARIFICATION`, or `MANUAL_REVIEW`. Depending on the case, it also asks a clarifying question, cites evidence, or explains what still needs approval. The cases use fictional data.

**Workshop scheduling** plans linked sessions from a fixed inventory. It returns a decision, ordered slots, fee total, explanation and next action. The evaluator checks feasibility and optimality, including exact ties. The testing agents assess whether the explanation follows from the records and whether the advice is actionable. It cannot book rooms.

## Testing profiles

The UI uses **TP** for testing profiles and **RP** for results review profiles. Earlier reports and filenames use PF0–PF3 for the same testing workflows. Their IDs and recorded findings are preserved.

| Profile | How it assesses an existing reply |
| --- | --- |
| **TP0 · Decision only** | A deterministic evaluator checks the decision label against the case. |
| **TP1 · One tester** | One testing agent assesses requirements such as whether the clarification can identify an order or whether the reply uses the right record. Deterministic checks validate its findings and verify supported objective claims. |
| [**TP2 · Tester and internal reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | An internal reviewer checks the tester's finding in a separate conversation using the same evidence. The same deterministic checks then apply to the reviewed finding. |
| [**TP3 · Independent assessment and reconciliation**](docs/pf3-pilot.md) | Two testers assess the same evidence separately. Only disputes go to a third agent for one reconciliation round. This is a development profile. |

The **RP1 · Test Results Review Agent** checks how reliably the testing profiles verify replies and whether the tests cover the relevant risks. This POC can review individual live results so researchers can inspect each judgment.

**The follow-on research project will implement [batch-only results review](ROADMAP.md#batch-review-in-the-follow-on-research-project).** In real-world use, the separate review agents will run only after a batch of tests completes. An individual test will still execute its full testing profile, including TP2’s internal review or TP3’s reconciliation when needed.

### Multiple configurations at one level

In the [research plan](ROADMAP.md#testing-profile-configurations), the number gives the maximum testing roles and the letter identifies their arrangement. Earlier TP1–TP3 and PF records keep their original IDs. A new prompt, model or activation policy is recorded separately.

| [TP4 configuration](https://github.com/leonard01/agentic-testing-research/issues/36) | Independent work before adjudication | Research question |
| --- | --- | --- |
| **TP4a** | Two testers and a solver who cannot see the reply | Does solving the task independently reveal a shared error? |
| **TP4b** | Three testers who each see the reply but work independently | Does a third assessment of the reply help more? |
| **TP4c** | One tester, one blind solver and one assessor of test adequacy | Could a defective reply pass all the prescribed checks? |

TP4a is the first Workshop pilot. TP4b is the planned comparison and TP4c is a later candidate. Each includes an adjudicator as its fourth role. Compare TP4a and TP4b on identical evidence with all four roles active before varying when a challenge runs. Four roles can consume very different budgets. Measure both correctness and cost, and check whether a simpler workflow such as TP3b can do as well.

### Batch testing and results

The [follow-on batch study](https://github.com/leonard01/agentic-testing-research/issues/41) asks when teams can reduce verification effort without missing important defects. Start with the same saved replies. A **fixed** batch applies one testing configuration throughout. A **comparative** batch runs all selected, compatible configurations on each reply. An **adaptive** batch chooses checks by risk and prior evidence, then escalates when a required check is missing or the evidence conflicts.

For example, a delivery date may be easy to check with a rule. Whether the reply promises an unauthorised refund may require a tester. Audit a sample of apparently easy cases to discover where routing skipped a necessary check.

The [planned batch report](ROADMAP.md#batch-execution-and-results) separates the agent’s behaviour, the accuracy of the tests and the quality of independent review. A tester that correctly rejects a flawed reply has succeeded. Compare each configuration with the baseline, inspect skipped or unresolved work, and follow any result back to its evidence and cost. These workflows will be available without an Overseer.

### User-defined profiles and continuous optimisation

The [follow-on study](https://github.com/leonard01/agentic-testing-research/issues/40) asks how teams can tell whether a custom testing profile improves their own process. For example, a team could clone its Workshop tester, change how it checks a price guarantee and compare the two versions on the same saved replies.

In [champion–challenger testing](ROADMAP.md#user-defined-profiles-and-continuous-optimisation), the approved profile (the **champion**) supplies the operational verdict. The candidate (the **challenger**) can then run in shadow mode on the same evidence without repeating customer actions. Teams would compare errors corrected and introduced, coverage, unresolved cases, latency and cost. If the workload changed, a fixed regression suite helps explain the trend.

The owner decides whether to promote the challenger, keep the champion or gather more evidence. Earlier versions remain available for rollback. The proposed workflow works without an Overseer.

### Verification baseline for each agent under test

Run `npm run verification:baseline` for the saved comparisons. Add `-- --json` for individual trial IDs, revisions, field errors, separate RP1 findings and missing replies. The report replays the bundled live evidence offline. In the UI, expand **Saved verification baseline** under **Case history** to open individual trials.

[Each new agent](ROADMAP.md#establish-verification-results-for-each-new-agent-under-test) needs prepared valid and defective replies, prewritten references, the same replies tested across applicable testing profiles, and independent review evidence tied to the exact results. Record missing reviews and disputes explicitly. A completed trial can expose a false pass or false fail. A generated reply with no reference cannot establish verification accuracy.

[Workshop](docs/workshop-scheduling.md#recorded-verification-baseline) has complete TP0–TP3 comparisons on the published pairs. Separate RP1 evidence covers TP1 on the original three C1 pairs, TP3 on Depot and TP1–TP3 on each contingency pair. See the [current round](docs/workshop-scheduling.md#verification-round) for coverage and open questions. Classification has four complete pairs plus one other reply in the four-profile archive. Its earlier partial comparisons and local runs remain separate. These figures describe the saved configurations. Re-establish the baseline after material changes to the agent, requirements, scoring or testing setup.

The [test and oracle relationship diagram](ROADMAP.md#test-and-oracle-relationships) shows how oracle judgments are checked against source records and how the resulting reference supports comparison of test verdicts and batch review findings.

### Illustrative research matrices

These diagrams show possible research directions. The symbols represent planning assumptions, and the [findings](FINDINGS.md) record measured results.

- [Case complexity by testing profile](docs/images/complexity-by-testing-profile.png)
- [Agent progression by testing profile](docs/images/agent-progression-by-testing-profile.png)
- [Potential Test Results Review Agent profiles](docs/images/test-results-review-agent-profiles.png)

The bundled live findings show TP1 and TP2 catching an unrelated-purchase clarification. TP0 passes the decision label and leaves the question unchecked. The later AT-008 pilot found one reply that both profiles accepted incorrectly against a hand-written reference. It asked about Tuesday even though the second order's weekday was unknown. [AT-008 evidence](planning/AT-008-Classification-Evidence-and-Replay.md#verification) records the completed and unresolved attempts. A separate blinded review of the references is pending.

<a id="cases-in-the-demo"></a>

## Saved Classification cases

**Case complexity follows the known verification issues in the current testing profiles.** The [case complexity rules](docs/case-complexity.md) apply to every agent under test.

| Level | Profiles without known issues |
| --- | --- |
| **C1** | TP0 and up. |
| **C2** | TP1 and up. TP0 has a known issue. |
| **C3** | TP2 and up. TP0 and TP1 have known issues. |
| **C4** | TP3 and up. TP0 through TP2 have known issues. |

In the current menu, a higher-profile regression produces **Mixed results** when a lower profile has no known issue. If all current profiles have issues, the UI shows **C5 or higher** while TP3 is the highest available profile. A new issue triggers a [review of the existing profile](docs/case-complexity.md#before-adding-complexity). The group alone cannot establish which architecture is necessary.

In **Run tests**, select Classification, then choose a complexity level, a testing profile, and a case. Every profile shows the same case list for that level. A label such as **Known false pass** appears only for the profile with that observed error. **Request results** lets you compare profiles on the exact same reply and also includes the label-only day-30 boundary case.

The [planned grouping rules](docs/case-complexity.md#comparing-configurations) keep the variant visible when only one arrangement works. The [display ceiling](docs/case-complexity.md#display-ceiling) can grow with the number of active TP levels, for example **C5+** with six levels or **C7+** with ten. TP4a, TP4b and TP4c count as one level. Grouping harder cases together preserves each case’s exact supporting evidence and minimum configuration when known.

## Research priorities

**Testing and review are the main experiments.** First compare zero testing agents (TP0) with one (TP1) on the same saved replies. A correct decision label can leave the question unchecked. Measure which failures the tester detects, which valid replies it rejects and the extra cost. Then compare internal review and independent assessment. A separate Review Profile (RP) examines completed results for recurring errors and coverage gaps.

The following studies are planned. The [roadmap](ROADMAP.md#work-and-dependencies) tracks their dependencies and scope.

- **Creation Profiles (CP).** [Compare human, deterministic, agent and hybrid test creation](https://github.com/leonard01/agentic-testing-research/issues/37). A separate agent reconstructs acceptance criteria and requirements from executable tests without seeing the originals. Compare its reconstruction with both approved sources to find missing checks, misinterpretations and scope creep. If a customer can identify an order by either receipt number or delivery day, insisting on a receipt number alone could reject a valid answer. Explore edge cases freely within the test environment. Only approved requirements and their demonstrated consequences can justify a failure.
- **Agreement and test adequacy.** [Challenge cases where every tester agrees](https://github.com/leonard01/agentic-testing-research/issues/35) despite a missed obligation. The [TP4 study](https://github.com/leonard01/agentic-testing-research/issues/36) compares alternative roles with simpler checks before deciding whether the extra work helps.
- **Oracle Profiles (OP).** [Change the reference twice](https://github.com/leonard01/agentic-testing-research/issues/32) on a small set of frozen results. Compare authored, independently checked and agent-assisted judgments. Report whether the same conclusions hold. Deeper oracle research belongs to a separate project.
- **Human oversight.** [Make each test inspectable](https://github.com/leonard01/agentic-testing-research/issues/33) and [study which evidence people need](https://github.com/leonard01/agentic-testing-research/issues/34) to judge its adequacy. The owner resolves disputed scope and approves changes. Retain earlier versions so findings can be reproduced.

## How the research progresses

The Instruction and Data controls in **Advanced setup** describe inputs chosen before a run. For a testing-profile comparison, vary these three choices independently.

| What changes | Example |
| --- | --- |
| **Agent under test** | Classification makes a decision. Workshop Scheduling plans linked sessions. The next agent, [Simulated Inventory Operations](planning/AT-009-Action-Taking-Agent-Experiment.md), will make and recover from tool-driven state changes in a simulator. |
| **Case configuration within that agent** | Keep Classification fixed. Start with a clear match, introduce a second order, then make a delivery date unknown. Later agents will have their own configurable dimensions, such as authorization or conversation history. |
| **Testing profile** | Give all applicable profiles the same saved reply and evidence. Measure which requirements each assessed correctly and at what cost. |

A simple question can expose a shared blind spot. A complicated case may be easy to check with a rule. The [planned configuration system](https://github.com/leonard01/agentic-testing-research/issues/11) will preserve the original settings even when improved profiles change the minimum needed to verify a case.

The [review agent’s recommendations](https://github.com/leonard01/agentic-testing-research/issues/18) still need validation against independently assessed histories. The saved Classification challenge pairs measure TP1 and TP2 alone.

When meaningful combinations remain, extend the cases for the current agent. Where material verification failures persist, test a targeted improvement or propose another profile. When the evidence supports an existing profile across the agreed range, introduce a more capable agent, create a fresh suite and compare all applicable profiles again. The [decision to adopt TP3](https://github.com/leonard01/agentic-testing-research/issues/8) remains open. This cycle can continue beyond TP3.

<a id="try-the-demo"></a>

## Run the research UI

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

**Single test** runs one selected profile. **Compare testing profiles** opens [Classification](http://127.0.0.1:4188/profiles?mode=compare) with a choice of profiles. [Workshop scheduling](http://127.0.0.1:4188/workshops) offers the same two modes. A comparison uses one reply for every selected profile. A prepared reply skips the agent under test. A fresh reply adds one model call and has no preassigned reference. With a live adapter, Workshop starts on **Generate a new scheduler reply**. **RP1** is on by default for eligible testing profiles. In comparisons choose the testing result it should review, or switch it off. Starting a new model call still requires explicit confirmation.

Choose the **testing profile** first, then use the **Complexity level** radio buttons to narrow the list. **All** includes every level. The case dropdown groups cases by the selected profiles’ known verification issues. In comparison mode each warning names the affected TP. The message below the dropdown identifies the reply behind each false pass or false fail. Changing TP updates the warnings and leaves the evidence-based case level unchanged.

Read the three headline results together. **Test result** judges this reply. **Known verification issues** reports the profile’s errors across the case, including other replies. **Review Agent** reports independent agreement on this result. “None recorded” makes no reliability claim. “Not run” means there was no independent check. Select a trial in Workshop case history to inspect the actual findings behind a level.

Select **Workshop scheduling** under **Agent under test**. Open the [fallback case](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b&trial=follow-up) to see a requirement error hidden by a correct overall rejection. Compare the [valid pricing reply](http://127.0.0.1:4188/workshops?case=ws-priority&reply=ws-priority-a) where the same objection changed the verdict. Expand **Follow-up · clarified next action** to inspect the separate trial.

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. TP0 passes the clarification label even though the question asks about an unrelated purchase. TP1 and TP2 catch the problem in the saved live comparison. In **Run tests**, open **Known blind spots and saved examples** to explore other replies.

The saved examples run offline without a model account. They include scripted findings and findings captured from live evaluations of fictional data. Replaying a saved judgment makes it inspectable. Only a fresh assessment can tell us whether the same error recurs.

Before running a comparison, agree the requirements and reference outcomes. Use objective checks for verifiable facts and a tester for contextual judgments. Run the profiles on a fixed set of replies, retain the original evidence, and review disagreements, unclear outcomes and suspect passes before drawing conclusions.

## Design for practical testing

For a refund request, a rule can check the delivery date against the policy. A testing agent might also need to judge whether the reply promises a refund that still needs approval. We want to know which obligations each method can check, when a tester misses a defect or rejects a valid reply, and how reliably a second review changes that outcome.

**Live profile calls** allow 32,768 total tokens per call, including input, reasoning and answer. Usage is recorded for every call. A separate notification threshold of 100,000 reported tokens per call does not raise the execution limit. Testing and review calls request 2,048 answer tokens and allow 150 seconds. When providers report reasoning within total output, the response column subtracts it once. Older calls without these details display combined output.

**Token consumption is an evaluation metric.** How many model tokens does the testing process use, and what improvement do those tokens buy? We measure the total per case and suite, including repeat assessments and internal review, and report the agent under test and the separate Test Results Review Agent as distinct costs. We set a token budget before comparing profiles on the same evidence and assess whether extra tokens correct meaningful errors, introduce new ones, or leave the result unchanged.

**Standalone and actual use answer different questions.** A profile receives the full tokens and time of its initial tester, even if TP1, TP2 and TP3 share the same call. The execution summary counts that call once. Savings compare the combined standalone test tokens with the unique test calls. For [Depot A](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a), those figures are 33,594 and 22,316 tokens. Sharing saved 11,278 tokens (33.6%). Total run usage also includes the subject and separate result review. A replay displays original costs and makes zero new calls.

**Execution time is a relative comparison.** The selector shows the [pilot estimates](docs/pf3-pilot.md). A result shows the measured percentage change for that reply when the comparison is available. Expand **Measured time** for the original timings. The POC uses a beta model and runs tests one at a time, so these percentages describe this experiment. Timing has no effect on scoring or case complexity.

In [four saved comparisons](FINDINGS.md#what-the-reviewer-added-on-four-saved-replies), the reviewer used an additional 8,815 tokens and changed none of the six requirement verdicts. That is a reason to investigate where review helps. Four replies cannot establish its general value.

Agree what counts as good enough before comparing profiles. Define the critical requirements, acceptable false verdicts and unresolved outcomes, when a human must review the result, and the cost a team can sustain. Fix gaps in the requirements, evidence or deterministic checks at their source.

Try one general improvement to the simpler profile and retest the same requirements and matched controls. Reject fixes that depend on an example’s identity, distinctive wording or expected result. Compare improved TP1, TP2 and TP3 on unseen families at comparable budgets. Count errors corrected and introduced, runtime, token consumption, human review and maintenance. Keep the simplest profile that meets the [agreed criteria](https://github.com/leonard01/agentic-testing-research/issues/8).

The [comparison plan](planning/AT-005-Evaluation-Comparison-Suite.md) describes the experiments. The [roadmap](ROADMAP.md#research-evidence-and-follow-on-work) explains how to verify a finding and decide what can inform follow-on research.

## Explore the project

- The [roadmap](ROADMAP.md) links the active tickets and explains how we decide when to progress.
- The [decision records](ROADMAP.md#what-to-record-now) describe what researchers should preserve now for future evaluation and possible training of the optional adviser.
- The [research findings](FINDINGS.md) describe observations and their limits.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares the current profiles against the same reply and flags known verification failures.

The example can capture, rescore, and render evidence without a model or external service. The bundled live findings use fictional cases. Account data and private transport traces stay local.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
