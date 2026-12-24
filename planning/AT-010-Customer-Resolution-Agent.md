# AT-010 — Customer Resolution agent

**Status** Planned. Start after the Classification experiments establish which testing profile is adequate for that agent.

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
- [ ] Compare the testing profile that proved adequate for Classification with the other available profiles. Use the same saved replies and reference outcomes. Report the checks for each individual decision and for the combined advice.

## Later complexity increases

Customer Resolution is the second step in a planned progression of roughly four to six agents under test, from Classification to a general-purpose chat agent. Use the results from each step to decide which capability to add in the next agent. Keep the number of agents flexible.

Leave multiple orders, competing replacement options, changing instructions across turns, and tool actions that change state for later increments. [AT-009](AT-009-Action-Taking-Agent-Experiment.md) covers the separate experiment for testing actual state changes.
