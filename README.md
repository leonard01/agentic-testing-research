# Agentic Testing Research

**How do we know when we can trust the tests we use to evaluate an agent?** We study how the design of a testing process affects what it catches, from the checks people approve to the agents that apply and review them. We want to find the simplest testing process that reliably catches important mistakes, accepts valid alternatives and makes clear when a human needs to decide.

> [!IMPORTANT]
> **Verify the oracle first.** The oracle supplies the reference judgment for each requirement. Check that judgment independently against the approved requirements and source evidence before using it to score a tester. If the reference misses a requirement, every tester can agree with it and still miss the same defect.
>
> [Record exactly what was verified](ROADMAP.md#verify-the-oracle-first). Where the reference is missing, provisional or disputed, report what the testers did, where they disagreed and what it cost. Reserve accuracy claims and recommendations for the verified scope.

## MeasureTrue — from research to a testing architecture sandbox

**Can you trust the test that passed your agent?**

MeasureTrue is the follow-on implementation project: a provider-independent sandbox for designing, validating, benchmarking and optimising agentic testing architectures. The aim is to help engineering teams establish which testing process they can trust, which defects it misses, and what it costs to achieve the required level of assurance.

As AI makes test generation cheaper, the harder problem is increasingly the **veracity of the generated tests**. A suite can pass while enforcing the wrong requirements, omitting an obligation, accepting defective behaviour or rejecting a legitimate alternative. Agreement between agents is not proof of correctness.

### The Oracle: establish and challenge the source of truth

The Oracle is a human-guided workbench for establishing the expected behaviour of a system and checking that the tests and reference judgments actually reflect the approved requirements.

- **Independent blind review:** reviewers assess expectations and replies without first seeing the proposed judgment. Disagreement, contradictory reasoning and unsupported assumptions are surfaced for human adjudication.
- **Obligation-level verification:** preserve the relationship between requirements, acceptance criteria, actual checks and source evidence. A correct overall verdict cannot conceal an unchecked mandatory obligation.
- **Human authority and provenance:** approve an exact revision, retain original judgments and evidence, and re-review affected tests after a change. Agreement alone cannot grant approval.
- **Test veracity:** challenge checks with deliberately defective replies, legitimate alternatives, mutations and equivalent input changes. Distinguish a defect in the agent under test from a weak test, an erroneous reference or missing evidence.
- **Blind requirement reverse engineering (planned):** give an independent agent the executable tests, fixtures and evaluator logic, withholding the original requirements and acceptance criteria. Freeze its reconstruction of what the tests actually enforce, then have a separate assessor compare it in both directions with the approved originals. Investigate omissions, overconstraints, contradictions and unintended scope expansion using reproducible counterexamples where possible.

Deterministic checks are preferred wherever the behaviour is objectively verifiable. Semantic evaluation and human judgment remain necessary where meaning or business intent cannot reliably be reduced to code. Missing or disputed evidence is not a pass.

### The wider service vision

| Capability | Intended purpose |
| --- | --- |
| Design testing networks | Compose Creation, Testing, Oracle and Review Profiles from deterministic checks and independently defined agent roles. Configure what each role can see and do. |
| Bring your own agents | Connect existing agentic services and, over time, replace any supported role with a customer-provided agent, specialist model, prompt, evaluator or deterministic service. |
| Generate and validate tests | Compare human, deterministic, agent-assisted and hybrid creation approaches. Expand approved scope without allowing the generator to invent new binding requirements. |
| Benchmark configurations | Compare equivalent work on frozen evidence: obligation coverage, false passes, false failures, missed defects, unresolved judgments, stability, latency, tokens, cost and human effort. Qualify verification before optimising performance. |
| Test the testing process | Challenge generators, testers, reviewers and Oracles against independent controls; expose weaknesses in the evaluation process itself rather than simply scoring the subject agent. |
| Continuous optimisation | Compare user-defined challengers with approved configurations, retain versioned evidence and let humans approve changes. |
| Independent deployment | Export the approved network, role contracts, configuration, prompts where permitted, diagrams, documentation and validation evidence so a team can implement and revalidate its own testing architecture without a mandatory MeasureTrue production runtime. |
| Optional Overseer | Explore research-informed advice on architecture, coverage and optimisation. The core workflow must remain usable without an adviser. |

These are product objectives, not claims that every capability is available now. The goal is to find the simplest configuration that reliably meets the verified requirements, not to maximise the number of agents or rely on a universal quality score.

### Public preview and implementation status

The private development build already includes an Oracle workbench, versioned human approval, independent blind reviews for selected fixtures, and early saved-reply profile comparisons. Initial test-veracity pilots exercise counterexamples and controlled mutations on a small fictional Customer Returns domain. Broader test generation, the complete configuration comparison journey, blind reconstruction, configurable veracity investigations, custom components and independent deployment remain under development or planned.

The initial public MeasureTrue preview is targeted for **4 January 2027**, subject to release readiness. The implementation repository remains private until publication is approved.

**The test passed. The customer got the wrong answer.** In the illustrative [Customer Returns walkthrough](docs/measuretrue/README.md), a human catches a missing check, compares six testing configurations and chooses between the two that verified correctly. See how a cheaper option can take longer.

[Watch the concept video · MP4 · 1:52](https://raw.githubusercontent.com/leonard01/agentic-testing-research/main/docs/measuretrue/MeasureTrue-Walkthrough.mp4) · [Explore the network diagram](docs/measuretrue/README.md#the-testing-network) · [Read the transcript](docs/measuretrue/MeasureTrue-Walkthrough.md) · [Explore test creation and blind reconstruction](https://github.com/leonard01/agentic-testing-research/issues/37)

The walkthrough illustrates the intended v0.3 experience using synthetic data, simulated outcomes and illustrative costs. See [research findings](FINDINGS.md) for measured public research results and their limits. The research programme below remains distinct from the MeasureTrue implementation roadmap.

## Explore the research

**Follow a test from scenario to decision.** The [human walkthrough](docs/test-lifecycle.md) follows a customer request through TP1 and RP1 with a human-verified reference. The [agent execution guide](docs/test-lifecycle-agent.md) covers the same nine stages, including what each role sees, what to save and how to resume.

**Taking part in the independent Workshop review?** [Start with the handover](docs/workshop-review.md) and assess the unlabelled replies before reading the findings.

**Default for all research runs** — Use the fewest new model calls needed to establish the claim. Start with saved evidence and offline checks. For [candidate discovery](docs/case-complexity.md#screening-candidates), test each prepared reply once with the relevant profile alone. Move on after a clean result. Add a repeat, another profile or an independent review only when it answers a specific open question. A full verification baseline has a separate purpose.

## What we’re testing

We start by comparing **zero testing agents (TP0) with one (TP1)** on exactly the same reply and evidence. Then we ask whether an extra reviewer or independent tester catches errors that the simpler approach missed, what new errors it introduces and how much extra time and how many extra tokens it uses.

A customer support agent can correctly decide that it needs more information and then ask about an unrelated purchase. A check of the decision label alone passes. In a [saved comparison](examples/agentic-testing-methods/README.md#at-006-request-results), TP1 and TP2 flag the question. **A tester that correctly rejects a defective reply has done its job.**

## What works today

The proof of concept on main includes a local research UI, offline replay of saved experiments and optional live evaluations for two fictional agents. [Inventory development](https://github.com/leonard01/agentic-testing-research/blob/da3b47d9b6f3d7e76b092b76f6bfa720c1bc76a3/docs/inventory-follow-up.md#delayed-releases) adds a third agent on a separate branch.

### Agents under test

| Agent | What we can examine |
| --- | --- |
| [Classification](FINDINGS.md#classification-closeout) | Whether a customer support decision follows the refund policy, cites the right order and asks a useful clarification. The 22 cases are retained for regression testing. |
| [Workshop Scheduling](docs/workshop-scheduling.md) | Whether a plan for linked sessions fits the inventory, uses an optimal schedule, calculates fees correctly and gives sound reasons and next steps. The scheduler cannot book rooms. |

### Testing profiles

| Profile | How it checks a reply |
| --- | --- |
| **TP0 · Decision only** | A deterministic check compares the decision label with the expected decision. No testing agent runs. |
| **TP1 · One tester** | One agent assesses individual requirements. Deterministic checks validate its findings and check supported facts. |
| [**TP2 · Tester and internal reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | A reviewer examines the tester’s finding in a separate conversation with the same evidence. |
| [**TP3 · Independent testers**](docs/pf3-pilot.md) | Two testers assess the evidence separately. A third agent reconciles disagreements in one round. |

**[Workshop TP4 pilot](docs/tp4-pilot.md#four-matched-replies)** compares two four-agent arrangements on the same four saved TP3 errors. TP4a adds an independent solver to two blind testers. TP4b adds a third blind tester. Each has its own adjudicator. [Inspect the saved comparisons](http://127.0.0.1:4188/workshops/tp4) to see where their verdicts diverged, which attempts were incomplete and what each profile cost. The pilot covers selected replies. The full comparison with matched controls remains open.

Earlier reports use **PF0–PF3** for these profiles. **RP1** is a separate Test Results Review Agent. It can inspect an eligible live result for mistakes in the tester’s judgment or gaps in the checks. Its agreement alone cannot verify the oracle.

<a id="cases-in-the-demo"></a>

### How to read a comparison

- **Test result** tells you how the selected profile judged this reply. Inspect individual requirements too. A correct overall verdict can hide a faulty reason.
- **Known verification issues** shows where that profile has had problems across replies for the case. An empty history gives no assurance of reliability.
- **Review Agent** shows whether RP1 reviewed this result and what it found. A missing review is an open question.

The [case complexity rules](docs/case-complexity.md) group cases by where profiles have known verification issues. C1 through C4 start at TP0 through TP3 respectively. For example, C3 means TP0 and TP1 have known issues while TP2 and TP3 have none recorded. **Mixed results** flags a regression at a higher level. In earlier TP0–TP3 reports, **C5 or higher** means all four profiles have issues. The [Workshop selector](docs/case-complexity.md#workshop-pilot-groups) separates C5, C6+ and TP4 pending. **Unconfirmed** means there is no usable evidence yet. These groups describe the available evidence and can change as we learn more.

<a id="try-the-demo"></a>

**Pendra concurrency.** The local UI and CLI share two reserved calls across processes on the same machine and OS account. Independent requests can overlap. Dependent steps wait for their inputs. Use `PENDRA_CONCURRENCY=1` for a serial control and `npm run pendra:metrics` for queue, latency, overlap, errors and token usage. [Read the validation and reporting guide](docs/pendra-concurrency.md).

## Run the research UI

From the repository root with Node.js 24.12 or later, run

```sh
npm run ui
```

Open the [local UI](http://127.0.0.1:4188/) or go straight to the [unrelated purchase example](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number). Saved examples run offline without a model account.

1. Choose [Classification](http://127.0.0.1:4188/profiles?mode=compare) or [Workshop Scheduling](http://127.0.0.1:4188/workshops). Use **Single test** for one profile or **Compare testing profiles** to give several profiles the same reply.
2. Choose the profiles, filter by **Complexity level** and select a case. A prepared reply skips the agent under test. Open **Case history** and expand **Saved verification baseline** to inspect recorded trials.
3. For a live evaluation, [configure an adapter](examples/agentic-testing-methods/README.md#run-in-the-browser) and confirm the model calls. RP1 is on by default for eligible profiles and can be switched off. A fresh reply needs its own reference assessment.

### Verification baseline for each agent under test

Run `npm run verification:baseline` to replay the saved comparisons or add `-- --json` for trial IDs, revisions, individual errors and gaps. A paired case includes two replies, one expected to pass and one expected to fail.

| Saved TP0–TP3 comparisons | Cases with both replies | Pairs with separate RP1 evidence |
| --- | ---: | ---: |
| Classification | 4 of 22 | 0 |
| Workshop Scheduling | 19 of 19 | 7 |

The Workshop baseline covers the original 19 cases. The Workshop menu also includes amended permit and equipment rental from the TP4 pilot. Classification also has one reply from another case. These counts measure **coverage of the saved comparisons**. They say nothing about how many reference judgments have been independently verified. Replaying a saved trial shows what happened then. A fresh evaluation tests whether it happens again.

| Offline command | What to inspect |
| --- | --- |
| `npm run challenges` | [Matched Classification replies](FINDINGS.md#six-matched-classification-challenges) where adding review can change a verdict. |
| `npm run pf3:evidence` | [Classification evidence](examples/agentic-testing-methods/PF3-Evidence-Experiment.md) behind the decision to retain TP3 for this round. |
| `npm run workshops:round` | [Workshop coverage](docs/workshop-scheduling.md#verification-round) and gaps by complexity level. |
| `npm run workshops:repeats` | [Repeated trials](docs/workshop-repeats.md) comparing verdict consistency with the quality of the reasoning. |
| `npm run workshops:limits` | [Earlier TP3 experiments and attendance](docs/workshop-limits.md) |
| `npm run workshops:study` | [Original insurance results](docs/workshop-investigation.md) |
| `npm run tp4` | [TP4a and TP4b verdicts, follow-ups and costs](docs/tp4-pilot.md) |

## Research scope and exit criteria

The aim is to give the implementation team an evidence-based architecture for agentic testing. We stop investigating a question when we can explain which design to use, where it fails and what still needs validation. If the evidence falls short, we record the gap and the next test that could change the decision.

**Four agents under test (AUTs), aiming for TP6 and TC7.** [The research sequence](ROADMAP.md#four-agents-under-test) moves from Classification and Workshop Scheduling to Simulated Inventory Operations (AUT3) and [Simulated AML Investigation (AUT4)](https://github.com/leonard01/agentic-testing-research/issues/31). Each new agent must expose a distinct verification problem that justifies at least one new numeric Testing Profile (TP) level. Inventory targets TP5 and AML targets TP6.

| Depth | What we plan to do here |
| --- | --- |
| **Core research** | Compare TP0 with TP1 first. Test simpler alternatives before adding roles. Develop new Review Profiles (RPs) against independently assessed histories, starting with RP0 versus RP1. Build enough matched valid and defective tests across the portfolio to measure each level. |
| **Research tooling** | Build [configurable batch execution and results comparison](ROADMAP.md#batch-execution-and-results) for selecting cases, testing profiles and review profiles, repeating assessments and comparing saved experiments. |
| **Limited prototypes** | Compare human, deterministic and agent-assisted test creation. Reconstruct acceptance criteria and check the wider requirements. Try two oracle changes on frozen evidence. Demonstrate the full lifecycle through human dispute resolution, correction and retesting. |
| **Exploratory work** | Try one custom profile, compare it with the existing profile on saved results, check one alternative agent backend and define what an optional Overseer would need to know. |

The [exit criteria](ROADMAP.md#research-exit-criteria) depend on the claim. A single verified example can establish that a failure occurs. Recommending a profile also requires matched controls, repeat assessments, regression checks and a cost comparison. Claims about transfer require evidence from at least two materially different agents.

### How far to take testing

**Target Test Complexity (TC) is one above the highest numeric TP level developed.** TP5 calls for TC6 and TP6 for TC7. If the evidence justifies TP7, extend the target to TC8. TP6a and TP6b both count as TP6. We want tests the highest level can verify after simpler alternatives prove inadequate. We can stop there without forcing that level to fail. [Evidence determines the actual level](docs/case-complexity.md#dynamic-tc-target). Existing C labels remain in saved results.

### Final baseline campaign

Once the profiles and suites are ready, [run a controlled comparison across all four agents](ROADMAP.md#final-baseline-campaign). Plan three independent pairs per level for TC1–TC4 and five per level from TC5 through the target, shared across the agents. At TC7 that means **27 pairs and 54 frozen replies or traces** plus regression and held-out controls. Plan five fresh assessments per applicable agentic TP configuration per reply. Measure verification errors, repeatability, time, tokens and cost. Compare reviewers separately on the same completed histories.

Publish reproducible results and limitations with the [Implementation Decision Register](https://github.com/leonard01/agentic-testing-research/issues/42) and [research handover](https://github.com/leonard01/agentic-testing-research/issues/17). The campaign is planned. Its size will depend on confirmed tests, applicable configurations and the approved budget.

### How we compare testing configurations

In [targeted discovery](docs/case-complexity.md#comparing-every-active-configuration), screen the profile whose weakness the case was designed to expose. For a complete comparison, run every candidate and its matched controls against **every active, applicable configuration at that level**. Include selected simpler cases to check for regressions.

If TP4a fails and TP4b qualifies, the case can be **C5 · configuration-dependent** once lower levels are ruled out. If active TP4c remains untested, mark the comparison incomplete. Only escalate when every applicable arrangement at that level has proved inadequate. Adding TP4d reopens relevant C5 and harder cases for reassessment.

Track [unique verification contribution](docs/case-complexity.md#unique-verification-contribution) to see which cases only one configuration handles successfully. Report time, cost and regressions alongside it.

<a id="planned-work-in-this-research-project"></a>

## Current research and planned work

**The Workshop TP4a/TP4b pilot is complete.** [Inventory](https://github.com/leonard01/agentic-testing-research/issues/14), [Review Profiles](https://github.com/leonard01/agentic-testing-research/issues/43) and the batch runner can proceed in parallel. The [delayed-release experiment](https://github.com/leonard01/agentic-testing-research/blob/da3b47d9b6f3d7e76b092b76f6bfa720c1bc76a3/docs/inventory-follow-up.md#delayed-releases) exposed a false rejection of a valid trace. Missing verdicts on the defective control leave the comparison incomplete. This is a TC6 candidate.

The [Review Profile study](ROADMAP.md#review-profile-experiments) starts by comparing no agentic review (RP0) with the current reviewer (RP1). The first new design, **RP2c**, gives one reviewer responsibility for checking verdicts and another for finding gaps in test coverage. We’ll later test whether the same approach catches mistakes hidden in an order’s execution history.

### Planned fourth and final agent — Simulated AML Investigation

Can a tester spot an investigation that reached the right decision but missed a required inquiry? The [anti-money laundering (AML) agent](ROADMAP.md#simulated-aml-investigation) will choose which fictional records to inspect, follow links between parties and decide when it has enough evidence to close an alert, request information or escalate for human review.

In one planned test, two investigations correctly escalate the same payment. Only one checks a related supplier after the evidence triggers that duty under the fictional policy. We’ll test whether TP5 catches the omission and accepts other valid ways to establish the same facts. If a gap persists, the TP6 experiment will independently derive the required inquiries and compare them with the trace.

### Planned batch execution and results comparison

[Ticket #41](https://github.com/leonard01/agentic-testing-research/issues/41) brings the batch runner into this research project. Select cases by level, family, previous issues or individual ID. Choose testing and review configurations independently. Set separate repetition counts for the agent under test, testers and reviewers. Batch work will share the two Pendra slots with interactive runs.

For example, once TP5 is available, compare TP4 and TP5 on saved C4 and C5 replies for five rounds, with RP1 reviewing each completed round. Preview the workload, tokens and expected duration at the configured concurrency before starting. The [results view](ROADMAP.md#read-the-report) will compare verification issues, consistency, review findings, time and cost. Open a cell to inspect the underlying trials.

Save, clone, pause or resume a batch, compare it with an earlier run, or [test different reviewers](https://github.com/leonard01/agentic-testing-research/issues/43) on its frozen results without repeating subject or tester calls. Replaying a saved report offline requires no model calls. Unattended GitHub Actions runs are planned with checkpoints and a shared limit of two concurrent Pendra calls across the project.

### Other research questions

| Planned capability | Research question |
| --- | --- |
| [Oracle sensitivity](https://github.com/leonard01/agentic-testing-research/issues/32) | If we change the reference twice on a small, fixed set of results, which conclusions survive? Deeper oracle design belongs to a separate project. |
| [Workshop TP4 evidence](https://github.com/leonard01/agentic-testing-research/issues/36) | Where did the completed TP4a and TP4b pilot find different results? Keep [independent reference review](docs/workshop-review.md) and unresolved comparisons visible when interpreting the findings. |
| [Review Profiles](https://github.com/leonard01/agentic-testing-research/issues/43) and [fault testing](https://github.com/leonard01/agentic-testing-research/issues/35) | Do independent reviewers (RP2a), a reviewer and challenger (RP2b), or specialists (RP2c) catch more verified mistakes than RP1? Consider RP3 adjudication if disagreements persist. |
| [Test creation and reconstruction](https://github.com/leonard01/agentic-testing-research/issues/37) | Can a separate agent infer the acceptance criteria and wider requirements from the tests alone? Compare with the originals to expose omissions, misinterpretations and scope creep. Keep exploratory edge cases separate from approved failure criteria. |
| [Inspectable tests](https://github.com/leonard01/agentic-testing-research/issues/33) and [human oversight](https://github.com/leonard01/agentic-testing-research/issues/34) | Can people trace a check to the requirement and evidence, resolve a dispute and see how a correction changes the findings? |
| [Simulated Inventory Operations · third agent](https://github.com/leonard01/agentic-testing-research/issues/14) | Can a tester catch an unauthorised charge that was later refunded, even when the final balance and cancellation message are correct? The [simulator under development](planning/AT-009-Action-Taking-Agent-Experiment.md) combines multi-turn orders across warehouses, competing stock changes, expiring permissions, payments and recovery from partial failures. |

## Planned for the follow-on project

The [MeasureTrue customer journey](docs/measuretrue/README.md) applies this research to one decision. Which testing and review profiles should a team use for a given test, based on verified outcomes and the resources each combination used?

The four-agent R&D scope is set. Service planning is under way while the remaining experiments and baseline campaign supply evidence for design decisions. The [follow-on implementation project](ROADMAP.md#evaluating-testing-networks-in-the-follow-on-project) will help teams build evidence for trusting their own processes. The aim is to connect [their own agentic service](https://github.com/leonard01/agentic-testing-research/issues/38), create suites and compare how different arrangements of test creators, testers and reviewers perform on their risks. That project will distinguish finer levels of service complexity and establish which testing configurations suit each service. General-purpose chat is deferred to that project.

- **Production batch scheduling and adaptive routing** will build on the research runner. The follow-on service will evaluate when a lighter check or escalation is justified and use batch-only results review.
- **[User-defined profiles and continuous optimisation](https://github.com/leonard01/agentic-testing-research/issues/40)** will let teams run a challenger alongside the current profile on the same evidence and decide whether to adopt it.
- **[Optional Overseer](https://github.com/leonard01/agentic-testing-research/issues/39)** advice could come from a fresh agent the user starts or a hosted service available by API. Teams will be able to create tests, run comparisons and interpret results without either adviser.

See the [research findings](FINDINGS.md) for observed results and limitations, and the [roadmap](ROADMAP.md#remaining-research-programme) for planned work and dependencies.
