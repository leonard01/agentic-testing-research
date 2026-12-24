# AT-008 — Client demo fixes

**Status** Implemented for review. Independent reference review and repeated live corrections remain open.

## Goal

Give a prospective client a short, verifiable walkthrough of the Classification POC. Use the same saved reply to show where a decision-only check can accept a bad answer and where a testing agent catches the problem.

## Verification

The [AT-008 branch](https://github.com/leonard01/agentic-testing-research/tree/fc09a3e1f7af9347e4b7575c39518a3e760702ae) records the implementation and [pilot evidence](https://github.com/leonard01/agentic-testing-research/blob/fc09a3e1f7af9347e4b7575c39518a3e760702ae/planning/AT-008-Client-Demo-Fixes.md#verification) separately from the current main demo. For T08, PF1 and PF2 both passed a question about Tuesday with an unknown second delivery day. The receipt-number control passed correctly. Three provider calls were rate-limited and left checks unresolved. The pilot supplied a discovery example. Independent reference review and fresh confirmation remain outstanding.

The [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) is the next implementation priority. Use these comparisons as inputs for its first review. Keep the demo’s observed verification groups separate from [the configured case dimensions](https://github.com/leonard01/agentic-testing-research/issues/11).

## Evidence and correctness first

- [ ] Make the **Identify the order** reply about an unrelated purchase the opening example. Show PF0's false pass beside PF1 and PF2's correct Fail, and explain the business consequence of leaving the customer without a way to identify the order.
- [ ] Align the README, Run tests help, and findings with the evidence a client can check. Publish sanitized fixtures and captures for any multi-turn or replacement-slot claim featured in the demo, or scope the public claim to the available evidence. State whether a separate reviewer checked the hand-written reference outcomes without seeing the testing profiles' verdicts.
- [ ] Label every result as a scripted replay, a saved live result, a fresh live run, or a deterministic result, as appropriate. A replay that makes no new provider call must remain clearly identifiable.
- [ ] Reproduce and fix the delivery-age case where a reply says 15 days, the linked shipment says 20, and a wrong tester Pass can survive. Fail the delivery-evidence requirement when the exact assertion is conclusively contradicted by the authoritative linked record. Keep positive fact checks separate from judgments about the overall explanation. Verify both a contradiction and a valid two-order control.
- [ ] Allow repeat live PF1 runs on the same saved reply. Retain each result, its tester-call identity, and its evidence. Allow PF2 to review a chosen PF1 finding. Treat timeouts and unresolved checks separately from false verdicts.

## Client walkthrough

- [ ] Lead Request results with PF0, PF1 and PF2. Move earlier versions and exploratory configurations behind a disclosure control, with saved links still working. Keep the same case shortlist across profiles, with profile-specific failure labels.
- [ ] Provide a one-page report for the selected reply. Show the test verdict, its agreement with the reference, failed and unchecked requirements, evidence source, elapsed time and token usage. Show unavailable measures as unavailable.
- [ ] Add a short explanation of how the workflow would apply to a client's agent. Cover agreeing requirements and references, choosing practical checks, running them on a release candidate, and reviewing uncertain or suspect results.
- [ ] Rehearse the demo from a clean checkout without credentials using the bundled evidence. With a configured adapter, run the repeat workflow live and confirm that each report is retained. Record which parts were exercised offline and live.

## Completion

The opening example works offline and every headline claim has visible supporting evidence. The repeat workflow and the delivery-age correction have tests and a live check. The current Level 3 demonstration rule still requires repeatable PF1 errors corrected by PF2. The research record can retain other outcomes, including replies both profiles score incorrectly.
