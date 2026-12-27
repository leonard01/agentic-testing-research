# Derive test complexity from the lowest testing profile that reliably verifies the case

The UI now groups cases by known verification issues for each current profile. This ticket records the earlier confirmation-based design. [Current complexity rules](../docs/case-complexity.md)

**Open implementation ticket.** Apply the [test complexity rules](../docs/case-complexity.md) to Classification first and reuse the same decision for every later agent under test.

## Current problem

The [current grouping code](https://github.com/leonard01/agentic-testing-research/blob/f091268600a12a6c02bea54713080d9deb5f792d/examples/agentic-testing-methods/blind-spot-workflow.mjs#L126-L156) can place a single PF1 error or a scripted correction in Level 3 and one shared miss in Level 4. This tells us which profiles failed on a particular reply. It leaves the minimum reliable profile unproven. Preserve these groups as historical observations. This decision supersedes the earlier grouping rules in AT-006 through AT-008 and the historical labels in [#5](https://github.com/leonard01/agentic-testing-research/issues/5).

## Acceptance criteria

- [ ] Follow the [full comparison workflow](../docs/case-complexity.md#comparing-every-active-configuration). Keep targeted discovery, whole-case qualification, comparison coverage, regression controls and escalation distinct. Preserve the active comparison set and applicability at each revision.
- [ ] Test retrospective activation and [unique verification contribution](../docs/case-complexity.md#unique-verification-contribution). Make the original and recalculated case classifications reproducible.

- [ ] Define the case under review by agent, case and requirement revisions, frozen replies or traces, matched valid and defective controls, evidence and independently adjudicated references. Keep instructions, data, conversation depth and other [#11](https://github.com/leonard01/agentic-testing-research/issues/11) settings as descriptive inputs. A generated prediction or a recommended starting profile in [#24](https://github.com/leonard01/agentic-testing-research/issues/24) cannot establish a test complexity level.
- [ ] Use one calculation for the Test Results Review Agent ([#10](https://github.com/leonard01/agentic-testing-research/issues/10), [#18](https://github.com/leonard01/agentic-testing-research/issues/18)), Run tests, Request results, comparisons ([#12](https://github.com/leonard01/agentic-testing-research/issues/12)), reports ([#19](https://github.com/leonard01/agentic-testing-research/issues/19)) and exports. The review agent recommends a level, a lower bound or an unconfirmed result with evidence. Make the recommendation independently reproducible from saved results. Show why each simpler profile falls short, or why it cannot check a required obligation. A missing trial proves neither.
- [ ] Before confirmation, record coverage, repetition and acceptable error and unresolved limits. Require the same profile to satisfy them across all required checks and controls. Count correct rejection of a flawed reply as correct verification. A right verdict with the wrong requirement diagnosis cannot earn full credit. Pair each PF2 review with its exact PF1 finding ([#4](https://github.com/leonard01/agentic-testing-research/issues/4), [#5](https://github.com/leonard01/agentic-testing-research/issues/5)). Keep raw findings, deterministic effects and final verdicts distinct.
- [ ] Preserve **Unconfirmed** when the minimum is unknown. Where every profile through PF2 is demonstrably insufficient, report **Level 4 or higher** as a lower bound. Confirm Level 4 only after PF3 reliably verifies the case and all simpler profiles are ruled out. Keep the separate decision to test PF3 in [#8](https://github.com/leonard01/agentic-testing-research/issues/8).
- [ ] Keep scoring defects ([#21](https://github.com/leonard01/agentic-testing-research/issues/21)), missing evidence, disputed references, timeouts, duplicate replays and scripted outcomes visible. Exclude them as proof that a more complex profile is needed. Record a regression in a more complex profile separately when a simpler profile already suffices.
- [ ] Reassess after changes to a profile, evaluator, reference or case. Show the current supported result with versions, counts, exact evidence links and remaining gaps. Preserve previous decisions, warning history and source labels. Keep unconfirmed cases selectable. Avoid silently translating legacy groups into confirmed levels.

## Regression examples to cover offline

| Evidence | Expected result |
| --- | --- |
| A decision-only case with independently checked valid and invalid controls that PF0 verifies | Level 1, even with several interacting input rules |
| PF0 leaves a required question unchecked and PF1 reliably evaluates it | Level 2, even if PF2 introduces an error |
| E04 has one live PF1 correction, or the refund example has a scripted correction | Unconfirmed. Neither alone proves Level 3 |
| PF0 is inadequate, PF1 repeatedly misses the same requirement, PF2 corrects it in at least two distinct clean live pairs on that reply and meets the full control and reliability criteria | Level 3 |
| T08 has one shared miss against a provisional reference | Unconfirmed, retain the historical Level 4 label only in history |
| All profiles through PF2 demonstrably inadequate for the same case, PF3 untested | Level 4 or higher. Confirm Level 4 only with sufficient PF3 evidence |
| Correct model findings overridden by a shared deterministic defect, or execution stops before review | Record the defect or interruption and recheck. No promotion |
| TP4a fails and TP4b qualifies with simpler levels ruled out. Active TP4c is missing. | TC5 supported by TP4b. Comparison incomplete. No unique contribution or escalation. |
| TP4c also fails conclusively | TP4b earns one unique case, regardless of repeat count |
| TP4d later qualifies on this TC5 case and a former TC6 case with lower levels ruled out | Recalculate TP4b’s unique count and change the former TC6 to TC5. Retain both prior decisions |
| All configurations through TP4 demonstrably fail despite the revision checkpoint | TC6 candidate. Confirm only after a TP5 configuration qualifies |
| Improved PF1 subsequently satisfies the same case formerly requiring PF2, PF0 still inadequate | Level 2 with prior Level 3 evidence preserved |

Test the states with labelled fixtures and the saved evidence. Keep simulated outcomes outside live confirmation counts. Include a case with different replies where no single profile meets every obligation. Do not assemble a successful profile from separate partial results.

Scope covers classification of evidence and how it is displayed. Changes to the agent under test, evaluator repairs, new testing profiles and paid experiments remain separate work.
