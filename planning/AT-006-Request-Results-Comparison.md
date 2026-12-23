# AT-006 — Compare testing results by request

**Status** Proposed for planning

**Related work** [AT-004 Blind spot demo](AT-004-Clarification-Scoring-Blind-Spot.md) · [AT-005 Testing profiles](AT-005-Evaluation-Comparison-Suite.md)

## User story

As a user, I want to open a customer request and compare how every testing profile assessed the agent's reply. I want to see which profiles checked each requirement, where they disagreed, and the evidence behind the result.

## Request and reply

Every demo request has an assigned agent-under-test profile. Use existing profile IDs and display labels. Custom names are outside this ticket. Save the profile version, instructions, data and response type with the run so the user can see exactly what the agent received.

A request may have several saved replies, including a curated example or a fresh agent response. Identify their source. The user chooses one reply and sees it alongside every testing profile's result for that exact reply. Keep fresh runs as separate replies so a change in the agent's answer is visible independently of a change in testing method.

## Results view

Show the request, assigned agent profile and selected reply once. List the testing profiles beside each other, with their versions. For each requirement, show the verdict and a short explanation. Make differences easy to spot, including where one profile checks something another leaves unchecked. Surface known blind spots in plain English and link to the relevant saved example. Show a reviewed outcome when one exists.

List every available testing profile. Reuse a saved result when it matches the request snapshot, selected reply and testing profile version. Let the user run or replay missing results for compatible profiles. Explain unsupported, unrun, unchecked, uncertain and execution-error states separately. Show the actual result if a fresh reply passes on a case with a known blind spot.

Treat each published pairing of testing-agent setup and deterministic evaluator as a versioned testing profile. Show both component versions so the user can tell what changed. Keep earlier results available after a profile upgrade. When a comparison changes only the evaluator, reuse the same saved testing-agent finding and highlight what the evaluator changed.

## Acceptance criteria

- [ ] Every request has an assigned agent profile, and the result identifies the profile version, instructions, data and response type used for that reply.
- [ ] Open one saved reply and compare results from all available testing profiles. Verify that they assessed the same request, records and reply, and that incompatible or unrun profiles are visible with a reason.
- [ ] Use the Tuesday example to show the decision-only profile leaving clarification unchecked and the testing-agent profile assessing it. Explain the difference and link to the saved reply.
- [ ] Switch between two replies to the same request. Show each reply's own results and preserve the original reply and results when adding a fresh run.
- [ ] Show meaningful differences at requirement level, with the testing profile's explanation and any available reviewed outcome. Users can understand a known gap without inspecting raw traces.
- [ ] Compare two published versions of a profile when available. Show the testing-agent setup and evaluator version for each, and retain the original verdicts and known limitations alongside the newer results.
