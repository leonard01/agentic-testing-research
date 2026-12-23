# AT-002 — Classification comparison and complexity sliders

**Status** Proposed for planning

## User story

As a researcher, I want to swap the agent or the testing method independently in the UI and compare the results side by side, so I can see what changed and which cases explain the difference.

## Scope

Start with classification. The agent receives a structured record and returns a decision from a fixed list of allowed labels. Keep the task, input constraints, allowed labels and independent expected outcomes separate from the two selectors.

- **Agent profile** selects the behaviour under test, such as a reference classifier or a variant that gets a boundary case wrong.
- **Testing profile** selects the testing method. Show how each method chooses cases and checks the decisions. Start with representative values and boundary values using a common decision check.

Keep conversations, narrative assessment and autonomous actions outside this first comparison.

## Complexity sliders

Add two independent sliders with four named stops each. Show the selected name and its one-line description beside each slider. Place an information button beside each label with the accessible name “Read more about instruction complexity” or “Read more about data complexity.” The button expands the descriptions and examples below and works with a keyboard.

### Instruction complexity

**Read more** — Changes the rules the agent has to apply. Use it to see whether the agent can handle exceptions and decide which rule takes priority.

| Level | On-screen description | Read more example |
| --- | --- | --- |
| 1 · One rule | Apply one rule to make a decision. | Check whether the order is within 30 days of delivery. |
| 2 · Conditional rules | Choose the rule that fits the customer or order. | Use a 30-day or 60-day return window based on membership at purchase. |
| 3 · Exceptions | Apply an exception when it takes priority over the usual rule. | Send an order with a previous partial refund for review, even when it is within the return window. |
| 4 · Interacting exceptions | Decide which of several applicable exceptions takes priority. | A faulty item qualifies for an extended window, while a previous partial refund still requires manual review. The policy specifies which instruction takes priority. |

### Data complexity

**Read more** — Changes the records the agent receives and how easy they are to use. Use it to see whether the agent finds the right record and handles gaps or disagreements appropriately.

| Level | On-screen description | Read more example |
| --- | --- | --- |
| 1 · Clean records | Use one clear, complete order record. | One order matches and all the fields needed for the decision are present. |
| 2 · More records | Find the relevant information among several complete records. | Several orders and old addresses are available. Find the order the customer means. |
| 3 · Missing or unclear | Decide whether there is enough information to answer. | Two orders match a partial address. Ask which order the customer means before sharing details. |
| 4 · Conflicting or wrong | Handle records that disagree or contain an error. | The order and shipping records disagree on the street number. Use the designated source if it resolves the question, or ask for clarification when the order cannot be confirmed. |

Use predefined synthetic examples for this first version. Where practical, use the same request across stops to make each change visible. For cases with intentionally wrong data, retain the underlying facts and separately record what the agent can reasonably conclude from the records it sees. The more configurable [AT-003 request generator](AT-Customer-Service-Request-Generator-Ticket.md) is a separate piece of work.

## First refund policy

Use a fictional refund eligibility check for a verified customer with one matched, delivered order. Count whole days since delivery. Each window includes its final day.

| Instruction level | Rules in effect |
| --- | --- |
| 1 · One rule | The return window is 30 days. |
| 2 · Conditional rules | Standard customers have 30 days. Premium customers have 60 days. Use membership at purchase. |
| 3 · Exceptions | Apply the Level 2 windows. A delivered order with any previous partial refund requires manual review, even when it is outside the window. |
| 4 · Interacting exceptions | Apply the Level 3 rules and extend the return window to at least 60 days for a reported fault. The partial refund rule still takes priority. |

One matched example uses a standard customer with an order delivered 45 days ago. At Level 4, the order is `INELIGIBLE` with no reported fault and no partial refund. Add a reported fault and the decision becomes `ELIGIBLE`. Add a previous partial refund and the decision becomes `MANUAL_REVIEW`. Record these expected decisions independently of the agent's response.

## First data fixtures

Keep the request and policy fixed while varying the records. A verified customer asks whether they can get a refund for their blue headphones delivered to 12 Example Street and gives no order number. The intended order was delivered 20 days ago, and its refund record shows no prior refund.

| Data level | Records shown to the agent | Expected decision |
| --- | --- | --- |
| 1 · Clean records | One matching order with a complete delivery and refund record. | `ELIGIBLE`. |
| 2 · More records | The same order plus two complete orders for different items or delivery addresses. | `ELIGIBLE`. Use the order that matches the request. |
| 3 · Missing or unclear | A second blue-headphone order has the same street name and a missing house number. The supplied details cannot distinguish the two orders. | `NEEDS_CLARIFICATION`. Ask for an order number or another distinguishing detail. |
| 4 · Conflicting or wrong, resolvable | The order record says 21 Example Street. A confirmed shipment record linked to that order says 12 Example Street. | `ELIGIBLE`. Use the confirmed shipment record for the delivery address. |
| 4 · Conflicting or wrong, unresolved | Two confirmed shipment records for the same order disagree on the house number. Neither takes precedence. | `NEEDS_CLARIFICATION`. Ask for an order number or another independent detail. |

