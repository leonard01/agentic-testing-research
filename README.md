# Agentic Testing Research

A cross-domain research project on how to test agents. The goal is to find which evaluation methods detect meaningful failures, how reliably they work, and what evidence supports a verdict.

- [Findings to date](FINDINGS.md) records reviewed observations, their limits, and the next experiment.
- [Order-policy example](examples/agentic-testing-methods/README.md) compares final-answer scoring with deterministic verification of tool evidence. It runs offline using fictional fixtures and a scripted subject.
- [Local run UI](examples/agentic-testing-methods/README.md#run-in-the-browser) can execute synthetic cases and optionally use a locally configured live adapter.

The example can capture, rescore, and render evidence without a model or external service. Live observations are summarized in the findings when appropriate. The repository contains no live traces or account data.

The [AML Agent Evaluation Lab](https://github.com/leonard01/aml-agent-evaluation-lab) is a related domain-specific reference. Its runtime and evaluation architecture are separate.
