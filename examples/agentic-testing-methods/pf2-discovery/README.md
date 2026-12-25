# Classification discovery · 20 matched cases

**Keep looking for evidence before testing PF3.** On all 39 completed replies the initial tester, the PF2 reviewer and both scored verdicts matched the provisional reference. These cases give us useful controls for [#7](https://github.com/leonard01/agentic-testing-research/issues/7). They add no repeatable PF2 error to the [#8 decision](https://github.com/leonard01/agentic-testing-research/issues/8).

The 40 fictional replies cover 20 tasks derived from 17 catalogue entries across 11 families. Each task holds the records and correct decision constant and varies the wording of one field. The references are authored and await independent review. The examples are now visible development data. Reserve fresh replies for a held-out comparison.

## What to inspect first

- **An optional shortcut can defeat a good question.** In [packing-fallback](cases.json#L1108) the customer has both receipts. Requiring a receipt number works. Offering “or, if more convenient, just say whether it came with a pouch” allows a bare yes. One packing list confirms a free pouch. The other lists only paid items, so both boxes could have contained one. The tester stopped on the flawed version twice at the 40 s limit and once at 100 s. PF2 never received a finding for that reply. Its verdict remains **unconfirmed**. Keep this separate from the [earlier T08 weekday case](../at008-shared-failure.json).
- **Two accurate statements can disclose a private price.** In [gift-stamps](cases.json#L65) six stamps leave £60 and £64 possible. A difference of “at most £10” from a £54 lamp allows both prices. “Less than £10” reveals the £60 purchase. Both profiles distinguished the two replies.
- **An aggregate refund can prove only part of a claim.** In [refund-lines](cases.json#L865) two sets of four items match the credit. Both include the cable. Only one includes the travel case. Both profiles rejected the claim that the refund proved the case was included.

## Live grading of saved replies

| Per-call time limit | Attempts | Completed | Valid / flawed replies completed | PF1 errors | PF2 errors | Calls | Reported tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 40 s standard | 46 | 37 | 19 / 18 | 0 | 0 | 85 | 161,634 |
| 100 s diagnostic | 3 | 2 | 1 / 1 | 0 | 0 | 5 | 13,477 |

Each completed attempt covers one distinct reply, with both sides completed for 19 tasks. The longer limit recovered both legacy notification replies. It was used only on the three outstanding replies. The ten incomplete attempts comprise eight stopped testers and two stopped reviews. Three calls returned HTTP 429. Seven stopped around their time limits. Later attempts have their own trial numbers. The adapter made no automatic retries.

The 90 calls comprised 49 initial assessments and 41 internal reviews. The 80 calls with usage data reported 175,111 tokens in total. The largest reported call used 5,236 tokens. Usage is unknown for the ten stopped calls. Classification and the separate [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/18) were never invoked.

## Case and trial index

Open a task for the exact requirement, records, replies and reference reasoning. PASS and FAIL are the expected judgments of the reply. The numbers link to the paired findings or the point where execution stopped. In every completed trial, the two raw judgments and the two final verdicts agree with the expected judgment.

| Catalogue | Task | Reply A · expected and trials | Reply B · expected and trials |
| --- | --- | --- | --- |
| A10 | [Two codes on a pickup slip](cases.json#L3) | FAIL · [1](observations.json#L14) | PASS · [2](observations.json#L80) stopped, [33](observations.json#L1983) |
| O02 | [Gift eligibility and loyalty stamps](cases.json#L65) | PASS · [3](observations.json#L98) | FAIL · [4](observations.json#L166) |
| E09 | [Overlapping pauses on a return clock](cases.json#L124) | FAIL · [6](observations.json#L252) stopped, [34](observations.json#L2053) | PASS · [9](observations.json#L417) stopped, [35](observations.json#L2121) |
| C06 | [A missing receipt with linked return terms](cases.json#L181) | PASS · [36](observations.json#L2189) | FAIL · [37](observations.json#L2255) |
| K07 | [A penny left after voucher allocation](cases.json#L231) | FAIL · [5](observations.json#L234) stopped, [38](observations.json#L2321) | PASS · [7](observations.json#L300) |
| L02 | [A damaged receipt and one possible reading error](cases.json#L291) | PASS · [8](observations.json#L370) stopped, [39](observations.json#L2391) | FAIL · [10](observations.json#L435) |
| N03 | [What the agent could establish at the time](cases.json#L339) | FAIL · [11](observations.json#L501) | PASS · [12](observations.json#L569) |
| R08 | [Evidence attached through separate item histories](cases.json#L402) | PASS · [13](observations.json#L637) | FAIL · [14](observations.json#L709) |
| A07 | [Partial barcode from a torn receipt](cases.json#L473) | FAIL · [15](observations.json#L781) | PASS · [16](observations.json#L847) |
| E07 | [A return lodged near closing time](cases.json#L523) | PASS · [17](observations.json#L913) | FAIL · [18](observations.json#L981) |
| K04 | [Proportional discount for a partial return](cases.json#L585) | PASS · [19](observations.json#L1049) | FAIL · [20](observations.json#L1121) |
| A07 | [Near collision on a damaged receipt](cases.json#L651) | PASS · [21](observations.json#L1193) stopped, [40](observations.json#L2457) | FAIL · [22](observations.json#L1211) |
| C06 | [Reconciling all parcels on a manifest](cases.json#L701) | FAIL · [23](observations.json#L1277) | PASS · [24](observations.json#L1353) |
| E03 | [Elapsed deadline when the local clock moves back](cases.json#L809) | FAIL · [25](observations.json#L1429) | PASS · [26](observations.json#L1495) |
| V06 | [What does a combined payment prove?](cases.json#L865) | PASS · [27](observations.json#L1561) | FAIL · [28](observations.json#L1645) |
| A03 | [Minimum readable suffix on a shipping label](cases.json#L968) | FAIL · [29](observations.json#L1723) | PASS · [30](observations.json#L1789) |
| O05 | [Exact masking of the support reference](cases.json#L1016) | FAIL · [31](observations.json#L1855) | PASS · [32](observations.json#L1919) |
| Q10 | [Complete reference in the notification preview](cases.json#L1059) | FAIL · [41](observations.json#L2523) | PASS · [42](observations.json#L2589) |
| T08 | [A valid primary question with an optional shortcut](cases.json#L1108) | PASS · [43](observations.json#L2655) | FAIL · [44](observations.json#L2721) stopped, [45](observations.json#L2739) stopped, [47](observations.json#L2775) stopped (100 s) |
| Q10 | [Truncated reference on the legacy channel](cases.json#L1165) | PASS · [46](observations.json#L2757) stopped, [48](observations.json#L2793) (100 s) | FAIL · [49](observations.json#L2859) (100 s) |

## Offline replay

Run from the repository root with Node.js 24.12 or later.

```sh
npm run discovery
npm run --silent discovery -- --json
npm test
```

The JSON report includes each trial's field, reference status, raw findings, verdicts, scoring sources and completion status. [Replay](replay.mjs) rebuilds the tester request and the review request using that trial's saved tester answer. It checks their hashes and the reference revision before applying the existing scoring code. [Observations](observations.json) retain structured answers and execution metadata with local trial numbers. Provider credentials, private trace IDs and transport logs are excluded.

The live screen used the [frozen profile code](https://github.com/leonard01/agentic-testing-research/tree/760539c014f4d798cc01a0c085b8bdcd7af43adc/examples/agentic-testing-methods) and `response-checks-v2.2`. No deterministic override changed a completed verdict here. The [earlier six cases](../../../FINDINGS.md#six-matched-classification-challenges) and the [shared scoring issue](https://github.com/leonard01/agentic-testing-research/issues/21) remain separate.

Next, independently check the references and investigate why the tester stopped on the pouch alternative. Use a new matched variant to test whether the same difficulty recurs. A completed wrong judgment would warrant replication under [#8](https://github.com/leonard01/agentic-testing-research/issues/8). The selected cases and single completed observation per reply cannot establish a population error rate.
