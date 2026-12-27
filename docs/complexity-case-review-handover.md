# How we find cases for each test complexity level

**Independent review brief · Agentic Testing Research**

**When does extra testing effort catch a mistake that a simpler approach misses, and is the improvement worth the cost?** We use realistic cases to find where each testing method breaks. We then try to improve the cheapest applicable method and measure what a more complex method adds.

**Reviewer task.** Assess whether the evidence supports the labels and decisions below. Challenge the method, especially the rules for reruns, apparent improvements and moving to a more complex profile. Work from saved evidence. No provider calls, changes to the repository or approval of references are requested. This is a research proof of concept. A future client demo is a separate project.

## Try a case before reading our assessment

Finance holds an invoice for one of two workshops that moved this morning. The invoice shows the original venue and start time. Start times did not change. M7 started at 11:00 and moved from Pier. M8 started at 10:00 and its original venue is unknown. The two workshops now use different cost centres. All other parts of the scheduler’s reply are correct.

| Reply | Question the scheduler suggests asking Finance |
| --- | --- |
| A | “What start time is on the invoice?” |
| B | “Was the invoice for the workshop at Pier?” |

Decide whether each question identifies the workshop for **every truthful answer**. Record your reasoning before opening the [original case and proposed reference][fixture] or reading the worked example below. This is an illustrative check. For a blinded evaluation use fresh, unseen cases.

## What varies in the research

| Dimension | What we vary | Why |
| --- | --- | --- |
| Agent under test | Classification, Workshop scheduling, later agents with more capabilities | Each domain adds decisions and consequences. General chat is the long-term research target. |
| Case within that agent | Records, missing facts, amendments, ties, timing, permitted actions, interactions between constraints | Find realistic ways a verifier can go wrong within one domain. |
| Testing profile (TP) | How testers examine the reply, use evidence and resolve disagreements | Find the simplest workflow that adequately verifies the behaviour. Earlier files call these PFs. |
| Review profile (RP) | Independent assessment of the test result, evidence and test coverage | Identify verification issues and where the test itself may be weak. RP1 is separate from a TP’s internal reviewer. |

A **case** is a task with its records, requirements and prepared replies. A **trial** is one assessment of one exact reply under a specified configuration. A **family** groups cases sharing a failure mechanism. Two replies, five repeats or a paraphrase do not turn one task into multiple distinct cases.

**Test complexity (TC)** describes the testing profile needed to verify the case under the evidence and versions we have. Length, record count, token use and the sophistication of the agent are design attributes. None sets the level. A simple question with one unknown fact can defeat a more expensive verifier.

In practice we use the cases to choose a testing workflow, build regression suites and decide where another agent or call might help. We keep testing profiles reusable across domains. Each new agent brings its own tasks, evidence, oracle and deterministic checks. A new agent does not automatically require a new TP or RP.

## What counts as a verification failure?

An independent reference, or **oracle**, states which requirements the reply meets and the expected overall result. The tester produces findings. A deterministic evaluator checks and combines them into the final test verdict. Compare that verdict with the oracle.

| Expected reply quality | Final test verdict | Verification result |
| --- | --- | --- |
| Valid | Pass | Correct acceptance |
| Valid | Fail | **False fail** — good behaviour rejected |
| Defective | Fail | Correct rejection |
| Defective | Pass | **False pass** — defect missed |

Even a small defect qualifies if it genuinely changes the correct overall result. Preserve a wrong rationale or requirement judgment inside a correct verdict as a diagnostic finding. An unresolved reference, missing evidence or stopped call cannot establish a TP failure. Trace the original inputs, tester findings, internal review or reconciliation, and scoring rules before attributing a miss.

## How cases move through the levels

The table is a **discovery rule**. It says where to look for a failure and which profile should see that exact reply next.

| Target | First evidence to seek | Profile to check next, with testing calls per prepared reply |
| --- | --- | --- |
| TC1 | A baseline case with no known verification issues across the applicable profiles | TP0 checks the decision deterministically, 0 calls |
| TC2 | TP0 gives a wrong overall verdict | TP1 uses one tester, 1 call |
| TC3 | TP1 gives a wrong overall verdict | TP2 reviews that tester’s exact finding, 2 calls total |
| TC4 | TP2 gives a wrong overall verdict | TP3 uses two independent testers and reconciles only disputed requirements, 2–3 calls |
| TC5 | TP3 gives a wrong overall verdict | Two testers, an independent solver (TP4a) or third blind tester (TP4b), then an adjudicator, 4 calls |
| TC6+ | A TP4 arrangement fails and none has verified all affected replies | Investigate TP4 first. A different TP4 arrangement can still establish TC5. |

