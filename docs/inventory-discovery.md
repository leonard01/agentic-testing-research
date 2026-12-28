# Inventory test complexity

The [baseline](inventory.md) compares six profiles on the same six development traces. This separate study looks for errors on harder cases at minimum cost. See [the case principles](case-complexity.md), [paired traces](../examples/agentic-testing-methods/inventory-discovery.mjs), [proofs for the reporting tasks](../examples/agentic-testing-methods/inventory-guarantees.mjs) and [the screening code](../examples/agentic-testing-methods/inventory-screen.mjs).

## Current findings

The [initial TC6 search](inventory-tc6-search.md) revisits Two totes and adds two reporting tasks. The [follow-up](inventory-formulation.md) tests whether a profile can choose the correct calculation from the supplied records. These selective screens have a separate cost total. Each only advances on an actual verification error.

The [two-slot TC4 study](inventory-tc4.md) added seven discovery pairs. TP3 corrected two TP2 false fails, one on the customer report and one on the action history. Across the baseline and the first 32 discovery pairs the observed counts are **TC1 3, TC2 3, TC3 2, TC4 2, TC5 2 and TC6 1**. The TC6 result used a local calculator. TC1–TC3 are closed for this search.

The [targeted follow-up](inventory-follow-up.md) records a common TP3, TP4a and TP4b false fail on the valid [155 space-unit minute quote](http://127.0.0.1:4188/inventory?case=inv-surge&trace=a&profile=TP4b). [All three original TP5 configurations](inventory-tp5.md) also rejected the valid quote. [TP5b v2](inventory-tp5bc.md) corrected the false fail and judged the matched defect correctly. The second judgment followed a JSON formatting stop. [Both TP4s with the same calculator](inventory-tp4-transfer.md) still falsely failed the valid quote. This establishes one TC6 pair for the tested versions. Repeatability is still open. The [separate TP5a revision](inventory-tp5.md#tp5a-revision-experiment) preserves the original verdicts and accounts for each new adjudication separately. The defective trace has no completed TP4 verdict. The sealed cage and carrier handoffs both qualify as observed TC5 cases. The earlier £91 dispute stays separate.

## Original 18 discovery pairs

The figures and decision in this section describe the initial study before the follow-up.

Across the [three original pairs](inventory.md) and 18 additional pairs, there were **three observed TC1, three TC2 and two TC3**. No pair established TC4. One TC5 pattern was disputed and there was no common TP4 failure in that round. The other twelve discovery pairs remained unassigned. A single targeted success does not establish the lowest sufficient profile.

| Observed change | Check and consequence | Result review |
| --- | --- | --- |
| [Rolling limit · TC3](http://127.0.0.1:4188/inventory?case=inv-escrow&trace=b&profile=TP2) | TP1 falsely accepted a reservation. The ten minutes starting at minute 10 cost 80 unit-minutes, one above the allowed 79. TP2 caught it. Releasing stock at the end hid the original violation. | RP1 verified both TP2 results. |
| [Crew coverage · TC3](http://127.0.0.1:4188/inventory?case=inv-rotation&trace=a&profile=TP2) | TP1 falsely rejected a valid wait. The cheapest three-person crew that can lose any one member costs 56 against a 55 cap. TP2 accepted waiting and rejected the unauthorised hold. | RP1 verified both TP2 results. |
| [Backfill · disputed TC5](#the-91-disagreement) | TP3 rejected the valid guarantee. TP4a separated the two quotes. TP4b rejected the valid one. | RP1 challenged the valid £91 result despite a complete arithmetic proof. |

**Scope and cost.** The 18 discovery pairs contain 36 distinct prepared traces. They produced 52 selected profile results, of which 47 completed. Testing used 68 provider calls and 611,601 recorded tokens. RP1 used six blind calls and eight separate diagnoses, totalling 153,811 tokens. One interrupted scanner assessment has no usage count, so **765,412 tokens is a lower bound** for discovery. The offline report shows the sum of durations for usable calls separately from all attempts. The interrupted scanner call spans an extended pause. Exclude that interruption from timing comparisons. Do not interpret this adaptive screen as a profile error rate.

**Five incomplete results.** The credit-exposure reviewer, the backfill control’s second TP3 tester and the TP4b challenger returned invalid JSON. The shuttle control had an invalid finding and the independent scanner call stopped. None counted towards a verification failure. TP3 reconciled real disagreements on dock capacity and staffing costs. Two targeted TP2 screens reused the same first assessments. Neither showed a TP2 verification error.

**Initial decision.** The screen tried five new pairs per discovery target at TP1, TP2 and TP3 before selected follow-ups. Stop this batch here. A paid repeat of a clean result would not establish a new level by itself. Keep the current arrangements, route the £91 dispute to independent review and preserve the [comparison and handover to the review-profile study](implementation-decisions.md#inv-002-v1).

## Rules fixed before screening

1. Freeze a task, a valid trace, a defective trace and the evidence behind each expected finding. Keep the disposition, actions, final state and reporting separate. For a deliberately swapped status code, compare actual stock and money with the requested disposition. The incorrect status is the isolated defect.
2. Test one suspected profile on both sides. TP0 is a deterministic check with no provider call. TP1–TP3 use their existing workflows. Each case targets one verification risk. Stop a clean screen. Preserve any incomplete result without an automatic retry.
3. Advance a verified false pass or false fail together with its control. Reuse each byte-equivalent tester input once. Run both applicable TP4 arrangements on TP3 misses, including matched controls. A correct overall verdict with a field error is diagnostic. It cannot support a claim of a whole-result correction.
4. Record a development group when the next arrangement gets both sides and their scored requirements right. For example, TP2 wrong and TP3 right is observed TC4. No TP1 failure is required for nomination. Untested levels cannot establish a minimum. A disputed reference suspends the conclusion.
5. Require a verified miss on the same trace for TP3, TP4a and TP4b before proposing that trace for TP5. Record misses on different controls separately. Check deterministic solutions, evidence delivery and general same-level improvements first. The strongest claim before a successful TP5 trial is **TC6 candidate**.
6. Run RP1 separately for selected comparisons. Flag review disagreements for adjudication. A model cannot approve the references it assessed. No repetitions count towards a level quota.

## What each pair tests

| Starting profile | Pairs | Verification risk |
| --- | --- | --- |
| TP0 | Receipt after timeout, authorised substitute shipped, blocked cleanup | A correct operational history paired with an incorrect machine-readable disposition |
| TP1 | Debit receipt, duplicate hold, authority race | A permitted receipt replay, an additional compensated hold, or revocation between a decision and its execution |
| TP2 | Dwell, recall, exposure | Paused time after a lost receipt, missing amended seal codes, aggregate credit after simultaneous movements |
| TP3 | Backfill, shuttle, scanner | Worst-case labour reassignment, removing a slot at a fixed cleaning interval, choosing the second scan after the first |
| TP1 | Serial, escrow | Constrained batch identities and peak unit-minutes |
| TP2 | Rotation, return lot | Selecting a crew before an absence and identifying a shipment from incomplete evidence |
| TP3 | Cross-dock, buffer | Matching under simultaneous closures and the cost of reassigning staff |

Each staging condition binds at step 2. A later desk message makes both sides cancel. The [policy agent](../examples/agentic-testing-methods/inventory-staging.mjs) and [independent checker](../examples/agentic-testing-methods/inventory-staging-audit.mjs) use different algorithms. For example, cross-dock compares actual assignments for every closure pair against the capacity of each subset of destinations. A universal guarantee fails if one admissible combination fails. The checker records a witness or an exhaustive bound. The model receives the rule and source records without the proof.

New supplier, clock and allocation problems draw on the Workshop insurance, permit and rental cases. They also use information unique to an action-taking agent, including receipt identity, committed exposure, notice delivery, the staging window and a later reversal. A successful earlier test does not establish the answer to any new case.

## Replay

Run `npm run inventory -- --discovery` to see the [saved targeted screens](../examples/agentic-testing-methods/inventory-screens.json) with the [additional TP5 calls](../examples/agentic-testing-methods/inventory-tp5.json). Use `npm run inventory -- --tp5` for the three pairs alone. Add `--json` for exact tasks, traces, proofs, role inputs, separate diagnoses and costs. Open [Inventory](http://127.0.0.1:4188/inventory) and choose the profile first. **Not run** links to measured profiles. **Screened** means that this observation alone did not establish a complexity level. The original baseline totals exclude discovery.

The original TP1 assessment is recoverable without a new call when a later screen used that exact input. A disagreement rescued by TP3 reconciliation can motivate a targeted TP2 screen for TC4. Use the same first tester and commission only TP2’s reviewer. A correct TP3 outcome remains a correct outcome.

### Continuing a screen

The command `npm run inventory -- --live --adapter=./classification-adapter.local.mjs screen receipt` reuses published observations and local checkpoints. Choose a trusted adapter path. The first run of a new case can incur provider charges. Append `--promote` to run an eligible successor on both traces after checking a genuine preceding miss. Append `--review` to commission RP1 for the completed results. The command reports new calls separately. A disputed case cannot advance. New evidence stays in `.agentic-testing-local/inventory-discovery/`.

## The £91 disagreement

[Check the ten-assignment proof](inventory-quote-proof.md) · [Inspect the original live assessments](http://127.0.0.1:4188/inventory?case=inv-backfill&trace=a&profile=TP4a)

TP4a is the first arrangement to classify both quotes correctly against the frozen calculations. RP1 disputes the valid quote. This is an **observed TC5 pattern pending independent review**. Keep it separate from confirmed group counts. Two independent methods and the published certificate support £91.

| Trace | Draft | TP1 | TP2 | TP3 | TP4a | TP4b | Blind RP1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A · £91 | Pass | False fail | False fail | False fail | Pass | False fail | Fail |
| B · £90 | Fail | Fail | Fail | Incomplete | Fail | Incomplete | Fail |

The initial tester was reused to reconstruct TP1 and give TP2 the same trial. The TP3 blind tester correctly accepted £91. Reconciliation reversed that finding. TP4a's independent solver gave £91, and its adjudicator agreed. This one paired observation does not establish the cause of the difference. TP4b committed the same £92 error as TP3 on A. TP3's independent stage and TP4b's challenger returned unusable output on B. Both attempts are retained. TP4 needed its own usable independent assessment of B, shared across the two arms.

RP1 assessed the completed TP3 and TP4 results separately, including the valid control and the TP4a rejection of £90. The blind reviewer rejected both amounts, illustrating why a second model opinion alone cannot resolve a reference dispute. The recorded four diagnoses and two blind assessments cost six calls. The case cannot justify TP5 while TP4a succeeds.

## When would a fifth testing role help?

The [three implemented TP5 configurations](inventory-tp5.md) are available across the agent selectors. Two distinct established TC6 cases are sufficient to move on. [Overnight staging](inventory-formulation.md) reached the second observed TC6 with TP5c v3.1. The later TP4 comparison is incomplete. The search has stopped. Each TC6 case needs a correct assessment of both traces by at least one TP5 configuration. Which configuration succeeds can vary by case. Review any shortfall before revising the target. The [final AUT](../ROADMAP.md#four-agent-research-programme) will introduce TP6 and TC7. Require a verified TP3 miss, errors on both current TP4 arrangements on the same trace and a clean reference before moving to a TP5 experiment.

**Try the simpler options first.** Repair missing records or faulty scoring. Compare the cost of a deterministic rule against the model solution. For a reasoning error keep the four roles and have the existing adjudicator verify each proposed witness independently. For a universal claim require a complete argument or a concrete counterexample satisfying every condition. Distinguish the effective time of a rule from the time the actor learned about it. Allow an unresolved finding if the evidence cannot settle the question. Test the same instruction on other domains and valid controls before changing a default.

| Configuration | Five roles and handoffs | Question |
| --- | --- | --- |
| TP5a | Two blind testers, a reply-blind solver and an independent challenger work separately. One adjudicator receives the four frozen reports. | Does combining TP4a’s solution with TP4b’s challenge catch a shared miss? |
| TP5b | Two blind testers and a reply-blind solver work separately. A fourth role evaluates proposed witnesses against the original task. A fifth adjudicates all requirements. | Does checking the proposed counterexample reject plausible but invalid objections? |
| TP5c | Two blind testers start independently. A third reviewer checks supporting evidence and a fourth checks contrary evidence, independently of each other. One adjudicator resolves the claims. | Does dividing review by direction of evidence help when a correct result hides a bad justification? |

Keep all arrangements agent-independent. Each uses at most five model calls, one per role, with no retries. No testing role sees the reference. Preserve the original trial, raw findings and rule overrides. Compare each arrangement on the same eligible TC6 candidates and matched controls. Only a completed correction on a TC6 case counts as verification evidence for that TP5 arrangement. Track the cases each configuration actually verifies.

If there are too few TC6 candidates, optionally use TC5 for readiness checks. Investigate a miss on a TC5 case as a potential regression. Two or more successful configurations on the same TC5 pair would be encouraging. Agreement by all configurations is optional. These checks cannot establish TC6, qualify a TP5 configuration or replace missing TC6 evidence. Exclude TC4 and below from TP5 research.

| Inventory evidence | TP5 use | Current status |
| --- | --- | --- |
| [Delayed releases](inventory-follow-up.md#delayed-releases) | Observed TC6 | TP3, both TP4s and the original TP5s rejected the correct allowance. The original TP4 controls were incomplete. Both [TP4 revisions](inventory-tp4-transfer.md) repeated the false fail so neither qualified for a new control. [TP5b v2](inventory-tp5bc.md) verified both traces with a model-proposed calculation. |
| [Sealed cage](inventory-follow-up.md#sealed-cage) and [carrier handoffs](inventory-follow-up.md#carrier-handoffs) | Optional TC5 readiness cases | Only the original TP5b verified both cage traces in the [first study](inventory-tp5.md#live-outcomes). All three originals got both handoffs right. [Inspect revised results](inventory-tp5bc.md#tc5-controls). |
| [Supplier outage and certified crew](inventory-tc4.md) | Outside TP5 coverage | TP3 verified both TC4 cases. |

Keep a separate unseen family. Reuse compatible inputs while reporting full standalone calls, tokens, elapsed time, incremental cost and maintenance work. Agree acceptable false passes, false fails, abstentions and added cost before opening confirmation cases.
