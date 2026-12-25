# Agentic Testing Research

**How do we know when a testing agent is good enough to assess another agent?** This research proof of concept explores that question in two fictional domains, customer support and workshop scheduling. It lays the groundwork for a broader research project that will test these methods on progressively more capable agents, up to a general-purpose conversational service.

The software here lets us vary cases, compare verdicts and replay mistakes. We keep experiments that fail, including cases where extra review costs more and catches nothing new. The follow-on research will build on reproducible findings and investigate what these early experiments leave unresolved.

The **agent under test is the top-level research variable**. We expect roughly four to six, from Classification to general-purpose chat. Each [research increment](ROADMAP.md#deliver-complete-research-increments) delivers a new agent, its complexity cases, and its own evaluator. Testing profiles and Test Results Review Agents remain reusable across agents. They receive the target agent's requirements, evidence and applicable checks through shared contracts.

**New experiment · [Workshop scheduling](docs/workshop-scheduling.md)** Can the same testing profiles catch a correct plan justified by a false explanation? Compare PF0–PF3 on matched pairs, from a single room to a three-session plan with 64 possible cancellations. Run `npm run workshops` for the offline controls.

Open [Depot A](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a) for an observed **C3** case. PF1 rejected the correct £72 guarantee. PF2 and PF3 corrected it and rejected the insufficient £71 control.

Run `npm run workshops:limits` to compare [two PF3 experiments](docs/workshop-limits.md). On the [attendance case](http://127.0.0.1:4188/workshops?case=ws-cut-current&reply=ws-cut-current-a), PF1, PF2 and current PF3 all rejected a valid reply. A change to PF3’s instructions corrected it and retained the rejection of the faulty control. That projects to C4 for this pair. The same revision left three other replies unresolved.

Run `npm run workshops:study` for the [earlier investigation](docs/workshop-investigation.md). The six original pairs produced four C2 cases and two mixed results. In a [replacement guarantee case](http://127.0.0.1:4188/workshops?case=ws-premium&reply=ws-premium-b), PF3 accepted £125 and rejected the correct £128. Expand the recorded PF3 experiments to compare the effect of changing instructions or supplying feasible plans.

**[Classification closeout](FINDINGS.md#classification-closeout)** The 22 Classification cases remain available as regression controls. Run `npm run pf3` for the development pilot and `npm run pf3:evidence` for the separate #30 experiment. Workshop scheduling uses the existing PF3. PF4 remains deferred.

**Earlier experiment · [challenge PF1 and PF2 on Classification](FINDINGS.md#six-matched-classification-challenges).** On 12 authored replies, PF1 rejected four valid responses. PF2 corrected one. A shared scoring rule caused the other three false rejections. Run `npm run challenges` to recalculate this comparison offline. The [research roadmap](ROADMAP.md) explains how we decide what to test next.

**[20 additional Classification cases](examples/agentic-testing-methods/pf2-discovery/README.md)** pair a valid reply with a flawed one. PF1 and PF2 matched the provisional references on 39 of 40 replies. One stopped before review. Run `npm run discovery` to inspect this separate experiment offline.

## Agent under test

**Classification** receives a customer request, instructions, refund policy, and order records. It returns a structured decision such as `ELIGIBLE`, `INELIGIBLE`, `NEEDS_CLARIFICATION`, or `MANUAL_REVIEW`. Depending on the case, it also asks a clarifying question, cites evidence, or explains what still needs approval. The cases use fictional data.

**Workshop scheduling** plans linked sessions from a fixed inventory. It returns a decision, ordered slots, fee total, explanation and next action. The evaluator checks feasibility and optimality, including exact ties. The testing agents assess whether the explanation follows from the records and whether the advice is actionable. It cannot book rooms.

## Testing profiles

| Profile | How it assesses an existing reply |
| --- | --- |
| **PF0 · Decision only** | A deterministic evaluator checks the decision label against the case. |
| **PF1 · One tester** | One testing agent assesses requirements such as whether the clarification can identify an order or whether the reply uses the right record. Deterministic checks validate its findings and verify supported objective claims. |
| [**PF2 · Tester and internal reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | An internal reviewer checks the tester's finding in a separate conversation using the same evidence. The same deterministic checks then apply to the reviewed finding. |
| [**PF3 · Independent assessment and reconciliation**](docs/pf3-pilot.md) | Two testers assess the same evidence separately. Only disputes go to a third agent for one reconciliation round. This is a development profile. |

The **Test Results Review Agent** checks how reliably the testing profiles verify replies and whether the tests cover the relevant risks. This POC can review individual live results so researchers can inspect each judgment.

**The follow-on research project will implement [batch-only results review](ROADMAP.md#batch-review-in-the-follow-on-research-project).** In real-world use, the separate review agents will run only after a batch of tests completes. An individual test will still execute its full testing profile, including PF2’s internal review or PF3’s reconciliation when needed.

### Illustrative research matrices

These diagrams show possible research directions. The symbols represent planning assumptions, and the [findings](FINDINGS.md) record measured results.

- [Case complexity by testing profile](docs/images/complexity-by-testing-profile.png)
- [Agent progression by testing profile](docs/images/agent-progression-by-testing-profile.png)
- [Potential Test Results Review Agent profiles](docs/images/test-results-review-agent-profiles.png)

The bundled live findings show PF1 and PF2 catching the unrelated-purchase clarification that PF0 accepts. The later AT-008 pilot found one reply that both profiles accepted incorrectly against a hand-written reference. It asked about Tuesday even though the second order's weekday was unknown. [AT-008 evidence](planning/AT-008-Classification-Evidence-and-Replay.md#verification) records the completed and unresolved attempts. A separate blinded review of the references is pending.

<a id="cases-in-the-demo"></a>

## Saved Classification cases

**Case complexity follows the known verification issues in the current testing profiles.** The [case complexity rules](docs/case-complexity.md) apply to every agent under test.

| Level | Profiles without known issues |
| --- | --- |
| **C1** | PF0 and up. |
| **C2** | PF1 and up. PF0 has a known issue. |
| **C3** | PF2 and up. PF0 and PF1 have known issues. |
| **C4** | PF3 and up. PF0 through PF2 have known issues. |

The same rule continues with future profiles. A higher-profile regression produces **Mixed results** when a lower profile has no known issue. If all current profiles have issues, the UI shows **C5 or higher** while PF3 is the highest available profile. A new issue triggers a [review of the existing profile](docs/case-complexity.md#before-adding-complexity). The group alone cannot establish which architecture is necessary.

In **Run tests**, select Classification, then choose a complexity level, a testing profile, and a case. Every profile shows the same case list for that level. A label such as **Known false pass** appears only for the profile with that observed error. **Request results** lets you compare profiles on the exact same reply and also includes the label-only day-30 boundary case.

## How the research progresses

The Instruction and Data controls in **Advanced setup** describe inputs chosen before a run. The research varies three things independently.

| What changes | Example |
| --- | --- |
| **Agent under test** | Classification checks eligibility. Workshop scheduling finds a feasible plan and explains alternatives. Later agents can introduce changing requirements, tools and state. |
| **Case configuration within that agent** | Keep Classification fixed. Start with a clear match, introduce a second order, then make a delivery date unknown. Later agents will have their own configurable dimensions, such as authorization or conversation history. |
| **Testing profile** | Give all applicable profiles the same saved reply and evidence. Measure which requirements each assessed correctly and at what cost. |

A simple question can expose a shared blind spot. A complicated case may be easy to check with a rule. The [planned configuration system](https://github.com/leonard01/agentic-testing-research/issues/11) will preserve the original settings even when improved profiles change the minimum needed to verify a case.

The [review agent’s recommendations](https://github.com/leonard01/agentic-testing-research/issues/18) still need validation against independently assessed histories. The saved Classification challenge pairs measure PF1 and PF2 alone.

When meaningful combinations remain, extend the cases for the current agent. Where material verification failures persist, test a targeted improvement or propose another profile. When the evidence supports an existing profile across the agreed range, introduce a more capable agent, create a fresh suite and compare all applicable profiles again. The [decision to adopt PF3](https://github.com/leonard01/agentic-testing-research/issues/8) remains open. This cycle can continue beyond PF3.

<a id="try-the-demo"></a>

## Run the research UI

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

**Single test** runs one selected profile. **Compare testing profiles** opens [Classification](http://127.0.0.1:4188/profiles?mode=compare) with a choice of profiles. [Workshop scheduling](http://127.0.0.1:4188/workshops) offers the same two modes. A comparison uses one reply for every selected profile. A prepared reply skips the agent under test. A fresh reply adds one model call and has no preassigned reference. The optional Test Results Review Agent checks a selected result separately.

Read the three headline results together. **Test result** judges this reply. **Known verification issues** reports the profile’s errors across the case, including other replies. **Review Agent** reports independent agreement on this result. “None recorded” makes no reliability claim. “Not run” means there was no independent check. Select a trial in Workshop case history to inspect the actual findings behind a level.

Select **Workshop scheduling** under **Agent under test**. Open the [fallback case](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b&trial=follow-up) to see a requirement error hidden by a correct overall rejection. Compare the [valid pricing reply](http://127.0.0.1:4188/workshops?case=ws-priority&reply=ws-priority-a) where the same objection changed the verdict. Expand **Follow-up · clarified next action** to inspect the separate trial.

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. PF0 passes the clarification label even though the question asks about an unrelated purchase. PF1 and PF2 catch the problem in the saved live comparison. In **Run tests**, open **Known blind spots and saved examples** to explore other replies.

The saved examples run offline without a model account. They include scripted findings and findings captured from live evaluations of fictional data. Replaying a saved judgment makes it inspectable. Only a fresh assessment can tell us whether the same error recurs.

Before running a comparison, agree the requirements and reference outcomes. Use objective checks for verifiable facts and a tester for contextual judgments. Run the profiles on a fixed set of replies, retain the original evidence, and review disagreements, unclear outcomes and suspect passes before drawing conclusions.

## Design for practical testing

For a refund request, a rule can check the delivery date against the policy. A testing agent might also need to judge whether the reply promises a refund that still needs approval. We want to know which obligations each method can check, when a tester misses a defect or rejects a valid reply, and how reliably a second review changes that outcome.

**Token consumption is an evaluation metric.** How many model tokens does the testing process use, and what improvement do those tokens buy? We measure the total per case and suite, including repeat assessments and internal review, and report the agent under test and the separate Test Results Review Agent as distinct costs. We set a token budget before comparing profiles on the same evidence and assess whether extra tokens correct meaningful errors, introduce new ones, or leave the result unchanged.

**Standalone and actual use answer different questions.** A profile receives the full tokens and time of its initial tester, even if PF1, PF2 and PF3 share the same call. The execution summary counts that call once. Savings compare the combined standalone test tokens with the unique test calls. For [Depot A](http://127.0.0.1:4188/workshops?case=ws-depot&reply=ws-depot-a), those figures are 33,594 and 22,316 tokens. Sharing saved 11,278 tokens (33.6%). Total run usage also includes the subject and separate result review. A replay displays original costs and makes zero new calls.

**Execution time is a relative comparison.** The selector shows the [pilot estimates](docs/pf3-pilot.md). A result shows the measured percentage change for that reply when the comparison is available. Expand **Measured time** for the original timings. The POC uses a beta model and runs tests one at a time, so these percentages describe this experiment. Timing has no effect on scoring or case complexity.

In [four saved comparisons](FINDINGS.md#what-the-reviewer-added-on-four-saved-replies), the reviewer used an additional 8,815 tokens and changed none of the six requirement verdicts. That is a reason to investigate where review helps. Four replies cannot establish its general value.

Agree what counts as good enough before comparing profiles. Define the critical requirements, acceptable false verdicts and unresolved outcomes, when a human must review the result, and the cost a team can sustain. Fix gaps in the requirements, evidence or deterministic checks at their source.

Try one general improvement to the simpler profile and retest the same requirements and matched controls. Reject fixes that depend on an example’s identity, distinctive wording or expected result. Compare improved PF1, PF2 and PF3 on unseen families at comparable budgets. Count errors corrected and introduced, runtime, token consumption, human review and maintenance. Keep the simplest profile that meets the [agreed criteria](https://github.com/leonard01/agentic-testing-research/issues/8).

The [comparison plan](planning/AT-005-Evaluation-Comparison-Suite.md) describes the experiments. The [roadmap](ROADMAP.md#research-evidence-and-follow-on-work) explains how to verify a finding and decide what can inform follow-on research.

## Explore the project

- The [roadmap](ROADMAP.md) links the active tickets and explains how we decide when to progress.
- The [research findings](FINDINGS.md) describe observations and their limits.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares the current profiles against the same reply and flags known verification failures.

The example can capture, rescore, and render evidence without a model or external service. The bundled live findings use fictional cases. Account data and private transport traces stay local.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
