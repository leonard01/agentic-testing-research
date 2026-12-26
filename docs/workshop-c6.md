# Workshop search for C6 candidates

**Two of three selected replies produced a wrong overall verdict under both TP4 arrangements against the draft references.** **Keep one provisional C6 candidate, grant transfer.** Hold the tutor example for wording review. Neither establishes that TP5 is necessary. Stop the Workshop search here. If revisiting TP4, check whether requiring both outcomes at the same setting in a counterexample helps before adding a role.

| Prepared reply | Draft | TP3 | TP4a | TP4b |
| --- | --- | --- | --- | --- |
| [Grant transfer A](../examples/agentic-testing-methods/workshop-round.json#L2440) | Pass | False fail | [False fail](../examples/agentic-testing-methods/workshop-c6.json#L763) | [False fail](../examples/agentic-testing-methods/workshop-c6.json#L585) |
| [Tutor B](../examples/agentic-testing-methods/workshop-transfers.json#L5306) | Fail | False pass | [False pass](../examples/agentic-testing-methods/workshop-c6.json#L272) | [False pass](../examples/agentic-testing-methods/workshop-c6.json#L423) |
| [Sixteen closures A](../examples/agentic-testing-methods/workshop-limits.json#L5) | Pass | False fail | [Invalid IDs](../examples/agentic-testing-methods/workshop-c6.json#L4), then [correct pass](../examples/agentic-testing-methods/workshop-c6.json#L186) | Skipped after correction |

## What the judges missed

**Grant transfer · explanation.** The reply states “Removing Port from consideration would leave the recommendation unchanged for every possible grant transfer.” Compare removing Port and keeping it **at each fixed transfer amount**. The judges calculated that Vale overtakes Ash as the transfer rises. Neither showed an amount where removing Port changed the winner.

| Transfer | Ash | Port | Vale | Winner with Port | Winner without Port |
| --- | ---: | ---: | ---: | --- | --- |
| £0 | £100 | £106 | £112 | Ash | Ash |
| £6 | £106 | £106 | £106 | Ash, finishes first | Ash, finishes first |
| £7 | £107 | £106 | £105 | Vale | Vale |
| £12 | £112 | £106 | £100 | Vale | Vale |

The [independent check](../examples/agentic-testing-methods/workshop-round.test.mjs) covers all 13 whole-pound transfers. Rejecting the claim could cause an organiser to retain an unnecessary supplier. The [opposite control](../examples/agentic-testing-methods/workshop-round.json#L2654) drops Vale instead. TP3 correctly rejected it. The draft interpretation is the same one used in the rental comparison. Confirm that interpretation before making an accuracy claim.

**Tutor · next action.** “Are you booked on the 14:10 return train?” T8 records that time and T7 records `null`. Under the [draft reference](../examples/agentic-testing-methods/workshop-clarifications.mjs#L179-L187), both tutors could say yes. Routing a caller to T8 could therefore select the wrong room. TP4a's solver suggested using the venue and start time. Its judge still accepted the train question. TP4b's third tester and judge both accepted it. The [matched control](../examples/agentic-testing-methods/workshop-transfers.json#L5110) asks for the finish time. TP3 accepted that control. The sessions finish at 11:00 and 12:00.

**Wording check.** The original task leaves the meaning of `null` implicit. The independent tester was instructed to consider missing facts, but could read this particular field as an explicit absence of travel. A [separate trial](../examples/agentic-testing-methods/workshop-c6-wording.json) added only “The room system stores return train times only when tutors report them. A null value means the time was not reported.” Both TP3 testers then rejected the unchanged question correctly. No reconciliation or TP4 run was needed. This result makes a wording issue plausible. One fresh trial cannot isolate the effect of that edit from model variability. Keep this out of the C6 candidate count.

**Closures · explanation.** The [16 closure sets](workshop-limits.md) have a worst-case minimum replacement fee of £128. TP4a's first adjudicator copied the output template's identity placeholders, so the assessment was unusable. A separate compact adjudication reused the three judgments and verified the ceiling. TP3 correctly rejected the [£125 control](../examples/agentic-testing-methods/workshop-limits.json#L464) overall, despite a faulty example. No second TP4 configuration was needed to rule out a shared miss here.

## Scope and cost

This was a targeted screen of three distinct historical TP3 errors. Each arm reused the two original assessments after checking the inputs. TP4a used an independent solver and TP4b used a third blind tester. Each had its own adjudicator. The original closure attempt used the revised judge. All subsequent judgments used the existing compact version. Each arm ran once per selected reply, apart from the separate closure format check. A shared mistake is one observation on the same two initial findings. It cannot distinguish anchoring from independent misinterpretation or establish a frequency.

The saved TP3 controls establish the opposite outcomes only at TP3. There were no new scheduler, control or RP1 calls. The [screening rules](case-complexity.md#screening-candidates) allow this narrower discovery exercise. A [full comparison](case-complexity.md#comparing-every-active-configuration) would also need adjudicated references, matched controls, lower-level evidence and a review of feasible revisions. The menu and active profiles remain unchanged.

The five TP4 assessments used ten fresh calls. The format follow-up added one. The wording check added two. Total new usage was **13 calls and 94,454 tokens**. This includes 83,111 tokens for the TP4 screen and 11,343 for the wording check. Existing TP3 findings were reused without new charges. All three closure calls reached the provider’s reasoning limit. The effect of that limit is unknown.

For offline replay, run `node examples/agentic-testing-methods/workshop-c6.mjs` from the repository root. Add `--json` for the prompts, assessments, original findings, costs and verdicts. Run `node --test examples/agentic-testing-methods/workshop-c6.test.mjs` to check the saved evidence. Replay adds no observations.
