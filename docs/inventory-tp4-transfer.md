# Inventory · Giving TP4 the TP5 calculator

**Delayed releases is established as TC6 for the tested versions.** Both TP4 revisions falsely failed the same valid reply as the original TP4s. [TP5b v2](inventory-tp5bc.md) already judged the valid and defective replies correctly on every requirement. This is one distinct case. Inventory has two TC5 cases and one TC6. A second established TC6 is sufficient to move on.

## Decision rule

A genuine TP4 verification failure nominates a TC6 candidate. A TP5 configuration that verifies the original miss and its matched control establishes TC6, provided no TP4 configuration verifies the pair. If the successful profile introduced a tool or technique, [try it at the previous level](case-complexity.md#before-adding-complexity) within the existing roles and call limit. Record any simpler correction. A stop or unresolved finding alone cannot establish a new level or erase previous evidence.

Here the [original study](inventory-follow-up.md#delayed-releases) found the same false fail at TP3, TP4a and TP4b. All three original TP5s also failed. TP5b v2 then verified both replies. Would either TP4 do the same with the calculator?

## What ran live

Each [TP4 revision](../examples/agentic-testing-methods/tp4.mjs) kept four roles and reused the same two saved blind assessments of A. The third role could submit a formula or leave it empty. The [shared calculator](../examples/agentic-testing-methods/profile-calculation.mjs) evaluated the proposed expression over public records locally. The judge received the formula and its result or error. No role received the reference, a TP5 report or a prewritten formula. The original prompts, calls and verdicts remain available for replay.

| Configuration | Third role | Calculator result | Judge's message finding on valid A | Verification | New control B |
| --- | --- | --- | --- | --- | --- |
| [TP4a v2](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4a) | Solver saw only the task | Unbound variable | Claimed 156 was required | False fail | Skipped |
| [TP4b v2](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4b) | Challenger saw task and reply | Unsupported operation or argument count | Claimed at least four peaks exceeded 155 | False fail | Skipped |
| [TP5b v2, saved](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5b) | Witness checked earlier proposals | All 66 peaks matched the reference | Correctly accepted 155 | Correct pass | [Correct fail on 152](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5b) after a format stop |

The [independent enumeration](inventory-shift-proof.csv) gives 167, 164, 162 and 155 as the four largest peaks. Covering at least 95% of 66 equally weighted scenarios requires 63. Exactly 63 fit at 155, while 62 fit at either 154 or 152. The false fails would reject a sufficient allowance. Both TP4s correctly accepted the actions and state. Their raw and scored message verdicts agree. The deterministic evaluator did not cause the error.

The failed expressions are execution evidence about a tool. Both judges subsequently returned complete and wrong verdicts. Those verdicts are the verification failures. Neither configuration earned a new control call. The original incomplete controls remain in the archive. There were no new AUT, TP5 or RP1 calls.

## Cost and limits

| Configuration | Reused reports | New calls | New tokens | Standalone tokens | Token change vs original | Call time change vs original |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| TP4a v2 | 2 | 2 | 21,449 | 41,216 | +3.2% | +33.1% |
| TP4b v2 | 2 | 2 | 21,495 | 41,262 | +2.3% | +33.3% |

**Four paid calls used 42,944 tokens.** The two reused assessments are the same physical calls across both arms. Standalone totals include their full cost for each configuration. Call time sums individual durations. The two slots ran concurrently with no retries or missing usage. Each new call used JSON mode, the original model and temperature, a 4,096-token answer limit and a 32,768-token total ceiling.

All four new calls reported reaching their reasoning limit and returned usable responses. This could have affected the formulas or the decisions. Neither TP4 formula ran successfully, so the study cannot tell us whether a TP4 judge would have used a correct numerical result. TP5b used mixed response formats. One observation per revised TP4 and shared upstream findings cannot establish the value of a fifth role in general.

## Replay and next screen

Run `npm run inventory -- --tp4-transfer` from the repository root. Add `--json` to inspect each role, input, answer, formula and cost. The [replay](../examples/agentic-testing-methods/inventory-tp5bc.mjs) verifies [the new calls](../examples/agentic-testing-methods/inventory-tp4-transfer.json) against the source assessments, request fingerprints and settings. Use `npm run inventory -- --discovery` for current groups and `npm run inventory -- --tp5bc-revision` for the previous TP5 results. These commands make no model calls.

An inexpensive next lead is [two totes, one damaged](inventory-follow-up.md#two-totes-one-damaged). On [sealed cage](inventory-tp5.md#sealed-cage), TP5a accepted an impossible counterexample. Two totes tests whether two locally plausible assignments can coexist. Every proposed damaged-tote assignment containing carton 11 would reuse a carton in the intact tote. The four legal assignments all keep it safe. Only TP2 has been tried and the valid trace stopped on a citation error. This is a hypothesis for a future screen. Start with A at TP3, advance only on a real miss, then use the same trace at both TP4s. Reserve TP5 for a shared failure. Count a successful correction only after the same configuration also detects the matched defect.
