# Running two Pendra calls

Pendra approved two reserved calls for this project. Updated UI and CLI processes running under the same OS account on one machine share two slots, including across worktrees. Restart any running UI after updating. Keep all live work for this account on that machine until [the distributed queue in #41](https://github.com/leonard01/agentic-testing-research/issues/41) is available. Separate machines, GitHub-hosted runners, old checkouts and scripts importing an adapter directly cannot see this ledger.

## Running a comparison

The existing live commands use the pool automatically. Use the normal live confirmation and budget. Independent work may overlap. A higher limit never authorises more calls. Use the same trusted adapter module for each arm. Keep credentials, SDK logs and raw responses private.

For a controlled comparison, create a UUID once and use it in every participating shell. In PowerShell, set the following variables **before** starting a CLI command or launching a new UI process.

```powershell
$env:PENDRA_COHORT = [guid]::NewGuid().ToString()
$env:PENDRA_CONCURRENCY = '1'
# Run the approved serial control and let it finish.
$env:PENDRA_CONCURRENCY = '2'
# Run the approved two-slot arm.
npm run --silent pendra:metrics -- --cohort $env:PENDRA_COHORT
```

UI calls take the next available slot ahead of waiting background calls. Calls already running finish normally. Within each queue the oldest request goes first. With no user waiting, research can use both slots. This priority is assigned when the UI server loads the adapter. A model request cannot select its own priority.

The default is two. One makes the process request exclusive access for each call. Other values are rejected. Without a cohort ID, each adapter launch gets its own random UUID. Use `npm run --silent pendra:metrics` to see all cohorts and unresolved work. Reporting makes no model calls.

Run `npm run --silent pendra:metrics -- --slots` for a quick check before a batch. It reports global local-pool capacity and free slots, whether a serial run holds exclusive access, and running or unknown attempt IDs. A free slot indicates local capacity at that instant. Queued requests may claim it and the provider may still be busy. An unknown outcome holds its reservation until [reconciliation](#interruptions).

- **Standalone profiles.** In a managed two-slot run TP3, TP4 and TP5 can start their two blind reads together. TP5a can then run its solver and challenger together. TP5c can run support and opposition together. TP5b's witness needs the solver's report. Adjudication waits for all required evidence. A malformed report blocks the next step, and any sibling already dispatched still costs a call. A serial control can stop before sending that sibling.
- **Classification and Workshop.** With TP2 and TP3 both selected, each receives the same initial tester finding where applicable. The TP2 reviewer can run while the TP3 independent tester assesses the original evidence blind. Only disputed checks proceed to reconciliation. When TP3 runs without TP2, the two blind reads can start together. If the first read is unusable, account for the other in-flight read and stop before reconciliation. When both TP4 configurations run, they share their two initial reads. Their solver and challenger can then overlap and each adjudicator waits for its own evidence. The paired TP4 pilot can process two different replies together.
- **Inventory.** Screen both traces together within the starting profile. Complete the pair before deciding whether to promote. At the TP4 gate, both eligible configurations can start together. The second trace waits for the first to establish or skip a shared solver. A standalone live TP3 assessment can also overlap its two blind reads. Baseline work uses independent case families in parallel and freezes all results before review. Targeted TC6 searches use the same independent role pairs within an eligible step. They preserve the original schedule on replay and resume. Only a qualifying result authorises the next profile or control.
- **Simulated AML Investigation.** When testing a prepared pair, one slot handles each trace. RP1 waits for both test results and can then review the two traces in parallel. Each investigation and each review keeps its own turn order.
- **Interactive work.** Two distinct managed live profile runs can overlap. Duplicate IDs remain blocked. Operations that update shared records, such as retrying a saved review, retain their UI lock. The older order-policy UI retains one active run and can share the pool with other processes.
- **Dependencies.** Keep turns of a stateful conversation in order. Wait for subject evidence before verification and for a closed result before reviewing it. Freeze RP1’s blind assessment before its analysis. Offline replay, previews and reused findings consume no slots.
- **Custom scripts.** Import `loadLiveAdapter` from [pendra-pool.mjs](../examples/agentic-testing-methods/pendra-pool.mjs) and pass the returned adapter to the existing runner. Calls run in isolated Node workers because some private adapters temporarily replace global transport settings. Adapters must use serialisable inputs and results, respect cancellation and disable internal retries. Each `run` or `complete` must perform at most one completion. Legacy `compare` must keep its two calls serial within one reservation.

## What to measure for Pendra

Use a fixed, independently checked set of matched tasks or comparable preassigned groups. Keep model, SDK, profile revisions, reasoning settings, response budgets and review scope fixed. Alternate arm order across rounds to reduce warm-up effects. Include scheduled valid and defective controls. Avoid increasing the approved budget to fill a second slot.

[The metrics command](../examples/agentic-testing-methods/pendra-metrics.mjs) groups attempts by cohort and configured capacity. Check observed peak and overlap before interpreting the two-slot arm. Compare comparable completed pairs, median call time, total elapsed time, queue wait, HTTP 429s, invalid JSON, reasoning notices, token breakdowns and tokens per accepted response. Join the local attempt ID to recorded test stages for verification errors. Report false passes and false failures separately from transport and parsing errors.

| Field | Interpretation |
| --- | --- |
| `aggregateMs` | Sum of the durations of occupied reservations. Counts each physical call once, including any time overlapping another call. Excludes queueing. |
| `spanMs` | First enqueue to last completed reservation. Includes gaps between runs. Use a fresh cohort per experiment. |
| `busyMs`, `overlapMs`, `peak` | Union of occupied intervals, time with two occupied slots, and highest simultaneous occupancy among recorded ended attempts. Includes adapter startup. A client overlap cannot establish GPU scheduling. |
| `medianSingleCallMs` | Time from adapter invocation through worker exit for single-dispatch attempts. Legacy two-call reservations contribute counts and tokens, without invented individual timings. |
| `acceptedResponses` | Adapter final responses before semantic checks. Review saved evidence to determine correctness and completed pairs. |
| `measuredTokens`, `usageRecords`, `missingUsage` | Known token sum, count of valid usage records and missing records. Treat partial sums as lower bounds. A missing breakdown stays null in the row. |

The UI shows combined call time and elapsed time including the queue for measured runs. Saved Inventory discovery pairs use relative time within each collection batch. If a case advances later, elapsed time adds the batch spans and excludes the gap between experiments. Historical calls without intervals have no inferred wall time. Standalone profile comparisons keep their full call costs, including shared reads. Overlap describes this run. Measuring speedup or a change in quality requires a matched control.

The local SQLite ledger stores timing, generated IDs, role, capacity and bounded usage and status fields. It omits prompts, answers, provider identifiers, credentials and private reasoning. Share only reviewed aggregates and sanitised rows. Keep one original observation per dispatch even if several profiles reuse it.

## Interruptions

A queued call expires after five minutes or an earlier caller cancellation. Profile deadlines start after reservation. If an adapter stops with an uncertain outcome, its slot remains occupied. A crashed owner can also leave a running record. Never reclaim a slot solely because time passed. Check the saved evidence and provider activity, including side effects, and reconcile the outcome first. Use `npm run pendra:metrics -- --reconcile <attempt-id> --confirmed-idle` only once the request is confirmed idle. This preserves the attempt and makes no retry. A live owner still running its call blocks manual release.

## Live validation on 27 December 2026

We used two short synthetic questions about two Tuesday deliveries. Colour distinguishes the orders. Delivery day does not. The same model, temperature zero, 256 answer tokens maximum, 12,000 total tokens per request and zero retries applied throughout. All six encrypted calls returned HTTP 200, parseable JSON and the expected answer. No rate-limit responses or reasoning budget notices were recorded.

| Pair | Completion HTTP durations | Overlap | Active HTTP time | Tokens |
| --- | --- | ---: | ---: | ---: |
| Serial control | 1,986 and 1,589 ms | 0 ms | 3,575 ms | 505 |
| Concurrent probe | 2,118 and 1,848 ms | 1,848 ms | 2,118 ms | 500 |
| Integrated runner | 2,069 and 1,904 ms | 1,893 ms | 2,080 ms | 439 |

The first two-slot pair used **40.8% less active HTTP time** than the serial control. Active HTTP time excludes key lookups, client setup and gaps. The integrated runner also measured 2,960 ms from first enqueue to final completion and peak occupancy of two. The [first six call records](pendra-concurrency.csv) use relative start times within each pair. This small smoke test establishes overlapping successful requests. It cannot establish long-run throughput, token savings or verification quality.

## Two-slot check on 28 December 2026

After reconciling an interrupted reservation, the shared role runner sent the two synthetic questions through the managed pool with the same limits and no retries. Both returned HTTP 200 with the correct answers. The completion requests took 2,287 ms and 1,912 ms and overlapped for **1,772 ms**. Peak occupancy was two. The pool recorded 500 tokens (221 input and 279 output), zero rate-limit responses and no outstanding reservations. The [last two rows](pendra-concurrency.csv) record this check. It tests scheduling only and adds no AUT results. The interrupted request was never repeated and its missing usage remains unknown.
