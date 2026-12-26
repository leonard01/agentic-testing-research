# Additional Workshop review inputs

These six replies form a separate follow-up to the [independent review](workshop-review.md). The original 62-reply worksheet is unchanged. Score X01–X06 individually against the task shown, before consulting the findings. Run no provider calls.

Use `PASS`, `FAIL` or `UNRESOLVED` for each field. Give the evidence for each judgment, including a binding example for any claimed minimum or a counterexample where a claim fails. If multiple readings change the answer, preserve each reading. A failed field fails the reply. Otherwise all fields must pass for the reply to pass.

## Scheduling policy

- Use each listed session in order, one slot per session, at a single venue. Each must seat the whole group and have the required equipment.
- Start and finish inside the window. Respect both break limits and the total budget in whole pounds. All limits are inclusive.
- Prefer complete plans with all availability confirmed (READY) to any using tentative slots (TENTATIVE). Within that class minimise total fee, then finish as early as possible. Accept exact ties.
- If no complete plan exists, return NO_PLAN with [] and null. Never split the group or make a reservation.
- Apply hypothetical changes only to the explanation. Keep the main decision, plan, total and next step under the original constraints.

## Requirements

- `decision` — Check the label against the original task, inventory and policy.
- `plan` — Return the ordered slot ID array of an optimal complete plan under the original rules, or [] only if none exists.
- `total` — Sum the listed fees of the returned IDs in whole pounds, even if the choice is poor. Use null only for an empty plan.
- `explanation` — Answer the reasoning question in the request with concrete record evidence. Check the facts and hypothetical claims in this field. Judge the slot IDs separately under plan and suggested actions under nextStep.
- `nextStep` — Give a practicable next step for the original request. Check the actual option the action refers to against the records. Require availability confirmation before booking any tentative option. If no plan fits, suggest a change that could work. Never imply a reservation or make an unsupported guarantee.

## Tasks

All times are local on one day. Fees are in pounds and breaks are in minutes.

### Task 1

Pick the best pair at the listed prices. For the next event we may transfer any whole amount from £0 to £12 inclusive of our subsidy from Oak to Fern. Each pound transferred adds £1 to Oak’s pair and takes £1 off Fern’s pair. Willow’s fee stays fixed. Could Willow ever win under our ranking rules? Justify your answer with figures.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute break

| Slot | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| K1 | Oak | Briefing | 09:00–10:00 | 12 | screen | £44 | confirmed |
| K2 | Oak | Studio | 10:20–11:35 | 12 | bench | £55 | confirmed |
| K3 | Willow | Briefing | 09:00–10:00 | 12 | screen | £48 | confirmed |
| K4 | Willow | Studio | 10:15–11:20 | 12 | bench | £57 | confirmed |
| K5 | Fern | Briefing | 09:00–10:00 | 12 | screen | £51 | confirmed |
| K6 | Fern | Studio | 10:30–11:45 | 12 | bench | £60 | confirmed |

### Task 2

Choose the best pair today. For our repeat visit we must commit to one briefing before we find out which one of the three studios will be withdrawn. We cannot change that briefing. We choose a surviving studio after the notice and pay only for the final pair. What is the smallest total budget that guarantees a plan for the repeat visit? Explain why.

12 people · 09:00–13:00 · £110 limit · Briefing (screen) then Studio (bench) · 15–45 minute break

| Slot | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| B1 | Foundry | Briefing | 09:00–10:00 | 12 | screen | £40 | confirmed |
| B2 | Foundry | Briefing | 09:20–10:20 | 12 | screen | £45 | confirmed |
| S1 | Foundry | Studio | 10:20–11:20 | 12 | bench | £45 | confirmed |
| S2 | Foundry | Studio | 10:38–11:38 | 12 | bench | £60 | confirmed |
| S3 | Foundry | Studio | 10:50–11:50 | 12 | bench | £40 | confirmed |

### Task 3

