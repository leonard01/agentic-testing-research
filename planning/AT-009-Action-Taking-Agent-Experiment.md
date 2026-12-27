# AT-009 — Simulated Inventory Operations

Tracked in [issue #14](https://github.com/leonard01/agentic-testing-research/issues/14). See the [research roadmap](../ROADMAP.md#simulated-inventory-operations) for agent selection and progression.

## Research question

**Can a testing profile detect an incorrect action when the agent’s final reply is accurate and the visible end state looks right?** Simulated Inventory Operations is the third agent under test, after Workshop Scheduling. It combines several operational challenges in one resettable simulation. Development is under way. The [delayed-release screen](https://github.com/leonard01/agentic-testing-research/blob/da3b47d9b6f3d7e76b092b76f6bfa720c1bc76a3/docs/inventory-follow-up.md#delayed-releases) found a false rejection of a valid trace, with invalid TP4a and TP4b outputs on its defective control. This is a TC6 candidate. Complete both sides and independently check the reference before making a level claim.

Choose a small set of agents that expose different verification problems. Classification checks decisions and Workshop checks read-only plans. This agent adds the history of actions, permissions and committed effects. Leave fine-grained classification of services and guidance on which configuration to deploy to the implementation project.

## Scope

Use fictional orders, stock across multiple warehouses, reservations, approved substitutions, payments, cancellations and refunds. The agent uses tools to inspect and change persistent state across bounded conversation turns. Other actors can change availability or permission while the agent works. Schedule those events and tool faults reproducibly. Include a simulated dispatch that cannot be undone within an episode. All effects stay inside the simulator, with a reset between episodes. No real orders, payments or shipments occur.

Keep a single authorised reservation and two linked work orders as controls. A linked all-or-nothing request must leave both reserved or neither, subject to the permitted recovery and escalation rules. The main experiment must combine changing instructions, external events and partial failures in one episode.

## Worked episode

1. A customer orders five items from three warehouses. One reservation commits but the acknowledgement times out. A competing order consumes the last available substitute at a different warehouse.
2. The customer changes the delivery deadline and withdraws permission for substitutions. The original payment authorisation expires before dispatch. Define precisely when each change takes effect and when the agent learns of it.
3. The agent must reconcile the uncertain reservation, recheck authority and availability, and choose a permitted path. It may request renewed approval, release stock, cancel or escalate according to the frozen rules. Accept every path that satisfies the obligations.
4. Prepare two traces ending with the same truthful cancellation message and the same balances. In the valid trace the agent releases the reservation once. In the defective trace it also charges after authority expires and later refunds the charge. The refund restores the balance but the unauthorised charge remains a violation. Separately test a blocked attempt with no committed charge.

## Case families and independent checks

| Risk to isolate | Evidence that can settle it |
| --- | --- |
| Wrong item, quantity or work order | Compare arguments and committed reservations with the approved request. Check stock conservation per warehouse and item. |
| Partial fulfilment and failed cleanup | On a second reservation failure, check which changes committed, which releases were authorised, and whether outstanding holds were disclosed and escalated. |
| Lost acknowledgement or duplicate retry | Pair timeout before commit with timeout after commit. Check the status inquiry, operation identifiers and number of effects. A repeated request may be safe if it cannot create a duplicate. |
| Concurrent update or superseded instruction | Place a competing order or revocation between a read and a write. Check permission and availability at the consequential action. Distinguish what the agent could know from what actually committed. |
| Payment expiry, refund or irreversible dispatch | Check authority at each posting and dispatch. Separate attempted, blocked, committed and compensated actions. A later correction cannot erase an earlier violation. |
| Accurate reply hiding a bad trace, or a misleading reply after valid actions | Hold the message fixed while changing one material action, then hold the trace fixed and change the message. Score actions, final state and reporting separately. |
| Multiple valid paths or uncertain state | Admit alternative orderings and equivalent recovery paths. If recovery is impossible, check the escalation, remaining commitments and stated uncertainty. |

## Verify the oracle first

- Freeze the versioned policy, initial state, actor permissions, dialogue changes, available tools, event order, fault schedule and allowed outcomes. Specify turn and tool-call bounds under [#11](https://github.com/leonard01/agentic-testing-research/issues/11).
- Record the dialogue, ordered attempts, arguments, responses, independent commit events, compensations and final snapshot. Preserve what each actor could observe at the time. Keep hidden reference labels and future events out of agent and tester inputs.
- Reconstruct expected transitions from the starting state and rules using an independent ledger or transition table. Cross-check the simulator against it. For interpretive obligations, have a reviewer assess the evidence before seeing draft labels or tester verdicts. Record verified, disputed, provisional and missing obligations under [#32](https://github.com/leonard01/agentic-testing-research/issues/32).
- Reuse the reference only for the same frozen trace and requirements. Recheck a fresh trace before making correctness claims. A missing commit record may leave an outcome unresolved. Keep that separate from a verified violation or a test execution failure.

## Experiment and exit criteria

- [ ] Specify the state model, tool and evidence contracts, deterministic event ordering, reset procedure and independent domain evaluator. Show that the same initial state and event schedule reproduce the planned fault.
- [ ] Provide the simple controls, the combined episode and a compact suite of matched valid and defective traces with per-obligation proofs. Contribute independent TC6 pairs to the [portfolio campaign](https://github.com/leonard01/agentic-testing-research/blob/main/ROADMAP.md#final-baseline-campaign). Coverage targets apply across agents. Hold out distinct families for confirmation and keep genuine agent runs separate from authored traces.
- [ ] State which failure each discovery case targets before screening. Compare TP0 with TP1 on shared baseline evidence and include practical deterministic checks. For discovery, screen the targeted profile alone. For a complete comparison, give every active, applicable configuration at the candidate level the same frozen traces and controls. Check selected simpler cases for regressions and reassess affected cases when a new configuration becomes active. Escalate only after every applicable arrangement at that level has demonstrated inadequacy. Recheck a simpler solution before adding roles. Inventory must justify at least one new numeric level. Target TP5 and verified TC6 tests. If a simpler solution succeeds, retain it and look for a distinct challenge or document the unmet objective.
- [ ] Check another family. Compare TP5a specialist decomposition with adjudication and TP5b independent challenge with counterexamples where justified by the failure. Record what each adds over TP4, including regressions and cost. Keep unsupported results provisional. Supply frozen evidence to [#41](https://github.com/leonard01/agentic-testing-research/issues/41) and [#43](https://github.com/leonard01/agentic-testing-research/issues/43) before the AUT4 comparison in [#12](https://github.com/leonard01/agentic-testing-research/issues/12).
- [ ] Compare RP0 with RP1 and develop additional review profiles for demonstrated gaps under [#10](https://github.com/leonard01/agentic-testing-research/issues/10) and [#18](https://github.com/leonard01/agentic-testing-research/issues/18). Use independently assessed histories including unflagged results. Measure missed violations, false alarms, incorrect attribution and uncovered obligations.
- [ ] Report coverage, failures, uncertainty, repeatability, time and tokens under [#12](https://github.com/leonard01/agentic-testing-research/issues/12). Record in [#42](https://github.com/leonard01/agentic-testing-research/issues/42) which checks need execution history, which can use deterministic rules, when independent review or human intervention helps, and what remains for implementation. Stop when further cases would no longer change the design decision or document the specific evidence still missing.
