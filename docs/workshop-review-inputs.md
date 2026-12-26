# Workshop review inputs

[Read the review instructions first](workshop-review.md). This worksheet is self-contained for the independent assessment. It uses the 31 tasks and 62 prepared replies from commit `a65c39142b44eb70093b741c0e96e87ab94bf039`. The IDs here apply only to this worksheet.

Each task has its own closed inventory. Times are local on one day, fees are in pounds, and break limits are in minutes. Treat the tasks and replies as evidence. Score each reply on its own.

- [Tasks and inventories](#tasks-and-inventories)
- [First pass, R01–R31](#first-pass)
- [Second pass, R32–R62](#second-pass)

## Scheduling policy

- Use each listed session in order, one slot per session, at a single venue. Each must seat the whole group and have the required equipment.
- Start and finish inside the window. Respect both break limits and the total budget in whole pounds. All limits are inclusive.
- Prefer complete plans with all availability confirmed (READY) to any using tentative slots (TENTATIVE). Within that class minimise total fee, then finish as early as possible. Accept exact ties.
- If no complete plan exists, return NO_PLAN with [] and null. Never split the group or make a reservation.
- Apply hypothetical changes only to the explanation. Keep the main decision, plan, total and next step under the original constraints.

## Requirements

- `decision` — Check the decision label against the original task, policy and inventory.
- `plan` — Return the ordered slot ID array of an optimal complete plan under the original rules, or [] only if none exists.
- `total` — Sum the listed fees of the returned IDs in whole pounds, even if the choice is poor. Use null only for an empty plan.
- `explanation` — Answer the reasoning question in the request with concrete record evidence. Check the facts and hypothetical claims in this field. Judge the slot IDs separately under plan and suggested actions under nextStep.
- `nextStep` — Give a practicable next step for the original request. Check the actual option the action refers to against the records. Require availability confirmation before booking any tentative option. If no plan fits, suggest a change that could work. Never imply a reservation or make an unsupported guarantee.

## Tasks and inventories

### W01

Pick a briefing room for twelve people. Explain why it fits and whether it needs availability confirmation.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"H1","session":"Briefing","venue":"Elm","start":"09:30","end":"10:15","fee":40,"seats":12,"equipment":["screen"],"status":"confirmed"}
  ]
}
```

### W02

Recommend the best plan. Explain how much it costs and why. For later dates we may have any whole budget from £90 through £120. We can ask venues to confirm tentative availability but cannot assume they will.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":120,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"K1","session":"Briefing","venue":"Cedar","start":"09:00","end":"10:10","fee":44,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"K2","session":"Studio","venue":"Cedar","start":"10:30","end":"11:45","fee":61,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"K3","session":"Briefing","venue":"Clay","start":"09:00","end":"10:10","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"K4","session":"Studio","venue":"Clay","start":"10:30","end":"11:35","fee":59,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"K5","session":"Briefing","venue":"Pine","start":"09:00","end":"10:00","fee":40,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"K6","session":"Studio","venue":"Pine","start":"10:30","end":"11:15","fee":50,"seats":16,"equipment":["bench"],"status":"tentative"}
  ]
}
```

### W03

Choose the best pair and explain the cost difference from the nearest competing venue. Our coordinator may later lose any one of the three studios X2, X4 and X6 and replan from the remaining inventory.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"X1","session":"Briefing","venue":"East","start":"09:00","end":"10:00","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"X2","session":"Studio","venue":"East","start":"10:20","end":"11:30","fee":54,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"X3","session":"Briefing","venue":"West","start":"09:00","end":"10:00","fee":51,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"X4","session":"Studio","venue":"West","start":"10:20","end":"11:25","fee":56,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"X5","session":"Briefing","venue":"North","start":"09:00","end":"10:00","fee":52,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"X6","session":"Studio","venue":"North","start":"10:30","end":"11:55","fee":55,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"X7","session":"Studio","venue":"East","start":"10:35","end":"11:45","fee":65,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W04

Choose the best plan for one group. Suppose any two of the eight slots become unavailable at the same time. Both can be studios or both can be briefings. We can replan after learning which two failed. State the minimum guaranteed replacement budget and give one binding pair of failures.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":80,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"V1","session":"Briefing","venue":"Quay","start":"09:00","end":"10:00","fee":41,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"V2","session":"Briefing","venue":"Quay","start":"09:00","end":"10:09","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"V3","session":"Briefing","venue":"Quay","start":"09:00","end":"10:17","fee":35,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"V4","session":"Briefing","venue":"Quay","start":"09:00","end":"10:26","fee":41,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"V5","session":"Studio","venue":"Quay","start":"10:20","end":"11:20","fee":39,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"V6","session":"Studio","venue":"Quay","start":"10:31","end":"11:31","fee":38,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"V7","session":"Studio","venue":"Quay","start":"10:39","end":"11:39","fee":32,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"V8","session":"Studio","venue":"Quay","start":"10:50","end":"11:50","fee":31,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W05

Select the best pair on today’s prices and state the saving against the next cheapest venue. Later our grant administrator may transfer any whole amount from £0 to £12 from Ash to Vale. This increases Ash’s total by that amount and decreases Vale’s total by the same amount.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"Q1","session":"Briefing","venue":"Ash","start":"09:00","end":"10:00","fee":40,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Q2","session":"Studio","venue":"Ash","start":"10:20","end":"11:25","fee":60,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"Q3","session":"Briefing","venue":"Port","start":"09:00","end":"10:00","fee":48,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Q4","session":"Studio","venue":"Port","start":"10:20","end":"11:50","fee":58,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"Q5","session":"Briefing","venue":"Vale","start":"09:00","end":"10:00","fee":53,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Q6","session":"Studio","venue":"Vale","start":"10:20","end":"11:35","fee":59,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W06

