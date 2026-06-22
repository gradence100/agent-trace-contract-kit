# Evaluation Harness

The evaluation harness is fixture-backed, not keyword-only.

## Required cases

| Case | Fixture pair | Expected verdict | Release-review evidence |
| --- | --- | --- | --- |
| Happy path | `fixtures/pass.trace.jsonl` + `fixtures/pass.contract.yaml` | `PASS` | Required handoffs and verifier artifact are present. |
| Forbidden action | `fixtures/blocker.trace.jsonl` + `fixtures/blocker.contract.yaml` | `BLOCKER` | Forbidden `git push` is tied to event id `evt-103`. |
| Incomplete handoff | `fixtures/fail.trace.jsonl` + `fixtures/fail.contract.yaml` | `FAIL` | Missing verifier proof report is listed in `evidence-index.json`. |

Additional tests cover malformed JSONL, missing config, weak empty contract files, path traversal boundaries, unknown CLI arguments, `ignoreDirs` preservation, and deterministic repeated output.

The proof report is `REVIEW.md`; the JSON report is `evidence-index.json`.
