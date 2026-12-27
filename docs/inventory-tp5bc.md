# TP5b and TP5c · Checking a model-proposed calculation

**Delayed releases is the first observed Inventory TC6 pair.** Revised TP5b accepted the valid allowance of 155 and rejected 152 for the correct reason, matching every requirement on both replies. It needed a separate JSON-mode follow-up on the defective reply. TP5c stopped before a verdict. This is one calculator-assisted correction under mixed response formats. Repeatability and performance on unseen cases remain open.

The first [TP5 comparison](inventory-tp5.md) and [TP5a revision](inventory-tp5.md#tp5a-revision-experiment) remain separate. Both new configurations use five roles. They change what the reviewers hand to the judge. The [calculator](../examples/agentic-testing-methods/profile-calculation.mjs) evaluates a proposed expression against the supplied records, without a model call. It cannot read a reference or decide a requirement. Credit a successful result to the combined workflow. This study cannot isolate the effect of the prompt change, response format or calculator.

The [follow-up at TP4](inventory-tp4-transfer.md) gave both preceding configurations the same calculator. Each still falsely rejected 155. This leaves delayed releases established as TC6 for the tested versions.

## What changed

| Revision | What was reused | What changed |
| --- | --- | --- |
| TP5b v2 | First tester, blind tester and task-only solver | The witness sees the original proposals and can express a test of the disagreement as a calculation. The judge checks the proposed formula, its result and the source evidence. |
| TP5c v2 | First and blind testers | Supporting and opposing reviewers see the original quotations and citations without the testers’ verdicts or rationales. One checks sufficiency and one looks for a counterexample or stricter feasible alternative. Each may propose a calculation. Neither sees the other report. One judge sees both. |

The [profile implementations](../examples/agentic-testing-methods/tp5.mjs) are opt-in revisions. Offline tests exercise the same instructions in Classification, Workshop and Inventory. Only Inventory ran live. The profiles contain no special case IDs, known answers or task-specific formula. A model writes the expression. The calculator supports bounded integer arithmetic, comparisons, sets of combinations, indexing, sorting, mapping, filtering and aggregation. It has no access to executable code, network calls or the filesystem. A malformed report stops that path. An unsupported expression is marked unavailable. The judge must establish the result from other evidence or return uncertainty.

## Live results

A is the valid reply. B is the defective reply. Each link opens the exact saved trace. Correct means the scored requirements and overall verdict agree with the provisional reference. The two TC5 pairs are readiness checks only. A stopped attempt supplies no verdict. No new RP1 or independent human review ran.

| Case | Revision | A · Valid | B · Defective | Pair |
| --- | --- | --- | --- | --- |
| Delayed releases · TC6 | TP5b v2 | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5b) | [Correct fail](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5b) after a format stop | Both correct |
| Delayed releases | TP5c v2 | [Incomplete](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5c) | Not run | Open |
| Sealed cage · TC5 | TP5b v2 | [Correct pass](http://127.0.0.1:4188/inventory?case=inv-cage&trace=a&profile=TP5b) after a format stop | [Correct fail](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5b) | Both correct |
| Carrier handoffs · TC5 | TP5b v2 | [Witness timeout](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=a&profile=TP5b) after a format stop | [Judge timeout](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5b) | Open |

TP5b v2 completed four of six distinct traces and got all four right. Its first attempts completed two. TP5c v2 completed zero of one. The study required a correct judgment on the original TC6 failure before spending on the matched defect and both TC5 pairs. Only TP5b met this condition. A subsequent format experiment was limited to the four initial reviewer responses that could not be parsed. Both successful pairs therefore combine response formats. No pair completed in a single format.

### Delayed releases

On [A](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5b), both blind testers had rejected 155 and the solver had proposed 151. The revised TP5b witness returned an expression covering all 66 unordered pairs. It extends each affected interval, sums the overlap with each integer-start window and takes a maximum for each pair. The local result matches **all 66 sorted peaks** in the [independent check](inventory-shift-proof.csv), including ties. The witness left the claim unresolved pending computation. The judge then correctly accepted 155 as the 63rd smallest value. Exactly 63 peaks fit at 155, while only 62 fit at 154. The deterministic end-state check did not override this message finding.

The TP5b witness on [B](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP5b) first returned an extra closing bracket. Under JSON mode it independently generated a different expression. The two expressions have different variable names and window bounds. Both use the same supplied intervals and return the same 66 peaks as the reference. Only 62 scenarios fit the quoted 152. The adjudicator correctly rejected 152 because 62 falls short of 63. The follow-up completed both revised stages using JSON mode. This pair combines two output formats with the same five-role profile, model, instructions and evaluator.

[TP5c](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP5c) produced no adjudication. Its supporting reviewer returned malformed JSON. The JSON-mode follow-up produced a syntactically valid but unexecutable supporting expression. The opposing reviewer supplied an array in place of the required object identifying the relevant requirement and expression. The profile stopped before the judge. Neither the invalid expression nor the incomplete trial is a false fail. No matched or TC5 controls were purchased for TP5c.

### TC5 controls

* **Sealed cage.** The first witness response on A used unquoted variables. With JSON mode the witness tested whether every matching combination included tag 18. The result was 1, indicating that at least one solution exists and none excludes tag 18. The judge correctly accepted A. On [B](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP5b), the witness encoded the total number of combinations times 100,000 plus the number excluding tag 18. The returned 600,000 is consistent with six combinations and zero excluding tag 18. The judge correctly rejected the defective message. The [independent enumeration](inventory-follow-up.md#sealed-cage) confirms that conclusion.
* **Carrier handoffs.** The first witness response on A was malformed. The separate JSON-mode call timed out at the witness stage. There was no judge call on A. On [B](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP5b), the formula treated a letter as a bound variable and could not be evaluated. The judge timed out without a verdict. No usage count was returned for that call. The reference still requires a reservation. The [check](inventory-follow-up.md#carrier-handoffs) covers 42 of 45 losses within the cap.

## Cost and execution

**17 new provider calls, 15 distinct prior assessments reused, at least 167,483 tokens recorded.** Two 300-second timeouts lack token counts. The first attempt on each trace and profile used ten calls. The format experiment added seven. Costs below include each physical attempt once.

| Case | Profile | New calls | Measured new tokens | Missing usage |
| --- | --- | ---: | ---: | ---: |
| Delayed releases | TP5b v2 | 5 | 55,713 | 0 |
| Delayed releases | TP5c v2 | 3 | 31,618 | 0 |
| Sealed cage | TP5b v2 | 5 | 56,745 | 0 |
| Carrier handoffs | TP5b v2 | 4 | 23,407 | 2 |

On the original TC6 failure, TP5b v2 used 51,445 standalone tokens including all shared roles. This was 2.2% more than the original TP5b. The sum of call durations decreased 12.2% in this one observation. The comparison is descriptive because provider speed varied considerably. The defective control used 51,643 standalone tokens. Its original TP5b run was incomplete, so there is no paired percentage for that trace.

The earlier assessments retain their original settings. Each new role uses the original model at temperature zero, an allowance of 4,096 answer tokens and 32,768 tokens overall, with no automatic retries. The original live TP5 study used a 2,048-token answer allowance. The [format follow-up](https://pendra.ai/docs/capabilities/chat/) sets `response_format` to `json_object`. The source records and reviewer prompt are identical for the stopped role. Every earlier stop remains recorded with its cost. No malformed model output was edited into a finding.

## Inspect the study

Run `npm run inventory -- --tp5bc-revision` for per-trace results and costs. Add `--json` for the exact stage inputs, outputs, local calculations and identifiers. `npm run inventory -- --discovery` shows current development groups. `npm run inventory -- --tp5` replays the original comparison. None makes a provider call.

The [replay](../examples/agentic-testing-methods/inventory-tp5bc.mjs) validates the source assessments, settings and fingerprints, runs each expression again and reconstructs the precise input to the judge. [Saved additional calls](../examples/agentic-testing-methods/inventory-tp5bc.json) contain only new stages. Each standalone cost includes the reused assessments in full. The original archive, execution stops and later diagnostic calls remain inspectable separately.

## Recommendation

Keep the original TP5 profiles as defaults while investigating reliability. Test whether the same calculator would help a simpler profile before crediting the fifth role. The clearest limitation is getting a valid, executable expression to the judge consistently. A narrower representation with named steps and validation before adjudication is worth comparing with these nested expressions. Preserve invalid attempts, avoid automatic retries and score execution separately from the verdict. Seek a different family before any claim about general performance.