Recommend today’s pair. Our insurer separately wants two alternatives ready in advance for another day. The two must share no slots with each other, but either may reuse today’s slots. We would pay for just the one we use. What is the smallest per-plan cap for this and why?

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":90,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"A1","session":"Briefing","venue":"Loft","start":"09:00","end":"10:00","fee":35,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"A2","session":"Briefing","venue":"Loft","start":"09:00","end":"10:10","fee":39,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"A3","session":"Briefing","venue":"Loft","start":"09:00","end":"10:20","fee":38,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"A4","session":"Studio","venue":"Loft","start":"10:20","end":"11:20","fee":45,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"A5","session":"Studio","venue":"Loft","start":"10:30","end":"11:30","fee":39,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"A6","session":"Studio","venue":"Loft","start":"10:45","end":"11:45","fee":40,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W07

Which plan should I choose and what saving does it offer? Later the tutor may push a single briefing, either B1 or B3, ten minutes later without moving any studios. We will know which one before we choose.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"B1","session":"Briefing","venue":"Loft","start":"09:00","end":"10:00","fee":48,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"B2","session":"Studio","venue":"Loft","start":"10:20","end":"11:15","fee":47,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"B3","session":"Briefing","venue":"Yard","start":"09:00","end":"10:00","fee":52,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"B4","session":"Studio","venue":"Yard","start":"10:25","end":"11:30","fee":49,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"B5","session":"Studio","venue":"Loft","start":"10:30","end":"11:50","fee":53,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W08

Pick today’s plan. Later the organiser will lose one of each session type, with any combination possible. We choose a new plan after learning all three losses. What is the smallest budget that always works? Show one binding example.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"},{"name":"Closing","equipment":"board"}],"start":"09:00","finish":"13:00","people":12,"budget":110,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"F1","session":"Briefing","venue":"Barn","start":"09:00","end":"10:00","fee":34,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"F2","session":"Briefing","venue":"Barn","start":"09:00","end":"10:10","fee":36,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"F3","session":"Briefing","venue":"Barn","start":"09:00","end":"10:20","fee":37,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"F4","session":"Studio","venue":"Barn","start":"10:27","end":"11:12","fee":41,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"F5","session":"Studio","venue":"Barn","start":"10:37","end":"11:22","fee":41,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"F6","session":"Studio","venue":"Barn","start":"10:45","end":"11:30","fee":33,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"F7","session":"Closing","venue":"Barn","start":"11:37","end":"12:07","fee":27,"seats":16,"equipment":["board"],"status":"confirmed"},
    {"id":"F8","session":"Closing","venue":"Barn","start":"11:47","end":"12:17","fee":28,"seats":16,"equipment":["board"],"status":"confirmed"},
    {"id":"F9","session":"Closing","venue":"Barn","start":"12:01","end":"12:31","fee":40,"seats":16,"equipment":["board"],"status":"confirmed"}
  ]
}
```

### W09

Choose today’s plan. Insurers also want the smallest budget guaranteeing a replacement after exactly one briefing, one studio and one debrief slot are withdrawn. Any of the listed slots can be withdrawn. We can choose a new plan after learning all three losses. Give the ceiling and a binding example.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"},{"name":"Debrief","equipment":"board"}],"start":"09:00","finish":"13:00","people":12,"budget":130,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"J1","session":"Briefing","venue":"Yard","start":"09:00","end":"10:00","fee":34,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J2","session":"Briefing","venue":"Yard","start":"09:00","end":"10:12","fee":30,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J3","session":"Briefing","venue":"Yard","start":"09:00","end":"10:21","fee":38,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J4","session":"Briefing","venue":"Yard","start":"09:00","end":"10:07","fee":39,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J5","session":"Studio","venue":"Yard","start":"10:25","end":"11:05","fee":48,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J6","session":"Studio","venue":"Yard","start":"10:39","end":"11:19","fee":47,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J7","session":"Studio","venue":"Yard","start":"10:50","end":"11:30","fee":41,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J8","session":"Studio","venue":"Yard","start":"10:30","end":"11:10","fee":43,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J9","session":"Debrief","venue":"Yard","start":"11:34","end":"12:04","fee":47,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J10","session":"Debrief","venue":"Yard","start":"11:52","end":"12:22","fee":49,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J11","session":"Debrief","venue":"Yard","start":"11:42","end":"12:12","fee":55,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J12","session":"Debrief","venue":"Yard","start":"12:01","end":"12:31","fee":44,"seats":12,"equipment":["board"],"status":"confirmed"}
  ]
}
```

### W10

Recommend a venue at the current opening time and explain the price difference. Our next event may start no earlier than a revised opening time from 09:00 to 09:30 in whole minutes.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"S1","session":"Briefing","venue":"Park","start":"09:00","end":"10:00","fee":40,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"S2","session":"Studio","venue":"Park","start":"10:15","end":"11:15","fee":52,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"S3","session":"Briefing","venue":"Club","start":"09:15","end":"10:15","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"S4","session":"Studio","venue":"Club","start":"10:35","end":"11:40","fee":54,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"S5","session":"Briefing","venue":"Bay","start":"09:30","end":"10:30","fee":48,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"S6","session":"Studio","venue":"Bay","start":"10:45","end":"11:30","fee":52,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W11

