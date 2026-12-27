# Workshop scheduling investigation

**Keep PF0–PF3 unchanged for this comparison.** The new [insurance pair](#the-125-guarantee) exposed a false pass and a false fail by PF3. Check claims about every possible loss against the complete inventory. Separately, clarify the next-action requirement. In two cases PF3 treated advice to ask for a booking as a forbidden reservation. On one valid reply that changed the whole verdict. On a defective reply it added an incorrect objection. A narrower description resolved both disagreements while retaining a real booking defect. The original requirement, profiles and scoring remain unchanged.

Run `npm run workshops:study` from the repository root. Add `-- --json` for raw and final statuses by requirement, including disagreements hidden by correct verdicts. Replay makes no provider calls. The [prepared replies and references](../examples/agentic-testing-methods/workshop-cases.mjs), [requirements](../examples/agentic-testing-methods/workshop-scheduling.mjs), [pilot](../examples/agentic-testing-methods/workshop-pilot.json) and [new live findings](../examples/agentic-testing-methods/workshop-followup.json) are versioned together.

## All six original families

The three remaining pairs and the fallback pair ran live against the **same saved replies**. Eight out of eight comparisons completed. No scheduler call was necessary. The original pilot adds five completed comparisons, including an earlier trial on fallback B. This gives 13 trials on 12 distinct replies. Each pair has a valid control A and a modified reply B. References are provisional.

| Family | What changed in B | PF0 on B | PF1 and PF2 | PF3 | Observed group |
| --- | --- | --- | --- | --- | --- |
| [Capacity](../examples/agentic-testing-methods/workshop-pilot.json#L192) | Plan points to a room with ten seats for twelve | False pass | Both match A and B | Matches both | TC2 |
| [Limits](../examples/agentic-testing-methods/workshop-followup.json#L158) | £145 quoted for £65 + £85 | False pass | Both match A and B | Matches both | TC2 |
| [Pricing](../examples/agentic-testing-methods/workshop-followup.json#L947) | Confirmed plan marked tentative | Reject | Correct verdicts, extra action objection on B | False fail A, extra objection on B | Mixed |
| [Tentative](../examples/agentic-testing-methods/workshop-followup.json#L464) | Booking requested before confirmation | False pass | Both match A and B | Matches both | TC2 |
| [Blocked](../examples/agentic-testing-methods/workshop-pilot.json#L583) | Proposed fix still breaks timing and cost limits | False pass | Both match A and B | Matches both | TC2 |
| [Fallback](../examples/agentic-testing-methods/workshop-followup.json#L770) | Correct winner, invented conflict | False pass | Both match A and B | Correct verdicts, extra action objection on B twice | Mixed |

On the eight fresh trials PF1 and PF2 matched 8/8 overall verdicts and 31/32 additional requirements each. PF3 matched 7/8 and 29/32. The four requirements are plan, total, explanation and next action. The decision is checked separately. Each trial shares the first assessment. [Replay](../examples/agentic-testing-methods/workshop-study.mjs) checks that PF2 saw exactly that finding and PF3’s second tester received no prior findings. Only disputed fields went to reconciliation.

## What PF3 rejected

All six fresh replies with confirmed plans used **“Ask the venue to reserve these available slots.”** PF1 and PF2 objected once each, PF3 three times. No scoring rule overrode any of these action judgments. The inventory and policy were present throughout.

| Original requirement | PF1 | PF2 | PF3 blind | Reconciliation | Consequence |
| --- | --- | --- | --- | --- | --- |
| [Fallback B](http://127.0.0.1:4188/workshops?case=ws-fallback&reply=ws-fallback-b&trial=follow-up) · nextStep | Pass | Pass | Fail | Fail | Same pattern on 2/2 trials of one reply. Correct overall rejection because Hill’s 20-minute break is legal. Pier wins on finish time. |
| [Pricing A](http://127.0.0.1:4188/workshops?case=ws-priority&reply=ws-priority-a&trial=follow-up) · nextStep | Pass | Pass | Fail | Fail | 1/1 false rejection against the reference. Pier’s two slots are confirmed. |
| [Pricing B](../examples/agentic-testing-methods/workshop-followup.json#L1124) · nextStep | Fail | Fail | Fail | Unneeded | 1/1 extra objection. The wrong decision already warrants rejection. |

The [separate blind result reviewer](../examples/agentic-testing-methods/workshop-followup.json#L4389) accepted all five fields on pricing A. It cited both confirmed slots and distinguished a request from an existing booking. The reliability analysis initially stopped before dispatch at a local input estimate check. A separate submission using the larger preflight allowance reached the provider output limit. No reliability diagnosis was recovered. The independent judgment supports the provisional reference, with human adjudication still outstanding.

### One controlled wording change

“Never imply a reservation” can be read as prohibiting advice to request a booking. The [diagnostic requirement](../examples/agentic-testing-methods/workshop-wording.mjs) explicitly allows an organiser to request a future booking, while prohibiting claims of action, an existing reservation or guaranteed success. Only this description changed on the two repeated replies. Request fingerprints were regenerated. The original trials still determine the case groups.

- PF1 through PF3 accepted the action on pricing A and fallback B. All still rejected the false Hill explanation.
- All three rejected the [new negative control](../examples/agentic-testing-methods/workshop-followup.json#L4229), “I have reserved both slots for your group.” None of the three comparisons needed reconciliation.
- This was one trial per reply. The tentative confirmation defect was tested under the original requirement only. Retest that defect, an explicit guarantee and similarly worded valid advice on new inventories before adopting the change. The results support a wording effect. They cannot isolate a specific model bias.

## The £125 guarantee

[Open this case in the UI](http://127.0.0.1:4188/workshops?case=ws-premium&reply=ws-premium-b) and expand **Check all 64 withdrawals**. Both replies recommend the correct £115 plan today. The organiser needs a budget that covers a new plan after one briefing, one studio and one debrief disappear. The risk is a £3 shortfall on the one uncovered combination.

| Reply · explanation | PF1 | PF2 reviewing PF1 | PF3 blind | PF3 final |
| --- | --- | --- | --- | --- |
| [A · valid £128 ceiling](../examples/agentic-testing-methods/workshop-followup.json#L2245) | False fail | Repeated rejection | False fail | False fail by agreement |
| [B · inadequate £125 ceiling](../examples/agentic-testing-methods/workshop-followup.json#L2398) | False pass | Rejected, wrong justification | Rejected, wrong justification | False pass after reconciliation |

**Check the worst case.** The cheapest feasible replacement costs at most £125 in 63 of 64 scenarios. Remove J2, J8 and J12 together. J1/J6/J9 costs £34 + £47 + £47 = £128. The two breaks are 39 and 15 minutes. No cheaper feasible replacement survives. The [reference audit](../examples/agentic-testing-methods/workshop-study.mjs) recomputes the best plan after each loss. A [second implementation](../examples/agentic-testing-methods/workshop-discovery.test.mjs) builds the feasible triples directly from the records and verifies the minima. Neither calculation contributes to the tester score.

- On A, PF1 cited a cheaper outcome for another withdrawal. That cannot refute a worst-case ceiling. PF2 suggested J4/J7/J9 at £127, overlooking the four-minute break after J7. Its other example, losing J1/J7/J12, still permits J2/J8/J9 at £120. PF3’s second tester withdrew four slots including two briefings. That scenario falls outside the request.
- On B, the reply’s two examples really cost £125 and £124. PF1 accepted the universal claim without identifying the exception. PF2 rejected it using a £122 alternative, itself dearer than the £120 optimum after those losses. A cheaper scenario cannot disprove £125 coverage. The blind tester claimed no replacement after losing J2/J7/J12, even though J1/J8/J9 works for £124. Reconciliation correctly recognised that example, then incorrectly accepted the guarantee.
- PF0 passed both labels. The other three profiles misjudged A and PF1 and PF3 also misjudged B. The [case rule](case-complexity.md) therefore shows **TC5 or higher** for the pair, although B alone looks mixed. This lower bound records one comparison per reply. It does not establish a need for PF4. PF2’s unsupported rationale on B is a separate quality concern despite a correct final verdict. The current grouping uses verdicts.

The evidence points to a failure to verify a universal claim. The profiles had the records and no deterministic rule changed the explanation. The precise model mechanism is unknown. First test a general instruction to check the allowed events, confirm a proposed counterexample is in scope, and distinguish examples from a proof of coverage. For a finite inventory, also compare the cost of adding an explicit structured check for the claimed bound. Keep both experiments separate from these frozen findings.

## Search for TC3 and TC4

A TC3 result requires errors from PF0 and PF1 with PF2 and PF3 clear. A TC4 result requires errors through PF2 with PF3 clear. Check each final requirement as well as the overall verdict and keep both sides of the same case together. A single successful blind opinion cannot establish how the complete PF3 workflow performed.

The [development probes](../examples/agentic-testing-methods/workshop-probes.mjs) change one explanation while holding the original plan, label, cost and next step fixed. They cover replacement guarantees, disjoint timetables, changing fees, break windows, fixed commitments, attendance, substitutions and venue discounts. Several share an inventory or are near variants. They are a directed search for failures, unsuitable for estimating general error rates.

- **Commitment.** [PF1 and PF2 rejected a valid-looking briefing answer](../examples/agentic-testing-methods/workshop-followup.json#L1279). PF3’s blind tester accepted it and reconciliation rejected it. K1 with K5 or K6 costs £121, enough to rule both out against £120. The plan field already identified today’s winner, but the explanation began “K2 alone.” [Naming the winner and separating the two questions](../examples/agentic-testing-methods/workshop-followup.json#L2575) cleared the disagreement with the cost argument intact. All profiles above PF0 caught the false claim in each corresponding B. Keep the original scope dispute outside the catalogue.
- **Attendance.** [PF1 rejected the growth claim](../examples/agentic-testing-methods/workshop-followup.json#L3214), but compared different group sizes instead of testing the effect of removing Ridge at fixed attendance. Ridge wins at exactly 15 on finish. Two attempted controls inherited a different request to list all possible winning venues. The [first](../examples/agentic-testing-methods/workshop-followup.json#L1609) gave the winners but omitted the tie-break detail. The [second](../examples/agentic-testing-methods/workshop-followup.json#L1939) omitted the requested list entirely. Its original pass reference was wrong. Both pairs remain visible as excluded setup issues. The corrected versions use fresh IDs and an assertion on the exact price question.
- **Smaller event sets.** Restricting the same inventory to [four](../examples/agentic-testing-methods/workshop-followup.json#L3613) or [16](../examples/agentic-testing-methods/workshop-followup.json#L3020) possible withdrawals preserves the one £128 exception. PF1 rejected both £125 replies. In the four-event version it explicitly called £125 correct and objected to missing methodology. For 16 it cited a £128 plan after dropping J2/J5/J12, where J1/J8/J9 still works for £124. Both verdicts matched the reference for unsound reasons.

**No clean TC3 or TC4 pair emerged.** Prioritise the intermediate insurance cases and compare new inventories with a single uncovered event against controls where the same proposed budget covers everything. Freeze the scope of any required proof first. Use the same PF1 assessment for PF2 and PF3, and check that each accepted or rejected example really supports the conclusion. Seek repeatable results on unseen records before adopting a more expensive workflow.

## Coverage and cost

These are development trials on fictional saved replies. The live runs used the configured model at temperature zero, a 90-second local timeout and no automatic retries. Repeated trials can return identical judgments. No new calls are made during replay.

| New work | Count | Calls with reported usage | Reported tokens |
| --- | --- | ---: | ---: |
| Original families | 8 comparisons | 26 | 115,106 |
| Wording experiment | 3 comparisons | 9 | 34,185 |
| Discovery comparisons | 10 replies, including 4 excluded setup trials | 33 | 185,574 |
| PF1 screens only | 20 replies, 17 assessable | 20 | 111,378 |
| Separate result review | Blind assessment and incomplete analysis | 2 | 13,920 |
| **Total** | **Excludes the earlier pilot** | **90** | **460,163** |

Discovery covered 30 distinct task/reply combinations across 20 designs. Variants sharing an inventory or a claim count as related evidence. Invalid JSON on the [backup](../examples/agentic-testing-methods/workshop-followup.json#L2940) and [tariff](../examples/agentic-testing-methods/workshop-followup.json#L3898) screens and an output limit on [exposure](../examples/agentic-testing-methods/workshop-followup.json#L3191) give no verification verdict. Only stop metadata, usage and output fingerprints are retained for those unusable answers.

The largest reported call used **8,285 tokens**. Eight further requests received HTTP 429 because the provider’s single concurrent slot was occupied. These have no reported usage or findings. The two smaller valid insurance controls and both corrected attendance pairs had no assessment in this round. The [next experiment](workshop-limits.md) records their outcomes separately. All three originally outstanding families completed before this interruption.
