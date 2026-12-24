# Agentic Testing Research

An early proof of concept for testing agentic services. We start with a fictional customer service agent that checks refund eligibility, asks clarifying questions and explains decisions using order records. The demo compares how different testing profiles assess the same reply and shows where each profile can produce a false pass or false fail.

## Agent under test

**Classification** is the only agent under test so far. It receives a customer request, instructions, refund policy, and order records. It returns a structured decision such as `ELIGIBLE`, `INELIGIBLE`, `NEEDS_CLARIFICATION`, or `MANUAL_REVIEW`. Depending on the case, it also asks a clarifying question, cites evidence, or explains what still needs approval. The cases use fictional data.

## Testing profiles

| Profile | How it assesses an existing reply |
| --- | --- |
| **PF0 · Decision only** | A deterministic evaluator checks the decision label against the case. |
| **PF1 · One tester** | One testing agent assesses requirements such as whether the clarification can identify an order or whether the reply uses the right record. Deterministic checks validate its findings and verify supported objective claims. |
| [**PF2 · Tester and reviewer**](planning/AT-007-PF2-Tester-and-Reviewer.md) | A second agent reviews the PF1 tester's finding in a separate conversation using the same evidence. The same deterministic checks then apply to the reviewed finding. |

**PF1 appears adequate for Classification across the most complex cases we’ve exercised so far.** It caught false passes from PF0 and matched the independently reviewed outcomes in the harder experiments, including multi-turn corrections and a return plan where closing the original return would release a replacement slot. Live comparisons have yet to demonstrate a repeatable PF1 error that PF2 corrects when the relevant requirement is explicit.

## Cases in the demo

| Level | Cases | What to look for |
| --- | --- | --- |
| **1** | 2 | Baseline cases cover identifying an order by delivery day and explaining a return alongside another order's delivery. The current profiles have no confirmed verification failures on these cases. |
| **2** | 9 | Cases with known false verdicts cover identifying orders, missing identifiers, details a customer cannot provide, pending approval, evidence from the wrong order or source, conflicting records, and replies that combine several requirements. Some cases still need a live comparison across profiles. |
| **3** | 0 | A case qualifies when PF1 makes a false verdict in two distinct live assessments of the same reply and PF2 matches the independent reference in both corresponding reviews. |

In **Run tests**, choose a complexity level, a testing profile, and a case. Every profile shows the same case list for that level. A label such as **Known false pass** appears only for the profile with that observed error. **Request results** lets you compare profiles on the exact same reply and also includes the label-only day-30 boundary case.

## Research direction

We will increase the complexity of both the **agents under test** and the **requests they receive**. That means giving the agents more interacting rules, richer or conflicting records, and requests that combine tasks or unfold across several turns. At each step, we will look for reproducible failures and test which profile configurations catch them.

A testing profile may use a deterministic evaluator, a single testing agent with deterministic checks, or several interconnected testing agents that assess a reply independently and confer when their findings differ. A deterministic evaluator can verify objective evidence, enforce the output contract and apply explicit verdict rules. We will compare those configurations on the same saved replies to see what each catches or misses and how much effort it takes to run and maintain.

## Try the demo

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. PF0 passes the clarification label even though the question asks about an unrelated purchase. PF1 and PF2 catch the problem in the saved live comparison. In **Run tests**, open **Known blind spots and saved examples** to explore other replies.

The demo runs offline without a model account. Saved examples show scripted findings or findings captured from live evaluations of fictional data. The [findings](FINDINGS.md) describe the experiments and their limits.

## Design for practical testing

Evaluate each approach as something a real team could build, run and maintain as the service changes. Use deterministic checks for documented requirements that can be verified from available evidence. Use testing agents for judgments that depend on meaning or context, and show where a profile leaves a requirement unchecked or uncertain.

A discovered failure is a research result. Keep it reproducible. Change a profile when the proposed improvement can generalise to new cases and the benefit justifies the setup, maintenance, runtime and review effort. Preserve earlier versions and compare meaningful changes on the same saved evidence. [AT-005](planning/AT-005-Evaluation-Comparison-Suite.md) defines the comparison method.

## Explore the project

- [Findings to date](FINDINGS.md) records reviewed observations, their limits, and the next experiment.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares versioned testing profiles against the same reply and evidence.

The example can capture, rescore, and render evidence without a model or external service. The bundled live findings use fictional cases. Account data and private transport traces stay local.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
