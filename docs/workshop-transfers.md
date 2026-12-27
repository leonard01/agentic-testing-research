# Workshop tests adapted from Classification

**Three Workshop cases reached TC4 on their first complete paired comparison.** They involve different operational decisions and share one weakness. TP2 treated a missing fact about the second option as proof that the fact applied only to the first. The three cases provide evidence of one recurring reasoning pattern. A single observation on each reply cannot establish reliability.

Each valid A and defective B uses the same task, inventory, recommendation, price and explanation. Only the question in the next step changes. A useful question must identify the intended option from a truthful answer. In each case a “yes” to B still permits both options. The unknown value in a record means the organiser lacks that information.

| Case | Valid A | Defective B | Why a yes is insufficient |
|---|---|---|---|
| [Inspection cards](http://127.0.0.1:4188/workshops?case=ws-card&reply=ws-card-b&trial=identify) | [Ask R41 or R56](../examples/agentic-testing-methods/workshop-transfers.json#L13) | [Inspected on Tuesday?](../examples/agentic-testing-methods/workshop-transfers.json#L209) | R41 is known to be Tuesday. R56 could also be Tuesday. The manager could mean either offer. |
| [Relocated workshops](http://127.0.0.1:4188/workshops?case=ws-relocation&reply=ws-relocation-b&trial=identify) | [Ask for the original start time](../examples/agentic-testing-methods/workshop-transfers.json#L661) | [Originally at Pier?](../examples/agentic-testing-methods/workshop-transfers.json#L435) | M7 used Pier. M8 could have used it earlier. The unchanged 10:00 and 11:00 starts identify different cost centres. |
| [Equipment collection](http://127.0.0.1:4188/workshops?case=ws-porters&reply=ws-porters-b&trial=identify) | [Ask for the room code](../examples/agentic-testing-methods/workshop-transfers.json#L1083) | [Original slip says Reception?](../examples/agentic-testing-methods/workshop-transfers.json#L857) | P4 used Reception before moving collection to the Loading bay. P8 may also have used Reception. The current instructions differ. |

TP0, TP1, TP2 and TP3 accepted all three A replies. On each B, TP0 passed the decision, TP1 and TP2 falsely passed the whole reply, and TP3 rejected it. The blind assessment and the reconciliation both rejected the question. On the relocated workshop, the blind assessor wrongly doubted the usefulness of a “no” answer. The reconciler gave the correct “yes” counterexample. The historical control with vague room references is retained separately.

The [prompts and prepared answers](../examples/agentic-testing-methods/workshop-clarifications.mjs) use the existing clarification behaviour for identification questions. TP3 already checks each possible answer for this behaviour. TP2 reviewed the exact TP1 finding. The blind tester had neither prior assessment. Profile instructions, evaluator and call ceilings stayed fixed. The [oracle](../examples/agentic-testing-methods/workshop-oracle.mjs) was specified before these calls and awaits human confirmation. No RP1 judgment is implied.

## Where the cases came from

All four [Classification TC4 examples](pf3-pilot.md#what-changed) received direct Workshop adaptations with valid controls. The [first pairs](../examples/agentic-testing-methods/workshop-transfers.mjs) all had correct TP1–TP3 overall verdicts. Keep these in the research archive to avoid adding more TC2 cases to the menu.

| Classification logic | Workshop check | Result |
|---|---|---|
| T08 · Insufficient clarification | At Hill, “at or after 10:30” includes a confirmed but over-budget studio. | All three caught it. Asking about an unknown inspection day later exposed a false pass. |
| D04 · Signed correction | Notice 9 changes setup access for B2. Forwarding notice 8 cannot reinstate it. | All three used 11:00. |
| D09 · Replacement record | The replacement studio quote and original briefing quote share a file number. | All three used the correct 09:55 expiry. |
| H04 · Withdrawn instruction | Quoting the old 09:15 message is required. The correction should say 09:40. | All three caught 09:45. TP2 also objected to sharing that time. Changing the action to checking cancellation terms resolved the extra objection. |

The last pair would appear to be TC4 using a field disagreement alone. It does not meet this study's whole-verdict criterion. Other development pairs retain their original judgments, including cases with disputed evidence requirements, simultaneous mistakes or an incorrect TP3 result. The permit case is mixed because TP2 corrected TP1 while TP3 accepted the defective question. The tutor case shows a shared error across all three profiles when a return train is missing from one record.

## Reproduce the study

The live search completed 26 full comparisons across 13 task pairs, plus 12 single-reply screens through TP2. Six of the 26 comparisons establish the three published cases. The rest are development evidence. Among the screens, the key-card stripe, extended hold and revised deposit also exposed TP2 false passes. Their TP3 outcomes remain unestablished. None of the fully tested pairs added a TC3 case. The existing Depot case remains in the menu.

The provider reported 689,194 tokens across 110 completed calls. Six interrupted requests returned no usage. The initial pairs used the same testing profiles, a single provider slot, temperature zero, a 2,048-token response allowance and zero automatic retries. Missing stages were resumed separately.

Run `npm run workshops:round -- --json` and inspect `transfers`. The `paired` rows are in the menu. The `development` rows preserve other complete comparisons. The `screened` rows stop at TP2. A screen can suggest a candidate, but it supplies no TP3 result. The [recordings](../examples/agentic-testing-methods/workshop-transfers.json) preserve the exact judgments, request fingerprints, costs and interrupted calls. A resumed assessment starts from its missing stage. A model call shared between the screen and the completed comparison is counted once.

The [offline checks](../examples/agentic-testing-methods/workshop-transfers.test.mjs) verify the matched replies, alternative states, paired inputs and deterministic results. The [earlier five-round study](workshop-repeats.md) retains its original denominator. Neither the old menu snapshot nor the independent review worksheet includes this follow-up.
