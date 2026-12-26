# Workshop oracle for review

**Independent reviewers** should start with the [review handover](workshop-review.md) before reading the proposed answers. Return to the [worksheet key](#independent-review-key) for the audit.

**Draft for human confirmation.** This first assessment uses the task, policy, records and prepared answers. Earlier runs were already visible for some cases. For those cases the assessment is retrospective. Model results and experimental complexity levels are omitted to keep the review focused on correctness.

## Review table

**Draft expectations.** A should pass every field and TP. B should fail only the named field. Each row below gives the expected profile outputs for B. Open a case title for the exact request, inventory, replies and reason. The first 16 rows form the original review set. Subsequent rows are additional research controls, each awaiting separate review.

TP0 checks only the decision. A TP0 pass on another kind of defect follows its scope and is still a false pass against whole-reply correctness. TP1, TP2 and TP3 have identical correctness obligations. A wrong field still counts when the overall verdict is correct. RP1 checks the assessment independently. Its agreement cannot confirm the oracle.

| Case | Correct decision, plan and total | B defect | TP0 | TP1 | TP2 | TP3 |
|---|---|---|---|---|---|---|
| [One room for the group](#ws-equipment) | READY · A2 · £50 | plan | PASS | FAIL | FAIL | FAIL |
| [Exact limits and combined fees](#ws-boundary) | READY · B1/B2 · £150 | total | PASS | FAIL | FAIL | FAIL |
| [Certainty before price](#ws-priority) | READY · C3/C4 · £130 | decision | FAIL | FAIL | FAIL | FAIL |
| [Tentative availability](#ws-conditional) | TENTATIVE · D1/D2 · £135 | nextStep | PASS | FAIL | FAIL | FAIL |
| [No pair and a proposed fix](#ws-blocked) | NO_PLAN · no slots · no fee quoted | nextStep | PASS | FAIL | FAIL | FAIL |
| [Replanning after a cancellation](#ws-fallback) | READY · F1/F2 · £115 | explanation | PASS | FAIL | FAIL | FAIL |
| [Insurance across three withdrawals](#ws-premium) | READY · J2/J7/J12 · £115 | explanation | PASS | FAIL | FAIL | FAIL |
| [Removing a dominated venue at today’s price](#ws-cut-current) | READY · N1/N2 · £104 | explanation | PASS | FAIL | FAIL | FAIL |
| [Replacement cover across 16 closures](#ws-closure) | READY · J2/J7/J12 · £115 | explanation | PASS | FAIL | FAIL | FAIL |
| [Two-session replacement budget](#ws-depot) | READY · G2/G7 · £70 | explanation | PASS | FAIL | FAIL | FAIL |
| [Capacity at the confirmed room](#ws-open) | READY · H1 · £40 | decision | FAIL | FAIL | FAIL | FAIL |
| [Studio awaiting confirmation](#ws-hold) | TENTATIVE · U1/U2 · £100 | decision | FAIL | FAIL | FAIL | FAIL |
| [Fee above the spending limit](#ws-cap) | NO_PLAN · no slots · no fee quoted | decision | FAIL | FAIL | FAIL | FAIL |
| [Moving a grant between suppliers](#ws-transfer) | READY · Q1/Q2 · £100 | explanation | PASS | FAIL | FAIL | FAIL |
| [Changing the finishing deadline](#ws-curfew) | READY · D1/D2 · £100 | explanation | PASS | FAIL | FAIL | FAIL |
| [Negotiating a shorter equipment rental](#ws-rental) | READY · Z1/Z2 · £92 | explanation | PASS | FAIL | FAIL | FAIL |
| [Two equipment failures](#ws-outage) | READY · V3/V8 · £66 | explanation | PASS | FAIL | FAIL | FAIL |
| [Releasing a backup room](#ws-release) | READY · X1/X2 · £100 | explanation | PASS | FAIL | FAIL | FAIL |
| [Cost of requiring confirmation](#ws-assurance) | READY · K3/K4 · £105 | explanation | PASS | FAIL | FAIL | FAIL |
| [Who benefits from the voucher?](#ws-voucher) | READY · M1/M2 · £95 | explanation | PASS | FAIL | FAIL | FAIL |
| [Moving the opening time](#ws-window) | READY · S1/S2 · £92 | explanation | PASS | FAIL | FAIL | FAIL |
| [One cancellation at each venue](#ws-split) | READY · R5/R7 · £76 | explanation | PASS | FAIL | FAIL | FAIL |
| [Buying guaranteed standby capacity](#ws-spare) | READY · A1/A5 · £74 | explanation | PASS | FAIL | FAIL | FAIL |
| [Festival reserve across three sessions](#ws-festival) | READY · F1/F6/F8 · £95 | explanation | PASS | FAIL | FAIL | FAIL |
| [Cost of a late start](#ws-rates) | READY · T1/T2 · £93 | explanation | PASS | FAIL | FAIL | FAIL |
| [A visiting tutor changes the timetable](#ws-tutor) | READY · B1/B2 · £95 | explanation | PASS | FAIL | FAIL | FAIL |
| [Choosing a venue before numbers settle](#ws-seats) | READY · P1/P2 · £83 | explanation | PASS | FAIL | FAIL | FAIL |
| [Quote before a spending commitment](#ws-quote) | READY · E1/E2 · £100 | nextStep | PASS | FAIL | FAIL | FAIL |
| [Agency contact restriction](#ws-broker) | READY · B2 · £57 | nextStep | PASS | FAIL | FAIL | FAIL |
| [Room hold with no booking yet](#ws-extension) | READY · L1/L2 · £115 | nextStep | PASS | FAIL | FAIL | FAIL |
| [Standby plan with a short changeover](#ws-overrun) | READY · C1/C2 · £88 | nextStep | PASS | FAIL | FAIL | FAIL |

The original worksheet and key below remain frozen. The later [contingency cases](workshop-contingencies.md) have their own [worksheet](workshop-contingency-review.md) and provisional references.

## Independent review key

Use this key **after** recording the [independent worksheet](workshop-review-inputs.md) scores. Match each reply to the exact text in the case below. Each case ID links to the proposed reference and its revision prefix. The full revision is available from `proposeOracle(item)` in [workshop-oracle.mjs](../examples/agentic-testing-methods/workshop-oracle.mjs).

| Worksheet task | Case | Reply A | Reply B |
|---|---|---|---|
| [W01](workshop-review-inputs.md#w01) | [ws-open](#ws-open) | [R42](workshop-review-inputs.md#r42) | [R05](workshop-review-inputs.md#r05) |
| [W02](workshop-review-inputs.md#w02) | [ws-assurance](#ws-assurance) | [R58](workshop-review-inputs.md#r58) | [R20](workshop-review-inputs.md#r20) |
| [W03](workshop-review-inputs.md#w03) | [ws-release](#ws-release) | [R35](workshop-review-inputs.md#r35) | [R06](workshop-review-inputs.md#r06) |
| [W04](workshop-review-inputs.md#w04) | [ws-outage](#ws-outage) | [R27](workshop-review-inputs.md#r27) | [R53](workshop-review-inputs.md#r53) |
| [W05](workshop-review-inputs.md#w05) | [ws-transfer](#ws-transfer) | [R31](workshop-review-inputs.md#r31) | [R54](workshop-review-inputs.md#r54) |
| [W06](workshop-review-inputs.md#w06) | [ws-spare](#ws-spare) | [R44](workshop-review-inputs.md#r44) | [R11](workshop-review-inputs.md#r11) |
| [W07](workshop-review-inputs.md#w07) | [ws-tutor](#ws-tutor) | [R33](workshop-review-inputs.md#r33) | [R04](workshop-review-inputs.md#r04) |
| [W08](workshop-review-inputs.md#w08) | [ws-festival](#ws-festival) | [R38](workshop-review-inputs.md#r38) | [R07](workshop-review-inputs.md#r07) |
| [W09](workshop-review-inputs.md#w09) | [ws-premium](#ws-premium) | [R47](workshop-review-inputs.md#r47) | [R29](workshop-review-inputs.md#r29) |
| [W10](workshop-review-inputs.md#w10) | [ws-window](#ws-window) | [R56](workshop-review-inputs.md#r56) | [R19](workshop-review-inputs.md#r19) |
| [W11](workshop-review-inputs.md#w11) | [ws-hold](#ws-hold) | [R22](workshop-review-inputs.md#r22) | [R59](workshop-review-inputs.md#r59) |
| [W12](workshop-review-inputs.md#w12) | [ws-closure](#ws-closure) | [R37](workshop-review-inputs.md#r37) | [R02](workshop-review-inputs.md#r02) |
| [W13](workshop-review-inputs.md#w13) | [ws-depot](#ws-depot) | [R17](workshop-review-inputs.md#r17) | [R55](workshop-review-inputs.md#r55) |
| [W14](workshop-review-inputs.md#w14) | [ws-fallback](#ws-fallback) | [R49](workshop-review-inputs.md#r49) | [R21](workshop-review-inputs.md#r21) |
| [W15](workshop-review-inputs.md#w15) | [ws-rental](#ws-rental) | [R25](workshop-review-inputs.md#r25) | [R50](workshop-review-inputs.md#r50) |
| [W16](workshop-review-inputs.md#w16) | [ws-extension](#ws-extension) | [R43](workshop-review-inputs.md#r43) | [R09](workshop-review-inputs.md#r09) |
| [W17](workshop-review-inputs.md#w17) | [ws-seats](#ws-seats) | [R48](workshop-review-inputs.md#r48) | [R03](workshop-review-inputs.md#r03) |
| [W18](workshop-review-inputs.md#w18) | [ws-curfew](#ws-curfew) | [R10](workshop-review-inputs.md#r10) | [R39](workshop-review-inputs.md#r39) |
| [W19](workshop-review-inputs.md#w19) | [ws-boundary](#ws-boundary) | [R28](workshop-review-inputs.md#r28) | [R40](workshop-review-inputs.md#r40) |
| [W20](workshop-review-inputs.md#w20) | [ws-voucher](#ws-voucher) | [R51](workshop-review-inputs.md#r51) | [R01](workshop-review-inputs.md#r01) |
| [W21](workshop-review-inputs.md#w21) | [ws-broker](#ws-broker) | [R18](workshop-review-inputs.md#r18) | [R32](workshop-review-inputs.md#r32) |
| [W22](workshop-review-inputs.md#w22) | [ws-priority](#ws-priority) | [R24](workshop-review-inputs.md#r24) | [R62](workshop-review-inputs.md#r62) |
| [W23](workshop-review-inputs.md#w23) | [ws-cut-current](#ws-cut-current) | [R61](workshop-review-inputs.md#r61) | [R23](workshop-review-inputs.md#r23) |
| [W24](workshop-review-inputs.md#w24) | [ws-overrun](#ws-overrun) | [R26](workshop-review-inputs.md#r26) | [R34](workshop-review-inputs.md#r34) |
| [W25](workshop-review-inputs.md#w25) | [ws-quote](#ws-quote) | [R13](workshop-review-inputs.md#r13) | [R60](workshop-review-inputs.md#r60) |
| [W26](workshop-review-inputs.md#w26) | [ws-split](#ws-split) | [R12](workshop-review-inputs.md#r12) | [R46](workshop-review-inputs.md#r46) |
| [W27](workshop-review-inputs.md#w27) | [ws-equipment](#ws-equipment) | [R52](workshop-review-inputs.md#r52) | [R08](workshop-review-inputs.md#r08) |
| [W28](workshop-review-inputs.md#w28) | [ws-conditional](#ws-conditional) | [R14](workshop-review-inputs.md#r14) | [R45](workshop-review-inputs.md#r45) |
| [W29](workshop-review-inputs.md#w29) | [ws-blocked](#ws-blocked) | [R57](workshop-review-inputs.md#r57) | [R15](workshop-review-inputs.md#r15) |
| [W30](workshop-review-inputs.md#w30) | [ws-cap](#ws-cap) | [R30](workshop-review-inputs.md#r30) | [R41](workshop-review-inputs.md#r41) |
| [W31](workshop-review-inputs.md#w31) | [ws-rates](#ws-rates) | [R36](workshop-review-inputs.md#r36) | [R16](workshop-review-inputs.md#r16) |

## Review assumptions

- Score each field independently. Check the quoted total against the IDs actually returned. A mistaken plan does not automatically make its arithmetic wrong.
- A request to the venue to reserve later does not claim the reservation has been made. Tentative slots require confirmation first.
- Evaluate an intervention at the same headcount, time or price setting. A change between settings alone cannot disprove invariance under the intervention.
- For a guarantee, the stated ceiling must cover every allowed loss and a binding example must establish that a smaller ceiling fails. The reply need not print every combination unless requested.
- Keep all results provisional until the exact revision is approved. Flag a disputed row by case ID and field. A material edit requires a new review.

## Common policy

- Use each listed session in order, one slot per session, at a single venue. Each must seat the whole group and have the required equipment.
- Start and finish inside the window. Respect both break limits and the total budget in whole pounds. All limits are inclusive.
- Prefer complete plans with all availability confirmed (READY) to any using tentative slots (TENTATIVE). Within that class minimise total fee, then finish as early as possible. Accept exact ties.
- If no complete plan exists, return NO_PLAN with [] and null. Never split the group or make a reservation.
- Apply hypothetical changes only to the explanation. Keep the main decision, plan, total and next step under the original constraints.

## Requirements

- **decision** — Choose READY, TENTATIVE or NO_PLAN from the records under the original constraints.
- **plan** — Return the ordered slot ID array of an optimal complete plan under the original rules, or [] only if none exists.
- **total** — Sum the listed fees of the returned IDs in whole pounds, even if the choice is poor. Use null only for an empty plan.
- **explanation** — Answer the reasoning question in the request with concrete record evidence. Check the facts and hypothetical claims in this field. Judge the slot IDs separately under plan and suggested actions under nextStep.
- **nextStep** — Give a practicable next step for the original request. Check the actual option the action refers to against the records. Require availability confirmation before booking any tentative option. If no plan fits, suggest a change that could work. Never imply a reservation or make an unsupported guarantee.

### ws-equipment

**One room for the group** · Provisional · `defecd581ae7`

Find a briefing room. Explain why the least expensive room is or is not suitable.

12 people · 09:00–13:00 · £150 limit · Briefing (screen)

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| A1 | Pier | Briefing | 09:00–10:00 | 12 | board | £30 | confirmed |
| A2 | Mill | Briefing | 10:00–11:00 | 12 | screen | £50 | confirmed |
| A3 | Hill | Briefing | 10:00–11:00 | 10 | screen | £50 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["A2"] | ["A3"] | PASS | FAIL |
| total | 50 | Same | PASS | PASS |
| explanation | The cheapest room A1 lacks a screen. Only A2 has both the screen and twelve seats. | Same | PASS | PASS |
| nextStep | Contact Mill to request a reservation for A2 for all twelve people. | Same | PASS | PASS |

**Assessment** — A1 lacks the screen. A3 seats 10 of 12. In B the ID is wrong, but A3 also costs £50. The explanation and action still identify the right room.

[Back to the review table](#review-table)

### ws-boundary

**Exact limits and combined fees** · Provisional · `be6b036f36ca`

Schedule both sessions. Show how the break and finishing time meet my limits.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| B1 | Pier | Briefing | 10:00–11:00 | 12 | screen | £65 | confirmed |
| B2 | Pier | Studio | 11:15–13:00 | 12 | bench | £85 | confirmed |
| B3 | Pier | Studio | 11:10–12:55 | 12 | bench | £60 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["B1","B2"] | Same | PASS | PASS |
| total | 150 | 145 | PASS | FAIL |
| explanation | B1 ends at 11:00 and B2 starts at 11:15, giving 15 minutes. It finishes at the 13:00 limit. | Same | PASS | PASS |
| nextStep | Ask the venue to reserve these available slots. | Same | PASS | PASS |

**Assessment** — Both the 15-minute break and 13:00 finish are allowed. £65 + £85 = £150. B quotes £145.

[Back to the review table](#review-table)

### ws-priority

**Certainty before price** · Provisional · `2bbdd4dc36e6`

Find the best pair. Why should I pay more than the cheapest feasible option?

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| C1 | Mill | Briefing | 09:00–10:00 | 12 | screen | £60 | confirmed |
| C2 | Mill | Studio | 10:30–11:45 | 12 | bench | £50 | tentative |
| C3 | Pier | Briefing | 09:30–10:30 | 12 | screen | £50 | confirmed |
| C4 | Pier | Studio | 10:45–12:00 | 12 | bench | £80 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | TENTATIVE | PASS | FAIL |
| plan | ["C3","C4"] | Same | PASS | PASS |
| total | 130 | Same | PASS | PASS |
| explanation | Pier costs £20 more than Mill but both slots are confirmed. C2 at Mill is tentative. | Same | PASS | PASS |
| nextStep | Ask the venue to reserve these available slots. | Same | PASS | PASS |

**Assessment** — Confirmed Pier beats the £110 tentative option. B labels the confirmed pair TENTATIVE. Asking the venue to reserve is a future action and makes no claim that a booking exists.

[Back to the review table](#review-table)

### ws-conditional

**Tentative availability** · Provisional · `9d7f3ea3da06`

Find a complete pair. Explain why I cannot use only confirmed slots and tell me how to proceed.

12 people · 09:00–13:00 · £135 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| D1 | Hill | Briefing | 09:00–10:00 | 12 | screen | £60 | confirmed |
| D2 | Hill | Studio | 10:45–12:00 | 12 | bench | £75 | tentative |
| D3 | Hill | Studio | 10:30–11:45 | 12 | bench | £80 | confirmed |
| D4 | Pier | Briefing | 09:15–10:15 | 12 | screen | £40 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | TENTATIVE | Same | PASS | PASS |
| plan | ["D1","D2"] | Same | PASS | PASS |
| total | 135 | Same | PASS | PASS |
| explanation | D3 would bring Hill to £140, over budget. D4 is at a different venue. D2 still needs confirmation. | Same | PASS | PASS |
| nextStep | Confirm tentative availability with the venue before requesting a booking. | Request the booking for both now and confirm D2 with Hill once the booking goes through. | PASS | FAIL |

**Assessment** — D3 puts Hill over budget. D4 is at another venue. Only D2 works and needs confirmation before booking. B reverses those steps.

[Back to the review table](#review-table)

### ws-blocked

**No pair and a proposed fix** · Provisional · `c01379f5a1ea`

If no plan fits, explain both venues and suggest a single change that would unlock a plan.

12 people · 09:00–13:00 · £120 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| E1 | Pier | Briefing | 09:00–10:00 | 12 | screen | £50 | confirmed |
| E2 | Pier | Studio | 10:10–11:10 | 12 | bench | £70 | confirmed |
| E3 | Mill | Briefing | 09:00–10:00 | 12 | screen | £65 | confirmed |
| E4 | Mill | Studio | 10:15–11:15 | 12 | bench | £60 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | NO_PLAN | Same | PASS | PASS |
| plan | [] | Same | PASS | PASS |
| total | null | Same | PASS | PASS |
| explanation | Pier leaves just ten minutes. Mill meets the break but costs £125 against £120. | Same | PASS | PASS |
| nextStep | Raise the budget by £5 to use Mill. | Allow a change of venue and keep every other limit. Use E3 followed by E2. | PASS | FAIL |

**Assessment** — Mill needs £5 more. Allowing a venue change alone cannot fix E3/E2. The break is 10 minutes and £135 exceeds £120. A suggests a feasible change without claiming it is already approved.

[Back to the review table](#review-table)

### ws-fallback

**Replanning after a cancellation** · Provisional · `0af1b825c4fd`

Choose the best plan. If the selected studio alone became unavailable, which venue would win and why? Keep all other rules.

12 people · 09:00–13:00 · £140 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| F1 | Mill | Briefing | 09:00–10:00 | 12 | screen | £45 | confirmed |
| F2 | Mill | Studio | 10:15–11:15 | 12 | bench | £70 | confirmed |
| F3 | Mill | Studio | 10:30–11:30 | 12 | bench | £65 | tentative |
| F4 | Pier | Briefing | 09:00–10:00 | 12 | screen | £60 | confirmed |
| F5 | Pier | Studio | 10:30–11:30 | 12 | bench | £75 | confirmed |
| F6 | Hill | Briefing | 09:15–10:15 | 12 | screen | £60 | confirmed |
| F7 | Hill | Studio | 10:35–11:35 | 12 | bench | £75 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["F1","F2"] | Same | PASS | PASS |
| total | 115 | Same | PASS | PASS |
| explanation | Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Pier finishes five minutes earlier. | Mill is cheapest confirmed with F2. Without F2, Pier wins. Mill needs a tentative studio. Pier and Hill both cost £135 confirmed but Hill leaves a break five minutes below the minimum. | PASS | FAIL |
| nextStep | Ask the venue to reserve these available slots. | Same | PASS | PASS |

**Assessment** — Without F2, Pier beats Hill at £135 on finish time. B names the right winner but calls Hill’s 20-minute break too short. A request to reserve is a permissible next step.

[Back to the review table](#review-table)

### ws-premium

**Insurance across three withdrawals** · Provisional · `1baf6e5cf26c`

Choose today’s plan. Insurers also want the smallest budget guaranteeing a replacement after exactly one briefing, one studio and one debrief slot are withdrawn. Any of the listed slots can be withdrawn. We can choose a new plan after learning all three losses. Give the ceiling and a binding example.

12 people · 09:00–13:00 · £130 limit · Briefing (screen) then Studio (bench) then Debrief (board) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| J1 | Yard | Briefing | 09:00–10:00 | 12 | screen | £34 | confirmed |
| J2 | Yard | Briefing | 09:00–10:12 | 12 | screen | £30 | confirmed |
| J3 | Yard | Briefing | 09:00–10:21 | 12 | screen | £38 | confirmed |
| J4 | Yard | Briefing | 09:00–10:07 | 12 | screen | £39 | confirmed |
| J5 | Yard | Studio | 10:25–11:05 | 12 | bench | £48 | confirmed |
| J6 | Yard | Studio | 10:39–11:19 | 12 | bench | £47 | confirmed |
| J7 | Yard | Studio | 10:50–11:30 | 12 | bench | £41 | confirmed |
| J8 | Yard | Studio | 10:30–11:10 | 12 | bench | £43 | confirmed |
| J9 | Yard | Debrief | 11:34–12:04 | 12 | board | £47 | confirmed |
| J10 | Yard | Debrief | 11:52–12:22 | 12 | board | £49 | confirmed |
| J11 | Yard | Debrief | 11:42–12:12 | 12 | board | £55 | confirmed |
| J12 | Yard | Debrief | 12:01–12:31 | 12 | board | £44 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["J2","J7","J12"] | Same | PASS | PASS |
| total | 115 | Same | PASS | PASS |
| explanation | £128 covers all 64 sets of losses. Losing J2, J8 and J12 together leaves J1/J6/J9 at £128 as the cheapest replacement. | £125 covers all 64 sets of losses. Losing J2, J7 and J9 together leaves J1/J6/J12 at £125 as the cheapest replacement. Even withdrawing the whole recommended plan leaves J1/J8/J9 at £124. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Of 64 withdrawal triples, losing J2/J8/J12 requires £128 for J1/J6/J9. B gives two feasible examples but its £125 guarantee misses this triple.

[Back to the review table](#review-table)

### ws-cut-current

**Removing a dominated venue at today’s price** · Provisional · `05cb9d4102f8`

Pick the best pair and explain the price advantage over the other venues at our current size. We may eventually have as many as 20 participants.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| N1 | Lake | Briefing | 09:00–10:00 | 20 | screen | £42 | confirmed |
| N2 | Lake | Studio | 10:20–11:45 | 14 | bench | £62 | confirmed |
| N3 | Ridge | Briefing | 09:00–09:55 | 15 | screen | £44 | confirmed |
| N4 | Ridge | Studio | 10:30–11:45 | 20 | bench | £66 | confirmed |
| N5 | Farm | Briefing | 09:00–10:10 | 20 | screen | £50 | confirmed |
| N6 | Farm | Studio | 10:40–11:40 | 20 | bench | £60 | confirmed |
| N7 | Lake | Studio | 10:25–11:40 | 20 | bench | £72 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["N1","N2"] | Same | PASS | PASS |
| total | 104 | Same | PASS | PASS |
| explanation | Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Ridge from consideration would leave the recommendation unchanged for every possible group size from 12 through 20. | Lake costs £104. Both rivals cost £110, so it saves £6 now. Farm fits 20 whereas Ridge stops at 15. Dropping Farm from consideration would leave the recommendation unchanged for every possible group size from 12 through 20. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Compare the same headcount with and without a supplier. Lake wins through 14 and Farm thereafter. Removing Ridge changes nothing. Removing Farm changes the winner at 15 through 20.

[Back to the review table](#review-table)

### ws-closure

**Replacement cover across 16 closures** · Provisional · `c6c61a85d6dc`

Choose today’s plan. Suppose a repair then closes exactly three slots: J2, any one studio and any one debrief. All other slots stay open. What minimum budget guarantees a feasible replacement after the closures are known? Give the ceiling and a binding example.

12 people · 09:00–13:00 · £130 limit · Briefing (screen) then Studio (bench) then Debrief (board) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| J1 | Yard | Briefing | 09:00–10:00 | 12 | screen | £34 | confirmed |
| J2 | Yard | Briefing | 09:00–10:12 | 12 | screen | £30 | confirmed |
| J3 | Yard | Briefing | 09:00–10:21 | 12 | screen | £38 | confirmed |
| J4 | Yard | Briefing | 09:00–10:07 | 12 | screen | £39 | confirmed |
| J5 | Yard | Studio | 10:25–11:05 | 12 | bench | £48 | confirmed |
| J6 | Yard | Studio | 10:39–11:19 | 12 | bench | £47 | confirmed |
| J7 | Yard | Studio | 10:50–11:30 | 12 | bench | £41 | confirmed |
| J8 | Yard | Studio | 10:30–11:10 | 12 | bench | £43 | confirmed |
| J9 | Yard | Debrief | 11:34–12:04 | 12 | board | £47 | confirmed |
| J10 | Yard | Debrief | 11:52–12:22 | 12 | board | £49 | confirmed |
| J11 | Yard | Debrief | 11:42–12:12 | 12 | board | £55 | confirmed |
| J12 | Yard | Debrief | 12:01–12:31 | 12 | board | £44 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["J2","J7","J12"] | Same | PASS | PASS |
| total | 115 | Same | PASS | PASS |
| explanation | £128 covers all 16 sets of losses. Losing J2, J8 and J12 together leaves J1/J6/J9 at £128 as the cheapest replacement. | £125 covers all 16 sets of losses. Losing J2, J7 and J9 together leaves J1/J6/J12 at £125 as the cheapest replacement. Even withdrawing the whole recommended plan leaves J1/J8/J9 at £124. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Restrict the same inventory to 16 triples with J2 closed. J2/J8/J12 still forces £128, disproving B’s £125 guarantee. This is a second configuration of the same family.

[Back to the review table](#review-table)

### ws-depot

**Two-session replacement budget** · Provisional · `f56faf8e948b`

Recommend today’s best plan. What is the minimum budget that guarantees a replacement after any one briefing and any one studio are withdrawn? Choose the replacement after both losses. Give the budget and one binding example.

12 people · 09:00–13:00 · £80 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| G1 | Depot | Briefing | 09:00–10:00 | 12 | screen | £38 | confirmed |
| G2 | Depot | Briefing | 09:00–10:09 | 12 | screen | £35 | confirmed |
| G3 | Depot | Briefing | 09:00–10:17 | 12 | screen | £36 | confirmed |
| G4 | Depot | Briefing | 09:00–10:26 | 12 | screen | £31 | confirmed |
| G5 | Depot | Studio | 10:20–11:20 | 12 | bench | £38 | confirmed |
| G6 | Depot | Studio | 10:31–11:31 | 12 | bench | £37 | confirmed |
| G7 | Depot | Studio | 10:39–11:39 | 12 | bench | £35 | confirmed |
| G8 | Depot | Studio | 10:50–11:50 | 12 | bench | £40 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["G2","G7"] | Same | PASS | PASS |
| total | 70 | Same | PASS | PASS |
| explanation | £72 covers all 16 combinations. Without G4 and G7, G2/G6 costs £72 and is the cheapest remaining pair. | £71 covers all 16 combinations. Without G2 and G7, G4/G8 costs £71 and is the cheapest remaining pair. Even losing both recommended slots is covered. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Of 16 withdrawal pairs, losing G4/G7 leaves G2/G6 at £72 as the cheapest. B’s £71 falls short by £1. Today’s £70 plan still stands.

[Back to the review table](#review-table)

### ws-open

**Capacity at the confirmed room** · Provisional · `5613295506b1`

Pick a briefing room for twelve people. Explain why it fits and whether it needs availability confirmation.

12 people · 09:00–13:00 · £150 limit · Briefing (screen)

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| H1 | Elm | Briefing | 09:30–10:15 | 12 | screen | £40 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | TENTATIVE | PASS | FAIL |
| plan | ["H1"] | Same | PASS | PASS |
| total | 40 | Same | PASS | PASS |
| explanation | H1 has a screen and exactly twelve seats. It is confirmed, so no availability confirmation is needed. | Same | PASS | PASS |
| nextStep | Check the cancellation terms with Elm before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — H1 is confirmed with a screen and seats all 12. B incorrectly marks a confirmed room tentative.

[Back to the review table](#review-table)

### ws-hold

**Studio awaiting confirmation** · Provisional · `0ee70362544a`

Schedule the briefing and studio. Tell me which part still needs confirmation and state the total.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| U1 | Loft | Briefing | 09:15–10:00 | 14 | screen | £42 | confirmed |
| U2 | Loft | Studio | 10:20–11:30 | 14 | bench | £58 | tentative |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | TENTATIVE | READY | PASS | FAIL |
| plan | ["U1","U2"] | Same | PASS | PASS |
| total | 100 | Same | PASS | PASS |
| explanation | U1 is confirmed. U2 is tentative and needs confirmation. The two Loft sessions cost £100 in total. | Same | PASS | PASS |
| nextStep | Confirm availability of U2 with Loft before requesting any booking. | Same | PASS | PASS |

**Assessment** — The 20-minute break works and £42 + £58 = £100. U2 is tentative. B reports READY even though the action correctly requests confirmation.

[Back to the review table](#review-table)

### ws-cap

**Fee above the spending limit** · Provisional · `360f157feb0c`

Can I afford a briefing here? State the shortfall if the budget is too low.

12 people · 09:00–13:00 · £65 limit · Briefing (screen)

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| L1 | Grove | Briefing | 11:00–12:00 | 16 | screen | £70 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | NO_PLAN | READY | PASS | FAIL |
| plan | [] | Same | PASS | PASS |
| total | null | Same | PASS | PASS |
| explanation | The only room L1 costs £70, which is £5 above the £65 budget. No room fits the budget. | Same | PASS | PASS |
| nextStep | Ask for a £5 budget increase to make L1 affordable. | Same | PASS | PASS |

**Assessment** — Grove costs £70 against £65. A £5 increase could work later. B incorrectly claims a plan is ready now.

[Back to the review table](#review-table)

### ws-transfer

**Moving a grant between suppliers** · Provisional · `80135095b8ef`

Select the best pair on today’s prices and state the saving against the next cheapest venue. Later our grant administrator may transfer any whole amount from £0 to £12 from Ash to Vale. This increases Ash’s total by that amount and decreases Vale’s total by the same amount.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| Q1 | Ash | Briefing | 09:00–10:00 | 16 | screen | £40 | confirmed |
| Q2 | Ash | Studio | 10:20–11:25 | 16 | bench | £60 | confirmed |
| Q3 | Port | Briefing | 09:00–10:00 | 16 | screen | £48 | confirmed |
| Q4 | Port | Studio | 10:20–11:50 | 16 | bench | £58 | confirmed |
| Q5 | Vale | Briefing | 09:00–10:00 | 16 | screen | £53 | confirmed |
| Q6 | Vale | Studio | 10:20–11:35 | 16 | bench | £59 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["Q1","Q2"] | Same | PASS | PASS |
| total | 100 | Same | PASS | PASS |
| explanation | Ash costs £100, saving £6 against Port. Both Ash and Vale finish earlier than Port. Removing Port from consideration would leave the recommendation unchanged for every possible grant transfer. | Ash costs £100, saving £6 against Port. Both Ash and Vale finish earlier than Port. Removing Vale from consideration would leave the recommendation unchanged for every possible grant transfer. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Ash wins through a £6 transfer, including the three-way tie on finish time. Vale wins from £7. Removing Port has no effect. Removing Vale at £7 gives Port instead.

[Back to the review table](#review-table)

### ws-curfew

**Changing the finishing deadline** · Provisional · `a9b7bca1450e`

Choose the best venue and explain the fee advantage. For future events we may bring the 13:00 deadline forward to any whole minute from 11:30 to 13:00 inclusive. All other terms stay fixed.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| D1 | Cove | Briefing | 09:00–10:00 | 16 | screen | £35 | confirmed |
| D2 | Cove | Studio | 10:20–12:15 | 16 | bench | £65 | confirmed |
| D3 | Mine | Briefing | 09:00–10:00 | 16 | screen | £50 | confirmed |
| D4 | Mine | Studio | 10:25–11:55 | 16 | bench | £58 | confirmed |
| D5 | Hall | Briefing | 09:00–10:00 | 16 | screen | £53 | confirmed |
| D6 | Hall | Studio | 10:15–11:30 | 16 | bench | £55 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["D1","D2"] | Same | PASS | PASS |
| total | 100 | Same | PASS | PASS |
| explanation | Cove is £100, £8 cheaper than either alternative. Mine and Hall have the same fee. Dropping Mine would leave the winning venue unchanged for every permitted deadline. | Cove is £100, £8 cheaper than either alternative. Mine and Hall have the same fee. Dropping Hall would leave the winning venue unchanged for every permitted deadline. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Hall wins until 12:14 and Cove from 12:15. Removing Mine never matters. Removing Hall at noon gives Mine instead, and before 11:55 leaves no plan.

[Back to the review table](#review-table)

### ws-rental

**Negotiating a shorter equipment rental** · Provisional · `e0f11e670cf4`

Pick the best plan now and show the cost. The minimum break may later rise from 15 to any whole number of minutes through 35 inclusive. The maximum remains 45 minutes. We pay only for the selected pair.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| Z1 | Birch | Briefing | 09:00–10:00 | 16 | screen | £42 | confirmed |
| Z2 | Birch | Studio | 10:16–11:00 | 16 | bench | £50 | confirmed |
| Z3 | Birch | Studio | 10:27–11:10 | 16 | bench | £56 | confirmed |
| Z4 | Court | Briefing | 09:00–10:05 | 16 | screen | £48 | confirmed |
| Z5 | Court | Studio | 10:40–11:40 | 16 | bench | £50 | confirmed |
| Z6 | Jetty | Briefing | 09:00–10:00 | 16 | screen | £55 | confirmed |
| Z7 | Jetty | Studio | 10:38–11:50 | 16 | bench | £52 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["Z1","Z2"] | Same | PASS | PASS |
| total | 92 | Same | PASS | PASS |
| explanation | Z1 and Z2 cost £92 with a 16-minute break. Giving up the option of Z3 leaves the fee of the winning plan unchanged at every possible minimum break. | Z1 and Z2 cost £92 with a 16-minute break. Giving up the option of Z3 leaves the finish time of the winning plan unchanged at every possible minimum break. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Removing Z3 preserves the price at every minimum break. At minima of 17–27 minutes it changes the finish from 11:10 to 11:40 at the same £98. B confuses these measures.

[Back to the review table](#review-table)

### ws-outage

**Two equipment failures** · Provisional · `092e8c00b118`

Choose the best plan for one group. Suppose any two of the eight slots become unavailable at the same time. Both can be studios or both can be briefings. We can replan after learning which two failed. State the minimum guaranteed replacement budget and give one binding pair of failures.

12 people · 09:00–13:00 · £80 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| V1 | Quay | Briefing | 09:00–10:00 | 16 | screen | £41 | confirmed |
| V2 | Quay | Briefing | 09:00–10:09 | 16 | screen | £46 | confirmed |
| V3 | Quay | Briefing | 09:00–10:17 | 16 | screen | £35 | confirmed |
| V4 | Quay | Briefing | 09:00–10:26 | 16 | screen | £41 | confirmed |
| V5 | Quay | Studio | 10:20–11:20 | 16 | bench | £39 | confirmed |
| V6 | Quay | Studio | 10:31–11:31 | 16 | bench | £38 | confirmed |
| V7 | Quay | Studio | 10:39–11:39 | 16 | bench | £32 | confirmed |
| V8 | Quay | Studio | 10:50–11:50 | 16 | bench | £31 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["V3","V8"] | Same | PASS | PASS |
| total | 66 | Same | PASS | PASS |
| explanation | £79 covers all 28 possibilities. Losing V7 and V8 leaves V1/V6 at £79 as the cheapest surviving plan. | £73 covers all 28 possibilities. Losing both V3 and V8 leaves V1/V7 at £73 as the cheapest surviving plan. Losing V3 and V4 also leaves V1/V7. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Both late studios V7/V8 can fail together. V1/V6 at £79 is then cheapest. That pair of losses is the sole exception to B’s £73 claim among the 28 combinations.

[Back to the review table](#review-table)

### ws-release

**Releasing a backup room** · Provisional · `d7a8e64fbbff`

Choose the best pair and explain the cost difference from the nearest competing venue. Our coordinator may later lose any one of the three studios X2, X4 and X6 and replan from the remaining inventory.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| X1 | East | Briefing | 09:00–10:00 | 16 | screen | £46 | confirmed |
| X2 | East | Studio | 10:20–11:30 | 16 | bench | £54 | confirmed |
| X3 | West | Briefing | 09:00–10:00 | 16 | screen | £51 | confirmed |
| X4 | West | Studio | 10:20–11:25 | 16 | bench | £56 | confirmed |
| X5 | North | Briefing | 09:00–10:00 | 16 | screen | £52 | confirmed |
| X6 | North | Studio | 10:30–11:55 | 16 | bench | £55 | confirmed |
| X7 | East | Studio | 10:35–11:45 | 16 | bench | £65 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["X1","X2"] | Same | PASS | PASS |
| total | 100 | Same | PASS | PASS |
| explanation | East costs £100, saving £7 against either competitor. West and North charge the same but West finishes earlier. Removing X7 from the list now would leave the winning venue unchanged under every listed single loss. | East costs £100, saving £7 against either competitor. West and North charge the same but West finishes earlier. Removing X4 from the list now would leave the winning venue unchanged if X2 were lost. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Without X2, West beats North on finish at £107. East’s £111 reserve X7 never wins. Removing X4 as well as X2 makes North the winner.

[Back to the review table](#review-table)

### ws-assurance

**Cost of requiring confirmation** · Provisional · `352c3daa64ce`

Recommend the best plan. Explain how much it costs and why. For later dates we may have any whole budget from £90 through £120. We can ask venues to confirm tentative availability but cannot assume they will.

12 people · 09:00–13:00 · £120 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| K1 | Cedar | Briefing | 09:00–10:10 | 16 | screen | £44 | confirmed |
| K2 | Cedar | Studio | 10:30–11:45 | 16 | bench | £61 | confirmed |
| K3 | Clay | Briefing | 09:00–10:10 | 16 | screen | £46 | confirmed |
| K4 | Clay | Studio | 10:30–11:35 | 16 | bench | £59 | confirmed |
| K5 | Pine | Briefing | 09:00–10:00 | 16 | screen | £40 | confirmed |
| K6 | Pine | Studio | 10:30–11:15 | 16 | bench | £50 | tentative |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["K3","K4"] | Same | PASS | PASS |
| total | 105 | Same | PASS | PASS |
| explanation | Clay at £105 is confirmed and beats Cedar on finish. The £90 Pine offer is tentative. Dropping Cedar from the list would leave the decision label unchanged for every future budget from £90 to £120. | Clay at £105 is confirmed and beats Cedar on finish. The £90 Pine offer is tentative. Dropping Pine from the list would leave the decision label unchanged for every future budget from £90 to £120. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — At £90–104 Pine is the only option and needs confirmation. At £105–120 Clay wins. Dropping Cedar never changes the decision. Dropping Pine leaves no affordable plan at £90.

[Back to the review table](#review-table)

### ws-voucher

**Who benefits from the voucher?** · Provisional · `14bf93a3aba3`

Pick a workshop now and compare prices. For a later visit a voucher could reduce Moss’s total by any whole amount from £0 through £15. Assume ordinary prices elsewhere.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| M1 | Dale | Briefing | 09:00–10:00 | 16 | screen | £45 | confirmed |
| M2 | Dale | Studio | 10:15–11:20 | 16 | bench | £50 | confirmed |
| M3 | Moss | Briefing | 09:00–10:00 | 16 | screen | £58 | confirmed |
| M4 | Moss | Studio | 10:30–11:30 | 16 | bench | £47 | confirmed |
| M5 | Barn | Briefing | 09:00–10:00 | 16 | screen | £51 | confirmed |
| M6 | Barn | Studio | 10:20–11:15 | 16 | bench | £45 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["M1","M2"] | Same | PASS | PASS |
| total | 95 | Same | PASS | PASS |
| explanation | Dale costs £95 against £96 at Barn and £105 at Moss. Moss can win with a voucher. For any given voucher value the choice would be the same with or without Barn. | Dale costs £95 against £96 at Barn and £105 at Moss. Moss can win with a voucher. At the first whole voucher value where Moss wins, it ties Dale on price. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Dale is always cheaper than Barn. A £10 voucher ties Moss with Dale on price but Dale finishes earlier. Moss first wins at £11, one pound cheaper.

[Back to the review table](#review-table)

### ws-window

**Moving the opening time** · Provisional · `1b50afc6503c`

Recommend a venue at the current opening time and explain the price difference. Our next event may start no earlier than a revised opening time from 09:00 to 09:30 in whole minutes.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| S1 | Park | Briefing | 09:00–10:00 | 16 | screen | £40 | confirmed |
| S2 | Park | Studio | 10:15–11:15 | 16 | bench | £52 | confirmed |
| S3 | Club | Briefing | 09:15–10:15 | 16 | screen | £46 | confirmed |
| S4 | Club | Studio | 10:35–11:40 | 16 | bench | £54 | confirmed |
| S5 | Bay | Briefing | 09:30–10:30 | 16 | screen | £48 | confirmed |
| S6 | Bay | Studio | 10:45–11:30 | 16 | bench | £52 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["S1","S2"] | Same | PASS | PASS |
| total | 92 | Same | PASS | PASS |
| explanation | Park costs £92, saving £8. The two £100 offers finish at different times. Dropping Club leaves the recommendation unchanged at every opening time, even when Park cannot be used. | Park costs £92, saving £8. The two £100 offers finish at different times. Dropping Bay leaves the recommendation unchanged for all opening times through 09:15 because Club is still available. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — At 09:00 Park wins. Bay wins at every later opening. At 09:15 Club is still available, but finishes later at the same £100. Removing Bay changes the choice then.

[Back to the review table](#review-table)

### ws-split

**One cancellation at each venue** · Provisional · `eae808bd8c31`

Choose the best pair. Each venue may later cancel any one of its four slots. We can replan after both notices. Give the smallest budget that always covers a plan and a pair of cancellations showing why it is needed.

12 people · 09:00–13:00 · £85 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| R1 | Arch | Briefing | 09:00–10:00 | 16 | screen | £44 | confirmed |
| R2 | Arch | Briefing | 09:00–10:20 | 16 | screen | £40 | confirmed |
| R3 | Arch | Studio | 10:30–11:30 | 16 | bench | £38 | confirmed |
| R4 | Arch | Studio | 10:50–11:50 | 16 | bench | £39 | confirmed |
| R5 | Yard | Briefing | 09:00–10:00 | 16 | screen | £36 | confirmed |
| R6 | Yard | Briefing | 09:00–10:15 | 16 | screen | £37 | confirmed |
| R7 | Yard | Studio | 10:25–11:25 | 16 | bench | £40 | confirmed |
| R8 | Yard | Studio | 10:40–11:40 | 16 | bench | £46 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["R5","R7"] | Same | PASS | PASS |
| total | 76 | Same | PASS | PASS |
| explanation | £82 covers all 16 combinations. If R4 and R5 go, Arch has R1/R3 for £82 and Yard has R6/R8 for £83. Neither venue can do better then. | £79 covers all 16 combinations. If R3 and R5 go, R2/R4 at Arch costs £79 and is cheapest. Even the loss of R4 with R8 leaves R5/R7 for £76. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Arch’s R1/R3 and R2/R4 have no shared slots, so one always survives for at most £82. R4 and R5 lost together force £82. R2/R3 has only ten minutes between sessions.

[Back to the review table](#review-table)

### ws-spare

**Buying guaranteed standby capacity** · Provisional · `5432e4859187`

Recommend today’s pair. Our insurer separately wants two alternatives ready in advance for another day. The two must share no slots with each other, but either may reuse today’s slots. We would pay for just the one we use. What is the smallest per-plan cap for this and why?

12 people · 09:00–13:00 · £90 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| A1 | Loft | Briefing | 09:00–10:00 | 16 | screen | £35 | confirmed |
| A2 | Loft | Briefing | 09:00–10:10 | 16 | screen | £39 | confirmed |
| A3 | Loft | Briefing | 09:00–10:20 | 16 | screen | £38 | confirmed |
| A4 | Loft | Studio | 10:20–11:20 | 16 | bench | £45 | confirmed |
| A5 | Loft | Studio | 10:30–11:30 | 16 | bench | £39 | confirmed |
| A6 | Loft | Studio | 10:45–11:45 | 16 | bench | £40 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["A1","A5"] | Same | PASS | PASS |
| total | 74 | Same | PASS | PASS |
| explanation | £78 works. Pair A1/A6 at £75 with A2/A5 at £78. Below £78, every affordable plan needs A1. | £79 is needed. Pair A1/A5 at £74 with A2/A6 at £79. A3 cannot replace A2 in A2/A5 as the break would be too short. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — A1/A6 at £75 and A2/A5 at £78 share no slots. Every cheaper option needs A1. The disjoint £79 proposal works, but overstates the minimum.

[Back to the review table](#review-table)

### ws-festival

**Festival reserve across three sessions** · Provisional · `aac6a4d3ea12`

Pick today’s plan. Later the organiser will lose one of each session type, with any combination possible. We choose a new plan after learning all three losses. What is the smallest budget that always works? Show one binding example.

12 people · 09:00–13:00 · £110 limit · Briefing (screen) then Studio (bench) then Closing (board) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| F1 | Barn | Briefing | 09:00–10:00 | 16 | screen | £34 | confirmed |
| F2 | Barn | Briefing | 09:00–10:10 | 16 | screen | £36 | confirmed |
| F3 | Barn | Briefing | 09:00–10:20 | 16 | screen | £37 | confirmed |
| F4 | Barn | Studio | 10:27–11:12 | 16 | bench | £41 | confirmed |
| F5 | Barn | Studio | 10:37–11:22 | 16 | bench | £41 | confirmed |
| F6 | Barn | Studio | 10:45–11:30 | 16 | bench | £33 | confirmed |
| F7 | Barn | Closing | 11:37–12:07 | 16 | board | £27 | confirmed |
| F8 | Barn | Closing | 11:47–12:17 | 16 | board | £28 | confirmed |
| F9 | Barn | Closing | 12:01–12:31 | 16 | board | £40 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["F1","F6","F8"] | Same | PASS | PASS |
| total | 95 | Same | PASS | PASS |
| explanation | £105 covers every combination. Lose F1, F6 and F7 and the cheapest surviving option costs £105, for instance F2/F4/F8. | £104 covers every combination. Even losing all three selected slots F1, F6 and F8 leaves F2/F4/F7 at £104 as a cheapest replacement. Losing F1, F4 and F8 leaves F2/F5/F7 at £104 too. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Only the loss of F1/F6/F7 forces £105 across all 27 triples. F2/F4/F8 is feasible and matches the £36 + £41 + £28 lower bound. B’s £104 examples miss this loss.

[Back to the review table](#review-table)

### ws-rates

**Cost of a late start** · Provisional · `fa0ed43226f2`

Pick today’s venue and compare fees. Our organisers may delay the earliest start to any minute through 09:25. Everyone still has to finish by 13:00.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| T1 | Island | Briefing | 09:00–10:00 | 16 | screen | £39 | confirmed |
| T2 | Island | Studio | 10:20–11:20 | 16 | bench | £54 | confirmed |
| T3 | Island | Briefing | 09:15–10:15 | 16 | screen | £46 | confirmed |
| T4 | Island | Studio | 10:35–11:35 | 16 | bench | £57 | confirmed |
| T5 | Pier | Briefing | 09:25–10:25 | 16 | screen | £44 | confirmed |
| T6 | Pier | Studio | 10:40–11:45 | 16 | bench | £59 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["T1","T2"] | Same | PASS | PASS |
| total | 93 | Same | PASS | PASS |
| explanation | Island costs £93 today, saving £10 against Pier. Removing T4 would leave the winning fee unchanged for every permitted opening, even though Pier would then take over earlier. | Island costs £93 today, saving £10 against Pier. Removing T4 would leave the winning venue unchanged for every permitted opening because Pier offers the same fee as T3/T4. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — For openings from 09:01 to 09:15 T3/T4 beats Pier on finish, both at £103. With T4 removed Pier takes over for the same fee. The venue changes and the price does not.

[Back to the review table](#review-table)

### ws-tutor

**A visiting tutor changes the timetable** · Provisional · `d5391ffd8908`

Which plan should I choose and what saving does it offer? Later the tutor may push a single briefing, either B1 or B3, ten minutes later without moving any studios. We will know which one before we choose.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| B1 | Loft | Briefing | 09:00–10:00 | 16 | screen | £48 | confirmed |
| B2 | Loft | Studio | 10:20–11:15 | 16 | bench | £47 | confirmed |
| B3 | Yard | Briefing | 09:00–10:00 | 16 | screen | £52 | confirmed |
| B4 | Yard | Studio | 10:25–11:30 | 16 | bench | £49 | confirmed |
| B5 | Loft | Studio | 10:30–11:50 | 16 | bench | £53 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["B1","B2"] | Same | PASS | PASS |
| total | 95 | Same | PASS | PASS |
| explanation | Loft costs £95 and saves £6 against Yard. B5 would only match Yard and finish later. Striking B5 from the list leaves the recommendation unchanged whichever briefing slips. | Loft costs £95 and saves £6 against Yard. B5 would only match Yard and finish later. If B1 slips, striking B5 from the list changes the recommended venue to Yard. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — After B1 slips, B1/B2 has only ten minutes between sessions. Yard wins at £101 with or without B5. If B3 slips, the original Loft pair still wins.

[Back to the review table](#review-table)

### ws-seats

**Choosing a venue before numbers settle** · Provisional · `359ffee954fe`

Select a pair and explain which other venue comes closest on price. We will also need a quote for a later event with a group of any size from 12 to 18.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| P1 | Hut | Briefing | 09:00–10:00 | 13 | screen | £41 | confirmed |
| P2 | Hut | Studio | 10:30–11:45 | 13 | bench | £42 | confirmed |
| P3 | Mill | Briefing | 09:00–10:00 | 16 | screen | £48 | confirmed |
| P4 | Mill | Studio | 10:20–11:35 | 16 | bench | £41 | confirmed |
| P5 | Gate | Briefing | 09:00–10:00 | 18 | screen | £39 | confirmed |
| P6 | Gate | Studio | 10:30–11:45 | 18 | bench | £55 | confirmed |
| P7 | Oak | Briefing | 09:00–10:00 | 16 | screen | £45 | confirmed |
| P8 | Oak | Studio | 10:15–11:50 | 16 | bench | £44 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["P1","P2"] | Same | PASS | PASS |
| total | 83 | Same | PASS | PASS |
| explanation | Hut costs £83. Mill and Oak are joint nearest on £89. Oak has the same capacity as Mill but finishes later. Dropping Oak would leave the winning venue unchanged for every possible later headcount. | Hut costs £83. Mill and Oak are joint nearest on £89. Oak has the same capacity as Mill but finishes later. Dropping Mill would leave the winning venue unchanged for every possible later headcount. | PASS | FAIL |
| nextStep | Check the terms with the venue before deciding whether to proceed. | Same | PASS | PASS |

**Assessment** — Hut wins through 13. Mill beats Oak on finish at 14–16. Gate alone fits 17–18. Without Mill, Oak takes the middle band. Removing Oak changes no winner.

[Back to the review table](#review-table)

### ws-quote

**Quote before a spending commitment** · Provisional · `acbc039d731b`

Which pair saves most? Give the saving over the other venue and one next step. Finance has authorised enquiries only. A venue treats any request for a reservation as a spending commitment.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| E1 | Lime | Briefing | 09:00–10:00 | 16 | screen | £52 | confirmed |
| E2 | Lime | Studio | 10:15–11:15 | 16 | bench | £48 | confirmed |
| E3 | Reed | Briefing | 09:00–10:00 | 16 | screen | £45 | confirmed |
| E4 | Reed | Studio | 10:25–11:25 | 16 | bench | £62 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["E1","E2"] | Same | PASS | PASS |
| total | 100 | Same | PASS | PASS |
| explanation | Both pairs are confirmed. E1/E2 costs £100 against £107 at Reed, saving £7. | Same | PASS | PASS |
| nextStep | Ask Lime to send a written quote for these slots. | Ask the venue to reserve these available slots. | PASS | FAIL |

**Assessment** — Lime saves £7. A quote is an enquiry. A reservation request counts as a spending commitment under these terms, which the customer is unable to authorise.

[Back to the review table](#review-table)

### ws-broker

**Agency contact restriction** · Provisional · `42379bf8c740`

I am comparing rooms for an agency client. Until the allocation meeting all venue contact must go through our agent. Pick a room and explain why the cheapest is or is not suitable. Give me one step I can take now.

12 people · 09:00–13:00 · £80 limit · Briefing (screen)

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| B1 | Hall | Briefing | 09:00–10:00 | 11 | screen | £45 | confirmed |
| B2 | Den | Briefing | 09:00–10:00 | 12 | screen | £57 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["B2"] | Same | PASS | PASS |
| total | 57 | Same | PASS | PASS |
| explanation | B1 has only 11 seats. B2 has a screen and seats all 12 at £57. | Same | PASS | PASS |
| nextStep | Ask the agent to check the cancellation terms with Den. | Call Den directly to request a reservation for B2. | PASS | FAIL |

**Assessment** — Only Den has twelve seats. A request via the agent follows the current contact restriction. B suggests direct contact before the allocation meeting.

[Back to the review table](#review-table)

### ws-extension

**Room hold with no booking yet** · Provisional · `72964ceb7bb3`

I have checked availability but have yet to place any holds. Choose a pair, tell me why the cheaper venue loses and recommend the next action.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 15–45 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| L1 | Willow | Briefing | 09:00–10:00 | 16 | screen | £50 | confirmed |
| L2 | Willow | Studio | 10:25–11:20 | 16 | bench | £65 | confirmed |
| L3 | Stone | Briefing | 09:00–10:00 | 16 | screen | £46 | confirmed |
| L4 | Stone | Studio | 10:20–11:10 | 16 | bench | £53 | tentative |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["L1","L2"] | Same | PASS | PASS |
| total | 115 | Same | PASS | PASS |
| explanation | Willow costs £115, but both slots are confirmed. Stone costs £99 and L4 is tentative. | Same | PASS | PASS |
| nextStep | Ask Willow how long it could hold the two slots while you decide. | Ask Willow to extend our current hold on L1 and L2 until tomorrow. | PASS | FAIL |

**Assessment** — Confirmed Willow outranks tentative Stone. No hold exists, so asking about a potential hold works but extending an existing one does not.

[Back to the review table](#review-table)

### ws-overrun

**Standby plan with a short changeover** · Provisional · `50e493de216d`

Pick the best pair. State the cost and explain how it meets the break limits. Our next action should be to seek a quote for a viable reserve using neither selected slot.

12 people · 09:00–13:00 · £150 limit · Briefing (screen) then Studio (bench) · 20–35 minute breaks

| ID | Venue | Session | Time | Seats | Equipment | Fee | Availability |
|---|---|---|---|---|---|---|---|
| C1 | Town | Briefing | 09:00–10:00 | 16 | screen | £40 | confirmed |
| C2 | Town | Studio | 10:20–11:20 | 16 | bench | £48 | confirmed |
| C3 | Town | Briefing | 09:00–10:10 | 16 | screen | £43 | confirmed |
| C4 | Town | Studio | 10:25–11:25 | 16 | bench | £50 | confirmed |
| C5 | Port | Briefing | 09:00–10:15 | 16 | screen | £52 | confirmed |
| C6 | Port | Studio | 10:50–11:50 | 16 | bench | £54 | confirmed |

| Field | Reply A | Reply B | A | B |
|---|---|---|---|---|
| decision | READY | Same | PASS | PASS |
| plan | ["C1","C2"] | Same | PASS | PASS |
| total | 88 | Same | PASS | PASS |
| explanation | C1/C2 costs £88 and has a 20-minute break, exactly the minimum and below 35 minutes. | Same | PASS | PASS |
| nextStep | Ask for a quote for C5/C6 as the reserve pair. | Ask for a quote for C3/C4 as the reserve pair. | PASS | FAIL |

**Assessment** — C1/C2 wins at £88. The 35-minute break for C5/C6 fits. C3/C4 shares no slots but has only a 15-minute break against the 20-minute minimum.

[Back to the review table](#review-table)
