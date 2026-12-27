# Test complexity (TC)

Test complexity describes the level of testing profile needed to verify a case correctly. For example, **TC3** describes a case where TP1 made a verification error and TP2 corrected it. The review profile (RP) checks the result separately.

Earlier reports used the prefix C for these same levels. The rename preserves the grouping rules, profile versions and saved results. Source identifiers such as Workshop slot `C3` still identify records.

For an independent assessment of the method, use the [review handover](complexity-case-review-handover.md). It includes a worked case, saved trials and questions about what the evidence establishes.

## Choosing the next experiment

**Always start a new testing profile with the immediately preceding profile’s verified false passes and false fails.** Identify the exact saved reply, requirements, records, independent reference and prior trial. If there are no such failures, gather evidence on the existing profile first. A TP2 miss qualifies a reply for TP3 regardless of TP1. Every TP4 arrangement starts from TP3 failures. A nomination alone cannot establish that the higher level is required. Check whether a general revision or another arrangement at the existing level covers the gap.

A case label alone, a correctly rejected defective reply, a reasoning error inside a correct overall verdict, a timeout or a disputed reference cannot qualify a new challenge. Keep matched controls and execution diagnostics separate. Test general same-level improvements before adding complexity.

Keep historical eligibility and a current correction distinct. A historical failure can be replayed for regression testing. Credit the next profile with a correction only if the paired predecessor got the same reply wrong and the next profile got it right. Count repeated observations separately from distinct replies and families.

For each new agent under test, start with decisions that its capabilities make possible. Include some tests inspired by verified errors on earlier agents where the same reasoning is relevant. Give each new task its own reference, controls and observed results. See [Workshop case designs](workshop-case-design.md) for examples.

## Screening candidates

Use the fewest new model calls that can answer the question. First check the saved trial, exact reply, reference and configuration. Replaying evidence costs no calls and adds no observations. Establish the reference and check the matched valid and defective replies offline before a live screen.

