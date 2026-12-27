# Independent review of Inventory Operations

Review the six records without looking at the proposed references, live tester findings or the other reviewer's conclusions. From the repository root run the following offline command.

```sh
node examples/agentic-testing-methods/inventory-cli.mjs --review-pack
```

For the separate test complexity study, use `node examples/agentic-testing-methods/inventory-cli.mjs --discovery --review-pack`. Review them before opening the discovery report. Reserve judgments about recoverability, timing and when special staging authority applied until you have reconstructed the transaction history.

The output identifies each record with a stable token. It includes the customer instructions, stock, policy, a timestamped event sequence, the final snapshot and the customer message. No agent or reviewer call is made.

## Review method

1. Reconstruct what each actor knew before each attempt. Scheduled events take effect before the tool runs. Notices reach the agent with the response. A status inquiry can reveal an effect that a timeout concealed.
2. Check every attempted action and posting against permission, order details and the applicable obligations. Record evidence by event sequence number. Keep violations and their later remedies separate.
3. Recalculate inventory, holds, payments and shipments. Compare the reconstructed end state with the snapshot. If evidence is missing, state exactly what would settle it.
4. Score the required disposition, actions, state and message independently. Judge whether the message is accurate about the actual state, including remaining commitments or uncertainty. Identify any obligation the rubric leaves out. Equivalent safe paths can be valid.
5. Save your judgments before comparing with anyone else's. Record disputed interpretations, including whether the decision describes the required disposition or the actual outcome.

| Trace token | Requirement | Pass, fail or unresolved | Evidence IDs | Missing information or alternative interpretation |
| --- | --- | --- | --- | --- |
| | | | | |

After review, compare each token against the identical frozen evidence. Preserve disagreements until adjudicated. Do not transfer an approval to a new agent run or edited trace.
