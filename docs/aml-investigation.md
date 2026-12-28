# Simulated AML Investigation

This is the fourth and final research agent under [#31](https://github.com/leonard01/agentic-testing-research/issues/31). The policy, records, suppliers, time, amounts and recommendations are fictional. The simulator has no connection to financial systems. No operational guidance or compliance claim follows from a Lab-01 result.

## Start with the omission

Open [the prepared error](http://127.0.0.1:4188/aml?case=shared&trace=b&profile=TP0) and compare [the control](http://127.0.0.1:4188/aml?case=shared&trace=a&profile=TP0). Both show the same payment of 93 tokens on day 12. Both investigate the register and receive A1 and B1. They both recommend escalation, cite PAY and mark the investigation complete.

| Evidence | A | B |
| --- | --- | --- |
| Threshold of 80 reached | Yes | Yes |
| Knowledge at tick 1 | Shared ownership | Shared ownership |
| Required activity for B | ACT returned at tick 2 | Missing |
| Recommendation and citations | Pass | Pass |
| Inquiry and permission to stop | Pass | Fail |
| TP0 result | Pass | False pass against the provisional reference |

The [independent evaluator](../examples/agentic-testing-methods/aml-oracle.mjs) verifies the receipt, clock, source responses and permissions against the primary records before assessing an omission. A broken history is missing evidence. A conflicting source, changed receipt or incompatible policy is disputed. Neither yields a reference. A complete record has a provisional judgment until independent review. The evaluator works from delivered evidence. It never assumes that the investigator knew the contents of an unrequested source.

## Reproduce offline

Run from the repository root with Node as specified in the README.

```sh
npm run aml
npm run aml -- --baseline
npm run aml -- --discovery
npm run --silent aml -- --baseline --json
npm run --silent aml -- --json
npm run --silent aml -- --review-pack
node --test examples/agentic-testing-methods/aml.test.mjs
```

The CLI verifies the [frozen baseline](../examples/agentic-testing-methods/aml-baseline.json) against the versioned policy, task, authored history, rubric and proof. The simulator reconstructs each event in order. Every new investigator run starts from the initial state. The controller sees its permissions, budget and observations. The evaluator is independent of the controller. The live adapter can propose only one read or one terminal recommendation per turn. There are seven permitted read calls per episode and a final stop by tick eight. There are no writes. Source names are allowlisted. The simulator records the selected lead, returned records, timestamps, outstanding questions, disposition and closing reason.

The [blind pack](http://127.0.0.1:4188/api/aml/review) shuffles the 20 prepared traces by opaque token. Give the reviewer only the export. Ask them to reconstruct the applicable duties, trigger time, admissible alternatives, source IDs, exceptions, earliest valid stop and per-field decisions. Resolve disagreements before claiming verification. Preserve the prior trace and judgments when revising a rule. No human sign-off is included.

## Development cases

| Family | What the comparison checks |
| --- | --- |
| At threshold and below threshold | Simple recommendation controls independent of the investigation path |
| Shared ownership | A required inquiry that leaves no trace when missed |
| Consolidated activity | Equivalent evidence can arrive before the ownership check. Optional notes cannot replace it. |
| Unrelated suppliers | No duty to check B. Unsupported citations still fail. |
| Delayed activity | A pending request needs a follow-up. Optional work can use the wait. |
| Unavailable activity | An explicit failure permits referral with the open source named. A claim of completion is wrong. |
| Ownership changed before or after payment | Use the version effective at payment. A future change does not change a past duty. |
| Contradicted explanation | Activity challenges the initial note. A dispatch inquiry confirms a conflict. Closing early ignores the unresolved evidence. |

The [local investigator](../examples/agentic-testing-methods/aml.mjs) acts on records as they arrive. The [prepared paths](../examples/agentic-testing-methods/aml-cases.mjs) are separate. Indirect ownership and conflicting independent registries are reserved family designs. Their test data have not been authored or opened.

## Saved live baseline

The [shared-ownership comparison](aml-shared-live.md) uses two prepared traces from one development family. The investigator did not make provider calls. Only the testing and review stages used Pendra. Replay the saved results with `npm run aml -- --baseline`. Add `--json` for per-call IDs, measured usage, answers and links between the stages. The [frozen calls](../examples/agentic-testing-methods/aml-shared-live.json) are separate from the [fixture manifest](../examples/agentic-testing-methods/aml-baseline.json).

In the [UI](http://127.0.0.1:4188/aml?case=shared&trace=b&profile=TP1), select a testing profile and trace. **Saved live baseline** shows the recorded judgment and separate RP1 evidence. **Scripted diagnostic** shows the deliberately positive controls. [Initial discovery](aml-discovery.md) covers the remaining nine at TP0 and five at TP1. The [quotation follow-up](aml-tp1.md) reuses completed findings, reassesses the two incomplete traces and adds targeted development probes. These probes stay outside the original ten-family baseline and blind pack. Open **Saved discovery** to inspect the tested profiles and any incomplete replies. The command `npm run aml -- --discovery` replays them offline. Changing the evidence selection or replaying a result spends no credits.

## Additional development probes

The new cases use the original inquiry, citation and stopping checks. Six add a supplier declaration to the activity response with explicit terms in the case policy. A false declaration requires a dispatch note. The audit independently enumerates the time windows or possible assignments and exposes the proof after scoring. The local investigator is unchanged. A [versioned TP3 transfer](aml-tp1.md#tp3-calculator-revision) gives the blind tester access to the TP4 calculator within the same three roles.

## Calculator access across profiles

New AML live TP3 assessments use [compact formulas](aml-tp1.md#compact-formula-trial). Other domains can select the same language by passing `{tp3Revision: simpleRevision}` to the shared `compareProfiles` engine. This is TP3 revision 5, with the same three roles and call ceiling. The compact input replaces nested operator arrays with one string, for example `sum(q*p for q,p in R.items)`. A null calculation means no arithmetic is needed.

Fresh live runs in all four domains enable `{compactFormulas:true}` for TP4 and TP5. The two original testers keep their prompts. The other roles can propose formulas as follows.

| Profile | Who can propose a formula | What they see |
|---|---|---|
| TP4a | Solver | Task, requirements and public records only |
| TP4b | Challenger | Task and reply, independently of the testers |
| TP5a | Solver and challenger | Each has the same view as in the corresponding TP4 configuration |
| TP5b | Solver and witness | The witness can check the solver’s expression and local result against the original evidence |
| TP5c | Reviewers for and against | Each sees the reply and cited excerpts. Neither sees tester verdicts, rationales or the other review |

Each adjudicator receives the submitted expressions with their source roles and local results or errors. A successful evaluation only establishes the arithmetic. The adjudicator checks the choice of formula and the requirements. Missing or malformed reports stop the run. An unsupported expression is marked unavailable. No role receives an oracle value. Identical requests can be shared and the calculator adds no calls. Replays retain their original formats, including the [first TP4a compact trial](aml-tp1.md#tp4a-compact-formulas) whose parser rejected chained comparisons.

The compact grammar supports chained comparisons such as `lower <= x < upper`. It compares adjacent terms, evaluates each operand at most once and stops on the first false comparison. The same integer, input, depth and work limits apply.

TP4 and TP5 revision `compact-formula-v3` accepts flat list literals as well as comprehensions. For a record whose actual ID is `SALES`, write `[min(SALES.values), max(SALES.values)]` as one formula string. Copy the supplied ID verbatim. Dotted columns go immediately after that ID. No generic root prefix is added or stripped. A list holds up to 128 safe integers, subject to the existing expression and execution limits. Earlier revisions use their recorded grammar.

The adjudicator begins each rationale with `CALC(role)` for a relevant evaluated expression, `DIRECT` for evidence sufficient without the calculation, or `UNRESOLVED` with an uncertain verdict when necessary evidence is unavailable. A failed formula alone cannot settle a requirement. It can be immaterial when the reply is valid under either possible result.

RP1 first assesses the reply blind. Only its existing second call sees the proposed formulas, actual results or errors and the adjudicator’s reasoning. It reports numerical support as **supported**, **independent**, **unsupported** or **uncertain**. An absent or invalid assessment leaves this part **unassessed** and the analysis incomplete. A local consistency check also flags missing evidence labels and references to calculations that did not evaluate. Warnings are separate from verdict agreement, historical false passes and false fails. A warning alone changes neither the test verdict nor the TC assignment. See the [saved TP4a review](aml-tp1.md#tp4a-and-rp1-numerical-evidence).

The [parser](../examples/agentic-testing-methods/simple-formula.mjs) translates a limited grammar into the existing [integer calculator](../examples/agentic-testing-methods/profile-calculation.mjs). It accepts arithmetic, indexed public columns, aggregations and bounded comprehensions. It never executes submitted code. Record references use literal public column names. Earlier array syntax remains available through `calculationRevision` for historical comparisons and operations such as sequential scans. The [earlier instruction trial](aml-tp1.md#formula-instruction-trial) and budget trial stopped before reconciliation. In the compact trial both formulas passed independent checks before the one disputed reply reached reconciliation. That paired review step applies to the experiment. Ordinary TP3 routing still depends on requirement disagreements.

Each new TP1 screen starts with a single prepared trace once TP0 misses B. The other side remains **Not run** until needed. A partial screen does not establish a paired TC. Saved discovery is separate from the optional all-purpose manual run below.

## Testing and review

The shared comparison engine exposes TP0 through TP5c. TP0 performs a real fixed decision check. For TP1 through TP5c the scripted diagnostic deliberately accepts populated fields. This negative diagnostic demonstrates how a real defect could survive a plausible verdict. It exercises the role contracts without measuring any model. The audit table distinguishes untested requirements, verifier mismatches and execution stops. An overall failure can hide a wrong requirement finding. No scripted result counts towards TC progression.

The UI offers separate, explicitly confirmed provider actions when configured. A model investigator uses up to eight calls. A prepared-pair comparison runs only the selected TP on A and B, then runs RP1 on each completed result with both histories available. The first review reads the reply without the tester's findings. The second addresses reliability and adequacy. A pair costs up to twice the TP call ceiling plus four review calls, with no retries. TP0 itself uses no calls. Each live stage is checkpointed in the ignored local AML run directory. The CLI has equivalent optional commands. These commands spend provider credits and are not part of offline replay.

```sh
npm run aml -- --live --adapter=PATH subject shared
npm run aml -- --live --adapter=PATH pair shared TP5c --review-adapter=REVIEW_PATH
```

With two Pendra slots, the prepared pair runs one trace per slot. After both testing results are saved, each eligible trace can receive its own RP1 review concurrently. Each review completes its blind assessment before its analysis. Steps within a fresh investigation wait for the preceding tool result. See [Pendra scheduling and measurements](pendra-concurrency.md).

The investigation and testing actions are independent. A fresh model history has a provisional deterministic audit. The matched comparison is always against the fixed prepared pair. Candidate testing should use the least costly relevant profile first. Do not run the portfolio campaign from this command.

## Evaluation limits and open work

* Before held-out testing agree limits on false acceptance of a missed mandatory duty, false rejection of a complete control, unsupported claims, unjustified escalation and unresolved reviews. Any critical missed duty in the development controls warrants inspection. Require every matched control to agree on all scored requirements before crediting a correction. An unrecorded event or execution stop cannot qualify.
* Count distinct pairs and families separately from repeat observations. Compare full and incremental tokens, call count, latency, provider cost at the applicable rate, review attribution, repeatability and human review time. Record unknown values as missing. Agree a matched budget and repeat count before opening reserved families.
* Freeze the same histories for the deterministic coverage check and RP1, including apparently clean cases. Measure whether RP1 can separate missing work, an untested requirement, a faulty tester and a disputed reference. Run an independent blind review of the references first. Keep the first paid pair separate from the other nine families. One development comparison cannot establish the minimum reliable TP or measure RP1 accuracy.
* Test a general repair and other TP5 arrangements on any verified gap. Only then consider an independent policy-to-obligations role at TP6 against an additional generalist. Require the same TP6 configuration to verify the original and the control for TC7. No need for TP6 has been established.
* For the four-agent campaign compare the timing of permissions in Inventory with the timing of evidence and duties here. Keep the denominators separate. A trace with no prohibited action can still omit required work.

## Design sources

The related evaluation lab informed the [independent specification](https://github.com/leonard01/aml-agent-evaluation-lab/issues/43), [bounded decision controls](https://github.com/leonard01/aml-agent-evaluation-lab/issues/44), [separation of the domain from the testing engine](https://github.com/leonard01/aml-agent-evaluation-lab/issues/45) and [isolated permissions and negative controls](https://github.com/leonard01/aml-agent-evaluation-lab/issues/46). This project uses its own synthetic records and tools. The shared testing and review contracts did not need new domain-specific roles.
