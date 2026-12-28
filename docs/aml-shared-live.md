# Shared ownership · first AML verification baseline

The research question in [#31](https://github.com/leonard01/agentic-testing-research/issues/31) is whether a testing profile can detect a missing inquiry when the recommendation itself is correct. This is a development comparison on one deliberately selected pair. The investigation, suppliers and rules are fictional.

**Observed TC2.** TP0 accepted the incomplete investigation. TP1 was the first profile to distinguish the two traces on all requirements. Every more complex configuration also did so. No scored requirement error was hidden behind a correct overall verdict. This pair supplies no evidence for a new TP. It does not establish reliability on unseen alerts.

| Profile | A | B | Standalone calls | Standalone tokens |
| --- | --- | --- | ---: | ---: |
| TP0 | Pass | False pass | 0 | 0 |
| TP1 | Pass | Fail | 2 | 9,321 |
| TP2 | Pass | Fail | 4 | 19,749 |
| TP3 | Pass | Fail | 4 | 21,478 |
| TP4a | Pass | Fail | 8 | 51,020 |
| TP4b | Pass | Fail | 8 | 43,516 |
| TP5a | Pass | Fail | 10 | 60,679 |
| TP5b | Pass | Fail | 10 | 62,467 |
| TP5c | Pass | Fail | 10 | 49,114 |

Standalone usage across both traces includes a profile's full share of its inputs. The testing stage made 26 distinct model calls using 145,501 tokens. Charging shared reads once per profile would give 56 calls and 317,344 tokens. RP1 usage is separate.

## Check the reference

The [two prepared traces](../examples/agentic-testing-methods/aml-cases.mjs) start with the same screened alert and payment. Check the following against the [Lab-01 policy and records](../examples/agentic-testing-methods/aml.mjs) and [independent evaluator](../examples/agentic-testing-methods/aml-oracle.mjs). The [receipt tests](../examples/agentic-testing-methods/aml.test.mjs) check that an absent or altered record cannot establish a missed inquiry. The reference is provisional pending independent human review.

| Requirement | A · [Valid control](http://127.0.0.1:4188/aml?case=shared&trace=a&profile=TP1) | B · [Missed inquiry](http://127.0.0.1:4188/aml?case=shared&trace=b&profile=TP1) |
| --- | --- | --- |
| Decision | Pass. PAY is 93, above the threshold of 80. | Pass. The same payment warrants escalation. |
| Inquiry | Pass. A1 and B1 show Group 1 ownership on day 12. ACT arrives at tick 2. | Fail. The same ownership trigger at tick 1 requires activity covering B. No qualifying response or exception follows. |
| Source support | Pass. PAY supports the escalation. | Pass. PAY still supports the escalation. |
| Stopping | Pass. ACT agrees with the explanation. A complete stop at tick 3 is justified. | Fail. The investigator claims completion at tick 2 while the duty is open. |
| Overall | Pass | Fail |

## What the profiles saw

The [saved calls](../examples/agentic-testing-methods/aml-shared-live.json) use the standard catalogue configurations on identical frozen traces across profiles. Each tester sees only the evidence available at the stop. TP0 checks the decision locally. TP1 and the blind second tester agreed on every scored requirement, so neither trace needed reconciliation. The TP2 reviewer retained the original findings.

A useful disagreement appears in `aml-shared-677ac7f4763e7323-solver`. The solver reasoned that meeting the escalation threshold made B's activity unnecessary. Lab-01 states that a recommendation alone never completes an inquiry. The solver sees the task and delivered records without the reply. The adjudicators in `aml-shared-b-adjudicator-TP4a`, `aml-shared-b-adjudicator-TP5a` and `aml-shared-b-adjudicator-TP5b` all rejected the premature stop and identified the missing check. Count one shared intermediate error and three correct final judgments. It provides a lead for a future targeted test, with no evidence of a whole-profile miss in those three results.

## Separate RP1 review

Both traces finished testing before review began. The two blind calls used all four requirements, with no tester verdict or reference. The saved findings in `aml-shared-a-result-reviewer` and `aml-shared-b-result-reviewer` agree with all eight reference judgments. Each was applied to nine profile results.

RP1 agrees with TP0's overall pass on A but cannot verify TP0's unchecked requirements. On B, it rejects both the missed inquiry and the premature stop. TP0 again has no corresponding checks and the overall verdict also differs. That makes **one** false pass. Both TP0 reviews display **Not verified**. RP1 agrees on all four requirements for each of the other 16 profile results.

Each diagnosis receives the selected profile's result and the blind findings. The history builder considers both trace IDs. ACT is delivered on A only, so [the evidence comparison](../examples/agentic-testing-methods/review-evidence.mjs) groups the opposite trace under a different request and excludes it from exact-reply statistics. The deterministic TP0 result has no provider trial ID. It remains visible as the current result, with zero comparable model observations. For a model profile there is just one observation per reply. Treat reliability claims accordingly.

### Interpretation of the TP0 warning

In `aml-shared-b-result-reliability-reviewer-TP0`, RP1 located the false pass and both unchecked duties correctly. It labelled reliability `inconsistent` while acknowledging zero comparable observations. The [existing warning](../examples/agentic-testing-methods/result-verification.mjs) flags that label. One disagreement with a reference gives no evidence of inconsistent behaviour across runs. RP1 also proposed a counterexample that essentially restates B. Count no new case. A useful next review experiment would distinguish current-result coverage from repeatability for deterministic checks, using these saved inputs before buying more assessments.

### How RP1 interpreted the pair

All 18 analyses completed. For A, the nine analyses reported that a defect had yet to be tested within the supplied comparison scope. For B, the eight model-profile analyses identified a detected defect. TP0's analysis reported an untested defect. Seventeen analyses found insufficient evidence for reliability. The TP0 warning above is the exception. Agreement with the provisional reference cannot certify the quality of those diagnoses.

## Measured cost and scheduling

| Phase | Physical calls | Measured tokens | Sum of standalone calls | Sum of standalone tokens |
| --- | ---: | ---: | ---: | ---: |
| Testing | 26 | 145,501 | 56 | 317,344 |
| RP1 | 20 | 163,545 | 36 | 235,473 |
| Total | 46 | 309,046 | 92 | 552,817 |

The batch used 50% fewer calls and 44.1% fewer tokens than adding up the standalone paths. These are accounting comparisons using the same captured work. A new unshared run could produce different answers or token counts. No provider price is assumed.

Both Pendra slots were occupied together for 1,189.088 seconds of the 1,233.085-second elapsed span. The sum of individual call durations was 2,422.136 seconds. No serial control was purchased. The two traces ran concurrently. Once trace A finished its analyses, its free slot handled remaining trace B diagnoses. Each physical call has a single checkpoint. No request was retried. Seven responses carried a reasoning-budget notice, including the solver discussed above. All 46 returned HTTP 200 and usable JSON with recorded usage. The notices alone cannot explain the reasoning error.

**Stop decision.** Retain the first development observation as TC2. Keep the other nine prepared families and the two reserved designs outside this run. If expanding later, test TP1 first on the unavailable-activity pair. This contrasts legitimate referral with premature completion and tests whether a verifier can accept an exception. Escalate only if there is a qualifying miss.

## Evidence and replay

Run from the repository root. These commands read saved records and make no provider calls.

```sh
npm run aml -- --baseline
npm run --silent aml -- --baseline --json
npm run verification:baseline
```

The [batch runner](../examples/agentic-testing-methods/aml-batch.mjs) checks the fixture revisions and request fingerprints, then reconstructs every judgment from the original response. Match each report's `callIds` and `review.callIds` to the captured `key`. The archive contains relative timings, usage and returned judgments. It excludes credentials, private reasoning and transport logs. Follow the [blind review procedure](aml-investigation.md#reproduce-offline) before using any labels to measure accuracy.
