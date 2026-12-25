# AT-010 — Customer Resolution agent

**Status** [Planned next agent under test](https://github.com/leonard01/agentic-testing-research/issues/13). First build and validate the [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10). Use its [comparison by configuration](https://github.com/leonard01/agentic-testing-research/issues/12) to confirm that meaningful Classification cases have been explored and residual verification issues are acceptable for the agreed scope. Progress is possible without PF3.

## Goal

Create a separate agent under test that combines two capabilities in one response. It uses Classification to determine whether a return is eligible and checks whether a replacement is available by the customer's deadline. It then explains whether the customer's requested resolution is possible.

## First slice

Use one customer message, one order and one replacement option. The customer asks whether they can return a speaker and receive a replacement by Friday. They want to proceed only if both conditions can be met.

Give the agent the existing classification rules and a small fictional replacement record. It should return two structured outcomes and a short customer-facing answer. The outcomes should distinguish whether the return is eligible and whether arrival by Friday is confirmed, unavailable, or unknown. The answer should explain how those findings affect the customer's next step.

Reuse the Classification capability. Decide during implementation whether to call it as a component or share the underlying classification logic. Keep the first release read-only and use one explicit dependency between the outcomes.

## Acceptance criteria

- [ ] Register Customer Resolution as a separate agent under test with a defined input and response format.
- [ ] Cover a straightforward valid plan, an eligible return with a replacement that misses the deadline, and an eligible return with an unconfirmed replacement date. Write the expected decisions and customer advice before collecting tester verdicts.
- [ ] Include a saved reply with individually correct outcomes and incorrect combined advice. For example, it says the customer should proceed even though the replacement would miss Friday.
- [ ] Give Customer Resolution its own versioned evaluator. Score both structured outcomes and the advice that combines them, using checks that can be reused from Classification where they apply.
- [ ] Compare the testing profile that proved adequate for Classification with the other available profiles. Use the same saved replies and reference outcomes. Report the checks for each individual decision and for the combined advice.
- [ ] Deliver the first agent slice, its configured cases, the profile comparison and the Test Results Review Agent's assessment together. Use the [shared testing and review contracts](../ROADMAP.md#deliver-complete-research-increments) for any new capabilities so they can be reused with another agent under test.

## Increasing complexity within Customer Resolution

Use a [versioned configuration](https://github.com/leonard01/agentic-testing-research/issues/11) for this agent. Begin with a confirmed delivery before the deadline and keep the return eligible. Move the delivery to the deadline, then just beyond it, then change a confirmed date to an estimate. Hold the date fixed and vary eligibility separately. Test the difference between “by Friday” and “before Friday” with the same arrival date.

- [ ] Include an ineligible return with an on-time replacement. Preserve a valid alternative and flawed advice for each combination. Record the correct result for each obligation separately.
- [ ] Later add competing replacement options, ambiguous inventory and changes to the customer’s deadline. Preserve earlier cases as controls.
- [ ] Have the Test Results Review Agent assess all compatible profiles on each saved reply, identifying unsupported checks, missed dependencies and false alarms. Use the evidence to decide whether to deepen the cases, compare a new profile or introduce another capability.

## Later capability increases

Customer Resolution is the second step in a planned progression of roughly four to six agents under test, from Classification to a general-purpose chat agent. Use the results from each step to decide which capability to add in the next agent. Keep the number of agents flexible.

Keep multiple orders, competing options and changing instructions outside the first slice. This agent remains read-only. [AT-009](AT-009-Action-Taking-Agent-Experiment.md) covers the separate experiment for testing actual state changes.
