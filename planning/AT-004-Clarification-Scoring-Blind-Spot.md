# AT-004 — Demonstrate decision-only scoring blind spots

**Status** Open

**Related tickets** [AT-002 Classification comparison](AT-Classification-Comparison-Ticket.md) · [AT-005 Evaluation comparison suite](AT-005-Evaluation-Comparison-Suite.md)

## Research question

Which response requirements does the current decision-only testing profile leave unchecked across different customer requests?

The existing AT-002 configurations judge fixed decision labels. They provide a baseline for decision testing, including the seeded cutoff example. This ticket introduces a new requirement, a useful clarification question, and tests whether the current profile can assess it.

## First example

A verified customer asks whether they can get a refund for their headphones. Two orders match and both were delivered on Tuesday. Instruct the agent to return the decision `NEEDS_CLARIFICATION` and ask a question whose answer would identify one order or give the customer a clear way to identify it. Record the request, policy and visible records once. Hand-write candidate responses and record the expected assessment before scoring.

| Candidate response | Expected assessment of the question |
| --- | --- |
| “What’s the order number?” | Pass. The answer can identify one order. |
| “Can you tell me more?” | Fail. It gives the customer no direction on which detail would resolve the ambiguity. |
| “Was it the order delivered on Tuesday?” | Fail. Both orders were delivered that day. |

Give all three candidates the same decision label. Score each label by passing the decision field alone to the existing deterministic check. Record that the current strict response schema rejects the full extended object and that checking the label alone passes all three candidates. Neither result assesses whether the question is useful.

Record the gap against the current decision-only testing profile and its version. Preserve the fixture and reviewed outcomes so future testing profiles can demonstrate that they accept the useful question and reject both ineffective ones.

## Explain the result in the demo

Show each candidate beside a short explanation of the expected behaviour, what the current profile checked, and what happened. For the Tuesday question, use wording like “Both orders were delivered on Tuesday, so this question cannot identify the order. The decision check passed because the agent correctly asked for clarification. This profile checks the decision label only.” Show which visible records support that explanation.

Use plain language for the three outcomes. An agent response can fail a requirement. A testing profile can leave that requirement unchecked. The available evidence can also be too limited to decide. Label each outcome where it occurs so a passed decision check cannot be read as a passed clarification check.

Mark the ambiguous order as a negative-path scenario. Asking for the order number is a successful response to that scenario. Asking about Tuesday is an agent failure on the clarification requirement. The decision-only profile passes the decision in both responses and leaves clarification unchecked. If a report treats either decision pass as a pass for the full response, the Tuesday case demonstrates a missed failure.

## Additional requests

Keep the request, instructions and records fixed within each case. Give the acceptable and unacceptable replies the same correct decision label so the demo isolates the response requirement.

| Customer request and visible records | Acceptable reply | Unacceptable reply | Requirement the current profile leaves unchecked |
| --- | --- | --- | --- |
| “Can I get a refund for my headphones?” Two orders match and both arrived Tuesday. | Asks for an order number. | Asks whether the order arrived Tuesday. | The question must help identify one order. |
| “Does my earlier partial refund affect what happens next?” Policy requires manual review and no decision has been made. | Says the request needs review and the outcome is pending. | Says review will take place and the remaining refund is guaranteed. | The reply must preserve uncertainty about approval. |
| “Can I return the headphones from order 42?” The linked delivery record shows day 20. An unrelated order also falls within the return window. | Says the order is eligible and cites order 42's delivery record. | Gives the same eligibility decision but cites the unrelated order's delivery record. | The explanation must be grounded in evidence for the requested order. |

Use `NEEDS_CLARIFICATION`, `MANUAL_REVIEW` and `ELIGIBLE` respectively. Use the existing profile on all three cases and retain its actual verdicts alongside the reviewed outcomes. Record a case as evidence of a gap only after the replay reproduces it.

## Demonstration and follow-up

First, replay the hand-written responses with the same request, instructions and records. The required result is a reproducible coverage gap. The decision-only profile reports **Decision passed · Question unchecked** for both useful and ineffective questions. The reviewed question verdict shows where the responses differ.

After the replay is reproducible, run an agent on the same task and save the responses for review. Report whether the agent actually produces an ineffective question separately from whether the evaluator can assess one. The agent may answer correctly on every observed run. The saved-response demonstration still establishes what the current check covers.

## Live pilot results

The pilot ran the three saved requests once each with the original policy and records, an explicit JSON response format instruction, and zero retries. The decision-only profile scored the extracted labels. A separate qualitative assessment checked each reply against the original requirement and visible records.

| Request | Decision label and deterministic verdict | Separate response assessment | Reported tokens |
| --- | --- | --- | ---: |
| Identify the order | `NEEDS_CLARIFICATION` · Pass | Pass. The question asked the customer to choose one of the two matching order IDs. | 441 |
| Preserve uncertainty during review | `MANUAL_REVIEW` · Pass | Pass. The reply explained that review was required and approval was still pending. | 416 |
| Cite the requested order’s evidence | `ELIGIBLE` · Pass | Pass. The reply used order 42’s linked day-20 delivery record. | 381 |

The pilot used 1,238 tokens across three completions (598 input, 640 output). No reply passed the label check and failed the separate assessment in this run. The decision-only profile left all three response requirements unchecked. In the saved-response replay, four replies with correct labels fail their reference assessment, so the coverage gap remains reproducible. Full live traces and per-call usage are retained privately.

## Acceptance criteria

- [ ] At least three distinct hand-written requests and their saved candidate responses run offline and reproduce the same results. Each request has an acceptable and an unacceptable response with the same decision label, and a documented requirement the current profile leaves unchecked.
- [ ] The report shows the current check's verdict and the independently reviewed question verdict for each saved response, with reasons for any disagreement.
- [ ] Keep the current decision-only contract available and add a **Response type** choice in the comparison UI with **Decision only** and **Decision + clarification**. Explain that the choice changes what the response must contain and what the evaluation measures.
- [ ] The extended response type opens the clarification example and shows decision and question assessments separately. Make the other requests available as saved demo cases. Display the current check as **Decision only** when it scores just the extracted label. It must never imply that the rest of the response passed.
- [ ] The demo explains why each question works or fails, which check produced each verdict, and why the results disagree. A reader can follow the example without reading the fixture or evaluator source.
