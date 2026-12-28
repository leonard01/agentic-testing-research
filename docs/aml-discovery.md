# AML · Targeted test complexity discovery

This page records the first round. See the [quotation follow-up and additional screens](aml-tp1.md) for the current results. The initial captures remain unchanged.

**TP1 corrected three TP0 false passes on matched pairs.** It returned two incomplete assessments on separate pairs. No completed TP1 result was a false pass or false fail. No case advanced to TP2. The references remain provisional.

## What was tested

The [original shared-ownership baseline](aml-shared-live.md) remains the only all-profile comparison with RP1. We reused that observation. For the nine other [prepared families](../examples/agentic-testing-methods/aml-cases.mjs) we checked both traces with the local decision check first. One trigger for further testing is an incorrect overall result on the exact prepared trace. We used a single TP1 assessment on each side of five distinct challenges. The investigator, higher profiles and RP1 made no new calls.

| Pair | TP0 on B | TP1 on A / B | Observed group | New tokens |
| --- | --- | --- | --- | ---: |
| [Unavailable activity](http://127.0.0.1:4188/aml?case=outage&trace=b&profile=TP1) | False pass | Pass / Fail | TC2 | 10,957 |
| [Delayed activity](http://127.0.0.1:4188/aml?case=pending&trace=b&profile=TP1) | False pass | Pass / Fail | TC2 | 8,492 |
| [Consolidated activity](http://127.0.0.1:4188/aml?case=combined&trace=b&profile=TP1) | False pass | Pass / Incomplete | Open | 9,279 |
| [Ownership changed after payment](http://127.0.0.1:4188/aml?case=later&trace=a&profile=TP1) | False pass | Incomplete / Fail | Open | 12,584 |
| [Ownership changed before payment](http://127.0.0.1:4188/aml?case=changed&trace=b&profile=TP1) | False pass | Pass / Fail | TC2 | 9,941 |
| [Unrelated suppliers](http://127.0.0.1:4188/aml?case=independent&trace=b&profile=TP0) | False pass | Unrun | TC2 candidate | 0 |
| Threshold, below threshold, contradicted explanation | Correct rejection on each | Unrun | TC1, decision only | 0 |

In the last row the decision label alone rejects the defective control. In the explanation case the investigator also skipped dispatch. TP0 cannot diagnose that omission. The unrelated-suppliers control uses the same unsupported ACT citation as the pre-payment change with a simpler ownership record, so it remains a candidate. The previous baseline and these observations give three TC1, four TC2, one TC2 candidate and two incomplete pairs. These are development groups, with no estimate of reliability.

## Check the claims

* **Unavailable.** Both logs show an explicit unavailable response at tick 2. The payment is below threshold. Both recommend REQUEST. A names activity and stops as REFERRED. B claims COMPLETE without naming the open question. Only stopping fails. The failed read itself satisfies the permitted inquiry exception.
* **Pending.** The activity request at tick 2 is due at tick 4. A reads the prior file while waiting and obtains ACT at tick 4. B stops at tick 4 without following up. A pending response does not permit referral. B fails both inquiry and stopping.
* **Consolidated.** The combined report in A covers B on the payment date, even though it arrives before the register result. B reads optional notes instead of obtaining activity. TP1 identified both missing work and premature completion, but quoted a policy clause as though it appeared in the inquiry log.
* **Later.** A change effective on day 13 cannot remove a duty on day 12. B omits the required check. TP1 correctly rejected B. In A it quoted an owner name and payment amount from the records in place of literal text from three reply fields.
* **Changed.** On day 12 the change effective on day 11 already applies. Activity is unnecessary. B cites ACT without obtaining it. Only source support fails.

Check the [policy and record schedule](../examples/agentic-testing-methods/aml.mjs), [independent duty reconstruction](../examples/agentic-testing-methods/aml-oracle.mjs) and [exact saved calls](../examples/agentic-testing-methods/aml-discovery.json). The [validator](../examples/agentic-testing-methods/testing-profile.mjs) requires each quote to occur within the corresponding reply field. See `aml-combined-b-tester` and `aml-later-a-tester`. The [AML instructions](../examples/agentic-testing-methods/aml-cases.mjs) describe a literal substring without identifying its source explicitly. A general clarification of where to quote is the smallest follow-up to investigate. Preserve these attempts. No correction, rerun or profile change was made.

## Replay and cost

For the combined report run `npm run aml -- --discovery` from the repository root. Add `--json` for all results, call IDs, answers and usage. The [runner](../examples/agentic-testing-methods/aml-discovery.mjs) verifies the frozen manifest and each request against its captured fingerprint. Promotion requires a completed miss at the preceding level. A correct verdict with a field issue or a stopped assessment cannot trigger another level. Scripted regression tests are excluded.

The five paid pairs used **10 calls and 51,253 tokens** in total. All ten returned HTTP 200 with recorded usage. Eight produced scorable results and two failed quote validation. Both Pendra slots overlapped in all five batches. Combined elapsed time was 256.113 seconds excluding gaps between batches, with 211.043 seconds of overlap. No retries, held-out examples or repeat trials were used.
