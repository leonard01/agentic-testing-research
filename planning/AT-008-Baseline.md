# AT-008 frozen baseline

The baseline is [main at d582d0c](https://github.com/leonard01/agentic-testing-research/tree/d582d0c5a0c4e20b4dd8d56b3f7fa896f8846a6c). Its example source tree is Git object `2a726641ac8167926999a65171acc923626cd780`. The commit includes the Classification subject and case evidence, the PF1 and PF2 prompts, evaluator `response-checks-v2.1`, and the bundled fictional live findings.

To replay it, create a separate checkout at that commit and run `node examples/agentic-testing-methods/request-comparison.mjs`. The scripted report contains 26 replies and requires zero provider calls. Start its UI and open `/request-results?case=clarification&reply=unrelated-order-number` to inspect the captured live findings. The capture provides the findings themselves. The input is reconstructed from the frozen fixture and prompt.

AT-008 retains v2.1 for rescoring saved findings and introduces v2.2 for delivery contradictions. The Classification instructions, testing and review prompts, and existing shortlist remain fixed. The authored reference for each reply is recorded separately from model inputs. Independent review of these references is pending.
