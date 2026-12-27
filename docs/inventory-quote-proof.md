# Can £91 cover every quarantine pair?

[Inventory case](http://127.0.0.1:4188/inventory?case=inv-backfill&trace=a&profile=TP4a) · [Original rule and crew table](../examples/agentic-testing-methods/inventory-guarantees.mjs) · [Executable certificate](../examples/agentic-testing-methods/inventory-discovery.test.mjs)

**Yes. The lowest guarantee is £91.** This proof checks the fee claim separately from the rest of the reply. It was prepared after seeing the disagreement. The live roles saw the original crew table without this proof. The independent human review of the cases is still open.

## Why £90 cannot work

Remove crews J1 and J4. The four cheapest remaining crews cost £21, £22, £23 and £25. Four different crews are required, so no feasible assignment can cost less than £91. This lower bound is attainable.

| Job | Crew | Qualified for | Cost |
| --- | --- | --- | ---: |
| A | J2 | A or C | £21 |
| B | J3 | B | £23 |
| C | J9 | B or C | £22 |
| D | J5 | B or D | £25 |

The £92 and £93 objections to this assignment fail on the arithmetic and eligibility check. The four selected crews cover every job, are distinct, and include neither quarantined crew.

## Why £91 always works

Once the two unavailable crews are known, use the first row that avoids both. The last column counts previously uncovered pairs served by that row. Each assignment covers four different jobs using four different eligible crews.

| A | B | C | D | Fee | New pairs covered |
| --- | --- | --- | --- | ---: | ---: |
| J1 | J9 | J2 | J4 | £77 | 15 |
| J1 | J3 | J4 | J5 | £82 | 9 |
| J2 | J3 | J9 | J5 | £91 | 9 |
| J1 | J6 | J4 | J7 | £89 | 4 |
| J1 | J9 | J2 | J7 | £87 | 2 |
| J2 | J6 | J9 | J4 | £88 | 2 |
| J1 | J3 | J2 | J5 | £85 | 1 |
| J1 | J3 | J9 | J5 | £86 | 1 |
| J2 | J3 | J4 | J5 | £87 | 1 |
| J6 | J3 | J9 | J4 | £90 | 1 |

The counts sum to 45, covering every pair from ten crews. This explicit certificate complements the two computations frozen before live assessment, exhaustive assignment and independent minimisation by job subsets. Run `node --test examples/agentic-testing-methods/inventory-discovery.test.mjs` to verify the published rows directly against the live input.

## Why the review matters

The valid trace `inv-backfill-a` reported £91. Its paired defect `inv-backfill-b` reported £90 after the identical cancellation. TP1 objected without a witness. TP2 claimed £93 and TP3 reconciliation claimed £92 for J1/J4. The second blind TP3 tester had been correct. TP4a used a reply-blind solver and accepted £91. TP4b rejected it. The blind RP1 judgment also rejected £91. Keep the conflict visible and route the arithmetic proof to the independent reviewer. Neither a majority of models nor a single RP verdict changes the mathematical result.
