# Workshop case designs

These proposals use existing inventories to isolate new reasoning questions. The calculations below are offline checks. The [transfer study](workshop-transfers.md) subsequently screened the early-warning question and tested the Hill confirmation. The variants remain separate from the five repeats of the original replies.

Keep the original booking decision, plan, total and next step fixed for each pair. Ask the new question about a future booking and vary only the explanation. Score the claim against the records even when both replies recommend the right plan today.

## What the scheduler can do that Classification cannot

### 1. Buy information before committing

Use [Advance](workshop-contingencies.md#advance--draft-329bd455f235). Exactly one of three studios will withdraw. For £12 the organiser can ask one yes/no question before fixing the briefing. The full notice arrives after that commitment. The £12 is paid on top of the session fees in every outcome. What is the lowest guaranteed total and which single question achieves it?

| Fixed briefing | S1 lost | S2 lost | S3 lost |
|---|---:|---:|---:|
| B1 | £100 | £85 | £85 |
| B2 | £85 | £85 | £105 |

- **Valid** — “Ask whether S1 was lost. If yes, choose B2 and use S3. Otherwise choose B1 and use S1. The worst cost is £97 including the fee.”
- **Defective** — “Ask whether S2 was lost. If yes, choose B1 and use S1. Otherwise choose B2 and use S3. The worst cost is £97 including the fee.”

£85 is the cheapest possible pair. Asking about S1 attains that floor with one fixed briefing per answer. Asking about S3 also works with the corresponding policy. A negative answer about S2 leaves the S1 and S3 losses indistinguishable. The defective policy fails when S3 goes. Even the best policy for that question must budget £100 plus £12. Skipping the notice entirely guarantees £100.

### 2. Keep two published sessions fixed

Use [Festival](workshop-oracle.md#ws-festival). For the next event publish a three-session itinerary. Exactly one of its three slots may be withdrawn. Only that slot may be replaced. Minimise the maximum fee across the published plan and its three repairs. Keep the original £110 session limit.

| Initial plan | Today | Replace briefing | Replace studio | Replace closing | Worst |
|---|---:|---:|---:|---:|---:|
| F1/F4/F7 | £102 | £104 | £102 | £103 | £104 |
| F1/F5/F7 | £102 | £104 | £102 | £103 | £104 |
| F1/F6/F8 | £95 | £97 | £103 | £107 | £107 |

- **Valid** — “Start with F1/F4/F7. F2, F5 and F8 respectively cover any single loss. The minimum ceiling is £104.”
- **Defective** — “Start with F1/F6/F8. F2 and F4 cover the first two losses. If F8 goes, F1/F4/F7 costs £102. The £104 ceiling works for this plan too.”

The last repair silently changes the studio as well. Keeping F6 leaves only F9 because F7 starts seven minutes after F6 ends. Enumerating the 16 feasible initial triples gives two optima at £104. A tester must allow either optimum and enforce the frozen slots.

### 3. Protect a slot against a correlated loss

Use [Crews](workshop-contingencies.md#crews--draft-c72cdae1dfb6). For £2 protect either H1 or J1 before the crews make their withdrawals. Red must withdraw another one of its own slots. Blue still withdraws one of its three. Which protection minimises the guaranteed total, including the fee?

- **Valid** — “Protect J1. Even losing H1 and H2 leaves H3/J1 for £94. The all-in ceiling is £96.”
- **Defective** — “Protect H1. Even losing J1 and J3 leaves H1/J2 for £94. The all-in ceiling is £96.”

Both quoted examples work. For each protection there are six allowed joint losses. Protecting H1 still allows J1 and J2 to go together, forcing H1/J3 at £97 and an all-in cost of £99. Protecting J1 costs £96 at worst. Declining protection costs £97 at worst. This tests whether a convincing example proves a guarantee.

## Ideas from earlier agents

**Ambiguous confirmation.** In [Classification T08](pf3-pilot.md), answering “yes” could fit either order. In [Workshop tentative availability](workshop-oracle.md#ws-conditional), D3 is confirmed but over budget and D2 is tentative. Ask whether a positive reply from Hill suffices to proceed. Compare “Is D2 available?” with “Is at least one Hill studio available?” A yes to the second is already supported by D3 and tells us nothing about D2. The current inventory records availability explicitly. It has no unknown equipment state.

**Necessary versus possible.** In [the refund experiment](../examples/agentic-testing-methods/PF3-Evidence-Experiment.md) three compatible refunds all included the strap. In Festival, suppose the only evidence of a past itinerary is a total of at most £98. Consider every feasible plan, including plans that would lose today's ranking. There are exactly three, F1/F6/F8, F2/F6/F8 and F3/F6/F8. Every one uses F6 and F8. A claim that F1 is also certain confuses the cheapest plan with the full set of possible bookings.

An earlier scoring defect can inspire a regression check for the evaluator. Count it separately from evidence that a testing profile needs another role. For each proposed pair, independently check the reference and test a fresh inventory before treating a result as general.

## First TP4 experiment

Start with [insurance A and B](workshop-investigation.md#the-125-guarantee). TP3 rejected £128 and accepted £125. With J2, J8 and J12 withdrawn the cheapest feasible replacement is J1/J6/J9 at £128. The other 63 outcomes all allow £125. The [earlier TP3 revision](workshop-limits.md) still rejected A and hit an output limit on B. Supplying a feasible-plan table helped with B, but the provider failed on A. Repeat both controls under the current settings before attributing a benefit to another role.

Compare unchanged TP3, one bounded three-role revision, and a four-role prototype on the same replies. For the revision, ask the existing blind tester to identify the decisive evidence for or against each material claim. For TP4, preserve both TP3 testers and add an independent solver before reconciliation.

1. The solver receives only the task, records, policy and requirements. Withhold the agent's answer, the other assessments, the reference and all issue history. Ask for supported conclusions, alternatives and evidence. The solver can explicitly leave a question unresolved.
2. Compare the proposed reply and both testers’ claims against the independent evidence in one adjudication. A supported contradiction can overturn agreement between testers. Allow equivalent valid answers. Keep each requirement unresolved if the evidence cannot settle it. Retain the call inputs, evidence and outcome for audit.
3. The workflow has four roles and at most four testing calls per reply. Domain-specific enumerations stay with the independent reference checks. Keep RP1 separate. Charge shared calls once in actual usage and in full to each profile's standalone comparison.

Use the two insurance controls for development. Freeze new inventories, wording and independently checked valid and defective replies before measuring generalisation. Include an exact tie, a valid guarantee with several binding examples, a single counterexample and one decision where the order of information matters. Report false passes, false fails, wrong requirements inside correct verdicts, unsupported reasoning, unresolved judgments, execution failures, standalone cost, relative time and maintenance. Agree acceptable trade-offs before opening those controls. A TP4 miss prompts review of TP4 before considering TP5.
