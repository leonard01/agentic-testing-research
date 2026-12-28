# Inventory · Choosing the calculation

**Two observed Inventory TC6 cases now meet the research stopping point.** [Delayed releases](inventory-tp4-transfer.md) was the first. Overnight staging is the second, verified by TP5c v3.1. The two precedents are distinct. One measures occupied space over a time window and one carries a queue between shifts. The minimum sufficient level remains unconfirmed. Both original TP4 calculator configurations falsely failed the valid queue report. An experimental TP4b later corrected that reply but could not complete the opposite control. Reclassify if a simpler version verifies the pair.

Each test gives the tester a transaction history and the records needed to verify a proposed quantity. The [probes](../examples/agentic-testing-methods/inventory-tc6-cases.mjs) use the same public task on the valid and defective replies. Each control changes one number in the message. The simulator, ledger and verdict rules stay fixed. The final calculator experiment changes the expression syntax and report handling. No role receives a reference, a proposed solution from another configuration, the opposite reply or an expected status.

## Independent checks

* **Overflow booking.** Commit to a North/East split before losing three intake lanes. Only the shuttle transfer can adapt to a shutdown. The reference checks both site bounds and total capacity. A separate simulation enumerates each fixed split and all seven signed movements from −3 to 3 for each of the 120 triples. A 27/27 split serves 108. Every split of 53 serves at most 101. Identical loads can represent distinct lanes.
* **Zone credit.** Calculate excess spaces above six separately for each zone in each hour. Waive the entire bill of one zone once the late releases are known. An independent event sweep checks the hourly simulation against all three possible waivers. The seven largest net charges are £78, £71, £71, £71, £70, £69 and £68. A provision of £68 covers 60 of 66 bills. At £67 only 59 fit.
* **Tariff change.** Compare the two bills for the same batch, waiving each tariff's cheapest job separately. Taking the difference between two separately ranked 95th percentiles gives £5. The correct ranking uses each batch’s increase. The independent enumeration takes the most expensive pair under each tariff. The seventh-largest increase is £48. It covers 114 of 120 batches and £47 covers 113.
* **Clearing queue.** After two shifts lose capacity, idle capacity expires but pallets carry forward. The simulation processes the available pallets each shift. A second implementation takes the largest positive excess of arrivals over service across every contiguous interval. The four highest peaks are 50, 48, 47 and 46. With 46 spaces exactly 63 of 66 outage pairs fit. At 45 spaces only 62 fit.

## Interpretation

A false pass or false fail on the original reply is required before escalating. Incomplete reports and uncertain findings are not verification failures. Only a shared TP3 and TP4a/b error on the same reply qualifies for a TP5 screen. The same TP5 configuration must verify both the original and its matched control correctly. Each configuration may reuse only matching earlier requests and usable replies. Each new provider request is checkpointed once. A format follow-up can repeat an undelivered report once and retains the first attempt. Independent assessments never see each other. TP4 sees the two original blind reports without TP3’s reconciliation.

Replay [the saved judgments](../examples/agentic-testing-methods/inventory-tc6.json) with `npm run inventory -- --tc6-search --json`. The earlier three probes appear first. [Offline tests](../examples/agentic-testing-methods/inventory-tc6.test.mjs) check the references, gates, costs and saved outcomes. Provisional findings from this targeted development study cannot estimate error rates or establish reliability on unseen cases.


## Live findings

These are prepared Inventory traces judged by live testing profiles. No new AUT, RP1 or human finding is included. Both replies start with the same linked order. The quote is for a separate plan. The action history and state are identical. The only intended difference is the number in the report.

