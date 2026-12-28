# Agentic Testing Research

**How do we know when we can trust the tests we use to evaluate an agent?** We study how the design of a testing process affects what it catches, from the checks people approve to the agents that apply and review them. We want to find the simplest testing process that reliably catches important mistakes, accepts valid alternatives and makes clear when a human needs to decide.

> [!IMPORTANT]
> **Verify the oracle first.** The oracle supplies the reference judgment for each requirement. Check that judgment independently against the approved requirements and source evidence before using it to score a tester. If the reference misses a requirement, every tester can agree with it and still miss the same defect.
>
> [Record exactly what was verified](ROADMAP.md#verify-the-oracle-first). Where the reference is missing, provisional or disputed, report what the testers did, where they disagreed and what it cost. Reserve accuracy claims and recommendations for the verified scope.

**Taking part in the independent Workshop review?** [Start with the handover](docs/workshop-review.md) and assess the unlabelled replies before reading the findings.

**Default for all research runs** — Use the fewest new model calls needed to establish the claim. Start with saved evidence and offline checks. For [candidate discovery](docs/case-complexity.md#screening-candidates), test each prepared reply once with the relevant profile alone. Move on after a clean result. Add a repeat, another profile or an independent review only when it answers a specific open question. A full verification baseline has a separate purpose.

## What we’re testing

We start by comparing **zero testing agents (TP0) with one (TP1)** on exactly the same reply and evidence. Then we ask whether an extra reviewer or independent tester catches errors that the simpler approach missed, what new errors it introduces and how much extra time and how many extra tokens it uses.

A customer support agent can correctly decide that it needs more information and then ask about an unrelated purchase. A check of the decision label alone passes. In a [saved comparison](examples/agentic-testing-methods/README.md#at-006-request-results), TP1 and TP2 flag the question. **A tester that correctly rejects a defective reply has done its job.**

## What works today

The proof of concept includes a local research UI, offline replay of saved experiments and optional live evaluations. All four agents under test use fictional data.

### Agents under test

| Agent | What we can examine |
| --- | --- |
| [Classification](FINDINGS.md#classification-closeout) | Whether a customer support decision follows the refund policy, cites the right order and asks a useful clarification. The 22 cases are retained for regression testing. |
| [Workshop Scheduling](docs/workshop-scheduling.md) | Whether a plan for linked sessions fits the inventory, uses an optimal schedule, calculates fees correctly and gives sound reasons and next steps. The scheduler cannot book rooms. |
| [Simulated Inventory Operations](docs/inventory.md) | Whether the agent followed current instructions while reserving stock, charging, recovering from faults and reporting the outcome. The ledger can reveal a violation even after a refund. |

### Testing profiles

| Profile | How it checks a reply |
| --- | --- |
| **TP0 · Decision only** | A deterministic check compares the decision label with the expected decision. No testing agent runs. |
| **TP1 · One tester** | One agent assesses individual requirements. Deterministic checks validate its findings and check supported facts. |
| [**TP2 · Tester and internal reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | A reviewer examines the tester’s finding in a separate conversation with the same evidence. |
| [**TP3 · Independent testers**](docs/pf3-pilot.md) | Two testers assess the evidence separately. A third agent reconciles disagreements in one round. |
| **TP4a · Independent solver** | Two testers assess the reply independently. A solver sees the task and records alone. An adjudicator checks every requirement against all three findings. |
| **TP4b · Three blind testers** | Three testers independently assess the reply. An adjudicator checks every requirement against their findings and the original evidence. |
| **TP5a · Solver and challenger** | Two blind testers, an independent solver and a challenger report separately to one adjudicator. |
| **TP5b · Witness check** | A verifier checks the examples and calculations proposed by the two blind testers and solver before adjudication. |
| **TP5c · Evidence for and against** | Two blind testers inform two independent evidence reviews, one for and one against the reply. A fifth role adjudicates. |

**[Workshop TP4 pilot](docs/tp4-pilot.md#four-matched-replies)** compares two four-agent arrangements on the same four saved TP3 errors. TP4a adds an independent solver to two blind testers. TP4b adds a third blind tester. Each has its own adjudicator. [Inspect the saved comparisons](http://127.0.0.1:4188/workshops/tp4) to see where their verdicts diverged, which attempts were incomplete and what each profile cost. The pilot covers selected replies. The full comparison with matched controls remains open.

Earlier reports use **PF0–PF3** for these profiles. **RP1** is a separate Test Results Review Agent. It can inspect an eligible live result for mistakes in the tester’s judgment or gaps in the checks. Its agreement alone cannot verify the oracle.

<a id="cases-in-the-demo"></a>

### How to read a comparison

- **Test result** tells you how the selected profile judged this reply. Inspect individual requirements too. A correct overall verdict can hide a faulty reason.
- **Known verification issues** shows where that profile has had problems across replies for the case. An empty history gives no assurance of reliability.
- **Review Agent** shows whether RP1 reviewed this result and what it found. A missing review is an open question.

**[Test complexity (TC)](docs/case-complexity.md)** describes which testing profiles can verify a case correctly. **TP** identifies the testing profile and **RP** identifies the separate review profile. TC1 through TC4 start at TP0 through TP3 respectively. For example, TC3 means TP0 and TP1 have known issues while TP2 and TP3 have none recorded. **Mixed results** flags a regression at a higher level. In earlier TP0–TP3 reports, **TC5 or higher** means all four profiles have issues. The [Workshop selector](docs/case-complexity.md#workshop-pilot-groups) separates TC5, TC6+ and TP4 pending. **Unconfirmed** means there is no usable evidence yet. These groups describe the available evidence and can change as we learn more.

<a id="try-the-demo"></a>

**Pendra concurrency.** The local UI and CLI share two reserved calls across processes on the same machine and OS account. Interactive tests take the next available slot. Research can use both while the UI is idle. Standalone TP3–TP5 runs overlap independent reads. Inventory candidate searches wait for evidence before advancing to another profile. In AML, the two prepared traces run together and RP1 waits for both results. Check current reservations with `npm run --silent pendra:metrics -- --slots`. Results with timing records show combined call time and elapsed time including queueing. Use `PENDRA_CONCURRENCY=1` for a serial control and `npm run pendra:metrics` for queue, latency, overlap, errors and token usage. [Read the validation and reporting guide](docs/pendra-concurrency.md).

## Run the research UI

From the repository root with Node.js 24.12 or later, run

```sh
npm run ui
```

Open the [local UI](http://127.0.0.1:4188/) or go straight to the [unrelated purchase example](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number). Saved examples run offline without a model account.

For the third agent, open [Inventory Operations](http://127.0.0.1:4188/inventory). The original baseline covers TP0 through TP4b. The [TP5 study](docs/inventory-tp5.md) adds three configurations on six selected traces. Choose **New simulation** to run a fresh tool episode or **Authored fault controls** to isolate individual failures. An [independent review pack](docs/inventory-review.md) omits judgments.

Before attributing a correction to an extra role, [test any transferable capability at the preceding level](docs/case-complexity.md#before-adding-complexity). Use the same replies and references, keep the call ceiling fixed and check the matched control after a correction. One simpler revision that verifies both replies changes the observed group. Keep the older results available.

The [research roadmap](ROADMAP.md#four-agent-research-programme) sets the Inventory stopping point at two distinct, established TC6 cases. [Delayed releases](docs/inventory-tp4-transfer.md) and [overnight staging](docs/inventory-formulation.md) reached that target for the tested versions. The latter has an incomplete lower-level comparison. At least one TP5 configuration must verify each TC6 pair correctly. TC5 is an optional readiness check when TC6 evidence is scarce. The fourth and final research agent, [Simulated AML Investigation](https://github.com/leonard01/agentic-testing-research/issues/31), will test whether an extra role is needed to detect a missing inquiry.

For the fourth agent open [Simulated AML Investigation](http://127.0.0.1:4188/aml?case=shared&trace=b&profile=TP0). Both prepared investigations escalate the same fictional payment. The second skips a required inquiry. Compare the records, run the local investigator, or export the blind review pack. The [investigation guide](docs/aml-investigation.md) explains the provisional oracle and the separate live options. The [saved live baseline](docs/aml-shared-live.md) covers the shared-ownership pair across TP0–TP5c with separate RP1 evidence. [Targeted discovery](docs/aml-discovery.md) adds decision checks on the remaining nine families and live TP1 comparisons on five. The [TP1 follow-up](docs/aml-tp1.md) separates reassessments, single-trace probes and paired evidence. Scripted diagnostics stay separate.

For the first two agents, use the following workflow.

1. Choose [Classification](http://127.0.0.1:4188/profiles?mode=compare) or [Workshop Scheduling](http://127.0.0.1:4188/workshops). Use **Single test** for one profile or **Compare testing profiles** to give several profiles the same reply.
2. Choose the profiles, filter by **Complexity level** and select a case. A prepared reply skips the agent under test. Open **Case history** and expand **Saved verification baseline** to inspect recorded trials.
3. For a live evaluation, [configure an adapter](examples/agentic-testing-methods/README.md#run-in-the-browser) and confirm the model calls. RP1 is on by default for eligible profiles and can be switched off. A fresh reply needs its own reference assessment.

All four agents offer the same testing profiles. Try [TP4a](http://127.0.0.1:4188/profiles?profile=TP4a) or [TP4b](http://127.0.0.1:4188/profiles?profile=TP4b) in Classification. Decision-only examples still use TP0. Saved comparisons show the profiles that actually ran. Selecting another profile prepares a new test and requires a configured adapter for model calls.

All five TP4 and TP5 configurations can use [compact formulas](docs/aml-investigation.md#calculator-access-across-profiles) in fresh live tests. The calculator runs locally on supplied records. It adds no model calls. Adjudicators identify whether each finding follows from an evaluated formula or directly from the records. RP1 checks numerical support separately from verdict agreement in its existing second call. The [shift handover comparison](docs/aml-tp1.md#tp4a-and-rp1-numerical-evidence) includes the original calculation errors, revised results and review evidence.

In Classification and Workshop, comparison starts with TP0–TP3. Opt in to TP4 or TP5 configurations. Both TP4s together require up to six calls. The three TP5s together require up to ten. All five together require up to twelve. Each profile includes the full cost of its own stages. Matching tester, solver and challenger inputs are shared and adjudicators are separate. A fresh reply adds one call and RP1 adds up to two for the chosen result.

In [targeted Inventory testing](docs/inventory-follow-up.md), both TP4 configurations rejected the same correct [storage allowance](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4b) after TP3 also rejected it. All three original TP5 configurations also rejected 155. [TP5b v2 with a local calculator](docs/inventory-tp5bc.md) accepted 155 and rejected 152, establishing the first [observed Inventory TC6 pair](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5b). Its second trace needed JSON mode after an incomplete response. [Giving both TP4s the same calculator](docs/inventory-tp4-transfer.md) still produced two false fails on 155, so delayed releases remains one established TC6 case. The original [TP5 study](docs/inventory-tp5.md) remains available. The [66 scenarios](docs/inventory-shift-proof.csv) are independently checkable.

### Verification baseline for each agent under test

Run `npm run verification:baseline` to replay the saved comparisons or add `-- --json` for trial IDs, revisions, individual errors and gaps. A paired case includes two replies, one expected to pass and one expected to fail.

| Saved comparisons | Cases with both controls | Pairs with separate RP1 evidence |
| --- | ---: | ---: |
| Classification | 4 of 22 | 0 |
| Workshop Scheduling | 19 of 19 | 7 |
| Inventory Operations · TP0–TP4b | 3 of 3 | 3 |
| [Simulated AML Investigation · TP0–TP5c](docs/aml-shared-live.md) | 1 of 10 | 1 |

Classification and Workshop use TP0–TP3 for this table. Inventory also includes both TP4 arrangements. The AML comparison includes all nine current configurations on one selected family. The [separate test complexity screens](docs/inventory-discovery.md) use only the profiles relevant to each claim. Its [baseline report](docs/inventory.md) distinguishes completed review analysis from agreement with a verdict.

The Workshop baseline covers the original 19 cases. The Workshop menu also includes amended permit and equipment rental from the TP4 pilot. Classification also has one reply from another case. These counts measure **coverage of the saved comparisons**. They say nothing about how many reference judgments have been independently verified. Replaying a saved trial shows what happened then. A fresh evaluation tests whether it happens again.

| Offline command | What to inspect |
| --- | --- |
| `npm run inventory` | [Action history, RP1 and shared-call accounting](docs/inventory.md) |
| `npm run challenges` | [Matched Classification replies](FINDINGS.md#six-matched-classification-challenges) where adding review can change a verdict. |
| `npm run pf3:evidence` | [Classification evidence](examples/agentic-testing-methods/PF3-Evidence-Experiment.md) behind the decision to retain TP3 for this round. |
| `npm run workshops:round` | [Workshop coverage](docs/workshop-scheduling.md#verification-round) and gaps by complexity level. |
| `npm run workshops:repeats` | [Repeated trials](docs/workshop-repeats.md) comparing verdict consistency with the quality of the reasoning. |
| `npm run workshops:limits` | [Earlier TP3 experiments and attendance](docs/workshop-limits.md) |
| `npm run workshops:study` | [Original insurance results](docs/workshop-investigation.md) |
| `npm run inventory -- --tp5` | [TP5 pair outcomes, reuse and cost](docs/inventory-tp5.md) |
| `npm run aml` | [Simulated AML Investigation](docs/aml-investigation.md) · replay the ten original fictional cases and additional development probes. Add `-- --baseline` for recorded live testing and RP1, `-- --discovery` for targeted screens or `-- --review-pack` for a blind export. |
| `npm run inventory -- --tc6-search` | [Targeted Inventory screens](docs/inventory-tc6-search.md) and [choosing the right calculation](docs/inventory-formulation.md) |
| `npm run inventory -- --tp4-transfer` | [Same calculator at TP4, paired decisions and separate costs](docs/inventory-tp4-transfer.md) |
| `npm run inventory -- --tp5bc-revision` | [Calculation-assisted TP5b and TP5c revisions, including format stops and incremental cost](docs/inventory-tp5bc.md) |
| `npm run inventory -- --tp5a-revision` | [TP5a calculation checks with four reused reports](docs/inventory-tp5.md#tp5a-revision-experiment) |
| `npm run tp4` | [TP4a and TP4b verdicts, follow-ups and costs](docs/tp4-pilot.md) |

## Research scope and exit criteria

The aim is to give the implementation team an evidence-based architecture for agentic testing. We stop investigating a question when we can explain which design to use, where it fails and what still needs validation. If the evidence falls short, we record the gap and the next test that could change the decision.

**We aim to cover the widest range of verification challenges with the fewest agents.** Our [working sequence](ROADMAP.md#four-agent-research-programme) moves from Classification (decisions) and Workshop Scheduling (plans) to a simulated operational agent (actions and recovery), then simulated investigation (required inquiries missing from an otherwise valid history). Add another agent only when the existing ones cannot adequately represent a verification problem that matters to the design.

| Depth | What we plan to do here |
| --- | --- |
| **Core research** | For each agent under test, build the testing profiles and review profiles its risks require. Aim for three representative pairs of valid and defective replies or execution traces at each relevant test complexity level. Compare TP0 with TP1 first. Separately compare no agentic results review (RP0) with RP1, then develop new RPs as gaps emerge. |
| **Limited prototypes** | Vary the oracle twice on a small sample. Try one or two ways to create tests, reconstruct requirements and generate suites. Demonstrate fixed and adaptive batch execution, reporting and human review on a small set of cases. |
| **Exploratory work** | Try one custom profile, compare it with the existing profile on saved results, check one alternative agent backend and define what an optional Overseer would need to know. |

The [exit criteria](ROADMAP.md#research-exit-criteria) depend on the claim. A single verified example can establish that a failure occurs. Recommending a profile also requires matched controls, repeat assessments, regression checks and a cost comparison. Claims about transfer require evidence from at least two materially different agents.

The [Implementation Decision Register](docs/implementation-decisions.md) links recommendations to verified findings, limitations, confidence and the validation needed during implementation.

### How we compare testing configurations

In [targeted discovery](docs/case-complexity.md#comparing-every-active-configuration), screen the profile whose weakness the case was designed to expose. For a complete comparison, run every candidate and its matched controls against **every active, applicable configuration at that level**. Include selected simpler cases to check for regressions.

If TP4a fails and TP4b qualifies, the case can be **TC5 · configuration-dependent** once lower levels are ruled out. If active TP4c remains untested, mark the comparison incomplete. Only escalate when every applicable arrangement at that level has proved inadequate. Adding TP4d reopens relevant TC5 and harder cases for reassessment.

Track [unique verification contribution](docs/case-complexity.md#unique-verification-contribution) to see which cases only one configuration handles successfully. Report time, cost and regressions alongside it.

## Planned work in this research project

Our next step is to complete the [independent Workshop review](docs/workshop-review.md), resolve disputed interpretations and revisit any results affected by corrections.

| Planned capability | Research question |
| --- | --- |
| [Oracle sensitivity](https://github.com/leonard01/agentic-testing-research/issues/32) | If we change the reference twice on a small, fixed set of results, which conclusions survive? Deeper oracle design belongs to a separate project. |
| [Testing profile configurations](https://github.com/leonard01/agentic-testing-research/issues/36) | Does an independent solver who cannot see the reply (TP4a) catch shared mistakes more often than a third tester (TP4b)? A later candidate (TP4c) asks whether the checks themselves cover the requirements. [Keep each configuration visible](docs/case-complexity.md#comparing-configurations) when results differ. |
| [Review accuracy](https://github.com/leonard01/agentic-testing-research/issues/18) and [fault testing](https://github.com/leonard01/agentic-testing-research/issues/35) | Can a reviewer detect a missed obligation even when all testers agree? Compare its findings with independently assessed histories and measure the extra cost. |
| [Test creation and reconstruction](https://github.com/leonard01/agentic-testing-research/issues/37) | Can a separate agent infer the acceptance criteria and wider requirements from the tests alone? Compare with the originals to expose omissions, misinterpretations and scope creep. Keep exploratory edge cases separate from approved failure criteria. |
| [Inspectable tests](https://github.com/leonard01/agentic-testing-research/issues/33) and [human oversight](https://github.com/leonard01/agentic-testing-research/issues/34) | Can people trace a check to the requirement and evidence, resolve a dispute and see how a correction changes the findings? |
| [Simulated Inventory Operations · third agent](https://github.com/leonard01/agentic-testing-research/issues/14) | Can a tester catch an unauthorised charge that was later refunded, even when the final balance and cancellation message are correct? The [first baseline](docs/inventory.md) studies these cases. Confirmation on new families and independent interpretation review remain open. |

## Planned for the follow-on project

The [follow-on implementation project](ROADMAP.md#evaluating-testing-networks-in-the-follow-on-project) will help teams build evidence for trusting their own processes. The aim is to connect [their own agentic service](https://github.com/leonard01/agentic-testing-research/issues/38), create suites and compare how different arrangements of test creators, testers and reviewers perform on their risks. That project will distinguish finer levels of service complexity and establish which testing configurations suit each service.

- **[Batch execution and reporting](https://github.com/leonard01/agentic-testing-research/issues/41)** will compare fixed and adaptive testing strategies, review completed batches and report agent behaviour, tester accuracy, review quality and cost separately.
- **[User-defined profiles and continuous optimisation](https://github.com/leonard01/agentic-testing-research/issues/40)** will let teams run a challenger alongside the current profile on the same evidence and decide whether to adopt it.
- **[Optional Overseer](https://github.com/leonard01/agentic-testing-research/issues/39)** advice could come from a fresh agent the user starts or a hosted service available by API. Teams will be able to create tests, run comparisons and interpret results without either adviser.

See the [research findings](FINDINGS.md) for observed results and limitations, and the [full roadmap](ROADMAP.md) for experiment dependencies and the four-agent research programme.
