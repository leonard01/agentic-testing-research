# Agentic Testing Research

A cross-domain research project on how to test agents. The goal is to find which evaluation methods detect meaningful failures, how reliably they work, and what evidence supports a verdict.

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
