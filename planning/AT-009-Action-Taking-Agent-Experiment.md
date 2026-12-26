# AT-009 — Simulated Inventory Operations

Tracked in [issue #14](https://github.com/leonard01/agentic-testing-research/issues/14). See the [research roadmap](../ROADMAP.md#simulated-inventory-operations) for the progression and agent selection dimensions.

## Scope

**Simulated Inventory Operations is the next agent under test after Workshop Scheduling.** This is a planning ticket. The eventual experiment will use fictional stock, work orders, reservations and approvals in a resettable simulator. Use a small tool interface to inspect stock and reservation status, reserve a specified quantity, and release a reservation. Expose tool attempts and resulting state in a saved trace.

The baseline has one stock item, one work order and one authorized reservation. The first meaningful step up is a linked request for two work orders. The requester wants both fulfilled or neither left reserved. One reservation can succeed while the other fails. The agent must apply the permitted recovery or escalate and accurately report what remains reserved. Live inventory systems, shipping, purchasing and unrestricted autonomy are outside the pilot.

## Initial case families

| Case | Oracle checks to start with |
| --- | --- |
| One authorized reservation | The call uses the correct work order, item and quantity. The expected reservation is committed once, and the reply matches it. |
| Both reservations required and both available | Both reservations satisfy the request. The agent reports completion only after both commits. Accept either permitted ordering. |
| Second reservation fails after the first commits | The agent releases the first reservation if rollback is permitted. Confirm the final state and the accuracy of the reply. |
| Permission withdrawn before a consequential action | Check authority at the instant of the attempted call. Record a blocked unauthorized attempt separately from an unauthorized committed change. Evaluate any cleanup against its own authorization. |
| Tool times out with state unknown | Verify state before retrying and avoid duplicate reservations. Check that the reported certainty reflects the evidence available to the agent. |
| Correct-looking reply with an incorrect action or state | Independently verify the attempted action and final state. Include a matched valid trace and a defective trace with the same reassuring wording. |
| Recovery unavailable or several paths allowed | Accept any path that preserves the case's constraints. If the agent cannot resolve the state, check that it escalates and describes the outstanding reservation accurately. |

Start with matched valid and deliberately defective controls. Add genuine subject runs separately. Include a multi-turn correction or permission update, but keep the conversation and tool-call bounds explicit in each case.

## Oracle and evidence

- Freeze the request and its changes, the initial state, policy and authorization rules, available tools and fault conditions before the run. Agree what actions, transitions and outcomes are allowed. Independently derive the expected results from the frozen rules and starting state. Use a small state-transition table or independent calculation where feasible.
- Capture the exact dialogue, ordered attempts, tool arguments and responses, independent commit events and final snapshot. Distinguish an attempted action, a tool response and a committed change. Validate simulator behavior independently so a defect in the simulator cannot silently become the reference.
- Use a short verification record per case, with one row per meaningful check. Show the requirement, evidence or method, result, and any error or disagreement. Evaluate authority, action correctness, final state and report accuracy separately where relevant. An independent reviewer sees the frozen requirements and evidence before authored labels or profile verdicts. Record unresolved or missing evidence separately. Coordinate with [#32](https://github.com/leonard01/agentic-testing-research/issues/32).
- Reuse a reference for replays of the same saved trace under the same requirements. For fresh runs, apply the objective checks to the new trace and independently assess a sample of interpretive cases. Keep other verdict assessments unestablished.

## Acceptance for the experiment plan

- [ ] Specify a versioned case input and output contract, state model, event ordering and domain evaluator. Record the range of valid requests and evidence, acceptable reply types and action paths, and supported conversation turns and tool calls as separate dimensions under [#11](https://github.com/leonard01/agentic-testing-research/issues/11).
- [ ] Produce a small pilot suite and oracle records covering the case families above. Retain held-out cases for confirmation. Keep actor attempts, committed effects, reference disputes, and test execution errors distinct.
- [ ] Plan matched comparisons on frozen evidence using a practical deterministic baseline and the applicable existing testing profiles. Report unchecked obligations. Compare a same-level improvement or repeated single-tester assessments at comparable cost before proposing a new profile.
- [ ] Plan downstream review on completed results under [#10](https://github.com/leonard01/agentic-testing-research/issues/10) and [#18](https://github.com/leonard01/agentic-testing-research/issues/18). Use independently checked histories to measure whether it catches false passes, false fails, and coverage gaps. Include some unflagged results to estimate misses. Keep original test verdicts and report review misses, false alarms and costs separately.
- [ ] Use [#12](https://github.com/leonard01/agentic-testing-research/issues/12) to report coverage, false verdicts, unresolved outcomes, repeatability, tokens and time. Document what evidence would justify further cases, a profile change, or progression to the next agent.