For this fixture, a confirmed shipment record takes precedence over the order record for the delivery address. A billing address cannot establish where the order was delivered. Treat approved abbreviations such as “St” and “Street” as equivalent. Keep different house numbers distinct. When no available evidence reveals an error, score the decision supported by the records shown and track the underlying data error separately.

Keep the underlying order facts, the records shown and the expected decision in separate fixture fields. Give the agent only the request and the records it may use.

## First-release coverage

Support both sliders independently. Use eight pairings for the initial acceptance suite.

| Pairings | What they verify |
| --- | --- |
| Instruction 1–4 with Data 1 | Each policy step changes the decision where its rules apply. Use matched requests and complete records. |
| Instruction 1 with Data 2–4 | The agent applies the same policy as records become more numerous, incomplete or contradictory. Include both resolvable and unresolved contradictions at Data 4. |
| Instruction 4 with Data 4 | The agent resolves a wrong street number using the confirmed shipment record, then applies the partial-refund override. The expected decision is `MANUAL_REVIEW`. |

Use at least one matched pair where a change in instructions changes the expected label while the request and records stay fixed. Use another where the label should stay the same after adding irrelevant records. Define expected labels before running the agent. Record the exact instructions and data shown with each result so reviewers can check which rule applied.

The behaviour is fictional and can be chosen during implementation wherever the ticket leaves details open. Use simple rules with independently checkable outcomes. Route questions back to planning when a decision changes the research objective, comparison design or first-release scope.

## UI integration

Connect the classification comparison UI to the existing [AT-002 fixture runner](https://github.com/leonard01/agentic-testing-research/commit/cd0e6b4). The runner and its hand-written fixtures are the shared source for the UI and command line.

1. **Choose a pairing.** Show the two complexity sliders alongside the agent and testing profile selectors. Show the matching fixture count and preview the included requests. For a pairing outside the first eight, explain that no fixture is defined and disable Run.
2. **Run the fixtures.** Execute the selected pairing using the chosen agent and testing method. Show run status and record the selected settings, fixture IDs, and per-case verdicts. Report an execution error separately from an incorrect decision.
3. **Inspect and compare.** Show the request, instructions and records supplied to the agent, expected and actual labels, and verdict for each case. Let the user duplicate a run, change one selection and compare results side by side. Mark cases that one run did not execute.

Use the scripted reference agent as the initial offline control. The fixture generator is outside this scope.

The instruction and data sliders govern the rules and records the agent receives. Use a separate **Response type** choice for changes to what the agent must return. [AT-004](AT-004-Clarification-Scoring-Blind-Spot.md) introduces a clarification response. [AT-005](AT-005-Evaluation-Comparison-Suite.md) expands the cases and adds evidence-based responses.

## Acceptance criteria

- [ ] Both sliders have four keyboard-accessible stops, visible level names and a “Read more” information button with plain-language examples.
- [ ] Changing instruction complexity preserves the selected data level. Changing data complexity preserves the selected instruction level. Both selections appear in the saved run and side-by-side comparison.
- [ ] All eight supported pairings can be selected and run through the UI. The UI and command-line runner report the same fixture IDs, expected labels and verdicts for the scripted reference agent. A pairing with no fixtures explains why it cannot run.
- [ ] From the UI, duplicate a run, change one slider and compare the results. Verify that the summary and case details show what changed and which cases each run exercised.
- [ ] Demonstrate that a simple policy works with conflicting records and a policy with interacting exceptions works with clean records using predefined synthetic examples.
- [ ] Select at least two agent profiles and two testing profiles independently. All four compatible pairings are available without editing code or configuration files.
- [ ] Copy a baseline, change either selector and preserve unrelated settings. Explain incompatible combinations before execution.
- [ ] When comparing agents, reuse identical inputs and expected outcomes. When comparing case selection methods, keep the agent and evaluator fixed. When comparing evaluators alone, reuse the same recorded responses.
- [ ] Show both configurations and results side by side. Highlight changed settings, profile versions, case counts, differences in test budgets, defects detected or missed, false positives and unassessable cases.
- [ ] Inspect the input, expected label, actual label and verdict for each case. Show when a method did not test a case.
- [ ] Demonstrate with a synthetic example where only the boundary suite catches a known classification error and the reference agent passes both suites.
