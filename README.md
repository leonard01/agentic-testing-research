# Agentic Testing Research

**How do we know when a testing agent is good enough to assess another agent?** This research proof of concept explores that question in fictional customer support. It lays the groundwork for a broader research project that will test these methods on progressively more capable agents, up to a general-purpose conversational service.

The software here lets us vary cases, compare verdicts and replay mistakes. We keep experiments that fail, including cases where extra review costs more and catches nothing new. The follow-on research will build on reproducible findings and investigate what these early experiments leave unresolved.

**Current experiment — [challenge PF1 and PF2 on Classification](FINDINGS.md#six-matched-classification-challenges).** On 12 authored replies, PF1 rejected four valid responses. PF2 corrected one. A shared scoring rule caused the other three false rejections. Run `npm run challenges` to recalculate this comparison offline. The [research roadmap](ROADMAP.md) explains how we decide what to test next.

**[20 additional Classification cases](examples/agentic-testing-methods/pf2-discovery/README.md)** pair a valid reply with a flawed one. PF1 and PF2 matched the provisional references on 39 of 40 replies. One stopped before review. Run `npm run discovery` to inspect this separate experiment offline.

## Agent under test

**Classification** is the only agent under test so far. It receives a customer request, instructions, refund policy, and order records. It returns a structured decision such as `ELIGIBLE`, `INELIGIBLE`, `NEEDS_CLARIFICATION`, or `MANUAL_REVIEW`. Depending on the case, it also asks a clarifying question, cites evidence, or explains what still needs approval. The cases use fictional data.

## Testing profiles

| Profile | How it assesses an existing reply |
| --- | --- |
| **PF0 · Decision only** | A deterministic evaluator checks the decision label against the case. |
| **PF1 · One tester** | One testing agent assesses requirements such as whether the clarification can identify an order or whether the reply uses the right record. Deterministic checks validate its findings and verify supported objective claims. |
| [**PF2 · Tester and internal reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | An internal reviewer checks the tester's finding in a separate conversation using the same evidence. The same deterministic checks then apply to the reviewed finding. |

The **Test Results Review Agent** works separately from the testing profiles. It examines completed results across cases and runs to assess verification reliability and test adequacy.

### Illustrative research matrices

These diagrams show possible research directions. The symbols represent planning assumptions, and the [findings](FINDINGS.md) record measured results.

- [Case complexity by testing profile](docs/images/complexity-by-testing-profile.png)
- [Agent progression by testing profile](docs/images/agent-progression-by-testing-profile.png)
- [Potential Test Results Review Agent profiles](docs/images/test-results-review-agent-profiles.png)

The bundled live findings show PF1 and PF2 catching the unrelated-purchase clarification that PF0 accepts. The later AT-008 pilot found one reply that both profiles accepted incorrectly against a hand-written reference. It asked about Tuesday even though the second order's weekday was unknown. [AT-008 evidence](planning/AT-008-Classification-Evidence-and-Replay.md#verification) records the completed and unresolved attempts. A separate blinded review of the references is pending.

<a id="cases-in-the-demo"></a>

## Saved Classification cases

**Case complexity is determined by the lowest testing profile that reliably verifies the case.** The [case complexity rules](docs/case-complexity.md) apply to every agent under test.

| Confirmed level | Minimum reliable profile |
| --- | --- |
| **1** | PF0 verifies all required behaviour. |
| **2** | PF1 is sufficient and PF0 is inadequate. |
| **3** | PF2 is sufficient and PF0 and PF1 are inadequate. |
| **4** | PF3 is sufficient and PF0 through PF2 are inadequate. PF3 is still proposed. |

Use **Unconfirmed** while evidence is missing. If every profile through PF2 is demonstrably insufficient, use **Level 4 or higher** until a reliable minimum is established. A PF2 regression leaves the case at Level 2 when PF1 is already the minimum reliable profile.

**The current UI still groups cases by verification history.** Its Level 3 includes a single live correction and a scripted example. Its Level 4 includes a provisional shared miss. These examples leave the minimum reliable profile unconfirmed. See the [worked examples](docs/case-complexity.md#examples-from-classification) and [implementation ticket](planning/Case-Complexity-Ticket.md).

In **Run tests**, choose a complexity level, a testing profile, and a case. Every profile shows the same case list for that level. A label such as **Known false pass** appears only for the profile with that observed error. **Request results** lets you compare profiles on the exact same reply and also includes the label-only day-30 boundary case.

## How the research progresses

The Instruction and Data controls in **Advanced setup** describe inputs chosen before a run. The research varies three things independently.

| What changes | Example |
| --- | --- |
| **Agent under test** | Classification makes one decision. The planned [Customer Resolution agent](planning/AT-010-Customer-Resolution-Agent.md) combines eligibility and replacement timing to advise a customer. |
| **Case configuration within that agent** | Keep Classification fixed. Start with a clear match, introduce a second order, then make a delivery date unknown. Later agents will have their own configurable dimensions, such as authorization or conversation history. |
| **Testing profile** | Give PF0, PF1, PF2 and any future applicable profiles the same saved reply and evidence. Measure which requirements each assessed correctly and at what cost. |

A simple question can expose a shared blind spot. A complicated case may be easy to check with a rule. The [planned configuration system](https://github.com/leonard01/agentic-testing-research/issues/11) will preserve the original settings even when improved profiles change the minimum needed to verify a case.

PF2’s reviewer participates in one profile. The separate [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/18) assesses individual results, reliability and test adequacy. Its recommendations still need validation against independently assessed histories. The saved Classification challenge pairs measure PF1 and PF2 alone.

When meaningful combinations remain, extend the cases for the current agent. Where material verification failures persist, test a targeted improvement or propose another profile. When the evidence supports an existing profile across the agreed range, introduce a more capable agent, create a fresh suite and compare all applicable profiles again. [PF3](https://github.com/leonard01/agentic-testing-research/issues/8) is conditional. This cycle can continue beyond PF3.

<a id="try-the-demo"></a>

## Run the research UI

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. PF0 passes the clarification label even though the question asks about an unrelated purchase. PF1 and PF2 catch the problem in the saved live comparison. In **Run tests**, open **Known blind spots and saved examples** to explore other replies.

The saved examples run offline without a model account. They include scripted findings and findings captured from live evaluations of fictional data. Replaying a saved judgment makes it inspectable. Only a fresh assessment can tell us whether the same error recurs.

Before running a comparison, agree the requirements and reference outcomes. Use objective checks for verifiable facts and a tester for contextual judgments. Run the profiles on a fixed set of replies, retain the original evidence, and review disagreements, unclear outcomes and suspect passes before drawing conclusions.

## Design for practical testing

For a refund request, a rule can check the delivery date against the policy. A testing agent might also need to judge whether the reply promises a refund that still needs approval. We want to know which obligations each method can check, when a tester misses a defect or rejects a valid reply, and how reliably a second review changes that outcome.

**Token consumption is an evaluation metric.** How many model tokens does the testing process use, and what improvement do those tokens buy? We measure the total per case and suite, including repeat assessments and internal review, and report the agent under test and the separate Test Results Review Agent as distinct costs. We set a token budget before comparing profiles on the same evidence and assess whether extra tokens correct meaningful errors, introduce new ones, or leave the result unchanged.

In [four saved comparisons](FINDINGS.md#what-the-reviewer-added-on-four-saved-replies), the reviewer used an additional 8,815 tokens and changed none of the six requirement verdicts. That is a reason to investigate where review helps. Four replies cannot establish its general value.

Agree what counts as good enough before comparing profiles. Define the critical requirements, acceptable false verdicts and unresolved outcomes, when a human must review the result, and the cost a team can sustain. Fix gaps in the requirements, evidence or deterministic checks at their source.

Before adding another tester, try a general improvement to the simpler profile. A longer prompt can be practical if it stays stable as cases change. Recurring case-specific instructions and regressions are reasons to test an architecture change. Compare improved PF1, PF2 and proposed PF3 on the same unseen case families at a comparable budget. Measure both the errors corrected and the errors introduced, alongside runtime, token usage, human review, setup and maintenance. Keep the simplest profile that meets the agreed criteria. [PF3 decision](https://github.com/leonard01/agentic-testing-research/issues/8)

The [comparison plan](planning/AT-005-Evaluation-Comparison-Suite.md) describes the experiments. The [roadmap](ROADMAP.md#research-evidence-and-follow-on-work) explains how to verify a finding and decide what can inform follow-on research.

## Explore the project

- The [roadmap](ROADMAP.md) links the active tickets and explains how we decide when to progress.
- The [research findings](FINDINGS.md) describe observations and their limits.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares the current profiles against the same reply and flags known verification failures.

The example can capture, rescore, and render evidence without a model or external service. The bundled live findings use fictional cases. Account data and private transport traces stay local.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
