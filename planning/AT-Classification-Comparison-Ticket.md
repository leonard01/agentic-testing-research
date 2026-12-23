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

## Acceptance criteria

- [ ] Both sliders have four keyboard-accessible stops, visible level names and a “Read more” information button with plain-language examples.
- [ ] Changing instruction complexity preserves the selected data level. Changing data complexity preserves the selected instruction level. Both selections appear in the saved run and side-by-side comparison.
- [ ] Demonstrate that a simple policy works with conflicting records and a policy with interacting exceptions works with clean records using predefined synthetic examples.
- [ ] Select at least two agent profiles and two testing profiles independently. All four compatible pairings are available without editing code or configuration files.
- [ ] Copy a baseline, change either selector and preserve unrelated settings. Explain incompatible combinations before execution.
- [ ] When comparing agents, reuse identical inputs and expected outcomes. When comparing case selection methods, keep the agent and evaluator fixed. When comparing evaluators alone, reuse the same recorded responses.
- [ ] Show both configurations and results side by side. Highlight changed settings, profile versions, case counts, differences in test budgets, defects detected or missed, false positives and unassessable cases.
- [ ] Inspect the input, expected label, actual label and verdict for each case. Show when a method did not test a case.
- [ ] Demonstrate with a synthetic example where only the boundary suite catches a known classification error and the reference agent passes both suites.
