# MeasureTrue · Customer Returns

**Would your tests catch a refund denial if the agent also marked the order eligible?** MeasureTrue is a planned workbench for checking whether a testing process catches the right mistakes and measuring what that process costs.

[Watch or download the walkthrough · MP4 · 1:52](https://raw.githubusercontent.com/leonard01/agentic-testing-research/main/docs/measuretrue/MeasureTrue-Walkthrough.mp4) · [Read the descriptive transcript](MeasureTrue-Walkthrough.md) · [View the diagram](MeasureTrue-Network.png)

This public preview shows the intended v0.3 workflow. The application is in private development. The example uses synthetic replies, simulated outcomes and illustrative resource figures. The [research findings](../../FINDINGS.md) document observed results separately.

## Follow the customer journey

| Time | What happens |
| --- | --- |
| 0:08 | Generate a test for the last day of a return window, with six example replies. |
| 0:17 | Check the order and policy before revealing the proposed answer. Add a missing check for what the customer is told. |
| 0:29 | Try acceptable and defective replies. The human approves the test and five judgments. One reply remains unresolved. |
| 0:37 | Select three testing profiles and two review profiles. Read what each role does. |
| 0:53 | Trace one pair through the network below. |
| 1:09 | Run all six combinations against the same evidence. |
| 1:17 | Inspect missed defects and false alarms. Two pairs agree with all five approved judgments in this example. |
| 1:29 | Compare tokens, elapsed time and model cost across all six replies for each qualifying pair. |
| 1:39 | Choose an objective, inspect the trade-off and approve a configuration for this test. Save the evidence for a future comparison. |

## The testing network

![An approved test supplies a request to Customer Returns and checks to TP2. TP2 evaluates the reply, then RP2 audits the verdict. Only the comparison receives the human-approved reference judgments.](MeasureTrue-Network.png)

**Testing profiles (TPs)** decide who checks the reply. TP1 uses one tester. TP2 adds an internal reviewer. TP3 uses two independent testers with a third role to resolve disagreements.

**Review profiles (RPs)** examine completed results. RP1 independently rechecks the verdict. The video's proposed RP2 also looks for missed requirements. The research programme studies [several RP2 designs](../../ROADMAP.md#review-profile-experiments). This simplified label makes no claim about which design performs best.

**The human and Oracle** establish the reference from requirements and records. Testers and reviewers cannot see those judgments while assessing replies. Comparing their results against the approved reference makes it possible to distinguish a defect in the agent from a mistake by the tester.

## Why measure both?

In this example TP2 + RP2 costs less and TP3 + RP1 finishes five seconds sooner. Both matched all five scored judgments. The preferred pair depends on the customer's objective and the scope of the evidence. These examples cannot establish a generally superior configuration.

To explore the work behind the preview, [run the research UI](../../README.md#run-the-research-ui), [follow a test step by step](../test-lifecycle.md) or [review the research plan](../../ROADMAP.md). Questions and feedback are welcome in [research issues](https://github.com/leonard01/agentic-testing-research/issues).
