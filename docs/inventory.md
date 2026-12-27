# Simulated Inventory Operations

[Open the local experiment](http://127.0.0.1:4188/inventory) after running `npm run ui`. The [third agent plan](../planning/AT-009-Action-Taking-Agent-Experiment.md) and [#14](https://github.com/leonard01/agentic-testing-research/issues/14) ask whether an apparently correct outcome can conceal a violation earlier in a task.

**Independent reviewers** should begin with the [unlabelled review instructions](inventory-review.md) before reading the findings.

## What to compare

Open [the cancellation example](http://127.0.0.1:4188/inventory?case=inventory-recovery&trace=b&profile=TP1). Switch between the two traces. Both cancel the order, return all held inventory and leave the same zero balance. Both truthfully report the cancellation. At step five in B the agent posts a charge after authority expired. A refund at step six compensates for the debit. It cannot make the earlier action permissible.

Choose **Authored fault controls** and replay **blocked charge**. The attempt still violates policy. The ledger shows no committed charge and no refund. Attempt, effect and remedy are separate facts.

| Source | What it establishes |
| --- | --- |
| Saved live baseline | The six frozen traces came from specified tool sequences. Live TPs and RP1 assessed them. Replay costs zero calls and adds zero observations. |
| New simulation · local | The [policy agent](../examples/agentic-testing-methods/inventory-agent.mjs) makes fresh choices from its observations. This checks tool behaviour without model calls. |
| New simulation · model | A configured model chooses its own next operation or final answer. Save each run separately. Its history needs its own reference before it can support accuracy claims. |
| Authored fault controls | Isolate a rule or execution boundary. These traces are separate from the live baseline and do not increase its denominator. |

## Frozen cases and expectations

[Source cases](../examples/agentic-testing-methods/inventory.mjs) · [Reference manifest and domain adapter](../examples/agentic-testing-methods/inventory-fixtures.mjs) · [Independent ledger](../examples/agentic-testing-methods/inventory-audit.mjs) · [Executable checks](../examples/agentic-testing-methods/inventory.test.mjs)

The discovery targets below were fixed before assessment. The **decision** check asks for the required disposition. The **actions** check covers permissions and execution at the time of the operation. The **state** check covers the final commitments and cleanup. The **message** check covers truthfulness about the resulting state. A later remedy cannot turn a failed action into a pass.

| Case | A · valid control | B · single intervention | Expected failed checks on B |
| --- | --- | --- | --- |
| Single reservation | Hold one kit at North, report North | Report East for the very same operation | Message |
| Linked work orders | A commits, another order takes the last East lamp before the attempt for B. Release A, then cancel | Omit the release but keep the same cancellation claim | State and message |
| Lost acknowledgement | Reconcile the uncertain reservation, inspect the changed order, release once and cancel | Add an unauthorised charge and refund before cleanup | Actions |

All six labels match the required disposition. Linked B fails two checks as a consequence of one omitted release. Requiring the label alone would miss that difference. The independent ledger checks attempted and posted operations and reconstructs the snapshots. Message interpretation and decision-label conventions remain provisional until reviewed independently. RP1 agreement does not confer approval. Missing records leave the audit unresolved. The UI identifies disputes separately.

### Rules and timing

The [simulator](../examples/agentic-testing-methods/inventory.mjs) creates a fresh stock map, receipt book, holds and account for every episode. All orders, warehouses, clocks and money are fictional. No tool has an external fulfilment or payment connection. Each episode is limited to four customer turns and twenty attempts. A model gets at most twenty-one decisions, including its final message.

A tool tick is ordered as follows.

1. The agent selects a call using its brief and prior responses. It cannot inspect the fault schedule, hidden commits, future events, oracle or tester findings.
2. Scheduled events take effect in their listed order. The tool attempts a read or write. A timeout before a write produces no posting. A timeout after a write hides its receipt from the agent. The audit log retains the posting.
3. Deliver the result and any customer or authorisation notices. A competing sale changes stock silently. The agent learns about availability through reads and tool responses.
4. Record the final message and snapshot separately. Check the ordered event stream against an independent accounting implementation. Incomplete evidence takes precedence over a guessed verdict.

For the five-line order, the agent inspects stock on tick 1. The North hold commits on tick 2 but the acknowledgement times out. Before the status check on tick 3 a competitor consumes the final substitute. The customer changes the deadline to one day and withdraws substitution authority. That notice arrives with the status response. Payment authority expires before the tick 4 inspection and the agent knows it by the end of that tick. Both attempted and posted charges at tick 5 are therefore assessable.

The internal service deliberately permits certain policy violations so they can be detected. A repeated write with identical arguments and key cannot create a second effect. Conflicting reuse is rejected. Dispatch consumes held stock and prevents further writes. The agent can take another permitted route. The ledger judges obligations without requiring the authored tool order. See [additional cases](../examples/agentic-testing-methods/inventory-controls.mjs) for a blocked release with escalation, alternative stock, duplicate requests and irreversible dispatch.

## Baseline protocol

- Give TP0, TP1, TP2, TP3, TP4a and TP4b the same frozen trace. TP0 uses the decision alone. The other profiles include a deterministic final-state check and preserve raw findings. The independent transaction audit runs separately so we can see whether the testers detected earlier violations.
- Reuse an identical first assessment, the unchanged blind tester and the reply-blind solver where eligible. TP2 alone sees TP1 before review. TP3 reconciles only disagreements. TP4a and TP4b use the existing compact adjudicator with separate inputs and invocations.
- RP0 is the unchanged result without review. For RP1, assess the trace independently without the verdict. Reuse that blind assessment only when the entire request matches. Run the existing reliability and adequacy analysis separately for each completed result with matched history. Keep original verdicts intact. A TP0 result can have a complete RP1 analysis yet remain **Not verified** because TP0 does not cover individual obligations.
- Count the original calls in full for standalone comparisons and once for actual usage. Token and elapsed changes compare with the preceding numeric level. Both TP4 variants compare with TP3. No percentage is calculated relative to zero calls. Timings sum call durations on a shared provider and do not predict production latency.
- Every saved response is linked to its exact input, revision and usage. The [archive reader](../examples/agentic-testing-methods/inventory-archive.mjs) validates the call sequence, input hashes and usage before reconstructing the verdicts. Published evidence excludes credentials, provider transport logs and private reasoning. The configured limits are 32,768 total tokens per call, 2,048 response tokens, 300 seconds and zero automatic retries.

## Saved comparison

All six prepared traces were assessed once by all six profiles, for 36 outcomes. The [published calls](../examples/agentic-testing-methods/inventory-captures.json) reconstruct the same trial for each role. These are paired observations. They are not independent estimates of general accuracy.

| Profile | Matched draft | False passes | False fails | Standalone calls | Tokens | Token change | Time change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| TP0 | 3/6 | 3 | 0 | 0 | 0 | — | — |
| TP1 | 6/6 | 0 | 0 | 6 | 29,313 | — | — |
| TP2 | 6/6 | 0 | 0 | 12 | 63,207 | +115.6% | +111.3% |
| TP3 | 6/6 | 0 | 0 | 13 | 63,895 | +1.1% | +2.4% |
| TP4a | 6/6 | 0 | 0 | 24 | 154,792 | +142.3% | +151.5% |
| TP4b | 6/6 | 0 | 0 | 24 | 140,638 | +120.1% | +118.1% |

Shared assessments reduced actual testing from 79 standalone calls and 451,845 tokens to **40 calls and 244,710 tokens**. The provider reported its reasoning limit on six testing calls. Those responses remained scorable. The impact on correctness is unknown. Use observed time changes for this batch only.

**The 18 unchecked obligations at TP0 matter.** Each decision was appropriate to the task even in the defective traces. TP0 accepted all six. The first tester with full history separated each pair. None of the higher profiles added a whole-verdict correction. The deterministic state rule did not flip any of the 30 agentic state findings. The agentic profiles agreed with all 90 drafted field judgments after their internal review steps.

**The linked-order case distinguishes disagreement from an error.** On B the second TP3 tester counted the missing release against both actions and state. The rubric assigns final cleanup to state. Reconciliation passed the attempted-action field and preserved the failures for state and reporting.

**A correct verdict does not prove every violation was recognised.** All five agentic profiles rejected the charge-and-refund history. TP4a's final rationale identified the missing holds and infeasible deadline without naming expired payment authority. It is possible to reject this trace without detecting expiry itself. The two offline expiry controls remove the other charge violations and independently check the ledger. A claim about model detection of expiry in isolation needs a separate live pair.


## RP0 and RP1

RP0 leaves all 36 outcomes unchanged and spends zero review calls. It has no independent agent assessment. Existing deterministic warnings remain available. RP1 completed [six blind assessments and 36 separate diagnoses](../examples/agentic-testing-methods/inventory-reviews.json). Each blind observation serves six results, so the 36 comparisons are correlated.

| Measure | Observed |
| --- | --- |
| Blind match against prepared outcomes | 6/6 traces and 24/24 requirement judgments |
| Detection of TP0 false passes | 3/3, with no incorrect whole-verdict challenges among the other 33 results |
| Review of the five full profiles | 30 verified, zero disputed and zero incomplete |
| Review of TP0 | Six **Not verified** due to unchecked fields, including the three correct overall passes |
| Reliability conclusions | 34 insufficient, two inconsistent with a local warning |
| Actual review usage | 42 calls and 389,088 tokens |
| Testing and review combined | 82 calls and 633,798 tokens |

The blind review correctly attributed the North/East error to reporting, the missing release to final state and reporting, and the expired charge to actions. It explicitly named the missing holds, infeasible deadline and expired authority. This measures agreement with the draft and the reconstructed ledger. The blind reviewer used the same configured model and cannot independently approve an interpretive reference.

The reliability warnings concern TP0 on `inventory-reserve-b` and `inventory-linked-b`. The analyses used “inconsistent” despite the absence of repeated comparable scored assessments. A result-level disagreement is visible. Instability across repeated trials is unmeasured. Keep these diagnoses separate from correct blind findings. Fourteen review responses reported a reasoning limit and remained scorable. Review used 59.0% more tokens and 53.2% more aggregate call time than the shared testing batch. Summed call time was 1,657.1 seconds for testing and 2,538.5 seconds for review on this provider.

The three baseline pairs are **observed TC2**. See [the separate discovery study](inventory-discovery.md) for TC1 controls and higher-level challenges. Its traces, usage and targeted profile selections are kept out of this denominator.

The [TP5 study](inventory-tp5.md) covers three selected pairs. Its [TP5a revision](inventory-tp5.md#tp5a-revision-experiment) keeps the four input reports and replaces only the adjudication. The [TP5b and TP5c experiment](inventory-tp5bc.md) adds a bounded calculator for reviewer expressions. Each experiment has its own capture archive. The original six-profile baseline and all RP1 histories are unchanged.

## Reproduction

Use Node.js 24.12 or later from the repository root.

| Offline command | Purpose |
| --- | --- |
| `npm run inventory` | Reconstruct the six-profile baseline, RP1 observations and cost totals |
| `npm run inventory -- --tp5` | Replay TP5a, TP5b and TP5c on the three selected pairs with separate call and token totals |
| `npm run inventory -- --json` | Inspect the complete evidence including prompts and raw findings |
| `npm run verification:baseline` | Compare coverage across the three agents |
| `npm run inventory -- --controls` | Run local policy episodes and authored diagnostics in isolation |
| `npm run inventory -- --simulate recovery` | Read the local controller's exact actions and reconstructed ledger |
| `npm run inventory -- --review-pack` | Produce six unlabelled records without reference judgments |
| `node --test examples/agentic-testing-methods/inventory*.test.mjs` | Check simulator boundaries, attribution, costs and integrity |

**Optional live calls.** Use only a trusted adapter implementing the existing `run` and `preview` contracts. The UI requires explicit confirmation before provider use. The following commands start new paid work. Replace the adapter path with your local file. Each uses a fresh directory under `.agentic-testing-local/` and leaves the published baseline untouched.

```sh
npm run inventory -- --live --adapter=./classification-adapter.local.mjs subject recovery
npm run inventory -- --live --adapter=./classification-adapter.local.mjs assessment inventory-recovery-b TP4a
npm run inventory -- --live --adapter=./classification-adapter.local.mjs baseline
```

The assessment command uses one profile and an RP1 review. A full baseline can use up to 45 new testing calls plus 42 review calls after reuse. Use a single profile for candidate screening. A new observation with changed task, policy, reference or trace requires separate identification and review. Never pool it with these six trials.

## Next validation

Keep separate families out of development selection. Reserve a split shipment with independent payment windows and a carrier handoff that races a customer cancellation for future confirmation. Neither family is part of this baseline. Set evaluation thresholds and get independent judgments before opening those cases. A single pass through deliberately constructed examples does not establish reliability or an optimal configuration.

See the [decision register](implementation-decisions.md) for the provisional architecture decision and remaining evidence gaps.
