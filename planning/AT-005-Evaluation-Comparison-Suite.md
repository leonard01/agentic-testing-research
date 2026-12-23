# AT-005 — Expand the evaluation comparison suite

**Status** Proposed for planning

**Depends on** [AT-004 Clarification scoring blind spot](AT-004-Clarification-Scoring-Blind-Spot.md)

## Research question

Which evaluation approaches catch meaningful failures across different agent responsibilities, and where do they reject valid responses or require human review?

## First expansion

Start with hand-written cases and saved responses. Include good and bad responses that share the same decision label. Use new orders and variants beyond the example used to develop the checks.

| Behaviour | Examples to compare |
| --- | --- |
| Ask a useful clarification | Different valid questions, a vague question, and a question about a detail shared by both orders. |
| Handle incomplete or conflicting records | A useful request for a missing identifier, a premature conclusion and an unnecessary clarification when the designated source already resolves the conflict. |
| Explain a decision with evidence | A supported explanation, a correct label that cites the wrong order and a correct label with an unsupported factual claim. |

Have reviewers establish expected assessments from the same instructions and evidence the agent received. Allow multiple valid responses and mark genuine uncertainty explicitly. Use the identical saved responses for the current decision-only baseline, a deterministic evaluator with checks appropriate to the response type, an agentic evaluator and a combined approach. Record evaluator settings and budgets.

Use AT-004 as a regression case for new testing profiles designed to assess clarification. Show which profiles close the original gap without rejecting the valid response. Keep additional cases out of profile development so the comparison can also test whether each profile handles examples it has never seen.

## Explain what the comparison shows

The UI serves as a demo and a research record. For each disagreement, show the agent's response, the reviewed expectation, the relevant evidence, and each profile's reasoning for its verdict. Identify a missed failure when a profile passes an incorrect response and a false alarm when it rejects an acceptable one. Show an unchecked requirement separately. At suite level, summarise what each profile caught or missed and state which cases and conditions support that finding.

## Find where the deterministic profile falters

Record the scenario type, the independently reviewed agent outcome, and the testing profile's verdict separately. In a negative-path case, a correct refusal, clarification or escalation is an agent pass. An evaluator miss occurs when an incorrect response receives a pass for the requirement it violated. An evaluator false alarm occurs when an acceptable response receives a fail. Track unchecked requirements, insufficient evidence and execution errors separately.

For each agent profile, start with a control where the deterministic check agrees with the reviewed outcome. Increase one dimension at a time, such as instruction complexity, data complexity or the response requirement. At each step, include acceptable and unacceptable responses, including responses with the same decision label where appropriate. Replay the same saved responses across testing profiles to isolate grading differences. When studying variation in the agent itself, repeat runs under fixed conditions and report agent outcome variation separately.

Record the first reproducible coverage gap or scoring error and the simpler control it follows. Use held-out cases to measure how often the gap occurs and whether newer profiles close it. Report counts and denominators by requirement and complexity step. Any claim that a profile is unreliable for a class of cases needs broader evidence than the first example.

## Acceptance criteria

- [ ] Reproduce AT-004 and add distinct hand-written examples for all three behaviour groups with independently reviewed expectations.
- [ ] Show missed failures, rejected valid responses, unassessable outcomes and their denominators per behaviour and method. Record time and usage where available.
- [ ] In the comparison UI, choose the **Response type**, then select a compatible saved case or suite. Add **Decision + evidence** when those cases are ready. Show an explanation when a method cannot assess a required part of a response.
- [ ] Keep instruction and data complexity independently selectable. When a chosen combination has no fixtures, say so and show the available combinations.
- [ ] Run or replay different evaluators on the same saved responses from the UI. Show decision and clarification or evidence outcomes separately, with the reviewed expectation alongside them.
- [ ] Show each testing profile's name, version and assessed response parts so users can distinguish a known coverage gap from a successful assessment.
- [ ] Explain disagreements in plain language at the case level. The suite summary links to examples that support its findings so readers can inspect why a method succeeded or failed.
