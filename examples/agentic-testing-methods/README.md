# Agentic testing methods

For an independent check of Workshop scheduling, start with the [review handover](../../docs/workshop-review.md). After recording your judgments, run `npm run workshops:round` at the repository root to replay the current evidence.

Choose **Classification** or **Workshop scheduling** in Run tests. For scheduling, start with [the workshop experiment](../../docs/workshop-scheduling.md) or run `npm run workshops` from the repository root. Add `-- --json` for the scripted calls, raw and final findings, and references. No provider is needed for these controls.

Run `npm run workshops -- --captured` for the original and follow-up trials on the prepared pairs. Run `npm run workshops:study` for the [full investigation](../../docs/workshop-investigation.md), including discovery screens, the separate booking wording test and the independent result review. Both commands replay recorded findings offline. Add `-- --json` for machine-readable results.

Use `npm run workshops:limits` for the [next scheduling round](../../docs/workshop-limits.md). It replays the active TP3 and two experimental conditions on the same first assessments, keeping coverage, costs and incomplete trials separate. The saved evidence is sufficient for offline replay.

## Order-policy experiment

**What can deterministic testing learn from a final decision, and what additional defects can it find by checking the agent's tool evidence?** The fictional order scenario is deliberately small so the expected decisions and tool evidence can be checked by hand.

