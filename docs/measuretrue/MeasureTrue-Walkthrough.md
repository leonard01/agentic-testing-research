# MeasureTrue · Customer Returns

Descriptive transcript for the 1 minute 52 second concept video. The proposed interface, outcomes and performance values are illustrative. The soundtrack is instrumental. All essential information appears on screen.

## 0:00 · The test passed. The customer got the wrong answer.

The Customer Returns agent marks order 001 as eligible, but tells the customer, “Your return is denied.” A decision-only check passes. Which testing setup would catch the error, and how much would it cost?

## 0:08 · Generate a test

The user wants to check refunds on the last day of the return window. The proposed generator produces a test with one customer request, six possible replies and one check of the decision.

## 0:17 · Establish the expectation

The order arrived on 2 January. The customer requested a refund on 1 February. The policy includes day 30. A reviewer chooses Eligible before seeing the proposed answer. They agree with the outcome and add a missing check. The message must tell the customer that this order can be returned.

## 0:29 · Test the verification

An eligible decision with a clear approval is acceptable. A denial paired with the eligible decision is a defect. So is an ineligible decision paired with an approval. “We might be able to help” stays unresolved. The human approves the test and five judgments. Only those five count towards verification.

## 0:37 · Choose the profiles

The user selects three testing profiles (TPs) and two review profiles (RPs).

| Profile | Role |
| --- | --- |
| TP1 | One tester checks each requirement. |
| TP2 | An internal reviewer checks the tester’s findings. |
| TP3 | Two testers work independently. A third resolves disagreements. |
| RP1 | A reviewer rechecks the evidence and the completed verdict. |
| RP2 | A proposed coverage review also checks for missed requirements. |

## 0:53 · Follow the testing network

The diagram traces TP2 with RP2. The generated test supplies a request to Customer Returns and checks to the tester. The tester receives the agent’s reply. An internal reviewer examines the finding before the separate coverage review. The reviewed result and the human-approved Oracle judgments meet at comparison. The testers and reviewers cannot see the reference judgments while assessing replies.

## 1:09 · Run the comparison

All six combinations evaluate the same six replies. MeasureTrue records tokens, elapsed time and cost. The animation compresses elapsed time.

## 1:17 · Measure verification

A missed defect means the configuration accepted an incorrect reply. A false alarm means it rejected a valid one. To qualify here, a pair has to match all five human judgments.

| Configuration | Misses | False alarms | Matches |
| --- | ---: | ---: | ---: |
| TP1 + RP1 | 2 | 0 | 3/5 |
| TP1 + RP2 | 1 | 0 | 4/5 |
| TP2 + RP1 | 1 | 0 | 4/5 |
| TP2 + RP2 | 0 | 0 | 5/5 |
| TP3 + RP1 | 0 | 0 | 5/5 |
| TP3 + RP2 | 0 | 1 | 4/5 |

## 1:29 · Measure performance

The user compares the two qualifying configurations. Resource totals include all six replies, including the one excluded from verification scoring.

| Configuration | Tokens | Time | Model cost |
| --- | ---: | ---: | ---: |
| TP2 + RP2 | 12,400 | 24 seconds | $0.042 |
| TP3 + RP1 | 18,200 | 19 seconds | $0.061 |

## 1:39 · Approve the recommendation

The user chooses lowest cost. MeasureTrue recommends TP2 with RP2 for this test. It uses about 32% fewer tokens and costs 31% less, while taking five seconds longer. The user approves the configuration and saves the supporting evidence.

## 1:47 · MeasureTrue

Verify the test. Measure the trade-offs.