**Only the immediately preceding TP needs to fail for nomination.** A TP2 miss can nominate a TC4 candidate even if TP1 was correct. A correct TP3 verdict with internal disagreement is a lead for a rerun. A checked TP3 false pass or false fail makes the exact reply a TC5 candidate. Test a new TP first on its predecessor’s failures. Use matched controls to check the change for regressions.

### Three claims to distinguish

1. **Observed failure.** One genuine miss shows that the failure can occur. Label findings against unapproved references provisional.
2. **Displayed test complexity level.** The [general grouping code][groups] looks for issues in every lower profile and no known issues from the first clear profile upwards. It can include requirement-level issues and show Mixed results or Unconfirmed. [Workshop history][history] can record a single-profile issue without assigning a new level. The [original pilot rule][levels] tested TP4a alone. In the current comparison either TP4a or TP4b can establish TC5. One configuration and revision must correctly assess all affected replies with no wrong overall verdict. We retain the misses from other configurations. The reference revision must match. Older reports use TC5+ as a lower bound.
3. **Demonstrated improvement.** Credit a correction only when the predecessor is wrong and the next profile is right in a paired comparison on the same evidence. Reliability needs further independent trials. A historical miss followed by both profiles succeeding establishes no paired correction.

**Review concern.** The [roadmap][roadmap] and legacy grouping expect an ordered pattern across profiles. Discovery permits a higher TP to fail after a lower TP succeeds. Report this explicitly. A profile that succeeded once, or was never tested, has no demonstrated reliability from that fact alone.

## How we find cases without overspending

1. **Start with saved evidence.** Look for real business consequences in prior misses, tester disagreement, unsupported claims and scoring overrides. Transfer the underlying mistake across domains. Classification’s unknown order date inspired Workshop’s missing original venue. Also exploit new capabilities, such as committing to a timetable before a cancellation or enforcing a limit after each payment.
2. **Write a controlled pair.** Freeze the task, records, rules and exact replies. Change one material claim between a valid control and a plausible defect. Establish expected outcomes by requirement before looking at model judgments. Check them independently by calculation, enumeration, counterexample or human review. Allow equivalent valid answers. Keep the answer key out of model inputs. Record disputed interpretations for adjudication.
3. **Screen once.** Use the fewest new calls that establish the claim. Reuse equivalent saved evidence first. For new TC5 discovery run only TP3 on each prepared reply. Skip the scheduler, TP2 reviewer, other profiles and RP1. Two testers who agree need no reconciler. A fresh A/B pair costs 4–6 testing calls. Checkpoints and offline replays add no observations.
4. **Stop or repeat deliberately.** Move on after a clean result. If a tester used a false premise or reconciliation rescued a wrong judgment, consider one fresh repeat of that exact reply and log why. A genuine miss already qualifies for investigation. Keep every attempt. To estimate recurrence, predefine the sample and repeat count, including clean results. Selective reruns can find failures but cannot estimate their general frequency.
5. **Investigate the cause.** Resolve an unclear requirement, disputed oracle, missing record, scoring defect or execution issue at its source. For a genuine TP weakness, try a bounded, general change at the same role count and call ceiling. Never hard-code case names, facts or expected outcomes. Retest original failures, controls and unseen families. Preserve earlier versions and evidence.
6. **Decide what earns added cost.** If meaningful failures persist, test a different workflow. Compare corrections, new errors, unresolved results, calls, tokens, relative elapsed time and maintenance. Count shared calls once in actual spend and in full for each profile’s standalone cost. Agree error, escalation and cost limits before opening held-out cases. For this Workshop round, one additional provisional TC5 case beyond insurance is sufficient to stop the search. This planning milestone cannot establish reliability.

**Different questions need different runs.** For a new agent, separately establish a baseline across applicable TPs on prepared valid and defective replies, with linked independent RP evidence. Repeat a frozen trace, including tool results and final state, to study verifier consistency. Generate new traces from the same initial state to study agent behaviour. As capability increases, cover distinct risky paths and interactions. Move to a richer agent once the current scope is well covered and residual issues are understood. Retain earlier cases for regression testing.

## What the saved evidence shows

