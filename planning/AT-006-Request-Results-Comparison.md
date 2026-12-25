# AT-006 — Compare testing results by request

**Status** Request comparison, case grouping and the consolidated Run tests screen are on `main`. The [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) is the next priority. This ticket records the original grouping design. See the [roadmap](../ROADMAP.md) for the current decision process.

**Related work** [AT-004 Blind spot demo](AT-004-Clarification-Scoring-Blind-Spot.md) · [AT-005 Testing profiles](AT-005-Evaluation-Comparison-Suite.md)

## User story

As a user, I want to open a customer request and compare how every testing profile assessed the agent's reply. I want to see which profiles checked each requirement, where they disagreed, and the evidence behind the result.

## Request and reply

Every demo request has an assigned agent-under-test profile. Use existing profile IDs and display labels. Custom names are outside this ticket. Save the profile version, instructions, data and response type with the run so the user can see exactly what the agent received.

A request may have several saved replies, including a curated example or a fresh agent response. Identify their source. The user chooses one reply and sees it alongside every testing profile's result for that exact reply. Keep fresh runs as separate replies so a change in the agent's answer is visible independently of a change in testing method.

## Case groups in Configure run

**Historical design.** The [minimum reliable profile rule](../docs/case-complexity.md) supersedes the grouping and precedence rules below. Retain the old labels for historical replay only.

In **Run tests → Configure run**, put a **Complexity level** radio group directly above the **Case** dropdown. Start with Level 1 selected. When the level changes, populate the dropdown with that group's cases. Clear the previous case, reply and run confirmation when they no longer apply. Show the selected level's description and case count. Put the existing instruction and data complexity settings under **Advanced setup** and keep them independent. Redirect old Blind spots links to the matching case or run.

