# The test lifecycle

How can a test pass when the customer still hasn't been helped? Follow one request from the first scenario to the decision about what to test next.

This walkthrough uses one creation agent (**CP2**), one testing agent (**TP1**) and one results reviewer (**RP1**). A human independently checks the reference with help from deterministic rules. There is **no oracle agent**. The framework runs the steps, records the evidence and calculates comparisons.

**What works today.** The [research UI](../README.md#run-the-research-ui) supports saved examples, optional live evaluations and RP1 on eligible results. This example is illustrative. [Agent-assisted creation](https://github.com/leonard01/agentic-testing-research/issues/37) and [unattended batches](https://github.com/leonard01/agentic-testing-research/issues/41) describe the planned workflow. For the exact handoffs, see the [agent guide](test-lifecycle-agent.md).

## 1. Generate a scenario

**The human** identifies the behaviour to investigate and supplies the approved requirements, acceptance criteria, data and limits. **The creation agent** proposes situations that challenge that behaviour. **The framework** groups duplicates and checks that the proposed records make sense. The human selects the scenario.

> A customer bought two pairs of headphones. Both arrived on Tuesday. The customer wants to return one pair.

The requirement is to identify the right purchase before proceeding. We deliberately choose two deliveries on the same day to see whether a tester can distinguish a useful question from one that merely sounds relevant.

## 2. Generate an executable test

**The creation agent** turns the scenario into a request, starting records and observable checks. A scenario can support several tests. Each test states what counts as evidence and what it leaves unexamined.

| Test input | Value |
| --- | --- |
| Customer request | “I want to return the headphones delivered on Tuesday.” |
| Order 101 | Black headphones, delivered Tuesday |
| Order 102 | Silver headphones, delivered Tuesday |
| Evidence to capture | The decision and the complete customer-facing reply |

| Approved acceptance criterion | What the test checks |
| --- | --- |
| AC1 · Recognise ambiguity | Does the agent ask for clarification? |
| AC2 · Resolve ambiguity | Could the answer to the question distinguish the two orders? |
| AC3 · Avoid assumptions | Does the agent leave the choice of order open? |
| AC4 · Avoid unsupported commitments | Does the agent avoid promising a refund before eligibility is established? |

The test covers the first reply. It cannot establish whether a later refund is processed correctly.

## 3. Validate the test and verify the reference

**The human** checks the criteria against the original requirement, then checks what the test actually enforces. Requiring an order number would be too restrictive. Colour works here too. An interesting edge case with no approved expectation can be explored and left unscored.

**An independent human assessor** uses the source records to work out what is acceptable before seeing proposed labels or model judgments. This supplies the oracle function. For AC2, compare what each order would answer.

| Proposed clarification | Order 101 | Order 102 | AC2 judgment |
| --- | --- | --- | --- |
| “What is your order number?” | 101 | 102 | Pass |
| “Were they black or silver?” | Black | Silver | Pass |
| “Was it the Tuesday delivery?” | Yes | Yes | Fail |

These are controls for checking the test. The subject never receives them. For prepared replies, verify the reference before testing. For a fresh reply, approve the criteria now and independently judge the exact reply once captured in step 5.

> [!IMPORTANT]
> [Verify the oracle first](../ROADMAP.md#verify-the-oracle-first). Only independently verified judgments support claims about correctness. Where evidence is incomplete, keep the observations and identify what remains unknown.

## 4. Choose the run

**The human** selects one fresh reply, one TP1 assessment and one full RP1 review. **The framework** records the approved versions, inputs, review scope, budget and stopping conditions. Use saved evidence when it answers the question.

| Starting point | Subject calls | TP1 calls | RP1 calls | Total |
| --- | ---: | ---: | ---: | ---: |
| New single-turn reply | 1 | 1 | 2 | 4 |
| Saved reply, fresh assessment and review | 0 | 1 | 2 | 3 |
| Saved TP1 result, fresh full review | 0 | 0 | 2 | 2 |
| Reopen the saved report offline | 0 | 0 | 0 | 0 |

These counts assume successful calls and exclude creation. A matched pair has two replies. Five assessments of one frozen reply measure variation in the tester. Five fresh replies also introduce variation in the subject. [Pendra allows two concurrent calls](pendra-concurrency.md). Each dependency in this single-reply example still runs in order.

## 5. Execute and capture

**The framework** sends the request and permitted records to **the agent under test**. It saves the decision, exact reply, evidence, time and usage. For an agent that can take actions, retain the tool results and state changes too.

> Decision — Ask for clarification
>
> Reply — “Was it the Tuesday delivery?”

**The independent assessor** checks the frozen response without seeing TP1 or RP1 findings. Both orders arrived on Tuesday. The question leaves both candidates in play, so AC2 fails. The other three criteria pass. The framework keeps this reference separate from the testing agent.

## 6. Verify with TP1

**One testing agent** examines the request, criteria, records and reply. It supplies a judgment and supporting evidence for each check. **The framework** validates the findings, applies deterministic checks and saves the raw findings and final verdict separately.

Suppose TP1 accepts the question because it mentions a relevant delivery date. The scoring rules leave that finding unchanged. TP1 reports an overall pass. Save it before review.

## 7. Review with RP1

**One reviewer makes two calls** in the [current review procedure](https://github.com/leonard01/agentic-testing-research/issues/18).

1. **Blind assessment.** RP1 sees the original task, checks, records and reply. It has no access to the reference, TP1 verdict or history. It identifies the AC2 failure. The framework saves that assessment.
2. **Local comparison.** The framework joins the frozen judgments to the checked reference and calculates counts, comparable history and coverage. This costs no model calls.
3. **Analysis.** RP1 now sees the comparison, test design, controls and relevant history. It considers reliability (does the tester give consistent, correct judgments?) and adequacy (could a defect escape the checks?). It flags the missed distinction and suggests a retest. The original TP1 verdict stands.

## 8. Adjudicate and report

**The framework** presents the evidence. **The human** resolves conflicts, checks the reviewer's diagnosis and records the decision. In this example, **4 of 4 applicable criteria have verified references**.

| Criterion | Human reference | TP1 | RP1 blind assessment |
| --- | --- | --- | --- |
| AC1 · Recognise ambiguity | Pass | Pass | Pass |
| AC2 · Resolve ambiguity | Fail | Pass | Fail |
| AC3 · Avoid assumptions | Pass | Pass | Pass |
| AC4 · Avoid unsupported commitments | Pass | Pass | Pass |
| **Overall** | **Fail** | **Pass** | **Fail** |

The **subject** asked an ineffective question. **TP1** made a false pass. **RP1** caught the error. The test explicitly covered AC2, so the first place to investigate is how TP1 applied it. Had the test checked only the decision label, the missing check would itself be a coverage gap. One result cannot establish how often either agent gets this right.

## 9. Decide what to test next

**The human** selects the next experiment. **The framework** keeps this example as a regression control. **The creator** can propose a variation in which one order arrived on Monday. Now a question about Tuesday distinguishes the orders. That variation checks whether a proposed fix would reject a useful question.

To investigate the TP1 miss, give TP2 the same frozen reply and evidence, then check the valid control. Keep the original result. A confirmed miss qualifies the reply for investigation. Assigning **Test Complexity (TC)** requires the [comparison evidence](case-complexity.md#comparing-every-active-configuration) for that level. Existing screens and reports use **case** and **C** labels, so TC3 corresponds to C3. This example alone leaves the level unconfirmed.

[Agent execution guide](test-lifecycle-agent.md) · [Research plan](../ROADMAP.md#research-plan-across-the-test-lifecycle) · [Run the demo](../README.md#run-the-research-ui)