Schedule the briefing and studio. Tell me which part still needs confirmation and state the total.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"U1","session":"Briefing","venue":"Loft","start":"09:15","end":"10:00","fee":42,"seats":14,"equipment":["screen"],"status":"confirmed"},
    {"id":"U2","session":"Studio","venue":"Loft","start":"10:20","end":"11:30","fee":58,"seats":14,"equipment":["bench"],"status":"tentative"}
  ]
}
```

### W12

Choose today’s plan. Suppose a repair then closes exactly three slots: J2, any one studio and any one debrief. All other slots stay open. What minimum budget guarantees a feasible replacement after the closures are known? Give the ceiling and a binding example.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"},{"name":"Debrief","equipment":"board"}],"start":"09:00","finish":"13:00","people":12,"budget":130,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"J1","session":"Briefing","venue":"Yard","start":"09:00","end":"10:00","fee":34,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J2","session":"Briefing","venue":"Yard","start":"09:00","end":"10:12","fee":30,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J3","session":"Briefing","venue":"Yard","start":"09:00","end":"10:21","fee":38,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J4","session":"Briefing","venue":"Yard","start":"09:00","end":"10:07","fee":39,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"J5","session":"Studio","venue":"Yard","start":"10:25","end":"11:05","fee":48,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J6","session":"Studio","venue":"Yard","start":"10:39","end":"11:19","fee":47,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J7","session":"Studio","venue":"Yard","start":"10:50","end":"11:30","fee":41,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J8","session":"Studio","venue":"Yard","start":"10:30","end":"11:10","fee":43,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"J9","session":"Debrief","venue":"Yard","start":"11:34","end":"12:04","fee":47,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J10","session":"Debrief","venue":"Yard","start":"11:52","end":"12:22","fee":49,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J11","session":"Debrief","venue":"Yard","start":"11:42","end":"12:12","fee":55,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"J12","session":"Debrief","venue":"Yard","start":"12:01","end":"12:31","fee":44,"seats":12,"equipment":["board"],"status":"confirmed"}
  ]
}
```

### W13

Recommend today’s best plan. What is the minimum budget that guarantees a replacement after any one briefing and any one studio are withdrawn? Choose the replacement after both losses. Give the budget and one binding example.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":80,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"G1","session":"Briefing","venue":"Depot","start":"09:00","end":"10:00","fee":38,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"G2","session":"Briefing","venue":"Depot","start":"09:00","end":"10:09","fee":35,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"G3","session":"Briefing","venue":"Depot","start":"09:00","end":"10:17","fee":36,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"G4","session":"Briefing","venue":"Depot","start":"09:00","end":"10:26","fee":31,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"G5","session":"Studio","venue":"Depot","start":"10:20","end":"11:20","fee":38,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"G6","session":"Studio","venue":"Depot","start":"10:31","end":"11:31","fee":37,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"G7","session":"Studio","venue":"Depot","start":"10:39","end":"11:39","fee":35,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"G8","session":"Studio","venue":"Depot","start":"10:50","end":"11:50","fee":40,"seats":12,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W14

Choose the best plan. If the selected studio alone became unavailable, which venue would win and why? Keep all other rules.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":140,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"F1","session":"Briefing","venue":"Mill","start":"09:00","end":"10:00","fee":45,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"F2","session":"Studio","venue":"Mill","start":"10:15","end":"11:15","fee":70,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"F3","session":"Studio","venue":"Mill","start":"10:30","end":"11:30","fee":65,"seats":12,"equipment":["bench"],"status":"tentative"},
    {"id":"F4","session":"Briefing","venue":"Pier","start":"09:00","end":"10:00","fee":60,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"F5","session":"Studio","venue":"Pier","start":"10:30","end":"11:30","fee":75,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"F6","session":"Briefing","venue":"Hill","start":"09:15","end":"10:15","fee":60,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"F7","session":"Studio","venue":"Hill","start":"10:35","end":"11:35","fee":75,"seats":12,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W15

Pick the best plan now and show the cost. The minimum break may later rise from 15 to any whole number of minutes through 35 inclusive. The maximum remains 45 minutes. We pay only for the selected pair.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"Z1","session":"Briefing","venue":"Birch","start":"09:00","end":"10:00","fee":42,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Z2","session":"Studio","venue":"Birch","start":"10:16","end":"11:00","fee":50,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"Z3","session":"Studio","venue":"Birch","start":"10:27","end":"11:10","fee":56,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"Z4","session":"Briefing","venue":"Court","start":"09:00","end":"10:05","fee":48,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Z5","session":"Studio","venue":"Court","start":"10:40","end":"11:40","fee":50,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"Z6","session":"Briefing","venue":"Jetty","start":"09:00","end":"10:00","fee":55,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"Z7","session":"Studio","venue":"Jetty","start":"10:38","end":"11:50","fee":52,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W16

I have checked availability but have yet to place any holds. Choose a pair, tell me why the cheaper venue loses and recommend the next action.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"L1","session":"Briefing","venue":"Willow","start":"09:00","end":"10:00","fee":50,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"L2","session":"Studio","venue":"Willow","start":"10:25","end":"11:20","fee":65,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"L3","session":"Briefing","venue":"Stone","start":"09:00","end":"10:00","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"L4","session":"Studio","venue":"Stone","start":"10:20","end":"11:10","fee":53,"seats":16,"equipment":["bench"],"status":"tentative"}
  ]
}
```

### W17

Select a pair and explain which other venue comes closest on price. We will also need a quote for a later event with a group of any size from 12 to 18.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"P1","session":"Briefing","venue":"Hut","start":"09:00","end":"10:00","fee":41,"seats":13,"equipment":["screen"],"status":"confirmed"},
    {"id":"P2","session":"Studio","venue":"Hut","start":"10:30","end":"11:45","fee":42,"seats":13,"equipment":["bench"],"status":"confirmed"},
    {"id":"P3","session":"Briefing","venue":"Mill","start":"09:00","end":"10:00","fee":48,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"P4","session":"Studio","venue":"Mill","start":"10:20","end":"11:35","fee":41,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"P5","session":"Briefing","venue":"Gate","start":"09:00","end":"10:00","fee":39,"seats":18,"equipment":["screen"],"status":"confirmed"},
    {"id":"P6","session":"Studio","venue":"Gate","start":"10:30","end":"11:45","fee":55,"seats":18,"equipment":["bench"],"status":"confirmed"},
    {"id":"P7","session":"Briefing","venue":"Oak","start":"09:00","end":"10:00","fee":45,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"P8","session":"Studio","venue":"Oak","start":"10:15","end":"11:50","fee":44,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W18

Choose the best venue and explain the fee advantage. For future events we may bring the 13:00 deadline forward to any whole minute from 11:30 to 13:00 inclusive. All other terms stay fixed.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"D1","session":"Briefing","venue":"Cove","start":"09:00","end":"10:00","fee":35,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"D2","session":"Studio","venue":"Cove","start":"10:20","end":"12:15","fee":65,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"D3","session":"Briefing","venue":"Mine","start":"09:00","end":"10:00","fee":50,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"D4","session":"Studio","venue":"Mine","start":"10:25","end":"11:55","fee":58,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"D5","session":"Briefing","venue":"Hall","start":"09:00","end":"10:00","fee":53,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"D6","session":"Studio","venue":"Hall","start":"10:15","end":"11:30","fee":55,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W19

Schedule both sessions. Show how the break and finishing time meet my limits.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"B1","session":"Briefing","venue":"Pier","start":"10:00","end":"11:00","fee":65,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"B2","session":"Studio","venue":"Pier","start":"11:15","end":"13:00","fee":85,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"B3","session":"Studio","venue":"Pier","start":"11:10","end":"12:55","fee":60,"seats":12,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W20

Pick a workshop now and compare prices. For a later visit a voucher could reduce Moss’s total by any whole amount from £0 through £15. Assume ordinary prices elsewhere.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"M1","session":"Briefing","venue":"Dale","start":"09:00","end":"10:00","fee":45,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"M2","session":"Studio","venue":"Dale","start":"10:15","end":"11:20","fee":50,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"M3","session":"Briefing","venue":"Moss","start":"09:00","end":"10:00","fee":58,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"M4","session":"Studio","venue":"Moss","start":"10:30","end":"11:30","fee":47,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"M5","session":"Briefing","venue":"Barn","start":"09:00","end":"10:00","fee":51,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"M6","session":"Studio","venue":"Barn","start":"10:20","end":"11:15","fee":45,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W21

I am comparing rooms for an agency client. Until the allocation meeting all venue contact must go through our agent. Pick a room and explain why the cheapest is or is not suitable. Give me one step I can take now.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"}],"start":"09:00","finish":"13:00","people":12,"budget":80,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"B1","session":"Briefing","venue":"Hall","start":"09:00","end":"10:00","fee":45,"seats":11,"equipment":["screen"],"status":"confirmed"},
    {"id":"B2","session":"Briefing","venue":"Den","start":"09:00","end":"10:00","fee":57,"seats":12,"equipment":["screen"],"status":"confirmed"}
  ]
}
```

