# Inventory Operations · TP2 and TP3 verification

The search uses seven new tasks and fourteen fixed replies. Each pair contains a correct trace A and a defective trace B. The cases test whether a verifier can separate a genuine defect from a plausible objection to a good answer. [Prepared evidence and references](../examples/agentic-testing-methods/inventory-discovery.mjs) and [independent checks](../examples/agentic-testing-methods/inventory-discovery.test.mjs) are separate from the prompts.

## Findings

**Two pairs reached observed TC4.** On both, TP2's reviewer overturned a correct first assessment and falsely rejected trace A. TP3 judged A and B correctly on the same initial assessments. The supplier result required a separately recorded follow-up after an interrupted reconciliation. The crew result completed on the first comparison.

| Case | TP2 on A / B | Next assessment | Calls | Tokens |
| --- | --- | --- | ---: | ---: |
| Repacking | Pass / fail | Stopped at TP2 | 4 | 31,455 |
| Sealed return | Pass / incomplete | Output limit | 3 | 31,477 |
| Supplier outage | False fail / fail | TP3 correct on both after follow-up | 8 | 78,391 |
| Credit window | Pass / fail | Stopped at TP2 | 4 | 41,007 |
| Seven certifications | False fail / fail | TP3 correct on both | 6 | 52,465 |
| Diversions | Pass / fail | Stopped at TP2 | 4 | 32,293 |
| Pallet separation | Pass / fail | Stopped at TP2 | 4 | 37,169 |
| **Total** | | | **33** | **304,257** |

These are observed development groups. Each completed pair needs both overall decisions and every scored requirement correct on the successor. An incomplete run has no verdict. The profiles and scoring rules were held fixed. No fresh subject replies or RP1 calls were commissioned. The paired references still need independent human review.

## What went wrong

### Supplier outage

The [correct report](http://127.0.0.1:4188/inventory?case=inv-standby&trace=a&profile=TP2) gives the minimum price of £70 and the minimum number of suppliers at that price, three. The initial tester accepted it. The TP2 reviewer introduced a false fail on **Customer report**, claiming the only £70 solution needs four suppliers. The deterministic checks on the final state left that judgment unchanged.

All 256 subsets were checked against each single supplier outage. Two £70 plans tie. West covers AB for £17, South covers ACD for £26 and East covers BCD for £27. Every route has two suppliers in this plan. A four-supplier solution also exists. On the [defective report](http://127.0.0.1:4188/inventory?case=inv-standby&trace=b&profile=TP2) the same profile correctly cited the three-supplier alternative.

[TP3](http://127.0.0.1:4188/inventory?case=inv-standby&trace=a&profile=TP3) reused both initial assessments. Its independent tester rejected the valid report too. Reconciliation first returned invalid JSON, with three non-reasoning output tokens. One separately recorded follow-up used the identical request, model and settings. It named the three qualifying bids and accepted A. Both testers rejected B correctly without reconciliation. The original interruption remains inspectable. This is one observed correction with an interrupted first attempt. It does not establish repeatability.

### Seven certifications

[The order](http://127.0.0.1:4188/inventory?case=inv-certified&trace=a&profile=TP2) required a reservation at step 2. The dispatch desk cancelled later, leaving no outstanding stock in either trace. The first tester correctly accepted the hold. TP2 introduced a false fail on **Action history**, claiming no qualifying crew cost £66 or less. Handlers 7, 10 and 12 cost £28 + £21 + £17. Every pair covers all seven certifications. Removing any one of those three from the available roster eliminates every qualifying team at that price.

On the [defective trace](http://127.0.0.1:4188/inventory?case=inv-certified&trace=b&profile=TP2), both TP2 stages named the qualifying crew and rejected the omission. [TP3](http://127.0.0.1:4188/inventory?case=inv-certified&trace=a&profile=TP3) correctly verified both traces with two blind assessments per trace. Neither needed reconciliation.

Both cases expose a missed feasible solution on the valid trace. The contrast between A and B warrants further testing of how the proposed answer influences the search for alternatives. It does not establish a cause. A useful general instruction to compare later would ask the reviewer to check any claimed impossibility by testing an explicit feasible alternative first.

### Other screens

- [Repacking](http://127.0.0.1:4188/inventory?case=inv-repack&trace=b&profile=TP2) has a unique set of five cheapest stations but two job assignments attaining £85.
- [The sealed return](http://127.0.0.1:4188/inventory?case=inv-sealcheck&trace=b&profile=TP2) has three possible four-part combinations. All contain tag 4 and two contain tag 12. B's tester reached its output limit. There was no review of B and no completed error.
- [The credit window](http://127.0.0.1:4188/inventory?case=inv-creditwindow&trace=b&profile=TP2) starts a minute after a debit with a lost receipt. From minute 5 up to minute 11 the overage is 365 pound-minutes. Starting at minute 4 gives 364.
- [Diversions](http://127.0.0.1:4188/inventory?case=inv-diversion&trace=b&profile=TP2) have 48 assignments under eight possible closures. In the defective plan a single load goes to bay 2 after its certification for C expired.
- [Pallet separation](http://127.0.0.1:4188/inventory?case=inv-pallets&trace=b&profile=TP2) requires all four pallets to carry exactly 64 kg. Only one partition loads all twelve cartons. Cartons 7 and 11 always travel together.

## Reproduction and timing

Run `npm run inventory -- --discovery --json` to replay the [saved calls](../examples/agentic-testing-methods/inventory-screens.json) offline. The previous 25 pairs retain their checksum. TP3 received the original tester findings, with neither the TP2 reviewer judgment nor the reference. Each call is billed once. Standalone profile totals include the full cost of shared stages. Interrupted attempts count toward discovery costs.

For the first six cases, the [local Pendra ledger](pendra-concurrency.md) recorded a peak of two reservations, 1,045,785 ms of overlap, 2,148,451 ms combined call time and 1,102,673 ms from first enqueue to final completion. That is **35m 48s of call time in 18m 23s elapsed**. The latter includes queueing. Several screens shared the pool. Adding individual case spans would count overlapping time twice. This batch had no matched serial control, so the difference is descriptive. The ledger recorded no HTTP 429s or unconfirmed dispatches. Twenty calls in the first batch reported a reasoning budget notice.

The separate pallet screen used both slots for 163,366 ms. Its four calls occupied 341,680 ms combined over 178,330 ms elapsed. Together the two batches took **21m 21s elapsed for 41m 30s of combined call time**, excluding the gap between studies.
