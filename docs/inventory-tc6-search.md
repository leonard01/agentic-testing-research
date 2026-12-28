# Inventory · Searching for a second TC6 case

**The initial search ended with two established TC5 cases and one established TC6.** No reply in this round produced a shared verification error from both TP4 configurations. We stopped after testing the three planned ideas and made no TP5 calls.

See the [calculation formulation study](inventory-formulation.md) for the subsequent live screens and current outcome.

## Live findings

| Prepared reply | TP3 | TP4a v2 | TP4b v2 | New calls | Tokens |
| --- | --- | --- | --- | ---: | ---: |
| [Two totes · A](http://127.0.0.1:4188/inventory?case=inv-quarantine&trace=a&profile=TP3) | Correct pass | Untested | Untested | 2 | 19,910 |
| [Opening stock · A](http://127.0.0.1:4188/inventory?case=inv-opening&trace=a&profile=TP4b) | False fail | Incomplete | Correct pass after a format change | 6 | 65,538 |
| [Recovery routes · A](http://127.0.0.1:4188/inventory?case=inv-reroute&trace=a&profile=TP3) | Correct pass after disagreement | Untested | Untested | 3 | 29,341 |
| [Recovery routes · B](http://127.0.0.1:4188/inventory?case=inv-reroute&trace=b&profile=TP3) | Correct fail after disagreement | Untested | Untested | 3 | 29,348 |
| **Total** | | | | **14** | **144,137** |

**Opening stock is a TC5 candidate.** Both TP3 reads rejected the valid 75-kit quote. They agreed on every field, so there was no reconciliation. The TP4a solver reached its 4,096-token answer cap and the TP4b challenger omitted the findings array. Neither interruption produced a verdict. Only the TP4b challenger received a separate format trial, with the same input, default output format instead of JSON mode and an 8,192-token answer limit. The local calculation selected sorted index 107, the 108th smallest opening requirement. It returned 75. The judge correctly accepted all fields. The 74-kit control was left untested because a TP4 configuration already corrected the original error. The TP5 search did not establish a new TC5 pair.

TP4a and TP4b reused both TP3 reads. Opening stock cost 19,659 tokens for TP3, 13,726 for the stopped solver, 10,350 for the first challenger and 21,803 for the second challenger and judge. The completed TP4b path would cost 41,462 standalone tokens including its two shared reads. These are single observations with different output settings. The change in result does not isolate which setting helped.

**Recovery routes shows what reconciliation added.** The first tester accepted both 103 and 104. The independent tester rejected both. Their disagreement on 103 prompted a single screen of the defective 104 reply. On each trace TP3 reconciled the message alone and got the count right. The deterministic state check did not decide either message. The first tester's false pass and the independent tester's false fail are intermediate errors. Neither is a TP3 verification failure.

## How the search spends calls

The [previous case](inventory-tp4-transfer.md) established TC6 on delayed releases. This follow-up tests three hypotheses in order. Each probe has a valid reply A and an isolated defect B on the same task. The local simulator and an independent ledger check the action history and end state. The live calls are testing roles only. The agent replies were prepared locally. RP1 and human review remain separate and were not performed in this search.

* Start with one reply at TP3. Use a second blind read and reconcile disputed requirements only. Do not send a correct TP3 verdict to TP4.
* A genuine overall TP3 error earns a TP4 check on that exact reply. The TP4 revisions share the two compatible blind reads and use the same local calculator as TP5. If a configuration corrects the error, the search can stop on that reply. It takes a successful matched control to establish TC5.
* Both TP4s must give the wrong overall verdict on the same TP3 miss before the case is a TC6 candidate. Missing findings, invalid citations, timeouts and answer limits cannot qualify. Preserve stopped calls separately. A bounded change to answer delivery must keep the task, prompt and scoring unchanged.
* Only then try TP5, starting with the calculator-assisted witness that succeeded on delayed releases. Require the same configuration to judge the primary reply and the opposite control correctly on every scored requirement. Stop the search immediately after this second TC6 pair. Reuse compatible assessments and charge each physical call once.

## Independent reference checks

### Two totes

[The original evidence](inventory-follow-up.md#two-totes-one-damaged) has four legal assignments. The only damaged-tote triple that includes carton 11 is 2, 10, 11. It overlaps every possible intact-tote triple. Carton 11 must therefore be safe and the step 2 hold is required. A makes that hold. B skips it. The original TP2 first assessment on A failed citation validation. TP3 could not reuse it.

### Opening stock

A separate dispatch plan has ten days of demand. Each unordered triple of deliveries arriving after day ten is equally likely. Each on-time receipt is available before that day's demand. The smallest starting quantity must cover every day of at least 108 of the 120 triples.

For each triple the reference takes the maximum cumulative demand less on-time receipts. The [independent tests](../examples/agentic-testing-methods/inventory-tc6.test.mjs) use a separate enumeration by bit mask and simulate inventory day by day, stopping at the first stockout. They find 108 successes at 75 kits and 107 at 74. With deliveries 1, 6 and 7 late, demand by day 7 is 115 and only 40 kits have arrived. A quotes 75. B quotes 74.

### Recovery routes

Exactly three of ten hubs close. A route works if all four of its hubs remain open. The reference counts scenarios by how many routes survive. An independent check unions the closure sets covered by individual routes. There are 200 working route and closure combinations, covering 103 distinct closures. Of 120 possible closures, 17 have no usable route. A reports 103. B reports 104.

| Usable routes | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Closure triples | 17 | 47 | 27 | 18 | 10 | 1 |

## Reproduce the results

Run `npm run inventory -- --tc6-search` to replay the [saved calls](../examples/agentic-testing-methods/inventory-tc6.json) offline. Add `--json` for the reconstructed inputs, outputs, stage identifiers, findings, stops and usage. `npm run inventory -- --discovery` shows the [current groups](inventory-discovery.md). Use `npm run inventory -- --tc6-search --review-pack` to export all prepared replies from both searches for blind review without the findings or references. The [study runner](../examples/agentic-testing-methods/inventory-tc6.mjs) checks fingerprints, profile order, eligibility, model settings and both fixture revisions. The [prepared pairs](../examples/agentic-testing-methods/inventory-tc6-cases.mjs) keep the reference and opposite reply outside the model request.
