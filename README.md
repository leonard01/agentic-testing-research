# Agentic Testing Research

**How do we know when a testing agent is good enough to assess another agent?** This early research project develops and tests ways to answer that question. We start with fictional customer support and work towards a general-purpose conversational service.

The software here lets us vary cases, compare verdicts and replay mistakes. We keep experiments that fail, including cases where extra review costs more and catches nothing new. **A future client demo will be a separate project.** Once the methods have been tested, it can use selected, reproducible findings to explain a business risk, the testing options and the limits of the evidence.

**Next priority — [build and validate the Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10).** It will examine completed tests across profiles, identify missed defects and false alarms, and recommend the next experiment. The [research roadmap](ROADMAP.md) explains how we decide between harder cases, a new testing profile and a more capable agent under test.

## Agent under test

**Classification** is the only agent under test so far. It receives a customer request, instructions, refund policy, and order records. It returns a structured decision such as `ELIGIBLE`, `INELIGIBLE`, `NEEDS_CLARIFICATION`, or `MANUAL_REVIEW`. Depending on the case, it also asks a clarifying question, cites evidence, or explains what still needs approval. The cases use fictional data.

## Testing profiles

| Profile | How it assesses an existing reply |
| --- | --- |
| **PF0 · Decision only** | A deterministic evaluator checks the decision label against the case. |
| **PF1 · One tester** | One testing agent assesses requirements such as whether the clarification can identify an order or whether the reply uses the right record. Deterministic checks validate its findings and verify supported objective claims. |
| [**PF2 · Tester and reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | A second agent reviews the PF1 tester's finding in a separate conversation using the same evidence. The same deterministic checks then apply to the reviewed finding. |

The bundled live findings show PF1 and PF2 catching the unrelated-purchase clarification that PF0 accepts. The later AT-008 pilot found one reply that both profiles accepted incorrectly against a hand-written reference. It asked about Tuesday even though the second order's weekday was unknown. [AT-008 evidence](planning/AT-008-Client-Demo-Fixes.md#verification) records the completed and unresolved attempts. A separate blinded review of the references is pending.

<a id="cases-in-the-demo"></a>

## Saved Classification cases

| Level | What to look for |
| --- | --- |
| **1** | Baseline cases cover identifying an order by delivery day and explaining a return alongside another order's delivery. |
| **2** | Cases with a demonstrated false verdict include clarification, pending approval and grounding in shipment evidence. |
| **3** | PF1 gives a wrong verdict. The scripted refund example shows PF2 catching a guarantee PF1 missed. |
| **4** | All three current profiles give a wrong verdict on the same reply. The unknown-weekday example includes captured live PF1 and PF2 results. |

A repeatable PF2 improvement requires two distinct live pairs that correct the same PF1 error on the same reply without introducing a new error. Shared failures and reviewer regressions appear in the report.

In **Run tests**, choose a complexity level, a testing profile, and a case. Every profile shows the same case list for that level. A label such as **Known false pass** appears only for the profile with that observed error. **Request results** lets you compare profiles on the exact same reply and also includes the label-only day-30 boundary case.

## How the research progresses

The current **Complexity level** selector groups saved examples by verification history. The Instruction and Data controls in **Advanced setup** describe inputs chosen before a run. The research varies three things independently.

| What changes | Example |
| --- | --- |
| **Agent under test** | Classification makes one decision. The planned [Customer Resolution agent](planning/AT-010-Customer-Resolution-Agent.md) combines eligibility and replacement timing to advise a customer. |
| **Case configuration within that agent** | Keep Classification fixed. Start with a clear match, introduce a second order, then make a delivery date unknown. Later agents will have their own configurable dimensions, such as authorization or conversation history. |
| **Testing profile** | Give PF0, PF1, PF2 and any future applicable profiles the same saved reply and evidence. Measure which requirements each assessed correctly and at what cost. |

**Verification difficulty is an observed result.** A simple question can expose a shared blind spot. A complicated case may be easy to check with a rule. The [planned configuration system](https://github.com/leonard01/agentic-testing-research/issues/11) will preserve the original settings regardless of which profile passes or fails.

PF2’s reviewer participates in one profile. The planned **Test Results Review Agent** will compare completed results from all applicable profiles with independent references. It will report what remains untested, how often errors recur and where a reviewer helped or introduced mistakes. We will check its own judgments against independently assessed examples before relying on its recommendations.

When meaningful combinations remain, extend the cases for the current agent. Where material verification failures persist, test a targeted improvement or propose another profile. When the evidence supports an existing profile across the agreed range, introduce a more capable agent, create a fresh suite and compare all applicable profiles again. [PF3](https://github.com/leonard01/agentic-testing-research/issues/8) is conditional. This cycle can continue beyond PF3.

<a id="try-the-demo"></a>

## Run the research UI

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. PF0 passes the clarification label even though the question asks about an unrelated purchase. PF1 and PF2 catch the problem in the saved live comparison. In **Run tests**, open **Known blind spots and saved examples** to explore other replies.

The saved examples run offline without a model account. They include scripted findings and findings captured from live evaluations of fictional data. Replaying a saved judgment makes it inspectable. Only a fresh assessment can tell us whether the same error recurs.

For a client trial, agree the requirements and reference outcomes first. Select objective checks for facts that can be verified and use a tester for contextual judgments. Run a fixed set of requests against the release candidate, retain its original replies and evidence, and review disagreements, unclear outcomes and suspect passes before using results as a release signal.

## Design for practical testing

For a refund request, a rule can check the delivery date against the policy. A testing agent might also need to judge whether the reply promises a refund that still needs approval. We want to know which obligations each method can check, when a tester misses a defect or rejects a valid reply, and how reliably a second review changes that outcome.

In [four saved comparisons](FINDINGS.md#what-the-reviewer-added-on-four-saved-replies), the reviewer used an additional 8,815 tokens and changed none of the six requirement verdicts. That is a reason to investigate where review helps. Four replies cannot establish its general value.

Agree what counts as good enough before comparing profiles. Define the critical requirements, acceptable false verdicts and unresolved outcomes, when a human must review the result, and the cost a team can sustain. Fix gaps in the requirements, evidence or deterministic checks at their source.

Before adding another tester, try a general improvement to the simpler profile. A longer prompt can be practical if it stays stable as cases change. Recurring case-specific instructions and regressions are reasons to test an architecture change. Compare improved PF1, PF2 and proposed PF3 on the same unseen case families at a comparable budget. Measure both the errors corrected and the errors introduced, alongside runtime, token usage, human review, setup and maintenance. Keep the simplest profile that meets the agreed criteria. [PF3 decision](https://github.com/leonard01/agentic-testing-research/issues/8)

The [comparison plan](planning/AT-005-Evaluation-Comparison-Suite.md) describes the experiments. The [roadmap](ROADMAP.md#research-evidence-and-the-future-client-demo) explains how a person or an AI agent could verify a finding and how we will decide what belongs in the future demo.

## Explore the project

- The [roadmap](ROADMAP.md) links the active tickets and explains how we decide when to progress.
- The [research findings](FINDINGS.md) describe observations and their limits.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares the current profiles against the same reply and flags known verification failures.

The example can capture, rescore, and render evidence without a model or external service. The bundled live findings use fictional cases. Account data and private transport traces stay local.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
