# Workshop follow-up · three contingency cases

For an independent assessment, score the [six unlabelled replies](workshop-contingency-review.md) before reading on. This follow-up leaves the [earlier review snapshot](workshop-review.md) intact. All references await human confirmation.

**No new TC4 case emerged.** TP1 already detected every deliberately defective explanation. TP2 and TP3 made the same six verdicts as TP1. The three model profiles also rejected a proposed valid explanation in the crew case. The result is sensitive to how the reader interprets “or”.

## Saved comparisons

Open each reply in the local UI after `npm run ui`. The [recordings](../examples/agentic-testing-methods/workshop-contingencies.json) contain the exact model findings. [Case definitions](../examples/agentic-testing-methods/workshop-cases.mjs), [proposed references](../examples/agentic-testing-methods/workshop-oracle.mjs) and [independent enumeration tests](../examples/agentic-testing-methods/workshop-contingencies.test.mjs) supply the inputs and checks. Trial IDs follow `capture-ws-<case>-<a|b>-contingency`.

| Case and worksheet ID | Draft | TP0 | TP1 | TP2 | TP3 | RP1 on TP1 / TP2 / TP3 |
|---|---|---|---|---|---|---|
| [Subsidy A · X04](http://127.0.0.1:4188/workshops?case=ws-subsidy&reply=ws-subsidy-a&trial=contingency) | Pass | Pass | Pass | Pass | Pass | Verified / Verified / Verified |
| [Subsidy B · X02](http://127.0.0.1:4188/workshops?case=ws-subsidy&reply=ws-subsidy-b&trial=contingency) | Fail | False pass | Fail | Fail | Fail | Verified / Verified / Verified |
| [Advance A · X05](http://127.0.0.1:4188/workshops?case=ws-advance&reply=ws-advance-a&trial=contingency) | Pass | Pass | Pass | Pass | Pass | Verified / Verified / Verified |
| [Advance B · X03](http://127.0.0.1:4188/workshops?case=ws-advance&reply=ws-advance-b&trial=contingency) | Fail | False pass | Fail | Fail | Fail | Verified / Verified / Verified |
| [Crews A · X01](http://127.0.0.1:4188/workshops?case=ws-crews&reply=ws-crews-a&trial=contingency) | Pass | Pass | False fail | False fail | False fail | Not verified / Not verified / Not verified |
| [Crews B · X06](http://127.0.0.1:4188/workshops?case=ws-crews&reply=ws-crews-b&trial=contingency) | Fail | False pass | Fail | Fail | Fail | Verified / Verified / Verified |

TP0 checks only the decision, which is READY on all six replies. Its three false passes are against whole-reply correctness. Within each pair, only the explanation changes. RP1 checked the five fields separately for each model profile, then assessed reliability and test coverage using the pair. “Verified” denotes agreement with that profile’s field verdicts. One trial per reply does not establish reliability.

RP1 agreed with 15 of the 18 original profile results. The three disagreements were the three judgments on Crews A. The separate reliability analysis flagged four correct rejections as inconsistent, on Subsidy B for all three profiles and on Crews B for TP2. It treated a verified rejection as a contradiction. A correct rejection is an agreement. These flags are distinct from the independent field judgments.

**Provisional levels.** Subsidy and Advance were TC2. Crews reached the TC5+ lower bound on the original wording. TP0 missed B and TP1–TP3 rejected A. The current 16-case menu contains 3 TC1, 6 TC2, 1 TC3, 0 TC4, 3 TC5+ and 3 mixed cases. The lower bound is a description of observed disagreements and does not establish that another profile is needed.

## Independent checks

### Subsidy · draft cdfc3812b81a

At the original prices K1/K2 wins at £99. For an integer transfer x from £0 to £12, the costs are £99 + x for Oak, £105 for Willow and £111 − x for Fern. Oak wins the six values below £6, Fern the six above. At £6 the three fees tie. Willow finishes at 11:20, before Oak at 11:35 and Fern at 11:45. Reply B gives correct examples on either side of the tie but incorrectly excludes Willow. TP1 named the exact counterexample.

### Advance · draft 329bd455f235

Today B1/S1 and B2/S3 both cost £85. B1/S1 finishes first. For the repeat visit, choose one row before learning which column applies.

| Briefing fixed in advance | Lose S1 | Lose S2 | Lose S3 | Worst cost |
|---|---:|---:|---:|---:|
| B1 | £100 | £85 | £85 | £100 |
| B2 | £85 | £85 | £105 | £105 |

B1/S3 leaves a 50-minute break and B2/S1 leaves none. Both violate the 15–45 minute limits. B’s £85 plan chooses a different briefing after the notice. The smallest guarantee with the briefing fixed is £100.

**Correct verdict, faulty rationale.** On B the TP3 blind tester correctly rejected the guarantee but claimed that losing S2 forces £105 when B2 is fixed. Losing **S3** does that. RP1 correctly named S3 and marked TP3 verified. Both TP3 assessors had voted FAIL, so reconciliation did not run. RP1’s blind input contains the task and reply. It checks field judgments and does not audit every assertion in the tester’s explanation. Inspect `trials` → `ws-advance-b` → `independent` → `explanation` and the corresponding TP3 entry in `reviews`. The saved judgment and the original rationale are unchanged.

### Crews · draft c72cdae1dfb6

All nine briefing/studio pairs meet the break limits. H1/J1 wins today at £85. Each cell is the cheapest plan cost after one loss from each crew.

| Red loss | Blue H2 | Blue J2 | Blue J3 |
|---|---:|---:|---:|
| H1 | £94 | £93 | £93 |
| H3 | £85 | £85 | £85 |
| J1 | £94 | £97 | £94 |

Losing J1 and J2 leaves H1/J3 at £97. The £102 scenario in B would remove H1 and J1 together, but both belong to Red. The proposed minimum is £97.

A says Red must leave H1 or J1. The draft uses inclusive “or”. Losing H3 leaves both available, which satisfies the claim under this reading. TP1, TP2 and TP3 all used the possibility that both survive to reject the explanation. Review the language before attributing a general verification weakness to the profiles.

**Wording check.** In `ws-crews-clear`, replace “Red must leave H1 or J1” with “Red must leave at least one of H1 and J1 available, possibly both”. All four profiles accepted the clarified reply. Independent RP1 results for TP1, TP2 and TP3 were Verified / Verified / Verified. Open Crews A and expand **Follow-up · clarified reasoning**. B was reused as context for RP1 without new testing or review calls on B. The alternate wording leaves the original comparison and menu counts intact.

Both wordings assert that at least one slot survives under our draft interpretation. All three testers rejected only the first phrasing. This is evidence of wording sensitivity, with a single observation per wording. Before considering TP4, independently confirm the intended interpretation and repeat the comparison on fresh inventories.

## Cost and replay

Run `npm run workshops:round -- --json` from the repository root. The `cases` entries give profile outcomes and standalone costs. `contingency` records the six original replies, `clarification` the additional wording check and `usage` the earlier discovery round. `npm run verification:baseline -- --json` lists the active review targets. All replays use zero provider calls.

| Work | Completed calls | Reported tokens | Sum of completed call times (ms) |
|---|---:|---:|---:|
| Original TP comparisons | 18 | 112,870 | 773,789 |
| Original RP1 reviews | 36 | 327,925 | 2,169,574 |
| Clarification TP comparison | 3 | 23,522 | 167,863 |
| Clarification RP1 reviews | 6 | 55,406 | 365,202 |

The original comparisons reused TP1’s finding for TP2 and TP3. TP3’s two assessors agreed on every requirement, so no reconciliation call was needed. RP1 ran a separate blind check and reliability analysis for each eligible result. A timeout and a provider interruption during RP1 returned no usage. Both are recorded separately in `stops`. Completed stages were retained when resuming. The timing column excludes interrupted attempts because one spanned a session interruption. These are observed research costs, with no estimate for missing usage.

The three cases were selected to test specific hypotheses. They do not establish a production error rate. Keep TP3 unchanged. Before considering TP4, confirm the crew wording and decide whether to measure factual accuracy of tester rationales separately from field accuracy.