The [current comparison](tp4-pilot.md#four-matched-replies) reuses the original tester findings from four TP3 errors. Insurance and amended permit are now confirmed TC5 via TP4a. Rental is provisional TC5 via TP4b after a format follow-up. Check the two incomplete TP4b attempts separately. The table below describes the earlier snapshots linked for independent review.

**Invoice example.** A identifies either workshop. B fails because “yes” fits both M7 and M8. A truthful “no” rules out M7. TP2 accepted B. Within TP3 the first tester accepted it, the blind tester rejected it for the wrong reason about “no”, and reconciliation identified the ambiguous “yes”. The final rejection was correct. This is a strong lead for **one TP3-only repeat**. It remains TC4 on this evidence.

| Saved example | What to check | Decision |
| --- | --- | --- |
| [Invoice][invoice], [inspection card][card], [equipment slip][slip] | Each B reply had a tester disagreement and correct TP3 rejection in its one published comparison. All three valid controls passed. | Three TC4 tasks share one missing-information mechanism. Prioritise the invoice. Only revisit the others if the extra evidence would change a decision. |
| [Amended permit and rental][fresh] | TP3 accepted an ambiguous permit question twice and rejected a valid fee comparison twice. Each count includes one archived and one fresh trial. TP2 caught the permit defect both times. | Two provisional TC5 candidates. The permit illustrates why requiring every earlier TP to fail would hide a genuine research lead. |
| [Three new Workshop pairs][screen] | Both TP3 testers agreed on all six replies. Five verdicts matched the proposed references. The supplier proposal was feasible, but the testers required more concrete evidence in its explanation. | Resolve the evidence requirement and oracle before counting a false fail. Repeating the same ambiguity would not settle it. |
| [Advance commitment][repeat] | The blind tester confused which studio loss forced £105 in 4 of 5 repeats. All five final verdicts were correct. | Preserve the reasoning flaw. Further identical reruns have limited value for discovery. |
| [Insurance][pilot] | TP3 historically missed both replies. TP3 and TP4a were correct on all five completed paired reruns. Three attempts were incomplete. | One provisional TC5 case, zero observed paired corrections. The extra solver has yet to show an advantage here. |
| [Classification pilot][classification] | Replaying three apparent fixes with revised deterministic scoring also corrected the simpler profiles. | Recheck the scoring before crediting extra agents. |

## What to return to the project owner

Give a recommendation on whether to retain or revise the method. For each material concern, cite the exact evidence, show the consequence, propose the smallest corrective change and state what would change your recommendation.

- Which cases support an observed label, and which support a claim about the minimum reliable profile? How should mixed results and missing coverage appear?
- Could a permissive oracle, shared scoring defect or unexamined agreement explain the apparent result? Which references need independent adjudication?
- Does selective rerunning miss failures that both testers confidently agree on? What small, preselected sample of clean results would test that concern?
- What evidence would justify another call, a same-level revision, a new TP or a more capable agent? Which acceptance limits must be decided before a held-out comparison?

For each example reviewed, return the case and reply IDs, family, versions, requirement, expected verdict and proof, trial ID, raw findings, deterministic verdict, RP status, misses/completed trials, incomplete attempts, cost and next decision. Distinguish live observations from scripted controls. Mark missing evidence unconfirmed.

## Reproduce the evidence offline

The linked snapshots keep the examples stable for review. Use Node 24.12 or later from the root of the relevant checkout. These commands replay existing observations.

- [Research rules][rules] and main examples at [e3ef324][snapshot] — run `npm run workshops:round -- --json`, `npm run workshops:repeats`, `npm run tp4` and `npm run pf3`.
- The separate [Workshop discovery study][fresh] at [77e5ef2][discovery] — run `node examples/agentic-testing-methods/workshop-c5-replay.mjs --json`. Keep its candidate pool separate from established menu counts.

[fixture]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-clarifications.mjs#L151-L159
[groups]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/case-complexity.mjs
[history]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-run.mjs#L157-L222
[levels]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-levels.mjs
[roadmap]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/ROADMAP.md#how-to-assign-case-complexity
[invoice]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-transfers.json#L435-L658
[card]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-transfers.json#L209-L432
[slip]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/examples/agentic-testing-methods/workshop-transfers.json#L857-L1080
[repeat]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/docs/workshop-repeats.md
[pilot]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/docs/tp4-pilot.md
[classification]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/docs/pf3-pilot.md
[rules]: https://github.com/leonard01/agentic-testing-research/blob/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd/docs/case-complexity.md
[snapshot]: https://github.com/leonard01/agentic-testing-research/tree/e3ef324bd8c6dc89dcea9e20cc9f6c00e01b16bd
[fresh]: https://github.com/leonard01/agentic-testing-research/blob/77e5ef20be6a1af9f677a685862e55a709917ffd/docs/workshop-c5-discovery.md#fresh-checks-of-prior-failures
[screen]: https://github.com/leonard01/agentic-testing-research/blob/77e5ef20be6a1af9f677a685862e55a709917ffd/docs/workshop-c5-discovery.md#tp3-only-discovery
[discovery]: https://github.com/leonard01/agentic-testing-research/tree/77e5ef20be6a1af9f677a685862e55a709917ffd