1. **Discovery.** If fresh evidence is needed, run each prepared reply once with only the preceding profile. Use TP0 for TC2, TP1 for TC3, TP2 for TC4 and TP3 for TC5. Use the full workflow of that profile, including conditional stages. Skip generating a reply, other profiles and separate results review. The shared [candidateProfileIds](../examples/agentic-testing-methods/paired-profiles.mjs) selection supports both domains.
2. **Correct verdict.** Move on after a clean result. One success establishes only what happened on that trial. If the findings show a concrete risk of an intermittent miss, such as a tester using a false premise or reconciliation rescuing an incorrect assessment, consider one fresh repeat of that exact reply. Record the reason. Keep the task, reference, settings and reply fixed. Stop after the repeat unless a separate study needs more trials.
3. **Wrong verdict.** Check the evidence, scoring and reference. A single genuine overall false pass or false fail is enough to nominate that reply. A timeout or an unresolved result gives no verdict. Preserve all attempts and keep matched controls separate.
4. **Recurrence or comparison.** For a frequency claim, set the sample and trial count in advance. Report misses over completed trials, incomplete attempts and cost separately. Selective repeats cannot estimate a general error rate. Use the next profile on a qualifying reply to assess a correction. Reserve all-profile runs and independent reviews for claims that require them, including the [new agent baseline](#establish-the-baseline).

For more complex agents, choose what varies. Repeat the tester on a frozen conversation, tool results and final state to measure verification consistency. Run the agent under test afresh from the same initial state to measure behaviour across different paths. Check each new path against its applicable reference. Start by sampling distinct high-risk paths. Repeat selected paths when the claim concerns stability or rare failures. Complexity alone sets no fixed run count.

## What the current menu displays

A case is **TC1** when TP0 and every current higher profile have no known verification issues. The historical TP0–TP3 grouping below describes the older reports and the first four levels.

| Case group | Known issues below | No known issues from |
| --- | --- | --- |
| TC1 | None | TP0 |
| TC2 | TP0 | TP1 |
| TC3 | TP0 and TP1 | TP2 |
| TC4 | TP0 through TP2 | TP3 |
| TC5+ in earlier reports | TP0 through TP3 | Unknown |

The **Workshop selector** uses the exact TP3 false passes and false fails to decide which cases need TP4 evidence. Earlier lower-profile successes cannot exclude a TP3 miss. The [TP4 pilot](tp4-pilot.md) supplies the saved verdicts. Inspect the separate TP4 pilot for the two arrangements and their costs.

### Workshop pilot groups

These groups describe the saved development replies. A confirmed reference applies to one case revision. Establishing a minimum or a unique contribution requires the [full configuration comparison](#comparing-configurations), including matched controls.

TP4a and TP4b share a complexity level. Either can establish TC5, even after the other failed. A revised adjudicator can do so without adding a role. For the same task and oracle revision, one configuration must cover every affected reply correctly, with no wrong overall verdict in that configuration and revision. Never combine partial successes across arrangements, response contracts or prompt revisions. Keep earlier misses and incomplete attempts visible. A missing verdict cannot establish a failure.

The owner confirmed the exact insurance and amended permit references. Changing the records, reply, requirements or proposed judgments returns that case to provisional status. This confirms the examples for research. It makes no claim about production reliability.

| Workshop filter | Rule | Saved cases |
| --- | --- | ---: |
| TC5 | One TP4 configuration verified all affected replies. Insurance and amended permit are confirmed via TP4a. Equipment rental is provisional via TP4b’s compact follow-up. | 3 |
| TC6+ | A TP4 verdict was wrong on a TP3 failure and no configuration has verified the whole case. Investigate improving TP4 before escalating. | 0 |
| TP4 pending | One or more historical TP3 misses lack a completed TP4 verdict on that exact reply and reference revision. | 4 |

The four pending cases are priority, attendance, closures and crews. Pending status alone does not resolve a reference dispute. The selector counts cases, so two insurance replies and repeated trials still contribute one case. A halted call never assigns TC6+. Use **Mixed results** for other non-monotonic observations and **Unconfirmed** where usable evidence is missing. The earlier offline TP0–TP3 round still reports its original groups.

## Establishing a case during discovery

Use adjacent profile levels. A genuine overall verification error on TP4 nominates a **TC6 candidate**. Once at least one TP5 configuration verifies the same reply and its matched control on all requirements, the case is **established as TC6** for the tested versions, provided no TP4 configuration has verified the pair. A TP5 success on a TC5 readiness check cannot do this. The same rule applies at other adjacent levels. Earlier levels need no fresh runs to establish this observed group.

Retain a previous valid result if a later experimental revision cannot complete. A stop supplies no new verification evidence. If a simpler revision subsequently verifies the pair, use the simpler observed group and retain the higher profile’s success as a historical result. A stronger claim about the minimum across all possible configurations or reliability on unseen cases needs the wider comparison below.

## Comparing configurations

These rules extend the observed menu groups for [multi-configuration research](../ROADMAP.md#testing-profile-configurations). Preserve the original menu snapshot. Report an evidence-supported minimum separately from the observed group and from the next experiment.

**Count numeric levels once.** TP0 has no testing agents. TP4a, TP4b and TP4c share a four-role ceiling but use different arrangements. Each configuration needs its own evidence. A model, prompt, evaluator or policy revision is a separate versioned setting. Record actual activations and costs. Never treat an inactive challenger as having made a judgment.

1. **Freeze the comparison set.** Record the applicable configurations at each level, versions, policy, evidence access, role limits, valid and defective controls, reference versions and criteria for adequate coverage and repeatability. Explain exclusions in advance. Future proposals do not count as available configurations.
2. **Assess each configuration independently.** Require the same frozen cases and matched controls. Check every applicable obligation and the overall result. A correct final verdict can hide a wrong reason. A confirmed coverage gap can establish inadequacy for that scope even if every check that ran was correct. Keep incomplete attempts, disputed references and scoring defects separate from tester errors.
3. **Determine the minimum.** A level qualifies when at least one configuration meets the agreed criteria across the whole case. Confirm it as the minimum only when every in-scope configuration at every lower level has demonstrated inadequacy. Never assemble a passing configuration from the best individual answers of several variants. A missing lower-level comparison leaves the minimum **Unconfirmed**. Record the lowest successful configuration observed so far.
4. **Keep differences visible.** If one arrangement qualifies and another at that level demonstrably falls short, mark **Configuration-dependent** and name both. If a sibling is untested, label it untested. A verified regression above a successful lower level is **Mixed results**. Preserve the lower success and the specific higher regression. Retain the original versions on reassessment.

For an established minimum at TP level *n*, the uncapped case group is **TC(n + 1)**. A lower bound alone does not confirm an exact minimum. Examples below assume the agreed evidence requirements were met wherever an outcome is conclusive.

| Evidence | Record before display grouping |
| --- | --- |
| All lower configurations inadequate. TP4a and TP4b both qualify. | TC5 supported by both tested arrangements |
| All lower configurations inadequate. TP4a qualifies and TP4b fails. | TC5 · Configuration-dependent · TP4a |
| All lower configurations inadequate. TP4b qualifies and TP4a fails. | TC5 · Configuration-dependent · TP4b |
| Lower levels ruled out. TP4a fails, TP4b qualifies and active TP4c is untested. | TC5 · Configuration-dependent · TP4b · Comparison incomplete. No unique contribution yet. |
| Every applicable configuration through TP4 is demonstrably inadequate. TP5 is untested. | TC6 candidate · Exact minimum unconfirmed |
| TP3 qualifies. TP4a regresses while TP4b qualifies. | Mixed results · Preserve the TP3 success and TP4a regression |
| TP4a qualifies. An applicable TP3b comparison is missing. | Unconfirmed minimum · TP4a observed successful |
| All tested arrangements through TP3 inadequate. No usable TP4 result. | TC5 or higher if every in-scope lower arrangement was assessed. Exact minimum unknown |

## Comparing every active configuration

**Screen one profile to find a failure. Compare every active, applicable configuration at the candidate level to understand it.** Keep the candidate, the lowest supported level and comparison completeness as separate fields. The following workflow applies to research comparisons and planned reporting.

1. **Discover.** Target a suspected weakness in one configuration. An independently verified overall false pass or false fail by TP3 nominates the exact reply or trace for TP4. Preserve the trial and its matched control. A nomination allows an exploratory comparison while other configurations remain untested. It does not establish that the lower level is exhausted. Do not infer outcomes for simpler profiles or require a full sweep to discover a candidate.
2. **Compare.** Before opening results, freeze the active configurations, versions, applicability and exclusions for that level. Give every applicable configuration every candidate and its matched controls under the same requirements, evidence and reference revision. Follow the agreed repeat plan even after a success. A proposed configuration enters the comparison only when active. An adaptive sample or a pairwise pilot can inform discovery but cannot fill omitted cells.
3. **Report coverage.** Show planned, attempted and conclusive configurations per case. A stopped, unrun, disputed or otherwise inconclusive comparison stays open. A successful configuration can support the level while the comparison is incomplete. Require one configuration to satisfy the whole case. Preserve every other configuration’s outcome and keep any cost-based preference separate.
4. **Check regressions.** Include selected lower-complexity controls, especially where a simpler profile succeeded. Record a higher-level regression alongside that success. Keep these controls separate from the candidate count. For this project, TP5 may use TC5 controls for readiness if eligible TC6 cases are scarce. Investigate each TC5 miss. Two or more successful configurations per TC5 control pair are preferred. Unanimity is optional. Exclude TC4 and below from TP5 trials. Only successful corrections of genuine TC6 cases verify a TP5 configuration. Record coverage per case and configuration.
5. **Escalate.** Apply the [revision checkpoint](#before-adding-complexity). Advance a case to the next level only when every applicable configuration at the current level has demonstrated inadequacy and no simpler solution already covers the case. Resolve missing lower-level evidence before claiming a minimum. Exhausting TP4 produces a **TC6 candidate**. Confirming TC6 also needs a qualifying TP5 configuration and evidence ruling out the lower levels.
6. **Reassess on activation.** When TP4d becomes active, run it on applicable TC5 cases and open candidates, plus TC6 and higher cases that previously defeated TP4. Include matched controls and selected regression cases. Use the original evidence where comparable. Rerun affected comparisons if requirements, evidence or scoring changed. Recalculate coverage, contributions, supported minima and recommendations. Keep the old configuration set and decisions as versioned history.

### Unique verification contribution

For each configuration, count distinct cases where it alone meets the whole-case criteria and **every other applicable configuration at that level demonstrably falls short**. Report the count over cases with conclusive results for all applicable configurations, including the configuration being measured and at least one alternative. Publish the eligible comparison set, excluded cases and reasons. Count each case once across paired replies and repetitions. Report an unavailable comparison when there is no eligible denominator.

For example, if TP4a fails, TP4b qualifies and active TP4c is untested, show **TP4b successful · 2 of 3 conclusive · comparison incomplete**. With lower levels ruled out, TC5 is supported. If TP4c later qualifies, TP4b shares the success. If TP4c demonstrably fails, TP4b earns one unique contribution. Neither outcome requires TP5. A later TP4d success can remove that unique contribution without changing TC5.

Use this measure alongside shared successes, regressions, coverage, cost and time. A discovery set selected to expose a particular weakness cannot establish how often a configuration will help in production.

## Display ceiling

Choose the top case group for the active set of numeric TP levels. The ceiling is a presentation setting shared by the menu, comparisons, reports and exports. Count TP0 once and each active numbered level once, regardless of its letters. Record the chosen ceiling with the suite or report so later changes do not alter historical views.

| Example active levels | Example menu | Meaning of the last group |
| --- | --- | --- |
| Six levels, TP0–TP5 | TC1, TC2, TC3, TC4, **TC5+** | Display TC5 and harder cases together |
| Ten levels, TP0–TP9 | TC1 through TC6, **TC7+** | Display TC7 and harder cases together |

These examples illustrate configurable choices. Adding an arrangement does not raise the ceiling. When an exact level or a supported lower bound reaches the ceiling, group it under the top label. Retain any weaker lower bound as recorded. A case known only to be TC5 or higher cannot be promoted to TC7+ by changing the menu. Keep **Mixed results** and **Unconfirmed** visible.

For example, TP5b as the confirmed minimum gives TC6. A TC5+ menu groups that case under TC5+ and a TC7+ menu shows TC6. Both open the same TP5b evidence. Keep the uncapped value or lower bound, certainty, supporting and failing configurations, versions, denominators and evidence links available in details and machine-readable exports. Never use a capped label to select a testing profile automatically.

## Before adding complexity

The UI records observed issues immediately. Treat a higher group as a reason to investigate. Before recommending a higher profile for a family, use this checkpoint.

1. Inspect the exact reply, task, evidence and requirement. Check the reference independently. Separate a tester error from a scoring override, missing input or failed execution. Fix shared defects at their source and compare every affected profile with the same rule.
2. Try one bounded revision at the existing level. Compare a different configuration separately if the arrangement itself may explain the error. Keep the roles and call ceiling fixed. State the general behaviour it addresses before editing. A fix must work when IDs, names, numbers, wording and record order change. Never use a fixture identifier, expected answer, exception list or distinctive phrase as a shortcut.
3. **Give the preceding level the same capability.** When a higher profile succeeds with a new tool, calculation, prompt technique or evidence format, check whether each relevant predecessor configuration can use it within its existing roles and call ceiling. Keep the public task, replies, requirements, reference and evaluator fixed. Reuse only compatible assessments. Recompute any formula independently from the public records. Never supply a higher profile’s formula, rationale or answer to the predecessor. Record the revision, tool cost, output format and limits. Document why a capability cannot transfer if it needs another role or call.
4. Test the original miss first. Spend on its matched opposite control only for configurations that correct it on every scored requirement. A correct pair from one simpler revision takes precedence over the higher-level result for the observed group. For example, a TP3 error corrected on both replies by TP4b with a calculator supports TC5, even when TP5b succeeded first. Retain the earlier trials and labels as history. A missing verdict or incomplete control leaves the comparison open. If both simpler configurations still make genuine errors, the higher result remains relevant. This comparison tests the need for another role. It cannot isolate the calculator’s effect when instructions or response format also change.
5. Replay the original failures with valid and defective controls. Rerun any changed prompts. Check fresh examples from other families, report regressions, unresolved outcomes, tokens and maintenance, and retain both revisions. A single success is insufficient to close a confirmed issue.
6. Stop after this pass and review the trade-off. Continue tuning only with a new general hypothesis and a bounded budget. If the next fix needs exceptions, exceeds the budget or causes a regression, reject it. Before adding a level, complete the [comparison of active configurations](#comparing-every-active-configuration) and establish that repeatable material failures warrant it. If evidence is thin, gather evidence first.

Use the [TP3 pilot](pf3-pilot.md) as a worked example. The same checkpoint applies to future profiles and the separate Test Results Review Agent.

## Establish the baseline

Follow the [new agent verification checklist](../ROADMAP.md#establish-verification-results-for-each-new-agent-under-test). Record the first results on prepared valid and defective replies before drawing conclusions about test complexity levels. Independent review is a separate measurement. A profile can agree with a review agent and still conflict with the reference. A missing review, a stopped call and a wrong verification have different meanings.

## How to read the evidence

- A correct rejection of a defective reply is successful verification. A false acceptance, false rejection or wrong requirement judgment is a verification issue.
- Saved findings and open confirmed issues drive the groups. The evidence shows whether the issue came from a saved live assessment, deterministic replay, scripted example or manual confirmation. Timeouts and unresolved judgments remain in run evidence.
- A fresh pass on another reply leaves an open issue in place. Resolve it after the original reply and check receive the corrected judgment. Keep historical results available for replay.
- The grouping describes observed issues so far. Use independent references, repeats and matched controls when researching whether the profiles are reliable across a larger scope. Instruction settings, data and conversation depth remain separate attributes.

## Workshop scheduling

[Workshop scheduling](workshop-scheduling.md) uses the same minimum-profile rule. The case menu shows inventory and constraints separately from observed TC levels. A complete paired live assessment of an exact prepared reply contributes evidence. A replay of the scripted acceptance control, a fresh response without a reference, an interrupted comparison or a disputed reference cannot establish the group. The view reports how many distinct prepared replies have coverage. Check both sides of the pair and use fresh trials before making a claim about recurrence.

The [workshop limits study](workshop-limits.md) records a TC3 example on the active profiles. A projected TC4 in the attendance case uses revised TP3 instructions. Projected levels describe the frozen experimental pair only. A stopped control leaves the projection unconfirmed. The [repeat](workshop-scheduling.md#results-of-the-search) did not reproduce that TC4 projection. An RP1 dispute on an experimental revision should be reported separately from the historical menu level. Use the [review handover](workshop-review.md) to recalculate defensible levels from the records.

## Simulated Inventory Operations

The [initial baseline](inventory.md) uses one valid trace and a defective counterpart for each request. Compare both against every testing configuration. A trace records attempts, committed effects, notices and the resulting state. The label reflects observed verification errors across the pair. The size of the order and number of simulated tools do not determine the group. Keep TP4a and TP4b at one numeric level and preserve each outcome. Treat a gap or a disputed obligation as unresolved. Local policy runs and authored fault controls are separate from these observations.

The [targeted Inventory screens](inventory-discovery.md) record the exact profiles that ran. A correct TP0 separation on a directly wrong decision gives an observed TC1 control. A tested correction at the next level is distinct from a supported minimum across all lower levels. Retain the observed pattern alongside any unresolved reference dispute. A controlled search can end without a new testing profile.

## Examples from Classification

- **TC1** includes the day-30 decision-only boundary case.
- **TC2** includes the unrelated-purchase clarification case. TP0 has a known false pass.
- **TC3** includes the local filing cutoff case. The saved evidence shows TP0 and TP1 errors and no known TP2 issue. The scripted refund example also has a scripted TP1 error.
- **TC4** includes the unknown weekday, signed amendment, replacement delivery and corrected support note under the current profile versions. In offline replay, changing only the scoring rule removes the last three errors from both simpler profiles. Their baseline issues remain visible while verification is pending.

Run tests, Request results, the Review agent and exports use the same current grouping rule. Open **Test complexity** for the per-profile issues and an evidence download.
