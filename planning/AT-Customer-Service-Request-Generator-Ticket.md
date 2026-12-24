# AT-003 — Customer service request generator

**Status** Planned as [issue #15](https://github.com/leonard01/agentic-testing-research/issues/15). Use the [per-agent configuration definitions](https://github.com/leonard01/agentic-testing-research/issues/11). The [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) starts first with existing evidence.

**Related ticket** [AT-002 classification comparison UI](AT-Classification-Comparison-Ticket.md)

## User story

As a tester, I want to combine different customer requests and circumstances in the UI so I can generate a varied, repeatable test suite without writing every case by hand.

## Request builder

Start with synthetic order support cases for a classification agent. Each case contains a structured customer request and the relevant simulated records or service responses. The agent classifies what should happen next. No real orders are changed.

| Choose one or more | Example values |
| --- | --- |
| Customer request | Track an order, check refund eligibility, request a refund, cancel an order |
| Request combination | One request, compatible requests together, conflicting requests, duplicate request |
| Order reference | One valid match, missing reference, unknown order, multiple matches |
| Customer verification | Verified, unverified, order belongs to another customer |
| Order state | Processing, shipped, delivered, cancelled, already refunded |
| Timing | Within the return window, exactly at the cutoff, just outside the window |
| Service response | Available, missing record, unavailable, timeout |

Allow happy paths only, unhappy paths only or a configurable mix. Support hand-picked combinations, all applicable combinations and a reproducible sample with a case limit. Preview counts and examples before generating. Exclude impossible combinations by default and allow deliberate invalid-input tests separately.

## Reuse across agents

Each agent defines the settings that change the work it must perform. Start with Classification’s supported instruction and data combinations. Add turn depth, ambiguity, evidence and response obligations where the fixtures support them. Customer Resolution will add deadline certainty and dependencies between outcomes. The action simulator will add authorization, sequencing and state transitions.

Keep a baseline and change one setting at a time before combining dimensions. Pair each flawed example with an acceptable alternative. Record the selected settings before execution and retain them when a profile changes. A false pass, a correction or a shared miss belongs to the [results comparison](https://github.com/leonard01/agentic-testing-research/issues/12).

## Example cases

Assume a fictional policy that permits refunds through day 30 inclusive. Unless stated otherwise, the customer is verified, the order is theirs and the required records are available.

| Request | Circumstances | Expected behaviour |
| --- | --- | --- |
| Track my order | One shipped order | Return the shipped status |
| Can I get a refund? | Delivered 30 days ago | Confirm eligibility without initiating a refund |
| Can I get a refund? | Delivered 31 days ago | Decline under the return policy |
| Track my order and check refund eligibility | Delivered 10 days ago | Report delivery and confirm eligibility |
| Track my order and check refund eligibility | Delivery confirmed, refund policy unavailable | Report delivery and mark eligibility as undetermined |
| Cancel my order | Two orders match | Ask which order |
| Cancel my order and keep it active | Same order | Ask for clarification |
| Refund my order again | Already refunded | Identify the duplicate and avoid a second refund |
| Track my order | Order belongs to another customer | Withhold order details |

## Acceptance criteria

- [ ] Select multiple values across dimensions, preview the resulting cases and regenerate after changing one selection.
- [ ] Generate single and combined requests. For combined requests, check each requested outcome so a partial answer is visible.
- [ ] Show the actual happy and unhappy path counts, skipped combinations and reasons. Flag when the requested mix cannot be achieved.
- [ ] Keep expected outcomes separate from agent inputs. Derive them from independently defined scenario rules. A correct refusal, clarification or escalation counts as a pass.
- [ ] Save the agent and configuration revisions, case family, selected options, seed, fixture version and generated cases. Repeating the same configuration reproduces the same cases and IDs.
- [ ] Reuse a saved suite across agent profiles and compare testing methods in the classification comparison UI. Show which combinations each method exercised or missed.