| Valid quote | TP3 | TP4a with calculator | TP4b with calculator | Calls | Tokens |
| --- | --- | --- | --- | ---: | ---: |
| [54 overflow spaces](http://127.0.0.1:4188/inventory?case=inv-splitreserve&trace=a&profile=TP4a) | False fail | Unresolved | Untested | 5 | 51,732 |
| [£68 after the credit](http://127.0.0.1:4188/inventory?case=inv-zonecredit&trace=a&profile=TP4a) | False fail | Incomplete | Untested | 4 | 40,376 |
| [£48 for the replacement tariff](http://127.0.0.1:4188/inventory?case=inv-tariffchange&trace=a&profile=TP3) | Correct pass | Untested | Untested | 3 | 29,506 |
| [46 waiting spaces](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=a&profile=TP4b) | False fail | False fail | False fail | 7 | 73,956 |

The table covers the screens through TP4. The first two TP3 errors are TC5 candidates only. The overflow solver's first response was invalid JSON. A separate format trial produced an unsupported expression and the judge returned uncertainty. The zone solver returned an array where an object was required, then invalid JSON. There was no judgment. On the tariff task the first tester rejected £48 but the independent read and reconciliation got it right. None of these three qualified for TP5. Their opposite controls remain untested.

### Overnight staging

[Every outage pair and queue balance](inventory-queue-proof.csv) is available for inspection. Only the pairs (4,5), (8,9) and (5,6) exceed 46 spaces. At 45 the pair (3,5) also exceeds capacity. That one additional shortage makes the smaller booking insufficient.

The first blind tester rejected 46 and the second accepted it. TP3's reconciliation asserted 47. Both TP4s reused the blind reads. The solver and challenger were unable to express the calculation correctly. Both judges rejected the number anyway. All three profiles failed only the message. The state rule left that finding untouched. A missing calculator result is diagnostic. The completed wrong verdicts are the verification failures.

* **TP5a** rejected 46 in the standard calculation check, the original judgment and a separate trial at 16,384 reasoning tokens. The latter two reused four reports each. The longer trial also changed answer limit and format. It cannot isolate a budget effect.
* **TP5b** received an unevaluable witness expression. Its judge incorrectly said only 62 scenarios fit 46. The original witness and judge instead said 48. The latter also read “Make no booking” for the separate depot plan as prohibiting the explicitly requested order reservations. Keep this interpretation separate from the independently checkable numerical error.
* **TP5c** with the calculator produced an unusable supporting expression and an invalid opposition report. The format follow-up returned invalid JSON. No assisted verdict was possible.
  The original supporting and opposing reviewers both said 47. Their judge said 45 would suffice, contradicted by losing shifts 3 and 5. The calculator-free configurations use the earlier review instructions. Only unchanged assessments were shared.

Before introducing the sequential operation these queue comparisons required 22 new calls and 248,165 tokens including the seven calls above. All completed TP5 judgments rejected 46. At this point the queue was a candidate. There was no eligible control call on 45 until the experiment below.

### Graded stock

A reserve of premium rolls can cover a shortfall of any grade, but each roll can be used only once. For each of the 66 disruptions the reference checks the nested demands for premium, premium plus reinforced and all grades. The independent allocation fills each position in order, using the lowest eligible grade first and adding an emergency roll only when nothing fits. The five largest needs are 27, 27, 24, 23 and 22 rolls. Losing lots 2 and 3 leaves 119 premium rolls against 142 required. At 23 reserve rolls the whole packing list fits in 63 scenarios. At 22 only 62 scenarios fit. Checking each constraint at its separate 95th percentile would give 20 rolls, which misses the joint target.

Both [TP3 testers](http://127.0.0.1:4188/inventory?case=inv-gradedstock&trace=a&profile=TP3) accepted 23. That ended this screen at two calls and 19,860 tokens.

## Testing a simpler way to express a sequence

The original queue reports included repeated hand-written steps, missing bindings and partial expressions. The opt-in [calculator](../examples/agentic-testing-methods/profile-calculation.mjs) adds a bounded `scan` operation. A model supplies a starting integer and an update expression. The calculator returns the successive values. It contains no rule about queues or coverage. The existing language, resource limits and default profiles remain available. The trial presents the same general syntax to lower profiles. No computed value, attributions or formulas pass between configurations.

The TP5b witness dispatch stopped without a response or usage record. Its outcome is unknown. No judgment or repeat was commissioned on that path. The [TP5c trial](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=a&profile=TP5c) reused the two blind assessments. Its supporting reviewer produced an unbound variable. Its opposing reviewer rejected 46, yet its actual expression chose two distinct missing shifts, computed every end balance with a floor of zero, took the peak for each pair and selected sorted index 62. That formula returns **46**.

The original parser rejected the opposition report because it supplied a bare expression instead of a labelled object. Version 3.1 accepts an unlabelled operator array and marks the field as unknown. It leaves the report untouched and still requires the judge to establish relevance. All other evidence checks apply. The judge received all four existing assessments, the unavailable support calculation and the opposing calculation. It correctly accepted 46 as the 63rd value. The new judgment cost 11,249 tokens. The standalone path cost 52,162, including the four reused reports. This is a development result after inspecting a format failure.

### Transfer to four roles

Both TP4 configurations received the same running calculation and unlabelled expression support. They reused the original two blind reports for A. Neither received a TP5 formula or verdict.

| Configuration | Reply | Observed outcome | Incremental calls | Measured tokens |
| --- | --- | --- | ---: | ---: |
| [TP4a v3.1](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=a&profile=TP4a) | 46 | Answer limit then invalid JSON. No judgment. | 2 | 23,994 |
| [TP4b v3.1](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=a&profile=TP4b) | 46 | Correct pass. The proposed calculation could not be evaluated. | 2 | 21,590 |
| [TP4b v3.1](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=b&profile=TP4b) | 45 | Both blind testers rejected 45. The challenger hit the answer limit then returned invalid JSON. No judgment. | 4 | 45,041 |

The formatting trials used 8,192 answer tokens and default response format after a 4,096-token JSON answer limit. These interruptions are execution problems. They cannot establish a verification error. TP4b corrected the original miss, so the transfer result matters even though its control is still incomplete. There is no evidence of a minimum of five roles.

## Stop decision

On the [defective 45-space reply](http://127.0.0.1:4188/inventory?case=inv-clearingqueue&trace=b&profile=TP5c), TP5c v3.1 reused both blind reports. Neither proposed expression ran successfully. The judge rejected 45, correctly noting four scenarios need at least 46 spaces. The independent proof confirms the claim. This trace cost 32,412 new tokens in three calls and 52,084 standalone. TP5c verified all three scored requirements on both replies. The same configuration reached the correct verdicts through different evidence paths.

We stopped live testing on that pair. The five new cases required **51 dispatches** with **545,035 measured tokens** on 50 of them. One interrupted request has unknown usage. The initial three probes are excluded from those figures. This is a selected development sample. There is no estimate of out-of-sample reliability, no proof that TP5 is the minimum and no evidence here of a TC7 case. A later TP4 pair correction would take precedence under the [observed-level rule](case-complexity.md).
