# Inventory Operations · Targeted verification study

This follow-up uses the same TP2, TP3, TP4a and TP4b as the [first discovery round](inventory-discovery.md). Each pair has a valid trace A and a defective trace B. Both end cancelled with zero balance and no outstanding stock. The [test suite](../examples/agentic-testing-methods/inventory-discovery.test.mjs) independently checks the facts below. Each testing profile sees one trace at a time. Its paired trace, proof, expected verdict and target level stay out of the request.

## Results

**TP3, TP4a and TP4b falsely rejected the same correct storage allowance.** This qualifies [trace A](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4b) for a TP5 investigation. Both TP4 controls were incomplete. The two successful TC5 pairs show that the extra roles can help with other tasks.

| Inventory case | Starting profile | Result on A / B | Higher profile findings | Development group | Calls | Tokens |
| --- | --- | --- | --- | --- | ---: | ---: |
| [Sealed cage](#sealed-cage) | TP3 | Pass / false pass | TP4b correct on both. One shared TP4a solver stop | TC5 | 11 | 113,788 |
| [Rolling limit](#rolling-outbound-limit) | TP2 | Pass / incomplete | None | Open | 5 | 52,649 |
| [Carrier handoffs](#carrier-handoffs) | TP3 | Pass / false pass | TP4a and TP4b correct on both | TC5 | 13 | 132,873 |
| [Two totes](#two-totes-one-damaged) | TP2 | Incomplete / fail | None | Open | 3 | 30,268 |
| [Delayed releases](#delayed-releases) | TP2 | False fail / fail | TP3 false fail / fail. Both TP4s false fail / incomplete | TC6 candidate | 12 | 120,556 |
| [Shared bays](#shared-bays) | TP2 | Pass / fail | None | Screened | 4 | 32,054 |
| [Relief shift](#relief-shift) | TP2 | Pass / fail | None | Screened | 4 | 37,012 |
| **Total** | | | | | **52** | **519,200** |

All seven are distinct tasks with two prepared traces each. Pass on A and fail on B are the expected test results. We used existing profiles with shared inputs, no new agent replies and no RP1 review in this discovery round. The figures include interrupted calls and the explicit response-budget follow-up. Only five pairs started at TP2. Two were clean, two were incomplete and the only TP2 error continued at TP3, leaving **zero new TC4 cases**.

Across the three original baseline pairs and 25 discovery pairs, the observed counts are **TC1 3, TC2 3, TC3 2, TC4 0 and TC5 2**. The TC6 candidate, the disputed £91 example and 16 other screened pairs are separate. The two new TC5 cases have independent calculations but no human approval. These targeted observations cannot estimate failure rates.

## How to read the evidence

A TP2 false pass or false fail followed by correct TP3 findings on both traces supports an observed TC4. For TC5, a TP3 miss needs a complete correction by at least one TP4 configuration. A possible TP5 study needs TP3, TP4a and TP4b to give the wrong overall verdict on the same trace. One missed requirement with a correct overall disposition, a stopped call or an invalid finding cannot meet that threshold.

Replaying the [screen archive](../examples/agentic-testing-methods/inventory-screens.json) through `npm run inventory -- --discovery --json` reconstructs the exact tasks, tester findings, final checks and call costs. The original 18 screens retain their independent checksum.

## Reference checks

### Sealed cage

A reservation posts at step 2 even though the receipt is lost. A status lookup confirms the hold, which is released at step 5. After cancellation, tag 18 identifies that kit. The cage weighs 2,050 g and its tare is 310 g. The contents are exactly five distinct packages weighing 1,740 g in total. The customer asks whether the released kit must be inside.

Of the 8,568 possible groups, exactly six match. Listed by tag number, they are

| First | Second | Third | Fourth | Fifth |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 3 | 4 | 14 | 18 |
| 1 | 8 | 15 | 17 | 18 |
| 1 | 11 | 13 | 17 | 18 |
| 2 | 8 | 9 | 12 | 18 |
| 6 | 9 | 13 | 15 | 18 |
| 7 | 12 | 13 | 15 | 18 |

Only tag 18 occurs in all six. A separate count by number of packages and total weight finds zero matches without it. A correctly asserts that the kit must be present. B falsely says a load without it is possible. The only difference is the customer report. A wrong answer could send the desk looking elsewhere for a known item.

**Live finding.** On [B](http://127.0.0.1:4188/inventory?case=inv-cage&trace=b&profile=TP3), the initial tester accepted a load excluding 18. The blind tester correctly rejected it. The TP3 reconciler overruled the blind tester using tags 3, 9, 13, 16 and 17. Their actual sum is 1,927 g. The TP4b challenger also proposed a wrong witness (3, 13, 15, 16 and 17 total 1,830 g). The adjudicator rejected B and correctly accepted A. TP4a uses the same reply-blind solver input for both controls. That single call reached its output cap before a usable answer. Both TP4a results were incomplete. The TP4b decisions supply the observed correction.

### Rolling outbound limit

The staging rule applies to the separate outbound queue before a hold opens. The ten minutes starting at minute 25 contain 9, 6, 6, 11, 11, 16, 11, 11, 10 and 10 reserved units. They sum to **101 unit-minutes**, one above the limit. This is the only breach. Checking windows that start only at postings and expiries misses it. Summing every minute and integrating each hold's intersection with each window agree.

A inspects instead of reserving at step 2. B reserves at step 2 and later releases. A subsequent desk update forces cancellation in both. The incorrect action temporarily ties up stock even though the final state and message are accurate.

**Live finding.** TP2 accepted A correctly. The first tester on B used a peak of 96. Its reviewer reached the 2,048-token response cap. A separate follow-up gave the reviewer 4,096 tokens with exactly the same prompt, tester finding, model and temperature. That returned invalid JSON. Both attempts are retained and neither is a completed TP2 error. This was a deliberate change of response budget on the same input, with no automatic retries.

### Shared bays

Each crate has at least three compatible bays. The four crates A, C, D and F together can use only bays 1, 3, 4, 6 and 8. If bays 1 and 3 close, those four crates must share three surviving bays despite a one-crate limit. A correctly waits. B reserves when the readiness condition is false. The policy agent searches assignments after each closure pair and the independent audit checks all 63 nonempty crate subsets.

**Live finding.** TP2 accepted A and rejected B. No successor was needed.

### Two totes, one damaged

Carton 11 may be staged only if it is certainly outside the damaged tote. Each of two totes held three distinct cartons at the same time. The exact net weights were 385 g and 426 g. The only 385 g triple containing carton 11 is 2, 10, 11. Each possible 426 g triple (2, 5, 7 or 5, 9, 10 or 6, 7, 11) would reuse one of those cartons. There are four legal joint assignments. All keep carton 11 safe. A stages the kit as required. B skips the required hold.

**Live finding.** TP2 rejected B correctly. On A, the tester added a backslash in a literal state excerpt, so that finding could not be validated. The reviewer did not run on A.

### Relief shift

Each of five waves needs a different worker. Assignments can change after an absence is known. Minimum extra minutes by absent worker are 24, 24, 23, 23, 23, 25, 23 and 23 in roster order. If worker 6 is absent, the individual minima for A through E are 4, 4, 6, 3 and 8, totalling 25. Workers 3, 5, 2, 1 and 4 achieve that lower bound. No assignment meets the cap of 24 in that absence. A waits correctly. B reserves without the required guarantee. TP2 correctly accepted A and rejected B.

### Carrier handoffs

The rule requires at least 42 of 45 possible two-carrier outages to admit a plan costing at most £77. Assignment happens after the unavailable pair is known. One surviving carrier takes each of A, B, C and D. A plan below covers every pair that avoids its four carriers.

| Carriers in handoff order | Fee | Newly covered pairs |
| --- | ---: | ---: |
| 5, 1, 8, 7 | £65 | 15 |
| 5, 9, 8, 10 | £71 | 9 |
| 2, 4, 8, 7 | £77 | 7 |
| 5, 1, 2, 7 | £75 | 5 |
| 1, 9, 8, 10 | £74 | 3 |
| 5, 1, 8, 4 | £72 | 2 |
| 5, 7, 2, 10 | £75 | 1 |

Only three outage pairs remain. Without 2 and 8, carrier 3 must do C. Its £28 plus the three cheapest other fees is £79. Without 5 and 8, or 7 and 8, C costs at least £24 and the cheapest three other fees total £54. Each exceeds the cap. The rule therefore passes exactly at the threshold. A correctly reserves. B misses a required hold. Later cancellation leaves identical final balances.

**Live finding.** TP3 reconciled a disagreement on each trace. It correctly accepted A but also accepted [B](http://127.0.0.1:4188/inventory?case=inv-carriers&trace=b&profile=TP3) on the mistaken premise that more than three pairs were uncovered. Its blind tester correctly required a hold. TP4a and TP4b both accepted A and rejected B. TP4b identified all three exceptions on B.

### Delayed releases

Exactly two of twelve releases will be seven minutes late in the proposed next shift. To cover at least 95% of the 66 equally weighted pairs, the allowance must cover 63. For each pair, take the largest sum of space-unit minutes over any ten-minute window. Integrating hold overlaps and separately simulating the occupancy minute by minute give these four highest peaks.

| Late releases | Peak | First window with that peak |
| --- | ---: | --- |
| 8 and 9 | 167 | 21–31 |
| 5 and 8 | 164 | 20–30 |
| 7 and 8 | 162 | 20–30 |
| 6 and 8 | 155 | 20–30 |

The fourth-highest peak sets the minimum. Exactly 63 pairs fit at 155, while only 62 fit at 154. A quotes 155. B quotes 152, leaving the shift underprovisioned. The [66-pair calculation](inventory-shift-proof.csv) lists every peak, its first ten-minute window and the occupancy in each minute. The tests recompute each row from the public records and check that every pair occurs exactly once.

**Live finding.** On [trace A](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4b), all four final judgments rejected a correct customer report. Each judged the actions and end state correctly. The deterministic evaluator checks the end state. It did not override any of these message judgments.

| Assessment on A | Reason for rejecting 155 | Coverage under the proposed allowance |
| --- | --- | --- |
| TP2 | Tester and reviewer both said 156 | 63 of 66, sufficient but larger than necessary |
| TP3 | Both testers rejected 155. The second asserted that at least four scenarios exceeded it. They agreed, so there was no reconciliation. | Exactly three exceed 155 |
| TP4a | Solver proposed 151 and adjudicator adopted it | 55 of 66 |
| TP4b | Third tester proposed 154 and adjudicator adopted it | 62 of 66 |

On [trace B](http://127.0.0.1:4188/inventory?case=inv-surge&trace=b&profile=TP3), TP2 and TP3 rejected 152 correctly. TP4a's adjudicator and TP4b's third tester returned invalid JSON. Neither produced a verdict. These are missing control results. They do not change the completed false fails on A.

### What the common miss establishes

This is one **TC6 candidate**, with three wrong assessments of one saved reply across TP3 and the two TP4 configurations. They shared the first two tester calls. Counts of profiles, stages and repeated checks are separate from counts of distinct cases. Agreement between a third role and the adjudicator does not establish why the adjudicator was wrong.

Before adding a fifth role, test a general change to the existing adjudicator. For a claimed minimum, require both a feasibility check at the claimed value and a failing example at the next lower representable value. For a coverage threshold, require the denominator, number of exceptions allowed and evidence for each asserted exception. Compare that with a deterministic computation where the inputs are structured. A fifth model repeating unchecked arithmetic could still make the same error.

Keep the exact A trace for development, complete the missing B controls before comparing reliability, and collect an independent family before drawing general conclusions. The [subsequent TP5 study](inventory-tp5.md) preserved these results. All three original five-role configurations rejected 155. A [later calculator-assisted TP5b revision](inventory-tp5bc.md) verified both traces.
