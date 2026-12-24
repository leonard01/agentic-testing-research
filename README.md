# Agentic Testing Research

An early proof of concept for testing agentic services. We start with a fictional customer service agent that checks refund eligibility, asks clarifying questions and explains decisions using order records. The demo compares how different testing profiles assess the same reply and shows where each profile can produce a false pass or false fail.

## Research direction

We will increase the complexity of both the **agents under test** and the **requests they receive**. That means giving the agents more interacting rules, richer or conflicting records, and requests that combine tasks or unfold across several turns. At each step, we will look for reproducible failures and test which profile configurations catch them.

A testing profile may use a deterministic evaluator, a single testing agent with deterministic checks, or several interconnected testing agents that assess a reply independently and confer when their findings differ. A deterministic evaluator can verify objective evidence, enforce the output contract and apply explicit verdict rules. We will compare those configurations on the same saved replies to see what each catches or misses and how much effort it takes to run and maintain.

**PF0** is the deterministic evaluator. **PF1** adds one testing agent. [**PF2**](planning/AT-007-PF2-Tester-and-Reviewer.md) adds a second agent that reviews the tester's findings. Compare PF1 and PF2 on the same reply in **Request results** to see what the review changed. We are still looking for cases that reliably expose errors in the current PF1.

## Try the demo

From the repository root, start the UI with Node.js 24.12 or later.

```sh
npm run ui
```

Open [Request results](http://127.0.0.1:4188/request-results?case=clarification&reply=unrelated-order-number) to compare profiles on a saved reply. One evaluator version turns a correct tester failure into a pass because the candidate orders have distinct numbers, even though the reply asks about an unrelated purchase. The next version retains the tester's finding and shows the verified fact separately. In **Run tests**, open **Known blind spots and saved examples** to try more cases.

Saved examples use fictional data and scripted tester findings. The demo runs offline without a model account. The [findings](FINDINGS.md) report the small live pilots separately and explain what remains untested.

## Design for practical testing

Evaluate each approach as something a real team could build, run and maintain as the service changes. Use deterministic checks for documented requirements that can be verified from available evidence. Use testing agents for judgments that depend on meaning or context, and show where a profile leaves a requirement unchecked or uncertain.

A discovered failure is a research result. Keep it reproducible. Change a profile when the proposed improvement can generalise to new cases and the benefit justifies the setup, maintenance, runtime and review effort. Preserve earlier versions and compare meaningful changes on the same saved evidence. [AT-005](planning/AT-005-Evaluation-Comparison-Suite.md) defines the comparison method.

## Explore the project

- [Findings to date](FINDINGS.md) records reviewed observations, their limits, and the next experiment.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.
- [Request results](examples/agentic-testing-methods/README.md#at-006-request-results) compares versioned testing profiles against the same reply and evidence.

The example can capture, rescore, and render evidence without a model or external service. Live observations are summarized in the findings when appropriate. The repository contains no live traces or account data.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