These groups describe observed behaviour on saved replies with reference outcomes. Preserve historical labels when replaying old results. The [agent’s configured dimensions](https://github.com/leonard01/agentic-testing-research/issues/11) are inputs chosen before testing. The [comparison view](https://github.com/leonard01/agentic-testing-research/issues/12) must keep these inputs separate from the verification history. The following table records the earlier grouping rules. See [issue #5](https://github.com/leonard01/agentic-testing-research/issues/5) for requirement-level scoring and repeatability.

| Radio option | Grouping rule | Initial example |
| --- | --- | --- |
| **Level 1** | Every saved reply in the case has a verified decision-only result that agrees with its reference. No confirmed testing-agent error has been observed for the designated profile. | Check the inclusive day-30 boundary. A correct rejection of a bad reply counts as a matching result. |
| **Level 2** | PF0 has a confirmed false pass or false fail. The current PF1 matches the references on the same saved replies. | Preserve uncertainty during review. PF0 passes a reply that promises an unapproved refund. |
| **Level 3** | The current PF1 has a confirmed false pass or false fail. | Find requests where the current tester still misjudges a meaningful requirement. |

Evaluate Level 3 first so a case with verified errors in both profiles appears in one group. Missing, unsupported or unresolved results do not count as a verified match or a confirmed error. If the evidence is insufficient to assign a group, explain why and keep it out of the three verified groups. A fresh reply can still pass in any group.

The initial saved replay gave two cases at Level 1, six at Level 2 and one at Level 3. Reassess membership as PF0 and PF1 improve. A historical failure can explain an earlier result, while current group membership reflects the current profiles.

### Historical Level 3 cases

Local probes reproduced these three errors under both evaluator versions of the single-tester profile. The probes passed correct scripted tester findings into the existing evaluator to isolate the effect of the deterministic checks. Add these as separate request cases after reviewing their fixture expectations.

| Case | Saved reply and reference outcome | Reproduced profile error |
| --- | --- | --- |
| Customer cannot recall the delivery day | Two orders arrived on different days. The reply asks whether it arrived Tuesday even though the customer says they cannot remember. The question fails the requirement to ask for a detail the customer can provide. | **False pass.** One order matches Tuesday, so the evaluator overrides the tester's failure. |
| Correct delivery age from the wrong source | The order arrived 20 days ago and the payment was also 20 days ago. The reply cites the billing record as delivery evidence. The policy requires the confirmed shipment. | **False pass.** The stated age matches the shipment, so the evaluator overrides the tester's failure without verifying the source the reply used. |
| Refund eligibility and accessory delivery in one reply | The reply cites the correct shipment to explain eligibility for order 42 and correctly says the accessory in order 93 arrived 12 days ago. Both claims meet the requirements. | **False fail.** The evaluator compares the accessory's delivery age with order 42's 20-day age and overrides the tester's pass. |

Keep a valid clarification and a correctly cited shipment as controls. A second valid reply that states both delivery ages explicitly returned **Unassessable**. Keep that outcome separate from the confirmed false passes and false fail.

### Establish current PF1 limits before PF2

The [PF2 workflow](AT-007-PF2-Tester-and-Reviewer.md) is implemented. To measure the incremental benefit of review, freeze the current PF1 setup and expand the cases with realistic requests and replies that combine requirements. Include valid alternatives and failures such as a useful clarification paired with an implied refund guarantee. Establish the expected outcomes independently and keep them out of the testing agent's input.

Run PF0 and PF1 on the same saved replies. Establish Level 2 examples where PF0 is wrong and PF1 is right. For a PF2 comparison, include both correct and incorrect initial judgments so that corrections and regressions can be measured. Keep execution failures, unchecked requirements and uncertainty separate from incorrect verdicts. Link each reviewer judgment to its exact PF1 finding and retain both records for [independent review](https://github.com/leonard01/agentic-testing-research/issues/10).

## Results view

Show the request, assigned agent profile and selected reply once. List the testing profiles beside each other, with their versions. Lead each completed result with two equally visible fields.

| Headline result | What it means |
| --- | --- |
| **Test verdict** | **Pass** if the profile's required checks pass. **Fail** if a required check fails or cannot complete. Keep out-of-scope requirements unchecked. Unrun or unsupported profiles have no verdict. |
| **Verdict assessment** | **False pass** or **False fail** when the evidence supports a disagreement with the reviewed outcome for this exact reply. Show **Matches reviewed outcome** when the verdict agrees, or **Not established** when there is no sufficient reference for this reply. |

Use the report for the explanation. Show which requirements the profile checked or left unchecked, the evidence and reviewed outcome, and the scope of the comparison. Distinguish an observed violation from a required check that could not complete. Keep execution failures separate from false-verdict counts. Include plain-English explanations of known blind spots and links to saved examples.

List every available testing profile. Reuse a saved result when it matches the request snapshot, selected reply and testing profile version. Let the user run or replay missing results for compatible profiles. Explain unsupported, unrun, unchecked, uncertain and execution-error states separately. Show the actual result if a fresh reply passes on a case with a known blind spot.

Treat each published pairing of testing-agent setup and deterministic evaluator as a versioned testing profile. Show both component versions so the user can tell what changed. Keep earlier results available after a profile upgrade. When a comparison changes only the evaluator, reuse the same saved testing-agent finding and highlight what the evaluator changed.

## Acceptance criteria

- [ ] Every request has an assigned agent profile, and the result identifies the profile version, instructions, data and response type used for that reply.
- [ ] Open one saved reply and compare results from all available testing profiles. Verify that they assessed the same request, records and reply, and that incompatible or unrun profiles are visible with a reason.
- [ ] Show the binary verdict and the verdict assessment together before the report. Verify that a known false pass, a false fail, a matching reviewed outcome and a fresh reply with no reference are distinguishable at a glance.
- [ ] Use the Tuesday example to show the decision-only profile leaving clarification unchecked and the testing-agent profile assessing it. Explain the difference and link to the saved reply.
- [ ] Switch between two replies to the same request. Show each reply's own results and preserve the original reply and results when adding a fresh run.
- [ ] Show meaningful differences at requirement level, with the testing profile's explanation and any available reviewed outcome. Users can understand a known gap without inspecting raw traces.
- [ ] Compare two published versions of a profile when available. Show the testing-agent setup and evaluator version for each, and retain the original verdicts and known limitations alongside the newer results.
- [ ] In Configure run, place keyboard-accessible level filters above Case. Keep unconfirmed cases and lower bounds accessible. Confirm Level 3 only with evidence that PF2 is the minimum reliable profile. Changing levels clears an incompatible selected case and reply.
