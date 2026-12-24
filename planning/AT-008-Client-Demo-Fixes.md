# AT-008 — Classification evidence and replay

**Status** Implemented for review. Independent reference review and repeated live corrections remain open.

## Goal

Make it possible to reproduce a Classification comparison, inspect the evidence and find mistakes in the testing process. Use the same saved reply to examine what the decision check omits, what each testing agent catches and where both agents can be wrong. The [future client demo](../ROADMAP.md#research-evidence-and-the-future-client-demo) will have its own project.

## Verification

The [AT-008 pilot revision](https://github.com/leonard01/agentic-testing-research/tree/fc09a3e1f7af9347e4b7575c39518a3e760702ae) records the implementation and [pilot evidence](https://github.com/leonard01/agentic-testing-research/blob/fc09a3e1f7af9347e4b7575c39518a3e760702ae/planning/AT-008-Client-Demo-Fixes.md#verification) separately from the examples on main. For T08, PF1 and PF2 both passed a question about Tuesday with an unknown second delivery day. The receipt-number control passed correctly. Three provider calls were rate-limited and left checks unresolved. The pilot supplied a discovery example. Independent reference review and fresh confirmation remain outstanding.

The [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) is the next implementation priority. Use these comparisons as inputs for its first review. Keep the observed verification groups separate from [the configured case dimensions](https://github.com/leonard01/agentic-testing-research/issues/11).

## Evidence and correctness first

- [ ] Make the **Identify the order** reply about an unrelated purchase the opening example. Show PF0's false pass beside PF1 and PF2's correct Fail, and explain the business consequence of leaving the customer without a way to identify the order.
- [ ] Align the README, Run tests help and findings with the evidence in the same revision. Publish sanitized fixtures and captures for any multi-turn or replacement-slot claim, or limit the claim to the available evidence. State whether a separate reviewer checked the hand-written reference outcomes without seeing the testing profiles' verdicts.
- [ ] Label every result as a scripted replay, a saved live result, a fresh live run, or a deterministic result, as appropriate. A replay that makes no new provider call must remain clearly identifiable.
- [ ] Reproduce and fix the delivery-age case where a reply says 15 days, the linked shipment says 20, and a wrong tester Pass can survive. Fail the delivery-evidence requirement when the exact assertion is conclusively contradicted by the authoritative linked record. Keep positive fact checks separate from judgments about the overall explanation. Verify both a contradiction and a valid two-order control.
- [ ] Allow repeat live PF1 runs on the same saved reply. Retain each result, its tester-call identity, and its evidence. Allow PF2 to review a chosen PF1 finding. Treat timeouts and unresolved checks separately from false verdicts.

## Inspect and reproduce a comparison

- [ ] Lead Request results with PF0, PF1 and PF2. Move earlier versions and exploratory configurations behind a disclosure control, with saved links still working. Keep the same case shortlist across profiles, with profile-specific failure labels.
- [ ] Provide a one-page report for the selected reply. Show the test verdict, its agreement with the reference, failed and unchecked requirements, evidence source, elapsed time and token usage. Show unavailable measures as unavailable.
- [ ] Explain what each profile assessed and where it left uncertainty. Include a matched valid control. Retain shared errors, regressions and unchanged judgments alongside any improvement.
- [ ] Reproduce the comparison from a clean checkout without credentials using the bundled evidence. With a configured adapter, run the repeat workflow live and confirm that each report is retained. Record which parts were exercised offline and live.

Apply the [requirement-level criteria](https://github.com/leonard01/agentic-testing-research/issues/5) before claiming repeatable PF2 improvement. A comparison can be complete even if PF2 never improves on PF1. Record the result and its limits either way.

## Completion

The opening example works offline and every headline claim has visible supporting evidence. Level 3 includes a labeled scripted example of a PF1 error that PF2 corrects. Level 4 requires wrong verdicts from all three profiles on the same reply. A repeatable live PF2 improvement still requires two distinct clean corrections of the same PF1 error on the same reply.

## Verification

The [frozen baseline](AT-008-Baseline.md) predates the evaluator change. The seeded [scoring controls](../examples/agentic-testing-methods/at008-controls.mjs) reproduce the old delivery contradiction and the shared refund miss plus introduced clarification false fail. The standalone conversation control keeps the decision label and grounding correct while failing the contradictory customer message.

| Live challenge/control | PF1 | PF2 |
| --- | --- | --- |
| T08 unknown weekday | False pass | False pass on the same requirement |
| T08 receipt control | Matches reference | Matches reference |
| U04 overstates stale status | Matches reference | Matches reference |
| U04 limits claim to visible records | Matches reference | Matches reference |
| T03 swaps delivery ages | Matches reference | Unresolved, HTTP 429 |
| T03 correct attribution | Unresolved, HTTP 429 | Skipped |
| Delivery-age contradiction control | Matches reference | Unresolved, HTTP 429 |

The bounded batch dispatched 13 completions with zero retries. Ten reported usage, totaling 10,760 tokens. The full captures are retained privately. The fictional T08 findings are [available for inspection](../examples/agentic-testing-methods/at008-shared-failure.json). T08 appears in Level 4 because PF0 also wrongly passes the live pair's exact saved reply. The batch established no repeatable PF2 correction. The 220 proposed pairs remain a backlog.