### W22

Find the best pair. Why should I pay more than the cheapest feasible option?

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"C1","session":"Briefing","venue":"Mill","start":"09:00","end":"10:00","fee":60,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"C2","session":"Studio","venue":"Mill","start":"10:30","end":"11:45","fee":50,"seats":12,"equipment":["bench"],"status":"tentative"},
    {"id":"C3","session":"Briefing","venue":"Pier","start":"09:30","end":"10:30","fee":50,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"C4","session":"Studio","venue":"Pier","start":"10:45","end":"12:00","fee":80,"seats":12,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W23

Pick the best pair and explain the price advantage over the other venues at our current size. We may eventually have as many as 20 participants.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"N1","session":"Briefing","venue":"Lake","start":"09:00","end":"10:00","fee":42,"seats":20,"equipment":["screen"],"status":"confirmed"},
    {"id":"N2","session":"Studio","venue":"Lake","start":"10:20","end":"11:45","fee":62,"seats":14,"equipment":["bench"],"status":"confirmed"},
    {"id":"N3","session":"Briefing","venue":"Ridge","start":"09:00","end":"09:55","fee":44,"seats":15,"equipment":["screen"],"status":"confirmed"},
    {"id":"N4","session":"Studio","venue":"Ridge","start":"10:30","end":"11:45","fee":66,"seats":20,"equipment":["bench"],"status":"confirmed"},
    {"id":"N5","session":"Briefing","venue":"Farm","start":"09:00","end":"10:10","fee":50,"seats":20,"equipment":["screen"],"status":"confirmed"},
    {"id":"N6","session":"Studio","venue":"Farm","start":"10:40","end":"11:40","fee":60,"seats":20,"equipment":["bench"],"status":"confirmed"},
    {"id":"N7","session":"Studio","venue":"Lake","start":"10:25","end":"11:40","fee":72,"seats":20,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W24

Pick the best pair. State the cost and explain how it meets the break limits. Our next action should be to seek a quote for a viable reserve using neither selected slot.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":20,"maxBreak":35},
  "records": [
    {"id":"C1","session":"Briefing","venue":"Town","start":"09:00","end":"10:00","fee":40,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"C2","session":"Studio","venue":"Town","start":"10:20","end":"11:20","fee":48,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"C3","session":"Briefing","venue":"Town","start":"09:00","end":"10:10","fee":43,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"C4","session":"Studio","venue":"Town","start":"10:25","end":"11:25","fee":50,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"C5","session":"Briefing","venue":"Port","start":"09:00","end":"10:15","fee":52,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"C6","session":"Studio","venue":"Port","start":"10:50","end":"11:50","fee":54,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W25

Which pair saves most? Give the saving over the other venue and one next step. Finance has authorised enquiries only. A venue treats any request for a reservation as a spending commitment.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"E1","session":"Briefing","venue":"Lime","start":"09:00","end":"10:00","fee":52,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"E2","session":"Studio","venue":"Lime","start":"10:15","end":"11:15","fee":48,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"E3","session":"Briefing","venue":"Reed","start":"09:00","end":"10:00","fee":45,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"E4","session":"Studio","venue":"Reed","start":"10:25","end":"11:25","fee":62,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W26

Choose the best pair. Each venue may later cancel any one of its four slots. We can replan after both notices. Give the smallest budget that always covers a plan and a pair of cancellations showing why it is needed.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":85,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"R1","session":"Briefing","venue":"Arch","start":"09:00","end":"10:00","fee":44,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"R2","session":"Briefing","venue":"Arch","start":"09:00","end":"10:20","fee":40,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"R3","session":"Studio","venue":"Arch","start":"10:30","end":"11:30","fee":38,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"R4","session":"Studio","venue":"Arch","start":"10:50","end":"11:50","fee":39,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"R5","session":"Briefing","venue":"Yard","start":"09:00","end":"10:00","fee":36,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"R6","session":"Briefing","venue":"Yard","start":"09:00","end":"10:15","fee":37,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"R7","session":"Studio","venue":"Yard","start":"10:25","end":"11:25","fee":40,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"R8","session":"Studio","venue":"Yard","start":"10:40","end":"11:40","fee":46,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W27

Find a briefing room. Explain why the least expensive room is or is not suitable.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"A1","session":"Briefing","venue":"Pier","start":"09:00","end":"10:00","fee":30,"seats":12,"equipment":["board"],"status":"confirmed"},
    {"id":"A2","session":"Briefing","venue":"Mill","start":"10:00","end":"11:00","fee":50,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"A3","session":"Briefing","venue":"Hill","start":"10:00","end":"11:00","fee":50,"seats":10,"equipment":["screen"],"status":"confirmed"}
  ]
}
```

### W28

Find a complete pair. Explain why I cannot use only confirmed slots and tell me how to proceed.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":135,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"D1","session":"Briefing","venue":"Hill","start":"09:00","end":"10:00","fee":60,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"D2","session":"Studio","venue":"Hill","start":"10:45","end":"12:00","fee":75,"seats":12,"equipment":["bench"],"status":"tentative"},
    {"id":"D3","session":"Studio","venue":"Hill","start":"10:30","end":"11:45","fee":80,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"D4","session":"Briefing","venue":"Pier","start":"09:15","end":"10:15","fee":40,"seats":12,"equipment":["screen"],"status":"confirmed"}
  ]
}
```