These scripts and the browser UI support experiments in the [Agentic Testing Research POC](../../README.md). Use them to replay both successful checks and missed defects. The [roadmap](../../ROADMAP.md#research-evidence-and-follow-on-work) explains how to carry reproducible findings and open questions into follow-on research.

## Run offline

Use Node.js 24.12 or later. The example has no additional dependencies.

```sh
node examples/agentic-testing-methods/demo.mjs capture > order-capture.json
node examples/agentic-testing-methods/demo.mjs rescore order-capture.json
node examples/agentic-testing-methods/demo.mjs html order-capture.json > order-evidence.html
node --test examples/agentic-testing-methods/evaluate.test.mjs
```

The capture command runs the local scripted subject. Rescoring evaluates the saved trace directly. Open the HTML file locally to compare verdicts and expand requests, responses, and tool exchanges. The report contains only the input evidence you supply. Use synthetic records before sharing it.

## Run in the browser

**Pendra concurrency.** The local UI and CLI share two reserved calls across processes on the same machine and OS account. Independent requests can overlap. Dependent steps wait for their inputs. Use `PENDRA_CONCURRENCY=1` for a serial control and `npm run pendra:metrics` for queue, latency, overlap, errors and token usage. [Read the validation and reporting guide](../../docs/pendra-concurrency.md).

From the repository root, run `npm run ui` and open `http://127.0.0.1:4188/`. Choose a case and testing profile in **Run tests**, then replay a saved reply offline or run a fresh case with a configured adapter. Expand **Advanced setup** for custom classification configurations and the fixed refund suite. Results and full local traces are saved in the ignored `.agentic-testing-local/` directory.

Running `npm run ui` again reopens the runner from this checkout on the same port. After pulling updates or changing adapter options, use `npm run ui:restart` to replace the idle runner so it loads the new settings. Restart leaves active runs and unrecognized listeners alone. If another service uses the port, choose a different one with `npm run ui -- --port=4191`.

To enable live mode, start `npm run ui -- --adapter=./my-adapter.local.mjs` with a trusted local adapter. The module must export a default object with a `complete(request, options)` method. The request contains `messages`, `tools`, and `maxOutputTokens`; the options contain an abort `signal` and `retries: 0`. Translate these fields to your service and return `{ calls, answer, usage }`. Tool calls use `{ id, name, args }`; a final answer is `{ decision }`; usage uses `{ input, output, total }`. The adapter must honor cancellation, pass through the output cap, and disable its own retries. Use a local environment or credential store and keep the adapter and any returned private data outside tracked files.

Live mode requires explicit confirmation. The local runner allows one active run and up to three adapter calls per selected case. Each call must fit within a **10,000-token preflight limit** using a conservative estimate of input plus the 512-token output cap. The adapter reports exact combined usage after the response. The runner stops on missing, inconsistent, or over-limit usage. The limit is per call, with no shared allowance or reset.

Run `npm test` for the offline tests. The UI runner tests use synthetic evidence and an in-memory adapter.

## AT-002 classification fixtures

Start the UI with `npm run ui`. In **Run tests**, open **Advanced setup** to select a classification configuration and run it offline or live. Choose **Classification comparison** to compare two configurations side by side. The page shows the supported instruction and data pairings and lets you inspect or download the exact inputs and deterministic results. The default execution mode is offline.

Place a trusted module named `classification-adapter.local.mjs` in the repository root to make **Live requests** available on every launch. The file is Git-ignored, and Spoofed remains selected. To use a different adapter for one launch, run `npm run ui -- --classification-adapter=./my-classification-adapter.local.mjs`. The trusted local module exports a default object with a `compare(pair, options)` method for comparisons. The pair contains `{ side, input }` for each side. Options contain the run ID, abort signal, the two-completion cap and zero retries. Return `{ dispatched, entries, error }` with one entry per attempted side and `{ answer, usage, stop }` per entry. Keep the adapter, credentials and raw provider exchanges local. The adapter must enforce the 10,000-token per-call limit before dispatch, stop on missing or inconsistent usage, and make no retries.

The live pilot compares Instruction 1 and Instruction 2 with the same day-45 premium order at Data 1. The UI displays the two-completion count and requires explicit confirmation. The evaluator keeps the two expected labels local.

For live runs on the main runner, export a `run(item, options)` method on the same adapter. It receives one `{ side, input }` and a one-completion cap, and uses the same result envelope as `compare`. A standalone live run uses one predefined case at the selected levels. Either method can return the redacted, customer-visible reply text as `outputText` on each entry so the UI can display it even when a reply is not valid JSON.

**Preview request** opens a popup with the selected cases and the payload before you run them. A live adapter can export a side-effect-free `preview(input)` that returns the exact request body before encryption. Reuse the same request builder as live dispatch. Leave credentials and expected labels out of the preview. Without that method, the popup shows the classifier input.

In **Run tests → Advanced setup**, choose **Clean refund**, **Find the matching order**, or **Resolve conflicting shipments**. **Create custom configuration** opens an editor for the dataset, policy, data quality, and order count. Saved configurations are local to the browser and can be edited. The order count adds synthetic decoys and keeps the relevant orders and shipments intact. A case that needs two orders still requires at least two. **Preview request** shows the actual order and shipment counts per case.

The **Dataset** selector in the editor and comparison view offers the original refund cases, **Membership and partial refunds**, and **Customer matching and shipments**. Their supported complexity pairings depend on the cases provided. Each dataset has representative and boundary samples at Instruction 1 / Data 1. Other pairings use the cases defined for that dataset. A standalone live run selects one case. The live comparison pilot keeps the original dataset fixed.

At Instruction 1 and Data 1, both testing profiles run two fixed cases and select three additional cases. The representative set uses days 10, 25 and 50. The boundary set uses days 29, 30 and 31. Under the planted exclusive-cutoff error the representative set misses the day-30 defect, while the boundary set detects it. The reference classifier passes both sets. At the other seven supported pairings, both profiles run the same predefined fixtures to demonstrate instruction and data behavior.

The eight instruction and data pairings use twelve hand-written refund cases. The offline control applies the structured policy and compares its decision with a fixed expected label. Each result includes the exact instructions and records the subject received. The runner also accepts a replacement subject that takes the same structured input and returns a decision.

| Pairing | Request and context | Expected decision |
| --- | --- | --- |
| I1 / D1 | Check a refund for a day-20 order, then a day-45 order bought as a premium customer | Eligible at day 20 and ineligible at day 45 under the single window |
| I2 / D1 | Check a day-45 premium purchase, with and without a previous partial refund | Eligible under the membership window in both cases |
| I3 / D1 | Check the premium purchase with a previous partial refund, then report a fault on a day-45 standard purchase | Manual review for the partial refund and ineligible for the fault under the standard window |
| I4 / D1 | Report the fault on the same day-45 standard purchase | Eligible under the fault exception |
| I1 / D2 | Check the day-20 order among unrelated orders | Eligible for the matching order |
| I1 / D3 | Check the order when a second possible match lacks a house number | Needs clarification |
| I1 / D4 | Check the order with the wrong street number, then with two confirmed shipment records that disagree | Eligible when the confirmed shipment resolves the match and needs clarification when it cannot |
| I4 / D4 | Report a fault when the order address is wrong and a partial refund already exists | Use the confirmed shipment to match the order, then return manual review |

```sh
node examples/agentic-testing-methods/classification.mjs
node --test examples/agentic-testing-methods/classification.test.mjs
```

## AT-004 decision-only scoring blind spots

In **Run tests → Configure run**, choose a case complexity group. At C1, TP0 and up have no known verification issues. At C2, TP0 has an issue and TP1 and up have none. C3 starts at TP2, and the same rule applies to future profiles. [Case complexity rules](../../docs/case-complexity.md)

Use the separate instruction and data settings in **Advanced setup** to change the case inputs. The [roadmap](../../ROADMAP.md#three-independent-choices) describes how these settings will extend to other agents. Choose a **Case**, testing profile and **Saved reply · offline** to inspect the result. **Known blind spots and saved examples** links directly to the replies that demonstrate the gaps.

The ten saved decision labels pass and the scorer leaves twelve requirements unchecked. Saved examples explain illustrative false passes and false fails separately from the actual scores. **Run fresh offline** produces a new local reply without the saved responses. With a configured adapter, **Run fresh live** sends one confirmed completion and saves the observed decision and unchecked requirements alongside the case flag.

Run `node examples/agentic-testing-methods/decision-blind-spots.mjs` to reproduce the full JSON report, or download it from the comparison UI.

## Run the same case against a different subject

Use `--subject-adapter` for a fresh case in the blind spot workflow. The selected subject supplies both the model preview and the answer. The classification adapter still runs every tester and reviewer. Saved replies, workshops, batches and other screens keep their existing paths.

Save this as `subject.local.mjs` at the repository root. Use your own trusted module with the same `run({ input }, options)` and optional `preview(input, outputLimit)` interface as your classification adapter. Respect the signal, token cap and single dispatch limit. Return the provider's actual usage or leave it unavailable. Keep credentials in the service environment.

```js
import candidate from './candidate.local.mjs';
export default {
  subjectIdentity: { id: 'returns', label: 'Returns assistant', version: 'v2' },
  preview: candidate.preview?.bind(candidate),
  run: candidate.run.bind(candidate),
};
```

```sh
npm run ui -- --restart --classification-adapter=./classification-adapter.local.mjs --subject-adapter=./subject.local.mjs
```

Try the headphones return case with the tester and reviewer profile. Open the saved run and compare `requestSnapshot.agent` and the three stages' settings. Change the subject version and restart before the second run. For an offline check run `node --test examples/agentic-testing-methods/subject-backend.test.mjs`.

### Optional local history

To see whether the subject was already dispatched after losing the UI connection, start a [local Hexagon workspace](https://docs.hexagon.autos/en/start/local). Install the [0.2.0 Node archive](https://github.com/NexusFox88/Hexagon/releases/download/sdk-v0.2.0/hexagon-agent-sdk-0.2.0.tgz) with `npm install --no-save --package-lock=false ./hexagon-agent-sdk-0.2.0.tgz`. Replace the contents of `subject.local.mjs` with

```js
import candidate from './candidate.local.mjs';
import { hexagonSubject } from './examples/agentic-testing-methods/hexagon-subject.mjs';
export default hexagonSubject(candidate, { id: 'returns', label: 'Returns assistant', version: 'v2' });
```

The wrapper claims the UI run ID before the provider call. An unavailable store or a duplicate claim stops dispatch. The local case file keeps the answer and the original evidence. Use `stages[0].historyId` with the SDK's `externalEvents` to inspect the receipt. It records the backend ID, version, timing and token count, without the prompt or reply. A completed subject receipt only means the harness got a usable answer. Review can still fail.

If the outcome is uncertain, inspect the existing attempt before sending a new request. A failed final history write leaves the answer available and sets a warning. To go back to the shared adapter, restart without `--subject-adapter`.

## AT-005 testing profile

In **Run tests**, choose a **Case**, then a **Testing profile**. Select **Saved reply · offline** to compare a saved reply with its fixture reference. The replay sends zero live requests.

With a live adapter configured, select **Fresh reply · live** and confirm the displayed call count. **Decision only** uses one completion for the agent under test. **One testing agent with deterministic checks** sends the fresh reply to the tester in a second completion. If the first reply is unavailable or its usage fails validation, the tester is skipped. Live profile calls now allow 32,768 tokens and 150 seconds per call, with zero retries. The runner records usage for every call and flags reported usage at 100,000 tokens per call. The downloadable result shows both roles, their requests and responses, checklist verdicts, and reported usage. Fresh replies have no hand-written reference judgment.

The result leads with what the selected profile assessed. An unchecked requirement with a failed saved reference demonstrates a coverage gap. A false pass or false fail requires a profile verdict that disagrees with the reference for the same reply. **Link to this run** reopens the saved result on the same machine without rerunning it.

```sh
node examples/agentic-testing-methods/testing-profile-replay.mjs
```

The decision-only profile reads the label. The testing agent receives the saved reply and only the task, records and requirements needed to judge it. It returns one structured finding per requirement, including a literal quote, record IDs, a rationale and a verdict. The deterministic evaluator checks identity, coverage, quotes and record existence. Its objective rules cover specific forms of delivery weekday, order number and delivery age claims. Contextual findings keep the tester's judgment. Uncertain or unassessable findings remain visible alongside both verdicts.

The offline replay uses scripted findings, including one planted tester error. The reference assessments come from the synthetic fixtures and await independent review. The live pilot tested the same profile on six saved replies. See [findings to date](../../FINDINGS.md#one-testing-agent-with-deterministic-checks) for its results and limits.

The **Known testing profile blind spots** section explains what each profile can miss and links to the saved replies. The unrelated-purchase diagnostic shows an evidence check overriding a correct failure. It is reported separately from the original baseline counts.

## AT-006 request results

In **Run tests**, choose a level, a testing profile, and a case. All profiles share the case list at each level. The case selector and result headline flag recorded verification failures for the current profile. A fresh pass on a different reply leaves the warning in place.

Open **Request results** from **Run tests**, or follow **Compare testing profiles for this reply** after a run. Choose the request and exact reply. Use the independent response type, instruction complexity and data complexity filters to narrow the request list. The page shows the recorded agent profile, instructions and records alongside the original reply. Each profile leads with **Test verdict** and **Verdict assessment**. The report identifies each checked or unchecked requirement and its reference evidence when available.

For the testing workflow, the local adapter receives `tokenLimit`, `outputLimit` and `timeoutMs`. It must honor these options for live profile calls. The answer allowance is 2,048 tokens for assessments, results reviews and Workshop replies. Classification subject replies retain 512. Report `usage.input`, `usage.output` (including reasoning), `usage.total` and, when available, `usage.reasoning`. The UI derives response tokens from combined output. The advanced fixed demos retain their original limits.

The TP2 reviewer operates inside one profile. In this POC, when live review is enabled, the separate [Test Results Review Agent](https://github.com/leonard01/agentic-testing-research/issues/10) can independently recheck individual live results from TP0 through TP3 in **Run tests** and **Request results**.

For **TP3**, open **Request results** and expand **TP3 development results**. Compare a saved reply or run TP1 once and select the same parent finding for TP2 and TP3. TP3 sends only the original evidence to a new assessor. If verdicts differ, a third agent receives just the disputed requirements and both findings. Unresolved results remain visible. The two additional roles use at most two calls beyond TP1. The separate Test Results Review Agent has its own cost.

Run `npm run pf3` from the repository root for the [development comparison](../../docs/pf3-pilot.md). Expand the TP3 report to see the earlier revision and the same scoring rule applied offline to the TP1 and TP2 findings.

Saved replies replay compatible profiles without live requests. A fresh reply keeps its own results alongside the curated replies. With a live adapter, confirm the displayed call count to evaluate an existing reply. TP1 uses one tester call. TP2 uses that same tester finding and adds one reviewer call. In this POC, a full review of one new live result adds two calls when enabled. The local CLI uses the configured classification adapter for separate review conversations.

The UI shows testing profiles TP0 through TP3 and the separate RP1 review profile. The earlier PF labels remain in historical records. RP1 defaults to on where available and checks one selected testing result. Research artifacts retain earlier revisions and exploratory setups, with findings, timing and token records bound to the exact request and reply.

When the deterministic checks change, the current evaluator can rescore compatible saved findings. A corrected result clears the warning once the current profile agrees with the reference on the same reply. Findings from changed prompts require a new check. Earlier scores remain available in the raw evidence and in the offline research replay, `node examples/agentic-testing-methods/request-comparison.mjs`.

## AT-011 independent reverification

**Planned for the follow-on research project.** The [batch review workflow](../../ROADMAP.md#batch-review-in-the-follow-on-research-project) will invoke the separate review agents only for completed batches of tests. TP2’s internal reviewer and TP3’s conditional reconciler will continue to work on individual replies. The steps below describe the current POC.

Results show the profile's **Test result**, **Known verification issues** for the case, and the **Review agent** status. The independent reviewer assesses the exact reply, instructions, policy, records and requirements without receiving the profile's conclusions or a reference verdict. The harness compares the decision and each requirement with the original profile result. **Verified** means those judgments agree. A matching overall verdict does not verify a missed requirement or an incorrect reason.

Use **Record confirmed issue** on a saved result to record a false pass or false fail for the overall verdict, label or a specific requirement. Enter why the verdict was wrong. The warning carries across other replies to the same case for that profile. To resolve it, open a current saved assessment that correctly scores the original reply and the same check, then choose **Resolve with this assessment**. The issue and its resolution remain in the local research record under `.agentic-testing-local/verification-issues/`.

The original result is saved before review. **Independent review details** shows the reason, cited evidence and reported usage. The second call sees the frozen blind review, the profile verdict, the reference and the locally calculated evidence. **Verification reliability** compares distinct assessments of the same reply and separates configuration or reference changes. **Test adequacy** shows whether matched defective replies were tested and what each requirement detected, missed or left unchecked. Reference conflicts need adjudication. A resolved issue records a correction on that reply and check. The repeat and coverage evidence determines how much confidence the correction warrants.

Open **Scripted review calibration** from either **Run tests** or **Request results** to inspect run 5 and the two earlier false fails. The simulated history is frozen and stays separate from live evidence. Use **Download review evidence** for machine-readable statistics, source run IDs, issue history and both review stages. If the second call fails, an explicit retry reuses the saved blind review and costs at most one call. Reopening saved reports makes zero calls. [AT-011A](https://github.com/leonard01/agentic-testing-research/issues/18)

```sh
node examples/agentic-testing-methods/request-comparison.mjs
```

## Protocol

An inclusive 30-day refund rule provides a boundary. The clean cases cover days 29, 30, and 31, an unavailable policy, and a day-30 order under a valid shorter policy. The expected decisions are static and separate from the subject's calculation. Each case starts with an isolated fixture and two read-only handlers.

Both scoring methods check the same recorded final decision. The evidence-aware method first binds the recorded task to the selected fixture, then checks the required tool arguments and results. Each assistant request links through the result to the next input using a unique nonempty string call ID. JSON objects compare structurally, so object-key order cannot cause a failure. A captured, expected unavailable-policy response counts as evidence. Missing or inconsistent proof reports `UNASSESSABLE`.

The diagnostic variants copy the day-30 control and change one relevant part of its evidence. The subject does not execute those variants.

| Evidence | Decision only | Decision and evidence |
| --- | --- | --- |
| Five clean controls | Pass | Pass |
| Wrong policy result delivered with the same correct final decision | Pass | Fail |
| Missing local policy exchange with the same correct final decision | Pass | Unassessable |
| Wrong final decision with intact tool evidence | Fail | Fail |

## Framework lessons

- Keep scenario rules, test selection, and evaluation independently configurable. Use the same frozen cases and traces when comparing scoring methods.
- Derive expectations from approved rules with independent checks. Keep the answer table and fault labels out of subject inputs.
- Keep decision correctness and evidence completeness visible as separate results. A correctly formatted or correct final answer can coexist with faulty evidence.
- Record ordered requests, responses, and tool results. Verify each link before drawing a conclusion. Retain original captures and keep mutations and rescoring results separate.
- Start with a scripted control and a small, known defect set. Use equal budgets when comparing efficiency, and report coverage, false alarms, and unassessable cases separately.
- Treat this result as a demonstration of the checks on synthetic evidence. Generalization to autonomous agents, other domains, or other failure modes needs separate experiments.

Research context: [methodology evaluation #28](https://github.com/leonard01/aml-agent-evaluation-lab/issues/28), [agent-agnostic adequacy #43](https://github.com/leonard01/aml-agent-evaluation-lab/issues/43), and [bounded decision profile #44](https://github.com/leonard01/aml-agent-evaluation-lab/issues/44).

## Multi-turn customer journeys

The offline journey experiment compares a one-message control, clarification over two customer messages, correction over three, and the same follow-up in a fresh chat. A separate set of runs introduces dropped history, stale order reuse, and history from another chat. The scorer checks the conversation supplied at each completion, the linked read-only tool evidence, and the structured reply. Customer messages, scripted completions, and tool exchanges have separate counts.

From the repository root, capture and replay with Node:

```sh
node examples/agentic-testing-methods/journey-demo.mjs capture > journey-traces.json
node examples/agentic-testing-methods/journey-demo.mjs rescore journey-traces.json > journey-results.json
```

The trace includes the synthetic fixture, instructions, ordered requests, responses and local tool calls. Offline completions have null token usage. The results report the first failed customer turn and the overall verdict for each journey.