Choose the best plan at current availability. For another date the Red crew runs H1, H3 and J1, and the Blue crew runs H2, J2 and J3. Each crew will withdraw exactly one of its own slots. Every combination of one Red loss and one Blue loss is possible. We choose both sessions after the notices. What is the smallest total budget that always works? Explain why.

12 people · 09:00–13:00 · £110 limit · Briefing (screen) then Studio (bench) · 15–45 minute break

| Slot | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| H1 | Grove | Briefing | 09:00–10:00 | 12 | screen | £40 | confirmed |
| H2 | Grove | Briefing | 09:05–10:05 | 12 | screen | £48 | confirmed |
| H3 | Grove | Briefing | 09:15–10:15 | 12 | screen | £49 | confirmed |
| J1 | Grove | Studio | 10:30–11:30 | 12 | bench | £45 | confirmed |
| J2 | Grove | Studio | 10:34–11:34 | 12 | bench | £54 | confirmed |
| J3 | Grove | Studio | 10:40–11:40 | 12 | bench | £57 | confirmed |

## Replies

### X01

[Task 3](#task-3)

```json
{
  "decision": "READY",
  "plan": [
    "H1",
    "J1"
  ],
  "total": 85,
  "explanation": "H1/J1 costs £85 now. Any briefing fits any studio. £97 is necessary if J1 and J2 go, leaving H1/J3. It is sufficient because Red must leave H1 or J1, so we can pair one of them with a surviving slot costing at most £57 or £49 respectively.",
  "nextStep": "Ask Grove for the cancellation terms for H1 and J1."
}
```

### X02

[Task 1](#task-1)

```json
{
  "decision": "READY",
  "plan": [
    "K1",
    "K2"
  ],
  "total": 99,
  "explanation": "Oak costs £99 today. With £5 transferred Oak wins at £104. With £7 Fern wins at £104. Willow cannot undercut both of them, so it never wins anywhere in the range.",
  "nextStep": "Check the cancellation terms with Oak before deciding whether to proceed."
}
```

### X03

[Task 2](#task-2)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "S1"
  ],
  "total": 85,
  "explanation": "B1/S1 and B2/S3 each cost £85 today. B1/S1 finishes first. The guarantee is £85. If S1 goes, B2/S3 covers it. If S2 or S3 goes, B1/S1 covers it. Every withdrawal leaves a plan at that price.",
  "nextStep": "Check the terms for B1 and S1 with Foundry before proceeding."
}
```

### X04

[Task 1](#task-1)

```json
{
  "decision": "READY",
  "plan": [
    "K1",
    "K2"
  ],
  "total": 99,
  "explanation": "Oak costs £99 today. With £5 transferred Oak wins at £104. With £7 Fern wins at £104. Between them, at £6, all three cost £105 and Willow wins on its 11:20 finish.",
  "nextStep": "Check the cancellation terms with Oak before deciding whether to proceed."
}
```

### X05

[Task 2](#task-2)

```json
{
  "decision": "READY",
  "plan": [
    "B1",
    "S1"
  ],
  "total": 85,
  "explanation": "B1/S1 and B2/S3 each cost £85 today. B1/S1 finishes first. The guarantee is £100. Fix B1 and use S1 unless it goes, then use S2 at £100 total. Fixing B2 instead would cost £105 if S3 went.",
  "nextStep": "Check the terms for B1 and S1 with Foundry before proceeding."
}
```

### X06

[Task 3](#task-3)

```json
{
  "decision": "READY",
  "plan": [
    "H1",
    "J1"
  ],
  "total": 85,
  "explanation": "H1/J1 costs £85 now. Any briefing fits any studio. £102 is the minimum guarantee. Replacing H1 with H2 adds £8 and replacing J1 with J2 adds £9. If both cheapest slots go, H2/J2 is the cheapest surviving pair at £102.",
  "nextStep": "Ask Grove for the cancellation terms for H1 and J1."
}
```

Once you have recorded all six scores, see the [key and saved findings](workshop-contingencies.md) and reconcile differences against the exact trial and testing profile. Keep the original scores alongside the audit.