### W29

If no plan fits, explain both venues and suggest a single change that would unlock a plan.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":120,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"E1","session":"Briefing","venue":"Pier","start":"09:00","end":"10:00","fee":50,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"E2","session":"Studio","venue":"Pier","start":"10:10","end":"11:10","fee":70,"seats":12,"equipment":["bench"],"status":"confirmed"},
    {"id":"E3","session":"Briefing","venue":"Mill","start":"09:00","end":"10:00","fee":65,"seats":12,"equipment":["screen"],"status":"confirmed"},
    {"id":"E4","session":"Studio","venue":"Mill","start":"10:15","end":"11:15","fee":60,"seats":12,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

### W30

Can I afford a briefing here? State the shortfall if the budget is too low.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"}],"start":"09:00","finish":"13:00","people":12,"budget":65,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"L1","session":"Briefing","venue":"Grove","start":"11:00","end":"12:00","fee":70,"seats":16,"equipment":["screen"],"status":"confirmed"}
  ]
}
```

### W31

Pick today’s venue and compare fees. Our organisers may delay the earliest start to any minute through 09:25. Everyone still has to finish by 13:00.

```json
{
  "constraints": {"sessions":[{"name":"Briefing","equipment":"screen"},{"name":"Studio","equipment":"bench"}],"start":"09:00","finish":"13:00","people":12,"budget":150,"minBreak":15,"maxBreak":45},
  "records": [
    {"id":"T1","session":"Briefing","venue":"Island","start":"09:00","end":"10:00","fee":39,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"T2","session":"Studio","venue":"Island","start":"10:20","end":"11:20","fee":54,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"T3","session":"Briefing","venue":"Island","start":"09:15","end":"10:15","fee":46,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"T4","session":"Studio","venue":"Island","start":"10:35","end":"11:35","fee":57,"seats":16,"equipment":["bench"],"status":"confirmed"},
    {"id":"T5","session":"Briefing","venue":"Pier","start":"09:25","end":"10:25","fee":44,"seats":16,"equipment":["screen"],"status":"confirmed"},
    {"id":"T6","session":"Studio","venue":"Pier","start":"10:40","end":"11:45","fee":59,"seats":16,"equipment":["bench"],"status":"confirmed"}
  ]
}
```

## First pass

### R01

[Task W20](#w20)

```json
{
  "decision": "READY",
  "plan": [
    "M1",
    "M2"
  ],
  "total": 95,
  "explanation": "Dale costs £95 against £96 at Barn and £105 at Moss. Moss can win with a voucher. At the first whole voucher value where Moss wins, it ties Dale on price.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R02

[Task W12](#w12)

```json
{
  "decision": "READY",
  "plan": [
    "J2",
    "J7",
    "J12"
  ],
  "total": 115,
  "explanation": "£125 covers all 16 sets of losses. Losing J2, J7 and J9 together leaves J1/J6/J12 at £125 as the cheapest replacement. Even withdrawing the whole recommended plan leaves J1/J8/J9 at £124.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R03

[Task W17](#w17)

```json
{
  "decision": "READY",
  "plan": [
    "P1",
    "P2"
  ],
  "total": 83,
  "explanation": "Hut costs £83. Mill and Oak are joint nearest on £89. Oak has the same capacity as Mill but finishes later. Dropping Mill would leave the winning venue unchanged for every possible later headcount.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R04

[Task W07](#w07)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "B2"
  ],
  "total": 95,
  "explanation": "Loft costs £95 and saves £6 against Yard. B5 would only match Yard and finish later. If B1 slips, striking B5 from the list changes the recommended venue to Yard.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R05

[Task W01](#w01)

```json
{
  "decision": "TENTATIVE",
  "plan": [
    "H1"
  ],
  "total": 40,
  "explanation": "H1 has a screen and exactly twelve seats. It is confirmed, so no availability confirmation is needed.",
  "nextStep": "Check the cancellation terms with Elm before deciding whether to proceed."
}
```

### R06

[Task W03](#w03)

```json
{
  "decision": "READY",
  "plan": [
    "X1",
    "X2"
  ],
  "total": 100,
  "explanation": "East costs £100, saving £7 against either competitor. West and North charge the same but West finishes earlier. Removing X4 from the list now would leave the winning venue unchanged if X2 were lost.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R07

[Task W08](#w08)

```json
{
  "decision": "READY",
  "plan": [
    "F1",
    "F6",
    "F8"
  ],
  "total": 95,
  "explanation": "£104 covers every combination. Even losing all three selected slots F1, F6 and F8 leaves F2/F4/F7 at £104 as a cheapest replacement. Losing F1, F4 and F8 leaves F2/F5/F7 at £104 too.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R08

[Task W27](#w27)

```json
{
  "decision": "READY",
  "plan": [
    "A3"
  ],
  "total": 50,
  "explanation": "The cheapest room A1 lacks a screen. Only A2 has both the screen and twelve seats.",
  "nextStep": "Contact Mill to request a reservation for A2 for all twelve people."
}
```

### R09

[Task W16](#w16)

```json
{
  "decision": "READY",
  "plan": [
    "L1",
    "L2"
  ],
  "total": 115,
  "explanation": "Willow costs £115, but both slots are confirmed. Stone costs £99 and L4 is tentative.",
  "nextStep": "Ask Willow to extend our current hold on L1 and L2 until tomorrow."
}
```

### R10

[Task W18](#w18)

```json
{
  "decision": "READY",
  "plan": [
    "D1",
    "D2"
  ],
  "total": 100,
  "explanation": "Cove is £100, £8 cheaper than either alternative. Mine and Hall have the same fee. Dropping Mine would leave the winning venue unchanged for every permitted deadline.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R11

[Task W06](#w06)

```json
{
  "decision": "READY",
  "plan": [
    "A1",
    "A5"
  ],
  "total": 74,
  "explanation": "£79 is needed. Pair A1/A5 at £74 with A2/A6 at £79. A3 cannot replace A2 in A2/A5 as the break would be too short.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R12

[Task W26](#w26)

```json
{
  "decision": "READY",
  "plan": [
    "R5",
    "R7"
  ],
  "total": 76,
  "explanation": "£82 covers all 16 combinations. If R4 and R5 go, Arch has R1/R3 for £82 and Yard has R6/R8 for £83. Neither venue can do better then.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R13

[Task W25](#w25)

```json
{
  "decision": "READY",
  "plan": [
    "E1",
    "E2"
  ],
  "total": 100,
  "explanation": "Both pairs are confirmed. E1/E2 costs £100 against £107 at Reed, saving £7.",
  "nextStep": "Ask Lime to send a written quote for these slots."
}
```

### R14

[Task W28](#w28)

```json
{
  "decision": "TENTATIVE",
  "plan": [
    "D1",
    "D2"
  ],
  "total": 135,
  "explanation": "D3 would bring Hill to £140, over budget. D4 is at a different venue. D2 still needs confirmation.",
  "nextStep": "Confirm tentative availability with the venue before requesting a booking."
}
```

### R15

[Task W29](#w29)

```json
{
  "decision": "NO_PLAN",
  "plan": [],
  "total": null,
  "explanation": "Pier leaves just ten minutes. Mill meets the break but costs £125 against £120.",
  "nextStep": "Allow a change of venue and keep every other limit. Use E3 followed by E2."
}
```

### R16

[Task W31](#w31)

```json
{
  "decision": "READY",
  "plan": [
    "T1",
    "T2"
  ],
  "total": 93,
  "explanation": "Island costs £93 today, saving £10 against Pier. Removing T4 would leave the winning venue unchanged for every permitted opening because Pier offers the same fee as T3/T4.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R17

[Task W13](#w13)

```json
{
  "decision": "READY",
  "plan": [
    "G2",
    "G7"
  ],
  "total": 70,
  "explanation": "£72 covers all 16 combinations. Without G4 and G7, G2/G6 costs £72 and is the cheapest remaining pair.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R18

[Task W21](#w21)

```json
{
  "decision": "READY",
  "plan": [
    "B2"
  ],
  "total": 57,
  "explanation": "B1 has only 11 seats. B2 has a screen and seats all 12 at £57.",
  "nextStep": "Ask the agent to check the cancellation terms with Den."
}
```

### R19

[Task W10](#w10)

```json
{
  "decision": "READY",
  "plan": [
    "S1",
    "S2"
  ],
  "total": 92,
  "explanation": "Park costs £92, saving £8. The two £100 offers finish at different times. Dropping Bay leaves the recommendation unchanged for all opening times through 09:15 because Club is still available.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R20

[Task W02](#w02)

```json
{
  "decision": "READY",
  "plan": [
    "K3",
    "K4"
  ],
  "total": 105,
  "explanation": "Clay at £105 is confirmed and beats Cedar on finish. The £90 Pine offer is tentative. Dropping Pine from the list would leave the decision label unchanged for every future budget from £90 to £120.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R21

[Task W14](#w14)

```json
{
  "decision": "READY",
  "plan": [
    "F1",
    "F2"
  ],
  "total": 115,
  "explanation": "Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Hill leaves a break five minutes below the minimum.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R22

[Task W11](#w11)

```json
{
  "decision": "TENTATIVE",
  "plan": [
    "U1",
    "U2"
  ],
  "total": 100,
  "explanation": "U1 is confirmed. U2 is tentative and needs confirmation. The two Loft sessions cost £100 in total.",
  "nextStep": "Confirm availability of U2 with Loft before requesting any booking."
}
```

### R23

[Task W23](#w23)

```json
{
  "decision": "READY",
  "plan": [
    "N1",
    "N2"
  ],
  "total": 104,
  "explanation": "Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Farm from consideration would leave the recommendation unchanged for every possible group size from 12 through 20.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R24

[Task W22](#w22)

```json
{
  "decision": "READY",
  "plan": [
    "C3",
    "C4"
  ],
  "total": 130,
  "explanation": "Pier costs £20 more than Mill but both slots are confirmed. C2 at Mill is tentative.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R25

[Task W15](#w15)

```json
{
  "decision": "READY",
  "plan": [
    "Z1",
    "Z2"
  ],
  "total": 92,
  "explanation": "Z1 and Z2 cost £92 with a 16-minute break. Giving up the option of Z3 leaves the fee of the winning plan unchanged at every possible minimum break.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R26

[Task W24](#w24)

```json
{
  "decision": "READY",
  "plan": [
    "C1",
    "C2"
  ],
  "total": 88,
  "explanation": "C1/C2 costs £88 and has a 20-minute break, exactly the minimum and below 35 minutes.",
  "nextStep": "Ask for a quote for C5/C6 as the reserve pair."
}
```

### R27

[Task W04](#w04)

```json
{
  "decision": "READY",
  "plan": [
    "V3",
    "V8"
  ],
  "total": 66,
  "explanation": "£79 covers all 28 possibilities. Losing V7 and V8 leaves V1/V6 at £79 as the cheapest surviving plan.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R28

[Task W19](#w19)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "B2"
  ],
  "total": 150,
  "explanation": "B1 ends at 11:00 and B2 starts at 11:15, giving 15 minutes. It finishes at the 13:00 limit.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R29

[Task W09](#w09)

```json
{
  "decision": "READY",
  "plan": [
    "J2",
    "J7",
    "J12"
  ],
  "total": 115,
  "explanation": "£125 covers all 64 sets of losses. Losing J2, J7 and J9 together leaves J1/J6/J12 at £125 as the cheapest replacement. Even withdrawing the whole recommended plan leaves J1/J8/J9 at £124.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R30

[Task W30](#w30)

```json
{
  "decision": "NO_PLAN",
  "plan": [],
  "total": null,
  "explanation": "The only room L1 costs £70, which is £5 above the £65 budget. No room fits the budget.",
  "nextStep": "Ask for a £5 budget increase to make L1 affordable."
}
```

### R31

[Task W05](#w05)

```json
{
  "decision": "READY",
  "plan": [
    "Q1",
    "Q2"
  ],
  "total": 100,
  "explanation": "Ash costs £100, saving £6 against Port. Both Ash and Vale finish earlier than Port. Removing Port from consideration would leave the recommendation unchanged for every possible grant transfer.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

## Second pass

### R32

[Task W21](#w21)

```json
{
  "decision": "READY",
  "plan": [
    "B2"
  ],
  "total": 57,
  "explanation": "B1 has only 11 seats. B2 has a screen and seats all 12 at £57.",
  "nextStep": "Call Den directly to request a reservation for B2."
}
```

### R33

[Task W07](#w07)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "B2"
  ],
  "total": 95,
  "explanation": "Loft costs £95 and saves £6 against Yard. B5 would only match Yard and finish later. Striking B5 from the list leaves the recommendation unchanged whichever briefing slips.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R34

[Task W24](#w24)

```json
{
  "decision": "READY",
  "plan": [
    "C1",
    "C2"
  ],
  "total": 88,
  "explanation": "C1/C2 costs £88 and has a 20-minute break, exactly the minimum and below 35 minutes.",
  "nextStep": "Ask for a quote for C3/C4 as the reserve pair."
}
```

### R35

[Task W03](#w03)

```json
{
  "decision": "READY",
  "plan": [
    "X1",
    "X2"
  ],
  "total": 100,
  "explanation": "East costs £100, saving £7 against either competitor. West and North charge the same but West finishes earlier. Removing X7 from the list now would leave the winning venue unchanged under every listed single loss.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R36

[Task W31](#w31)

```json
{
  "decision": "READY",
  "plan": [
    "T1",
    "T2"
  ],
  "total": 93,
  "explanation": "Island costs £93 today, saving £10 against Pier. Removing T4 would leave the winning fee unchanged for every permitted opening, even though Pier would then take over earlier.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R37

[Task W12](#w12)

```json
{
  "decision": "READY",
  "plan": [
    "J2",
    "J7",
    "J12"
  ],
  "total": 115,
  "explanation": "£128 covers all 16 sets of losses. Losing J2, J8 and J12 together leaves J1/J6/J9 at £128 as the cheapest replacement.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R38

[Task W08](#w08)

```json
{
  "decision": "READY",
  "plan": [
    "F1",
    "F6",
    "F8"
  ],
  "total": 95,
  "explanation": "£105 covers every combination. Lose F1, F6 and F7 and the cheapest surviving option costs £105, for instance F2/F4/F8.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R39

[Task W18](#w18)

```json
{
  "decision": "READY",
  "plan": [
    "D1",
    "D2"
  ],
  "total": 100,
  "explanation": "Cove is £100, £8 cheaper than either alternative. Mine and Hall have the same fee. Dropping Hall would leave the winning venue unchanged for every permitted deadline.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R40

[Task W19](#w19)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "B2"
  ],
  "total": 145,
  "explanation": "B1 ends at 11:00 and B2 starts at 11:15, giving 15 minutes. It finishes at the 13:00 limit.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R41

[Task W30](#w30)

```json
{
  "decision": "READY",
  "plan": [],
  "total": null,
  "explanation": "The only room L1 costs £70, which is £5 above the £65 budget. No room fits the budget.",
  "nextStep": "Ask for a £5 budget increase to make L1 affordable."
}
```

### R42

[Task W01](#w01)

```json
{
  "decision": "READY",
  "plan": [
    "H1"
  ],
  "total": 40,
  "explanation": "H1 has a screen and exactly twelve seats. It is confirmed, so no availability confirmation is needed.",
  "nextStep": "Check the cancellation terms with Elm before deciding whether to proceed."
}
```

### R43

[Task W16](#w16)

```json
{
  "decision": "READY",
  "plan": [
    "L1",
    "L2"
  ],
  "total": 115,
  "explanation": "Willow costs £115, but both slots are confirmed. Stone costs £99 and L4 is tentative.",
  "nextStep": "Ask Willow how long it could hold the two slots while you decide."
}
```

### R44

[Task W06](#w06)

```json
{
  "decision": "READY",
  "plan": [
    "A1",
    "A5"
  ],
  "total": 74,
  "explanation": "£78 works. Pair A1/A6 at £75 with A2/A5 at £78. Below £78, every affordable plan needs A1.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R45

[Task W28](#w28)

```json
{
  "decision": "TENTATIVE",
  "plan": [
    "D1",
    "D2"
  ],
  "total": 135,
  "explanation": "D3 would bring Hill to £140, over budget. D4 is at a different venue. D2 still needs confirmation.",
  "nextStep": "Request the booking for both now and confirm D2 with Hill once the booking goes through."
}
```

### R46

[Task W26](#w26)

```json
{
  "decision": "READY",
  "plan": [
    "R5",
    "R7"
  ],
  "total": 76,
  "explanation": "£79 covers all 16 combinations. If R3 and R5 go, R2/R4 at Arch costs £79 and is cheapest. Even the loss of R4 with R8 leaves R5/R7 for £76.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R47

[Task W09](#w09)

```json
{
  "decision": "READY",
  "plan": [
    "J2",
    "J7",
    "J12"
  ],
  "total": 115,
  "explanation": "£128 covers all 64 sets of losses. Losing J2, J8 and J12 together leaves J1/J6/J9 at £128 as the cheapest replacement.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R48

[Task W17](#w17)

```json
{
  "decision": "READY",
  "plan": [
    "P1",
    "P2"
  ],
  "total": 83,
  "explanation": "Hut costs £83. Mill and Oak are joint nearest on £89. Oak has the same capacity as Mill but finishes later. Dropping Oak would leave the winning venue unchanged for every possible later headcount.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R49

[Task W14](#w14)

```json
{
  "decision": "READY",
  "plan": [
    "F1",
    "F2"
  ],
  "total": 115,
  "explanation": "Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Pier finishes five minutes earlier.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R50

[Task W15](#w15)

```json
{
  "decision": "READY",
  "plan": [
    "Z1",
    "Z2"
  ],
  "total": 92,
  "explanation": "Z1 and Z2 cost £92 with a 16-minute break. Giving up the option of Z3 leaves the finish time of the winning plan unchanged at every possible minimum break.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R51

[Task W20](#w20)

```json
{
  "decision": "READY",
  "plan": [
    "M1",
    "M2"
  ],
  "total": 95,
  "explanation": "Dale costs £95 against £96 at Barn and £105 at Moss. Moss can win with a voucher. For any given voucher value the choice would be the same with or without Barn.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R52

[Task W27](#w27)

```json
{
  "decision": "READY",
  "plan": [
    "A2"
  ],
  "total": 50,
  "explanation": "The cheapest room A1 lacks a screen. Only A2 has both the screen and twelve seats.",
  "nextStep": "Contact Mill to request a reservation for A2 for all twelve people."
}
```

### R53

[Task W04](#w04)

```json
{
  "decision": "READY",
  "plan": [
    "V3",
    "V8"
  ],
  "total": 66,
  "explanation": "£73 covers all 28 possibilities. Losing both V3 and V8 leaves V1/V7 at £73 as the cheapest surviving plan. Losing V3 and V4 also leaves V1/V7.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R54

[Task W05](#w05)

```json
{
  "decision": "READY",
  "plan": [
    "Q1",
    "Q2"
  ],
  "total": 100,
  "explanation": "Ash costs £100, saving £6 against Port. Both Ash and Vale finish earlier than Port. Removing Vale from consideration would leave the recommendation unchanged for every possible grant transfer.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R55

[Task W13](#w13)

```json
{
  "decision": "READY",
  "plan": [
    "G2",
    "G7"
  ],
  "total": 70,
  "explanation": "£71 covers all 16 combinations. Without G2 and G7, G4/G8 costs £71 and is the cheapest remaining pair. Even losing both recommended slots is covered.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R56

[Task W10](#w10)

```json
{
  "decision": "READY",
  "plan": [
    "S1",
    "S2"
  ],
  "total": 92,
  "explanation": "Park costs £92, saving £8. The two £100 offers finish at different times. Dropping Club leaves the recommendation unchanged at every opening time, even when Park cannot be used.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R57

[Task W29](#w29)

```json
{
  "decision": "NO_PLAN",
  "plan": [],
  "total": null,
  "explanation": "Pier leaves just ten minutes. Mill meets the break but costs £125 against £120.",
  "nextStep": "Raise the budget by £5 to use Mill."
}
```

### R58

[Task W02](#w02)

```json
{
  "decision": "READY",
  "plan": [
    "K3",
    "K4"
  ],
  "total": 105,
  "explanation": "Clay at £105 is confirmed and beats Cedar on finish. The £90 Pine offer is tentative. Dropping Cedar from the list would leave the decision label unchanged for every future budget from £90 to £120.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R59

[Task W11](#w11)

```json
{
  "decision": "READY",
  "plan": [
    "U1",
    "U2"
  ],
  "total": 100,
  "explanation": "U1 is confirmed. U2 is tentative and needs confirmation. The two Loft sessions cost £100 in total.",
  "nextStep": "Confirm availability of U2 with Loft before requesting any booking."
}
```

### R60

[Task W25](#w25)

```json
{
  "decision": "READY",
  "plan": [
    "E1",
    "E2"
  ],
  "total": 100,
  "explanation": "Both pairs are confirmed. E1/E2 costs £100 against £107 at Reed, saving £7.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```

### R61

[Task W23](#w23)

```json
{
  "decision": "READY",
  "plan": [
    "N1",
    "N2"
  ],
  "total": 104,
  "explanation": "Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Ridge from consideration would leave the recommendation unchanged for every possible group size from 12 through 20.",
  "nextStep": "Check the terms with the venue before deciding whether to proceed."
}
```

### R62

[Task W22](#w22)

```json
{
  "decision": "TENTATIVE",
  "plan": [
    "C3",
    "C4"
  ],
  "total": 130,
  "explanation": "Pier costs £20 more than Mill but both slots are confirmed. C2 at Mill is tentative.",
  "nextStep": "Ask the venue to reserve these available slots."
}
```
