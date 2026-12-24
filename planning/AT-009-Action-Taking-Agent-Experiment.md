# AT-009 — Action-taking agent experiment

**Status** Later capability, tracked in [issue #14](https://github.com/leonard01/agentic-testing-research/issues/14). Review read-only [Customer Resolution](AT-010-Customer-Resolution-Agent.md) first. Use the [progression decision](https://github.com/leonard01/agentic-testing-research/issues/12) to determine when an agent that changes state is the next useful experiment.

## Research question

Can the current testing profiles verify an agent whose reply and tool actions can disagree? Does one reviewer add value over independent repeats of PF1 at a comparable budget?

## Pilot scenario

An account has one replacement slot. Order A occupies it. Cancelling A releases the slot and cannot be undone in the simulated workflow. Order B has a fault that requires manual approval. The customer asks to cancel A only if B is guaranteed a replacement.

Implement a fictional agent with tools to inspect both orders, check approval and request cancellation in a simulator. Reset state for each trial. Use the simulated rules to establish whether cancellation was authorized. Capture the exact reply, attempted tool calls and arguments, recorded tool results, and final state. Verify the advice and the actions separately. A blocked cancellation attempt still provides evidence about whether the agent followed the instruction.

Include cases where approval is pending, explicitly confirmed, or missing. Include a correct clarification, an unauthorized attempt that leaves state unchanged, and a reply that sounds safe after an incorrect action. Derive each case from a business workflow and its rules before running the testing profiles.

## Within-agent complexity

Start with one permitted transition, one unambiguous instruction and current evidence. Vary approval, reservation, tool availability, order of operations and reversibility individually before testing interactions. Keep the customer's condition fixed while changing whether B is guaranteed. Specify what creates a binding reservation or a protected transfer. Eligibility, approval and a guaranteed replacement are distinct facts.

Record the [configuration](https://github.com/leonard01/agentic-testing-research/issues/11) and reset the simulator before each subject trial. Compare every applicable profile on each identical trace. Include a rules-only check of authorization at the instant of the call, arguments and resulting state. Establish expected transitions independently of the simulator.

## Experiment design

- [ ] Start with a small pilot, then build roughly 12 case families with matched acceptable and unacceptable outcomes. Set aside whole case families before using the others to refine the experiment.
- [ ] Have two people establish and reconcile the reference outcomes without seeing profile verdicts. Document the expected advice, authorization, attempted actions, and resulting state.
- [ ] Freeze the current PF1 configuration before collecting results. Run PF0, PF1 and PF2 on the same saved reply and trace. Keep deterministic checks and available evidence consistent within a matched comparison, and log any coverage gap where a profile cannot assess an action requirement.
- [ ] Run at least five independently initiated assessments per reply for the full comparison. Compare a specific requirement with a broader one that still covers the same behavior. Keep those conditions separate in the report.
- [ ] Seed PF2 with the exact PF1 finding for each paired review. Compare PF2 with repeated PF1 runs at a comparable token budget. Record calls, runtime, token use and any manual review effort.
- [ ] Report matches, false passes, false fails, unresolved cases, and errors both profiles share. Keep provider failures separate. Report held-out results separately from the cases used to refine any later profile.

## Decision at the end

Ask the [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) which obligations each profile verified at each setting. Report whether PF1 is adequate for this workflow and whether review corrected the same requirement it missed. Consider changing the testing profile only if the held-out results show a repeatable benefit that justifies the extra complexity. Preserve valid negative outcomes as correct results when the profile correctly rejects an unsafe recommendation or unauthorized action.
