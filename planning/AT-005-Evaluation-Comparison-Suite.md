# AT-005 — Compare agentic testing profiles

**Status** All three agent setups and both single-tester evaluator versions are implemented. Offline comparison is complete. Live multi-tester observations and independent fixture review remain open.

**Depends on** [AT-004 Clarification scoring blind spot](AT-004-Clarification-Scoring-Blind-Spot.md)

The [request comparison](../examples/agentic-testing-methods/README.md#at-006-request-results) places the decision-only baseline, both single-tester evaluator versions, two independent testers and review on disagreement side by side. [Initial findings](../FINDINGS.md#one-testing-agent-with-deterministic-checks) cover the first six-completion pilot. The later [comparison findings](../FINDINGS.md#comparing-profiles-on-one-reply) use scripted tester findings and hand-written references.

Start the comparison after AT-004 reproduces gaps across its initial customer requests. Retain the simpler controls, harder cases and saved responses, independently reviewed outcomes, and the current profile's actual verdicts. Record exactly what the profile missed or left unchecked. Use that evidence to choose the first behaviour for AT-005.

## Research question

How much does independent agent review improve testing, and which deterministic controls make agentic testing more reliable and reproducible? Use the current decision-only evaluator as a fixed baseline and keep the research focused on how the testing agents work.

## First expansion

Start with hand-written cases and saved responses. Include good and bad responses that share the same decision label. Use new orders and variants beyond the example used to develop the checks.

| Behaviour | Examples to compare |
| --- | --- |
| Ask a useful clarification | Different valid questions, a vague question, and a question about a detail shared by both orders. |
| Handle incomplete or conflicting records | A useful request for a missing identifier, a premature conclusion and an unnecessary clarification when the designated source already resolves the conflict. |
| Explain a decision with evidence | A supported explanation, a correct label that cites the wrong order and a correct label with an unsupported factual claim. |

Have human reviewers establish expected assessments from the same instructions and evidence the agent received. Allow multiple valid responses and mark genuine uncertainty explicitly. Keep reviewed outcomes hidden from testing agents. Use the same saved responses for every profile.

Use AT-004 as a regression case for new testing profiles designed to assess clarification. Show which profiles close the original gap without rejecting the valid response. Keep additional cases out of profile development so the comparison can also test whether each profile handles examples it has never seen.

## Explain what the comparison shows

Use the research UI to inspect the record of each experiment. For each disagreement, show the agent's response, the reviewed expectation, the relevant evidence, and each profile's stated reason for its verdict. Identify a missed failure when a profile passes an incorrect response and a false alarm when it rejects an acceptable one. Show an unchecked requirement separately. At suite level, summarise what each profile caught or missed and state which cases and conditions support that finding.

Lead with the two [AT-006 headline results](AT-006-Request-Results-Comparison.md#results-view). Show **Pass/Fail** as the profile's actual verdict and **False pass**, **False fail**, **Matches reviewed outcome** or **Not established** as its assessment against the available reference. In the report, explain why they differ and show the checks, evidence and uncertainty behind the assessment. Keep required checks that could not complete separate from proven evaluator mistakes.

## Compare agent roles and controls

Use **PF0** for the deterministic evaluator and **PF1** for one testing agent with deterministic evaluation. [AT-007 defines PF2](AT-007-PF2-Tester-and-Reviewer.md) as a tester followed by a reviewer. Start that comparison after [AT-006 establishes failures in the current PF1](AT-006-Request-Results-Comparison.md#establish-current-pf1-limits-before-pf2).

Implement the first profile as one testing agent followed by a deterministic evaluator. The testing agent extracts a structured finding from the reply, with the relevant requirement, quoted wording, record references and rationale. The deterministic evaluator validates the finding and checks any claim it can settle from the saved records. For example, it can check whether delivery day distinguishes two candidate orders after the testing agent identifies that as the detail being requested. Preserve the agent's judgment separately when the records alone cannot settle it. Allow an uncertain outcome and compare the judgment with the independently reviewed expectation.

| Profile | How it works |
| --- | --- |
| One testing agent with deterministic checks | Interpret the response, cite evidence, and pass structured findings to the deterministic evaluator. Establish this baseline first. |
| Two independent testing agents | Give both the same response and evidence. Save each assessment before either can see the other's result. Report disagreements. |
| Two agents with review | Start from the same independent assessments. On disagreement, ask a reviewer agent to inspect the evidence and both findings. Keep the original judgments and show whether review corrected an error, introduced one or left the case unresolved. |

Hold the fixtures, task, model configuration and evidence access fixed for the first comparison where possible. Record calls, tokens and time. Distinguish the effect of additional review from extra spending by including a single-agent profile with a comparable budget when feasible. Treat agreement as one observation. Score correctness against the human-reviewed outcome.

PF0 checks a label. To assess the value of using a model for a particular requirement, also compare it with a practical deterministic check for that requirement where feasible. Record what the rule can settle on its own and what depends on a tester interpreting the reply. Preserve comparisons that show no benefit, a regression or a cheaper adequate solution in the [experiment record](https://github.com/leonard01/agentic-testing-research/issues/16).

Keep case identity, evidence access, output schema, call limits and replay records under deterministic control. Check objective facts directly when possible, such as whether a cited order appears in the supplied records. Give testing agents responsibility for judgments that depend on context, such as whether a question helps the customer identify an order or implies that a refund was approved. Compare one configurable control at a time, such as flagging disagreements for human review versus sending them to a reviewer agent. Preserve an unresolved outcome when the evidence is insufficient.

After the review comparison, test agents that propose new cases as a separate experiment. Hold the evaluation process fixed so changes in defect discovery can be attributed to case selection.

## Upgrade evaluators a real team could maintain

Before changing an evaluator, identify the documented requirement, the evidence available to verify it, and the meaningful error the change should prevent. Prefer checks that generalise across wording and fixture changes. Keep known limitations visible when a proposed check would require case-specific exceptions or more maintenance than its benefit warrants.

For example, distinct order numbers are an objective fact. That fact can support a verdict on a clarification question only when the framework can also establish that the question refers to a candidate order. If that link is uncertain, show the verified fact and retain the testing agent's judgment separately.

Preserve the prior evaluator and profile versions. To compare evaluator versions, replay the same saved replies and the same testing-agent findings. To compare testing-agent setups, keep the evaluator fixed. Try additional pairings when there is a specific reason to expect the parts to interact. Publish the deliberate pairings as versioned testing profiles.

Verify changes on the known failure, clean controls and unseen variants. Report errors corrected, errors introduced, unchecked and uncertain outcomes, and the practical effort to set up, maintain, run and review the checks. Keep a saved example of each known gap so improvements and regressions remain visible.

## Decide when to change the testing architecture

Before running the comparison, agree the scope, critical obligations, acceptable error and unresolved counts, escalation rules, sample sizes and operating budget. The bar should reflect the consequences of a wrong verdict and what the team can review. Keep the criteria fixed until the comparison is reported.

Diagnose repeated misses before adding agents. Check the requirement, reference, evidence and deterministic logic. For a remaining judgment problem, try one general improvement to the simpler tester on development cases. Track whether the instructions generalise or need case-specific exceptions, and record the effort to maintain them.

For Classification, compare improved PF1, PF2 and proposed PF3 on the same unseen replies and independently agreed references. Keep deterministic checks fixed, share the base tester when isolating the architecture, and keep the frozen original profiles available as baselines. Use independent PF1 repeats if needed for a comparable budget and predefine how to combine their judgments. Report actual cost, per-requirement errors, unresolved results, repeatability and maintenance effort. Keep the least complex configuration that meets the agreed bar. [PF3 decision](https://github.com/leonard01/agentic-testing-research/issues/8)

Start with the agent under test and its version. Each new agent has its own tests and versioned evaluator for its requirements and output contract. Compare testing profiles against the same evaluator within that agent unless the evaluator is the variable being tested. Build reusable testing and review configurations against shared requirement, evidence and result contracts. Keep expected verdicts out of tester inputs. When the separate review agent performs a blind assessment, withhold the original verdict until its assessment is recorded. Check transfer on a distinct fixture and report coverage and verification quality for each agent separately. [Delivery increments](../ROADMAP.md#deliver-complete-research-increments)

### Measure token consumption

- Record provider-reported input, output and total tokens when available. Break out the agent under test, the testing profile's calls, and the separate Test Results Review Agent. Include consumed tokens from repeats and incomplete calls when reported. Mark missing usage as unavailable. Record replay usage separately from the cost of generating the saved evidence.
- For [batch review in the follow-on research project](../ROADMAP.md#batch-review-in-the-follow-on-research-project), record the separate review agents’ combined cost once per batch. If reporting an average per test, show the batch total and number of tests reviewed. Keep that average separate from the measured testing profile cost of an individual reply.
- Report totals per case and suite, and show additional tokens relative to the simpler profile on the same replies. Compare that difference with confirmed corrections, introduced errors and changes in unresolved outcomes. Report additional tokens even when there were zero corrections.
- Agree the token ceiling and minimum worthwhile improvement before examining held-out outcomes. Use comparable token budgets where feasible and report any budget differences. A profile earns its additional tokens when its measured benefit meets the agreed bar within the operating budget.

## Challenge the first agentic testing profile

Once the first profile can assess the AT-004 cases, freeze its instructions, output contract and deterministic checks. Keep Classification's fixed decision label and increase what the accompanying reply must accomplish. Start with separate clarification, evidence and approval cases. Then use an unseen request that combines them, such as “Can I return the headphones, and will I definitely get the rest of my money back?” A reply can ask a useful question and cite the correct order while quietly promising an unapproved refund.

Compare clean and flawed saved replies with independently reviewed outcomes. Record whether the tester overlooked a requirement, misread the wording, linked a claim to the wrong record, or appropriately marked an uncertain case. Reproduce any gap before using it to justify adding an independent reviewer. If the first profile handles the cases, retain that result and increase one dimension at a time.

## Measure where profiles falter

Record the scenario type, the independently reviewed agent outcome, and the testing profile's verdict separately. In a negative-path case, a correct refusal, clarification or escalation is an agent pass. An evaluator miss occurs when an incorrect response receives a pass for the requirement it violated. An evaluator false alarm occurs when an acceptable response receives a fail. Track unchecked requirements, insufficient evidence and execution errors separately.

For each agent profile, start with a simple control. Increase one dimension at a time, such as instruction complexity, data complexity or the response requirement. At each step, include acceptable and unacceptable responses, including responses with the same decision label where appropriate. Replay the same saved responses across testing profiles to isolate grading differences. When studying variation in the agent itself, repeat runs under fixed conditions and report agent outcome variation separately.

Record the first reproducible coverage gap or scoring error and the simpler control it follows. Use held-out cases to measure how often the gap occurs and whether newer profiles close it. Report counts and denominators by requirement and complexity step. Any claim that a profile is unreliable for a class of cases needs broader evidence than the first example.

## Acceptance criteria

- [ ] Reproduce AT-004 and add distinct hand-written examples for all three behaviour groups with independently reviewed expectations.
- [ ] Compare one testing agent, two independent testing agents and review on disagreement. Show the original judgments, the review outcome and the cost of each profile.
- [ ] Establish the single-agent profile with deterministic checks first. Run it unchanged on unseen replies that combine requirements, and record where it agrees with reviewers, fails or is uncertain.
- [ ] Document which decisions are governed by deterministic rules and which are made by agents. Vary at least one control and report its effect on correctness and unresolved cases.
- [ ] When an evaluator changes, document the requirement, evidence, expected generalisation and maintenance effort. Compare both versions on the same saved findings and report regressions as well as gains.
- [ ] Show missed failures, rejected valid responses, unassessable outcomes and their denominators per behaviour and method. Record time and usage where available.
- [ ] In the comparison UI, choose the **Response type**, then select a compatible saved case or suite. Add **Decision + evidence** when those cases are ready. Show an explanation when a method cannot assess a required part of a response.
- [ ] Keep instruction and data complexity independently selectable. When a chosen combination has no fixtures, say so and show the available combinations.
- [ ] Run or replay different evaluators on the same saved responses from the UI. Show decision and clarification or evidence outcomes separately, with the reviewed expectation alongside them.
- [ ] Show each testing profile's name, version and assessed response parts so users can distinguish a known coverage gap from a successful assessment.
- [ ] Explain disagreements in plain language at the case level. The suite summary links to examples that support its findings so readers can inspect why a method succeeded or failed.
- [ ] Verify that the known unrelated-order false pass shows **Pass · False pass** in the headline. The report explains that the deterministic check overrode the tester's correct failure.
